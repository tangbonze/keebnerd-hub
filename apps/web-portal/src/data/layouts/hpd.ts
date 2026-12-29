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
 * Exact 61-key HPD split trackball layout from tangbonze/zmk-config-hpd (config/HPD.json),
 * paired with config/ft_vial/hpd/ft_vial_keyboard.h (6x12 matrix, 61 keys, 1 encoder).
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
  { pos: 0, label: "ESC", row: 0, col: 0, x: 0, y: 0.5 },
  { pos: 1, label: "1", row: 0, col: 1, x: 1, y: 0.5 },
  { pos: 2, label: "2", row: 0, col: 2, x: 2, y: 0.25 },
  { pos: 3, label: "3", row: 0, col: 3, x: 3, y: 0 },
  { pos: 4, label: "4", row: 0, col: 4, x: 4, y: 0.25 },
  { pos: 5, label: "5", row: 0, col: 5, x: 5, y: 0.25 },
  { pos: 6, label: "6", row: 0, col: 6, x: 11.25, y: 0.25 },
  { pos: 7, label: "7", row: 0, col: 7, x: 12.25, y: 0.25 },
  { pos: 8, label: "8", row: 0, col: 8, x: 13.25, y: 0 },
  { pos: 9, label: "9", row: 0, col: 9, x: 14.25, y: 0.25 },
  { pos: 10, label: "0", row: 0, col: 10, x: 15.25, y: 0.5 },
  { pos: 11, label: "BACKSPACE", row: 0, col: 11, x: 16.25, y: 0.5 },
  { pos: 12, label: "TAB", row: 1, col: 0, x: 0, y: 1.5 },
  { pos: 13, label: "Q", row: 1, col: 1, x: 1, y: 1.5 },
  { pos: 14, label: "W", row: 1, col: 2, x: 2, y: 1.25 },
  { pos: 15, label: "E", row: 1, col: 3, x: 3, y: 1 },
  { pos: 16, label: "R", row: 1, col: 4, x: 4, y: 1.25 },
  { pos: 17, label: "T", row: 1, col: 5, x: 5, y: 1.25 },
  { pos: 18, label: "Y", row: 1, col: 6, x: 11.25, y: 1.25 },
  { pos: 19, label: "U", row: 1, col: 7, x: 12.25, y: 1.25 },
  { pos: 20, label: "I", row: 1, col: 8, x: 13.25, y: 1 },
  { pos: 21, label: "O", row: 1, col: 9, x: 14.25, y: 1.25 },
  { pos: 22, label: "P", row: 1, col: 10, x: 15.25, y: 1.5 },
  { pos: 23, label: "|", row: 1, col: 11, x: 16.25, y: 1.5 },
  { pos: 24, label: "CAPS", row: 2, col: 0, x: 0, y: 2.5 },
  { pos: 25, label: "A", row: 2, col: 1, x: 1, y: 2.5 },
  { pos: 26, label: "S", row: 2, col: 2, x: 2, y: 2.25 },
  { pos: 27, label: "D", row: 2, col: 3, x: 3, y: 2 },
  { pos: 28, label: "F", row: 2, col: 4, x: 4, y: 2.25 },
  { pos: 29, label: "G", row: 2, col: 5, x: 5, y: 2.25 },
  { pos: 30, label: "H", row: 2, col: 6, x: 11.25, y: 2.25 },
  { pos: 31, label: "J", row: 2, col: 7, x: 12.25, y: 2.25 },
  { pos: 32, label: "K", row: 2, col: 8, x: 13.25, y: 2 },
  { pos: 33, label: "L", row: 2, col: 9, x: 14.25, y: 2.25 },
  { pos: 34, label: ";", row: 2, col: 10, x: 15.25, y: 2.5 },
  { pos: 35, label: "ENTER", row: 2, col: 11, x: 16.25, y: 2.5 },
  { pos: 36, label: "SHIFT", row: 3, col: 0, x: 0, y: 3.5 },
  { pos: 37, label: "Z", row: 3, col: 1, x: 1, y: 3.5 },
  { pos: 38, label: "X", row: 3, col: 2, x: 2, y: 3.25 },
  { pos: 39, label: "C", row: 3, col: 3, x: 3, y: 3 },
  { pos: 40, label: "V", row: 3, col: 4, x: 4, y: 3.25 },
  { pos: 41, label: "B", row: 3, col: 5, x: 5, y: 3.25 },
  { pos: 42, label: "N", row: 3, col: 6, x: 11.25, y: 3.25 },
  { pos: 43, label: "M", row: 3, col: 7, x: 12.25, y: 3.25 },
  { pos: 44, label: ",", row: 3, col: 8, x: 13.25, y: 3 },
  { pos: 45, label: ".", row: 3, col: 9, x: 14.25, y: 3.25 },
  { pos: 46, label: "/", row: 3, col: 10, x: 15.25, y: 3.5 },
  { pos: 47, label: "SHIFT", row: 3, col: 11, x: 16.25, y: 3.5 },
  { pos: 48, label: "SPACE", row: 4, col: 0, x: 6.25, y: 5, r: 15, rx: 6.25, ry: 5 },
  { pos: 49, label: "`", row: 4, col: 1, x: 7.25, y: 5.25, r: 15, rx: 7.25, ry: 5.25 },
  { pos: 50, label: "CTRL", row: 4, col: 2, x: 2, y: 4.25 },
  { pos: 51, label: "GUI", row: 4, col: 3, x: 3, y: 4 },
  { pos: 52, label: "FN", row: 4, col: 4, x: 4.25, y: 4.5, r: 15, rx: 4.25, ry: 4.5 },
  { pos: 53, label: "ALT", row: 4, col: 5, x: 5.25, y: 4.75, r: 15, rx: 5.25, ry: 4.75 },
  { pos: 54, label: "-", row: 4, col: 6, x: 11, y: 4.75, r: -15, rx: 11, ry: 4.75 },
  { pos: 55, label: "=", row: 4, col: 7, x: 12, y: 4.5, r: -15, rx: 12, ry: 4.5 },
  { pos: 56, label: "[", row: 4, col: 8, x: 13.25, y: 4 },
  { pos: 57, label: "]", row: 4, col: 9, x: 14.25, y: 4.25 },
  { pos: 58, label: "DEL", row: 4, col: 10, x: 9, y: 5.25, r: -15, rx: 9, ry: 5.25 },
  { pos: 59, label: "SPACE", row: 4, col: 11, x: 10, y: 5, r: -15, rx: 10, ry: 5 },
  { pos: 60, label: "ENTER", row: 5, col: 0, x: 6.25, y: 3.25, isEncoderPush: true },
];

