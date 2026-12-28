import type { Locale } from '../../types/keyboard';
import type { UnifiedCapabilities, UnifiedKeyAction } from './types';

// ZMK HID Usage Page helper: ((page << 16) | usageId)
export const ZMK_PAGE_KEY = 0x07;
export const ZMK_PAGE_CONSUMER = 0x0c;

export function zmkKeyUsage(hidId: number): number {
  return ((ZMK_PAGE_KEY << 16) | (hidId & 0xffff)) >>> 0;
}

export function zmkConsumerUsage(consumerId: number): number {
  return ((ZMK_PAGE_CONSUMER << 16) | (consumerId & 0xffff)) >>> 0;
}

// ZMK pointing.h default constants (ZMK_POINTING_DEFAULT_MOVE_VAL=600, SCRL=10)
const ZMK_MOVE_VAL = 600;
const ZMK_SCRL_VAL = 10;
const zmkMoveY = (v: number) => v & 0xffff;
const zmkMoveX = (h: number) => ((h & 0xffff) << 16) >>> 0;

// QMK Quantum Keycodes matching tangbonze/zmk-vial (ft_vial_keycodes.h / .c)
export const QK_NO = 0x0000;
export const QK_TRNS = 0x0001;
export const QK_LCTL = 0x0100;
export const QK_LSFT = 0x0200;
export const QK_LALT = 0x0400;
export const QK_LGUI = 0x0800;
export const QK_MOD_TAP = 0x2000;
export const QK_LAYER_TAP = 0x4000;
export const QK_TO = 0x5200;
export const QK_MOMENTARY = 0x5220;
export const QK_TOGGLE_LAYER = 0x5260;
export const QK_ONE_SHOT_LAYER = 0x5280;
export const QK_ONE_SHOT_MOD = 0x52a0;
export const QK_BOOTLOADER = 0x7c00;
export const QK_REBOOT = 0x7c01;
export const QK_GRAVE_ESCAPE = 0x7c16;
export const QK_CAPS_WORD = 0x7c73;
export const QK_REPEAT_KEY = 0x7c79;
export const QK_KB = 0x7e00;

export interface ModTapOption {
  id: string;
  shortLabel: string;
  qmkModMask: number;
  hidModId: number;
}

export const MOD_TAP_OPTIONS: readonly ModTapOption[] = [
  { id: 'LCTL', shortLabel: 'LCtrl', qmkModMask: 0x01, hidModId: 0xe0 },
  { id: 'LSFT', shortLabel: 'LShift', qmkModMask: 0x02, hidModId: 0xe1 },
  { id: 'LALT', shortLabel: 'LAlt', qmkModMask: 0x04, hidModId: 0xe2 },
  { id: 'LGUI', shortLabel: 'LGui', qmkModMask: 0x08, hidModId: 0xe3 },
  { id: 'RCTL', shortLabel: 'RCtrl', qmkModMask: 0x11, hidModId: 0xe4 },
  { id: 'RSFT', shortLabel: 'RShift', qmkModMask: 0x12, hidModId: 0xe5 },
  { id: 'RALT', shortLabel: 'RAlt', qmkModMask: 0x14, hidModId: 0xe6 },
  { id: 'RGUI', shortLabel: 'RGui', qmkModMask: 0x18, hidModId: 0xe7 },
];

