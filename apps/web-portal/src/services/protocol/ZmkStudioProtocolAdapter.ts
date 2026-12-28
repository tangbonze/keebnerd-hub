import { LockState } from '@zmkfirmware/zmk-studio-ts-client/core';
import type { GetBehaviorDetailsResponse } from '@zmkfirmware/zmk-studio-ts-client/behaviors';
import { connect as serialConnect } from '@zmkfirmware/zmk-studio-ts-client/transport/serial';
import type { FirmwareBranchId } from '../../types/keyboard';
import { createMuxStudioConnection, type MuxStudioConnection } from './DyaCustomRpc';
import { zmkBindingToAction } from './KeycodeCatalog';
import type {
  KeymapProtocolAdapter,
  UnifiedKeyAction,
  UnifiedKeymapState,
  UnifiedLayer,
} from './types';

export class ZmkStudioProtocolAdapter implements KeymapProtocolAdapter {
  readonly branch: FirmwareBranchId;
  protected conn: MuxStudioConnection | null = null;
  protected behaviors = new Map<number, GetBehaviorDetailsResponse>();
  protected preferredVendorId?: number;
  protected preferredProductId?: number;

  constructor(
    branch: FirmwareBranchId = 'zmk-studio',
    preferredVendorId?: number,
    preferredProductId?: number,
  ) {
    this.branch = branch;
    this.preferredVendorId = preferredVendorId;
    this.preferredProductId = preferredProductId;
  }

  isConnected(): boolean {
    return this.conn !== null;
  }

  async tryAutoConnect(vendorId?: number, productId?: number): Promise<boolean> {
    if (this.conn) return true;
    if (typeof navigator === 'undefined' || !navigator.serial) return false;
    const ports = await navigator.serial.getPorts();
    const usbPorts = ports.filter((p) => Boolean(p.getInfo().usbVendorId));
    if (!usbPorts.length) return false;

    const vid = vendorId ?? this.preferredVendorId;
    const pid = productId ?? this.preferredProductId;
    const matched =
      usbPorts.find((p) => {
        const info = p.getInfo();
        return vid && pid
          ? info.usbVendorId === vid && info.usbProductId === pid
          : Boolean(info.usbVendorId);
      }) ?? usbPorts[0];

    try {
      await matched.open({ baudRate: 12500 });
    } catch {
      return false;
    }

    if (!matched.readable || !matched.writable) {
      await matched.close().catch(() => undefined);
      return false;
    }

    const abortController = new AbortController();
    const info = matched.getInfo();
    const label = `${info.usbVendorId ?? ''}:${info.usbProductId ?? ''}`;
    abortController.signal.addEventListener('abort', async () => {
      await matched.writable?.close().catch(() => undefined);
      await matched.readable?.cancel().catch(() => undefined);
      await matched.close().catch(() => undefined);
    });

    this.conn = createMuxStudioConnection({
      label,
      abortController,
      readable: matched.readable,
      writable: matched.writable,
    });
    return true;
  }

  async connect(): Promise<void> {
    if (this.conn) return;
    if (typeof navigator === 'undefined' || !navigator.serial) {
      throw new Error('当前浏览器不支持 WebSerial API，请使用桌面版 Chrome 或 Edge。');
    }

    if (this.preferredVendorId && this.preferredProductId) {
      const port = await navigator.serial.requestPort({
        filters: [{ usbVendorId: this.preferredVendorId, usbProductId: this.preferredProductId }],
      });
      await port.open({ baudRate: 12500 });
      if (!port.readable || !port.writable) {
        await port.close().catch(() => undefined);
        throw new Error('所选 USB 串口不可读写，请重新插拔键盘。');
      }
      const abortController = new AbortController();
      const info = port.getInfo();
      const label = `${info.usbVendorId ?? ''}:${info.usbProductId ?? ''}`;
      abortController.signal.addEventListener('abort', async () => {
        await port.writable?.close().catch(() => undefined);
        await port.readable?.cancel().catch(() => undefined);
        await port.close();
      });
      this.conn = createMuxStudioConnection({
        label,
        abortController,
        readable: port.readable,
        writable: port.writable,
      });
      return;
    }

    const transport = await serialConnect();
    this.conn = createMuxStudioConnection(transport);
  }

