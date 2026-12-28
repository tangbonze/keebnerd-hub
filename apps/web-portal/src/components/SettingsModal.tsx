import { useState } from 'react';
import { X } from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  corsProxyBaseUrl: string;
  onClose: () => void;
  onSave: (nextProxy: string) => void;
}

export function SettingsModal({
  open,
  corsProxyBaseUrl,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [proxy, setProxy] = useState(corsProxyBaseUrl);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--kn-surface)',
          borderColor: 'var(--kn-border)',
          color: 'var(--kn-text)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--kn-border-subtle)' }}
        >
          <h2 className="text-sm font-semibold">KeebNERD Hub 设置</h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1"
            style={{ color: 'var(--kn-text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-xs">
          <label className="block space-y-1.5">
            <span className="font-medium" style={{ color: 'var(--kn-text-muted)' }}>
              Cloudflare Worker CORS 代理地址（用于直拉 GitHub Releases 二进制）
            </span>
            <input
              type="url"
              value={proxy}
              onChange={(e) => setProxy(e.target.value)}
              placeholder="https://keebnerd-cors-proxy.your-name.workers.dev"
              className="w-full rounded-lg border px-3 py-2 font-mono text-xs"
              style={{
                backgroundColor: 'var(--kn-surface-2)',
                borderColor: 'var(--kn-border)',
              }}
            />
          </label>
        </div>

        <div
          className="flex justify-end gap-2 border-t px-5 py-3"
          style={{ borderColor: 'var(--kn-border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs"
            style={{
              backgroundColor: 'var(--kn-surface-2)',
              borderColor: 'var(--kn-border)',
            }}
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(proxy.trim());
              onClose();
            }}
            className="cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--kn-accent)',
              color: 'var(--kn-accent-fg)',
            }}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
