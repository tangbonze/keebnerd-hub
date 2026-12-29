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
} from '../../services/protocol/KeycodeCatalog';
import type {
  KeyboardLayoutDef,
  KeyboardModelId,
  PhysicalKeyDef,
  VariantLayoutOverride,
} from './types';

export type KeyballTrackballLayout = 'rb' | 'lb' | 'db' | 'nb';

interface RawKeyTuple {
  row: number;
  col: number;
  x: number;
  y: number;
  label: string;
  keyId: string;
}

function buildMatrixMaps(
  tuples: readonly RawKeyTuple[],
  rows: number,
  cols: number,
): {
  ftvMatrixToPos: number[];
  posToMatrix: Map<number, { row: number; col: number }>;
  keys: PhysicalKeyDef[];
} {
  const ftvMatrixToPos = new Array<number>(rows * cols).fill(-1);
  const posToMatrix = new Map<number, { row: number; col: number }>();
  const keys: PhysicalKeyDef[] = tuples.map((t, pos) => {
    ftvMatrixToPos[t.row * cols + t.col] = pos;
    posToMatrix.set(pos, { row: t.row, col: t.col });
    return {
      pos,
      label: t.label,
      row: t.row,
      col: t.col,
      x: t.x,
      y: t.y,
    };
  });
  return { ftvMatrixToPos, posToMatrix, keys };
}

function act(id: string): UnifiedKeyAction {
  return findActionById(id) ?? findActionById('KC_NO')!;
}

