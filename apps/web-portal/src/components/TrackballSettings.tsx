import { useState } from 'react';
import { useI18n } from '../i18n';

type Props = {
  supported: boolean;
  onRead: () => Promise<number>;
  onWrite: (value: number) => Promise<number>;
};

export function TrackballSettings({ supported, onRead, onWrite }: Props) {
  const { locale } = useI18n();
  const zh = locale === 'zh';
  const [value, setValue] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function execute(action: () => Promise<number>) {
    setBusy(true);
    setMessage('');
    try {
      setValue(await action());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  function field(shift: number, mask: number, n: number) {
    setValue((current) =>
      current === null ? null : ((current & ~(mask << shift)) | (n << shift)) >>> 0,
    );
  }

  const disabled = !supported || busy || value === null;
  const select = (label: string, shift: number, mask: number, items: string[]) => (
    <label className="flex flex-col gap-1 text-xs">
      <span>{label}</span>
      <select
        disabled={disabled}
        value={value === null ? 0 : (value >>> shift) & mask}
        onChange={(e) => field(shift, mask, Number(e.target.value))}
        className="rounded-lg border p-2 disabled:opacity-50"
        style={{ background: 'var(--kn-surface-2)', borderColor: 'var(--kn-border)' }}
      >
        {items.map((item, index) => (
          <option key={index} value={index}>
            {item}
          </option>
        ))}
      </select>
    </label>
  );
  const layerOptions = [
    zh ? '固件默认' : 'Firmware default',
    zh ? '关闭' : 'Off',
    ...Array.from({ length: 14 }, (_, i) => `${zh ? '层' : 'Layer'} ${i + 1}`),
  ];

  const cardStyle = { background: 'var(--kn-surface)', borderColor: 'var(--kn-border)' };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">
              {zh ? '轨迹球设置（ZMK-Vial）' : 'Trackball settings (ZMK-Vial)'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--kn-text-muted)' }}>
              {supported
                ? zh
                  ? '读取设备当前设置后编辑。速度为固件默认值的倍率，保存后自动持久化。'
                  : 'Read current device settings before editing. Speed is a multiplier of the firmware default and persists on save.'
                : zh
                  ? '当前设备或固件不支持此设置。'
                  : 'Trackball settings are unavailable for this device or firmware.'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              disabled={!supported || busy}
              onClick={() => void execute(onRead)}
              className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40"
              style={{ borderColor: 'var(--kn-border)' }}
            >
              {zh ? '读取设置' : 'Read settings'}
            </button>
            <button
              disabled={disabled}
              onClick={() => value !== null && void execute(() => onWrite(value & 0xffffff))}
              className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40"
              style={{ borderColor: 'var(--kn-border)' }}
            >
              {busy ? (zh ? '处理中…' : 'Working…') : zh ? '保存设置' : 'Save settings'}
            </button>
          </div>
        </div>
        {message && (
          <p role="alert" className="text-xs text-red-500">
            {message}
          </p>
        )}
      </section>

      {/* 1. Pointer speed */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <h3 className="text-sm font-semibold">
          {zh ? '1. 轨迹球速度' : '1. Trackball speed'}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {select(zh ? '指针速度倍率' : 'Pointer speed multiplier', 9, 7, [
            zh ? '默认' : 'Default',
            '50%',
            '75%',
            '125%',
            '150%',
            '200%',
            '250%',
            '300%',
          ])}
        </div>
      </section>

      {/* 2. Auto mouse layer */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <h3 className="text-sm font-semibold">
          {zh ? '2. 自动鼠标层' : '2. Auto mouse layer'}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {select(zh ? '自动鼠标层' : 'Auto mouse layer', 20, 15, layerOptions)}
          {select(zh ? '自动鼠标超时' : 'Auto mouse timeout', 3, 3, [
            zh ? '默认' : 'Default',
            zh ? '关闭' : 'Off',
            '300 ms',
            '1000 ms',
          ])}
        </div>
      </section>

      {/* 3. Sniping */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <h3 className="text-sm font-semibold">
          {zh ? '3. Sniping（精确模式）' : '3. Sniping'}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {select(zh ? '精确模式层' : 'Sniping layer', 12, 15, layerOptions)}
          {select(zh ? '精确模式速度' : 'Sniping speed', 7, 3, [
            zh ? '默认' : 'Default',
            '12.5%',
            '37.5%',
            '50%',
          ])}
        </div>
      </section>

      {/* 4. Scroll */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <h3 className="text-sm font-semibold">
          {zh ? '4. Scroll（滚轮模式）' : '4. Scroll'}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {select(zh ? '滚轮层' : 'Scroll layer', 16, 15, layerOptions)}
          {select(zh ? '滚轮速度' : 'Scroll speed', 5, 3, [
            zh ? '默认' : 'Default',
            '÷32',
            '÷8',
            '÷4',
          ])}
        </div>
      </section>

      {/* 5. Orientation */}
      <section className="rounded-2xl border p-5 space-y-3" style={cardStyle}>
        <h3 className="text-sm font-semibold">
          {zh ? '5. 方向设置' : '5. Orientation'}
        </h3>
        <div className="flex flex-wrap gap-6 pt-1">
          {[
            { bit: 2, label: zh ? '反转 X 轴' : 'Invert X' },
            { bit: 1, label: zh ? '反转 Y 轴' : 'Invert Y' },
            { bit: 0, label: zh ? '交换 X/Y 轴' : 'Swap X/Y' },
          ].map(({ bit, label }) => (
            <label key={bit} className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                disabled={disabled}
                checked={value !== null && Boolean(value & (1 << bit))}
                onChange={(e) => field(bit, 1, Number(e.target.checked))}
              />
              {label}
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
