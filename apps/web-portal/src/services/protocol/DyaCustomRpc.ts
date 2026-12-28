import * as _m0 from 'protobufjs/minimal';
import { get_decoder, get_encoder } from '@zmkfirmware/zmk-studio-ts-client/framing';
import { Request, Response, type RequestResponse } from '@zmkfirmware/zmk-studio-ts-client/studio';
import { Mutex } from 'async-mutex';

export interface MuxRpcTransport {
  label: string;
  abortController: AbortController;
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
}

export interface CustomSubsystemInfo {
  index: number;
  identifier: string;
}

export interface DyaComboWire {
  index: number;
  name: string;
  keyPositions: number[];
  behaviorId: number;
  param1: number;
  param2: number;
  layerMask: number;
  enabled: boolean;
  timeoutMs: number;
}

export interface DyaMacroSummaryWire {
  slot: number;
  name: string;
  encodedSize: number;
}

export type DyaMacroStepWire =
  | { type: 'tap' | 'down' | 'up'; behaviorId: number; param1: number; param2: number }
  | { type: 'delay'; ms: number };

export interface DyaMacroDetailWire {
  slot: number;
  name: string;
  steps: DyaMacroStepWire[];
}

export interface MuxStudioConnection {
  label: string;
  callStandard(req: Omit<Request, 'requestId'>): Promise<RequestResponse>;
  listCustomSubsystems(): Promise<CustomSubsystemInfo[]>;
  callCustomSubsystem(subsystemIndex: number, payload: Uint8Array): Promise<Uint8Array>;
  close(): Promise<void>;
}

export function createMuxStudioConnection(transport: MuxRpcTransport): MuxStudioConnection {
  const rpcMutex = new Mutex();
  const { writable: rawReqWritable, readable: rawByteReadable } = new TransformStream<Uint8Array, Uint8Array>();

  rawByteReadable
    .pipeThrough(new TransformStream(get_encoder()), { signal: transport.abortController.signal })
    .pipeTo(transport.writable, { signal: transport.abortController.signal })
    .catch(() => {
      transport.abortController.abort();
    });

  const respReadable = transport.readable.pipeThrough(new TransformStream(get_decoder()), {
    signal: transport.abortController.signal,
  });

  const reader = respReadable.getReader();
  const writer = rawReqWritable.getWriter();
  let nextReqId = 1;

  async function sendRawRequest(bytes: Uint8Array, expectedReqId: number): Promise<Uint8Array> {
    return rpcMutex.runExclusive(async () => {
      await writer.write(bytes);
      const deadlineMs = 5000;
      const readWithTimeout = () =>
        new Promise<ReadableStreamReadResult<Uint8Array>>((resolve, reject) => {
          const timer = globalThis.setTimeout(() => {
            reject(new Error('Studio 串口响应超时（请确认选择了带 Studio RPC 的左侧主控串口）。'));
          }, deadlineMs);
          reader.read().then(
            (res) => {
              globalThis.clearTimeout(timer);
              resolve(res);
            },
            (err) => {
              globalThis.clearTimeout(timer);
              reject(err);
            },
          );
        });

      while (true) {
        const { done, value } = await readWithTimeout();
        if (done || !value) {
          throw new Error('Studio 串口连接已断开');
        }
        // Check if Response.request_response (field 1) matches request_id
        const parsed = parseTopResponseFrame(value);
        if (parsed.isNotification) continue;
        if (parsed.requestId === expectedReqId) {
          return value;
        }
      }
    });
  }

  return {
    label: transport.label,
    async callStandard(req) {
      const requestId = nextReqId++;
      const bytes = Request.encode({ ...req, requestId } as Request).finish();
      const rawRsp = await sendRawRequest(bytes, requestId);
      const decoded = Response.decode(rawRsp);
      if (!decoded.requestResponse) {
        throw new Error('无效的 Studio RPC 响应');
      }
      if (decoded.requestResponse.meta?.noResponse) {
        throw new Error('ZMK Studio 无响应');
      }
      if (decoded.requestResponse.meta?.simpleError) {
        throw new Error(`ZMK Studio RPC 错误: ${decoded.requestResponse.meta.simpleError}`);
      }
      return decoded.requestResponse;
    },
    async listCustomSubsystems() {
      const requestId = nextReqId++;
      const reqBytes = encodeCustomRequestEnvelope(requestId, { listSubsystems: true });
      const rawRsp = await sendRawRequest(reqBytes, requestId);
      return decodeCustomListResponse(rawRsp);
    },
    async callCustomSubsystem(subsystemIndex: number, payload: Uint8Array) {
      const requestId = nextReqId++;
      const reqBytes = encodeCustomRequestEnvelope(requestId, {
        call: { subsystemIndex, payload },
      });
      const rawRsp = await sendRawRequest(reqBytes, requestId);
      return decodeCustomCallResponse(rawRsp);
    },
    async close() {
      try {
        writer.releaseLock();
      } catch {
        // ignore
      }
      try {
        await reader.cancel();
        reader.releaseLock();
      } catch {
        // ignore
      }
      transport.abortController.abort();
    },
  };
}

