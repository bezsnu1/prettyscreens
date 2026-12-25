#!/usr/bin/env node
/**
 * IndexNow Bulk URL Submitter for PrettyScreens (Bing, Yandex, Seznam, Naver, Yep).
 *
 * Security & safety guarantees:
 *   - Runs in --dry-run mode BY DEFAULT (zero outbound network requests unless --submit is passed).
 *   - Reads INDEXNOW_KEY EXCLUSIVELY from environment / .env (never hardcoded, never printed unmasked).
 *   - Follows sharded dist/sitemap-index.xml -> dist/sitemap-*.xml seamlessly for 5,000+ wallpapers,
 *     or collects recent drip-feed wallpapers via --source=recent --days=7.
 *   - Enforces IndexNow protocol limits (max 10,000 URLs per POST batch, strict same-host HTTPS check).
 *
 * Usage:
 *   npm run indexnow                                           # Safe --dry-run preview from dist/sitemap-index.xml
 *   npm run indexnow -- --source=recent --days=7               # Safe --dry-run of recently added wallpapers
 *   npm run indexnow -- --submit                               # Live submit using INDEXNOW_KEY from .env
 *   npm run indexnow -- --submit --source=recent --days=2      # Live submit of last 48h drip-feed batch
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/site.config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

export const DEFAULT_INDEXNOW_ENDPOINT = 'https://api.indexnow.org/IndexNow';
export const INDEXNOW_MAX_URLS_PER_BATCH = 10_000;
const KEY_RE = /^[a-zA-Z0-9-]{8,128}$/;

/** Mask secret key for safe log output (never leak raw keys to CI logs). */
export function maskSecretKey(key) {
  const s = String(key || '').trim();
  if (!s) return '(missing)';
  if (s.length <= 8) return '****';
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

/** Validate IndexNow key according to official IndexNow specification (8-128 [a-zA-Z0-9-]). */
export function validateIndexNowKey(key) {
  const clean = String(key || '').trim();
  if (!clean) {
    return { ok: false, reason: 'Missing INDEXNOW_KEY environment variable (set it in .env, never commit it).' };
  }
  if (!KEY_RE.test(clean)) {
    return {
      ok: false,
      reason: 'Invalid INDEXNOW_KEY format: must be 8–128 characters matching [a-zA-Z0-9-].',
    };
  }
  return { ok: true, key: clean };
}

/** Extract all <loc> URLs from a sitemap or sitemapindex XML document. */
export function parseLocUrlsFromXml(xmlText) {
  const urls = [];
  for (const m of String(xmlText || '').matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)) {
    const u = m[1]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .trim();
    if (u) urls.push(u);
  }
  return urls;
}

/**
 * Filter, normalize, and deduplicate candidate URLs strictly to HTTPS URLs belonging to `expectedHost`.
 */
export function normalizeAndFilterUrls(candidates, expectedHost) {
  const targetHost = String(expectedHost || '').toLowerCase();
  const seen = new Set();
  const accepted = [];
  const rejected = [];

  for (const raw of candidates) {
    const s = String(raw || '').trim();
    if (!s) continue;
    try {
      const u = new URL(s);
      if (u.protocol !== 'https:' || u.hostname.toLowerCase() !== targetHost) {
        rejected.push(s);
        continue;
      }
      u.hash = '';
      const clean = u.href;
      if (!seen.has(clean)) {
        seen.add(clean);
        accepted.push(clean);
      }
    } catch {
      rejected.push(s);
    }
  }
  return { accepted, rejected };
}

/**
 * Collect all canonical HTML URLs from built sharded sitemaps (dist/sitemap-index.xml -> dist/sitemap-*.xml).
 */
export function collectSiteUrlsFromDist(distDir, siteUrl = SITE.url) {
  const indexPath = path.join(distDir, 'sitemap-index.xml');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Sitemap index not found at ${indexPath}. Run "npm run build" first.`);
  }
  const host = new URL(siteUrl).hostname;
  const indexXml = fs.readFileSync(indexPath, 'utf8');
  const shardUrls = parseLocUrlsFromXml(indexXml);
  const shardFiles = [];
  const collected = [];

  for (const shardUrl of shardUrls) {
    let pathname;
    try {
      pathname = new URL(shardUrl).pathname.replace(/^\/+/, '');
    } catch {
      continue;
    }
    if (!pathname || pathname === 'sitemap-images.xml') continue;
    const filePath = path.join(distDir, pathname);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Sitemap index references missing shard: ${filePath}`);
    }
    shardFiles.push(pathname);
    collected.push(...parseLocUrlsFromXml(fs.readFileSync(filePath, 'utf8')));
  }

  const { accepted, rejected } = normalizeAndFilterUrls(collected, host);
  return { urls: accepted, rejectedCount: rejected.length, shardFiles };
}

