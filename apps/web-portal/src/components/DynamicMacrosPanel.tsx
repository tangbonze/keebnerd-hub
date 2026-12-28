import { useState } from 'react';
import { Check, Clock, Info, Keyboard, Plus, Save, Trash2, Type } from 'lucide-react';
import type { KeyboardLayoutDef } from '../data/layouts/types';
import { useI18n } from '../i18n';
import { findActionById, formatActionLabels } from '../services/protocol/KeycodeCatalog';
import type {
  UnifiedKeyAction,
  UnifiedKeyOverride,
  UnifiedKeymapState,
  UnifiedMacro,
  UnifiedMacroStep,
  UnifiedTapDance,
} from '../services/protocol/types';
import { ActionPickerModal } from './ActionPickerModal';

interface DynamicMacrosPanelProps {
  layout: KeyboardLayoutDef;
  keymapState: UnifiedKeymapState;
  isLiveConnected: boolean;
  onSaveMacro: (macro: UnifiedMacro) => Promise<void>;
  onSaveTapDance: (td: UnifiedTapDance) => Promise<void>;
  onCreateTapDance?: (name: string) => Promise<UnifiedTapDance | null>;
  onDeleteTapDance?: (index: number) => Promise<void>;
  onSaveKeyOverride: (ko: UnifiedKeyOverride) => Promise<void>;
}

type SubTab = 'macros' | 'tapdance' | 'overrides';

