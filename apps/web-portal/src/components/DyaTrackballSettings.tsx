import { useState } from 'react';
import { useI18n } from '../i18n';
import type { DyaPointingProcessors } from '../services/protocol/DyaProcessorRpc';
import type { DyaTrackball } from '../services/protocol/DyaTrackballRpc';
import type { DyaTrackballModeSettings } from '../services/protocol/DyaTrackballModeRpc';
import type { UnifiedLayer } from '../services/protocol/types';

type Props = {
  supported: boolean;
  variant: string;
  scrollReady: boolean;
  trackballModeReady?: boolean;
  layers: UnifiedLayer[];
  onRead: () => Promise<DyaTrackball[]>;
  onSave: (before: DyaTrackball, after: DyaTrackball) => Promise<DyaTrackball[]>;
  onReadProcessors: () => Promise<DyaPointingProcessors>;
  onSaveProcessors: (
    before: DyaPointingProcessors,
    after: DyaPointingProcessors,
  ) => Promise<DyaPointingProcessors>;
  onReadTrackballMode?: () => Promise<DyaTrackballModeSettings>;
  onSaveTrackballMode?: (
    before: DyaTrackballModeSettings,
    after: DyaTrackballModeSettings,
  ) => Promise<DyaTrackballModeSettings>;
};

