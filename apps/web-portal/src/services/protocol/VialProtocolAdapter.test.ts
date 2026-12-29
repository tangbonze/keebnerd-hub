import { describe, expect, it, vi } from 'vitest';
import {
  SOFLE_FTV_MATRIX_TO_POS,
  SOFLE_MATRIX_COLS,
  SOFLE_MATRIX_ROWS,
  SOFLE_POS_TO_MATRIX,
  createSoflePreviewLayers,
} from '../../data/layouts/sofle';
import {
  CORNE_FTV_MATRIX_TO_POS,
  CORNE_MATRIX_COLS,
  CORNE_MATRIX_ROWS,
  CORNE_POS_TO_MATRIX,
  createCornePreviewLayers,
} from '../../data/layouts/corne';
import {
  SILAKKA54_FTV_MATRIX_TO_POS,
  SILAKKA54_MATRIX_COLS,
  SILAKKA54_MATRIX_ROWS,
  SILAKKA54_POS_TO_MATRIX,
  createSilakka54PreviewLayers,
} from '../../data/layouts/silakka54';
import {
  LILY58_FTV_MATRIX_TO_POS,
  LILY58_MATRIX_COLS,
  LILY58_MATRIX_ROWS,
  LILY58_POS_TO_MATRIX,
  createLily58PreviewLayers,
} from '../../data/layouts/lily58';
import { findActionById } from './KeycodeCatalog';
import {
  decodeVialCombo,
  decodeVialKeymapBuffer,
  decodeVialMacroBuffer,
  decodeVialMatrixState,
  decodeVialTapDance,
  encodeVialCombo,
  encodeVialMacroBuffer,
  encodeVialTapDance,
  VialProtocolAdapter,
} from './VialProtocolAdapter';

describe('Vial trackball options', () => {
  it('preserves unrelated layout bits, sends big-endian values, and verifies the write', async () => {
    const adapter = new VialProtocolAdapter();
    const transact = vi.spyOn(adapter as unknown as { transact: (payload: number[]) => Promise<Uint8Array> }, 'transact');
    transact.mockResolvedValueOnce(Uint8Array.from([2, 2, 0xab, 0, 0, 1]));
    transact.mockResolvedValueOnce(Uint8Array.from([3, 2]));
    transact.mockResolvedValueOnce(Uint8Array.from([2, 2, 0xab, 0x12, 0x34, 0x56]));
    await expect(adapter.writeTrackballOptions(0x123456)).resolves.toBe(0xab123456);
    expect(transact.mock.calls[1][0]).toEqual([3, 2, 0xab, 0x12, 0x34, 0x56]);
  });

  it('rejects unrecognized replies without writing', async () => {
    const adapter = new VialProtocolAdapter();
    const transact = vi.spyOn(adapter as unknown as { transact: (payload: number[]) => Promise<Uint8Array> }, 'transact');
    transact.mockResolvedValue(Uint8Array.from([0xff, 2, 0, 0, 0, 0]));
    await expect(adapter.writeTrackballOptions(1)).rejects.toThrow();
    expect(transact).toHaveBeenCalledTimes(1);
  });
});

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

  it('has complete 1:1 mapping for all 42 Corne key positions and handles -1 matrix slots', () => {
    expect(CORNE_FTV_MATRIX_TO_POS).toHaveLength(CORNE_MATRIX_ROWS * CORNE_MATRIX_COLS);
    expect(CORNE_POS_TO_MATRIX.size).toBe(42);
    const preview = createCornePreviewLayers();
    expect(preview).toHaveLength(4);
    expect(preview[0].bindings).toHaveLength(42);

    const perLayer = CORNE_MATRIX_ROWS * CORNE_MATRIX_COLS * 2;
    const buf = new Uint8Array(perLayer);
    // Matrix index 0 -> pos 0 ('TAB' = 0x002B)
    buf[0] = 0x00;
    buf[1] = 0x2b;
    // Matrix index 47 (row 7, col 5 -> pos 39 'ENT' = 0x0028)
    buf[47 * 2] = 0x00;
    buf[47 * 2 + 1] = 0x28;

    const layers = decodeVialKeymapBuffer(
      buf,
      1,
      CORNE_MATRIX_ROWS,
      CORNE_MATRIX_COLS,
      CORNE_FTV_MATRIX_TO_POS,
      42,
    );
    expect(layers[0]).toHaveLength(42);
    expect(layers[0][0].id).toBe('KC_TAB');
    expect(layers[0][39].id).toBe('KC_ENT');
  });

  it('has complete 1:1 mapping for Silakka54 (54 keys) and Lily58 (58 keys)', () => {
    expect(SILAKKA54_FTV_MATRIX_TO_POS).toHaveLength(SILAKKA54_MATRIX_ROWS * SILAKKA54_MATRIX_COLS);
    expect(SILAKKA54_POS_TO_MATRIX.size).toBe(54);
    expect(createSilakka54PreviewLayers()[0].bindings).toHaveLength(54);

    const sBuf = new Uint8Array(SILAKKA54_MATRIX_ROWS * SILAKKA54_MATRIX_COLS * 2);
    sBuf[59 * 2] = 0x00;
    sBuf[59 * 2 + 1] = 0x2c; // index 59 -> pos 51 Space
    const sLayers = decodeVialKeymapBuffer(
      sBuf,
      1,
      SILAKKA54_MATRIX_ROWS,
      SILAKKA54_MATRIX_COLS,
      SILAKKA54_FTV_MATRIX_TO_POS,
      54,
    );
    expect(sLayers[0]).toHaveLength(54);
    expect(sLayers[0][51].id).toBe('KC_SPC');

    expect(LILY58_FTV_MATRIX_TO_POS).toHaveLength(LILY58_MATRIX_ROWS * LILY58_MATRIX_COLS);
    expect(LILY58_POS_TO_MATRIX.size).toBe(58);
    expect(createLily58PreviewLayers()[0].bindings).toHaveLength(58);

    const lBuf = new Uint8Array(LILY58_MATRIX_ROWS * LILY58_MATRIX_COLS * 2);
    lBuf[59 * 2] = 0x00;
    lBuf[59 * 2 + 1] = 0x30; // index 59 -> pos 43 ']'
    const lLayers = decodeVialKeymapBuffer(
      lBuf,
      1,
      LILY58_MATRIX_ROWS,
      LILY58_MATRIX_COLS,
      LILY58_FTV_MATRIX_TO_POS,
      58,
    );
    expect(lLayers[0]).toHaveLength(58);
    expect(lLayers[0][43].id).toBe('KC_RBRC');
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

  it('decodes Vial switch matrix bitmasks into physical key positions', () => {
    const rsp = new Uint8Array(32);
    rsp[0] = 0x02;
    rsp[1] = 0x03;
    // Sofle: matrixCols=6 => bytesPerRow=1. Row 0 bit 0 -> pos 0, row 5 bit 0 -> pos 11
    rsp[2] = 0x01;
    rsp[7] = 0x01;
    expect(
      decodeVialMatrixState(rsp, SOFLE_MATRIX_ROWS, SOFLE_MATRIX_COLS, SOFLE_FTV_MATRIX_TO_POS),
    ).toEqual([0, 11]);
  });
});
