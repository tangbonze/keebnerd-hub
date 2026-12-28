import type { FirmwareBranchId } from '../../types/keyboard';

export interface UnifiedCapabilities {
  hasEncoders: boolean;
  hasMacros: boolean;
  hasTapDance: boolean;
  hasCombos: boolean;
  hasDyaExtensions: boolean;
  supportsLayerMgmt: boolean;
  requiresExplicitSave: boolean;
  transportLabel: string;
}

export interface UnifiedKeyAction {
  id: string;
  label: string;
  sublabel?: string;
  category: 'basic' | 'mods' | 'layers' | 'nav' | 'media' | 'zmk' | 'special';
  /** 16-bit QMK/Vial keycode when mapped to Vial */
  qmkCode: number;
  /** ZMK behavior binding template when mapped to ZMK Studio / DYA */
  zmk?: {
    behaviorHint: string;
    param1: number;
    param2: number;
  };
}

export interface UnifiedLayer {
  index: number;
  id: number;
  name: string;
  /** Indexed by physical key position 0..59 */
  bindings: UnifiedKeyAction[];
  /** Encoder bindings indexed by encoder 0..1 */
  encoders: Array<{ cw: UnifiedKeyAction; ccw: UnifiedKeyAction }>;
}

export interface UnifiedKeymapState {
  branch: FirmwareBranchId;
  deviceName: string;
  unlocked: boolean;
  hasUnsavedChanges: boolean;
  capabilities: UnifiedCapabilities;
  layers: UnifiedLayer[];
  macroCount?: number;
  tapDanceCount?: number;
  comboCount?: number;
  keyOverrideCount?: number;
  dyaDetails?: {
    behaviorsCount: number;
    hasRuntimeSensorRotate: boolean;
    hasPointingBehaviors: boolean;
  };
}

export interface KeymapProtocolAdapter {
  readonly branch: FirmwareBranchId;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  loadState(): Promise<UnifiedKeymapState>;
  setKeyBinding(layerIndex: number, keyPosition: number, action: UnifiedKeyAction): Promise<void>;
  setEncoderBinding?(
    layerIndex: number,
    encoderIndex: number,
    direction: 'cw' | 'ccw',
    action: UnifiedKeyAction,
  ): Promise<void>;
  saveChanges(): Promise<void>;
  discardChanges?(): Promise<void>;
  unlock?(): Promise<boolean>;
}
