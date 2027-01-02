import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const walk = (dir) =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    return e.isDirectory() ? walk(rel) : /\.(md|astro|ts)$/.test(e.name) ? [rel] : [];
  });
const TEXTS = [...walk('src/content/guides'), ...walk('src/content/tool-copy'), ...walk('src/pages'), ...walk('src/lib')];

const offenders = (pattern) =>
  TEXTS.flatMap((file) =>
    read(file)
      .split('\n')
      .flatMap((line, i) => (!/^\s*\/\//.test(line) && pattern.test(line) ? [`${file}:${i + 1}`] : [])),
  );

test('Texts only name wallpaper page controls that exist (B-28)', () => {
  const palette = read('src/components/wallpaper/Palette.astro');
  const panel = read('src/components/wallpaper/DownloadPanel.astro');
  // The labels the texts rely on. If one is renamed, the guides have to change with it.
  for (const label of ['>iPhone</button>', '>Icons</button>', 'Colors &amp; Dim', 'Frost blur', 'Download Styled JPG']) {
    assert.ok(palette.includes(label), `Palette.astro no longer has "${label}"`);
  }
  for (const label of ['More sizes', 'Fit my screen exactly']) {
    assert.ok(panel.includes(label), `DownloadPanel.astro no longer has "${label}"`);
  }

  // "Customize" opens Wallpaper Maker; Dim and Frost blur are under "Colors & Dim".
  assert.deepEqual(offenders(/\*\*Customize\*\*.*\*\*(?:Dim|Frost blur)\*\*/), []);
  // The preview tabs are Original, iPhone, Desktop, Dual 32:9 and Triple 48:9.
  assert.deepEqual(offenders(/Customize → (?:iPad|Phone|Android)|\*\*(?:Phone|Android|iPad) → (?:Icons|Lock)/), []);
  // Old names of the "More sizes" panel and its first option.
  assert.deepEqual(offenders(/Crop to fit|in the Size menu|More sizes → My screen/), []);
});

test('Texts use the current Wallpaper Maker tab names (B-28)', () => {
  const maker = read('src/components/Maker.astro');
  const tabs = [...maker.matchAll(/id="mk-tab-[a-z]+">([^<]+)</g)].map((m) => m[1].replace('&amp;', '&'));
  assert.deepEqual(tabs, ['Background', 'Size & crop', 'Effects', 'Text']);

  const guide = read('src/content/guides/add-text-to-wallpaper.md');
  const list = guide.slice(guide.indexOf('It has four tabs:')).match(/^\d\. \*\*([^*:]+):\*\*/gm).slice(0, 4);
  assert.deepEqual(list.map((l) => l.match(/\*\*([^*:]+):/)[1]), tabs);
  assert.deepEqual(offenders(/\*\*(?:\d\. )?(?:Size & Crop|Look)\*\*|\*\*\d\. (?:Photo|Text)\*\*/), []);
});

test('Texts do not promise an iPad size that no picture or menu offers (B-29)', () => {
  const dir = path.join(ROOT, 'src/content/wallpapers');
  const withTabletFile = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).filter((f) =>
    JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).downloads.some(
      (d) => Math.min(d.width, d.height) === 2048 && Math.max(d.width, d.height) === 2732,
    ),
  );
  assert.deepEqual(withTabletFile, [], 'Pictures with an iPad file exist now: the iPad texts can be updated');
  assert.deepEqual(
    offenders(/iPad \/ tablet\b.*(?:size|file|2048)|2048×2732 tablet files|iPad pictures \(2048|(?:iPhone, )?Android, (?:and )?iPad(?: sizes|, 4K)/),
    [],
  );
  assert.ok(read('src/content/guides/ipad.md').includes("**Fit my screen exactly** is an upright cut of the same picture"));
});
