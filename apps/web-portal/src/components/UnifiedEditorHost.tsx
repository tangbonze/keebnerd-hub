import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Layers, RefreshCw, ShieldAlert } from 'lucide-react';
import type { EditorEndpoints, EditorType, ThemeMode } from '../types/keyboard';

interface UnifiedEditorHostProps {
  activeEditor: EditorType;
  theme: ThemeMode;
  endpoints: EditorEndpoints;
  suspended: boolean;
}

const DEFAULT_FALLBACK_LINKS: Record<EditorType, { name: string; url: string; transport: string }> = {
  vial: {
    name: 'Vial+ Web (tangbonze/vial-web)',
    url: 'https://tangbonze.github.io/vial-web/',
    transport: 'WebHID / Web Bluetooth',
  },
  'zmk-studio': {
    name: 'ZMK Studio',
    url: 'https://zmk.studio/',
    transport: 'WebSerial (USB CDC-ACM)',
  },
  dya: {
    name: 'DYA Studio (cormoran/dya-studio)',
    url: 'https://studio.dya.cormoran.works/',
    transport: 'WebSerial / WebUSB / WebHID',
  },
};

export function UnifiedEditorHost({
  activeEditor,
  theme,
  endpoints,
  suspended,
}: UnifiedEditorHostProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [availability, setAvailability] = useState<Record<EditorType, 'checking' | 'ready' | 'missing'>>({
    vial: 'checking',
    'zmk-studio': 'checking',
    dya: 'checking',
  });

  const targetUrl = endpoints[activeEditor];
  const isLocalPath = targetUrl.startsWith('./') || targetUrl.startsWith('/');

  useEffect(() => {
    let cancelled = false;
    if (!isLocalPath) {
      setAvailability((prev) => ({ ...prev, [activeEditor]: 'ready' }));
      return;
    }

    setAvailability((prev) => ({ ...prev, [activeEditor]: 'checking' }));
    fetch(targetUrl, { method: 'HEAD' })
      .then((res) => {
        if (cancelled) return;
        const ok = res.ok && !res.headers.get('content-type')?.includes('text/plain');
        setAvailability((prev) => ({ ...prev, [activeEditor]: ok ? 'ready' : 'missing' }));
      })
      .catch(() => {
        if (!cancelled) {
          setAvailability((prev) => ({ ...prev, [activeEditor]: 'missing' }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeEditor, targetUrl, isLocalPath]);

  // Broadcast theme changes into same-origin bundled editors
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage({ type: 'keebforge:theme', theme }, window.location.origin);
    }
  }, [theme, activeEditor]);

  if (suspended) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <RefreshCw className="h-7 w-7 animate-spin" style={{ color: 'var(--kf-accent)' }} />
        <div className="text-sm font-medium">正在刷写固件，已临时释放改键工具硬件占用...</div>
        <p className="max-w-md text-xs" style={{ color: 'var(--kf-text-muted)' }}>
          刷机完成后将自动重新挂载对应分支的改键工作区。
        </p>
      </div>
    );
  }

  const state = availability[activeEditor];
  const fallback = DEFAULT_FALLBACK_LINKS[activeEditor];
  const iframeSrc = targetUrl.includes('?')
    ? `${targetUrl}&theme=${theme}`
    : `${targetUrl}?theme=${theme}`;

  if (state === 'checking') {
    return (
      <div className="flex flex-1 items-center justify-center text-xs" style={{ color: 'var(--kf-text-muted)' }}>
        正在加载 {fallback.name} 工作区...
      </div>
    );
  }

  if (state === 'missing') {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div
          className="w-full max-w-xl space-y-4 rounded-2xl border p-6"
          style={{
            backgroundColor: 'var(--kf-surface)',
            borderColor: 'var(--kf-border)',
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--kf-surface-2)', color: 'var(--kf-accent)' }}
            >
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">
                {fallback.name} 同源静态产物尚未本地构建
              </h3>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--kf-text-muted)' }}>
                部署到 GitHub Pages 时，Workflow 会自动拉取并注入统一视觉主题打包到{' '}
                <code>{targetUrl}</code>；本地开发时可运行{' '}
                <code>bash scripts/build-editors.sh</code>，或先通过新标签页 / 右上角设置切换外部地址。
              </p>
            </div>
          </div>

          <div
            className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--kf-surface-2)',
              borderColor: 'var(--kf-border)',
              color: 'var(--kf-text-muted)',
            }}
          >
            <ShieldAlert className="h-4 w-4 shrink-0" style={{ color: 'var(--kf-warning)' }} />
            <span>通信通道：{fallback.transport}</span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <a
              href={fallback.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--kf-accent)' }}
            >
              <span>打开 {fallback.name}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <iframe
      ref={iframeRef}
      key={`${activeEditor}:${targetUrl}`}
      src={iframeSrc}
      title={fallback.name}
      allow="cross-origin-isolated; hid *; serial *; usb *; bluetooth *"
      className="h-full w-full flex-1 border-0"
      onLoad={() => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'keebforge:theme', theme },
          window.location.origin,
        );
      }}
    />
  );
}
