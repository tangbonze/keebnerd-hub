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
export const QK_BOOTLOADER = 0x7c00;
export const QK_REBOOT = 0x7c01;
export const QK_CAPS_WORD = 0x7c73;
export const QK_KB = 0x7e00;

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
  { id: 'KC_PLUS', label: '+', category: 'basic', qmkCode: QK_LSFT | 0x2e, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2e) | 0x02000000, param2: 0 } },
  { id: 'KC_LCBR', label: '{', category: 'basic', qmkCode: QK_LSFT | 0x2f, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x2f) | 0x02000000, param2: 0 } },
  { id: 'KC_RCBR', label: '}', category: 'basic', qmkCode: QK_LSFT | 0x30, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x30) | 0x02000000, param2: 0 } },
  { id: 'KC_PIPE', label: '|', category: 'basic', qmkCode: QK_LSFT | 0x31, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x31) | 0x02000000, param2: 0 } },
  { id: 'KC_COLN', label: ':', category: 'basic', qmkCode: QK_LSFT | 0x33, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x33) | 0x02000000, param2: 0 } },

  // F1-F12
  ...Array.from({ length: 12 }, (_, i) => ({
    id: `KC_F${i + 1}`,
    label: `F${i + 1}`,
    category: 'nav' as const,
    qmkCode: 0x3a + i,
    zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x3a + i), param2: 0 },
  })),

  // Navigation & Editing
  { id: 'KC_PSCR', label: 'PrtSc', category: 'nav', qmkCode: 0x46, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0x46), param2: 0 } },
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

  // Modifiers
  { id: 'KC_LCTL', label: 'LCtrl', category: 'mods', qmkCode: 0xe0, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe0), param2: 0 } },
  { id: 'KC_LSFT', label: 'LShift', category: 'mods', qmkCode: 0xe1, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe1), param2: 0 } },
  { id: 'KC_LALT', label: 'LAlt', category: 'mods', qmkCode: 0xe2, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe2), param2: 0 } },
  { id: 'KC_LGUI', label: 'LGui', sublabel: 'Cmd/Win', category: 'mods', qmkCode: 0xe3, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe3), param2: 0 } },
  { id: 'KC_RCTL', label: 'RCtrl', category: 'mods', qmkCode: 0xe4, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe4), param2: 0 } },
  { id: 'KC_RSFT', label: 'RShift', category: 'mods', qmkCode: 0xe5, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe5), param2: 0 } },
  { id: 'KC_RALT', label: 'RAlt', category: 'mods', qmkCode: 0xe6, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe6), param2: 0 } },
  { id: 'KC_RGUI', label: 'RGui', category: 'mods', qmkCode: 0xe7, zmk: { behaviorHint: 'key_press', param1: zmkKeyUsage(0xe7), param2: 0 } },

  // Layers (0..5)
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
  ...Array.from({ length: 4 }, (_, l) => ({
    id: `TO_${l}`,
    label: `TO(${l})`,
    sublabel: 'To Layer',
    category: 'layers' as const,
    qmkCode: QK_TO | l,
    zmk: { behaviorHint: 'to_layer', param1: l, param2: 0 },
  })),

  // Media & Mouse (QMK 0xA8..0xBE consumer + 0xD1..0xD5 mouse)
  { id: 'KC_MUTE', label: 'Mute', sublabel: 'Audio', category: 'media', qmkCode: 0xa8, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xe2), param2: 0 } },
  { id: 'KC_VOLU', label: 'Vol+', sublabel: 'Vol Up', category: 'media', qmkCode: 0xa9, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xe9), param2: 0 } },
  { id: 'KC_VOLD', label: 'Vol-', sublabel: 'Vol Dn', category: 'media', qmkCode: 0xaa, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xea), param2: 0 } },
  { id: 'KC_MNXT', label: 'Next', sublabel: 'Track+', category: 'media', qmkCode: 0xab, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xb5), param2: 0 } },
  { id: 'KC_MPRV', label: 'Prev', sublabel: 'Track-', category: 'media', qmkCode: 0xac, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xb6), param2: 0 } },
  { id: 'KC_MPLY', label: 'Play', sublabel: 'Pause', category: 'media', qmkCode: 0xae, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0xcd), param2: 0 } },
  { id: 'KC_BRIU', label: 'Bri+', sublabel: 'Bright+', category: 'media', qmkCode: 0xbd, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0x6f), param2: 0 } },
  { id: 'KC_BRID', label: 'Bri-', sublabel: 'Bright-', category: 'media', qmkCode: 0xbe, zmk: { behaviorHint: 'key_press', param1: zmkConsumerUsage(0x70), param2: 0 } },
  { id: 'KC_BTN1', label: 'LClick', sublabel: 'Mouse L', category: 'media', qmkCode: 0xd1, zmk: { behaviorHint: 'mouse_key_press', param1: 1, param2: 0 } },
  { id: 'KC_BTN2', label: 'RClick', sublabel: 'Mouse R', category: 'media', qmkCode: 0xd2, zmk: { behaviorHint: 'mouse_key_press', param1: 2, param2: 0 } },

  // ZMK / BLE / Bootloader (mapped to ft_vial customKeycodes QK_KB + n)
  { id: 'ZMK_BT0', label: 'BT 0', sublabel: 'Prof 1', category: 'zmk', qmkCode: QK_KB + 0, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 0 } },
  { id: 'ZMK_BT1', label: 'BT 1', sublabel: 'Prof 2', category: 'zmk', qmkCode: QK_KB + 1, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 1 } },
  { id: 'ZMK_BT2', label: 'BT 2', sublabel: 'Prof 3', category: 'zmk', qmkCode: QK_KB + 2, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 2 } },
  { id: 'ZMK_BT3', label: 'BT 3', sublabel: 'Prof 4', category: 'zmk', qmkCode: QK_KB + 3, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 3 } },
  { id: 'ZMK_BT4', label: 'BT 4', sublabel: 'Prof 5', category: 'zmk', qmkCode: QK_KB + 4, zmk: { behaviorHint: 'bluetooth', param1: 3, param2: 4 } },
  { id: 'ZMK_BT_CLR', label: 'BT Clr', sublabel: 'Clear', category: 'zmk', qmkCode: QK_KB + 5, zmk: { behaviorHint: 'bluetooth', param1: 0, param2: 0 } },
  { id: 'ZMK_OUT_TOG', label: 'OUT Tog', sublabel: 'USB/BLE', category: 'zmk', qmkCode: QK_KB + 11, zmk: { behaviorHint: 'outputs', param1: 2, param2: 0 } },
  { id: 'QK_BOOT', label: 'Boot', sublabel: 'DFU', category: 'zmk', qmkCode: QK_BOOTLOADER, zmk: { behaviorHint: 'bootload', param1: 0, param2: 0 } },
  { id: 'QK_RBT', label: 'Reset', sublabel: 'Reboot', category: 'zmk', qmkCode: QK_REBOOT, zmk: { behaviorHint: 'sysreset', param1: 0, param2: 0 } },
  { id: 'QK_CW', label: 'CapsW', sublabel: 'CapsWord', category: 'zmk', qmkCode: QK_CAPS_WORD, zmk: { behaviorHint: 'caps_word', param1: 0, param2: 0 } },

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
const BY_QMK = new Map<number, UnifiedKeyAction>(KEYCODE_CATALOG.map((k) => [k.qmkCode, k]));

