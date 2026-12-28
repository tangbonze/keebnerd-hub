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

export type { PhysicalEncoderDef, PhysicalKeyDef };

/**
 * Exact 60-key Sofle layout from tangbonze/zmk-config-sofle (config/sofle.json),
 * paired with ft_vial_keyboard.h matrix-to-position mapping.
 */
export const SOFLE_MATRIX_ROWS = 10;
export const SOFLE_MATRIX_COLS = 6;

/**
 * Matrix (row * 6 + col) -> ZMK keymap position (0..59)
 * Source: tangbonze/zmk-config-sofle [zmk-vial] config/ft_vial/sofle_choc/ft_vial_keyboard.h
 */
export const SOFLE_FTV_MATRIX_TO_POS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 24, 25, 26, 27, 28, 29, 36, 37, 38, 39, 40, 41, 50,
  51, 52, 53, 54, 42, 11, 10, 9, 8, 7, 6, 23, 22, 21, 20, 19, 18, 35, 34, 33, 32, 31, 30, 49, 48,
  47, 46, 45, 44, 59, 58, 57, 56, 55, 43,
];

export const SOFLE_POS_TO_MATRIX: ReadonlyMap<number, { row: number; col: number }> = (() => {
  const m = new Map<number, { row: number; col: number }>();
  SOFLE_FTV_MATRIX_TO_POS.forEach((pos, idx) => {
    m.set(pos, {
      row: Math.floor(idx / SOFLE_MATRIX_COLS),
      col: idx % SOFLE_MATRIX_COLS,
    });
  });
  return m;
})();

export const SOFLE_KEYS: readonly PhysicalKeyDef[] = [
  // Row 0 (pos 0..11)
  { pos: 0, label: '`', row: 0, col: 0, x: 0, y: 0.37 },
  { pos: 1, label: '1', row: 0, col: 1, x: 1, y: 0.37 },
  { pos: 2, label: '2', row: 0, col: 2, x: 2, y: 0.12 },
  { pos: 3, label: '3', row: 0, col: 3, x: 3, y: 0 },
  { pos: 4, label: '4', row: 0, col: 4, x: 4, y: 0.12 },
  { pos: 5, label: '5', row: 0, col: 5, x: 5, y: 0.24 },
  { pos: 6, label: '6', row: 0, col: 6, x: 9, y: 0.24 },
  { pos: 7, label: '7', row: 0, col: 7, x: 10, y: 0.12 },
  { pos: 8, label: '8', row: 0, col: 8, x: 11, y: 0 },
  { pos: 9, label: '9', row: 0, col: 9, x: 12, y: 0.12 },
  { pos: 10, label: '0', row: 0, col: 10, x: 13, y: 0.37 },
  { pos: 11, label: 'BSPC', row: 0, col: 11, x: 14, y: 0.37 },

  // Row 1 (pos 12..23)
  { pos: 12, label: 'ESC', row: 1, col: 0, x: 0, y: 1.37 },
  { pos: 13, label: 'Q', row: 1, col: 1, x: 1, y: 1.37 },
  { pos: 14, label: 'W', row: 1, col: 2, x: 2, y: 1.12 },
  { pos: 15, label: 'E', row: 1, col: 3, x: 3, y: 1 },
  { pos: 16, label: 'R', row: 1, col: 4, x: 4, y: 1.12 },
  { pos: 17, label: 'T', row: 1, col: 5, x: 5, y: 1.24 },
  { pos: 18, label: 'Y', row: 1, col: 6, x: 9, y: 1.24 },
  { pos: 19, label: 'U', row: 1, col: 7, x: 10, y: 1.12 },
  { pos: 20, label: 'I', row: 1, col: 8, x: 11, y: 1 },
  { pos: 21, label: 'O', row: 1, col: 9, x: 12, y: 1.12 },
  { pos: 22, label: 'P', row: 1, col: 10, x: 13, y: 1.37 },
  { pos: 23, label: "'", row: 1, col: 11, x: 14, y: 1.37 },

  // Row 2 (pos 24..35)
  { pos: 24, label: 'TAB', row: 2, col: 0, x: 0, y: 2.37 },
  { pos: 25, label: 'A', row: 2, col: 1, x: 1, y: 2.37 },
  { pos: 26, label: 'S', row: 2, col: 2, x: 2, y: 2.12 },
  { pos: 27, label: 'D', row: 2, col: 3, x: 3, y: 2 },
  { pos: 28, label: 'F', row: 2, col: 4, x: 4, y: 2.12 },
  { pos: 29, label: 'G', row: 2, col: 5, x: 5, y: 2.24 },
  { pos: 30, label: 'H', row: 2, col: 6, x: 9, y: 2.24 },
  { pos: 31, label: 'J', row: 2, col: 7, x: 10, y: 2.12 },
  { pos: 32, label: 'K', row: 2, col: 8, x: 11, y: 2 },
  { pos: 33, label: 'L', row: 2, col: 9, x: 12, y: 2.12 },
  { pos: 34, label: ';', row: 2, col: 10, x: 13, y: 2.37 },
  { pos: 35, label: 'ENT', row: 2, col: 11, x: 14, y: 2.37 },

  // Row 3 (pos 36..49, including encoder push buttons at pos 42 & 43)
  { pos: 36, label: 'LSHFT', row: 3, col: 0, x: 0, y: 3.37 },
  { pos: 37, label: 'Z', row: 3, col: 1, x: 1, y: 3.37 },
  { pos: 38, label: 'X', row: 3, col: 2, x: 2, y: 3.12 },
  { pos: 39, label: 'C', row: 3, col: 3, x: 3, y: 3 },
  { pos: 40, label: 'V', row: 3, col: 4, x: 4, y: 3.12 },
  { pos: 41, label: 'B', row: 3, col: 5, x: 5, y: 3.24 },
  { pos: 42, label: 'MUTE', row: 3, col: 6, x: 6, y: 2.74, isEncoderPush: true },
  { pos: 43, label: 'PWR', row: 3, col: 7, x: 8, y: 2.74, isEncoderPush: true },
  { pos: 44, label: 'N', row: 3, col: 8, x: 9, y: 3.24 },
  { pos: 45, label: 'M', row: 3, col: 9, x: 10, y: 3.12 },
  { pos: 46, label: ',', row: 3, col: 10, x: 11, y: 3 },
  { pos: 47, label: '.', row: 3, col: 11, x: 12, y: 3.12 },
  { pos: 48, label: '/', row: 3, col: 12, x: 13, y: 3.37 },
  { pos: 49, label: 'RSHFT', row: 3, col: 13, x: 14, y: 3.37 },

  // Row 4 thumb cluster (pos 50..59)
  { pos: 50, label: 'GUI', row: 4, col: 0, x: 1.75, y: 4.37 },
  { pos: 51, label: 'ALT', row: 4, col: 1, x: 2.75, y: 4.12 },
  { pos: 52, label: 'CTRL', row: 4, col: 2, x: 3.75, y: 4.12 },
  { pos: 53, label: 'LWR', row: 4, col: 3, x: 4.9, y: 4.12, r: 12, rx: 4.9, ry: 4.12 },
  { pos: 54, label: 'ENT', row: 4, col: 4, x: 6, y: 4.24, r: 24, rx: 6, ry: 4.24 },
  { pos: 55, label: 'SPC', row: 4, col: 5, x: 8, y: 4.24, r: -24, rx: 9, ry: 4.24 },
  { pos: 56, label: 'RSE', row: 4, col: 6, x: 9.1, y: 4.12, r: -12, rx: 10.1, ry: 4.12 },
  { pos: 57, label: 'CTRL', row: 4, col: 7, x: 10.25, y: 4.12 },
  { pos: 58, label: 'ALT', row: 4, col: 8, x: 11.25, y: 4.12 },
  { pos: 59, label: 'GUI', row: 4, col: 9, x: 12.25, y: 4.37 },
];

