import {
  SOFLE_FTV_MATRIX_TO_POS,
  SOFLE_MATRIX_COLS,
  SOFLE_MATRIX_ROWS,
  SOFLE_POS_TO_MATRIX,
} from '../../data/layouts/sofle';
import { qmkCodeToAction } from './KeycodeCatalog';
import type {
  KeymapProtocolAdapter,
  UnifiedKeyAction,
  UnifiedKeymapState,
  UnifiedLayer,
} from './types';
import { VIAL_HID_USAGE, VIAL_HID_USAGE_PAGE, hasVialHidCollection } from '../hid/ControlHidClient';

const VIAL_EPSIZE = 32;

const CMD_GET_MACRO_COUNT = 0x0c;
const CMD_GET_LAYER_COUNT = 0x11;
const CMD_GET_KEYMAP_BUFFER = 0x12;
const CMD_SET_KEYCODE = 0x05;
const CMD_VIAL_PREFIX = 0xfe;

const VIAL_GET_KEYBOARD_ID = 0x00;
const VIAL_GET_ENCODER = 0x03;
const VIAL_SET_ENCODER = 0x04;
const VIAL_GET_UNLOCK_STATUS = 0x05;
const VIAL_UNLOCK_START = 0x06;
const VIAL_UNLOCK_POLL = 0x07;
const VIAL_DYNAMIC_ENTRY_OP = 0x0d;

export function decodeVialKeymapBuffer(
  buffer: Uint8Array,
  layerCount: number,
  rows = SOFLE_MATRIX_ROWS,
  cols = SOFLE_MATRIX_COLS,
  matrixToPos: readonly number[] = SOFLE_FTV_MATRIX_TO_POS,
): UnifiedKeyAction[][] {
  const perLayerBytes = rows * cols * 2;
  const layers: UnifiedKeyAction[][] = [];

  for (let layer = 0; layer < layerCount; layer++) {
    const keys: UnifiedKeyAction[] = new Array(60).fill(null).map(() => qmkCodeToAction(0x0001));
    const base = layer * perLayerBytes;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const pos = matrixToPos[idx];
        if (pos === undefined || pos < 0 || pos >= 60) continue;
        const off = base + idx * 2;
        if (off + 1 >= buffer.length) continue;
        const kc = (buffer[off] << 8) | buffer[off + 1];
        keys[pos] = qmkCodeToAction(kc);
      }
    }
    layers.push(keys);
  }

  return layers;
}

export class VialProtocolAdapter implements KeymapProtocolAdapter {
  readonly branch = 'zmk-vial' as const;
  private device: HIDDevice | null = null;
  private pendingLock = Promise.resolve();

  constructor(existingDevice?: HIDDevice | null) {
    if (existingDevice && hasVialHidCollection(existingDevice)) {
      this.device = existingDevice;
    }
  }

  isConnected(): boolean {
    return Boolean(this.device?.opened);
  }

  async connect(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.hid) {
      throw new Error('当前浏览器不支持 WebHID API。');
    }

    if (!this.device) {
      const known = await navigator.hid.getDevices();
      this.device = known.find(hasVialHidCollection) ?? null;
    }

    if (!this.device) {
      const picked = await navigator.hid.requestDevice({
        filters: [{ usagePage: VIAL_HID_USAGE_PAGE, usage: VIAL_HID_USAGE }],
      });
      this.device = picked.find(hasVialHidCollection) ?? picked[0] ?? null;
    }

    if (!this.device) {
      throw new Error('未选择支持 Vial (0xFF60) 的键盘接口。');
    }