export function findActionById(id: string): UnifiedKeyAction | undefined {
  return BY_ID.get(id);
}

export function qmkCodeToAction(kc: number): UnifiedKeyAction {
  const exact = BY_QMK.get(kc);
  if (exact) return exact;

  if (kc >= QK_LAYER_TAP && kc < QK_LAYER_TAP + 0x1000) {
    const layer = (kc >> 8) & 0x0f;
    const tap = BY_QMK.get(kc & 0xff)?.label ?? `0x${(kc & 0xff).toString(16)}`;
    return {
      id: `LT_${layer}_${kc & 0xff}`,
      label: `LT(${layer},${tap})`,
      category: 'layers',
      qmkCode: kc,
    };
  }

  if (kc >= QK_MOD_TAP && kc < QK_MOD_TAP + 0x2000) {
    const tap = BY_QMK.get(kc & 0xff)?.label ?? `0x${(kc & 0xff).toString(16)}`;
    return {
      id: `MT_${kc}`,
      label: `MT(${tap})`,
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

export function zmkBindingToAction(
  behaviorName: string,
  param1: number,
  param2: number,
): UnifiedKeyAction {
  const lower = behaviorName.toLowerCase();

  if (lower.includes('trans')) return BY_ID.get('KC_TRNS')!;
  if (lower.includes('none')) return BY_ID.get('KC_NO')!;
  if (lower.includes('boot')) return BY_ID.get('QK_BOOT')!;
  if (lower.includes('reset')) return BY_ID.get('QK_RBT')!;
  if (lower.includes('caps')) return BY_ID.get('QK_CW')!;

  if (lower.includes('momentary') || lower === 'mo') {
    return BY_ID.get(`MO_${param1}`) ?? {
      id: `MO_${param1}`,
      label: `MO(${param1})`,
      category: 'layers',
      qmkCode: QK_MOMENTARY | param1,
      zmk: { behaviorHint: 'momentary_layer', param1, param2 },
    };
  }
  if (lower.includes('toggle_layer') || lower === 'tog') {
    return BY_ID.get(`TG_${param1}`) ?? {
      id: `TG_${param1}`,
      label: `TG(${param1})`,
      category: 'layers',
      qmkCode: QK_TOGGLE_LAYER | param1,
      zmk: { behaviorHint: 'toggle_layer', param1, param2 },
    };
  }
  if (lower.includes('to_layer') || lower === 'to') {
    return BY_ID.get(`TO_${param1}`) ?? {
      id: `TO_${param1}`,
      label: `TO(${param1})`,
      category: 'layers',
      qmkCode: QK_TO | param1,
      zmk: { behaviorHint: 'to_layer', param1, param2 },
    };
  }
  if (lower.includes('layer_tap') || lower === 'lt') {
    const tapLabel =
      KEYCODE_CATALOG.find((k) => k.zmk?.behaviorHint === 'key_press' && k.zmk.param1 === param2)
        ?.label ?? `0x${(param2 & 0xff).toString(16)}`;
    return {
      id: `ZMK_LT_${param1}_${param2}`,
      label: `LT(${param1},${tapLabel})`,
      category: 'layers',
      qmkCode: QK_LAYER_TAP | ((param1 & 0x0f) << 8) | (param2 & 0xff),
      zmk: { behaviorHint: 'layer_tap', param1, param2 },
    };
  }
  if (lower.includes('bluetooth')) {
    if (param1 === 0) return BY_ID.get('ZMK_BT_CLR')!;
    if (param1 === 3) return BY_ID.get(`ZMK_BT${param2}`) ?? BY_ID.get('ZMK_BT0')!;
    return {
      id: `ZMK_BT_${param1}_${param2}`,
      label: `BT(${param1},${param2})`,
      category: 'zmk',
      qmkCode: QK_KB + 5,
      zmk: { behaviorHint: 'bluetooth', param1, param2 },
    };
  }
  if (lower.includes('output')) {
    return BY_ID.get('ZMK_OUT_TOG')!;
  }
  if (lower.includes('mouse_key') || lower === 'mkp') {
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

  // Key press (&kp)
  const matched = KEYCODE_CATALOG.find(
    (k) => k.zmk?.behaviorHint === 'key_press' && k.zmk.param1 === param1,
  );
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
  KC_MPLY: { sublabel: '播放/暂停' },
  KC_BRIU: { sublabel: '亮度+' },
  KC_BRID: { sublabel: '亮度-' },
  KC_BTN1: { sublabel: '鼠标左键' },
  KC_BTN2: { sublabel: '鼠标右键' },
  ZMK_BT0: { sublabel: '蓝牙1' },
  ZMK_BT1: { sublabel: '蓝牙2' },
  ZMK_BT2: { sublabel: '蓝牙3' },
  ZMK_BT3: { sublabel: '蓝牙4' },
  ZMK_BT4: { sublabel: '蓝牙5' },
  ZMK_BT_CLR: { sublabel: '清除配对' },
  ZMK_OUT_TOG: { sublabel: 'USB/BLE切换' },
  QK_BOOT: { sublabel: '进DFU' },
  QK_RBT: { sublabel: '软重启' },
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
  return { supported: true };
}
