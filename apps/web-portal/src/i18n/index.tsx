import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { UnifiedKeyAction } from '../services/protocol/types';
import type { Locale } from '../types/keyboard';

export const LOCALE_STORAGE_KEY = 'keebnerd:locale';

export function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'en';
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === 'zh' ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}

const EN_MESSAGES = {
  common: {
    preview: 'Preview',
    unsupported: 'N/A',
    disabledBadge: 'Disabled',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    clear: 'Clear',
    apply: 'Apply',
    saving: 'Saving...',
    enabled: 'Enabled',
    disabled: 'Disabled',
    notConnected: 'Not Connected',
    offlinePreview: 'Offline Preview',
  },
  topBar: {
    tabs: {
      keymap: 'Keymap',
      combos: 'Combos',
      macros: 'Macros & Dynamic',
      trackball: 'Trackball',
      advanced: 'Advanced',
      firmware: 'Firmware',
    },
    previewMode: 'Preview Mode',
    unsupportedTooltip: 'Not supported by the current firmware branch (click to view disabled state)',
    updateTooltip: 'Firmware update available',
    disconnect: 'Disconnect',
    connect: 'Connect Keyboard',
    connecting: 'Connecting...',
    settingsTooltip: 'Proxy Settings',
    languageTooltip: 'Switch language (EN / ZH)',
  },
  bottomBar: {
    controlHidReady: (branch: string) => `0xFF69 Handshake (${branch})`,
    compatMode: (branch: string) => `Compat Mode (${branch})`,
    accentTitle: 'Accent Color',
  },
  categories: {
    basic: 'Basic',
    mods: 'Modifiers',
    layers: 'Layers',
    nav: 'Nav & Fn',
    media: 'Media & Mouse',
    zmk: 'ZMK / BT / DFU',
    special: 'Macros / TD',
  } satisfies Record<UnifiedKeyAction['category'], string>,
  keymap: {
    awaitingUsb: (model: string) => `${model} · Awaiting USB`,
    plugToDetect: 'Plug in USB to auto-detect branch',
    authorizeChannel: 'Authorize Keymap Edit',
    readingKeymap: 'Reading Keymap...',
    unlock: 'Unlock Keyboard',
    ready: 'Ready',
    discard: 'Discard',
    discarding: 'Discarding...',
    saveKeymap: 'Save Keymap',
    encoderDisabledTooltip: 'Runtime encoder remapping is not supported on this branch',
    editingEncoder: (label: string, dir: 'cw' | 'ccw') =>
      `Editing: ${label} (${dir === 'cw' ? 'CW' : 'CCW'})`,
    editingKey: (pos: number) => `Editing: Key #${pos}`,
    selectHint: 'Click a key or encoder above',
    searchPlaceholder: 'Search keycodes (e.g. LT, MT, Boot)...',
    ltHoldLabel: 'Hold Layer',
    mtHoldLabel: 'Hold Modifier',
    holdTapKeyLabel: 'Tap Key',
    holdTapPreviewLabel: 'Result',
    vialUnlockingNotice:
      'Hold both Vial unlock keys on the keyboard for ~2s (within 10s) to complete unlock...',
    vialUnlockTimeout:
      'Vial unlock timed out — hold both unlock keys on the keyboard, or update to the latest unlocked zmk-vial firmware.',
    ltModalTitle: 'Configure Layer-Tap · LT(layer, key)',
    ltModalDesc: 'Hold to activate the target layer; tap to send the chosen key.',
    mtModalTitle: 'Configure Mod-Tap · MT(mod, key)',
    mtModalDesc: 'Hold to act as a modifier; tap to send the chosen key.',
    ltTileSublabel: 'Layer-Tap...',
    mtTileSublabel: 'Mod-Tap...',
    macroUnsupportedReason: 'Macros M() are not supported on this branch',
    tdUnsupportedReason: 'Tap Dance TD() is not supported on this branch',
    addLayer: 'Add Layer',
    renameLayer: 'Rename Layer',
    moveLayerLeft: 'Move Layer Left',
    moveLayerRight: 'Move Layer Right',
    removeLayer: 'Remove Layer',
    layerMgmtUnsupported: 'Dynamic layer add/rename/reorder is only supported on ZMK Studio & DYA',
    physicalLayoutLabel: 'Physical Layout:',
    physicalLayoutUnsupported: 'Runtime physical layout switching requires ZMK Studio or DYA',
    singlePhysicalLayout: 'Single layout',
    keyTesterStart: 'Key Tester',
    keyTesterStop: 'Stop Tester',
    keyTesterIntercept: 'Silent Intercept (HID)',
    keyTesterInterceptHint: 'Suppress OS keystrokes while testing over USB HID (DYA zmk-matrix-tester)',
    keyTesterUnsupported: 'Live Key Tester is supported on ZMK-Vial and DYA',
    keyTesterCount: (tested: number, total: number) => `${tested}/${total} tested`,
    keyTesterClear: 'Clear',
  },
  modal: {
    defaultTitle: 'Select Key Action',
    searchPlaceholder: 'Search keycodes...',
  },
  combos: {
    title: (count: number) => `Combos (${count})`,
    unsupportedBanner: (branch: string) =>
      `Current firmware branch (${branch}) does not enable runtime Combos (official ZMK Studio v0.3.0 requires build-time definitions in keymap). Controls below are grayed out. Switch to ZMK-Vial or DYA Studio in Firmware to edit Combos live.`,
    dyaHint: (model: string) => `DYA Mode: Click physical ${model} key positions below as combo triggers`,
    vialHint: 'Vial Mode: Select up to 4 trigger keycodes and 1 output action',
    emptyTrigger: 'Empty slot',
    unsetTrigger: 'No trigger keys',
    triggersHeader: 'Trigger Keys (up to 4, pressed together)',
    triggerSlot: (n: number) => `Trigger ${n}`,
    outputAction: 'Output Action',
    dyaSelectHint: (positions: string) =>
      `Click keys below to pick trigger positions (selected: ${positions || 'none'})`,
    pickerOutputTitle: 'Select Combo Output Action',
    pickerTriggerTitle: 'Select Combo Trigger Key',
  },
  dynamic: {
    subTabs: {
      macros: (n: number) => `Macros (${n})`,
      tapdance: (n: number) => `Tap Dance (${n})`,
      overrides: (n: number) => `Key Overrides (${n})`,
    },
    subTabDisabledTip: 'Not supported on this branch (click to view disabled UI)',
    offlineNote: 'Offline preview (bind M(0)/TD(0) in Keymap to trigger)',
    unsupportedMacros: (branch: string) =>
      `Current firmware branch (${branch}) does not enable runtime Macros. Controls below are disabled; switch to ZMK-Vial or DYA Studio.`,
    unsupportedTapDance: (branch: string) =>
      `Current firmware branch (${branch}) does not enable runtime Tap Dance. Controls below are disabled; switch to ZMK-Vial or DYA Studio (v1.1.2+).`,
    unsupportedOverrides: (branch: string) =>
      `Current firmware branch (${branch}) does not support runtime Key Overrides. Controls below are disabled; please switch to ZMK-Vial.`,
    stepsCount: (n: number) => `${n} steps`,
    macroHint: (idx: number) => `Assign M(${idx}) to any key in Keymap to trigger this macro sequence`,
    saveMacro: 'Save Macro',
    addText: '+ Text',
    addTap: '+ Tap Key',
    addDown: '+ Key Down',
    addUp: '+ Key Up',
    addDelay: '+ Delay ms',
    noSteps: 'No macro steps yet. Use the buttons above to add text, keys, or delays.',
    textPlaceholder: 'Enter ASCII text...',
    delayLabel: 'Delay (ms):',
    tdHint: (idx: number) => `Assign TD(${idx}) in Keymap to activate`,
    tdAdd: '+ New TD',
    tdEmpty: 'No DYA Tap Dance entries yet. Create TD(0) to start configuring.',
    tdSingleRequired: 'Set Single Tap before saving to DYA firmware',
    saveTd: 'Save Tap Dance',
    tdFields: {
      onTap: 'On Tap',
      onHold: 'On Hold',
      onDoubleTap: 'Double Tap',
      onTapHold: 'Tap + Hold',
      onSingleTap: 'Single Tap (1x)',
      onTripleTap: 'Triple Tap (3x)',
    },
    tappingTerm: 'Tapping Term (ms)',
    tdIntervalGlobal: 'Global Tap Interval (ms)',
    koTrigger: 'Trigger Key',
    koOutput: 'Replacement',
  },
  advanced: {
    heading: 'Device Capabilities & Advanced Diagnostics',
    subtitle:
      'Unified workspace automatically inspects the active firmware branch (ZMK-Vial / ZMK Studio / DYA) and exposes branch-specific capabilities.',
    identityHeader: 'Auto Hardware Identification (Scheme A · 0xFF69 Control Raw HID)',
    model: 'Model',
    branch: 'Firmware Branch',
    identifiedBy: 'Identified By',
    transport: 'Protocol Transport',
    idControlHid: '0xFF69 Raw HID',
    idHeuristic: 'USB Heuristic',
    vialCardTitle: 'ZMK-Vial Dynamic Table Capacity',
    vialMacros: 'Macro Slots',
    vialTapDance: 'Tap Dance Slots',
    vialCombos: 'Combo Slots',
    vialOverrides: 'Key Overrides',
    vialUnavailable: (branch: string) =>
      `Active branch is ${branch}. Vial dynamic Macro / Tap Dance tables are only active on zmk-vial.`,
    dyaCardTitle: 'DYA / Studio Extension Probe',
    dyaBehaviors: 'Registered Behaviors',
    dyaRsr: 'Runtime Sensor Rotate (RSR)',
    dyaPointing: 'Pointing / Mouse Support',
    dyaEnabled: 'Enabled',
    dyaRsrFallback: 'Default fallback',
    dyaDisabled: 'Not enabled',
    dyaUnavailable:
      'Connect a DYA firmware keyboard to inspect Runtime Sensor Rotate and DYA extension modules.',
    encoderTip: (hasEncoders: boolean, model: string) =>
      hasEncoders
        ? `Left/Right ${model} rotary encoder bindings (CW / CCW) can be edited directly on the center encoder cards in Keymap.`
        : `${model} does not have rotary encoders; all matrix keys can be edited directly in Keymap.`,
    qmkCardTitle: 'QMK Runtime Settings (ZMK-Vial)',
    qmkUnavailable: (branch: string) =>
      `Active branch is ${branch}. QMK runtime settings (Magic swaps, Combo Term, OSK, Tap Delay) are only supported on zmk-vial.`,
    qmkSave: 'Save Settings',
    qmkReset: 'Reset Defaults',
    qmkComboTerm: 'Combo Term (ms)',
    qmkTapDelay: 'Macro Tap Delay (ms)',
    qmkOskToggle: 'One-Shot Tap Toggle',
    qmkOskTimeout: 'One-Shot Timeout (ms)',
    qmkGraveEsc: 'Grave Escape Overrides',
    qmkMagicTitle: 'Magic Key Swaps',
    qmkMagicFlags: {
      swapCtlCaps: 'Swap Ctrl / Caps Lock',
      capsToCtl: 'Caps Lock -> Ctrl',
      swapLAltGui: 'Swap Left Alt / GUI',
      swapRAltGui: 'Swap Right Alt / GUI',
      noGui: 'Disable GUI (Win)',
      swapGrvEsc: 'Swap Grave / Esc',
      swapBslsBsp: 'Swap Backslash / Bksp',
      swapLCtlGui: 'Swap Left Ctrl / GUI',
      swapRCtlGui: 'Swap Right Ctrl / GUI',
    },
    bleCardTitle: 'BLE Profile Slots & Output Priority (DYA)',
    bleUnavailable: (branch: string) =>
      `Active branch is ${branch}. BLE slot renaming, switching, unpairing, and USB/BLE priority require DYA.`,
    bleOutputPriority: 'Output',
    bleForgetSplit: 'Reset Split Bond',
    bleSlot: (n: number) => `Slot ${n}`,
    bleActive: 'Active',
    bleConnected: 'Connected',
    bleOpen: 'Open',
    blePaired: 'Paired',
    bleNamePlaceholder: 'Custom host name...',
    bleSwitch: 'Switch',
    bleUnpair: 'Unpair slot',
  },
  firmware: {
    heading: 'Firmware Updates & Split Flashing',
    subtitle:
      'Fetch branch builds from GitHub Releases with SHA-256 verification and dual WebSerial DFU (.zip) / UF2 flashing.',
    roles: {
      leftTitle: 'Left Central',
      leftSubDfu: 'Supports 0xFF69 software DFU entry',
      leftSubManual: 'Connect left half USB for auto DFU entry',
      rightTitle: 'Right Peripheral',
      rightSub: 'CONFIG_ZMK_USB=n, double-tap Reset over USB',
      resetTitle: 'settings_reset',
      resetSub: 'Clear old NVS storage before cross-branch flashing',
    },
    targetBranch: 'Target Firmware Branch',
    serialDfu: 'Serial DFU (.zip)',
    uf2Drive: 'UF2 Drive (.uf2)',
    crossBranchWarn: (from: string, to: string) =>
      `Cross-branch switch (${from} → ${to}): flash settings_reset first to clear incompatible NVS data before flashing the target branch.`,
    localFirmware: 'Local Firmware',
    githubRelease: 'GitHub Release',
    newBadge: 'New',
    noArtifactsPre: 'No release artifacts published for this branch yet. Visit',
    noArtifactsRepo: 'GitHub Repo',
    noArtifactsPost: 'or choose a local file.',
    replaceFile: 'Change File',
    chooseLocal: 'Local .zip/.uf2',
    flashing: 'Flashing...',
    enterDfuAndFlash: 'Enter DFU & Flash',
    startFlash: 'Start Flash',
    awaitingPort: 'Select the nRF52 Bootloader serial port in the browser prompt...',
    readingLocal: (name: string) => `Reading local firmware ${name}...`,
    downloading: (name: string) => `Downloading ${name} from GitHub and verifying SHA-256...`,
    noArtifactError:
      'No artifacts published on GitHub Releases for this branch yet. Select a local .zip / .uf2 file instead.',
    enteringDfu: 'Sending 0xFF69 Raw HID bootloader command to enter DFU...',
    fallbackDownload: (name: string, detail: string) =>
      `Downloaded ${name} (${detail}). Drag and drop the file into the NICENANO / RPI-RP2 drive.`,
    branchBadges: {
      'zmk-vial': 'Vial Client Ready',
      'zmk-studio': 'Official ZMK',
      dya: 'Feature-Rich',
    } as Record<string, string>,
    branchDescriptions: {
      'zmk-vial':
        'Compatible with Vial desktop/web client and KeebNERD Hub. Supports live Macros, Tap Dance, Combos, and Key Overrides.',
      'zmk-studio':
        'Official ZMK runtime keymap solution — clean, stable, and lightweight for standard keymap and layer editing.',
      dya:
        'Feature-rich enhanced DYA Studio firmware: adds browser-side Macros, Combos, Tap Dance, encoder mapping, BLE profiles, and OS auto-layer detection.',
    } as Record<string, string>,
    wizard: {
      steps: [
        '1. Hardware & Half',
        '2. Branch & File',
        '3. Enter DFU',
        '4. Flash & Verify',
      ],
      prevStep: 'Back',
      nextStep: 'Next Step',
      step1Title: 'Step 1 · Select Keyboard Model, Display & Split Half',
      step1ModelLabel: 'Keyboard Model',
      step1VariantLabel: 'Screen / Hardware Variant',
      step1HalfLabel: 'Select Half to Flash',
      whyRightNoDfuTitle: 'Why can’t the right peripheral enter DFU automatically via USB?',
      whyRightNoDfuBody:
        'In ZMK wireless splits, the peripheral disables USB HID/control stacks (CONFIG_ZMK_USB=n) and talks only to the left central over BLE. Neither BLE split nor Adafruit nRF52 Bootloader supports wireless DFU reboot—plug USB directly into the right half and double-tap Reset to wake its bootloader.',
      step2Title: 'Step 2 · Choose Target Branch or Local File & Flash Method',
      switchToResetBtn: 'Switch to settings_reset first',
      step3Title: 'Step 3 · Connect Cable & Enter DFU Bootloader',
      dfuAutoBadge: '0xFF69 Software DFU Ready',
      dfuAutoTitle: 'Left Central detected over USB — 1-click DFU entry available',
      dfuAutoDesc:
        'Click below to send the 0xFF69 Raw HID bootloader command. Your keyboard will reboot into DFU mode in ~1s without pressing Reset.',
      dfuTriggerNow: 'Enter DFU Mode & Continue',
      dfuSentOk: 'DFU command acknowledged — wait for bootloader enumeration then proceed.',
      dfuSkipManual: 'Already in DFU / Flash manually instead',
      dfuManualTitle: (roleLabel: string) => `Manual DFU Entry (${roleLabel})`,
      dfuManualSteps: [
        'Connect ONLY the target half directly to your computer using a USB data cable.',
        'Quickly double-tap the physical Reset button on the PCB (or short RST to GND twice within 0.5s).',
        'Verify the controller LED begins pulsing/breathing (or the NICENANO UF2 drive appears).',
      ],
      dfuManualConfirm: "I'm in DFU Mode — Next",
      step4Title: 'Step 4 · Review Summary & Flash Firmware',
      summaryTarget: 'Target Half',
      summarySource: 'Firmware Source',
      summaryFormat: 'Flash Protocol',
      summaryDfu: 'DFU Readiness',
      dfuStatusReady: 'Bootloader ready (confirmed)',
      dfuStatusWillAuto: 'Auto-enter via 0xFF69 before flashing',
      flashSuccessTitle: 'Firmware Flash Completed',
      flashSuccessDesc:
        'Wait ~2s or reconnect USB for KeebNERD Hub to automatically identify the updated firmware. For split keyboards, repeat for the other half if needed.',
      flashAnother: 'Flash Another Half',
      modeGuided: 'Guided Split Update (Right → Left · No Reset)',
      modeSingle: 'Single Half / Reset Recovery',
      guidedSteps: [
        '1. Target Branch',
        '2. Right Half (Key)',
        '3. Left Half (Auto DFU)',
        '4. Complete',
      ],
      guidedStep1Desc:
        'Connect your Left half first so KeebNERD Hub can auto-detect your model & current branch, then choose the target firmware below.',
      detectedHardware: (model: string, branch: string, version: string) =>
        `Detected: ${model} · ${branch} · v${version}`,
      awaitingLeftDetect: 'Plug in Left half USB (optional) or choose your model & variant manually.',
      pairedArtifactsLabel: 'Matched Firmware Pair',
      guidedStep2Title: 'Step 2 · Flash Right Peripheral First (Zero Reset Button Needed)',
      guidedStep2WhyOrder:
        'Why Right first? Because your halves are currently paired wirelessly—we use the Right Bootloader key before updating Left.',
      guidedStep2Checklist: [
        'Keep the Left half powered ON (battery switch on), unplug USB from Left and plug the USB cable into the Right half.',
        'Hold both inner thumb layer keys (LWR + RSE) together, then tap the outermost Right thumb key (BOOT).',
        'When the Right controller LED starts breathing, click Flash Right Half and pick the DFU Serial Port in the browser popup (no UF2 drag needed).',
      ],
      visualKeyLegendHold: (lwr: number, rse: number) =>
        `Hold together: LWR (#${lwr}) + RSE (#${rse})`,
      visualKeyLegendTap: (boot: number) => `Tap: Right BOOT (#${boot})`,
      flashRightBtn: 'Flash Right Half',
      skipRightBtn: 'Skip Right',
      resetFallbackToggle: 'Halves disconnected or key didn’t work? Show Reset fallback',
      resetFallbackHint:
        'Quickly double-tap the physical Reset button on the Right PCB (or short RST + GND twice within 0.5s) while USB is plugged into the Right half.',
      guidedStep3Title: 'Step 3 · Move USB Back to Left Central (Auto 0xFF69 DFU)',
      guidedStep3Desc:
        'Unplug USB from Right and plug it back into the Left half. Click Flash below — KeebNERD Hub enters DFU via 0xFF69 and flashes directly over USB Serial.',
      leftReadyBadge: 'Left Central Connected (0xFF69 Auto DFU Ready)',
      leftWaitingBadge: 'Waiting for Left Central USB reconnection (or click Flash if already in DFU)...',
      flashLeftAutoBtn: '1. Enter DFU via 0xFF69',
      flashLeftDirectBtn: 'Select DFU Port & Flash Left',
      leftDfuReadyNote: 'Left half is in DFU mode — click below to pick its Serial Port and flash.',
      guidedDoneTitle: 'Both Halves Updated Successfully!',
      guidedDoneDesc:
        'Your split keyboard is now running the updated firmware on both halves. Reconnect USB to Left to start using or remapping keys.',
      rightFlashedTag: 'Right Half Flashed',
      leftFlashedTag: 'Left Half Flashed',
      restartWizardBtn: 'Run Another Update',
      versionUpToDate: (v: string) => `Up to date · v${v}`,
      versionUpdateBadge: (cur: string, latest: string) => `Update: v${cur} → v${latest}`,
      uf2DownloadedGuide: (name: string) =>
        `${name} verified (SHA-256) and saved to Downloads — drag this file into the NICENANO drive in Finder (Chrome blocks direct folder write to UF2 system drives).`,
      uf2ConfirmDraggedNext: 'Dragged into NICENANO — Next Step',
    },
  },
  settings: {
    title: 'KeebNERD Hub Settings',
    proxyLabel: 'Cloudflare Worker CORS Proxy URL (for downloading GitHub Release binaries)',
  },
};

