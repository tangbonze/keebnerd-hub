export type FirmwareBranchId = 'zmk-vial' | 'zmk-studio' | 'dya' | 'unknown';
export type EditorType = 'vial' | 'zmk-studio' | 'dya';
export type WorkspaceTab = 'keymap' | 'combos' | 'macros' | 'trackball' | 'advanced' | 'firmware';
export type AccentId = 'rose' | 'violet' | 'blue' | 'amber' | 'copper' | 'teal';
export type Locale = 'en' | 'zh';
export type SplitRole = 'single' | 'left_central' | 'right_central' | 'right_peripheral' | 'dongle';
export type ThemeMode = 'dark' | 'light';
export type ArtifactFormat = 'nrf52-dfu-zip' | 'uf2';
export type ArtifactRole = 'single' | 'left' | 'right' | 'dongle' | 'settings_reset';

export interface BootloaderCaps {
  serialDfu: boolean;
  uf2: boolean;
}

export interface ConnectedKeyboard {
  id: string;
  model: string;
  variant: string;
  branch: FirmwareBranchId;
  version: string;
  splitRole: SplitRole;
  bootloaderCaps: BootloaderCaps;
  productName: string;
  vendorId: number;
  productId: number;
  serialNumber?: string;
  identifiedBy: 'control-hid' | 'heuristic';
  supportsSoftwareDfu: boolean;
  hidDevice?: HIDDevice;
}

export interface FirmwareArtifact {
  name: string;
  role: ArtifactRole;
  variant: string;
  format: ArtifactFormat;
  size: number;
  url: string;
  fallbackUrl?: string;
  sha256: string | null;
}

export interface BranchManifestEntry {
  id: FirmwareBranchId | string;
  gitBranch: string;
  displayName: string;
  editor: EditorType;
  description: string;
  latest: string;
  tagName: string | null;
  publishedAt: string | null;
  releaseUrl: string;
  artifacts: FirmwareArtifact[];
}

export interface KeyboardManifestEntry {
  id: string;
  displayName: string;
  repo: string;
  mcu: 'nrf52840' | 'rp2040';
  layoutType: 'single' | 'split';
  productMatch: string[];
  variants: Array<{ id: string; label: string }>;
  branches: Record<string, BranchManifestEntry>;
}

export interface FirmwareManifest {
  schemaVersion: number;
  generatedAt: string;
  corsProxyBaseUrl: string;
  keyboards: Record<string, KeyboardManifestEntry>;
}

export interface FlashProgress {
  phase:
    | 'downloading'
    | 'verifying'
    | 'entering-dfu'
    | 'awaiting-port'
    | 'flashing'
    | 'completed'
    | 'fallback-download';
  percent: number;
  message: string;
}

export interface EditorEndpoints {
  vial: string;
  'zmk-studio': string;
  dya: string;
}
