import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  MAX_IMPORT_BYTES,
  MAX_IMPORT_SLUGS,
  filterImportedByCatalog,
  formatTasteCardFooter,
  parseSavedImportJson,
  sanitizeStoredFolders,
} from '../src/lib/saved-utils.ts';
import { escHtml } from '../src/scripts/shared.ts';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('parseSavedImportJson supports /saved/ export, /privacy/ exportAllLocalData export, flat arrays, and rejects bad/oversized payloads', () => {
  // 1. Standard /saved/ backup format
  const savedExport = JSON.stringify({
    version: 1,
    saved: ['alpha-4k', 'beta-phone', 'alpha-4k', 'bad slug!'],
    folders: { Work: ['alpha-4k'] },
  });
  const parsedSaved = parseSavedImportJson(savedExport);
  assert.ok(parsedSaved);
  assert.deepEqual(parsedSaved.saved, ['alpha-4k', 'beta-phone']);
  assert.deepEqual(parsedSaved.folders, { Work: ['alpha-4k'] });

  // 2. /privacy/ exportAllLocalData() backup format (wh_saved_wallpapers_v1 + wh_saved_folders_v1)
  const privacyExport = JSON.stringify({
    exportedAt: '2026-12-28T20:00:00.000Z',
    wh_saved_wallpapers_v1: ['fjord-4k', 'canyon-48x9'],
    wh_saved_folders_v1: { Desk: ['canyon-48x9'] },
  });
  const parsedPrivacy = parseSavedImportJson(privacyExport);
  assert.ok(parsedPrivacy, 'Backup exported from /privacy/ must be restorable on /saved/');
  assert.deepEqual(parsedPrivacy.saved, ['fjord-4k', 'canyon-48x9']);
  assert.deepEqual(parsedPrivacy.folders, { Desk: ['canyon-48x9'] });

  // 3. Flat array of slugs capped at MAX_IMPORT_SLUGS
  const many = Array.from({ length: MAX_IMPORT_SLUGS + 40 }, (_, i) => `slug-${i}`);
  const parsedFlat = parseSavedImportJson(JSON.stringify(many));
  assert.ok(parsedFlat);
  assert.equal(parsedFlat.saved.length, MAX_IMPORT_SLUGS);
  assert.equal(parsedFlat.folders, null);

  // 4. Rejects invalid JSON, empty arrays, and oversized payloads
  assert.equal(parseSavedImportJson('{bad json'), null);
  assert.equal(parseSavedImportJson(JSON.stringify({ saved: ['not valid!'] })), null);
  assert.equal(parseSavedImportJson('x'.repeat(MAX_IMPORT_BYTES + 1)), null);
});

test('sanitizeStoredFolders strips reserved prototype keys, invalid entries, and malformed slugs from localStorage', () => {
  const polluted = JSON.parse(
    '{"Work":["wp-1","wp-1","bad slug!"],"__proto__":["evil"],"constructor":["evil"],"all":["evil"],"Empty":[],"NotArray":"str"}',
  );
  const clean = sanitizeStoredFolders(polluted);
  assert.deepEqual(clean, { Work: ['wp-1'], Empty: [] });
  assert.equal(Object.prototype.hasOwnProperty.call(clean, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, 'constructor'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, 'all'), false);
  assert.deepEqual(sanitizeStoredFolders(null), {});
  assert.deepEqual(sanitizeStoredFolders(['not-an-object']), {});
});

test('formatTasteCardFooter uses proper singular and plural grammar', () => {
  assert.equal(formatTasteCardFooter(1), '1 saved wallpaper · prettyscreens.com');
  assert.equal(formatTasteCardFooter(4), '4 saved wallpapers · prettyscreens.com');
  assert.equal(formatTasteCardFooter(0), '0 saved wallpapers · prettyscreens.com');
});

test('shared escHtml escapes all 5 HTML attribute & text special characters including single quotes', () => {
  const out = escHtml(`<img alt="'x'" title="y">&`);
  assert.equal(out, '&lt;img alt=&quot;&#39;x&#39;&quot; title=&quot;y&quot;&gt;&amp;');
});

