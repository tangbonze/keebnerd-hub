import type {
  UnifiedCombo,
  UnifiedKeyAction,
  UnifiedKeyOverride,
  UnifiedLayer,
  UnifiedMacro,
  UnifiedTapDance,
} from '../../services/protocol/types';
import { findActionById, qmkCodeToAction } from '../../services/protocol/KeycodeCatalog';
import type { KeyboardLayoutDef, PhysicalEncoderDef, PhysicalKeyDef } from './types';

/**
 * Exact 60-key Haili58 split layout from tangbonze/zmk-config-Haili58 (config/haili58.json),
 * paired with config/ft_vial/haili58/ft_vial_keyboard.h (5x12 matrix, 60 keys, 2 encoders).
 */
export const HAILI58_MATRIX_ROWS = 5;
export const HAILI58_MATRIX_COLS = 12;

export const HAILI58_FTV_MATRIX_TO_POS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
  12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
  24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35,
  36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47,
  48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59,
];

export const HAILI58_POS_TO_MATRIX: ReadonlyMap<number, { row: number; col: number }> = (() => {
  const m = new Map<number, { row: number; col: number }>();
  HAILI58_FTV_MATRIX_TO_POS.forEach((pos, idx) => {
    if (pos >= 0) {
      m.set(pos, {
        row: Math.floor(idx / HAILI58_MATRIX_COLS),
        col: idx % HAILI58_MATRIX_COLS,
      });
    }
  });
  return m;
})();

