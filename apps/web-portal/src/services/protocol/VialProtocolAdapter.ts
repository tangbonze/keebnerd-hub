import {
  SOFLE_FTV_MATRIX_TO_POS,
  SOFLE_LAYOUT,
  SOFLE_MATRIX_COLS,
  SOFLE_MATRIX_ROWS,
} from '../../data/layouts/sofle';
import type { KeyboardLayoutDef } from '../../data/layouts/types';
import { QK_NO, qmkCodeToAction } from './KeycodeCatalog';
import type {
  KeymapProtocolAdapter,
  UnifiedCombo,
  UnifiedKeyAction,
  UnifiedKeyOverride,
  UnifiedKeymapState,
  UnifiedLayer,
  UnifiedMacro,
  UnifiedMacroStep,
  UnifiedQmkSettings,
  UnifiedTapDance,
} from './types';
import { VIAL_HID_USAGE, VIAL_HID_USAGE_PAGE, hasVialHidCollection } from '../hid/ControlHidClient';

const VIAL_EPSIZE = 32;

const CMD_GET_KEYBOARD_VALUE = 0x02;
const CMD_SET_KEYBOARD_VALUE = 0x03;
const ID_LAYOUT_OPTIONS = 0x02;
const ID_SWITCH_MATRIX_STATE = 0x03;
const CMD_SET_KEYCODE = 0x05;
const CMD_GET_MACRO_COUNT = 0x0c;
const CMD_GET_MACRO_BUFFER_SIZE = 0x0d;
const CMD_GET_MACRO_BUFFER = 0x0e;
const CMD_SET_MACRO_BUFFER = 0x0f;
const CMD_GET_LAYER_COUNT = 0x11;
const CMD_GET_KEYMAP_BUFFER = 0x12;
const CMD_VIAL_PREFIX = 0xfe;

const VIAL_GET_KEYBOARD_ID = 0x00;
const VIAL_GET_ENCODER = 0x03;
const VIAL_SET_ENCODER = 0x04;
const VIAL_GET_UNLOCK_STATUS = 0x05;
const VIAL_UNLOCK_START = 0x06;
const VIAL_UNLOCK_POLL = 0x07;
const VIAL_QMK_SETTINGS_QUERY = 0x09;
const VIAL_QMK_SETTINGS_GET = 0x0a;
const VIAL_QMK_SETTINGS_SET = 0x0b;
const VIAL_QMK_SETTINGS_RESET = 0x0c;
const VIAL_DYNAMIC_ENTRY_OP = 0x0d;

export const QSID_GRAVE_ESC = 1;
export const QSID_COMBO_TERM = 2;
export const QSID_OSK_TAP_TOGGLE = 5;
export const QSID_OSK_TIMEOUT = 6;
export const QSID_TAP_CODE_DELAY = 18;
export const QSID_MAGIC = 21;

function le16(buf: Uint8Array, off: number): number {
  return buf[off] | (buf[off + 1] << 8);
}

function putLe16(val: number): [number, number] {
  return [val & 0xff, (val >>> 8) & 0xff];
}

export function decodeVialKeymapBuffer(
  buffer: Uint8Array,
  layerCount: number,
  rows = SOFLE_MATRIX_ROWS,
  cols = SOFLE_MATRIX_COLS,
  matrixToPos: readonly number[] = SOFLE_FTV_MATRIX_TO_POS,
  keyCount = 60,
): UnifiedKeyAction[][] {
  const perLayerBytes = rows * cols * 2;
  const layers: UnifiedKeyAction[][] = [];

  for (let layer = 0; layer < layerCount; layer++) {
    const keys: UnifiedKeyAction[] = new Array(keyCount).fill(null).map(() => qmkCodeToAction(0x0001));
    const base = layer * perLayerBytes;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const pos = matrixToPos[idx];
        if (pos === undefined || pos < 0 || pos >= keyCount) continue;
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

export function decodeVialCombo(index: number, entry: Uint8Array): UnifiedCombo {
  const triggers: UnifiedKeyAction[] = [];
  for (let i = 0; i < 4; i++) {
    const kc = le16(entry, i * 2);
    if (kc !== QK_NO) {
      triggers.push(qmkCodeToAction(kc));
    }
  }
  const outputKc = le16(entry, 8);
  return {
    index,
    mode: 'keycode',
    triggers,
    keyPositions: [],
    output: qmkCodeToAction(outputKc),
    enabled: triggers.length >= 2 && outputKc !== QK_NO,
  };
}

export function encodeVialCombo(combo: UnifiedCombo): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < 4; i++) {
    const kc = combo.triggers[i]?.qmkCode ?? QK_NO;
    bytes.push(...putLe16(kc));
  }
  bytes.push(...putLe16(combo.output.qmkCode));
  return bytes;
}

