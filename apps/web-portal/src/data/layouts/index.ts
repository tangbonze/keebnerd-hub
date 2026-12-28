import { CORNE_LAYOUT } from './corne';
import { SOFLE_LAYOUT } from './sofle';
import type { KeyboardLayoutDef, KeyboardModelId } from './types';

export * from './types';
export { CORNE_LAYOUT } from './corne';
export { SOFLE_LAYOUT } from './sofle';

export const KEYBOARD_LAYOUTS: Record<KeyboardModelId, KeyboardLayoutDef> = {
  sofle: SOFLE_LAYOUT,
  corne: CORNE_LAYOUT,
};

export const SUPPORTED_MODEL_IDS: readonly KeyboardModelId[] = ['sofle', 'corne'];

export function normalizeModelId(model?: string | null): KeyboardModelId {
  const lower = (model || '').toLowerCase();
  if (lower.includes('corne') || lower.includes('crkbd')) {
    return 'corne';
  }
  return 'sofle';
}

export function getKeyboardLayout(model?: string | null): KeyboardLayoutDef {
  return KEYBOARD_LAYOUTS[normalizeModelId(model)];
}
