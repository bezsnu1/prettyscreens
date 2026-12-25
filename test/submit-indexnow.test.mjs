import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import {
  buildIndexNowPayload,
  chunkUrlBatches,
  collectRecentWallpaperUrls,
  collectSiteUrlsFromDist,
  maskSecretKey,
  normalizeAndFilterUrls,
  parseLocUrlsFromXml,
  submitIndexNowBatches,
  validateIndexNowKey,
} from '../scripts/submit-indexnow.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('validateIndexNowKey and maskSecretKey enforce IndexNow key format and prevent secret leaks', () => {
  assert.equal(validateIndexNowKey('').ok, false);
  assert.equal(validateIndexNowKey('short').ok, false);
  assert.equal(validateIndexNowKey('invalid_underscore_key').ok, false);
  assert.equal(validateIndexNowKey('abcdef1234567890').ok, true);

  assert.equal(maskSecretKey('abcdef1234567890'), 'abcd****7890');
  assert.equal(maskSecretKey(''), '(missing)');
});

test('normalizeAndFilterUrls enforces same-host HTTPS and deduplicates URLs cleanly', () => {
  const { accepted, rejected } = normalizeAndFilterUrls(
    [
      'https://prettyscreens.com/wallpaper/a/',
      'https://prettyscreens.com/wallpaper/a/#section',
      'http://prettyscreens.com/insecure/',
      'https://evil.example/wallpaper/a/',
      'javascript:alert(1)',
      'https://prettyscreens.com/4k/',
    ],
    'prettyscreens.com',
  );
  assert.deepEqual(accepted, ['https://prettyscreens.com/wallpaper/a/', 'https://prettyscreens.com/4k/']);
  assert.equal(rejected.length, 3);
});

test('parseLocUrlsFromXml, chunkUrlBatches, and buildIndexNowPayload follow IndexNow protocol', () => {
  const xml = `<?xml version="1.0"?><urlset><url><loc>https://prettyscreens.com/a/</loc></url><url><loc>https://prettyscreens.com/b/?x=1&amp;y=2</loc></url></urlset>`;
  assert.deepEqual(parseLocUrlsFromXml(xml), [
    'https://prettyscreens.com/a/',
    'https://prettyscreens.com/b/?x=1&y=2',
  ]);

  const chunks = chunkUrlBatches(['u1', 'u2', 'u3', 'u4', 'u5'], 2);
  assert.deepEqual(chunks, [['u1', 'u2'], ['u3', 'u4'], ['u5']]);

  const payload = buildIndexNowPayload({
    host: 'prettyscreens.com',
    key: 'testkey1234567890',
    urlList: ['https://prettyscreens.com/4k/'],
  });
  assert.equal(payload.host, 'prettyscreens.com');
  assert.equal(payload.keyLocation, 'https://prettyscreens.com/testkey1234567890.txt');
  assert.deepEqual(payload.urlList, ['https://prettyscreens.com/4k/']);
});

test('collectSiteUrlsFromDist reads sharded sitemap-index.xml across multiple shards and skips sitemap-images.xml', () => {
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'prettyscreens-sitemaps-'));
  try {
    fs.writeFileSync(
      path.join(tmpDist, 'sitemap-index.xml'),
      `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
        `<sitemap><loc>https://prettyscreens.com/sitemap-0.xml</loc></sitemap>` +
        `<sitemap><loc>https://prettyscreens.com/sitemap-1.xml</loc></sitemap>` +
        `<sitemap><loc>https://prettyscreens.com/sitemap-images.xml</loc></sitemap>` +
        `</sitemapindex>`,
    );
    fs.writeFileSync(
      path.join(tmpDist, 'sitemap-0.xml'),
      `<urlset><url><loc>https://prettyscreens.com/</loc></url><url><loc>https://prettyscreens.com/4k/</loc></url></urlset>`,
    );
    fs.writeFileSync(
      path.join(tmpDist, 'sitemap-1.xml'),
      `<urlset><url><loc>https://prettyscreens.com/wallpaper/demo-4k/</loc></url></urlset>`,
    );

    const res = collectSiteUrlsFromDist(tmpDist, 'https://prettyscreens.com');
    assert.deepEqual(res.shardFiles, ['sitemap-0.xml', 'sitemap-1.xml']);
    assert.deepEqual(res.urls, [
      'https://prettyscreens.com/',
      'https://prettyscreens.com/4k/',
      'https://prettyscreens.com/wallpaper/demo-4k/',
    ]);
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});