export const HPD_ENCODERS: readonly PhysicalEncoderDef[] = [
  { index: 0, label: 'ENC', x: 6.25, y: 2.25 },
];

const act = (id: string): UnifiedKeyAction => findActionById(id) ?? qmkCodeToAction(0);
const trns = (): UnifiedKeyAction => act('KC_TRNS');

function fillLayer(entries: Record<number, UnifiedKeyAction>): UnifiedKeyAction[] {
  const arr = Array.from({ length: 61 }, trns);
  for (const [idx, action] of Object.entries(entries)) {
    arr[Number(idx)] = action;
  }
  return arr;
}

const HPD_LAYER_0_IDS: readonly string[] = [
  'KC_ESC', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5', 'KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_BSPC',
  'KC_TAB', 'KC_Q', 'KC_W', 'KC_E', 'KC_R', 'KC_T', 'KC_Y', 'KC_U', 'KC_I', 'KC_O', 'KC_P', 'KC_BSLS',
  'KC_CAPS', 'KC_A', 'KC_S', 'KC_D', 'KC_F', 'KC_G', 'KC_H', 'KC_J', 'KC_K', 'KC_L', 'KC_SCLN', 'KC_QUOT',
  'KC_LSFT', 'KC_Z', 'KC_X', 'KC_C', 'KC_V', 'KC_B', 'KC_N', 'KC_M', 'KC_COMM', 'KC_DOT', 'KC_SLSH', 'KC_RSFT',
  'LT_1_SPC', 'MO_5', 'KC_LCTL', 'KC_LALT', 'KC_LGUI', 'MO_6', 'KC_BSPC', 'KC_DEL', 'KC_LBRC', 'KC_RBRC', 'MO_4', 'LT_2_ENT',
  'KC_MUTE',
];

function resolvePreviewId(id: string): UnifiedKeyAction {
  if (id === 'LT_1_SPC') return createLayerTapAction(1, act('KC_SPC'));
  if (id === 'LT_2_ENT') return createLayerTapAction(2, act('KC_ENT'));
  return act(id);
}

