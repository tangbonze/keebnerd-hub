import {
  decodeBleGetOutputPriorityResponse,
  decodeBleGetProfilesResponse,
  decodeBleGetSplitInfoResponse,
  decodeBleSuccessResponse,
  decodeDyaGetMacroResponse,
  decodeDyaListCombosResponse,
  decodeDyaListMacrosResponse,
  decodeDyaTapDanceResponse,
  decodeInputStreamNotification,
  decodeInputStreamResponse,
  decodeRsrGetAllLayerBindingsResponse,
  decodeRsrGetSensorsResponse,
  decodeRsrSetBindingResponse,
  encodeBleForgetSplitBondRequest,
  encodeBleGetOutputPriorityRequest,
  encodeBleGetProfilesRequest,
  encodeBleGetSplitInfoRequest,
  encodeBleSetOutputPriorityRequest,
  encodeBleSetProfileNameRequest,
  encodeBleSwitchProfileRequest,
  encodeBleUnpairProfileRequest,
  encodeDyaAppendMacroStepRequest,
  encodeDyaCreateMacroRequest,
  encodeDyaGetMacroRequest,
  encodeDyaListCombosRequest,
  encodeDyaListMacrosRequest,
  encodeDyaSaveMacrosRequest,
  encodeDyaSetComboRequest,
  encodeDyaSetMacroStepCountRequest,
  encodeDyaTapDanceCreateRequest,
  encodeDyaTapDanceDeleteRequest,
  encodeDyaTapDanceDiscardRequest,
  encodeDyaTapDanceGetGlobalRequest,
  encodeDyaTapDanceGetRequest,
  encodeDyaTapDanceListRequest,
  encodeDyaTapDanceSaveRequest,
  encodeDyaTapDanceSetIntervalRequest,
  encodeDyaTapDanceSetRequest,
  encodeInputStreamDisableRequest,
  encodeInputStreamEnableRequest,
  encodeRsrGetAllLayerBindingsRequest,
  encodeRsrGetSensorsRequest,
  encodeRsrSetLayerBindingRequest,
  type DyaTapDanceBindingWire,
} from './DyaCustomRpc';
import { findActionById, qmkCodeToAction, zmkBindingToAction } from './KeycodeCatalog';
import { ZmkStudioProtocolAdapter } from './ZmkStudioProtocolAdapter';
import { listDyaTrackballs, saveDyaTrackball, type DyaTrackball } from './DyaTrackballRpc';
import { readDyaProcessors, saveDyaProcessors, type DyaPointingProcessors } from './DyaProcessorRpc';
import {
  readDyaTrackballMode,
  saveDyaTrackballMode,
  type DyaTrackballModeSettings,
} from './DyaTrackballModeRpc';
import { Mutex } from 'async-mutex';
import type {
  UnifiedBleState,
  UnifiedCombo,
  UnifiedKeyAction,
  UnifiedKeymapState,
  UnifiedMacro,
  UnifiedMacroStep,
  UnifiedTapDance,
} from './types';

export class DyaProtocolAdapter extends ZmkStudioProtocolAdapter {
  private subsystemIds = new Map<string, number>();
  private unsubInputStream: (() => void) | null = null;
  private pressedTesterPositions = new Set<number>();
  private readonly pointingMutex = new Mutex();

  constructor(preferredVendorId?: number, preferredProductId?: number) {
    super('dya', preferredVendorId, preferredProductId);
  }

  private trackballSubsystems(): [number, number] {
    const settings = this.subsystemIds.get('cormoran_custom_settings');
    const sensor = this.subsystemIds.get('cormoran__pmw3610');
    if (settings === undefined || sensor === undefined) throw new Error('DYA trackball settings are unavailable in this firmware');
    return [settings, sensor];
  }

  async readDyaTrackballs(): Promise<DyaTrackball[]> {
    return this.pointingMutex.runExclusive(() => {
      const [settings, sensor] = this.trackballSubsystems();
      return listDyaTrackballs(this.requireConn(), settings, sensor);
    });
  }

  async saveDyaTrackball(before: DyaTrackball, after: DyaTrackball): Promise<DyaTrackball[]> {
    return this.pointingMutex.runExclusive(() => {
      const [settings, sensor] = this.trackballSubsystems();
      return saveDyaTrackball(this.requireConn(), settings, sensor, before, after);
    });
  }

