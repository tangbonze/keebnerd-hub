import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from './i18n';
import { TopBar } from './components/TopBar';
import { ACCENT_SWATCHES, BottomBar } from './components/BottomBar';
import { KeyboardCanvas } from './components/KeyboardCanvas';
import { CombosPanel } from './components/CombosPanel';
import { DynamicMacrosPanel } from './components/DynamicMacrosPanel';
import { AdvancedPanel } from './components/AdvancedPanel';
import { TrackballSettings } from './components/TrackballSettings';
import { DyaTrackballSettings } from './components/DyaTrackballSettings';
import { DyaProcessorSettings } from './components/DyaProcessorSettings';
import { FirmwareWorkspace } from './components/FirmwareWorkspace';
import { SettingsModal } from './components/SettingsModal';
import { getKeyboardLayout } from './data/layouts';
import type { KeyboardLayoutDef } from './data/layouts/types';
import { ControlHidClient } from './services/hid/ControlHidClient';
import {
  MatrixTesterClient,
  TESTER_MODE_INTERCEPT,
} from './services/hid/MatrixTesterClient';
import { FirmwareService, compareSemver, isValidFirmwareSemver } from './services/github/FirmwareService';
import { VialProtocolAdapter } from './services/protocol/VialProtocolAdapter';
import { ZmkStudioProtocolAdapter } from './services/protocol/ZmkStudioProtocolAdapter';
import { DyaProtocolAdapter } from './services/protocol/DyaProtocolAdapter';
import type {
  KeymapProtocolAdapter,
  UnifiedCombo,
  UnifiedKeyAction,
  UnifiedKeyOverride,
  UnifiedKeymapState,
  UnifiedMacro,
  UnifiedQmkSettings,
  UnifiedTapDance,
} from './services/protocol/types';
import type {
  AccentId,
  ConnectedKeyboard,
  FirmwareBranchId,
  FirmwareManifest,
  ThemeMode,
  WorkspaceTab,
} from './types/keyboard';

function buildPreviewState(branch: FirmwareBranchId, layout: KeyboardLayoutDef): UnifiedKeymapState {
  const b = branch === 'unknown' ? 'zmk-vial' : branch;
  return {
    branch: b,
    deviceName: `${layout.shortName} (Preview)`,
    unlocked: true,
    hasUnsavedChanges: false,
    capabilities: {
      hasEncoders: layout.hasEncoders && b !== 'zmk-studio',
      hasMacros: b === 'zmk-vial' || b === 'dya',
      hasTapDance: b === 'zmk-vial' || b === 'dya',
      hasCombos: b === 'zmk-vial' || b === 'dya',
      hasKeyOverrides: b === 'zmk-vial',
      hasDyaExtensions: b === 'dya',
      supportsLayerMgmt: b !== 'zmk-vial',
      supportsPhysicalLayoutSwitch: b !== 'zmk-vial',
      supportsQmkSettings: b === 'zmk-vial',
      supportsBleMgmt: b === 'dya',
      supportsKeyTester: b === 'zmk-vial' || b === 'dya',
      requiresExplicitSave: b !== 'zmk-vial',
      comboTriggerMode: b === 'dya' ? 'position' : b === 'zmk-vial' ? 'keycode' : 'none',
      transportLabel:
        b === 'zmk-vial'
          ? 'WebHID (Vial 0xFF60)'
          : b === 'dya'
            ? 'WebSerial (DYA RPC)'
            : 'WebSerial (ZMK Studio RPC)',
    },
    layers: layout.createPreviewLayers(),
    combos: layout.createPreviewCombos(b === 'dya' ? 'position' : 'keycode'),
    tapDances: layout.createPreviewTapDances(),
    macros: layout.createPreviewMacros(),
    keyOverrides: layout.createPreviewKeyOverrides(),
    layerMgmtMeta:
      b !== 'zmk-vial' ? { availableLayers: 4, maxLayerNameLength: 16 } : undefined,
    physicalLayouts:
      b !== 'zmk-vial'
        ? {
            activeIndex: 0,
            layouts: [{ index: 0, name: `${layout.shortName} Default`, keyCount: layout.keyCount }],
          }
        : undefined,
    qmkSettings:
      b === 'zmk-vial'
        ? {
            supportedQsids: [1, 2, 5, 6, 18, 21],
            graveEscOverride: 0,
            comboTermMs: 50,
            oskTapToggle: 0,
            oskTimeoutMs: 1000,
            tapCodeDelayMs: 10,
            magicFlags: 0,
          }
        : undefined,
    bleState:
      b === 'dya'
        ? {
            profiles: [
              { index: 0, name: 'Profile 1', address: '00:00:00:00:00:00', isConnected: false, isOpen: true, isActive: true },
              { index: 1, name: 'Profile 2', address: '00:00:00:00:00:00', isConnected: false, isOpen: true, isActive: false },
              { index: 2, name: 'Profile 3', address: '00:00:00:00:00:00', isConnected: false, isOpen: true, isActive: false },
              { index: 3, name: 'Profile 4', address: '00:00:00:00:00:00', isConnected: false, isOpen: true, isActive: false },
            ],
            maxProfiles: 4,
            outputPriority: 'usb',
            splitInfo: { isSplit: true, isCentral: true, peripheralConnected: false, centralBonded: false },
          }
        : undefined,
    dyaDetails:
      b === 'dya'
        ? { behaviorsCount: 0, hasRuntimeSensorRotate: layout.hasEncoders, hasPointingBehaviors: true }
        : undefined,
  };
}

