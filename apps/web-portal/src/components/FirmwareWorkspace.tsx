import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  FileUp,
  FolderOpen,
  HelpCircle,
  Rocket,
  RotateCcw,
  Usb,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type {
  ArtifactFormat,
  ArtifactRole,
  ConnectedKeyboard,
  FirmwareManifest,
  FlashProgress,
} from '../types/keyboard';
import { ControlHidClient } from '../services/hid/ControlHidClient';
import { FirmwareService, compareSemver } from '../services/github/FirmwareService';
import { NrfSerialFlasher } from '../services/flasher/NrfSerialFlasher';
import { Uf2Flasher } from '../services/flasher/Uf2Flasher';

interface FirmwareWorkspaceProps {
  keyboard: ConnectedKeyboard | null;
  manifest: FirmwareManifest | null;
  corsProxyBaseUrl: string;
  onBeforeFlash: () => Promise<void>;
  onFlashCompleted: () => void;
}

type WizardStep = 1 | 2 | 3 | 4;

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
  const serialFlasher = useMemo(() => new NrfSerialFlasher(), []);
  const uf2Flasher = useMemo(() => new Uf2Flasher(), []);

  const kbEntries = useMemo(
    () => (manifest ? Object.values(manifest.keyboards) : []),
    [manifest],
  );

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
  const [flashMethod, setFlashMethod] = useState<ArtifactFormat>('nrf52-dfu-zip');
  const [dfuConfirmed, setDfuConfirmed] = useState(false);
  const [dfuTriggeredBySoftware, setDfuTriggeredBySoftware] = useState(false);
  const [progress, setProgress] = useState<FlashProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedBranch = selectedKb?.branches[selectedBranchId] ?? branchList[0] ?? null;

  const isCrossBranch =
    selectedRole !== 'settings_reset' &&
    Boolean(keyboard?.branch && keyboard.branch !== 'unknown' && selectedBranch) &&
    keyboard?.branch !== selectedBranch?.id;

  const matchedArtifact = selectedBranch
    ? firmwareService.selectArtifact(selectedBranch, selectedRole, selectedVariant, flashMethod)
    : null;

  const hasNewerVersion =
    Boolean(keyboard && selectedBranch && selectedBranch.latest !== '0.0.0') &&
    compareSemver(selectedBranch!.latest, keyboard!.version) > 0;

  const canSoftwareDfu =
    selectedRole === 'left' && Boolean(keyboard?.supportsSoftwareDfu && keyboard.hidDevice);

  const roleLabels: Record<ArtifactRole, string> = {
    left: t.firmware.roles.leftTitle,
    right: t.firmware.roles.rightTitle,
    settings_reset: t.firmware.roles.resetTitle,
    single: 'Single',
    dongle: 'Dongle',
  };

  async function handleSoftwareDfuAndAdvance() {
    if (!keyboard?.hidDevice) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await onBeforeFlash();
      await hidClient.enterBootloader(
        keyboard,
        flashMethod === 'nrf52-dfu-zip' ? 'serial-only' : 'uf2',
      );
      await new Promise((r) => setTimeout(r, 900));
      setDfuTriggeredBySoftware(true);
      setDfuConfirmed(true);
      setStep(4);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function runFlashBuffer(buffer: ArrayBuffer, filename: string, format: ArtifactFormat) {
    if (format === 'nrf52-dfu-zip') {
      setProgress({
        phase: 'awaiting-port',
        percent: 5,
        message: t.firmware.awaitingPort,
      });
      const port = await serialFlasher.requestBootloaderPort();
      await serialFlasher.flashZip(port, buffer, setProgress);
      onFlashCompleted();
      return;
    }

    try {
      await uf2Flasher.flashToMountedDrive(buffer, filename, setProgress);
      onFlashCompleted();
    } catch (err) {
      uf2Flasher.triggerDownloadFallback(buffer, filename);
      setProgress({
        phase: 'fallback-download',
        percent: 100,
        message: t.firmware.fallbackDownload(
          filename,
          err instanceof Error ? err.message : 'fallback',
        ),
      });
    }
  }

  async function handleStartFlash() {
    setErrorMsg(null);
    setBusy(true);

    try {
      await onBeforeFlash();

      let buffer: ArrayBuffer;
      let filename: string;
      let format: ArtifactFormat;

      if (localFile) {
        setProgress({
          phase: 'verifying',
          percent: 3,
          message: t.firmware.readingLocal(localFile.name),
        });
        buffer = await localFile.arrayBuffer();
        filename = localFile.name;
        format = localFile.name.toLowerCase().endsWith('.zip') ? 'nrf52-dfu-zip' : 'uf2';
      } else if (matchedArtifact) {
        setProgress({
          phase: 'downloading',
          percent: 2,
          message: t.firmware.downloading(matchedArtifact.name),
        });
        buffer = await firmwareService.downloadAndVerify(
          matchedArtifact,
          corsProxyBaseUrl || manifest?.corsProxyBaseUrl,
        );
        filename = matchedArtifact.name;
        format = matchedArtifact.format;
      } else {
        throw new Error(t.firmware.noArtifactError);
      }

      if (canSoftwareDfu && !dfuTriggeredBySoftware) {
        setProgress({
          phase: 'entering-dfu',
          percent: 4,
          message: t.firmware.enteringDfu,
        });
        await hidClient.enterBootloader(
          keyboard!,
          format === 'nrf52-dfu-zip' ? 'serial-only' : 'uf2',
        );
        await new Promise((r) => setTimeout(r, 900));
        setDfuTriggeredBySoftware(true);
      }

      await runFlashBuffer(buffer, filename, format);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  function resetWizardKeepBranch() {
    setStep(1);
    setProgress(null);
    setErrorMsg(null);
    setDfuConfirmed(false);
    setDfuTriggeredBySoftware(false);
  }

  const isCompleted =
    progress?.phase === 'completed' || progress?.phase === 'fallback-download';

  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{t.firmware.heading}</h1>
          <p className="mt-1 text-xs" style={{ color: 'var(--kn-text-muted)' }}>
            {t.firmware.subtitle}
          </p>
        </div>

        {/* 4-Step Wizard Progress Stepper */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {t.firmware.wizard.steps.map((label, idx) => {
            const stepNum = (idx + 1) as WizardStep;
            const active = step === stepNum;
            const done = step > stepNum || (stepNum === 4 && isCompleted);
            const reachable = stepNum <= step || (stepNum === 2) || (stepNum === 3 && (matchedArtifact || localFile)) || (stepNum === 4 && dfuConfirmed);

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

        {/* STEP 1: Hardware & Half */}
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
                        setDfuConfirmed(false);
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

        {/* STEP 2: Branch & File Source */}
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
                      flashMethod === 'nrf52-dfu-zip' ? 'var(--kn-surface-2)' : 'transparent',
                    borderColor:
                      flashMethod === 'nrf52-dfu-zip' ? 'var(--kn-accent)' : 'var(--kn-border)',
                    color:
                      flashMethod === 'nrf52-dfu-zip' ? 'var(--kn-text)' : 'var(--kn-text-muted)',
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
                    backgroundColor: flashMethod === 'uf2' ? 'var(--kn-surface-2)' : 'transparent',
                    borderColor: flashMethod === 'uf2' ? 'var(--kn-accent)' : 'var(--kn-border)',
                    color: flashMethod === 'uf2' ? 'var(--kn-text)' : 'var(--kn-text-muted)',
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
                  onClick={() => {
                    setSelectedRole('settings_reset');
                    setStep(1);
                  }}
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

            {/* Artifact & Local File Bar */}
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

        {/* STEP 3: Enter DFU */}
        {step === 3 && (
          <div
            className="space-y-5 rounded-2xl border p-6"
            style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
          >
            <h2 className="text-sm font-semibold">{t.firmware.wizard.step3Title}</h2>

            {canSoftwareDfu ? (
              <div
                className="space-y-4 rounded-xl border p-5"
                style={{
                  backgroundColor: 'var(--kn-surface-2)',
                  borderColor: 'var(--kn-accent)',
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                    style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                  >
                    {t.firmware.wizard.dfuAutoBadge}
                  </span>
                </div>
                <div className="text-sm font-semibold">{t.firmware.wizard.dfuAutoTitle}</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--kn-text-muted)' }}>
                  {t.firmware.wizard.dfuAutoDesc}
                </p>

                {dfuTriggeredBySoftware && (
                  <div
                    className="flex items-center gap-2 text-xs font-medium"
                    style={{ color: 'var(--kn-success)' }}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{t.firmware.wizard.dfuSentOk}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSoftwareDfuAndAdvance()}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
                    style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    <span>{t.firmware.wizard.dfuTriggerNow}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDfuConfirmed(true);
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

              {!canSoftwareDfu && (
                <button
                  type="button"
                  onClick={() => {
                    setDfuConfirmed(true);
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

        {/* STEP 4: Review & Flash */}
        {step === 4 && (
          <div
            className="space-y-5 rounded-2xl border p-6"
            style={{ backgroundColor: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
          >
            <h2 className="text-sm font-semibold">{t.firmware.wizard.step4Title}</h2>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div
                className="rounded-xl border p-3"
                style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
              >
                <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>
                  {t.firmware.wizard.summaryTarget}
                </div>
                <div className="mt-1 font-semibold">{roleLabels[selectedRole]}</div>
              </div>
              <div
                className="rounded-xl border p-3"
                style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
              >
                <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>
                  {t.firmware.wizard.summarySource}
                </div>
                <div className="mt-1 truncate font-semibold">
                  {localFile?.name ?? matchedArtifact?.name ?? selectedBranch?.displayName}
                </div>
              </div>
              <div
                className="rounded-xl border p-3"
                style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
              >
                <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>
                  {t.firmware.wizard.summaryFormat}
                </div>
                <div className="mt-1 font-semibold">
                  {flashMethod === 'nrf52-dfu-zip' ? t.firmware.serialDfu : t.firmware.uf2Drive}
                </div>
              </div>
              <div
                className="rounded-xl border p-3"
                style={{ backgroundColor: 'var(--kn-surface-2)', borderColor: 'var(--kn-border-subtle)' }}
              >
                <div className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>
                  {t.firmware.wizard.summaryDfu}
                </div>
                <div className="mt-1 font-semibold" style={{ color: 'var(--kn-success)' }}>
                  {dfuConfirmed || !canSoftwareDfu
                    ? t.firmware.wizard.dfuStatusReady
                    : t.firmware.wizard.dfuStatusWillAuto}
                </div>
              </div>
            </div>

            {/* Progress Bar */}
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
                  onClick={resetWizardKeepBranch}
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
                onClick={handleStartFlash}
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
                    : canSoftwareDfu && !dfuTriggeredBySoftware
                      ? t.firmware.enterDfuAndFlash
                      : t.firmware.startFlash}
                </span>
              </button>
            </div>
          </div>
        )}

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
      </div>
    </div>
  );
}
