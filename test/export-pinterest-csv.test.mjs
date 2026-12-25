import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CSV_FORMATS,
  PINTEREST_LIMITS,
  appendUtmParams,
  assignPublishSchedule,
  buildSetupPackRow,
  classifyWallpaperBoard,
  csvEscapeCell,
  fitMaxLength,
  interleaveByBoard,
  loadCatalogAndBuildRows,
  sanitizeCsvCell,
  serializePinterestCsv,
} from '../scripts/export-pinterest-csv.mjs';
import { isMangaInkWallpaper, isMotivationItem } from '../src/lib/wallpaper-predicates.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const RETIRED = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'retired.json'), 'utf8')));

/** Minimal RFC 4180 CSV parser to verify every generated row has exact column count and unescapes cleanly. */
function parseCsv(csvText) {
  const text = csvText.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

test('csvEscapeCell & sanitizeCsvCell follow RFC 4180 and neutralize CSV formula injection', () => {
  assert.equal(sanitizeCsvCell('=HYPERLINK("http://evil")'), '\'=HYPERLINK("http://evil")');
  assert.equal(sanitizeCsvCell('+1+1'), "'+1+1");
  assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('-cmd'), "'-cmd");
  assert.equal(sanitizeCsvCell('-42.5'), '-42.5'); // pure numeric preserved
  assert.equal(csvEscapeCell('Hello, "World"\nLine2'), '"Hello, ""World"" Line2"');
});

test('fitMaxLength trims strictly within Pinterest bounds at word boundaries', () => {
  const long =
    '4K Desktop & MacBook Wallpaper: Dramatic Misty Alpine Dolomites Ridge Under Golden Sunrise Clouds and Reflections';
  const fitted = fitMaxLength(long, PINTEREST_LIMITS.titleMax);
  assert.ok(fitted.length <= PINTEREST_LIMITS.titleMax, `Expected <= 100, got ${fitted.length}`);
  assert.ok(!/[\s–—|:;,.-]$/.test(fitted));
  assert.ok(!fitted.endsWith('Refl'), 'Should cut cleanly at word boundary');
});

test('classifyWallpaperBoard strictly isolates motivation quotes and monochrome manga-ink', () => {
  const quoteWp = {
    id: 'quote-discipline-phone',
    data: {
      title: 'Discipline Quote',
      description: 'Snowy minimal discipline quote',
      category: 'motivation',
      orientation: 'portrait',
      width: 1440,
      height: 3120,
      color: '#050505',
      tags: ['motivation', 'amoled', 'winter', 'cars'],
    },
  };
  const mangaWp = {
    id: 'monochrome-ronin-4k',
    data: {
      title: 'Ink Silhouette Ronin',
      description: 'High-contrast manga ink illustration',
      category: 'illustration',
      orientation: 'landscape',
      width: 3840,
      height: 2160,
      color: '#000000',
      tags: ['manga-ink', 'amoled', 'dark'],
    },
  };
  const dualWp = {
    id: 'alpine-dual-32x9',
    data: {
      title: 'Alpine Lake Dual 32:9',
      description: '32:9 panorama',
      category: 'nature',
      orientation: 'landscape',
      width: 5120,
      height: 1440,
      color: '#1b2632',
      tags: ['dual-monitor', '32:9', 'nature'],
    },
  };
  const amoledPhoneWp = {
    id: 'obsidian-eclipse-phone',
    data: {
      title: 'Obsidian Eclipse',
      description: 'True black OLED',
      category: 'dark',
      orientation: 'portrait',
      width: 1440,
      height: 3120,
      color: '#000000',
      family: 'black',
      tags: ['amoled', 'oled', 'minimal'],
    },
  };

  assert.equal(classifyWallpaperBoard(quoteWp), 'Motivation & Quote Wallpapers');
  assert.equal(classifyWallpaperBoard(mangaWp), 'Monochrome Manga & Ink Wallpapers');
  assert.equal(classifyWallpaperBoard(dualWp), 'Ultrawide 21:9 & Dual-Monitor 32:9 Wallpapers');
  assert.equal(classifyWallpaperBoard(amoledPhoneWp), 'Pure Black AMOLED iPhone Wallpapers');
});