  private processorSubsystem(): number {
    const index = this.subsystemIds.get('cormoran_rip');
    if (index === undefined) throw new Error('DYA input processor settings are unavailable in this firmware');
    return index;
  }

  async readDyaProcessors(): Promise<DyaPointingProcessors> {
    return this.pointingMutex.runExclusive(() => readDyaProcessors(this.requireConn(), this.processorSubsystem()));
  }

  async saveDyaProcessors(before: DyaPointingProcessors, after: DyaPointingProcessors): Promise<DyaPointingProcessors> {
    return this.pointingMutex.runExclusive(() => saveDyaProcessors(this.requireConn(), this.processorSubsystem(), before, after));
  }

  private trackballModeSubsystems(): [number, number] {
    const settings = this.subsystemIds.get('cormoran_custom_settings');
    const tbMode = this.subsystemIds.get('keebnerd_tb');
    if (settings === undefined || tbMode === undefined) {
      throw new Error('DYA Scroll/Snip mode settings require firmware 1.1.0 or later');
    }
    return [settings, tbMode];
  }

  async readDyaTrackballMode(): Promise<DyaTrackballModeSettings> {
    return this.pointingMutex.runExclusive(() => {
      const [settings, tbMode] = this.trackballModeSubsystems();
      return readDyaTrackballMode(this.requireConn(), settings, tbMode);
    });
  }

  async saveDyaTrackballMode(
    before: DyaTrackballModeSettings,
    after: DyaTrackballModeSettings,
  ): Promise<DyaTrackballModeSettings> {
    return this.pointingMutex.runExclusive(() => {
      const [settings, tbMode] = this.trackballModeSubsystems();
      return saveDyaTrackballMode(this.requireConn(), settings, tbMode, before, after);
    });
  }

  override async disconnect(): Promise<void> {
    await this.stopKeyTester().catch(() => undefined);
    this.subsystemIds.clear();
    await super.disconnect();
  }

