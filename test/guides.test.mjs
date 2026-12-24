import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GUIDE_GROUPS,
  filterGuidePickQuery,
  isMotivationGuideWallpaper,
  resolveGuidePicks,
  sortGuides,
} from '../src/lib/guides.ts';
import { getStaticGuideDates, resolveGuideDates } from '../src/lib/guide-dates.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const GUIDES_DIR = path.join(ROOT, 'src', 'content', 'guides');
const WALLPAPERS_DIR = path.join(ROOT, 'src', 'content', 'wallpapers');
const RETIRED_PATH = path.join(ROOT, 'src', 'data', 'retired.json');

function loadActiveWallpapers() {
  const retired = new Set(JSON.parse(fs.readFileSync(RETIRED_PATH, 'utf8')));
  return fs
    .readdirSync(WALLPAPERS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const id = f.replace(/\.json$/, '');
      const data = JSON.parse(fs.readFileSync(path.join(WALLPAPERS_DIR, f), 'utf8'));
      return { id, data };
    })
    .filter((w) => !retired.has(w.id));
}

// Lightweight parser for our YAML frontmatter (top-level scalar strings/numbers + grid queries)
function loadGuideFiles() {
  const files = fs.readdirSync(GUIDES_DIR).filter((f) => f.endsWith('.md')).sort();
  return files.map((file) => {
    const id = file.replace(/\.md$/, '');
    const raw = fs.readFileSync(path.join(GUIDES_DIR, file), 'utf8');
    const parts = raw.split(/^---\r?\n/m);
    assert.ok(parts.length >= 3, `${file}: missing YAML frontmatter delimiters`);
    const fmText = parts[1];
    const body = parts.slice(2).join('---\n').trim();
    return { id, file, fmText, body };
  });
}

function getScalar(fmText, key) {
  const m = fmText.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  if (!m) return undefined;
  const v = m[1].trim();
  if (v.startsWith('"') && v.endsWith('"')) return JSON.parse(v);
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v;
}

function parseGridQueries(fmText) {
  if (!/^\s+mode:\s*"grid"/m.test(fmText)) return [];
  const qBlockMatch = fmText.match(/^\s+queries:\r?\n([\s\S]*?)(?=^[a-zA-Z]|$)/m);
  if (!qBlockMatch) return [];
  const lines = qBlockMatch[1].split(/\r?\n/);
  const queries = [];
  let cur = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const indent = line.match(/^(\s*)/)[1].length;
    if (indent < 4) break;
    const itemStart = line.match(/^\s{4}-\s+([a-zA-Z0-9_]+):\s*(.+)$/);
    if (itemStart) {
      cur = {};
      queries.push(cur);
      cur[itemStart[1]] = parseVal(itemStart[2]);
      continue;
    }
    const prop = line.match(/^\s{6}([a-zA-Z0-9_]+):\s*(.+)$/);
    if (prop && cur) {
      cur[prop[1]] = parseVal(prop[2]);
    }
  }
  return queries;
}

function parseVal(raw) {
  const v = raw.trim();
  if (v.startsWith('[')) return JSON.parse(v);
  if (v.startsWith('"') && v.endsWith('"')) return JSON.parse(v);
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

test('guides content collection has valid slugs, unique metadata, valid groups, and non-empty bodies', () => {
  const guides = loadGuideFiles();
  assert.ok(guides.length >= 83, `expected at least 83 guides, got ${guides.length}`);

  const validGroups = new Set(GUIDE_GROUPS.map((g) => g.key));
  const seenTitles = new Map();
  const seenDescs = new Map();
  const seenOrders = new Map();

  for (const g of guides) {
    assert.match(g.id, /^[a-z0-9-]+$/, `${g.file}: invalid guide slug`);
    assert.ok(g.body.length >= 100, `${g.file}: guide body is unexpectedly short`);

    const title = getScalar(g.fmText, 'title');
    const description = getScalar(g.fmText, 'description');
    const h1 = getScalar(g.fmText, 'h1');
    const lead = getScalar(g.fmText, 'lead');
    const breadcrumb = getScalar(g.fmText, 'breadcrumb');
    const group = getScalar(g.fmText, 'group');
    const badge = getScalar(g.fmText, 'badge');
    const indexTitle = getScalar(g.fmText, 'indexTitle');
    const summary = getScalar(g.fmText, 'summary');
    const order = getScalar(g.fmText, 'order');

    for (const [k, val] of Object.entries({ title, description, h1, lead, breadcrumb, badge, indexTitle, summary })) {
      assert.ok(typeof val === 'string' && val.trim().length > 0, `${g.file}: missing required field "${k}"`);
    }
    assert.ok(validGroups.has(group), `${g.file}: invalid group "${group}"`);
    assert.ok(Number.isInteger(order) && order > 0, `${g.file}: invalid order "${order}"`);

    assert.equal(seenTitles.has(title), false, `${g.file}: duplicate title with ${seenTitles.get(title)}`);
    seenTitles.set(title, g.file);
    assert.equal(seenDescs.has(description), false, `${g.file}: duplicate description with ${seenDescs.get(description)}`);
    seenDescs.set(description, g.file);
    assert.equal(seenOrders.has(order), false, `${g.file}: duplicate order ${order} with ${seenOrders.get(order)}`);
    seenOrders.set(order, g.file);
  }

  // Verify sortGuides sorts deterministically by order
  const sorted = sortGuides(
    guides.map((g) => ({ id: g.id, data: { order: getScalar(g.fmText, 'order') } })),
  );
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(sorted[i - 1].data.order <= sorted[i].data.order);
  }
});

