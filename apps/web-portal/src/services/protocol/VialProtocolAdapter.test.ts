import { describe, expect, it } from 'vitest';
import {
  SOFLE_FTV_MATRIX_TO_POS,
  SOFLE_MATRIX_COLS,
  SOFLE_MATRIX_ROWS,
  SOFLE_POS_TO_MATRIX,
  createSoflePreviewLayers,
} from '../../data/layouts/sofle';
import { findActionById } from './KeycodeCatalog';
import {
  decodeVialCombo,
  decodeVialKeymapBuffer,
  decodeVialMacroBuffer,
  decodeVialTapDance,
  encodeVialCombo,
  encodeVialMacroBuffer,
  encodeVialTapDance,
} from './VialProtocolAdapter';

describe('VialProtocolAdapter & Sofle matrix mapping', () => {
  it('decodes big-endian Vial flat buffer using ftv_matrix_to_pos', () => {
    const perLayer = SOFLE_MATRIX_ROWS * SOFLE_MATRIX_COLS * 2;
    const buf = new Uint8Array(perLayer);
    // Matrix index 0 -> pos 0 ('`' = 0x0035)
    buf[0] = 0x00;
    buf[1] = 0x35;
    // Matrix index 30 (row 5, col 0 -> pos 11 'BSPC' = 0x002A)
    buf[30 * 2] = 0x00;
    buf[30 * 2 + 1] = 0x2a;

    const layers = decodeVialKeymapBuffer(buf, 1);
    expect(layers[0][0].id).toBe('KC_GRV');
    expect(layers[0][11].id).toBe('KC_BSPC');
  });

  it('has complete 1:1 mapping for all 60 Sofle key positions', () => {
    expect(SOFLE_FTV_MATRIX_TO_POS).toHaveLength(60);
    expect(SOFLE_POS_TO_MATRIX.size).toBe(60);
    const preview = createSoflePreviewLayers();
    expect(preview).toHaveLength(4);
    expect(preview[0].bindings).toHaveLength(60);
  });

  it('round-trips Vial combos, tap dances, and macro buffers', () => {
    const comboBytes = new Uint8Array(
      encodeVialCombo({
        index: 0,
        mode: 'keycode',
        triggers: [findActionById('KC_J')!, findActionById('KC_K')!],
        keyPositions: [],
        output: findActionById('KC_ESC')!,
        enabled: true,
      }),
    );
    const decodedCombo = decodeVialCombo(0, comboBytes);
    expect(decodedCombo.triggers.map((t) => t.id)).toEqual(['KC_J', 'KC_K']);
    expect(decodedCombo.output.id).toBe('KC_ESC');
    expect(decodedCombo.enabled).toBe(true);

    const tdBytes = new Uint8Array(
      encodeVialTapDance({
        index: 1,
        onTap: findActionById('KC_A')!,
        onHold: findActionById('KC_LCTL')!,
        onDoubleTap: findActionById('KC_B')!,
        onTapHold: findActionById('KC_NO')!,
        tappingTerm: 220,
      }),
    );
    const decodedTd = decodeVialTapDance(1, tdBytes);
    expect(decodedTd.onTap.id).toBe('KC_A');
    expect(decodedTd.onHold.id).toBe('KC_LCTL');
    expect(decodedTd.tappingTerm).toBe(220);

    const macroBuf = encodeVialMacroBuffer(
      [
        {
          index: 0,
          name: 'Macro 0',
          steps: [
            { type: 'text', text: 'hi' },
            { type: 'delay', ms: 300 },
            { type: 'tap', action: findActionById('KC_ENT')! },
          ],
        },
        { index: 1, name: 'Macro 1', steps: [] },
      ],
      64,
    );
    const decodedMacros = decodeVialMacroBuffer(macroBuf, 2);
    expect(decodedMacros[0].steps[0]).toEqual({ type: 'text', text: 'hi' });
    expect(decodedMacros[0].steps[1]).toEqual({ type: 'delay', ms: 300 });
    expect(decodedMacros[0].steps[2]).toMatchObject({ type: 'tap' });
    expect(decodedMacros[1].steps).toEqual([]);
  });
});
