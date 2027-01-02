// Pure helpers for /saved/ folder import merging and share-link bounds.
// Kept DOM-free so unit tests exercise the exact client logic.

export const MAX_SHARED_SLUGS = 100;
export const MAX_FOLDER_ITEMS = 100;
export const MAX_FOLDER_NAME = 28;
// A /privacy/ backup also carries saved designs. Browsers keep about 5 MB per site, so 10 MB
// fits any real backup and still stops a wrong or broken file before it is read into memory.
export const MAX_IMPORT_BYTES = 10_000_000;
// Well above the whole catalog (a test checks this), so only a broken file can reach it.
export const MAX_IMPORT_SLUGS = 5_000;

const MAKER_SAVED_KEY = 'wh_maker_designs_v1';
const STUDIO_SAVED_KEY = 'wh_studio_designs_v1';
const RESERVED_FOLDERS = new Set(['all', '__proto__', 'constructor', 'prototype']);
const VALID_SLUG_RE = /^[a-z0-9-]+$/i;

/**
 * The one form of a folder name used for both writing and reading. Trims again after the cut:
 * a cut that lands on a space would otherwise store a name that no longer matches itself when read.
 */
export function normalizeFolderName(raw: unknown): string {
  // Cut by whole characters, so an emoji at the limit is not split in half.
  return Array.from(String(raw ?? '').trim()).slice(0, MAX_FOLDER_NAME).join('').trim();
}

export function isValidFolderName(name: string): boolean {
  const clean = String(name || '').trim();
  return Boolean(clean) && !RESERVED_FOLDERS.has(clean.toLowerCase());
}

/**
 * Validates and normalizes folder maps loaded from localStorage, stripping prototype/reserved keys.
 */
export function sanitizeStoredFolders(raw: unknown, maxPerFolder = MAX_FOLDER_ITEMS): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const cleaned: Record<string, string[]> = {};
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    const cleanName = normalizeFolderName(rawKey);
    if (!Array.isArray(rawVal) || !isValidFolderName(cleanName)) continue;
    const validSlugs = rawVal.filter((s): s is string => typeof s === 'string' && VALID_SLUG_RE.test(s));
    // Older saves can hold both "Name" and "Name " for one folder: join them, newest first.
    const existing = Object.prototype.hasOwnProperty.call(cleaned, cleanName) ? cleaned[cleanName] : [];
    cleaned[cleanName] = Array.from(new Set([...validSlugs, ...existing])).slice(0, maxPerFolder);
  }
  return cleaned;
}

/**
 * Puts a wallpaper first in a folder, creating the folder when needed. A full folder is left as it
 * is, because adding one more would silently push the oldest wallpaper out.
 */
export function addToFolder(
  folders: Record<string, string[]>,
  name: string,
  slug: string,
  maxPerFolder = MAX_FOLDER_ITEMS,
): { folders: Record<string, string[]>; full: boolean } {
  const list = Object.prototype.hasOwnProperty.call(folders, name) ? folders[name] : [];
  if (list.includes(slug)) return { folders, full: false };
  if (list.length >= maxPerFolder) return { folders, full: true };
  return { folders: { ...folders, [name]: [slug, ...list] }, full: false };
}

export interface ParsedSavedImport {
  saved: string[];
  folders: Record<string, unknown> | null;
  /** Entries that are not wallpaper slugs at all. */
  invalid: number;
  /** Valid slugs dropped because the file lists more than MAX_IMPORT_SLUGS. */
  overLimit: number;
  /** The file also holds Maker or Studio designs, which /saved/ does not restore. */
  hasDesigns: boolean;
}

/**
 * Parses JSON backup files exported from either /saved/ ({ saved, folders }),
 * /privacy/ ({ wh_saved_wallpapers_v1, wh_saved_folders_v1 }), or a flat slug array.
 */
export function parseSavedImportJson(rawText: string): ParsedSavedImport | null {
  if (typeof rawText !== 'string' || !rawText || rawText.length > MAX_IMPORT_BYTES) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }
  const obj =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;

  let incoming: unknown[] = [];
  if (Array.isArray(parsed)) {
    incoming = parsed;
  } else if (obj) {
    if (Array.isArray(obj.saved)) incoming = obj.saved;
    else if (Array.isArray(obj.wh_saved_wallpapers_v1)) incoming = obj.wh_saved_wallpapers_v1;
  }

  const valid = incoming.filter((s): s is string => typeof s === 'string' && VALID_SLUG_RE.test(s));
  const unique = Array.from(new Set(valid));
  const saved = unique.slice(0, MAX_IMPORT_SLUGS);
  if (saved.length === 0) return null;

  let folders: Record<string, unknown> | null = null;
  const rawFolders = obj?.folders ?? obj?.wh_saved_folders_v1;
  if (rawFolders && typeof rawFolders === 'object' && !Array.isArray(rawFolders)) {
    folders = rawFolders as Record<string, unknown>;
  }

  return {
    saved,
    folders,
    invalid: incoming.length - valid.length,
    overLimit: unique.length - saved.length,
    hasDesigns: [obj?.[MAKER_SAVED_KEY], obj?.[STUDIO_SAVED_KEY]].some((list) => Array.isArray(list) && list.length > 0),
  };
}