export const KEYCODE_CATALOG: readonly UnifiedKeyAction[] = [
  // Special
  { id: 'KC_NO', label: 'None', sublabel: 'No Op', category: 'special', qmkCode: QK_NO, zmk: { behaviorHint: 'none', param1: 0, param2: 0 } },
  { id: 'KC_TRNS', label: '▽', sublabel: 'Trans', category: 'special', qmkCode: QK_TRNS, zmk: { behaviorHint: 'transparent', param1: 0, param2: 0 } },

  // Basic Letters & Digits
  ...('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch, i) => ({
    id: `KC_${ch}`,
    label: ch,
    category: 'basic' as const,
    qmkCode: 0x04 + i,
    zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x04 + i), param2: 0 },
  }))),
  ...(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const).map((digit, i) => ({
    id: `KC_${digit}`,
    label: digit,
    category: 'basic' as const,
    qmkCode: 0x1e + i,
    zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x1e + i), param2: 0 },
  })),
  { id: 'KC_ENT', label: 'Enter', sublabel: '↵', category: 'basic', qmkCode: 0x28, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x28), param2: 0 } },
  { id: 'KC_ESC', label: 'Esc', category: 'basic', qmkCode: 0x29, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x29), param2: 0 } },
  { id: 'KC_BSPC', label: 'Bksp', sublabel: '⌫', category: 'basic', qmkCode: 0x2a, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2a), param2: 0 } },
  { id: 'KC_TAB', label: 'Tab', sublabel: '⇥', category: 'basic', qmkCode: 0x2b, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2b), param2: 0 } },
  { id: 'KC_SPC', label: 'Space', sublabel: '␣', category: 'basic', qmkCode: 0x2c, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2c), param2: 0 } },
  { id: 'KC_MINS', label: '-', sublabel: '_', category: 'basic', qmkCode: 0x2d, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2d), param2: 0 } },
  { id: 'KC_EQL', label: '=', sublabel: '+', category: 'basic', qmkCode: 0x2e, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2e), param2: 0 } },
  { id: 'KC_LBRC', label: '[', sublabel: '{', category: 'basic', qmkCode: 0x2f, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2f), param2: 0 } },
  { id: 'KC_RBRC', label: ']', sublabel: '}', category: 'basic', qmkCode: 0x30, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x30), param2: 0 } },
  { id: 'KC_BSLS', label: '\\', sublabel: '|', category: 'basic', qmkCode: 0x31, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x31), param2: 0 } },
  { id: 'KC_SCLN', label: ';', sublabel: ':', category: 'basic', qmkCode: 0x33, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x33), param2: 0 } },
  { id: 'KC_QUOT', label: "'", sublabel: '"', category: 'basic', qmkCode: 0x34, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x34), param2: 0 } },
  { id: 'KC_GRV', label: '`', sublabel: '~', category: 'basic', qmkCode: 0x35, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x35), param2: 0 } },
  { id: 'KC_COMM', label: ',', sublabel: '<', category: 'basic', qmkCode: 0x36, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x36), param2: 0 } },
  { id: 'KC_DOT', label: '.', sublabel: '>', category: 'basic', qmkCode: 0x37, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x37), param2: 0 } },
  { id: 'KC_SLSH', label: '/', sublabel: '?', category: 'basic', qmkCode: 0x38, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x38), param2: 0 } },
  { id: 'KC_CAPS', label: 'Caps', category: 'basic', qmkCode: 0x39, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x39), param2: 0 } },

  // Shifted Symbols (QMK LSFT | basic)
  { id: 'KC_EXLM', label: '!', category: 'basic', qmkCode: QK_LSFT | 0x1e, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x1e) | 0x02000000, param2: 0 } },
  { id: 'KC_AT', label: '@', category: 'basic', qmkCode: QK_LSFT | 0x1f, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x1f) | 0x02000000, param2: 0 } },
  { id: 'KC_HASH', label: '#', category: 'basic', qmkCode: QK_LSFT | 0x20, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x20) | 0x02000000, param2: 0 } },
  { id: 'KC_DLR', label: '$', category: 'basic', qmkCode: QK_LSFT | 0x21, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x21) | 0x02000000, param2: 0 } },
  { id: 'KC_PERC', label: '%', category: 'basic', qmkCode: QK_LSFT | 0x22, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x22) | 0x02000000, param2: 0 } },
  { id: 'KC_CIRC', label: '^', category: 'basic', qmkCode: QK_LSFT | 0x23, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x23) | 0x02000000, param2: 0 } },
  { id: 'KC_AMPR', label: '&', category: 'basic', qmkCode: QK_LSFT | 0x24, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x24) | 0x02000000, param2: 0 } },
  { id: 'KC_ASTR', label: '*', category: 'basic', qmkCode: QK_LSFT | 0x25, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x25) | 0x02000000, param2: 0 } },
  { id: 'KC_LPRN', label: '(', category: 'basic', qmkCode: QK_LSFT | 0x26, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x26) | 0x02000000, param2: 0 } },
  { id: 'KC_RPRN', label: ')', category: 'basic', qmkCode: QK_LSFT | 0x27, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x27) | 0x02000000, param2: 0 } },
  { id: 'KC_UNDS', label: '_', category: 'basic', qmkCode: QK_LSFT | 0x2d, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2d) | 0x02000000, param2: 0 } },
  { id: 'KC_PLUS', label: '+', category: 'basic', qmkCode: QK_LSFT | 0x2e, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2e) | 0x02000000, param2: 0 } },
  { id: 'KC_LCBR', label: '{', category: 'basic', qmkCode: QK_LSFT | 0x2f, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2f) | 0x02000000, param2: 0 } },
  { id: 'KC_RCBR', label: '}', category: 'basic', qmkCode: QK_LSFT | 0x30, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x30) | 0x02000000, param2: 0 } },
  { id: 'KC_PIPE', label: '|', category: 'basic', qmkCode: QK_LSFT | 0x31, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x31) | 0x02000000, param2: 0 } },
  { id: 'KC_COLN', label: ':', category: 'basic', qmkCode: QK_LSFT | 0x33, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x33) | 0x02000000, param2: 0 } },
  { id: 'KC_DQUO', label: '"', category: 'basic', qmkCode: QK_LSFT | 0x34, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x34) | 0x02000000, param2: 0 } },
  { id: 'KC_TILD', label: '~', category: 'basic', qmkCode: QK_LSFT | 0x35, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x35) | 0x02000000, param2: 0 } },
  { id: 'KC_LT', label: '<', category: 'basic', qmkCode: QK_LSFT | 0x36, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x36) | 0x02000000, param2: 0 } },
  { id: 'KC_GT', label: '>', category: 'basic', qmkCode: QK_LSFT | 0x37, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x37) | 0x02000000, param2: 0 } },
  { id: 'KC_QUES', label: '?', category: 'basic', qmkCode: QK_LSFT | 0x38, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x38) | 0x02000000, param2: 0 } },
  { id: 'KC_NUBS', label: 'Non-US\\', sublabel: 'ISO \\|', category: 'basic', qmkCode: 0x64, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x64), param2: 0 } },

  // F1-F24
  ...Array.from({ length: 12 }, (_, i) => ({
    id: `KC_F${i + 1}`,
    label: `F${i + 1}`,
    category: 'nav' as const,
    qmkCode: 0x3a + i,
    zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x3a + i), param2: 0 },
  })),
  ...Array.from({ length: 12 }, (_, i) => ({
    id: `KC_F${i + 13}`,
    label: `F${i + 13}`,
    category: 'nav' as const,
    qmkCode: 0x68 + i,
    zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x68 + i), param2: 0 },
  })),

  // Navigation, Locks, Clipboard & Numpad
  { id: 'KC_PSCR', label: 'PrtSc', category: 'nav', qmkCode: 0x46, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x46), param2: 0 } },
  { id: 'KC_SCRL', label: 'ScrLk', category: 'nav', qmkCode: 0x47, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x47), param2: 0 } },
  { id: 'KC_PAUS', label: 'Pause', category: 'nav', qmkCode: 0x48, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x48), param2: 0 } },
  { id: 'KC_INS', label: 'Ins', category: 'nav', qmkCode: 0x49, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x49), param2: 0 } },
  { id: 'KC_HOME', label: 'Home', category: 'nav', qmkCode: 0x4a, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x4a), param2: 0 } },
  { id: 'KC_PGUP', label: 'PgUp', category: 'nav', qmkCode: 0x4b, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x4b), param2: 0 } },
  { id: 'KC_DEL', label: 'Del', category: 'nav', qmkCode: 0x4c, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x4c), param2: 0 } },
  { id: 'KC_END', label: 'End', category: 'nav', qmkCode: 0x4d, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x4d), param2: 0 } },
  { id: 'KC_PGDN', label: 'PgDn', category: 'nav', qmkCode: 0x4e, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x4e), param2: 0 } },
  { id: 'KC_RGHT', label: '→', sublabel: 'Right', category: 'nav', qmkCode: 0x4f, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x4f), param2: 0 } },
  { id: 'KC_LEFT', label: '←', sublabel: 'Left', category: 'nav', qmkCode: 0x50, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x50), param2: 0 } },
  { id: 'KC_DOWN', label: '↓', sublabel: 'Down', category: 'nav', qmkCode: 0x51, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x51), param2: 0 } },
  { id: 'KC_UP', label: '↑', sublabel: 'Up', category: 'nav', qmkCode: 0x52, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x52), param2: 0 } },
  { id: 'KC_APP', label: 'Menu', category: 'nav', qmkCode: 0x65, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x65), param2: 0 } },
  { id: 'KC_UNDO', label: 'Undo', sublabel: 'K_UNDO', category: 'nav', qmkCode: 0x7a, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x7a), param2: 0 } },
  { id: 'KC_CUT', label: 'Cut', sublabel: 'K_CUT', category: 'nav', qmkCode: 0x7b, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x7b), param2: 0 } },
  { id: 'KC_COPY', label: 'Copy', sublabel: 'K_COPY', category: 'nav', qmkCode: 0x7c, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x7c), param2: 0 } },
  { id: 'KC_PSTE', label: 'Paste', sublabel: 'K_PASTE', category: 'nav', qmkCode: 0x7d, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x7d), param2: 0 } },
  { id: 'KC_NUM', label: 'NumLk', category: 'nav', qmkCode: 0x53, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x53), param2: 0 } },
  { id: 'KC_PSLS', label: 'KP /', category: 'nav', qmkCode: 0x54, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x54), param2: 0 } },
  { id: 'KC_PAST', label: 'KP *', category: 'nav', qmkCode: 0x55, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x55), param2: 0 } },
  { id: 'KC_PMNS', label: 'KP -', category: 'nav', qmkCode: 0x56, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x56), param2: 0 } },
  { id: 'KC_PPLS', label: 'KP +', category: 'nav', qmkCode: 0x57, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x57), param2: 0 } },
  { id: 'KC_PENT', label: 'KP Ent', category: 'nav', qmkCode: 0x58, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x58), param2: 0 } },
  ...(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const).map((digit, i) => ({
    id: `KC_P${digit}`,
    label: `KP ${digit}`,
    category: 'nav' as const,
    qmkCode: 0x59 + i,
    zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x59 + i), param2: 0 },
  })),
  { id: 'KC_PDOT', label: 'KP .', category: 'nav', qmkCode: 0x63, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x63), param2: 0 } },

  // Modifiers + Sticky/One-Shot Modifiers (&sk)
  { id: 'KC_LCTL', label: 'LCtrl', category: 'mods', qmkCode: 0xe0, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe0), param2: 0 } },
  { id: 'KC_LSFT', label: 'LShift', category: 'mods', qmkCode: 0xe1, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe1), param2: 0 } },
  { id: 'KC_LALT', label: 'LAlt', category: 'mods', qmkCode: 0xe2, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe2), param2: 0 } },
  { id: 'KC_LGUI', label: 'LGui', sublabel: 'Cmd/Win', category: 'mods', qmkCode: 0xe3, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe3), param2: 0 } },
  { id: 'KC_RCTL', label: 'RCtrl', category: 'mods', qmkCode: 0xe4, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe4), param2: 0 } },
  { id: 'KC_RSFT', label: 'RShift', category: 'mods', qmkCode: 0xe5, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe5), param2: 0 } },
  { id: 'KC_RALT', label: 'RAlt', category: 'mods', qmkCode: 0xe6, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe6), param2: 0 } },
  { id: 'KC_RGUI', label: 'RGui', category: 'mods', qmkCode: 0xe7, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe7), param2: 0 } },
  ...MOD_TAP_OPTIONS.map((m) => ({
    id: `SK_${m.id}`,
    label: `SK(${m.shortLabel})`,
    sublabel: 'One-Shot',
    category: 'mods' as const,
    qmkCode: QK_ONE_SHOT_MOD | m.qmkModMask,
    zmk: { behaviorHint: 'sticky_key', param1: zmkKeyUsage(m.hidModId), param2: 0 },
  })),

  // Layers (0..5): MO, TG, TO, SL (Sticky/One-Shot Layer)
  ...Array.from({ length: 6 }, (_, l) => ({
    id: `MO_${l}`,
    label: `MO(${l})`,
    sublabel: 'Momentary',
    category: 'layers' as const,
    qmkCode: QK_MOMENTARY | l,
    zmk: { behaviorHint: 'momentary_layer', param1: l, param2: 0 },
  })),
  ...Array.from({ length: 6 }, (_, l) => ({
    id: `TG_${l}`,
    label: `TG(${l})`,
    sublabel: 'Toggle',
    category: 'layers' as const,
    qmkCode: QK_TOGGLE_LAYER | l,
    zmk: { behaviorHint: 'toggle_layer', param1: l, param2: 0 },
  })),
  ...Array.from({ length: 6 }, (_, l) => ({
    id: `TO_${l}`,
    label: `TO(${l})`,
    sublabel: 'To Layer',
    category: 'layers' as const,
    qmkCode: QK_TO | l,
    zmk: { behaviorHint: 'to_layer', param1: l, param2: 0 },
  })),
  ...Array.from({ length: 6 }, (_, l) => ({
    id: `SL_${l}`,
    label: `SL(${l})`,
    sublabel: 'One-Shot',
    category: 'layers' as const,
    qmkCode: QK_ONE_SHOT_LAYER | l,
    zmk: { behaviorHint: 'sticky_layer', param1: l, param2: 0 },
  })),

  // Media, Consumer & Mouse (ft_vial + ZMK Pointing)
  { id: 'KC_MUTE', label: 'Mute', sublabel: 'Audio', category: 'media', qmkCode: 0xa8, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xe2), param2: 0 } },
  { id: 'KC_VOLU', label: 'Vol+', sublabel: 'Vol Up', category: 'media', qmkCode: 0xa9, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xe9), param2: 0 } },
  { id: 'KC_VOLD', label: 'Vol-', sublabel: 'Vol Dn', category: 'media', qmkCode: 0xaa, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xea), param2: 0 } },
  { id: 'KC_MNXT', label: 'Next', sublabel: 'Track+', category: 'media', qmkCode: 0xab, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xb5), param2: 0 } },
  { id: 'KC_MPRV', label: 'Prev', sublabel: 'Track-', category: 'media', qmkCode: 0xac, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xb6), param2: 0 } },
  { id: 'KC_MSTP', label: 'Stop', sublabel: 'Media', category: 'media', qmkCode: 0xad, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xb7), param2: 0 } },
  { id: 'KC_MPLY', label: 'Play', sublabel: 'Pause', category: 'media', qmkCode: 0xae, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xcd), param2: 0 } },
  { id: 'KC_MAIL', label: 'Mail', sublabel: 'App', category: 'media', qmkCode: 0xb1, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0x18a), param2: 0 } },
  { id: 'KC_CALC', label: 'Calc', sublabel: 'App', category: 'media', qmkCode: 0xb2, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0x192), param2: 0 } },
  { id: 'KC_MFFD', label: 'FFwd', sublabel: 'Seek+', category: 'media', qmkCode: 0xbb, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xb3), param2: 0 } },
  { id: 'KC_MRWD', label: 'Rewind', sublabel: 'Seek-', category: 'media', qmkCode: 0xbc, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xb4), param2: 0 } },
  { id: 'KC_BRIU', label: 'Bri+', sublabel: 'Bright+', category: 'media', qmkCode: 0xbd, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0x6f), param2: 0 } },
  { id: 'KC_BRID', label: 'Bri-', sublabel: 'Bright-', category: 'media', qmkCode: 0xbe, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0x70), param2: 0 } },
  { id: 'KC_BTN1', label: 'LClick', sublabel: 'Mouse 1', category: 'media', qmkCode: 0xd1, zmk: { behaviorHint: 'mouse_key_press', param1: 1, param2: 0 } },
  { id: 'KC_BTN2', label: 'RClick', sublabel: 'Mouse 2', category: 'media', qmkCode: 0xd2, zmk: { behaviorHint: 'mouse_key_press', param1: 2, param2: 0 } },
  { id: 'KC_BTN3', label: 'MClick', sublabel: 'Mouse 3', category: 'media', qmkCode: 0xd3, zmk: { behaviorHint: 'mouse_key_press', param1: 4, param2: 0 } },
  { id: 'KC_BTN4', label: 'Mouse 4', sublabel: 'Back', category: 'media', qmkCode: 0xd4, zmk: { behaviorHint: 'mouse_key_press', param1: 8, param2: 0 } },
  { id: 'KC_BTN5', label: 'Mouse 5', sublabel: 'Fwd', category: 'media', qmkCode: 0xd5, zmk: { behaviorHint: 'mouse_key_press', param1: 16, param2: 0 } },
  { id: 'KC_MS_U', label: 'MS ↑', sublabel: 'Cursor', category: 'media', qmkCode: 0xcd, zmk: { behaviorHint: 'mouse_move', param1: zmkMoveY(-ZMK_MOVE_VAL), param2: 0 } },
  { id: 'KC_MS_D', label: 'MS ↓', sublabel: 'Cursor', category: 'media', qmkCode: 0xce, zmk: { behaviorHint: 'mouse_move', param1: zmkMoveY(ZMK_MOVE_VAL), param2: 0 } },
  { id: 'KC_MS_L', label: 'MS ←', sublabel: 'Cursor', category: 'media', qmkCode: 0xcf, zmk: { behaviorHint: 'mouse_move', param1: zmkMoveX(-ZMK_MOVE_VAL), param2: 0 } },
  { id: 'KC_MS_R', label: 'MS →', sublabel: 'Cursor', category: 'media', qmkCode: 0xd0, zmk: { behaviorHint: 'mouse_move', param1: zmkMoveX(ZMK_MOVE_VAL), param2: 0 } },
  { id: 'KC_WH_U', label: 'Whl ↑', sublabel: 'Scroll', category: 'media', qmkCode: 0xd9, zmk: { behaviorHint: 'mouse_scroll', param1: zmkMoveY(ZMK_SCRL_VAL), param2: 0 } },
  { id: 'KC_WH_D', label: 'Whl ↓', sublabel: 'Scroll', category: 'media', qmkCode: 0xda, zmk: { behaviorHint: 'mouse_scroll', param1: zmkMoveY(-ZMK_SCRL_VAL), param2: 0 } },
  { id: 'KC_WH_L', label: 'Whl ←', sublabel: 'Scroll', category: 'media', qmkCode: 0xdb, zmk: { behaviorHint: 'mouse_scroll', param1: zmkMoveX(-ZMK_SCRL_VAL), param2: 0 } },
  { id: 'KC_WH_R', label: 'Whl →', sublabel: 'Scroll', category: 'media', qmkCode: 0xdc, zmk: { behaviorHint: 'mouse_scroll', param1: zmkMoveX(ZMK_SCRL_VAL), param2: 0 } },

  // ZMK / BLE / Outputs / Bootloader / Special Behaviors
  { id: 'ZMK_BT0', label: 'BT 0', sublabel: 'Prof 1', category: 'zmk', qmkCode: QK_KB + 0, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 0 } },
  { id: 'ZMK_BT1', label: 'BT 1', sublabel: 'Prof 2', category: 'zmk', qmkCode: QK_KB + 1, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 1 } },
  { id: 'ZMK_BT2', label: 'BT 2', sublabel: 'Prof 3', category: 'zmk', qmkCode: QK_KB + 2, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 2 } },
  { id: 'ZMK_BT3', label: 'BT 3', sublabel: 'Prof 4', category: 'zmk', qmkCode: QK_KB + 3, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 3 } },
  { id: 'ZMK_BT4', label: 'BT 4', sublabel: 'Prof 5', category: 'zmk', qmkCode: QK_KB + 4, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 4 } },
  { id: 'ZMK_BT_CLR', label: 'BT Clr', sublabel: 'Clear', category: 'zmk', qmkCode: QK_KB + 5, zmk: { behaviorHint: 'bluetooth', param1: 0, param2: 0 } },
  { id: 'ZMK_BT_CLR_ALL', label: 'BT ClrAll', sublabel: 'Wipe BLE', category: 'zmk', qmkCode: QK_KB + 6, zmk: { behaviorHint: 'bluetooth', param1: 4, param2: 0 } },
  { id: 'ZMK_BT_NXT', label: 'BT Nxt', sublabel: 'Next Prof', category: 'zmk', qmkCode: QK_KB + 7, zmk: { behaviorHint: 'bluetooth', param1: 1, param2: 0 } },
  { id: 'ZMK_BT_PRV', label: 'BT Prv', sublabel: 'Prev Prof', category: 'zmk', qmkCode: QK_KB + 8, zmk: { behaviorHint: 'bluetooth', param1: 2, param2: 0 } },
  { id: 'ZMK_OUT_USB', label: 'OUT USB', sublabel: 'Force USB', category: 'zmk', qmkCode: QK_KB + 9, zmk: { behaviorHint: 'outputs', param1: 1, param2: 0 } },
  { id: 'ZMK_OUT_BLE', label: 'OUT BLE', sublabel: 'Force BLE', category: 'zmk', qmkCode: QK_KB + 10, zmk: { behaviorHint: 'outputs', param1: 2, param2: 0 } },
  { id: 'ZMK_OUT_TOG', label: 'OUT Tog', sublabel: 'USB/BLE', category: 'zmk', qmkCode: QK_KB + 11, zmk: { behaviorHint: 'outputs', param1: 0, param2: 0 } },
  { id: 'ZMK_EP_TOG', label: 'ExtPwr', sublabel: 'EP Tog', category: 'zmk', qmkCode: QK_KB + 13, zmk: { behaviorHint: 'extpower', param1: 2, param2: 0 } },
  { id: 'QK_BOOT', label: 'Boot', sublabel: 'DFU', category: 'zmk', qmkCode: QK_BOOTLOADER, zmk: { behaviorHint: 'bootload', param1: 0, param2: 0 } },
  { id: 'QK_RBT', label: 'Reset', sublabel: 'Reboot', category: 'zmk', qmkCode: QK_REBOOT, zmk: { behaviorHint: 'sysreset', param1: 0, param2: 0 } },
  { id: 'QK_CW', label: 'CapsW', sublabel: 'CapsWord', category: 'zmk', qmkCode: QK_CAPS_WORD, zmk: { behaviorHint: 'caps_word', param1: 0, param2: 0 } },
  { id: 'QK_REP', label: 'Repeat', sublabel: 'KeyRep', category: 'zmk', qmkCode: QK_REPEAT_KEY, zmk: { behaviorHint: 'key_repeat', param1: 0, param2: 0 } },
  { id: 'QK_GESC', label: 'G-Esc', sublabel: 'Esc / ~', category: 'zmk', qmkCode: QK_GRAVE_ESCAPE, zmk: { behaviorHint: 'grave_escape', param1: 0, param2: 0 } },
  { id: 'STUDIO_UNLOCK', label: 'Unlock', sublabel: 'Studio', category: 'zmk', qmkCode: QK_NO, zmk: { behaviorHint: 'studio_unlock', param1: 0, param2: 0 } },
  { id: 'ZMK_SOFT_OFF', label: 'SoftOff', sublabel: 'Power Off', category: 'zmk', qmkCode: QK_NO, zmk: { behaviorHint: 'soft_off', param1: 0, param2: 0 } },

  // Macros (0..15) & Tap Dance (0..7)
  ...Array.from({ length: 16 }, (_, m) => ({
    id: `MACRO_${m}`,
    label: `M(${m})`,
    sublabel: `Macro ${m}`,
    category: 'special' as const,
    qmkCode: 0x7700 | m,
    zmk: { behaviorHint: 'ft_vial_macro', param1: m, param2: 0 },
  })),
  ...Array.from({ length: 8 }, (_, t) => ({
    id: `TD_${t}`,
    label: `TD(${t})`,
    sublabel: `TapDns ${t}`,
    category: 'special' as const,
    qmkCode: 0x5700 | t,
    zmk: { behaviorHint: 'ft_vial_tap_dance', param1: t, param2: 0 },
  })),
];