export const SOFLE_ENCODERS: readonly PhysicalEncoderDef[] = [
  { index: 0, label: 'Left Enc', x: 6.0, y: 1.55 },
  { index: 1, label: 'Right Enc', x: 8.0, y: 1.55 },
];

const DEFAULT_LAYER_IDS = [
  // Layer 0: DEFAULT (60 keys)
  [
    'KC_GRV', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_BSPC',
    'KC_ESC', 'KC_Q', 'KC_W', 'KC_E', 'KC_R', 'KC_T', 'KC_Y', 'KC_U', 'KC_I', 'KC_O', 'KC_P', 'KC_QUOT',
    'KC_TAB', 'KC_A', 'KC_S', 'KC_D', 'KC_F', 'KC_G', 'KC_H', 'KC_J', 'KC_K', 'KC_L', 'KC_SCLN', 'KC_ENT',
    'KC_LSFT', 'KC_Z', 'KC_X', 'KC_C', 'KC_V', 'KC_B', 'KC_MUTE', 'KC_MPLY', 'KC_N', 'KC_M', 'KC_COMM', 'KC_DOT', 'KC_SLSH', 'KC_RSFT',
    'KC_LGUI', 'KC_LALT', 'KC_LCTL', 'MO_1', 'KC_ENT', 'KC_SPC', 'MO_2', 'KC_RCTL', 'KC_RALT', 'KC_RGUI',
  ],
  // Layer 1: LOWER
  [
    'KC_TRNS', 'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_F9', 'KC_F10', 'KC_F11',
    'KC_GRV', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_F12',
    'KC_TRNS', 'KC_EXLM', 'KC_AT', 'KC_HASH', 'KC_DLR', 'KC_PERC', 'KC_CIRC', 'KC_AMPR', 'KC_ASTR', 'KC_LPRN', 'KC_RPRN', 'KC_PIPE',
    'KC_TRNS', 'KC_EQL', 'KC_MINS', 'KC_PLUS', 'KC_LCBR', 'KC_RCBR', 'KC_TRNS', 'KC_TRNS', 'KC_LBRC', 'KC_RBRC', 'KC_SCLN', 'KC_COLN', 'KC_BSLS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'MO_3', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
  ],
  // Layer 2: RAISE
  [
    'KC_TRNS', 'ZMK_BT0', 'ZMK_BT1', 'ZMK_BT2', 'ZMK_BT3', 'ZMK_BT4', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_DEL',
    'KC_TRNS', 'KC_INS', 'KC_PSCR', 'KC_APP', 'KC_TRNS', 'KC_TRNS', 'KC_PGUP', 'KC_TRNS', 'KC_UP', 'KC_TRNS', 'KC_TRNS', 'KC_BSPC',
    'KC_TRNS', 'KC_LALT', 'KC_LCTL', 'KC_LSFT', 'KC_TRNS', 'KC_CAPS', 'KC_PGDN', 'KC_LEFT', 'KC_DOWN', 'KC_RGHT', 'KC_DEL', 'KC_BSPC',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_HOME', 'KC_END', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'MO_3', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
  ],
  // Layer 3: ADJUST
  [
    'ZMK_BT_CLR', 'ZMK_BT0', 'ZMK_BT1', 'ZMK_BT2', 'ZMK_BT3', 'ZMK_BT4', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'QK_BOOT',
    'ZMK_OUT_TOG', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_VOLD', 'KC_MUTE', 'KC_VOLU', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_MPRV', 'KC_MPLY', 'KC_MNXT', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'QK_BOOT', 'ZMK_OUT_TOG', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'MO_0', 'KC_TRNS', 'KC_TRNS', 'QK_BOOT',
  ],
];

