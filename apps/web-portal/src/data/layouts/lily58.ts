import type {
  UnifiedCombo,
  UnifiedKeyAction,
  UnifiedKeyOverride,
  UnifiedLayer,
  UnifiedMacro,
  UnifiedTapDance,
} from '../../services/protocol/types';
import {
  createLayerTapAction,
  findActionById,
  qmkCodeToAction,
} from '../../services/protocol/KeycodeCatalog';
import type { KeyboardLayoutDef, PhysicalEncoderDef, PhysicalKeyDef } from './types';

/**
 * Exact 58-key Lily58 layout from tangbonze/zmk-config-lily58 (vial keyboard.json),
 * paired with ft_vial_keyboard.h matrix-to-position mapping (10x6 matrix, 58 keys).
 */
export const LILY58_MATRIX_ROWS = 10;
export const LILY58_MATRIX_COLS = 6;

export const LILY58_FTV_MATRIX_TO_POS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 24, 25, 26, 27, 28, 29, 36, 37, 38, 39, 40, 41, -1,
  50, 51, 52, 53, 42, 11, 10, 9, 8, 7, 6, 23, 22, 21, 20, 19, 18, 35, 34, 33, 32, 31, 30, 49, 48,
  47, 46, 45, 44, -1, 57, 56, 55, 54, 43,
];

export const LILY58_POS_TO_MATRIX: ReadonlyMap<number, { row: number; col: number }> = (() => {
  const m = new Map<number, { row: number; col: number }>();
  LILY58_FTV_MATRIX_TO_POS.forEach((pos, idx) => {
    if (pos >= 0) {
      m.set(pos, {
        row: Math.floor(idx / LILY58_MATRIX_COLS),
        col: idx % LILY58_MATRIX_COLS,
      });
    }
  });
  return m;
})();

