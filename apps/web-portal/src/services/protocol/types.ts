import type { FirmwareBranchId } from '../../types/keyboard';
import type { DyaTrackball } from './DyaTrackballRpc';
import type { DyaPointingProcessors } from './DyaProcessorRpc';
import type { DyaTrackballModeSettings } from './DyaTrackballModeRpc';

export interface UnifiedCapabilities {
  hasEncoders: boolean;
  hasMacros: boolean;
  hasTapDance: boolean;
  hasCombos: boolean;
  hasKeyOverrides: boolean;
  hasDyaExtensions: boolean;
  supportsLayerMgmt: boolean;
  supportsPhysicalLayoutSwitch: boolean;
  supportsQmkSettings: boolean;
  supportsBleMgmt: boolean;
  supportsKeyTester: boolean;
  requiresExplicitSave: boolean;
  comboTriggerMode: 'keycode' | 'position' | 'none';
  transportLabel: string;
}

export interface UnifiedPhysicalKeyAttr {
  width: number;
  height: number;
  x: number;
  y: number;
  r: number;
  rx: number;
  ry: number;
}

export interface UnifiedPhysicalLayout {
  index: number;
  name: string;
  keyCount: number;
  keys?: UnifiedPhysicalKeyAttr[];
}

export interface UnifiedQmkSettings {
  supportedQsids: number[];
  graveEscOverride: number;
  comboTermMs: number;
  oskTapToggle: number;
  oskTimeoutMs: number;
  tapCodeDelayMs: number;
  magicFlags: number;
}

export interface UnifiedBleProfile {
  index: number;
  name: string;
  address: string;
  isConnected: boolean;
  isOpen: boolean;
  isActive: boolean;
}

export interface UnifiedBleSplitInfo {
  isSplit: boolean;
  isCentral: boolean;
  peripheralConnected: boolean;
  centralBonded: boolean;
}

export interface UnifiedBleState {
  profiles: UnifiedBleProfile[];
  maxProfiles: number;
  outputPriority: 'usb' | 'ble';
  splitInfo?: UnifiedBleSplitInfo;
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

export interface UnifiedCombo {
  index: number;
  name?: string;
  mode: 'keycode' | 'position';
  /** Used by zmk-vial (up to 4 trigger keycodes) */
  triggers: UnifiedKeyAction[];
  /** Used by DYA runtime_combo (physical key positions 0..59) */
  keyPositions: number[];
  output: UnifiedKeyAction;
  enabled: boolean;
  layerMask?: number;
  timeoutMs?: number;
}

export interface UnifiedTapDance {
  index: number;
  name?: string;
  onTap: UnifiedKeyAction;
  onHold: UnifiedKeyAction;
  onDoubleTap: UnifiedKeyAction;
  onTapHold: UnifiedKeyAction;
  onTripleTap?: UnifiedKeyAction;
  tappingTerm: number;
}

export type UnifiedMacroStep =
  | { type: 'text'; text: string }
  | { type: 'tap' | 'down' | 'up'; action: UnifiedKeyAction }
  | { type: 'delay'; ms: number };

export interface UnifiedMacro {
  index: number;
  name: string;
  steps: UnifiedMacroStep[];
}

export interface UnifiedKeyOverride {
  index: number;
  trigger: UnifiedKeyAction;
  replacement: UnifiedKeyAction;
  layers: number;
  triggerMods: number;
  negativeModMask: number;
  suppressedMods: number;
  enabled: boolean;
}

export interface UnifiedKeymapState {
  branch: FirmwareBranchId;
  deviceName: string;
  unlocked: boolean;
  hasUnsavedChanges: boolean;
  capabilities: UnifiedCapabilities;
  layers: UnifiedLayer[];
  combos: UnifiedCombo[];
  tapDances: UnifiedTapDance[];
  macros: UnifiedMacro[];
  keyOverrides: UnifiedKeyOverride[];
  macroBufferSize?: number;
  layerMgmtMeta?: {
    availableLayers: number;
    maxLayerNameLength: number;
  };
  physicalLayouts?: {
    activeIndex: number;
    layouts: UnifiedPhysicalLayout[];
  };
  qmkSettings?: UnifiedQmkSettings;
  bleState?: UnifiedBleState;
  dyaDetails?: {
    behaviorsCount: number;
    hasRuntimeSensorRotate: boolean;
    hasPointingBehaviors: boolean;
    hasTrackballMode?: boolean;
  };
}

export interface KeymapProtocolAdapter {
  readonly branch: FirmwareBranchId;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  loadState(options?: { refreshBehaviors?: boolean }): Promise<UnifiedKeymapState>;
  setKeyBinding(layerIndex: number, keyPosition: number, action: UnifiedKeyAction): Promise<void>;
  setEncoderBinding?(
    layerIndex: number,
    encoderIndex: number,
    direction: 'cw' | 'ccw',
    action: UnifiedKeyAction,
  ): Promise<void>;
  addLayer?(): Promise<void>;
  removeLayer?(layerIndex: number): Promise<void>;
  renameLayer?(layerId: number, name: string): Promise<void>;
  moveLayer?(startIndex: number, destIndex: number): Promise<void>;
  setActivePhysicalLayout?(layoutIndex: number): Promise<void>;
  saveCombo?(combo: UnifiedCombo): Promise<void>;
  saveTapDance?(td: UnifiedTapDance): Promise<void>;
  createTapDance?(name: string): Promise<UnifiedTapDance>;
  deleteTapDance?(index: number): Promise<void>;
  saveMacro?(macro: UnifiedMacro, allMacros: UnifiedMacro[]): Promise<void>;
  saveKeyOverride?(ko: UnifiedKeyOverride): Promise<void>;
  saveQmkSettings?(settings: UnifiedQmkSettings): Promise<void>;
  resetQmkSettings?(): Promise<void>;
  readTrackballOptions?(): Promise<number>;
  writeTrackballOptions?(options: number): Promise<number>;
  readDyaTrackballs?(): Promise<DyaTrackball[]>;
  saveDyaTrackball?(before: DyaTrackball, after: DyaTrackball): Promise<DyaTrackball[]>;
  readDyaProcessors?(): Promise<DyaPointingProcessors>;
  saveDyaProcessors?(before: DyaPointingProcessors, after: DyaPointingProcessors): Promise<DyaPointingProcessors>;
  readDyaTrackballMode?(): Promise<DyaTrackballModeSettings>;
  saveDyaTrackballMode?(before: DyaTrackballModeSettings, after: DyaTrackballModeSettings): Promise<DyaTrackballModeSettings>;
  switchBleProfile?(index: number): Promise<void>;
  setBleProfileName?(index: number, name: string): Promise<void>;
  unpairBleProfile?(index: number): Promise<void>;
  setOutputPriority?(priority: 'usb' | 'ble'): Promise<void>;
  forgetSplitBond?(): Promise<void>;
  startKeyTester?(onPositions: (activePositions: number[]) => void): Promise<void>;
  stopKeyTester?(): Promise<void>;
  saveChanges(): Promise<void>;
  discardChanges?(): Promise<void>;
  unlock?(): Promise<boolean>;
}
