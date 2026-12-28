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
 * Exact 54-key Silakka54 layout from tangbonze/zmk-config-silakka54 (vial keyboard.json),
 * paired with ft_vial_keyboard.h matrix-to-position mapping (5x12 matrix, 54 keys).
 */
export const SILAKKA54_MATRIX_ROWS = 5;
export const SILAKKA54_MATRIX_COLS = 12;

export const SILAKKA54_FTV_MATRIX_TO_POS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 11, 10, 9, 8, 7, 6, 12, 13, 14, 15, 16, 17, 23, 22, 21, 20, 19, 18, 24, 25,
  26, 27, 28, 29, 35, 34, 33, 32, 31, 30, 36, 37, 38, 39, 40, 41, 47, 46, 45, 44, 43, 42, -1, -1,
  -1, 48, 49, 50, -1, -1, -1, 53, 52, 51,
];

export const SILAKKA54_POS_TO_MATRIX: ReadonlyMap<number, { row: number; col: number }> = (() => {
  const m = new Map<number, { row: number; col: number }>();
  SILAKKA54_FTV_MATRIX_TO_POS.forEach((pos, idx) => {
    if (pos >= 0) {
      m.set(pos, {
        row: Math.floor(idx / SILAKKA54_MATRIX_COLS),
        col: idx % SILAKKA54_MATRIX_COLS,
      });
    }
  });
  return m;
})();

export const SILAKKA54_KEYS: readonly PhysicalKeyDef[] = [
  // Row 0 (pos 0..11)
  { pos: 0, label: '`', row: 0, col: 0, x: 0, y: 0.25 },
  { pos: 1, label: '1', row: 0, col: 1, x: 1, y: 0.25 },
  { pos: 2, label: '2', row: 0, col: 2, x: 2, y: 0.12 },
  { pos: 3, label: '3', row: 0, col: 3, x: 3, y: 0 },
  { pos: 4, label: '4', row: 0, col: 4, x: 4, y: 0.13 },
  { pos: 5, label: '5', row: 0, col: 5, x: 5, y: 0.25 },
  { pos: 6, label: '6', row: 0, col: 11, x: 7.71, y: 0.25 },
  { pos: 7, label: '7', row: 0, col: 10, x: 8.71, y: 0.13 },
  { pos: 8, label: '8', row: 0, col: 9, x: 9.71, y: 0 },
  { pos: 9, label: '9', row: 0, col: 8, x: 10.71, y: 0.12 },
  { pos: 10, label: '0', row: 0, col: 7, x: 11.71, y: 0.25 },
  { pos: 11, label: 'ALT', row: 0, col: 6, x: 12.71, y: 0.25 },

  // Row 1 (pos 12..23)
  { pos: 12, label: 'ESC', row: 1, col: 0, x: 0, y: 1.25 },
  { pos: 13, label: 'Q', row: 1, col: 1, x: 1, y: 1.25 },
  { pos: 14, label: 'W', row: 1, col: 2, x: 2, y: 1.12 },
  { pos: 15, label: 'E', row: 1, col: 3, x: 3, y: 1 },
  { pos: 16, label: 'R', row: 1, col: 4, x: 4, y: 1.13 },
  { pos: 17, label: 'T', row: 1, col: 5, x: 5, y: 1.25 },
  { pos: 18, label: 'Y', row: 1, col: 11, x: 7.71, y: 1.25 },
  { pos: 19, label: 'U', row: 1, col: 10, x: 8.71, y: 1.13 },
  { pos: 20, label: 'I', row: 1, col: 9, x: 9.71, y: 1 },
  { pos: 21, label: 'O', row: 1, col: 8, x: 10.71, y: 1.12 },
  { pos: 22, label: 'P', row: 1, col: 7, x: 11.71, y: 1.25 },
  { pos: 23, label: 'BSPC', row: 1, col: 6, x: 12.71, y: 1.25 },

  // Row 2 (pos 24..35)
  { pos: 24, label: 'TAB', row: 2, col: 0, x: 0, y: 2.25 },
  { pos: 25, label: 'A', row: 2, col: 1, x: 1, y: 2.25 },
  { pos: 26, label: 'S', row: 2, col: 2, x: 2, y: 2.12 },
  { pos: 27, label: 'D', row: 2, col: 3, x: 3, y: 2 },
  { pos: 28, label: 'F', row: 2, col: 4, x: 4, y: 2.13 },
  { pos: 29, label: 'G', row: 2, col: 5, x: 5, y: 2.25 },
  { pos: 30, label: 'H', row: 2, col: 11, x: 7.71, y: 2.25 },
  { pos: 31, label: 'J', row: 2, col: 10, x: 8.71, y: 2.13 },
  { pos: 32, label: 'K', row: 2, col: 9, x: 9.71, y: 2 },
  { pos: 33, label: 'L', row: 2, col: 8, x: 10.71, y: 2.12 },
  { pos: 34, label: ';', row: 2, col: 7, x: 11.71, y: 2.25 },
  { pos: 35, label: "'", row: 2, col: 6, x: 12.71, y: 2.25 },

  // Row 3 (pos 36..47)
  { pos: 36, label: 'SHFT', row: 3, col: 0, x: 0, y: 3.25 },
  { pos: 37, label: 'Z', row: 3, col: 1, x: 1, y: 3.25 },
  { pos: 38, label: 'X', row: 3, col: 2, x: 2, y: 3.12 },
  { pos: 39, label: 'C', row: 3, col: 3, x: 3, y: 3 },
  { pos: 40, label: 'V', row: 3, col: 4, x: 4, y: 3.13 },
  { pos: 41, label: 'B', row: 3, col: 5, x: 5, y: 3.25 },
  { pos: 42, label: 'N', row: 3, col: 11, x: 7.71, y: 3.25 },
  { pos: 43, label: 'M', row: 3, col: 10, x: 8.71, y: 3.13 },
  { pos: 44, label: ',', row: 3, col: 9, x: 9.71, y: 3 },
  { pos: 45, label: '.', row: 3, col: 8, x: 10.71, y: 3.12 },
  { pos: 46, label: '/', row: 3, col: 7, x: 11.71, y: 3.25 },
  { pos: 47, label: 'SHFT', row: 3, col: 6, x: 12.71, y: 3.25 },

  // Row 4 thumb cluster (pos 48..53)
  { pos: 48, label: 'CTRL', row: 4, col: 3, x: 3.13, y: 4.12 },
  { pos: 49, label: 'LWR', row: 4, col: 4, x: 4.25, y: 4.27 },
  { pos: 50, label: 'ENT', row: 4, col: 5, x: 5.36, y: 4.6 },
  { pos: 51, label: 'SPC', row: 4, col: 11, x: 7.36, y: 4.6 },
  { pos: 52, label: 'RSE', row: 4, col: 10, x: 8.46, y: 4.27 },
  { pos: 53, label: 'GUI', row: 4, col: 9, x: 9.59, y: 4.12 },
];

