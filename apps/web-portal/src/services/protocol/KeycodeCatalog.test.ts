import { describe, expect, it } from 'vitest';
import {
  QK_BOOTLOADER,
  QK_KB,
  QK_MOMENTARY,
  findActionById,
  formatActionLabels,
  isActionSupported,
  qmkCodeToAction,
  zmkBindingToAction,
  zmkKeyUsage,
} from './KeycodeCatalog';
import type { UnifiedCapabilities } from './types';

describe('KeycodeCatalog', () => {
  it('maps QMK keycodes to unified actions', () => {
    expect(qmkCodeToAction(0x04).id).toBe('KC_A');
    expect(qmkCodeToAction(QK_MOMENTARY | 1).id).toBe('MO_1');
    expect(qmkCodeToAction(QK_BOOTLOADER).id).toBe('QK_BOOT');
    expect(qmkCodeToAction(QK_KB + 5).id).toBe('ZMK_BT_CLR');
  });

  it('maps ZMK Studio bindings to unified actions', () => {
    expect(zmkBindingToAction('Key Press', zmkKeyUsage(0x04), 0).id).toBe('KC_A');
    expect(zmkBindingToAction('Momentary Layer', 2, 0).id).toBe('MO_2');
    expect(zmkBindingToAction('Transparent', 0, 0).id).toBe('KC_TRNS');
    expect(zmkBindingToAction('Bluetooth', 3, 1).id).toBe('ZMK_BT1');
    expect(zmkBindingToAction('Bootloader', 0, 0).id).toBe('QK_BOOT');
  });

  it('preserves bidirectional ZMK and QMK metadata on catalog items', () => {
    const space = findActionById('KC_SPC');
    expect(space?.qmkCode).toBe(0x2c);
    expect(space?.zmk?.param1).toBe(zmkKeyUsage(0x2c));
  });

  it('reports macro and tap-dance availability from capabilities', () => {
    const dyaCaps: UnifiedCapabilities = {
      hasEncoders: true,
      hasMacros: true,
      hasTapDance: false,
      hasCombos: true,
      hasKeyOverrides: false,
      hasDyaExtensions: true,
      supportsLayerMgmt: true,
      requiresExplicitSave: true,
      comboTriggerMode: 'position',
      transportLabel: 'DYA',
    };
    const m0 = findActionById('MACRO_0')!;
    const td0 = findActionById('TD_0')!;
    const keyA = findActionById('KC_A')!;

    expect(isActionSupported(m0, dyaCaps).supported).toBe(true);
    expect(isActionSupported(td0, dyaCaps).supported).toBe(false);
    expect(isActionSupported(keyA, dyaCaps).supported).toBe(true);
  });

  it('localizes action labels and sublabels between EN and ZH', () => {
    const boot = findActionById('QK_BOOT')!;
    const none = findActionById('KC_NO')!;
    const mo1 = findActionById('MO_1')!;

    expect(formatActionLabels(boot, 'en')).toEqual({ label: 'Boot', sublabel: 'DFU' });
    expect(formatActionLabels(boot, 'zh')).toEqual({ label: 'Boot', sublabel: '进DFU' });
    expect(formatActionLabels(none, 'en')).toEqual({ label: 'None', sublabel: 'No Op' });
    expect(formatActionLabels(none, 'zh')).toEqual({ label: '空 (None)', sublabel: '无动作' });
    expect(formatActionLabels(mo1, 'en').sublabel).toBe('Momentary');
    expect(formatActionLabels(mo1, 'zh').sublabel).toBe('按住切层');
  });
});
