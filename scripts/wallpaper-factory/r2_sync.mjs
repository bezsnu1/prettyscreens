#!/usr/bin/env node
/**
 * PrettyScreens Wallpaper Factory — Zero-Dependency S3-Compatible Cloudflare R2 Sync Toolkit
 *
 * Implements native AWS Signature Version 4 (HMAC-SHA256 via node:crypto + Node 22 fetch)
 * for Cloudflare R2 (10 GB free storage, $0 egress). All credentials are read strictly from
 * environment variables / .env (NEVER hardcoded, NEVER logged).
 *
 * Targets:
 *   --target live   Public CDN bucket (R2_BUCKET_LIVE -> https://img.prettyscreens.com)
 *                   Sets Cache-Control: public, max-age=31536000, immutable on media files.
 *   --target vault  Private cold-stock bucket (R2_BUCKET_VAULT, zero public exposure)
 *                   Sets Cache-Control: private, no-store.
 *
 * Commands:
 *   check                           Verify .env variables & authenticate against target R2 bucket
 *   push <localDir> [--prefix p/]   Diff-sync local directory -> R2 (skips identical size+MD5 ETag)
 *   pull <prefix> <localDir>        Diff-sync R2 prefix -> local directory
 *   status [--prefix p/]            Report bucket size vs 10 GB free tier + media-manifest.json audit
 *
 * Options:
 *   --target <live|vault>   Bucket profile (default: live)
 *   --prefix <str>          Remote key prefix (e.g. wallpapers/ or 03-ready-queue/batch-018/)
 *   --dry-run               Compute diff plan without uploading/downloading/deleting
 *   --delete                Remove remote objects under --prefix missing locally (push only, off by default)
 *   --concurrency <n>       Parallel HTTP transfer workers (default: 6)
 *   --update-manifest       After live push, run buildMediaManifest({ merge: true }) automatically
 *   --manifest <path>       Path to media-manifest.json for `status` diff (default: src/data/media-manifest.json)
 *   --json                  Print machine-readable JSON
 *   --help, -h              Show usage
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildMediaManifest, MANIFEST_PATH } from '../build-media-manifest.mjs';
import { ROOT } from '../lib.mjs';

export const R2_FREE_TIER_BYTES = 10 * 1024 * 1024 * 1024; // 10 GiB free storage tier
const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

const MIME_BY_EXT = {
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.jsonl': 'application/x-ndjson; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const BLOCKED_SEGMENTS = new Set(['.git', 'node_modules', '.wrangler', '.astro']);
const BLOCKED_FILE_RE = /(^\.env(\..+)?$|\.pem$|\.key$|^id_rsa|^credentials\.json$|^\.DS_Store$)/i;

/**
 * Safely loads a local .env file into an env map without overriding already-set process.env keys.
 */
