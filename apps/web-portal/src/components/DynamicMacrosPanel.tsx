import { useState } from 'react';
import { Check, Clock, Info, Keyboard, Plus, Save, Trash2, Type } from 'lucide-react';
import {
  createSoflePreviewKeyOverrides,
  createSoflePreviewMacros,
  createSoflePreviewTapDances,
} from '../data/layouts/sofle';
import { findActionById } from '../services/protocol/KeycodeCatalog';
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
  keymapState: UnifiedKeymapState;
  isLiveConnected: boolean;
  onSaveMacro: (macro: UnifiedMacro) => Promise<void>;
  onSaveTapDance: (td: UnifiedTapDance) => Promise<void>;
  onSaveKeyOverride: (ko: UnifiedKeyOverride) => Promise<void>;
}

type SubTab = 'macros' | 'tapdance' | 'overrides';

export function DynamicMacrosPanel({
  keymapState,
  isLiveConnected,
  onSaveMacro,
  onSaveTapDance,
  onSaveKeyOverride,
}: DynamicMacrosPanelProps) {
  const [subTab, setSubTab] = useState<SubTab>('macros');
  const [macroIdx, setMacroIdx] = useState(0);
  const [tdIdx, setTdIdx] = useState(0);
  const [koIdx, setKoIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  const [pickerState, setPickerState] = useState<
    | { kind: 'macro-step'; stepKind: 'tap' | 'down' | 'up' }
    | { kind: 'td-field'; field: 'onTap' | 'onHold' | 'onDoubleTap' | 'onTapHold' }
    | { kind: 'ko-field'; field: 'trigger' | 'replacement' }
    | null
  >(null);

  const macrosSupported = keymapState.capabilities.hasMacros;
  const tapDanceSupported = keymapState.capabilities.hasTapDance;
  const overridesSupported = keymapState.capabilities.hasKeyOverrides;

  const macrosList = keymapState.macros.length
    ? keymapState.macros
    : createSoflePreviewMacros();
  const tapDancesList = keymapState.tapDances.length
    ? keymapState.tapDances
    : createSoflePreviewTapDances();
  const keyOverridesList = keymapState.keyOverrides.length
    ? keymapState.keyOverrides
    : createSoflePreviewKeyOverrides();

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
      void saveCurrentTd({
        ...activeTd,
        [pickerState.field]: action,
      });
    } else if (pickerState.kind === 'ko-field' && activeKo && overridesSupported) {
      void saveCurrentKo({
        ...activeKo,
        [pickerState.field]: action,
      });
    }
  }

  const currentUnsupportedMessage =
    subTab === 'macros' && !macrosSupported
      ? `当前固件分支（${keymapState.branch}）未启用运行时 Macros 接口，下列控件已置灰禁用；可切换至 ZMK-Vial 或 DYA Studio 分支使用。`
      : subTab === 'tapdance' && !tapDanceSupported
        ? `当前固件分支（${keymapState.branch}）不支持 Tap Dance 运行时编辑，下列控件已置灰禁用；请切换至 ZMK-Vial 分支。`
        : subTab === 'overrides' && !overridesSupported
          ? `当前固件分支（${keymapState.branch}）不支持 Key Overrides 运行时编辑，下列控件已置灰禁用；请切换至 ZMK-Vial 分支。`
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
                label: `Macros 宏 (${macrosList.length})`,
                supported: macrosSupported,
              },
              {
                id: 'tapdance',
                label: `Tap Dance 连击 (${tapDancesList.length})`,
                supported: tapDanceSupported,
              },
              {
                id: 'overrides',
                label: `Key Overrides 覆写 (${keyOverridesList.length})`,
                supported: overridesSupported,
              },
            ] as Array<{ id: SubTab; label: string; supported: boolean }>
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                title={!t.supported ? '当前分支不支持此项（点击可查看置灰界面）' : undefined}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs transition ${
                  t.supported ? '' : 'opacity-45'
                }`}
                style={{
                  backgroundColor: active ? 'var(--kn-surface)' : 'transparent',
                  borderColor: active ? 'var(--kn-accent)' : 'transparent',
                  color: active ? 'var(--kn-text)' : 'var(--kn-text-muted)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                <span>{t.label}</span>
                {!t.supported && (
                  <span
                    className="rounded px-1 text-[9px]"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      color: 'var(--kn-text-quiet)',
                    }}
                  >
                    未支持
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!isLiveConnected && (
          <span className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>
            离线预览（键位页绑定 M(0)/TD(0) 后生效）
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
                    {m.steps.length} 步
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
                    在「键位布局」里将任意按键设为 <code>M({activeMacro.index})</code> 即可触发此宏序列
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
                  <span>{saving ? '写入中...' : '保存宏'}</span>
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
                  <span>+ 文本</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerState({ kind: 'macro-step', stepKind: 'tap' })}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  <span>+ 按键 Tap</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerState({ kind: 'macro-step', stepKind: 'down' })}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ 按下 Down</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerState({ kind: 'macro-step', stepKind: 'up' })}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs"
                  style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ 松开 Up</span>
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
                  <span>+ 延时 ms</span>
                </button>
              </div>

              {/* Steps List */}
              <div className="space-y-2">
                {activeMacro.steps.length === 0 && (
                  <div
                    className="rounded-xl border border-dashed p-6 text-center text-xs"
                    style={{ borderColor: 'var(--kn-border)', color: 'var(--kn-text-quiet)' }}
                  >
                    暂无宏步骤，点击上方按钮添加文本、按键或延时。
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
                          placeholder="输入 ASCII 文本..."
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
                          <span style={{ color: 'var(--kn-text-muted)' }}>延时 (ms):</span>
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
                          <b>{step.action.label}</b>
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
      {subTab === 'tapdance' && activeTd && (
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
              {tapDancesList.map((td, i) => (
                    <button
                      key={td.index}
                      type="button"
                      onClick={() => setTdIdx(i)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs"
                      style={{
                        backgroundColor: i === tdIdx ? 'var(--kn-surface-2)' : 'var(--kn-surface)',
                        borderColor: i === tdIdx ? 'var(--kn-accent)' : 'var(--kn-border)',
                      }}
                    >
                      <span className="font-medium">TD({td.index})</span>
                      <span className="truncate text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                        {td.onTap.label} / {td.onHold.label}
                      </span>
                    </button>
                  ))}
                </div>
              </aside>

              <div className="flex-1 overflow-y-auto p-6">
                <div className="mx-auto max-w-3xl space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-semibold">Tap Dance TD({activeTd.index})</h2>
                      <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                        在「键位布局」绑定 <code>TD({activeTd.index})</code> 后生效
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveCurrentTd(activeTd)}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium"
                      style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>保存 Tap Dance</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(
                      [
                        { field: 'onTap', label: '单击 On Tap' },
                        { field: 'onHold', label: '长按 On Hold' },
                        { field: 'onDoubleTap', label: '双击 Double Tap' },
                        { field: 'onTapHold', label: '单击后长按 Tap+Hold' },
                      ] as const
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
                        <span className="text-sm font-semibold">{activeTd[item.field].label}</span>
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
                    <span>判定阈值 Tapping Term (ms)</span>
                    <input
                      type="number"
                      min={50}
                      max={1000}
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
                        {ko.trigger.label} → {ko.replacement.label}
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
                      {activeKo.enabled ? '已启用' : '已禁用'}
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setPickerState({ kind: 'ko-field', field: 'trigger' })}
                      className="flex h-16 w-32 cursor-pointer flex-col items-center justify-center rounded-xl border text-xs"
                      style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                    >
                      <span className="font-semibold">{activeKo.trigger.label}</span>
                      <span className="text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>触发键</span>
                    </button>
                    <span className="text-base font-bold" style={{ color: 'var(--kn-accent)' }}>→</span>
                    <button
                      type="button"
                      onClick={() => setPickerState({ kind: 'ko-field', field: 'replacement' })}
                      className="flex h-16 w-32 cursor-pointer flex-col items-center justify-center rounded-xl border text-xs"
                      style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-accent)' }}
                    >
                      <span className="font-semibold">{activeKo.replacement.label}</span>
                      <span className="text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>替换输出</span>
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
                      清空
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
