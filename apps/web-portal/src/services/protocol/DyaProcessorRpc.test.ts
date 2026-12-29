import * as pb from 'protobufjs/minimal';
import { describe, expect, it, vi } from 'vitest';
import { decodeProcessor, encodeProcessorRequest, readDyaProcessors, saveDyaProcessors, type DyaProcessor } from './DyaProcessorRpc';
import type { CustomNotificationWire, MuxStudioConnection } from './DyaCustomRpc';

function info(p: DyaProcessor): Uint8Array {
  return pb.Writer.create().uint32(8).uint32(p.id).uint32(18).string(p.name)
    .uint32(24).uint32(p.multiplier).uint32(32).uint32(p.divisor)
    .uint32(48).bool(p.autoEnabled).uint32(56).uint32(p.autoLayer)
    .uint32(64).uint32(p.activationMs).uint32(72).uint32(p.deactivationMs).finish();
}
function notification(p: DyaProcessor): Uint8Array {
  return pb.Writer.create().uint32(10).bytes(pb.Writer.create().uint32(10).bytes(info(p)).finish()).finish();
}
const mouse: DyaProcessor = { id: 0, name: 'mouse', multiplier: 1, divisor: 1, autoEnabled: false, autoLayer: 4, activationMs: 100, deactivationMs: 500 };
const scroll: DyaProcessor = { id: 1, name: 'scroll', multiplier: 1, divisor: 60, autoEnabled: false, autoLayer: 0, activationMs: 100, deactivationMs: 500 };

describe('DYA runtime input processor RPC', () => {
  it('decodes processor information and writes false values explicitly', () => {
    expect(decodeProcessor(info(mouse))).toEqual(mouse);
    const outer = pb.Reader.create(encodeProcessorRequest(7, 0, false));
    expect(outer.uint32()).toBe(58);
    const inner = pb.Reader.create(outer.bytes());
    expect([inner.uint32(), inner.uint32(), inner.uint32(), inner.bool()]).toEqual([8, 0, 16, false]);
  });

  it('discovers named processors and reads their current configurations', async () => {
    let listener: ((event: CustomNotificationWire) => void) | undefined;
    const conn = {
      onCustomNotification: (fn: typeof listener) => { listener = fn; return () => { listener = undefined; }; },
      callCustomSubsystem: async (_index: number, request: Uint8Array) => {
        if (request[0] === 10) {
          for (const p of [mouse, scroll]) listener?.({ subsystemIndex: 3, payload: notification(p) });
          return Uint8Array.from([18, 0]);
        }
        const reader = pb.Reader.create(request); reader.uint32(); const sub = pb.Reader.create(reader.bytes()); sub.uint32();
        const p = sub.uint32() === 0 ? mouse : scroll;
        return pb.Writer.create().uint32(26).bytes(pb.Writer.create().uint32(10).bytes(info(p)).finish()).finish();
      },
    } as unknown as MuxStudioConnection;
    await expect(readDyaProcessors(conn, 3, 0)).resolves.toEqual({ mouse, scroll });
    expect(listener).toBeUndefined();
  });

  it('writes target layer by stable ID before enabling it and verifies readback', async () => {
    const desired = { mouse: { ...mouse, autoLayer: 9, autoEnabled: true }, scroll: { ...scroll, divisor: 30 } };
    const calls: number[] = [];
    const conn = {
      callCustomSubsystem: async (_index: number, request: Uint8Array) => {
        const reader = pb.Reader.create(request); const field = reader.uint32() >>> 3; const inner = pb.Reader.create(reader.bytes());
        if (field === 2) { inner.uint32(); const p = inner.uint32() === 0 ? desired.mouse : desired.scroll; return pb.Writer.create().uint32(26).bytes(pb.Writer.create().uint32(10).bytes(info(p)).finish()).finish(); }
        calls.push(field);
        return pb.Writer.create().uint32((field + 1) * 8 + 2).bytes(new Uint8Array()).finish();
      },
    } as unknown as MuxStudioConnection;
    await expect(saveDyaProcessors(conn, 3, { mouse, scroll }, desired)).resolves.toEqual(desired);
    expect(calls).toEqual([4, 8, 7]);
  });

  it('rejects invalid values before contacting the device', async () => {
    const call = vi.fn(); const conn = { callCustomSubsystem: call } as unknown as MuxStudioConnection;
    await expect(saveDyaProcessors(conn, 3, { mouse, scroll }, { mouse, scroll: { ...scroll, divisor: 0 } })).rejects.toThrow('Invalid');
    expect(call).not.toHaveBeenCalled();
  });

  it('lets the old automatic layer expire before changing an enabled target', async () => {
    const before = { mouse: { ...mouse, autoEnabled: true }, scroll };
    const desired = { mouse: { ...before.mouse, autoLayer: 9 }, scroll };
    const calls: number[] = [];
    const conn = { callCustomSubsystem: async (_index: number, request: Uint8Array) => {
      const reader = pb.Reader.create(request); const field = reader.uint32() >>> 3; const inner = pb.Reader.create(reader.bytes());
      if (field === 2) { inner.uint32(); const p = inner.uint32() === 0 ? desired.mouse : desired.scroll; return pb.Writer.create().uint32(26).bytes(pb.Writer.create().uint32(10).bytes(info(p)).finish()).finish(); }
      calls.push(field); return pb.Writer.create().uint32((field + 1) * 8 + 2).bytes(new Uint8Array()).finish();
    } } as unknown as MuxStudioConnection;
    const wait = vi.fn().mockResolvedValue(undefined);
    await saveDyaProcessors(conn, 3, before, desired, wait);
    expect(calls).toEqual([7, 8, 7]);
    expect(wait).toHaveBeenCalledWith(750);
  });

  it('rejects a save if readback does not match the requested setting', async () => {
    const conn = {
      callCustomSubsystem: async (_index: number, request: Uint8Array) => {
        const reader = pb.Reader.create(request); const field = reader.uint32() >>> 3; const inner = pb.Reader.create(reader.bytes());
        if (field === 2) { inner.uint32(); const p = inner.uint32() === 0 ? mouse : scroll; return pb.Writer.create().uint32(26).bytes(pb.Writer.create().uint32(10).bytes(info(p)).finish()).finish(); }
        return pb.Writer.create().uint32((field + 1) * 8 + 2).bytes(new Uint8Array()).finish();
      },
    } as unknown as MuxStudioConnection;
    await expect(saveDyaProcessors(conn, 3, { mouse, scroll }, { mouse, scroll: { ...scroll, divisor: 30 } })).rejects.toThrow('could not be verified');
  });
});