test('saved.ts, compare.ts, and search.ts enforce storage failure guards, Taste Card cleanup, race-safe compare errors, and debounced HEX picker', () => {
  const savedSrc = read('src/scripts/saved.ts');
  assert.ok(savedSrc.includes('fetchSearchIndex('), 'saved.ts must share coalesced fetchSearchIndex() with retry instead of a private fetch()');
  assert.doesNotMatch(savedSrc, /fetch\(getSearchIndexUrl\(\)\)/, 'saved.ts must not duplicate search-index fetch');
  assert.ok(savedSrc.includes('file.size > MAX_IMPORT_BYTES'), 'saved.ts must reject oversized JSON imports before reading file.text() into RAM');
  assert.ok(savedSrc.includes('parseSavedImportJson('), 'saved.ts must parse both /saved/ and /privacy/ backup formats');
  assert.ok(savedSrc.includes('sanitizeStoredFolders('), 'saved.ts must sanitize folders loaded from localStorage');
  assert.ok(savedSrc.includes('computeCenterCoverCrop('), 'saved.ts Taste Card must use clamped computeCenterCoverCrop');
  assert.ok(savedSrc.includes('validateDecodedImageDimensions('), 'saved.ts Taste Card must validate decoded thumbnail dimensions');
  assert.ok(savedSrc.includes('sanitizeSafeUrl('), 'saved.ts must validate thumbnail URLs before DOM/Image insertion');
  assert.ok(savedSrc.includes('yieldToMain('), 'saved.ts Taste Card must yield before Canvas export');
  assert.ok(savedSrc.includes("'aria-busy'"), 'saved.ts must expose aria-busy on export buttons');
  assert.match(savedSrc, /finally\s*\{[\s\S]*?releaseCanvas\(canvas\)/, 'saved.ts must release Taste Card canvas in finally even on throw');
  assert.match(savedSrc, /if\s*\(!saveStringList\(SAVED_KEY,\s*merged\)\)/, 'saved.ts must not clear #s= hash or claim success when localStorage write fails');

  const compareSrc = read('src/scripts/compare.ts');
  assert.ok(compareSrc.includes('sanitizeSafeUrl('), 'compare.ts must validate preview/thumb URLs before setting image.src');
  assert.match(compareSrc, /image\.onerror\s*=\s*\(\)\s*=>\s*\{\s*if\s*\(image\.dataset\.slug !== photo\.slug\) return;/, 'compare.ts must ignore stale onerror callbacks after switching selections');

  const searchSrc = read('src/scripts/search.ts');
  assert.ok(searchSrc.includes('sanitizeSafeUrl('), 'search.ts must validate related and card URLs');
  assert.match(searchSrc, /hexPicker\?\.addEventListener\('input',\s*\(\)\s*=>\s*setSearchHex\(hexPicker\.value,\s*true\)\)/, 'search.ts hexPicker input must use debounced replaceState instead of spamming history.pushState');
  assert.match(searchSrc, /catch\s*\{[\s\S]*?if\s*\(acWrap\)\s*acWrap\.hidden\s*=\s*true;/, 'search.ts catch block must hide stale autocomplete chips after a network failure');
  assert.ok(searchSrc.includes("addEventListener('pagehide'"), 'search.ts must clear pending debounce timers on pagehide');
});

test('filterImportedByCatalog strips unknown slugs, storage exports wh_maker_designs_v1, and /privacy/ confirms delete & preserves ps_no_track (FIX-09)', () => {
  const valid = new Set(['fjord-4k', 'canyon-48x9']);
  const filtered = filterImportedByCatalog(
    {
      saved: ['fjord-4k', 'phantom-slug', 'canyon-48x9'],
      folders: { Desk: ['fjord-4k', 'phantom-slug'] },
    },
    valid,
  );
  assert.deepEqual(filtered.saved, ['fjord-4k', 'canyon-48x9']);
  assert.equal(filtered.skipped, 1);
  assert.deepEqual(filtered.folders, { Desk: ['fjord-4k'] });

  const storageSrc = read('src/lib/storage.ts');
  assert.ok(storageSrc.includes("wh_maker_designs_v1"), 'storage.ts must export real Maker key wh_maker_designs_v1');

  const privacySrc = read('src/pages/privacy.astro');
  assert.ok(privacySrc.includes('confirmPending'), '/privacy/ must require confirmation before deleting local data');
  assert.ok(privacySrc.includes('ps_no_track'), '/privacy/ must preserve ps_no_track across localStorage.clear()');

  const savedSrc = read('src/scripts/saved.ts');
  assert.ok(savedSrc.includes('filterImportedByCatalog('), 'saved.ts must filter imported slugs against live catalog');
  assert.match(savedSrc, /count === 1 \? 'wallpaper' : 'wallpapers'/);
});