function createKeyballPreviewLayers(
  tuples: readonly RawKeyTuple[],
  model: 'keyball39' | 'keyball44' | 'keyball61',
  layout: KeyballTrackballLayout,
): UnifiedLayer[] {
  const n = tuples.length;
  const trns = () => act('KC_TRNS');
  const layer0 = tuples.map((t) => act(t.keyId));

  const layer1 = tuples.map((t) => {
    const r = t.row;
    const c = t.col;
    if (model === 'keyball39') {
      const nums = ['KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5'];
      const numsR: Record<number, string> = { 10: 'KC_6', 9: 'KC_7', 8: 'KC_8', 7: 'KC_9', 6: 'KC_0' };
      const navs = ['KC_LEFT', 'KC_DOWN', 'KC_UP', 'KC_RGHT'];
      if (r === 0 && c < 5) return act(nums[c]);
      if (r === 0 && numsR[c]) return act(numsR[c]);
      if (r === 1 && c < 4) return act(navs[c]);
    } else if (model === 'keyball44') {
      const nums: Record<number, string> = { 1: 'KC_1', 2: 'KC_2', 3: 'KC_3', 4: 'KC_4', 5: 'KC_5', 11: 'KC_6', 10: 'KC_7', 9: 'KC_8', 8: 'KC_9', 7: 'KC_0' };
      const navs: Record<number, string> = { 1: 'KC_LEFT', 2: 'KC_DOWN', 3: 'KC_UP', 4: 'KC_RGHT' };
      if (r === 0 && nums[c]) return act(nums[c]);
      if (r === 1 && navs[c]) return act(navs[c]);
    } else {
      const navs = ['KC_LEFT', 'KC_DOWN', 'KC_UP', 'KC_RGHT'];
      if (r === 2 && c >= 1 && c <= 4) return act(navs[c - 1]);
    }
    return trns();
  });

  const layer2 = tuples.map((t) => {
    const r = t.row;
    const c = t.col;
    const syms: Record<string, string> =
      model === 'keyball39'
        ? {
            '0,0': 'KC_EXLM', '0,1': 'KC_AT', '0,2': 'KC_HASH', '0,3': 'KC_DLR', '0,4': 'KC_PERC',
            '0,10': 'KC_CIRC', '0,9': 'KC_AMPR', '0,8': 'KC_ASTR', '0,7': 'KC_LPRN', '0,6': 'KC_RPRN',
            '1,0': 'ZMK_BT_CLR', '1,1': 'ZMK_BT0', '1,2': 'ZMK_BT1', '1,3': 'ZMK_BT2',
            '1,10': 'KC_MINS', '1,9': 'KC_EQL', '1,8': 'KC_LBRC', '1,7': 'KC_RBRC', '1,6': 'KC_QUOT',
            '2,10': 'KC_UNDS', '2,9': 'KC_PLUS', '2,6': 'KC_BSLS',
          }
        : model === 'keyball44'
          ? {
              '0,1': 'KC_EXLM', '0,2': 'KC_AT', '0,3': 'KC_HASH', '0,4': 'KC_DLR', '0,5': 'KC_PERC',
              '0,11': 'KC_CIRC', '0,10': 'KC_AMPR', '0,9': 'KC_ASTR', '0,8': 'KC_LPRN', '0,7': 'KC_RPRN',
              '1,1': 'ZMK_BT_CLR', '1,2': 'ZMK_BT0', '1,3': 'ZMK_BT1', '1,4': 'ZMK_BT2',
              '1,11': 'KC_MINS', '1,10': 'KC_EQL', '1,9': 'KC_LBRC', '1,8': 'KC_RBRC', '1,7': 'KC_QUOT',
              '2,11': 'KC_UNDS', '2,10': 'KC_PLUS', '2,7': 'KC_BSLS',
            }
          : {
              '0,1': 'KC_EXLM', '0,2': 'KC_AT', '0,3': 'KC_HASH', '0,4': 'KC_DLR', '0,5': 'KC_PERC',
              '2,1': 'ZMK_BT_CLR', '2,2': 'ZMK_BT0', '2,3': 'ZMK_BT1', '2,4': 'ZMK_BT2',
            };
    const key = syms[`${r},${c}`];
    return key ? act(key) : trns();
  });

  const layer3 = Array.from({ length: n }, (_, i) => {
    if (i === 0 || i === n - 1) return act('QK_BOOT');
    if (i >= 1 && i <= 4) return act(`KC_F${i}`);
    return trns();
  });

  const layer4 = tuples.map((t) => {
    if (model !== 'keyball61' && t.row === 1) {
      if (t.col === (model === 'keyball39' ? 9 : 10)) return act('KC_BTN1');
      if (t.col === (model === 'keyball39' ? 8 : 9)) return act('KC_BTN3');
      if (t.col === (model === 'keyball39' ? 7 : 8)) return act('KC_BTN2');
    }
    return trns();
  });

  const layer5 = Array.from({ length: n }, trns);
  const layer6 = Array.from({ length: n }, trns);

  const rawLayers = [
    { name: 'DEFAULT', bindings: layer0 },
    { name: 'NUM', bindings: layer1 },
    { name: 'SYM', bindings: layer2 },
    { name: 'FUN', bindings: layer3 },
    { name: 'MOUSE', bindings: layer4 },
    { name: 'SCROLL', bindings: layer5 },
    { name: 'SNIPE', bindings: layer6 },
  ];
  void layout;

  return rawLayers.map((l, index) => ({
    index,
    id: index,
    name: l.name,
    bindings: l.bindings,
    encoders: [],
  }));
}

function createKeyballCombos(mode: 'keycode' | 'position'): UnifiedCombo[] {
  return [
    {
      index: 0,
      name: 'Esc Combo',
      mode,
      triggers: [act('KC_J'), act('KC_K')],
      keyPositions: [16, 17],
      output: act('KC_ESC'),
      enabled: true,
    },
    ...Array.from({ length: 7 }, (_, i) => ({
      index: i + 1,
      name: `Slot ${i + 1}`,
      mode,
      triggers: [],
      keyPositions: [],
      output: act('KC_NO'),
      enabled: false,
    })),
  ];
}

function createKeyballTapDances(): UnifiedTapDance[] {
  return Array.from({ length: 8 }, (_, i) => ({
    index: i,
    onTap: i === 0 ? act('KC_SCLN') : act('KC_NO'),
    onHold: i === 0 ? act('KC_LCTL') : act('KC_NO'),
    onDoubleTap: act('KC_NO'),
    onTapHold: act('KC_NO'),
    tappingTerm: 200,
  }));
}