/**
 * Collect recently published active wallpaper URLs (last N days) + core discovery hubs
 * for incremental drip-feed IndexNow pings.
 */
export function collectRecentWallpaperUrls(
  rootDir = DEFAULT_ROOT,
  { days = 7, now = new Date(), siteUrl = SITE.url, includeHubs = true } = {},
) {
  const base = siteUrl.replace(/\/+$/, '');
  const host = new URL(base).hostname;
  const retiredPath = path.join(rootDir, 'src', 'data', 'retired.json');
  const wpDir = path.join(rootDir, 'src', 'content', 'wallpapers');
  const retired = new Set(fs.existsSync(retiredPath) ? JSON.parse(fs.readFileSync(retiredPath, 'utf8')) : []);
  const cutoffMs = now.getTime() - Math.max(1, Number(days) || 7) * 86_400_000;

  const recent = [];
  for (const file of fs.readdirSync(wpDir)) {
    if (!file.endsWith('.json')) continue;
    const slug = file.replace(/\.json$/, '');
    if (retired.has(slug)) continue;
    const data = JSON.parse(fs.readFileSync(path.join(wpDir, file), 'utf8'));
    const addedMs = new Date(data.added || 0).getTime();
    if (Number.isFinite(addedMs) && addedMs >= cutoffMs) {
      recent.push({ slug, addedMs });
    }
  }
  recent.sort((a, b) => b.addedMs - a.addedMs || a.slug.localeCompare(b.slug));

  const urls = [];
  if (includeHubs && recent.length > 0) {
    urls.push(`${base}/`, `${base}/new/`, `${base}/4k/`, `${base}/amoled/`, `${base}/phone/`, `${base}/ultrawide/`);
  }
  for (const item of recent) {
    urls.push(`${base}/wallpaper/${item.slug}/`);
  }

  const { accepted, rejected } = normalizeAndFilterUrls(urls, host);
  return { urls: accepted, recentWallpapersCount: recent.length, rejectedCount: rejected.length };
}

/** Chunk URLs into protocol-compliant batches (1..10,000 URLs each). */
export function chunkUrlBatches(urls, batchSize = INDEXNOW_MAX_URLS_PER_BATCH) {
  const size = Math.max(1, Math.min(INDEXNOW_MAX_URLS_PER_BATCH, Math.floor(Number(batchSize) || INDEXNOW_MAX_URLS_PER_BATCH)));
  const out = [];
  for (let i = 0; i < urls.length; i += size) {
    out.push(urls.slice(i, i + size));
  }
  return out;
}

/** Build official IndexNow JSON request body. */
export function buildIndexNowPayload({ host, key, keyLocation, urlList }) {
  const cleanHost = String(host || '').trim().toLowerCase();
  const loc = keyLocation || `https://${cleanHost}/${key}.txt`;
  return {
    host: cleanHost,
    key,
    keyLocation: loc,
    urlList: [...urlList],
  };
}

/**
 * Submit batched URLs to IndexNow (or simulate completely when dryRun=true).
 * Supports injectable fetchImpl & fast retryDelayMs for deterministic HTTP mock tests.
 */
