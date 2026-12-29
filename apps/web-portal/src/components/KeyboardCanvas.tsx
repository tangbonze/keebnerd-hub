import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Layers,
  LayoutGrid,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Trash2,
  Unlock,
  Usb,
  X,
} from 'lucide-react';
import { HoldTapModal } from './HoldTapModal';
import { resolveActiveLayoutKeys } from '../data/layouts';
import type { KeyboardLayoutDef } from '../data/layouts/types';
import { useI18n } from '../i18n';
import {
  formatActionLabels,
  isActionSupported,
  KEYCODE_CATALOG,
} from '../services/protocol/KeycodeCatalog';
import type { UnifiedKeyAction, UnifiedKeymapState } from '../services/protocol/types';
import type { ConnectedKeyboard } from '../types/keyboard';

interface KeyboardCanvasProps {
  keyboard: ConnectedKeyboard | null;
  layout: KeyboardLayoutDef;
  keymapState: UnifiedKeymapState;
  isLiveConnected: boolean;
  isConnectingTransport: boolean;
  keyTesterActive: boolean;
  keyTesterIntercept: boolean;
  pressedPositions: number[];
  testedPositions: number[];
  onToggleKeyTester: (options?: { intercept?: boolean }) => void;
  onClearTestedPositions: () => void;
  onConnectTransport: () => void;
  onUnlock?: () => void;
  onAssignKey: (layerIndex: number, keyPosition: number, action: UnifiedKeyAction) => Promise<void>;
  onAssignEncoder: (
    layerIndex: number,
    encoderIndex: number,
    direction: 'cw' | 'ccw',
    action: UnifiedKeyAction,
  ) => Promise<void>;
  onAddLayer: () => Promise<void>;
  onRemoveLayer: (layerIndex: number) => Promise<void>;
  onRenameLayer: (layerId: number, name: string) => Promise<void>;
  onMoveLayer: (startIndex: number, destIndex: number) => Promise<void>;
  onSelectPhysicalLayout: (layoutIndex: number) => Promise<void>;
  onSave: () => Promise<void>;
  onDiscard?: () => Promise<void>;
}

const KEY_UNIT_PX = 50;
const KEY_GAP_PX = 4;

const PICKER_CATEGORY_IDS: UnifiedKeyAction['category'][] = [
  'basic',
  'mods',
  'layers',
  'nav',
  'media',
  'zmk',
  'special',
];