function createKeyballMacros(): UnifiedMacro[] {
  return Array.from({ length: 8 }, (_, i) => ({
    index: i,
    name: `Macro ${i}`,
    steps: i === 0 ? [{ type: 'text', text: 'KeebNERD' }] : [],
  }));
}

function createKeyballKeyOverrides(): UnifiedKeyOverride[] {
  return Array.from({ length: 4 }, (_, i) => ({
    index: i,
    trigger: act('KC_NO'),
    replacement: act('KC_NO'),
    layers: 0xffff,
    triggerMods: 0,
    negativeModMask: 0,
    suppressedMods: 0,
    enabled: false,
  }));
}

// ---------------------------------------------------------------------------
// Keyball39 (4x12 matrix, 4 layouts: rb 39 / lb 39 / db 36 / nb 42)
// ---------------------------------------------------------------------------
const K39_UPPER: RawKeyTuple[] = [
  { row: 0, col: 0, x: 0, y: 0.38, label: 'Q', keyId: 'KC_Q' },
  { row: 0, col: 1, x: 1, y: 0.13, label: 'W', keyId: 'KC_W' },
  { row: 0, col: 2, x: 2, y: 0, label: 'E', keyId: 'KC_E' },
  { row: 0, col: 3, x: 3, y: 0.13, label: 'R', keyId: 'KC_R' },
  { row: 0, col: 4, x: 4, y: 0.25, label: 'T', keyId: 'KC_T' },
  { row: 0, col: 10, x: 8.5, y: 0.25, label: 'Y', keyId: 'KC_Y' },
  { row: 0, col: 9, x: 9.5, y: 0.13, label: 'U', keyId: 'KC_U' },
  { row: 0, col: 8, x: 10.5, y: 0, label: 'I', keyId: 'KC_I' },
  { row: 0, col: 7, x: 11.5, y: 0.13, label: 'O', keyId: 'KC_O' },
  { row: 0, col: 6, x: 12.5, y: 0.38, label: 'P', keyId: 'KC_P' },

  { row: 1, col: 0, x: 0, y: 1.38, label: 'A', keyId: 'KC_A' },
  { row: 1, col: 1, x: 1, y: 1.13, label: 'S', keyId: 'KC_S' },
  { row: 1, col: 2, x: 2, y: 1, label: 'D', keyId: 'KC_D' },
  { row: 1, col: 3, x: 3, y: 1.13, label: 'F', keyId: 'KC_F' },
  { row: 1, col: 4, x: 4, y: 1.25, label: 'G', keyId: 'KC_G' },
  { row: 1, col: 10, x: 8.5, y: 1.25, label: 'H', keyId: 'KC_H' },
  { row: 1, col: 9, x: 9.5, y: 1.13, label: 'J', keyId: 'KC_J' },
  { row: 1, col: 8, x: 10.5, y: 1, label: 'K', keyId: 'KC_K' },
  { row: 1, col: 7, x: 11.5, y: 1.13, label: 'L', keyId: 'KC_L' },
  { row: 1, col: 6, x: 12.5, y: 1.38, label: ';', keyId: 'KC_SCLN' },

  { row: 2, col: 0, x: 0, y: 2.38, label: 'Z', keyId: 'KC_Z' },
  { row: 2, col: 1, x: 1, y: 2.13, label: 'X', keyId: 'KC_X' },
  { row: 2, col: 2, x: 2, y: 2, label: 'C', keyId: 'KC_C' },
  { row: 2, col: 3, x: 3, y: 2.13, label: 'V', keyId: 'KC_V' },
  { row: 2, col: 4, x: 4, y: 2.25, label: 'B', keyId: 'KC_B' },
  { row: 2, col: 10, x: 8.5, y: 2.25, label: 'N', keyId: 'KC_N' },
  { row: 2, col: 9, x: 9.5, y: 2.13, label: 'M', keyId: 'KC_M' },
  { row: 2, col: 8, x: 10.5, y: 2, label: ',', keyId: 'KC_COMM' },
  { row: 2, col: 7, x: 11.5, y: 2.13, label: '.', keyId: 'KC_DOT' },
  { row: 2, col: 6, x: 12.5, y: 2.38, label: '/', keyId: 'KC_SLSH' },
];

