import { useState } from 'react';
import { Check, Info, Plus, Save, Trash2 } from 'lucide-react';
import { createSoflePreviewCombos, SOFLE_KEYS } from '../data/layouts/sofle';
import { findActionById } from '../services/protocol/KeycodeCatalog';
import type { UnifiedCombo, UnifiedKeyAction, UnifiedKeymapState } from '../services/protocol/types';
import { ActionPickerModal } from './ActionPickerModal';

interface CombosPanelProps {
  keymapState: UnifiedKeymapState;
  isLiveConnected: boolean;
  onSaveCombo: (combo: UnifiedCombo) => Promise<void>;
}

const MINI_UNIT = 30;
const MINI_GAP = 3;

export function CombosPanel({
  keymapState,
  isLiveConnected,
  onSaveCombo,
}: CombosPanelProps) {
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
    : createSoflePreviewCombos(fallbackMode);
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
          <span className="text-xs font-semibold">Combos 组合键 ({combos.length})</span>
          {!isSupported ? (
            <span className="text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
              已置灰
            </span>
          ) : !isLiveConnected ? (
            <span className="text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
              预览
            </span>
          ) : null}
        </div>

        <div className="space-y-1.5">
          {combos.map((c, idx) => {
            const selected = idx === (activeCombo?.index ?? 0);
            const triggerLabel =
              c.mode === 'position'
                ? c.keyPositions.length
                  ? c.keyPositions.map((p) => SOFLE_KEYS[p]?.label ?? `#${p}`).join(' + ')
                  : '未设置触发键'
                : c.triggers.length
                  ? c.triggers.map((t) => t.label).join(' + ')
                  : '空槽位';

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
                    → {c.output.label}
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
              <div>
                当前固件分支（<b>{keymapState.branch}</b>）未启用运行时 Combo 接口（官方{' '}
                <b>ZMK Studio v0.3.0</b> 需在 <code>sofle.keymap</code> 编译定义），下列控件已置灰禁用。可在「固件刷机」中切换为{' '}
                <b>ZMK-Vial</b> 或 <b>DYA Studio</b> 分支启用实时配置。
              </div>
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
                      ? 'DYA 模式：点击下方 Sofle 物理按键位置作为同时按下的触发组合'
                      : 'Vial 模式：选择最多 4 个触发键码与 1 个输出键码'}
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
                    <span>清空</span>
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
                    <span>{saving ? '写入中...' : '应用到键盘'}</span>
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
                    触发键（最多 4 个，同时按下触发）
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
                              <span className="font-semibold">{trig.label}</span>
                              <span className="text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
                                Trigger {slot + 1}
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
                      <span className="font-semibold">{activeCombo.output.label}</span>
                      <span className="text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                        输出动作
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
                      点击 Sofle 键位选择物理触发位置（已选：
                      {activeCombo.keyPositions.map((p) => `#${p}`).join(', ') || '无'}）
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
                      <span style={{ color: 'var(--kn-text-muted)' }}>输出动作:</span>
                      <b>{activeCombo.output.label}</b>
                    </button>
                  </div>

                  {/* Mini Sofle Visual Position Picker */}
                  <div className="overflow-x-auto py-2">
                    <div
                      className="relative mx-auto"
                      style={{
                        width: `${15 * MINI_UNIT}px`,
                        height: `${5.6 * MINI_UNIT}px`,
                      }}
                    >
                      {SOFLE_KEYS.map((k) => {
                        const active = activeCombo.keyPositions.includes(k.pos);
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
                              backgroundColor: active ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                              borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                              color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
                            }}
                            className="flex cursor-pointer items-center justify-center rounded-md border text-[9px] font-medium"
                          >
                            {k.label}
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
        title={pickerTarget?.kind === 'output' ? '选择 Combo 输出键' : '选择 Combo 触发键'}
        capabilities={keymapState.capabilities}
        onClose={() => setPickerTarget(null)}
        onSelect={handleActionPicked}
      />
    </div>
  );
}
