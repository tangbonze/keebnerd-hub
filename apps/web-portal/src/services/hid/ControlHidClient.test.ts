import { describe, expect, it, vi } from 'vitest';
import {
  CMD_ENTER_DFU,
  CMD_GET_INFO,
  CONTROL_HID_USAGE,
  CONTROL_HID_USAGE_PAGE,
  ControlHidClient,
  RSP_DFU_ACK,
  RSP_INFO,
  VIAL_HID_USAGE,
  VIAL_HID_USAGE_PAGE,
  encodeCommandPacket,
  inferKeyboardHeuristic,
  parseControlInfoPacket,
} from './ControlHidClient';

function buildInfoPacket(opts: {
  branch: number;
  role: number;
  caps: number;
  major: number;
  minor: number;
  patch: number;
  model: string;
  variant: string;
}): Uint8Array {
  const buf = new Uint8Array(32);
  buf[0] = RSP_INFO;
  buf[1] = 0x01;
  buf[2] = opts.branch;
  buf[3] = opts.role;
  buf[4] = opts.caps;
  buf[5] = opts.major;
  buf[6] = opts.minor;
  buf[7] = opts.patch;
  const enc = new TextEncoder();
  buf.set(enc.encode(opts.model).subarray(0, 12), 8);
  buf.set(enc.encode(opts.variant).subarray(0, 8), 20);
  return buf;
}