export function KeyboardCanvas({
  keyboard,
  layout,
  keymapState,
  isLiveConnected,
  isConnectingTransport,
  keyTesterActive,
  keyTesterIntercept,
  pressedPositions,
  testedPositions,
  onToggleKeyTester,
  onClearTestedPositions,
  onConnectTransport,
  onUnlock,
  onAssignKey,
  onAssignEncoder,
  onAddLayer,
  onRemoveLayer,
  onRenameLayer,
  onMoveLayer,
  onSelectPhysicalLayout,
  onSave,
  onDiscard,
}: KeyboardCanvasProps) {
  const { locale, t } = useI18n();
  const encoderLabel = (idx: number) =>
    idx === 0 ? (locale === 'zh' ? '左编码器' : 'Left Enc') : locale === 'zh' ? '右编码器' : 'Right Enc';
  const [layerIndex, setLayerIndex] = useState(0);
  const [selectedKeyPos, setSelectedKeyPos] = useState<number | null>(0);
  const [selectedEncoder, setSelectedEncoder] = useState<{
    index: number;
    dir: 'cw' | 'ccw';
  } | null>(null);
  const [pickerTab, setPickerTab] = useState<UnifiedKeyAction['category']>('basic');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [layerBusy, setLayerBusy] = useState(false);
  const [renamingLayer, setRenamingLayer] = useState(false);
  const [layerDraftName, setLayerDraftName] = useState('');
  const [holdTapMode, setHoldTapMode] = useState<'lt' | 'mt' | null>(null);
  const [authNudgeTicks, setAuthNudgeTicks] = useState(0);

  useEffect(() => {
    if (authNudgeTicks <= 0) return;
    const timer = window.setTimeout(() => {
      setAuthNudgeTicks((n) => Math.max(0, n - 1));
    }, 240);
    return () => window.clearTimeout(timer);
  }, [authNudgeTicks]);

  useEffect(() => {
    if (isLiveConnected) {
      setAuthNudgeTicks(0);
    }
  }, [isLiveConnected]);

  const safeLayerIdx = Math.min(layerIndex, Math.max(0, keymapState.layers.length - 1));
  const activeLayer = keymapState.layers[safeLayerIdx];
  const layerMgmtSupported = keymapState.capabilities.supportsLayerMgmt;
  const physicalLayoutSupported = keymapState.capabilities.supportsPhysicalLayoutSwitch;
  const keyTesterSupported = keymapState.capabilities.supportsKeyTester;
  const pressedSet = useMemo(() => new Set(pressedPositions), [pressedPositions]);
  const testedSet = useMemo(() => new Set(testedPositions), [testedPositions]);

  const filteredActions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return KEYCODE_CATALOG.filter((item) => {
      if (q) {
        const loc = formatActionLabels(item, locale);
        return (
          item.label.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q) ||
          (item.sublabel?.toLowerCase().includes(q) ?? false) ||
          loc.label.toLowerCase().includes(q) ||
          (loc.sublabel?.toLowerCase().includes(q) ?? false)
        );
      }
      return item.category === pickerTab;
    });
  }, [pickerTab, search, locale]);

  const activeKeys = useMemo(
    () => resolveActiveLayoutKeys(layout, keymapState.physicalLayouts),
    [layout, keymapState.physicalLayouts],
  );

  useEffect(() => {
    if (selectedKeyPos !== null && selectedKeyPos >= activeKeys.length) {
      setSelectedKeyPos(activeKeys.length > 0 ? 0 : null);
    }
  }, [activeKeys.length, selectedKeyPos]);

  const canvasBounds = useMemo(() => {
    const maxX = Math.max(1, ...activeKeys.map((k) => k.x + (k.w ?? 1)));
    const maxY = Math.max(1, ...activeKeys.map((k) => k.y + (k.h ?? 1)));
    return {
      width: maxX * KEY_UNIT_PX + 20,
      height: maxY * KEY_UNIT_PX + 24,
    };
  }, [activeKeys]);

  async function handlePickAction(action: UnifiedKeyAction) {
    if (keyboard && !isLiveConnected) {
      setAuthNudgeTicks(6);
      return;
    }
    if (selectedEncoder !== null) {
      await onAssignEncoder(safeLayerIdx, selectedEncoder.index, selectedEncoder.dir, action);
      return;
    }
    if (selectedKeyPos !== null) {
      await onAssignKey(safeLayerIdx, selectedKeyPos, action);
      // Advance selection gently for rapid typing layout entry if user wants? Keep selected so user can verify.
    }
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Sub-header: Layer Switcher + Live Protocol Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-2.5 md:grid md:grid-cols-[1fr_auto_1fr]"
        style={{
          backgroundColor: 'var(--kn-bg)',
          borderColor: 'var(--kn-border-subtle)',
        }}
      >
        {/* Auto-detected Branch / Connection Status */}
        <div className="flex min-w-0 items-center gap-2 text-xs md:justify-self-start">
          <span
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1"
            style={{
              backgroundColor: 'var(--kn-surface)',
              borderColor: 'var(--kn-border)',
            }}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{
                backgroundColor: isLiveConnected
                  ? 'var(--kn-success)'
                  : keyboard
                    ? 'var(--kn-warning)'
                    : 'var(--kn-text-quiet)',
              }}
            />
            <span className="shrink-0 font-medium">
              {keyboard
                ? `${keyboard.model} · ${keymapState.branch}`
                : t.keymap.awaitingUsb(layout.shortName)}
            </span>
            <span className="truncate" style={{ color: 'var(--kn-text-muted)' }}>
              {keyboard ? `· ${keymapState.capabilities.transportLabel}` : `· ${t.keymap.plugToDetect}`}
            </span>
          </span>
        </div>

        {/* Center: Entropy-style Layer Stepper */}
        <div className="flex items-center justify-center gap-2 md:justify-self-center">
          <button
            type="button"
            onClick={() => setLayerIndex((i) => Math.max(0, i - 1))}
            disabled={safeLayerIdx === 0}
            className="cursor-pointer rounded-md p-1 disabled:opacity-30"
            style={{ color: 'var(--kn-text-muted)' }}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-1">
            {keymapState.layers.map((layer) => {
              const active = layer.index === safeLayerIdx;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setLayerIndex(layer.index)}
                  className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition"
                  style={{
                    backgroundColor: active ? 'var(--kn-surface)' : 'transparent',
                    borderColor: active ? 'var(--kn-accent)' : 'transparent',
                    color: active ? 'var(--kn-text)' : 'var(--kn-text-muted)',
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {layer.index}. {layer.name}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setLayerIndex((i) => Math.min(keymapState.layers.length - 1, i + 1))}
            disabled={safeLayerIdx >= keymapState.layers.length - 1}
            className="cursor-pointer rounded-md p-1 disabled:opacity-30"
            style={{ color: 'var(--kn-text-muted)' }}
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Dynamic Layer Management Controls (greyed out when unsupported, e.g. zmk-vial) */}
          <div
            className={`ml-1 flex items-center gap-1 border-l pl-2 ${
              layerMgmtSupported ? '' : 'opacity-40 grayscale'
            }`}
            style={{ borderColor: 'var(--kn-border-subtle)' }}
            title={!layerMgmtSupported ? t.keymap.layerMgmtUnsupported : undefined}
          >
            {renamingLayer && activeLayer ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={layerDraftName}
                  maxLength={keymapState.layerMgmtMeta?.maxLayerNameLength ?? 16}
                  onChange={(e) => setLayerDraftName(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === 'Enter' && layerDraftName.trim()) {
                      setLayerBusy(true);
                      try {
                        await onRenameLayer(activeLayer.id, layerDraftName.trim());
                        setRenamingLayer(false);
                      } finally {
                        setLayerBusy(false);
                      }
                    } else if (e.key === 'Escape') {
                      setRenamingLayer(false);
                    }
                  }}
                  className="w-24 rounded border px-1.5 py-0.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--kn-surface)',
                    borderColor: 'var(--kn-accent)',
                    color: 'var(--kn-text)',
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  disabled={layerBusy || !layerDraftName.trim()}
                  onClick={async () => {
                    setLayerBusy(true);
                    try {
                      await onRenameLayer(activeLayer.id, layerDraftName.trim());
                      setRenamingLayer(false);
                    } finally {
                      setLayerBusy(false);
                    }
                  }}
                  className="cursor-pointer rounded p-1 hover:opacity-80 disabled:opacity-30"
                  style={{ color: 'var(--kn-success)' }}
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRenamingLayer(false)}
                  className="cursor-pointer rounded p-1 hover:opacity-80"
                  style={{ color: 'var(--kn-text-muted)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!layerMgmtSupported || !isLiveConnected || layerBusy}
                  onClick={async () => {
                    setLayerBusy(true);
                    try {
                      await onAddLayer();
                    } finally {
                      setLayerBusy(false);
                    }
                  }}
                  title={layerMgmtSupported ? t.keymap.addLayer : t.keymap.layerMgmtUnsupported}
                  className="cursor-pointer rounded p-1 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: 'var(--kn-text-muted)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!layerMgmtSupported || !isLiveConnected || layerBusy || !activeLayer}
                  onClick={() => {
                    if (!activeLayer) return;
                    setLayerDraftName(activeLayer.name);
                    setRenamingLayer(true);
                  }}
                  title={layerMgmtSupported ? t.keymap.renameLayer : t.keymap.layerMgmtUnsupported}
                  className="cursor-pointer rounded p-1 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: 'var(--kn-text-muted)' }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!layerMgmtSupported || !isLiveConnected || layerBusy || safeLayerIdx === 0}
                  onClick={async () => {
                    setLayerBusy(true);
                    try {
                      await onMoveLayer(safeLayerIdx, safeLayerIdx - 1);
                      setLayerIndex(Math.max(0, safeLayerIdx - 1));
                    } finally {
                      setLayerBusy(false);
                    }
                  }}
                  title={layerMgmtSupported ? t.keymap.moveLayerLeft : t.keymap.layerMgmtUnsupported}
                  className="cursor-pointer rounded p-1 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: 'var(--kn-text-muted)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={
                    !layerMgmtSupported ||
                    !isLiveConnected ||
                    layerBusy ||
                    safeLayerIdx >= keymapState.layers.length - 1
                  }
                  onClick={async () => {
                    setLayerBusy(true);
                    try {
                      await onMoveLayer(safeLayerIdx, safeLayerIdx + 1);
                      setLayerIndex(Math.min(keymapState.layers.length - 1, safeLayerIdx + 1));
                    } finally {
                      setLayerBusy(false);
                    }
                  }}
                  title={layerMgmtSupported ? t.keymap.moveLayerRight : t.keymap.layerMgmtUnsupported}
                  className="cursor-pointer rounded p-1 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: 'var(--kn-text-muted)' }}
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={
                    !layerMgmtSupported ||
                    !isLiveConnected ||
                    layerBusy ||
                    keymapState.layers.length <= 1
                  }
                  onClick={async () => {
                    setLayerBusy(true);
                    try {
                      await onRemoveLayer(safeLayerIdx);
                      setLayerIndex(Math.max(0, safeLayerIdx - 1));
                    } finally {
                      setLayerBusy(false);
                    }
                  }}
                  title={layerMgmtSupported ? t.keymap.removeLayer : t.keymap.layerMgmtUnsupported}
                  className="cursor-pointer rounded p-1 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: 'var(--kn-text-muted)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: First-time Keymap Edit Authorization (flashes if user edits before authorizing) */}
        <div className="flex min-w-0 items-center gap-2 md:justify-self-end">
          {keyboard && !isLiveConnected && (
            <button
              type="button"
              disabled={isConnectingTransport}
              onClick={() => {
                setAuthNudgeTicks(0);
                onConnectTransport();
              }}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition duration-150 hover:opacity-90 ${
                authNudgeTicks % 2 === 1 ? 'scale-105' : ''
              }`}
              style={
                authNudgeTicks % 2 === 1
                  ? {
                      backgroundColor: 'var(--kn-accent)',
                      borderColor: 'var(--kn-accent)',
                      color: 'var(--kn-accent-fg)',
                      boxShadow: '0 0 0 3px color-mix(in srgb, var(--kn-accent) 35%, transparent)',
                    }
                  : {
                      backgroundColor: 'var(--kn-surface)',
                      borderColor: 'var(--kn-accent)',
                      color: 'var(--kn-accent)',
                      boxShadow:
                        authNudgeTicks > 0
                          ? '0 0 0 2px color-mix(in srgb, var(--kn-accent) 25%, transparent)'
                          : undefined,
                    }
              }
            >
              <Usb className="h-3.5 w-3.5" />
              <span>
                {isConnectingTransport ? t.keymap.readingKeymap : t.keymap.authorizeChannel}
              </span>
            </button>
          )}

          {isLiveConnected && !keymapState.unlocked && onUnlock && (
            <button
              type="button"
              onClick={onUnlock}
              className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs"
              style={{
                backgroundColor: 'rgba(210,156,92,0.12)',
                borderColor: 'var(--kn-warning)',
                color: 'var(--kn-warning)',
              }}
            >
              <Lock className="h-3 w-3" />
              <span>{t.keymap.unlock}</span>
            </button>
          )}

          {isLiveConnected && keymapState.unlocked && (
            <span
              className="hidden items-center gap-1 text-[11px] sm:inline-flex"
              style={{ color: 'var(--kn-success)' }}
            >
              <Unlock className="h-3 w-3" />
              <span>{t.keymap.ready}</span>
            </span>
          )}

          {isLiveConnected && keymapState.capabilities.requiresExplicitSave && (
            <>
              {onDiscard && (
                <button
                  type="button"
                  disabled={discarding || saving}
                  onClick={async () => {
                    setDiscarding(true);
                    try {
                      await onDiscard();
                    } finally {
                      setDiscarding(false);
                    }
                  }}
                  className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--kn-surface)',
                    borderColor: 'var(--kn-border)',
                    color: 'var(--kn-text-muted)',
                  }}
                >
                  {discarding ? t.keymap.discarding : t.keymap.discard}
                </button>
              )}
              <button
                type="button"
                disabled={saving || discarding}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onSave();
                  } finally {
                    setSaving(false);
                  }
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--kn-accent)',
                  color: 'var(--kn-accent-fg)',
                }}
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? t.common.saving : t.keymap.saveKeymap}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tools Strip: Physical Layout Switcher & Live Matrix Key Tester */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-1.5 text-[11px]"
        style={{
          backgroundColor: 'var(--kn-bg)',
          borderColor: 'var(--kn-border-subtle)',
        }}
      >
        {/* Physical Layout Switcher (greyed out when unsupported) */}
        <div
          className={`flex items-center gap-2 ${
            physicalLayoutSupported ? '' : 'opacity-45 grayscale'
          }`}
          title={!physicalLayoutSupported ? t.keymap.physicalLayoutUnsupported : undefined}
        >
          <LayoutGrid className="h-3.5 w-3.5" style={{ color: 'var(--kn-text-muted)' }} />
          <span style={{ color: 'var(--kn-text-muted)' }}>{t.keymap.physicalLayoutLabel}</span>
          <select
            disabled={
              !physicalLayoutSupported ||
              !isLiveConnected ||
              (keymapState.physicalLayouts?.layouts.length ?? 0) <= 1
            }
            value={keymapState.physicalLayouts?.activeIndex ?? 0}
            onChange={(e) => void onSelectPhysicalLayout(Number(e.target.value))}
            className="rounded border px-2 py-0.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-70"
            style={{
              backgroundColor: 'var(--kn-surface)',
              borderColor: 'var(--kn-border)',
              color: 'var(--kn-text)',
            }}
          >
            {keymapState.physicalLayouts?.layouts.length ? (
              keymapState.physicalLayouts.layouts.map((pl) => (
                <option key={pl.index} value={pl.index}>
                  {pl.name} ({pl.keyCount} keys)
                </option>
              ))
            ) : (
              <option value={0}>
                {physicalLayoutSupported ? layout.shortName : t.common.unsupported}
              </option>
            )}
          </select>
          {!physicalLayoutSupported && (
            <span
              className="rounded px-1.5 py-0.5 text-[10px]"
              style={{ backgroundColor: 'var(--kn-surface-2)', color: 'var(--kn-text-quiet)' }}
            >
              {t.common.unsupported}
            </span>
          )}
          {physicalLayoutSupported &&
            (keymapState.physicalLayouts?.layouts.length ?? 0) <= 1 && (
              <span style={{ color: 'var(--kn-text-quiet)' }}>
                ({t.keymap.singlePhysicalLayout})
              </span>
            )}
        </div>

        {/* Live Matrix / Input Stream Key Tester (greyed out on zmk-studio) */}
        <div
          className={`flex flex-wrap items-center gap-2 ${
            keyTesterSupported ? '' : 'opacity-45 grayscale'
          }`}
          title={!keyTesterSupported ? t.keymap.keyTesterUnsupported : undefined}
        >
          <Layers className="hidden h-3 w-3 opacity-0 sm:inline" />
          <button
            type="button"
            disabled={!keyTesterSupported || (keymapState.branch === 'zmk-vial' && !isLiveConnected)}
            onClick={() => onToggleKeyTester({ intercept: false })}
            className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-0.5 transition disabled:cursor-not-allowed disabled:opacity-50"
            style={{
              backgroundColor: keyTesterActive && !keyTesterIntercept ? 'var(--kn-accent)' : 'var(--kn-surface)',
              borderColor: keyTesterActive && !keyTesterIntercept ? 'var(--kn-accent)' : 'var(--kn-border)',
              color: keyTesterActive && !keyTesterIntercept ? 'var(--kn-accent-fg)' : 'var(--kn-text)',
            }}
          >
            <Activity className="h-3 w-3" />
            <span>
              {keyTesterActive && !keyTesterIntercept
                ? t.keymap.keyTesterStop
                : t.keymap.keyTesterStart}
            </span>
          </button>

          {keymapState.branch === 'dya' && (
            <button
              type="button"
              disabled={!keyTesterSupported || !keyboard}
              onClick={() => onToggleKeyTester({ intercept: true })}
              className="flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 transition disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: keyTesterActive && keyTesterIntercept ? 'var(--kn-accent)' : 'var(--kn-surface)',
                borderColor: keyTesterActive && keyTesterIntercept ? 'var(--kn-accent)' : 'var(--kn-border)',
                color: keyTesterActive && keyTesterIntercept ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
              }}
              title={t.keymap.keyTesterInterceptHint}
            >
              <span>{t.keymap.keyTesterIntercept}</span>
            </button>
          )}

          {!keyTesterSupported && (
            <span
              className="rounded px-1.5 py-0.5 text-[10px]"
              style={{ backgroundColor: 'var(--kn-surface-2)', color: 'var(--kn-text-quiet)' }}
            >
              {t.common.unsupported}
            </span>
          )}

          {(keyTesterActive || testedPositions.length > 0) && keyTesterSupported && (
            <>
              <span style={{ color: 'var(--kn-text-muted)' }}>
                {t.keymap.keyTesterCount(testedPositions.length, activeKeys.length)}
              </span>
              <button
                type="button"
                onClick={onClearTestedPositions}
                className="flex cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 hover:opacity-80"
                style={{
                  backgroundColor: 'var(--kn-surface)',
                  borderColor: 'var(--kn-border)',
                  color: 'var(--kn-text-muted)',
                }}
              >
                <Eraser className="h-3 w-3" />
                <span>{t.keymap.keyTesterClear}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Center: Spacious Split Keyboard Canvas */}
      <div className="flex flex-1 items-center justify-center overflow-auto px-4 py-5">
        <div
          className="relative shrink-0"
          style={{
            width: `${canvasBounds.width}px`,
            height: `${canvasBounds.height}px`,
          }}
        >
          {/* Physical Keys */}
          {activeKeys.map((key) => {
            const action = activeLayer?.bindings[key.pos];
            const selected = selectedEncoder === null && selectedKeyPos === key.pos;
            const isPressed = pressedSet.has(key.pos);
            const isTested = testedSet.has(key.pos);
            const w = (key.w ?? 1) * KEY_UNIT_PX - KEY_GAP_PX;
            const h = (key.h ?? 1) * KEY_UNIT_PX - KEY_GAP_PX;
            const left = key.x * KEY_UNIT_PX;
            const top = key.y * KEY_UNIT_PX;

            let transform: string | undefined;
            let transformOrigin: string | undefined;
            if (key.r !== undefined) {
              const ox = ((key.rx ?? key.x) - key.x) * KEY_UNIT_PX;
              const oy = ((key.ry ?? key.y) - key.y) * KEY_UNIT_PX;
              transformOrigin = `${ox}px ${oy}px`;
              transform = `rotate(${key.r}deg)`;
            }

            const isTrans = action?.id === 'KC_TRNS';
            const isLayerKey = action?.category === 'layers';

            return (
              <button
                key={key.pos}
                type="button"
                onClick={() => {
                  setSelectedEncoder(null);
                  setSelectedKeyPos(key.pos);
                }}
                style={{
                  position: 'absolute',
                  left: `${left}px`,
                  top: `${top}px`,
                  width: `${w}px`,
                  height: `${h}px`,
                  transform,
                  transformOrigin,
                  backgroundColor: isPressed
                    ? 'rgba(72, 187, 120, 0.35)'
                    : isTested
                      ? 'rgba(72, 187, 120, 0.12)'
                      : selected
                        ? 'var(--kn-hover)'
                        : isTrans
                          ? 'var(--kn-bg)'
                          : 'var(--kn-surface)',
                  borderColor: isPressed
                    ? 'var(--kn-success)'
                    : selected
                      ? 'var(--kn-accent)'
                      : isTested
                        ? 'rgba(72, 187, 120, 0.55)'
                        : 'var(--kn-border)',
                  boxShadow: isPressed
                    ? '0 0 0 2px var(--kn-success), var(--kn-key-shadow)'
                    : selected
                      ? '0 0 0 1px var(--kn-accent), var(--kn-key-shadow)'
                      : 'var(--kn-key-shadow)',
                  color: isTrans
                    ? 'var(--kn-text-quiet)'
                    : isLayerKey
                      ? 'var(--kn-accent)'
                      : 'var(--kn-text)',
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-lg border px-1 text-center transition hover:brightness-110"
                title={`Pos ${key.pos} (R${key.row}C${key.col})`}
              >
                {(() => {
                  const disp = action
                    ? formatActionLabels(action, locale)
                    : { label: key.label, sublabel: undefined };
                  return (
                    <>
                      <span className="max-w-full truncate text-[11px] font-medium leading-tight">
                        {disp.label}
                      </span>
                      {disp.sublabel && (
                        <span
                          className="max-w-full truncate text-[9px]"
                          style={{ color: 'var(--kn-text-quiet)' }}
                        >
                          {disp.sublabel}
                        </span>
                      )}
                    </>
                  );
                })()}
              </button>
            );
          })}

          {/* Rotary Encoders (ENC_L / ENC_R) */}
          {layout.encoders.map((enc) => {
            const encSupported = keymapState.capabilities.hasEncoders;
            const encState = activeLayer?.encoders[enc.index];
            const cwSelected =
              encSupported &&
              selectedEncoder?.index === enc.index &&
              selectedEncoder.dir === 'cw';
            const ccwSelected =
              encSupported &&
              selectedEncoder?.index === enc.index &&
              selectedEncoder.dir === 'ccw';

            return (
              <div
                key={enc.index}
                title={!encSupported ? t.keymap.encoderDisabledTooltip : undefined}
                style={{
                  position: 'absolute',
                  left: `${enc.x * KEY_UNIT_PX - 12}px`,
                  top: `${enc.y * KEY_UNIT_PX - 6}px`,
                  width: '72px',
                  backgroundColor: 'var(--kn-surface)',
                  borderColor: cwSelected || ccwSelected ? 'var(--kn-accent)' : 'var(--kn-border)',
                  boxShadow: 'var(--kn-key-shadow)',
                }}
                className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 ${
                  encSupported ? '' : 'opacity-45 grayscale'
                }`}
              >
                <span className="text-[9px]" style={{ color: 'var(--kn-text-quiet)' }}>
                  {encoderLabel(enc.index)}
                </span>
                <div className="flex w-full flex-col gap-1">
                  <button
                    type="button"
                    disabled={!encSupported}
                    onClick={() => {
                      if (!encSupported) return;
                      setSelectedKeyPos(null);
                      setSelectedEncoder({ index: enc.index, dir: 'ccw' });
                    }}
                    className={`flex items-center justify-between rounded px-1.5 py-0.5 text-[10px] ${
                      encSupported ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                    style={{
                      backgroundColor: ccwSelected ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                      color: ccwSelected ? 'var(--kn-accent-fg)' : 'var(--kn-text)',
                    }}
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span className="truncate">
                      {encState?.ccw ? formatActionLabels(encState.ccw, locale).label : 'Vol-'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!encSupported}
                    onClick={() => {
                      if (!encSupported) return;
                      setSelectedKeyPos(null);
                      setSelectedEncoder({ index: enc.index, dir: 'cw' });
                    }}
                    className={`flex items-center justify-between rounded px-1.5 py-0.5 text-[10px] ${
                      encSupported ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                    style={{
                      backgroundColor: cwSelected ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                      color: cwSelected ? 'var(--kn-accent-fg)' : 'var(--kn-text)',
                    }}
                  >
                    <RotateCw className="h-2.5 w-2.5" />
                    <span className="truncate">
                      {encState?.cw ? formatActionLabels(encState.cw, locale).label : 'Vol+'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Dock: Entropy-style Unified Action Picker */}
      <div
        className="shrink-0 border-t px-6 py-3"
        style={{
          backgroundColor: 'var(--kn-surface)',
          borderColor: 'var(--kn-border-subtle)',
        }}
      >
        <div className="mx-auto max-w-5xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {PICKER_CATEGORY_IDS.map((catId) => {
                const active = !search && pickerTab === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setPickerTab(catId);
                    }}
                    className="cursor-pointer rounded-lg px-2.5 py-1 text-xs transition"
                    style={{
                      backgroundColor: active ? 'var(--kn-accent)' : 'transparent',
                      color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    {t.categories[catId]}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px]" style={{ color: 'var(--kn-text-quiet)' }}>
                {selectedEncoder
                  ? t.keymap.editingEncoder(
                      encoderLabel(selectedEncoder.index),
                      selectedEncoder.dir,
                    )
                  : selectedKeyPos !== null
                    ? t.keymap.editingKey(selectedKeyPos)
                    : t.keymap.selectHint}
              </span>

              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5"
                  style={{ color: 'var(--kn-text-quiet)' }}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.keymap.searchPlaceholder}
                  className="w-44 rounded-lg border py-1 pr-2.5 pl-8 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--kn-surface-2)',
                    borderColor: 'var(--kn-border)',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto py-0.5">
            {(() => {
              const qLower = search.trim().toLowerCase();
              const showLt = qLower ? 'lt layer-tap'.includes(qLower) : pickerTab === 'layers';
              const showMt = qLower ? 'mt mod-tap'.includes(qLower) : pickerTab === 'layers';
              return (
                <>
                  {showLt && (
                    <button
                      type="button"
                      onClick={() => setHoldTapMode('lt')}
                      className="flex h-12 w-14 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-1 text-center text-[11px] transition hover:brightness-110"
                      style={{
                        backgroundColor: 'var(--kn-surface-2)',
                        borderColor: 'var(--kn-accent)',
                        color: 'var(--kn-accent)',
                      }}
                    >
                      <span className="font-semibold leading-tight">LT(l,k)</span>
                      <span className="max-w-full truncate text-[9px]">{t.keymap.ltTileSublabel}</span>
                    </button>
                  )}
                  {showMt && (
                    <button
                      type="button"
                      onClick={() => setHoldTapMode('mt')}
                      className="flex h-12 w-14 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-1 text-center text-[11px] transition hover:brightness-110"
                      style={{
                        backgroundColor: 'var(--kn-surface-2)',
                        borderColor: 'var(--kn-accent)',
                        color: 'var(--kn-accent)',
                      }}
                    >
                      <span className="font-semibold leading-tight">MT(m,k)</span>
                      <span className="max-w-full truncate text-[9px]">{t.keymap.mtTileSublabel}</span>
                    </button>
                  )}
                </>
              );
            })()}
            {filteredActions.map((act) => {
              const { supported, reason: defaultReason } = isActionSupported(
                act,
                keymapState.capabilities,
              );
              const loc = formatActionLabels(act, locale);
              const reason = act.id.startsWith('MACRO_')
                ? t.keymap.macroUnsupportedReason
                : act.id.startsWith('TD_')
                  ? t.keymap.tdUnsupportedReason
                  : defaultReason ?? t.common.unsupported;
              return (
                <button
                  key={act.id}
                  type="button"
                  disabled={!supported}
                  onClick={() => {
                    if (!supported) return;
                    void handlePickAction(act);
                  }}
                  className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border px-1 text-center text-[11px] transition ${
                    supported
                      ? 'cursor-pointer hover:border-[var(--kn-accent)]'
                      : 'cursor-not-allowed opacity-35 grayscale'
                  }`}
                  style={{
                    backgroundColor: 'var(--kn-surface-2)',
                    borderColor: 'var(--kn-border)',
                    boxShadow: 'var(--kn-key-shadow)',
                  }}
                  title={
                    !supported
                      ? reason
                      : loc.sublabel
                        ? `${loc.label} (${loc.sublabel})`
                        : loc.label
                  }
                >
                  <span className="max-w-full truncate font-medium leading-tight">{loc.label}</span>
                  {loc.sublabel && (
                    <span className="max-w-full truncate text-[9px]" style={{ color: 'var(--kn-text-quiet)' }}>
                      {loc.sublabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <HoldTapModal
        open={holdTapMode !== null}
        mode={holdTapMode ?? 'lt'}
        layerCount={keymapState.layers.length}
        initialAction={
          selectedKeyPos !== null ? activeLayer?.bindings[selectedKeyPos] : undefined
        }
        onClose={() => setHoldTapMode(null)}
        onConfirm={(act) => {
          void handlePickAction(act);
        }}
      />
    </div>
  );
}