const K39_TH_L_FULL: RawKeyTuple[] = [
  { row: 3, col: 0, x: 0, y: 3.38, label: 'CTRL', keyId: 'KC_LCTL' },
  { row: 3, col: 1, x: 1, y: 3.13, label: 'GUI', keyId: 'KC_LGUI' },
  { row: 3, col: 2, x: 2, y: 3, label: 'ALT', keyId: 'KC_LALT' },
  { row: 3, col: 3, x: 3.25, y: 3.5, label: 'ESC', keyId: 'KC_ESC' },
  { row: 3, col: 4, x: 4.25, y: 3.5, label: 'SPC', keyId: 'KC_SPC' },
  { row: 3, col: 5, x: 5.25, y: 3.5, label: 'TAB', keyId: 'KC_TAB' },
];
const K39_TH_L_BALL: RawKeyTuple[] = [K39_TH_L_FULL[0], K39_TH_L_FULL[4], K39_TH_L_FULL[5]];

const K39_TH_R_FULL: RawKeyTuple[] = [
  { row: 3, col: 11, x: 7.25, y: 3.5, label: 'ENT', keyId: 'KC_ENT' },
  { row: 3, col: 10, x: 8.25, y: 3.5, label: 'BSPC', keyId: 'KC_BSPC' },
  { row: 3, col: 9, x: 9.25, y: 3.5, label: 'ALT', keyId: 'KC_RALT' },
  { row: 3, col: 8, x: 10.5, y: 3, label: 'GUI', keyId: 'KC_RGUI' },
  { row: 3, col: 7, x: 11.5, y: 3.13, label: 'MO(1)', keyId: 'MO_1' },
  { row: 3, col: 6, x: 12.5, y: 3.38, label: 'SHFT', keyId: 'KC_RSFT' },
];
const K39_TH_R_BALL: RawKeyTuple[] = [K39_TH_R_FULL[0], K39_TH_R_FULL[1], K39_TH_R_FULL[5]];

