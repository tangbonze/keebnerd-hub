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
 * Exact 42-key Corne (crkbd) layout from tangbonze/zmk-config-corne (config/corne.json),
 * paired with ft_vial_keyboard.h matrix-to-position mapping (8x6 matrix, 42 physical keys).
 */
export const CORNE_MATRIX_ROWS = 8;
export const CORNE_MATRIX_COLS = 6;

/**
 * Matrix (row * 6 + col) -> ZMK keymap position (0..41), -1 for unused matrix slots.
 * Source: tangbonze/zmk-config-corne [zmk-vial] config/ft_vial/corne_ft/ft_vial_keyboard.h
 */
export const CORNE_FTV_MATRIX_TO_POS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 24, 25, 26, 27, 28, 29, -1, -1, -1, 36, 37, 38, 11,
  10, 9, 8, 7, 6, 23, 22, 21, 20, 19, 18, 35, 34, 33, 32, 31, 30, -1, -1, -1, 41, 40, 39,
];

export const CORNE_POS_TO_MATRIX: ReadonlyMap<number, { row: number; col: number }> = (() => {
  const m = new Map<number, { row: number; col: number }>();
  CORNE_FTV_MATRIX_TO_POS.forEach((pos, idx) => {
    if (pos >= 0) {
      m.set(pos, {
        row: Math.floor(idx / CORNE_MATRIX_COLS),
        col: idx % CORNE_MATRIX_COLS,
      });
    }
  });
  return m;
})();

export const CORNE_KEYS: readonly PhysicalKeyDef[] = [
  // Row 0 (pos 0..11)
  { pos: 0, label: 'TAB', row: 0, col: 0, x: 0, y: 0.37 },
  { pos: 1, label: 'Q', row: 0, col: 1, x: 1, y: 0.37 },
  { pos: 2, label: 'W', row: 0, col: 2, x: 2, y: 0.12 },
  { pos: 3, label: 'E', row: 0, col: 3, x: 3, y: 0 },
  { pos: 4, label: 'R', row: 0, col: 4, x: 4, y: 0.12 },
  { pos: 5, label: 'T', row: 0, col: 5, x: 5, y: 0.24 },
  { pos: 6, label: 'Y', row: 0, col: 6, x: 8.5, y: 0.24 },
  { pos: 7, label: 'U', row: 0, col: 7, x: 9.5, y: 0.12 },
  { pos: 8, label: 'I', row: 0, col: 8, x: 10.5, y: 0 },
  { pos: 9, label: 'O', row: 0, col: 9, x: 11.5, y: 0.12 },
  { pos: 10, label: 'P', row: 0, col: 10, x: 12.5, y: 0.37 },
  { pos: 11, label: 'BSPC', row: 0, col: 11, x: 13.5, y: 0.37 },

  // Row 1 (pos 12..23)
  { pos: 12, label: 'CTRL', row: 1, col: 0, x: 0, y: 1.37 },
  { pos: 13, label: 'A', row: 1, col: 1, x: 1, y: 1.37 },
  { pos: 14, label: 'S', row: 1, col: 2, x: 2, y: 1.12 },
  { pos: 15, label: 'D', row: 1, col: 3, x: 3, y: 1 },
  { pos: 16, label: 'F', row: 1, col: 4, x: 4, y: 1.12 },
  { pos: 17, label: 'G', row: 1, col: 5, x: 5, y: 1.24 },
  { pos: 18, label: 'H', row: 1, col: 6, x: 8.5, y: 1.24 },
  { pos: 19, label: 'J', row: 1, col: 7, x: 9.5, y: 1.12 },
  { pos: 20, label: 'K', row: 1, col: 8, x: 10.5, y: 1 },
  { pos: 21, label: 'L', row: 1, col: 9, x: 11.5, y: 1.12 },
  { pos: 22, label: ';', row: 1, col: 10, x: 12.5, y: 1.37 },
  { pos: 23, label: "'", row: 1, col: 11, x: 13.5, y: 1.37 },

  // Row 2 (pos 24..35)
  { pos: 24, label: 'SHFT', row: 2, col: 0, x: 0, y: 2.37 },
  { pos: 25, label: 'Z', row: 2, col: 1, x: 1, y: 2.37 },
  { pos: 26, label: 'X', row: 2, col: 2, x: 2, y: 2.12 },
  { pos: 27, label: 'C', row: 2, col: 3, x: 3, y: 2 },
  { pos: 28, label: 'V', row: 2, col: 4, x: 4, y: 2.12 },
  { pos: 29, label: 'B', row: 2, col: 5, x: 5, y: 2.24 },
  { pos: 30, label: 'N', row: 2, col: 6, x: 8.5, y: 2.24 },
  { pos: 31, label: 'M', row: 2, col: 7, x: 9.5, y: 2.12 },
  { pos: 32, label: ',', row: 2, col: 8, x: 10.5, y: 2 },
  { pos: 33, label: '.', row: 2, col: 9, x: 11.5, y: 2.12 },
  { pos: 34, label: '/', row: 2, col: 10, x: 12.5, y: 2.37 },
  { pos: 35, label: 'SHFT', row: 2, col: 11, x: 13.5, y: 2.37 },

  // Row 3 thumb cluster (pos 36..41)
  { pos: 36, label: 'GUI', row: 3, col: 0, x: 3.6, y: 3.15 },
  { pos: 37, label: 'LWR', row: 3, col: 1, x: 4.7, y: 3.22, r: 12, rx: 4.7, ry: 3.22 },
  { pos: 38, label: 'SPC', row: 3, col: 2, x: 5.8, y: 3.38, r: 24, rx: 5.8, ry: 3.38 },
  { pos: 39, label: 'ENT', row: 3, col: 3, x: 7.7, y: 3.38, r: -24, rx: 8.7, ry: 3.38 },
  { pos: 40, label: 'RSE', row: 3, col: 4, x: 8.8, y: 3.22, r: -12, rx: 9.8, ry: 3.22 },
  { pos: 41, label: 'ALT', row: 3, col: 5, x: 9.9, y: 3.15 },
];