    if (!this.device.opened) {
      await this.device.open();
    }
  }

  async disconnect(): Promise<void> {
    if (this.device?.opened) {
      try {
        await this.device.close();
      } catch {
        // ignore
      }
    }
    this.device = null;
  }

  private async transact(payload: number[]): Promise<Uint8Array> {
    const run = async (): Promise<Uint8Array> => {
      if (!this.device) throw new Error('Vial HID 设备未连接');
      if (!this.device.opened) await this.device.open();

      const dev = this.device;
      const packet = new Uint8Array(new ArrayBuffer(VIAL_EPSIZE));
      for (let i = 0; i < payload.length && i < VIAL_EPSIZE; i++) {
        packet[i] = payload[i] & 0xff;
      }

      return new Promise<Uint8Array>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          dev.removeEventListener('inputreport', onReport);
          reject(new Error(`Vial HID 请求超时 (cmd=0x${(payload[0] ?? 0).toString(16)})`));
        }, 2000);

        const onReport = (ev: HIDInputReportEvent) => {
          window.clearTimeout(timer);
          dev.removeEventListener('inputreport', onReport);
          resolve(
            new Uint8Array(ev.data.buffer, ev.data.byteOffset, ev.data.byteLength),
          );
        };

        dev.addEventListener('inputreport', onReport);
        dev.sendReport(0, packet).catch((err) => {
          window.clearTimeout(timer);
          dev.removeEventListener('inputreport', onReport);
          reject(err);
        });
      });
    };

    const next = this.pendingLock.then(run, run);
    this.pendingLock = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async loadState(): Promise<UnifiedKeymapState> {
    if (!this.device) await this.connect();

    await this.transact([CMD_VIAL_PREFIX, VIAL_GET_KEYBOARD_ID]);
    const layerRsp = await this.transact([CMD_GET_LAYER_COUNT]);
    const layerCount = Math.max(1, Math.min(8, layerRsp[1] || 4));

    const unlockRsp = await this.transact([CMD_VIAL_PREFIX, VIAL_GET_UNLOCK_STATUS]);
    const unlocked = unlockRsp[0] === 1;

    const macroRsp = await this.transact([CMD_GET_MACRO_COUNT]);
    const macroCount = macroRsp[1] ?? 0;

    const dynRsp = await this.transact([CMD_VIAL_PREFIX, VIAL_DYNAMIC_ENTRY_OP, 0x00]);
    const tapDanceCount = dynRsp[0] ?? 0;
    const comboCount = dynRsp[1] ?? 0;
    const keyOverrideCount = dynRsp[2] ?? 0;

    const totalBytes = layerCount * SOFLE_MATRIX_ROWS * SOFLE_MATRIX_COLS * 2;
    const flatBuffer = new Uint8Array(totalBytes);
    for (let offset = 0; offset < totalBytes; offset += 28) {
      const size = Math.min(28, totalBytes - offset);
      const rsp = await this.transact([
        CMD_GET_KEYMAP_BUFFER,
        (offset >> 8) & 0xff,
        offset & 0xff,
        size,
      ]);
      flatBuffer.set(rsp.subarray(4, 4 + size), offset);
    }

    const decodedLayers = decodeVialKeymapBuffer(flatBuffer, layerCount);
    const layerNames = ['DEFAULT', 'LOWER', 'RAISE', 'ADJUST'];

    const layers: UnifiedLayer[] = [];
    for (let l = 0; l < layerCount; l++) {
      const enc0 = await this.transact([CMD_VIAL_PREFIX, VIAL_GET_ENCODER, l, 0]);
      const enc1 = await this.transact([CMD_VIAL_PREFIX, VIAL_GET_ENCODER, l, 1]);
      layers.push({
        index: l,
        id: l,
        name: layerNames[l] ?? `Layer ${l}`,
        bindings: decodedLayers[l],
        encoders: [
          {
            ccw: qmkCodeToAction((enc0[0] << 8) | enc0[1]),
            cw: qmkCodeToAction((enc0[2] << 8) | enc0[3]),
          },
          {
            ccw: qmkCodeToAction((enc1[0] << 8) | enc1[1]),
            cw: qmkCodeToAction((enc1[2] << 8) | enc1[3]),
          },
        ],
      });
    }

    return {
      branch: 'zmk-vial',
      deviceName: this.device?.productName || 'Sofle Vial',
      unlocked,
      hasUnsavedChanges: false,
      capabilities: {
        hasEncoders: true,
        hasMacros: true,
        hasTapDance: true,
        hasCombos: true,
        hasDyaExtensions: false,
        supportsLayerMgmt: false,
        requiresExplicitSave: false,
        transportLabel: 'WebHID (Vial 0xFF60)',
      },
      layers,
      macroCount,
      tapDanceCount,
      comboCount,
      keyOverrideCount,
    };
  }

  async setKeyBinding(
    layerIndex: number,
    keyPosition: number,
    action: UnifiedKeyAction,
  ): Promise<void> {
    const rc = SOFLE_POS_TO_MATRIX.get(keyPosition);
    if (!rc) {
      throw new Error(`未知 Sofle 按键位置: ${keyPosition}`);
    }
    const kc = action.qmkCode & 0xffff;
    await this.transact([
      CMD_SET_KEYCODE,
      layerIndex & 0xff,
      rc.row & 0xff,
      rc.col & 0xff,
      (kc >> 8) & 0xff,
      kc & 0xff,
    ]);
  }

  async setEncoderBinding(
    layerIndex: number,
    encoderIndex: number,
    direction: 'cw' | 'ccw',
    action: UnifiedKeyAction,
  ): Promise<void> {
    const kc = action.qmkCode & 0xffff;
    await this.transact([
      CMD_VIAL_PREFIX,
      VIAL_SET_ENCODER,
      layerIndex & 0xff,
      encoderIndex & 0xff,
      direction === 'cw' ? 1 : 0,
      (kc >> 8) & 0xff,
      kc & 0xff,
    ]);
  }

  async saveChanges(): Promise<void> {
    // ft_vial schedules zmk_keymap_save_changes() automatically after writes
  }

  async unlock(): Promise<boolean> {
    await this.transact([CMD_VIAL_PREFIX, VIAL_UNLOCK_START]);
    for (let i = 0; i < 40; i++) {
      const rsp = await this.transact([CMD_VIAL_PREFIX, VIAL_UNLOCK_POLL]);
      if (rsp[0] === 1) return true;
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  }
}
