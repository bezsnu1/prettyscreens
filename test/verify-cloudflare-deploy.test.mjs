import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import {
  CORE_HTML_ROUTES,
  extractHtmlDiagnostics,
  parseCliArgs,
  validateHeadersConfig,
  verifyDeployment,
} from '../scripts/verify-cloudflare-deploy.mjs';

const VALID_SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), microphone=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Origin-Agent-Cluster': '?1',
  'Content-Security-Policy': "default-src 'self'; object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
  'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
};

function buildMockHtml(baseUrl, route) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>PrettyScreens ${route}</title>
  <meta name="description" content="Curated high-resolution 4K, AMOLED, ultrawide and triple-monitor wallpapers free for desktop and phone.">
  <link rel="canonical" href="${baseUrl}${route}">
  <link rel="stylesheet" href="/_astro/global.abc123.css">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage","url":"${baseUrl}${route}"}</script>
</head>
<body>
  <picture>
    <source type="image/avif" srcset="/wallpapers/sample/hero-900.avif 900w, /wallpapers/sample/hero-1200.avif 1200w">
    <source type="image/webp" srcset="/wallpapers/sample/hero-900.webp 900w, /wallpapers/sample/thumb.webp 600w">
    <img src="/wallpapers/sample/thumb.webp" alt="Sample wallpaper">
  </picture>