export async function submitIndexNowBatches({
  urls,
  siteUrl = SITE.url,
  key = '',
  keyLocation = '',
  endpoint = DEFAULT_INDEXNOW_ENDPOINT,
  dryRun = true,
  batchSize = INDEXNOW_MAX_URLS_PER_BATCH,
  maxRetries = 2,
  retryDelayMs = 500,
  fetchImpl = globalThis.fetch,
}) {
  const parsedSite = new URL(siteUrl);
  const host = parsedSite.hostname;
  const { accepted, rejected } = normalizeAndFilterUrls(urls, host);
  const batches = chunkUrlBatches(accepted, batchSize);

  const keyCheck = validateIndexNowKey(key);
  if (!dryRun && !keyCheck.ok) {
    throw new Error(keyCheck.reason);
  }
  const effectiveKey = keyCheck.ok ? keyCheck.key : 'DRY_RUN_PLACEHOLDER_KEY';
  const resolvedKeyLocation = keyLocation || `https://${host}/${effectiveKey}.txt`;

  const results = [];
  let submittedCount = 0;
  let failedBatches = 0;

  for (let idx = 0; idx < batches.length; idx++) {
    const batch = batches[idx];
    const payload = buildIndexNowPayload({
      host,
      key: effectiveKey,
      keyLocation: resolvedKeyLocation,
      urlList: batch,
    });

    if (dryRun) {
      results.push({
        batchIndex: idx,
        urlCount: batch.length,
        status: 0,
        ok: true,
        dryRun: true,
        attempts: 0,
        sampleUrls: batch.slice(0, 3),
      });
      continue;
    }

    let attempt = 0;
    let lastStatus = 0;
    let lastError = '';
    let succeeded = false;

    while (attempt <= maxRetries) {
      attempt++;
      try {
        const res = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'User-Agent': 'PrettyScreens-IndexNow/1.0',
          },
          body: JSON.stringify(payload),
        });
        lastStatus = res.status;
        if (res.status === 200 || res.status === 202) {
          succeeded = true;
          submittedCount += batch.length;
          break;
        }
        const retryable = res.status === 429 || res.status >= 500;
        lastError = (await res.text().catch(() => '')).slice(0, 200) || `HTTP ${res.status}`;
        if (!retryable || attempt > maxRetries) break;
        const retryAfterSec = Number(res.headers?.get?.('retry-after'));
        const waitMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryDelayMs * 4, retryAfterSec * 1000)
            : retryDelayMs * attempt;
        await new Promise((r) => setTimeout(r, waitMs));
      } catch (err) {
        lastStatus = 0;
        lastError = err instanceof Error ? err.message : String(err);
        if (attempt > maxRetries) break;
        await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
      }
    }

    if (!succeeded) failedBatches++;
    results.push({
      batchIndex: idx,
      urlCount: batch.length,
      status: lastStatus,
      ok: succeeded,
      dryRun: false,
      attempts: attempt,
      error: succeeded ? '' : lastError,
    });
  }

  return {
    ok: failedBatches === 0,
    dryRun,
    host,
    endpoint,
    keyPresent: keyCheck.ok,
    keyMasked: maskSecretKey(key),
    totalUrls: accepted.length,
    rejectedUrls: rejected.length,
    batchCount: batches.length,
    submittedCount,
    failedBatches,
    results,
  };
}

function parseCliArgs(argv) {
  const opts = {
    dryRun: true,
    source: 'sitemap',
    days: 7,
    urls: [],
    urlFile: '',
    limit: 0,
    batchSize: INDEXNOW_MAX_URLS_PER_BATCH,
    siteUrl: SITE.url,
    endpoint: process.env.INDEXNOW_ENDPOINT || DEFAULT_INDEXNOW_ENDPOINT,
    root: DEFAULT_ROOT,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => (a.includes('=') ? a.slice(a.indexOf('=') + 1) : argv[++i] ?? '');
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--submit' || a === '--live') opts.dryRun = false;
    else if (a === '--json') opts.json = true;
    else if (a === '--source' || a.startsWith('--source=')) opts.source = next().toLowerCase();
    else if (a === '--days' || a.startsWith('--days=')) opts.days = Number(next()) || 7;
    else if (a === '--limit' || a.startsWith('--limit=')) opts.limit = Number(next()) || 0;
    else if (a === '--batch-size' || a.startsWith('--batch-size=')) opts.batchSize = Number(next()) || INDEXNOW_MAX_URLS_PER_BATCH;
    else if (a === '--site-url' || a.startsWith('--site-url=')) opts.siteUrl = next();
    else if (a === '--endpoint' || a.startsWith('--endpoint=')) opts.endpoint = next();
    else if (a === '--url-file' || a.startsWith('--url-file=')) opts.urlFile = next();
    else if (a === '--urls' || a.startsWith('--urls=')) {
      opts.urls.push(
        ...next()
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      );
    }
  }
  return opts;
}

