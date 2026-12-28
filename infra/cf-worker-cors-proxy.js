/**
 * Cloudflare Worker CORS & Edge Cache proxy for GitHub Releases firmware binaries.
 * Restricts upstream URLs strictly to whitelisted GitHub owners/hosts.
 */
const ALLOWED_OWNER_PREFIXES = [
  'https://github.com/tangbonze/',
  'https://api.github.com/repos/tangbonze/',
];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Range',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Type',
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: CORS_HEADERS });
    }

    const reqUrl = new URL(request.url);
    const target = reqUrl.searchParams.get('url');
    if (!target) {
      return new Response('Missing ?url= parameter', { status: 400, headers: CORS_HEADERS });
    }

    const allowedOwners = env?.ALLOWED_OWNERS
      ? env.ALLOWED_OWNERS.split(',').map((o) => `https://github.com/${o.trim()}/`)
      : ALLOWED_OWNER_PREFIXES;

    const isAllowed = allowedOwners.some((prefix) => target.startsWith(prefix))
      || target.startsWith('https://api.github.com/repos/tangbonze/');

    if (!isAllowed) {
      return new Response('Upstream URL not in whitelist', { status: 403, headers: CORS_HEADERS });
    }

    const upstreamHeaders = new Headers({
      'User-Agent': 'keebforge-cors-proxy',
    });
    if (env?.GITHUB_TOKEN && target.startsWith('https://api.github.com/')) {
      upstreamHeaders.set('Authorization', `Bearer ${env.GITHUB_TOKEN}`);
    }

    const upstream = await fetch(target, {
      method: request.method,
      headers: upstreamHeaders,
      redirect: 'follow',
      cf: { cacheEverything: true, cacheTtl: 300 },
    });

    const respHeaders = new Headers(upstream.headers);
    for (const [k, v] of Object.entries(CORS_HEADERS)) {
      respHeaders.set(k, v);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: respHeaders,
    });
  },
};