// ---------------------------------------------------------------------------
// Keyball44 (4x12 matrix, 4 layouts: rb 44 / lb 44 / db 42 / nb 46)
// ---------------------------------------------------------------------------
const K44_UPPER: RawKeyTuple[] = [
  { row: 0, col: 0, x: 0, y: 0.5, label: 'ESC', keyId: 'KC_ESC' },
  { row: 0, col: 1, x: 1, y: 0.5, label: 'Q', keyId: 'KC_Q' },
  { row: 0, col: 2, x: 2, y: 0.25, label: 'W', keyId: 'KC_W' },
  { row: 0, col: 3, x: 3, y: 0, label: 'E', keyId: 'KC_E' },
  { row: 0, col: 4, x: 4, y: 0.2, label: 'R', keyId: 'KC_R' },
  { row: 0, col: 5, x: 5, y: 0.4, label: 'T', keyId: 'KC_T' },
  { row: 0, col: 11, x: 9, y: 0.4, label: 'Y', keyId: 'KC_Y' },
  { row: 0, col: 10, x: 10, y: 0.2, label: 'U', keyId: 'KC_U' },
  { row: 0, col: 9, x: 11, y: 0, label: 'I', keyId: 'KC_I' },
  { row: 0, col: 8, x: 12, y: 0.25, label: 'O', keyId: 'KC_O' },
  { row: 0, col: 7, x: 13, y: 0.5, label: 'P', keyId: 'KC_P' },
  { row: 0, col: 6, x: 14, y: 0.5, label: 'BSPC', keyId: 'KC_BSPC' },

  { row: 1, col: 0, x: 0, y: 1.5, label: 'CTRL', keyId: 'KC_LCTL' },
  { row: 1, col: 1, x: 1, y: 1.5, label: 'A', keyId: 'KC_A' },
  { row: 1, col: 2, x: 2, y: 1.25, label: 'S', keyId: 'KC_S' },
  { row: 1, col: 3, x: 3, y: 1, label: 'D', keyId: 'KC_D' },
  { row: 1, col: 4, x: 4, y: 1.2, label: 'F', keyId: 'KC_F' },
  { row: 1, col: 5, x: 5, y: 1.4, label: 'G', keyId: 'KC_G' },
  { row: 1, col: 11, x: 9, y: 1.4, label: 'H', keyId: 'KC_H' },
  { row: 1, col: 10, x: 10, y: 1.2, label: 'J', keyId: 'KC_J' },
  { row: 1, col: 9, x: 11, y: 1, label: 'K', keyId: 'KC_K' },
  { row: 1, col: 8, x: 12, y: 1.25, label: 'L', keyId: 'KC_L' },
  { row: 1, col: 7, x: 13, y: 1.5, label: ';', keyId: 'KC_SCLN' },
  { row: 1, col: 6, x: 14, y: 1.5, label: "'", keyId: 'KC_QUOT' },

  { row: 2, col: 0, x: 0, y: 2.5, label: 'SHFT', keyId: 'KC_LSFT' },
  { row: 2, col: 1, x: 1, y: 2.5, label: 'Z', keyId: 'KC_Z' },
  { row: 2, col: 2, x: 2, y: 2.25, label: 'X', keyId: 'KC_X' },
  { row: 2, col: 3, x: 3, y: 2, label: 'C', keyId: 'KC_C' },
  { row: 2, col: 4, x: 4, y: 2.2, label: 'V', keyId: 'KC_V' },
  { row: 2, col: 5, x: 5, y: 2.4, label: 'B', keyId: 'KC_B' },
  { row: 2, col: 11, x: 9, y: 2.4, label: 'N', keyId: 'KC_N' },
  { row: 2, col: 10, x: 10, y: 2.2, label: 'M', keyId: 'KC_M' },
  { row: 2, col: 9, x: 11, y: 2, label: ',', keyId: 'KC_COMM' },
  { row: 2, col: 8, x: 12, y: 2.25, label: '.', keyId: 'KC_DOT' },
  { row: 2, col: 7, x: 13, y: 2.5, label: '/', keyId: 'KC_SLSH' },
  { row: 2, col: 6, x: 14, y: 2.5, label: 'SHFT', keyId: 'KC_RSFT' },
];

const K44_TH_L_FULL: RawKeyTuple[] = [
  { row: 3, col: 1, x: 2, y: 3.25, label: 'GUI', keyId: 'KC_LGUI' },
  { row: 3, col: 2, x: 3, y: 3, label: 'ALT', keyId: 'KC_LALT' },
  { row: 3, col: 3, x: 4.25, y: 3.5, label: 'ESC', keyId: 'KC_ESC' },
  { row: 3, col: 4, x: 5.25, y: 3.5, label: 'SPC', keyId: 'KC_SPC' },
  { row: 3, col: 5, x: 6.25, y: 3.5, label: 'TAB', keyId: 'KC_TAB' },
];
const K44_TH_L_BALL: RawKeyTuple[] = [K44_TH_L_FULL[0], K44_TH_L_FULL[3], K44_TH_L_FULL[4]];

const K44_TH_R_FULL: RawKeyTuple[] = [
  { row: 3, col: 11, x: 8.5, y: 3.5, label: 'ENT', keyId: 'KC_ENT' },
  { row: 3, col: 10, x: 9.5, y: 3.5, label: 'BSPC', keyId: 'KC_BSPC' },
  { row: 3, col: 9, x: 10.5, y: 3.5, label: 'MO(1)', keyId: 'MO_1' },
  { row: 3, col: 8, x: 11.75, y: 3, label: 'ALT', keyId: 'KC_RALT' },
  { row: 3, col: 7, x: 12.75, y: 3.25, label: 'DEL', keyId: 'KC_DEL' },
];
const K44_TH_R_BALL: RawKeyTuple[] = [
  K44_TH_R_FULL[0],
  K44_TH_R_FULL[1],
  { row: 3, col: 7, x: 14, y: 3.5, label: 'DEL', keyId: 'KC_DEL' },
];

