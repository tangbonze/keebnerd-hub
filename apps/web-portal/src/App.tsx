import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ACCENT_SWATCHES, BottomBar } from './components/BottomBar';
import { KeyboardCanvas } from './components/KeyboardCanvas';
import { AdvancedPanel } from './components/AdvancedPanel';
import { FirmwareWorkspace } from './components/FirmwareWorkspace';
import { SettingsModal } from './components/SettingsModal';
import { createSoflePreviewLayers } from './data/layouts/sofle';
import { ControlHidClient } from './services/hid/ControlHidClient';
import { FirmwareService, compareSemver } from './services/github/FirmwareService';
import { VialProtocolAdapter } from './services/protocol/VialProtocolAdapter';
import { ZmkStudioProtocolAdapter } from './services/protocol/ZmkStudioProtocolAdapter';
import { DyaProtocolAdapter } from './services/protocol/DyaProtocolAdapter';
import type {
  KeymapProtocolAdapter,
  UnifiedKeyAction,
  UnifiedKeymapState,
} from './services/protocol/types';
import type {
  AccentId,
  ConnectedKeyboard,
  FirmwareBranchId,
  FirmwareManifest,
  ThemeMode,
  WorkspaceTab,
} from './types/keyboard';

function buildPreviewState(branch: FirmwareBranchId): UnifiedKeymapState {
  const b = branch === 'unknown' ? 'zmk-studio' : branch;
  return {
    branch: b,
    deviceName: 'Sofle (预览)',
    unlocked: true,
    hasUnsavedChanges: false,
    capabilities: {
      hasEncoders: b !== 'zmk-studio',
      hasMacros: b === 'zmk-vial' || b === 'dya',
      hasTapDance: b === 'zmk-vial',
      hasCombos: b === 'zmk-vial' || b === 'dya',
      hasDyaExtensions: b === 'dya',
      supportsLayerMgmt: b !== 'zmk-vial',
      requiresExplicitSave: b !== 'zmk-vial',
      transportLabel:
        b === 'zmk-vial'
          ? 'WebHID (Vial 0xFF60)'
          : b === 'dya'
            ? 'WebSerial (DYA RPC)'
            : 'WebSerial (ZMK Studio RPC)',
    },
    layers: createSoflePreviewLayers(),
    macroCount: 16,
    tapDanceCount: 8,
    comboCount: 8,
    keyOverrideCount: 4,
    dyaDetails:
      b === 'dya'
        ? { behaviorsCount: 0, hasRuntimeSensorRotate: true, hasPointingBehaviors: true }
        : undefined,
  };
}

