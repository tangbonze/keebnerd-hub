import { describe, expect, it } from 'vitest';
import {
  SOFLE_FTV_MATRIX_TO_POS,
  SOFLE_MATRIX_COLS,
  SOFLE_MATRIX_ROWS,
  SOFLE_POS_TO_MATRIX,
  createSoflePreviewLayers,
} from '../../data/layouts/sofle';
import { decodeVialKeymapBuffer } from './VialProtocolAdapter';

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
});