export function App() {
  const { t } = useI18n();
  const hidClient = useMemo(() => new ControlHidClient(), []);
  const matrixTesterClient = useMemo(() => new MatrixTesterClient(), []);
  const firmwareService = useMemo(() => new FirmwareService('./manifest.json'), []);
  const adapterRef = useRef<KeymapProtocolAdapter | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(
    () => (localStorage.getItem('keebnerd:theme') as ThemeMode) || 'dark',
  );
  const [accent, setAccent] = useState<AccentId>(
    () => (localStorage.getItem('keebnerd:accent') as AccentId) || 'rose',
  );
  const [manifest, setManifest] = useState<FirmwareManifest | null>(null);
  const [keyboard, setKeyboard] = useState<ConnectedKeyboard | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('keymap');
  const [detectedBranch, setDetectedBranch] = useState<FirmwareBranchId>('zmk-vial');
  const [liveState, setLiveState] = useState<UnifiedKeymapState | null>(null);
  const [previewState, setPreviewState] = useState<UnifiedKeymapState>(() =>
    buildPreviewState('zmk-vial', getKeyboardLayout('sofle')),
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnectingTransport, setIsConnectingTransport] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [keyTesterActive, setKeyTesterActive] = useState(false);
  const [keyTesterIntercept, setKeyTesterIntercept] = useState(false);
  const [pressedPositions, setPressedPositions] = useState<number[]>([]);
  const [testedPositions, setTestedPositions] = useState<number[]>([]);

  const [corsProxyUrl, setCorsProxyUrl] = useState<string>(
    () => localStorage.getItem('keebnerd:corsProxy') || '',
  );

  const accentHex = useMemo(
    () => ACCENT_SWATCHES.find((s) => s.id === accent)?.hex ?? '#c48490',
    [accent],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('keebnerd:theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--kn-accent', accentHex);
    localStorage.setItem('keebnerd:accent', accent);
  }, [accent, accentHex]);

  const activeLayout = useMemo(
    () => getKeyboardLayout(keyboard ? keyboard.model : 'sofle', keyboard?.variant),
    [keyboard],
  );

  useEffect(() => {
    if (!liveState) {
      setPreviewState(
        buildPreviewState(
          keyboard?.branch && keyboard.branch !== 'unknown' ? keyboard.branch : detectedBranch,
          activeLayout,
        ),
      );
    }
  }, [detectedBranch, keyboard, liveState, activeLayout]);

  const attachBranchAdapter = useCallback(
    async (kb: ConnectedKeyboard) => {
      await adapterRef.current?.disconnect();
      adapterRef.current = null;
      setLiveState(null);

      const branch = kb.branch === 'unknown' ? 'zmk-studio' : kb.branch;
      setDetectedBranch(branch);
      const layout = getKeyboardLayout(kb.model, kb.variant);

      if (branch === 'zmk-vial') {
        const vialDev = await hidClient.findKnownVialDevice();
        if (vialDev) {
          const adapter = new VialProtocolAdapter(vialDev, layout);
          await adapter.connect();
          adapterRef.current = adapter;
          setLiveState(await adapter.loadState());
        } else {
          adapterRef.current = new VialProtocolAdapter(null, layout);
        }
      } else {
        const adapter =
          branch === 'dya'
            ? new DyaProtocolAdapter(kb.vendorId, kb.productId)
            : new ZmkStudioProtocolAdapter('zmk-studio', kb.vendorId, kb.productId);
        adapterRef.current = adapter;
        if (await adapter.tryAutoConnect(kb.vendorId, kb.productId)) {
          setLiveState(await adapter.loadState());
        }
      }
    },
    [hidClient],
  );

  useEffect(() => {
    let active = true;
    firmwareService
      .loadManifest()
      .then((m) => {
        if (!active) return;
        setManifest(m);
        return hidClient.reconnectKnown(m);
      })
      .then((kb) => {
        if (!active || !kb) return;
        setKeyboard(kb);
        return attachBranchAdapter(kb);
      })
      .catch(() => {
        // Ignore silent auto-reconnect failure
      });

    return () => {
      active = false;
    };
  }, [firmwareService, hidClient, attachBranchAdapter]);

  useEffect(() => {
    return hidClient.observeHotplug(
      manifest,
      (kb) => {
        setKeyboard(kb);
        void attachBranchAdapter(kb);
      },
      (device) => {
        if (keyboard?.hidDevice && device === keyboard.hidDevice) {
          void adapterRef.current?.disconnect();
          adapterRef.current = null;
          setKeyboard(null);
          setLiveState(null);
        }
      },
    );
  }, [hidClient, manifest, keyboard, attachBranchAdapter]);

  const handleConnect = useCallback(async () => {
    setErrorBanner(null);
    setIsConnecting(true);
    try {
      const kb = await hidClient.requestAndIdentify(manifest);
      if (kb) {
        setKeyboard(kb);
        await attachBranchAdapter(kb);
      }
    } catch (err) {
      await adapterRef.current?.disconnect().catch(() => undefined);
      adapterRef.current = null;
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setIsConnecting(false);
    }
  }, [hidClient, manifest, attachBranchAdapter]);

  const handleSilentReconnect = useCallback(async () => {
    const attempt = async () => {
      try {
        const kb = await hidClient.reconnectKnown(manifest);
        if (kb) {
          setKeyboard(kb);
          await attachBranchAdapter(kb);
          return true;
        }
      } catch {
        // Silent reconnect should never surface permission-gesture errors
      }
      return false;
    };
    const ok = await attempt();
    if (!ok) {
      window.setTimeout(() => {
        void attempt();
      }, 1800);
    }
  }, [hidClient, manifest, attachBranchAdapter]);

  const handleConnectTransport = useCallback(async () => {
    setErrorBanner(null);
    setIsConnectingTransport(true);
    try {
      const targetBranch =
        keyboard?.branch && keyboard.branch !== 'unknown' ? keyboard.branch : detectedBranch;
      if (!adapterRef.current || adapterRef.current.branch !== targetBranch) {
        adapterRef.current =
          targetBranch === 'zmk-vial'
            ? new VialProtocolAdapter(null, activeLayout)
            : targetBranch === 'dya'
              ? new DyaProtocolAdapter(keyboard?.vendorId, keyboard?.productId)
              : new ZmkStudioProtocolAdapter('zmk-studio', keyboard?.vendorId, keyboard?.productId);
      }
      await adapterRef.current.connect();
      setLiveState(await adapterRef.current.loadState());
    } catch (err) {
      await adapterRef.current?.disconnect().catch(() => undefined);
      adapterRef.current = null;
      setErrorBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setIsConnectingTransport(false);
    }
  }, [keyboard, detectedBranch, activeLayout]);

  const handleDisconnect = useCallback(async () => {
    await matrixTesterClient.stop().catch(() => undefined);
    setKeyTesterActive(false);
    setKeyTesterIntercept(false);
    setPressedPositions([]);
    await adapterRef.current?.disconnect();
    adapterRef.current = null;
    await hidClient.releaseDevice(keyboard);
    setKeyboard(null);
    setLiveState(null);
  }, [hidClient, keyboard, matrixTesterClient]);

  const stopAllKeyTesters = useCallback(async () => {
    await matrixTesterClient.stop().catch(() => undefined);
    await adapterRef.current?.stopKeyTester?.().catch(() => undefined);
    setKeyTesterActive(false);
    setKeyTesterIntercept(false);
    setPressedPositions([]);
  }, [matrixTesterClient]);

  const handleToggleKeyTester = useCallback(
    async (options?: { intercept?: boolean }) => {
      setErrorBanner(null);
      const wantIntercept = Boolean(options?.intercept);
      if (keyTesterActive && (!wantIntercept || keyTesterIntercept)) {
        await stopAllKeyTesters();
        return;
      }

      await stopAllKeyTesters();
      const branch = (liveState ?? previewState).branch;
      const updatePositions = (active: number[]) => {
        setPressedPositions(active);
        if (active.length > 0) {
          setTestedPositions((prev) => {
            const next = new Set(prev);
            for (const p of active) next.add(p);
            return next.size === prev.length ? prev : Array.from(next);
          });
        }
      };

      try {
        if (branch === 'dya' && wantIntercept) {
          await matrixTesterClient.start(
            TESTER_MODE_INTERCEPT,
            updatePositions,
            keyboard?.vendorId,
            keyboard?.productId,
          );
          setKeyTesterIntercept(true);
          setKeyTesterActive(true);
          return;
        }
        if (adapterRef.current?.startKeyTester && adapterRef.current.isConnected()) {
          await adapterRef.current.startKeyTester(updatePositions);
          setKeyTesterIntercept(false);
          setKeyTesterActive(true);
          return;
        }
        if (branch === 'dya') {
          await matrixTesterClient.start(
            1,
            updatePositions,
            keyboard?.vendorId,
            keyboard?.productId,
          );
          setKeyTesterIntercept(false);
          setKeyTesterActive(true);
        }
      } catch (err) {
        setKeyTesterActive(false);
        setKeyTesterIntercept(false);
        setErrorBanner(err instanceof Error ? err.message : String(err));
      }
    },
    [
      keyTesterActive,
      keyTesterIntercept,
      stopAllKeyTesters,
      liveState,
      previewState,
      matrixTesterClient,
      keyboard,
    ],
  );

  const handleAddLayer = useCallback(async () => {
    if (!adapterRef.current?.addLayer || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.addLayer();
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleRemoveLayer = useCallback(async (layerIndex: number) => {
    if (!adapterRef.current?.removeLayer || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.removeLayer(layerIndex);
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleRenameLayer = useCallback(async (layerId: number, name: string) => {
    if (!adapterRef.current?.renameLayer || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.renameLayer(layerId, name);
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleMoveLayer = useCallback(async (startIndex: number, destIndex: number) => {
    if (!adapterRef.current?.moveLayer || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.moveLayer(startIndex, destIndex);
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleSelectPhysicalLayout = useCallback(async (layoutIndex: number) => {
    if (!adapterRef.current?.setActivePhysicalLayout || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.setActivePhysicalLayout(layoutIndex);
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleSaveQmkSettings = useCallback(
    async (settings: UnifiedQmkSettings) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.saveQmkSettings && adapterRef.current.isConnected()) {
        try {
          await adapterRef.current.saveQmkSettings(settings);
          setLiveState((prev) => (prev ? { ...prev, qmkSettings: settings } : prev));
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }
      setPreviewState((prev) => ({ ...prev, qmkSettings: settings }));
    },
    [liveState],
  );

  const handleResetQmkSettings = useCallback(async () => {
    setErrorBanner(null);
    if (liveState && adapterRef.current?.resetQmkSettings && adapterRef.current.isConnected()) {
      try {
        await adapterRef.current.resetQmkSettings();
        setLiveState(await adapterRef.current.loadState());
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : String(err));
      }
    }
  }, [liveState]);

  const handleSwitchBleProfile = useCallback(async (index: number) => {
    if (!adapterRef.current?.switchBleProfile || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.switchBleProfile(index);
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleSetBleProfileName = useCallback(async (index: number, name: string) => {
    if (!adapterRef.current?.setBleProfileName || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.setBleProfileName(index, name);
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleUnpairBleProfile = useCallback(async (index: number) => {
    if (!adapterRef.current?.unpairBleProfile || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.unpairBleProfile(index);
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleSetOutputPriority = useCallback(async (priority: 'usb' | 'ble') => {
    if (!adapterRef.current?.setOutputPriority || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.setOutputPriority(priority);
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleForgetSplitBond = useCallback(async () => {
    if (!adapterRef.current?.forgetSplitBond || !adapterRef.current.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.forgetSplitBond();
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const currentKeymapState = liveState ?? previewState;

  const handleAssignKey = useCallback(
    async (layerIndex: number, keyPosition: number, action: UnifiedKeyAction) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.isConnected()) {
        try {
          await adapterRef.current.setKeyBinding(layerIndex, keyPosition, action);
          setLiveState((prev) =>
            prev
              ? {
                  ...prev,
                  hasUnsavedChanges: prev.capabilities.requiresExplicitSave,
                  layers: prev.layers.map((l) =>
                    l.index === layerIndex
                      ? { ...l, bindings: l.bindings.map((b, i) => (i === keyPosition ? action : b)) }
                      : l,
                  ),
                }
              : prev,
          );
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }

      setPreviewState((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.index === layerIndex
            ? { ...l, bindings: l.bindings.map((b, i) => (i === keyPosition ? action : b)) }
            : l,
        ),
      }));
    },
    [liveState],
  );

  const handleAssignEncoder = useCallback(
    async (
      layerIndex: number,
      encoderIndex: number,
      direction: 'cw' | 'ccw',
      action: UnifiedKeyAction,
    ) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.setEncoderBinding && adapterRef.current.isConnected()) {
        try {
          await adapterRef.current.setEncoderBinding(layerIndex, encoderIndex, direction, action);
          setLiveState((prev) =>
            prev
              ? {
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.index === layerIndex
                      ? {
                          ...l,
                          encoders: l.encoders.map((e, i) =>
                            i === encoderIndex ? { ...e, [direction]: action } : e,
                          ),
                        }
                      : l,
                  ),
                }
              : prev,
          );
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }

      setPreviewState((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.index === layerIndex
            ? {
                ...l,
                encoders: l.encoders.map((e, i) =>
                  i === encoderIndex ? { ...e, [direction]: action } : e,
                ),
              }
            : l,
        ),
      }));
    },
    [liveState],
  );

  const handleSaveCombo = useCallback(
    async (combo: UnifiedCombo) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.saveCombo && adapterRef.current.isConnected()) {
        try {
          await adapterRef.current.saveCombo(combo);
          setLiveState((prev) =>
            prev
              ? {
                  ...prev,
                  combos: prev.combos.map((c) => (c.index === combo.index ? combo : c)),
                }
              : prev,
          );
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }
      setPreviewState((prev) => ({
        ...prev,
        combos: prev.combos.map((c) => (c.index === combo.index ? combo : c)),
      }));
    },
    [liveState],
  );

  const handleSaveTapDance = useCallback(
    async (td: UnifiedTapDance) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.saveTapDance && adapterRef.current.isConnected()) {
        try {
          await adapterRef.current.saveTapDance(td);
          setLiveState((prev) =>
            prev
              ? {
                  ...prev,
                  tapDances: prev.tapDances.map((t) =>
                    t.index === td.index
                      ? td
                      : prev.branch === 'dya'
                        ? { ...t, tappingTerm: td.tappingTerm }
                        : t,
                  ),
                }
              : prev,
          );
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }
      setPreviewState((prev) => ({
        ...prev,
        tapDances: prev.tapDances.map((t) =>
          t.index === td.index
            ? td
            : prev.branch === 'dya'
              ? { ...t, tappingTerm: td.tappingTerm }
              : t,
        ),
      }));
    },
    [liveState],
  );

  const handleCreateTapDance = useCallback(
    async (name: string): Promise<UnifiedTapDance | null> => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.createTapDance && adapterRef.current.isConnected()) {
        try {
          const created = await adapterRef.current.createTapDance(name);
          setLiveState((prev) =>
            prev ? { ...prev, tapDances: [...prev.tapDances, created] } : prev,
          );
          return created;
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
          return null;
        }
      }
      const nextIdx =
        previewState.tapDances.reduce((m, t) => Math.max(m, t.index), -1) + 1;
      const base = previewState.tapDances[0] ?? activeLayout.createPreviewTapDances()[0];
      const created: UnifiedTapDance = {
        ...base,
        index: nextIdx,
        name,
      };
      setPreviewState((prev) => ({
        ...prev,
        tapDances: [...prev.tapDances, created],
      }));
      return created;
    },
    [liveState, previewState.tapDances, activeLayout],
  );

  const handleDeleteTapDance = useCallback(
    async (index: number) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.deleteTapDance && adapterRef.current.isConnected()) {
        try {
          await adapterRef.current.deleteTapDance(index);
          setLiveState((prev) =>
            prev ? { ...prev, tapDances: prev.tapDances.filter((t) => t.index !== index) } : prev,
          );
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }
      setPreviewState((prev) => ({
        ...prev,
        tapDances: prev.tapDances.filter((t) => t.index !== index),
      }));
    },
    [liveState],
  );

  const handleSaveMacro = useCallback(
    async (macro: UnifiedMacro) => {
      setErrorBanner(null);
      const nextAll = currentKeymapState.macros.map((m) => (m.index === macro.index ? macro : m));
      if (liveState && adapterRef.current?.saveMacro && adapterRef.current.isConnected()) {
        try {
          await adapterRef.current.saveMacro(macro, nextAll);
          setLiveState((prev) => (prev ? { ...prev, macros: nextAll } : prev));
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }
      setPreviewState((prev) => ({ ...prev, macros: nextAll }));
    },
    [liveState, currentKeymapState.macros],
  );

  const handleSaveKeyOverride = useCallback(
    async (ko: UnifiedKeyOverride) => {
      setErrorBanner(null);
      if (liveState && adapterRef.current?.saveKeyOverride && adapterRef.current.isConnected()) {
        try {
          await adapterRef.current.saveKeyOverride(ko);
          setLiveState((prev) =>
            prev
              ? {
                  ...prev,
                  keyOverrides: prev.keyOverrides.map((k) => (k.index === ko.index ? ko : k)),
                }
              : prev,
          );
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : String(err));
        }
        return;
      }
      setPreviewState((prev) => ({
        ...prev,
        keyOverrides: prev.keyOverrides.map((k) => (k.index === ko.index ? ko : k)),
      }));
    },
    [liveState],
  );

  const handleSave = useCallback(async () => {
    if (!adapterRef.current?.isConnected()) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.saveChanges();
      setLiveState((prev) => (prev ? { ...prev, hasUnsavedChanges: false } : prev));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleDiscard = useCallback(async () => {
    if (!adapterRef.current?.isConnected() || !adapterRef.current.discardChanges) return;
    setErrorBanner(null);
    try {
      await adapterRef.current.discardChanges();
      setLiveState(await adapterRef.current.loadState({ refreshBehaviors: false }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const handleUnlock = useCallback(async () => {
    if (!adapterRef.current?.unlock) return;
    if (adapterRef.current.branch === 'zmk-vial') {
      setErrorBanner(t.keymap.vialUnlockingNotice);
    } else {
      setErrorBanner(null);
    }
    try {
      const ok = await adapterRef.current.unlock();
      if (ok) {
        setErrorBanner(null);
        setLiveState(await adapterRef.current.loadState());
      } else if (adapterRef.current.branch === 'zmk-vial') {
        setErrorBanner(t.keymap.vialUnlockTimeout);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
    }
  }, [t]);

  const hasUpdate = useMemo(
    () => firmwareService.checkUpdate(keyboard, manifest).hasUpdate,
    [keyboard, manifest, firmwareService],
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopBar
        keyboard={keyboard}
        capabilities={currentKeymapState.capabilities}
        activeTab={activeTab}
        hasUpdate={hasUpdate}
        isConnecting={isConnecting}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {errorBanner && (
        <div
          className="flex items-center justify-between border-b px-5 py-2 text-xs"
          style={{
            backgroundColor: 'rgba(212,106,106,0.12)',
            borderColor: 'rgba(212,106,106,0.35)',
            color: 'var(--kn-danger)',
          }}
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="cursor-pointer underline"
          >
            {t.common.close}
          </button>
        </div>
      )}

      <main className="flex flex-1 overflow-hidden">
        {activeTab === 'keymap' && (
          <KeyboardCanvas
            keyboard={keyboard}
            layout={activeLayout}
            keymapState={currentKeymapState}
            isLiveConnected={Boolean(liveState)}
            isConnectingTransport={isConnectingTransport}
            keyTesterActive={keyTesterActive}
            keyTesterIntercept={keyTesterIntercept}
            pressedPositions={pressedPositions}
            testedPositions={testedPositions}
            onToggleKeyTester={(opts) => void handleToggleKeyTester(opts)}
            onClearTestedPositions={() => {
              setPressedPositions([]);
              setTestedPositions([]);
            }}
            onConnectTransport={() => void handleConnectTransport()}
            onUnlock={adapterRef.current?.unlock ? () => void handleUnlock() : undefined}
            onAssignKey={handleAssignKey}
            onAssignEncoder={handleAssignEncoder}
            onAddLayer={handleAddLayer}
            onRemoveLayer={handleRemoveLayer}
            onRenameLayer={handleRenameLayer}
            onMoveLayer={handleMoveLayer}
            onSelectPhysicalLayout={handleSelectPhysicalLayout}
            onSave={handleSave}
            onDiscard={adapterRef.current?.discardChanges ? handleDiscard : undefined}
          />
        )}

        {activeTab === 'combos' && (
          <CombosPanel
            layout={activeLayout}
            keymapState={currentKeymapState}
            isLiveConnected={Boolean(liveState)}
            onSaveCombo={handleSaveCombo}
          />
        )}

        {activeTab === 'macros' && (
          <DynamicMacrosPanel
            layout={activeLayout}
            keymapState={currentKeymapState}
            isLiveConnected={Boolean(liveState)}
            onSaveMacro={handleSaveMacro}
            onSaveTapDance={handleSaveTapDance}
            onCreateTapDance={handleCreateTapDance}
            onDeleteTapDance={handleDeleteTapDance}
            onSaveKeyOverride={handleSaveKeyOverride}
          />
        )}

        {activeTab === 'trackball' && (
          <div className="flex-1 overflow-y-auto px-6 py-8"><div className="mx-auto max-w-4xl">
          {currentKeymapState.branch === 'dya' ? <div className="space-y-6"><DyaTrackballSettings
            key={`${keyboard?.id ?? 'none'}:${keyboard?.variant ?? ''}:dya`}
            supported={Boolean(liveState && keyboard?.identifiedBy === 'control-hid' &&
              /^keyball(?:39|44|61)$/.test(keyboard.model) && /^(rb|lb|db)-(oled|nv)$/.test(keyboard.variant))}
            variant={keyboard?.variant ?? ''}
            onRead={async () => {
              const adapter = adapterRef.current;
              if (!adapter?.isConnected() || !adapter.readDyaTrackballs) throw new Error('DYA trackball settings unavailable');
              return adapter.readDyaTrackballs();
            }}
            onSave={async (before, after) => {
              const adapter = adapterRef.current;
              if (!adapter?.isConnected() || !adapter.saveDyaTrackball) throw new Error('DYA trackball settings unavailable');
              return adapter.saveDyaTrackball(before, after);
            }}
          />
          <DyaProcessorSettings
            key={`${keyboard?.id ?? 'none'}:${keyboard?.variant ?? ''}:processors`}
            supported={Boolean(liveState && keyboard?.identifiedBy === 'control-hid' &&
              /^keyball(?:39|44|61)$/.test(keyboard.model) && /^(rb|lb|db)-(oled|nv)$/.test(keyboard.variant))}
            scrollReady={Boolean(keyboard && isValidFirmwareSemver(keyboard.version) && compareSemver(keyboard.version, '1.0.1') >= 0)}
            trackballModeReady={Boolean(
              currentKeymapState.dyaDetails?.hasTrackballMode &&
              keyboard &&
              isValidFirmwareSemver(keyboard.version) &&
              compareSemver(keyboard.version, '1.1.0') >= 0,
            )}
            layers={currentKeymapState.layers}
            onRead={async () => {
              const adapter = adapterRef.current;
              if (!adapter?.isConnected() || !adapter.readDyaProcessors) throw new Error('DYA input processor settings unavailable');
              return adapter.readDyaProcessors();
            }}
            onSave={async (before, after) => {
              const adapter = adapterRef.current;
              if (!adapter?.isConnected() || !adapter.saveDyaProcessors) throw new Error('DYA input processor settings unavailable');
              return adapter.saveDyaProcessors(before, after);
            }}
            onReadTrackballMode={async () => {
              const adapter = adapterRef.current;
              if (!adapter?.isConnected() || !adapter.readDyaTrackballMode) {
                throw new Error('DYA Scroll/Snip mode settings unavailable');
              }
              return adapter.readDyaTrackballMode();
            }}
            onSaveTrackballMode={async (before, after) => {
              const adapter = adapterRef.current;
              if (!adapter?.isConnected() || !adapter.saveDyaTrackballMode) {
                throw new Error('DYA Scroll/Snip mode settings unavailable');
              }
              return adapter.saveDyaTrackballMode(before, after);
            }}
          /></div> :
          <TrackballSettings
            key={`${keyboard?.id ?? 'none'}:${keyboard?.variant ?? ''}:${currentKeymapState.branch}`}
            supported={Boolean(liveState && keyboard?.identifiedBy === 'control-hid' &&
              /^keyball(?:39|44|61)$/.test(keyboard.model) && /^(rb|lb|db)-(oled|nv)$/.test(keyboard.variant) &&
              currentKeymapState.branch === 'zmk-vial')}
            onRead={async () => {
              const adapter = adapterRef.current;
              if (!adapter?.isConnected() || !adapter.readTrackballOptions) throw new Error('Trackball settings unavailable');
              return adapter.readTrackballOptions();
            }}
            onWrite={async (value) => {
              const adapter = adapterRef.current;
              if (!adapter?.isConnected() || !adapter.writeTrackballOptions) throw new Error('Trackball settings unavailable');
              return adapter.writeTrackballOptions(value);
            }}
          />}
          </div></div>
        )}

        {activeTab === 'advanced' && (
          <AdvancedPanel
            keyboard={keyboard}
            layout={activeLayout}
            keymapState={currentKeymapState}
            isLiveConnected={Boolean(liveState)}
            onSaveQmkSettings={handleSaveQmkSettings}
            onResetQmkSettings={handleResetQmkSettings}
            onSwitchBleProfile={handleSwitchBleProfile}
            onSetBleProfileName={handleSetBleProfileName}
            onUnpairBleProfile={handleUnpairBleProfile}
            onSetOutputPriority={handleSetOutputPriority}
            onForgetSplitBond={handleForgetSplitBond}
          />
        )}

        {activeTab === 'firmware' && (
          <FirmwareWorkspace
            keyboard={keyboard}
            manifest={manifest}
            corsProxyBaseUrl={corsProxyUrl}
            onBeforeFlash={async () => {
              await stopAllKeyTesters();
              await adapterRef.current?.disconnect();
              adapterRef.current = null;
              setLiveState(null);
            }}
            onFlashCompleted={() => {
              void handleSilentReconnect();
            }}
          />
        )}
      </main>

      <BottomBar
        keyboard={keyboard}
        theme={theme}
        accent={accent}
        onSelectTheme={setTheme}
        onSelectAccent={setAccent}
      />

      <SettingsModal
        open={settingsOpen}
        corsProxyBaseUrl={corsProxyUrl}
        onClose={() => setSettingsOpen(false)}
        onSave={(nextProxy) => {
          setCorsProxyUrl(nextProxy);
          localStorage.setItem('keebnerd:corsProxy', nextProxy);
        }}
      />
    </div>
  );
}
export default App;
