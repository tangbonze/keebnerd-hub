import { describe, expect, it, vi } from 'vitest';
import { BOOTLOADER_SERIAL_FILTERS, slipDecode, slipEncode } from './NrfSerialFlasher';
import {
  AdafruitLegacyDfuFlasher,
  buildAdafruitInitPacket,
  buildHciHeader,
  buildHciSlipFrame,
  calcNordicCrc16,
  decodeAckNumber,
  extractFirmwareFromUf2,
} from './AdafruitLegacyDfuFlasher';

function makeUf2(payload: Uint8Array, baseAddr = 0x26000): ArrayBuffer {
  const blockCount = Math.ceil(payload.length / 256);
  const buf = new ArrayBuffer(blockCount * 512);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  for (let i = 0; i < blockCount; i++) {
    const off = i * 512;
    const chunk = payload.subarray(i * 256, Math.min((i + 1) * 256, payload.length));
    view.setUint32(off + 0, 0x0a324655, true);
    view.setUint32(off + 4, 0x9e5d5157, true);
    view.setUint32(off + 8, 0x00002000, true);
    view.setUint32(off + 12, baseAddr + i * 256, true);
    view.setUint32(off + 16, chunk.length, true);
    view.setUint32(off + 20, i, true);
    view.setUint32(off + 24, blockCount, true);
    view.setUint32(off + 28, 0xada52840, true);
    bytes.set(chunk, off + 32);
    view.setUint32(off + 508, 0x0ab16f30, true);
  }
  return buf;
}

describe('AdafruitLegacyDfuFlasher', () => {
  it('computes Nordic CRC16 matching adafruit-nrfutil', () => {
    const sample = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect(calcNordicCrc16(sample)).toBe(0x3fbd);
  });

  it('extracts contiguous firmware payload from UF2 blocks', () => {
    const raw = Uint8Array.from({ length: 600 }, (_, i) => (i * 7) & 0xff);
    const uf2 = makeUf2(raw);
    const extracted = extractFirmwareFromUf2(uf2);
    expect(Array.from(extracted)).toEqual(Array.from(raw));
  });

  it('builds valid Adafruit nRF52840 init packet and HCI-SLIP frames', () => {
    const fw = new Uint8Array(256).fill(0xaa);
    const init = buildAdafruitInitPacket(fw);
    const view = new DataView(init.buffer);
    expect(view.getUint16(0, true)).toBe(0x0052);
    expect(view.getUint16(2, true)).toBe(52840);
    expect(view.getUint16(8, true)).toBe(1);
    expect(view.getUint16(10, true)).toBe(0xfffe);
    expect(view.getUint16(12, true)).toBe(calcNordicCrc16(fw));

    const hdr = buildHciHeader(1, 20);
    expect((hdr[0] + hdr[1] + hdr[2] + hdr[3]) & 0xff).toBe(0);

    const frame = buildHciSlipFrame(1, new Uint8Array([0x03, 0x00, 0xc0, 0xdb]));
    const decoded = slipDecode(frame);
    expect(decoded.length).toBe(4 + 4 + 2);
  });

  it('flashes a UF2 image over mocked WebSerial and resyncs sequence on stale ACK', async () => {
    const raw = new Uint8Array(300).fill(0x5a);
    const uf2 = makeUf2(raw);

    const sentFrames: number[][] = [];
    let readQueue: Uint8Array[] = [];
    let closed = false;
    let firstPacket = true;

    const makeAckFrame = (ackNum: number) => {
      const b0 = (ackNum & 0x07) << 3;
      const b1 = 0;
      const b2 = 0;
      const b3 = (~(b0 + b1 + b2) + 1) & 0xff;
      return slipEncode(new Uint8Array([b0, b1, b2, b3]));
    };

    const mockPort = {
      open: async () => undefined,
      close: async () => {
        closed = true;
      },
      writable: new WritableStream<Uint8Array>({
        write(chunk) {
          sentFrames.push(Array.from(chunk));
          const decoded = slipDecode(chunk);
          const pktSeq = decoded[0] & 0x07;
          if (firstPacket && pktSeq === 1) {
            firstPacket = false;
            // Simulate stale bootloader sequence = 4 on first packet, triggering resync
            readQueue.push(makeAckFrame(4));
          } else {
            readQueue.push(makeAckFrame((pktSeq + 1) & 0x07));
          }
        },
      }),
      readable: new ReadableStream<Uint8Array>({
        async pull(controller) {
          while (readQueue.length === 0) {
            await new Promise((r) => setTimeout(r, 2));
          }
          controller.enqueue(readQueue.shift()!);
        },
      }),
    } as unknown as SerialPort;

    expect(decodeAckNumber(makeAckFrame(5))).toBe(5);

    const flasher = new AdafruitLegacyDfuFlasher();
    await flasher.flashUf2(mockPort, uf2);

    expect(closed).toBe(true);
    // START (retry once after resync = 2) + INIT + DATA (300B -> 1 frame) + STOP = 5 frames
    expect(sentFrames.length).toBe(5);
  });

  it('filters WebSerial port picker to known nRF52840 bootloader VID/PIDs only', async () => {
    const mockPort = {} as SerialPort;
    const requestPort = vi.fn(async () => mockPort);
    vi.stubGlobal('navigator', { serial: { requestPort, getPorts: async () => [] } });

    try {
      const flasher = new AdafruitLegacyDfuFlasher();
      const port = await flasher.requestBootloaderPort();
      expect(port).toBe(mockPort);
      expect(requestPort).toHaveBeenCalledWith({ filters: BOOTLOADER_SERIAL_FILTERS });
      expect(
        BOOTLOADER_SERIAL_FILTERS.some((f) => f.usbVendorId === 0x239a && f.usbProductId === 0x00b3),
      ).toBe(true);
      expect(
        BOOTLOADER_SERIAL_FILTERS.some((f) => f.usbVendorId === 0x1d50 && f.usbProductId === 0x615e),
      ).toBe(false);
      expect(BOOTLOADER_SERIAL_FILTERS.every((f) => f.usbVendorId && f.usbProductId)).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
