#!/usr/bin/env node
// Local static server benchmark for key routes: npm run bench
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { ROOT } from './lib.mjs';

const DIST = path.join(ROOT, 'dist');
if (!fs.existsSync(DIST)) {
  console.error('✗ dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(DIST, urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  res.writeHead(200);
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const routes = ['/', '/discover/', '/create/', '/search/', '/search-index.json'];

console.log(`=== Wallpaper Haven Local Benchmark (dist/) ===`);
for (const route of routes) {
  const t0 = performance.now();
  const r = await fetch(`http://127.0.0.1:${port}${route}`);
  const buf = await r.arrayBuffer();
  const ms = (performance.now() - t0).toFixed(2);
  console.log(`  ${route.padEnd(20)} ${r.status} | ${(buf.byteLength / 1024).toFixed(1).padStart(7)} KB | ${ms} ms`);
}

server.close();
