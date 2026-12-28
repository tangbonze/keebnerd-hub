import { useState } from 'react';
import { Check } from 'lucide-react';
import { useI18n } from '../i18n';
import {
  HOLD_TAP_KEY_OPTIONS,
  MOD_TAP_OPTIONS,
  createLayerTapAction,
  createModTapAction,
} from '../services/protocol/KeycodeCatalog';
import type { UnifiedKeyAction } from '../services/protocol/types';

interface HoldTapBuilderProps {
  mode: 'lt' | 'mt';
  layerCount?: number;
  initialAction?: UnifiedKeyAction;
  onAssign: (action: UnifiedKeyAction) => void;
}

export function HoldTapBuilder({
  mode,
  layerCount = 6,
  initialAction,
  onAssign,
}: HoldTapBuilderProps) {
  const { t } = useI18n();
  const initialLayer =
    mode === 'lt' && initialAction?.zmk?.behaviorHint === 'layer_tap'
      ? initialAction.zmk.param1
      : 2;
  const initialTapCode =
    initialAction && (initialAction.qmkCode & 0xff) >= 0x04
      ? initialAction.qmkCode & 0xff
      : 0x2c; // Space

  const [ltLayer, setLtLayer] = useState<number>(initialLayer);
  const [mtModId, setMtModId] = useState<string>(MOD_TAP_OPTIONS[0].id);
  const [tapCode, setTapCode] = useState<number>(() => {
    const exists = HOLD_TAP_KEY_OPTIONS.some((k) => k.qmkCode === initialTapCode);
    return exists ? initialTapCode : 0x2c;
  });

  const tapAction =
    HOLD_TAP_KEY_OPTIONS.find((k) => k.qmkCode === tapCode) ?? HOLD_TAP_KEY_OPTIONS[0];
  const selectedMod = MOD_TAP_OPTIONS.find((m) => m.id === mtModId) ?? MOD_TAP_OPTIONS[0];
  const preview =
    mode === 'lt'
      ? createLayerTapAction(ltLayer, tapAction)
      : createModTapAction(selectedMod, tapAction);

  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-xs"
      style={{
        backgroundColor: 'var(--kn-surface-2)',
        borderColor: 'var(--kn-border)',
      }}
    >
      <span className="font-semibold" style={{ color: 'var(--kn-accent)' }}>
        {mode === 'lt' ? 'LT(layer, key)' : 'MT(mod, key)'}
      </span>

      <span className="text-[11px]" style={{ color: 'var(--kn-text-muted)' }}>
        {mode === 'lt' ? t.keymap.ltHoldLabel : t.keymap.mtHoldLabel}
      </span>

      {mode === 'lt' ? (
        <select
          value={ltLayer}
          onChange={(e) => setLtLayer(Number(e.target.value))}
          className="rounded-lg border px-2 py-1 text-xs outline-none"
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
            color: 'var(--kn-text)',
          }}
        >
          {Array.from({ length: Math.max(4, Math.min(8, layerCount)) }, (_, i) => (
            <option key={i} value={i}>
              Layer {i}
            </option>
          ))}
        </select>
      ) : (
        <select
          value={mtModId}
          onChange={(e) => setMtModId(e.target.value)}
          className="rounded-lg border px-2 py-1 text-xs outline-none"
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
            color: 'var(--kn-text)',
          }}
        >
          {MOD_TAP_OPTIONS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.shortLabel}
            </option>
          ))}
        </select>
      )}

      <span className="text-[11px]" style={{ color: 'var(--kn-text-muted)' }}>
        {t.keymap.holdTapKeyLabel}
      </span>

      <select
        value={tapCode}
        onChange={(e) => setTapCode(Number(e.target.value))}
        className="rounded-lg border px-2 py-1 text-xs outline-none"
        style={{
          backgroundColor: 'var(--kn-surface)',
          borderColor: 'var(--kn-border)',
          color: 'var(--kn-text)',
        }}
      >
        {HOLD_TAP_KEY_OPTIONS.map((k) => (
          <option key={k.id} value={k.qmkCode}>
            {k.label}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={() => onAssign(preview)}
        className="flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition hover:opacity-90"
        style={{
          backgroundColor: 'var(--kn-accent)',
          color: 'var(--kn-accent-fg)',
        }}
      >
        <Check className="h-3 w-3" />
        <span>{preview.label}</span>
      </button>
    </div>
  );
}
