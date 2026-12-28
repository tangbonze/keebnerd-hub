import type { FlashProgress } from '../../types/keyboard';

export function isUf2Buffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 512 || buffer.byteLength % 512 !== 0) {
    return false;
  }
  const view = new DataView(buffer);
  // UF2 magic0 = 0x0A324655 ("UF2\n"), magic1 = 0x9E5D5157
  return view.getUint32(0, true) === 0x0a324655 && view.getUint32(4, true) === 0x9e5d5157;
}

export class Uf2Flasher {
  supportsDirectoryPicker(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  }

  async flashToMountedDrive(
    uf2Buffer: ArrayBuffer,
    filename: string,
    onProgress?: (progress: FlashProgress) => void,
  ): Promise<void> {
    if (!this.supportsDirectoryPicker()) {
      throw new Error('当前浏览器不支持目录直写，将切换为下载拖拽模式。');
    }

    if (!isUf2Buffer(uf2Buffer)) {
      throw new Error('固件格式校验失败：不是有效的 UF2 文件。');
    }

    const picker = (window as unknown as {
      showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker;

    const dirHandle = await picker({ mode: 'readwrite' });

    // Confirm it looks like a UF2 bootloader volume (NICENANO / RPI-RP2)
    let isBootloaderDrive = false;
    try {
      await dirHandle.getFileHandle('INFO_UF2.TXT');
      isBootloaderDrive = true;
    } catch {
      try {
        await dirHandle.getFileHandle('CURRENT.UF2');
        isBootloaderDrive = true;
      } catch {
        isBootloaderDrive = false;
      }
    }

    if (!isBootloaderDrive) {
      throw new Error('所选目录缺少 INFO_UF2.TXT，请确认选择的是 NICENANO 或 RPI-RP2 盘符。');
    }

    onProgress?.({ phase: 'flashing', percent: 45, message: `正在写入 ${filename} 到 Bootloader 盘...` });

    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(uf2Buffer);
    await writable.close();

    onProgress?.({ phase: 'completed', percent: 100, message: 'UF2 写入完成，键盘已自动重启！' });
  }

  triggerDownloadFallback(uf2Buffer: ArrayBuffer, filename: string): void {
    const blob = new Blob([uf2Buffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}
