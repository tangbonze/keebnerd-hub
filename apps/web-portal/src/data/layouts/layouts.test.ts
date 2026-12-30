import { describe, expect, it } from 'vitest';
import { CORNE_LAYOUT, getKeyboardLayout, resolveActiveLayoutKeys } from './index';
import type { UnifiedPhysicalKeyAttr } from '../../services/protocol/types';

function makeZmkKey(
  x: number,
  y: number,
  width = 100,
  height = 100,
  r = 0,
  rx = 0,
  ry = 0,
): UnifiedPhysicalKeyAttr {
  return { x, y, width, height, r, rx, ry };
}

describe('resolveActiveLayoutKeys', () => {
  it('returns default static layout keys when no firmware physicalLayouts are present', () => {
    expect(resolveActiveLayoutKeys(CORNE_LAYOUT, undefined)).toBe(CORNE_LAYOUT.keys);
    expect(resolveActiveLayoutKeys(CORNE_LAYOUT, { activeIndex: 0, layouts: [] })).toBe(
      CORNE_LAYOUT.keys,
    );
  });

  it('keeps static hand-tuned keys for active layout index 0 with matching key count', () => {
    const mock6Col: UnifiedPhysicalKeyAttr[] = CORNE_LAYOUT.keys.map((k) =>
      makeZmkKey(Math.round(k.x * 100), Math.round(k.y * 100)),
    );
    const resolved = resolveActiveLayoutKeys(CORNE_LAYOUT, {
      activeIndex: 0,
      layouts: [{ index: 0, name: '6 Columns', keyCount: 42, keys: mock6Col }],
    });
    expect(resolved).toBe(CORNE_LAYOUT.keys);
  });

  it('normalizes 5-column Corne (36 keys) from ZMK centi-units, re-baselines minX to 0, and keeps 1u sizing', () => {
    // Simulated 36-key 5-column Corne starting at x=100 (1u inward from 6-col outer column)
    const fiveColKeys: UnifiedPhysicalKeyAttr[] = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        fiveColKeys.push(makeZmkKey((col + 1) * 100, row * 100));
      }
      for (let col = 0; col < 5; col++) {
        fiveColKeys.push(makeZmkKey((col + 8.5) * 100, row * 100));
      }
    }
    // 6 thumb keys (including 150 centi-unit tall inner thumbs + rotation in centi-degrees)
    fiveColKeys.push(
      makeZmkKey(360, 315),
      makeZmkKey(470, 322, 100, 100, 1200, 470, 322),
      makeZmkKey(580, 338, 100, 150, 2400, 580, 338),
      makeZmkKey(770, 338, 100, 150, -2400, 870, 338),
      makeZmkKey(880, 322, 100, 100, -1200, 980, 322),
      makeZmkKey(990, 315),
    );

    const resolved = resolveActiveLayoutKeys(CORNE_LAYOUT, {
      activeIndex: 1,
      layouts: [
        { index: 0, name: '6 Columns', keyCount: 42 },
        { index: 1, name: '5 Columns', keyCount: 36, keys: fiveColKeys },
      ],
    });

    expect(resolved).toHaveLength(36);
    expect(resolved[0].x).toBe(0);
    expect(resolved[0].y).toBe(0);
    expect(resolved[0].w).toBeUndefined();
    expect(resolved[0].h).toBeUndefined();

    const maxEndX = Math.max(...resolved.map((k) => k.x + (k.w ?? 1)));
    const sixColMaxEndX = Math.max(...CORNE_LAYOUT.keys.map((k) => k.x + (k.w ?? 1)));
    expect(maxEndX).toBeLessThan(sixColMaxEndX);

    // Rotated inner thumb keys stay 1u and preserve rotation offset (rx - x) after minX=1 shift
    const leftInnerThumb = resolved[32];
    expect(leftInnerThumb.r).toBe(24);
    expect(leftInnerThumb.x).toBe(4.8);
    expect(leftInnerThumb.rx).toBe(4.8);
    expect(leftInnerThumb.h).toBeUndefined();

    const rightInnerThumb = resolved[33];
    expect(rightInnerThumb.r).toBe(-24);
    expect(rightInnerThumb.x).toBe(6.7);
    expect(rightInnerThumb.rx).toBe(7.7);
  });

  it('resolves all Keyball39/44/61 trackball layout variants accurately', () => {
    expect(getKeyboardLayout('keyball39', 'rb-oled').keyCount).toBe(39);
    expect(getKeyboardLayout('keyball39', 'lb-nv').keyCount).toBe(39);
    expect(getKeyboardLayout('keyball39', 'db-oled').keyCount).toBe(36);
    expect(getKeyboardLayout('keyball39', 'nb-nv').keyCount).toBe(42);

    expect(getKeyboardLayout('keyball44', 'rb-oled').keyCount).toBe(44);
    expect(getKeyboardLayout('keyball44', 'lb-oled').keyCount).toBe(44);
    expect(getKeyboardLayout('keyball44', 'db-nv').keyCount).toBe(42);
    expect(getKeyboardLayout('keyball44', 'nb-oled').keyCount).toBe(46);

    expect(getKeyboardLayout('keyball61', 'rb-oled').keyCount).toBe(61);
    expect(getKeyboardLayout('keyball61', 'lb-oled').keyCount).toBe(61);
    expect(getKeyboardLayout('keyball61', 'db-oled').keyCount).toBe(58);
    expect(getKeyboardLayout('keyball61', 'nb-nv').keyCount).toBe(64);
  });

  it('resolves HPD 61-key right-ball layout with encoder and boot guide', () => {
    const hpd = getKeyboardLayout('hpd', 'standard');
    expect(hpd.id).toBe('hpd');
    expect(hpd.keyCount).toBe(61);
    expect(hpd.hasEncoders).toBe(true);
    expect(hpd.encoders).toHaveLength(1);
    expect(hpd.keys).toHaveLength(61);
    expect(hpd.guidedBoot).toEqual({ lowerPos: 59, raisePos: 48, bootPos: 50 });
  });

  it('resolves Haili58 60-key OLED layout with dual encoders and boot guide', () => {
    const haili = getKeyboardLayout('haili58', 'oled');
    expect(haili.id).toBe('haili58');
    expect(haili.keyCount).toBe(60);
    expect(haili.hasEncoders).toBe(true);
    expect(haili.encoders).toHaveLength(2);
    expect(haili.keys).toHaveLength(60);
    expect(haili.ftvMatrixToPos).toHaveLength(60);
    expect(haili.guidedBoot).toEqual({ lowerPos: 56, raisePos: 57, bootPos: 59 });
    expect(haili.createPreviewLayers()).toHaveLength(4);
  });
});
