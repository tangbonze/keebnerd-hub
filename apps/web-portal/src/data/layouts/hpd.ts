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
 * Exact 61-key HPD layout from tangbonze/zmk-config-hpd (config/HPD.json),
 * paired with ft_vial_keyboard.h matrix-to-position mapping (6x12 matrix, 61 keys).
 */
export const HPD_MATRIX_ROWS = 6;
export const HPD_MATRIX_COLS = 12;

export const HPD_FTV_MATRIX_TO_POS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
  12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
  24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35,
  36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47,
  48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59,
  60, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
];

export const HPD_POS_TO_MATRIX: ReadonlyMap<number, { row: number; col: number }> = (() => {
  const m = new Map<number, { row: number; col: number }>();
  HPD_FTV_MATRIX_TO_POS.forEach((pos, idx) => {
    if (pos >= 0) {
      m.set(pos, {
        row: Math.floor(idx / HPD_MATRIX_COLS),
        col: idx % HPD_MATRIX_COLS,
      });
    }
  });
  return m;
})();

export const HPD_KEYS: readonly PhysicalKeyDef[] = [
  { pos: 0, label: 'ESC', row: 0, col: 0, x: 0, y: 0.5 },
  { pos: 1, label: '1', row: 0, col: 1, x: 1, y: 0.5 },
  { pos: 2, label: '2', row: 0, col: 2, x: 2, y: 0.25 },
  { pos: 3, label: '3', row: 0, col: 3, x: 3, y: 0 },
  { pos: 4, label: '4', row: 0, col: 4, x: 4, y: 0.25 },
  { pos: 5, label: '5', row: 0, col: 5, x: 5, y: 0.25 },
  { pos: 6, label: '6', row: 0, col: 6, x: 11.25, y: 0.25 },
  { pos: 7, label: '7', row: 0, col: 7, x: 12.25, y: 0.25 },
  { pos: 8, label: '8', row: 0, col: 8, x: 13.25, y: 0 },
  { pos: 9, label: '9', row: 0, col: 9, x: 14.25, y: 0.25 },
  { pos: 10, label: '0', row: 0, col: 10, x: 15.25, y: 0.5 },
  { pos: 11, label: 'BACKSPACE', row: 0, col: 11, x: 16.25, y: 0.5 },
  { pos: 12, label: 'TAB', row: 1, col: 0, x: 0, y: 1.5 },
  { pos: 13, label: 'Q', row: 1, col: 1, x: 1, y: 1.5 },
  { pos: 14, label: 'W', row: 1, col: 2, x: 2, y: 1.25 },
  { pos: 15, label: 'E', row: 1, col: 3, x: 3, y: 1 },
  { pos: 16, label: 'R', row: 1, col: 4, x: 4, y: 1.25 },
  { pos: 17, label: 'T', row: 1, col: 5, x: 5, y: 1.25 },
  { pos: 18, label: 'Y', row: 1, col: 6, x: 11.25, y: 1.25 },
  { pos: 19, label: 'U', row: 1, col: 7, x: 12.25, y: 1.25 },
  { pos: 20, label: 'I', row: 1, col: 8, x: 13.25, y: 1 },
  { pos: 21, label: 'O', row: 1, col: 9, x: 14.25, y: 1.25 },
  { pos: 22, label: 'P', row: 1, col: 10, x: 15.25, y: 1.5 },
  { pos: 23, label: '|', row: 1, col: 11, x: 16.25, y: 1.5 },
  { pos: 24, label: 'CAPS', row: 2, col: 0, x: 0, y: 2.5 },
  { pos: 25, label: 'A', row: 2, col: 1, x: 1, y: 2.5 },
  { pos: 26, label: 'S', row: 2, col: 2, x: 2, y: 2.25 },
  { pos: 27, label: 'D', row: 2, col: 3, x: 3, y: 2 },
  { pos: 28, label: 'F', row: 2, col: 4, x: 4, y: 2.25 },
  { pos: 29, label: 'G', row: 2, col: 5, x: 5, y: 2.25 },
  { pos: 30, label: 'H', row: 2, col: 6, x: 11.25, y: 2.25 },
  { pos: 31, label: 'J', row: 2, col: 7, x: 12.25, y: 2.25 },
  { pos: 32, label: 'K', row: 2, col: 8, x: 13.25, y: 2 },
  { pos: 33, label: 'L', row: 2, col: 9, x: 14.25, y: 2.25 },
  { pos: 34, label: ';', row: 2, col: 10, x: 15.25, y: 2.5 },
  { pos: 35, label: 'ENTER', row: 2, col: 11, x: 16.25, y: 2.5 },
  { pos: 36, label: 'SHIFT', row: 3, col: 0, x: 0, y: 3.5 },
  { pos: 37, label: 'Z', row: 3, col: 1, x: 1, y: 3.5 },
  { pos: 38, label: 'X', row: 3, col: 2, x: 2, y: 3.25 },
  { pos: 39, label: 'C', row: 3, col: 3, x: 3, y: 3 },
  { pos: 40, label: 'V', row: 3, col: 4, x: 4, y: 3.25 },
  { pos: 41, label: 'B', row: 3, col: 5, x: 5, y: 3.25 },
  { pos: 42, label: 'N', row: 3, col: 6, x: 11.25, y: 3.25 },
  { pos: 43, label: 'M', row: 3, col: 7, x: 12.25, y: 3.25 },
  { pos: 44, label: ',', row: 3, col: 8, x: 13.25, y: 3 },
  { pos: 45, label: '.', row: 3, col: 9, x: 14.25, y: 3.25 },
  { pos: 46, label: '/', row: 3, col: 10, x: 15.25, y: 3.5 },
  { pos: 47, label: 'SHIFT', row: 3, col: 11, x: 16.25, y: 3.5 },
  { pos: 48, label: 'SPACE', row: 4, col: 0, x: 6.25, y: 5, r: 15, rx: 6.25, ry: 5 },
  { pos: 49, label: '`', row: 4, col: 1, x: 7.25, y: 5.25, r: 15, rx: 7.25, ry: 5.25 },
  { pos: 50, label: 'CTRL', row: 4, col: 2, x: 2, y: 4.25 },
  { pos: 51, label: 'GUI', row: 4, col: 3, x: 3, y: 4 },
  { pos: 52, label: 'FN', row: 4, col: 4, x: 4.25, y: 4.5, r: 15, rx: 4.25, ry: 4.5 },
  { pos: 53, label: 'ALT', row: 4, col: 5, x: 5.25, y: 4.75, r: 15, rx: 5.25, ry: 4.75 },
  { pos: 54, label: '-', row: 4, col: 6, x: 11, y: 4.75, r: -15, rx: 11, ry: 4.75 },
  { pos: 55, label: '=', row: 4, col: 7, x: 12, y: 4.5, r: -15, rx: 12, ry: 4.5 },
  { pos: 56, label: '[', row: 4, col: 8, x: 13.25, y: 4 },
  { pos: 57, label: ']', row: 4, col: 9, x: 14.25, y: 4.25 },
  { pos: 58, label: 'DEL', row: 4, col: 10, x: 9, y: 5.25, r: -15, rx: 9, ry: 5.25 },
  { pos: 59, label: 'SPACE', row: 4, col: 11, x: 10, y: 5, r: -15, rx: 10, ry: 5 },
  { pos: 60, label: 'ENTER', row: 5, col: 0, x: 6.25, y: 3.25, isEncoderPush: true },
];

