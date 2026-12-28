import { Activity, Cpu, Layers, Sliders } from 'lucide-react';
import type { KeyboardLayoutDef } from '../data/layouts/types';
import { useI18n } from '../i18n';
import type { UnifiedKeymapState } from '../services/protocol/types';
import type { ConnectedKeyboard } from '../types/keyboard';

interface AdvancedPanelProps {
  keyboard: ConnectedKeyboard | null;
  layout: KeyboardLayoutDef;
  keymapState: UnifiedKeymapState;
  isLiveConnected: boolean;
}

export function AdvancedPanel({
  keyboard,
  layout,
  keymapState,
  isLiveConnected,
}: AdvancedPanelProps) {
  const { t } = useI18n();
  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{t.advanced.heading}</h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--kn-text-muted)' }}>
            {t.advanced.subtitle}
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
            <span>{t.advanced.identityHeader}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>{t.advanced.model}</div>
              <div className="mt-1 font-semibold">
                {keyboard?.model ?? `${layout.shortName} (${t.common.preview})`}
              </div>
            </div>
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>{t.advanced.branch}</div>
              <div className="mt-1 font-semibold">{keymapState.branch}</div>
            </div>
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>{t.advanced.identifiedBy}</div>
              <div className="mt-1 font-semibold">
                {keyboard
                  ? keyboard.identifiedBy === 'control-hid'
                    ? t.advanced.idControlHid
                    : t.advanced.idHeuristic
                  : t.common.notConnected}
              </div>
            </div>
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>{t.advanced.transport}</div>
              <div className="mt-1 font-semibold">
                {isLiveConnected ? keymapState.capabilities.transportLabel : t.common.offlinePreview}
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
              <span>{t.advanced.vialCardTitle}</span>
            </div>
            {keymapState.branch === 'zmk-vial' ? (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>{t.advanced.vialMacros}：<b>{keymapState.macros.length}</b></div>
                <div>{t.advanced.vialTapDance}：<b>{keymapState.tapDances.length}</b></div>
                <div>{t.advanced.vialCombos}：<b>{keymapState.combos.length}</b></div>
                <div>{t.advanced.vialOverrides}：<b>{keymapState.keyOverrides.length}</b></div>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                {t.advanced.vialUnavailable(keymapState.branch)}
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
              <span>{t.advanced.dyaCardTitle}</span>
            </div>
            {keymapState.branch === 'dya' ? (
              <div className="space-y-1.5 text-xs">
                <div>{t.advanced.dyaBehaviors}：<b>{keymapState.dyaDetails?.behaviorsCount ?? '—'}</b></div>
                <div>
                  {t.advanced.dyaRsr}：
                  <b>
                    {keymapState.dyaDetails?.hasRuntimeSensorRotate
                      ? t.advanced.dyaEnabled
                      : t.advanced.dyaRsrFallback}
                  </b>
                </div>
                <div>
                  {t.advanced.dyaPointing}：
                  <b>
                    {keymapState.dyaDetails?.hasPointingBehaviors
                      ? t.advanced.dyaEnabled
                      : t.advanced.dyaDisabled}
                  </b>
                </div>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                {t.advanced.dyaUnavailable}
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
          <span>{t.advanced.encoderTip(layout.hasEncoders, layout.shortName)}</span>
        </div>
      </div>
    </div>
  );
}