// ---------------------------------------------------------------------------
// Keyball61 (5x14 matrix, 4 layouts: rb 61 / lb 61 / db 58 / nb 64)
// ---------------------------------------------------------------------------
function k61Tuples(layout: KeyballTrackballLayout): RawKeyTuple[] {
  const cols13 = layout === 'rb' || layout === 'db';
  const rCols = cols13 ? [7, 8, 9, 10, 11, 12] : [12, 11, 10, 9, 8, 7];
  const xsL = [0, 1, 2, 3, 4, 5];
  const xsR = [10, 11, 12, 13, 14, 15];
  const ys = [0.5, 0.5, 0.25, 0, 0.25, 0.45];
  const ysR = [0.45, 0.25, 0, 0.25, 0.5, 0.5];

  const rowLabelsL = [
    ['ESC', '1', '2', '3', '4', '5'],
    ['TAB', 'Q', 'W', 'E', 'R', 'T'],
    ['CAPS', 'A', 'S', 'D', 'F', 'G'],
    ['SHFT', 'Z', 'X', 'C', 'V', 'B'],
  ];
  const rowKeysL = [
    ['KC_ESC', 'KC_1', 'KC_2', 'KC_3', 'KC_4', 'KC_5'],
    ['KC_TAB', 'KC_Q', 'KC_W', 'KC_E', 'KC_R', 'KC_T'],
    ['KC_CAPS', 'KC_A', 'KC_S', 'KC_D', 'KC_F', 'KC_G'],
    ['KC_LSFT', 'KC_Z', 'KC_X', 'KC_C', 'KC_V', 'KC_B'],
  ];
  const rowLabelsR = [
    ['6', '7', '8', '9', '0', 'BSPC'],
    ['Y', 'U', 'I', 'O', 'P', '\\'],
    ['H', 'J', 'K', 'L', ';', "'"],
    ['N', 'M', ',', '.', '/', 'SHFT'],
  ];
  const rowKeysR = [
    ['KC_6', 'KC_7', 'KC_8', 'KC_9', 'KC_0', 'KC_BSPC'],
    ['KC_Y', 'KC_U', 'KC_I', 'KC_O', 'KC_P', 'KC_BSLS'],
    ['KC_H', 'KC_J', 'KC_K', 'KC_L', 'KC_SCLN', 'KC_QUOT'],
    ['KC_N', 'KC_M', 'KC_COMM', 'KC_DOT', 'KC_SLSH', 'KC_RSFT'],
  ];

  const out: RawKeyTuple[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      out.push({
        row,
        col,
        x: xsL[col],
        y: ys[col] + row,
        label: rowLabelsL[row][col],
        keyId: rowKeysL[row][col],
      });
    }
    for (let i = 0; i < 6; i++) {
      out.push({
        row,
        col: rCols[i],
        x: xsR[i],
        y: ysR[i] + row,
        label: rowLabelsR[row][i],
        keyId: rowKeysR[row][i],
      });
    }
  }

  for (let col = 0; col < 6; col++) {
    out.push({
      row: 3,
      col,
      x: xsL[col],
      y: ys[col] + 3,
      label: rowLabelsL[3][col],
      keyId: rowKeysL[3][col],
    });
  }
  const innerL = layout === 'lb' ? { row: 4, col: 4 } : { row: 3, col: 6 };
  out.push({ ...innerL, x: 6, y: 3.45, label: 'PGDN', keyId: 'KC_PGDN' });
  const innerR = cols13 ? { row: 4, col: 8 } : { row: 3, col: 13 };
  out.push({ ...innerR, x: 9, y: 3.45, label: 'PGUP', keyId: 'KC_PGUP' });
  for (let i = 0; i < 6; i++) {
    out.push({
      row: 3,
      col: rCols[i],
      x: xsR[i],
      y: ysR[i] + 3,
      label: rowLabelsR[3][i],
      keyId: rowKeysR[3][i],
    });
  }

  const lFull: RawKeyTuple[] = [
    { row: 4, col: 0, x: 0, y: 4.5, label: 'NONE', keyId: 'KC_NO' },
    { row: 4, col: 1, x: 1, y: 4.5, label: 'CTRL', keyId: 'KC_LCTL' },
    { row: 4, col: 2, x: 2, y: 4.25, label: 'ALT', keyId: 'KC_LALT' },
    { row: 4, col: 3, x: 3, y: 4, label: 'GUI', keyId: 'KC_LGUI' },
    { row: 4, col: 4, x: 4.5, y: 4.5, label: 'SNIPE', keyId: 'MO_6' },
    { row: 4, col: 5, x: 5.5, y: 4.5, label: 'SPC', keyId: 'KC_SPC' },
    { row: 4, col: 6, x: 6.5, y: 4.5, label: 'SCRL', keyId: 'MO_5' },
  ];
  const lLb: RawKeyTuple[] = [
    { row: 4, col: 0, x: 0, y: 4.5, label: 'NONE', keyId: 'KC_NO' },
    { row: 4, col: 1, x: 1, y: 4.5, label: 'CTRL', keyId: 'KC_LCTL' },
    { row: 4, col: 2, x: 5.5, y: 4.5, label: 'SPC', keyId: 'KC_SPC' },
    { row: 4, col: 3, x: 6.5, y: 4.5, label: 'SCRL', keyId: 'MO_5' },
  ];
  const lDb: RawKeyTuple[] = [
    { row: 4, col: 0, x: 0, y: 4.5, label: 'NONE', keyId: 'KC_NO' },
    { row: 4, col: 1, x: 1, y: 4.5, label: 'CTRL', keyId: 'KC_LCTL' },
    { row: 4, col: 5, x: 5.5, y: 4.5, label: 'SPC', keyId: 'KC_SPC' },
    { row: 4, col: 6, x: 6.5, y: 4.5, label: 'SCRL', keyId: 'MO_5' },
  ];
  const rBall: RawKeyTuple[] = [
    { row: 4, col: 9, x: 8.5, y: 4.5, label: 'ENT', keyId: 'KC_ENT' },
    { row: 4, col: 10, x: 9.5, y: 4.5, label: 'BSPC', keyId: 'KC_BSPC' },
    { row: 4, col: 11, x: 14, y: 4.5, label: 'ALT', keyId: 'KC_RALT' },
    { row: 4, col: 12, x: 15, y: 4.5, label: 'DEL', keyId: 'KC_DEL' },
  ];
  const rFull: RawKeyTuple[] = [
    { row: 4, col: 13, x: 8.5, y: 4.5, label: 'ENT', keyId: 'KC_ENT' },
    { row: 4, col: 12, x: 9.5, y: 4.5, label: 'BSPC', keyId: 'KC_BSPC' },
    { row: 4, col: 11, x: 10.5, y: 4.5, label: 'MO(1)', keyId: 'MO_1' },
    { row: 4, col: 10, x: 12, y: 4, label: 'MO(3)', keyId: 'MO_3' },
    { row: 4, col: 9, x: 13, y: 4.25, label: 'ALT', keyId: 'KC_RALT' },
    { row: 4, col: 8, x: 14, y: 4.5, label: 'GUI', keyId: 'KC_RGUI' },
    { row: 4, col: 7, x: 15, y: 4.5, label: 'DEL', keyId: 'KC_DEL' },
  ];

  if (layout === 'rb') out.push(...lFull, ...rBall);
  else if (layout === 'lb') out.push(...lLb, ...rFull);
  else if (layout === 'db') out.push(...lDb, ...rBall);
  else out.push(...lFull, ...rFull);

  return out;
}

