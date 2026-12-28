import { useEffect, useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { useI18n } from '../i18n';
import {
  HOLD_TAP_KEY_OPTIONS,
  MOD_TAP_OPTIONS,
  createLayerTapAction,
  createModTapAction,
  formatActionLabels,
} from '../services/protocol/KeycodeCatalog';
import type { UnifiedKeyAction } from '../services/protocol/types';

interface HoldTapModalProps {
  open: boolean;
  mode: 'lt' | 'mt';
  layerCount?: number;
  initialAction?: UnifiedKeyAction;
  onClose: () => void;
  onConfirm: (action: UnifiedKeyAction) => void;
}

export function HoldTapModal({
  open,
  mode,
  layerCount = 6,
  initialAction,
  onClose,
  onConfirm,
}: HoldTapModalProps) {
  const { locale, t } = useI18n();
  const [ltLayer, setLtLayer] = useState<number>(2);
  const [mtModId, setMtModId] = useState<string>(MOD_TAP_OPTIONS[0].id);
  const [tapCode, setTapCode] = useState<number>(0x2c);
  const [tapSearch, setTapSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    setTapSearch('');
    if (initialAction?.zmk?.behaviorHint === 'layer_tap') {
      setLtLayer(initialAction.zmk.param1);
    }
    if (initialAction?.zmk?.behaviorHint === 'mod_tap') {
      const hidMod = initialAction.zmk.param1 & 0xff;
      const found = MOD_TAP_OPTIONS.find((m) => m.hidModId === hidMod);
      if (found) setMtModId(found.id);
    }
    if (initialAction && (initialAction.qmkCode & 0xff) >= 0x04) {
      const code = initialAction.qmkCode & 0xff;
      if (HOLD_TAP_KEY_OPTIONS.some((k) => k.qmkCode === code)) {
        setTapCode(code);
      }
    }
  }, [open, initialAction]);

  const filteredTapKeys = useMemo(() => {
    const q = tapSearch.trim().toLowerCase();
    if (!q) return HOLD_TAP_KEY_OPTIONS;
    return HOLD_TAP_KEY_OPTIONS.filter((k) => {
      const loc = formatActionLabels(k, locale);
      return (
        k.label.toLowerCase().includes(q) ||
        k.id.toLowerCase().includes(q) ||
        loc.label.toLowerCase().includes(q)
      );
    });
  }, [tapSearch, locale]);

  if (!open) return null;

  const tapAction =
    HOLD_TAP_KEY_OPTIONS.find((k) => k.qmkCode === tapCode) ?? HOLD_TAP_KEY_OPTIONS[0];
  const selectedMod = MOD_TAP_OPTIONS.find((m) => m.id === mtModId) ?? MOD_TAP_OPTIONS[0];
  const preview =
    mode === 'lt'
      ? createLayerTapAction(ltLayer, tapAction)
      : createModTapAction(selectedMod, tapAction);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-2xl border shadow-2xl"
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
          <div>
            <div className="text-sm font-semibold">
              {mode === 'lt' ? t.keymap.ltModalTitle : t.keymap.mtModalTitle}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--kn-text-muted)' }}>
              {mode === 'lt' ? t.keymap.ltModalDesc : t.keymap.mtModalDesc}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1"
            style={{ color: 'var(--kn-text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {/* Hold target selector */}
          <div className="space-y-2">
            <div className="text-xs font-medium" style={{ color: 'var(--kn-text-muted)' }}>
              {mode === 'lt' ? t.keymap.ltHoldLabel : t.keymap.mtHoldLabel}
            </div>
            {mode === 'lt' ? (
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: Math.max(4, Math.min(8, layerCount)) }, (_, i) => {
                  const active = ltLayer === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setLtLayer(i)}
                      className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition"
                      style={{
                        backgroundColor: active ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                        borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                        color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text)',
                      }}
                    >
                      Layer {i}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {MOD_TAP_OPTIONS.map((m) => {
                  const active = mtModId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMtModId(m.id)}
                      className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition"
                      style={{
                        backgroundColor: active ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                        borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                        color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text)',
                      }}
                    >
                      {m.shortLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tap key selector */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium" style={{ color: 'var(--kn-text-muted)' }}>
                {t.keymap.holdTapKeyLabel}
              </div>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5"
                  style={{ color: 'var(--kn-text-quiet)' }}
                />
                <input
                  type="text"
                  value={tapSearch}
                  onChange={(e) => setTapSearch(e.target.value)}
                  placeholder={t.modal.searchPlaceholder}
                  className="w-44 rounded-lg border py-1 pr-2.5 pl-8 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--kn-surface-2)',
                    borderColor: 'var(--kn-border)',
                  }}
                />
              </div>
            </div>

            <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto rounded-xl border p-3" style={{ backgroundColor: 'var(--kn-bg)', borderColor: 'var(--kn-border-subtle)' }}>
              {filteredTapKeys.map((k) => {
                const active = tapCode === k.qmkCode;
                const loc = formatActionLabels(k, locale);
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setTapCode(k.qmkCode)}
                    className="flex h-11 w-12 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border px-1 text-center text-[11px] transition"
                    style={{
                      backgroundColor: active ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                      borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                      color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text)',
                    }}
                  >
                    <span className="max-w-full truncate font-medium leading-tight">{loc.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div
          className="flex items-center justify-between border-t px-5 py-3.5"
          style={{ borderColor: 'var(--kn-border-subtle)' }}
        >
          <div className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
            {t.keymap.holdTapPreviewLabel}:{' '}
            <span className="font-mono font-semibold" style={{ color: 'var(--kn-accent)' }}>
              {preview.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs"
              style={{
                backgroundColor: 'var(--kn-surface-2)',
                borderColor: 'var(--kn-border)',
                color: 'var(--kn-text-muted)',
              }}
            >
              {t.common.close}
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm(preview);
                onClose();
              }}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--kn-accent)',
                color: 'var(--kn-accent-fg)',
              }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>{t.common.apply}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
