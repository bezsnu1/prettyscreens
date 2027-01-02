// B-02: the site measures how black a picture is, but it has no data that turns that
// share into a battery or power saving, so no page or tool may show such a percentage.
// The Purdue dark-mode study quoted in guides (named and linked) is not affected.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBlackVerdict } from '../src/lib/amoled-checker.ts';
import { computeTrueBlackFromPixels, getAllAmoledScores, getAmoledScore } from '../src/lib/amoled-score.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CLAIM = /%\s*(?:est\.?\s*)?(?:(?:oled|display|battery|power|energy)\s+)+(?:sav|reduc)|%\s*saved|battery[- ]saver score|ultra saver|power verdict/i;

const walk = (dir, ext) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p, ext) : ext.test(e.name) ? [p] : [];
  });

test('the claim pattern catches every wording that was removed', () => {
  for (const old of [
    '~55% OLED saved',
    '91% True Black · ~55% battery saver',
    '91% True Black · ~55% OLED battery saver',
    '~41% est. display power saved on OLED screens',
    'Modest ~6% OLED savings',
    'Mostly dark gray (~1% saved now)',
    'AMOLED True Black Battery Saver Score',
    'ESTIMATED OLED POWER VERDICT',
  ]) assert.match(old, CLAIM);
  assert.doesNotMatch('91% True Black', CLAIM);
});

test('AMOLED score data and pixel analysis carry only measured black shares', () => {
  for (const [slug, entry] of Object.entries(getAllAmoledScores())) {
    assert.deepEqual(Object.keys(entry).sort(), ['pb', 'tb'], slug);
  }
  const res = computeTrueBlackFromPixels(new Uint8ClampedArray([0, 0, 0, 255, 200, 200, 200, 255]), 4);
  assert.equal(res.trueBlackPct, 50);
  assert.ok(!Object.keys(res).some((k) => /sav|battery|power/i.test(k)));
});

test('AMOLED Checker verdict describes the black share without a saving at every level', () => {
  for (let pure = 0; pure <= 100; pure++) {
    for (const near of [0, 3.9, 4, 8, 30]) {
      if (pure + near > 100) continue;
      for (const threshold of [0, 8]) {
        const { text } = buildBlackVerdict(pure, near, threshold);
        assert.doesNotMatch(text, /sav|battery|power/i);
        // The only percentage allowed is the measured near-black share.
        for (const [, n] of text.matchAll(/([\d.]+)%/g)) assert.equal(n, near.toFixed(1));
      }
    }
  }
  assert.equal(buildBlackVerdict(70, 0).tone, 'ready');
  assert.equal(buildBlackVerdict(45, 0).tone, 'ready');
  assert.equal(buildBlackVerdict(20, 0).tone, 'good');
  assert.equal(buildBlackVerdict(19.9, 0).tone, 'neutral');
});

test('source files show no unsourced battery or power saving percentage', () => {
  const files = walk(path.join(ROOT, 'src'), /\.(astro|ts|mjs|js|json|md|css)$/);
  assert.ok(files.length > 500);
  const bad = files.filter((f) => CLAIM.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  assert.deepEqual(bad, []);
});

test('built wallpaper pages keep the true black share and drop the saving', (t) => {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(dist)) return t.skip('dist/ not built');
  let checked = 0;
  for (const slug of Object.keys(getAllAmoledScores())) {
    const file = path.join(dist, 'wallpaper', slug, 'index.html');
    const score = getAmoledScore(slug);
    if (!score || !fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    assert.ok(html.includes(`${score.tb}% True Black`), `${slug} lost its true black share`);
    checked++;
  }
  assert.ok(checked >= 50, `only ${checked} wallpaper pages checked`);
  const bad = walk(dist, /\.(html|js|json|txt|xml)$/)
    .filter((f) => CLAIM.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(dist, f));
  assert.deepEqual(bad, []);
});