export function createHpdPreviewLayers(): UnifiedLayer[] {
  return [
    {
      index: 0,
      id: 0,
      name: 'QWRT',
      bindings: HPD_LAYER_0_IDS.map(resolvePreviewId),
      encoders: [{ cw: act('KC_VOLU'), ccw: act('KC_VOLD') }],
    },
    {
      index: 1,
      id: 1,
      name: 'NUM',
      bindings: fillLayer({
        1: act('KC_1'), 2: act('KC_2'), 3: act('KC_3'), 4: act('KC_4'), 5: act('KC_5'),
        6: act('KC_6'), 7: act('KC_7'), 8: act('KC_8'), 9: act('KC_9'), 10: act('KC_0'),
        25: act('KC_LEFT'), 26: act('KC_DOWN'), 27: act('KC_UP'), 28: act('KC_RGHT'),
      }),
      encoders: [{ cw: act('KC_WH_D'), ccw: act('KC_WH_U') }],
    },
    {
      index: 2,
      id: 2,
      name: 'SYM',
      bindings: fillLayer({
        1: act('KC_EXLM'), 2: act('KC_AT'), 3: act('KC_HASH'), 4: act('KC_DLR'), 5: act('KC_PERC'),
        6: act('KC_CIRC'), 7: act('KC_AMPR'), 8: act('KC_ASTR'), 9: act('KC_LPRN'), 10: act('KC_RPRN'),
        25: act('ZMK_BT_CLR'), 26: act('ZMK_BT1'), 27: act('ZMK_BT2'), 28: act('ZMK_BT3'),
        30: act('KC_MINS'), 31: act('KC_EQL'), 32: act('KC_LBRC'), 33: act('KC_RBRC'),
        42: act('KC_UNDS'), 43: act('KC_PLUS'),
        48: act('MO_3'), 59: act('MO_3'),
      }),
      encoders: [{ cw: trns(), ccw: trns() }],
    },
    {
      index: 3,
      id: 3,
      name: 'FUN',
      bindings: fillLayer({
        13: act('KC_F1'), 14: act('KC_F2'), 15: act('KC_F3'), 16: act('KC_F4'),
        25: act('KC_F5'), 26: act('KC_F6'), 27: act('KC_F7'), 28: act('KC_F8'),
        37: act('KC_F9'), 38: act('KC_F10'), 39: act('KC_F11'), 40: act('KC_F12'),
        50: act('QK_BOOT'), 56: act('QK_BOOT'),
      }),
      encoders: [{ cw: trns(), ccw: trns() }],
    },
    {
      index: 4,
      id: 4,
      name: 'MOUSE',
      bindings: fillLayer({
        25: act('KC_LEFT'), 26: act('KC_DOWN'), 27: act('KC_UP'), 28: act('KC_RGHT'),
        54: act('KC_BTN3'), 58: act('KC_BTN1'), 59: act('KC_BTN2'),
      }),
      encoders: [{ cw: trns(), ccw: trns() }],
    },
    {
      index: 5,
      id: 5,
      name: 'SCROLL',
      bindings: fillLayer({}),
      encoders: [{ cw: trns(), ccw: trns() }],
    },
    {
      index: 6,
      id: 6,
      name: 'SNIPE',
      bindings: fillLayer({}),
      encoders: [{ cw: trns(), ccw: trns() }],
    },
  ];
}

export function createHpdPreviewCombos(mode: 'keycode' | 'position'): UnifiedCombo[] {
  return [
    {
      index: 0,
      name: 'Esc',
      mode,
      triggers: [act('KC_Q'), act('KC_W')],
      keyPositions: [13, 14],
      output: act('KC_ESC'),
      enabled: true,
      timeoutMs: 50,
    },
  ];
}

export function createHpdPreviewTapDances(): UnifiedTapDance[] {
  return [];
}

export function createHpdPreviewMacros(): UnifiedMacro[] {
  return [];
}

export function createHpdPreviewKeyOverrides(): UnifiedKeyOverride[] {
  return [];
}

export const HPD_LAYOUT: KeyboardLayoutDef = {
  id: 'hpd',
  displayName: 'HPD (nRF52840)',
  shortName: 'HPD',
  keyCount: 61,
  matrixRows: HPD_MATRIX_ROWS,
  matrixCols: HPD_MATRIX_COLS,
  ftvMatrixToPos: HPD_FTV_MATRIX_TO_POS,
  posToMatrix: HPD_POS_TO_MATRIX,
  keys: HPD_KEYS,
  encoders: HPD_ENCODERS,
  hasEncoders: true,
  guidedBoot: { lowerPos: 59, raisePos: 48, bootPos: 50 },
  createPreviewLayers: createHpdPreviewLayers,
  createPreviewCombos: createHpdPreviewCombos,
  createPreviewTapDances: createHpdPreviewTapDances,
  createPreviewMacros: createHpdPreviewMacros,
  createPreviewKeyOverrides: createHpdPreviewKeyOverrides,
};
