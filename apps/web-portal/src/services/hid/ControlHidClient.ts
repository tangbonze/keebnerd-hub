import type {
  BootloaderCaps,
  ConnectedKeyboard,
  FirmwareBranchId,
  FirmwareManifest,
  SplitRole,
} from '../../types/keyboard';

export const CONTROL_HID_USAGE_PAGE = 0xff69;
export const CONTROL_HID_USAGE = 0x01;
export const VIAL_HID_USAGE_PAGE = 0xff60;
export const VIAL_HID_USAGE = 0x61;
export const CONTROL_REPORT_SIZE = 32;

export const CMD_GET_INFO = 0x01;
export const CMD_ENTER_DFU = 0x02;
export const CMD_PING = 0x03;

export const RSP_INFO = 0x81;
export const RSP_DFU_ACK = 0x82;
export const RSP_PONG = 0x83;

export type DfuBootMode = 'auto' | 'uf2' | 'serial-only';

const BRANCH_FROM_CODE: Record<number, FirmwareBranchId> = {
  1: 'zmk-vial',
  2: 'zmk-studio',
  3: 'dya',
};

const ROLE_FROM_CODE: Record<number, SplitRole> = {
  0: 'single',
  1: 'left_central',
  2: 'right_peripheral',
  3: 'dongle',
};

export function encodeCommandPacket(cmd: number, argBytes: number[] = []): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(CONTROL_REPORT_SIZE);
  const view = new Uint8Array(buf);
  view[0] = cmd & 0xff;
  for (let i = 0; i < argBytes.length && i + 1 < CONTROL_REPORT_SIZE; i++) {
    view[i + 1] = argBytes[i] & 0xff;
  }
  return view;
}

function decodeNullPaddedAscii(bytes: Uint8Array): string {
  const end = bytes.indexOf(0);
  const slice = end === -1 ? bytes : bytes.subarray(0, end);
  return new TextDecoder().decode(slice).trim();
}

export interface ParsedControlInfo {
  protocolVersion: number;
  branch: FirmwareBranchId;
  splitRole: SplitRole;
  bootloaderCaps: BootloaderCaps;
  version: string;
  model: string;
  variant: string;
}

export function parseControlInfoPacket(data: Uint8Array): ParsedControlInfo {
  if (data.length < 28 || data[0] !== RSP_INFO) {
    throw new Error(`Invalid RSP_INFO packet (opcode=0x${(data[0] ?? 0).toString(16)})`);
  }

  const protocolVersion = data[1];
  const branch = BRANCH_FROM_CODE[data[2]] ?? 'unknown';
  const capsByte = data[4];
  const bootloaderCaps: BootloaderCaps = {
    serialDfu: (capsByte & 0x01) !== 0,
    uf2: (capsByte & 0x02) !== 0,
  };
  const version = `${data[5]}.${data[6]}.${data[7]}`;
  const model = decodeNullPaddedAscii(data.subarray(8, 20)) || 'unknown';
  const variant = decodeNullPaddedAscii(data.subarray(20, 28)) || 'oled';
  // Keyball firmware uses role 1 for its central half. Its layout identifier
  // specifies which physical half is central; role 1 alone implies left on
  // older devices and does not distinguish the two Keyball configurations.
  const splitRole: SplitRole =
    data[3] === 1 &&
    (model.toLowerCase() === 'hpd' ||
      (/^keyball(?:39|44|61)$/i.test(model) && /^(?:rb|db|nb)-(?:oled|nv)$/i.test(variant)))
      ? 'right_central'
      : ROLE_FROM_CODE[data[3]] ?? 'single';

  return {
    protocolVersion,
    branch,
    splitRole,
    bootloaderCaps,
    version,
    model,
    variant,
  };
}

export function hasControlHidCollection(device: HIDDevice): boolean {
  return device.collections.some(
    (c) => c.usagePage === CONTROL_HID_USAGE_PAGE && c.usage === CONTROL_HID_USAGE,
  );
}

export function hasVialHidCollection(device: HIDDevice): boolean {
  return device.collections.some(
    (c) => c.usagePage === VIAL_HID_USAGE_PAGE && c.usage === VIAL_HID_USAGE,
  );
}

