import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const HOME = path.join(ROOT, 'dist', 'index.html');
const grid = fs.readFileSync(path.join(ROOT, 'src/components/Grid.astro'), 'utf8');
const base = fs.readFileSync(path.join(ROOT, 'src/layouts/Base.astro'), 'utf8');
const index = fs.readFileSync(path.join(ROOT, 'src/pages/index.astro'), 'utf8');
const LEAD_MEDIA = Object.fromEntries(
  ['phone', 'desktop'].map((screen) => [screen, index.match(new RegExp(`LEAD_MEDIA = \\{[^}]*?\\b${screen}: '([^']+)'`))?.[1]]),
);
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

const runLeadScript = (screen) => {
  const code = grid.match(/\{deviceDefault && \(\s*<script is:inline>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(code, 'Grid.astro must keep the inline script that picks the lead cards');
  const cards = ['desktop', 'phone', 'ultrawide', 'dual', 'triple'].flatMap((bucket) =>
    [0, 1, 2].map((n) => {
      const attrs = new Map([['fetchpriority', 'low']]);
      return {
        bucket, n, attrs, loading: 'lazy',
        setAttribute: (k, v) => attrs.set(k, v),
        removeAttribute: (k) => attrs.delete(k),
      };
    }),
  );
  vm.runInNewContext(code, {
    document: {
      documentElement: { getAttribute: (k) => (k === 'data-home-screen' ? screen : null) },
      querySelectorAll: (sel) => cards.filter((c) => c.bucket === sel.match(/data-screen-bucket="(\w+)"/)?.[1]),
    },
  });
  return cards;
};

test('Homepage lead script makes exactly two cards eager, only for the current screen', () => {
  for (const [saved, bucket] of [['phone', 'phone'], ['desktop', 'desktop'], ['ultrawide', 'ultrawide'], ['dual', 'dual'], ['triple', 'triple'], [null, 'desktop']]) {
    const cards = runLeadScript(saved);
    const eager = cards.filter((c) => c.loading === 'eager');
    assert.deepEqual(eager.map((c) => `${c.bucket}${c.n}`), [`${bucket}0`, `${bucket}1`]);
    assert.equal(eager[0].attrs.get('fetchpriority'), bucket === 'phone' ? 'high' : undefined);
    assert.equal(eager[1].attrs.has('fetchpriority'), false);
  }
});

// Runs the real profile expression from Base.astro and the real preload media on the same screens.
test('Lead preload limits match the screen profile limits in Base.astro', () => {
  const expr = base.match(/const det = ([^;]+);/)?.[1];
  assert.ok(expr, 'Base.astro must keep the screen profile expression');
  assert.match(base, /const sw = [^;]*window\.screen\?\.width/);
  assert.match(base, /const sh = [^;]*window\.screen\?\.height/);
  const profile = vm.runInNewContext(`(r) => ${expr}`);
  const matches = (media, r) => media.split(' and ').every((part) => {
    const [, side, a, b] = part.match(/^\((min|max)-device-aspect-ratio: (\d+)\/(\d+)\)$/) ?? assert.fail(`Unexpected media: ${part}`);
    return side === 'min' ? r >= a / b : r <= a / b;
  });
  // Every ratio from 0.4 to 6 in steps of 0.001 covers both sides of each limit.
  for (let n = 400; n <= 6000; n++) {
    const r = n / 1000;
    for (const screen of ['phone', 'desktop']) {
      assert.equal(matches(LEAD_MEDIA[screen], r), profile(r) === screen, `${screen} preload disagrees with Base.astro at ratio ${r}`);
    }
  }
});

test('Built homepage has no eager gallery cards and preloads two leads per screen shape', (t) => {
  if (!fs.existsSync(HOME)) return t.skip('dist not built');
  const html = fs.readFileSync(HOME, 'utf8');
  const cards = [...html.matchAll(/<article class="card"[\s\S]*?<\/article>/g)].map((m) => m[0]);
  assert.ok(cards.length > 20, `Expected the homepage gallery, got ${cards.length} cards`);
  for (const card of cards) {
    const image = card.match(/<img class="card-img"[^>]*>/)?.[0] ?? '';
    assert.equal(attr(image, 'loading'), 'lazy');
    assert.ok(attr(image, 'src'), 'Cards need a real src so they show without JavaScript');
  }

  const head = html.slice(0, html.indexOf('</head>'));
  const preloads = [...head.matchAll(/<link rel="preload"[^>]*>/g)].map((m) => m[0]);
  for (const [bucket, media] of Object.entries(LEAD_MEDIA)) {
    const leads = cards.filter((c) => attr(c, 'data-screen-bucket') === bucket).slice(0, 2);
    assert.equal(leads.length, 2);
    leads.forEach((card, i) => {
      const source = card.match(/<source[^>]*type="image\/avif"[^>]*>/)?.[0] ?? '';
      const link = preloads.filter((p) => attr(p, 'imagesrcset') === attr(source, 'srcset'));
      assert.equal(link.length, 1, `Lead ${bucket} card ${i} needs exactly one preload`);
      // A different sizes or CORS mode would download the same card twice.
      assert.equal(attr(link[0], 'imagesizes'), attr(source, 'sizes'));
      assert.doesNotMatch(link[0], /crossorigin/);
      assert.equal(attr(link[0], 'media'), media);
      assert.equal(attr(link[0], 'fetchpriority'), bucket === 'phone' && i === 0 ? 'high' : undefined);
    });
  }
  assert.equal(preloads.filter((p) => p.includes('/thumb.avif 600w')).length, 4);
});
