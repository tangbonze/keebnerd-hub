import * as pb from 'protobufjs/minimal';
import type { MuxStudioConnection } from './DyaCustomRpc';

export interface DyaTrackball {
  source: number;
  id: string;
  cpi: number;
  invertX: boolean;
  invertY: boolean;
  swapXY: boolean;
}

type WireSetting = { subsystem: number; source: number; key: string; value: number | boolean };

function bytes(buf: Uint8Array, field: number): Uint8Array | undefined {
  const r = pb.Reader.create(buf);
  while (r.pos < r.len) {
    const tag = r.uint32();
    if ((tag >>> 3) === field && (tag & 7) === 2) return r.bytes();
    r.skipType(tag & 7);
  }
  return undefined;
}

export function encodeTrackballList(subsystem: number): Uint8Array {
  // Source ALL includes the central and any connected peripheral. Its list
  // response is asynchronous and arrives as custom-settings notifications.
  const scope = pb.Writer.create().uint32(8).uint32(subsystem).uint32(32).uint32(0xffffffff).finish();
  const request = pb.Writer.create().uint32(10).bytes(scope).finish();
  return pb.Writer.create().uint32(10).bytes(request).finish();
}

export function encodeTrackballWrite(subsystem: number, source: number, key: string, value: number | boolean): Uint8Array {
  const ref = pb.Writer.create().uint32(8).uint32(subsystem).uint32(18).string(key).uint32(24).uint32(source).finish();
  const scalar = pb.Writer.create();
  if (typeof value === 'boolean') scalar.uint32(24).bool(value);
  else scalar.uint32(16).int32(value);
  const request = pb.Writer.create().uint32(10).bytes(ref).uint32(18).bytes(scalar.finish()).uint32(24).uint32(1).finish();
  return pb.Writer.create().uint32(26).bytes(request).finish();
}

export function assertSettingsStatus(buf: Uint8Array): void {
  const error = bytes(buf, 1);
  if (error) {
    const r = pb.Reader.create(error); let message = 'DYA settings request failed';
    while (r.pos < r.len) { const t = r.uint32(); if ((t >>> 3) === 1) message = r.string(); else r.skipType(t & 7); }
    throw new Error(message);
  }
  if (!bytes(buf, 2)) throw new Error('Unexpected DYA settings response');
}

export function decodeTrackballSettingNotification(buf: Uint8Array): WireSetting | undefined {
  const notification = bytes(buf, 1);
  if (!notification) return;
  const setting = bytes(notification, 2);
  if (!setting) return;
  const r = pb.Reader.create(setting);
  let subsystem = 0, source = 0, key = '', value: number | boolean | undefined;
  while (r.pos < r.len) {
    const t = r.uint32();
    switch (t >>> 3) {
      case 1: subsystem = r.uint32(); break;
      case 2: key = r.string(); break;
      case 9: {
        const v = pb.Reader.create(r.bytes());
        while (v.pos < v.len) {
          const vt = v.uint32();
          if ((vt >>> 3) === 2) value = v.int32();
          else if ((vt >>> 3) === 3) value = v.bool();
          else v.skipType(vt & 7);
        }
        break;
      }
      case 10: source = r.uint32(); break;
      default: r.skipType(t & 7);
    }
  }
  if (!key || value === undefined) return;
  return { subsystem, source, key, value };
}

export async function listDyaTrackballs(conn: MuxStudioConnection, settingsIndex: number, sensorIndex: number, settleMs = 2500): Promise<DyaTrackball[]> {
  const settings = new Map<string, WireSetting>();
  const unsubscribe = conn.onCustomNotification((event) => {
    if (event.subsystemIndex !== settingsIndex) return;
    try {
      const item = decodeTrackballSettingNotification(event.payload);
      if (item?.subsystem === sensorIndex) settings.set(`${item.source}:${item.key}`, item);
    } catch { /* Ignore unrelated or malformed notifications. */ }
  });
  try {
    assertSettingsStatus(await conn.callCustomSubsystem(settingsIndex, encodeTrackballList(sensorIndex)));
    await new Promise<void>((resolve) => globalThis.setTimeout(resolve, settleMs));
  } finally { unsubscribe(); }

  const devices: DyaTrackball[] = [];
  for (const item of settings.values()) {
    if (!item.key.startsWith('cpi@') || typeof item.value !== 'number') continue;
    const id = item.key.slice(4);
    if (!/^[\w-]{1,8}$/.test(id)) continue;
    const get = (key: string) => settings.get(`${item.source}:${key}@${id}`)?.value;
    const invertX = get('invert_x'), invertY = get('invert_y'), swapXY = get('swap_xy');
    if (typeof invertX !== 'boolean' || typeof invertY !== 'boolean' || typeof swapXY !== 'boolean') {
      throw new Error('Incomplete trackball settings received; retry after both halves are connected');
    }
    devices.push({ source: item.source, id, cpi: item.value, invertX, invertY, swapXY });
  }
  if (!devices.length) throw new Error('No DYA trackball settings received; check the connection and retry');
  return devices.sort((a, b) => a.source - b.source || a.id.localeCompare(b.id));
}

export async function saveDyaTrackball(conn: MuxStudioConnection, settingsIndex: number, sensorIndex: number, before: DyaTrackball, after: DyaTrackball, settleMs = 2500): Promise<DyaTrackball[]> {
  if (before.id !== after.id || before.source !== after.source || !/^[\w-]{1,8}$/.test(after.id) ||
      !Number.isInteger(after.cpi) || after.cpi < 200 || after.cpi > 3200 || after.cpi % 200 !== 0) throw new Error('Invalid trackball settings');
  const fields = [ ['cpi', before.cpi, after.cpi], ['invert_x', before.invertX, after.invertX],
    ['invert_y', before.invertY, after.invertY], ['swap_xy', before.swapXY, after.swapXY] ] as const;
  for (const [name, oldValue, newValue] of fields) {
    if (oldValue === newValue) continue;
    assertSettingsStatus(await conn.callCustomSubsystem(settingsIndex, encodeTrackballWrite(sensorIndex, after.source, `${name}@${after.id}`, newValue)));
  }
  const result = await listDyaTrackballs(conn, settingsIndex, sensorIndex, settleMs);
  const actual = result.find((item) => item.source === after.source && item.id === after.id);
  if (!actual || fields.some(([name, , value]) => {
    const prop = name === 'invert_x' ? 'invertX' : name === 'invert_y' ? 'invertY' : name === 'swap_xy' ? 'swapXY' : 'cpi';
    return actual[prop] !== value;
  })) throw new Error('Trackball settings could not be verified; reconnect and read again');
  return result;
}