export function DyaTrackballSettings({
  supported,
  variant,
  scrollReady,
  trackballModeReady = false,
  layers,
  onRead,
  onSave,
  onReadProcessors,
  onSaveProcessors,
  onReadTrackballMode,
  onSaveTrackballMode,
}: Props) {
  const { locale } = useI18n();
  const zh = locale === 'zh';

  // Per-sensor PMW3610 settings (CPI + orientation)
  const [devices, setDevices] = useState<DyaTrackball[] | null>(null);
  const [drafts, setDrafts] = useState<DyaTrackball[]>([]);
  const [sensorBusy, setSensorBusy] = useState(false);
  const [sensorError, setSensorError] = useState('');

  // Central runtime input processor settings (auto mouse + output scroll multiplier)
  const [procOriginal, setProcOriginal] = useState<DyaPointingProcessors | null>(null);
  const [procDraft, setProcDraft] = useState<DyaPointingProcessors | null>(null);
  const [procBusy, setProcBusy] = useState(false);
  const [procError, setProcError] = useState('');

  // Central keebnerd_tb Scroll/Snip mode settings (DYA 1.1.0+)
  const [modeOriginal, setModeOriginal] = useState<DyaTrackballModeSettings | null>(null);
  const [modeDraft, setModeDraft] = useState<DyaTrackballModeSettings | null>(null);
  const [modeBusy, setModeBusy] = useState(false);
  const [modeError, setModeError] = useState('');

  const modeEnabled =
    supported && trackballModeReady && Boolean(onReadTrackballMode && onSaveTrackballMode);
  const anyBusy = sensorBusy || procBusy || modeBusy;

  const applySensors = (items: DyaTrackball[]) => {
    setDevices(items);
    setDrafts(items.map((item) => ({ ...item })));
  };

  const runSensor = async (action: () => Promise<DyaTrackball[]>) => {
    setSensorBusy(true);
    setSensorError('');
    try {
      applySensors(await action());
    } catch (error) {
      setDevices(null);
      setDrafts([]);
      setSensorError(error instanceof Error ? error.message : String(error));
    } finally {
      setSensorBusy(false);
    }
  };

  const runProc = async (action: () => Promise<DyaPointingProcessors>) => {
    setProcBusy(true);
    setProcError('');
    try {
      const result = await action();
      setProcOriginal(result);
      setProcDraft({ mouse: { ...result.mouse }, scroll: { ...result.scroll } });
    } catch (error) {
      setProcOriginal(null);
      setProcDraft(null);
      setProcError(error instanceof Error ? error.message : String(error));
    } finally {
      setProcBusy(false);
    }
  };

  const runMode = async (action: () => Promise<DyaTrackballModeSettings>) => {
    setModeBusy(true);
    setModeError('');
    try {
      const result = await action();
      setModeOriginal(result);
      setModeDraft({ ...result });
    } catch (error) {
      setModeOriginal(null);
      setModeDraft(null);
      setModeError(error instanceof Error ? error.message : String(error));
    } finally {
      setModeBusy(false);
    }
  };

  const readAll = async () => {
    await runSensor(onRead);
    await runProc(onReadProcessors);
    if (modeEnabled && onReadTrackballMode) {
      await runMode(onReadTrackballMode);
    }
  };

  const updateSensor = (index: number, change: Partial<DyaTrackball>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...change } : d)));
  const updateMouse = (change: Partial<DyaPointingProcessors['mouse']>) =>
    setProcDraft((d) => d && { ...d, mouse: { ...d.mouse, ...change } });
  const updateScroll = (change: Partial<DyaPointingProcessors['scroll']>) =>
    setProcDraft((d) => d && { ...d, scroll: { ...d.scroll, ...change } });
  const updateMode = (change: Partial<DyaTrackballModeSettings>) =>
    setModeDraft((d) => (d ? { ...d, ...change } : d));

  const sensorValid = (device: DyaTrackball) =>
    Number.isInteger(device.cpi) &&
    device.cpi >= 200 &&
    device.cpi <= 3200 &&
    device.cpi % 200 === 0;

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
  const procValid = Boolean(
    procDraft &&
      Number.isInteger(procDraft.scroll.multiplier) &&
      procDraft.scroll.multiplier >= 1 &&
      procDraft.scroll.multiplier <= 1000 &&
      Number.isInteger(procDraft.scroll.divisor) &&
      procDraft.scroll.divisor >= 1 &&
      procDraft.scroll.divisor <= 1000 &&
      Number.isInteger(procDraft.mouse.activationMs) &&
      procDraft.mouse.activationMs >= 0 &&
      procDraft.mouse.activationMs <= 60000 &&
      Number.isInteger(procDraft.mouse.deactivationMs) &&
      procDraft.mouse.deactivationMs >= 0 &&
      procDraft.mouse.deactivationMs <= 60000 &&
      (!procDraft.mouse.autoEnabled || layers.some((layer) => layer.id === procDraft.mouse.autoLayer)),
  );

  const sideLabel = (source: number) =>
    source === 0
      ? variant.startsWith('lb-')
        ? zh
          ? '左手主控'
          : 'Left central'
        : zh
          ? '右手主控'
          : 'Right central'
      : zh
        ? '副手'
        : 'Peripheral';

  const cardStyle = { background: 'var(--kn-surface)', borderColor: 'var(--kn-border)' };
  const inputStyle = { background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' };
  const btnClass = 'rounded-lg border px-3 py-1.5 text-xs disabled:opacity-40';

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">
              {zh ? '轨迹球设置（DYA）' : 'Trackball settings (DYA)'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
              {supported
                ? zh
                  ? '读取后按五大分类分别调整；所有写入都会从键盘回读核对。'
                  : 'Read settings to configure all 5 categories. Every save is read back from the keyboard for verification.'
                : zh
                  ? '当前设备或固件不支持此设置。'
                  : 'Trackball settings are unavailable for this device or firmware.'}
            </p>
          </div>
          <button
            disabled={!supported || anyBusy}
            onClick={() => void readAll()}
            className={btnClass}
            style={{ borderColor: 'var(--kn-border)' }}
          >
            {anyBusy ? (zh ? '读取中…' : 'Reading…') : zh ? '读取全部设置' : 'Read all settings'}
          </button>
        </div>
        {variant.startsWith('db-') &&
          devices &&
          new Set(devices.map((d) => d.source)).size < 2 && (
            <p role="status" className="text-xs" style={{ color: 'var(--kn-warning)' }}>
              {zh
                ? '仅检测到一侧传感器；请检查另一侧是否连接，然后重新读取。'
                : 'Only one side was detected. Check the other half and read again.'}
            </p>
          )}
      </section>

      {/* 1. Trackball speed (CPI per sensor) */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            {zh ? '1. 轨迹球速度' : '1. Trackball speed'}
          </h3>
          <button
            disabled={!supported || anyBusy}
            onClick={() => void runSensor(onRead)}
            className={btnClass}
            style={{ borderColor: 'var(--kn-border)' }}
          >
            {zh ? '读取传感器' : 'Read sensors'}
          </button>
        </div>
        {drafts.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
            {zh ? '点击上方「读取全部设置」或「读取传感器」加载 CPI。' : 'Click Read to load sensor CPI settings.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {drafts.map((device, index) => (
              <div
                key={`cpi:${device.source}:${device.id}`}
                className="rounded-xl border p-3.5 space-y-2.5"
                style={{ borderColor: 'var(--kn-border)' }}
              >
                <div className="text-xs font-medium">
                  {sideLabel(device.source)} · {device.id}
                </div>
                <label className="flex flex-col gap-1 text-xs">
                  CPI (200–3200)
                  <input
                    type="number"
                    min={200}
                    max={3200}
                    step={200}
                    disabled={sensorBusy}
                    value={device.cpi}
                    onChange={(e) => updateSensor(index, { cpi: Number(e.target.value) })}
                    className="rounded-lg border p-2"
                    style={inputStyle}
                  />
                </label>
                <button
                  disabled={sensorBusy || !devices || !sensorValid(device)}
                  onClick={() => devices && void runSensor(() => onSave(devices[index], device))}
                  className={btnClass}
                  style={{ borderColor: 'var(--kn-border)' }}
                >
                  {zh ? '保存此传感器' : 'Save this sensor'}
                </button>
              </div>
            ))}
          </div>
        )}
        {sensorError && (
          <p role="alert" className="text-xs text-red-500">
            {sensorError}
          </p>
        )}
      </section>

      {/* 2. Auto mouse layer */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            {zh ? '2. 自动鼠标层' : '2. Auto mouse layer'}
          </h3>
          <div className="flex gap-2">
            <button
              disabled={!supported || anyBusy}
              onClick={() => void runProc(onReadProcessors)}
              className={btnClass}
              style={{ borderColor: 'var(--kn-border)' }}
            >
              {zh ? '读取' : 'Read'}
            </button>
            <button
              disabled={!supported || procBusy || !procOriginal || !procValid}
              onClick={() =>
                procOriginal &&
                procDraft &&
                void runProc(() => onSaveProcessors(procOriginal, procDraft))
              }
              className={btnClass}
              style={{ borderColor: 'var(--kn-border)' }}
            >
              {procBusy ? (zh ? '处理中…' : 'Working…') : zh ? '保存' : 'Save'}
            </button>
          </div>
        </div>
        <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
          {zh
            ? '更换自动鼠标目标层前，请停止移动轨迹球并松开保持层的按键，直到当前自动层退出。'
            : 'Before changing the target layer, stop moving the ball and wait until the current auto layer deactivates.'}
        </p>
        {procDraft && (
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <label className="flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                disabled={procBusy}
                checked={procDraft.mouse.autoEnabled}
                onChange={(e) => updateMouse({ autoEnabled: e.target.checked })}
              />
              {zh ? '启用自动鼠标层' : 'Enable auto mouse layer'}
            </label>
            <label className="flex flex-col gap-1">
              {zh ? '目标层' : 'Target layer'}
              <select
                disabled={procBusy || !procDraft.mouse.autoEnabled}
                value={procDraft.mouse.autoLayer}
                onChange={(e) => updateMouse({ autoLayer: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={inputStyle}
              >
                {!layers.some((l) => l.id === procDraft.mouse.autoLayer) && (
                  <option value={procDraft.mouse.autoLayer}>
                    {zh ? '当前层不可用' : 'Current layer unavailable'} ({procDraft.mouse.autoLayer})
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
                disabled={procBusy || !procDraft.mouse.autoEnabled}
                value={procDraft.mouse.activationMs}
                onChange={(e) => updateMouse({ activationMs: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={inputStyle}
              />
            </label>
            <label className="flex flex-col gap-1">
              {zh ? '停用延时（毫秒）' : 'Deactivation delay (ms)'}
              <input
                type="number"
                min={0}
                max={60000}
                disabled={procBusy || !procDraft.mouse.autoEnabled}
                value={procDraft.mouse.deactivationMs}
                onChange={(e) => updateMouse({ deactivationMs: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={inputStyle}
              />
            </label>
          </div>
        )}
        {procError && (
          <p role="alert" className="text-xs text-red-500">
            {procError}
          </p>
        )}
      </section>

      {/* 3. Sniping */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            {zh ? '3. Sniping（精确模式）' : '3. Sniping'}
          </h3>
          <div className="flex gap-2">
            <button
              disabled={!modeEnabled || anyBusy}
              onClick={() => onReadTrackballMode && void runMode(onReadTrackballMode)}
              className={btnClass}
              style={{ borderColor: 'var(--kn-border)' }}
            >
              {zh ? '读取' : 'Read'}
            </button>
            <button
              disabled={!modeEnabled || modeBusy || !modeOriginal || !modeValid}
              onClick={() =>
                modeOriginal &&
                modeDraft &&
                onSaveTrackballMode &&
                void runMode(() => onSaveTrackballMode(modeOriginal, modeDraft))
              }
              className={btnClass}
              style={{ borderColor: 'var(--kn-border)' }}
            >
              {modeBusy ? (zh ? '处理中…' : 'Working…') : zh ? '保存' : 'Save'}
            </button>
          </div>
        </div>
        <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
          {zh
            ? 'Snip 速度独立于普通指针速度；不能与 Scroll 设为同一层。同时激活不同层时，较高层优先。'
            : 'Snip speed is independent of normal pointer speed and cannot share a layer with Scroll. Higher active layer order wins.'}
        </p>
        {!trackballModeReady && (
          <p role="status" className="text-xs" style={{ color: 'var(--kn-warning)' }}>
            {zh
              ? '在线修改 Snip 层和独立速度需要 DYA 固件 1.1.0 或更新版本。'
              : 'Runtime Snip layer and speed require DYA firmware 1.1.0 or later.'}
          </p>
        )}
        {modeDraft && (
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              {zh ? 'Snip 触发层' : 'Snip layer'}
              <select
                disabled={modeBusy}
                value={modeDraft.snipLayerId}
                onChange={(e) => updateMode({ snipLayerId: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={inputStyle}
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
              {zh ? 'Snip 速度分子（默认 1）' : 'Snip multiplier (default 1)'}
              <input
                type="number"
                min={1}
                max={1000}
                disabled={modeBusy}
                value={modeDraft.snipMult}
                onChange={(e) => updateMode({ snipMult: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={inputStyle}
              />
            </label>
            <label className="flex flex-col gap-1">
              {zh ? 'Snip 速度分母（默认 2）' : 'Snip divisor (default 2)'}
              <input
                type="number"
                min={1}
                max={1000}
                disabled={modeBusy}
                value={modeDraft.snipDiv}
                onChange={(e) => updateMode({ snipDiv: Number(e.target.value) })}
                className="rounded-lg border p-2 disabled:opacity-50"
                style={inputStyle}
              />
            </label>
            {layersOverlap && (
              <p role="alert" className="text-red-500 sm:col-span-3">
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

      {/* 4. Scroll */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <h3 className="text-sm font-semibold">
          {zh ? '4. Scroll（滚轮模式）' : '4. Scroll'}
        </h3>
        {!scrollReady && (
          <p role="status" className="text-xs" style={{ color: 'var(--kn-warning)' }}>
            {zh
              ? '滚轮设置需要 DYA 固件 1.0.1 或更新版本；触发层与前置速度需要 1.1.0 或更新版本。'
              : 'Output scroll speed requires DYA 1.0.1+. Scroll layer and pre-scaler require DYA 1.1.0+.'}
          </p>
        )}
        <div className="space-y-4 text-xs">
          {/* Mode layer + pre-scaler (keebnerd_tb, 1.1.0+) */}
          <div className="rounded-xl border p-3.5 space-y-3" style={{ borderColor: 'var(--kn-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {zh ? 'Scroll 触发层与前置速度（DYA 1.1.0+）' : 'Scroll layer & pre-scaler (DYA 1.1.0+)'}
              </span>
              <button
                disabled={!modeEnabled || modeBusy || !modeOriginal || !modeValid}
                onClick={() =>
                  modeOriginal &&
                  modeDraft &&
                  onSaveTrackballMode &&
                  void runMode(() => onSaveTrackballMode(modeOriginal, modeDraft))
                }
                className={btnClass}
                style={{ borderColor: 'var(--kn-border)' }}
              >
                {modeBusy ? (zh ? '处理中…' : 'Working…') : zh ? '保存层与前置速度' : 'Save layer & pre-scaler'}
              </button>
            </div>
            {modeDraft ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1">
                  {zh ? 'Scroll 触发层' : 'Scroll layer'}
                  <select
                    disabled={modeBusy}
                    value={modeDraft.scrollLayerId}
                    onChange={(e) => updateMode({ scrollLayerId: Number(e.target.value) })}
                    className="rounded-lg border p-2 disabled:opacity-50"
                    style={inputStyle}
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
                  {zh ? '前置速度分子（默认 1）' : 'Pre-scale multiplier (default 1)'}
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    disabled={modeBusy}
                    value={modeDraft.scrollMult}
                    onChange={(e) => updateMode({ scrollMult: Number(e.target.value) })}
                    className="rounded-lg border p-2 disabled:opacity-50"
                    style={inputStyle}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  {zh ? '前置速度分母（默认 2）' : 'Pre-scale divisor (default 2)'}
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    disabled={modeBusy}
                    value={modeDraft.scrollDiv}
                    onChange={(e) => updateMode({ scrollDiv: Number(e.target.value) })}
                    className="rounded-lg border p-2 disabled:opacity-50"
                    style={inputStyle}
                  />
                </label>
              </div>
            ) : (
              <p style={{ color: 'var(--kn-text-muted)' }}>
                {trackballModeReady
                  ? zh
                    ? '读取设置后可编辑。'
                    : 'Read settings to edit.'
                  : zh
                    ? '当前固件未启用 keebnerd_tb（固定第 5 层，前置 1/2 缩放）。'
                    : 'keebnerd_tb is not enabled on this firmware (fixed layer 5 at 1/2 scaling).'}
              </p>
            )}
          </div>

          {/* Output scroll runtime processor multiplier/divisor */}
          <div className="rounded-xl border p-3.5 space-y-3" style={{ borderColor: 'var(--kn-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {zh ? '滚轮输出处理器倍率' : 'Output scroll processor scale'}
              </span>
              <button
                disabled={!supported || procBusy || !procOriginal || !procValid}
                onClick={() =>
                  procOriginal &&
                  procDraft &&
                  void runProc(() => onSaveProcessors(procOriginal, procDraft))
                }
                className={btnClass}
                style={{ borderColor: 'var(--kn-border)' }}
              >
                {procBusy ? (zh ? '处理中…' : 'Working…') : zh ? '保存输出倍率' : 'Save output scale'}
              </button>
            </div>
            {procDraft ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  {zh ? '滚轮倍率分子' : 'Scroll multiplier'}
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    disabled={procBusy || !scrollReady}
                    value={procDraft.scroll.multiplier}
                    onChange={(e) => updateScroll({ multiplier: Number(e.target.value) })}
                    className="rounded-lg border p-2 disabled:opacity-50"
                    style={inputStyle}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  {zh ? '滚轮倍率分母' : 'Scroll divisor'}
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    disabled={procBusy || !scrollReady}
                    value={procDraft.scroll.divisor}
                    onChange={(e) => updateScroll({ divisor: Number(e.target.value) })}
                    className="rounded-lg border p-2 disabled:opacity-50"
                    style={inputStyle}
                  />
                </label>
                <p className="sm:col-span-2" style={{ color: 'var(--kn-text-muted)' }}>
                  {zh
                    ? '滚动速度 = 分子 ÷ 分母；分母越小，滚动越快。'
                    : 'Scroll speed = multiplier ÷ divisor. A smaller divisor scrolls faster.'}
                </p>
              </div>
            ) : (
              <p style={{ color: 'var(--kn-text-muted)' }}>
                {zh ? '读取设置后可编辑。' : 'Read settings to edit.'}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 5. Orientation */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <h3 className="text-sm font-semibold">
          {zh ? '5. 方向设置' : '5. Orientation'}
        </h3>
        {drafts.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
            {zh ? '读取传感器后可调整 X/Y 反转与轴交换。' : 'Read sensors to edit X/Y inversion and axis swap.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {drafts.map((device, index) => (
              <div
                key={`orient:${device.source}:${device.id}`}
                className="rounded-xl border p-3.5 space-y-3"
                style={{ borderColor: 'var(--kn-border)' }}
              >
                <div className="text-xs font-medium">
                  {sideLabel(device.source)} · {device.id}
                </div>
                <div className="flex flex-wrap gap-4">
                  {(
                    [
                      { key: 'invertX', label: zh ? '反转 X 轴' : 'Invert X' },
                      { key: 'invertY', label: zh ? '反转 Y 轴' : 'Invert Y' },
                      { key: 'swapXY', label: zh ? '交换 X/Y 轴' : 'Swap X/Y' },
                    ] as const
                  ).map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        disabled={sensorBusy}
                        checked={device[key]}
                        onChange={(e) => updateSensor(index, { [key]: e.target.checked })}
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <button
                  disabled={sensorBusy || !devices || !sensorValid(device)}
                  onClick={() => devices && void runSensor(() => onSave(devices[index], device))}
                  className={btnClass}
                  style={{ borderColor: 'var(--kn-border)' }}
                >
                  {zh ? '保存此传感器' : 'Save this sensor'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