test('loadCatalogAndBuildRows exports all active wallpapers + matching pairs + live collections with strict Pinterest compliance', () => {
  const expectedActive = fs
    .readdirSync(path.join(ROOT, 'src', 'content', 'wallpapers'))
    .filter((f) => f.endsWith('.json') && !RETIRED.has(f.replace(/\.json$/, ''))).length;
  assert.ok(expectedActive >= 786, `Expected >=786 active wallpapers, got ${expectedActive}`);

  const { rows, stats } = loadCatalogAndBuildRows({
    scheduleStart: '2027-01-01',
    pinsPerDay: 5,
  });

  assert.equal(stats.activeWallpapersCount, expectedActive, `Should load all ${expectedActive} active wallpapers`);
  assert.equal(stats.countsByType.wallpaper, expectedActive, `Should export all ${expectedActive} active wallpapers`);
  assert.ok(stats.countsByType['matching-pair'] >= 40, 'Should export active matching desktop+phone setup pairs');
  assert.ok(stats.countsByType.collection >= 30, 'Should export live curated collections');
  assert.equal(stats.nativePinPct, 100, 'Every exported row should resolve to a verified native pin.jpg');
  assert.ok(stats.maxTitleLen <= PINTEREST_LIMITS.titleMax);
  assert.ok(stats.maxDescLen <= PINTEREST_LIMITS.descriptionMax);
  assert.ok(stats.maxAltLen <= PINTEREST_LIMITS.altTextMax);

  const seenKeys = new Set();
  for (const row of rows) {
    assert.ok(row.title.length >= 10 && row.title.length <= 100, `Title length out of bounds: ${row.title}`);
    assert.ok(
      row.description.length >= 40 && row.description.length <= 500,
      `Description length out of bounds (${row.description.length}): ${row.slug}`,
    );
    assert.ok(row.altText.length >= 15 && row.altText.length <= 500, `Alt text out of bounds: ${row.slug}`);
    assert.ok(row.boardName.length >= 4, `Board name missing for ${row.slug}`);
    assert.ok(row.keywords.split(',').length >= 3, `Keywords missing for ${row.slug}`);
    assert.match(row.destinationUrl, /^https:\/\/prettyscreens\.com\//);
    assert.match(row.mediaUrl, /^https:\/\/img\.prettyscreens\.com\/wallpapers\/[^/]+\/pin\.jpg$/);
    assert.match(row.pinPath, /^\/wallpapers\/[^/]+\/pin\.jpg$/);
    assert.match(row.publishDate, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    if (row.itemType === 'wallpaper') {
      assert.equal(RETIRED.has(row.slug), false, `Retired wallpaper leaked into Pinterest CSV: ${row.slug}`);
    }
    const key = `${row.itemType}:${row.slug}`;
    assert.equal(seenKeys.has(key), false, `Duplicate row key: ${key}`);
    seenKeys.add(key);
  }

  // Verify strict isolation of motivation & manga items on live catalog
  const wpFiles = fs.readdirSync(path.join(ROOT, 'src', 'content', 'wallpapers')).filter((f) => f.endsWith('.json'));
  const wpById = new Map(
    wpFiles.map((f) => [
      f.replace(/\.json$/, ''),
      JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'content', 'wallpapers', f), 'utf8')),
    ]),
  );
  for (const row of rows) {
    if (row.itemType !== 'wallpaper') continue;
    const wp = { id: row.slug, data: wpById.get(row.slug) };
    if (isMotivationItem(wp)) {
      assert.equal(row.boardName, 'Motivation & Quote Wallpapers');
    } else if (isMangaInkWallpaper(wp)) {
      assert.equal(row.boardName, 'Monochrome Manga & Ink Wallpapers');
    } else {
      assert.notEqual(row.boardName, 'Motivation & Quote Wallpapers');
      assert.notEqual(row.boardName, 'Monochrome Manga & Ink Wallpapers');
    }
  }
});

test('interleaveByBoard and assignPublishSchedule distribute boards evenly over multi-month drip calendar', () => {
  const sample = [
    { slug: 'a1', boardName: 'Board A' },
    { slug: 'a2', boardName: 'Board A' },
    { slug: 'a3', boardName: 'Board A' },
    { slug: 'b1', boardName: 'Board B' },
    { slug: 'b2', boardName: 'Board B' },
    { slug: 'c1', boardName: 'Board C' },
  ];
  const mixed = interleaveByBoard(sample);
  assert.deepEqual(
    mixed.map((r) => r.slug),
    ['a1', 'b1', 'c1', 'a2', 'b2', 'a3'],
  );

  const scheduled = assignPublishSchedule(mixed, { startDate: '2027-02-01', pinsPerDay: 3 });
  assert.equal(scheduled[0].publishDate, '2027-02-01T14:00:00');
  assert.equal(scheduled[1].publishDate, '2027-02-01T18:00:00');
  assert.equal(scheduled[2].publishDate, '2027-02-01T22:00:00');
  assert.equal(scheduled[3].publishDate, '2027-02-02T14:00:00');

  assert.throws(() => assignPublishSchedule(mixed, { startDate: '01-02-2027' }), /Invalid --schedule-start/);
});

