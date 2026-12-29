import { useState } from 'react';
import { useI18n } from '../i18n';
import type { DyaTrackball } from '../services/protocol/DyaTrackballRpc';

type Props = {
  supported: boolean;
  variant: string;
  onRead: () => Promise<DyaTrackball[]>;
  onSave: (before: DyaTrackball, after: DyaTrackball) => Promise<DyaTrackball[]>;
};

export function DyaTrackballSettings({ supported, variant, onRead, onSave }: Props) {
  const { locale } = useI18n();
  const zh = locale === 'zh';
  const [devices, setDevices] = useState<DyaTrackball[] | null>(null);
  const [drafts, setDrafts] = useState<DyaTrackball[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const apply = (items: DyaTrackball[]) => { setDevices(items); setDrafts(items.map((item) => ({ ...item }))); };
  const run = async (action: () => Promise<DyaTrackball[]>) => {
    setBusy(true); setMessage('');
    try { apply(await action()); }
    catch (error) { setDevices(null); setDrafts([]); setMessage(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  };
  const update = (index: number, change: Partial<DyaTrackball>) => setDrafts((all) => all.map((d, i) => i === index ? { ...d, ...change } : d));
  return (
    <section className="rounded-2xl border p-5 space-y-4" style={{ background: 'var(--kn-surface)', borderColor: 'var(--kn-border)' }}>
      <h2 className="text-sm font-semibold">{zh ? '轨迹球设置' : 'Trackball settings'}</h2>
      <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
        {supported ? (zh ? '读取后可分别设置每个传感器。保存后将从键盘重新读取并核对。' : 'Read settings to configure each sensor. Saved values are read back for verification.')
          : (zh ? '当前设备或固件不支持此设置。' : 'Trackball settings are unavailable for this device or firmware.')}
      </p>
      <button disabled={!supported || busy} onClick={() => void run(onRead)} className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40" style={{ borderColor: 'var(--kn-border)' }}>{zh ? '读取设置' : 'Read settings'}</button>
      {variant.startsWith('db-') && devices && new Set(devices.map((d) => d.source)).size < 2 && (
        <p role="status" className="text-xs" style={{ color: 'var(--kn-warning)' }}>{zh ? '仅检测到一侧传感器；请检查另一侧是否连接，然后重新读取。' : 'Only one side was detected. Check the other half and read again.'}</p>
      )}
      {drafts.map((device, index) => {
        const side = device.source === 0 ? (variant.startsWith('lb-') ? (zh ? '左手主控' : 'Left central') : (zh ? '右手主控' : 'Right central')) : (zh ? '副手' : 'Peripheral');
        return <div key={`${device.source}:${device.id}`} className="rounded-xl border p-4 space-y-3" style={{ borderColor: 'var(--kn-border)' }}>
          <h3 className="text-xs font-semibold">{side} · {device.id}</h3>
          <label className="flex flex-col gap-1 text-xs">CPI (200–3200)
            <input type="number" min={200} max={3200} step={200} disabled={busy} value={device.cpi}
              onChange={(e) => update(index, { cpi: Number(e.target.value) })} className="rounded-lg border p-2" style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }} />
          </label>
          <div className="flex flex-wrap gap-4">
            {([{ key: 'invertX', label: zh ? '反转 X 轴' : 'Invert X' }, { key: 'invertY', label: zh ? '反转 Y 轴' : 'Invert Y' }, { key: 'swapXY', label: zh ? '交换 X/Y 轴' : 'Swap X/Y' }] as const).map(({ key, label }) =>
              <label key={key} className="flex items-center gap-2 text-xs"><input type="checkbox" disabled={busy} checked={device[key]} onChange={(e) => update(index, { [key]: e.target.checked })} />{label}</label>)}
          </div>
          <button disabled={busy || !devices || device.cpi < 200 || device.cpi > 3200 || device.cpi % 200 !== 0}
            onClick={() => devices && void run(() => onSave(devices[index], device))}
            className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40" style={{ borderColor: 'var(--kn-border)' }}>{zh ? '保存此传感器' : 'Save this sensor'}</button>
        </div>;
      })}
      {message && <p role="alert" className="text-xs text-red-500">{message}</p>}
    </section>
  );
}
