import { CORNE_LAYOUT } from './corne';
import { HAILI58_LAYOUT } from './haili58';
import { HPD_LAYOUT } from './hpd';
import { KEYBALL39_LAYOUT, KEYBALL44_LAYOUT, KEYBALL61_LAYOUT } from './keyball';
import { LILY58_LAYOUT } from './lily58';
import { SILAKKA54_LAYOUT } from './silakka54';
import { SOFLE_LAYOUT } from './sofle';
import type { UnifiedKeymapState } from '../../services/protocol/types';
import type { KeyboardLayoutDef, KeyboardModelId, PhysicalKeyDef } from './types';

export * from './types';
export { CORNE_LAYOUT } from './corne';
export { HAILI58_LAYOUT } from './haili58';
export { HPD_LAYOUT } from './hpd';
export { KEYBALL39_LAYOUT, KEYBALL44_LAYOUT, KEYBALL61_LAYOUT } from './keyball';
export { LILY58_LAYOUT } from './lily58';
export { SILAKKA54_LAYOUT } from './silakka54';
export { SOFLE_LAYOUT } from './sofle';

export const KEYBOARD_LAYOUTS: Record<KeyboardModelId, KeyboardLayoutDef> = {
  sofle: SOFLE_LAYOUT,
  corne: CORNE_LAYOUT,
  silakka54: SILAKKA54_LAYOUT,
  lily58: LILY58_LAYOUT,
  keyball39: KEYBALL39_LAYOUT,
  keyball44: KEYBALL44_LAYOUT,
  keyball61: KEYBALL61_LAYOUT,
  hpd: HPD_LAYOUT,
  haili58: HAILI58_LAYOUT,
};

export const SUPPORTED_MODEL_IDS: readonly KeyboardModelId[] = [
  'sofle',
  'corne',
  'silakka54',
  'lily58',
  'keyball39',
  'keyball44',
  'keyball61',
  'hpd',
  'haili58',
];

export function normalizeModelId(model?: string | null): KeyboardModelId {
  const lower = (model || '').toLowerCase();
  if (lower.includes('corne') || lower.includes('crkbd')) {
    return 'corne';
  }
  if (lower.includes('silakka')) {
    return 'silakka54';
  }
  if (lower.includes('lily58') || lower.includes('lily')) {
    return 'lily58';
  }
  if (lower.includes('keyball61')) {
    return 'keyball61';
  }
  if (lower.includes('keyball44')) {
    return 'keyball44';
  }
  if (lower.includes('keyball39') || lower.includes('keyball')) {
    return 'keyball39';
  }
  if (lower.includes('hpd')) {
    return 'hpd';
  }
  if (lower.includes('haili58') || lower.includes('haili')) {
    return 'haili58';
  }
  return 'sofle';
}

export function extractLayoutVariantKey(variant?: string | null): string | null {
  const lower = (variant || '').toLowerCase();
  const m = lower.match(/^(rb|lb|db|nb)(?:-|_|$)/);
  return m ? m[1] : null;
}

export function getKeyboardLayout(
  model?: string | null,
  variant?: string | null,
): KeyboardLayoutDef {
  const base = KEYBOARD_LAYOUTS[normalizeModelId(model)];
  if (!base.variantLayouts) return base;
  const vKey = extractLayoutVariantKey(variant) ?? 'rb';
  const ov = base.variantLayouts[vKey];
  if (!ov) return base;
  return {
    ...base,
    keyCount: ov.keyCount,
    keys: ov.keys,
    ftvMatrixToPos: ov.ftvMatrixToPos,
    posToMatrix: ov.posToMatrix,
    guidedBoot: ov.guidedBoot,
  };
}

/**
 * Resolves the active physical keys to render. When firmware reports an alternate
 * physical layout (for example, Corne switched from 6-column 42 keys to 5-column 36 keys),
 * ZMK Studio centi-unit KeyPhysicalAttrs are normalized into uniform 1u PhysicalKeyDefs
 * and re-baselined so the active layout remains centered with no empty outer gap.
 */
export function resolveActiveLayoutKeys(
  layout: KeyboardLayoutDef,
  physicalLayouts?: UnifiedKeymapState['physicalLayouts'],
): readonly PhysicalKeyDef[] {
  if (!physicalLayouts || physicalLayouts.layouts.length === 0) {
    return layout.keys;
  }
  const active =
    physicalLayouts.layouts.find((l) => l.index === physicalLayouts.activeIndex) ??
    physicalLayouts.layouts[physicalLayouts.activeIndex];
  if (!active?.keys || active.keys.length === 0) {
    return layout.keys;
  }
  if (physicalLayouts.activeIndex === 0 && active.keys.length === layout.keys.length) {
    return layout.keys;
  }

  const rawPoints = active.keys.map((k) => ({
    x: k.x / 100,
    y: k.y / 100,
    r: k.r ? k.r / 100 : undefined,
    rx: k.r ? k.rx / 100 : undefined,
    ry: k.r ? k.ry / 100 : undefined,
  }));
  const minX = Math.min(...rawPoints.map((p) => p.x));
  const minY = Math.min(...rawPoints.map((p) => p.y));

  return rawPoints.map((p, idx): PhysicalKeyDef => {
    const x = Math.round((p.x - minX) * 100) / 100;
    const y = Math.round((p.y - minY) * 100) / 100;
    const base: PhysicalKeyDef = {
      pos: idx,
      label: `#${idx}`,
      row: Math.max(0, Math.round(y)),
      col: Math.max(0, Math.round(x)),
      x,
      y,
    };
    if (p.r !== undefined && p.rx !== undefined && p.ry !== undefined) {
      base.r = Math.round(p.r * 100) / 100;
      base.rx = Math.round((p.rx - minX) * 100) / 100;
      base.ry = Math.round((p.ry - minY) * 100) / 100;
    }
    return base;
  });
}
