import { useMemo, useState } from 'react';
import { Check, Info, Plus, Save, Trash2 } from 'lucide-react';
import { resolveActiveLayoutKeys } from '../data/layouts';
import type { KeyboardLayoutDef } from '../data/layouts/types';
import { useI18n } from '../i18n';
import { findActionById, formatActionLabels } from '../services/protocol/KeycodeCatalog';
import type { UnifiedCombo, UnifiedKeyAction, UnifiedKeymapState } from '../services/protocol/types';
import { ActionPickerModal } from './ActionPickerModal';

interface CombosPanelProps {
  layout: KeyboardLayoutDef;
  keymapState: UnifiedKeymapState;
  isLiveConnected: boolean;
  onSaveCombo: (combo: UnifiedCombo) => Promise<void>;
}

const MINI_UNIT = 30;
const MINI_GAP = 3;

export function CombosPanel({
  layout,
  keymapState,
  isLiveConnected,
  onSaveCombo,
}: CombosPanelProps) {
  const { locale, t } = useI18n();
  const activeKeys = useMemo(
    () => resolveActiveLayoutKeys(layout, keymapState.physicalLayouts),
    [layout, keymapState.physicalLayouts],
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [pickerTarget, setPickerTarget] = useState<
    { kind: 'trigger'; slot: number } | { kind: 'output' } | null
  >(null);
  const [saving, setSaving] = useState(false);

  const isSupported = keymapState.capabilities.hasCombos;
  const fallbackMode =
    keymapState.capabilities.comboTriggerMode === 'position' ? 'position' : 'keycode';
  const combos = keymapState.combos.length
    ? keymapState.combos
    : layout.createPreviewCombos(fallbackMode);
  const activeCombo = combos[selectedIndex] ?? combos[0] ?? null;

  async function updateAndSave(next: UnifiedCombo) {
    if (!isSupported) return;
    setSaving(true);
    try {
      await onSaveCombo(next);
    } finally {
      setSaving(false);
    }
  }

  function handleActionPicked(action: UnifiedKeyAction) {
    if (!isSupported || !activeCombo || !pickerTarget) return;
    if (pickerTarget.kind === 'output') {
      void updateAndSave({
        ...activeCombo,
        output: action,
        enabled: action.id !== 'KC_NO',
      });
      return;
    }

    const triggers = [...activeCombo.triggers];
    while (triggers.length <= pickerTarget.slot) {
      triggers.push(findActionById('KC_NO')!);
    }
    triggers[pickerTarget.slot] = action;
    const cleaned = triggers.filter((t) => t.id !== 'KC_NO');
    void updateAndSave({
      ...activeCombo,
      triggers: cleaned,
      enabled: cleaned.length >= 2 && activeCombo.output.id !== 'KC_NO',
    });
  }

  function togglePosition(pos: number) {
    if (!isSupported || !activeCombo) return;
    const exists = activeCombo.keyPositions.includes(pos);
    const nextPositions = exists
      ? activeCombo.keyPositions.filter((p) => p !== pos)
      : [...activeCombo.keyPositions, pos].slice(0, 4);
    void updateAndSave({
      ...activeCombo,
      keyPositions: nextPositions,
      enabled: nextPositions.length >= 2 && activeCombo.output.id !== 'KC_NO',
    });
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Left Sidebar: Combo Slots */}
      <aside
        className={`w-64 shrink-0 overflow-y-auto border-r p-3 transition ${
          isSupported ? '' : 'pointer-events-none select-none opacity-45 grayscale'
        }`}
        style={{
          backgroundColor: 'var(--kn-bg)',
          borderColor: 'var(--kn-border-subtle)',
        }}
      >
        <div className="mb-2.5 flex items-center justify-between px-1">
          <span className="text-xs font-semibold">{t.combos.title(combos.length)}</span>
          {!isSupported ? (
            <span className="text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
              {t.common.disabledBadge}
            </span>
          ) : !isLiveConnected ? (
            <span className="text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
              {t.common.preview}
            </span>
          ) : null}
        </div>

        <div className="space-y-1.5">
          {combos.map((c, idx) => {
            const selected = idx === (activeCombo?.index ?? 0);
            const triggerLabel =
              c.mode === 'position'
                ? c.keyPositions.length
                  ? c.keyPositions
                      .map((p) => {
                        const b = keymapState.layers[0]?.bindings[p];
                        if (b && b.id !== 'KC_TRNS' && b.id !== 'KC_NO') {
                          return formatActionLabels(b, locale).label;
                        }
                        return activeKeys[p]?.label ?? `#${p}`;
                      })
                      .join(' + ')
                  : t.combos.unsetTrigger
                : c.triggers.length
                  ? c.triggers.map((tItem) => formatActionLabels(tItem, locale).label).join(' + ')
                  : t.combos.emptyTrigger;

            return (
              <button
                key={c.index}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition"
                style={{
                  backgroundColor: selected ? 'var(--kn-surface-2)' : 'var(--kn-surface)',
                  borderColor: selected ? 'var(--kn-accent)' : 'var(--kn-border)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: c.enabled ? 'var(--kn-success)' : 'var(--kn-text-quiet)',
                      }}
                    />
                    <span className="truncate font-medium">
                      #{c.index} · {triggerLabel}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                    → {formatActionLabels(c.output, locale).label}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Editor */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {!isSupported && (
            <div
              className="flex items-start gap-2.5 rounded-xl border p-4 text-xs"
              style={{
                backgroundColor: 'rgba(210,156,92,0.08)',
                borderColor: 'rgba(210,156,92,0.35)',
                color: 'var(--kn-warning)',
              }}
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>{t.combos.unsupportedBanner(keymapState.branch)}</div>
            </div>
          )}

          {activeCombo && (
            <div
              className={`space-y-5 transition ${
                isSupported ? '' : 'pointer-events-none select-none opacity-45 grayscale'
              }`}
              aria-disabled={!isSupported}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">
                    Combo #{activeCombo.index}
                    {activeCombo.name ? ` · ${activeCombo.name}` : ''}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                    {activeCombo.mode === 'position'
                      ? t.combos.dyaHint(layout.shortName)
                      : t.combos.vialHint}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void updateAndSave({
                        ...activeCombo,
                        triggers: [],
                        keyPositions: [],
                        output: findActionById('KC_NO')!,
                        enabled: false,
                      })
                    }
                    className="flex cursor-pointer items-center gap-1 rounded-lg border px-3 py-1.5 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface)',
                      borderColor: 'var(--kn-border)',
                      color: 'var(--kn-text-muted)',
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.common.clear}</span>
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void updateAndSave(activeCombo)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--kn-accent)',
                      color: 'var(--kn-accent-fg)',
                    }}
                  >
                    {saving ? <Save className="h-3.5 w-3.5 animate-pulse" /> : <Check className="h-3.5 w-3.5" />}
                    <span>{saving ? t.common.saving : t.common.apply}</span>
                  </button>
                </div>
              </div>

              {/* Trigger Configuration */}
              {activeCombo.mode === 'keycode' ? (
                <div
                  className="rounded-2xl border p-5"
                  style={{
                    backgroundColor: 'var(--kn-surface)',
                    borderColor: 'var(--kn-border)',
                  }}
                >
                  <div className="mb-3 text-xs font-medium" style={{ color: 'var(--kn-text-muted)' }}>
                    {t.combos.triggersHeader}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {[0, 1, 2, 3].map((slot) => {
                      const trig = activeCombo.triggers[slot];
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setPickerTarget({ kind: 'trigger', slot })}
                          className="flex h-16 w-24 cursor-pointer flex-col items-center justify-center rounded-xl border text-xs transition hover:border-[var(--kn-accent)]"
                          style={{
                            backgroundColor: 'var(--kn-surface-2)',
                            borderColor: trig ? 'var(--kn-border)' : 'var(--kn-border-subtle)',
                            boxShadow: 'var(--kn-key-shadow)',
                          }}
                        >
                          {trig ? (
                            <>
                              <span className="font-semibold">
                                {formatActionLabels(trig, locale).label}
                              </span>
                              <span className="text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
                                {t.combos.triggerSlot(slot + 1)}
                              </span>
                            </>
                          ) : (
                            <Plus className="h-4 w-4" style={{ color: 'var(--kn-text-quiet)' }} />
                          )}
                        </button>
                      );
                    })}

                    <span className="px-2 text-base font-bold" style={{ color: 'var(--kn-accent)' }}>
                      →
                    </span>

                    <button
                      type="button"
                      onClick={() => setPickerTarget({ kind: 'output' })}
                      className="flex h-16 w-24 cursor-pointer flex-col items-center justify-center rounded-xl border text-xs transition"
                      style={{
                        backgroundColor: 'var(--kn-surface-2)',
                        borderColor: 'var(--kn-accent)',
                        boxShadow: 'var(--kn-key-shadow)',
                      }}
                    >
                      <span className="font-semibold">
                        {formatActionLabels(activeCombo.output, locale).label}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                        {t.combos.outputAction}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="space-y-4 rounded-2xl border p-5"
                  style={{
                    backgroundColor: 'var(--kn-surface)',
                    borderColor: 'var(--kn-border)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-medium" style={{ color: 'var(--kn-text-muted)' }}>
                      {t.combos.dyaSelectHint(
                        activeCombo.keyPositions.map((p) => `#${p}`).join(', '),
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setPickerTarget({ kind: 'output' })}
                      className="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--kn-surface-2)',
                        borderColor: 'var(--kn-accent)',
                      }}
                    >
                      <span style={{ color: 'var(--kn-text-muted)' }}>{t.combos.outputAction}:</span>
                      <b>{formatActionLabels(activeCombo.output, locale).label}</b>
                    </button>
                  </div>

                  {/* Mini Keyboard Visual Position Picker */}
                  <div className="overflow-x-auto py-2">
                    <div
                      className="relative mx-auto"
                      style={{
                        width: `${Math.max(1, ...activeKeys.map((k) => k.x + (k.w ?? 1))) * MINI_UNIT}px`,
                        height: `${(Math.max(1, ...activeKeys.map((k) => k.y + (k.h ?? 1))) + 0.3) * MINI_UNIT}px`,
                      }}
                    >
                      {activeKeys.map((k) => {
                        const active = activeCombo.keyPositions.includes(k.pos);
                        const baseAction = keymapState.layers[0]?.bindings[k.pos];
                        const keyLabel =
                          baseAction && baseAction.id !== 'KC_TRNS' && baseAction.id !== 'KC_NO'
                            ? formatActionLabels(baseAction, locale).label
                            : k.label;
                        let transform: string | undefined;
                        let transformOrigin: string | undefined;
                        if (k.r !== undefined) {
                          const ox = ((k.rx ?? k.x) - k.x) * MINI_UNIT;
                          const oy = ((k.ry ?? k.y) - k.y) * MINI_UNIT;
                          transformOrigin = `${ox}px ${oy}px`;
                          transform = `rotate(${k.r}deg)`;
                        }
                        return (
                          <button
                            key={k.pos}
                            type="button"
                            onClick={() => togglePosition(k.pos)}
                            style={{
                              position: 'absolute',
                              left: `${k.x * MINI_UNIT}px`,
                              top: `${k.y * MINI_UNIT}px`,
                              width: `${(k.w ?? 1) * MINI_UNIT - MINI_GAP}px`,
                              height: `${(k.h ?? 1) * MINI_UNIT - MINI_GAP}px`,
                              transform,
                              transformOrigin,
                              backgroundColor: active ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                              borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                              color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
                            }}
                            className="flex cursor-pointer items-center justify-center rounded-md border text-[9px] font-medium"
                          >
                            {keyLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ActionPickerModal
        open={isSupported && pickerTarget !== null}
        title={
          pickerTarget?.kind === 'output'
            ? t.combos.pickerOutputTitle
            : t.combos.pickerTriggerTitle
        }
        capabilities={keymapState.capabilities}
        onClose={() => setPickerTarget(null)}
        onSelect={handleActionPicked}
      />
    </div>
  );
}