const BY_ID = new Map<string, UnifiedKeyAction>(KEYCODE_CATALOG.map((k) => [k.id, k]));
const BY_QMK = new Map<number, UnifiedKeyAction>();
for (const item of KEYCODE_CATALOG) {
  if (item.qmkCode !== QK_NO || item.id === 'KC_NO') {
    if (!BY_QMK.has(item.qmkCode)) {
      BY_QMK.set(item.qmkCode, item);
    }
  }
}

/** Valid single basic HID keys (no shifted/mods bitmask) usable as LT / MT tap actions. */
export const HOLD_TAP_KEY_OPTIONS: readonly UnifiedKeyAction[] = KEYCODE_CATALOG.filter(
  (k) =>
    (k.category === 'basic' || k.category === 'nav') &&
    k.qmkCode >= 0x04 &&
    k.qmkCode <= 0xa4 &&
    (k.qmkCode & 0xff00) === 0,
);

export function findActionById(id: string): UnifiedKeyAction | undefined {
  return BY_ID.get(id);
}

/** Creates a cross-branch Layer-Tap action LT(layer, tapAction) for Vial & ZMK Studio/DYA. */
export function createLayerTapAction(layer: number, tapAction: UnifiedKeyAction): UnifiedKeyAction {
  const cleanLayer = Math.max(0, Math.min(15, Math.floor(layer)));
  const tapCode = tapAction.qmkCode & 0xff;
  const tapUsage = tapAction.zmk?.param1 ?? zmkKeyUsage(tapCode);
  return {
    id: `LT_${cleanLayer}_${tapCode}`,
    label: `LT(${cleanLayer},${tapAction.label})`,
    sublabel: `Hold L${cleanLayer}`,
    category: 'layers',
    qmkCode: QK_LAYER_TAP | (cleanLayer << 8) | tapCode,
    zmk: { behaviorHint: 'layer_tap', param1: cleanLayer, param2: tapUsage },
  };
}

