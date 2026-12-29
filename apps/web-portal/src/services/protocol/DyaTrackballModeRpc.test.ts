import * as pb from 'protobufjs/minimal';
import { describe, expect, it, vi } from 'vitest';
import type { CustomNotificationWire, MuxStudioConnection } from './DyaCustomRpc';
import {
  readDyaTrackballMode,
  saveDyaTrackballMode,
  validateTrackballModeSettings,
  type DyaTrackballModeSettings,
} from './DyaTrackballModeRpc';

const SETTINGS_IDX = 4;
const TB_MODE_IDX = 11;

function settingNotification(subsystem: number, source: number, key: string, value: number): Uint8Array {
  const scalar = pb.Writer.create().uint32(16).int32(value).finish();
  const setting = pb.Writer.create()
    .uint32(8).uint32(subsystem)
    .uint32(18).string(key)
    .uint32(74).bytes(scalar)
    .uint32(80).uint32(source)
    .finish();
  const item = pb.Writer.create().uint32(18).bytes(setting).finish();
  return pb.Writer.create().uint32(10).bytes(item).finish();
}

function decodeWrite(payload: Uint8Array): { subsystem: number; key: string; source: number; value: number } {
  const outer = pb.Reader.create(payload);
  expect(outer.uint32()).toBe(26);
  const req = pb.Reader.create(outer.bytes());
  expect(req.uint32()).toBe(10);
  const ref = pb.Reader.create(req.bytes());
  let subsystem = 0, key = '', source = 0;
  while (ref.pos < ref.len) {
    const t = ref.uint32();
    if ((t >>> 3) === 1) subsystem = ref.uint32();
    else if ((t >>> 3) === 2) key = ref.string();
    else if ((t >>> 3) === 3) source = ref.uint32();
    else ref.skipType(t & 7);
  }
  expect(req.uint32()).toBe(18);
  const val = pb.Reader.create(req.bytes());
  expect(val.uint32()).toBe(16);
  const value = val.int32();
  return { subsystem, key, source, value };
}

const defaults: DyaTrackballModeSettings = {
  scrollLayerId: 5,
  snipLayerId: 6,
  scrollMult: 1,
  scrollDiv: 2,
  snipMult: 1,
  snipDiv: 2,
};

function makeFakeConn(initial: DyaTrackballModeSettings) {
  const state: Record<string, number> = {
    scroll_layer_id: initial.scrollLayerId,
    snip_layer_id: initial.snipLayerId,
    scroll_mult: initial.scrollMult,
    scroll_div: initial.scrollDiv,
    snip_mult: initial.snipMult,
    snip_div: initial.snipDiv,
  };
  let listener: ((event: CustomNotificationWire) => void) | undefined;
  const writes: Array<{ subsystem: number; key: string; source: number; value: number }> = [];
  const conn = {
    onCustomNotification: (fn: typeof listener) => {
      listener = fn;
      return () => {
        listener = undefined;
      };
    },
    callCustomSubsystem: async (_index: number, payload: Uint8Array) => {
      if (payload[0] === 10) {
        // Emit a stray peripheral notification (source=1) to verify it is ignored.
        listener?.({
          subsystemIndex: SETTINGS_IDX,
          payload: settingNotification(TB_MODE_IDX, 1, 'scroll_layer_id', 99),
        });
        for (const [k, v] of Object.entries(state)) {
          listener?.({
            subsystemIndex: SETTINGS_IDX,
            payload: settingNotification(TB_MODE_IDX, 0, k, v),
          });
        }
        return Uint8Array.from([18, 0]);
      }
      const w = decodeWrite(payload);
      writes.push(w);
      state[w.key] = w.value;
      return Uint8Array.from([18, 0]);
    },
  } as unknown as MuxStudioConnection;
  return { conn, writes, getListener: () => listener };
}