export function parseTopResponseFrame(raw: Uint8Array): { isNotification: boolean; requestId: number } {
  const r = _m0.Reader.create(raw);
  let isNotification = false;
  let requestId = -1;
  while (r.pos < r.len) {
    const tag = r.uint32();
    const fieldNo = tag >>> 3;
    if (fieldNo === 1 && (tag & 7) === 2) {
      // Proto3 omits default request_id = 0 on the wire when Response.request_response is present
      requestId = 0;
      const end = r.uint32() + r.pos;
      while (r.pos < end) {
        const innerTag = r.uint32();
        if ((innerTag >>> 3) === 1) {
          requestId = r.uint32();
          break;
        } else {
          r.skipType(innerTag & 7);
        }
      }
      r.pos = end;
    } else if (fieldNo === 2) {
      isNotification = true;
      r.skipType(tag & 7);
    } else {
      r.skipType(tag & 7);
    }
  }
  return { isNotification, requestId };
}

function encodeCustomRequestEnvelope(
  requestId: number,
  custom: { listSubsystems?: boolean; call?: { subsystemIndex: number; payload: Uint8Array } },
): Uint8Array {
  // zmk.custom.Request
  const cw = _m0.Writer.create();
  if (custom.listSubsystems) {
    cw.uint32((1 << 3) | 2).bytes(new Uint8Array(0));
  } else if (custom.call) {
    const callW = _m0.Writer.create();
    callW.uint32((1 << 3) | 0).uint32(custom.call.subsystemIndex);
    callW.uint32((2 << 3) | 2).bytes(custom.call.payload);
    cw.uint32((2 << 3) | 2).bytes(callW.finish());
  }

  // zmk.studio.Request: field 1 = request_id, field 100 = custom
  const w = _m0.Writer.create();
  w.uint32((1 << 3) | 0).uint32(requestId);
  w.uint32((100 << 3) | 2).bytes(cw.finish());
  return w.finish();
}

function extractFieldBytes(buf: Uint8Array, targetField: number): Uint8Array | null {
  const r = _m0.Reader.create(buf);
  while (r.pos < r.len) {
    const tag = r.uint32();
    const field = tag >>> 3;
    if (field === targetField && (tag & 7) === 2) {
      return r.bytes();
    }
    r.skipType(tag & 7);
  }
  return null;
}

export function decodeCustomListResponse(rawTopResponse: Uint8Array): CustomSubsystemInfo[] {
  const reqRsp = extractFieldBytes(rawTopResponse, 1);
  if (!reqRsp) return [];
  const customRsp = extractFieldBytes(reqRsp, 100);
  if (!customRsp) return [];
  const listRsp = extractFieldBytes(customRsp, 1);
  if (!listRsp) return [];

  const result: CustomSubsystemInfo[] = [];
  const r = _m0.Reader.create(listRsp);
  while (r.pos < r.len) {
    const tag = r.uint32();
    if ((tag >>> 3) === 1 && (tag & 7) === 2) {
      const entry = r.bytes();
      const er = _m0.Reader.create(entry);
      let index = 0;
      let identifier = '';
      while (er.pos < er.len) {
        const etag = er.uint32();
        const ef = etag >>> 3;
        if (ef === 1) index = er.uint32();
        else if (ef === 2) identifier = er.string();
        else er.skipType(etag & 7);
      }
      if (identifier) result.push({ index, identifier });
    } else {
      r.skipType(tag & 7);
    }
  }
  return result;
}

