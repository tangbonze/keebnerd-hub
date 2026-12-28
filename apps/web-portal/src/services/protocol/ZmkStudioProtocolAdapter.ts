import {
  call_rpc,
  create_rpc_connection,
  type RpcConnection,
} from '@zmkfirmware/zmk-studio-ts-client';
import { LockState } from '@zmkfirmware/zmk-studio-ts-client/core';
import type { GetBehaviorDetailsResponse } from '@zmkfirmware/zmk-studio-ts-client/behaviors';
import { connect as serialConnect } from '@zmkfirmware/zmk-studio-ts-client/transport/serial';
import type { FirmwareBranchId } from '../../types/keyboard';
import { zmkBindingToAction } from './KeycodeCatalog';
import type {
  KeymapProtocolAdapter,
  UnifiedKeyAction,
  UnifiedKeymapState,
  UnifiedLayer,
} from './types';

export class ZmkStudioProtocolAdapter implements KeymapProtocolAdapter {
  readonly branch: FirmwareBranchId;
  protected conn: RpcConnection | null = null;
  protected abortController: AbortController | null = null;
  protected behaviors = new Map<number, GetBehaviorDetailsResponse>();

  constructor(branch: FirmwareBranchId = 'zmk-studio') {
    this.branch = branch;
  }

  isConnected(): boolean {
    return this.conn !== null;
  }

  async tryAutoConnect(vendorId?: number, productId?: number): Promise<boolean> {
    if (this.conn) return true;
    if (typeof navigator === 'undefined' || !navigator.serial) return false;
    const ports = await navigator.serial.getPorts();
    if (!ports.length) return false;

    const matched =
      ports.find((p) => {
        const info = p.getInfo();
        return vendorId && productId
          ? info.usbVendorId === vendorId && info.usbProductId === productId
          : Boolean(info.usbVendorId);
      }) ?? ports[0];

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

    this.abortController = abortController;
    this.conn = create_rpc_connection(
      {
        label,
        abortController,
        readable: matched.readable,
        writable: matched.writable,
      },
      { signal: abortController.signal },
    );
    return true;
  }

  async connect(): Promise<void> {
    if (this.conn) return;
    if (typeof navigator === 'undefined' || !navigator.serial) {
      throw new Error('当前浏览器不支持 WebSerial API，请使用桌面版 Chrome 或 Edge。');
    }
    const transport = await serialConnect();
    this.abortController = transport.abortController;
    this.conn = create_rpc_connection(transport, {
      signal: transport.abortController.signal,
    });
  }

  async disconnect(): Promise<void> {
    try {
      this.abortController?.abort();
    } catch {
      // ignore
    }
    this.abortController = null;
    this.conn = null;
    this.behaviors.clear();
  }

