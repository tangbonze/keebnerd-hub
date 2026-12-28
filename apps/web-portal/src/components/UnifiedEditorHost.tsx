import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Layers, RefreshCw } from 'lucide-react';
import type { EditorEndpoints, EditorType, ThemeMode } from '../types/keyboard';

interface UnifiedEditorHostProps {
  activeEditor: EditorType;
  theme: ThemeMode;
  accentHex: string;
  endpoints: EditorEndpoints;
  suspended: boolean;
}

const EDITOR_META: Record<EditorType, { name: string; url: string; transport: string }> = {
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
  accentHex,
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

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage(
        { type: 'keebnerd:theme', theme, accent: accentHex },
        window.location.origin,
      );
    }
  }, [theme, accentHex, activeEditor]);

  if (suspended) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <RefreshCw className="h-6 w-6 animate-spin" style={{ color: 'var(--kn-accent)' }} />
        <div className="text-sm font-medium">正在刷写固件，已暂时释放改键工具句柄...</div>
      </div>
    );
  }

  const state = availability[activeEditor];
  const meta = EDITOR_META[activeEditor];
  const sep = targetUrl.includes('?') ? '&' : '?';
  const iframeSrc = `${targetUrl}${sep}theme=${theme}&accent=${encodeURIComponent(accentHex)}`;

  if (state === 'checking') {
    return (
      <div className="flex flex-1 items-center justify-center text-xs" style={{ color: 'var(--kn-text-muted)' }}>
        正在加载 {meta.name}...
      </div>
    );
  }

  if (state === 'missing') {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div
          className="w-full max-w-md space-y-4 rounded-2xl border p-6"
          style={{
            backgroundColor: 'var(--kn-surface)',
            borderColor: 'var(--kn-border)',
            boxShadow: 'var(--kn-key-shadow)',
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--kn-surface-2)',
                borderColor: 'var(--kn-border)',
                color: 'var(--kn-accent)',
              }}
            >
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">{meta.name} 本地静态包未构建</h3>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--kn-text-muted)' }}>
                线上 GitHub Pages 版已自动打包内置；本地开发请运行{' '}
                <code>bash scripts/build-editors.sh</code>，或直接打开外部地址。
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs">
            <span style={{ color: 'var(--kn-text-quiet)' }}>{meta.transport}</span>
            <a
              href={meta.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium"
              style={{
                backgroundColor: 'var(--kn-accent)',
                color: 'var(--kn-accent-fg)',
              }}
            >
              <span>打开</span>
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
      title={meta.name}
      allow="cross-origin-isolated; hid *; serial *; usb *; bluetooth *"
      className="h-full w-full flex-1 border-0"
      onLoad={() => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'keebnerd:theme', theme, accent: accentHex },
          window.location.origin,
        );
      }}
    />
  );
}
