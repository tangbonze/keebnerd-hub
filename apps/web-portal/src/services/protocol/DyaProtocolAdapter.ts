import {
  decodeDyaGetMacroResponse,
  decodeDyaListCombosResponse,
  decodeDyaListMacrosResponse,
  encodeDyaAppendMacroStepRequest,
  encodeDyaCreateMacroRequest,
  encodeDyaGetMacroRequest,
  encodeDyaListCombosRequest,
  encodeDyaListMacrosRequest,
  encodeDyaSaveMacrosRequest,
  encodeDyaSetComboRequest,
  encodeDyaSetMacroStepCountRequest,
} from './DyaCustomRpc';
import { qmkCodeToAction, zmkBindingToAction } from './KeycodeCatalog';
import { ZmkStudioProtocolAdapter } from './ZmkStudioProtocolAdapter';
import type {
  UnifiedCombo,
  UnifiedKeymapState,
  UnifiedMacro,
  UnifiedMacroStep,
} from './types';

export class DyaProtocolAdapter extends ZmkStudioProtocolAdapter {
  private subsystemIds = new Map<string, number>();

  constructor() {
    super('dya');
  }

  override async loadState(): Promise<UnifiedKeymapState> {
    const base = await super.loadState();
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

    return {
      ...base,
      branch: 'dya',
      capabilities: {
        ...base.capabilities,
        hasEncoders: hasRsr,
        hasMacros: macroIdx !== undefined,
        hasCombos: comboIdx !== undefined,
        hasDyaExtensions: true,
        comboTriggerMode: comboIdx !== undefined ? 'position' : 'none',
        transportLabel: 'WebSerial (DYA / ZMK Studio RPC)',
      },
      combos,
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
}
