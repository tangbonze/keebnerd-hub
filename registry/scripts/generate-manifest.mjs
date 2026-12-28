#!/usr/bin/env node
/**
 * Aggregate GitHub Releases from keyboards.config.json into apps/web-portal/public/manifest.json.
 * Supports optional GITHUB_TOKEN to avoid unauthenticated rate limits in CI.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
const configPath = path.join(rootDir, 'registry/keyboards.config.json');
const outPath = path.join(rootDir, 'apps/web-portal/public/manifest.json');

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'keebforge-manifest-generator',
};
if (process.env.GITHUB_TOKEN) {
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

function classifyAsset(name) {
  const lower = name.toLowerCase();
  const format = lower.endsWith('.zip') ? 'nrf52-dfu-zip' : lower.endsWith('.uf2') ? 'uf2' : null;
  if (!format) return null;

  let role = 'single';
  if (lower.includes('settings_reset')) role = 'settings_reset';
  else if (lower.includes('left')) role = 'left';
  else if (lower.includes('right')) role = 'right';
  else if (lower.includes('dongle')) role = 'dongle';

  let variant = 'all';
  if (role !== 'settings_reset') {
    if (lower.includes('niceview') || lower.includes('nice_view')) variant = 'niceview';
    else if (lower.includes('oled')) variant = 'oled';
  }

  return { format, role, variant };
}

function normalizeSemver(tag) {
  const m = tag.match(/v?(\d+\.\d+\.\d+)/);
  return m ? m[1] : '0.0.0';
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

async function main() {
  const cfg = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const keyboards = {};

  for (const kb of cfg.keyboards) {
    const releases = await fetchReleases(kb.repo);
    const branches = {};

    for (const [branchId, bCfg] of Object.entries(kb.branches)) {
      const prefix = (bCfg.releasePrefix || '').toLowerCase();
      const matched = releases.find((r) => !r.draft && r.tag_name.toLowerCase().startsWith(prefix))
        || releases.find((r) => !r.draft && r.tag_name.toLowerCase().includes(branchId.toLowerCase()));

      const artifacts = [];
      if (matched) {
        for (const asset of matched.assets || []) {
          const meta = classifyAsset(asset.name);
          if (!meta) continue;
          artifacts.push({
            name: asset.name,
            role: meta.role,
            variant: meta.variant,
            format: meta.format,
            size: asset.size,
            url: asset.browser_download_url,
            sha256: asset.digest?.startsWith('sha256:') ? asset.digest.slice(7) : null,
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