export function decodeVialTapDance(index: number, entry: Uint8Array): UnifiedTapDance {
  return {
    index,
    onTap: qmkCodeToAction(le16(entry, 0)),
    onHold: qmkCodeToAction(le16(entry, 2)),
    onDoubleTap: qmkCodeToAction(le16(entry, 4)),
    onTapHold: qmkCodeToAction(le16(entry, 6)),
    tappingTerm: le16(entry, 8) || 200,
  };
}

export function encodeVialTapDance(td: UnifiedTapDance): number[] {
  return [
    ...putLe16(td.onTap.qmkCode),
    ...putLe16(td.onHold.qmkCode),
    ...putLe16(td.onDoubleTap.qmkCode),
    ...putLe16(td.onTapHold.qmkCode),
    ...putLe16(td.tappingTerm),
  ];
}

export function decodeVialKeyOverride(index: number, entry: Uint8Array): UnifiedKeyOverride {
  return {
    index,
    trigger: qmkCodeToAction(le16(entry, 0)),
    replacement: qmkCodeToAction(le16(entry, 2)),
    layers: le16(entry, 4),
    triggerMods: entry[6] ?? 0,
    negativeModMask: entry[7] ?? 0,
    suppressedMods: entry[8] ?? 0,
    enabled: ((entry[9] ?? 0) & 0x80) !== 0,
  };
}

export function encodeVialKeyOverride(ko: UnifiedKeyOverride): number[] {
  const baseOpts = ko.enabled ? 0x87 : 0x07;
  return [
    ...putLe16(ko.trigger.qmkCode),
    ...putLe16(ko.replacement.qmkCode),
    ...putLe16(ko.layers),
    ko.triggerMods & 0xff,
    ko.negativeModMask & 0xff,
    ko.suppressedMods & 0xff,
    baseOpts,
  ];
}

export function decodeVialMacroBuffer(buffer: Uint8Array, macroCount: number): UnifiedMacro[] {
  const macros: UnifiedMacro[] = [];
  let off = 0;

  for (let idx = 0; idx < macroCount; idx++) {
    const steps: UnifiedMacroStep[] = [];
    let textAcc = '';

    const flushText = () => {
      if (textAcc.length > 0) {
        steps.push({ type: 'text', text: textAcc });
        textAcc = '';
      }
    };

    while (off < buffer.length && buffer[off] !== 0) {
      const c = buffer[off++];
      if (c === 0x01 && off < buffer.length) {
        flushText();
        const act = buffer[off++];
        if (act >= 1 && act <= 3 && off < buffer.length) {
          const kc = buffer[off++];
          const type = act === 1 ? 'tap' : act === 2 ? 'down' : 'up';
          steps.push({ type, action: qmkCodeToAction(kc) });
        } else if (act === 4 && off + 1 < buffer.length) {
          const d0 = buffer[off++];
          const d1 = buffer[off++];
          const ms = (d0 - 1) + (d1 - 1) * 255;
          steps.push({ type: 'delay', ms: Math.max(0, ms) });
        } else if (act >= 5 && act <= 7 && off + 1 < buffer.length) {
          let kc = buffer[off] | (buffer[off + 1] << 8);
          off += 2;
          if (kc > 0xff00) kc = (kc & 0xff) << 8;
          const type = act === 5 ? 'tap' : act === 6 ? 'down' : 'up';
          steps.push({ type, action: qmkCodeToAction(kc) });
        }
      } else {
        textAcc += String.fromCharCode(c);
      }
    }
    flushText();
    if (off < buffer.length && buffer[off] === 0) off++;

    macros.push({
      index: idx,
      name: `Macro ${idx}`,
      steps,
    });
  }

  return macros;
}

