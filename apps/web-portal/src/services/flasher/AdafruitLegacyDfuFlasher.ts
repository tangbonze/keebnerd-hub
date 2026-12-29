import { BOOTLOADER_SERIAL_FILTERS, slipDecode, slipEncode } from './NrfSerialFlasher';
import { isUf2Buffer } from './Uf2Flasher';
import type { FlashProgress } from '../../types/keyboard';

const DFU_INIT_PACKET = 1;
const DFU_START_PACKET = 3;
const DFU_DATA_PACKET = 4;
const DFU_STOP_DATA_PACKET = 5;

const DFU_UPDATE_MODE_APP = 4;
const HCI_PACKET_TYPE = 14;
const ADAFRUIT_DEVICE_TYPE = 0x0052;
const ADAFRUIT_DEV_REV_NRF52840 = 52840;
const DFU_SOFTDEVICE_ANY = 0xfffe;
const DFU_PACKET_MAX_SIZE = 512;

function putLe16(val: number): [number, number] {
  return [val & 0xff, (val >>> 8) & 0xff];
}

function putLe32(val: number): [number, number, number, number] {
  return [val & 0xff, (val >>> 8) & 0xff, (val >>> 16) & 0xff, (val >>> 24) & 0xff];
}

/**
 * Nordic SDK 11 CCITT-FALSE variant used by adafruit-nrfutil (`nordicsemi/dfu/crc16.py`)
 * and `Adafruit_nRF52_Bootloader`.
 */
export function calcNordicCrc16(data: Uint8Array, initial = 0xffff): number {
  let crc = initial & 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc = ((crc >>> 8) & 0x00ff) | ((crc << 8) & 0xff00);
    crc ^= data[i];
    crc ^= (crc & 0x00ff) >>> 4;
    crc ^= ((crc << 8) << 4) & 0xffff;
    crc ^= (((crc & 0x00ff) << 4) << 1) & 0xffff;
    crc &= 0xffff;
  }
  return crc & 0xffff;
}

/**
 * Extracts raw contiguous application firmware bytes from a UF2 container.
 */
export function extractFirmwareFromUf2(uf2Buffer: ArrayBuffer): Uint8Array {
  if (!isUf2Buffer(uf2Buffer)) {
    throw new Error('无效的 UF2 固件格式');
  }

  const view = new DataView(uf2Buffer);
  const blockCount = uf2Buffer.byteLength / 512;
  const blocks: Array<{ targetAddr: number; payload: Uint8Array }> = [];

  for (let i = 0; i < blockCount; i++) {
    const off = i * 512;
    const flags = view.getUint32(off + 8, true);
    // Skip comment/ignored blocks if UF2_FLAG_NOT_MAIN_FLASH (0x00000001) is set
    if ((flags & 0x00000001) !== 0) continue;

    const targetAddr = view.getUint32(off + 12, true);
    const payloadSize = view.getUint32(off + 16, true);
    if (payloadSize === 0 || payloadSize > 476) continue;

    blocks.push({
      targetAddr,
      payload: new Uint8Array(uf2Buffer, off + 32, payloadSize),
    });
  }

  if (blocks.length === 0) {
    throw new Error('UF2 镜像中未找到可烧录的数据块');
  }

  blocks.sort((a, b) => a.targetAddr - b.targetAddr);
  const totalBytes = blocks.reduce((acc, b) => acc + b.payload.length, 0);
  const out = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const blk of blocks) {
    out.set(blk.payload, cursor);
    cursor += blk.payload.length;
  }
  return out;
}

/**
 * Builds the 14-byte Adafruit/Nordic SDK 11 DFU init packet (dfu_ver 0.5).
 */
export function buildAdafruitInitPacket(firmware: Uint8Array): Uint8Array {
  const crc = calcNordicCrc16(firmware, 0xffff);
  return new Uint8Array([
    ...putLe16(ADAFRUIT_DEVICE_TYPE),
    ...putLe16(ADAFRUIT_DEV_REV_NRF52840),
    ...putLe32(0xffffffff),
    ...putLe16(1),
    ...putLe16(DFU_SOFTDEVICE_ANY),
    ...putLe16(crc),
  ]);
}

/**
 * Builds the 4-byte Nordic HCI-SLIP packet header.
 */
