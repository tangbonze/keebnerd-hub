import { useEffect, useState } from 'react';
import {
  Activity,
  Bluetooth,
  Cpu,
  Layers,
  RotateCcw,
  Save,
  Sliders,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { KeyboardLayoutDef } from '../data/layouts/types';
import { useI18n } from '../i18n';
import type { UnifiedKeymapState, UnifiedQmkSettings } from '../services/protocol/types';
import type { ConnectedKeyboard } from '../types/keyboard';

interface AdvancedPanelProps {
  keyboard: ConnectedKeyboard | null;
  layout: KeyboardLayoutDef;
  keymapState: UnifiedKeymapState;
  isLiveConnected: boolean;
  onSaveQmkSettings: (settings: UnifiedQmkSettings) => Promise<void>;
  onResetQmkSettings: () => Promise<void>;
  onSwitchBleProfile: (index: number) => Promise<void>;
  onSetBleProfileName: (index: number, name: string) => Promise<void>;
  onUnpairBleProfile: (index: number) => Promise<void>;
  onSetOutputPriority: (priority: 'usb' | 'ble') => Promise<void>;
  onForgetSplitBond: () => Promise<void>;
}

const MAGIC_FLAGS = [
  { bit: 1 << 0, key: 'swapCtlCaps' as const },
  { bit: 1 << 1, key: 'capsToCtl' as const },
  { bit: 1 << 2, key: 'swapLAltGui' as const },
  { bit: 1 << 3, key: 'swapRAltGui' as const },
  { bit: 1 << 4, key: 'noGui' as const },
  { bit: 1 << 5, key: 'swapGrvEsc' as const },
  { bit: 1 << 6, key: 'swapBslsBsp' as const },
  { bit: 1 << 8, key: 'swapLCtlGui' as const },
  { bit: 1 << 9, key: 'swapRCtlGui' as const },
];

const DEFAULT_QMK: UnifiedQmkSettings = {
  supportedQsids: [1, 2, 5, 6, 18, 21],
  graveEscOverride: 0,
  comboTermMs: 50,
  oskTapToggle: 0,
  oskTimeoutMs: 1000,
  tapCodeDelayMs: 10,
  magicFlags: 0,
};

export function AdvancedPanel({
  keyboard,
  layout,
  keymapState,
  isLiveConnected,
  onSaveQmkSettings,
  onResetQmkSettings,
  onSwitchBleProfile,
  onSetBleProfileName,
  onUnpairBleProfile,
  onSetOutputPriority,
  onForgetSplitBond,
}: AdvancedPanelProps) {
  const { t } = useI18n();
  const [qmkDraft, setQmkDraft] = useState<UnifiedQmkSettings>(
    () => keymapState.qmkSettings ?? DEFAULT_QMK,
  );
  const [qmkSaving, setQmkSaving] = useState(false);
  const [bleBusy, setBleBusy] = useState(false);
  const [bleNameDrafts, setBleNameDrafts] = useState<Record<number, string>>({});

  useEffect(() => {
    setQmkDraft(keymapState.qmkSettings ?? DEFAULT_QMK);
  }, [keymapState.qmkSettings]);

  useEffect(() => {
    const next: Record<number, string> = {};
    for (const p of keymapState.bleState?.profiles ?? []) {
      next[p.index] = p.name;
    }
    setBleNameDrafts(next);
  }, [keymapState.bleState]);

  const qmkSupported = keymapState.capabilities.supportsQmkSettings;
  const bleSupported = keymapState.capabilities.supportsBleMgmt;
  const bleState = keymapState.bleState ?? {
    profiles: [
      { index: 0, name: 'Profile 1', address: '00:00:00:00:00:00', isConnected: false, isOpen: true, isActive: true },
      { index: 1, name: 'Profile 2', address: '00:00:00:00:00:00', isConnected: false, isOpen: true, isActive: false },
      { index: 2, name: 'Profile 3', address: '00:00:00:00:00:00', isConnected: false, isOpen: true, isActive: false },
      { index: 3, name: 'Profile 4', address: '00:00:00:00:00:00', isConnected: false, isOpen: true, isActive: false },
    ],
    maxProfiles: 4,
    outputPriority: 'usb' as const,
  };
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

        {/* QMK Runtime Settings Card (zmk-vial only; greyed out on zmk-studio / dya) */}
        <div
          className={`rounded-2xl border p-5 transition ${
            qmkSupported ? '' : 'pointer-events-none select-none opacity-45 grayscale'
          }`}
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <SlidersHorizontal className="h-4 w-4" style={{ color: 'var(--kn-accent)' }} />
              <span>{t.advanced.qmkCardTitle}</span>
              {!qmkSupported && (
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-normal"
                  style={{ backgroundColor: 'var(--kn-surface-2)', color: 'var(--kn-text-quiet)' }}
                >
                  {t.common.unsupported}
                </span>
              )}
            </div>
            {qmkSupported && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isLiveConnected || qmkSaving}
                  onClick={async () => {
                    setQmkSaving(true);
                    try {
                      await onResetQmkSettings();
                    } finally {
                      setQmkSaving(false);
                    }
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--kn-surface-2)',
                    borderColor: 'var(--kn-border)',
                    color: 'var(--kn-text-muted)',
                  }}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{t.advanced.qmkReset}</span>
                </button>
                <button
                  type="button"
                  disabled={qmkSaving}
                  onClick={async () => {
                    setQmkSaving(true);
                    try {
                      await onSaveQmkSettings(qmkDraft);
                    } finally {
                      setQmkSaving(false);
                    }
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--kn-accent)',
                    color: 'var(--kn-accent-fg)',
                  }}
                >
                  <Save className="h-3 w-3" />
                  <span>{qmkSaving ? t.common.saving : t.advanced.qmkSave}</span>
                </button>
              </div>
            )}
          </div>

          {!qmkSupported && (
            <p className="mb-3 text-xs" style={{ color: 'var(--kn-text-muted)' }}>
              {t.advanced.qmkUnavailable(keymapState.branch)}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Timings & Grave Escape */}
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span style={{ color: 'var(--kn-text-muted)' }}>{t.advanced.qmkComboTerm}</span>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    disabled={!qmkSupported}
                    value={qmkDraft.comboTermMs}
                    onChange={(e) =>
                      setQmkDraft((p) => ({ ...p, comboTermMs: Number(e.target.value) || 0 }))
                    }
                    className="w-full rounded-lg border px-2.5 py-1 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                    }}
                  />
                </label>
                <label className="block space-y-1">
                  <span style={{ color: 'var(--kn-text-muted)' }}>{t.advanced.qmkTapDelay}</span>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    disabled={!qmkSupported}
                    value={qmkDraft.tapCodeDelayMs}
                    onChange={(e) =>
                      setQmkDraft((p) => ({ ...p, tapCodeDelayMs: Number(e.target.value) || 0 }))
                    }
                    className="w-full rounded-lg border px-2.5 py-1 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                    }}
                  />
                </label>
                <label className="block space-y-1">
                  <span style={{ color: 'var(--kn-text-muted)' }}>{t.advanced.qmkOskToggle}</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    disabled={!qmkSupported}
                    value={qmkDraft.oskTapToggle}
                    onChange={(e) =>
                      setQmkDraft((p) => ({ ...p, oskTapToggle: Number(e.target.value) || 0 }))
                    }
                    className="w-full rounded-lg border px-2.5 py-1 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                    }}
                  />
                </label>
                <label className="block space-y-1">
                  <span style={{ color: 'var(--kn-text-muted)' }}>{t.advanced.qmkOskTimeout}</span>
                  <input
                    type="number"
                    min={0}
                    max={60000}
                    disabled={!qmkSupported}
                    value={qmkDraft.oskTimeoutMs}
                    onChange={(e) =>
                      setQmkDraft((p) => ({ ...p, oskTimeoutMs: Number(e.target.value) || 0 }))
                    }
                    className="w-full rounded-lg border px-2.5 py-1 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                    }}
                  />
                </label>
              </div>
              <div className="pt-1">
                <div className="mb-1.5 text-[11px]" style={{ color: 'var(--kn-text-muted)' }}>
                  {t.advanced.qmkGraveEsc}
                </div>
                <div className="flex flex-wrap gap-3">
                  {[
                    { bit: 1 << 0, label: 'Alt' },
                    { bit: 1 << 1, label: 'Ctrl' },
                    { bit: 1 << 2, label: 'GUI' },
                    { bit: 1 << 3, label: 'Shift' },
                  ].map((g) => {
                    const checked = (qmkDraft.graveEscOverride & g.bit) !== 0;
                    return (
                      <label key={g.bit} className="flex cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          disabled={!qmkSupported}
                          checked={checked}
                          onChange={(e) =>
                            setQmkDraft((p) => ({
                              ...p,
                              graveEscOverride: e.target.checked
                                ? p.graveEscOverride | g.bit
                                : p.graveEscOverride & ~g.bit,
                            }))
                          }
                        />
                        <span>{g.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Magic Key Swaps */}
            <div className="space-y-2 text-xs">
              <div className="text-[11px]" style={{ color: 'var(--kn-text-muted)' }}>
                {t.advanced.qmkMagicTitle}
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {MAGIC_FLAGS.map((flag) => {
                  const checked = (qmkDraft.magicFlags & flag.bit) !== 0;
                  return (
                    <label
                      key={flag.bit}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5"
                      style={{
                        backgroundColor: 'var(--kn-surface-2)',
                        borderColor: checked ? 'var(--kn-accent)' : 'var(--kn-border-subtle)',
                      }}
                    >
                      <input
                        type="checkbox"
                        disabled={!qmkSupported}
                        checked={checked}
                        onChange={(e) =>
                          setQmkDraft((p) => ({
                            ...p,
                            magicFlags: e.target.checked
                              ? (p.magicFlags | flag.bit) >>> 0
                              : (p.magicFlags & ~flag.bit) >>> 0,
                          }))
                        }
                      />
                      <span>{t.advanced.qmkMagicFlags[flag.key]}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* BLE Profile Management Card (dya only; greyed out on zmk-vial / zmk-studio) */}
        <div
          className={`rounded-2xl border p-5 transition ${
            bleSupported ? '' : 'pointer-events-none select-none opacity-45 grayscale'
          }`}
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Bluetooth className="h-4 w-4" style={{ color: 'var(--kn-accent)' }} />
              <span>{t.advanced.bleCardTitle}</span>
              {!bleSupported && (
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-normal"
                  style={{ backgroundColor: 'var(--kn-surface-2)', color: 'var(--kn-text-quiet)' }}
                >
                  {t.common.unsupported}
                </span>
              )}
            </div>

            {bleSupported && (
              <div className="flex items-center gap-2 text-xs">
                <span style={{ color: 'var(--kn-text-muted)' }}>{t.advanced.bleOutputPriority}:</span>
                {(['usb', 'ble'] as const).map((mode) => {
                  const active = bleState.outputPriority === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      disabled={!isLiveConnected || bleBusy}
                      onClick={async () => {
                        setBleBusy(true);
                        try {
                          await onSetOutputPriority(mode);
                        } finally {
                          setBleBusy(false);
                        }
                      }}
                      className="cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium uppercase disabled:opacity-50"
                      style={{
                        backgroundColor: active ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                        borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                        color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text)',
                      }}
                    >
                      {mode}
                    </button>
                  );
                })}
                {bleState.splitInfo?.isSplit && (
                  <button
                    type="button"
                    disabled={!isLiveConnected || bleBusy}
                    onClick={async () => {
                      setBleBusy(true);
                      try {
                        await onForgetSplitBond();
                      } finally {
                        setBleBusy(false);
                      }
                    }}
                    className="cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                      color: 'var(--kn-text-muted)',
                    }}
                  >
                    {t.advanced.bleForgetSplit}
                  </button>
                )}
              </div>
            )}
          </div>

          {!bleSupported && (
            <p className="mb-3 text-xs" style={{ color: 'var(--kn-text-muted)' }}>
              {t.advanced.bleUnavailable(keymapState.branch)}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {bleState.profiles.map((prof) => {
              const draft = bleNameDrafts[prof.index] ?? prof.name;
              return (
                <div
                  key={prof.index}
                  className="flex flex-col gap-2 rounded-xl border p-3 text-xs"
                  style={{
                    backgroundColor: 'var(--kn-surface-2)',
                    borderColor: prof.isActive ? 'var(--kn-accent)' : 'var(--kn-border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold">
                        {t.advanced.bleSlot(prof.index + 1)}
                      </span>
                      {prof.isActive && (
                        <span
                          className="rounded px-1.5 py-0.2 text-[10px]"
                          style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                        >
                          {t.advanced.bleActive}
                        </span>
                      )}
                      {prof.isConnected ? (
                        <span className="text-[10px]" style={{ color: 'var(--kn-success)' }}>
                          {t.advanced.bleConnected}
                        </span>
                      ) : prof.isOpen ? (
                        <span className="text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
                          {t.advanced.bleOpen}
                        </span>
                      ) : (
                        <span className="text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                          {t.advanced.blePaired}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px]" style={{ color: 'var(--kn-text-quiet)' }}>
                      {prof.address || '—'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={24}
                      disabled={!bleSupported || !isLiveConnected || bleBusy}
                      value={draft}
                      onChange={(e) =>
                        setBleNameDrafts((p) => ({ ...p, [prof.index]: e.target.value }))
                      }
                      placeholder={t.advanced.bleNamePlaceholder}
                      className="min-w-0 flex-1 rounded border px-2 py-1 text-xs"
                      style={{
                        backgroundColor: 'var(--kn-surface)',
                        borderColor: 'var(--kn-border)',
                        color: 'var(--kn-text)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={!bleSupported || !isLiveConnected || bleBusy}
                      onClick={async () => {
                        setBleBusy(true);
                        try {
                          await onSetBleProfileName(prof.index, draft);
                        } finally {
                          setBleBusy(false);
                        }
                      }}
                      className="cursor-pointer rounded border px-2 py-1 text-[11px] disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--kn-surface)',
                        borderColor: 'var(--kn-border)',
                      }}
                      title={t.common.save}
                    >
                      <Save className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={!bleSupported || !isLiveConnected || bleBusy || prof.isActive}
                      onClick={async () => {
                        setBleBusy(true);
                        try {
                          await onSwitchBleProfile(prof.index);
                        } finally {
                          setBleBusy(false);
                        }
                      }}
                      className="cursor-pointer rounded border px-2 py-1 text-[11px] disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--kn-surface)',
                        borderColor: 'var(--kn-border)',
                      }}
                    >
                      {t.advanced.bleSwitch}
                    </button>
                    <button
                      type="button"
                      disabled={!bleSupported || !isLiveConnected || bleBusy || prof.isOpen}
                      onClick={async () => {
                        setBleBusy(true);
                        try {
                          await onUnpairBleProfile(prof.index);
                        } finally {
                          setBleBusy(false);
                        }
                      }}
                      className="cursor-pointer rounded border px-2 py-1 text-[11px] disabled:opacity-40"
                      style={{
                        backgroundColor: 'var(--kn-surface)',
                        borderColor: 'var(--kn-border)',
                        color: 'var(--kn-danger)',
                      }}
                      title={t.advanced.bleUnpair}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