export const CORNE_ENCODERS: readonly PhysicalEncoderDef[] = [];

const CORNE_DEFAULT_LAYER_IDS = [
  // Layer 0: DEFAULT (42 keys)
  [
    'KC_TAB', 'KC_Q', 'KC_W', 'KC_E', 'KC_R', 'KC_T', 'KC_Y', 'KC_U', 'KC_I', 'KC_O', 'KC_P', 'KC_BSPC',
    'KC_LCTL', 'KC_A', 'KC_S', 'KC_D', 'KC_F', 'KC_G', 'KC_H', 'KC_J', 'KC_K', 'KC_L', 'KC_SCLN', 'KC_QUOT',
    'KC_LSFT', 'KC_Z', 'KC_X', 'KC_C', 'KC_V', 'KC_B', 'KC_N', 'KC_M', 'KC_COMM', 'KC_DOT', 'KC_SLSH', 'KC_RSFT',
    'KC_LGUI', 'MO_1', 'KC_SPC', 'KC_ENT', 'LT_2_BSPC', 'KC_RALT',
  ],
  // Layer 1: LOWER
  [
    'KC_ESC', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_TRNS',
    'KC_CAPS', 'KC_LEFT', 'KC_DOWN', 'KC_UP', 'KC_RGHT', 'KC_NO', 'KC_NO', 'KC_VOLD', 'KC_MUTE', 'KC_VOLU', 'KC_TRNS', 'KC_TRNS',
    'KC_LSFT', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'MO_0',
  ],
  // Layer 2: RAISE
  [
    'KC_TRNS', 'KC_EXLM', 'KC_AT', 'KC_HASH', 'KC_DLR', 'KC_PERC', 'KC_CIRC', 'KC_AMPR', 'KC_ASTR', 'KC_LPRN', 'KC_RPRN', 'KC_DEL',
    'KC_TRNS', 'KC_TRNS', 'ZMK_BT0', 'ZMK_BT1', 'ZMK_BT2', 'KC_TRNS', 'KC_MINS', 'KC_EQL', 'KC_LBRC', 'KC_RBRC', 'KC_BSLS', 'KC_GRV',
    'KC_TRNS', 'ZMK_OUT_TOG', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_UNDS', 'KC_PLUS', 'KC_LCBR', 'KC_RCBR', 'KC_PIPE', 'KC_TILD',
    'STUDIO_UNLOCK', 'MO_3', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'MO_0',
  ],
  // Layer 3: ADJUST (includes symmetric right-half QK_BOOT)
  [
    'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_F9', 'KC_F10', 'KC_F11', 'KC_F12',
    'KC_BRIU', 'KC_TRNS', 'KC_MPRV', 'KC_MPLY', 'KC_MNXT', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_MUTE', 'KC_VOLD', 'KC_VOLU', 'KC_TRNS',
    'KC_BRID', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'ZMK_BT0', 'ZMK_BT1', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'ZMK_BT_CLR',
    'QK_BOOT', 'ZMK_OUT_TOG', 'STUDIO_UNLOCK', 'MO_0', 'KC_TRNS', 'QK_BOOT',
  ],
];

