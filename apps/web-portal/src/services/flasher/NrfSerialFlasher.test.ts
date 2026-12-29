import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';
import {
  BOOTLOADER_SERIAL_FILTERS,
  NrfSerialFlasher,
  crc32,
  parseNrfDfuPackage,
  slipDecode,
  slipEncode,
} from './NrfSerialFlasher';
import { isUf2Buffer } from './Uf2Flasher';

describe('NrfSerialFlasher & Uf2Flasher primitives', () => {
  it('encodes and decodes SLIP frames with 0xC0 and 0xDB escaping', () => {
    const raw = new Uint8Array([0x01, 0xc0, 0x02, 0xdb, 0x03]);
    const encoded = slipEncode(raw);
    expect(encoded[0]).toBe(0xc0);
    expect(encoded[encoded.length - 1]).toBe(0xc0);
    expect(Array.from(slipDecode(encoded))).toEqual(Array.from(raw));
  });

  it('computes standard IEEE 802.3 CRC-32', () => {
    const input = new TextEncoder().encode('123456789');
    expect(crc32(input)).toBe(0xcbf43926);
  });

  it('parses Adafruit nRF52 DFU .zip packages via JSZip', async () => {
    const zip = new JSZip();
    zip.file(
      'manifest.json',
      JSON.stringify({
        manifest: {
          application: { dat_file: 'app.dat', bin_file: 'app.bin' },
        },
      }),
    );
    zip.file('app.dat', new Uint8Array([0x12, 0x34]));
    zip.file('app.bin', new Uint8Array([0xaa, 0xbb, 0xcc]));
    const buf = await zip.generateAsync({ type: 'arraybuffer' });

    const pkg = await parseNrfDfuPackage(buf);
    expect(Array.from(pkg.initPacket)).toEqual([0x12, 0x34]);
    expect(Array.from(pkg.firmware)).toEqual([0xaa, 0xbb, 0xcc]);
  });

  it('validates UF2 magic headers', () => {
    const valid = new ArrayBuffer(512);
    const view = new DataView(valid);
    view.setUint32(0, 0x0a324655, true);
    view.setUint32(4, 0x9e5d5157, true);
    expect(isUf2Buffer(valid)).toBe(true);
    expect(isUf2Buffer(new ArrayBuffer(100))).toBe(false);
  });

  it('passes bootloader VID/PID filters to navigator.serial.requestPort', async () => {
    const mockPort = {} as SerialPort;
    const requestPort = vi.fn(async () => mockPort);
    vi.stubGlobal('navigator', { serial: { requestPort, getPorts: async () => [] } });

    try {
      const flasher = new NrfSerialFlasher();
      await flasher.requestBootloaderPort();
      expect(requestPort).toHaveBeenCalledWith({ filters: BOOTLOADER_SERIAL_FILTERS });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
