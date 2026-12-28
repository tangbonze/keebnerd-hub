import { RefreshCw, Settings, Unplug, Usb } from 'lucide-react';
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

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'keymap', label: '键位布局' },
  { id: 'combos', label: 'Combos' },
  { id: 'macros', label: '宏与动态' },
  { id: 'advanced', label: '高级特性' },
  { id: 'firmware', label: '固件刷机' },
];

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
  const combosSupported = capabilities.hasCombos;
  const macrosTabSupported =
    capabilities.hasMacros || capabilities.hasTapDance || capabilities.hasKeyOverrides;
  return (
    <header
      className="flex h-12 shrink-0 items-center justify-between border-b px-5"
      style={{
        backgroundColor: 'var(--kn-bg)',
        borderColor: 'var(--kn-border-subtle)',
      }}
    >
      {/* Left: Brand + live device chip */}
      <div className="flex min-w-0 items-center gap-3">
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
            Sofle 预览模式
          </span>
        )}
      </div>

      {/* Center: Entropy-style quiet text tabs */}
      <nav className="flex items-center gap-1" aria-label="工作区切换">
        {TABS.map((tab, idx) => {
          const active = activeTab === tab.id;
          const unsupported =
            (tab.id === 'combos' && !combosSupported) ||
            (tab.id === 'macros' && !macrosTabSupported);
          return (
            <div key={tab.id} className="flex items-center">
              {idx > 0 && (
                <span
                  className="mx-2 h-3.5 w-px"
                  style={{ backgroundColor: 'var(--kn-border)' }}
                />
              )}
              <button
                type="button"
                onClick={() => onSelectTab(tab.id)}
                title={unsupported ? '当前固件分支不支持此功能（点击可查看置灰状态）' : undefined}
                className={`relative flex cursor-pointer items-center gap-1.5 px-3 py-2.5 text-xs transition ${
                  unsupported ? 'opacity-45' : ''
                }`}
                style={{
                  color: active ? 'var(--kn-text)' : 'var(--kn-text-muted)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                <span>{tab.label}</span>
                {unsupported && (
                  <span
                    className="rounded px-1 py-0.2 text-[9px]"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      color: 'var(--kn-text-quiet)',
                    }}
                  >
                    未支持
                  </span>
                )}
                {tab.id === 'firmware' && hasUpdate && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--kn-accent)' }}
                    title="发现可更新固件"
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

      {/* Right: USB Connect / Settings */}
      <div className="flex items-center gap-2">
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
            <span>断开</span>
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
            <span>{isConnecting ? '连接中...' : '连接键盘'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          title="代理设置"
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
