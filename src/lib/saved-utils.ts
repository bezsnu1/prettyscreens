// Pure helpers for /saved/ folder import merging and share-link bounds.
// Kept DOM-free so unit tests exercise the exact client logic.

export const MAX_SHARED_SLUGS = 100;
export const MAX_FOLDER_ITEMS = 100;
export const MAX_IMPORT_BYTES = 100_000;
export const MAX_IMPORT_SLUGS = 200;

const RESERVED_FOLDERS = new Set(['all', '__proto__', 'constructor', 'prototype']);
const VALID_SLUG_RE = /^[a-z0-9-]+$/i;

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
    const cleanName = String(rawKey).trim().slice(0, 28);
    if (!Array.isArray(rawVal) || !isValidFolderName(cleanName)) continue;
    const validSlugs = rawVal.filter((s): s is string => typeof s === 'string' && VALID_SLUG_RE.test(s));
    cleaned[cleanName] = Array.from(new Set(validSlugs)).slice(0, maxPerFolder);
  }
  return cleaned;
}

export interface ParsedSavedImport {
  saved: string[];
  folders: Record<string, unknown> | null;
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

  const saved = Array.from(
    new Set(incoming.filter((s): s is string => typeof s === 'string' && VALID_SLUG_RE.test(s))),
  ).slice(0, MAX_IMPORT_SLUGS);
  if (saved.length === 0) return null;

  let folders: Record<string, unknown> | null = null;
  const rawFolders = obj?.folders ?? obj?.wh_saved_folders_v1;
  if (rawFolders && typeof rawFolders === 'object' && !Array.isArray(rawFolders)) {
    folders = rawFolders as Record<string, unknown>;
  }

  return { saved, folders };
}

/**
 * Filters imported backup slugs and folder entries against the live catalog so unknown/phantom
 * slugs never pollute localStorage or inflate saved counts.
 */
export function filterImportedByCatalog(
  parsed: ParsedSavedImport,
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

export function formatTasteCardFooter(totalSaved: number): string {
  const n = Math.max(0, Math.floor(Number.isFinite(totalSaved) ? totalSaved : 0));
  return `${n} saved ${n === 1 ? 'wallpaper' : 'wallpapers'} · prettyscreens.com`;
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
  const merged: Record<string, string[]> = {};
  for (const [name, list] of Object.entries(existingFolders)) {
    if (!isValidFolderName(name)) continue;
    merged[name] = Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string' && VALID_SLUG_RE.test(s)) : [];
  }
  for (const [rawKey, rawVal] of Object.entries(incomingRaw)) {
    const cleanName = String(rawKey).trim().slice(0, 28);
    if (!Array.isArray(rawVal) || !isValidFolderName(cleanName)) continue;
    const incoming = rawVal.filter((s): s is string => typeof s === 'string' && VALID_SLUG_RE.test(s));
    const existing = Array.isArray(merged[cleanName]) ? merged[cleanName] : [];
    merged[cleanName] = Array.from(new Set([...incoming, ...existing])).slice(0, maxPerFolder);
  }
  return merged;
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
