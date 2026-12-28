import {
  Cpu,
  DownloadCloud,
  Keyboard,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Unplug,
  Usb,
} from 'lucide-react';
import type { ConnectedKeyboard, EditorType, ThemeMode } from '../types/keyboard';

interface TopBarProps {
  keyboard: ConnectedKeyboard | null;
  activeEditor: EditorType;
  theme: ThemeMode;
  hasUpdate: boolean;
  isConnecting: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onSelectEditor: (editor: EditorType) => void;
  onOpenFlashWizard: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

const BRANCH_META: Record<
  EditorType,
  { label: string; color: string }
> = {
  vial: { label: 'ZMK-Vial', color: 'var(--kf-badge-vial)' },
  'zmk-studio': { label: 'ZMK Studio', color: 'var(--kf-badge-studio)' },
  dya: { label: 'DYA Studio', color: 'var(--kf-badge-dya)' },
};

export function TopBar({
  keyboard,
  activeEditor,
  theme,
  hasUpdate,
  isConnecting,
  onConnect,
  onDisconnect,
  onSelectEditor,
  onOpenFlashWizard,
  onToggleTheme,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header
      className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5"
      style={{
        backgroundColor: 'var(--kf-surface)',
        borderColor: 'var(--kf-border)',
      }}
    >
      {/* Left: Brand & Connected Keyboard Status */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
            style={{ backgroundColor: 'var(--kf-accent)' }}
          >
            <Keyboard className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight">KeebForge Hub</div>
            <div className="text-[11px]" style={{ color: 'var(--kf-text-muted)' }}>
              nRF52840 / ZMK 刷机与统一改键台
            </div>
          </div>
        </div>

        <div
          className="hidden h-6 w-px md:block"
          style={{ backgroundColor: 'var(--kf-border)' }}
        />

        {keyboard ? (
          <div
            className="flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1 text-xs"
            style={{
              backgroundColor: 'var(--kf-surface-2)',
              borderColor: 'var(--kf-border)',
            }}
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--kf-success)' }}
            />
            <span className="font-medium">{keyboard.productName}</span>
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-medium uppercase"
              style={{ backgroundColor: 'var(--kf-surface)', color: 'var(--kf-text-muted)' }}
            >
              {keyboard.model} · {keyboard.variant}
            </span>
            {keyboard.version !== '0.0.0' && (
              <span className="font-mono text-[11px]" style={{ color: 'var(--kf-text-muted)' }}>
                v{keyboard.version}
              </span>
            )}
            <span
              className="rounded px-1.5 py-0.5 text-[10px]"
              style={{
                backgroundColor:
                  keyboard.identifiedBy === 'control-hid'
                    ? 'rgba(34,197,94,0.15)'
                    : 'rgba(245,158,11,0.15)',
                color:
                  keyboard.identifiedBy === 'control-hid'
                    ? 'var(--kf-success)'
                    : 'var(--kf-warning)',
              }}
            >
              {keyboard.identifiedBy === 'control-hid' ? '0xFF69 精准识别' : '特征兼容识别'}
            </span>
          </div>
        ) : (
          <div
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
            style={{
              backgroundColor: 'var(--kf-surface-2)',
              borderColor: 'var(--kf-border)',
              color: 'var(--kf-text-muted)',
            }}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>未连接键盘（请通过 USB 有线连接）</span>
          </div>
        )}
      </div>

      {/* Center: Branch / Editor Switcher */}
      <nav
        className="flex items-center gap-1 rounded-lg border p-0.5"
        style={{
          backgroundColor: 'var(--kf-surface-2)',
          borderColor: 'var(--kf-border)',
        }}
        aria-label="固件分支与改键工具切换"
      >
        {(Object.keys(BRANCH_META) as EditorType[]).map((key) => {
          const active = activeEditor === key;
          const meta = BRANCH_META[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectEditor(key)}
              className="flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition"
              style={{
                backgroundColor: active ? 'var(--kf-surface)' : 'transparent',
                color: active ? 'var(--kf-text)' : 'var(--kf-text-muted)',
                boxShadow: active ? '0 1px 2px rgba(0,0,0,0.2)' : 'none',
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              <span>{meta.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenFlashWizard}
          className="relative flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-90"
          style={{
            backgroundColor: 'var(--kf-surface-2)',
            borderColor: hasUpdate ? 'var(--kf-accent)' : 'var(--kf-border)',
            color: 'var(--kf-text)',
          }}
        >
          <DownloadCloud className="h-3.5 w-3.5" style={{ color: 'var(--kf-accent)' }} />
          <span>固件更新 / 刷机</span>
          {hasUpdate && (
            <span
              className="ml-0.5 inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--kf-accent)' }}
              title="发现新版本固件"
            />
          )}
        </button>

        {keyboard ? (
          <button
            type="button"
            onClick={onDisconnect}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:opacity-90"
            style={{
              backgroundColor: 'var(--kf-surface-2)',
              borderColor: 'var(--kf-border)',
              color: 'var(--kf-text-muted)',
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
            className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white transition disabled:opacity-60"
            style={{ backgroundColor: 'var(--kf-accent)' }}
          >
            {isConnecting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Usb className="h-3.5 w-3.5" />
            )}
            <span>{isConnecting ? '识别中...' : '连接 USB 键盘'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition"
          style={{
            backgroundColor: 'var(--kf-surface-2)',
            borderColor: 'var(--kf-border)',
            color: 'var(--kf-text-muted)',
          }}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="代理与编辑端设置"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition"
          style={{
            backgroundColor: 'var(--kf-surface-2)',
            borderColor: 'var(--kf-border)',
            color: 'var(--kf-text-muted)',
          }}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