export function decodeCustomCallResponse(rawTopResponse: Uint8Array): Uint8Array {
  const reqRsp = extractFieldBytes(rawTopResponse, 1);
  if (!reqRsp) throw new Error('Custom RPC 无响应');
  const customRsp = extractFieldBytes(reqRsp, 100);
  if (!customRsp) throw new Error('固件不支持 custom 子系统');
  const callRsp = extractFieldBytes(customRsp, 2);
  if (!callRsp) throw new Error('Custom RPC Call 响应为空');
  return extractFieldBytes(callRsp, 2) ?? new Uint8Array(0);
}

// ---------- cormoran.runtime_combo codecs ----------

export function encodeDyaListCombosRequest(): Uint8Array {
  const w = _m0.Writer.create();
  w.uint32((1 << 3) | 2).bytes(new Uint8Array(0));
  return w.finish();
}

export function encodeDyaSetComboRequest(combo: DyaComboWire, persist = true): Uint8Array {
  const bw = _m0.Writer.create();
  bw.uint32((1 << 3) | 0).uint32(combo.behaviorId);
  bw.uint32((2 << 3) | 0).uint32(combo.param1);
  bw.uint32((3 << 3) | 0).uint32(combo.param2);

  const cw = _m0.Writer.create();
  cw.uint32((1 << 3) | 0).uint32(combo.index);
  if (combo.keyPositions.length > 0) {
    const pw = _m0.Writer.create();
    for (const pos of combo.keyPositions) pw.uint32(pos);
    cw.uint32((2 << 3) | 2).bytes(pw.finish());
  }
  cw.uint32((3 << 3) | 2).bytes(bw.finish());
  cw.uint32((5 << 3) | 0).uint32(combo.layerMask);
  cw.uint32((7 << 3) | 0).bool(combo.enabled);
  cw.uint32((8 << 3) | 0).bool(persist);
  if (combo.timeoutMs > 0) {
    cw.uint32((9 << 3) | 0).uint32(combo.timeoutMs);
  }

  const w = _m0.Writer.create();
  w.uint32((3 << 3) | 2).bytes(cw.finish());
  return w.finish();
}

export function decodeDyaListCombosResponse(payload: Uint8Array): DyaComboWire[] {
  const errBytes = extractFieldBytes(payload, 1);
  if (errBytes) {
    const r = _m0.Reader.create(errBytes);
    let msg = 'Combo RPC error';
    while (r.pos < r.len) {
      const t = r.uint32();
      if ((t >>> 3) === 1) msg = r.string();
      else r.skipType(t & 7);
    }
    throw new Error(msg);
  }

  const listBytes = extractFieldBytes(payload, 2);
  if (!listBytes) return [];

  const combos: DyaComboWire[] = [];
  const lr = _m0.Reader.create(listBytes);
  while (lr.pos < lr.len) {
    const tag = lr.uint32();
    if ((tag >>> 3) === 1 && (tag & 7) === 2) {
      const cBytes = lr.bytes();
      const cr = _m0.Reader.create(cBytes);
      const item: DyaComboWire = {
        index: 0,
        name: '',
        keyPositions: [],
        behaviorId: 0,
        param1: 0,
        param2: 0,
        layerMask: 0,
        enabled: false,
        timeoutMs: 0,
      };
      while (cr.pos < cr.len) {
        const ct = cr.uint32();
        const cf = ct >>> 3;
        if (cf === 1) item.index = cr.uint32();
        else if (cf === 2) item.name = cr.string();
        else if (cf === 3) {
          if ((ct & 7) === 2) {
            const end = cr.uint32() + cr.pos;
            while (cr.pos < end) item.keyPositions.push(cr.uint32());
          } else {
            item.keyPositions.push(cr.uint32());
          }
        } else if (cf === 4 && (ct & 7) === 2) {
          const bBytes = cr.bytes();
          const br = _m0.Reader.create(bBytes);
          while (br.pos < br.len) {
            const bt = br.uint32();
            const bf = bt >>> 3;
            if (bf === 1) item.behaviorId = br.uint32();
            else if (bf === 2) item.param1 = br.uint32();
            else if (bf === 3) item.param2 = br.uint32();
            else br.skipType(bt & 7);
          }
        } else if (cf === 6) item.layerMask = cr.uint32();
        else if (cf === 8) item.enabled = cr.bool();
        else if (cf === 9) item.timeoutMs = cr.uint32();
        else cr.skipType(ct & 7);
      }
      combos.push(item);
    } else {
      lr.skipType(tag & 7);
    }
  }
  return combos;
}