describe('DYA Scroll/Snip mode custom settings RPC', () => {
  it('reads all 6 central (source=0) settings and ignores peripheral source=1 notifications', async () => {
    const fake = makeFakeConn(defaults);
    await expect(readDyaTrackballMode(fake.conn, SETTINGS_IDX, TB_MODE_IDX, 0)).resolves.toEqual(defaults);
    expect(fake.getListener()).toBeUndefined();
  });

  it('rejects equal enabled Scroll and Snip layer IDs before sending any RPC', async () => {
    const call = vi.fn();
    const conn = { callCustomSubsystem: call } as unknown as MuxStudioConnection;
    await expect(
      saveDyaTrackballMode(conn, SETTINGS_IDX, TB_MODE_IDX, defaults, { ...defaults, snipLayerId: 5 }, 0),
    ).rejects.toThrow('same layer');
    expect(call).not.toHaveBeenCalled();
  });

  it('allows disabling one or both modes with -1', () => {
    expect(() =>
      validateTrackballModeSettings({ ...defaults, scrollLayerId: -1, snipLayerId: -1 }),
    ).not.toThrow();
    expect(() =>
      validateTrackballModeSettings({ ...defaults, scrollLayerId: -1, snipLayerId: 4 }),
    ).not.toThrow();
  });

  it('rejects out-of-range speeds and layer IDs', () => {
    expect(() => validateTrackballModeSettings({ ...defaults, scrollMult: 0 })).toThrow();
    expect(() => validateTrackballModeSettings({ ...defaults, snipDiv: 1001 })).toThrow();
    expect(() => validateTrackballModeSettings({ ...defaults, scrollLayerId: 255 })).toThrow();
    expect(() => validateTrackballModeSettings({ ...defaults, snipLayerId: -2 })).toThrow();
  });

  it('writes only changed settings to central source=0 and disables before assigning when applicable', async () => {
    const fake = makeFakeConn(defaults);
    const next: DyaTrackballModeSettings = {
      scrollLayerId: 3,
      snipLayerId: -1,
      scrollMult: 2,
      scrollDiv: 3,
      snipMult: 1,
      snipDiv: 4,
    };
    const result = await saveDyaTrackballMode(fake.conn, SETTINGS_IDX, TB_MODE_IDX, defaults, next, 0);
    expect(result).toEqual(next);
    expect(fake.writes.every((w) => w.source === 0 && w.subsystem === TB_MODE_IDX)).toBe(true);
    expect(fake.writes.map((w) => w.key)).toEqual([
      'snip_layer_id',
      'scroll_layer_id',
      'scroll_mult',
      'scroll_div',
      'snip_div',
    ]);
  });

  it('supports swapping Scroll and Snip layer IDs cleanly', async () => {
    const fake = makeFakeConn(defaults);
    const swapped: DyaTrackballModeSettings = { ...defaults, scrollLayerId: 6, snipLayerId: 5 };
    await expect(
      saveDyaTrackballMode(fake.conn, SETTINGS_IDX, TB_MODE_IDX, defaults, swapped, 0),
    ).resolves.toEqual(swapped);
  });

  it('fails if readback does not match written settings', async () => {
    let listener: ((event: CustomNotificationWire) => void) | undefined;
    const conn = {
      onCustomNotification: (fn: typeof listener) => {
        listener = fn;
        return () => {
          listener = undefined;
        };
      },
      callCustomSubsystem: async (_index: number, payload: Uint8Array) => {
        if (payload[0] === 10) {
          for (const [k, v] of Object.entries({
            scroll_layer_id: 5,
            snip_layer_id: 6,
            scroll_mult: 1,
            scroll_div: 2,
            snip_mult: 1,
            snip_div: 2,
          })) {
            listener?.({
              subsystemIndex: SETTINGS_IDX,
              payload: settingNotification(TB_MODE_IDX, 0, k, v),
            });
          }
        }
        return Uint8Array.from([18, 0]);
      },
    } as unknown as MuxStudioConnection;
    await expect(
      saveDyaTrackballMode(conn, SETTINGS_IDX, TB_MODE_IDX, defaults, { ...defaults, snipDiv: 4 }, 0),
    ).rejects.toThrow('could not be verified');
  });
});
