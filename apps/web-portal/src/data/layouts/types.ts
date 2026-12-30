import type {
  UnifiedCombo,
  UnifiedKeyOverride,
  UnifiedLayer,
  UnifiedMacro,
  UnifiedTapDance,
} from '../../services/protocol/types';

export type KeyboardModelId =
  | 'sofle'
  | 'corne'
  | 'silakka54'
  | 'lily58'
  | 'keyball39'
  | 'keyball44'
  | 'keyball61'
  | 'hpd'
  | 'haili58';

export interface PhysicalKeyDef {
  pos: number;
  label: string;
  row: number;
  col: number;
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
  rx?: number;
  ry?: number;
  isEncoderPush?: boolean;
}

export interface PhysicalEncoderDef {
  index: number;
  label: string;
  x: number;
  y: number;
}

export interface GuidedBootHighlight {
  lowerPos: number;
  raisePos: number;
  bootPos: number;
}

export interface VariantLayoutOverride {
  keyCount: number;
  keys: readonly PhysicalKeyDef[];
  ftvMatrixToPos: readonly number[];
  posToMatrix: ReadonlyMap<number, { row: number; col: number }>;
  guidedBoot: GuidedBootHighlight;
}

export interface KeyboardLayoutDef {
  id: KeyboardModelId;
  displayName: string;
  shortName: string;
  keyCount: number;
  matrixRows: number;
  matrixCols: number;
  ftvMatrixToPos: readonly number[];
  posToMatrix: ReadonlyMap<number, { row: number; col: number }>;
  keys: readonly PhysicalKeyDef[];
  encoders: readonly PhysicalEncoderDef[];
  hasEncoders: boolean;
  guidedBoot: GuidedBootHighlight;
  variantLayouts?: Readonly<Record<string, VariantLayoutOverride>>;
  createPreviewLayers: () => UnifiedLayer[];
  createPreviewCombos: (mode: 'keycode' | 'position') => UnifiedCombo[];
  createPreviewTapDances: () => UnifiedTapDance[];
  createPreviewMacros: () => UnifiedMacro[];
  createPreviewKeyOverrides: () => UnifiedKeyOverride[];
}