  async disconnect(): Promise<void> {
    await this.conn?.close();
    this.conn = null;
    this.behaviors.clear();
  }

  protected requireConn(): MuxStudioConnection {
    if (!this.conn) {
      throw new Error('ZMK Studio RPC 串口尚未连接');
    }
    return this.conn;
  }

  protected resolveBehaviorId(hint: string): number {
    const lower = hint.toLowerCase();
    for (const b of this.behaviors.values()) {
      const name = b.displayName.toLowerCase();
      if (
        name === lower ||
        (lower === 'key_press' && (name.includes('key press') || name === 'kp')) ||
        (lower === 'momentary_layer' && (name.includes('momentary') || name === 'mo')) ||
        (lower === 'toggle_layer' &&
          (name.includes('toggle layer') || name.includes('toggle_layer') || name === 'tog')) ||
        (lower === 'to_layer' &&
          (name === 'to layer' || name.includes('to_layer') || name === 'to')) ||
        (lower === 'sticky_layer' &&
          (name.includes('sticky layer') || name.includes('sticky_layer') || name === 'sl')) ||
        (lower === 'layer_tap' &&
          (name.includes('layer-tap') ||
            name.includes('layer tap') ||
            name.includes('layer_tap') ||
            name === 'lt')) ||
        (lower === 'mod_tap' &&
          (name.includes('mod-tap') ||
            name.includes('mod tap') ||
            name.includes('mod_tap') ||
            name === 'mt')) ||
        (lower === 'sticky_key' &&
          (name.includes('sticky key') || name.includes('sticky_key') || name === 'sk')) ||
        (lower === 'grave_escape' && (name.includes('grave') || name === 'gresc')) ||
        (lower === 'key_repeat' && (name.includes('repeat') || name === 'key_repeat')) ||
        (lower === 'studio_unlock' && name.includes('unlock')) ||
        (lower === 'soft_off' && (name.includes('soft off') || name.includes('soft_off'))) ||
        (lower === 'extpower' &&
          (name.includes('extpower') || name.includes('external power') || name.includes('ext_power'))) ||
        (lower === 'transparent' && name.includes('trans')) ||
        (lower === 'none' && name.includes('none')) ||
        (lower === 'bluetooth' && name.includes('bluetooth')) ||
        (lower === 'outputs' && name.includes('output')) ||
        (lower === 'bootload' && name.includes('boot')) ||
        (lower === 'sysreset' && name.includes('reset')) ||
        (lower === 'caps_word' && name.includes('caps')) ||
        (lower === 'mouse_key_press' && (name.includes('mouse key') || name === 'mkp')) ||
        (lower === 'mouse_move' && (name.includes('mouse move') || name === 'mmv')) ||
        (lower === 'mouse_scroll' && (name.includes('mouse scroll') || name === 'msc')) ||
        ((lower === 'ft_vial_tap_dance' || lower === 'runtime_tapdance' || lower === 'rtd') &&
          (/^(runtime[ _-]?tap[ _-]?dance|rtd)$/i.test(b.displayName) ||
            (name.includes('runtime') && name.includes('tap'))))
      ) {
        return b.id;
      }
    }
    const first = this.behaviors.values().next().value;
    if (!first) throw new Error(`固件未注册 behavior: ${hint}`);
    return first.id;
  }

