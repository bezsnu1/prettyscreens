#!/usr/bin/env node
/**
 * Post-deploy smoke, security-header, immutable-cache, SEO & Cloudflare Worker verifier
 * for prettyscreens.com (Cloudflare Workers + Static Assets + D1 /api/hit).
 *
 * Zero external dependencies. Safe against production (read-only + non-mutating 405/403 Worker probes).
 *
 * Usage:
 *   node scripts/verify-cloudflare-deploy.mjs --url https://prettyscreens.com
 *   node scripts/verify-cloudflare-deploy.mjs --url http://127.0.0.1:4321 --skip-api
 *   node scripts/verify-cloudflare-deploy.mjs --url https://prettyscreens.com --json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_BASE_URL = 'https://prettyscreens.com';
export const DEFAULT_TIMEOUT_MS = 10_000;

export const CORE_HTML_ROUTES = [
  '/',
  '/4k/',
  '/amoled/',
  '/ultrawide/',
  '/devices/triple-monitor/',
  '/packs/',
  '/guides/',
  '/license/',
  '/tools/',
  '/tools/multi-monitor-cropper/',
  '/tools/desk-rgb-theme-matcher/',
  '/tools/monitor-resolution-finder/',
  '/tools/print-dpi-checker/',
  '/tools/triple-monitor-splitter/',
  '/tools/amoled-black-checker/',
];

export const REQUIRED_SECURITY_HEADERS = [
  { name: 'strict-transport-security', pattern: /max-age=\d{7,}/i, label: 'HSTS (>=1 year)' },
  { name: 'x-content-type-options', pattern: /^nosniff$/i, label: 'X-Content-Type-Options: nosniff' },
  { name: 'x-frame-options', pattern: /^DENY$/i, label: 'X-Frame-Options: DENY' },
  { name: 'referrer-policy', pattern: /strict-origin-when-cross-origin/i, label: 'Referrer-Policy' },
  { name: 'permissions-policy', pattern: /camera=\(\)/i, label: 'Permissions-Policy' },
  { name: 'cross-origin-opener-policy', pattern: /^same-origin(?:-allow-popups)?$/i, label: 'COOP: same-origin-allow-popups' },
  { name: 'origin-agent-cluster', pattern: /^\?1$/i, label: 'Origin-Agent-Cluster: ?1' },
  { name: 'content-security-policy', pattern: /object-src\s+'none'[\s\S]*frame-ancestors\s+'none'/i, label: 'CSP object-src/frame-ancestors' },
];

export function parseCliArgs(argv = process.argv.slice(2)) {
  const opts = {
    url: DEFAULT_BASE_URL,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    json: false,
    skipApi: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--skip-api') {
      opts.skipApi = true;
    } else if (arg === '--url' && argv[i + 1]) {
      opts.url = argv[++i];
    } else if (arg.startsWith('--url=')) {
      opts.url = arg.slice(6);
    } else if (arg === '--timeout' && argv[i + 1]) {
      opts.timeoutMs = Number(argv[++i]);
    } else if (arg.startsWith('--timeout=')) {
      opts.timeoutMs = Number(arg.slice(10));
    }
  }
  opts.url = opts.url.replace(/\/+$/, '');
  if (!Number.isFinite(opts.timeoutMs) || opts.timeoutMs < 1000 || opts.timeoutMs > 60_000) {
    opts.timeoutMs = DEFAULT_TIMEOUT_MS;
  }
  return opts;
}

export function extractHtmlDiagnostics(html) {
  const canonicalMatch = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
  const descMatch = html.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
  const titleMatch = html.match(/<title>([^<]*)<\/title>/i);

  const jsonLdBlocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  let jsonLdCount = 0;
  const jsonLdErrors = [];
  for (const m of jsonLdBlocks) {
    jsonLdCount++;
    try {
      JSON.parse(m[1]);
    } catch (err) {
      jsonLdErrors.push(err instanceof Error ? err.message : String(err));
    }
  }

  const astroCss = html.match(/href=["'](\/_astro\/[^"']+\.css)["']/i)?.[1] ?? null;
  const webpAsset =
    html.match(/(?:src|srcset|href)=["'][^"']*?((?:\/|https?:\/\/[^"'\s,]+)\/wallpapers\/[^"'\s,]+\.webp)(?=[\s,"'])/i)?.[1]
    ?? html.match(/(?:src|srcset)=["'][^"']*?(\/[^"'\s,]+\.webp)(?=[\s,"'])/i)?.[1]
    ?? null;
  const avifAsset =
    html.match(/(?:src|srcset)=["'][^"']*?((?:\/|https?:\/\/[^"'\s,]+)\/wallpapers\/[^"'\s,]+\.avif)(?=[\s,"'])/i)?.[1]
    ?? html.match(/(?:src|srcset)=["'][^"']*?(\/[^"'\s,]+\.avif)(?=[\s,"'])/i)?.[1]
    ?? null;

  return {
    title: titleMatch?.[1]?.trim() ?? '',
    canonical: canonicalMatch?.[1] ?? null,
    description: descMatch?.[1] ?? null,
    jsonLdCount,
    jsonLdErrors,
    astroCss,
    webpAsset,
    avifAsset,
  };
}

export function validateHeadersConfig(content) {
  const issues = [];
  const requiredSnippets = [
    'Strict-Transport-Security: max-age=63072000; includeSubDomains; preload',
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Origin-Agent-Cluster: ?1',
    'Cross-Origin-Opener-Policy: same-origin-allow-popups',
    "object-src 'none'",
    "frame-ancestors 'none'",
    '/wallpapers/*',
    '/*.webp',
    '/*.avif',
    '/_astro/*',
    '/fonts/*',
    'Cache-Control: public, max-age=31536000, immutable',
    'Cross-Origin-Resource-Policy: cross-origin',
    '/ads.txt',
    '/pinterest-*.xml',
    'X-Robots-Tag: noindex',
  ];
  for (const snippet of requiredSnippets) {
    if (!content.includes(snippet)) {
      issues.push(`public/_headers missing required directive: ${snippet}`);
    }
  }
  return { ok: issues.length === 0, issues };
}

async function fetchWithTimeout(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal, redirect: 'follow' });
    return { res, ms: Date.now() - start };
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyDeployment({
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  skipApi = false,
  htmlRoutes = CORE_HTML_ROUTES,
} = {}) {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const checks = [];
  const record = (group, name, ok, detail, ms = 0) => {
    checks.push({ group, name, ok, detail, ms });
  };

  let homeAssets = { astroCss: null, webpAsset: null, avifAsset: null };

  // 1. Core HTML routes + Security headers on '/'
  for (const route of htmlRoutes) {
    const targetUrl = `${normalizedBase}${route}`;
    try {
      const { res, ms } = await fetchWithTimeout(fetchImpl, targetUrl, { method: 'GET' }, timeoutMs);
      const ct = res.headers.get('content-type') || '';
      const html = await res.text();
      const diag = extractHtmlDiagnostics(html);
      const problems = [];

      if (res.status !== 200) problems.push(`HTTP ${res.status}`);
      if (!ct.toLowerCase().includes('text/html')) problems.push(`unexpected content-type: ${ct || 'missing'}`);
      if (!diag.canonical) problems.push('missing canonical');
      if (!diag.description) problems.push('missing meta description');
      else if (diag.description.length > 160) problems.push(`meta description ${diag.description.length} > 160`);
      if (diag.jsonLdErrors.length > 0) problems.push(`invalid JSON-LD: ${diag.jsonLdErrors[0]}`);

      record('html', route, problems.length === 0, problems.length ? problems.join('; ') : `200 OK · ${diag.jsonLdCount} JSON-LD`, ms);

      if (route === '/') {
        homeAssets = { astroCss: diag.astroCss, webpAsset: diag.webpAsset, avifAsset: diag.avifAsset };
        for (const reqHeader of REQUIRED_SECURITY_HEADERS) {
          const val = res.headers.get(reqHeader.name) || '';
          const ok = reqHeader.pattern.test(val);
          record('security', reqHeader.label, ok, ok ? val.slice(0, 80) : `missing or invalid (${reqHeader.name}: "${val}")`, ms);
        }
        const cc = res.headers.get('cache-control') || '';
        const ccOk = /public/i.test(cc) && /max-age=\d+/i.test(cc);
        record('cache', 'HTML Cache-Control (/)', ccOk, cc || 'missing', ms);
      }
    } catch (err) {
      record('html', route, false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 2. Crawl, SEO & Feed endpoints
  const crawlTargets = [
    { path: '/robots.txt', mustMatch: /User-agent:/i, label: 'robots.txt' },
    { path: '/sitemap-index.xml', mustMatch: /<sitemapindex/i, label: 'sitemap-index.xml' },
    { path: '/ads.txt', mustMatch: /(google\.com|Authorized digital sellers)/i, label: 'ads.txt' },
    { path: '/llms.txt', mustMatch: /PrettyScreens/i, label: 'llms.txt' },
    { path: '/search-index.json', json: true, label: 'search-index.json' },
  ];

  for (const t of crawlTargets) {
    const targetUrl = `${normalizedBase}${t.path}`;
    try {
      const { res, ms } = await fetchWithTimeout(fetchImpl, targetUrl, { method: 'GET' }, timeoutMs);
      const body = await res.text();
      let ok = res.status === 200;
      let detail = `HTTP ${res.status}`;
      if (ok && t.json) {
        try {
          const parsed = JSON.parse(body);
          const count = Array.isArray(parsed) ? parsed.length : Object.keys(parsed || {}).length;
          ok = count > 0;
          detail = `200 OK · ${count} entries`;
        } catch (err) {
          ok = false;
          detail = `invalid JSON: ${err instanceof Error ? err.message : String(err)}`;
        }
      } else if (ok && t.mustMatch) {
        ok = t.mustMatch.test(body);
        detail = ok ? '200 OK · content verified' : '200 OK but expected marker missing';
      }
      record('crawl', t.label, ok, detail, ms);
    } catch (err) {
      record('crawl', t.label, false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 3. Immutable asset caching (/_astro/* CSS + WebP + AVIF discovered on '/')
  const assetChecks = [
    { kind: 'Immutable /_astro/* CSS', target: homeAssets.astroCss, requireCorp: false },
    { kind: 'Immutable WebP asset', target: homeAssets.webpAsset, requireCorp: true },
    { kind: 'Immutable AVIF asset', target: homeAssets.avifAsset, requireCorp: true },
  ];
  for (const a of assetChecks) {
    if (!a.target) {
      record('cache', a.kind, false, 'could not discover asset URL from "/" HTML');
      continue;
    }
    const resolved = a.target.startsWith('http') ? a.target : `${normalizedBase}${a.target}`;
    const isSameOrigin = resolved.startsWith(normalizedBase);
    try {
      const { res, ms } = await fetchWithTimeout(fetchImpl, resolved, { method: 'HEAD' }, timeoutMs);
      const cc = res.headers.get('cache-control') || '';
      const corp = res.headers.get('cross-origin-resource-policy') || '';
      const problems = [];
      if (res.status !== 200) problems.push(`HTTP ${res.status}`);
      if (!/max-age=31536000/i.test(cc) || !/immutable/i.test(cc)) {
        problems.push(`expected max-age=31536000, immutable (got "${cc}")`);
      }
      if (a.requireCorp && isSameOrigin && !/cross-origin/i.test(corp)) {
        problems.push(`expected CORP cross-origin (got "${corp}")`);
      }
      record('cache', a.kind, problems.length === 0, problems.length ? problems.join('; ') : `${cc}`, ms);
    } catch (err) {
      record('cache', a.kind, false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 4. Custom 404 edge behavior (must NOT be soft-200)
  try {
    const { res, ms } = await fetchWithTimeout(
      fetchImpl,
      `${normalizedBase}/__ps-nonexistent-deploy-probe__/`,
      { method: 'GET' },
      timeoutMs,
    );
    const ok = res.status === 404;
    record('edge', '404 Not Found handling', ok, `HTTP ${res.status}`, ms);
  } catch (err) {
    record('edge', '404 Not Found handling', false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
  }

  // 5. Cloudflare Worker /api/hit guardrails (read-only non-mutating probes)
  if (!skipApi) {
    try {
      const { res, ms } = await fetchWithTimeout(fetchImpl, `${normalizedBase}/api/hit`, { method: 'GET' }, timeoutMs);
      const allow = res.headers.get('allow') || '';
      const cc = res.headers.get('cache-control') || '';
      const ok = res.status === 405 && /POST/i.test(allow) && /no-store/i.test(cc);
      record('worker', 'GET /api/hit -> 405 Allow: POST', ok, `HTTP ${res.status} · Allow: ${allow} · Cache-Control: ${cc}`, ms);
    } catch (err) {
      record('worker', 'GET /api/hit -> 405 Allow: POST', false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
    }

    try {
      const { res, ms } = await fetchWithTimeout(
        fetchImpl,
        `${normalizedBase}/api/hit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'https://untrusted.example' },
          body: JSON.stringify({ slug: 'smoke-probe', event: 'download', variant: '4k' }),
        },
        timeoutMs,
      );
      const cc = res.headers.get('cache-control') || '';
      const ok = res.status === 403 && /no-store/i.test(cc);
      record('worker', 'POST /api/hit foreign Origin -> 403', ok, `HTTP ${res.status} · Cache-Control: ${cc}`, ms);
    } catch (err) {
      record('worker', 'POST /api/hit foreign Origin -> 403', false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
    }

    try {
      const { res, ms } = await fetchWithTimeout(fetchImpl, `${normalizedBase}/api/unknown-probe`, { method: 'GET' }, timeoutMs);
      const cc = res.headers.get('cache-control') || '';
      const ok = res.status === 404 && /no-store/i.test(cc);
      record('worker', 'GET /api/unknown -> 404 no-store', ok, `HTTP ${res.status} · Cache-Control: ${cc}`, ms);
    } catch (err) {
      record('worker', 'GET /api/unknown -> 404 no-store', false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const passed = checks.filter((c) => c.ok).length;
  const failed = checks.length - passed;
  return {
    ok: failed === 0,
    baseUrl: normalizedBase,
    total: checks.length,
    passed,
    failed,
    checks,
  };
}

async function main() {
  const opts = parseCliArgs();
  if (opts.help) {
    console.log(`Usage: node scripts/verify-cloudflare-deploy.mjs [options]
  --url <origin>    Target deployment origin (default: ${DEFAULT_BASE_URL})
  --timeout <ms>    Per-request timeout in ms (default: ${DEFAULT_TIMEOUT_MS})
  --skip-api        Skip Cloudflare Worker /api/hit checks (e.g. for local astro preview)
  --json            Print machine-readable JSON report`);
    process.exit(0);
  }

  // Also sanity-check local public/_headers when invoked inside repo root
  const headersPath = path.resolve(process.cwd(), 'public/_headers');
  const localHeadersCheck = fs.existsSync(headersPath)
    ? validateHeadersConfig(fs.readFileSync(headersPath, 'utf8'))
    : null;

  const report = await verifyDeployment({
    baseUrl: opts.url,
    timeoutMs: opts.timeoutMs,
    skipApi: opts.skipApi,
  });

  if (localHeadersCheck) {
    report.checks.push({
      group: 'config',
      name: 'public/_headers directives',
      ok: localHeadersCheck.ok,
      detail: localHeadersCheck.ok ? 'all required security & immutable cache rules present' : localHeadersCheck.issues.join('; '),
      ms: 0,
    });
    report.total++;
    if (localHeadersCheck.ok) report.passed++;
    else {
      report.failed++;
      report.ok = false;
    }
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\nCloudflare Deploy Verification — ${report.baseUrl}`);
    console.log('='.repeat(64));
    for (const c of report.checks) {
      const icon = c.ok ? '✓' : '✗';
      const timing = c.ms ? ` (${c.ms}ms)` : '';
      console.log(`${icon} [${c.group}] ${c.name}: ${c.detail}${timing}`);
    }
    console.log('='.repeat(64));
    console.log(`Result: ${report.passed}/${report.total} passed, ${report.failed} failed\n`);
  }

  process.exit(report.ok ? 0 : 1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error('Fatal verifier error:', err);
    process.exit(1);
  });
}