export function inferKeyboardHeuristic(
  device: HIDDevice,
  manifest?: FirmwareManifest | null,
): ConnectedKeyboard {
  const productName = device.productName || 'Unknown USB Keyboard';
  const lower = productName.toLowerCase();

  let model = 'unknown';
  if (manifest) {
    for (const entry of Object.values(manifest.keyboards)) {
      const matched = entry.productMatch.some((pattern) =>
        lower.includes(pattern.toLowerCase()),
      );
      if (matched || lower.includes(entry.id.toLowerCase())) {
        model = entry.id;
        break;
      }
    }
  } else if (lower.includes('sofle')) {
    model = 'sofle';
  } else if (lower.includes('corne') || lower.includes('crkbd')) {
    model = 'corne';
  } else if (lower.includes('silakka')) {
    model = 'silakka54';
  } else if (lower.includes('lily58') || lower.includes('lily')) {
    model = 'lily58';
  } else if (lower.includes('keyball61')) {
    model = 'keyball61';
  } else if (lower.includes('keyball44')) {
    model = 'keyball44';
  } else if (lower.includes('keyball39')) {
    model = 'keyball39';
  } else if (lower.includes('hpd')) {
    model = 'hpd';
  } else if (lower.includes('haili58') || lower.includes('haili')) {
    model = 'haili58';
  }

  let branch: FirmwareBranchId = 'unknown';
  if (lower.includes('vial') || hasVialHidCollection(device)) {
    branch = lower.includes('vial') ? 'zmk-vial' : branch;
  }
  if (branch === 'unknown' && lower.includes('dya')) {
    branch = 'dya';
  }
  if (branch === 'unknown' && (model !== 'unknown' || lower.includes('keebnerd'))) {
    branch = 'zmk-studio';
  }

  return {
    id: `${device.vendorId.toString(16)}:${device.productId.toString(16)}:${productName}`,
    model,
    variant: model === 'hpd' || model === 'silakka54' ? 'standard' : 'oled',
    branch,
    version: '0.0.0',
    splitRole:
      model === 'hpd'
        ? 'right_central'
        : model === 'sofle' ||
            model === 'corne' ||
            model === 'silakka54' ||
            model === 'lily58' ||
            model === 'keyball39' ||
            model === 'keyball44' ||
            model === 'keyball61' ||
            model === 'haili58'
          ? 'left_central'
          : 'single',
    bootloaderCaps: { serialDfu: true, uf2: true },
    productName,
    vendorId: device.vendorId,
    productId: device.productId,
    identifiedBy: 'heuristic',
    supportsSoftwareDfu: false,
    hidDevice: device,
  };
}

async function sendAndAwaitResponse(
  device: HIDDevice,
  packet: Uint8Array<ArrayBuffer>,
  expectedOpcode: number,
  timeoutMs = 1500,
): Promise<Uint8Array> {
  if (!device.opened) {
    await device.open();
  }

  return new Promise<Uint8Array>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      device.removeEventListener('inputreport', onReport);
      reject(new Error(`WebHID response timeout (expected 0x${expectedOpcode.toString(16)})`));
    }, timeoutMs);

    const onReport = (event: HIDInputReportEvent) => {
      const bytes = new Uint8Array(
        event.data.buffer,
        event.data.byteOffset,
        event.data.byteLength,
      );
      if (bytes[0] === expectedOpcode) {
        window.clearTimeout(timer);
        device.removeEventListener('inputreport', onReport);
        resolve(bytes);
      }
    };

    device.addEventListener('inputreport', onReport);
    device.sendReport(0, packet).catch((err) => {
      window.clearTimeout(timer);
      device.removeEventListener('inputreport', onReport);
      reject(err);
    });
  });
}

export const SUPPORTED_CONTROL_MODELS = new Set([
  'sofle',
  'corne',
  'silakka54',
  'lily58',
  'keyball39',
  'keyball44',
  'keyball61',
  'hpd',
  'haili58',
]);

export function isSupportedControlModel(
  model: string,
  manifest?: FirmwareManifest | null,
): boolean {
  const normalized = model.trim().toLowerCase();
  if (!normalized || normalized === 'unknown') return false;
  if (manifest) {
    return Object.keys(manifest.keyboards).some((k) => k.toLowerCase() === normalized);
  }
  return SUPPORTED_CONTROL_MODELS.has(normalized);
}

export class ControlHidClient {
  private getHid(): HID {
    if (typeof navigator === 'undefined' || !navigator.hid) {
      throw new Error('当前浏览器不支持 WebHID API，请使用桌面版 Chrome 或 Edge。');
    }
    return navigator.hid;
  }