/** Creates a cross-branch Mod-Tap action MT(mod, tapAction) for Vial & ZMK Studio/DYA. */
export function createModTapAction(mod: ModTapOption, tapAction: UnifiedKeyAction): UnifiedKeyAction {
  const tapCode = tapAction.qmkCode & 0xff;
  const tapUsage = tapAction.zmk?.param1 ?? zmkKeyUsage(tapCode);
  return {
    id: `MT_${mod.id}_${tapCode}`,
    label: `MT(${mod.shortLabel},${tapAction.label})`,
    sublabel: 'Mod-Tap',
    category: 'mods',
    qmkCode: QK_MOD_TAP | ((mod.qmkModMask & 0x1f) << 8) | tapCode,
    zmk: { behaviorHint: 'mod_tap', param1: zmkKeyUsage(mod.hidModId), param2: tapUsage },
  };
}

export function qmkCodeToAction(kc: number): UnifiedKeyAction {
  const exact = BY_QMK.get(kc);
  if (exact) return exact;

  if (kc >= QK_LAYER_TAP && kc < QK_LAYER_TAP + 0x1000) {
    const layer = (kc >> 8) & 0x0f;
    const tapCode = kc & 0xff;
    const tapAct = BY_QMK.get(tapCode);
    if (tapAct) {
      return createLayerTapAction(layer, tapAct);
    }
    return {
      id: `LT_${layer}_${tapCode}`,
      label: `LT(${layer},0x${tapCode.toString(16)})`,
      category: 'layers',
      qmkCode: kc,
      zmk: { behaviorHint: 'layer_tap', param1: layer, param2: zmkKeyUsage(tapCode) },
    };
  }

  if (kc >= QK_MOD_TAP && kc < QK_MOD_TAP + 0x2000) {
    const qmkModMask = (kc >> 8) & 0x1f;
    const tapCode = kc & 0xff;
    const mod = MOD_TAP_OPTIONS.find((m) => m.qmkModMask === qmkModMask);
    const tapAct = BY_QMK.get(tapCode);
    if (mod && tapAct) {
      return createModTapAction(mod, tapAct);
    }
    const tapLabel = tapAct?.label ?? `0x${tapCode.toString(16)}`;
    return {
      id: `MT_${kc}`,
      label: `MT(${tapLabel})`,
      category: 'mods',
      qmkCode: kc,
    };
  }

  if (kc >= 0x5700 && kc < 0x5800) {
    return { id: `TD_${kc & 0xff}`, label: `TD(${kc & 0xff})`, category: 'special', qmkCode: kc };
  }

  if (kc >= 0x7700 && kc < 0x7800) {
    return { id: `MACRO_${kc & 0xff}`, label: `M(${kc & 0xff})`, category: 'special', qmkCode: kc };
  }

  return {
    id: `QMK_0x${kc.toString(16)}`,
    label: `0x${kc.toString(16).toUpperCase()}`,
    category: 'special',
    qmkCode: kc,
  };
}

