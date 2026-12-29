#!/usr/bin/env node
/**
 * Aggregate GitHub Releases from keyboards.config.json into apps/web-portal/public/manifest.json.
 * Pass --mirror to also mirror release binaries into apps/web-portal/public/firmware/ so
 * GitHub Pages serves firmware files same-origin without CORS issues.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
const configPath = path.join(rootDir, 'registry/keyboards.config.json');
const outPath = path.join(rootDir, 'apps/web-portal/public/manifest.json');
const mirrorRoot = path.join(rootDir, 'apps/web-portal/public/firmware');
const mirrorEnabled = process.argv.includes('--mirror');

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'keebforge-manifest-generator',
};
if (process.env.GITHUB_TOKEN) {
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

function classifyAsset(name, kbId) {
  const lower = name.toLowerCase();
  const format = lower.endsWith('.zip') ? 'nrf52-dfu-zip' : lower.endsWith('.uf2') ? 'uf2' : null;
  if (!format) return null;

  let role = 'single';
  if (lower.includes('settings_reset') || lower.includes('settings-reset')) role = 'settings_reset';
  else if (lower.includes('left')) role = 'left';
  else if (lower.includes('right')) role = 'right';
  else if (lower.includes('dongle')) role = 'dongle';

  // Shared multi-model repositories (e.g. zmk-config-keyball): filter model-specific artifacts cleanly
  if (role !== 'settings_reset' && kbId && kbId.startsWith('keyball')) {
    if (!lower.startsWith(`${kbId.toLowerCase()}_`)) {
      return null;
    }
  }

  let variant = 'all';
  if (role !== 'settings_reset') {
    const kbLayoutMatch = lower.match(/_(rb|lb|db|nb)_(?:left|right)_(oled|nv|niceview|nice_view)/);
    if (kbLayoutMatch) {
      const disp = kbLayoutMatch[2] === 'oled' ? 'oled' : 'nv';
      variant = `${kbLayoutMatch[1]}-${disp}`;
    } else if (lower.includes('niceview') || lower.includes('nice_view')) {
      variant = 'niceview';
    } else if (lower.includes('oled')) {
      variant = 'oled';
    }
  }

  return { format, role, variant };
}

function normalizeSemver(tag) {
  const m = tag.match(/v?(\d+\.\d+\.\d+)/);
  if (!m) return '0.0.0';
  const [maj, min, pat] = m[1].split('.').map((n) => Number.parseInt(n, 10));
  // Firmware Control HID encodes major/minor/patch as uint8 (0..255); reject calendar dates like 2026.12.28
  if (maj > 255 || min > 255 || pat > 255) return '0.0.0';
  return `${maj}.${min}.${pat}`;
}

async function fetchReleases(repo) {
  const url = `https://api.github.com/repos/${repo}/releases?per_page=30`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    console.warn(`[manifest] Failed to fetch releases for ${repo}: HTTP ${res.status}`);
    return [];
  }
  return res.json();
}

async function mirrorAsset(kbId, branchId, asset, expectedSha256) {
  const relDir = path.posix.join('firmware', kbId, branchId);
  const destDir = path.join(mirrorRoot, kbId, branchId);
  const destFile = path.join(destDir, asset.name);
  await fs.mkdir(destDir, { recursive: true });

  const downloadHeaders = {
    Accept: 'application/octet-stream',
    'User-Agent': 'keebforge-manifest-generator',
  };
  if (process.env.GITHUB_TOKEN) {
    downloadHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  // Prefer GitHub API asset endpoint when token is present; browser_download_url works publicly too
  const targetUrl = process.env.GITHUB_TOKEN && asset.url ? asset.url : asset.browser_download_url;
  const res = await fetch(targetUrl, { headers: downloadHeaders, redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${asset.name}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (expectedSha256) {
    const actual = crypto.createHash('sha256').update(buf).digest('hex');
    if (actual.toLowerCase() !== expectedSha256.toLowerCase()) {
      throw new Error(`SHA-256 mismatch for ${asset.name}: ${actual} !== ${expectedSha256}`);
    }
  }
  await fs.writeFile(destFile, buf);
  return `./${relDir}/${asset.name}`;
}

async function main() {
  const cfg = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const keyboards = {};

  if (mirrorEnabled) {
    await fs.rm(mirrorRoot, { recursive: true, force: true });
  }

  for (const kb of cfg.keyboards) {
    const releases = await fetchReleases(kb.repo);
    const branches = {};

    for (const [branchId, bCfg] of Object.entries(kb.branches)) {
      const prefix = (bCfg.releasePrefix || '').toLowerCase();
      const branchCandidates = releases.filter(
        (r) =>
          !r.draft &&
          (r.tag_name.toLowerCase().startsWith(prefix) ||
            r.tag_name.toLowerCase().includes(branchId.toLowerCase())),
      );
      const semverMatch = branchCandidates.find((r) => normalizeSemver(r.tag_name) !== '0.0.0');
      const matched = semverMatch || branchCandidates[0];

      const artifacts = [];
      if (matched) {
        for (const asset of matched.assets || []) {
          const meta = classifyAsset(asset.name, kb.id);
          if (!meta) continue;
          const sha256 = asset.digest?.startsWith('sha256:') ? asset.digest.slice(7) : null;

          let url = asset.browser_download_url;
          let fallbackUrl;
          if (mirrorEnabled) {
            try {
              const mirroredUrl = await mirrorAsset(kb.id, branchId, asset, sha256);
              fallbackUrl = asset.browser_download_url;
              url = mirroredUrl;
              console.log(`[manifest] Mirrored ${kb.id}/${branchId}/${asset.name}`);
            } catch (err) {
              console.warn(`[manifest] Mirror skipped for ${asset.name}: ${err.message}`);
            }
          }

          artifacts.push({
            name: asset.name,
            role: meta.role,
            variant: meta.variant,
            format: meta.format,
            size: asset.size,
            url,
            ...(fallbackUrl ? { fallbackUrl } : {}),
            sha256,
          });
        }
      }

      branches[branchId] = {
        id: branchId,
        gitBranch: bCfg.gitBranch,
        displayName: bCfg.displayName,
        editor: bCfg.editor,
        description: bCfg.description,
        latest: matched ? normalizeSemver(matched.tag_name) : '0.0.0',
        tagName: matched ? matched.tag_name : null,
        publishedAt: matched ? matched.published_at : null,
        releaseUrl: matched ? matched.html_url : `https://github.com/${kb.repo}/tree/${bCfg.gitBranch}`,
        artifacts,
      };
    }

    keyboards[kb.id] = {
      id: kb.id,
      displayName: kb.displayName,
      repo: kb.repo,
      mcu: kb.mcu,
      layoutType: kb.layoutType,
      productMatch: kb.productMatch || [],
      variants: kb.variants,
      branches,
    };
  }

  const manifest = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    corsProxyBaseUrl: process.env.CORS_PROXY_URL || cfg.corsProxyBaseUrl || '',
    keyboards,
  };

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`[manifest] Wrote ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