export const HAILI58_KEYS: readonly PhysicalKeyDef[] = [
  // Row 0 (pos 0..11)
  { pos: 0, label: 'ESC', row: 0, col: 0, x: 0, y: 0.5 },
  { pos: 1, label: '1', row: 0, col: 1, x: 1, y: 0.5 },
  { pos: 2, label: '2', row: 0, col: 2, x: 2, y: 0.12 },
  { pos: 3, label: '3', row: 0, col: 3, x: 3, y: 0 },
  { pos: 4, label: '4', row: 0, col: 4, x: 4, y: 0.37 },
  { pos: 5, label: '5', row: 0, col: 5, x: 5, y: 0.5 },
  { pos: 6, label: '6', row: 0, col: 6, x: 10.5, y: 0.5 },
  { pos: 7, label: '7', row: 0, col: 7, x: 11.5, y: 0.37 },
  { pos: 8, label: '8', row: 0, col: 8, x: 12.5, y: 0 },
  { pos: 9, label: '9', row: 0, col: 9, x: 13.5, y: 0.12 },
  { pos: 10, label: '0', row: 0, col: 10, x: 14.5, y: 0.5 },
  { pos: 11, label: 'BSPC', row: 0, col: 11, x: 15.5, y: 0.5 },

  // Row 1 (pos 12..23)
  { pos: 12, label: 'TAB', row: 1, col: 0, x: 0, y: 1.5 },
  { pos: 13, label: 'Q', row: 1, col: 1, x: 1, y: 1.5 },
  { pos: 14, label: 'W', row: 1, col: 2, x: 2, y: 1.12 },
  { pos: 15, label: 'E', row: 1, col: 3, x: 3, y: 1 },
  { pos: 16, label: 'R', row: 1, col: 4, x: 4, y: 1.37 },
  { pos: 17, label: 'T', row: 1, col: 5, x: 5, y: 1.5 },
  { pos: 18, label: 'Y', row: 1, col: 6, x: 10.5, y: 1.5 },
  { pos: 19, label: 'U', row: 1, col: 7, x: 11.5, y: 1.37 },
  { pos: 20, label: 'I', row: 1, col: 8, x: 12.5, y: 1 },
  { pos: 21, label: 'O', row: 1, col: 9, x: 13.5, y: 1.12 },
  { pos: 22, label: 'P', row: 1, col: 10, x: 14.5, y: 1.5 },
  { pos: 23, label: '[', row: 1, col: 11, x: 15.5, y: 1.5 },

  // Row 2 (pos 24..35)
  { pos: 24, label: 'CTRL', row: 2, col: 0, x: 0, y: 2.5 },
  { pos: 25, label: 'A', row: 2, col: 1, x: 1, y: 2.5 },
  { pos: 26, label: 'S', row: 2, col: 2, x: 2, y: 2.12 },
  { pos: 27, label: 'D', row: 2, col: 3, x: 3, y: 2 },
  { pos: 28, label: 'F', row: 2, col: 4, x: 4, y: 2.37 },
  { pos: 29, label: 'G', row: 2, col: 5, x: 5, y: 2.5 },
  { pos: 30, label: 'H', row: 2, col: 6, x: 10.5, y: 2.5 },
  { pos: 31, label: 'J', row: 2, col: 7, x: 11.5, y: 2.37 },
  { pos: 32, label: 'K', row: 2, col: 8, x: 12.5, y: 2 },
  { pos: 33, label: 'L', row: 2, col: 9, x: 13.5, y: 2.12 },
  { pos: 34, label: ';', row: 2, col: 10, x: 14.5, y: 2.5 },
  { pos: 35, label: "'", row: 2, col: 11, x: 15.5, y: 2.5 },

  // Row 3 (pos 36..47)
  { pos: 36, label: 'LSHFT', row: 3, col: 0, x: 0, y: 3.5 },
  { pos: 37, label: 'Z', row: 3, col: 1, x: 1, y: 3.5 },
  { pos: 38, label: 'X', row: 3, col: 2, x: 2, y: 3.12 },
  { pos: 39, label: 'C', row: 3, col: 3, x: 3, y: 3 },
  { pos: 40, label: 'V', row: 3, col: 4, x: 4, y: 3.37 },
  { pos: 41, label: 'B', row: 3, col: 5, x: 5, y: 3.5 },
  { pos: 42, label: 'N', row: 3, col: 6, x: 10.5, y: 3.5 },
  { pos: 43, label: 'M', row: 3, col: 7, x: 11.5, y: 3.37 },
  { pos: 44, label: ',', row: 3, col: 8, x: 12.5, y: 3 },
  { pos: 45, label: '.', row: 3, col: 9, x: 13.5, y: 3.12 },
  { pos: 46, label: '/', row: 3, col: 10, x: 14.5, y: 3.5 },
  { pos: 47, label: 'ENT', row: 3, col: 11, x: 15.5, y: 3.5 },

  // Row 4 thumb & inner keys (pos 48..59)
  { pos: 48, label: 'ALT', row: 4, col: 0, x: 4.25, y: 4.62 },
  { pos: 49, label: 'GUI', row: 4, col: 1, x: 5.25, y: 4.9 },
  { pos: 50, label: 'SPC', row: 4, col: 2, x: 6.25, y: 5 },
  { pos: 51, label: 'RALT', row: 4, col: 3, x: 6.5, y: 4 },
  { pos: 52, label: 'LWR', row: 4, col: 4, x: 6, y: 2.75 },
  { pos: 53, label: 'TRNS', row: 4, col: 5, x: 6, y: 1.5 },
  { pos: 54, label: 'TRNS', row: 4, col: 6, x: 9.5, y: 1.5 },
  { pos: 55, label: 'DEL', row: 4, col: 7, x: 9.5, y: 2.75 },
  { pos: 56, label: 'LWR', row: 4, col: 8, x: 9, y: 4 },
  { pos: 57, label: 'RSE', row: 4, col: 9, x: 9.25, y: 5 },
  { pos: 58, label: '-', row: 4, col: 10, x: 10.25, y: 4.9 },
  { pos: 59, label: '=', row: 4, col: 11, x: 11.25, y: 4.65 },
];

export const HAILI58_ENCODERS: readonly PhysicalEncoderDef[] = [
  { index: 0, label: 'Left Enc', x: 1.5, y: 4.7 },
  { index: 1, label: 'Right Enc', x: 13.8, y: 4.7 },
];

