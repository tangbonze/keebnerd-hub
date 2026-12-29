import * as pb from 'protobufjs/minimal';
import type { MuxStudioConnection } from './DyaCustomRpc';

export interface DyaProcessor {
  id: number;
  name: string;
  multiplier: number;
  divisor: number;
  autoEnabled: boolean;
  autoLayer: number;
  activationMs: number;
  deactivationMs: number;
}
export interface DyaPointingProcessors { mouse: DyaProcessor; scroll: DyaProcessor }

function fieldBytes(buf: Uint8Array, wanted: number): Uint8Array | undefined {
  const r = pb.Reader.create(buf);
  while (r.pos < r.len) { const tag = r.uint32(); if ((tag >>> 3) === wanted && (tag & 7) === 2) return r.bytes(); r.skipType(tag & 7); }
  return undefined;
}

export function encodeProcessorRequest(field: number, id?: number, value?: number | boolean): Uint8Array {
  const inner = pb.Writer.create();
  if (id !== undefined) inner.uint32(8).uint32(id);
  if (value !== undefined) {
    inner.uint32(16);
    if (typeof value === 'boolean') inner.bool(value); else inner.uint32(value);
  }
  // WriteMode 0 is persist. No explicit value is needed.
  return pb.Writer.create().uint32((field << 3) | 2).bytes(inner.finish()).finish();
}

function responseField(buf: Uint8Array, field: number): Uint8Array {
  const error = fieldBytes(buf, 1);
  if (error) {
    const r = pb.Reader.create(error); let message = 'DYA input processor request failed';
    while (r.pos < r.len) { const t = r.uint32(); if ((t >>> 3) === 1) message = r.string(); else r.skipType(t & 7); }
    throw new Error(message);
  }
  const result = fieldBytes(buf, field);
  if (!result) throw new Error('Unexpected DYA input processor response');
  return result;
}

export function decodeProcessor(buf: Uint8Array): DyaProcessor {
  const r = pb.Reader.create(buf);
  const info: DyaProcessor = { id: 0, name: '', multiplier: 0, divisor: 0, autoEnabled: false, autoLayer: 0, activationMs: 0, deactivationMs: 0 };
  while (r.pos < r.len) {
    const tag = r.uint32();
    switch (tag >>> 3) {
      case 1: info.id = r.uint32(); break;
      case 2: info.name = r.string(); break;
      case 3: info.multiplier = r.uint32(); break;
      case 4: info.divisor = r.uint32(); break;
      case 6: info.autoEnabled = r.bool(); break;
      case 7: info.autoLayer = r.uint32(); break;
      case 8: info.activationMs = r.uint32(); break;
      case 9: info.deactivationMs = r.uint32(); break;
      default: r.skipType(tag & 7);
    }
  }
  if (!info.name || !info.multiplier || !info.divisor) throw new Error('Incomplete input processor data');
  return info;
}

export function decodeProcessorNotification(buf: Uint8Array): DyaProcessor | undefined {
  const changed = fieldBytes(buf, 1);
  const processor = changed && fieldBytes(changed, 1);
  return processor ? decodeProcessor(processor) : undefined;
}

async function getProcessor(conn: MuxStudioConnection, subsystem: number, id: number): Promise<DyaProcessor> {
  const response = responseField(await conn.callCustomSubsystem(subsystem, encodeProcessorRequest(2, id)), 3);
  const data = fieldBytes(response, 1);
  if (!data) throw new Error('Input processor was not returned by firmware');
  const processor = decodeProcessor(data);
  if (processor.id !== id) throw new Error('Input processor identity changed');
  return processor;
}

