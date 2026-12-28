import { useState } from 'react';
import { X } from 'lucide-react';
import type { EditorEndpoints } from '../types/keyboard';

interface SettingsModalProps {
  open: boolean;
  corsProxyBaseUrl: string;
  endpoints: EditorEndpoints;
  onClose: () => void;
  onSave: (nextProxy: string, nextEndpoints: EditorEndpoints) => void;
}

export function SettingsModal({
  open,
  corsProxyBaseUrl,
  endpoints,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [proxy, setProxy] = useState(corsProxyBaseUrl);
  const [ed, setEd] = useState<EditorEndpoints>(endpoints);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--kf-surface)',
          borderColor: 'var(--kf-border)',
          color: 'var(--kf-text)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--kf-border)' }}
        >
          <h2 className="text-sm font-semibold">GitHub 代理与编辑器源设置</h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1"
            style={{ color: 'var(--kf-text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-xs">
          <label className="block space-y-1">
            <span className="font-medium" style={{ color: 'var(--kf-text-muted)' }}>
              Cloudflare Worker CORS 代理地址（用于直拉 GitHub Releases 二进制）
            </span>
            <input
              type="url"
              value={proxy}
              onChange={(e) => setProxy(e.target.value)}
              placeholder="https://keebforge-cors-proxy.your-name.workers.dev"
              className="w-full rounded-lg border px-3 py-2 font-mono text-xs"
              style={{
                backgroundColor: 'var(--kf-surface-2)',
                borderColor: 'var(--kf-border)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium" style={{ color: 'var(--kf-text-muted)' }}>
              Vial 编辑器地址（默认同域 ./editors/vial/）
            </span>
            <input
              type="text"
              value={ed.vial}
              onChange={(e) => setEd({ ...ed, vial: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 font-mono text-xs"
              style={{
                backgroundColor: 'var(--kf-surface-2)',
                borderColor: 'var(--kf-border)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium" style={{ color: 'var(--kf-text-muted)' }}>
              ZMK Studio 编辑器地址（默认同域 ./editors/zmk-studio/）
            </span>
            <input
              type="text"
              value={ed['zmk-studio']}
              onChange={(e) => setEd({ ...ed, 'zmk-studio': e.target.value })}
              className="w-full rounded-lg border px-3 py-2 font-mono text-xs"
              style={{
                backgroundColor: 'var(--kf-surface-2)',
                borderColor: 'var(--kf-border)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium" style={{ color: 'var(--kf-text-muted)' }}>
              DYA Studio 编辑器地址（默认同域 ./editors/dya/）
            </span>
            <input
              type="text"
              value={ed.dya}
              onChange={(e) => setEd({ ...ed, dya: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 font-mono text-xs"
              style={{
                backgroundColor: 'var(--kf-surface-2)',
                borderColor: 'var(--kf-border)',
              }}
            />
          </label>
        </div>

        <div
          className="flex justify-end gap-2 border-t px-5 py-3"
          style={{ borderColor: 'var(--kf-border)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs"
            style={{
              backgroundColor: 'var(--kf-surface-2)',
              borderColor: 'var(--kf-border)',
            }}
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(proxy.trim(), ed);
              onClose();
            }}
            className="cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium text-white"
            style={{ backgroundColor: 'var(--kf-accent)' }}
          >
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
}
