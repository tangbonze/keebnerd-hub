import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Download,
  FileUp,
  FolderOpen,
  HelpCircle,
  Rocket,
  RotateCcw,
  Usb,
} from 'lucide-react';
import { getKeyboardLayout } from '../data/layouts';
import { useI18n } from '../i18n';
import type {
  ArtifactFormat,
  ArtifactRole,
  ConnectedKeyboard,
  FirmwareArtifact,
  FirmwareManifest,
  FlashProgress,
} from '../types/keyboard';
import { ControlHidClient } from '../services/hid/ControlHidClient';
import { FirmwareService, compareSemver, isValidFirmwareSemver } from '../services/github/FirmwareService';
import { AdafruitLegacyDfuFlasher } from '../services/flasher/AdafruitLegacyDfuFlasher';
import { NrfSerialFlasher } from '../services/flasher/NrfSerialFlasher';
import { isUf2Buffer, Uf2Flasher } from '../services/flasher/Uf2Flasher';

interface FirmwareWorkspaceProps {
  keyboard: ConnectedKeyboard | null;
  manifest: FirmwareManifest | null;
  corsProxyBaseUrl: string;
  onBeforeFlash: () => Promise<void>;
  onFlashCompleted: () => void;
}

type FlowMode = 'guided' | 'single';
type WizardStep = 1 | 2 | 3 | 4;

const MINI_UNIT = 24;
const MINI_GAP = 2;