function findCatalogKeyByZmkUsage(usage: number): UnifiedKeyAction | undefined {
  const exact = KEYCODE_CATALOG.find(
    (k) => k.zmk?.behaviorHint === 'key_press' && k.zmk.param1 === usage,
  );
  if (exact) return exact;
  if ((usage & 0x00ff0000) === (ZMK_PAGE_KEY << 16)) {
    return BY_QMK.get(usage & 0xffff);
  }
  return undefined;
}

export function zmkBindingToAction(
  behaviorName: string,
  param1: number,
  param2: number,
  layerIdToIndex?: ReadonlyMap<number, number>,
): UnifiedKeyAction {
  const lower = behaviorName.toLowerCase();
  const resolveLayerIdx = (idOrIdx: number) => layerIdToIndex?.get(idOrIdx) ?? idOrIdx;

  if (/^(runtime[ _-]?tap[ _-]?dance|rtd)$/i.test(lower)) {
    return (
      BY_ID.get(`TD_${param1}`) ?? {
        id: `TD_${param1}`,
        label: `TD(${param1})`,
        sublabel: `TapDns ${param1}`,
        category: 'special',
        qmkCode: 0x5700 | (param1 & 0xff),
        zmk: { behaviorHint: 'runtime_tapdance', param1, param2: 0 },
      }
    );
  }
  if (lower.includes('trans')) return BY_ID.get('KC_TRNS')!;
  if (lower.includes('none')) return BY_ID.get('KC_NO')!;
  if (lower.includes('boot')) return BY_ID.get('QK_BOOT')!;
  if (lower.includes('reset')) return BY_ID.get('QK_RBT')!;
  if (lower.includes('caps')) return BY_ID.get('QK_CW')!;
  if (lower.includes('repeat')) return BY_ID.get('QK_REP')!;
  if (lower.includes('grave') || lower === 'gresc') return BY_ID.get('QK_GESC')!;
  if (lower.includes('unlock')) return BY_ID.get('STUDIO_UNLOCK')!;
  if (lower.includes('soft_off') || lower.includes('soft off')) return BY_ID.get('ZMK_SOFT_OFF')!;
  if (lower.includes('extpower') || lower.includes('ext_power') || lower.includes('external power')) {
    return BY_ID.get('ZMK_EP_TOG')!;
  }

  if (lower.includes('momentary') || lower === 'mo') {
    const l = resolveLayerIdx(param1);
    return BY_ID.get(`MO_${l}`) ?? {
      id: `MO_${l}`,
      label: `MO(${l})`,
      category: 'layers',
      qmkCode: QK_MOMENTARY | l,
      zmk: { behaviorHint: 'momentary_layer', param1: l, param2 },
    };
  }
  if (lower.includes('toggle_layer') || lower.includes('toggle layer') || lower === 'tog') {
    const l = resolveLayerIdx(param1);
    return BY_ID.get(`TG_${l}`) ?? {
      id: `TG_${l}`,
      label: `TG(${l})`,
      category: 'layers',
      qmkCode: QK_TOGGLE_LAYER | l,
      zmk: { behaviorHint: 'toggle_layer', param1: l, param2 },
    };
  }
  if (lower.includes('to_layer') || lower === 'to layer' || lower === 'to') {
    const l = resolveLayerIdx(param1);
    return BY_ID.get(`TO_${l}`) ?? {
      id: `TO_${l}`,
      label: `TO(${l})`,
      category: 'layers',
      qmkCode: QK_TO | l,
      zmk: { behaviorHint: 'to_layer', param1: l, param2 },
    };
  }
  if (lower.includes('sticky_layer') || lower.includes('sticky layer') || lower === 'sl') {
    const l = resolveLayerIdx(param1);
    return BY_ID.get(`SL_${l}`) ?? {
      id: `SL_${l}`,
      label: `SL(${l})`,
      sublabel: 'One-Shot',
      category: 'layers',
      qmkCode: QK_ONE_SHOT_LAYER | l,
      zmk: { behaviorHint: 'sticky_layer', param1: l, param2 },
    };
  }
  if (lower.includes('layer_tap') || lower.includes('layer-tap') || lower.includes('layer tap') || lower === 'lt') {
    const l = resolveLayerIdx(param1);
    const tapAct = findCatalogKeyByZmkUsage(param2);
    if (tapAct) {
      return createLayerTapAction(l, tapAct);
    }
    return {
      id: `ZMK_LT_${l}_${param2}`,
      label: `LT(${l},0x${(param2 & 0xff).toString(16)})`,
      category: 'layers',
      qmkCode: QK_LAYER_TAP | ((l & 0x0f) << 8) | (param2 & 0xff),
      zmk: { behaviorHint: 'layer_tap', param1: l, param2 },
    };
  }
  if (lower.includes('mod_tap') || lower.includes('mod-tap') || lower.includes('mod tap') || lower === 'mt') {
    const modHidId = param1 & 0xff;
    const mod = MOD_TAP_OPTIONS.find((m) => m.hidModId === modHidId);
    const tapAct = findCatalogKeyByZmkUsage(param2);
    if (mod && tapAct) {
      return createModTapAction(mod, tapAct);
    }
    return {
      id: `ZMK_MT_${param1}_${param2}`,
      label: `MT(${mod?.shortLabel ?? param1.toString(16)},${tapAct?.label ?? (param2 & 0xff).toString(16)})`,
      category: 'mods',
      qmkCode: mod ? QK_MOD_TAP | (mod.qmkModMask << 8) | (param2 & 0xff) : QK_NO,
      zmk: { behaviorHint: 'mod_tap', param1, param2 },
    };
  }
  if (lower.includes('sticky_key') || lower.includes('sticky key') || lower === 'sk') {
    const modHidId = param1 & 0xff;
    const mod = MOD_TAP_OPTIONS.find((m) => m.hidModId === modHidId);
    if (mod) {
      return BY_ID.get(`SK_${mod.id}`)!;
    }
  }
  if (lower.includes('bluetooth')) {
    if (param1 === 0) return BY_ID.get('ZMK_BT_CLR')!;
    if (param1 === 1) return BY_ID.get('ZMK_BT_NXT')!;
    if (param1 === 2) return BY_ID.get('ZMK_BT_PRV')!;
    if (param1 === 3) return BY_ID.get(`ZMK_BT${param2}`) ?? BY_ID.get('ZMK_BT0')!;
    if (param1 === 4) return BY_ID.get('ZMK_BT_CLR_ALL')!;
    return {
      id: `ZMK_BT_${param1}_${param2}`,
      label: `BT(${param1},${param2})`,
      category: 'zmk',
      qmkCode: QK_KB + 5,
      zmk: { behaviorHint: 'bluetooth', param1, param2 },
    };
  }
  if (lower.includes('output')) {
    if (param1 === 1) return BY_ID.get('ZMK_OUT_USB')!;
    if (param1 === 2) return BY_ID.get('ZMK_OUT_BLE')!;
    return BY_ID.get('ZMK_OUT_TOG')!;
  }
  if (lower.includes('mouse_key') || lower.includes('mouse key') || lower === 'mkp') {
    return (
      KEYCODE_CATALOG.find((k) => k.zmk?.behaviorHint === 'mouse_key_press' && k.zmk.param1 === param1) ?? {
        id: `MKP_${param1}`,
        label: `MBtn${param1}`,
        category: 'media',
        qmkCode: 0xd0 + param1,
        zmk: { behaviorHint: 'mouse_key_press', param1, param2 },
      }
    );
  }
  if (lower.includes('mouse_move') || lower.includes('mouse move') || lower === 'mmv') {
    const matched = KEYCODE_CATALOG.find(
      (k) => k.zmk?.behaviorHint === 'mouse_move' && k.zmk.param1 === (param1 >>> 0),
    );
    if (matched) return matched;
  }
  if (lower.includes('mouse_scroll') || lower.includes('mouse scroll') || lower === 'msc') {
    const matched = KEYCODE_CATALOG.find(
      (k) => k.zmk?.behaviorHint === 'mouse_scroll' && k.zmk.param1 === (param1 >>> 0),
    );
    if (matched) return matched;
  }

  // Key press (&kp)
  const matched = findCatalogKeyByZmkUsage(param1);
  if (matched) return matched;

  const usageId = param1 & 0xffff;
  const matchedPlain = BY_QMK.get(usageId);
  if (matchedPlain && (param1 & 0x00ff0000) === (ZMK_PAGE_KEY << 16)) {
    return {
      ...matchedPlain,
      zmk: { behaviorHint: 'key_press', param1, param2 },
    };
  }

  return {
    id: `ZMK_${behaviorName}_${param1}`,
    label: `${behaviorName.slice(0, 6)}(${param1.toString(16)})`,
    category: 'special',
    qmkCode: QK_NO,
    zmk: { behaviorHint: behaviorName, param1, param2 },
  };
}

