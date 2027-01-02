import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  MAX_FOLDER_ITEMS,
  addToFolder,
  mergeImportedFolders,
  normalizeFolderName,
  sanitizeStoredFolders,
} from '../src/lib/saved-utils.ts';

// Same steps as the "+" button on /saved/: read storage, add, write storage.
const press = (stored, typed, slug) => {
  const { folders } = addToFolder(sanitizeStoredFolders(JSON.parse(stored)), normalizeFolderName(typed), slug);
  return JSON.stringify(folders);
};

// Cut at 28 characters, this name ends with a space.
const LONG = 'Work desktop and phone lock screens';

test('a folder with a long name keeps every wallpaper added to it', () => {
  let stored = '{}';
  for (const slug of ['one', 'two', 'three']) stored = press(stored, LONG, slug);
  assert.deepEqual(sanitizeStoredFolders(JSON.parse(stored)), { 'Work desktop and phone lock': ['three', 'two', 'one'] });
});

test('a folder name reads back exactly as it was written', () => {
  for (const raw of [LONG, '  Work  ', 'a'.repeat(40), `${'a'.repeat(27)}  b`, `${'a'.repeat(27)}🎮🎮`, '🎮'.repeat(40), '', null]) {
    const name = normalizeFolderName(raw);
    assert.equal(normalizeFolderName(name), name);
    assert.ok(name.isWellFormed(), `half an emoji left in ${JSON.stringify(name)}`);
  }
});

test('folders already split by the old bug are joined, newest first', () => {
  const stored = { 'Work desktop and phone lock': ['old', 'both'], 'Work desktop and phone lock ': ['new', 'both'] };
  assert.deepEqual(sanitizeStoredFolders(stored), { 'Work desktop and phone lock': ['new', 'both', 'old'] });
});

test('a backup with the full long name lands in the same folder', () => {
  const merged = mergeImportedFolders({ 'Work desktop and phone lock': ['here'] }, { [LONG]: ['backup'] });
  assert.deepEqual(merged, { 'Work desktop and phone lock': ['backup', 'here'] });
});

test('a full folder refuses a new wallpaper instead of dropping the oldest', () => {
  const list = Array.from({ length: MAX_FOLDER_ITEMS }, (_, i) => `wp-${i}`);
  const more = addToFolder({ Big: list }, 'Big', 'extra');
  assert.equal(more.full, true);
  assert.deepEqual(more.folders.Big, list);
  assert.equal(addToFolder({ Big: list }, 'Big', 'wp-99').full, false, 'already inside is not an error');
});

test('/saved/ uses the shared helpers and no cut of its own', () => {
  const src = fs.readFileSync(new URL('../src/scripts/saved.ts', import.meta.url), 'utf8');
  assert.equal(src.match(/normalizeFolderName\(window\.prompt/g)?.length, 2);
  assert.doesNotMatch(src, /\.slice\(0, 28\)/);
});
