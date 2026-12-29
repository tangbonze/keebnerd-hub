import JSZip from 'jszip';
import type { FlashProgress } from '../../types/keyboard';

// SLIP framing constants
const SLIP_END = 0xc0;
const SLIP_ESC = 0xdb;
const SLIP_ESC_END = 0xdc;
const SLIP_ESC_ESC = 0xdd;

// Nordic / Adafruit Secure DFU Serial opcodes
const OP_CREATE_OBJECT = 0x01;
const OP_SET_PRN = 0x02;
const OP_CRC_GET = 0x03;
const OP_EXECUTE = 0x04;
const OP_SELECT_OBJECT = 0x06;
const OP_MTU_GET = 0x07;
const OP_WRITE_OBJECT = 0x08;
const OP_PING = 0x09;
const OP_RESPONSE = 0x60;

const OBJ_COMMAND = 0x01;
const OBJ_DATA = 0x02;
const RES_SUCCESS = 0x01;

export function slipEncode(payload: Uint8Array): Uint8Array {
  const out: number[] = [SLIP_END];
  for (const byte of payload) {
    if (byte === SLIP_END) {
      out.push(SLIP_ESC, SLIP_ESC_END);
    } else if (byte === SLIP_ESC) {
      out.push(SLIP_ESC, SLIP_ESC_ESC);
    } else {
      out.push(byte);
    }
  }
  out.push(SLIP_END);
  return new Uint8Array(out);
}

export function slipDecode(frame: Uint8Array): Uint8Array {
  const out: number[] = [];
  let escaped = false;
  for (const byte of frame) {
    if (byte === SLIP_END) {
      if (out.length > 0) break;
      continue;
    }
    if (escaped) {
      if (byte === SLIP_ESC_END) out.push(SLIP_END);
      else if (byte === SLIP_ESC_ESC) out.push(SLIP_ESC);
      else out.push(byte);
      escaped = false;
    } else if (byte === SLIP_ESC) {
      escaped = true;
    } else {
      out.push(byte);
    }
  }
  return new Uint8Array(out);
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array, seed = 0): number {
  let crc = (seed ^ 0xffffffff) >>> 0;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ParsedDfuPackage {
  initPacket: Uint8Array;
  firmware: Uint8Array;
}

export async function parseNrfDfuPackage(zipBuffer: ArrayBuffer): Promise<ParsedDfuPackage> {
  const zip = await JSZip.loadAsync(zipBuffer);
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) {
    throw new Error('DFU .zip 包中缺少 manifest.json');
  }

  const parsed = JSON.parse(await manifestFile.async('string')) as {
    manifest?: {
      application?: { dat_file: string; bin_file: string };
    };
  };

  const app = parsed.manifest?.application;
  if (!app?.dat_file || !app?.bin_file) {
    throw new Error('DFU manifest.json 中缺少 application dat_file / bin_file');
  }

  const datEntry = zip.file(app.dat_file);
  const binEntry = zip.file(app.bin_file);
  if (!datEntry || !binEntry) {
    throw new Error('DFU .zip 包中缺少 .dat 或 .bin 固件内容');
  }

  return {
    initPacket: await datEntry.async('uint8array'),
    firmware: await binEntry.async('uint8array'),
  };
}

