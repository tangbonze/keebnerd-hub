import { RefreshCw, Settings, Unplug, Usb } from 'lucide-react';
import { useI18n } from '../i18n';
import type { UnifiedCapabilities } from '../services/protocol/types';
import type { ConnectedKeyboard, WorkspaceTab } from '../types/keyboard';

interface TopBarProps {
  keyboard: ConnectedKeyboard | null;
  capabilities: UnifiedCapabilities;
  activeTab: WorkspaceTab;
  hasUpdate: boolean;
  isConnecting: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenSettings: () => void;
}

const TAB_IDS: WorkspaceTab[] = ['keymap', 'combos', 'macros', 'trackball', 'advanced', 'firmware'];

export function TopBar({
  keyboard,
  capabilities,
  activeTab,
  hasUpdate,
  isConnecting,
  onConnect,
  onDisconnect,
  onSelectTab,
  onOpenSettings,
}: TopBarProps) {
  const { locale, setLocale, t } = useI18n();
  const combosSupported = capabilities.hasCombos;
  const macrosTabSupported =
    capabilities.hasMacros || capabilities.hasTapDance || capabilities.hasKeyOverrides;
  return (
    <header
      className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-5 lg:grid lg:grid-cols-[1fr_auto_1fr]"
      style={{
        backgroundColor: 'var(--kn-bg)',
        borderColor: 'var(--kn-border-subtle)',
      }}
    >
      {/* Left: Brand + live device chip */}
      <div className="flex min-w-0 items-center gap-3 lg:justify-self-start">
        <span className="text-xs font-semibold tracking-wide" style={{ color: 'var(--kn-text)' }}>
          KeebNERD Hub
        </span>

        {keyboard ? (
          <span
            className="hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] sm:inline-flex"
            style={{
              backgroundColor: 'var(--kn-surface)',
              borderColor: 'var(--kn-border)',
              color: 'var(--kn-text-muted)',
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--kn-success)' }}
            />
            <span className="font-medium" style={{ color: 'var(--kn-text)' }}>
              {keyboard.productName}
            </span>
            <span>· {keyboard.branch}</span>
            {keyboard.version !== '0.0.0' && <span className="font-mono">v{keyboard.version}</span>}
          </span>
        ) : (
          <span className="hidden text-[11px] sm:inline" style={{ color: 'var(--kn-text-quiet)' }}>
            {t.topBar.previewMode}
          </span>
        )}
      </div>

      {/* Center: Entropy-style quiet text tabs */}
      <nav className="flex items-center justify-center gap-1 lg:justify-self-center" aria-label="Workspace navigation">
        {TAB_IDS.map((tabId, idx) => {
          const active = activeTab === tabId;
          const unsupported =
            (tabId === 'combos' && !combosSupported) ||
            (tabId === 'macros' && !macrosTabSupported) ||
            (tabId === 'trackball' && !(keyboard?.identifiedBy === 'control-hid' && (keyboard.branch === 'zmk-vial' || keyboard.branch === 'dya') &&
              ((/^keyball(?:39|44|61)$/.test(keyboard.model) && /^(rb|lb|db)-(oled|nv)$/.test(keyboard.variant)) ||
                (keyboard.model === 'hpd' && keyboard.variant === 'standard'))));
          return (
            <div key={tabId} className="flex items-center">
              {idx > 0 && (
                <span
                  className="mx-2 h-3.5 w-px"
                  style={{ backgroundColor: 'var(--kn-border)' }}
                />
              )}
              <button
                type="button"
                onClick={() => onSelectTab(tabId)}
                title={unsupported ? t.topBar.unsupportedTooltip : undefined}
                className={`relative flex cursor-pointer items-center gap-1.5 px-3 py-2.5 text-xs transition ${
                  unsupported ? 'opacity-45' : ''
                }`}
                style={{
                  color: active ? 'var(--kn-text)' : 'var(--kn-text-muted)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                <span>{t.topBar.tabs[tabId]}</span>
                {unsupported && (
                  <span
                    className="rounded px-1 py-0.2 text-[9px]"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      color: 'var(--kn-text-quiet)',
                    }}
                  >
                    {t.common.unsupported}
                  </span>
                )}
                {tabId === 'firmware' && hasUpdate && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--kn-accent)' }}
                    title={t.topBar.updateTooltip}
                  />
                )}
                {active && (
                  <span
                    className="absolute right-2 bottom-0 left-2 h-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--kn-accent)' }}
                  />
                )}
              </button>
            </div>
          );
        })}
      </nav>

      {/* Right: USB Connect / Language / Settings */}
      <div className="flex items-center gap-2 lg:justify-self-end">
        {keyboard ? (
          <button
            type="button"
            onClick={onDisconnect}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition hover:opacity-85"
            style={{
              backgroundColor: 'var(--kn-surface)',
              borderColor: 'var(--kn-border)',
              color: 'var(--kn-text-muted)',
            }}
          >
            <Unplug className="h-3.5 w-3.5" />
            <span>{t.topBar.disconnect}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isConnecting}
            onClick={onConnect}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition hover:opacity-90 disabled:opacity-60"
            style={{
              backgroundColor: 'var(--kn-accent)',
              color: 'var(--kn-accent-fg)',
            }}
          >
            {isConnecting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Usb className="h-3.5 w-3.5" />
            )}
            <span>{isConnecting ? t.topBar.connecting : t.topBar.connect}</span>
          </button>
        )}

        <div
          className="flex h-7 items-center rounded-lg border p-0.5 text-[11px]"
          title={t.topBar.languageTooltip}
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
          }}
        >
          <button
            type="button"
            onClick={() => setLocale('en')}
            className="cursor-pointer rounded px-1.5 py-0.5 transition"
            style={{
              backgroundColor: locale === 'en' ? 'var(--kn-surface-2)' : 'transparent',
              color: locale === 'en' ? 'var(--kn-text)' : 'var(--kn-text-quiet)',
              fontWeight: locale === 'en' ? 600 : 400,
            }}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLocale('zh')}
            className="cursor-pointer rounded px-1.5 py-0.5 transition"
            style={{
              backgroundColor: locale === 'zh' ? 'var(--kn-surface-2)' : 'transparent',
              color: locale === 'zh' ? 'var(--kn-text)' : 'var(--kn-text-quiet)',
              fontWeight: locale === 'zh' ? 600 : 400,
            }}
          >
            中文
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          title={t.topBar.settingsTooltip}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition hover:opacity-85"
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
            color: 'var(--kn-text-muted)',
          }}
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