export const LILY58_KEYS: readonly PhysicalKeyDef[] = [
  // Row 0 (pos 0..11)
  { pos: 0, label: 'ESC', row: 0, col: 0, x: 0, y: 0.5 },
  { pos: 1, label: '1', row: 0, col: 1, x: 1, y: 0.375 },
  { pos: 2, label: '2', row: 0, col: 2, x: 2, y: 0.125 },
  { pos: 3, label: '3', row: 0, col: 3, x: 3, y: 0 },
  { pos: 4, label: '4', row: 0, col: 4, x: 4, y: 0.125 },
  { pos: 5, label: '5', row: 0, col: 5, x: 5, y: 0.25 },
  { pos: 6, label: '6', row: 5, col: 5, x: 10.5, y: 0.25 },
  { pos: 7, label: '7', row: 5, col: 4, x: 11.5, y: 0.125 },
  { pos: 8, label: '8', row: 5, col: 3, x: 12.5, y: 0 },
  { pos: 9, label: '9', row: 5, col: 2, x: 13.5, y: 0.125 },
  { pos: 10, label: '0', row: 5, col: 1, x: 14.5, y: 0.375 },
  { pos: 11, label: '`', row: 5, col: 0, x: 15.5, y: 0.5 },

  // Row 1 (pos 12..23)
  { pos: 12, label: 'TAB', row: 1, col: 0, x: 0, y: 1.5 },
  { pos: 13, label: 'Q', row: 1, col: 1, x: 1, y: 1.375 },
  { pos: 14, label: 'W', row: 1, col: 2, x: 2, y: 1.125 },
  { pos: 15, label: 'E', row: 1, col: 3, x: 3, y: 1 },
  { pos: 16, label: 'R', row: 1, col: 4, x: 4, y: 1.125 },
  { pos: 17, label: 'T', row: 1, col: 5, x: 5, y: 1.25 },
  { pos: 18, label: 'Y', row: 6, col: 5, x: 10.5, y: 1.25 },
  { pos: 19, label: 'U', row: 6, col: 4, x: 11.5, y: 1.125 },
  { pos: 20, label: 'I', row: 6, col: 3, x: 12.5, y: 1 },
  { pos: 21, label: 'O', row: 6, col: 2, x: 13.5, y: 1.125 },
  { pos: 22, label: 'P', row: 6, col: 1, x: 14.5, y: 1.375 },
  { pos: 23, label: '-', row: 6, col: 0, x: 15.5, y: 1.5 },

  // Row 2 (pos 24..35)
  { pos: 24, label: 'CTRL', row: 2, col: 0, x: 0, y: 2.5 },
  { pos: 25, label: 'A', row: 2, col: 1, x: 1, y: 2.375 },
  { pos: 26, label: 'S', row: 2, col: 2, x: 2, y: 2.125 },
  { pos: 27, label: 'D', row: 2, col: 3, x: 3, y: 2 },
  { pos: 28, label: 'F', row: 2, col: 4, x: 4, y: 2.125 },
  { pos: 29, label: 'G', row: 2, col: 5, x: 5, y: 2.25 },
  { pos: 30, label: 'H', row: 7, col: 5, x: 10.5, y: 2.25 },
  { pos: 31, label: 'J', row: 7, col: 4, x: 11.5, y: 2.125 },
  { pos: 32, label: 'K', row: 7, col: 3, x: 12.5, y: 2 },
  { pos: 33, label: 'L', row: 7, col: 2, x: 13.5, y: 2.125 },
  { pos: 34, label: ';', row: 7, col: 1, x: 14.5, y: 2.375 },
  { pos: 35, label: "'", row: 7, col: 0, x: 15.5, y: 2.5 },

  // Row 3 (pos 36..49 including center [ ] keys at pos 42, 43)
  { pos: 36, label: 'SHFT', row: 3, col: 0, x: 0, y: 3.5 },
  { pos: 37, label: 'Z', row: 3, col: 1, x: 1, y: 3.375 },
  { pos: 38, label: 'X', row: 3, col: 2, x: 2, y: 3.125 },
  { pos: 39, label: 'C', row: 3, col: 3, x: 3, y: 3 },
  { pos: 40, label: 'V', row: 3, col: 4, x: 4, y: 3.125 },
  { pos: 41, label: 'B', row: 3, col: 5, x: 5, y: 3.25 },
  { pos: 42, label: '[', row: 4, col: 5, x: 6, y: 2.75 },
  { pos: 43, label: ']', row: 9, col: 5, x: 9.5, y: 2.75 },
  { pos: 44, label: 'N', row: 8, col: 5, x: 10.5, y: 3.25 },
  { pos: 45, label: 'M', row: 8, col: 4, x: 11.5, y: 3.125 },
  { pos: 46, label: ',', row: 8, col: 3, x: 12.5, y: 3 },
  { pos: 47, label: '.', row: 8, col: 2, x: 13.5, y: 3.125 },
  { pos: 48, label: '/', row: 8, col: 1, x: 14.5, y: 3.375 },
  { pos: 49, label: 'SHFT', row: 8, col: 0, x: 15.5, y: 3.5 },

  // Row 4 thumb cluster (pos 50..57, unified 1u size)
  { pos: 50, label: 'LWR', row: 4, col: 1, x: 2.5, y: 4.125 },
  { pos: 51, label: 'GUI', row: 4, col: 2, x: 3.5, y: 4.15 },
  { pos: 52, label: 'ALT', row: 4, col: 3, x: 4.5, y: 4.25 },
  { pos: 53, label: 'SPC', row: 4, col: 4, x: 6, y: 4.25 },
  { pos: 54, label: 'ENT', row: 9, col: 4, x: 9.5, y: 4.25 },
  { pos: 55, label: 'BSPC', row: 9, col: 3, x: 11, y: 4.25 },
  { pos: 56, label: 'GUI', row: 9, col: 2, x: 12, y: 4.15 },
  { pos: 57, label: 'RSE', row: 9, col: 1, x: 13, y: 4.125 },
];

export const LILY58_ENCODERS: readonly PhysicalEncoderDef[] = [];

const LILY58_LAYER_IDS = [
  // Layer 0: DEFAULT (58 keys)
  [
    'KC_ESC', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_GRV',
    'KC_TAB', 'KC_Q', 'KC_W', 'KC_E', 'KC_R', 'KC_T', 'KC_Y', 'KC_U', 'KC_I', 'KC_O', 'KC_P', 'KC_MINS',
    'KC_LCTL', 'KC_A', 'KC_S', 'KC_D', 'KC_F', 'KC_G', 'KC_H', 'KC_J', 'KC_K', 'KC_L', 'KC_SCLN', 'KC_QUOT',
    'KC_LSFT', 'KC_Z', 'KC_X', 'KC_C', 'KC_V', 'KC_B', 'KC_LBRC', 'KC_RBRC', 'KC_N', 'KC_M', 'KC_COMM', 'KC_DOT', 'KC_SLSH', 'KC_RSFT',
    'MO_1', 'KC_LGUI', 'KC_LALT', 'LT_1_SPC', 'LT_2_ENT', 'KC_BSPC', 'KC_RGUI', 'MO_2',
  ],
  // Layer 1: LOWER
  [
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_EXLM', 'KC_AT', 'KC_HASH', 'KC_DLR', 'KC_PERC', 'KC_CIRC', 'KC_AMPR', 'KC_ASTR', 'KC_LPRN', 'KC_RPRN', 'KC_TRNS',
    'KC_TRNS', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_PIPE', 'KC_GRV', 'KC_PLUS', 'KC_LCBR', 'KC_RCBR', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
  ],
  // Layer 2: RAISE
  [
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_F9', 'KC_F10', 'KC_F11', 'KC_F12',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_NO', 'KC_LEFT', 'KC_DOWN', 'KC_UP', 'KC_RGHT', 'KC_NO',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_PLUS', 'KC_EQL', 'KC_LBRC', 'KC_RBRC', 'KC_BSLS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
  ],
  // Layer 3: ADJUST (includes symmetric left & right QK_BOOT)
  [
    'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_F9', 'KC_F10', 'KC_F11', 'KC_F12',
    'KC_BRIU', 'KC_TRNS', 'KC_MPRV', 'KC_MPLY', 'KC_MNXT', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_MUTE', 'KC_VOLD', 'KC_VOLU', 'KC_TRNS',
    'KC_BRID', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'ZMK_BT0', 'ZMK_BT1', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'ZMK_BT_CLR',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'QK_BOOT', 'ZMK_OUT_TOG', 'STUDIO_UNLOCK', 'MO_0', 'KC_TRNS', 'QK_BOOT', 'KC_TRNS',
  ],
];