/**
 * Filters imported backup slugs and folder entries against the live catalog so unknown/phantom
 * slugs never pollute localStorage or inflate saved counts.
 */
export function filterImportedByCatalog(
  parsed: Pick<ParsedSavedImport, 'saved' | 'folders'>,
  validSlugs: ReadonlySet<string>,
): { saved: string[]; skipped: number; folders: Record<string, unknown> | null } {
  const saved = parsed.saved.filter((slug) => validSlugs.has(slug));
  const skipped = parsed.saved.length - saved.length;
  if (!parsed.folders) return { saved, skipped, folders: null };
  const folders: Record<string, unknown> = {};
  for (const [name, rawList] of Object.entries(parsed.folders)) {
    if (!Array.isArray(rawList)) continue;
    folders[name] = rawList.filter((s): s is string => typeof s === 'string' && validSlugs.has(s));
  }
  return { saved, skipped, folders };
}

export interface ImportOmissions {
  unavailable?: number;
  invalid?: number;
  overLimit?: number;
  folderOverflow?: number;
  foldersNotSaved?: boolean;
  hasDesigns?: boolean;
}

/**
 * Says in plain words what a restore left out. Returns '' when everything was restored.
 */
export function describeImportOmissions(omitted: ImportOmissions): string {
  const entries = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
  const parts: string[] = [];
  if (omitted.unavailable) parts.push(`${entries(omitted.unavailable)} skipped: no longer in the gallery.`);
  if (omitted.invalid) parts.push(`${entries(omitted.invalid)} skipped: not a valid wallpaper name.`);
  if (omitted.overLimit) parts.push(`${entries(omitted.overLimit)} skipped: a file can restore up to ${MAX_IMPORT_SLUGS} wallpapers.`);
  if (omitted.folderOverflow) parts.push(`${entries(omitted.folderOverflow)} left out of folders: a folder holds up to ${MAX_FOLDER_ITEMS}.`);
  if (omitted.foldersNotSaved) parts.push('Folders were not restored: browser storage is full or blocked.');
  if (omitted.hasDesigns) parts.push('Designs in this file were not restored. Only saved wallpapers and folders are.');
  return parts.join(' ');
}

export function formatTasteCardFooter(totalSaved: number): string {
  const n = Math.max(0, Math.floor(Number.isFinite(totalSaved) ? totalSaved : 0));
  return `${n} saved ${n === 1 ? 'wallpaper' : 'wallpapers'} · prettyscreens.com`;
}

function joinFolders(
  existingFolders: Record<string, string[]>,
  incomingRaw: Record<string, unknown>,
): Record<string, string[]> {
  const merged: Record<string, string[]> = {};
  for (const [name, list] of Object.entries(existingFolders)) {
    if (!isValidFolderName(name)) continue;
    merged[name] = Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string' && VALID_SLUG_RE.test(s)) : [];
  }
  for (const [rawKey, rawVal] of Object.entries(incomingRaw)) {
    const cleanName = normalizeFolderName(rawKey);
    if (!Array.isArray(rawVal) || !isValidFolderName(cleanName)) continue;
    const incoming = rawVal.filter((s): s is string => typeof s === 'string' && VALID_SLUG_RE.test(s));
    const existing = Array.isArray(merged[cleanName]) ? merged[cleanName] : [];
    merged[cleanName] = Array.from(new Set([...incoming, ...existing]));
  }
  return merged;
}

/**
 * Merges imported JSON folders into existing local folders instead of overwriting them.
 * Incoming slugs come first, followed by existing slugs, deduplicated and capped at MAX_FOLDER_ITEMS.
 */
export function mergeImportedFolders(
  existingFolders: Record<string, string[]>,
  incomingRaw: Record<string, unknown>,
  maxPerFolder = MAX_FOLDER_ITEMS,
): Record<string, string[]> {
  const merged = joinFolders(existingFolders, incomingRaw);
  for (const name of Object.keys(merged)) merged[name] = merged[name].slice(0, maxPerFolder);
  return merged;
}

/** Counts the folder entries that mergeImportedFolders() cuts off for the same input. */
export function countFolderOverflow(
  existingFolders: Record<string, string[]>,
  incomingRaw: Record<string, unknown>,
  maxPerFolder = MAX_FOLDER_ITEMS,
): number {
  return Object.values(joinFolders(existingFolders, incomingRaw)).reduce(
    (sum, list) => sum + Math.max(0, list.length - maxPerFolder),
    0,
  );
}

/**
 * Builds a shareable /saved/#s=... URL capped to MAX_SHARED_SLUGS (consistent with parseSharedSlugs).
 */
export function buildSavedShareLink(
  origin: string,
  slugs: readonly string[],
  maxSlugs = MAX_SHARED_SLUGS,
): { url: string; includedCount: number; totalCount: number; truncated: boolean } {
  const unique = Array.from(new Set(slugs.filter((s) => typeof s === 'string' && VALID_SLUG_RE.test(s))));
  const included = unique.slice(0, maxSlugs);
  const cleanOrigin = String(origin || '').replace(/\/+$/, '');
  return {
    url: `${cleanOrigin}/saved/#s=${included.map(encodeURIComponent).join(',')}`,
    includedCount: included.length,
    totalCount: unique.length,
    truncated: unique.length > maxSlugs,
  };
}
