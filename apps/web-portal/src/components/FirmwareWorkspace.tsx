import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileUp,
  FolderOpen,
  Rocket,
  Usb,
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

interface FirmwareWorkspaceProps {
  keyboard: ConnectedKeyboard | null;
  manifest: FirmwareManifest | null;
  corsProxyBaseUrl: string;
  onBeforeFlash: () => Promise<void>;
  onFlashCompleted: () => void;
}

export function FirmwareWorkspace({
  keyboard,
  manifest,
  corsProxyBaseUrl,
  onBeforeFlash,
  onFlashCompleted,
}: FirmwareWorkspaceProps) {
  const firmwareService = useMemo(() => new FirmwareService(), []);
  const hidClient = useMemo(() => new ControlHidClient(), []);
  const serialFlasher = useMemo(() => new NrfSerialFlasher(), []);
  const uf2Flasher = useMemo(() => new Uf2Flasher(), []);

  const kbEntries = useMemo(
    () => (manifest ? Object.values(manifest.keyboards) : []),
    [manifest],
  );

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
  const [progress, setProgress] = useState<FlashProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedBranch = selectedKb?.branches[selectedBranchId] ?? branchList[0] ?? null;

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

    try {
      await uf2Flasher.flashToMountedDrive(buffer, filename, setProgress);
      onFlashCompleted();
    } catch (err) {
      uf2Flasher.triggerDownloadFallback(buffer, filename);
      setProgress({
        phase: 'fallback-download',
        percent: 100,
        message: `已下载 ${filename}（${err instanceof Error ? err.message : '已切换为手动拖拽'}）。请将该文件拖入 NICENANO / RPI-RP2 盘符。`,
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
        throw new Error('当前分支尚未在 GitHub Releases 发布产物，可先选择本地 .zip / .uf2 文件测试。');
      }

      if (selectedRole === 'left' && keyboard?.supportsSoftwareDfu && keyboard.hidDevice) {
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
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header + Split Topology Card */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">固件更新与分体刷机</h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--kn-text-muted)' }}>
              从 GitHub Releases 拉取各分支固件并校验 SHA-256，支持 WebSerial DFU (.zip) 与 UF2 双轨烧录
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedKb?.id ?? ''}
              onChange={(e) => setSelectedKbId(e.target.value)}
              className="rounded-lg border px-3 py-1.5 text-xs"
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
              className="rounded-lg border px-3 py-1.5 text-xs"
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

        {/* Split Half Role Cards (Entropy Keycap Card Aesthetic) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              {
                id: 'left',
                title: '左手 Central',
                sub: keyboard?.supportsSoftwareDfu
                  ? '支持 0xFF69 一键进 DFU'
                  : '插线左手或连接后自动进 DFU',
              },
              {
                id: 'right',
                title: '右手 Peripheral',
                sub: 'CONFIG_ZMK_USB=n，插线双击 Reset',
              },
              {
                id: 'settings_reset',
                title: 'settings_reset',
                sub: '跨分支刷机前清空旧 NVS 配置',
              },
            ] as Array<{ id: ArtifactRole; title: string; sub: string }>
          ).map((item) => {
            const active = selectedRole === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedRole(item.id)}
                className="cursor-pointer rounded-xl border p-4 text-left transition"
                style={{
                  backgroundColor: active ? 'var(--kn-surface-2)' : 'var(--kn-surface)',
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

        {/* Branch Selector */}
        <div
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
          }}
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-medium" style={{ color: 'var(--kn-text-muted)' }}>
              目标固件分支
            </span>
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
                <span>串口 DFU (.zip)</span>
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
                <span>UF2 盘符 (.uf2)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {branchList.map((b) => {
              const active = selectedBranch?.id === b.id;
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
                    {b.description}
                  </p>
                </button>
              );
            })}
          </div>

          {isCrossBranch && (
            <div
              className="mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'rgba(210,156,92,0.08)',
                borderColor: 'rgba(210,156,92,0.35)',
                color: 'var(--kn-warning)',
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                跨分支切换（<b>{keyboard?.branch}</b> → <b>{selectedBranch?.id}</b>）：建议先刷{' '}
                <code>settings_reset</code> 清空旧 NVS 数据后再刷目标分支固件。
              </div>
            </div>
          )}

          {/* Artifact & Local File Bar */}
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
            style={{
              backgroundColor: 'var(--kn-surface-2)',
              borderColor: 'var(--kn-border-subtle)',
            }}
          >
            <div>
              {localFile ? (
                <span>
                  本地固件：<b>{localFile.name}</b> ({(localFile.size / 1024).toFixed(1)} KB)
                </span>
              ) : matchedArtifact ? (
                <span>
                  GitHub Release：<b>{matchedArtifact.name}</b>
                  {hasNewerVersion && (
                    <span
                      className="ml-2 rounded px-1.5 py-0.5 text-[10px]"
                      style={{ backgroundColor: 'var(--kn-accent)', color: 'var(--kn-accent-fg)' }}
                    >
                      新版本
                    </span>
                  )}
                </span>
              ) : (
                <span style={{ color: 'var(--kn-text-muted)' }}>
                  该分支暂未在 Releases 挂载产物，可前往{' '}
                  <a
                    href={selectedBranch?.releaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                    style={{ color: 'var(--kn-accent)' }}
                  >
                    GitHub 仓库
                  </a>{' '}
                  或选择本地固件刷写
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition hover:opacity-85"
                style={{ borderColor: 'var(--kn-border)', backgroundColor: 'var(--kn-surface)' }}
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>{localFile ? '更换文件' : '本地 .zip/.uf2'}</span>
                <input
                  type="file"
                  accept=".zip,.uf2"
                  className="hidden"
                  onChange={(e) => setLocalFile(e.target.files?.[0] ?? null)}
                />
              </label>

              <button
                type="button"
                disabled={busy || (!matchedArtifact && !localFile)}
                onClick={handleStartFlash}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--kn-accent)',
                  color: 'var(--kn-accent-fg)',
                }}
              >
                <Rocket className="h-3.5 w-3.5" />
                <span>
                  {busy
                    ? '烧录中...'
                    : selectedRole === 'left' && keyboard?.supportsSoftwareDfu
                      ? '一键进 DFU 并刷机'
                      : '开始刷机'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Progress / Errors */}
        {progress && (
          <div
            className="space-y-2 rounded-xl border p-4 text-xs"
            style={{
              backgroundColor: 'var(--kn-surface)',
              borderColor: 'var(--kn-border)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-medium">
                {progress.phase === 'completed' ? (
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
                  backgroundColor: 'var(--kn-accent)',
                }}
              />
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