export async function loadDotEnv(envPath = path.join(ROOT, '.env'), baseEnv = process.env) {
  const merged = { ...baseEnv };
  try {
    const raw = await fs.readFile(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!merged[key]) merged[key] = val;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return merged;
}

/**
 * Resolves Cloudflare R2 credentials & endpoint strictly from environment variables.
 */
export function resolveR2Config({ target = 'live', env = process.env } = {}) {
  const isVault = target === 'vault';
  const accountId = (env.R2_ACCOUNT_ID || '').trim();
  const endpoint = (env.R2_ENDPOINT || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '')).replace(/\/+$/, '');
  const accessKeyId = (isVault ? env.R2_VAULT_ACCESS_KEY_ID || env.R2_ACCESS_KEY_ID : env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (
    isVault ? env.R2_VAULT_SECRET_ACCESS_KEY || env.R2_SECRET_ACCESS_KEY : env.R2_SECRET_ACCESS_KEY || ''
  ).trim();
  const bucket = (isVault ? env.R2_BUCKET_VAULT : env.R2_BUCKET_LIVE || env.R2_BUCKET || '').trim();
  const publicBaseUrl = (env.R2_PUBLIC_BASE_URL || env.PUBLIC_IMAGE_BASE || '').trim();

  const missing = [];
  if (!endpoint) missing.push('R2_ACCOUNT_ID (or R2_ENDPOINT)');
  if (!accessKeyId) missing.push(isVault ? 'R2_VAULT_ACCESS_KEY_ID / R2_ACCESS_KEY_ID' : 'R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missing.push(isVault ? 'R2_VAULT_SECRET_ACCESS_KEY / R2_SECRET_ACCESS_KEY' : 'R2_SECRET_ACCESS_KEY');
  if (!bucket) missing.push(isVault ? 'R2_BUCKET_VAULT' : 'R2_BUCKET_LIVE');

  return {
    target,
    isVault,
    accountId,
    endpoint,
    region: (env.R2_REGION || 'auto').trim(),
    accessKeyId,
    secretAccessKey,
    bucket,
    publicBaseUrl,
    missing,
    ready: missing.length === 0,
  };
}

export function maskSecret(val) {
  if (!val) return '<missing>';
  if (val.length <= 8) return '***';
  return `${val.slice(0, 4)}…${val.slice(-4)}`;
}

/**
 * Guard preventing accidental upload of secrets, .env files, git metadata, or private keys to R2.
 */
export function isBlockedPath(relPath) {
  const parts = String(relPath).replace(/\\/g, '/').split('/').filter(Boolean);
  if (!parts.length) return true;
  for (const seg of parts) {
    if (seg === '.' || seg === '..') return true;
  }
  for (const seg of parts.slice(0, -1)) {
    if (BLOCKED_SEGMENTS.has(seg)) return true;
  }
  return BLOCKED_FILE_RE.test(parts[parts.length - 1]);
}

/**
 * Strict RFC 3986 percent-encoding required by AWS Signature Version 4.
 */
export function encodeRfc3986(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

export function encodeS3Path(keyPath) {
  return String(keyPath)
    .split('/')
    .map((seg) => encodeRfc3986(seg))
    .join('/');
}

const sha256Hex = (data) => crypto.createHash('sha256').update(data).digest('hex');
const hmacSha256 = (key, msg) => crypto.createHmac('sha256', key).update(msg).digest();

/**
 * Signs an S3 HTTP request using AWS Signature Version 4 (Cloudflare R2 compatible).
 */
export function signS3Request({
  method,
  endpoint,
  bucket,
  key = '',
  query = {},
  headers = {},
  body = Buffer.alloc(0),
  accessKeyId,
  secretAccessKey,
  region = 'auto',
  now = new Date(),
}) {
  const parsedBase = new URL(endpoint);
  const cleanKey = String(key).replace(/^\/+/, '');
  const canonicalUri = cleanKey
    ? `/${encodeRfc3986(bucket)}/${encodeS3Path(cleanKey)}`
    : `/${encodeRfc3986(bucket)}`;

  const sortedQuery = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => [encodeRfc3986(k), encodeRfc3986(String(v))])
    .sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) : a[0] < b[0] ? -1 : 1));
  const canonicalQuery = sortedQuery.map(([k, v]) => `${k}=${v}`).join('&');

  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = body && body.length > 0 ? sha256Hex(body) : EMPTY_SHA256;

  const lowerHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined && v !== null) lowerHeaders[k.toLowerCase()] = String(v).trim();
  }
  lowerHeaders.host = parsedBase.host;
  lowerHeaders['x-amz-content-sha256'] = payloadHash;
  lowerHeaders['x-amz-date'] = amzDate;

  const headerKeys = Object.keys(lowerHeaders).sort();
  const canonicalHeaders = headerKeys.map((k) => `${k}:${lowerHeaders[k].replace(/\s+/g, ' ')}\n`).join('');
  const signedHeaders = headerKeys.join(';');

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const url = `${parsedBase.origin}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`;

  return {
    url,
    headers: {
      ...lowerHeaders,
      authorization,
    },
  };
}

function xmlUnescape(str) {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Parses S3 ListObjectsV2 XML response without external XML libraries.
 */
export function parseListObjectsXml(xml) {
  const objects = [];
  const blockRe = /<Contents>([\s\S]*?)<\/Contents>/g;
  let m;
  while ((m = blockRe.exec(xml))) {
    const body = m[1];
    const keyM = /<Key>([\s\S]*?)<\/Key>/.exec(body);
    const sizeM = /<Size>(\d+)<\/Size>/.exec(body);
    const etagM = /<ETag>([\s\S]*?)<\/ETag>/.exec(body);
    const modM = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(body);
    if (!keyM) continue;
    objects.push({
      key: xmlUnescape(keyM[1]),
      size: sizeM ? Number(sizeM[1]) : 0,
      etag: etagM ? xmlUnescape(etagM[1]).replace(/^"|"$/g, '').toLowerCase() : '',
      lastModified: modM ? modM[1] : null,
    });
  }
  const truncated = /<IsTruncated>\s*true\s*<\/IsTruncated>/i.test(xml);
  const tokenM = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml);
  return {
    objects,
    isTruncated: truncated,
    nextToken: tokenM ? xmlUnescape(tokenM[1]) : null,
  };
}