// ---------- cormoran.runtime_macro codecs ----------

export function encodeDyaListMacrosRequest(): Uint8Array {
  const w = _m0.Writer.create();
  w.uint32((1 << 3) | 2).bytes(new Uint8Array(0));
  return w.finish();
}

export function encodeDyaGetMacroRequest(slot: number): Uint8Array {
  const inner = _m0.Writer.create().uint32((1 << 3) | 0).uint32(slot).finish();
  return _m0.Writer.create().uint32((2 << 3) | 2).bytes(inner).finish();
}

export function encodeDyaSetMacroStepCountRequest(slot: number, stepCount: number, persist = true): Uint8Array {
  const inner = _m0.Writer.create()
    .uint32((1 << 3) | 0).uint32(slot)
    .uint32((2 << 3) | 0).uint32(stepCount)
    .uint32((3 << 3) | 0).bool(persist)
    .finish();
  return _m0.Writer.create().uint32((4 << 3) | 2).bytes(inner).finish();
}

export function encodeDyaAppendMacroStepRequest(slot: number, step: DyaMacroStepWire, persist = true): Uint8Array {
  const sw = _m0.Writer.create();
  if (step.type === 'delay') {
    const dw = _m0.Writer.create().uint32((1 << 3) | 0).uint32(step.ms).finish();
    sw.uint32((4 << 3) | 2).bytes(dw);
  } else {
    const field = step.type === 'down' ? 1 : step.type === 'up' ? 2 : 3;
    const bw = _m0.Writer.create()
      .uint32((1 << 3) | 0).uint32(step.behaviorId)
      .uint32((2 << 3) | 0).uint32(step.param1)
      .uint32((3 << 3) | 0).uint32(step.param2)
      .finish();
    sw.uint32((field << 3) | 2).bytes(bw);
  }

  const inner = _m0.Writer.create()
    .uint32((1 << 3) | 0).uint32(slot)
    .uint32((2 << 3) | 2).bytes(sw.finish())
    .uint32((3 << 3) | 0).bool(persist)
    .finish();
  return _m0.Writer.create().uint32((11 << 3) | 2).bytes(inner).finish();
}

export function encodeDyaCreateMacroRequest(name: string, persist = true): Uint8Array {
  const inner = _m0.Writer.create()
    .uint32((1 << 3) | 2).string(name)
    .uint32((2 << 3) | 0).bool(persist)
    .finish();
  return _m0.Writer.create().uint32((12 << 3) | 2).bytes(inner).finish();
}

export function encodeDyaSaveMacrosRequest(): Uint8Array {
  return _m0.Writer.create().uint32((9 << 3) | 2).bytes(new Uint8Array(0)).finish();
}

export function decodeDyaListMacrosResponse(payload: Uint8Array): DyaMacroSummaryWire[] {
  const listBytes = extractFieldBytes(payload, 3);
  if (!listBytes) return [];
  const res: DyaMacroSummaryWire[] = [];
  const r = _m0.Reader.create(listBytes);
  while (r.pos < r.len) {
    const tag = r.uint32();
    if ((tag >>> 3) === 1 && (tag & 7) === 2) {
      const mBytes = r.bytes();
      const mr = _m0.Reader.create(mBytes);
      const item: DyaMacroSummaryWire = { slot: 0, name: '', encodedSize: 0 };
      while (mr.pos < mr.len) {
        const mt = mr.uint32();
        const mf = mt >>> 3;
        if (mf === 1) item.slot = mr.uint32();
        else if (mf === 2) item.name = mr.string();
        else if (mf === 3) item.encodedSize = mr.uint32();
        else mr.skipType(mt & 7);
      }
      res.push(item);
    } else {
      r.skipType(tag & 7);
    }
  }
  return res;
}

