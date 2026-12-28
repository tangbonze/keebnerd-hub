import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ACCENT_SWATCHES, BottomBar } from './components/BottomBar';
import { FirmwareWorkspace } from './components/FirmwareWorkspace';
import { UnifiedEditorHost } from './components/UnifiedEditorHost';
import { SettingsModal } from './components/SettingsModal';
import { ControlHidClient } from './services/hid/ControlHidClient';
import { FirmwareService, compareSemver } from './services/github/FirmwareService';
import type {
  AccentId,
  ConnectedKeyboard,
  EditorEndpoints,
  FirmwareBranchId,
  FirmwareManifest,
  ThemeMode,
  WorkspaceTab,
} from './types/keyboard';

const DEFAULT_ENDPOINTS: EditorEndpoints = {
  vial:
    typeof window !== 'undefined' && window.location.hostname === 'tangbonze.github.io'
      ? '/vial-web/'
      : './editors/vial/',
  'zmk-studio': './editors/zmk-studio/',
  dya: './editors/dya/',
};

function branchToTab(branch: FirmwareBranchId): WorkspaceTab {
  if (branch === 'zmk-vial') return 'vial';
  if (branch === 'dya') return 'dya';
  return 'zmk-studio';
}

export function App() {
  const hidClient = useMemo(() => new ControlHidClient(), []);
  const firmwareService = useMemo(() => new FirmwareService('./manifest.json'), []);

  const [theme, setTheme] = useState<ThemeMode>(
    () => (localStorage.getItem('keebnerd:theme') as ThemeMode) || 'dark',
  );
  const [accent, setAccent] = useState<AccentId>(
    () => (localStorage.getItem('keebnerd:accent') as AccentId) || 'rose',
  );
  const [manifest, setManifest] = useState<FirmwareManifest | null>(null);
  const [keyboard, setKeyboard] = useState<ConnectedKeyboard | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('zmk-studio');
  const [isConnecting, setIsConnecting] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFlashingLock, setIsFlashingLock] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [corsProxyUrl, setCorsProxyUrl] = useState<string>(
    () => localStorage.getItem('keebnerd:corsProxy') || '',
  );
  const [endpoints, setEndpoints] = useState<EditorEndpoints>(() => {
    try {
      const saved = localStorage.getItem('keebnerd:endpoints');
      return saved ? { ...DEFAULT_ENDPOINTS, ...JSON.parse(saved) } : DEFAULT_ENDPOINTS;
    } catch {
      return DEFAULT_ENDPOINTS;
    }
  });

  const accentHex = useMemo(
    () => ACCENT_SWATCHES.find((s) => s.id === accent)?.hex ?? '#c48490',
    [accent],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('keebnerd:theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--kn-accent', accentHex);
    localStorage.setItem('keebnerd:accent', accent);
  }, [accent, accentHex]);

  useEffect(() => {
    let active = true;
    firmwareService
      .loadManifest()
      .then((m) => {
        if (!active) return;
        setManifest(m);
        return hidClient.reconnectKnown(m);
      })
      .then((kb) => {
        if (!active || !kb) return;
        setKeyboard(kb);
        if (kb.branch !== 'unknown') {
          setActiveTab(branchToTab(kb.branch));
        }
      })
      .catch(() => {
        // Ignore silent auto-reconnect failure
      });

    return () => {
      active = false;
    };
  }, [firmwareService, hidClient]);

  useEffect(() => {
    const hid = typeof navigator !== 'undefined' ? navigator.hid : undefined;
    if (!hid) return;
    const onDisconnect = (ev: HIDConnectionEvent) => {
      if (keyboard?.hidDevice && ev.device === keyboard.hidDevice) {
        setKeyboard(null);
      }
    };
    hid.addEventListener('disconnect', onDisconnect);
    return () => hid.removeEventListener('disconnect', onDisconnect);
  }, [keyboard]);

  const handleConnect = useCallback(async () => {
    setErrorBanner(null);
    setIsConnecting(true);
    try {
      const kb = await hidClient.requestAndIdentify(manifest);
      if (kb) {
        setKeyboard(kb);
        if (kb.branch !== 'unknown') {
          setActiveTab(branchToTab(kb.branch));
        }
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setIsConnecting(false);
    }
  }, [hidClient, manifest]);

  const handleDisconnect = useCallback(async () => {
    await hidClient.releaseDevice(keyboard);
    setKeyboard(null);
  }, [hidClient, keyboard]);

  const hasUpdate = useMemo(() => {
    if (!keyboard || !manifest) return false;
    const entry = firmwareService.findKeyboard(manifest, keyboard.model);
    const branchEntry = entry?.branches[keyboard.branch];
    if (!branchEntry || branchEntry.latest === '0.0.0') return false;
    return compareSemver(branchEntry.latest, keyboard.version) > 0;
  }, [keyboard, manifest, firmwareService]);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopBar
        keyboard={keyboard}
        activeTab={activeTab}
        hasUpdate={hasUpdate}
        isConnecting={isConnecting}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {errorBanner && (
        <div
          className="flex items-center justify-between border-b px-5 py-2 text-xs"
          style={{
            backgroundColor: 'rgba(212,106,106,0.12)',
            borderColor: 'rgba(212,106,106,0.35)',
            color: 'var(--kn-danger)',
          }}
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="cursor-pointer underline"
          >
            关闭
          </button>
        </div>
      )}

      <main className="flex flex-1 overflow-hidden">
        {activeTab === 'firmware' ? (
          <FirmwareWorkspace
            keyboard={keyboard}
            manifest={manifest}
            corsProxyBaseUrl={corsProxyUrl}
            onBeforeFlash={async () => {
              setIsFlashingLock(true);
            }}
            onFlashCompleted={() => {
              setIsFlashingLock(false);
              void handleConnect();
            }}
          />
        ) : (
          <UnifiedEditorHost
            activeEditor={activeTab}
            theme={theme}
            accentHex={accentHex}
            endpoints={endpoints}
            suspended={isFlashingLock}
          />
        )}
      </main>

      <BottomBar
        keyboard={keyboard}
        theme={theme}
        accent={accent}
        onSelectTheme={setTheme}
        onSelectAccent={setAccent}
      />

      <SettingsModal
        open={settingsOpen}
        corsProxyBaseUrl={corsProxyUrl}
        endpoints={endpoints}
        onClose={() => setSettingsOpen(false)}
        onSave={(nextProxy, nextEndpoints) => {
          setCorsProxyUrl(nextProxy);
          setEndpoints(nextEndpoints);
          localStorage.setItem('keebnerd:corsProxy', nextProxy);
          localStorage.setItem('keebnerd:endpoints', JSON.stringify(nextEndpoints));
        }}
      />
    </div>
  );
}
export default App;