function buildKeyballVariant(
  model: 'keyball39' | 'keyball44' | 'keyball61',
  layout: KeyballTrackballLayout,
): VariantLayoutOverride & { tuples: RawKeyTuple[] } {
  const tuples =
    model === 'keyball39'
      ? [
          ...K39_UPPER,
          ...(layout === 'lb' || layout === 'db' ? K39_TH_L_BALL : K39_TH_L_FULL),
          ...(layout === 'rb' || layout === 'db' ? K39_TH_R_BALL : K39_TH_R_FULL),
        ]
      : model === 'keyball44'
        ? [
            ...K44_UPPER,
            ...(layout === 'lb' || layout === 'db' ? K44_TH_L_BALL : K44_TH_L_FULL),
            ...(layout === 'rb' || layout === 'db' ? K44_TH_R_BALL : K44_TH_R_FULL),
          ]
        : k61Tuples(layout);

  const rows = model === 'keyball61' ? 5 : 4;
  const cols = model === 'keyball61' ? 14 : 12;
  const { ftvMatrixToPos, posToMatrix, keys } = buildMatrixMaps(tuples, rows, cols);

  // Peripheral BOOT position is corner key (0 for Left Peripheral, n-1 for Right Peripheral)
  const isLeftCentral = layout === 'lb';
  const bootPos = isLeftCentral ? keys.length - 1 : 0;
  const lowerPos = isLeftCentral
    ? Math.max(0, keys.length - 5)
    : model === 'keyball61'
      ? keys.length - 6
      : 34;
  const raisePos = isLeftCentral ? Math.max(0, keys.length - 3) : keys.length - 2;

  return {
    keyCount: keys.length,
    keys,
    ftvMatrixToPos,
    posToMatrix,
    guidedBoot: { lowerPos, raisePos, bootPos },
    tuples,
  };
}