  override async loadState(options?: { refreshBehaviors?: boolean }): Promise<UnifiedKeymapState> {
    const base = await super.loadState(options);
    const conn = this.requireConn();

    this.subsystemIds.clear();
    try {
      const subs = await conn.listCustomSubsystems();
      for (const s of subs) {
        this.subsystemIds.set(s.identifier, s.index);
      }
    } catch {
      // Fallback gracefully if custom subsystem enumeration is unavailable
    }

    const comboIdx = this.subsystemIds.get('cormoran__runtime_combo');
    const macroIdx = this.subsystemIds.get('cormoran__runtime_macro');
    const tdIdx = this.subsystemIds.get('cormoran__runtime_tapdance');
    const rsrIdx = this.subsystemIds.get('cormoran_rsr');
    const bleIdx = this.subsystemIds.get('cormoran_ble');
    const inputStreamIdx = this.subsystemIds.get('zmk__input_stream');
    const layerIdToIndex = new Map(base.layers.map((l) => [l.id, l.index]));

    let combos: UnifiedCombo[] = [];
    if (comboIdx !== undefined) {
      try {
        const rsp = await conn.callCustomSubsystem(comboIdx, encodeDyaListCombosRequest());
        const rawCombos = decodeDyaListCombosResponse(rsp);
        combos = rawCombos.map((c) => {
          const bName = this.behaviors.get(c.behaviorId)?.displayName ?? 'key_press';
          return {
            index: c.index,
            name: c.name || `Combo ${c.index}`,
            mode: 'position',
            triggers: [],
            keyPositions: c.keyPositions,
            output:
              c.behaviorId === 0 && c.param1 === 0
                ? qmkCodeToAction(0)
                : zmkBindingToAction(bName, c.param1, c.param2),
            enabled: c.enabled,
            layerMask: c.layerMask,
            timeoutMs: c.timeoutMs,
          };
        });
      } catch {
        combos = [];
      }
    }

    let macros: UnifiedMacro[] = [];
    if (macroIdx !== undefined) {
      try {
        const listRsp = await conn.callCustomSubsystem(macroIdx, encodeDyaListMacrosRequest());
        const summaries = decodeDyaListMacrosResponse(listRsp);
        for (const sum of summaries) {
          const getRsp = await conn.callCustomSubsystem(macroIdx, encodeDyaGetMacroRequest(sum.slot));
          const detail = decodeDyaGetMacroResponse(getRsp);
          if (!detail) continue;
          const steps: UnifiedMacroStep[] = detail.steps.map((st) => {
            if (st.type === 'delay') {
              return { type: 'delay', ms: st.ms };
            }
            const bName = this.behaviors.get(st.behaviorId)?.displayName ?? 'key_press';
            return {
              type: st.type,
              action: zmkBindingToAction(bName, st.param1, st.param2),
            };
          });
          macros.push({
            index: detail.slot,
            name: detail.name || `Macro ${detail.slot}`,
            steps,
          });
        }
      } catch {
        macros = [];
      }
    }

    const behaviorNames = Array.from(this.behaviors.values()).map((b) =>
      b.displayName.toLowerCase(),
    );
    const hasRsr = behaviorNames.some(
      (n) => n.includes('sensor') || n.includes('rotate') || n.includes('rsr'),
    );
    const hasPointing = behaviorNames.some((n) => n.includes('mouse') || n.includes('scroll'));
    const hasTdBehavior = Array.from(this.behaviors.values()).some((b) =>
      /^(runtime[ _-]?tap[ _-]?dance|rtd)$/i.test(b.displayName),
    );

    const noAction = findActionById('KC_NO')!;
    const tapDanceBindingToAction = (binding: DyaTapDanceBindingWire): UnifiedKeyAction => {
      if (!binding.behaviorId) return noAction;
      const bName = this.behaviors.get(binding.behaviorId)?.displayName ?? 'key_press';
      return zmkBindingToAction(bName, binding.param1, binding.param2, layerIdToIndex);
    };

    let tapDances: UnifiedTapDance[] = [];
    if (tdIdx !== undefined) {
      try {
        const gDecoded = decodeDyaTapDanceResponse(
          await conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceGetGlobalRequest()),
        );
        const globalIntervalMs = gDecoded.kind === 'global' ? gDecoded.global.intervalMs : 200;
        const maxEntries = gDecoded.kind === 'global' ? gDecoded.global.maxEntries : 16;

        let afterId = 0;
        let hasAfterId = false;
        const seen = new Set<number>();
        while (tapDances.length < maxEntries) {
          const listDecoded = decodeDyaTapDanceResponse(
            await conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceListRequest(afterId, hasAfterId)),
          );
          if (listDecoded.kind !== 'list') break;
          for (const sum of listDecoded.entries) {
            if (seen.has(sum.index)) continue;
            seen.add(sum.index);
            const stateDecoded = decodeDyaTapDanceResponse(
              await conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceGetRequest(sum.index)),
            );
            if (stateDecoded.kind !== 'state') continue;
            const st = stateDecoded.state;
            tapDances.push({
              index: st.index,
              name: st.name || `TD ${st.index}`,
              onTap: tapDanceBindingToAction(st.single),
              onHold: noAction,
              onDoubleTap: tapDanceBindingToAction(st.double),
              onTapHold: noAction,
              onTripleTap: tapDanceBindingToAction(st.triple),
              tappingTerm: st.intervalMs || globalIntervalMs,
            });
          }
          if (!listDecoded.hasMore || !listDecoded.entries.length) break;
          afterId = listDecoded.nextAfterId;
          hasAfterId = true;
        }
        tapDances.sort((a, b) => a.index - b.index);
      } catch {
        tapDances = [];
      }
    }

    let hasRsrSensors = false;
    const layersWithEncoders = base.layers.map((l) => ({ ...l, encoders: [...l.encoders] }));
    if (rsrIdx !== undefined) {
      try {
        const sensors = decodeRsrGetSensorsResponse(
          await conn.callCustomSubsystem(rsrIdx, encodeRsrGetSensorsRequest()),
        );
        if (sensors.length > 0) {
          hasRsrSensors = true;
          for (const sensor of sensors) {
            const layerBindings = decodeRsrGetAllLayerBindingsResponse(
              await conn.callCustomSubsystem(
                rsrIdx,
                encodeRsrGetAllLayerBindingsRequest(sensor.index),
              ),
            );
            for (const lb of layerBindings) {
              const targetLayer = layersWithEncoders[lb.layer];
              if (!targetLayer) continue;
              const cw = lb.cw.behaviorId
                ? zmkBindingToAction(
                    this.behaviors.get(lb.cw.behaviorId)?.displayName ?? 'key_press',
                    lb.cw.param1,
                    lb.cw.param2,
                    layerIdToIndex,
                  )
                : noAction;
              const ccw = lb.ccw.behaviorId
                ? zmkBindingToAction(
                    this.behaviors.get(lb.ccw.behaviorId)?.displayName ?? 'key_press',
                    lb.ccw.param1,
                    lb.ccw.param2,
                    layerIdToIndex,
                  )
                : noAction;
              while (targetLayer.encoders.length <= sensor.index) {
                targetLayer.encoders.push({ cw: noAction, ccw: noAction });
              }
              targetLayer.encoders[sensor.index] = { cw, ccw };
            }
          }
        }
      } catch {
        hasRsrSensors = false;
      }
    }

    let bleState: UnifiedBleState | undefined;
    if (bleIdx !== undefined) {
      try {
        const profRsp = decodeBleGetProfilesResponse(
          await conn.callCustomSubsystem(bleIdx, encodeBleGetProfilesRequest()),
        );
        let outputPriority: 'usb' | 'ble' = 'usb';
        try {
          outputPriority = decodeBleGetOutputPriorityResponse(
            await conn.callCustomSubsystem(bleIdx, encodeBleGetOutputPriorityRequest()),
          );
        } catch {
          outputPriority = 'usb';
        }
        let splitInfo: UnifiedBleState['splitInfo'];
        try {
          splitInfo = decodeBleGetSplitInfoResponse(
            await conn.callCustomSubsystem(bleIdx, encodeBleGetSplitInfoRequest()),
          );
        } catch {
          splitInfo = undefined;
        }
        bleState = {
          profiles: profRsp.profiles,
          maxProfiles: profRsp.maxProfiles || profRsp.profiles.length,
          outputPriority,
          splitInfo,
        };
      } catch {
        bleState = undefined;
      }
    }

    return {
      ...base,
      layers: layersWithEncoders,
      branch: 'dya',
      capabilities: {
        ...base.capabilities,
        hasEncoders: hasRsrSensors && layersWithEncoders.some((l) => l.encoders.length > 0),
        hasMacros: macroIdx !== undefined,
        hasTapDance: tdIdx !== undefined && hasTdBehavior,
        hasCombos: comboIdx !== undefined,
        hasDyaExtensions: true,
        supportsBleMgmt: bleIdx !== undefined && bleState !== undefined,
        supportsKeyTester: inputStreamIdx !== undefined,
        comboTriggerMode: comboIdx !== undefined ? 'position' : 'none',
        transportLabel: 'WebSerial (DYA / ZMK Studio RPC)',
      },
      combos,
      tapDances,
      macros,
      bleState,
      dyaDetails: {
        behaviorsCount: this.behaviors.size,
        hasRuntimeSensorRotate: hasRsr && rsrIdx !== undefined,
        hasPointingBehaviors: hasPointing,
        hasTrackballMode:
          this.subsystemIds.get('cormoran_custom_settings') !== undefined &&
          this.subsystemIds.get('keebnerd_tb') !== undefined,
      },
    };
  }

  async setEncoderBinding(
    layerIndex: number,
    encoderIndex: number,
    direction: 'cw' | 'ccw',
    action: UnifiedKeyAction,
  ): Promise<void> {
    const conn = this.requireConn();
    const rsrIdx = this.subsystemIds.get('cormoran_rsr');
    if (rsrIdx === undefined) {
      throw new Error('当前固件未启用 cormoran_rsr 编码器子系统');
    }

    const hint = action.zmk?.behaviorHint ?? 'key_press';
    const behaviorId = this.resolveBehaviorId(hint);
    let param1 = action.zmk?.param1 ?? 0;
    const isLayerParam =
      hint === 'momentary_layer' ||
      hint === 'toggle_layer' ||
      hint === 'to_layer' ||
      hint === 'layer_tap' ||
      hint === 'sticky_layer';
    if (isLayerParam) {
      const kmRsp = await conn.callStandard({ keymap: { getKeymap: true } });
      param1 = kmRsp.keymap?.getKeymap?.layers[param1]?.id ?? param1;
    }

    const ok = decodeRsrSetBindingResponse(
      await conn.callCustomSubsystem(
        rsrIdx,
        encodeRsrSetLayerBindingRequest(encoderIndex, layerIndex, direction, {
          behaviorId,
          param1,
          param2: action.zmk?.param2 ?? 0,
          tapMs: 5,
        }),
      ),
      direction,
    );
    if (!ok) {
      throw new Error('编码器绑定写入失败');
    }
  }

  async switchBleProfile(index: number): Promise<void> {
    const conn = this.requireConn();
    const bleIdx = this.subsystemIds.get('cormoran_ble');
    if (bleIdx === undefined) throw new Error('当前固件未启用 cormoran_ble 子系统');
    const ok = decodeBleSuccessResponse(
      await conn.callCustomSubsystem(bleIdx, encodeBleSwitchProfileRequest(index)),
      4,
    );
    if (!ok) throw new Error('切换蓝牙配置档失败');
  }

  async setBleProfileName(index: number, name: string): Promise<void> {
    const conn = this.requireConn();
    const bleIdx = this.subsystemIds.get('cormoran_ble');
    if (bleIdx === undefined) throw new Error('当前固件未启用 cormoran_ble 子系统');
    const ok = decodeBleSuccessResponse(
      await conn.callCustomSubsystem(bleIdx, encodeBleSetProfileNameRequest(index, name.trim())),
      3,
    );
    if (!ok) throw new Error('保存蓝牙名称失败');
  }

  async unpairBleProfile(index: number): Promise<void> {
    const conn = this.requireConn();
    const bleIdx = this.subsystemIds.get('cormoran_ble');
    if (bleIdx === undefined) throw new Error('当前固件未启用 cormoran_ble 子系统');
    const ok = decodeBleSuccessResponse(
      await conn.callCustomSubsystem(bleIdx, encodeBleUnpairProfileRequest(index)),
      5,
    );
    if (!ok) throw new Error('解绑蓝牙配置档失败');
  }

  async setOutputPriority(priority: 'usb' | 'ble'): Promise<void> {
    const conn = this.requireConn();
    const bleIdx = this.subsystemIds.get('cormoran_ble');
    if (bleIdx === undefined) throw new Error('当前固件未启用 cormoran_ble 子系统');
    const ok = decodeBleSuccessResponse(
      await conn.callCustomSubsystem(bleIdx, encodeBleSetOutputPriorityRequest(priority)),
      8,
    );
    if (!ok) throw new Error('切换输出优先级失败');
  }

  async forgetSplitBond(): Promise<void> {
    const conn = this.requireConn();
    const bleIdx = this.subsystemIds.get('cormoran_ble');
    if (bleIdx === undefined) throw new Error('当前固件未启用 cormoran_ble 子系统');
    const ok = decodeBleSuccessResponse(
      await conn.callCustomSubsystem(bleIdx, encodeBleForgetSplitBondRequest()),
      7,
    );
    if (!ok) throw new Error('重置分体配对失败');
  }

  async startKeyTester(onPositions: (activePositions: number[]) => void): Promise<void> {
    await this.stopKeyTester();
    const conn = this.requireConn();
    const inputStreamIdx = this.subsystemIds.get('zmk__input_stream');
    if (inputStreamIdx === undefined) {
      throw new Error('当前固件未启用 zmk__input_stream 子系统');
    }
    this.pressedTesterPositions.clear();
    this.unsubInputStream = conn.onCustomNotification((notif) => {
      if (notif.subsystemIndex !== inputStreamIdx) return;
      const decoded = decodeInputStreamNotification(notif.payload);
      if (decoded?.kind === 'key') {
        if (decoded.pressed) {
          this.pressedTesterPositions.add(decoded.position);
        } else {
          this.pressedTesterPositions.delete(decoded.position);
        }
        onPositions(Array.from(this.pressedTesterPositions));
      }
    });

    const rsp = await conn.callCustomSubsystem(inputStreamIdx, encodeInputStreamEnableRequest());
    decodeInputStreamResponse(rsp);
  }

  async stopKeyTester(): Promise<void> {
    this.pressedTesterPositions.clear();
    if (this.unsubInputStream) {
      this.unsubInputStream();
      this.unsubInputStream = null;
    }
    const inputStreamIdx = this.subsystemIds.get('zmk__input_stream');
    if (inputStreamIdx !== undefined && this.conn) {
      try {
        await this.conn.callCustomSubsystem(inputStreamIdx, encodeInputStreamDisableRequest());
      } catch {
        // Ignore cleanup failures during disconnect
      }
    }
  }

  async saveCombo(combo: UnifiedCombo): Promise<void> {
    const conn = this.requireConn();
    const comboIdx = this.subsystemIds.get('cormoran__runtime_combo');
    if (comboIdx === undefined) {
      throw new Error('当前固件未启用 cormoran__runtime_combo 子系统');
    }

    const behaviorId = this.resolveBehaviorId(combo.output.zmk?.behaviorHint ?? 'key_press');
    await conn.callCustomSubsystem(
      comboIdx,
      encodeDyaSetComboRequest(
        {
          index: combo.index,
          name: combo.name ?? `Combo ${combo.index}`,
          keyPositions: combo.keyPositions,
          behaviorId,
          param1: combo.output.zmk?.param1 ?? 0,
          param2: combo.output.zmk?.param2 ?? 0,
          layerMask: combo.layerMask ?? 0,
          enabled: combo.enabled,
          timeoutMs: combo.timeoutMs ?? 0,
        },
        true,
      ),
    );
  }

  async saveMacro(macro: UnifiedMacro): Promise<void> {
    const conn = this.requireConn();
    const macroIdx = this.subsystemIds.get('cormoran__runtime_macro');
    if (macroIdx === undefined) {
      throw new Error('当前固件未启用 cormoran__runtime_macro 子系统');
    }

    // Ensure slot exists or clear existing steps
    try {
      await conn.callCustomSubsystem(macroIdx, encodeDyaSetMacroStepCountRequest(macro.index, 0, false));
    } catch {
      await conn.callCustomSubsystem(macroIdx, encodeDyaCreateMacroRequest(macro.name, false));
    }

    for (const step of macro.steps) {
      if (step.type === 'text') {
        // Convert plain text into tap steps when saving to DYA runtime_macro
        for (const ch of step.text.toUpperCase()) {
          const code = ch.charCodeAt(0);
          if (code >= 65 && code <= 90) {
            const usage = (0x07 << 16) | (0x04 + (code - 65));
            const bid = this.resolveBehaviorId('key_press');
            await conn.callCustomSubsystem(
              macroIdx,
              encodeDyaAppendMacroStepRequest(
                macro.index,
                { type: 'tap', behaviorId: bid, param1: usage, param2: 0 },
                false,
              ),
            );
          }
        }
      } else if (step.type === 'delay') {
        await conn.callCustomSubsystem(
          macroIdx,
          encodeDyaAppendMacroStepRequest(macro.index, { type: 'delay', ms: step.ms }, false),
        );
      } else {
        const bid = this.resolveBehaviorId(step.action.zmk?.behaviorHint ?? 'key_press');
        await conn.callCustomSubsystem(
          macroIdx,
          encodeDyaAppendMacroStepRequest(
            macro.index,
            {
              type: step.type,
              behaviorId: bid,
              param1: step.action.zmk?.param1 ?? 0,
              param2: step.action.zmk?.param2 ?? 0,
            },
            false,
          ),
        );
      }
    }

    await conn.callCustomSubsystem(macroIdx, encodeDyaSaveMacrosRequest());
  }

  private actionToTapDanceWire(action?: UnifiedKeyAction): DyaTapDanceBindingWire {
    if (!action || action.id === 'KC_NO') {
      return { behaviorId: 0, param1: 0, param2: 0 };
    }
    if (action.id.startsWith('TD_')) {
      throw new Error('Tap Dance 不能嵌套调用自身 (TD)');
    }
    return {
      behaviorId: this.resolveBehaviorId(action.zmk?.behaviorHint ?? 'key_press'),
      param1: action.zmk?.param1 ?? 0,
      param2: action.zmk?.param2 ?? 0,
    };
  }

  async createTapDance(name: string): Promise<UnifiedTapDance> {
    const conn = this.requireConn();
    const tdIdx = this.subsystemIds.get('cormoran__runtime_tapdance');
    if (tdIdx === undefined) {
      throw new Error('当前固件未启用 cormoran__runtime_tapdance 子系统');
    }
    const cleanName = (name.trim() || 'TapDance').slice(0, 24);
    const decoded = decodeDyaTapDanceResponse(
      await conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceCreateRequest(cleanName, true)),
    );
    if (decoded.kind !== 'state') {
      throw new Error('创建 Tap Dance 失败：固件未返回状态');
    }
    const noAction = findActionById('KC_NO')!;
    return {
      index: decoded.state.index,
      name: decoded.state.name || cleanName,
      onTap: noAction,
      onHold: noAction,
      onDoubleTap: noAction,
      onTapHold: noAction,
      onTripleTap: noAction,
      tappingTerm: decoded.state.intervalMs || 200,
    };
  }

  async deleteTapDance(index: number): Promise<void> {
    const conn = this.requireConn();
    const tdIdx = this.subsystemIds.get('cormoran__runtime_tapdance');
    if (tdIdx === undefined) {
      throw new Error('当前固件未启用 cormoran__runtime_tapdance 子系统');
    }
    decodeDyaTapDanceResponse(
      await conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceDeleteRequest(index)),
    );
  }

  async saveTapDance(td: UnifiedTapDance): Promise<void> {
    const conn = this.requireConn();
    const tdIdx = this.subsystemIds.get('cormoran__runtime_tapdance');
    if (tdIdx === undefined) {
      throw new Error('当前固件未启用 cormoran__runtime_tapdance 子系统');
    }

    const single = this.actionToTapDanceWire(td.onTap);
    const double = this.actionToTapDanceWire(td.onDoubleTap);
    const triple = this.actionToTapDanceWire(td.onTripleTap);

    if (!single.behaviorId) {
      throw new Error('请先设置「单击 (Single Tap)」按键后再保存 Tap Dance');
    }
    if (triple.behaviorId && !double.behaviorId) {
      throw new Error('设置「三击 (Triple Tap)」前必须先设置「双击 (Double Tap)」');
    }

    // Ensure slot exists
    try {
      decodeDyaTapDanceResponse(
        await conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceGetRequest(td.index)),
      );
    } catch {
      decodeDyaTapDanceResponse(
        await conn.callCustomSubsystem(
          tdIdx,
          encodeDyaTapDanceCreateRequest((td.name ?? `TD ${td.index}`).slice(0, 24), false),
        ),
      );
    }

    // Clear unset counts descending (3 -> 2 -> 1), then apply set counts ascending (1 -> 2 -> 3)
    const ops: Array<{ tapCount: 1 | 2 | 3; wire: DyaTapDanceBindingWire }> = [
      { tapCount: 1, wire: single },
      { tapCount: 2, wire: double },
      { tapCount: 3, wire: triple },
    ];
    ops.sort((a, b) => {
      const aSet = a.wire.behaviorId !== 0;
      const bSet = b.wire.behaviorId !== 0;
      if (aSet === bSet) return aSet ? a.tapCount - b.tapCount : b.tapCount - a.tapCount;
      return aSet ? 1 : -1;
    });

    for (const op of ops) {
      decodeDyaTapDanceResponse(
        await conn.callCustomSubsystem(
          tdIdx,
          encodeDyaTapDanceSetRequest(td.index, op.tapCount, op.wire, false),
        ),
      );
    }

    const intervalMs = Math.min(2000, Math.max(1, Math.round(td.tappingTerm || 200)));
    decodeDyaTapDanceResponse(
      await conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceSetIntervalRequest(intervalMs, false)),
    );
    decodeDyaTapDanceResponse(
      await conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceSaveRequest()),
    );
  }

  override async discardChanges(): Promise<void> {
    await super.discardChanges();
    const tdIdx = this.subsystemIds.get('cormoran__runtime_tapdance');
    if (tdIdx !== undefined && this.conn) {
      try {
        decodeDyaTapDanceResponse(
          await this.conn.callCustomSubsystem(tdIdx, encodeDyaTapDanceDiscardRequest()),
        );
      } catch {
        // Ignore if runtime_tapdance discard is unsupported or has no pending state
      }
    }
  }
}