export const HPD_ENCODERS: readonly PhysicalEncoderDef[] = [
  { index: 0, label: 'L-Enc', x: 7.5, y: 3.25 },
];

const HPD_LAYER_IDS: readonly (readonly string[])[] = [
  ['KC_ESC', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_BSPC', 'KC_TAB', 'KC_Q', 'KC_W', 'KC_E', 'KC_R', 'KC_T', 'KC_Y', 'KC_U', 'KC_I', 'KC_O', 'KC_P', 'KC_BSLS', 'KC_CAPS', 'KC_A', 'KC_S', 'KC_D', 'KC_F', 'KC_G', 'KC_H', 'KC_J', 'KC_K', 'KC_L', 'KC_SCLN', 'KC_QUOT', 'KC_LSFT', 'KC_Z', 'KC_X', 'KC_C', 'KC_V', 'KC_B', 'KC_N', 'KC_M', 'KC_COMM', 'KC_DOT', 'KC_SLSH', 'KC_RSFT', 'LT(1,KC_SPC)', 'MO(5)', 'KC_LCTL', 'KC_LALT', 'KC_LGUI', 'MO(6)', 'KC_BSPC', 'KC_DEL', 'KC_LBRC', 'KC_RBRC', 'MO(4)', 'LT(2,KC_ENT)', 'KC_MUTE'],
  ['KC_TRNS', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_LEFT', 'KC_DOWN', 'KC_UP', 'KC_RGHT', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS'],
  ['KC_TRNS', 'KC_EXLM', 'KC_AT', 'KC_HASH', 'KC_DLR', 'KC_PERC', 'KC_CIRC', 'KC_AMPR', 'KC_ASTR', 'KC_LPRN', 'KC_RPRN', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_MINS', 'KC_EQL', 'KC_LBRC', 'KC_RBRC', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'MO(3)', 'KC_TRNS'],
  ['KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_F1', 'KC_F2', 'KC_F3', 'KC_F4', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_F5', 'KC_F6', 'KC_F7', 'KC_F8', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_F9', 'KC_F10', 'KC_F11', 'KC_F12', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS'],
  ['KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_LEFT', 'KC_DOWN', 'KC_UP', 'KC_RGHT', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS'],
  ['KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS'],
  ['KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS', 'KC_TRNS'],
];

function act(id: string): UnifiedKeyAction {
  const ltMatch = id.match(/^LT\((\d+),(.+)\)$/);
  if (ltMatch) {
    return createLayerTapAction(Number(ltMatch[1]), findActionById(ltMatch[2])!);
  }
  return findActionById(id) ?? qmkCodeToAction(0x0001);
}

export function createHpdPreviewLayers(): UnifiedLayer[] {
  const names = ['QWRT', 'NUM', 'SYM', 'FUN', 'MOUSE', 'SCROLL', 'SNIPE'];
  return HPD_LAYER_IDS.map((ids, index) => ({
    index,
    id: index,
    name: names[index] ?? `Layer ${index}`,
    bindings: ids.map(act),
    encoders: [
      {
        index: 0,
        ccw: index === 0 ? act('KC_VOLD') : act('KC_TRNS'),
        cw: index === 0 ? act('KC_VOLU') : act('KC_TRNS'),
      },
    ],
  }));
}

export function createHpdPreviewCombos(mode: 'keycode' | 'position'): UnifiedCombo[] {
  return Array.from({ length: 8 }, (_, index) => ({
    index,
    mode,
    triggers: [],
    keyPositions: [],
    output: act('KC_NO'),
    timeoutMs: 50,
    enabled: false,
  }));
}

export function createHpdPreviewTapDances(): UnifiedTapDance[] {
  return Array.from({ length: 8 }, (_, index) => ({
    index,
    onTap: act('KC_NO'),
    onHold: act('KC_NO'),
    onDoubleTap: act('KC_NO'),
    onTapHold: act('KC_NO'),
    tappingTerm: 200,
  }));
}

export function createHpdPreviewMacros(): UnifiedMacro[] {
  return Array.from({ length: 16 }, (_, index) => ({
    index,
    name: `Macro ${index}`,
    steps: index === 0 ? [{ type: 'text', text: 'HPD' }] : [],
  }));
}

export function createHpdPreviewKeyOverrides(): UnifiedKeyOverride[] {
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

export const HPD_LAYOUT: KeyboardLayoutDef = {
  id: 'hpd',
  displayName: 'HPD (Trackball)',
  shortName: 'HPD',
  keyCount: 61,
  matrixRows: HPD_MATRIX_ROWS,
  matrixCols: HPD_MATRIX_COLS,
  ftvMatrixToPos: HPD_FTV_MATRIX_TO_POS,
  posToMatrix: HPD_POS_TO_MATRIX,
  keys: HPD_KEYS,
  encoders: HPD_ENCODERS,
  hasEncoders: true,
  guidedBoot: {
    lowerPos: 48,
    raisePos: 59,
    bootPos: 60,
  },
  createPreviewLayers: createHpdPreviewLayers,
  createPreviewCombos: createHpdPreviewCombos,
  createPreviewTapDances: createHpdPreviewTapDances,
  createPreviewMacros: createHpdPreviewMacros,
  createPreviewKeyOverrides: createHpdPreviewKeyOverrides,
};