function act(id: string): UnifiedKeyAction {
  if (id === 'LT_2_BSPC') {
    return createLayerTapAction(2, findActionById('KC_BSPC')!);
  }
  return findActionById(id) ?? qmkCodeToAction(0x0001);
}

export function createCornePreviewLayers(): UnifiedLayer[] {
  const names = ['DEFAULT', 'LOWER', 'RAISE', 'ADJUST'];
  return CORNE_DEFAULT_LAYER_IDS.map((ids, index) => ({
    index,
    id: index,
    name: names[index] ?? `Layer ${index}`,
    bindings: ids.map(act),
    encoders: [],
  }));
}

export function createCornePreviewCombos(mode: 'keycode' | 'position'): UnifiedCombo[] {
  return Array.from({ length: 8 }, (_, index) => {
    if (index === 0) {
      return {
        index,
        mode,
        name: mode === 'position' ? 'Esc Combo' : undefined,
        triggers: [act('KC_Q'), act('KC_W')],
        keyPositions: [1, 2],
        output: act('KC_ESC'),
        timeoutMs: 50,
        enabled: true,
      };
    }
    return {
      index,
      mode,
      triggers: [],
      keyPositions: [],
      output: act('KC_NO'),
      timeoutMs: 50,
      enabled: false,
    };
  });
}

export function createCornePreviewTapDances(): UnifiedTapDance[] {
  return Array.from({ length: 8 }, (_, index) => {
    if (index === 0) {
      return {
        index,
        onTap: act('KC_LSFT'),
        onHold: act('KC_LCTL'),
        onDoubleTap: act('KC_CAPS'),
        onTapHold: act('KC_NO'),
        tappingTerm: 200,
      };
    }
    return {
      index,
      onTap: act('KC_NO'),
      onHold: act('KC_NO'),
      onDoubleTap: act('KC_NO'),
      onTapHold: act('KC_NO'),
      tappingTerm: 200,
    };
  });
}

export function createCornePreviewMacros(): UnifiedMacro[] {
  return Array.from({ length: 16 }, (_, index) => {
    if (index === 0) {
      return {
        index,
        name: 'Git Status',
        steps: [
          { type: 'text', text: 'git status' },
          { type: 'tap', action: act('KC_ENT') },
        ],
      };
    }
    return { index, name: `Macro ${index}`, steps: [] };
  });
}

export function createCornePreviewKeyOverrides(): UnifiedKeyOverride[] {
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

export const CORNE_LAYOUT: KeyboardLayoutDef = {
  id: 'corne',
  displayName: 'Corne (crkbd)',
  shortName: 'Corne',
  keyCount: 42,
  matrixRows: CORNE_MATRIX_ROWS,
  matrixCols: CORNE_MATRIX_COLS,
  ftvMatrixToPos: CORNE_FTV_MATRIX_TO_POS,
  posToMatrix: CORNE_POS_TO_MATRIX,
  keys: CORNE_KEYS,
  encoders: CORNE_ENCODERS,
  hasEncoders: false,
  guidedBoot: {
    lowerPos: 37,
    raisePos: 40,
    bootPos: 41,
  },
  createPreviewLayers: createCornePreviewLayers,
  createPreviewCombos: createCornePreviewCombos,
  createPreviewTapDances: createCornePreviewTapDances,
  createPreviewMacros: createCornePreviewMacros,
  createPreviewKeyOverrides: createCornePreviewKeyOverrides,
};