function buildKeyballModelDef(
  id: Extract<KeyboardModelId, 'keyball39' | 'keyball44' | 'keyball61'>,
  displayName: string,
): KeyboardLayoutDef {
  const rows = id === 'keyball61' ? 5 : 4;
  const cols = id === 'keyball61' ? 14 : 12;
  const rb = buildKeyballVariant(id, 'rb');
  const lb = buildKeyballVariant(id, 'lb');
  const db = buildKeyballVariant(id, 'db');
  const nb = buildKeyballVariant(id, 'nb');

  const variantLayouts: Record<string, VariantLayoutOverride> = {
    rb: {
      keyCount: rb.keyCount,
      keys: rb.keys,
      ftvMatrixToPos: rb.ftvMatrixToPos,
      posToMatrix: rb.posToMatrix,
      guidedBoot: rb.guidedBoot,
    },
    lb: {
      keyCount: lb.keyCount,
      keys: lb.keys,
      ftvMatrixToPos: lb.ftvMatrixToPos,
      posToMatrix: lb.posToMatrix,
      guidedBoot: lb.guidedBoot,
    },
    db: {
      keyCount: db.keyCount,
      keys: db.keys,
      ftvMatrixToPos: db.ftvMatrixToPos,
      posToMatrix: db.posToMatrix,
      guidedBoot: db.guidedBoot,
    },
    nb: {
      keyCount: nb.keyCount,
      keys: nb.keys,
      ftvMatrixToPos: nb.ftvMatrixToPos,
      posToMatrix: nb.posToMatrix,
      guidedBoot: nb.guidedBoot,
    },
  };

  return {
    id,
    displayName,
    shortName: displayName,
    keyCount: rb.keyCount,
    matrixRows: rows,
    matrixCols: cols,
    ftvMatrixToPos: rb.ftvMatrixToPos,
    posToMatrix: rb.posToMatrix,
    keys: rb.keys,
    encoders: [],
    hasEncoders: false,
    guidedBoot: rb.guidedBoot,
    variantLayouts,
    createPreviewLayers: () => createKeyballPreviewLayers(rb.tuples, id, 'rb'),
    createPreviewCombos: createKeyballCombos,
    createPreviewTapDances: createKeyballTapDances,
    createPreviewMacros: createKeyballMacros,
    createPreviewKeyOverrides: createKeyballKeyOverrides,
  };
}

export const KEYBALL39_LAYOUT = buildKeyballModelDef('keyball39', 'Keyball39');
export const KEYBALL44_LAYOUT = buildKeyballModelDef('keyball44', 'Keyball44');
export const KEYBALL61_LAYOUT = buildKeyballModelDef('keyball61', 'Keyball61');

// Ensure unused helper import stays cleanly referenced if needed in future presets
void createLayerTapAction;