/**
 * Lightweight zero-dependency Cloudflare R2 S3 client.
 */
export function createR2Client(config, { fetchImpl = fetch, maxRetries = 3 } = {}) {
  if (!config.ready) {
    throw new Error(`Incomplete R2 configuration for target "${config.target}". Missing: ${config.missing.join(', ')}`);
  }

  async function request({ method, key = '', query = {}, headers = {}, body = Buffer.alloc(0) }) {
    let lastErr;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const signed = signS3Request({
        method,
        endpoint: config.endpoint,
        bucket: config.bucket,
        key,
        query,
        headers,
        body,
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        region: config.region,
      });
      try {
        const res = await fetchImpl(signed.url, {
          method,
          headers: signed.headers,
          body: method === 'GET' || method === 'HEAD' || method === 'DELETE' ? undefined : body,
        });
        if (res.ok) return res;
        const snippet = (await res.text().catch(() => '')).slice(0, 260);
        const err = new Error(`R2 ${method} /${config.bucket}/${key} HTTP ${res.status}: ${snippet}`);
        err.status = res.status;
        if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
          lastErr = err;
          await new Promise((r) => setTimeout(r, 400 * attempt));
          continue;
        }
        throw err;
      } catch (err) {
        if (err.status && err.status < 500 && err.status !== 429) throw err;
        lastErr = err;
        if (attempt < maxRetries) await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
    throw lastErr;
  }

  async function listObjects({ prefix = '', maxKeys = 1000, maxPages = 500 } = {}) {
    const all = [];
    let token = null;
    let pages = 0;
    do {
      const query = { 'list-type': '2', 'max-keys': String(maxKeys) };
      if (prefix) query.prefix = prefix;
      if (token) query['continuation-token'] = token;
      const res = await request({ method: 'GET', query });
      const parsed = parseListObjectsXml(await res.text());
      all.push(...parsed.objects);
      token = parsed.isTruncated ? parsed.nextToken : null;
      pages++;
    } while (token && pages < maxPages);
    return all;
  }

  async function putObject(key, buffer, { contentType, cacheControl } = {}) {
    const ext = path.extname(key).toLowerCase();
    const ct = contentType || MIME_BY_EXT[ext] || 'application/octet-stream';
    const cc =
      cacheControl ||
      (config.isVault
        ? 'private, no-store'
        : /\.(webp|avif|jpe?g|png)$/i.test(ext)
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300');
    await request({
      method: 'PUT',
      key,
      headers: { 'content-type': ct, 'cache-control': cc },
      body: buffer,
    });
  }

  async function getObject(key) {
    const res = await request({ method: 'GET', key });
    return Buffer.from(await res.arrayBuffer());
  }

  async function deleteObject(key) {
    await request({ method: 'DELETE', key });
  }

  async function checkConnection() {
    await listObjects({ maxKeys: 1, maxPages: 1 });
    return {
      ok: true,
      target: config.target,
      bucket: config.bucket,
      endpoint: config.endpoint,
      accessKeyMasked: maskSecret(config.accessKeyId),
    };
  }

  return { config, listObjects, putObject, getObject, deleteObject, checkConnection };
}

/**
 * Recursively collects safe local files with relative POSIX keys, byte sizes, and MD5 hashes.
 */
export async function scanLocalDir(localDir) {
  const root = path.resolve(localDir);
  const files = [];
  const blocked = [];

  const walk = async (cur) => {
    const entries = (await fs.readdir(cur, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const full = path.join(cur, e.name);
      const rel = path.relative(root, full).replace(/\\/g, '/');
      if (e.isDirectory()) {
        if (BLOCKED_SEGMENTS.has(e.name)) {
          blocked.push(rel);
          continue;
        }
        await walk(full);
      } else if (e.isFile()) {
        if (isBlockedPath(rel)) {
          blocked.push(rel);
          continue;
        }
        const buf = await fs.readFile(full);
        const md5 = crypto.createHash('md5').update(buf).digest('hex');
        files.push({ absPath: full, relPath: rel, size: buf.length, md5 });
      }
    }
  };

  await walk(root);
  return { files, blocked };
}

function normalizePrefix(prefix) {
  if (!prefix) return '';
  return String(prefix).replace(/^\/+/, '').replace(/\/?$/, '/');
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const n = Math.max(1, Math.min(concurrency, items.length || 1));
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (idx < items.length) {
        const cur = items[idx++];
        await worker(cur);
      }
    }),
  );
}

