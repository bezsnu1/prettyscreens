import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const guideDir = path.join(root, 'src/content/guides');
const guides = fs.readdirSync(guideDir)
  .filter((name) => name.endsWith('.md'))
  .map((name) => ({ name, md: read(`src/content/guides/${name}`) }));
const sentences = (md) => md.split(/\n|(?<=[.!?])\s+/);

test('Guides do not promise PNG downloads while every download is a JPG (B-30)', () => {
  const dir = path.join(root, 'src/content/wallpapers');
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    for (const d of JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')).downloads) {
      assert.match(d.file, /\.jpe?g$/i, `${name}: a download is no longer a JPG, so review the PNG advice`);
    }
  }
  // "Save the download as PNG" is fine. A ready PNG to download or to start from does not exist.
  const promise = /\bdownload(?! as )[^.]{0,30}\blossless png|lossless png (?:downloads|masters?\b)|(?:native|true) `?\d{4}×\d{4}`?[^.]{0,20}\bPNGs?\b|\bnative PNG|<td>\d{4}×\d{4} PNG/i;
  const bad = [];
  for (const { name, md } of guides) {
    for (const s of sentences(md)) if (promise.test(s)) bad.push(`${name}: ${s.trim().slice(0, 160)}`);
  }
  assert.deepEqual(bad, []);
});

test('Banding example matches the colors a real 8-bit gradient has (B-31)', () => {
  const md = read('src/content/guides/4k-wallpaper-compression-avoiding-gradient-banding-hdr.md');
  const line = md.split('\n').find((l) => l.includes('a calm twilight horizon'));
  const [from, to] = [...line.matchAll(/RGB (\d+), (\d+), (\d+)/g)].map((m) => m.slice(1, 4).map(Number));
  const width = 3840;
  const runs = [];
  let last = '';
  for (let x = 0; x < width; x++) {
    const color = from.map((v, i) => Math.round(v + ((to[i] - v) * x) / (width - 1))).join();
    if (color === last) runs[runs.length - 1]++;
    else runs.push(1);
    last = color;
  }
  const said = (re) => Number(line.match(re)?.[1]);
  assert.equal(said(/\*\*(\d+) different colors/), runs.length);
  assert.equal(said(/about (\d+) pixels wide on average/), Math.round(width / runs.length));
  assert.ok(Math.abs(said(/widest is about (\d+)/) - Math.max(...runs)) <= 5);
  assert.deepEqual(
    [said(/red rises by (\d+)/), said(/green by (\d+)/), said(/blue by (\d+)/)],
    to.map((v, i) => v - from[i])
  );
});

test('Guides send icon checks to the tool that draws icons (B-32)', () => {
  const maker = read('src/components/Maker.astro');
  assert.match(maker, /<summary>Preview &amp; format<\/summary>/);
  assert.match(maker, /data-mockup="desktop"[^>]*>Desktop icons</);
  const bad = [];
  let named = 0;
  for (const { name, md } of guides) {
    for (const s of sentences(md)) {
      if (s.includes('**Preview & format → Desktop icons**')) named++;
      if (s.includes('/tools/desktop-icon-organizer/') && /readab|contrast|clarity|test |sit over|labels/i.test(s)) {
        bad.push(`${name}: ${s.trim().slice(0, 160)}`);
      }
    }
  }
  assert.deepEqual(bad, [], 'Desktop Icon Organizer draws labeled zones, not icons');
  assert.ok(named >= 5);
});

test('Guides do not promise notifications in the lock screen tools (B-32)', () => {
  const tools = read('src/scripts/lock-screen-preview.ts') + read('src/pages/tools/depth-effect-crop-checker.astro');
  assert.doesNotMatch(tools, /notification/i, 'A tool now mentions notifications, so review the guides');
  const bad = [];
  for (const { name, md } of guides) {
    for (const s of sentences(md)) {
      if (/Lock Screen Preview|Depth Effect Checker/.test(s) && /notification/i.test(s)) bad.push(`${name}: ${s.trim().slice(0, 160)}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('Old tablet guide cites the fire brigade only for the steps its page gives', () => {
  const lines = read('src/content/guides/old-tablet-photo-frame.md').split('\n').filter((l) => l.includes('london-fire.gov.uk'));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^1\. \*\*Stop charging it at once and turn it off\.\*\*/);
  assert.doesNotMatch(lines[0], /smoke/);
});

test('Every registry tip says how to back up and how to undo it', () => {
  const bad = [];
  let tips = 0;
  for (const { name, md } of guides) {
    for (const line of md.split('\n').filter((l) => l.includes('JPEGImportQuality'))) {
      tips++;
      if (!/File → Export/.test(line) || !/delete (?:the value|`JPEGImportQuality`)/.test(line)) bad.push(`${name}: ${line.slice(0, 120)}`);
    }
  }
  assert.ok(tips > 0);
  assert.deepEqual(bad, []);
});

test('Screen Size Finder lists the real iPad Pro 11 and 13 sizes', () => {
  const row = read('src/pages/tools/screen-resolution.astro').split('\n').find((l) => l.includes(`device: 'iPad Pro 11" / 13"'`));
  assert.match(row, /physical: '1668 × 2388 or 1668 × 2420 \/ 2064 × 2752'/);
  assert.match(read('src/lib/tools-math.ts'), /\[2064, 2752\], \/\/ iPad Pro 13"/);
});

test('Long paths in guide text wrap on phones', () => {
  assert.match(read('src/styles/guide-tables.css'), /\.prose code \{\s*overflow-wrap: break-word;/);
  assert.match(read('src/pages/guides/[slug].astro'), /styles\/guide-tables\.css/);
});
