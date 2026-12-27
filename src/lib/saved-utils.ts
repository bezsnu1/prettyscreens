// Pure helpers for /saved/ folder import merging and share-link bounds.
// Kept DOM-free so unit tests exercise the exact client logic.

export const MAX_SHARED_SLUGS = 100;
export const MAX_FOLDER_ITEMS = 100;

const RESERVED_FOLDERS = new Set(['all', '__proto__', 'constructor', 'prototype']);
const VALID_SLUG_RE = /^[a-z0-9-]+$/i;

export function isValidFolderName(name: string): boolean {
  const clean = String(name || '').trim();
  return Boolean(clean) && !RESERVED_FOLDERS.has(clean.toLowerCase());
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