export function buildHciHeader(seq: number, payloadLength: number): Uint8Array {
  const b0 = (seq & 0x07) | (((seq + 1) & 0x07) << 3) | (1 << 6) | (1 << 7);
  const b1 = HCI_PACKET_TYPE | ((payloadLength & 0x0f) << 4);
  const b2 = (payloadLength >>> 4) & 0xff;
  const b3 = (~(b0 + b1 + b2) + 1) & 0xff;
  return new Uint8Array([b0, b1, b2, b3]);
}

/**
 * Wraps payload with HCI header + CRC16 + SLIP 0xC0 framing.
 */
export function buildHciSlipFrame(seq: number, payload: Uint8Array): Uint8Array {
  const hdr = buildHciHeader(seq, payload.length);
  const body = new Uint8Array(hdr.length + payload.length + 2);
  body.set(hdr, 0);
  body.set(payload, hdr.length);
  const crc = calcNordicCrc16(body.subarray(0, hdr.length + payload.length), 0xffff);
  body[hdr.length + payload.length] = crc & 0xff;
  body[hdr.length + payload.length + 1] = (crc >>> 8) & 0xff;
  return slipEncode(body);
}

/**
 * Extracts ACK number from a raw SLIP-encoded bootloader ACK frame.
 */
export function decodeAckNumber(rawFrame: Uint8Array): number {
  const decoded = slipDecode(rawFrame);
  if (decoded.length < 4) {
    throw new Error('Bootloader ACK 帧长度无效');
  }
  const sum = (decoded[0] + decoded[1] + decoded[2] + decoded[3]) & 0xff;
  if (sum !== 0) {
    throw new Error('Bootloader ACK 帧校验失败');
  }
  return (decoded[0] >>> 3) & 0x07;
}

export class AdafruitLegacyDfuFlasher {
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

  async flashUf2(
    port: SerialPort,
    uf2Buffer: ArrayBuffer,
    onProgress?: (progress: FlashProgress) => void,
  ): Promise<void> {
    const firmware = extractFirmwareFromUf2(uf2Buffer);
    await this.flashBin(port, firmware, onProgress);
  }