export function FirmwareWorkspace({
  keyboard,
  manifest,
  corsProxyBaseUrl,
  onBeforeFlash,
  onFlashCompleted,
}: FirmwareWorkspaceProps) {
  const { t } = useI18n();
  const firmwareService = useMemo(() => new FirmwareService(), []);
  const hidClient = useMemo(() => new ControlHidClient(), []);
  const adafruitSerialFlasher = useMemo(() => new AdafruitLegacyDfuFlasher(), []);
  const serialFlasher = useMemo(() => new NrfSerialFlasher(), []);
  const uf2Flasher = useMemo(() => new Uf2Flasher(), []);

  const kbEntries = useMemo(
    () => (manifest ? Object.values(manifest.keyboards) : []),
    [manifest],
  );

  const [flowMode, setFlowMode] = useState<FlowMode>('guided');
  const [step, setStep] = useState<WizardStep>(1);
  const [selectedKbId, setSelectedKbId] = useState<string>(
    () => (keyboard?.model && manifest?.keyboards[keyboard.model] ? keyboard.model : 'sofle'),
  );
  const selectedKb = useMemo(
    () =>
      (manifest ? firmwareService.findKeyboard(manifest, selectedKbId) : null) ??
      kbEntries[0] ??
      null,
    [manifest, firmwareService, selectedKbId, kbEntries],
  );

  const branchList = useMemo(
    () => (selectedKb ? Object.values(selectedKb.branches) : []),
    [selectedKb],
  );

  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    () => (keyboard?.branch && keyboard.branch !== 'unknown' ? keyboard.branch : 'zmk-studio'),
  );
  const [selectedVariant, setSelectedVariant] = useState<string>(
    () => keyboard?.variant || 'oled',
  );
  const [selectedRole, setSelectedRole] = useState<ArtifactRole>('left');
  const [flashMethod, setFlashMethod] = useState<ArtifactFormat>('uf2');
  const [dfuTriggeredBySoftware, setDfuTriggeredBySoftware] = useState(false);
  const [rightDone, setRightDone] = useState(false);
  const [leftDone, setLeftDone] = useState(false);
  const [showResetFallback, setShowResetFallback] = useState(false);
  const [progress, setProgress] = useState<FlashProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  // Sync detected keyboard model/variant/branch on initial plug-in when idle on Step 1
  useEffect(() => {
    if (!keyboard || step !== 1 || busy) return;
    if (keyboard.model && manifest?.keyboards[keyboard.model]) {
      setSelectedKbId(keyboard.model);
    }
    if (keyboard.variant) {
      setSelectedVariant(keyboard.variant);
    }
    if (keyboard.branch && keyboard.branch !== 'unknown') {
      setSelectedBranchId(keyboard.branch);
    }
  }, [keyboard, manifest, step, busy]);

  // Ensure selectedVariant stays valid when switching between models (e.g. Sofle -> Silakka54)
  useEffect(() => {
    if (!selectedKb?.variants.length) return;
    if (!selectedKb.variants.some((v) => v.id === selectedVariant)) {
      setSelectedVariant(selectedKb.variants[0].id);
    }
  }, [selectedKb, selectedVariant]);

  const selectedBranch = selectedKb?.branches[selectedBranchId] ?? branchList[0] ?? null;
  const guideLayout = useMemo(() => getKeyboardLayout(selectedKb?.id ?? selectedKbId), [selectedKb, selectedKbId]);
  const guideBounds = useMemo(() => {
    const maxX = Math.max(...guideLayout.keys.map((k) => k.x + (k.w ?? 1)));
    const maxY = Math.max(...guideLayout.keys.map((k) => k.y + (k.h ?? 1)));
    return {
      width: maxX * MINI_UNIT,
      height: (maxY + 0.3) * MINI_UNIT,
    };
  }, [guideLayout]);

  // Prefer available format automatically when GitHub Release only has .uf2 (or .zip)
  const effectiveMethod: ArtifactFormat = useMemo(() => {
    if (!selectedBranch) return flashMethod;
    const hasPreferred = selectedBranch.artifacts.some((a) => a.format === flashMethod);
    if (hasPreferred) return flashMethod;
    return selectedBranch.artifacts[0]?.format ?? flashMethod;
  }, [selectedBranch, flashMethod]);

  const leftArtifact = selectedBranch
    ? firmwareService.selectArtifact(selectedBranch, 'left', selectedVariant, effectiveMethod)
    : null;
  const rightArtifact = selectedBranch
    ? firmwareService.selectArtifact(selectedBranch, 'right', selectedVariant, effectiveMethod)
    : null;
  const matchedArtifact = selectedBranch
    ? firmwareService.selectArtifact(selectedBranch, selectedRole, selectedVariant, effectiveMethod)
    : null;

  const isCrossBranch =
    Boolean(keyboard?.branch && keyboard.branch !== 'unknown' && selectedBranch) &&
    keyboard?.branch !== selectedBranch?.id &&
    (flowMode === 'guided' || selectedRole !== 'settings_reset');

  const hasNewerVersion =
    Boolean(
      keyboard &&
        keyboard.identifiedBy === 'control-hid' &&
        isValidFirmwareSemver(keyboard.version) &&
        selectedBranch &&
        isValidFirmwareSemver(selectedBranch.latest),
    ) && compareSemver(selectedBranch!.latest, keyboard!.version) > 0;

  const isUpToDateSameBranch =
    Boolean(
      keyboard &&
        keyboard.identifiedBy === 'control-hid' &&
        isValidFirmwareSemver(keyboard.version) &&
        selectedBranch &&
        selectedBranch.id === keyboard.branch &&
        isValidFirmwareSemver(selectedBranch.latest),
    ) && compareSemver(selectedBranch!.latest, keyboard!.version) <= 0;

  const canSoftwareDfuForLeft = Boolean(keyboard?.supportsSoftwareDfu && keyboard.hidDevice);
  const canSoftwareDfuSingle = selectedRole === 'left' && canSoftwareDfuForLeft;

  const roleLabels: Record<ArtifactRole, string> = {
    left: t.firmware.roles.leftTitle,
    right: t.firmware.roles.rightTitle,
    settings_reset: t.firmware.roles.resetTitle,
    single: 'Single',
    dongle: 'Dongle',
  };

  async function deliverBuffer(
    buffer: ArrayBuffer,
    filename: string,
    format: ArtifactFormat,
    preselectedPort: SerialPort | null,
  ): Promise<'direct' | 'downloaded'> {
    if (format === 'nrf52-dfu-zip') {
      const port = preselectedPort ?? (await serialFlasher.requestBootloaderPort());
      await serialFlasher.flashZip(port, buffer, setProgress);
      return 'direct';
    }

    if (!isUf2Buffer(buffer)) {
      throw new Error('Invalid UF2 firmware file / 无效的 UF2 固件文件');
    }

    // Flash directly via WebSerial (Adafruit nRF52 Bootloader SDK 11 DFU) — no UF2 drag needed!
    if (typeof navigator !== 'undefined' && navigator.serial) {
      const port = preselectedPort ?? (await adafruitSerialFlasher.requestBootloaderPort());
      await adafruitSerialFlasher.flashUf2(port, buffer, setProgress);
      return 'direct';
    }

    // Fallback only if browser lacks WebSerial
    uf2Flasher.triggerDownloadFallback(buffer, filename);
    setProgress({
      phase: 'fallback-download',
      percent: 100,
      message: t.firmware.wizard.uf2DownloadedGuide(filename),
    });
    return 'downloaded';
  }

  async function flashSpecificArtifact(
    artifact: FirmwareArtifact | null,
    useSoftwareDfu: boolean,
  ): Promise<'direct' | 'downloaded' | 'failed'> {
    setErrorMsg(null);
    setBusy(true);
    try {
      let preselectedPort: SerialPort | null = null;
      const targetFormat =
        localFile && flowMode === 'single'
          ? localFile.name.toLowerCase().endsWith('.zip')
            ? 'nrf52-dfu-zip'
            : 'uf2'
          : artifact?.format ?? effectiveMethod;

      // Acquire WebSerial port immediately inside the click gesture when the board is already in DFU
      if (!useSoftwareDfu && typeof navigator !== 'undefined' && navigator.serial) {
        setProgress({
          phase: 'awaiting-port',
          percent: 1,
          message: t.firmware.awaitingPort,
        });
        preselectedPort =
          targetFormat === 'nrf52-dfu-zip'
            ? await serialFlasher.requestBootloaderPort()
            : await adafruitSerialFlasher.requestBootloaderPort();
      }

      await onBeforeFlash();

      let buffer: ArrayBuffer;
      let filename: string;
      let format: ArtifactFormat;

      if (localFile && flowMode === 'single') {
        setProgress({
          phase: 'verifying',
          percent: 3,
          message: t.firmware.readingLocal(localFile.name),
        });
        buffer = await localFile.arrayBuffer();
        filename = localFile.name;
        format = localFile.name.toLowerCase().endsWith('.zip') ? 'nrf52-dfu-zip' : 'uf2';
      } else if (artifact) {
        setProgress({
          phase: 'downloading',
          percent: 2,
          message: t.firmware.downloading(artifact.name),
        });
        buffer = await firmwareService.downloadAndVerify(
          artifact,
          corsProxyBaseUrl || manifest?.corsProxyBaseUrl,
        );
        filename = artifact.name;
        format = artifact.format;
      } else {
        throw new Error(t.firmware.noArtifactError);
      }

      if (useSoftwareDfu && keyboard?.hidDevice) {
        setProgress({
          phase: 'entering-dfu',
          percent: 4,
          message: t.firmware.enteringDfu,
        });
        await hidClient.enterBootloader(
          keyboard,
          format === 'nrf52-dfu-zip' ? 'serial-only' : 'uf2',
        );
        await new Promise((r) => setTimeout(r, 1200));
        setDfuTriggeredBySoftware(true);
      }

      const outcome = await deliverBuffer(buffer, filename, format, preselectedPort);
      if (outcome === 'direct') {
        onFlashCompleted();
      }
      return outcome;
    } catch (err) {
      setProgress(null);
      setErrorMsg(err instanceof Error ? err.message : String(err));
      return 'failed';
    } finally {
      setBusy(false);
    }
  }

  async function handleGuidedEnterLeftDfu() {
    if (!keyboard?.hidDevice) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      setProgress({
        phase: 'entering-dfu',
        percent: 5,
        message: t.firmware.enteringDfu,
      });
      await onBeforeFlash();
      await hidClient.enterBootloader(
        keyboard,
        effectiveMethod === 'nrf52-dfu-zip' ? 'serial-only' : 'uf2',
      );
      await new Promise((r) => setTimeout(r, 1200));
      setDfuTriggeredBySoftware(true);
      setProgress(null);
    } catch (err) {
      setProgress(null);
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleGuidedFlashRight() {
    const outcome = await flashSpecificArtifact(rightArtifact, false);
    if (outcome === 'direct') {
      setRightDone(true);
      setProgress(null);
      setStep(3);
    } else if (outcome === 'downloaded') {
      setRightDone(true);
    }
  }

  async function handleGuidedFlashLeft() {
    const outcome = await flashSpecificArtifact(leftArtifact, false);
    if (outcome === 'direct') {
      setLeftDone(true);
      setStep(4);
    } else if (outcome === 'downloaded') {
      setLeftDone(true);
    }
  }

  async function handleSoftwareDfuAndAdvanceSingle() {
    if (!keyboard?.hidDevice) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await onBeforeFlash();
      await hidClient.enterBootloader(
        keyboard,
        effectiveMethod === 'nrf52-dfu-zip' ? 'serial-only' : 'uf2',
      );
      await new Promise((r) => setTimeout(r, 900));
      setDfuTriggeredBySoftware(true);
      setStep(4);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSingleFlash() {
    await flashSpecificArtifact(
      matchedArtifact,
      canSoftwareDfuSingle && !dfuTriggeredBySoftware,
    );
  }

  function resetWizard(nextMode?: FlowMode, nextRole?: ArtifactRole) {
    if (nextMode) setFlowMode(nextMode);
    if (nextRole) setSelectedRole(nextRole);
    setStep(1);
    setProgress(null);
    setErrorMsg(null);
    setDfuTriggeredBySoftware(false);
    setRightDone(false);
    setLeftDone(false);
    setShowResetFallback(false);
  }

  const isCompleted =
    progress?.phase === 'completed' || progress?.phase === 'fallback-download';

  const stepperLabels =
    flowMode === 'guided' ? t.firmware.wizard.guidedSteps : t.firmware.wizard.steps;

  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header + Flow Mode Toggle */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">{t.firmware.heading}</h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--kn-text-muted)' }}>
              {t.firmware.subtitle}
            </p>
          </div>

          <div
            className="flex rounded-xl border p-1 text-xs"
            style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
          >
            <button
              type="button"
              onClick={() => resetWizard('guided')}
              className="cursor-pointer rounded-lg px-3 py-1.5 transition"
              style={{
                backgroundColor: flowMode === 'guided' ? 'var(--kn-accent)' : 'transparent',
                color: flowMode === 'guided' ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
                fontWeight: flowMode === 'guided' ? 600 : 400,
              }}
            >
              {t.firmware.wizard.modeGuided}
            </button>
            <button
              type="button"
              onClick={() => resetWizard('single')}
              className="cursor-pointer rounded-lg px-3 py-1.5 transition"
              style={{
                backgroundColor: flowMode === 'single' ? 'var(--kn-surface-2)' : 'transparent',
                color: flowMode === 'single' ? 'var(--kn-text)' : 'var(--kn-text-muted)',
                fontWeight: flowMode === 'single' ? 600 : 400,
              }}
            >
              {t.firmware.wizard.modeSingle}
            </button>
          </div>
        </div>

        {/* 4-Step Stepper */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stepperLabels.map((label, idx) => {
            const stepNum = (idx + 1) as WizardStep;
            const active = step === stepNum;
            const done =
              flowMode === 'guided'
                ? step > stepNum ||
                  (stepNum === 2 && rightDone) ||
                  (stepNum === 3 && leftDone) ||
                  (stepNum === 4 && leftDone)
                : step > stepNum || (stepNum === 4 && isCompleted);
            const reachable = stepNum <= step || (flowMode === 'guided' && stepNum === 2 && Boolean(leftArtifact && rightArtifact));

            return (
              <button
                key={stepNum}
                type="button"
                disabled={!reachable}
                onClick={() => reachable && setStep(stepNum)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                  reachable ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
                }`}
                style={{
                  backgroundColor: active ? 'var(--kn-surface-2)' : 'var(--kn-surface)',
                  borderColor: active
                    ? 'var(--kn-accent)'
                    : done
                      ? 'var(--kn-success)'
                      : 'var(--kn-border)',
                }}
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: active
                      ? 'var(--kn-accent)'
                      : done
                        ? 'var(--kn-success)'
                        : 'var(--kn-surface-2)',
                    color: active || done ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
                  }}
                >
                  {done && !active ? <Check className="h-3 w-3" /> : stepNum}
                </span>
                <span
                  className="truncate font-medium"
                  style={{ color: active ? 'var(--kn-text)' : 'var(--kn-text-muted)' }}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div
            className="rounded-xl border p-3.5 text-xs"
            style={{
              backgroundColor: 'rgba(212,106,106,0.1)',
              borderColor: 'rgba(212,106,106,0.35)',
              color: 'var(--kn-danger)',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* ============================================================
            MODE 1: GUIDED SPLIT UPDATE (RIGHT -> LEFT, ZERO RESET)
           ============================================================ */}
        {flowMode === 'guided' && (
          <>
            {step === 1 && (
              <div
                className="space-y-5 rounded-2xl border p-6"
                style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
              >
                <div>
                  <h2 className="text-sm font-semibold">{t.firmware.wizard.guidedSteps[0]}</h2>
                  <p className="mt-1 text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                    {t.firmware.wizard.guidedStep1Desc}
                  </p>
                </div>

                {/* Auto-Detected Status Banner */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs"
                  style={{
                    backgroundColor: 'var(--kn-surface-2)',
                    borderColor: keyboard ? 'var(--kn-success)' : 'var(--kn-border-subtle)',
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: keyboard ? 'var(--kn-success)' : 'var(--kn-text-quiet)',
                      }}
                    />
                    <span className="font-medium">
                      {keyboard
                        ? t.firmware.wizard.detectedHardware(
                            keyboard.model,
                            keyboard.branch,
                            keyboard.version,
                          )
                        : t.firmware.wizard.awaitingLeftDetect}
                    </span>
                    {hasNewerVersion && selectedBranch && keyboard && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: 'var(--kn-accent)',
                          color: 'var(--kn-accent-fg)',
                        }}
                      >
                        {t.firmware.wizard.versionUpdateBadge(keyboard.version, selectedBranch.latest)}
                      </span>
                    )}
                    {isUpToDateSameBranch && keyboard && (
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          borderColor: 'var(--kn-success)',
                          color: 'var(--kn-success)',
                        }}
                      >
                        {t.firmware.wizard.versionUpToDate(keyboard.version)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={selectedKb?.id ?? ''}
                      onChange={(e) => setSelectedKbId(e.target.value)}
                      className="rounded-lg border px-2.5 py-1 text-xs"
                      style={{
                        backgroundColor: 'var(--kn-surface)',
                        borderColor: 'var(--kn-border)',
                      }}
                    >
                      {kbEntries.map((kb) => (
                        <option key={kb.id} value={kb.id}>
                          {kb.displayName}
                        </option>
                      ))}
                    </select>

                    <select
                      value={selectedVariant}
                      onChange={(e) => setSelectedVariant(e.target.value)}
                      className="rounded-lg border px-2.5 py-1 text-xs"
                      style={{
                        backgroundColor: 'var(--kn-surface)',
                        borderColor: 'var(--kn-border)',
                      }}
                    >
                      {(selectedKb?.variants ?? []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Branch Picker */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {branchList.map((b) => {
                    const active = selectedBranch?.id === b.id;
                    const desc = t.firmware.branchDescriptions[b.id] ?? b.description;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBranchId(b.id)}
                        className="cursor-pointer rounded-xl border p-3.5 text-left transition"
                        style={{
                          backgroundColor: active ? 'var(--kn-surface-2)' : 'transparent',
                          borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{b.displayName}</span>
                          <span className="font-mono text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                            {b.tagName ?? b.gitBranch}
                          </span>
                        </div>
                        <p
                          className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed"
                          style={{ color: 'var(--kn-text-muted)' }}
                        >
                          {desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {isCrossBranch && (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs"
                    style={{
                      backgroundColor: 'rgba(210,156,92,0.08)',
                      borderColor: 'rgba(210,156,92,0.35)',
                      color: 'var(--kn-warning)',
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{t.firmware.crossBranchWarn(keyboard!.branch, selectedBranch!.id)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => resetWizard('single', 'settings_reset')}
                      className="cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        borderColor: 'var(--kn-warning)',
                        backgroundColor: 'rgba(210,156,92,0.12)',
                      }}
                    >
                      {t.firmware.wizard.switchToResetBtn}
                    </button>
                  </div>
                )}

                {/* Matched Pair Bar */}
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
                  style={{
                    backgroundColor: 'var(--kn-surface-2)',
                    borderColor: 'var(--kn-border-subtle)',
                  }}
                >
                  <div>
                    {rightArtifact && leftArtifact ? (
                      <span>
                        {t.firmware.wizard.pairedArtifactsLabel}: <b>{rightArtifact.name}</b> +{' '}
                        <b>{leftArtifact.name}</b>
                        {hasNewerVersion && (
                          <span
                            className="ml-2 rounded px-1.5 py-0.5 text-[10px]"
                            style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                          >
                            {t.firmware.newBadge}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--kn-text-muted)' }}>
                        {t.firmware.noArtifactsPre}{' '}
                        <a
                          href={selectedBranch?.releaseUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                          style={{ color: 'var(--kn-accent)' }}
                        >
                          {t.firmware.noArtifactsRepo}
                        </a>{' '}
                        {t.firmware.noArtifactsPost}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!rightArtifact || !leftArtifact}
                    onClick={() => {
                      setProgress(null);
                      setErrorMsg(null);
                      setStep(2);
                    }}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45"
                    style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                  >
                    <span>{t.firmware.wizard.nextStep}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* GUIDED STEP 2: RIGHT HALF FIRST (KEYMAP BOOTLOADER, ZERO RESET) */}
            {step === 2 && (
              <div
                className="space-y-5 rounded-2xl border p-6"
                style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
              >
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold">{t.firmware.wizard.guidedStep2Title}</h2>
                  <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                    {t.firmware.wizard.guidedStep2WhyOrder}
                  </p>
                </div>

                {/* Checklist */}
                <div
                  className="space-y-3 rounded-xl border p-4"
                  style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                >
                  <ol className="space-y-2 text-xs">
                    {t.firmware.wizard.guidedStep2Checklist.map((line, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--kn-accent)',
                            color: 'var(--kn-accent-fg)',
                          }}
                        >
                          {i + 1}
                        </span>
                        <span className="pt-0.5 leading-relaxed">{line}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Visual Key Guide highlighting LWR, RSE, and Right-half BOOT */}
                <div
                  className="rounded-xl border p-4"
                  style={{ backgroundColor: 'var(--kn-bg)', borderColor: 'var(--kn-border-subtle)' }}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-center gap-4 text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: 'var(--kn-warning)' }}
                      />
                      <span>
                        {t.firmware.wizard.visualKeyLegendHold(
                          guideLayout.guidedBoot.lowerPos,
                          guideLayout.guidedBoot.raisePos,
                        )}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: 'var(--kn-accent)' }}
                      />
                      <span>
                        {t.firmware.wizard.visualKeyLegendTap(guideLayout.guidedBoot.bootPos)}
                      </span>
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <div
                      className="relative mx-auto"
                      style={{
                        width: `${guideBounds.width}px`,
                        height: `${guideBounds.height}px`,
                      }}
                    >
                      {guideLayout.keys.map((k) => {
                        const { lowerPos, raisePos, bootPos } = guideLayout.guidedBoot;
                        const isHold = k.pos === lowerPos || k.pos === raisePos;
                        const isBoot = k.pos === bootPos;
                        const label = isBoot
                          ? 'BOOT'
                          : k.pos === lowerPos
                            ? 'LWR'
                            : k.pos === raisePos
                              ? 'RSE'
                              : k.label;
                        return (
                          <div
                            key={k.pos}
                            style={{
                              position: 'absolute',
                              left: `${k.x * MINI_UNIT}px`,
                              top: `${k.y * MINI_UNIT}px`,
                              width: `${(k.w ?? 1) * MINI_UNIT - MINI_GAP}px`,
                              height: `${(k.h ?? 1) * MINI_UNIT - MINI_GAP}px`,
                              backgroundColor: isBoot
                                ? 'var(--kn-accent)'
                                : isHold
                                  ? 'rgba(210,156,92,0.22)'
                                  : 'var(--kn-surface)',
                              borderColor: isBoot
                                ? 'var(--kn-accent)'
                                : isHold
                                  ? 'var(--kn-warning)'
                                  : 'var(--kn-border-subtle)',
                              color: isBoot
                                ? 'var(--kn-accent-fg)'
                                : isHold
                                  ? 'var(--kn-warning)'
                                  : 'var(--kn-text-quiet)',
                            }}
                            className="flex items-center justify-center rounded border text-[8px] font-semibold"
                          >
                            {label}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Progress Bar (if flashing Right) */}
                {progress && (
                  <div
                    className="space-y-2 rounded-xl border p-4 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium">
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--kn-success)' }} />
                        ) : (
                          <Download className="h-4 w-4 animate-pulse" style={{ color: 'var(--kn-accent)' }} />
                        )}
                        {progress.message}
                      </span>
                      <span className="font-mono">{progress.percent}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/25">
                      <div
                        className="h-full transition-all"
                        style={{ width: `${progress.percent}%`, backgroundColor: 'var(--kn-accent)' }}
                      />
                    </div>
                  </div>
                )}

                {/* Collapsible Emergency Physical Reset Fallback */}
                <div className="rounded-xl border" style={{ borderColor: 'var(--kn-border-subtle)' }}>
                  <button
                    type="button"
                    onClick={() => setShowResetFallback((v) => !v)}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left text-[11px]"
                    style={{ color: 'var(--kn-text-muted)' }}
                  >
                    <span>{t.firmware.wizard.resetFallbackToggle}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${showResetFallback ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {showResetFallback && (
                    <div
                      className="border-t px-4 py-3 text-xs leading-relaxed"
                      style={{
                        borderColor: 'var(--kn-border-subtle)',
                        color: 'var(--kn-text-muted)',
                      }}
                    >
                      {t.firmware.wizard.resetFallbackHint}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStep(1)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs disabled:opacity-45"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{t.firmware.wizard.prevStep}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setProgress(null);
                        setStep(3);
                      }}
                      className="cursor-pointer rounded-lg border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: 'var(--kn-surface-2)',
                        borderColor: 'var(--kn-border)',
                        color: 'var(--kn-text-muted)',
                      }}
                    >
                      {t.firmware.wizard.skipRightBtn}
                    </button>

                    {rightDone && progress?.phase === 'fallback-download' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setProgress(null);
                          setStep(3);
                        }}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-medium"
                        style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                      >
                        <span>{t.firmware.wizard.uf2ConfirmDraggedNext}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || !rightArtifact}
                        onClick={() => void handleGuidedFlashRight()}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-medium disabled:opacity-45"
                        style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        <span>{busy ? t.firmware.flashing : t.firmware.wizard.flashRightBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* GUIDED STEP 3: MOVE USB TO LEFT & AUTO-DFU FLASH */}
            {step === 3 && (
              <div
                className="space-y-5 rounded-2xl border p-6"
                style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
              >
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold">{t.firmware.wizard.guidedStep3Title}</h2>
                  <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                    {t.firmware.wizard.guidedStep3Desc}
                  </p>
                </div>

                {/* Live Left Central Detection Badge */}
                <div
                  className="flex items-center gap-3 rounded-xl border p-4 text-xs"
                  style={{
                    backgroundColor:
                      dfuTriggeredBySoftware || canSoftwareDfuForLeft
                        ? 'rgba(104,168,128,0.08)'
                        : 'var(--kn-surface-2)',
                    borderColor:
                      dfuTriggeredBySoftware || canSoftwareDfuForLeft
                        ? 'var(--kn-success)'
                        : 'var(--kn-border)',
                  }}
                >
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      dfuTriggeredBySoftware || canSoftwareDfuForLeft ? '' : 'animate-pulse'
                    }`}
                    style={{
                      backgroundColor:
                        dfuTriggeredBySoftware || canSoftwareDfuForLeft
                          ? 'var(--kn-success)'
                          : 'var(--kn-warning)',
                    }}
                  />
                  <span
                    className="font-medium"
                    style={{
                      color:
                        dfuTriggeredBySoftware || canSoftwareDfuForLeft
                          ? 'var(--kn-success)'
                          : 'var(--kn-text-muted)',
                    }}
                  >
                    {dfuTriggeredBySoftware
                      ? t.firmware.wizard.leftDfuReadyNote
                      : canSoftwareDfuForLeft
                        ? t.firmware.wizard.leftReadyBadge
                        : t.firmware.wizard.leftWaitingBadge}
                  </span>
                </div>

                {progress && (
                  <div
                    className="space-y-2 rounded-xl border p-4 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium">
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--kn-success)' }} />
                        ) : (
                          <Download className="h-4 w-4 animate-pulse" style={{ color: 'var(--kn-accent)' }} />
                        )}
                        {progress.message}
                      </span>
                      <span className="font-mono">{progress.percent}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/25">
                      <div
                        className="h-full transition-all"
                        style={{ width: `${progress.percent}%`, backgroundColor: 'var(--kn-accent)' }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStep(2)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs disabled:opacity-45"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{t.firmware.wizard.prevStep}</span>
                  </button>

                  {leftDone && progress?.phase === 'fallback-download' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProgress(null);
                        setStep(4);
                        onFlashCompleted();
                      }}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-medium"
                      style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                    >
                      <span>{t.firmware.wizard.uf2ConfirmDraggedNext}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || !leftArtifact}
                      onClick={() =>
                        void (canSoftwareDfuForLeft && !dfuTriggeredBySoftware
                          ? handleGuidedEnterLeftDfu()
                          : handleGuidedFlashLeft())
                      }
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-medium disabled:opacity-45"
                      style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      <span>
                        {busy
                          ? t.firmware.flashing
                          : canSoftwareDfuForLeft && !dfuTriggeredBySoftware
                            ? t.firmware.wizard.flashLeftAutoBtn
                            : t.firmware.wizard.flashLeftDirectBtn}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* GUIDED STEP 4: COMPLETE */}
            {step === 4 && (
              <div
                className="space-y-5 rounded-2xl border p-6"
                style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0" style={{ color: 'var(--kn-success)' }} />
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold">{t.firmware.wizard.guidedDoneTitle}</h2>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--kn-text-muted)' }}>
                      {t.firmware.wizard.guidedDoneDesc}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div
                    className="flex items-center justify-between rounded-xl border p-3.5"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  >
                    <span>{rightArtifact?.name ?? 'Right Half'}</span>
                    <span className="font-semibold" style={{ color: 'var(--kn-success)' }}>
                      {rightDone ? t.firmware.wizard.rightFlashedTag : t.firmware.wizard.skipRightBtn}
                    </span>
                  </div>
                  <div
                    className="flex items-center justify-between rounded-xl border p-3.5"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  >
                    <span>{leftArtifact?.name ?? 'Left Half'}</span>
                    <span className="font-semibold" style={{ color: 'var(--kn-success)' }}>
                      {t.firmware.wizard.leftFlashedTag}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => resetWizard('guided')}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-medium"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t.firmware.wizard.restartWizardBtn}</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ============================================================
            MODE 2: SINGLE HALF / RECOVERY (settings_reset or manual file)
           ============================================================ */}
        {flowMode === 'single' && (
          <>
            {step === 1 && (
              <div
                className="space-y-5 rounded-2xl border p-6"
                style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
              >
                <h2 className="text-sm font-semibold">{t.firmware.wizard.step1Title}</h2>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-xs">
                    <span style={{ color: 'var(--kn-text-muted)' }}>
                      {t.firmware.wizard.step1ModelLabel}
                    </span>
                    <select
                      value={selectedKb?.id ?? ''}
                      onChange={(e) => setSelectedKbId(e.target.value)}
                      className="w-full rounded-lg border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: 'var(--kn-surface-2)',
                        borderColor: 'var(--kn-border)',
                      }}
                    >
                      {kbEntries.map((kb) => (
                        <option key={kb.id} value={kb.id}>
                          {kb.displayName}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span style={{ color: 'var(--kn-text-muted)' }}>
                      {t.firmware.wizard.step1VariantLabel}
                    </span>
                    <select
                      value={selectedVariant}
                      onChange={(e) => setSelectedVariant(e.target.value)}
                      className="w-full rounded-lg border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: 'var(--kn-surface-2)',
                        borderColor: 'var(--kn-border)',
                      }}
                    >
                      {(selectedKb?.variants ?? []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
                    {t.firmware.wizard.step1HalfLabel}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(
                      [
                        {
                          id: 'left',
                          title: t.firmware.roles.leftTitle,
                          sub: keyboard?.supportsSoftwareDfu
                            ? t.firmware.roles.leftSubDfu
                            : t.firmware.roles.leftSubManual,
                        },
                        {
                          id: 'right',
                          title: t.firmware.roles.rightTitle,
                          sub: t.firmware.roles.rightSub,
                        },
                        {
                          id: 'settings_reset',
                          title: t.firmware.roles.resetTitle,
                          sub: t.firmware.roles.resetSub,
                        },
                      ] as Array<{ id: ArtifactRole; title: string; sub: string }>
                    ).map((item) => {
                      const active = selectedRole === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedRole(item.id);
                            setDfuTriggeredBySoftware(false);
                          }}
                          className="cursor-pointer rounded-xl border p-4 text-left transition"
                          style={{
                            backgroundColor: active ? 'var(--kn-surface-2)' : 'transparent',
                            borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                            boxShadow: 'var(--kn-key-shadow)',
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold">{item.title}</span>
                            <Cpu
                              className="h-3.5 w-3.5"
                              style={{ color: active ? 'var(--kn-accent)' : 'var(--kn-text-quiet)' }}
                            />
                          </div>
                          <p className="mt-1.5 text-[11px]" style={{ color: 'var(--kn-text-muted)' }}>
                            {item.sub}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedRole === 'right' && (
                  <div
                    className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                      color: 'var(--kn-text-muted)',
                    }}
                  >
                    <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--kn-accent)' }} />
                    <div className="space-y-1">
                      <div className="font-semibold" style={{ color: 'var(--kn-text)' }}>
                        {t.firmware.wizard.whyRightNoDfuTitle}
                      </div>
                      <p className="leading-relaxed">{t.firmware.wizard.whyRightNoDfuBody}</p>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
                    style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                  >
                    <span>{t.firmware.wizard.nextStep}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div
                className="space-y-5 rounded-2xl border p-6"
                style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">{t.firmware.wizard.step2Title}</h2>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFlashMethod('nrf52-dfu-zip')}
                      className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        backgroundColor:
                          effectiveMethod === 'nrf52-dfu-zip' ? 'var(--kn-surface-2)' : 'transparent',
                        borderColor:
                          effectiveMethod === 'nrf52-dfu-zip' ? 'var(--kn-accent)' : 'var(--kn-border)',
                        color:
                          effectiveMethod === 'nrf52-dfu-zip' ? 'var(--kn-text)' : 'var(--kn-text-muted)',
                      }}
                    >
                      <Usb className="h-3 w-3" />
                      <span>{t.firmware.serialDfu}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlashMethod('uf2')}
                      className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        backgroundColor: effectiveMethod === 'uf2' ? 'var(--kn-surface-2)' : 'transparent',
                        borderColor: effectiveMethod === 'uf2' ? 'var(--kn-accent)' : 'var(--kn-border)',
                        color: effectiveMethod === 'uf2' ? 'var(--kn-text)' : 'var(--kn-text-muted)',
                      }}
                    >
                      <FolderOpen className="h-3 w-3" />
                      <span>{t.firmware.uf2Drive}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {branchList.map((b) => {
                    const active = selectedBranch?.id === b.id;
                    const desc = t.firmware.branchDescriptions[b.id] ?? b.description;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBranchId(b.id)}
                        className="cursor-pointer rounded-xl border p-3.5 text-left transition"
                        style={{
                          backgroundColor: active ? 'var(--kn-surface-2)' : 'transparent',
                          borderColor: active ? 'var(--kn-accent)' : 'var(--kn-border)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{b.displayName}</span>
                          <span className="font-mono text-[10px]" style={{ color: 'var(--kn-text-muted)' }}>
                            {b.tagName ?? b.gitBranch}
                          </span>
                        </div>
                        <p
                          className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed"
                          style={{ color: 'var(--kn-text-muted)' }}
                        >
                          {desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
                  style={{
                    backgroundColor: 'var(--kn-surface-2)',
                    borderColor: 'var(--kn-border-subtle)',
                  }}
                >
                  <div>
                    {localFile ? (
                      <span>
                        {t.firmware.localFirmware}: <b>{localFile.name}</b> ({(localFile.size / 1024).toFixed(1)} KB)
                      </span>
                    ) : matchedArtifact ? (
                      <span>
                        {t.firmware.githubRelease}: <b>{matchedArtifact.name}</b>
                      </span>
                    ) : (
                      <span style={{ color: 'var(--kn-text-muted)' }}>
                        {t.firmware.noArtifactsPre}{' '}
                        <a
                          href={selectedBranch?.releaseUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                          style={{ color: 'var(--kn-accent)' }}
                        >
                          {t.firmware.noArtifactsRepo}
                        </a>{' '}
                        {t.firmware.noArtifactsPost}
                      </span>
                    )}
                  </div>

                  <label
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition hover:opacity-85"
                    style={{ borderColor: 'var(--kn-border)', backgroundColor: 'var(--kn-surface)' }}
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    <span>{localFile ? t.firmware.replaceFile : t.firmware.chooseLocal}</span>
                    <input
                      type="file"
                      accept=".zip,.uf2"
                      className="hidden"
                      onChange={(e) => setLocalFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{t.firmware.wizard.prevStep}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!matchedArtifact && !localFile}
                    onClick={() => setStep(3)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45"
                    style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                  >
                    <span>{t.firmware.wizard.nextStep}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div
                className="space-y-5 rounded-2xl border p-6"
                style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
              >
                <h2 className="text-sm font-semibold">{t.firmware.wizard.step3Title}</h2>

                {canSoftwareDfuSingle ? (
                  <div
                    className="space-y-4 rounded-xl border p-5"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-accent)',
                    }}
                  >
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                    >
                      {t.firmware.wizard.dfuAutoBadge}
                    </span>
                    <div className="text-sm font-semibold">{t.firmware.wizard.dfuAutoTitle}</div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--kn-text-muted)' }}>
                      {t.firmware.wizard.dfuAutoDesc}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSoftwareDfuAndAdvanceSingle()}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
                        style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        <span>{t.firmware.wizard.dfuTriggerNow}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStep(4);
                        }}
                        className="cursor-pointer rounded-lg border px-3 py-2 text-xs"
                        style={{
                          backgroundColor: 'var(--kn-surface)',
                          borderColor: 'var(--kn-border)',
                          color: 'var(--kn-text-muted)',
                        }}
                      >
                        {t.firmware.wizard.dfuSkipManual}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="space-y-4 rounded-xl border p-5"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                    }}
                  >
                    <div className="text-sm font-semibold">
                      {t.firmware.wizard.dfuManualTitle(roleLabels[selectedRole])}
                    </div>
                    <ol className="space-y-2.5 text-xs">
                      {t.firmware.wizard.dfuManualSteps.map((stepText, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--kn-accent)',
                              color: 'var(--kn-accent-fg)',
                            }}
                          >
                            {idx + 1}
                          </span>
                          <span className="pt-0.5 leading-relaxed">{stepText}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{t.firmware.wizard.prevStep}</span>
                  </button>

                  {!canSoftwareDfuSingle && (
                    <button
                      type="button"
                      onClick={() => {
                        setStep(4);
                      }}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
                      style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                    >
                      <span>{t.firmware.wizard.dfuManualConfirm}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {step === 4 && (
              <div
                className="space-y-5 rounded-2xl border p-6"
                style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
              >
                <h2 className="text-sm font-semibold">{t.firmware.wizard.step4Title}</h2>

                {progress && (
                  <div
                    className="space-y-2 rounded-xl border p-4 text-xs"
                    style={{
                      backgroundColor: 'var(--kn-surface-2)',
                      borderColor: 'var(--kn-border)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium">
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--kn-success)' }} />
                        ) : (
                          <Download className="h-4 w-4 animate-pulse" style={{ color: 'var(--kn-accent)' }} />
                        )}
                        {progress.message}
                      </span>
                      <span className="font-mono">{progress.percent}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/25">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${progress.percent}%`,
                          backgroundColor: isCompleted ? 'var(--kn-success)' : 'var(--kn-accent)',
                        }}
                      />
                    </div>
                  </div>
                )}

                {isCompleted && (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-xs"
                    style={{
                      backgroundColor: 'rgba(104,168,128,0.08)',
                      borderColor: 'rgba(104,168,128,0.35)',
                    }}
                  >
                    <div className="space-y-1">
                      <div className="font-semibold" style={{ color: 'var(--kn-success)' }}>
                        {t.firmware.wizard.flashSuccessTitle}
                      </div>
                      <p style={{ color: 'var(--kn-text-muted)' }}>
                        {t.firmware.wizard.flashSuccessDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => resetWizard('single')}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
                      style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t.firmware.wizard.flashAnother}</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStep(3)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs disabled:opacity-45"
                    style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{t.firmware.wizard.prevStep}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || (!matchedArtifact && !localFile)}
                    onClick={() => void handleSingleFlash()}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45"
                    style={{
                      backgroundColor: 'var(--kn-accent)',
                      color: 'var(--kn-accent-fg)',
                    }}
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    <span>
                      {busy
                        ? t.firmware.flashing
                        : canSoftwareDfuSingle && !dfuTriggeredBySoftware
                          ? t.firmware.enterDfuAndFlash
                          : t.firmware.startFlash}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
}
