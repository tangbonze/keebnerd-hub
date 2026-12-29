import { describe, expect, it, vi } from 'vitest';
import {
  FirmwareService,
  compareSemver,
  isValidFirmwareSemver,
  resolveProxiedUrl,
  sha256Hex,
} from './FirmwareService';
import type { BranchManifestEntry, ConnectedKeyboard, FirmwareArtifact, FirmwareManifest } from '../../types/keyboard';

describe('FirmwareService', () => {
  it('compares SemVer strings accurately', () => {
    expect(compareSemver('1.2.0', '1.1.9')).toBe(1);
    expect(compareSemver('v1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '2.0.0')).toBe(-1);
  });

  it('routes cross-origin GitHub Release URLs through CORS proxy when configured', () => {
    const url = 'https://github.com/tangbonze/zmk-config-sofle/releases/download/v1.0.0/sofle.zip';
    expect(resolveProxiedUrl(url, 'https://proxy.example.workers.dev')).toBe(
      `https://proxy.example.workers.dev?url=${encodeURIComponent(url)}`,
    );

    const rawUrl = 'https://raw.githubusercontent.com/tangbonze/zmk-config-sofle/main/README.md';
    expect(resolveProxiedUrl(rawUrl, 'https://proxy.example.workers.dev')).toBe(rawUrl);
  });

  it('selects matching split role, variant, and preferred format', () => {
    const svc = new FirmwareService();
    const branch: BranchManifestEntry = {
      id: 'dya',
      gitBranch: 'DYA',
      displayName: 'DYA Studio',
      editor: 'dya',
      description: '',
      latest: '1.0.0',
      tagName: 'dya-v1.0.0',
      publishedAt: null,
      releaseUrl: '',
      artifacts: [
        {
          name: 'sofle_left_oled.uf2',
          role: 'left',
          variant: 'oled',
          format: 'uf2',
          size: 100,
          url: 'https://example.com/left.uf2',
          sha256: null,
        },
        {
          name: 'sofle_left_oled.zip',
          role: 'left',
          variant: 'oled',
          format: 'nrf52-dfu-zip',
          size: 80,
          url: 'https://example.com/left.zip',
          sha256: null,
        },
        {
          name: 'settings_reset.uf2',
          role: 'settings_reset',
          variant: 'all',
          format: 'uf2',
          size: 50,
          url: 'https://example.com/reset.uf2',
          sha256: null,
        },
      ],
    };

    expect(svc.selectArtifact(branch, 'left', 'oled', 'nrf52-dfu-zip')?.name).toBe(
      'sofle_left_oled.zip',
    );
    expect(svc.selectArtifact(branch, 'left', 'oled', 'uf2')?.name).toBe('sofle_left_oled.uf2');
    expect(svc.selectArtifact(branch, 'settings_reset', 'niceview', 'nrf52-dfu-zip')?.name).toBe(
      'settings_reset.uf2',
    );
  });

  it('verifies downloaded firmware SHA-256 digest', async () => {
    const payload = new TextEncoder().encode('sofle-firmware-bytes').buffer;
    const expectedHash = await sha256Hex(payload);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(payload, { status: 200 })),
    );

    const svc = new FirmwareService();
    const okArtifact: FirmwareArtifact = {
      name: 'sofle.zip',
      role: 'left',
      variant: 'oled',
      format: 'nrf52-dfu-zip',
      size: payload.byteLength,
      url: 'https://github.com/tangbonze/zmk-config-sofle/releases/download/v1/sofle.zip',
      sha256: expectedHash,
    };

    const buf = await svc.downloadAndVerify(okArtifact);
    expect(buf.byteLength).toBe(payload.byteLength);

    await expect(
      svc.downloadAndVerify({ ...okArtifact, sha256: '0000deadbeef' }),
    ).rejects.toThrow(/SHA-256/);

    vi.unstubAllGlobals();
  });

  it('falls back to fallbackUrl when primary same-origin url is unavailable', async () => {
    const payload = new TextEncoder().encode('mirrored-or-fallback').buffer;
    const expectedHash = await sha256Hex(payload);

    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.startsWith('./firmware/')) {
        return new Response('Not Found', { status: 404 });
      }
      return new Response(payload, { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const svc = new FirmwareService();
    const buf = await svc.downloadAndVerify({
      name: 'sofle.uf2',
      role: 'right',
      variant: 'oled',
      format: 'uf2',
      size: payload.byteLength,
      url: './firmware/sofle/zmk-vial/sofle.uf2',
      fallbackUrl: 'https://raw.githubusercontent.com/tangbonze/zmk-config-sofle/main/sofle.uf2',
      sha256: expectedHash,
    });

    expect(buf.byteLength).toBe(payload.byteLength);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `./firmware/sofle/zmk-vial/sofle.uf2?sha=${expectedHash.slice(0, 12)}`,
    );
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit | undefined)?.cache).toBe('no-cache');
    vi.unstubAllGlobals();
  });

  it('triggers update indicator only when control-hid SemVer is strictly older than release latest', () => {
    const svc = new FirmwareService();
    const manifest: FirmwareManifest = {
      schemaVersion: 1,
      generatedAt: '2026-12-28T00:00:00Z',
      corsProxyBaseUrl: '',
      keyboards: {
        sofle: {
          id: 'sofle',
          displayName: 'Sofle',
          repo: 'tangbonze/zmk-config-sofle',
          mcu: 'nrf52840',
          layoutType: 'split',
          productMatch: ['Sofle'],
          variants: [],
          branches: {
            'zmk-vial': {
              id: 'zmk-vial',
              gitBranch: 'zmk-vial',
              displayName: 'ZMK-Vial',
              editor: 'vial',
              description: '',
              latest: '1.1.0',
              tagName: 'zmk-vial-v1.1.0',
              publishedAt: null,
              releaseUrl: '',
              artifacts: [],
            },
          },
        },
      },
    };

    const baseKb: ConnectedKeyboard = {
      id: 'k1',
      model: 'sofle',
      variant: 'oled',
      branch: 'zmk-vial',
      version: '1.1.0',
      splitRole: 'left_central',
      bootloaderCaps: { serialDfu: true, uf2: true },
      productName: 'Sofle',
      vendorId: 0x1d50,
      productId: 0x615e,
      identifiedBy: 'control-hid',
      supportsSoftwareDfu: true,
    };

    expect(isValidFirmwareSemver('2026.12.28')).toBe(false);
    expect(isValidFirmwareSemver('1.1.0')).toBe(true);

    // Same version -> no update dot
    expect(svc.checkUpdate(baseKb, manifest).hasUpdate).toBe(false);
    // Older firmware -> update dot shown
    expect(svc.checkUpdate({ ...baseKb, version: '1.0.0' }, manifest).hasUpdate).toBe(true);
    // Heuristic fallback without 0xFF69 version -> no false update dot
    expect(
      svc.checkUpdate({ ...baseKb, version: '0.0.0', identifiedBy: 'heuristic' }, manifest)
        .hasUpdate,
    ).toBe(false);
    // Disconnected -> no update dot
    expect(svc.checkUpdate(null, manifest).hasUpdate).toBe(false);
  });

  it('selects exact Keyball variant and half artifacts cleanly', () => {
    const svc = new FirmwareService();
    const branch = {
      id: 'dya',
      gitBranch: 'DYA',
      displayName: 'DYA Studio',
      editor: 'dya' as const,
      description: '',
      latest: '1.0.0',
      tagName: 'dya-1.0.0',
      publishedAt: null,
      releaseUrl: '',
      artifacts: [
        { name: 'keyball39_rb_left_oled.uf2', role: 'left' as const, variant: 'rb-oled', format: 'uf2' as const, size: 1, url: './a.uf2', sha256: null },
        { name: 'keyball39_rb_right_oled.uf2', role: 'right' as const, variant: 'rb-oled', format: 'uf2' as const, size: 1, url: './b.uf2', sha256: null },
        { name: 'keyball39_lb_left_nv.uf2', role: 'left' as const, variant: 'lb-nv', format: 'uf2' as const, size: 1, url: './c.uf2', sha256: null },
        { name: 'keyball39_lb_right_nv.uf2', role: 'right' as const, variant: 'lb-nv', format: 'uf2' as const, size: 1, url: './d.uf2', sha256: null },
        { name: 'settings_reset.uf2', role: 'settings_reset' as const, variant: 'all', format: 'uf2' as const, size: 1, url: './r.uf2', sha256: null },
      ],
    };

    expect(svc.selectArtifact(branch, 'right', 'rb-oled', 'uf2')?.name).toBe('keyball39_rb_right_oled.uf2');
    expect(svc.selectArtifact(branch, 'left', 'lb-nv', 'uf2')?.name).toBe('keyball39_lb_left_nv.uf2');
    expect(svc.selectArtifact(branch, 'settings_reset', 'lb-nv', 'uf2')?.name).toBe('settings_reset.uf2');
    expect(svc.selectArtifact(branch, 'right', 'db-oled', 'uf2')).toBeNull();
  });
});