export function decodeDyaGetMacroResponse(payload: Uint8Array): DyaMacroDetailWire | null {
  const getBytes = extractFieldBytes(payload, 4);
  if (!getBytes) return null;
  const macroBytes = extractFieldBytes(getBytes, 1);
  if (!macroBytes) return null;

  const detail: DyaMacroDetailWire = { slot: 0, name: '', steps: [] };
  const r = _m0.Reader.create(macroBytes);
  while (r.pos < r.len) {
    const tag = r.uint32();
    const f = tag >>> 3;
    if (f === 1) detail.slot = r.uint32();
    else if (f === 2) detail.name = r.string();
    else if (f === 3 && (tag & 7) === 2) {
      const sBytes = r.bytes();
      const sr = _m0.Reader.create(sBytes);
      while (sr.pos < sr.len) {
        const st = sr.uint32();
        const sf = st >>> 3;
        if (sf === 4 && (st & 7) === 2) {
          const dBytes = sr.bytes();
          const dr = _m0.Reader.create(dBytes);
          let ms = 0;
          while (dr.pos < dr.len) {
            const dt = dr.uint32();
            if ((dt >>> 3) === 1) ms = dr.uint32();
            else dr.skipType(dt & 7);
          }
          detail.steps.push({ type: 'delay', ms });
        } else if ((sf === 1 || sf === 2 || sf === 3) && (st & 7) === 2) {
          const bBytes = sr.bytes();
          const br = _m0.Reader.create(bBytes);
          let behaviorId = 0;
          let param1 = 0;
          let param2 = 0;
          while (br.pos < br.len) {
            const bt = br.uint32();
            const bf = bt >>> 3;
            if (bf === 1) behaviorId = br.uint32();
            else if (bf === 2) param1 = br.uint32();
            else if (bf === 3) param2 = br.uint32();
            else br.skipType(bt & 7);
          }
          detail.steps.push({
            type: sf === 1 ? 'down' : sf === 2 ? 'up' : 'tap',
            behaviorId,
            param1,
            param2,
          });
        } else {
          sr.skipType(st & 7);
        }
      }
    } else {
      r.skipType(tag & 7);
    }
  }
  return detail;
}

// ---------- cormoran.runtime_tapdance codecs (api_version = 2) ----------

export interface DyaTapDanceBindingWire {
  behaviorId: number;
  param1: number;
  param2: number;
}

export interface DyaTapDanceGlobalWire {
  intervalMs: number;
  maxEntries: number;
  usedEntries: number;
  maxNameLength: number;
  poolBytesTotal: number;
  poolBytesUsed: number;
  hasUnsavedChanges: boolean;
  apiVersion: number;
}

export interface DyaTapDanceSummaryWire {
  index: number;
  name: string;
  hasUnsavedChanges: boolean;
}

export interface DyaTapDanceStateWire {
  index: number;
  name: string;
  single: DyaTapDanceBindingWire;
  double: DyaTapDanceBindingWire;
  triple: DyaTapDanceBindingWire;
  intervalMs: number;
  maxCount: number;
  hasUnsavedChanges: boolean;
}

export type DyaTapDanceDecodedResponse =
  | { kind: 'global'; global: DyaTapDanceGlobalWire }
  | { kind: 'list'; entries: DyaTapDanceSummaryWire[]; hasMore: boolean; nextAfterId: number }
  | { kind: 'state'; state: DyaTapDanceStateWire }
  | { kind: 'status'; affectedCount: number };

function encodeTdBinding(b: DyaTapDanceBindingWire): Uint8Array {
  const bw = _m0.Writer.create();
  if (b.behaviorId !== 0) bw.uint32((1 << 3) | 0).uint32(b.behaviorId);
  if (b.param1 !== 0) bw.uint32((2 << 3) | 0).uint32(b.param1);
  if (b.param2 !== 0) bw.uint32((3 << 3) | 0).uint32(b.param2);
  return bw.finish();
}