export const SILAKKA54_ENCODERS: readonly PhysicalEncoderDef[] = [];

const SILAKKA54_LAYER_IDS = [
  // Layer 0: DEFAULT (54 keys)
  [
    'KC_GRV', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_LALT',
    'KC_ESC', 'KC_Q', 'KC_W', 'KC_E', 'KC_R', 'KC_T', 'KC_Y', 'KC_U', 'KC_I', 'KC_O', 'KC_P', 'KC_BSPC',
    'KC_TAB', 'KC_A', 'KC_S', 'KC_D', 'KC_F', 'KC_G', 'KC_H', 'KC_J', 'KC_K', 'KC_L', 'KC_SCLN', 'KC_QUOT',
    'KC_LSFT', 'KC_Z', 'KC_X', 'KC_C', 'KC_V', 'KC_B', 'KC_N', 'KC_M', 'KC_COMM', 'KC_DOT', 'KC_SLSH', 'KC_RSFT',
    'KC_LCTL', 'MO_1', 'KC_ENT', 'KC_SPC', 'LT_2_BSPC', 'KC_LGUI',
  ],
  // Layer 1: LOWER
  [
    'KC_TRNS', 'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_F9', 'KC_F10', 'KC_F11',
    'KC_GRV', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_F12',
    'KC_TRNS', 'KC_EXLM', 'KC_AT', 'KC_HASH', 'KC_DLR', 'KC_PERC', 'KC_CIRC', 'KC_AMPR', 'KC_ASTR', 'KC_LPRN', 'KC_RPRN', 'KC_PIPE',
    'KC_TRNS', 'KC_EQL', 'KC_MINS', 'KC_PLUS', 'KC_LCBR', 'KC_RCBR', 'KC_LBRC', 'KC_RBRC', 'KC_SCLN', 'KC_COLN', 'KC_BSLS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
  ],
  // Layer 2: RAISE
  [
    'ZMK_BT_CLR', 'ZMK_BT0', 'ZMK_BT1', 'ZMK_BT2', 'ZMK_BT3', 'ZMK_BT4', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_INS', 'KC_PSCR', 'KC_APP', 'KC_TRNS', 'KC_TRNS', 'KC_PGUP', 'KC_TRNS', 'KC_UP', 'KC_TRNS', 'KC_0', 'KC_TRNS',
    'KC_TRNS', 'KC_LALT', 'KC_LCTL', 'KC_LSFT', 'KC_TRNS', 'KC_CAPS', 'KC_PGDN', 'KC_LEFT', 'KC_DOWN', 'KC_RGHT', 'KC_DEL', 'KC_BSPC',
    'KC_TRNS', 'KC_UNDO', 'KC_CUT', 'KC_COPY', 'KC_PSTE', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
  ],
  // Layer 3: ADJUST
  [
    'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_F9', 'KC_F10', 'KC_F11', 'KC_F12',
    'KC_BRIU', 'KC_TRNS', 'KC_MPRV', 'KC_MPLY', 'KC_MNXT', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_MUTE', 'KC_VOLD', 'KC_VOLU', 'KC_TRNS',
    'KC_BRID', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'ZMK_BT0', 'ZMK_BT1', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'ZMK_BT_CLR',
    'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS',
    'QK_BOOT', 'ZMK_OUT_TOG', 'STUDIO_UNLOCK', 'MO_0', 'KC_TRNS', 'QK_BOOT',
  ],
];

