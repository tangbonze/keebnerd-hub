import type { MuxStudioConnection } from './DyaCustomRpc';
import {
  assertSettingsStatus,
  decodeTrackballSettingNotification,
  encodeTrackballList,
  encodeTrackballWrite,
} from './DyaTrackballRpc';

export interface DyaTrackballModeSettings {
  /** Stable ZMK layer ID for Scroll mode, or -1 to disable. */
  scrollLayerId: number;
  /** Stable ZMK layer ID for Snip mode, or -1 to disable. */
  snipLayerId: number;
  /** Pre-mapper Scroll speed multiplier (1..1000). */
  scrollMult: number;
  /** Pre-mapper Scroll speed divisor (1..1000). */
  scrollDiv: number;
  /** Independent Snip speed multiplier (1..1000). */
  snipMult: number;
  /** Independent Snip speed divisor (1..1000). */
  snipDiv: number;
}

const MODE_KEYS = [
  ['scrollLayerId', 'scroll_layer_id'],
  ['snipLayerId', 'snip_layer_id'],
  ['scrollMult', 'scroll_mult'],
  ['scrollDiv', 'scroll_div'],
  ['snipMult', 'snip_mult'],
  ['snipDiv', 'snip_div'],
] as const;

export function validateTrackballModeSettings(settings: DyaTrackballModeSettings): void {
  const validLayer = (v: number) => Number.isInteger(v) && v >= -1 && v <= 254;
  const validFactor = (v: number) => Number.isInteger(v) && v >= 1 && v <= 1000;

  if (!validLayer(settings.scrollLayerId) || !validLayer(settings.snipLayerId)) {
    throw new Error('Invalid Scroll or Snip layer ID');
  }
  if (
    settings.scrollLayerId >= 0 &&
    settings.snipLayerId >= 0 &&
    settings.scrollLayerId === settings.snipLayerId
  ) {
    throw new Error('Scroll and Snip cannot use the same layer');
  }
  if (
    !validFactor(settings.scrollMult) ||
    !validFactor(settings.scrollDiv) ||
    !validFactor(settings.snipMult) ||
    !validFactor(settings.snipDiv)
  ) {
    throw new Error('Invalid Scroll or Snip speed multiplier/divisor (must be 1..1000)');
  }
}

export async function readDyaTrackballMode(
  conn: MuxStudioConnection,
  settingsIndex: number,
  tbModeIndex: number,
  settleMs = 1500,
): Promise<DyaTrackballModeSettings> {
  const values = new Map<string, number>();
  const unsubscribe = conn.onCustomNotification((event) => {
    if (event.subsystemIndex !== settingsIndex) return;
    try {
      const item = decodeTrackballSettingNotification(event.payload);
      // keebnerd_tb lives strictly on central (source === 0) and is shared by both balls.
      if (item?.subsystem === tbModeIndex && item.source === 0 && typeof item.value === 'number') {
        values.set(item.key, item.value);
      }
    } catch {
      /* Ignore unrelated or malformed notifications. */
    }
  });

  try {
    assertSettingsStatus(
      await conn.callCustomSubsystem(settingsIndex, encodeTrackballList(tbModeIndex)),
    );
    await new Promise<void>((resolve) => globalThis.setTimeout(resolve, settleMs));
  } finally {
    unsubscribe();
  }

  const out: Partial<DyaTrackballModeSettings> = {};
  for (const [prop, key] of MODE_KEYS) {
    const val = values.get(key);
    if (typeof val !== 'number' || !Number.isInteger(val)) {
      throw new Error(
        'Incomplete Scroll/Snip mode settings received; ensure DYA firmware 1.1.0+ is flashed and retry',
      );
    }
    out[prop] = val;
  }
  return out as DyaTrackballModeSettings;
}

export async function saveDyaTrackballMode(
  conn: MuxStudioConnection,
  settingsIndex: number,
  tbModeIndex: number,
  before: DyaTrackballModeSettings,
  after: DyaTrackballModeSettings,
  settleMs = 1500,
): Promise<DyaTrackballModeSettings> {
  validateTrackballModeSettings(after);

  // Order layer changes so disabling (-1) happens first if applicable, reducing transient overlap.
  const ordered = [...MODE_KEYS].sort(([propA], [propB]) => {
    const disableA = (propA === 'scrollLayerId' || propA === 'snipLayerId') && after[propA] === -1;
    const disableB = (propB === 'scrollLayerId' || propB === 'snipLayerId') && after[propB] === -1;
    if (disableA === disableB) return 0;
    return disableA ? -1 : 1;
  });

  for (const [prop, key] of ordered) {
    if (before[prop] === after[prop]) continue;
    assertSettingsStatus(
      await conn.callCustomSubsystem(
        settingsIndex,
        encodeTrackballWrite(tbModeIndex, 0, key, after[prop]),
      ),
    );
  }

  const actual = await readDyaTrackballMode(conn, settingsIndex, tbModeIndex, settleMs);
  for (const [prop] of MODE_KEYS) {
    if (actual[prop] !== after[prop]) {
      throw new Error('Scroll/Snip mode settings could not be verified; reconnect and read again');
    }
  }
  return actual;
}
