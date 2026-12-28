import { Activity, Cpu, Layers, Sliders } from 'lucide-react';
import type { UnifiedKeymapState } from '../services/protocol/types';
import type { ConnectedKeyboard } from '../types/keyboard';

interface AdvancedPanelProps {
  keyboard: ConnectedKeyboard | null;
  keymapState: UnifiedKeymapState;
  isLiveConnected: boolean;
}

export function AdvancedPanel({
  keyboard,
  keymapState,
  isLiveConnected,
}: AdvancedPanelProps) {
  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">设备能力与高级特性</h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--kn-text-muted)' }}>
            统一工作台根据当前接入固件分支（ZMK-Vial / ZMK Studio / DYA）自动呈现对应的扩展参数与硬件诊断
          </p>
        </div>

        {/* 0xFF69 Control HID Identity Card */}
        <div
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
          }}
        >
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold">
            <Cpu className="h-4 w-4" style={{ color: 'var(--kn-accent)' }} />
            <span>硬件自动识别状态（方案 A · 0xFF69 Control Raw HID）</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>型号</div>
              <div className="mt-1 font-semibold">{keyboard?.model ?? 'sofle (预览)'}</div>
            </div>
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>固件分支</div>
              <div className="mt-1 font-semibold">{keymapState.branch}</div>
            </div>
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>识别来源</div>
              <div className="mt-1 font-semibold">
                {keyboard
                  ? keyboard.identifiedBy === 'control-hid'
                    ? '0xFF69 精准报文'
                    : 'USB 特征兜底'
                  : '未连接'}
              </div>
            </div>
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>协议通道</div>
              <div className="mt-1 font-semibold">
                {isLiveConnected ? keymapState.capabilities.transportLabel : '离线预览'}
              </div>
            </div>
          </div>
        </div>

        {/* Branch-Specific Capability Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--kn-surface)',
              borderColor: 'var(--kn-border)',
            }}
          >
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold">
              <Layers className="h-4 w-4" style={{ color: 'var(--kn-accent)' }} />
              <span>ZMK-Vial 动态表容量</span>
            </div>
            {keymapState.branch === 'zmk-vial' ? (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>Macros 宏槽位：<b>{keymapState.macroCount ?? 16}</b></div>
                <div>Tap Dance 槽位：<b>{keymapState.tapDanceCount ?? 8}</b></div>
                <div>Combos 组合键：<b>{keymapState.comboCount ?? 8}</b></div>
                <div>Key Overrides：<b>{keymapState.keyOverrideCount ?? 4}</b></div>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                当前分支为 {keymapState.branch}，Vial 宏/Tap Dance 动态槽位仅在 <code>zmk-vial</code> 分支下启用。
              </p>
            )}
          </div>

          <div
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--kn-surface)',
              borderColor: 'var(--kn-border)',
            }}
          >
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold">
              <Sliders className="h-4 w-4" style={{ color: 'var(--kn-accent)' }} />
              <span>DYA / Studio 扩展模块探测</span>
            </div>
            {keymapState.branch === 'dya' ? (
              <div className="space-y-1.5 text-xs">
                <div>已注册 Behaviors：<b>{keymapState.dyaDetails?.behaviorsCount ?? '—'}</b></div>
                <div>
                  编码器运行时映射 (RSR)：
                  <b>{keymapState.dyaDetails?.hasRuntimeSensorRotate ? '已启用' : '使用默认回落'}</b>
                </div>
                <div>
                  指针/鼠标输入支持：
                  <b>{keymapState.dyaDetails?.hasPointingBehaviors ? '已启用' : '未启用'}</b>
                </div>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                接入 <code>DYA</code> 分支固件后，此处将自动探测 Runtime Sensor Rotate 与 DYA 扩展特性状态。
              </p>
            )}
          </div>
        </div>

        <div
          className="flex items-center gap-2 rounded-xl border px-4 py-3 text-xs"
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
            color: 'var(--kn-text-muted)',
          }}
        >
          <Activity className="h-4 w-4 shrink-0" style={{ color: 'var(--kn-accent)' }} />
          <span>
            Sofle 双编码器（左/右）顺逆时针绑定可在「键位布局」页直接点击画布中央的两个旋钮卡片进行修改。
          </span>
        </div>
      </div>
    </div>
  );
}