export async function readDyaProcessors(conn: MuxStudioConnection, subsystem: number, settleMs = 1500): Promise<DyaPointingProcessors> {
  const found = new Map<string, number>();
  const unsub = conn.onCustomNotification((event) => {
    if (event.subsystemIndex !== subsystem) return;
    try { const item = decodeProcessorNotification(event.payload); if (item) found.set(item.name, item.id); } catch { /* unrelated notification */ }
  });
  try {
    responseField(await conn.callCustomSubsystem(subsystem, encodeProcessorRequest(1)), 2);
    await new Promise<void>((resolve) => globalThis.setTimeout(resolve, settleMs));
  } finally { unsub(); }
  const mouse = found.get('mouse'), scroll = found.get('scroll');
  if (mouse === undefined || scroll === undefined || mouse === scroll) throw new Error('Mouse or scroll input processor was not found');
  const mouseState = await getProcessor(conn, subsystem, mouse);
  const scrollState = await getProcessor(conn, subsystem, scroll);
  if (mouseState.name !== 'mouse' || scrollState.name !== 'scroll') throw new Error('Input processor identity changed');
  return { mouse: mouseState, scroll: scrollState };
}

export async function saveDyaProcessors(conn: MuxStudioConnection, subsystem: number, before: DyaPointingProcessors, after: DyaPointingProcessors, wait = (ms: number) => new Promise<void>((resolve) => globalThis.setTimeout(resolve, ms))): Promise<DyaPointingProcessors> {
  if (before.mouse.id !== after.mouse.id || before.scroll.id !== after.scroll.id ||
      after.mouse.name !== 'mouse' || after.scroll.name !== 'scroll' ||
      !Number.isInteger(after.scroll.multiplier) || after.scroll.multiplier < 1 || after.scroll.multiplier > 1000 ||
      !Number.isInteger(after.scroll.divisor) || after.scroll.divisor < 1 || after.scroll.divisor > 1000 ||
      !Number.isInteger(after.mouse.autoLayer) || after.mouse.autoLayer < 0 || after.mouse.autoLayer > 254 ||
      !Number.isInteger(after.mouse.activationMs) || after.mouse.activationMs < 0 || after.mouse.activationMs > 60000 ||
      !Number.isInteger(after.mouse.deactivationMs) || after.mouse.deactivationMs < 0 || after.mouse.deactivationMs > 60000) throw new Error('Invalid input processor settings');
  const write = async (field: number, id: number, value: number | boolean) => responseField(await conn.callCustomSubsystem(subsystem, encodeProcessorRequest(field, id, value)), field + 1);
  // Allow a currently active old layer to time out before replacing its ID.
  // The firmware's deactivation work uses the currently configured ID.
  const changingActiveTarget = before.mouse.autoEnabled && before.mouse.autoLayer !== after.mouse.autoLayer;
  if (before.mouse.autoEnabled && (!after.mouse.autoEnabled || changingActiveTarget)) {
    await write(7, after.mouse.id, false);
  }
  if (changingActiveTarget) {
    await wait(Math.min(before.mouse.deactivationMs, 65535) + 250);
  }
  if (before.scroll.multiplier !== after.scroll.multiplier) await write(3, after.scroll.id, after.scroll.multiplier);
  if (before.scroll.divisor !== after.scroll.divisor) await write(4, after.scroll.id, after.scroll.divisor);
  if (before.mouse.autoLayer !== after.mouse.autoLayer) await write(8, after.mouse.id, after.mouse.autoLayer);
  if (before.mouse.activationMs !== after.mouse.activationMs) await write(9, after.mouse.id, after.mouse.activationMs);
  if (before.mouse.deactivationMs !== after.mouse.deactivationMs) await write(10, after.mouse.id, after.mouse.deactivationMs);
  if (after.mouse.autoEnabled && (!before.mouse.autoEnabled || changingActiveTarget)) await write(7, after.mouse.id, true);
  const mouse = await getProcessor(conn, subsystem, after.mouse.id);
  const scroll = await getProcessor(conn, subsystem, after.scroll.id);
  if (mouse.name !== 'mouse' || scroll.name !== 'scroll' || mouse.autoEnabled !== after.mouse.autoEnabled || mouse.autoLayer !== after.mouse.autoLayer ||
      mouse.activationMs !== after.mouse.activationMs || mouse.deactivationMs !== after.mouse.deactivationMs ||
      scroll.multiplier !== after.scroll.multiplier || scroll.divisor !== after.scroll.divisor) throw new Error('Input processor settings could not be verified');
  return { mouse, scroll };
}
