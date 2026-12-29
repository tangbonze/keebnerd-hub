import type {
  BranchManifestEntry,
  ConnectedKeyboard,
  FirmwareArtifact,
  FirmwareManifest,
  KeyboardManifestEntry,
} from '../../types/keyboard';

export function isValidFirmwareSemver(v: string): boolean {
  const m = v.trim().match(/^v?(\d+)\.(\d+)\.(\d+)$/i);
  if (!m) return false;
  const nums = [Number(m[1]), Number(m[2]), Number(m[3])];
  return nums.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) && nums.some((n) => n > 0);
}

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .slice(0, 3)
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export function resolveProxiedUrl(rawUrl: string, corsProxyBaseUrl?: string): string {
  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
    return rawUrl;
  }

  if (typeof window !== 'undefined' && rawUrl.startsWith(window.location.origin)) {
    return rawUrl;
  }

  if (rawUrl.startsWith('https://raw.githubusercontent.com/')) {
    return rawUrl;
  }

  const proxy = (corsProxyBaseUrl || '').trim();
  if (!proxy) {
    return rawUrl;
  }

  const sep = proxy.includes('?') ? '&' : '?';
  return `${proxy}${sep}url=${encodeURIComponent(rawUrl)}`;
}

export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export class FirmwareService {
  private manifestUrl: string;

  constructor(manifestUrl = './manifest.json') {
    this.manifestUrl = manifestUrl;
  }

  async loadManifest(): Promise<FirmwareManifest> {
    const res = await fetch(this.manifestUrl, { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`无法加载固件清单 (${res.status})`);
    }
    return (await res.json()) as FirmwareManifest;
  }

  findKeyboard(manifest: FirmwareManifest, model: string): KeyboardManifestEntry | null {
    if (manifest.keyboards[model]) {
      return manifest.keyboards[model];
    }
    const lower = model.toLowerCase();
    return (
      Object.values(manifest.keyboards).find(
        (kb) =>
          kb.id.toLowerCase() === lower ||
          kb.productMatch.some((p) => lower.includes(p.toLowerCase())),
      ) ?? null
    );
  }

  checkUpdate(
    keyboard: ConnectedKeyboard | null,
    manifest: FirmwareManifest | null,
  ): { hasUpdate: boolean; currentVersion: string; latestVersion: string } {
    if (!keyboard || !manifest) {
      return { hasUpdate: false, currentVersion: '0.0.0', latestVersion: '0.0.0' };
    }
    const entry = this.findKeyboard(manifest, keyboard.model);
    const branchEntry = entry?.branches[keyboard.branch];
    const latest = branchEntry?.latest ?? '0.0.0';
    if (
      keyboard.identifiedBy !== 'control-hid' ||
      !isValidFirmwareSemver(keyboard.version) ||
      !isValidFirmwareSemver(latest)
    ) {
      return {
        hasUpdate: false,
        currentVersion: keyboard.version,
        latestVersion: latest,
      };
    }
    return {
      hasUpdate: compareSemver(latest, keyboard.version) > 0,
      currentVersion: keyboard.version,
      latestVersion: latest,
    };
  }

  selectArtifact(
    branch: BranchManifestEntry,
    role: FirmwareArtifact['role'],
    variant: string,
    preferredFormat: FirmwareArtifact['format'] = 'nrf52-dfu-zip',
  ): FirmwareArtifact | null {
    const candidates = branch.artifacts.filter(
      (a) => a.role === role && (a.variant === 'all' || a.variant === variant),
    );
    if (!candidates.length) return null;

    return (
      candidates.find((a) => a.format === preferredFormat) ??
      candidates.find((a) => a.format === 'uf2') ??
      candidates[0]
    );
  }

  private async fetchWithTimeout(
    url: string,
    timeoutMs = 25000,
    noCache = false,
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, {
        signal: controller.signal,
        ...(noCache ? { cache: 'no-cache' as const } : {}),
      });
    } finally {
      globalThis.clearTimeout(timer);
    }
  }

  private withCacheBustIfRelative(rawUrl: string, sha256: string | null): string {
    if (!sha256 || rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }
    const sep = rawUrl.includes('?') ? '&' : '?';
    return `${rawUrl}${sep}sha=${encodeURIComponent(sha256.slice(0, 12))}`;
  }

  async downloadAndVerify(
    artifact: FirmwareArtifact,
    corsProxyBaseUrl?: string,
  ): Promise<ArrayBuffer> {
    const candidates = [artifact.url, artifact.fallbackUrl].filter(
      (u): u is string => Boolean(u),
    );

    let lastError: unknown;
    let res: Response | null = null;
    for (const raw of candidates) {
      const isRelative = !raw.startsWith('http://') && !raw.startsWith('https://');
      const busted = this.withCacheBustIfRelative(raw, artifact.sha256);
      const resolved = resolveProxiedUrl(busted, corsProxyBaseUrl);
      try {
        const attempt = await this.fetchWithTimeout(resolved, 25000, isRelative);
        if (attempt.ok) {
          res = attempt;
          break;
        }
        lastError = new Error(`HTTP ${attempt.status}`);
      } catch (err) {
        lastError = err;
      }
    }

    if (!res) {
      const detail =
        lastError instanceof DOMException && lastError.name === 'AbortError'
          ? 'Request timed out (25s)'
          : lastError instanceof Error
            ? lastError.message
            : String(lastError ?? 'Network/CORS blocked');
      throw new Error(
        `Firmware download failed / 固件拉取失败 (${detail}). If fetching GitHub Releases directly, configure a CORS proxy in Settings or use a local .uf2/.zip file.`,
      );
    }

    const buffer = await res.arrayBuffer();
    if (artifact.sha256) {
      const actual = await sha256Hex(buffer);
      if (actual.toLowerCase() !== artifact.sha256.toLowerCase()) {
        throw new Error(
          `SHA-256 mismatch / 校验失败: expected ${artifact.sha256.slice(0, 12)}..., got ${actual.slice(0, 12)}...`,
        );
      }
    }

    return buffer;
  }
}