export function encodeVialMacroBuffer(macros: UnifiedMacro[], maxBytes: number): Uint8Array {
  const out: number[] = [];
  for (const m of macros) {
    for (const step of m.steps) {
      if (step.type === 'text') {
        for (const ch of step.text) {
          const code = ch.charCodeAt(0);
          if (code >= 0x20 && code <= 0x7e) {
            out.push(code);
          }
        }
      } else if (step.type === 'delay') {
        const clamped = Math.max(0, Math.min(65024, Math.round(step.ms)));
        const d0 = (clamped % 255) + 1;
        const d1 = Math.floor(clamped / 255) + 1;
        out.push(0x01, 0x04, d0, d1);
      } else {
        let kc = step.action.qmkCode & 0xffff;
        if (kc > 0xff && (kc & 0xff) === 0) {
          kc = 0xff00 | (kc >> 8);
        }
        if (kc <= 0xff) {
          const act = step.type === 'tap' ? 1 : step.type === 'down' ? 2 : 3;
          out.push(0x01, act, kc);
        } else {
          const act = step.type === 'tap' ? 5 : step.type === 'down' ? 6 : 7;
          out.push(0x01, act, kc & 0xff, (kc >> 8) & 0xff);
        }
      }
    }
    out.push(0x00);
  }

  if (out.length > maxBytes) {
    throw new Error(`宏总长度超出固件缓冲上限 (${out.length}/${maxBytes} B)`);
  }

  const buf = new Uint8Array(maxBytes);
  buf.set(out);
  return buf;
}

export function decodeVialMatrixState(
  rsp: Uint8Array,
  rows: number,
  cols: number,
  matrixToPos: readonly number[],
): number[] {
  const bytesPerRow = cols > 8 ? 2 : 1;
  const active: number[] = [];
  for (let r = 0; r < rows && 2 + (r + 1) * bytesPerRow <= rsp.length; r++) {
    const rowMask =
      bytesPerRow === 2 ? (rsp[2 + r * 2] << 8) | rsp[3 + r * 2] : rsp[2 + r];
    for (let c = 0; c < cols; c++) {
      if ((rowMask & (1 << c)) !== 0) {
        const pos = matrixToPos[r * cols + c];
        if (pos !== undefined && pos >= 0) {
          active.push(pos);
        }
      }
    }
  }
  return active;
}

export class VialProtocolAdapter implements KeymapProtocolAdapter {
  readonly branch = 'zmk-vial' as const;
  private device: HIDDevice | null = null;
  private pendingLock = Promise.resolve();
  private macroBufferSize = 1024;
  private readonly layout: KeyboardLayoutDef;
  private matrixPollTimer: number | null = null;
  private matrixPollBusy = false;