</body>
</html>`;
}

async function startMockServer(overrides = {}) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const p = url.pathname;
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    if (typeof overrides.handler === 'function') {
      const handled = overrides.handler(req, res, p, baseUrl);
      if (handled) return;
    }

    if (CORE_HTML_ROUTES.includes(p)) {
      const headers = {
        'Content-Type': 'text/html; charset=utf-8',
        ...VALID_SECURITY_HEADERS,
        ...(overrides.htmlHeaders || {}),
      };
      res.writeHead(200, headers);
      res.end(overrides.htmlBody ? overrides.htmlBody(baseUrl, p) : buildMockHtml(baseUrl, p));
      return;
    }

    if (p === '/robots.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      res.end('User-agent: *\nAllow: /\nSitemap: https://prettyscreens.com/sitemap-index.xml\n');
      return;
    }

    if (p === '/sitemap-index.xml') {
      res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      res.end('<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>');
      return;
    }

    if (p === '/ads.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' });
      res.end('# Authorized digital sellers will be published here once Google AdSense is enabled.\n');
      return;
    }

    if (p === '/llms.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      res.end('# PrettyScreens\nHigh-resolution wallpapers and free client-side tools.\n');
      return;
    }

    if (p === '/search-index.json') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
      res.end(JSON.stringify([{ slug: 'amoled-moonlit-black-desert-dunes', title: 'AMOLED Moonlit Black Desert Dunes' }]));
      return;
    }

    if (p.startsWith('/_astro/')) {
      res.writeHead(200, {
        'Content-Type': 'text/css; charset=utf-8',
        'Cache-Control': overrides.astroCache ?? 'public, max-age=31536000, immutable',
      });
      res.end('body{}');
      return;
    }

    if (p.endsWith('.webp') || p.endsWith('.avif')) {
      res.writeHead(200, {
        'Content-Type': p.endsWith('.avif') ? 'image/avif' : 'image/webp',
        'Cache-Control': overrides.mediaCache ?? 'public, max-age=31536000, immutable',
        'Cross-Origin-Resource-Policy': overrides.mediaCorp ?? 'cross-origin',
      });
      res.end('');
      return;
    }

    if (p === '/api/hit') {
      if (req.method !== 'POST') {
        res.writeHead(405, { Allow: 'POST', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end();
        return;
      }
      const origin = req.headers.origin;
      if (!origin || origin !== baseUrl) {
        res.writeHead(403, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        res.end();
        return;
      }
      res.writeHead(204, { 'Cache-Control': 'no-store' });
      res.end();
      return;
    }

    if (p.startsWith('/api/')) {
      res.writeHead(404, { 'Cache-Control': 'no-store' });
      res.end();
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><title>Not Found</title>');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('parseCliArgs parses --url, --timeout, --json, and --skip-api safely', () => {
  const opts = parseCliArgs(['--url', 'https://prettyscreens.com/', '--timeout', '5000', '--json', '--skip-api']);
  assert.equal(opts.url, 'https://prettyscreens.com');
  assert.equal(opts.timeoutMs, 5000);
  assert.equal(opts.json, true);
  assert.equal(opts.skipApi, true);

  const fallback = parseCliArgs(['--timeout=invalid']);
  assert.equal(fallback.timeoutMs, 10_000);
});

test('extractHtmlDiagnostics parses canonical, description, JSON-LD, and asset URLs', () => {
  const html = buildMockHtml('https://prettyscreens.com', '/');
  const diag = extractHtmlDiagnostics(html);
  assert.equal(diag.canonical, 'https://prettyscreens.com/');
  assert.ok(diag.description.length <= 160);
  assert.equal(diag.jsonLdCount, 1);
  assert.deepEqual(diag.jsonLdErrors, []);
  assert.equal(diag.astroCss, '/_astro/global.abc123.css');
  assert.equal(diag.webpAsset, '/wallpapers/sample/hero-900.webp');
  assert.equal(diag.avifAsset, '/wallpapers/sample/hero-900.avif');
});

test('verifyDeployment passes 100% against compliant Cloudflare Workers mock server', async () => {
  const mock = await startMockServer();
  try {
    const report = await verifyDeployment({ baseUrl: mock.baseUrl, timeoutMs: 3000 });
    assert.equal(report.ok, true, `Expected full pass, got failures: ${JSON.stringify(report.checks.filter((c) => !c.ok))}`);
    assert.equal(report.failed, 0);
    assert.ok(report.total >= 30, `Expected >=30 checks, got ${report.total}`);
  } finally {
    await mock.close();
  }
});

test('verifyDeployment catches missing security headers, non-immutable WebP/AVIF cache, and broken JSON-LD', async () => {
  const mock = await startMockServer({
    htmlHeaders: { 'X-Frame-Options': '', 'Strict-Transport-Security': 'max-age=60' },
    mediaCache: 'public, max-age=300',
    mediaCorp: 'same-origin',
    htmlBody: (baseUrl, route) =>
      route === '/license/'
        ? `<!doctype html><meta name="description" content="${'x'.repeat(175)}"><link rel="canonical" href="${baseUrl}${route}"><script type="application/ld+json">{bad json</script>`
        : buildMockHtml(baseUrl, route),
  });
  try {
    const report = await verifyDeployment({ baseUrl: mock.baseUrl, timeoutMs: 3000 });
    assert.equal(report.ok, false);
    const failedNames = report.checks.filter((c) => !c.ok).map((c) => c.name);
    assert.ok(failedNames.includes('HSTS (>=1 year)'), 'should flag weak HSTS');
    assert.ok(failedNames.includes('X-Frame-Options: DENY'), 'should flag missing X-Frame-Options');
    assert.ok(failedNames.includes('Immutable WebP asset'), 'should flag non-immutable WebP cache');
    assert.ok(failedNames.includes('Immutable AVIF asset'), 'should flag non-immutable AVIF cache');
    assert.ok(failedNames.includes('/license/'), 'should flag >160 desc and invalid JSON-LD');
  } finally {
    await mock.close();
  }
});

test('verifyDeployment catches Worker /api/hit regressions and supports --skip-api mode', async () => {
  const mock = await startMockServer({
    handler: (_req, res, p) => {
      if (p === '/api/hit') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('oops');
        return true;
      }
      return false;
    },
  });
  try {
    const strictReport = await verifyDeployment({ baseUrl: mock.baseUrl, timeoutMs: 3000 });
    assert.equal(strictReport.ok, false);
    assert.ok(strictReport.checks.some((c) => c.group === 'worker' && !c.ok));

    const previewReport = await verifyDeployment({ baseUrl: mock.baseUrl, timeoutMs: 3000, skipApi: true });
    assert.equal(previewReport.ok, true);
    assert.equal(previewReport.checks.filter((c) => c.group === 'worker').length, 0);
  } finally {
    await mock.close();
  }
});

test('public/_headers satisfies all immutable media cache and security hardening directives', () => {
  const content = fs.readFileSync(path.resolve(process.cwd(), 'public/_headers'), 'utf8');
  const res = validateHeadersConfig(content);
  assert.equal(res.ok, true, res.issues.join('\n'));
});
