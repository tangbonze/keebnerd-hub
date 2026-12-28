import {
  decodeDyaGetMacroResponse,
  decodeDyaListCombosResponse,
  decodeDyaListMacrosResponse,
  decodeDyaTapDanceResponse,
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
  type DyaTapDanceBindingWire,
} from './DyaCustomRpc';
import { findActionById, qmkCodeToAction, zmkBindingToAction } from './KeycodeCatalog';
import { ZmkStudioProtocolAdapter } from './ZmkStudioProtocolAdapter';
import type {
  UnifiedCombo,
  UnifiedKeyAction,
  UnifiedKeymapState,
  UnifiedMacro,
  UnifiedMacroStep,
  UnifiedTapDance,
} from './types';

export class DyaProtocolAdapter extends ZmkStudioProtocolAdapter {
  private subsystemIds = new Map<string, number>();

  constructor(preferredVendorId?: number, preferredProductId?: number) {
    super('dya', preferredVendorId, preferredProductId);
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

    return {
      ...base,
      branch: 'dya',
      capabilities: {
        ...base.capabilities,
        hasEncoders: hasRsr,
        hasMacros: macroIdx !== undefined,
        hasTapDance: tdIdx !== undefined && hasTdBehavior,
        hasCombos: comboIdx !== undefined,
        hasDyaExtensions: true,
        comboTriggerMode: comboIdx !== undefined ? 'position' : 'none',
        transportLabel: 'WebSerial (DYA / ZMK Studio RPC)',
      },
      combos,
      tapDances,
      macros,
      dyaDetails: {
        behaviorsCount: this.behaviors.size,
        hasRuntimeSensorRotate: hasRsr,
        hasPointingBehaviors: hasPointing,
      },
    };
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