function decodeTdBinding(buf: Uint8Array): DyaTapDanceBindingWire {
  const res: DyaTapDanceBindingWire = { behaviorId: 0, param1: 0, param2: 0 };
  const r = _m0.Reader.create(buf);
  while (r.pos < r.len) {
    const t = r.uint32();
    const f = t >>> 3;
    if (f === 1) res.behaviorId = r.uint32();
    else if (f === 2) res.param1 = r.uint32();
    else if (f === 3) res.param2 = r.uint32();
    else r.skipType(t & 7);
  }
  return res;
}

export function encodeDyaTapDanceGetGlobalRequest(): Uint8Array {
  return _m0.Writer.create().uint32((9 << 3) | 2).bytes(new Uint8Array(0)).finish();
}

export function encodeDyaTapDanceListRequest(afterId = 0, hasAfterId = false): Uint8Array {
  const inner = _m0.Writer.create();
  if (hasAfterId) {
    inner.uint32((1 << 3) | 0).uint32(afterId);
    inner.uint32((2 << 3) | 0).bool(true);
  }
  return _m0.Writer.create().uint32((5 << 3) | 2).bytes(inner.finish()).finish();
}

export function encodeDyaTapDanceGetRequest(index: number): Uint8Array {
  const inner = _m0.Writer.create().uint32((1 << 3) | 0).uint32(index).finish();
  return _m0.Writer.create().uint32((1 << 3) | 2).bytes(inner).finish();
}

export function encodeDyaTapDanceCreateRequest(name: string, persist = false): Uint8Array {
  const inner = _m0.Writer.create();
  if (name) inner.uint32((1 << 3) | 2).string(name);
  if (persist) inner.uint32((2 << 3) | 0).bool(true);
  return _m0.Writer.create().uint32((6 << 3) | 2).bytes(inner.finish()).finish();
}

export function encodeDyaTapDanceSetRequest(
  index: number,
  tapCount: 1 | 2 | 3,
  binding: DyaTapDanceBindingWire,
  persist = false,
): Uint8Array {
  const inner = _m0.Writer.create();
  inner.uint32((1 << 3) | 0).uint32(index);
  inner.uint32((2 << 3) | 0).uint32(tapCount);
  // Field 3 (Binding) must always be emitted as bytes so nanopb sets has_binding=true
  inner.uint32((3 << 3) | 2).bytes(encodeTdBinding(binding));
  if (persist) inner.uint32((4 << 3) | 0).bool(true);
  return _m0.Writer.create().uint32((2 << 3) | 2).bytes(inner.finish()).finish();
}

export function encodeDyaTapDanceSetIntervalRequest(intervalMs: number, persist = false): Uint8Array {
  const inner = _m0.Writer.create();
  inner.uint32((1 << 3) | 0).uint32(intervalMs);
  if (persist) inner.uint32((2 << 3) | 0).bool(true);
  return _m0.Writer.create().uint32((4 << 3) | 2).bytes(inner.finish()).finish();
}

export function encodeDyaTapDanceDeleteRequest(index: number): Uint8Array {
  const inner = _m0.Writer.create().uint32((1 << 3) | 0).uint32(index).finish();
  return _m0.Writer.create().uint32((8 << 3) | 2).bytes(inner).finish();
}

export function encodeDyaTapDanceSaveRequest(): Uint8Array {
  return _m0.Writer.create().uint32((10 << 3) | 2).bytes(new Uint8Array(0)).finish();
}

export function encodeDyaTapDanceDiscardRequest(): Uint8Array {
  return _m0.Writer.create().uint32((11 << 3) | 2).bytes(new Uint8Array(0)).finish();
}