function act(id: string): UnifiedKeyAction {
  if (id === 'LT_1_SPC') return createLayerTapAction(1, findActionById('KC_SPC')!);
  if (id === 'LT_2_ENT') return createLayerTapAction(2, findActionById('KC_ENT')!);
  return findActionById(id) ?? qmkCodeToAction(0x0001);
}

export function createLily58PreviewLayers(): UnifiedLayer[] {
  const names = ['DEFAULT', 'LOWER', 'RAISE', 'ADJUST'];
  return LILY58_LAYER_IDS.map((ids, index) => ({
    index,
    id: index,
    name: names[index] ?? `Layer ${index}`,
    bindings: ids.map(act),
    encoders: [],
  }));
}

export function createLily58PreviewCombos(mode: 'keycode' | 'position'): UnifiedCombo[] {
  return Array.from({ length: 8 }, (_, index) =>
    index === 0
      ? {
          index,
          mode,
          name: mode === 'position' ? 'Esc Combo' : undefined,
          triggers: [act('KC_J'), act('KC_K')],
          keyPositions: [31, 32],
          output: act('KC_ESC'),
          timeoutMs: 50,
          enabled: true,
        }
      : {
          index,
          mode,
          triggers: [],
          keyPositions: [],
          output: act('KC_NO'),
          timeoutMs: 50,
          enabled: false,
        },
  );
}

export function createLily58PreviewTapDances(): UnifiedTapDance[] {
  return Array.from({ length: 8 }, (_, index) => ({
    index,
    onTap: act('KC_NO'),
    onHold: act('KC_NO'),
    onDoubleTap: act('KC_NO'),
    onTapHold: act('KC_NO'),
    tappingTerm: 200,
  }));
}

export function createLily58PreviewMacros(): UnifiedMacro[] {
  return Array.from({ length: 16 }, (_, index) => ({
    index,
    name: `Macro ${index}`,
    steps: index === 0 ? [{ type: 'text', text: 'Lily58' }] : [],
  }));
}

export function createLily58PreviewKeyOverrides(): UnifiedKeyOverride[] {
  return Array.from({ length: 8 }, (_, index) => ({
    index,
    trigger: act('KC_NO'),
    replacement: act('KC_NO'),
    layers: 0xffff,
    triggerMods: 0,
    negativeModMask: 0,
    suppressedMods: 0,
    enabled: false,
  }));
}

export const LILY58_LAYOUT: KeyboardLayoutDef = {
  id: 'lily58',
  displayName: 'Lily58 Pro',
  shortName: 'Lily58',
  keyCount: 58,
  matrixRows: LILY58_MATRIX_ROWS,
  matrixCols: LILY58_MATRIX_COLS,
  ftvMatrixToPos: LILY58_FTV_MATRIX_TO_POS,
  posToMatrix: LILY58_POS_TO_MATRIX,
  keys: LILY58_KEYS,
  encoders: LILY58_ENCODERS,
  hasEncoders: false,
  guidedBoot: {
    lowerPos: 50,
    raisePos: 57,
    bootPos: 56,
  },
  createPreviewLayers: createLily58PreviewLayers,
  createPreviewCombos: createLily58PreviewCombos,
  createPreviewTapDances: createLily58PreviewTapDances,
  createPreviewMacros: createLily58PreviewMacros,
  createPreviewKeyOverrides: createLily58PreviewKeyOverrides,
};