export function DynamicMacrosPanel({
  layout,
  keymapState,
  isLiveConnected,
  onSaveMacro,
  onSaveTapDance,
  onCreateTapDance,
  onDeleteTapDance,
  onSaveKeyOverride,
}: DynamicMacrosPanelProps) {
  const { locale, t } = useI18n();
  const [subTab, setSubTab] = useState<SubTab>('macros');
  const [macroIdx, setMacroIdx] = useState(0);
  const [tdIdx, setTdIdx] = useState(0);
  const [koIdx, setKoIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  const [pickerState, setPickerState] = useState<
    | { kind: 'macro-step'; stepKind: 'tap' | 'down' | 'up' }
    | {
        kind: 'td-field';
        field: 'onTap' | 'onHold' | 'onDoubleTap' | 'onTapHold' | 'onTripleTap';
      }
    | { kind: 'ko-field'; field: 'trigger' | 'replacement' }
    | null
  >(null);

  const isDya = keymapState.branch === 'dya';
  const macrosSupported = keymapState.capabilities.hasMacros;
  const tapDanceSupported = keymapState.capabilities.hasTapDance;
  const overridesSupported = keymapState.capabilities.hasKeyOverrides;

  const macrosList = keymapState.macros.length
    ? keymapState.macros
    : layout.createPreviewMacros();
  const tapDancesList =
    isDya && isLiveConnected
      ? keymapState.tapDances
      : keymapState.tapDances.length
        ? keymapState.tapDances
        : layout.createPreviewTapDances();
  const keyOverridesList = keymapState.keyOverrides.length
    ? keymapState.keyOverrides
    : layout.createPreviewKeyOverrides();

  const activeMacro = macrosList[macroIdx] ?? macrosList[0] ?? null;
  const activeTd = tapDancesList[tdIdx] ?? tapDancesList[0] ?? null;
  const activeKo = keyOverridesList[koIdx] ?? keyOverridesList[0] ?? null;

  async function saveCurrentMacro(next: UnifiedMacro) {
    if (!macrosSupported) return;
    setSaving(true);
    try {
      await onSaveMacro(next);
    } finally {
      setSaving(false);
    }
  }

  async function saveCurrentTd(next: UnifiedTapDance) {
    if (!tapDanceSupported) return;
    setSaving(true);
    try {
      await onSaveTapDance(next);
    } finally {
      setSaving(false);
    }
  }

  async function saveCurrentKo(next: UnifiedKeyOverride) {
    if (!overridesSupported) return;
    setSaving(true);
    try {
      await onSaveKeyOverride(next);
    } finally {
      setSaving(false);
    }
  }

  function handleActionPicked(action: UnifiedKeyAction) {
    if (!pickerState) return;
    if (pickerState.kind === 'macro-step' && activeMacro && macrosSupported) {
      const nextStep: UnifiedMacroStep = { type: pickerState.stepKind, action };
      void saveCurrentMacro({
        ...activeMacro,
        steps: [...activeMacro.steps, nextStep],
      });
    } else if (pickerState.kind === 'td-field' && activeTd && tapDanceSupported) {
      if (isDya && action.id.startsWith('TD_')) return;
      const next: UnifiedTapDance = {
        ...activeTd,
        [pickerState.field]: action,
      };
      if (isDya) {
        if (pickerState.field === 'onDoubleTap' && action.id === 'KC_NO') {
          next.onTripleTap = action;
        }
        if (
          pickerState.field === 'onTripleTap' &&
          action.id !== 'KC_NO' &&
          next.onDoubleTap.id === 'KC_NO'
        ) {
          next.onDoubleTap = action;
        }
        if (next.onTap.id === 'KC_NO') {
          return;
        }
      }
      void saveCurrentTd(next);
    } else if (pickerState.kind === 'ko-field' && activeKo && overridesSupported) {
      void saveCurrentKo({
        ...activeKo,
        [pickerState.field]: action,
      });
    }
  }

  const currentUnsupportedMessage =
    subTab === 'macros' && !macrosSupported
      ? t.dynamic.unsupportedMacros(keymapState.branch)
      : subTab === 'tapdance' && !tapDanceSupported
        ? t.dynamic.unsupportedTapDance(keymapState.branch)
        : subTab === 'overrides' && !overridesSupported
          ? t.dynamic.unsupportedOverrides(keymapState.branch)
          : null;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Sub-header */}
      <div
        className="flex items-center justify-between border-b px-6 py-2.5"
        style={{ backgroundColor: 'var(--kn-bg)', borderColor: 'var(--kn-border-subtle)' }}
      >
        <div className="flex items-center gap-1.5">
          {(
            [
              {
                id: 'macros',
                label: t.dynamic.subTabs.macros(macrosList.length),
                supported: macrosSupported,
              },
              {
                id: 'tapdance',
                label: t.dynamic.subTabs.tapdance(tapDancesList.length),
                supported: tapDanceSupported,
              },
              {
                id: 'overrides',
                label: t.dynamic.subTabs.overrides(keyOverridesList.length),
                supported: overridesSupported,
              },
            ] as Array<{ id: SubTab; label: string; supported: boolean }>
          ).map((subItem) => {
            const active = subTab === subItem.id;
            return (
              <button
                key={subItem.id}
                type="button"
                onClick={() => setSubTab(subItem.id)}
                title={!subItem.supported ? t.dynamic.subTabDisabledTip : undefined}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs transition ${
                  subItem.supported ? '' : 'opacity-45'
                }`}
                style={{
                  backgroundColor: active ? 'var(--kn-surface)' : 'transparent',
                  borderColor: active ? 'var(--kn-accent)' : 'transparent',
                  color: active ? 'var(--kn-text)' : 'var(--kn-text-muted)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                <span>{subItem.label}</span>
                {!subItem.supported && (
                  <span
                    className="rounded px-1 text-[9px]"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      color: 'var(--kn-text-quiet)',
                    }}
                  >
                    {t.common.unsupported}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!isLiveConnected && (
          <span className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>
            {t.dynamic.offlineNote}
          </span>
        )}
      </div>

      {currentUnsupportedMessage && (
        <div className="px-6 pt-4">
          <div
            className="mx-auto flex max-w-4xl items-start gap-2.5 rounded-xl border p-3.5 text-xs"
            style={{
              backgroundColor: 'rgba(210,156,92,0.08)',
              borderColor: 'rgba(210,156,92,0.35)',
              color: 'var(--kn-warning)',
            }}
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>{currentUnsupportedMessage}</div>
          </div>
        </div>
      )}

      {/* Macros Tab */}
      {subTab === 'macros' && activeMacro && (
        <div
          className={`flex flex-1 overflow-hidden transition ${
            macrosSupported ? '' : 'pointer-events-none select-none opacity-45 grayscale'
          }`}
          aria-disabled={!macrosSupported}
        >
          <aside
            className="w-56 shrink-0 overflow-y-auto border-r p-3"
            style={{ backgroundColor: 'var(--kn-bg)', borderColor: 'var(--kn-border-subtle)' }}
          >
            <div className="space-y-1.5">
              {macrosList.map((m, i) => (
                <button
                  key={m.index}
                  type="button"
                  onClick={() => setMacroIdx(i)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs"
                  style={{
                    backgroundColor: i === macroIdx ? 'var(--kn-surface-2)' : 'var(--kn-surface)',
                    borderColor: i === macroIdx ? 'var(--kn-accent)' : 'var(--kn-border)',
                  }}
                >
                  <span className="font-medium">
                    M({m.index}) · {m.name}
                  </span>
                  <span className="text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
                    {t.dynamic.stepsCount(m.steps.length)}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          <div className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">
                    Macro M({activeMacro.index})
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                    {t.dynamic.macroHint(activeMacro.index)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveCurrentMacro(activeMacro)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--kn-accent)',
                    color: 'var(--kn-accent-fg)',
                  }}
                >
                  {saving ? <Save className="h-3.5 w-3.5 animate-pulse" /> : <Check className="h-3.5 w-3.5" />}
                  <span>{saving ? t.common.saving : t.dynamic.saveMacro}</span>
                </button>
              </div>

              {/* Add Step Controls */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void saveCurrentMacro({
                      ...activeMacro,
                      steps: [...activeMacro.steps, { type: 'text', text: '' }],
                    })
                  }
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <Type className="h-3.5 w-3.5" />
                  <span>{t.dynamic.addText}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerState({ kind: 'macro-step', stepKind: 'tap' })}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  <span>{t.dynamic.addTap}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerState({ kind: 'macro-step', stepKind: 'down' })}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.dynamic.addDown}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerState({ kind: 'macro-step', stepKind: 'up' })}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.dynamic.addUp}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void saveCurrentMacro({
                      ...activeMacro,
                      steps: [...activeMacro.steps, { type: 'delay', ms: 50 }],
                    })
                  }
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{t.dynamic.addDelay}</span>
                </button>
              </div>

              {/* Steps List */}
              <div className="space-y-2">
                {activeMacro.steps.length === 0 && (
                  <div
                    className="rounded-xl border border-dashed p-6 text-center text-xs"
                    style={{ borderColor: 'var(--kn-border)', color: 'var(--kn-text-quiet)' }}
                  >
                    {t.dynamic.noSteps}
                  </div>
                )}

                {activeMacro.steps.map((step, sIdx) => (
                  <div
                    key={sIdx}
                    className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface)',
                      borderColor: 'var(--kn-border)',
                    }}
                  >
                    <div className="flex flex-1 items-center gap-3">
                      <span className="font-mono text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
                        #{sIdx + 1}
                      </span>

                      {step.type === 'text' && (
                        <input
                          type="text"
                          value={step.text}
                          placeholder={t.dynamic.textPlaceholder}
                          onChange={(e) => {
                            const steps = activeMacro.steps.map((st, idx) =>
                              idx === sIdx ? { type: 'text' as const, text: e.target.value } : st,
                            );
                            void saveCurrentMacro({ ...activeMacro, steps });
                          }}
                          className="flex-1 rounded-lg border px-2.5 py-1 text-xs"
                          style={{
                            backgroundColor: 'var(--kn-surface-2)',
                            borderColor: 'var(--kn-border)',
                          }}
                        />
                      )}

                      {step.type === 'delay' && (
                        <label className="flex items-center gap-2">
                          <span style={{ color: 'var(--kn-text-muted)' }}>{t.dynamic.delayLabel}</span>
                          <input
                            type="number"
                            min={1}
                            max={10000}
                            value={step.ms}
                            onChange={(e) => {
                              const ms = Number.parseInt(e.target.value, 10) || 0;
                              const steps = activeMacro.steps.map((st, idx) =>
                                idx === sIdx ? { type: 'delay' as const, ms } : st,
                              );
                              void saveCurrentMacro({ ...activeMacro, steps });
                            }}
                            className="w-24 rounded-lg border px-2.5 py-1 font-mono text-xs"
                            style={{
                              backgroundColor: 'var(--kn-surface-2)',
                              borderColor: 'var(--kn-border)',
                            }}
                          />
                        </label>
                      )}

                      {(step.type === 'tap' || step.type === 'down' || step.type === 'up') && (
                        <div className="flex items-center gap-2">
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] uppercase"
                            style={{
                              backgroundColor: 'var(--kn-surface-2)',
                              color: 'var(--kn-accent)',
                            }}
                          >
                            {step.type}
                          </span>
                          <b>{formatActionLabels(step.action, locale).label}</b>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const steps = activeMacro.steps.filter((_, idx) => idx !== sIdx);
                        void saveCurrentMacro({ ...activeMacro, steps });
                      }}
                      className="cursor-pointer rounded p-1 hover:opacity-80"
                      style={{ color: 'var(--kn-text-quiet)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tap Dance Tab */}
      {subTab === 'tapdance' && (
        <div
          className={`flex flex-1 overflow-hidden transition ${
            tapDanceSupported ? '' : 'pointer-events-none select-none opacity-45 grayscale'
          }`}
          aria-disabled={!tapDanceSupported}
        >
          <aside
            className="w-56 shrink-0 overflow-y-auto border-r p-3"
            style={{ backgroundColor: 'var(--kn-bg)', borderColor: 'var(--kn-border-subtle)' }}
          >
            <div className="space-y-1.5">
              {isDya && onCreateTapDance && tapDancesList.length < 16 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    void (async () => {
                      setSaving(true);
                      try {
                        const created = await onCreateTapDance(`TapDance ${tapDancesList.length}`);
                        if (created) setTdIdx(tapDancesList.length);
                      } finally {
                        setSaving(false);
                      }
                    })();
                  }}
                  className="mb-2 flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-dashed px-3 py-2 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--kn-surface)',
                    borderColor: 'var(--kn-accent)',
                    color: 'var(--kn-accent)',
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.dynamic.tdAdd}</span>
                </button>
              )}
              {tapDancesList.map((td, i) => (
                <button
                  key={td.index}
                  type="button"
                  onClick={() => setTdIdx(i)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs"
                  style={{
                    backgroundColor: i === tdIdx ? 'var(--kn-surface-2)' : 'var(--kn-surface)',
                    borderColor: i === tdIdx ? 'var(--kn-accent)' : 'var(--kn-border)',
                  }}
                >
                  <span className="shrink-0 font-medium">
                    TD({td.index}){td.name ? ` · ${td.name}` : ''}
                  </span>
                  <span className="truncate text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                    {isDya
                      ? `${formatActionLabels(td.onTap, locale).label} / ${formatActionLabels(td.onDoubleTap, locale).label}`
                      : `${formatActionLabels(td.onTap, locale).label} / ${formatActionLabels(td.onHold, locale).label}`}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          <div className="flex-1 overflow-y-auto p-6">
            {activeTd ? (
              <div className="mx-auto max-w-3xl space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold">
                      Tap Dance TD({activeTd.index})
                      {activeTd.name ? ` · ${activeTd.name}` : ''}
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                      {t.dynamic.tdHint(activeTd.index)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isDya && onDeleteTapDance && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          void (async () => {
                            setSaving(true);
                            try {
                              await onDeleteTapDance(activeTd.index);
                              setTdIdx(Math.max(0, tdIdx - 1));
                            } finally {
                              setSaving(false);
                            }
                          })();
                        }}
                        className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs"
                        style={{
                          backgroundColor: 'var(--kn-surface)',
                          borderColor: 'var(--kn-border)',
                          color: 'var(--kn-text-muted)',
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving || (isDya && activeTd.onTap.id === 'KC_NO')}
                      title={
                        isDya && activeTd.onTap.id === 'KC_NO' ? t.dynamic.tdSingleRequired : undefined
                      }
                      onClick={() => void saveCurrentTd(activeTd)}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium disabled:opacity-45"
                      style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{t.dynamic.saveTd}</span>
                    </button>
                  </div>
                </div>

                {isDya && activeTd.onTap.id === 'KC_NO' && (
                  <div
                    className="rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: 'rgba(210,156,92,0.08)',
                      borderColor: 'rgba(210,156,92,0.35)',
                      color: 'var(--kn-warning)',
                    }}
                  >
                    {t.dynamic.tdSingleRequired}
                  </div>
                )}

                <div className={`grid grid-cols-2 gap-3 ${isDya ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
                  {(isDya
                    ? [
                        {
                          field: 'onTap' as const,
                          label: t.dynamic.tdFields.onSingleTap,
                          action: activeTd.onTap,
                        },
                        {
                          field: 'onDoubleTap' as const,
                          label: t.dynamic.tdFields.onDoubleTap,
                          action: activeTd.onDoubleTap,
                        },
                        {
                          field: 'onTripleTap' as const,
                          label: t.dynamic.tdFields.onTripleTap,
                          action: activeTd.onTripleTap ?? findActionById('KC_NO')!,
                        },
                      ]
                    : [
                        {
                          field: 'onTap' as const,
                          label: t.dynamic.tdFields.onTap,
                          action: activeTd.onTap,
                        },
                        {
                          field: 'onHold' as const,
                          label: t.dynamic.tdFields.onHold,
                          action: activeTd.onHold,
                        },
                        {
                          field: 'onDoubleTap' as const,
                          label: t.dynamic.tdFields.onDoubleTap,
                          action: activeTd.onDoubleTap,
                        },
                        {
                          field: 'onTapHold' as const,
                          label: t.dynamic.tdFields.onTapHold,
                          action: activeTd.onTapHold,
                        },
                      ]
                  ).map((item) => (
                    <button
                      key={item.field}
                      type="button"
                      onClick={() => setPickerState({ kind: 'td-field', field: item.field })}
                      className="flex cursor-pointer flex-col items-center justify-center rounded-xl border p-4 text-xs transition hover:border-[var(--kn-accent)]"
                      style={{
                        backgroundColor: 'var(--kn-surface)',
                        borderColor: 'var(--kn-border)',
                        boxShadow: 'var(--kn-key-shadow)',
                      }}
                    >
                      <span className="text-sm font-semibold">
                        {formatActionLabels(item.action, locale).label}
                      </span>
                      <span className="mt-1 text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>

                <label
                  className="flex items-center justify-between rounded-xl border px-4 py-3 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <span>{isDya ? t.dynamic.tdIntervalGlobal : t.dynamic.tappingTerm}</span>
                  <input
                    type="number"
                    min={isDya ? 1 : 50}
                    max={isDya ? 2000 : 1000}
                    value={activeTd.tappingTerm}
                    onChange={(e) =>
                      void saveCurrentTd({
                        ...activeTd,
                        tappingTerm: Number.parseInt(e.target.value, 10) || 200,
                      })
                    }
                    className="w-24 rounded-lg border px-2.5 py-1 font-mono text-xs"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  />
                </label>
              </div>
            ) : (
              <div
                className="mx-auto flex max-w-md flex-col items-center justify-center gap-3 rounded-2xl border p-8 text-center text-xs"
                style={{
                  backgroundColor: 'var(--kn-surface)',
                  borderColor: 'var(--kn-border)',
                  color: 'var(--kn-text-muted)',
                }}
              >
                <p>{t.dynamic.tdEmpty}</p>
                {onCreateTapDance && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onCreateTapDance('TapDance 0')}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
                    style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.dynamic.tdAdd}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Key Overrides Tab */}
      {subTab === 'overrides' && activeKo && (
        <div
          className={`flex flex-1 overflow-hidden transition ${
            overridesSupported ? '' : 'pointer-events-none select-none opacity-45 grayscale'
          }`}
          aria-disabled={!overridesSupported}
        >
          <aside
            className="w-56 shrink-0 overflow-y-auto border-r p-3"
            style={{ backgroundColor: 'var(--kn-bg)', borderColor: 'var(--kn-border-subtle)' }}
          >
            <div className="space-y-1.5">
              {keyOverridesList.map((ko, i) => (
                    <button
                      key={ko.index}
                      type="button"
                      onClick={() => setKoIdx(i)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs"
                      style={{
                        backgroundColor: i === koIdx ? 'var(--kn-surface-2)' : 'var(--kn-surface)',
                        borderColor: i === koIdx ? 'var(--kn-accent)' : 'var(--kn-border)',
                      }}
                    >
                      <span className="font-medium">
                        Override #{ko.index}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                        {formatActionLabels(ko.trigger, locale).label} →{' '}
                        {formatActionLabels(ko.replacement, locale).label}
                      </span>
                    </button>
                  ))}
                </div>
              </aside>

              <div className="flex-1 overflow-y-auto p-6">
                <div className="mx-auto max-w-3xl space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold">Key Override #{activeKo.index}</h2>
                    <button
                      type="button"
                      onClick={() => void saveCurrentKo({ ...activeKo, enabled: !activeKo.enabled })}
                      className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs"
                      style={{
                        backgroundColor: activeKo.enabled ? 'var(--kn-accent)' : 'var(--kn-surface)',
                        borderColor: activeKo.enabled ? 'var(--kn-accent)' : 'var(--kn-border)',
                        color: activeKo.enabled ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
                      }}
                    >
                      {activeKo.enabled ? t.common.enabled : t.common.disabled}
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setPickerState({ kind: 'ko-field', field: 'trigger' })}
                      className="flex h-16 w-32 cursor-pointer flex-col items-center justify-center rounded-xl border text-xs"
                      style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                    >
                      <span className="font-semibold">
                        {formatActionLabels(activeKo.trigger, locale).label}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>{t.dynamic.koTrigger}</span>
                    </button>
                    <span className="text-base font-bold" style={{ color: 'var(--kn-accent)' }}>→</span>
                    <button
                      type="button"
                      onClick={() => setPickerState({ kind: 'ko-field', field: 'replacement' })}
                      className="flex h-16 w-32 cursor-pointer flex-col items-center justify-center rounded-xl border text-xs"
                      style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-accent)' }}
                    >
                      <span className="font-semibold">
                        {formatActionLabels(activeKo.replacement, locale).label}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>{t.dynamic.koOutput}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void saveCurrentKo({
                          ...activeKo,
                          trigger: findActionById('KC_NO')!,
                          replacement: findActionById('KC_NO')!,
                          enabled: false,
                        })
                      }
                      className="ml-auto cursor-pointer rounded-lg border px-3 py-1.5 text-xs"
                      style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                    >
                      {t.common.clear}
                    </button>
                  </div>
                </div>
              </div>
        </div>
      )}

      <ActionPickerModal
        open={
          pickerState !== null &&
          ((pickerState.kind === 'macro-step' && macrosSupported) ||
            (pickerState.kind === 'td-field' && tapDanceSupported) ||
            (pickerState.kind === 'ko-field' && overridesSupported))
        }
        capabilities={keymapState.capabilities}
        onClose={() => setPickerState(null)}
        onSelect={handleActionPicked}
      />
    </div>
  );
}