const ZH_ACTION_OVERRIDES: Record<string, { label?: string; sublabel?: string }> = {
  KC_NO: { label: '空 (None)', sublabel: '无动作' },
  KC_TRNS: { label: '▽ 穿透', sublabel: 'Trans' },
  KC_MUTE: { sublabel: '静音' },
  KC_VOLU: { sublabel: '音量+' },
  KC_VOLD: { sublabel: '音量-' },
  KC_MNXT: { sublabel: '下一曲' },
  KC_MPRV: { sublabel: '上一曲' },
  KC_MSTP: { sublabel: '停止' },
  KC_MPLY: { sublabel: '播放/暂停' },
  KC_MFFD: { sublabel: '快进' },
  KC_MRWD: { sublabel: '快退' },
  KC_MAIL: { sublabel: '邮件' },
  KC_CALC: { sublabel: '计算器' },
  KC_BRIU: { sublabel: '亮度+' },
  KC_BRID: { sublabel: '亮度-' },
  KC_BTN1: { sublabel: '鼠标左键' },
  KC_BTN2: { sublabel: '鼠标右键' },
  KC_BTN3: { sublabel: '鼠标中键' },
  KC_BTN4: { sublabel: '鼠标后退' },
  KC_BTN5: { sublabel: '鼠标前进' },
  KC_MS_U: { sublabel: '鼠标上移' },
  KC_MS_D: { sublabel: '鼠标下移' },
  KC_MS_L: { sublabel: '鼠标左移' },
  KC_MS_R: { sublabel: '鼠标右移' },
  KC_WH_U: { sublabel: '滚轮上' },
  KC_WH_D: { sublabel: '滚轮下' },
  KC_WH_L: { sublabel: '滚轮左' },
  KC_WH_R: { sublabel: '滚轮右' },
  ZMK_BT0: { sublabel: '蓝牙1' },
  ZMK_BT1: { sublabel: '蓝牙2' },
  ZMK_BT2: { sublabel: '蓝牙3' },
  ZMK_BT3: { sublabel: '蓝牙4' },
  ZMK_BT4: { sublabel: '蓝牙5' },
  ZMK_BT_CLR: { sublabel: '清除当前配对' },
  ZMK_BT_CLR_ALL: { sublabel: '清除全部蓝牙' },
  ZMK_BT_NXT: { sublabel: '下一蓝牙通道' },
  ZMK_BT_PRV: { sublabel: '上一蓝牙通道' },
  ZMK_OUT_USB: { sublabel: '切到 USB' },
  ZMK_OUT_BLE: { sublabel: '切到蓝牙' },
  ZMK_OUT_TOG: { sublabel: 'USB/BLE切换' },
  ZMK_EP_TOG: { sublabel: '外设供电开关' },
  QK_BOOT: { sublabel: '进DFU' },
  QK_RBT: { sublabel: '软重启' },
  QK_CW: { sublabel: '单词大写' },
  QK_REP: { sublabel: '重复上键' },
  QK_GESC: { sublabel: 'Esc / ~' },
  STUDIO_UNLOCK: { sublabel: 'Studio解锁' },
  ZMK_SOFT_OFF: { sublabel: '软关机' },
};

