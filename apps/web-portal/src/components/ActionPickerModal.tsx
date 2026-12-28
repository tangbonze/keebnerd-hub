import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { HoldTapModal } from './HoldTapModal';
import { useI18n } from '../i18n';
import {
  formatActionLabels,
  isActionSupported,
  KEYCODE_CATALOG,
} from '../services/protocol/KeycodeCatalog';
import type { UnifiedCapabilities, UnifiedKeyAction } from '../services/protocol/types';

interface ActionPickerModalProps {
  open: boolean;
  title?: string;
  capabilities?: UnifiedCapabilities;
  onClose: () => void;
  onSelect: (action: UnifiedKeyAction) => void;
}

const CATEGORY_IDS: UnifiedKeyAction['category'][] = [
  'basic',
  'mods',
  'layers',
  'nav',
  'media',
  'zmk',
  'special',
];

export function ActionPickerModal({
  open,
  title,
  capabilities,
  onClose,
  onSelect,
}: ActionPickerModalProps) {
  const { locale, t } = useI18n();
  const [tab, setTab] = useState<UnifiedKeyAction['category']>('basic');
  const [search, setSearch] = useState('');
  const [holdTapMode, setHoldTapMode] = useState<'lt' | 'mt' | null>(null);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return KEYCODE_CATALOG.filter((k) => {
      if (q) {
        const loc = formatActionLabels(k, locale);
        return (
          k.label.toLowerCase().includes(q) ||
          k.id.toLowerCase().includes(q) ||
          (k.sublabel?.toLowerCase().includes(q) ?? false) ||
          loc.label.toLowerCase().includes(q) ||
          (loc.sublabel?.toLowerCase().includes(q) ?? false)
        );
      }
      return k.category === tab;
    });
  }, [tab, search, locale]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="flex max-h-[82vh] w-full max-w-3xl flex-col rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--kn-surface)',
          borderColor: 'var(--kn-border)',
          color: 'var(--kn-text)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--kn-border-subtle)' }}
        >
          <span className="text-sm font-semibold">{title ?? t.modal.defaultTitle}</span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1"
            style={{ color: 'var(--kn-text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 border-b px-5 py-3" style={{ borderColor: 'var(--kn-border-subtle)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {CATEGORY_IDS.map((catId) => {
                const active = !search && tab === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setTab(catId);
                    }}
                    className="cursor-pointer rounded-lg px-2.5 py-1 text-xs transition"
                    style={{
                      backgroundColor: active ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                      color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    {t.categories[catId]}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5"
                style={{ color: 'var(--kn-text-quiet)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.modal.searchPlaceholder}
                autoFocus
                className="w-44 rounded-lg border py-1 pr-2.5 pl-8 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--kn-surface-2)',
                  borderColor: 'var(--kn-border)',
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 overflow-y-auto p-5">
          {(() => {
            const qLower = search.trim().toLowerCase();
            const showLt = qLower ? 'lt layer-tap'.includes(qLower) : tab === 'layers';
            const showMt = qLower ? 'mt mod-tap'.includes(qLower) : tab === 'layers';
            return (
              <>
                {showLt && (
                  <button
                    type="button"
                    onClick={() => setHoldTapMode('lt')}
                    className="flex h-12 w-14 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-1 text-center text-[11px] transition hover:brightness-110"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-accent)',
                      color: 'var(--kn-accent)',
                    }}
                  >
                    <span className="font-semibold leading-tight">LT(l,k)</span>
                    <span className="max-w-full truncate text-[9px]">{t.keymap.ltTileSublabel}</span>
                  </button>
                )}
                {showMt && (
                  <button
                    type="button"
                    onClick={() => setHoldTapMode('mt')}
                    className="flex h-12 w-14 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-1 text-center text-[11px] transition hover:brightness-110"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-accent)',
                      color: 'var(--kn-accent)',
                    }}
                  >
                    <span className="font-semibold leading-tight">MT(m,k)</span>
                    <span className="max-w-full truncate text-[9px]">{t.keymap.mtTileSublabel}</span>
                  </button>
                )}
              </>
            );
          })()}
          {items.map((act) => {
            const { supported, reason: defaultReason } = isActionSupported(act, capabilities);
            const loc = formatActionLabels(act, locale);
            const reason = act.id.startsWith('MACRO_')
              ? t.keymap.macroUnsupportedReason
              : act.id.startsWith('TD_')
                ? t.keymap.tdUnsupportedReason
                : defaultReason ?? t.common.unsupported;
            return (
              <button
                key={act.id}
                type="button"
                disabled={!supported}
                onClick={() => {
                  if (!supported) return;
                  onSelect(act);
                  onClose();
                }}
                className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border px-1 text-center text-[11px] transition ${
                  supported
                    ? 'cursor-pointer hover:border-[var(--kn-accent)]'
                    : 'cursor-not-allowed opacity-35 grayscale'
                }`}
                style={{
                  backgroundColor: 'var(--kn-surface-2)',
                  borderColor: 'var(--kn-border)',
                  boxShadow: 'var(--kn-key-shadow)',
                }}
                title={
                  !supported
                    ? reason
                    : loc.sublabel
                      ? `${loc.label} (${loc.sublabel})`
                      : loc.label
                }
              >
                <span className="max-w-full truncate font-medium leading-tight">{loc.label}</span>
                {loc.sublabel && (
                  <span className="max-w-full truncate text-[9px]" style={{ color: 'var(--kn-text-quiet)' }}>
                    {loc.sublabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <HoldTapModal
        open={holdTapMode !== null}
        mode={holdTapMode ?? 'lt'}
        onClose={() => setHoldTapMode(null)}
        onConfirm={(act) => {
          onSelect(act);
          onClose();
        }}
      />
    </div>
  );
}
