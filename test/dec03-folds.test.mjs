import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('fold.css is imported only on wallpaper detail, /guides/, and /matching/ — never Base.astro', () => {
  assert.doesNotMatch(read('src/layouts/Base.astro'), /fold\.css/, 'Base.astro must not import fold.css');
  assert.match(read('src/pages/wallpaper/[slug].astro'), /fold\.css/);
  assert.match(read('src/pages/guides/index.astro'), /fold\.css/);
  assert.match(read('src/pages/matching.astro'), /fold\.css/);
});

test('Built /guides/ keeps all guides in HTML with 24 visible initially and dynamic group counts', (t) => {
  const htmlPath = path.join(DIST, 'guides', 'index.html');
  if (!fs.existsSync(htmlPath)) {
    return t.skip('dist/ not built yet');
  }

  const guidesDir = path.join(ROOT, 'src', 'content', 'guides');
  const guideFiles = fs.readdirSync(guidesDir).filter((f) => f.endsWith('.md'));
  const groupCounts = { Phone: 0, Desktop: 0, Tips: 0 };
  for (const f of guideFiles) {
    const raw = fs.readFileSync(path.join(guidesDir, f), 'utf8');
    const m = raw.match(/^group:\s*"?(Phone|Desktop|Tips)"?/m);
    assert.ok(m, `Missing group in ${f}`);
    groupCounts[m[1]]++;
  }

  const html = fs.readFileSync(htmlPath, 'utf8');
  const allCards = html.match(/<a class="guide-card"/g) ?? [];
  assert.equal(allCards.length, guideFiles.length, `Expected ${guideFiles.length} total guide cards in HTML`);

  const foldBlocks = [...html.matchAll(/<details class="fold guides-more">([\s\S]*?)<\/details>/g)];
  assert.equal(foldBlocks.length, 3, 'Expected 3 folded guide groups');

  const foldedCount = foldBlocks.reduce(
    (sum, m) => sum + ((m[1].match(/<a class="guide-card"/g) ?? []).length),
    0,
  );
  const visibleCount = allCards.length - foldedCount;
  assert.equal(visibleCount, 24, 'Expected 24 visible guide cards outside <details>');
  assert.equal(foldedCount, guideFiles.length - 24, 'Expected remaining guides inside <details>');

  assert.ok(
    html.includes(`Show all ${groupCounts.Phone} phone &amp; tablet guides`),
    `Missing dynamic Phone button for ${groupCounts.Phone} guides`,
  );
  assert.ok(
    html.includes(`Show all ${groupCounts.Desktop} desktop &amp; laptop guides`),
    `Missing dynamic Desktop button for ${groupCounts.Desktop} guides`,
  );
  assert.ok(
    html.includes(`Show all ${groupCounts.Tips} tips &amp; fixes`),
    `Missing dynamic Tips button for ${groupCounts.Tips} guides`,
  );
});

test('Built /matching/ keeps all active pairs in HTML with 8 visible initially and lazy-loaded folded sets', (t) => {
  const htmlPath = path.join(DIST, 'matching', 'index.html');
  if (!fs.existsSync(htmlPath)) {
    return t.skip('dist/ not built yet');
  }

  const html = fs.readFileSync(htmlPath, 'utf8');
  const allSets = html.match(/<li class="match-set"/g) ?? [];
  assert.ok(allSets.length >= 47, `Expected at least 47 matching sets, got ${allSets.length}`);

  const foldMatch = html.match(/<details class="fold match-more"[^>]*>([\s\S]*?)<\/details>/);
  assert.ok(foldMatch, 'Expected <details class="fold match-more"> in /matching/');

  const foldedSets = foldMatch[1].match(/<li class="match-set"/g) ?? [];
  const visibleSets = allSets.length - foldedSets.length;
  assert.equal(visibleSets, 8, 'Expected 8 visible sets outside <details>');
  assert.equal(foldedSets.length, allSets.length - 8, 'Expected remaining sets inside <details>');
  assert.ok(
    foldMatch[1].includes(`Show ${foldedSets.length} more sets`),
    `Missing dynamic count "Show ${foldedSets.length} more sets"`,
  );
  assert.doesNotMatch(foldMatch[1], /loading="eager"/, 'Folded matching sets must remain loading="lazy"');
});

test('Built wallpaper pages keep all 14 tools, setup pack disclosure, and About above .wp-folds', (t) => {
  const slug = 'dolomites-alpine-spire-twilight-mist-4k';
  const htmlPath = path.join(DIST, 'wallpaper', slug, 'index.html');
  if (!fs.existsSync(htmlPath)) {
    return t.skip('dist/ not built yet');
  }

  const html = fs.readFileSync(htmlPath, 'utf8');
  const toolsMatch = html.match(/<details[^>]*id="wp-tools"[^>]*>([\s\S]*?)<\/details>/);
  assert.ok(toolsMatch, 'Expected #wp-tools disclosure on wallpaper page');
  const toolLinks = toolsMatch[1].match(/class="tqd-pill/g) ?? [];
  assert.equal(toolLinks.length, 14, 'Expected all 14 tool links in HTML without JS');

  assert.match(html, /<details[^>]*id="wp-pack"/, 'Expected #wp-pack disclosure on non-motivation wallpaper');
  const storyPos = html.indexOf('class="wp-story"');
  const foldsPos = html.indexOf('class="wp-folds"');
  assert.ok(storyPos > 0 && foldsPos > storyPos, 'Expected .wp-story before .wp-folds');
});