test('filterGuidePickQuery and resolveGuidePicks strictly block /motivation/ wallpapers', () => {
  const pool = [
    {
      id: 'start-before-ready-quote-phone',
      data: { category: 'motivation', tags: ['motivation', 'dark', 'amoled'], orientation: 'portrait', width: 1440, height: 3120 },
    },
    {
      id: 'stealth-motivation-tagged-4k',
      data: { category: 'minimal', tags: ['minimal', 'dark', 'motivation'], orientation: 'landscape', width: 3840, height: 2160 },
    },
    {
      id: 'clean-dark-minimal-4k',
      data: { category: 'minimal', tags: ['minimal', 'dark', 'oled'], orientation: 'landscape', width: 3840, height: 2160 },
    },
    {
      id: 'clean-dark-portrait-phone',
      data: { category: 'dark', tags: ['dark', 'amoled'], orientation: 'portrait', width: 1440, height: 3120 },
    },
  ];

  const desktop = filterGuidePickQuery(pool, { orientation: 'landscape', minWidth: 3840, categories: ['minimal', 'dark'] });
  assert.deepEqual(desktop.map((w) => w.id), ['clean-dark-minimal-4k']);

  const phone = resolveGuidePicks(
    [{ pool: 'browse', orientation: 'portrait', minWidth: 1440, tags: ['amoled', 'dark'], limit: 6 }],
    pool,
    pool,
  );
  assert.deepEqual(phone.map((w) => w.id), ['clean-dark-portrait-phone']);
});

test('every guide grid query returns non-empty results with zero /motivation/ leaks against real catalog', () => {
  const active = loadActiveWallpapers();
  const guides = loadGuideFiles();
  let gridGuidesTested = 0;

  for (const g of guides) {
    const queries = parseGridQueries(g.fmText);
    if (queries.length === 0) continue;
    gridGuidesTested++;

    // Pass full active catalog (INCLUDING motivation) to prove resolveGuidePicks isolates /motivation/ itself
    const resolved = resolveGuidePicks(queries, active, active);
    assert.ok(resolved.length > 0, `${g.file}: grid picks resolved 0 wallpapers`);
    const leaked = resolved.filter((w) => isMotivationGuideWallpaper(w));
    assert.deepEqual(
      leaked.map((w) => w.id),
      [],
      `${g.file}: grid picks leaked motivation wallpapers`,
    );
  }

  assert.ok(gridGuidesTested >= 39, `expected at least 39 grid guides tested, got ${gridGuidesTested}`);
});

test('guide datePublished and dateModified resolve deterministic historical dates from static map (shallow-clone safe)', () => {
  const guides = loadGuideFiles();
  const staticMap = getStaticGuideDates();
  const resolved = guides.map((g) => {
    assert.ok(staticMap[g.id], `${g.file}: missing entry in src/data/guide-dates.json`);
    const dates = resolveGuideDates(g.id, undefined, ROOT);
    // Exact match with the static map: no git log, file mtime or build date may leak in.
    assert.deepEqual(dates, staticMap[g.id], `${g.file}: dates must come from src/data/guide-dates.json`);
    return dates;
  });

  for (const { published, modified } of resolved) {
    assert.match(published, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(modified, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(published <= modified, `published (${published}) must be <= modified (${modified})`);
  }
  const uniqueModified = new Set(resolved.map((r) => r.modified));
  assert.ok(
    uniqueModified.size >= 2,
    `expected multiple historical dateModified values across guides, got only: ${[...uniqueModified].join(', ')}`,
  );
  const uniquePublished = new Set(resolved.map((r) => r.published));
  assert.ok(uniquePublished.size >= 2, 'expected multiple historical datePublished values across guides');
});