/**
 * Computes diff plan and pushes localDir -> R2 prefix.
 */
export async function syncPush(
  client,
  localDir,
  { prefix = '', dryRun = false, deleteExtra = false, concurrency = 6, updateManifest = false } = {},
) {
  const normPrefix = normalizePrefix(prefix);
  const { files, blocked } = await scanLocalDir(localDir);
  const remoteList = await client.listObjects({ prefix: normPrefix });
  const remoteMap = new Map(remoteList.map((o) => [o.key, o]));

  const toUpload = [];
  const skipped = [];
  const localKeys = new Set();

  for (const f of files) {
    const key = `${normPrefix}${f.relPath}`;
    localKeys.add(key);
    const rem = remoteMap.get(key);
    if (rem && rem.size === f.size && rem.etag === f.md5) {
      skipped.push({ key, size: f.size });
    } else {
      toUpload.push({ ...f, key });
    }
  }

  const toDelete = deleteExtra
    ? remoteList.filter((o) => !localKeys.has(o.key)).map((o) => o.key)
    : [];

  if (!dryRun) {
    await runPool(toUpload, concurrency, async (item) => {
      const buf = await fs.readFile(item.absPath);
      await client.putObject(item.key, buf);
    });
    await runPool(toDelete, concurrency, async (key) => {
      await client.deleteObject(key);
    });
  }

  let manifestStats = null;
  if (updateManifest && !dryRun && !client.config.isVault) {
    manifestStats = await buildMediaManifest({ merge: true });
  }

  return {
    action: 'push',
    dryRun,
    target: client.config.target,
    bucket: client.config.bucket,
    prefix: normPrefix,
    uploaded: toUpload.length,
    uploadedBytes: toUpload.reduce((a, b) => a + b.size, 0),
    skipped: skipped.length,
    deleted: toDelete.length,
    blockedFiles: blocked,
    manifestStats,
  };
}

/**
 * Pulls remote objects under `prefix` into `localDir`, skipping files whose size + MD5 already match.
 */
export async function syncPull(client, prefix, localDir, { dryRun = false, concurrency = 6 } = {}) {
  const normPrefix = normalizePrefix(prefix);
  const remoteList = await client.listObjects({ prefix: normPrefix });
  const outRoot = path.resolve(localDir);

  const toDownload = [];
  const skipped = [];

  for (const obj of remoteList) {
    const rel = normPrefix && obj.key.startsWith(normPrefix) ? obj.key.slice(normPrefix.length) : obj.key;
    if (!rel || rel.endsWith('/') || isBlockedPath(rel)) continue;
    const destPath = path.resolve(outRoot, rel);
    if (!destPath.startsWith(outRoot + path.sep)) continue;
    const localMatch = await fs
      .readFile(destPath)
      .then((buf) => buf.length === obj.size && crypto.createHash('md5').update(buf).digest('hex') === obj.etag)
      .catch(() => false);
    if (localMatch) {
      skipped.push({ key: obj.key, size: obj.size });
    } else {
      toDownload.push({ key: obj.key, destPath, size: obj.size });
    }
  }

  if (!dryRun) {
    await runPool(toDownload, concurrency, async (item) => {
      await fs.mkdir(path.dirname(item.destPath), { recursive: true });
      const buf = await client.getObject(item.key);
      await fs.writeFile(item.destPath, buf);
    });
  }

  return {
    action: 'pull',
    dryRun,
    target: client.config.target,
    bucket: client.config.bucket,
    prefix: normPrefix,
    downloaded: toDownload.length,
    downloadedBytes: toDownload.reduce((a, b) => a + b.size, 0),
    skipped: skipped.length,
  };
}

/**
 * Audits bucket object counts, total usage vs 10 GB Cloudflare R2 free tier,
 * and (for live target) compares against src/data/media-manifest.json.
 */