  async flashBin(
    port: SerialPort,
    rawFirmware: Uint8Array,
    onProgress?: (progress: FlashProgress) => void,
  ): Promise<void> {
    // Word-align payload for dfu_transport_serial.c (plen = len/4 - 1)
    const pad = (4 - (rawFirmware.length % 4)) % 4;
    const firmware =
      pad === 0
        ? rawFirmware
        : (() => {
            const aligned = new Uint8Array(rawFirmware.length + pad);
            aligned.set(rawFirmware);
            aligned.fill(0xff, rawFirmware.length);
            return aligned;
          })();

    onProgress?.({ phase: 'flashing', percent: 3, message: 'Opening DFU serial port...' });
    await port.open({ baudRate: 115200 });

    const writer = port.writable?.getWriter();
    if (!port.readable || !writer) {
      throw new Error('Bootloader 串口不可读写');
    }
    this.reader = port.readable.getReader();
    this.rxBuffer = [];

    // Adafruit bootloader HCI transport expects initial sequence number 1
    let seq = 1;

    try {
      await new Promise((r) => setTimeout(r, 80));

      // 1. DFU_START_PACKET (type=3, mode=APPLICATION(4), sd_size=0, bl_size=0, app_size)
      onProgress?.({ phase: 'flashing', percent: 6, message: 'Erasing flash...' });
      const startPayload = new Uint8Array([
        ...putLe32(DFU_START_PACKET),
        ...putLe32(DFU_UPDATE_MODE_APP),
        ...putLe32(0),
        ...putLe32(0),
        ...putLe32(firmware.length),
      ]);
      seq = await this.sendReliable(writer, seq, startPayload, 3000);

      const eraseWaitMs = Math.max(550, (Math.floor(firmware.length / 4096) + 1) * 90);
      await new Promise((r) => setTimeout(r, eraseWaitMs));

      // 2. DFU_INIT_PACKET (type=1, initPacket, 0x0000 padding)
      onProgress?.({ phase: 'flashing', percent: 12, message: 'Sending init packet...' });
      const initData = buildAdafruitInitPacket(firmware);
      const initPayload = new Uint8Array(4 + initData.length + 2);
      initPayload.set(putLe32(DFU_INIT_PACKET), 0);
      initPayload.set(initData, 4);
      initPayload.set([0x00, 0x00], 4 + initData.length);
      seq = await this.sendReliable(writer, seq, initPayload, 2500);

      // 3. DFU_DATA_PACKET (type=4, 512B chunks)
      let frameIdx = 0;
      for (let offset = 0; offset < firmware.length; offset += DFU_PACKET_MAX_SIZE) {
        const chunk = firmware.subarray(
          offset,
          Math.min(offset + DFU_PACKET_MAX_SIZE, firmware.length),
        );
        const dataPayload = new Uint8Array(4 + chunk.length);
        dataPayload.set(putLe32(DFU_DATA_PACKET), 0);
        dataPayload.set(chunk, 4);
        seq = await this.sendReliable(writer, seq, dataPayload, 3500);

        frameIdx += 1;
        if (frameIdx % 8 === 0) {
          await new Promise((r) => setTimeout(r, 40));
        }

        const written = offset + chunk.length;
        const pct = 15 + Math.round((written / firmware.length) * 81);
        onProgress?.({
          phase: 'flashing',
          percent: pct,
          message: `Flashing via USB Serial ${Math.round((written / firmware.length) * 100)}% (${Math.round(written / 1024)}/${Math.round(firmware.length / 1024)} KB)`,
        });
      }

      // 4. DFU_STOP_DATA_PACKET (type=5) -> validates CRC16 and activates/reboots
      onProgress?.({ phase: 'flashing', percent: 98, message: 'Validating & activating firmware...' });
      const stopPayload = new Uint8Array(putLe32(DFU_STOP_DATA_PACKET));
      try {
        await this.sendReliable(writer, seq, stopPayload, 2000);
      } catch {
        // Bootloader may reset USB immediately on activation
      }

      onProgress?.({
        phase: 'completed',
        percent: 100,
        message: 'Serial DFU complete! Keyboard rebooting...',
      });
    } finally {
      try {
        await this.reader?.cancel();
      } catch {
        // ignore if device already rebooted
      }
      this.reader?.releaseLock();
      this.reader = null;
      try {
        writer.releaseLock();
      } catch {
        // ignore
      }
      try {
        await port.close();
      } catch {
        // ignore
      }
    }
  }

  private async sendReliable(
    writer: WritableStreamDefaultWriter<Uint8Array>,
    seq: number,
    payload: Uint8Array,
    timeoutMs: number,
  ): Promise<number> {
    let currentSeq = seq & 0x07;
    for (let attempt = 0; attempt < 4; attempt++) {
      const frame = buildHciSlipFrame(currentSeq, payload);
      await writer.write(frame);
      const ack = await this.readAck(timeoutMs);
      const expectedAck = (currentSeq + 1) & 0x07;
      if (ack === expectedAck) {
        return expectedAck;
      }
      // Bootloader returns its current expected sequence number on mismatch
      currentSeq = ack & 0x07;
    }
    throw new Error('Serial DFU ACK sequence mismatch after retries');
  }

  private async readAck(timeoutMs: number): Promise<number> {
    if (!this.reader) throw new Error('Serial reader uninitialized');
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      const firstEnd = this.rxBuffer.indexOf(0xc0);
      if (firstEnd !== -1) {
        // Skip leading 0xC0 delimiter if present
        let secondEnd = this.rxBuffer.indexOf(0xc0, firstEnd + 1);
        if (firstEnd > 0) {
          secondEnd = firstEnd;
        }
        if (secondEnd !== -1) {
          const slice = this.rxBuffer.splice(0, secondEnd + 1);
          const raw = new Uint8Array(slice);
          if (raw.length >= 6) {
            return decodeAckNumber(raw);
          }
          continue;
        }
      }

      const remaining = Math.max(50, deadline - Date.now());
      const res = await Promise.race([
        this.reader.read(),
        new Promise<{ value?: Uint8Array; done: boolean }>((_, reject) =>
          setTimeout(() => reject(new Error('Adafruit Serial DFU ACK timeout')), remaining),
        ),
      ]);
      if (res.done || !res.value) {
        throw new Error('Bootloader disconnected before sending ACK');
      }
      for (const b of res.value) {
        this.rxBuffer.push(b);
      }
    }

    throw new Error('Adafruit Serial DFU ACK timeout');
  }
}