export function App() {
  const hidClient = useMemo(() => new ControlHidClient(), []);
  const firmwareService = useMemo(() => new FirmwareService('./manifest.json'), []);
  const adapterRef = useRef<KeymapProtocolAdapter | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(
    () => (localStorage.getItem('keebnerd:theme') as ThemeMode) || 'dark',
  );
  const [accent, setAccent] = useState<AccentId>(
    () => (localStorage.getItem('keebnerd:accent') as AccentId) || 'rose',
  );
  const [manifest, setManifest] = useState<FirmwareManifest | null>(null);
  const [keyboard, setKeyboard] = useState<ConnectedKeyboard | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('keymap');
  const [previewBranch, setPreviewBranch] = useState<FirmwareBranchId>('zmk-studio');
  const [liveState, setLiveState] = useState<UnifiedKeymapState | null>(null);
  const [previewState, setPreviewState] = useState<UnifiedKeymapState>(() =>
    buildPreviewState('zmk-studio'),
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnectingTransport, setIsConnectingTransport] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [corsProxyUrl, setCorsProxyUrl] = useState<string>(
    () => localStorage.getItem('keebnerd:corsProxy') || '',
  );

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
    if (!liveState) {
      setPreviewState(buildPreviewState(keyboard?.branch && keyboard.branch !== 'unknown' ? keyboard.branch : previewBranch));
    }
  }, [previewBranch, keyboard, liveState]);

  const attachBranchAdapter = useCallback(
    async (kb: ConnectedKeyboard) => {
      await adapterRef.current?.disconnect();
      adapterRef.current = null;
      setLiveState(null);

      const branch = kb.branch === 'unknown' ? 'zmk-studio' : kb.branch;
      setPreviewBranch(branch);

      if (branch === 'zmk-vial') {
        const vialDev = await hidClient.findKnownVialDevice();
        if (vialDev) {
          const adapter = new VialProtocolAdapter(vialDev);
          await adapter.connect();
          adapterRef.current = adapter;
          setLiveState(await adapter.loadState());
        } else {
          adapterRef.current = new VialProtocolAdapter();
        }
      } else {
        const adapter =
          branch === 'dya' ? new DyaProtocolAdapter() : new ZmkStudioProtocolAdapter();
        adapterRef.current = adapter;
        if (await adapter.tryAutoConnect(kb.vendorId, kb.productId)) {
          setLiveState(await adapter.loadState());
        }
      }
    },
    [hidClient],
  );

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
        return attachBranchAdapter(kb);
      })
      .catch(() => {
        // Ignore silent auto-reconnect failure
      });

    return () => {
      active = false;
    };
  }, [firmwareService, hidClient, attachBranchAdapter]);

  useEffect(() => {
    return hidClient.observeHotplug(
      manifest,
      (kb) => {
        setKeyboard(kb);
        void attachBranchAdapter(kb);
      },
      (device) => {
        if (keyboard?.hidDevice && device === keyboard.hidDevice) {
          void adapterRef.current?.disconnect();
          adapterRef.current = null;
          setKeyboard(null);
          setLiveState(null);
        }
      },
    );
  }, [hidClient, manifest, keyboard, attachBranchAdapter]);

  const handleConnect = useCallback(async () => {
    setErrorBanner(null);
    setIsConnecting(true);
    try {
      const kb = await hidClient.requestAndIdentify(manifest);
      if (kb) {
        setKeyboard(kb);
        await attachBranchAdapter(kb);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setIsConnecting(false);
    }
  }, [hidClient, manifest, attachBranchAdapter]);

  const handleConnectTransport = useCallback(async () => {
    setErrorBanner(null);
    setIsConnectingTransport(true);
    try {
      const targetBranch =
        keyboard?.branch && keyboard.branch !== 'unknown' ? keyboard.branch : previewBranch;
      if (!adapterRef.current || adapterRef.current.branch !== targetBranch) {
        adapterRef.current =
          targetBranch === 'zmk-vial'
            ? new VialProtocolAdapter()
            : targetBranch === 'dya'
              ? new DyaProtocolAdapter()
              : new ZmkStudioProtocolAdapter();
      }
      await adapterRef.current.connect();
      const loaded = await adapterRef.current.loadState();
      setLiveState(loaded);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setIsConnectingTransport(false);
    }
  }, [keyboard, previewBranch]);

  const handleDisconnect = useCallback(async () => {
    await adapterRef.current?.disconnect();
    adapterRef.current = null;
    await hidClient.releaseDevice(keyboard);
    setKeyboard(null);
    setLiveState(null);
  }, [hidClient, keyboard]);

  const currentKeymapState = liveState ?? previewState;

  const handleAssignKey = useCallback(
    async (layerIndex: number, keyPosition: number, action: UnifiedKeyAction) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.isConnected()) {
        try {
          await adapterRef.current.setKeyBinding(layerIndex, keyPosition, action);
          setLiveState((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              hasUnsavedChanges: prev.capabilities.requiresExplicitSave,
              layers: prev.layers.map((l) =>
                l.index === layerIndex
                  ? {
                      ...l,
                      bindings: l.bindings.map((b, i) => (i === keyPosition ? action : b)),
                    }
                  : l,
              ),
            };
          });
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }

      setPreviewState((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.index === layerIndex
            ? {
                ...l,
                bindings: l.bindings.map((b, i) => (i === keyPosition ? action : b)),
              }
            : l,
        ),
      }));
    },
    [liveState],
  );

  const handleAssignEncoder = useCallback(
    async (
      layerIndex: number,
      encoderIndex: number,
      direction: 'cw' | 'ccw',
      action: UnifiedKeyAction,
    ) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.setEncoderBinding && adapterRef.current.isConnected()) {
        try {
          await adapterRef.current.setEncoderBinding(layerIndex, encoderIndex, direction, action);
          setLiveState((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              layers: prev.layers.map((l) =>
                l.index === layerIndex
                  ? {
                      ...l,
                      encoders: l.encoders.map((e, i) =>
                        i === encoderIndex ? { ...e, [direction]: action } : e,
                      ),
                    }
                  : l,
              ),
            };
          });
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }

      setPreviewState((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.index === layerIndex
            ? {
                ...l,
                encoders: l.encoders.map((e, i) =>
                  i === encoderIndex ? { ...e, [direction]: action } : e,
                ),
              }
            : l,
        ),
      }));
    },
    [liveState],
  );

  const handleSave = useCallback(async () => {
    if (!adapterRef.current?.isConnected()) return;
    await adapterRef.current.saveChanges();
    setLiveState((prev) => (prev ? { ...prev, hasUnsavedChanges: false } : prev));
  }, []);

  const handleDiscard = useCallback(async () => {
    if (!adapterRef.current?.isConnected() || !adapterRef.current.discardChanges) return;
    await adapterRef.current.discardChanges();
    setLiveState(await adapterRef.current.loadState());
  }, []);

  const handleUnlock = useCallback(async () => {
    if (!adapterRef.current?.unlock) return;
    const ok = await adapterRef.current.unlock();
    if (ok) {
      setLiveState(await adapterRef.current.loadState());
    }
  }, []);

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
        {activeTab === 'keymap' && (
          <KeyboardCanvas
            keyboard={keyboard}
            keymapState={currentKeymapState}
            isLiveConnected={Boolean(liveState)}
            isConnectingTransport={isConnectingTransport}
            onConnectTransport={() => void handleConnectTransport()}
            onUnlock={adapterRef.current?.unlock ? () => void handleUnlock() : undefined}
            onAssignKey={handleAssignKey}
            onAssignEncoder={handleAssignEncoder}
            onSave={handleSave}
            onDiscard={adapterRef.current?.discardChanges ? handleDiscard : undefined}
          />
        )}

        {activeTab === 'advanced' && (
          <AdvancedPanel
            keyboard={keyboard}
            keymapState={currentKeymapState}
            isLiveConnected={Boolean(liveState)}
          />
        )}

        {activeTab === 'firmware' && (
          <FirmwareWorkspace
            keyboard={keyboard}
            manifest={manifest}
            corsProxyBaseUrl={corsProxyUrl}
            onBeforeFlash={async () => {
              await adapterRef.current?.disconnect();
              adapterRef.current = null;
              setLiveState(null);
            }}
            onFlashCompleted={() => {
              void handleConnect();
            }}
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
        onClose={() => setSettingsOpen(false)}
        onSave={(nextProxy) => {
          setCorsProxyUrl(nextProxy);
          localStorage.setItem('keebnerd:corsProxy', nextProxy);
        }}
      />
    </div>
  );
}
export default App;