  constructor(existingDevice?: HIDDevice | null, layout: KeyboardLayoutDef = SOFLE_LAYOUT) {
    this.layout = layout;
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
    await this.stopKeyTester();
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
          resolve(new Uint8Array(ev.data.buffer, ev.data.byteOffset, ev.data.byteLength));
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

  async readTrackballOptions(): Promise<number> {
    const rsp = await this.transact([CMD_GET_KEYBOARD_VALUE, ID_LAYOUT_OPTIONS]);
    if (rsp.length < 6 || rsp[0] !== CMD_GET_KEYBOARD_VALUE || rsp[1] !== ID_LAYOUT_OPTIONS) {
      throw new Error('Trackball settings are not supported by this firmware');
    }
    return (((rsp[2] << 24) | (rsp[3] << 16) | (rsp[4] << 8) | rsp[5]) >>> 0);
  }

  async writeTrackballOptions(options: number): Promise<number> {
    if (!Number.isInteger(options) || options < 0 || options > 0xffffff) {
      throw new Error('Invalid trackball settings');
    }
    const current = await this.readTrackballOptions();
    const value = ((current & 0xff000000) | options) >>> 0;
    const rsp = await this.transact([CMD_SET_KEYBOARD_VALUE, ID_LAYOUT_OPTIONS,
      (value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]);
    if (rsp[0] !== CMD_SET_KEYBOARD_VALUE || rsp[1] !== ID_LAYOUT_OPTIONS) {
      throw new Error('Firmware rejected trackball settings');
    }
    const result = await this.readTrackballOptions();
    if (result !== value) throw new Error('Trackball settings could not be verified');
    return result;
  }

  async loadState(): Promise<UnifiedKeymapState> {
    if (!this.device) await this.connect();

    await this.transact([CMD_VIAL_PREFIX, VIAL_GET_KEYBOARD_ID]);
    const layerRsp = await this.transact([CMD_GET_LAYER_COUNT]);
    const layerCount = Math.max(1, Math.min(8, layerRsp[1] || 4));

    const unlockRsp = await this.transact([CMD_VIAL_PREFIX, VIAL_GET_UNLOCK_STATUS]);
    const unlocked = unlockRsp[0] === 1;

    const macroCntRsp = await this.transact([CMD_GET_MACRO_COUNT]);
    const macroCount = macroCntRsp[1] ?? 0;

    const macroBufSizeRsp = await this.transact([CMD_GET_MACRO_BUFFER_SIZE]);
    this.macroBufferSize = ((macroBufSizeRsp[1] ?? 0) << 8) | (macroBufSizeRsp[2] ?? 0);

    const dynRsp = await this.transact([CMD_VIAL_PREFIX, VIAL_DYNAMIC_ENTRY_OP, 0x00]);
    const tapDanceCount = dynRsp[0] ?? 0;
    const comboCount = dynRsp[1] ?? 0;
    const keyOverrideCount = dynRsp[2] ?? 0;

    const totalBytes = layerCount * this.layout.matrixRows * this.layout.matrixCols * 2;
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

    const decodedLayers = decodeVialKeymapBuffer(
      flatBuffer,
      layerCount,
      this.layout.matrixRows,
      this.layout.matrixCols,
      this.layout.ftvMatrixToPos,
      this.layout.keyCount,
    );
    const layerNames = ['DEFAULT', 'LOWER', 'RAISE', 'ADJUST'];

    const layers: UnifiedLayer[] = [];
    for (let l = 0; l < layerCount; l++) {
      const encoders = [];
      for (const enc of this.layout.encoders) {
        const encRsp = await this.transact([CMD_VIAL_PREFIX, VIAL_GET_ENCODER, l, enc.index]);
        encoders.push({
          ccw: qmkCodeToAction((encRsp[0] << 8) | encRsp[1]),
          cw: qmkCodeToAction((encRsp[2] << 8) | encRsp[3]),
        });
      }
      layers.push({
        index: l,
        id: l,
        name: layerNames[l] ?? `Layer ${l}`,
        bindings: decodedLayers[l],
        encoders,
      });
    }

    // Load Combos
    const combos: UnifiedCombo[] = [];
    for (let i = 0; i < comboCount; i++) {
      const rsp = await this.transact([CMD_VIAL_PREFIX, VIAL_DYNAMIC_ENTRY_OP, 0x03, i]);
      if (rsp[0] === 1) {
        combos.push(decodeVialCombo(i, rsp.subarray(1, 11)));
      }
    }

    // Load Tap Dances
    const tapDances: UnifiedTapDance[] = [];
    for (let i = 0; i < tapDanceCount; i++) {
      const rsp = await this.transact([CMD_VIAL_PREFIX, VIAL_DYNAMIC_ENTRY_OP, 0x01, i]);
      if (rsp[0] === 1) {
        tapDances.push(decodeVialTapDance(i, rsp.subarray(1, 11)));
      }
    }

    // Load Key Overrides
    const keyOverrides: UnifiedKeyOverride[] = [];
    for (let i = 0; i < keyOverrideCount; i++) {
      const rsp = await this.transact([CMD_VIAL_PREFIX, VIAL_DYNAMIC_ENTRY_OP, 0x05, i]);
      if (rsp[0] === 1) {
        keyOverrides.push(decodeVialKeyOverride(i, rsp.subarray(1, 11)));
      }
    }

    // Load Macros
    let macros: UnifiedMacro[] = [];
    if (macroCount > 0 && this.macroBufferSize > 0) {
      const mBuf = new Uint8Array(this.macroBufferSize);
      for (let offset = 0; offset < this.macroBufferSize; offset += 28) {
        const size = Math.min(28, this.macroBufferSize - offset);
        const rsp = await this.transact([
          CMD_GET_MACRO_BUFFER,
          (offset >> 8) & 0xff,
          offset & 0xff,
          size,
        ]);
        mBuf.set(rsp.subarray(4, 4 + size), offset);
      }
      macros = decodeVialMacroBuffer(mBuf, macroCount);
    }

    const qmkSettings = await this.loadQmkSettings().catch(() => undefined);

    return {
      branch: 'zmk-vial',
      deviceName: this.device?.productName || `${this.layout.shortName} Vial`,
      unlocked,
      hasUnsavedChanges: false,
      capabilities: {
        hasEncoders: this.layout.hasEncoders,
        hasMacros: macroCount > 0,
        hasTapDance: tapDanceCount > 0,
        hasCombos: comboCount > 0,
        hasKeyOverrides: keyOverrideCount > 0,
        hasDyaExtensions: false,
        supportsLayerMgmt: false,
        supportsPhysicalLayoutSwitch: false,
        supportsQmkSettings: Boolean(qmkSettings && qmkSettings.supportedQsids.length > 0),
        supportsBleMgmt: false,
        supportsKeyTester: true,
        requiresExplicitSave: false,
        comboTriggerMode: 'keycode',
        transportLabel: 'WebHID (Vial 0xFF60)',
      },
      layers,
      combos,
      tapDances,
      macros,
      keyOverrides,
      macroBufferSize: this.macroBufferSize,
      qmkSettings,
    };
  }

  private async loadQmkSettings(): Promise<UnifiedQmkSettings> {
    const supportedSet = new Set<number>();
    let cursor = 0;
    for (let page = 0; page < 4; page++) {
      const rsp = await this.transact([
        CMD_VIAL_PREFIX,
        VIAL_QMK_SETTINGS_QUERY,
        cursor & 0xff,
        (cursor >> 8) & 0xff,
      ]);
      let foundAny = false;
      for (let off = 0; off + 1 < rsp.length; off += 2) {
        const qsid = le16(rsp, off);
        if (qsid === 0xffff) break;
        supportedSet.add(qsid);
        cursor = qsid;
        foundAny = true;
      }
      if (!foundAny) break;
    }

    const settings: UnifiedQmkSettings = {
      supportedQsids: Array.from(supportedSet).sort((a, b) => a - b),
      graveEscOverride: 0,
      comboTermMs: 50,
      oskTapToggle: 0,
      oskTimeoutMs: 1000,
      tapCodeDelayMs: 10,
      magicFlags: 0,
    };

    const readQsid = async (qsid: number): Promise<Uint8Array | null> => {
      if (!supportedSet.has(qsid)) return null;
      const rsp = await this.transact([
        CMD_VIAL_PREFIX,
        VIAL_QMK_SETTINGS_GET,
        qsid & 0xff,
        (qsid >> 8) & 0xff,
      ]);
      return rsp[0] === 0 ? rsp.subarray(1) : null;
    };

    const grave = await readQsid(QSID_GRAVE_ESC);
    if (grave) settings.graveEscOverride = grave[0] & 0x0f;
    const combo = await readQsid(QSID_COMBO_TERM);
    if (combo) settings.comboTermMs = le16(combo, 0);
    const oskToggle = await readQsid(QSID_OSK_TAP_TOGGLE);
    if (oskToggle) settings.oskTapToggle = oskToggle[0];
    const oskTimeout = await readQsid(QSID_OSK_TIMEOUT);
    if (oskTimeout) settings.oskTimeoutMs = le16(oskTimeout, 0);
    const tapDelay = await readQsid(QSID_TAP_CODE_DELAY);
    if (tapDelay) settings.tapCodeDelayMs = le16(tapDelay, 0);
    const magic = await readQsid(QSID_MAGIC);
    if (magic) {
      settings.magicFlags =
        (magic[0] | (magic[1] << 8) | (magic[2] << 16) | (magic[3] << 24)) >>> 0;
    }

    return settings;
  }

  async saveQmkSettings(settings: UnifiedQmkSettings): Promise<void> {
    const supported = new Set(settings.supportedQsids);
    const writeQsid = async (qsid: number, bytes: number[]) => {
      if (supported.size > 0 && !supported.has(qsid)) return;
      const rsp = await this.transact([
        CMD_VIAL_PREFIX,
        VIAL_QMK_SETTINGS_SET,
        qsid & 0xff,
        (qsid >> 8) & 0xff,
        ...bytes,
      ]);
      if (rsp[0] !== 0) {
        throw new Error(`QMK 设置写入失败 (QSID=${qsid})`);
      }
    };

    await writeQsid(QSID_GRAVE_ESC, [settings.graveEscOverride & 0x0f]);
    await writeQsid(QSID_COMBO_TERM, putLe16(Math.max(0, Math.min(10000, settings.comboTermMs))));
    await writeQsid(QSID_OSK_TAP_TOGGLE, [Math.max(0, Math.min(50, settings.oskTapToggle))]);
    await writeQsid(QSID_OSK_TIMEOUT, putLe16(Math.max(0, Math.min(60000, settings.oskTimeoutMs))));
    await writeQsid(QSID_TAP_CODE_DELAY, putLe16(Math.max(0, Math.min(1000, settings.tapCodeDelayMs))));
    const m = settings.magicFlags >>> 0;
    await writeQsid(QSID_MAGIC, [m & 0xff, (m >>> 8) & 0xff, (m >>> 16) & 0xff, (m >>> 24) & 0xff]);
  }

  async resetQmkSettings(): Promise<void> {
    await this.transact([CMD_VIAL_PREFIX, VIAL_QMK_SETTINGS_RESET]);
  }

  async startKeyTester(onPositions: (activePositions: number[]) => void): Promise<void> {
    await this.stopKeyTester();
    let prevKey = '';
    this.matrixPollTimer = window.setInterval(() => {
      if (this.matrixPollBusy || !this.isConnected()) return;
      this.matrixPollBusy = true;
      void this.transact([CMD_GET_KEYBOARD_VALUE, ID_SWITCH_MATRIX_STATE])
        .then((rsp) => {
          const active = decodeVialMatrixState(
            rsp,
            this.layout.matrixRows,
            this.layout.matrixCols,
            this.layout.ftvMatrixToPos,
          );
          const key = active.join(',');
          if (key !== prevKey) {
            prevKey = key;
            onPositions(active);
          }
        })
        .catch(() => {
          // Ignore transient poll errors while disconnecting
        })
        .finally(() => {
          this.matrixPollBusy = false;
        });
    }, 30);
  }

  async stopKeyTester(): Promise<void> {
    if (this.matrixPollTimer !== null) {
      window.clearInterval(this.matrixPollTimer);
      this.matrixPollTimer = null;
    }
    this.matrixPollBusy = false;
  }

  async setKeyBinding(
    layerIndex: number,
    keyPosition: number,
    action: UnifiedKeyAction,
  ): Promise<void> {
    const rc = this.layout.posToMatrix.get(keyPosition);
    if (!rc) {
      throw new Error(`Unknown ${this.layout.shortName} key position: ${keyPosition}`);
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

  async saveCombo(combo: UnifiedCombo): Promise<void> {
    const entry = encodeVialCombo(combo);
    await this.transact([CMD_VIAL_PREFIX, VIAL_DYNAMIC_ENTRY_OP, 0x04, combo.index, ...entry]);
  }

  async saveTapDance(td: UnifiedTapDance): Promise<void> {
    const entry = encodeVialTapDance(td);
    await this.transact([CMD_VIAL_PREFIX, VIAL_DYNAMIC_ENTRY_OP, 0x02, td.index, ...entry]);
  }

  async saveKeyOverride(ko: UnifiedKeyOverride): Promise<void> {
    const entry = encodeVialKeyOverride(ko);
    await this.transact([CMD_VIAL_PREFIX, VIAL_DYNAMIC_ENTRY_OP, 0x06, ko.index, ...entry]);
  }

  async saveMacro(_macro: UnifiedMacro, allMacros: UnifiedMacro[]): Promise<void> {
    const buf = encodeVialMacroBuffer(allMacros, this.macroBufferSize || 1024);
    for (let offset = 0; offset < buf.length; offset += 28) {
      const size = Math.min(28, buf.length - offset);
      const chunk = Array.from(buf.subarray(offset, offset + size));
      await this.transact([
        CMD_SET_MACRO_BUFFER,
        (offset >> 8) & 0xff,
        offset & 0xff,
        size,
        ...chunk,
      ]);
    }
  }

  async saveChanges(): Promise<void> {
    // ft_vial persists settings automatically after writes
  }

  async unlock(): Promise<boolean> {
    const status = await this.transact([CMD_VIAL_PREFIX, VIAL_GET_UNLOCK_STATUS]);
    if (status[0] === 1) return true;

    await this.transact([CMD_VIAL_PREFIX, VIAL_UNLOCK_START]);
    for (let i = 0; i < 40; i++) {
      const rsp = await this.transact([CMD_VIAL_PREFIX, VIAL_UNLOCK_POLL]);
      if (rsp[0] === 1) return true;
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  }
}
