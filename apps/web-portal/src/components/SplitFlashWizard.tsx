import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  FolderOpen,
  Rocket,
  Usb,
  X,
} from 'lucide-react';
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

interface SplitFlashWizardProps {
  open: boolean;
  keyboard: ConnectedKeyboard | null;
  manifest: FirmwareManifest | null;
  corsProxyBaseUrl: string;
  onClose: () => void;
  onBeforeFlash: () => Promise<void>;
  onFlashCompleted: () => void;
}

export function SplitFlashWizard({
  open,
  keyboard,
  manifest,
  corsProxyBaseUrl,
  onClose,
  onBeforeFlash,
  onFlashCompleted,
}: SplitFlashWizardProps) {
  const firmwareService = useMemo(() => new FirmwareService(), []);
  const hidClient = useMemo(() => new ControlHidClient(), []);
  const serialFlasher = useMemo(() => new NrfSerialFlasher(), []);
  const uf2Flasher = useMemo(() => new Uf2Flasher(), []);

  const kbEntries = useMemo(
    () => (manifest ? Object.values(manifest.keyboards) : []),
    [manifest],
  );

  const [selectedKbId, setSelectedKbId] = useState<string>(
    () => keyboard?.model && manifest?.keyboards[keyboard.model] ? keyboard.model : 'sofle',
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
  const [progress, setProgress] = useState<FlashProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const selectedBranch =
    selectedKb?.branches[selectedBranchId] ?? branchList[0] ?? null;

  const isCrossBranch =
    Boolean(keyboard?.branch && keyboard.branch !== 'unknown' && selectedBranch) &&
    keyboard?.branch !== selectedBranch?.id;

  const matchedArtifact = selectedBranch
    ? firmwareService.selectArtifact(selectedBranch, selectedRole, selectedVariant, flashMethod)
    : null;

  const hasNewerVersion =
    Boolean(keyboard && selectedBranch && selectedBranch.latest !== '0.0.0') &&
    compareSemver(selectedBranch!.latest, keyboard!.version) > 0;

  async function runFlashBuffer(buffer: ArrayBuffer, filename: string, format: ArtifactFormat) {
    if (format === 'nrf52-dfu-zip') {
      setProgress({
        phase: 'awaiting-port',
        percent: 5,
        message: '请在浏览器弹窗中选择进入 DFU 后的 nRF52 Bootloader 串口...',
      });
      const port = await serialFlasher.requestBootloaderPort();
      await serialFlasher.flashZip(port, buffer, setProgress);
      onFlashCompleted();
      return;
    }

    // UF2 flow: try File System Access API first, fallback to download + drag-drop
    try {
      await uf2Flasher.flashToMountedDrive(buffer, filename, setProgress);
      onFlashCompleted();
    } catch (err) {
      uf2Flasher.triggerDownloadFallback(buffer, filename);
      setProgress({
        phase: 'fallback-download',
        percent: 100,
        message: `已下载 ${filename}（${err instanceof Error ? err.message : '已切换为手动拖拽'}）。请将该文件拖入 NICENANO / RPI-RP2 盘符完成刷机。`,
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
          message: `正在读取本地固件 ${localFile.name}...`,
        });
        buffer = await localFile.arrayBuffer();
        filename = localFile.name;
        format = localFile.name.toLowerCase().endsWith('.zip') ? 'nrf52-dfu-zip' : 'uf2';
      } else if (matchedArtifact) {
        setProgress({
          phase: 'downloading',
          percent: 2,
          message: `正在从 GitHub 下载 ${matchedArtifact.name} 并校验 SHA-256...`,
        });
        buffer = await firmwareService.downloadAndVerify(
          matchedArtifact,
          corsProxyBaseUrl || manifest?.corsProxyBaseUrl,
        );
        filename = matchedArtifact.name;
        format = matchedArtifact.format;
      } else {
        throw new Error('当前分支尚未在 GitHub Releases 发布对应产物，请先选择本地 .zip / .uf2 固件文件测试刷机。');
      }

      if (
        selectedRole === 'left' &&
        keyboard?.supportsSoftwareDfu &&
        keyboard.hidDevice
      ) {
        setProgress({
          phase: 'entering-dfu',
          percent: 4,
          message: '正在通过 0xFF69 Raw HID 指令触发键盘进入 DFU Bootloader...',
        });
        await hidClient.enterBootloader(
          keyboard,
          format === 'nrf52-dfu-zip' ? 'serial-only' : 'uf2',
        );
        await new Promise((r) => setTimeout(r, 900));
      }

      await runFlashBuffer(buffer, filename, format);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--kf-surface)',
          borderColor: 'var(--kf-border)',
          color: 'var(--kf-text)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--kf-border)' }}
        >
          <div>
            <h2 className="text-base font-semibold">固件更新与分体刷机向导</h2>
            <p className="text-xs" style={{ color: 'var(--kf-text-muted)' }}>
              自动识别型号并从 GitHub 获取固件，支持 WebSerial DFU (.zip) 与 UF2 双模式
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 hover:opacity-80"
            style={{ color: 'var(--kf-text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          {/* Keyboard & Variant */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium" style={{ color: 'var(--kf-text-muted)' }}>
                目标键盘型号
              </span>
              <select
                value={selectedKb?.id ?? ''}
                onChange={(e) => setSelectedKbId(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--kf-surface-2)',
                  borderColor: 'var(--kf-border)',
                }}
              >
                {kbEntries.map((kb) => (
                  <option key={kb.id} value={kb.id}>
                    {kb.displayName}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium" style={{ color: 'var(--kf-text-muted)' }}>
                硬件屏幕变体
              </span>
              <select
                value={selectedVariant}
                onChange={(e) => setSelectedVariant(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--kf-surface-2)',
                  borderColor: 'var(--kf-border)',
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

          {/* Target Branch */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--kf-text-muted)' }}>
              选择目标固件分支
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {branchList.map((b) => {
                const active = selectedBranch?.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBranchId(b.id)}
                    className="cursor-pointer rounded-xl border p-3 text-left transition"
                    style={{
                      backgroundColor: active ? 'var(--kf-surface-2)' : 'transparent',
                      borderColor: active ? 'var(--kf-accent)' : 'var(--kf-border)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{b.displayName}</span>
                      <span className="font-mono text-[10px]" style={{ color: 'var(--kf-text-muted)' }}>
                        {b.tagName ?? `branch:${b.gitBranch}`}
                      </span>
                    </div>
                    <p
                      className="mt-1 line-clamp-2 text-[11px]"
                      style={{ color: 'var(--kf-text-muted)' }}
                    >
                      {b.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {isCrossBranch && (
            <div
              className="flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'rgba(245,158,11,0.08)',
                borderColor: 'rgba(245,158,11,0.35)',
                color: 'var(--kf-warning)',
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                检测到跨分支刷写（当前 <b>{keyboard?.branch}</b> → 目标{' '}
                <b>{selectedBranch?.id}</b>）。建议先给左/右手刷一次{' '}
                <code>settings_reset</code> 清空旧 NVS 键位与蓝牙绑定存储，再刷目标分支固件。
              </div>
            </div>
          )}

          {/* Split Role & Flash Method */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <span className="text-xs font-medium" style={{ color: 'var(--kf-text-muted)' }}>
                刷写分体目标
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'left', label: '左手 Central' },
                    { id: 'right', label: '右手 Peripheral' },
                    { id: 'settings_reset', label: 'settings_reset' },
                  ] as Array<{ id: ArtifactRole; label: string }>
                ).map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRole(role.id)}
                    className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                    style={{
                      backgroundColor:
                        selectedRole === role.id ? 'var(--kf-accent)' : 'var(--kf-surface-2)',
                      borderColor:
                        selectedRole === role.id ? 'var(--kf-accent)' : 'var(--kf-border)',
                      color: selectedRole === role.id ? '#fff' : 'var(--kf-text)',
                    }}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
              {selectedRole === 'right' && (
                <p className="text-[11px]" style={{ color: 'var(--kf-text-muted)' }}>
                  右手从机固件关闭了 USB 枚举（CONFIG_ZMK_USB=n），请插线至右手并<b>双击 Reset</b> 进 Bootloader 后点击下方刷机。
                </p>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-xs font-medium" style={{ color: 'var(--kf-text-muted)' }}>
                传输方式
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setFlashMethod('nrf52-dfu-zip')}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor:
                      flashMethod === 'nrf52-dfu-zip' ? 'var(--kf-accent)' : 'var(--kf-surface-2)',
                    borderColor:
                      flashMethod === 'nrf52-dfu-zip' ? 'var(--kf-accent)' : 'var(--kf-border)',
                    color: flashMethod === 'nrf52-dfu-zip' ? '#fff' : 'var(--kf-text)',
                  }}
                >
                  <Usb className="h-3.5 w-3.5" />
                  <span>串口 DFU (.zip)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlashMethod('uf2')}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor:
                      flashMethod === 'uf2' ? 'var(--kf-accent)' : 'var(--kf-surface-2)',
                    borderColor:
                      flashMethod === 'uf2' ? 'var(--kf-accent)' : 'var(--kf-border)',
                    color: flashMethod === 'uf2' ? '#fff' : 'var(--kf-text)',
                  }}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>UF2 盘符 (.uf2)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Local Override or GitHub Status */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--kf-surface-2)',
              borderColor: 'var(--kf-border)',
            }}
          >
            <div>
              {localFile ? (
                <span>
                  已选本地文件：<b>{localFile.name}</b> ({(localFile.size / 1024).toFixed(1)} KB)
                </span>
              ) : matchedArtifact ? (
                <span>
                  GitHub 产物：<b>{matchedArtifact.name}</b>{' '}
                  {hasNewerVersion && (
                    <span className="ml-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-400">
                      可更新
                    </span>
                  )}
                </span>
              ) : (
                <span style={{ color: 'var(--kf-text-muted)' }}>
                  该分支暂未在 Releases 挂载产物，可前往{' '}
                  <a
                    href={selectedBranch?.releaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                    style={{ color: 'var(--kf-accent)' }}
                  >
                    GitHub 分支
                  </a>{' '}
                  或选择本地固件刷写
                </span>
              )}
            </div>

            <label
              className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 hover:opacity-85"
              style={{ borderColor: 'var(--kf-border)', backgroundColor: 'var(--kf-surface)' }}
            >
              <FileUp className="h-3.5 w-3.5" />
              <span>{localFile ? '更换本地文件' : '选择本地 .zip/.uf2'}</span>
              <input
                type="file"
                accept=".zip,.uf2"
                className="hidden"
                onChange={(e) => setLocalFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          {/* Progress */}
          {progress && (
            <div
              className="space-y-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--kf-surface-2)',
                borderColor: 'var(--kf-border)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  {progress.phase === 'completed' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Download className="h-4 w-4 animate-pulse" style={{ color: 'var(--kf-accent)' }} />
                  )}
                  {progress.message}
                </span>
                <span className="font-mono">{progress.percent}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/30">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${progress.percent}%`,
                    backgroundColor: 'var(--kf-accent)',
                  }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              className="rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'rgba(239,68,68,0.1)',
                borderColor: 'rgba(239,68,68,0.35)',
                color: 'var(--kf-danger)',
              }}
            >
              {errorMsg}
            </div>
          )}
        </div>

        <div
          className="flex items-center justify-end gap-2 border-t px-5 py-3.5"
          style={{ borderColor: 'var(--kf-border)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border px-4 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--kf-surface-2)',
              borderColor: 'var(--kf-border)',
            }}
          >
            关闭
          </button>
          <button
            type="button"
            disabled={busy || (!matchedArtifact && !localFile)}
            onClick={handleStartFlash}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            style={{ backgroundColor: 'var(--kf-accent)' }}
          >
            <Rocket className="h-3.5 w-3.5" />
            <span>
              {busy
                ? '正在刷机...'
                : selectedRole === 'left' && keyboard?.supportsSoftwareDfu
                  ? '一键进 DFU 并刷机'
                  : '开始刷机'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
