import { describe, expect, it } from 'vitest';
import { KEYBOARD_LAYOUTS } from '../../data/layouts';
import {
  HOLD_TAP_KEY_OPTIONS,
  KEYCODE_CATALOG,
  MOD_TAP_OPTIONS,
  QK_BOOTLOADER,
  QK_KB,
  QK_LAYER_TAP,
  QK_MOD_TAP,
  QK_MOMENTARY,
  createLayerTapAction,
  createModTapAction,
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
      supportsPhysicalLayoutSwitch: true,
      supportsQmkSettings: false,
      supportsBleMgmt: true,
      supportsKeyTester: true,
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

  it('supports Layer-Tap (LT), Mod-Tap (MT), Sticky Mod/Layer, and corrected OUT_TOG constants', () => {
    const lt = createLayerTapAction(2, findActionById('KC_BSPC')!);
    expect(lt.qmkCode).toBe(QK_LAYER_TAP | (2 << 8) | 0x2a);
    expect(lt.zmk).toEqual({ behaviorHint: 'layer_tap', param1: 2, param2: zmkKeyUsage(0x2a) });
    expect(qmkCodeToAction(lt.qmkCode).id).toBe(lt.id);
    expect(zmkBindingToAction('Layer-Tap', 2, zmkKeyUsage(0x2a)).id).toBe(lt.id);

    const mt = createModTapAction(MOD_TAP_OPTIONS[0], findActionById('KC_ESC')!);
    expect(mt.qmkCode).toBe(QK_MOD_TAP | (0x01 << 8) | 0x29);
    expect(mt.zmk).toEqual({ behaviorHint: 'mod_tap', param1: zmkKeyUsage(0xe0), param2: zmkKeyUsage(0x29) });
    expect(qmkCodeToAction(mt.qmkCode).id).toBe(mt.id);
    expect(zmkBindingToAction('Mod-Tap', zmkKeyUsage(0xe0), zmkKeyUsage(0x29)).id).toBe(mt.id);

    expect(findActionById('ZMK_OUT_TOG')?.zmk?.param1).toBe(0);
    expect(findActionById('ZMK_OUT_USB')?.zmk?.param1).toBe(1);
    expect(findActionById('ZMK_OUT_BLE')?.zmk?.param1).toBe(2);
    expect(zmkBindingToAction('Outputs', 0, 0).id).toBe('ZMK_OUT_TOG');
    expect(zmkBindingToAction('Outputs', 1, 0).id).toBe('ZMK_OUT_USB');
    expect(zmkBindingToAction('Outputs', 2, 0).id).toBe('ZMK_OUT_BLE');

    expect(findActionById('KC_UNDS')?.id).toBe('KC_UNDS');
    expect(findActionById('KC_TILD')?.id).toBe('KC_TILD');
    expect(findActionById('KC_COPY')?.qmkCode).toBe(0x7c);
    expect(findActionById('SL_1')?.zmk?.behaviorHint).toBe('sticky_layer');
    expect(findActionById('SK_LSFT')?.zmk?.behaviorHint).toBe('sticky_key');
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
    expect(zmkBindingToAction('runtime_tapdance', 0, 0).id).toBe('TD_0');
    expect(zmkBindingToAction('rtd', 2, 0).id).toBe('TD_2');
  });

  it('contains zero CJK characters in any keycode or preview binding when locale is EN', () => {
    const cjk = /[\u4e00-\u9fff]/;

    for (const item of KEYCODE_CATALOG) {
      const en = formatActionLabels(item, 'en');
      expect(cjk.test(en.label), `${item.id} label: ${en.label}`).toBe(false);
      expect(cjk.test(en.sublabel ?? ''), `${item.id} sublabel: ${en.sublabel}`).toBe(false);
    }

    for (const tap of HOLD_TAP_KEY_OPTIONS) {
      const lt = createLayerTapAction(1, tap);
      const ltEn = formatActionLabels(lt, 'en');
      expect(cjk.test(ltEn.label)).toBe(false);
      expect(cjk.test(ltEn.sublabel ?? '')).toBe(false);

      const mt = createModTapAction(MOD_TAP_OPTIONS[0], tap);
      const mtEn = formatActionLabels(mt, 'en');
      expect(cjk.test(mtEn.label)).toBe(false);
      expect(cjk.test(mtEn.sublabel ?? '')).toBe(false);
    }

    for (const layout of Object.values(KEYBOARD_LAYOUTS)) {
      for (const layer of layout.createPreviewLayers()) {
        expect(cjk.test(layer.name)).toBe(false);
        for (const binding of layer.bindings) {
          const en = formatActionLabels(binding, 'en');
          expect(cjk.test(en.label), `${layout.id} L${layer.index} ${binding.id}`).toBe(false);
          expect(cjk.test(en.sublabel ?? ''), `${layout.id} L${layer.index} ${binding.id}`).toBe(
            false,
          );
        }
      }
    }
  });
});