const LAYER_NAMES = ['DEFAULT', 'LOWER', 'RAISE', 'ADJUST'];

export function createSoflePreviewLayers(): UnifiedLayer[] {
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
        { cw: findActionById('KC_PGDN')!, ccw: findActionById('KC_PGUP')! },
      ],
    };
  });
}

export function createSoflePreviewCombos(mode: 'keycode' | 'position' = 'keycode'): UnifiedCombo[] {
  const base: UnifiedCombo[] = [
    {
      index: 0,
      name: 'Esc Combo',
      mode,
      triggers: [findActionById('KC_J')!, findActionById('KC_K')!],
      keyPositions: [31, 32],
      output: findActionById('KC_ESC')!,
      enabled: true,
    },
    ...Array.from({ length: 7 }, (_, i) => ({
      index: i + 1,
      name: `Slot ${i + 1}`,
      mode,
      triggers: [],
      keyPositions: [],
      output: findActionById('KC_NO')!,
      enabled: false,
    })),
  ];
  return base;
}

export function createSoflePreviewTapDances(): UnifiedTapDance[] {
  return Array.from({ length: 8 }, (_, i) => ({
    index: i,
    onTap: i === 0 ? findActionById('KC_SCLN')! : findActionById('KC_NO')!,
    onHold: i === 0 ? findActionById('KC_LCTL')! : findActionById('KC_NO')!,
    onDoubleTap: findActionById('KC_NO')!,
    onTapHold: findActionById('KC_NO')!,
    tappingTerm: 200,
  }));
}

export function createSoflePreviewMacros(): UnifiedMacro[] {
  return Array.from({ length: 8 }, (_, i) => ({
    index: i,
    name: `Macro ${i}`,
    steps: i === 0 ? [{ type: 'text', text: 'KeebNERD' }] : [],
  }));
}

export function createSoflePreviewKeyOverrides(): UnifiedKeyOverride[] {
  return Array.from({ length: 4 }, (_, i) => ({
    index: i,
    trigger: findActionById('KC_NO')!,
    replacement: findActionById('KC_NO')!,
    layers: 0xffff,
    triggerMods: 0,
    negativeModMask: 0,
    suppressedMods: 0,
    enabled: false,
  }));
}

export const SOFLE_LAYOUT: KeyboardLayoutDef = {
  id: 'sofle',
  displayName: 'Sofle Wireless',
  shortName: 'Sofle',
  keyCount: 60,
  matrixRows: SOFLE_MATRIX_ROWS,
  matrixCols: SOFLE_MATRIX_COLS,
  ftvMatrixToPos: SOFLE_FTV_MATRIX_TO_POS,
  posToMatrix: SOFLE_POS_TO_MATRIX,
  keys: SOFLE_KEYS,
  encoders: SOFLE_ENCODERS,
  hasEncoders: true,
  guidedBoot: {
    lowerPos: 53,
    raisePos: 56,
    bootPos: 59,
  },
  createPreviewLayers: createSoflePreviewLayers,
  createPreviewCombos: createSoflePreviewCombos,
  createPreviewTapDances: createSoflePreviewTapDances,
  createPreviewMacros: createSoflePreviewMacros,
  createPreviewKeyOverrides: createSoflePreviewKeyOverrides,
};
