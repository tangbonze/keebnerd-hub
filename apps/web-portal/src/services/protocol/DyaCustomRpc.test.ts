import * as _m0 from 'protobufjs/minimal';
import { describe, expect, it } from 'vitest';
import {
  decodeCustomListResponse,
  decodeDyaListCombosResponse,
  encodeDyaAppendMacroStepRequest,
  encodeDyaListCombosRequest,
  encodeDyaSetComboRequest,
  parseTopResponseFrame,
} from './DyaCustomRpc';

describe('DyaCustomRpc protobuf codecs', () => {
  it('decodes zmk.custom.ListCustomSubsystemResponse', () => {
    const sub1 = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(3)
      .uint32((2 << 3) | 2).string('cormoran__runtime_combo')
      .finish();
    const listRsp = _m0.Writer.create().uint32((1 << 3) | 2).bytes(sub1).finish();
    const customRsp = _m0.Writer.create().uint32((1 << 3) | 2).bytes(listRsp).finish();
    const reqRsp = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(0)
      .uint32((100 << 3) | 2).bytes(customRsp)
      .finish();
    const topRsp = _m0.Writer.create().uint32((1 << 3) | 2).bytes(reqRsp).finish();

    expect(decodeCustomListResponse(topRsp)).toEqual([
      { index: 3, identifier: 'cormoran__runtime_combo' },
    ]);
  });

  it('encodes and decodes DYA combo & macro messages', () => {
    expect(encodeDyaListCombosRequest().length).toBeGreaterThan(0);

    const setBytes = encodeDyaSetComboRequest({
      index: 0,
      name: 'Esc',
      keyPositions: [31, 32],
      behaviorId: 1,
      param1: 0x070029,
      param2: 0,
      layerMask: 0,
      enabled: true,
      timeoutMs: 50,
    });
    expect(setBytes.length).toBeGreaterThan(5);

    // Build mock ListCombosResponse payload (field 2 -> Combo field 1)
    const beh = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(1)
      .uint32((2 << 3) | 0).uint32(0x070029)
      .finish();
    const pos = _m0.Writer.create().uint32(31).uint32(32).finish();
    const combo = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(0)
      .uint32((2 << 3) | 2).string('Esc')
      .uint32((3 << 3) | 2).bytes(pos)
      .uint32((4 << 3) | 2).bytes(beh)
      .uint32((8 << 3) | 0).bool(true)
      .uint32((9 << 3) | 0).uint32(45)
      .finish();
    const listCombos = _m0.Writer.create().uint32((1 << 3) | 2).bytes(combo).finish();
    const respPayload = _m0.Writer.create().uint32((2 << 3) | 2).bytes(listCombos).finish();

    const decoded = decodeDyaListCombosResponse(respPayload);
    expect(decoded).toHaveLength(1);
    expect(decoded[0]).toMatchObject({
      index: 0,
      name: 'Esc',
      keyPositions: [31, 32],
      param1: 0x070029,
      enabled: true,
      timeoutMs: 45,
    });

    const macroStepBytes = encodeDyaAppendMacroStepRequest(0, { type: 'delay', ms: 100 });
    expect(macroStepBytes.length).toBeGreaterThan(2);
  });

  it('defaults omitted proto3 request_id to 0 when Response.request_response is present', () => {
    // Empty RequestResponse (request_id = 0 omitted by nanopb in proto3)
    const rspOmittedId = _m0.Writer.create()
      .uint32((1 << 3) | 2)
      .bytes(new Uint8Array(0))
      .finish();
    expect(parseTopResponseFrame(rspOmittedId)).toEqual({ isNotification: false, requestId: 0 });

    const reqRspExplicit = _m0.Writer.create().uint32((1 << 3) | 0).uint32(7).finish();
    const rspExplicit = _m0.Writer.create().uint32((1 << 3) | 2).bytes(reqRspExplicit).finish();
    expect(parseTopResponseFrame(rspExplicit)).toEqual({ isNotification: false, requestId: 7 });
  });
});