test('dedicated Setup Packs JSON auto-discovery and UTM params work cleanly', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prettyscreens-packs-'));
  try {
    const packsFile = path.join(tmpDir, 'setup-packs.json');
    const firstActiveWp = fs
      .readdirSync(path.join(ROOT, 'src', 'content', 'wallpapers'))
      .find((f) => f.endsWith('.json') && !RETIRED.has(f.replace(/\.json$/, '')))
      .replace(/\.json$/, '');

    fs.writeFileSync(
      packsFile,
      JSON.stringify([
        {
          slug: 'obsidian-desk-kit-01',
          title: 'Obsidian OLED Desk & iPhone Setup Pack',
          description: 'Coordinated pitch-black 4K desktop, 32:9 dual-monitor, and iPhone AMOLED kit.',
          coverSlug: firstActiveWp,
          category: 'dark',
          tags: ['amoled', 'oled-desk', 'minimal-setup'],
          items: [firstActiveWp, firstActiveWp],
        },
      ]),
    );

    const { rows, stats } = loadCatalogAndBuildRows({
      include: ['packs'],
      packsFile,
      utm: { utm_source: 'pinterest', utm_medium: 'social' },
    });

    assert.equal(rows.length, 1);
    assert.equal(stats.countsByType['setup-pack'], 1);
    assert.equal(rows[0].boardName, 'Desk & Phone Wallpaper Setup Packs');
    assert.match(rows[0].destinationUrl, /\/setup-packs\/obsidian-desk-kit-01\/\?utm_source=pinterest&utm_medium=social$/);
    assert.match(rows[0].mediaUrl, new RegExp(`/wallpapers/${firstActiveWp}/pin\\.jpg$`));
    assert.ok(rows[0].title.length <= 100);
    assert.ok(rows[0].description.length <= 500);

    // Direct buildSetupPackRow with custom external mediaUrl and appendUtmParams hash preservation
    const urlWithHash = appendUtmParams('https://prettyscreens.com/matching/#demo', { utm_source: 'pinterest' });
    assert.equal(urlWithHash, 'https://prettyscreens.com/matching/?utm_source=pinterest#demo');

    const row = buildSetupPackRow(
      {
        slug: 'nordic-pack',
        title: 'Nordic Calm Kit',
        description: 'Minimal Nordic workspace setup.',
        mediaUrl: 'https://img.prettyscreens.com/packs/nordic-pack/pin.jpg',
        tags: ['nordic', 'minimal'],
      },
      { baseUrl: 'https://prettyscreens.com', imageBase: 'https://img.prettyscreens.com', mediaManifest: {}, bySlug: new Map(), utm: {} },
    );
    assert.ok(row);
    assert.equal(row.hasNativePin, true);
    assert.equal(row.pinPath, '/packs/nordic-pack/pin.jpg');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('serializePinterestCsv and CLI produce valid RFC 4180 CSV across bulk, pinterest, and tailwind formats', () => {
  const { rows } = loadCatalogAndBuildRows({ scheduleStart: '2027-01-01', pinsPerDay: 5 });
  const slice = rows.slice(0, 25);

  for (const format of Object.keys(CSV_FORMATS)) {
    const csv = serializePinterestCsv(slice, { format, bom: format === 'pinterest' });
    if (format === 'pinterest') assert.ok(csv.startsWith('\uFEFF'), 'BOM should be prepended when requested');
    const parsed = parseCsv(csv);
    assert.equal(parsed.length, slice.length + 1, `Row count mismatch for format=${format}`);
    const expectedCols = CSV_FORMATS[format].length;
    assert.deepEqual(
      parsed[0],
      CSV_FORMATS[format].map((c) => c.header),
    );
    for (let i = 1; i < parsed.length; i++) {
      assert.equal(parsed[i].length, expectedCols, `Column count mismatch at row ${i} (${format})`);
    }
  }

  // End-to-end CLI smoke test to temp file
  const tmpOut = path.join(os.tmpdir(), `prettyscreens-pin-cli-${Date.now()}.csv`);
  try {
    const stdout = execFileSync(
      process.execPath,
      [
        path.join(ROOT, 'scripts', 'export-pinterest-csv.mjs'),
        '--format=pinterest',
        '--schedule-start=2027-01-01',
        '--pins-per-day=6',
        '--out',
        tmpOut,
      ],
      { encoding: 'utf8' },
    );
    assert.match(stdout, new RegExp(`Exported ${rows.length} Pinterest pins`));
    const parsedCli = parseCsv(fs.readFileSync(tmpOut, 'utf8'));
    assert.equal(parsedCli.length, rows.length + 1); // 1 header + all active pin rows
    assert.equal(parsedCli[0].length, 8);
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
});
