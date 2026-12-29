import * as _m0 from 'protobufjs/minimal';
import { describe, expect, it } from 'vitest';
import {
  decodeBleGetOutputPriorityResponse,
  decodeBleGetProfilesResponse,
  decodeBleGetSplitInfoResponse,
  decodeBleSuccessResponse,
  decodeCustomListResponse,
  decodeCustomNotification,
  decodeDyaListCombosResponse,
  decodeDyaTapDanceResponse,
  decodeInputStreamNotification,
  decodeRsrGetAllLayerBindingsResponse,
  decodeRsrGetSensorsResponse,
  decodeRsrSetBindingResponse,
  encodeBleGetProfilesRequest,
  encodeBleSetOutputPriorityRequest,
  encodeBleSetProfileNameRequest,
  encodeBleSwitchProfileRequest,
  encodeDyaAppendMacroStepRequest,
  encodeDyaListCombosRequest,
  encodeDyaSetComboRequest,
  encodeDyaTapDanceCreateRequest,
  encodeDyaTapDanceGetGlobalRequest,
  encodeDyaTapDanceGetRequest,
  encodeDyaTapDanceListRequest,
  encodeDyaTapDanceSetIntervalRequest,
  encodeDyaTapDanceSetRequest,
  encodeInputStreamDisableRequest,
  encodeInputStreamEnableRequest,
  encodeRsrGetAllLayerBindingsRequest,
  encodeRsrGetSensorsRequest,
  encodeRsrSetLayerBindingRequest,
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

  it('encodes and decodes cormoran.runtime_tapdance protobuf messages', () => {
    expect(encodeDyaTapDanceGetGlobalRequest().length).toBeGreaterThan(0);
    expect(encodeDyaTapDanceListRequest(0, false).length).toBeGreaterThan(0);
    expect(encodeDyaTapDanceGetRequest(0).length).toBeGreaterThan(0);
    expect(encodeDyaTapDanceCreateRequest('Nav', false).length).toBeGreaterThan(0);
    expect(encodeDyaTapDanceSetIntervalRequest(220, true).length).toBeGreaterThan(2);

    // Clear binding still emits field 3 (Binding) so nanopb sets has_binding=true
    const clearBytes = encodeDyaTapDanceSetRequest(
      0,
      2,
      { behaviorId: 0, param1: 0, param2: 0 },
      false,
    );
    expect(clearBytes.length).toBeGreaterThanOrEqual(6);

    // Mock GlobalResponse (field 4)
    const gMsg = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(200)
      .uint32((2 << 3) | 0).uint32(16)
      .uint32((3 << 3) | 0).uint32(1)
      .uint32((8 << 3) | 0).uint32(2)
      .finish();
    const gPayload = _m0.Writer.create().uint32((4 << 3) | 2).bytes(gMsg).finish();
    expect(decodeDyaTapDanceResponse(gPayload)).toMatchObject({
      kind: 'global',
      global: { intervalMs: 200, maxEntries: 16, usedEntries: 1, apiVersion: 2 },
    });

    // Mock State response (field 2) with single (2), double (4), triple (5)
    const mkBinding = (bid: number, p1: number) =>
      _m0.Writer.create().uint32((1 << 3) | 0).uint32(bid).uint32((2 << 3) | 0).uint32(p1).finish();
    const cfg = _m0.Writer.create()
      .uint32((2 << 3) | 2).bytes(mkBinding(1, 0x070004))
      .uint32((4 << 3) | 2).bytes(mkBinding(1, 0x070005))
      .finish();
    const stateMsg = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(0)
      .uint32((2 << 3) | 2).bytes(cfg)
      .uint32((3 << 3) | 0).uint32(200)
      .uint32((5 << 3) | 2).string('TD0')
      .finish();
    const sPayload = _m0.Writer.create().uint32((2 << 3) | 2).bytes(stateMsg).finish();
    expect(decodeDyaTapDanceResponse(sPayload)).toMatchObject({
      kind: 'state',
      state: {
        index: 0,
        name: 'TD0',
        single: { behaviorId: 1, param1: 0x070004 },
        double: { behaviorId: 1, param1: 0x070005 },
        triple: { behaviorId: 0, param1: 0 },
      },
    });
  });

  it('encodes and decodes cormoran_rsr, cormoran_ble, and zmk__input_stream codecs', () => {
    expect(encodeRsrGetSensorsRequest().length).toBeGreaterThan(0);
    expect(encodeRsrGetAllLayerBindingsRequest(0).length).toBeGreaterThan(0);
    expect(
      encodeRsrSetLayerBindingRequest(0, 1, 'cw', {
        behaviorId: 12,
        param1: 0x0c00e9,
        param2: 0,
        tapMs: 10,
      }).length,
    ).toBeGreaterThan(4);

    const sensorMsg = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(0)
      .uint32((2 << 3) | 2).string('left_encoder')
      .finish();
    const sensorsRsp = _m0.Writer.create().uint32((1 << 3) | 2).bytes(sensorMsg).finish();
    expect(
      decodeRsrGetSensorsResponse(_m0.Writer.create().uint32((5 << 3) | 2).bytes(sensorsRsp).finish()),
    ).toEqual([{ index: 0, name: 'left_encoder' }]);

    const cwMsg = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(1)
      .uint32((2 << 3) | 0).uint32(0x0c00e9)
      .finish();
    const layerMsg = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(0)
      .uint32((2 << 3) | 2).bytes(cwMsg)
      .finish();
    const allBindingsRsp = _m0.Writer.create().uint32((1 << 3) | 2).bytes(layerMsg).finish();
    expect(
      decodeRsrGetAllLayerBindingsResponse(
        _m0.Writer.create().uint32((4 << 3) | 2).bytes(allBindingsRsp).finish(),
      ),
    ).toMatchObject([{ layer: 0, cw: { behaviorId: 1, param1: 0x0c00e9 } }]);
    expect(
      decodeRsrSetBindingResponse(
        _m0.Writer.create()
          .uint32((2 << 3) | 2)
          .bytes(_m0.Writer.create().uint32((1 << 3) | 0).bool(true).finish())
          .finish(),
        'cw',
      ),
    ).toBe(true);

    expect(encodeBleGetProfilesRequest().length).toBeGreaterThan(0);
    expect(encodeBleSetProfileNameRequest(0, 'Work Mac').length).toBeGreaterThan(4);
    expect(encodeBleSwitchProfileRequest(1).length).toBeGreaterThan(2);
    expect(encodeBleSetOutputPriorityRequest('ble').length).toBeGreaterThan(2);

    const profMsg = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(1)
      .uint32((2 << 3) | 2).string('MacBook')
      .uint32((3 << 3) | 2).string('AA:BB:CC:DD:EE:FF')
      .uint32((4 << 3) | 0).bool(true)
      .uint32((6 << 3) | 0).bool(true)
      .finish();
    const profilesRsp = _m0.Writer.create()
      .uint32((1 << 3) | 2).bytes(profMsg)
      .uint32((2 << 3) | 0).uint32(4)
      .finish();
    expect(
      decodeBleGetProfilesResponse(
        _m0.Writer.create().uint32((2 << 3) | 2).bytes(profilesRsp).finish(),
      ),
    ).toEqual({
      profiles: [
        {
          index: 1,
          name: 'MacBook',
          address: 'AA:BB:CC:DD:EE:FF',
          isConnected: true,
          isOpen: false,
          isActive: true,
        },
      ],
      maxProfiles: 4,
    });

    const splitInner = _m0.Writer.create()
      .uint32((1 << 3) | 0).bool(true)
      .uint32((2 << 3) | 0).bool(true)
      .uint32((3 << 3) | 0).bool(true)
      .finish();
    expect(
      decodeBleGetSplitInfoResponse(
        _m0.Writer.create()
          .uint32((6 << 3) | 2)
          .bytes(_m0.Writer.create().uint32((1 << 3) | 2).bytes(splitInner).finish())
          .finish(),
      ),
    ).toEqual({
      isSplit: true,
      isCentral: true,
      peripheralConnected: true,
      centralBonded: false,
    });

    expect(
      decodeBleGetOutputPriorityResponse(
        _m0.Writer.create()
          .uint32((9 << 3) | 2)
          .bytes(_m0.Writer.create().uint32((1 << 3) | 0).uint32(1).finish())
          .finish(),
      ),
    ).toBe('ble');

    expect(
      decodeBleSuccessResponse(
        _m0.Writer.create()
          .uint32((4 << 3) | 2)
          .bytes(_m0.Writer.create().uint32((1 << 3) | 0).bool(true).finish())
          .finish(),
        4,
      ),
    ).toBe(true);

    expect(encodeInputStreamEnableRequest().length).toBeGreaterThan(0);
    expect(encodeInputStreamDisableRequest().length).toBeGreaterThan(0);

    const keyEv = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(15)
      .uint32((2 << 3) | 0).bool(true)
      .finish();
    const inputNotif = _m0.Writer.create().uint32((1 << 3) | 2).bytes(keyEv).finish();
    const customNotif = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(5)
      .uint32((2 << 3) | 2).bytes(inputNotif)
      .finish();
    const topNotif = _m0.Writer.create()
      .uint32((2 << 3) | 2)
      .bytes(
        _m0.Writer.create()
          .uint32((100 << 3) | 2)
          .bytes(_m0.Writer.create().uint32((1 << 3) | 2).bytes(customNotif).finish())
          .finish(),
      )
      .finish();
    expect(parseTopResponseFrame(topNotif)).toEqual({ isNotification: true, requestId: -1 });
    const decodedTop = decodeCustomNotification(topNotif);
    expect(decodedTop?.subsystemIndex).toBe(5);
    expect(decodeInputStreamNotification(decodedTop!.payload)).toEqual({
      kind: 'key',
      position: 15,
      pressed: true,
      behaviorId: 0,
      param1: 0,
      param2: 0,
    });
  });
});