  protected requireConn(): RpcConnection {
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
        (lower === 'toggle_layer' && (name.includes('toggle') || name === 'tog')) ||
        (lower === 'to_layer' && (name === 'to layer' || name === 'to')) ||
        (lower === 'layer_tap' && (name.includes('layer-tap') || name === 'lt')) ||
        (lower === 'transparent' && name.includes('trans')) ||
        (lower === 'none' && name.includes('none')) ||
        (lower === 'bluetooth' && name.includes('bluetooth')) ||
        (lower === 'outputs' && name.includes('output')) ||
        (lower === 'bootload' && name.includes('boot')) ||
        (lower === 'sysreset' && name.includes('reset')) ||
        (lower === 'caps_word' && name.includes('caps')) ||
        (lower === 'mouse_key_press' && name.includes('mouse key'))
      ) {
        return b.id;
      }
    }
    const first = this.behaviors.values().next().value;
    if (!first) throw new Error(`固件未注册 behavior: ${hint}`);
    return first.id;
  }

  async loadState(): Promise<UnifiedKeymapState> {
    const conn = this.requireConn();

    const infoRsp = await call_rpc(conn, { core: { getDeviceInfo: true } });
    const deviceName = infoRsp.core?.getDeviceInfo?.name || 'ZMK Studio Keyboard';

    const lockRsp = await call_rpc(conn, { core: { getLockState: true } });
    const unlocked = lockRsp.core?.getLockState === LockState.ZMK_STUDIO_CORE_LOCK_STATE_UNLOCKED;

    this.behaviors.clear();
    const listRsp = await call_rpc(conn, { behaviors: { listAllBehaviors: true } });
    const ids = listRsp.behaviors?.listAllBehaviors?.behaviors ?? [];
    for (const id of ids) {
      const detailRsp = await call_rpc(conn, {
        behaviors: { getBehaviorDetails: { behaviorId: id } },
      });
      const detail = detailRsp.behaviors?.getBehaviorDetails;
      if (detail) {
        this.behaviors.set(detail.id, detail);
      }
    }

    const kmRsp = await call_rpc(conn, { keymap: { getKeymap: true } });
    const rawKeymap = kmRsp.keymap?.getKeymap;
    if (!rawKeymap) {
      throw new Error('未能读取 ZMK Studio Keymap（请确认固件处于解锁状态）');
    }

    const unsavedRsp = await call_rpc(conn, { keymap: { checkUnsavedChanges: true } });
    const hasUnsavedChanges = Boolean(unsavedRsp.keymap?.checkUnsavedChanges);

    const layers: UnifiedLayer[] = rawKeymap.layers.map((layer, index) => ({
      index,
      id: layer.id,
      name: layer.name || `Layer ${index}`,
      bindings: layer.bindings.map((b) => {
        const bName = this.behaviors.get(b.behaviorId)?.displayName ?? 'key_press';
        return zmkBindingToAction(bName, b.param1, b.param2);
      }),
      encoders: [],
    }));

    const behaviorNames = Array.from(this.behaviors.values()).map((b) =>
      b.displayName.toLowerCase(),
    );
    const hasRar = behaviorNames.some(
      (n) => n.includes('sensor') || n.includes('rotate') || n.includes('rsr'),
    );
    const hasPointing = behaviorNames.some((n) => n.includes('mouse') || n.includes('scroll'));

    return {
      branch: this.branch,
      deviceName,
      unlocked,
      hasUnsavedChanges,
      capabilities: {
        hasEncoders: this.branch === 'dya' && hasRar,
        hasMacros: this.branch === 'dya',
        hasTapDance: false,
        hasCombos: this.branch === 'dya',
        hasDyaExtensions: this.branch === 'dya',
        supportsLayerMgmt: true,
        requiresExplicitSave: true,
        transportLabel:
          this.branch === 'dya'
            ? 'WebSerial (DYA / ZMK Studio RPC)'
            : 'WebSerial (ZMK Studio RPC)',
      },
      layers,
      dyaDetails:
        this.branch === 'dya'
          ? {
              behaviorsCount: this.behaviors.size,
              hasRuntimeSensorRotate: hasRar,
              hasPointingBehaviors: hasPointing,
            }
          : undefined,
    };
  }

  async setKeyBinding(
    layerIndex: number,
    keyPosition: number,
    action: UnifiedKeyAction,
  ): Promise<void> {
    const conn = this.requireConn();
    const kmRsp = await call_rpc(conn, { keymap: { getKeymap: true } });
    const layer = kmRsp.keymap?.getKeymap?.layers[layerIndex];
    if (!layer) {
      throw new Error(`层索引无效: ${layerIndex}`);
    }

    const hint = action.zmk?.behaviorHint ?? 'key_press';
    const behaviorId = this.resolveBehaviorId(hint);

    await call_rpc(conn, {
      keymap: {
        setLayerBinding: {
          layerId: layer.id,
          keyPosition,
          binding: {
            behaviorId,
            param1: action.zmk?.param1 ?? 0,
            param2: action.zmk?.param2 ?? 0,
          },
        },
      },
    });
  }

  async saveChanges(): Promise<void> {
    const conn = this.requireConn();
    const rsp = await call_rpc(conn, { keymap: { saveChanges: true } });
    if (rsp.keymap?.saveChanges?.err) {
      throw new Error(`保存失败，错误码: ${rsp.keymap.saveChanges.err}`);
    }
  }

  async discardChanges(): Promise<void> {
    const conn = this.requireConn();
    await call_rpc(conn, { keymap: { discardChanges: true } });
  }
}