function leUint32(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function leUint16(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function putLeUint32(val: number): number[] {
  return [val & 0xff, (val >>> 8) & 0xff, (val >>> 16) & 0xff, (val >>> 24) & 0xff];
}

/**
 * USB VID/PID filters for known nRF52840 bootloader (DFU / UF2) devices.
 * Excludes running ZMK keyboards (e.g. 0x1d50:0x615e) and unrelated serial ports
 * (Bluetooth virtual COM ports, USB-UART bridges, debug probes) from the browser picker.
 */
export const BOOTLOADER_SERIAL_FILTERS: SerialPortFilter[] = [
  // nice!nano v1/v2 & Pro Micro / SuperMini / nologo nRF52840 clones
  { usbVendorId: 0x239a, usbProductId: 0x00b3 },
  // nRFMicro
  { usbVendorId: 0x1209, usbProductId: 0x5284 },
  // BlueMicro nRF52840
  { usbVendorId: 0x1d50, usbProductId: 0x6160 },
  // Seeed XIAO nRF52840 / Sense
  { usbVendorId: 0x2886, usbProductId: 0x0044 },
  { usbVendorId: 0x2886, usbProductId: 0x0045 },
  // Adafruit Feather nRF52840 Express / pca10059 / mdk_nrf52840_dongle
  { usbVendorId: 0x239a, usbProductId: 0x0029 },
  { usbVendorId: 0x239a, usbProductId: 0x002a },
  // Adafruit Feather nRF52840 Sense
  { usbVendorId: 0x239a, usbProductId: 0x0087 },
  { usbVendorId: 0x239a, usbProductId: 0x0088 },
  // Adafruit ItsyBitsy nRF52840 Express
  { usbVendorId: 0x239a, usbProductId: 0x0051 },
  { usbVendorId: 0x239a, usbProductId: 0x0052 },
  // SparkFun nRF52840 MicroMod
  { usbVendorId: 0x1b4f, usbProductId: 0x0022 },
  { usbVendorId: 0x1b4f, usbProductId: 0x0023 },
  // Nordic Semiconductor Open DFU Bootloader
  { usbVendorId: 0x1915, usbProductId: 0x521f },
];

export class NrfSerialFlasher {
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private rxBuffer: number[] = [];

  async requestBootloaderPort(): Promise<SerialPort> {
    if (typeof navigator === 'undefined' || !navigator.serial) {
      throw new Error('当前浏览器不支持 WebSerial API，请使用桌面版 Chrome 或 Edge。');
    }
    return navigator.serial.requestPort({
      filters: BOOTLOADER_SERIAL_FILTERS,
    });
  }

  async flashZip(
    port: SerialPort,
    zipBuffer: ArrayBuffer,
    onProgress?: (progress: FlashProgress) => void,
  ): Promise<void> {
    const pkg = await parseNrfDfuPackage(zipBuffer);

    onProgress?.({ phase: 'flashing', percent: 2, message: '正在打开 nRF52 Bootloader 串口...' });
    await port.open({ baudRate: 115200 });

    const writer = port.writable?.getWriter();
    if (!port.readable || !writer) {
      throw new Error('串口不可读写');
    }
    this.reader = port.readable.getReader();
    this.rxBuffer = [];

    try {
      await this.ping(writer, 0x4b);
      await this.setPrn(writer, 0);
      const mtu = await this.getMtu(writer);
      const maxWriteChunk = Math.max(16, Math.floor((mtu - 1) / 2) - 2);

      onProgress?.({ phase: 'flashing', percent: 8, message: '正在校验并写入 Init Packet...' });
      await this.sendObject(writer, OBJ_COMMAND, pkg.initPacket, maxWriteChunk);

      onProgress?.({ phase: 'flashing', percent: 15, message: '正在烧录固件镜像...' });
      await this.sendObject(writer, OBJ_DATA, pkg.firmware, maxWriteChunk, (done, total) => {
        const pct = 15 + Math.round((done / total) * 82);
        onProgress?.({
          phase: 'flashing',
          percent: pct,
          message: `正在烧录固件 ${Math.round((done / total) * 100)}% (${done}/${total} B)`,
        });
      });

      onProgress?.({ phase: 'completed', percent: 100, message: '烧录完成，键盘正在重启...' });
    } finally {
      try {
        writer.releaseLock();
      } catch {
        // ignore
      }
      try {
        await this.reader?.cancel();
        this.reader?.releaseLock();
      } catch {
        // ignore
      }
      this.reader = null;
      try {
        await port.close();
      } catch {
        // port closes naturally on reboot
      }
    }
  }

  private async sendFrame(
    writer: WritableStreamDefaultWriter<Uint8Array>,
    payload: number[],
    expectedOpcode: number,
  ): Promise<Uint8Array> {
    await writer.write(slipEncode(new Uint8Array(payload)));
    const rsp = await this.readSlipPacket(5000);
    if (rsp.length < 3 || rsp[0] !== OP_RESPONSE || rsp[1] !== expectedOpcode) {
      throw new Error(`DFU 响应异常: [${Array.from(rsp).join(',')}]`);
    }
    if (rsp[2] !== RES_SUCCESS) {
      throw new Error(`DFU 指令 0x${expectedOpcode.toString(16)} 失败，错误码 0x${rsp[2].toString(16)}`);
    }
    return rsp.subarray(3);
  }

  private async readSlipPacket(timeoutMs: number): Promise<Uint8Array> {
    if (!this.reader) throw new Error('Serial reader unavailable');
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      const endIdx = this.rxBuffer.indexOf(SLIP_END);
      if (endIdx !== -1) {
        const rawFrame = new Uint8Array(this.rxBuffer.splice(0, endIdx + 1));
        const decoded = slipDecode(rawFrame);
        if (decoded.length > 0) return decoded;
        continue;
      }

      const { value, done } = await this.reader.read();
      if (done) break;
      if (value) {
        for (const b of value) this.rxBuffer.push(b);
      }
    }
    throw new Error('等待 Bootloader DFU 响应超时');
  }

  private async ping(writer: WritableStreamDefaultWriter<Uint8Array>, id: number): Promise<void> {
    const data = await this.sendFrame(writer, [OP_PING, id], OP_PING);
    if (data[0] !== id) throw new Error('DFU PING 回显不匹配');
  }

  private async setPrn(writer: WritableStreamDefaultWriter<Uint8Array>, prn: number): Promise<void> {
    await this.sendFrame(writer, [OP_SET_PRN, prn & 0xff, (prn >>> 8) & 0xff], OP_SET_PRN);
  }

  private async getMtu(writer: WritableStreamDefaultWriter<Uint8Array>): Promise<number> {
    const data = await this.sendFrame(writer, [OP_MTU_GET], OP_MTU_GET);
    return leUint16(data, 0);
  }

  private async selectObject(
    writer: WritableStreamDefaultWriter<Uint8Array>,
    type: number,
  ): Promise<{ maxSize: number; offset: number; crc: number }> {
    const data = await this.sendFrame(writer, [OP_SELECT_OBJECT, type], OP_SELECT_OBJECT);
    return {
      maxSize: leUint32(data, 0),
      offset: leUint32(data, 4),
      crc: leUint32(data, 8),
    };
  }

  private async sendObject(
    writer: WritableStreamDefaultWriter<Uint8Array>,
    type: number,
    bytes: Uint8Array,
    maxWriteChunk: number,
    onChunkProgress?: (written: number, total: number) => void,
  ): Promise<void> {
    const { maxSize } = await this.selectObject(writer, type);
    const pageLimit = maxSize > 0 ? maxSize : bytes.length;
    let offset = 0;

    while (offset < bytes.length) {
      const pageLen = Math.min(pageLimit, bytes.length - offset);
      const pageSlice = bytes.subarray(offset, offset + pageLen);

      await this.sendFrame(
        writer,
        [OP_CREATE_OBJECT, type, ...putLeUint32(pageLen)],
        OP_CREATE_OBJECT,
      );

      let pageOffset = 0;
      while (pageOffset < pageLen) {
        const chunkLen = Math.min(maxWriteChunk, pageLen - pageOffset);
        const chunk = pageSlice.subarray(pageOffset, pageOffset + chunkLen);
        await writer.write(slipEncode(new Uint8Array([OP_WRITE_OBJECT, ...chunk])));
        pageOffset += chunkLen;
        onChunkProgress?.(offset + pageOffset, bytes.length);
      }

      const crcData = await this.sendFrame(writer, [OP_CRC_GET], OP_CRC_GET);
      const remoteOffset = leUint32(crcData, 0);
      const remoteCrc = leUint32(crcData, 4);
      const expectedOffset = offset + pageLen;
      const expectedCrc = crc32(bytes.subarray(0, expectedOffset));

      if (remoteOffset !== expectedOffset || remoteCrc !== expectedCrc) {
        throw new Error(
          `DFU CRC 校验失败 (offset ${remoteOffset}/${expectedOffset}, crc ${remoteCrc.toString(16)}/${expectedCrc.toString(16)})`,
        );
      }

      await this.sendFrame(writer, [OP_EXECUTE], OP_EXECUTE);
      offset += pageLen;
    }
  }
}