describe('ControlHidClient', () => {
  it('parses RSP_INFO packets across all three branches', () => {
    const vial = parseControlInfoPacket(
      buildInfoPacket({
        branch: 1,
        role: 1,
        caps: 0x03,
        major: 1,
        minor: 2,
        patch: 3,
        model: 'sofle',
        variant: 'oled',
      }),
    );
    expect(vial).toEqual({
      protocolVersion: 1,
      branch: 'zmk-vial',
      splitRole: 'left_central',
      bootloaderCaps: { serialDfu: true, uf2: true },
      version: '1.2.3',
      model: 'sofle',
      variant: 'oled',
    });

    const dya = parseControlInfoPacket(
      buildInfoPacket({
        branch: 3,
        role: 1,
        caps: 0x02,
        major: 2,
        minor: 0,
        patch: 1,
        model: 'sofle',
        variant: 'niceview',
      }),
    );
    expect(dya.branch).toBe('dya');
    expect(dya.variant).toBe('niceview');
    expect(dya.bootloaderCaps).toEqual({ serialDfu: false, uf2: true });
  });

  it('throws on invalid RSP_INFO opcode', () => {
    expect(() => parseControlInfoPacket(new Uint8Array(32))).toThrow();
  });

  it('infers branch heuristically when 0xFF69 is absent', () => {
    const vialDevice = {
      vendorId: 0x1d50,
      productId: 0x615e,
      productName: 'Sofle Vial',
      opened: false,
      collections: [{ usagePage: VIAL_HID_USAGE_PAGE, usage: VIAL_HID_USAGE }],
    } as unknown as HIDDevice;

    const res = inferKeyboardHeuristic(vialDevice, null);
    expect(res.model).toBe('sofle');
    expect(res.branch).toBe('zmk-vial');
    expect(res.identifiedBy).toBe('heuristic');
    expect(res.supportsSoftwareDfu).toBe(false);

    const corneDevice = {
      vendorId: 0x1d50,
      productId: 0x615e,
      productName: 'Corne by Keebnerd',
      opened: false,
      collections: [],
    } as unknown as HIDDevice;

    const corne = inferKeyboardHeuristic(corneDevice, null);
    expect(corne.model).toBe('corne');
    expect(corne.branch).toBe('zmk-studio');
    expect(corne.splitRole).toBe('left_central');

    const silakka = inferKeyboardHeuristic(
      { vendorId: 0x1d50, productId: 0x615e, productName: 'Silakka54 by Keebnerd', opened: false, collections: [] } as unknown as HIDDevice,
      null,
    );
    expect(silakka.model).toBe('silakka54');
    expect(silakka.splitRole).toBe('left_central');

    const lily58 = inferKeyboardHeuristic(
      { vendorId: 0x1d50, productId: 0x615e, productName: 'Lily58 by Keebnerd', opened: false, collections: [] } as unknown as HIDDevice,
      null,
    );
    expect(lily58.model).toBe('lily58');
    expect(lily58.splitRole).toBe('left_central');

    const keyball61 = inferKeyboardHeuristic(
      { vendorId: 0x1d50, productId: 0x615e, productName: 'Keyball61 by Keebnerd', opened: false, collections: [] } as unknown as HIDDevice,
      null,
    );
    expect(keyball61.model).toBe('keyball61');
    expect(keyball61.branch).toBe('zmk-studio');

    const unspecifiedKeyball = inferKeyboardHeuristic(
      { vendorId: 0x1d50, productId: 0x615e, productName: 'Keyball', opened: false, collections: [] } as unknown as HIDDevice,
      null,
    );
    expect(unspecifiedKeyball.model).toBe('unknown');
  });

  it('parses Keyball Control HID packets for 39/44/61 with trackball layout variants', () => {
    const kb44 = parseControlInfoPacket(
      buildInfoPacket({
        branch: 3,
        role: 1,
        caps: 0x03,
        major: 1,
        minor: 0,
        patch: 0,
        model: 'keyball44',
        variant: 'db-oled',
      }),
    );
    expect(kb44.model).toBe('keyball44');
    expect(kb44.splitRole).toBe('right_central');
    expect(kb44.variant).toBe('db-oled');
    expect(kb44.branch).toBe('dya');

    const leftBall = parseControlInfoPacket(
      buildInfoPacket({ branch: 2, role: 1, caps: 3, major: 1, minor: 0, patch: 0, model: 'keyball61', variant: 'lb-nv' }),
    );
    expect(leftBall.splitRole).toBe('left_central');
  });

  it('performs WebHID handshake and triggers software DFU reboot', async () => {
    const listeners = new Map<string, Set<(ev: Event) => void>>();
    const sentCommands: number[] = [];

    let isOpened = false;
    const mockDevice = {
      vendorId: 0x1209,
      productId: 0x0001,
      productName: 'Sofle by Keebnerd',
      get opened() {
        return isOpened;
      },
      collections: [{ usagePage: CONTROL_HID_USAGE_PAGE, usage: CONTROL_HID_USAGE }],
      open: vi.fn(async () => {
        isOpened = true;
      }),
      close: vi.fn(async () => {
        isOpened = false;
      }),
      addEventListener: vi.fn((type: string, cb: (ev: Event) => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(cb);
      }),
      removeEventListener: vi.fn((type: string, cb: (ev: Event) => void) => {
        listeners.get(type)?.delete(cb);
      }),
      sendReport: vi.fn(async (_reportId: number, data: BufferSource) => {
        const bytes = new Uint8Array(data as ArrayBuffer);
        sentCommands.push(bytes[0]);
        const rsp =
          bytes[0] === CMD_GET_INFO
            ? buildInfoPacket({
                branch: 2,
                role: 1,
                caps: 0x03,
                major: 1,
                minor: 0,
                patch: 4,
                model: 'sofle',
                variant: 'oled',
              })
            : new Uint8Array([RSP_DFU_ACK, 0x00, bytes[1]]);

        queueMicrotask(() => {
          const ev = { data: new DataView(rsp.buffer) } as unknown as Event;
          listeners.get('inputreport')?.forEach((cb) => cb(ev));
        });
      }),
    } as unknown as HIDDevice;

    const client = new ControlHidClient();
    const kb = await client.identifyDevice(mockDevice);
    expect(kb.identifiedBy).toBe('control-hid');
    expect(kb.branch).toBe('zmk-studio');
    expect(kb.version).toBe('1.0.4');
    expect(kb.supportsSoftwareDfu).toBe(true);

    await client.enterBootloader(kb, 'serial-only');
    expect(sentCommands).toEqual([CMD_GET_INFO, CMD_ENTER_DFU]);
    expect(encodeCommandPacket(CMD_ENTER_DFU, [0x02])[1]).toBe(0x02);
  });

  it('requests only USB 0xFF69 control-hid devices and ignores unrelated/Bluetooth HID devices', async () => {
    const requestDevice = vi.fn(async () => []);
    const getDevices = vi.fn(async () => [
      {
        vendorId: 0x05ac,
        productId: 0x0265,
        productName: 'Bluetooth Keyboard',
        collections: [{ usagePage: 0x01, usage: 0x06 }],
      } as unknown as HIDDevice,
    ]);
    vi.stubGlobal('navigator', { hid: { requestDevice, getDevices } });

    try {
      const client = new ControlHidClient();
      await expect(client.requestAndIdentify()).resolves.toBeNull();
      expect(requestDevice).toHaveBeenCalledWith({
        filters: [{ usagePage: CONTROL_HID_USAGE_PAGE, usage: CONTROL_HID_USAGE }],
      });
      await expect(client.reconnectKnown()).resolves.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('identifies HPD as right_central in both heuristic and Control HID parsing', () => {
    const hpdHeuristic = inferKeyboardHeuristic(
      { vendorId: 0x1d50, productId: 0x615e, productName: 'HPD by Keebnerd', opened: false, collections: [] } as unknown as HIDDevice,
    );
    expect(hpdHeuristic.model).toBe('hpd');
    expect(hpdHeuristic.splitRole).toBe('right_central');
    expect(hpdHeuristic.variant).toBe('standard');

    const hpdInfo = parseControlInfoPacket(
      buildInfoPacket({
        branch: 3,
        role: 1,
        caps: 3,
        major: 1,
        minor: 0,
        patch: 0,
        model: 'hpd',
        variant: 'standard',
      }),
    );
    expect(hpdInfo.model).toBe('hpd');
    expect(hpdInfo.branch).toBe('dya');
    expect(hpdInfo.variant).toBe('standard');
    expect(hpdInfo.splitRole).toBe('right_central');
    expect(hpdInfo.version).toBe('1.0.0');
  });

  it('identifies Haili58 as left_central OLED in both heuristic and Control HID parsing', () => {
    const hailiHeuristic = inferKeyboardHeuristic(
      {
        vendorId: 0x1d50,
        productId: 0x615e,
        productName: 'Haili58 by Keebnerd',
        opened: false,
        collections: [],
      } as unknown as HIDDevice,
    );
    expect(hailiHeuristic.model).toBe('haili58');
    expect(hailiHeuristic.splitRole).toBe('left_central');
    expect(hailiHeuristic.variant).toBe('oled');

    const hailiInfo = parseControlInfoPacket(
      buildInfoPacket({
        branch: 2,
        role: 1,
        caps: 3,
        major: 1,
        minor: 0,
        patch: 0,
        model: 'haili58',
        variant: 'oled',
      }),
    );
    expect(hailiInfo.model).toBe('haili58');
    expect(hailiInfo.branch).toBe('zmk-studio');
    expect(hailiInfo.variant).toBe('oled');
    expect(hailiInfo.splitRole).toBe('left_central');
    expect(hailiInfo.version).toBe('1.0.0');
  });
});
