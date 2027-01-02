import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as saved from '../src/lib/saved-utils.ts';

const slugs = (n, prefix = 'wp') => Array.from({ length: n }, (_, i) => `${prefix}-${i}`);
const catalogSize = fs.readdirSync('src/content/wallpapers').filter((f) => f.endsWith('.json')).length;

test('A5: a backup of 300 wallpapers comes back whole, with its folder', () => {
  const list = slugs(300);
  const parsed = saved.parseSavedImportJson(JSON.stringify({ version: 1, saved: list, folders: { Trip: list.slice(210, 220) } }));
  assert.deepEqual(parsed.saved, list);
  assert.equal(parsed.overLimit, 0);
  // /saved/ removes folder entries that are not saved, so every one must be on the list.
  assert.ok(parsed.folders.Trip.every((slug) => parsed.saved.includes(slug)));
});

test('A5: the limit leaves room for the whole catalog', () => {
  assert.ok(saved.MAX_IMPORT_SLUGS >= catalogSize * 2, `${saved.MAX_IMPORT_SLUGS} is too low for ${catalogSize} wallpapers`);
});

test('A6: a /privacy/ backup with 120 KB and with 4 MB of designs can be restored', () => {
  for (const size of [120_000, 4_000_000]) {
    const text = JSON.stringify(
      { wh_saved_wallpapers_v1: slugs(5), wh_maker_designs_v1: [{ id: 'a', thumb: 'x'.repeat(size) }] },
      null,
      2,
    );
    const parsed = saved.parseSavedImportJson(text);
    assert.ok(parsed, `${size} characters of designs`);
    assert.deepEqual(parsed.saved, slugs(5));
    assert.equal(parsed.hasDesigns, true);
  }
});

test('a huge file is still refused and a huge list is still cut, with a count', () => {
  assert.ok(saved.MAX_IMPORT_BYTES <= 20_000_000);
  const tooBig = JSON.stringify({ saved: ['alpha-4k'], pad: 'x'.repeat(saved.MAX_IMPORT_BYTES) });
  assert.equal(saved.parseSavedImportJson(tooBig), null);
  const parsed = saved.parseSavedImportJson(JSON.stringify([...slugs(saved.MAX_IMPORT_SLUGS + 7), 'bad slug!', 4, 'wp-0']));
  assert.equal(parsed.saved.length, saved.MAX_IMPORT_SLUGS);
  assert.equal(parsed.overLimit, 7);
  assert.equal(parsed.invalid, 2, 'a repeated wallpaper is not a loss');
});

test('countFolderOverflow matches what mergeImportedFolders cuts off', () => {
  const existing = { Big: slugs(60, 'old'), Small: ['old-1'] };
  const incoming = { Big: slugs(70, 'new'), Small: ['new-1'] };
  assert.equal(saved.mergeImportedFolders(existing, incoming).Big.length, saved.MAX_FOLDER_ITEMS);
  assert.equal(saved.countFolderOverflow(existing, incoming), 30);
  assert.equal(saved.countFolderOverflow({}, { Small: ['a'] }), 0);
});

test('describeImportOmissions names every loss and is empty when there is none', () => {
  assert.equal(saved.describeImportOmissions({ unavailable: 0, invalid: 0, overLimit: 0, folderOverflow: 0 }), '');
  const all = saved.describeImportOmissions({
    unavailable: 1,
    invalid: 2,
    overLimit: 3,
    folderOverflow: 4,
    foldersNotSaved: true,
    hasDesigns: true,
  });
  for (const part of [/1 entry skipped: no longer/, /2 entries skipped: not a valid/, /3 entries skipped: a file can/, /4 entries left out of folders/, /Folders were not restored/, /Designs in this file were not restored/]) {
    assert.match(all, part);
  }
});

test('/saved/ shows the omissions in a note that stays on the page', () => {
  assert.match(fs.readFileSync('src/pages/saved.astro', 'utf8'), /id="saved-import-note" role="status"/);
  const src = fs.readFileSync('src/scripts/saved.ts', 'utf8');
  assert.match(src, /showImportNote\(describeImportOmissions\(\{ \.\.\.omitted, folderOverflow, foldersNotSaved \}\)\)/);
});