const DEFAULT_LAYER_IDS = [
  // Layer 0: Base (60 keys)
  [
    'KC_ESC', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_BSPC',
    'KC_TAB', 'KC_Q', 'KC_W', 'KC_E', 'KC_R', 'KC_T', 'KC_Y', 'KC_U', 'KC_I', 'KC_O', 'KC_P', 'KC_LBRC',
    'KC_LCTL', 'KC_A', 'KC_S', 'KC_D', 'KC_F', 'KC_G', 'KC_H', 'KC_J', 'KC_K', 'KC_L', 'KC_SCLN', 'KC_QUOT',
    'KC_LSFT', 'KC_Z', 'KC_X', 'KC_C', 'KC_V', 'KC_B', 'KC_N', 'KC_M', 'KC_COMM', 'KC_DOT', 'KC_SLSH', 'KC_ENT',
    'KC_LALT', 'KC_LGUI', 'KC_SPC', 'KC_RALT', 'MO_1', 'KC_TRNS', 'KC_TRNS', 'KC_DEL', 'MO_1', 'MO_2', 'KC_MINS', 'KC_EQL',
  ],
  // Layer 1: Lower
  [
    'KC_GRV', 'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_F9', 'KC_F10', 'KC_TRNS',
    'KC_TRNS', 'KC_F11', 'KC_F12', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_UP', 'KC_TRNS', 'KC_TRNS', 'KC_RBRC',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_LEFT', 'KC_DOWN', 'KC_RGHT', 'KC_TRNS', 'KC_DQUO',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
  ],
  // Layer 2: Raise
  [
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_INS', 'KC_HOME', 'KC_PGUP', 'KC_PGDN', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_END', 'KC_PSCR', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'ZMK_OUT_TOG', 'KC_TRNS', 'MO_3', 'KC_TRNS', 'KC_TRNS', 'MO_0', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
  ],
  // Layer 3: Adjust
  [
    'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_F9', 'KC_F10', 'KC_F11', 'KC_F12',
    'KC_BRIU', 'KC_TRNS', 'KC_MPRV', 'KC_MPLY', 'KC_MNXT', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_MUTE', 'KC_VOLD', 'KC_VOLU', 'KC_TRNS',
    'KC_BRID', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'ZMK_BT0', 'ZMK_BT1', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'ZMK_BT_CLR',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'QK_BOOT', 'ZMK_OUT_TOG', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'MO_0', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'QK_BOOT',
  ],
];

const LAYER_NAMES = ['Base', 'Lower', 'Raise', 'Adjust'];

export function createHaili58PreviewLayers(): UnifiedLayer[] {
  return DEFAULT_LAYER_IDS.map((ids, idx) => {
    const bindings: UnifiedKeyAction[] = ids.map(
      (id) => findActionById(id) ?? qmkCodeToAction(0x0001),
    );
    return {
      index: idx,
      id: idx,
      name: LAYER_NAMES[idx] ?? `Layer ${idx}`,
      bindings,
      encoders: [
        { cw: findActionById('KC_VOLU')!, ccw: findActionById('KC_VOLD')! },
        { cw: findActionById('KC_UP')!, ccw: findActionById('KC_DOWN')! },
      ],
    };
  });
}

export function createHaili58PreviewCombos(
  mode: 'keycode' | 'position' = 'keycode',
): UnifiedCombo[] {
  return Array.from({ length: 8 }, (_, index) => ({
    index,
    name: `Slot ${index}`,
    mode,
    triggers: [],
    keyPositions: [],
    output: findActionById('KC_NO')!,
    timeoutMs: 50,
    enabled: false,
  }));
}

export function createHaili58PreviewTapDances(): UnifiedTapDance[] {
  return Array.from({ length: 8 }, (_, index) => ({
    index,
    onTap: findActionById('KC_NO')!,
    onHold: findActionById('KC_NO')!,
    onDoubleTap: findActionById('KC_NO')!,
    onTapHold: findActionById('KC_NO')!,
    tappingTerm: 200,
  }));
}

export function createHaili58PreviewMacros(): UnifiedMacro[] {
  return Array.from({ length: 8 }, (_, index) => ({
    index,
    name: `Macro ${index}`,
    steps: index === 0 ? [{ type: 'text', text: 'Haili58' }] : [],
  }));
}

export function createHaili58PreviewKeyOverrides(): UnifiedKeyOverride[] {
  return Array.from({ length: 4 }, (_, index) => ({
    index,
    trigger: findActionById('KC_NO')!,
    replacement: findActionById('KC_NO')!,
    layers: 0xffff,
    triggerMods: 0,
    negativeModMask: 0,
    suppressedMods: 0,
    enabled: false,
  }));
}

export const HAILI58_LAYOUT: KeyboardLayoutDef = {
  id: 'haili58',
  displayName: 'Haili58',
  shortName: 'Haili58',
  keyCount: 60,
  matrixRows: HAILI58_MATRIX_ROWS,
  matrixCols: HAILI58_MATRIX_COLS,
  ftvMatrixToPos: HAILI58_FTV_MATRIX_TO_POS,
  posToMatrix: HAILI58_POS_TO_MATRIX,
  keys: HAILI58_KEYS,
  encoders: HAILI58_ENCODERS,
  hasEncoders: true,
  guidedBoot: {
    lowerPos: 56,
    raisePos: 57,
    bootPos: 59,
  },
  createPreviewLayers: createHaili58PreviewLayers,
  createPreviewCombos: createHaili58PreviewCombos,
  createPreviewTapDances: createHaili58PreviewTapDances,
  createPreviewMacros: createHaili58PreviewMacros,
  createPreviewKeyOverrides: createHaili58PreviewKeyOverrides,
};
