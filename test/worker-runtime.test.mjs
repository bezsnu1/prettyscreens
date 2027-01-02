// Starts the real Worker in the local Workers runtime (wrangler dev) with a throwaway D1 database.
// Everything is local: no Cloudflare account, no production database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WRANGLER = path.join(ROOT, 'node_modules/wrangler/bin/wrangler.js');
const START_TIMEOUT_MS = 60_000;
const SLUG = 'dolomites-alpine-spire-twilight-mist-4k';
const DB_NAME = 'worker-runtime-test';

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  server.close();
  await once(server, 'close');
  return port;
}

/** Resolve once the Worker answers; reject with Wrangler's output if it cannot start. */
async function waitUntilReady(child, url, output) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || /runtime failed to start/i.test(output())) break;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.fail(`Worker did not start in wrangler dev:\n${output()}`);
}

test('Worker starts in the Workers runtime and counts hits in D1', { timeout: 120_000 }, async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'worker-runtime-'));
  let child;
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill('SIGTERM');
      await exited;
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });

  // The real wrangler.jsonc, with only paths and the database identity replaced.
  const config = JSON.parse(readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  const assets = path.join(dir, 'dist');
  mkdirSync(assets);
  writeFileSync(path.join(assets, 'index.html'), '<h1>static page</h1>');
  config.main = path.join(ROOT, config.main);
  config.assets.directory = assets;
  config.d1_databases = [{ ...config.d1_databases[0], database_name: DB_NAME, database_id: DB_NAME }];
  const configPath = path.join(dir, 'wrangler.json');
  writeFileSync(configPath, JSON.stringify(config));

  const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: path.join(dir, 'logs') };
  for (const key of Object.keys(env)) {
    if (/^(CLOUDFLARE|CF)_/.test(key)) delete env[key];
  }
  const shared = ['--config', configPath, '--local', '--persist-to', path.join(dir, 'state')];
  const d1 = async (...args) => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [WRANGLER, 'd1', 'execute', DB_NAME, ...shared, '--json', ...args],
      { cwd: dir, env },
    );
    return JSON.parse(stdout);
  };
  await d1('--file', path.join(ROOT, 'db/schema.sql'));

  const origin = `http://127.0.0.1:${await freePort()}`;
  let log = '';
  child = spawn(
    process.execPath,
    [WRANGLER, 'dev', ...shared, '--ip', '127.0.0.1', '--port', new URL(origin).port, '--inspector-port', String(await freePort())],
    { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (log += chunk));
  await waitUntilReady(child, origin, () => log);

  assert.match(await (await fetch(origin)).text(), /static page/);

  const hit = (body, from = origin) =>
    fetch(`${origin}/api/hit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: from },
      body: JSON.stringify(body),
    });
  const download = { slug: SLUG, event: 'download', variant: '3840x2160' };
  assert.equal((await hit(download)).status, 204);
  assert.equal((await hit(download)).status, 204);
  assert.equal((await hit({ slug: SLUG, event: 'save' })).status, 204);
  assert.equal((await hit({ slug: 'not-a-wallpaper', event: 'save' })).status, 400);
  assert.equal((await hit(download, 'https://evil.example')).status, 403);
  assert.equal((await fetch(`${origin}/api/hit`)).status, 405);
  assert.equal((await fetch(`${origin}/api/stats`)).status, 404);

  // Grouping by everything except the day keeps this correct across UTC midnight.
  const [{ results }] = await d1(
    '--command',
    'SELECT slug, event, variant, SUM(count) AS hits FROM events_daily GROUP BY slug, event, variant ORDER BY event',
  );
  assert.deepEqual(results, [
    { slug: SLUG, event: 'download', variant: '3840x2160', hits: 2 },
    { slug: SLUG, event: 'save', variant: '', hits: 1 },
  ]);
});