export function decodeDyaTapDanceResponse(payload: Uint8Array): DyaTapDanceDecodedResponse {
  const errBytes = extractFieldBytes(payload, 1);
  if (errBytes) {
    const r = _m0.Reader.create(errBytes);
    let code = 0;
    let msg = 'TapDance RPC error';
    while (r.pos < r.len) {
      const t = r.uint32();
      const f = t >>> 3;
      if (f === 1) code = r.int32();
      else if (f === 2) msg = r.string();
      else r.skipType(t & 7);
    }
    throw new Error(code ? `${msg} (${code})` : msg);
  }

  const stateBytes = extractFieldBytes(payload, 2);
  if (stateBytes) {
    const r = _m0.Reader.create(stateBytes);
    const state: DyaTapDanceStateWire = {
      index: 0,
      name: '',
      single: { behaviorId: 0, param1: 0, param2: 0 },
      double: { behaviorId: 0, param1: 0, param2: 0 },
      triple: { behaviorId: 0, param1: 0, param2: 0 },
      intervalMs: 200,
      maxCount: 16,
      hasUnsavedChanges: false,
    };
    while (r.pos < r.len) {
      const t = r.uint32();
      const f = t >>> 3;
      if (f === 1) state.index = r.uint32();
      else if (f === 2 && (t & 7) === 2) {
        const cr = _m0.Reader.create(r.bytes());
        while (cr.pos < cr.len) {
          const ct = cr.uint32();
          const cf = ct >>> 3;
          if (cf === 2 && (ct & 7) === 2) state.single = decodeTdBinding(cr.bytes());
          else if (cf === 4 && (ct & 7) === 2) state.double = decodeTdBinding(cr.bytes());
          else if (cf === 5 && (ct & 7) === 2) state.triple = decodeTdBinding(cr.bytes());
          else cr.skipType(ct & 7);
        }
      } else if (f === 3) state.intervalMs = r.uint32();
      else if (f === 4) state.maxCount = r.uint32();
      else if (f === 5) state.name = r.string();
      else if (f === 6) state.hasUnsavedChanges = r.bool();
      else r.skipType(t & 7);
    }
    return { kind: 'state', state };
  }

  const listBytes = extractFieldBytes(payload, 3);
  if (listBytes) {
    const entries: DyaTapDanceSummaryWire[] = [];
    let hasMore = false;
    let nextAfterId = 0;
    const r = _m0.Reader.create(listBytes);
    while (r.pos < r.len) {
      const t = r.uint32();
      const f = t >>> 3;
      if (f === 1 && (t & 7) === 2) {
        const er = _m0.Reader.create(r.bytes());
        const item: DyaTapDanceSummaryWire = { index: 0, name: '', hasUnsavedChanges: false };
        while (er.pos < er.len) {
          const et = er.uint32();
          const ef = et >>> 3;
          if (ef === 1) item.index = er.uint32();
          else if (ef === 2) item.name = er.string();
          else if (ef === 3) item.hasUnsavedChanges = er.bool();
          else er.skipType(et & 7);
        }
        entries.push(item);
      } else if (f === 2) hasMore = r.bool();
      else if (f === 3) nextAfterId = r.uint32();
      else r.skipType(t & 7);
    }
    return { kind: 'list', entries, hasMore, nextAfterId };
  }

  const globalBytes = extractFieldBytes(payload, 4);
  if (globalBytes) {
    const r = _m0.Reader.create(globalBytes);
    const global: DyaTapDanceGlobalWire = {
      intervalMs: 200,
      maxEntries: 16,
      usedEntries: 0,
      maxNameLength: 24,
      poolBytesTotal: 1024,
      poolBytesUsed: 0,
      hasUnsavedChanges: false,
      apiVersion: 0,
    };
    while (r.pos < r.len) {
      const t = r.uint32();
      const f = t >>> 3;
      if (f === 1) global.intervalMs = r.uint32();
      else if (f === 2) global.maxEntries = r.uint32();
      else if (f === 3) global.usedEntries = r.uint32();
      else if (f === 4) global.maxNameLength = r.uint32();
      else if (f === 5) global.poolBytesTotal = r.uint32();
      else if (f === 6) global.poolBytesUsed = r.uint32();
      else if (f === 7) global.hasUnsavedChanges = r.bool();
      else if (f === 8) global.apiVersion = r.uint32();
      else r.skipType(t & 7);
    }
    return { kind: 'global', global };
  }

  const statusBytes = extractFieldBytes(payload, 5);
  if (statusBytes) {
    let affectedCount = 0;
    const r = _m0.Reader.create(statusBytes);
    while (r.pos < r.len) {
      const t = r.uint32();
      if ((t >>> 3) === 1) affectedCount = r.uint32();
      else r.skipType(t & 7);
    }
    return { kind: 'status', affectedCount };
  }

  throw new Error('Firmware returned empty TapDance response');
}
