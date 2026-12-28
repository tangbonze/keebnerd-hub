import { CORNE_LAYOUT } from './corne';
import { LILY58_LAYOUT } from './lily58';
import { SILAKKA54_LAYOUT } from './silakka54';
import { SOFLE_LAYOUT } from './sofle';
import type { KeyboardLayoutDef, KeyboardModelId } from './types';

export * from './types';
export { CORNE_LAYOUT } from './corne';
export { LILY58_LAYOUT } from './lily58';
export { SILAKKA54_LAYOUT } from './silakka54';
export { SOFLE_LAYOUT } from './sofle';

export const KEYBOARD_LAYOUTS: Record<KeyboardModelId, KeyboardLayoutDef> = {
  sofle: SOFLE_LAYOUT,
  corne: CORNE_LAYOUT,
  silakka54: SILAKKA54_LAYOUT,
  lily58: LILY58_LAYOUT,
};

export const SUPPORTED_MODEL_IDS: readonly KeyboardModelId[] = [
  'sofle',
  'corne',
  'silakka54',
  'lily58',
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
  return 'sofle';
}

export function getKeyboardLayout(model?: string | null): KeyboardLayoutDef {
  return KEYBOARD_LAYOUTS[normalizeModelId(model)];
}
