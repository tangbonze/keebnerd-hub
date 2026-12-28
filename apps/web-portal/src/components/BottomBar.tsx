import { Moon, Sun } from 'lucide-react';
import { useI18n } from '../i18n';
import type { AccentId, ConnectedKeyboard, ThemeMode } from '../types/keyboard';

export const ACCENT_SWATCHES: Array<{ id: AccentId; label: string; hex: string }> = [
  { id: 'rose', label: 'Rose', hex: '#c48490' },
  { id: 'violet', label: 'Violet', hex: '#9280b8' },
  { id: 'blue', label: 'Blue', hex: '#749ad4' },
  { id: 'amber', label: 'Amber', hex: '#d29c5c' },
  { id: 'copper', label: 'Copper', hex: '#c07458' },
  { id: 'teal', label: 'Teal', hex: '#589e94' },
];

interface BottomBarProps {
  keyboard: ConnectedKeyboard | null;
  theme: ThemeMode;
  accent: AccentId;
  onSelectTheme: (theme: ThemeMode) => void;
  onSelectAccent: (accent: AccentId) => void;
}

export function BottomBar({
  keyboard,
  theme,
  accent,
  onSelectTheme,
  onSelectAccent,
}: BottomBarProps) {
  const { t } = useI18n();
  return (
    <footer
      className="flex h-8 shrink-0 items-center justify-between border-t px-5 text-[11px]"
      style={{
        backgroundColor: 'var(--kn-bg)',
        borderColor: 'var(--kn-border-subtle)',
        color: 'var(--kn-text-quiet)',
      }}
    >
      {/* Left: Quiet attribution + identification mode */}
      <div className="flex items-center gap-3">
        <span>
          KeebNERD Hub · <span style={{ color: 'var(--kn-text-muted)' }}>nRF52840 / ZMK</span>
        </span>
        {keyboard && (
          <span className="hidden sm:inline" style={{ color: 'var(--kn-text-muted)' }}>
            {keyboard.identifiedBy === 'control-hid'
              ? t.bottomBar.controlHidReady(keyboard.branch)
              : t.bottomBar.compatMode(keyboard.branch)}
          </span>
        )}
      </div>

      {/* Right: Entropy-inspired accent dots + Light | Dark switch */}
      <div className="flex items-center gap-4">
        <div className="hidden items-center gap-1.5 sm:flex" title={t.bottomBar.accentTitle}>
          {ACCENT_SWATCHES.map((sw) => {
            const active = accent === sw.id;
            return (
              <button
                key={sw.id}
                type="button"
                aria-label={sw.label}
                title={sw.label}
                onClick={() => onSelectAccent(sw.id)}
                className="h-2.5 w-2.5 cursor-pointer rounded-full transition-transform hover:scale-125"
                style={{
                  backgroundColor: sw.hex,
                  outline: active ? '2px solid var(--kn-text)' : 'none',
                  outlineOffset: '1px',
                }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTheme('light')}
            className="flex cursor-pointer items-center gap-1 transition"
            style={{ color: theme === 'light' ? 'var(--kn-text)' : 'var(--kn-text-quiet)' }}
          >
            <Sun className="h-3 w-3" />
            <span>Light</span>
          </button>
          <span>|</span>
          <button
            type="button"
            onClick={() => onSelectTheme('dark')}
            className="flex cursor-pointer items-center gap-1 transition"
            style={{ color: theme === 'dark' ? 'var(--kn-text)' : 'var(--kn-text-quiet)' }}
          >
            <Moon className="h-3 w-3" />
            <span>Dark</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
