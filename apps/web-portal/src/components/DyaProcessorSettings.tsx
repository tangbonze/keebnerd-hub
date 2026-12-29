import { useState } from 'react';
import { useI18n } from '../i18n';
import type { DyaPointingProcessors } from '../services/protocol/DyaProcessorRpc';
import type { UnifiedLayer } from '../services/protocol/types';

type Props = {
  supported: boolean;
  scrollReady: boolean;
  layers: UnifiedLayer[];
  onRead: () => Promise<DyaPointingProcessors>;
  onSave: (before: DyaPointingProcessors, after: DyaPointingProcessors) => Promise<DyaPointingProcessors>;
};

export function DyaProcessorSettings({ supported, scrollReady, layers, onRead, onSave }: Props) {
  const { locale } = useI18n();
  const zh = locale === 'zh';
  const [original, setOriginal] = useState<DyaPointingProcessors | null>(null);
  const [draft, setDraft] = useState<DyaPointingProcessors | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (action: () => Promise<DyaPointingProcessors>) => {
    setBusy(true); setError('');
    try { const result = await action(); setOriginal(result); setDraft({ mouse: { ...result.mouse }, scroll: { ...result.scroll } }); }
    catch (e) { setOriginal(null); setDraft(null); setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  const updateMouse = (change: Partial<DyaPointingProcessors['mouse']>) => setDraft((d) => d && ({ ...d, mouse: { ...d.mouse, ...change } }));
  const updateScroll = (change: Partial<DyaPointingProcessors['scroll']>) => setDraft((d) => d && ({ ...d, scroll: { ...d.scroll, ...change } }));
  const valid = draft && Number.isInteger(draft.scroll.multiplier) && draft.scroll.multiplier >= 1 && draft.scroll.multiplier <= 1000 &&
    Number.isInteger(draft.scroll.divisor) && draft.scroll.divisor >= 1 && draft.scroll.divisor <= 1000 &&
    Number.isInteger(draft.mouse.activationMs) && draft.mouse.activationMs >= 0 && draft.mouse.activationMs <= 60000 &&
    Number.isInteger(draft.mouse.deactivationMs) && draft.mouse.deactivationMs >= 0 && draft.mouse.deactivationMs <= 60000 &&
    (!draft.mouse.autoEnabled || layers.some((layer) => layer.id === draft.mouse.autoLayer));
  return <section className="rounded-2xl border p-5 space-y-4" style={{ background: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}>
    <h2 className="text-sm font-semibold">{zh ? '滚轮与自动鼠标层' : 'Scrolling and auto mouse layer'}</h2>
    <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>{zh ? '这些设置作用于主控的输入处理器，双球设备的两侧共用。' : 'These settings apply to the central input processors and are shared by both balls.'}</p>
    <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>{zh ? '滚轮速度在滚轮层激活时生效；默认键位可按住 SCROLL 层键并移动轨迹球。' : 'Scroll speed applies while the scroll layer is active; on the default keymap, hold the SCROLL layer key while moving the ball.'}</p>
    <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>{zh ? '更换自动鼠标目标层前，请停止移动轨迹球并松开保持层的按键，直到当前自动层退出。' : 'Before changing the auto mouse target layer, stop moving the ball and release any layer-hold key until the current auto layer deactivates.'}</p>
    {!scrollReady && <p role="status" className="text-xs" style={{ color: 'var(--kn-warning)' }}>{zh ? '滚轮设置需要 DYA 固件 1.0.1 或更新版本；自动鼠标层仍可使用。' : 'Scroll settings require DYA firmware 1.0.1 or later. Auto mouse remains available.'}</p>}
    <div className="flex gap-2">
      <button disabled={!supported || busy} onClick={() => void run(onRead)} className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40" style={{ borderColor: 'var(--kn-border)' }}>{zh ? '读取设置' : 'Read settings'}</button>
      <button disabled={!supported || busy || !original || !valid} onClick={() => original && draft && void run(() => onSave(original, draft))} className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40" style={{ borderColor: 'var(--kn-border)' }}>{busy ? (zh ? '处理中…' : 'Working…') : (zh ? '保存设置' : 'Save settings')}</button>
    </div>
    {draft && <div className="grid grid-cols-2 gap-3 text-xs">
      <label className="flex flex-col gap-1">{zh ? '滚轮倍率分子' : 'Scroll multiplier'}
        <input type="number" min={1} max={1000} disabled={busy || !scrollReady} value={draft.scroll.multiplier} onChange={(e) => updateScroll({ multiplier: Number(e.target.value) })} className="rounded-lg border p-2 disabled:opacity-50" style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }} /></label>
      <label className="flex flex-col gap-1">{zh ? '滚轮倍率分母' : 'Scroll divisor'}
        <input type="number" min={1} max={1000} disabled={busy || !scrollReady} value={draft.scroll.divisor} onChange={(e) => updateScroll({ divisor: Number(e.target.value) })} className="rounded-lg border p-2 disabled:opacity-50" style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }} /></label>
      <p className="col-span-2" style={{ color: 'var(--kn-text-muted)' }}>{zh ? '滚动速度 = 分子 ÷ 分母；分母越小，滚动越快。' : 'Scroll speed = multiplier ÷ divisor. A smaller divisor scrolls faster.'}</p>
      <label className="col-span-2 flex items-center gap-2"><input type="checkbox" disabled={busy} checked={draft.mouse.autoEnabled} onChange={(e) => updateMouse({ autoEnabled: e.target.checked })} />{zh ? '启用自动鼠标层' : 'Enable auto mouse layer'}</label>
      <label className="flex flex-col gap-1">{zh ? '目标层' : 'Target layer'}
        <select disabled={busy || !draft.mouse.autoEnabled} value={draft.mouse.autoLayer} onChange={(e) => updateMouse({ autoLayer: Number(e.target.value) })} className="rounded-lg border p-2 disabled:opacity-50" style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}>
          {!layers.some((l) => l.id === draft.mouse.autoLayer) && <option value={draft.mouse.autoLayer}>{zh ? '当前层不可用' : 'Current layer unavailable'} ({draft.mouse.autoLayer})</option>}
          {layers.map((layer) => <option key={layer.id} value={layer.id}>{layer.index}: {layer.name}</option>)}
        </select></label>
      <label className="flex flex-col gap-1">{zh ? '激活延时（毫秒）' : 'Activation delay (ms)'}
        <input type="number" min={0} max={60000} disabled={busy || !draft.mouse.autoEnabled} value={draft.mouse.activationMs} onChange={(e) => updateMouse({ activationMs: Number(e.target.value) })} className="rounded-lg border p-2 disabled:opacity-50" style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }} /></label>
      <label className="flex flex-col gap-1">{zh ? '停用延时（毫秒）' : 'Deactivation delay (ms)'}
        <input type="number" min={0} max={60000} disabled={busy || !draft.mouse.autoEnabled} value={draft.mouse.deactivationMs} onChange={(e) => updateMouse({ deactivationMs: Number(e.target.value) })} className="rounded-lg border p-2 disabled:opacity-50" style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }} /></label>
    </div>}
    {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
  </section>;
}