/** Returns UI-localized primary/secondary labels for any key action. */
export function formatActionLabels(
  action: UnifiedKeyAction,
  locale: Locale,
): { label: string; sublabel?: string } {
  if (locale !== 'zh') {
    return { label: action.label, sublabel: action.sublabel };
  }
  const exact = ZH_ACTION_OVERRIDES[action.id];
  if (exact) {
    return {
      label: exact.label ?? action.label,
      sublabel: exact.sublabel ?? action.sublabel,
    };
  }
  if (action.id.startsWith('MO_')) return { label: action.label, sublabel: '按住切层' };
  if (action.id.startsWith('TG_')) return { label: action.label, sublabel: '开关层' };
  if (action.id.startsWith('TO_')) return { label: action.label, sublabel: '直达层' };
  if (action.id.startsWith('SL_')) return { label: action.label, sublabel: '单次切层' };
  if (action.id.startsWith('LT_') || action.id.startsWith('ZMK_LT_')) {
    return { label: action.label, sublabel: '轻按/长按切层' };
  }
  if (action.id.startsWith('MT_') || action.id.startsWith('ZMK_MT_')) {
    return { label: action.label, sublabel: '轻按/长按修饰' };
  }
  if (action.id.startsWith('SK_')) {
    return { label: action.label, sublabel: '单次修饰' };
  }
  if (action.id.startsWith('MACRO_')) {
    return { label: action.label, sublabel: `宏 ${action.id.slice(6)}` };
  }
  if (action.id.startsWith('TD_')) {
    return { label: action.label, sublabel: `连击 ${action.id.slice(3)}` };
  }
  return { label: action.label, sublabel: action.sublabel };
}

/** Checks whether a catalog action is supported by the active firmware capabilities. */
export function isActionSupported(
  action: UnifiedKeyAction,
  capabilities?: UnifiedCapabilities,
): { supported: boolean; reason?: string } {
  if (!capabilities) return { supported: true };
  if (action.id.startsWith('MACRO_') && !capabilities.hasMacros) {
    return { supported: false, reason: 'Macros M() not supported' };
  }
  if (action.id.startsWith('TD_') && !capabilities.hasTapDance) {
    return { supported: false, reason: 'Tap Dance TD() not supported' };
  }
  if (
    (action.id === 'STUDIO_UNLOCK' || action.id === 'ZMK_SOFT_OFF') &&
    !capabilities.supportsLayerMgmt
  ) {
    return { supported: false, reason: 'Only supported on ZMK Studio / DYA firmware' };
  }
  return { supported: true };
}