const ZH_MESSAGES: typeof EN_MESSAGES = {
  common: {
    preview: '预览',
    unsupported: '未支持',
    disabledBadge: '已置灰',
    save: '保存',
    cancel: '取消',
    close: '关闭',
    clear: '清空',
    apply: '应用到键盘',
    saving: '写入中...',
    enabled: '已启用',
    disabled: '已禁用',
    notConnected: '未连接',
    offlinePreview: '离线预览',
  },
  topBar: {
    tabs: {
      keymap: '键位布局',
      combos: 'Combos',
      macros: '宏与动态',
      trackball: '轨迹球',
      advanced: '高级特性',
      firmware: '固件刷机',
    },
    previewMode: '离线预览模式',
    unsupportedTooltip: '当前固件分支不支持此功能（点击可查看置灰状态）',
    updateTooltip: '发现可更新固件',
    disconnect: '断开',
    connect: '连接键盘',
    connecting: '连接中...',
    settingsTooltip: '代理设置',
    languageTooltip: '切换中英文界面 (EN / 中文)',
  },
  bottomBar: {
    controlHidReady: (branch: string) => `0xFF69 已握手 (${branch})`,
    compatMode: (branch: string) => `兼容模式 (${branch})`,
    accentTitle: '主题强调色',
  },
  categories: {
    basic: '基础键',
    mods: '修饰键',
    layers: '层切换',
    nav: '功能与导航',
    media: '媒体与鼠标',
    zmk: 'ZMK / 蓝牙 / DFU',
    special: '宏 / TapDance',
  },
  keymap: {
    awaitingUsb: (model: string) => `${model} · 等待识别`,
    plugToDetect: '插线自动匹配分支',
    authorizeChannel: '授权 Keymap 修改',
    readingKeymap: '读取键位中...',
    unlock: '解锁键盘',
    ready: '已就绪',
    discard: '重置',
    discarding: '重置中...',
    saveKeymap: '保存键位',
    encoderDisabledTooltip: '当前分支不支持运行时修改编码器',
    editingEncoder: (label: string, dir: 'cw' | 'ccw') =>
      `正在编辑：${label} (${dir === 'cw' ? '顺时针' : '逆时针'})`,
    editingKey: (pos: number) => `正在编辑：按键 #${pos}`,
    selectHint: '请点击上方按键或编码器',
    searchPlaceholder: '搜索键码 (如 LT / MT / Boot)...',
    ltHoldLabel: '长按触发目标层',
    mtHoldLabel: '长按触发修饰键',
    holdTapKeyLabel: '轻按发送键值',
    holdTapPreviewLabel: '生成键值',
    vialUnlockingNotice:
      '请在 10 秒内同时长按实体键盘上的双键解锁组合（约 2 秒）完成 Vial 解锁，或升级到默认解锁的新版固件…',
    vialUnlockTimeout:
      'Vial 解锁等待超时：请同时长按键盘上的双键解锁组合后重试，或在「固件刷机」升级到默认解锁的最新 zmk-vial 固件。',
    ltModalTitle: '配置 LT(layer, key) 长按切层 / 轻按发键',
    ltModalDesc: '按住切换到指定层，轻按发送下面的单键（支持全分支）。',
    mtModalTitle: '配置 MT(mod, key) 长按修饰 / 轻按发键',
    mtModalDesc: '按住作为修饰键，轻按发送下面的单键（支持全分支）。',
    ltTileSublabel: '弹窗设置...',
    mtTileSublabel: '弹窗设置...',
    macroUnsupportedReason: '当前分支不支持宏 M()',
    tdUnsupportedReason: '当前分支不支持 Tap Dance TD()',
    addLayer: '新增层',
    renameLayer: '重命名层',
    moveLayerLeft: '左移层顺序',
    moveLayerRight: '右移层顺序',
    removeLayer: '删除当前层',
    layerMgmtUnsupported: '动态增删/重命名/排序层仅 ZMK Studio 与 DYA 支持，zmk-vial 为固定层数',
    physicalLayoutLabel: '物理布局:',
    physicalLayoutUnsupported: '物理布局切换仅 ZMK Studio 与 DYA 支持',
    singlePhysicalLayout: '仅单布局',
    keyTesterStart: '按键测试',
    keyTesterStop: '停止测试',
    keyTesterIntercept: '静默拦截测试 (HID)',
    keyTesterInterceptHint: '测试期间拦截按键避免误输入到系统（DYA zmk-matrix-tester）',
    keyTesterUnsupported: '实时按键测试支持 ZMK-Vial 与 DYA，ZMK Studio 暂不支持',
    keyTesterCount: (tested: number, total: number) => `已测 ${tested}/${total}`,
    keyTesterClear: '清除',
  },
  modal: {
    defaultTitle: '选择按键动作',
    searchPlaceholder: '搜索键码...',
  },
  combos: {
    title: (count: number) => `Combos 组合键 (${count})`,
    unsupportedBanner: (branch: string) =>
      `当前固件分支（${branch}）未启用运行时 Combo 接口（官方 ZMK Studio v0.3.0 需在 keymap 中编译定义），下列控件已置灰禁用。可在「固件刷机」中切换为 ZMK-Vial 或 DYA Studio 分支启用实时配置。`,
    dyaHint: (model: string) => `DYA 模式：点击下方 ${model} 物理按键位置作为同时按下的触发组合`,
    vialHint: 'Vial 模式：选择最多 4 个触发键码与 1 个输出键码',
    emptyTrigger: '空槽位',
    unsetTrigger: '未设置触发键',
    triggersHeader: '触发键（最多 4 个，同时按下触发）',
    triggerSlot: (n: number) => `触发键 ${n}`,
    outputAction: '输出动作',
    dyaSelectHint: (positions: string) =>
      `点击键位选择物理触发位置（已选：${positions || '无'}）`,
    pickerOutputTitle: '选择 Combo 输出键',
    pickerTriggerTitle: '选择 Combo 触发键',
  },
  dynamic: {
    subTabs: {
      macros: (n: number) => `Macros 宏 (${n})`,
      tapdance: (n: number) => `Tap Dance 连击 (${n})`,
      overrides: (n: number) => `Key Overrides 覆写 (${n})`,
    },
    subTabDisabledTip: '当前分支不支持此项（点击可查看置灰界面）',
    offlineNote: '离线预览（键位页绑定 M(0)/TD(0) 后生效）',
    unsupportedMacros: (branch: string) =>
      `当前固件分支（${branch}）未启用运行时 Macros 接口，下列控件已置灰禁用；可切换至 ZMK-Vial 或 DYA Studio 分支使用。`,
    unsupportedTapDance: (branch: string) =>
      `当前固件分支（${branch}）未启用 Tap Dance 运行时编辑，下列控件已置灰禁用；请切换至 ZMK-Vial 或 DYA Studio（v1.1.2+）分支。`,
    unsupportedOverrides: (branch: string) =>
      `当前固件分支（${branch}）不支持 Key Overrides 运行时编辑，下列控件已置灰禁用；请切换至 ZMK-Vial 分支。`,
    stepsCount: (n: number) => `${n} 步`,
    macroHint: (idx: number) =>
      `在「键位布局」里将任意按键设为 M(${idx}) 即可触发此宏序列`,
    saveMacro: '保存宏',
    addText: '+ 文本',
    addTap: '+ 按键 Tap',
    addDown: '+ 按下 Down',
    addUp: '+ 松开 Up',
    addDelay: '+ 延时 ms',
    noSteps: '暂无宏步骤，点击上方按钮添加文本、按键或延时。',
    textPlaceholder: '输入 ASCII 文本...',
    delayLabel: '延时 (ms):',
    tdHint: (idx: number) => `在「键位布局」绑定 TD(${idx}) 后生效`,
    tdAdd: '+ 新建连击',
    tdEmpty: '当前 DYA 固件尚无 Tap Dance 条目，点击下方按钮创建 TD(0)。',
    tdSingleRequired: '保存到 DYA 固件前需先设置「单击 (1x)」按键',
    saveTd: '保存 Tap Dance',
    tdFields: {
      onTap: '单击 On Tap',
      onHold: '长按 On Hold',
      onDoubleTap: '双击 Double Tap',
      onTapHold: '单击后长按 Tap+Hold',
      onSingleTap: '单击 Single Tap (1x)',
      onTripleTap: '三击 Triple Tap (3x)',
    },
    tappingTerm: '判定阈值 Tapping Term (ms)',
    tdIntervalGlobal: '全局连击间隔 Interval (ms)',
    koTrigger: '触发键',
    koOutput: '替换输出',
  },
  advanced: {
    heading: '设备能力与高级特性',
    subtitle:
      '统一工作台根据当前接入固件分支（ZMK-Vial / ZMK Studio / DYA）自动呈现对应的扩展参数与硬件诊断',
    identityHeader: '硬件自动识别状态（方案 A · 0xFF69 Control Raw HID）',
    model: '型号',
    branch: '固件分支',
    identifiedBy: '识别来源',
    transport: '协议通道',
    idControlHid: '0xFF69 精准报文',
    idHeuristic: 'USB 特征兜底',
    vialCardTitle: 'ZMK-Vial 动态表容量',
    vialMacros: 'Macros 宏槽位',
    vialTapDance: 'Tap Dance 槽位',
    vialCombos: 'Combos 组合键',
    vialOverrides: 'Key Overrides',
    vialUnavailable: (branch: string) =>
      `当前分支为 ${branch}，Vial 宏/Tap Dance 动态槽位仅在 zmk-vial 分支下启用。`,
    dyaCardTitle: 'DYA / Studio 扩展模块探测',
    dyaBehaviors: '已注册 Behaviors',
    dyaRsr: '编码器运行时映射 (RSR)',
    dyaPointing: '指针/鼠标输入支持',
    dyaEnabled: '已启用',
    dyaRsrFallback: '使用默认回落',
    dyaDisabled: '未启用',
    dyaUnavailable:
      '接入 DYA 分支固件后，此处将自动探测 Runtime Sensor Rotate 与 DYA 扩展特性状态。',
    encoderTip: (hasEncoders: boolean, model: string) =>
      hasEncoders
        ? `${model} 双编码器（左/右）顺逆时针绑定可在「键位布局」页直接点击画布中央的两个旋钮卡片进行修改。`
        : `${model} 无编码器硬件，全部按键均可在「键位布局」页直接配置。`,
    qmkCardTitle: 'QMK 运行时设置（ZMK-Vial 专属）',
    qmkUnavailable: (branch: string) =>
      `当前分支为 ${branch}，QMK 运行时参数（Magic 键位互换 / Combo 超时 / One-Shot / 宏延迟）仅在 zmk-vial 下支持，已置灰禁用。`,
    qmkSave: '保存设置',
    qmkReset: '恢复默认',
    qmkComboTerm: 'Combo 超时 (ms)',
    qmkTapDelay: '宏按键延时 (ms)',
    qmkOskToggle: 'One-Shot 连按锁定',
    qmkOskTimeout: 'One-Shot 超时 (ms)',
    qmkGraveEsc: 'Grave Escape 修饰键覆写',
    qmkMagicTitle: 'Magic 键位互换',
    qmkMagicFlags: {
      swapCtlCaps: '互换 Ctrl / Caps Lock',
      capsToCtl: 'Caps Lock 映射为 Ctrl',
      swapLAltGui: '互换左 Alt / GUI',
      swapRAltGui: '互换右 Alt / GUI',
      noGui: '禁用 GUI (Win) 键',
      swapGrvEsc: '互换 `~ / Esc',
      swapBslsBsp: '互换 \\| / Backspace',
      swapLCtlGui: '互换左 Ctrl / GUI',
      swapRCtlGui: '互换右 Ctrl / GUI',
    },
    bleCardTitle: 'BLE 蓝牙槽位管理与输出优先级（DYA 专属）',
    bleUnavailable: (branch: string) =>
      `当前分支为 ${branch}，蓝牙槽位命名/切换/解绑及 USB/BLE 优先级控制仅在 DYA 下支持，已置灰禁用。`,
    bleOutputPriority: '首选输出',
    bleForgetSplit: '重置分体配对',
    bleSlot: (n: number) => `蓝牙槽位 ${n}`,
    bleActive: '当前活动',
    bleConnected: '已连接',
    bleOpen: '空闲',
    blePaired: '已配对',
    bleNamePlaceholder: '输入主机备注名...',
    bleSwitch: '切换',
    bleUnpair: '解绑该槽位',
  },
  firmware: {
    heading: '固件更新与分体刷机',
    subtitle:
      '从 GitHub Releases 拉取各分支固件并校验 SHA-256，支持 WebSerial DFU (.zip) 与 UF2 双轨烧录',
    roles: {
      leftTitle: '左手 Central',
      leftSubDfu: '支持 0xFF69 一键进 DFU',
      leftSubManual: '插线左手或连接后自动进 DFU',
      rightTitle: '右手 Peripheral',
      rightSub: 'CONFIG_ZMK_USB=n，插线双击 Reset',
      resetTitle: 'settings_reset',
      resetSub: '跨分支刷机前清空旧 NVS 配置',
    },
    targetBranch: '目标固件分支',
    serialDfu: '串口 DFU (.zip)',
    uf2Drive: 'UF2 盘符 (.uf2)',
    crossBranchWarn: (from: string, to: string) =>
      `跨分支切换（${from} → ${to}）：建议先刷 settings_reset 清空旧 NVS 数据后再刷目标分支固件。`,
    localFirmware: '本地固件',
    githubRelease: 'GitHub Release',
    newBadge: '新版本',
    noArtifactsPre: '该分支暂未在 Releases 挂载产物，可前往',
    noArtifactsRepo: 'GitHub 仓库',
    noArtifactsPost: '或选择本地固件刷写',
    replaceFile: '更换文件',
    chooseLocal: '本地 .zip/.uf2',
    flashing: '烧录中...',
    enterDfuAndFlash: '一键进 DFU 并刷机',
    startFlash: '开始刷机',
    awaitingPort: '请在浏览器弹窗中选择进入 DFU 后的 nRF52 Bootloader 串口...',
    readingLocal: (name: string) => `正在读取本地固件 ${name}...`,
    downloading: (name: string) => `正在从 GitHub 下载 ${name} 并校验 SHA-256...`,
    noArtifactError: '当前分支尚未在 GitHub Releases 发布产物，可先选择本地 .zip / .uf2 文件测试。',
    enteringDfu: '正在通过 0xFF69 Raw HID 指令触发键盘进入 DFU Bootloader...',
    fallbackDownload: (name: string, detail: string) =>
      `已下载 ${name}（${detail}）。请将该文件拖入 NICENANO / RPI-RP2 盘符。`,
    branchBadges: {
      'zmk-vial': '支持 Vial 客户端',
      'zmk-studio': 'ZMK 官方方案',
      dya: '功能更丰富',
    },
    branchDescriptions: {
      'zmk-vial':
        '可使用 Vial 桌面/网页客户端改键，也可在本工具内直接编辑；支持宏（Macros）、Tap Dance 连击、组合键（Combos）与 Key Overrides。',
      'zmk-studio':
        'ZMK 官方在线改键解决方案，基于官方稳定主线构建，架构精简可靠，适合仅需标准按键与层级配置的用户。',
      dya:
        'DYA Studio 增强分支，功能更丰富：除基础改键外，还支持网页端实时宏、组合键、Tap Dance 连击、编码器映射、蓝牙档案管理与主机系统识别。',
    },
    wizard: {
      steps: [
        '1. 型号与半边',
        '2. 分支与方式',
        '3. 进入 DFU',
        '4. 校验并刷机',
      ],
      prevStep: '上一步',
      nextStep: '下一步',
      step1Title: '第 1 步 · 选择键盘型号、屏幕配置与待刷半边',
      step1ModelLabel: '键盘型号',
      step1VariantLabel: '硬件 / 屏幕变体',
      step1HalfLabel: '选择要刷机的目标半边',
      whyRightNoDfuTitle: '为什么右手副手不能直接软进 DFU？',
      whyRightNoDfuBody:
        'ZMK 无线分体的副手默认关闭 USB 协议栈（CONFIG_ZMK_USB=n，不注册 HID 设备），日常仅通过 BLE 与左手主机通信，且 Adafruit nRF52 Bootloader 也不支持无线 BLE 触发重启；因此需将 USB 数据线直插副手并双击物理 Reset 键进入 Bootloader。',
      step2Title: '第 2 步 · 选择目标分支或本地固件，并确认烧录通道',
      switchToResetBtn: '先切到 settings_reset',
      step3Title: '第 3 步 · 连接数据线并进入 DFU Bootloader',
      dfuAutoBadge: '支持 0xFF69 一键进 DFU',
      dfuAutoTitle: '已检测到左手 Central USB 连接，支持软件免拆进 DFU',
      dfuAutoDesc:
        '点击下方按钮将发送 0xFF69 Raw HID Bootloader 指令，键盘会在约 1 秒后自动重启进入 DFU，无需按物理复位键。',
      dfuTriggerNow: '立即进入 DFU 并继续',
      dfuSentOk: '已发送 DFU 指令 — 等待 Bootloader 枚举后即可开始刷写。',
      dfuSkipManual: '已手动进 DFU / 跳过此步',
      dfuManualTitle: (roleLabel: string) => `手动进入 DFU 指引（${roleLabel}）`,
      dfuManualSteps: [
        '将目标半边直接通过 USB 数据线连接到电脑（建议先拔下另一半）。',
        '快速连续双击主板上的物理 Reset 按钮（或 0.5 秒内短接两次 RST 与 GND）。',
        '确认主控指示灯开始呼吸闪烁（或在电脑桌面/访达中出现 NICENANO 盘符）。',
      ],
      dfuManualConfirm: '已进入 DFU — 下一步',
      step4Title: '第 4 步 · 确认信息并烧录固件',
      summaryTarget: '目标半边',
      summarySource: '固件来源',
      summaryFormat: '烧录协议',
      summaryDfu: 'DFU 状态',
      dfuStatusReady: '已确认进入 Bootloader',
      dfuStatusWillAuto: '刷机前自动通过 0xFF69 进 DFU',
      flashSuccessTitle: '固件刷写完成',
      flashSuccessDesc:
        '等待约 2 秒或重新插拔 USB，KeebNERD Hub 将自动重新识别新固件；分体键盘如尚未刷另一半，可点击下方继续刷下一半。',
      flashAnother: '继续刷另一半',
      modeGuided: '双边引导升级（先右手后左手 · 免按 Reset）',
      modeSingle: '单刷半边 / settings_reset 恢复',
      guidedSteps: [
        '1. 选择目标分支',
        '2. 先刷右手（按键进 DFU）',
        '3. 再刷左手（自动进 DFU）',
        '4. 升级完成',
      ],
      guidedStep1Desc:
        '建议先插左手 USB 让网页自动识别型号与当前分支，然后在下方确认要升级的目标分支与硬件配置。',
      detectedHardware: (model: string, branch: string, version: string) =>
        `已识别设备：${model} · ${branch} · v${version}`,
      awaitingLeftDetect: '可先插左手 USB 自动识别，或直接在下方手动选择型号与屏幕配置。',
      pairedArtifactsLabel: '已匹配双边固件',
      guidedStep2Title: '第 2 步 · 先刷右手副手（无需按物理 Reset）',
      guidedStep2WhyOrder:
        '为什么要先刷右手？因为此时左右手仍无线联通，可直接通过右手按键触发仅右手进 DFU，无需拆底壳。',
      guidedStep2Checklist: [
        '保持左手电池开机不断电，拔下左手 USB 线并插到右手上。',
        '用大拇指同时按住左右内侧切层键（LWR + RSE），再点按右手最外侧拇指键（BOOT）。',
        '看到右手指示灯进入呼吸状态后，点击下方「烧录右手固件」并在弹窗中选择 DFU 串口即可直接写入（无需拖 UF2 文件）。',
      ],
      visualKeyLegendHold: (lwr: number, rse: number) =>
        `同时按住切层：LWR (#${lwr}) + RSE (#${rse})`,
      visualKeyLegendTap: (boot: number) => `点按：右手 BOOT (#${boot})`,
      flashRightBtn: '烧录右手固件',
      skipRightBtn: '跳过右手',
      resetFallbackToggle: '左右手未配对或按键无效？点此查看 Reset 应急方案',
      resetFallbackHint:
        '确保 USB 线插在右手上后，快速连续双击右手 PCB 上的物理 Reset 按钮（或 0.5 秒内短接两次 RST 与 GND）。',
      guidedStep3Title: '第 3 步 · 改插左手主机（0xFF69 自动进 DFU）',
      guidedStep3Desc:
        '将 USB 数据线从右手拔下并插回左手。点击下方烧录按钮，网页会自动通过 0xFF69 进 DFU 并直接通过串口完成刷写（无需拖 UF2）。',
      leftReadyBadge: '已识别到左手主机（0xFF69 自动进 DFU 就绪）',
      leftWaitingBadge: '等待左手 USB 插回识别（若左手已手动进 DFU 也可直接点烧录）...',
      flashLeftAutoBtn: '1. 通过 0xFF69 进入 DFU',
      flashLeftDirectBtn: '2. 选择 DFU 串口并烧录左手',
      leftDfuReadyNote: '左手已进入 DFU 模式 —— 点击下方按钮选择串口即可直接烧录。',
      guidedDoneTitle: '左右双边固件全部更新完成！',
      guidedDoneDesc:
        '左右手现已同步升级为目标固件。保持左手插线或开启无线即可立即使用，并可在「键位布局」继续改键。',
      rightFlashedTag: '右手副手已完成',
      leftFlashedTag: '左手主机已完成',
      restartWizardBtn: '再刷一次 / 切换其他分支',
      versionUpToDate: (v: string) => `已是最新版 · v${v}`,
      versionUpdateBadge: (cur: string, latest: string) => `发现新版: v${cur} → v${latest}`,
      uf2DownloadedGuide: (name: string) =>
        `已校验 SHA-256 并下载 ${name} 到“下载”文件夹 —— 请在访达中将该文件拖入 NICENANO 盘符（Chrome 安全策略限制网页直接写入包含系统文件的 U 盘目录）。`,
      uf2ConfirmDraggedNext: '已拖入 NICENANO — 继续下一步',
    },
  },
  settings: {
    title: 'KeebNERD Hub 设置',
    proxyLabel: 'Cloudflare Worker CORS 代理地址（用于直拉 GitHub Releases 二进制）',
  },
};

export type AppMessages = typeof EN_MESSAGES;

export function getMessages(locale: Locale): AppMessages {
  return locale === 'zh' ? ZH_MESSAGES : EN_MESSAGES;
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: AppMessages;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => undefined,
  t: EN_MESSAGES,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
    document.title =
      locale === 'zh'
        ? 'KeebNERD Hub — 键盘改键与固件工作台'
        : 'KeebNERD Hub — Keymap & Firmware Configurator';
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage quota errors
    }
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: getMessages(locale),
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
