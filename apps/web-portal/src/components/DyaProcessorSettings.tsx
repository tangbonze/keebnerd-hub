import { useState } from 'react';
import { useI18n } from '../i18n';
import type { DyaPointingProcessors } from '../services/protocol/DyaProcessorRpc';
import type { DyaTrackballModeSettings } from '../services/protocol/DyaTrackballModeRpc';
import type { UnifiedLayer } from '../services/protocol/types';

type Props = {
  supported: boolean;
  scrollReady: boolean;
  trackballModeReady?: boolean;
  layers: UnifiedLayer[];
  onRead: () => Promise<DyaPointingProcessors>;
  onSave: (before: DyaPointingProcessors, after: DyaPointingProcessors) => Promise<DyaPointingProcessors>;
  onReadTrackballMode?: () => Promise<DyaTrackballModeSettings>;
  onSaveTrackballMode?: (
    before: DyaTrackballModeSettings,
    after: DyaTrackballModeSettings,
  ) => Promise<DyaTrackballModeSettings>;
};

export function DyaProcessorSettings({
  supported,
  scrollReady,
  trackballModeReady = false,
  layers,
  onRead,
  onSave,
  onReadTrackballMode,
  onSaveTrackballMode,
}: Props) {
  const { locale } = useI18n();
  const zh = locale === 'zh';

  // Scroll/Snip mode selector (DYA 1.1.0+ keebnerd_tb custom settings)
  const [modeOriginal, setModeOriginal] = useState<DyaTrackballModeSettings | null>(null);
  const [modeDraft, setModeDraft] = useState<DyaTrackballModeSettings | null>(null);
  const [modeBusy, setModeBusy] = useState(false);
  const [modeError, setModeError] = useState('');

  const runMode = async (action: () => Promise<DyaTrackballModeSettings>) => {
    setModeBusy(true);
    setModeError('');
    try {
      const result = await action();
      setModeOriginal(result);
      setModeDraft({ ...result });
    } catch (e) {
      setModeOriginal(null);
      setModeDraft(null);
      setModeError(e instanceof Error ? e.message : String(e));
    } finally {
      setModeBusy(false);
    }
  };

  const updateMode = (change: Partial<DyaTrackballModeSettings>) =>
    setModeDraft((d) => (d ? { ...d, ...change } : d));

  const layersOverlap = Boolean(
    modeDraft &&
      modeDraft.scrollLayerId >= 0 &&
      modeDraft.snipLayerId >= 0 &&
      modeDraft.scrollLayerId === modeDraft.snipLayerId,
  );
  const modeValid = Boolean(
    modeDraft &&
      !layersOverlap &&
      Number.isInteger(modeDraft.scrollLayerId) &&
      modeDraft.scrollLayerId >= -1 &&
      modeDraft.scrollLayerId <= 254 &&
      Number.isInteger(modeDraft.snipLayerId) &&
      modeDraft.snipLayerId >= -1 &&
      modeDraft.snipLayerId <= 254 &&
      Number.isInteger(modeDraft.scrollMult) &&
      modeDraft.scrollMult >= 1 &&
      modeDraft.scrollMult <= 1000 &&
      Number.isInteger(modeDraft.scrollDiv) &&
      modeDraft.scrollDiv >= 1 &&
      modeDraft.scrollDiv <= 1000 &&
      Number.isInteger(modeDraft.snipMult) &&
      modeDraft.snipMult >= 1 &&
      modeDraft.snipMult <= 1000 &&
      Number.isInteger(modeDraft.snipDiv) &&
      modeDraft.snipDiv >= 1 &&
      modeDraft.snipDiv <= 1000,
  );
  const modeEnabled = supported && trackballModeReady && Boolean(onReadTrackballMode && onSaveTrackballMode);

  // Runtime input processor settings (scroll output multiplier + auto mouse layer)
  const [original, setOriginal] = useState<DyaPointingProcessors | null>(null);
  const [draft, setDraft] = useState<DyaPointingProcessors | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (action: () => Promise<DyaPointingProcessors>) => {
    setBusy(true);
    setError('');
    try {
      const result = await action();
      setOriginal(result);
      setDraft({ mouse: { ...result.mouse }, scroll: { ...result.scroll } });
    } catch (e) {
      setOriginal(null);
      setDraft(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const updateMouse = (change: Partial<DyaPointingProcessors['mouse']>) =>
    setDraft((d) => d && { ...d, mouse: { ...d.mouse, ...change } });
  const updateScroll = (change: Partial<DyaPointingProcessors['scroll']>) =>
    setDraft((d) => d && { ...d, scroll: { ...d.scroll, ...change } });
  const valid =
    draft &&
    Number.isInteger(draft.scroll.multiplier) &&
    draft.scroll.multiplier >= 1 &&
    draft.scroll.multiplier <= 1000 &&
    Number.isInteger(draft.scroll.divisor) &&
    draft.scroll.divisor >= 1 &&
    draft.scroll.divisor <= 1000 &&
    Number.isInteger(draft.mouse.activationMs) &&
    draft.mouse.activationMs >= 0 &&
    draft.mouse.activationMs <= 60000 &&
    Number.isInteger(draft.mouse.deactivationMs) &&
    draft.mouse.deactivationMs >= 0 &&
    draft.mouse.deactivationMs <= 60000 &&
    (!draft.mouse.autoEnabled || layers.some((layer) => layer.id === draft.mouse.autoLayer));

  return (
    <div className="space-y-6">
      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ background: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
      >
        <h2 className="text-sm font-semibold">
          {zh ? 'Scroll / Snip 触发层与独立速度' : 'Scroll & Snip layers and independent speed'}
        </h2>
        <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
          {zh
            ? 'Scroll 与 Snip 不能选择同一层；如果两个不同的层同时激活，固件按当前层顺序以较高层为准，不会叠加。Snip 速度独立于普通指针速度。双球设备的两侧共用这些设置。'
            : 'Scroll and Snip cannot share the same layer. If two different layers are active at the same time, firmware uses the higher current layer order so modes never stack. Snip speed is independent of normal pointer speed. Both balls share these central settings.'}
        </p>
        {!trackballModeReady && (
          <p role="status" className="text-xs" style={{ color: 'var(--kn-warning)' }}>
            {zh
              ? '在线修改 Scroll / Snip 触发层和独立速度需要 DYA 固件 1.1.0 或更新版本（当前固件仍使用固定第 5 / 6 层及 1/2 缩放）。'
              : 'Runtime Scroll/Snip layers and independent speeds require DYA firmware 1.1.0 or later (current firmware uses fixed layers 5/6 at 1/2 scaling).'}
          </p>
        )}
        <div className="flex gap-2">
          <button
            disabled={!modeEnabled || modeBusy}
            onClick={() => onReadTrackballMode && void runMode(onReadTrackballMode)}
            className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40"
            style={{ borderColor: 'var(--kn-border)' }}
          >
            {zh ? '读取 Scroll/Snip 设置' : 'Read Scroll/Snip settings'}
          </button>
          <button
            disabled={!modeEnabled || modeBusy || !modeOriginal || !modeValid}
            onClick={() =>
              modeOriginal &&
              modeDraft &&
              onSaveTrackballMode &&
              void runMode(() => onSaveTrackballMode(modeOriginal, modeDraft))
            }
            className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40"
            style={{ borderColor: 'var(--kn-border)' }}
          >
            {modeBusy
              ? zh
                ? '处理中…'
                : 'Working…'
              : zh
                ? '保存 Scroll/Snip 设置'
                : 'Save Scroll/Snip settings'}
          </button>
        </div>
        {modeDraft && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="flex flex-col gap-1">
              {zh ? 'Scroll 触发层' : 'Scroll layer'}
              <select
                disabled={modeBusy}
                value={modeDraft.scrollLayerId}
                onChange={(e) => updateMode({ scrollLayerId: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              >
                <option value={-1}>{zh ? '禁用' : 'Disabled'}</option>
                {modeDraft.scrollLayerId >= 0 &&
                  !layers.some((l) => l.id === modeDraft.scrollLayerId) && (
                    <option value={modeDraft.scrollLayerId}>
                      {zh ? '当前层不可用' : 'Current layer unavailable'} ({modeDraft.scrollLayerId})
                    </option>
                  )}
                {layers.map((layer) => {
                  const takenBySnip = modeDraft.snipLayerId === layer.id;
                  return (
                    <option key={layer.id} value={layer.id} disabled={takenBySnip}>
                      {layer.index}: {layer.name}
                      {takenBySnip ? (zh ? '（已被 Snip 使用）' : ' (used by Snip)') : ''}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              {zh ? 'Snip 触发层' : 'Snip layer'}
              <select
                disabled={modeBusy}
                value={modeDraft.snipLayerId}
                onChange={(e) => updateMode({ snipLayerId: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              >
                <option value={-1}>{zh ? '禁用' : 'Disabled'}</option>
                {modeDraft.snipLayerId >= 0 &&
                  !layers.some((l) => l.id === modeDraft.snipLayerId) && (
                    <option value={modeDraft.snipLayerId}>
                      {zh ? '当前层不可用' : 'Current layer unavailable'} ({modeDraft.snipLayerId})
                    </option>
                  )}
                {layers.map((layer) => {
                  const takenByScroll = modeDraft.scrollLayerId === layer.id;
                  return (
                    <option key={layer.id} value={layer.id} disabled={takenByScroll}>
                      {layer.index}: {layer.name}
                      {takenByScroll ? (zh ? '（已被 Scroll 使用）' : ' (used by Scroll)') : ''}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              {zh ? 'Scroll 速度分子（默认 1）' : 'Scroll speed multiplier (default 1)'}
              <input
                type="number"
                min={1}
                max={1000}
                disabled={modeBusy}
                value={modeDraft.scrollMult}
                onChange={(e) => updateMode({ scrollMult: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              />
            </label>
            <label className="flex flex-col gap-1">
              {zh ? 'Scroll 速度分母（默认 2）' : 'Scroll speed divisor (default 2)'}
              <input
                type="number"
                min={1}
                max={1000}
                disabled={modeBusy}
                value={modeDraft.scrollDiv}
                onChange={(e) => updateMode({ scrollDiv: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              />
            </label>
            <label className="flex flex-col gap-1">
              {zh ? 'Snip 速度分子（默认 1）' : 'Snip speed multiplier (default 1)'}
              <input
                type="number"
                min={1}
                max={1000}
                disabled={modeBusy}
                value={modeDraft.snipMult}
                onChange={(e) => updateMode({ snipMult: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              />
            </label>
            <label className="flex flex-col gap-1">
              {zh ? 'Snip 速度分母（默认 2）' : 'Snip speed divisor (default 2)'}
              <input
                type="number"
                min={1}
                max={1000}
                disabled={modeBusy}
                value={modeDraft.snipDiv}
                onChange={(e) => updateMode({ snipDiv: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              />
            </label>
            <p className="col-span-2" style={{ color: 'var(--kn-text-muted)' }}>
              {zh
                ? '比例 = 分子 ÷ 分母；分母越大越慢。例如 1 ÷ 4 为四分之一速度。'
                : 'Ratio = multiplier ÷ divisor. Larger divisor is slower (e.g. 1 ÷ 4 is quarter speed).'}
            </p>
            {layersOverlap && (
              <p role="alert" className="col-span-2 text-red-500">
                {zh ? 'Scroll 和 Snip 不能使用同一层。' : 'Scroll and Snip cannot use the same layer.'}
              </p>
            )}
          </div>
        )}
        {modeError && (
          <p role="alert" className="text-xs text-red-500">
            {modeError}
          </p>
        )}
      </section>

      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ background: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}
      >
        <h2 className="text-sm font-semibold">
          {zh ? '滚轮与自动鼠标层' : 'Scrolling and auto mouse layer'}
        </h2>
        <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
          {zh
            ? '这些设置作用于主控的输入处理器，双球设备的两侧共用。'
            : 'These settings apply to the central input processors and are shared by both balls.'}
        </p>
        <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
          {zh
            ? '滚轮速度在滚轮层激活时生效；默认键位可按住 SCROLL 层键并移动轨迹球。'
            : 'Scroll speed applies while the scroll layer is active; on the default keymap, hold the SCROLL layer key while moving the ball.'}
        </p>
        <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
          {zh
            ? '更换自动鼠标目标层前，请停止移动轨迹球并松开保持层的按键，直到当前自动层退出。'
            : 'Before changing the auto mouse target layer, stop moving the ball and release any layer-hold key until the current auto layer deactivates.'}
        </p>
        {!scrollReady && (
          <p role="status" className="text-xs" style={{ color: 'var(--kn-warning)' }}>
            {zh
              ? '滚轮设置需要 DYA 固件 1.0.1 或更新版本；自动鼠标层仍可使用。'
              : 'Scroll settings require DYA firmware 1.0.1 or later. Auto mouse remains available.'}
          </p>
        )}
        <div className="flex gap-2">
          <button
            disabled={!supported || busy}
            onClick={() => void run(onRead)}
            className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40"
            style={{ borderColor: 'var(--kn-border)' }}
          >
            {zh ? '读取设置' : 'Read settings'}
          </button>
          <button
            disabled={!supported || busy || !original || !valid}
            onClick={() => original && draft && void run(() => onSave(original, draft))}
            className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40"
            style={{ borderColor: 'var(--kn-border)' }}
          >
            {busy ? (zh ? '处理中…' : 'Working…') : zh ? '保存设置' : 'Save settings'}
          </button>
        </div>
        {draft && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="flex flex-col gap-1">
              {zh ? '滚轮倍率分子' : 'Scroll multiplier'}
              <input
                type="number"
                min={1}
                max={1000}
                disabled={busy || !scrollReady}
                value={draft.scroll.multiplier}
                onChange={(e) => updateScroll({ multiplier: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              />
            </label>
            <label className="flex flex-col gap-1">
              {zh ? '滚轮倍率分母' : 'Scroll divisor'}
              <input
                type="number"
                min={1}
                max={1000}
                disabled={busy || !scrollReady}
                value={draft.scroll.divisor}
                onChange={(e) => updateScroll({ divisor: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              />
            </label>
            <p className="col-span-2" style={{ color: 'var(--kn-text-muted)' }}>
              {zh
                ? '滚动速度 = 分子 ÷ 分母；分母越小，滚动越快。'
                : 'Scroll speed = multiplier ÷ divisor. A smaller divisor scrolls faster.'}
            </p>
            <label className="col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                disabled={busy}
                checked={draft.mouse.autoEnabled}
                onChange={(e) => updateMouse({ autoEnabled: e.target.checked })}
              />
              {zh ? '启用自动鼠标层' : 'Enable auto mouse layer'}
            </label>
            <label className="flex flex-col gap-1">
              {zh ? '目标层' : 'Target layer'}
              <select
                disabled={busy || !draft.mouse.autoEnabled}
                value={draft.mouse.autoLayer}
                onChange={(e) => updateMouse({ autoLayer: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              >
                {!layers.some((l) => l.id === draft.mouse.autoLayer) && (
                  <option value={draft.mouse.autoLayer}>
                    {zh ? '当前层不可用' : 'Current layer unavailable'} ({draft.mouse.autoLayer})
                  </option>
                )}
                {layers.map((layer) => (
                  <option key={layer.id} value={layer.id}>
                    {layer.index}: {layer.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              {zh ? '激活延时（毫秒）' : 'Activation delay (ms)'}
              <input
                type="number"
                min={0}
                max={60000}
                disabled={busy || !draft.mouse.autoEnabled}
                value={draft.mouse.activationMs}
                onChange={(e) => updateMouse({ activationMs: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              />
            </label>
            <label className="flex flex-col gap-1">
              {zh ? '停用延时（毫秒）' : 'Deactivation delay (ms)'}
              <input
                type="number"
                min={0}
                max={60000}
                disabled={busy || !draft.mouse.autoEnabled}
                value={draft.mouse.deactivationMs}
                onChange={(e) => updateMouse({ deactivationMs: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
              />
            </label>
          </div>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-500">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