export async function checkR2Status(client, { prefix = '', manifestPath = MANIFEST_PATH } = {}) {
  const normPrefix = normalizePrefix(prefix);
  const objects = await client.listObjects({ prefix: normPrefix });
  const totalBytes = objects.reduce((a, o) => a + o.size, 0);
  const usedPctFreeTier = +((totalBytes / R2_FREE_TIER_BYTES) * 100).toFixed(2);

  let manifestDiff = null;
  if (!client.config.isVault && manifestPath) {
    try {
      const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
      const expectedKeys = new Set();
      for (const [slug, files] of Object.entries(manifest)) {
        for (const fname of Object.keys(files)) {
          expectedKeys.add(`${normPrefix || 'wallpapers/'}${slug}/${fname}`);
        }
      }
      const remoteKeys = new Set(objects.map((o) => o.key));
      const missingInR2 = [...expectedKeys].filter((k) => !remoteKeys.has(k));
      const extraInR2 = [...remoteKeys].filter((k) => !expectedKeys.has(k));
      manifestDiff = {
        manifestObjects: expectedKeys.size,
        missingInR2Count: missingInR2.length,
        extraInR2Count: extraInR2.length,
        missingSample: missingInR2.slice(0, 10),
      };
    } catch {
      /* optional manifest */
    }
  }

  return {
    target: client.config.target,
    bucket: client.config.bucket,
    prefix: normPrefix,
    objectCount: objects.length,
    totalBytes,
    totalMB: +(totalBytes / (1024 * 1024)).toFixed(2),
    totalGB: +(totalBytes / (1024 * 1024 * 1024)).toFixed(3),
    freeTierUsedPct: usedPctFreeTier,
    withinFreeTier: totalBytes <= R2_FREE_TIER_BYTES,
    manifestDiff,
  };
}

function printHelp() {
  console.log(`PrettyScreens Cloudflare R2 Sync Toolkit (Zero-Dependency S3 SigV4, $0 egress)

Usage:
  node scripts/wallpaper-factory/r2_sync.mjs check [--target live|vault]
  node scripts/wallpaper-factory/r2_sync.mjs push <localDir> [--prefix wallpapers/] [--target live|vault] [--dry-run] [--delete] [--update-manifest]
  node scripts/wallpaper-factory/r2_sync.mjs pull <prefix> <localDir> [--target vault|live] [--dry-run]
  node scripts/wallpaper-factory/r2_sync.mjs status [--prefix wallpapers/] [--target live|vault]

Environment (.env, NEVER commit):
  R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_LIVE,
  R2_BUCKET_VAULT, R2_VAULT_ACCESS_KEY_ID, R2_VAULT_SECRET_ACCESS_KEY
`);
}

async function runCli(argv) {
  if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
    printHelp();
    return 0;
  }

  const cmd = argv[0];
  const pos = [];
  let target = 'live';
  let prefix = '';
  let dryRun = false;
  let deleteExtra = false;
  let concurrency = 6;
  let updateManifest = false;
  let manifestPath = MANIFEST_PATH;
  let jsonOut = false;

  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--target') target = argv[++i];
    else if (a === '--prefix') prefix = argv[++i];
    else if (a === '--dry-run') dryRun = true;
    else if (a === '--delete') deleteExtra = true;
    else if (a === '--concurrency') concurrency = Number(argv[++i]);
    else if (a === '--update-manifest') updateManifest = true;
    else if (a === '--manifest') manifestPath = path.resolve(argv[++i]);
    else if (a === '--json') jsonOut = true;
    else if (a.startsWith('-')) {
      console.error(`Unknown option: ${a}`);
      return 1;
    } else pos.push(a);
  }

  const env = await loadDotEnv();
  const cfg = resolveR2Config({ target, env });
  if (!cfg.ready) {
    console.error(`Missing required .env variables for R2 target "${target}": ${cfg.missing.join(', ')}`);
    console.error('Copy .env.example to .env and fill your Cloudflare R2 tokens (see CLOUDFLARE_R2_MIGRATION.md).');
    return 1;
  }

  const client = createR2Client(cfg);
  let out;
  if (cmd === 'check') {
    out = await client.checkConnection();
  } else if (cmd === 'push') {
    if (!pos[0]) {
      console.error('push requires <localDir>');
      return 1;
    }
    out = await syncPush(client, pos[0], { prefix, dryRun, deleteExtra, concurrency, updateManifest });
  } else if (cmd === 'pull') {
    if (!pos[0] || !pos[1]) {
      console.error('pull requires <prefix> <localDir>');
      return 1;
    }
    out = await syncPull(client, pos[0], pos[1], { dryRun, concurrency });
  } else if (cmd === 'status') {
    out = await checkR2Status(client, { prefix, manifestPath });
  } else {
    console.error(`Unknown command: ${cmd}`);
    printHelp();
    return 1;
  }

  if (jsonOut) {
    console.log(JSON.stringify(out, null, 2));
  } else {
    console.log(JSON.stringify(out, null, 2));
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