  async loadState(options?: { refreshBehaviors?: boolean }): Promise<UnifiedKeymapState> {
    const conn = this.requireConn();

    const infoRsp = await conn.callStandard({ core: { getDeviceInfo: true } });
    const deviceName = infoRsp.core?.getDeviceInfo?.name || 'ZMK Studio Keyboard';

    const lockRsp = await conn.callStandard({ core: { getLockState: true } });
    const unlocked = lockRsp.core?.getLockState === LockState.ZMK_STUDIO_CORE_LOCK_STATE_UNLOCKED;

    if (options?.refreshBehaviors !== false || this.behaviors.size === 0) {
      this.behaviors.clear();
      const listRsp = await conn.callStandard({ behaviors: { listAllBehaviors: true } });
      const ids = listRsp.behaviors?.listAllBehaviors?.behaviors ?? [];
      for (const id of ids) {
        const detailRsp = await conn.callStandard({
          behaviors: { getBehaviorDetails: { behaviorId: id } },
        });
        const detail = detailRsp.behaviors?.getBehaviorDetails;
        if (detail) {
          this.behaviors.set(detail.id, detail);
        }
      }
    }

    const kmRsp = await conn.callStandard({ keymap: { getKeymap: true } });
    const rawKeymap = kmRsp.keymap?.getKeymap;
    if (!rawKeymap) {
      throw new Error('未能读取 ZMK Studio Keymap（请确认固件处于解锁状态）');
    }

    const unsavedRsp = await conn.callStandard({ keymap: { checkUnsavedChanges: true } });
    const hasUnsavedChanges = Boolean(unsavedRsp.keymap?.checkUnsavedChanges);

    const layerIdToIndex = new Map<number, number>(
      rawKeymap.layers.map((layer, index) => [layer.id, index]),
    );

    const layers: UnifiedLayer[] = rawKeymap.layers.map((layer, index) => ({
      index,
      id: layer.id,
      name: layer.name || `Layer ${index}`,
      bindings: layer.bindings.map((b) => {
        const bName = this.behaviors.get(b.behaviorId)?.displayName ?? 'key_press';
        return zmkBindingToAction(bName, b.param1, b.param2, layerIdToIndex);
      }),
      encoders: [],
    }));

    return {
      branch: this.branch,
      deviceName,
      unlocked,
      hasUnsavedChanges,
      capabilities: {
        hasEncoders: false,
        hasMacros: false,
        hasTapDance: false,
        hasCombos: false,
        hasKeyOverrides: false,
        hasDyaExtensions: false,
        supportsLayerMgmt: true,
        requiresExplicitSave: true,
        comboTriggerMode: 'none',
        transportLabel: 'WebSerial (ZMK Studio RPC)',
      },
      layers,
      combos: [],
      tapDances: [],
      macros: [],
      keyOverrides: [],
    };
  }

  async setKeyBinding(
    layerIndex: number,
    keyPosition: number,
    action: UnifiedKeyAction,
  ): Promise<void> {
    const conn = this.requireConn();
    const kmRsp = await conn.callStandard({ keymap: { getKeymap: true } });
    const layer = kmRsp.keymap?.getKeymap?.layers[layerIndex];
    if (!layer) {
      throw new Error(`层索引无效: ${layerIndex}`);
    }

    const hint = action.zmk?.behaviorHint ?? 'key_press';
    const behaviorId = this.resolveBehaviorId(hint);
    let param1 = action.zmk?.param1 ?? 0;
    const isLayerParam =
      hint === 'momentary_layer' ||
      hint === 'toggle_layer' ||
      hint === 'to_layer' ||
      hint === 'layer_tap' ||
      hint === 'sticky_layer';
    if (isLayerParam) {
      param1 = kmRsp.keymap?.getKeymap?.layers[param1]?.id ?? param1;
    }

    await conn.callStandard({
      keymap: {
        setLayerBinding: {
          layerId: layer.id,
          keyPosition,
          binding: {
            behaviorId,
            param1,
            param2: action.zmk?.param2 ?? 0,
          },
        },
      },
    });
  }

  async saveChanges(): Promise<void> {
    const conn = this.requireConn();
    const rsp = await conn.callStandard({ keymap: { saveChanges: true } });
    if (rsp.keymap?.saveChanges?.err) {
      throw new Error(`保存失败，错误码: ${rsp.keymap.saveChanges.err}`);
    }
  }

  async discardChanges(): Promise<void> {
    const conn = this.requireConn();
    const rsp = await conn.callStandard({ keymap: { discardChanges: true } });
    if (rsp.keymap?.discardChanges === false) {
      throw new Error('固件拒绝了重置请求（请确认 Studio 已解锁）');
    }
  }
}