test('submitIndexNowBatches defaults to dry-run with zero HTTP calls and refuses live submit without INDEXNOW_KEY', async () => {
  let called = false;
  const dryRes = await submitIndexNowBatches({
    urls: ['https://prettyscreens.com/', 'https://prettyscreens.com/4k/'],
    key: '',
    dryRun: true,
    fetchImpl: async () => {
      called = true;
      throw new Error('Must not call fetch in dry-run mode');
    },
  });
  assert.equal(called, false);
  assert.equal(dryRes.ok, true);
  assert.equal(dryRes.dryRun, true);
  assert.equal(dryRes.totalUrls, 2);
  assert.equal(dryRes.submittedCount, 0);

  await assert.rejects(
    () =>
      submitIndexNowBatches({
        urls: ['https://prettyscreens.com/'],
        key: '',
        dryRun: false,
      }),
    /Missing INDEXNOW_KEY/,
  );
});

test('submitIndexNowBatches posts valid batched JSON payloads and retries HTTP 429 against a live local HTTP mock server', async () => {
  const received = [];
  let hits = 0;

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      hits++;
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      received.push({ method: req.method, contentType: req.headers['content-type'], body });
      if (hits === 1) {
        // Simulate transient rate limit on batch 1 attempt 1 -> must retry and succeed!
        res.writeHead(429, { 'Content-Type': 'text/plain' });
        res.end('Rate limited');
        return;
      }
      res.writeHead(hits === 2 ? 200 : 202, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const endpoint = `http://127.0.0.1:${port}/IndexNow`;

  try {
    const res = await submitIndexNowBatches({
      urls: [
        'https://prettyscreens.com/',
        'https://prettyscreens.com/4k/',
        'https://prettyscreens.com/amoled/',
      ],
      siteUrl: 'https://prettyscreens.com',
      key: 'mockindexnowkey123456',
      endpoint,
      dryRun: false,
      batchSize: 2,
      maxRetries: 2,
      retryDelayMs: 10,
    });

    assert.equal(res.ok, true);
    assert.equal(res.batchCount, 2);
    assert.equal(res.submittedCount, 3);
    assert.equal(res.failedBatches, 0);
    assert.equal(res.results[0].attempts, 2, 'Batch 0 should retry once after 429 and succeed with 200');
    assert.equal(res.results[0].status, 200);
    assert.equal(res.results[1].status, 202);
    assert.equal(received.length, 3);
    assert.equal(received[0].method, 'POST');
    assert.match(received[0].contentType, /application\/json/i);
    assert.equal(received[0].body.host, 'prettyscreens.com');
    assert.equal(received[0].body.key, 'mockindexnowkey123456');
    assert.equal(received[0].body.keyLocation, 'https://prettyscreens.com/mockindexnowkey123456.txt');
    assert.equal(received[0].body.urlList.length, 2);
    assert.equal(received[2].body.urlList.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('submit-indexnow.mjs CLI defaults safely to --dry-run and collectRecentWallpaperUrls works on active catalog', () => {
  const retired = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'retired.json'), 'utf8')));
  const expectedActive = fs
    .readdirSync(path.join(ROOT, 'src', 'content', 'wallpapers'))
    .filter((f) => f.endsWith('.json') && !retired.has(f.replace(/\.json$/, ''))).length;
  assert.ok(expectedActive >= 786, `Expected >= 786 active wallpapers, got ${expectedActive}`);

  const recent = collectRecentWallpaperUrls(ROOT, { days: 3650 });
  assert.equal(
    recent.recentWallpapersCount,
    expectedActive,
    `Expected ${expectedActive} active wallpapers, got ${recent.recentWallpapersCount}`,
  );

  const out = execFileSync(
    process.execPath,
    [path.join(ROOT, 'scripts', 'submit-indexnow.mjs'), '--source=recent', '--days=30', '--json'],
    { encoding: 'utf8', env: { ...process.env, INDEXNOW_KEY: '' } },
  );
  const parsed = JSON.parse(out);
  assert.equal(parsed.dryRun, true, 'CLI must default to dryRun=true');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.submittedCount, 0);
});
