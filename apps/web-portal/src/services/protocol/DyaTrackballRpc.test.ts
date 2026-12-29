import * as pb from 'protobufjs/minimal';
import { describe, expect, it, vi } from 'vitest';
import { decodeTrackballSettingNotification, encodeTrackballWrite, listDyaTrackballs, saveDyaTrackball } from './DyaTrackballRpc';
import type { MuxStudioConnection, CustomNotificationWire } from './DyaCustomRpc';

function notification(source: number, key: string, value: number | boolean): Uint8Array {
  const scalar = pb.Writer.create();
  if (typeof value === 'boolean') scalar.uint32(24).bool(value);
  else scalar.uint32(16).int32(value);
  const setting = pb.Writer.create().uint32(8).uint32(9).uint32(18).string(key)
    .uint32(74).bytes(scalar.finish()).uint32(80).uint32(source).finish();
  const item = pb.Writer.create().uint32(18).bytes(setting).finish();
  return pb.Writer.create().uint32(10).bytes(item).finish();
}

describe('DYA trackball custom settings', () => {
  it('decodes false boolean values and relayed source identifiers', () => {
    expect(decodeTrackballSettingNotification(notification(1, 'invert_x@a12f', false)))
      .toEqual({ subsystem: 9, source: 1, key: 'invert_x@a12f', value: false });
  });

  it('lists separate sensors on the central and peripheral without mixing their values', async () => {
    let listener: ((event: CustomNotificationWire) => void) | undefined;
    const conn = {
      onCustomNotification: (fn: typeof listener) => { listener = fn; return () => { listener = undefined; }; },
      callCustomSubsystem: async () => {
        for (const [source, id, cpi] of [[0, 'same', 600], [1, 'same', 1200]] as const) {
          for (const [key, value] of [['cpi', cpi], ['invert_x', false], ['invert_y', true], ['swap_xy', false]] as const) {
            listener?.({ subsystemIndex: 4, payload: notification(source, `${key}@${id}`, value) });
          }
        }
        return Uint8Array.from([18, 0]);
      },
    } as unknown as MuxStudioConnection;
    const result = await listDyaTrackballs(conn, 4, 9, 0);
    expect(result).toEqual([
      { source: 0, id: 'same', cpi: 600, invertX: false, invertY: true, swapXY: false },
      { source: 1, id: 'same', cpi: 1200, invertX: false, invertY: true, swapXY: false },
    ]);
    expect(listener).toBeUndefined();
  });

  it('encodes a persisted write addressed to the selected source', () => {
    const request = pb.Reader.create(encodeTrackballWrite(9, 1, 'cpi@a12f', 1200));
    expect(request.uint32()).toBe(26);
    const write = pb.Reader.create(request.bytes());
    expect(write.uint32()).toBe(10);
    const ref = pb.Reader.create(write.bytes());
    expect([ref.uint32(), ref.uint32(), ref.uint32(), ref.string(), ref.uint32(), ref.uint32()])
      .toEqual([8, 9, 18, 'cpi@a12f', 24, 1]);
    expect(write.uint32()).toBe(18);
    const value = pb.Reader.create(write.bytes());
    expect([value.uint32(), value.int32(), write.uint32(), write.uint32()]).toEqual([16, 1200, 24, 1]);
  });

  it('stops immediately on a rejected write', async () => {
    const error = pb.Writer.create().uint32(10).string('Unlock required').finish();
    const call = vi.fn().mockResolvedValue(pb.Writer.create().uint32(10).bytes(error).finish());
    const conn = { callCustomSubsystem: call } as unknown as MuxStudioConnection;
    const old = { source: 0, id: 'a12f', cpi: 600, invertX: false, invertY: false, swapXY: false };
    await expect(saveDyaTrackball(conn, 4, 9, old, { ...old, cpi: 1200 })).rejects.toThrow('Unlock required');
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('does not report success if the peripheral does not reflect the write', async () => {
    let listener: ((event: CustomNotificationWire) => void) | undefined;
    const conn = {
      onCustomNotification: (fn: typeof listener) => { listener = fn; return () => { listener = undefined; }; },
      callCustomSubsystem: async (_index: number, payload: Uint8Array) => {
        if (payload[0] === 10) {
          for (const [key, value] of [['cpi', 600], ['invert_x', false], ['invert_y', false], ['swap_xy', false]] as const) {
            listener?.({ subsystemIndex: 4, payload: notification(1, `${key}@a12f`, value) });
          }
        }
        return Uint8Array.from([18, 0]);
      },
    } as unknown as MuxStudioConnection;
    const before = { source: 1, id: 'a12f', cpi: 600, invertX: false, invertY: false, swapXY: false };
    await expect(saveDyaTrackball(conn, 4, 9, before, { ...before, cpi: 1200 }, 0)).rejects.toThrow('could not be verified');
  });

  it('accepts a verified peripheral write after the updated value is observed', async () => {
    let listener: ((event: CustomNotificationWire) => void) | undefined;
    const conn = {
      onCustomNotification: (fn: typeof listener) => { listener = fn; return () => { listener = undefined; }; },
      callCustomSubsystem: async (_index: number, payload: Uint8Array) => {
        if (payload[0] === 10) {
          for (const [key, value] of [['cpi', 1200], ['invert_x', false], ['invert_y', false], ['swap_xy', false]] as const) {
            listener?.({ subsystemIndex: 4, payload: notification(1, `${key}@a12f`, value) });
          }
        }
        return Uint8Array.from([18, 0]);
      },
    } as unknown as MuxStudioConnection;
    const before = { source: 1, id: 'a12f', cpi: 600, invertX: false, invertY: false, swapXY: false };
    await expect(saveDyaTrackball(conn, 4, 9, before, { ...before, cpi: 1200 }, 0)).resolves.toEqual([{ ...before, cpi: 1200 }]);
  });
});