  async requestAndIdentify(manifest?: FirmwareManifest | null): Promise<ConnectedKeyboard | null> {
    const hid = this.getHid();
    // Filter strictly to USB-only KeebNERD 0xFF69 Control HID interface;
    // excludes non-supported USB devices and all Bluetooth-connected HID devices.
    const devices = await hid.requestDevice({
      filters: [{ usagePage: CONTROL_HID_USAGE_PAGE, usage: CONTROL_HID_USAGE }],
    });
    if (!devices.length) return null;

    const controlDev = devices.find(hasControlHidCollection);
    if (!controlDev) {
      throw new Error('所选设备不是支持的 USB 键盘（缺少 0xFF69 控制通道）。');
    }
    return this.identifyDevice(controlDev, manifest);
  }

  async reconnectKnown(manifest?: FirmwareManifest | null): Promise<ConnectedKeyboard | null> {
    if (typeof navigator === 'undefined' || !navigator.hid) {
      return null;
    }
    const devices = await navigator.hid.getDevices();
    const controlDev = devices.find(hasControlHidCollection);
    if (!controlDev) return null;

    return this.identifyDevice(controlDev, manifest);
  }

  async identifyDevice(
    device: HIDDevice,
    manifest?: FirmwareManifest | null,
  ): Promise<ConnectedKeyboard> {
    if (hasControlHidCollection(device)) {
      const rsp = await sendAndAwaitResponse(
        device,
        encodeCommandPacket(CMD_GET_INFO),
        RSP_INFO,
      );
      const info = parseControlInfoPacket(rsp);
      if (!isSupportedControlModel(info.model, manifest)) {
        throw new Error(`检测到不支持的键盘型号: ${info.model}`);
      }
      return {
        id: `${device.vendorId.toString(16)}:${device.productId.toString(16)}:${info.model}:${info.branch}`,
        model: info.model,
        variant: info.variant,
        branch: info.branch,
        version: info.version,
        splitRole: info.splitRole,
        bootloaderCaps: info.bootloaderCaps,
        productName: device.productName || info.model,
        vendorId: device.vendorId,
        productId: device.productId,
        identifiedBy: 'control-hid',
        supportsSoftwareDfu: true,
        hidDevice: device,
      };
    }

    return inferKeyboardHeuristic(device, manifest);
  }

  async enterBootloader(keyboard: ConnectedKeyboard, mode: DfuBootMode = 'auto'): Promise<void> {
    const device = keyboard.hidDevice;
    if (!device || !keyboard.supportsSoftwareDfu) {
      throw new Error('当前固件未集成 zmk-control-hid，请手动双击键盘 Reset 键进入 Bootloader。');
    }

    const modeArg = mode === 'serial-only' ? 0x02 : mode === 'uf2' ? 0x01 : 0x00;
    await sendAndAwaitResponse(
      device,
      encodeCommandPacket(CMD_ENTER_DFU, [modeArg]),
      RSP_DFU_ACK,
      1500,
    );

    try {
      await device.close();
    } catch {
      // Device will disconnect immediately as it resets into bootloader.
    }
  }

  async releaseDevice(keyboard: ConnectedKeyboard | null): Promise<void> {
    if (keyboard?.hidDevice?.opened) {
      try {
        await keyboard.hidDevice.close();
      } catch {
        // Ignore close errors if device already disconnected.
      }
    }
  }

  async findKnownVialDevice(): Promise<HIDDevice | null> {
    if (typeof navigator === 'undefined' || !navigator.hid) return null;
    const devices = await navigator.hid.getDevices();
    return devices.find(hasVialHidCollection) ?? null;
  }

  observeHotplug(
    manifest: FirmwareManifest | null,
    onConnected: (kb: ConnectedKeyboard) => void,
    onDisconnected: (device: HIDDevice) => void,
  ): () => void {
    if (typeof navigator === 'undefined' || !navigator.hid) {
      return () => undefined;
    }
    const hid = navigator.hid;

    const handleConnect = async (ev: HIDConnectionEvent) => {
      if (!hasControlHidCollection(ev.device)) return;
      try {
        const kb = await this.identifyDevice(ev.device, manifest);
        onConnected(kb);
      } catch {
        // Ignore transient enumeration errors
      }
    };

    const handleDisconnect = (ev: HIDConnectionEvent) => {
      onDisconnected(ev.device);
    };

    hid.addEventListener('connect', handleConnect);
    hid.addEventListener('disconnect', handleDisconnect);
    return () => {
      hid.removeEventListener('connect', handleConnect);
      hid.removeEventListener('disconnect', handleDisconnect);
    };
  }
}