function act(id: string): UnifiedKeyAction {
  if (id === 'LT_2_BSPC') {
    return createLayerTapAction(2, findActionById('KC_BSPC')!);
  }
  return findActionById(id) ?? qmkCodeToAction(0x0001);
}

export function createSilakka54PreviewLayers(): UnifiedLayer[] {
  const names = ['DEFAULT', 'LOWER', 'RAISE', 'ADJUST'];
  return SILAKKA54_LAYER_IDS.map((ids, index) => ({
    index,
    id: index,
    name: names[index] ?? `Layer ${index}`,
    bindings: ids.map(act),
    encoders: [],
  }));
}

export function createSilakka54PreviewCombos(mode: 'keycode' | 'position'): UnifiedCombo[] {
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

export function createSilakka54PreviewTapDances(): UnifiedTapDance[] {
  return Array.from({ length: 8 }, (_, index) => ({
    index,
    onTap: act('KC_NO'),
    onHold: act('KC_NO'),
    onDoubleTap: act('KC_NO'),
    onTapHold: act('KC_NO'),
    tappingTerm: 200,
  }));
}

export function createSilakka54PreviewMacros(): UnifiedMacro[] {
  return Array.from({ length: 16 }, (_, index) => ({
    index,
    name: `Macro ${index}`,
    steps: index === 0 ? [{ type: 'text', text: 'Silakka54' }] : [],
  }));
}

export function createSilakka54PreviewKeyOverrides(): UnifiedKeyOverride[] {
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

export const SILAKKA54_LAYOUT: KeyboardLayoutDef = {
  id: 'silakka54',
  displayName: 'Silakka54',
  shortName: 'Silakka54',
  keyCount: 54,
  matrixRows: SILAKKA54_MATRIX_ROWS,
  matrixCols: SILAKKA54_MATRIX_COLS,
  ftvMatrixToPos: SILAKKA54_FTV_MATRIX_TO_POS,
  posToMatrix: SILAKKA54_POS_TO_MATRIX,
  keys: SILAKKA54_KEYS,
  encoders: SILAKKA54_ENCODERS,
  hasEncoders: false,
  guidedBoot: {
    lowerPos: 49,
    raisePos: 52,
    bootPos: 53,
  },
  createPreviewLayers: createSilakka54PreviewLayers,
  createPreviewCombos: createSilakka54PreviewCombos,
  createPreviewTapDances: createSilakka54PreviewTapDances,
  createPreviewMacros: createSilakka54PreviewMacros,
  createPreviewKeyOverrides: createSilakka54PreviewKeyOverrides,
};