function printHelp() {
  console.log(`PrettyScreens IndexNow Submitter (safe --dry-run by default)

Usage:
  node --env-file-if-exists=.env scripts/submit-indexnow.mjs [options]

Options:
  --dry-run                   Preview payloads without sending HTTP requests (DEFAULT)
  --submit, --live            Perform live POST submission using INDEXNOW_KEY from .env
  --source=<sitemap|recent>   URL source: sharded dist/sitemap-index.xml (default) or recent wallpapers
  --days=<N>                  Days lookback for --source=recent (default: 7)
  --urls=<u1,u2,...>          Submit explicit comma-separated HTTPS URLs
  --url-file=<path>           Submit newline-separated HTTPS URLs from file
  --limit=<N>                 Cap total URLs submitted
  --batch-size=<N>            URLs per POST batch (1..10000, default: 10000)
  --endpoint=<url>            Override IndexNow endpoint (default: ${DEFAULT_INDEXNOW_ENDPOINT})
  --json                      Print structured JSON report
  -h, --help                  Show help

Environment (.env, never committed):
  INDEXNOW_KEY                Required only for --submit (8-128 [a-zA-Z0-9-])
  INDEXNOW_ENDPOINT           Optional custom IndexNow endpoint
`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  let urls = [];
  let sourceMeta = '';

  if (opts.urls.length > 0 || opts.urlFile) {
    const fileUrls = opts.urlFile
      ? fs
          .readFileSync(path.resolve(opts.urlFile), 'utf8')
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => s && !s.startsWith('#'))
      : [];
    urls = [...opts.urls, ...fileUrls];
    sourceMeta = `explicit (${urls.length} input URLs)`;
  } else if (opts.source === 'recent') {
    const res = collectRecentWallpaperUrls(opts.root, { days: opts.days, siteUrl: opts.siteUrl });
    urls = res.urls;
    sourceMeta = `recent ${opts.days}d (${res.recentWallpapersCount} wallpapers + hubs)`;
  } else {
    const res = collectSiteUrlsFromDist(path.join(opts.root, 'dist'), opts.siteUrl);
    urls = res.urls;
    sourceMeta = `sitemap-index.xml (${res.shardFiles.join(', ')})`;
  }

  if (opts.limit > 0) {
    urls = urls.slice(0, opts.limit);
  }

  const key = process.env.INDEXNOW_KEY || '';
  if (!opts.dryRun && key) {
    const verifyFile = path.join(opts.root, 'public', `${key}.txt`);
    if (!fs.existsSync(verifyFile)) {
      console.warn(
        `⚠ Warning: public/<INDEXNOW_KEY>.txt verification file not found locally — ensure https://${new URL(opts.siteUrl).hostname}/<key>.txt is live before submitting.`,
      );
    }
  }

  const report = await submitIndexNowBatches({
    urls,
    siteUrl: opts.siteUrl,
    key,
    endpoint: opts.endpoint,
    dryRun: opts.dryRun,
    batchSize: opts.batchSize,
  });

  if (opts.json) {
    console.log(JSON.stringify({ source: sourceMeta, ...report }, null, 2));
  } else {
    const modeLabel = report.dryRun ? 'DRY-RUN (no HTTP sent)' : 'LIVE SUBMIT';
    console.log(`[IndexNow ${modeLabel}] Source: ${sourceMeta}`);
    console.log(
      `  Host: ${report.host} | Key: ${report.keyMasked} | URLs: ${report.totalUrls} (${report.batchCount} batch(es), rejected: ${report.rejectedUrls})`,
    );
    if (report.dryRun) {
      console.log(`  Endpoint: ${report.endpoint}`);
      console.log('  Tip: set INDEXNOW_KEY in .env and pass --submit to publish live.');
    } else if (report.ok) {
      console.log(`  ✓ Submitted ${report.submittedCount} URLs across ${report.batchCount} batch(es).`);
    } else {
      console.error(`  ✗ Failed ${report.failedBatches}/${report.batchCount} batch(es).`);
      for (const r of report.results.filter((x) => !x.ok)) {
        console.error(`    Batch #${r.batchIndex}: HTTP ${r.status} — ${r.error}`);
      }
    }
  }

  if (!report.ok) process.exit(1);
}
