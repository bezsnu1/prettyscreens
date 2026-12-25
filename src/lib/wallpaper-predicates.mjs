// Shared classification predicates used across pages, hubs, search, /about/, and /llms.txt
// Pure ES module so both Astro/TS and node --test import the exact same source of truth.

/**
 * Extract normalized wallpaper fields from either an Astro CollectionEntry or a plain search-index object.
 * @param {any} wp
 */
function readFields(wp) {
  const d = wp && typeof wp === 'object' && wp.data ? wp.data : wp || {};
  const category = String(d.category || '').toLowerCase();
  const tags = Array.isArray(d.tags) ? d.tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean) : [];
  const width = Number(d.width) || 0;
  const height = Number(d.height) || 0;
  const family = String(d.family || '').toLowerCase();
  const color = String(d.color || '');
  const excludeFromHome = Boolean(d.excludeFromHome);
  return { category, tags, width, height, family, color, excludeFromHome };
}

/** Tags and categories identifying high-contrast black-and-white manga / ink illustrations. */
export const MANGA_INK_TAGS = new Set(['manga-ink', 'monochrome-art', 'ink-silhouette']);
export const MANGA_INK_CATEGORIES = new Set(['illustration', 'monochrome-ink']);

/**
 * Quote wallpapers belong exclusively in /motivation/ and never in general hubs, search, or counts.
 * @param {any} wp
 */
export function isMotivationItem(wp) {
  const { category, tags } = readFields(wp);
  return category === 'motivation' || tags.includes('motivation');
}

/**
 * Niche wallpapers opted out of the default homepage wall, homepage "Picked for you", general Random,
 * and default /discover/ feed, while remaining fully indexable in collections, categories, tags, and search.
 * @param {any} wp
 */
export function isExcludedFromHome(wp) {
  return readFields(wp).excludeFromHome;
}

/**
 * High-contrast monochrome manga / ink illustration style isolated from photorealistic recommendations.
 * @param {any} wp
 */
export function isMangaInkWallpaper(wp) {
  if (isMotivationItem(wp)) return false;
  const { category, tags } = readFields(wp);
  return MANGA_INK_CATEGORIES.has(category) || tags.some((t) => MANGA_INK_TAGS.has(t));
}

/**
 * True 4K UHD (16:9 / full-height 4K): requires BOTH axes >= 3840x2160.
 * Excludes ultrawide 3840x1600 and dual-monitor 5120x1440 panoramas (which have their own hubs).
 * @param {any} wp
 */
export function isTrue4kWallpaper(wp) {
  if (isMotivationItem(wp)) return false;
  const { width, height } = readFields(wp);
  return width >= 3840 && height >= 2160;
}

/**
 * Single source of truth for AMOLED / OLED dark wallpapers across /amoled/, /search/, /about/, and /llms.txt.
 * Excludes /motivation/ quotes.
 * @param {any} wp
 */
export function isAmoledWallpaper(wp) {
  if (isMotivationItem(wp)) return false;
  const { category, tags, family, color } = readFields(wp);
  if (tags.includes('amoled') || tags.includes('oled') || tags.includes('true-black')) return true;
  if (category === 'dark') {
    if (family === 'black') return true;
    const clean = color.replace('#', '').trim();
    if (!family && /^[0-9a-f]{6}$/i.test(clean)) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      return luma <= 36;
    }
  }
  return false;
}

/** @param {string} color @returns {number} perceived brightness 0-255 of the picture's main colour (128 when unknown) */
export function lumaOf(color) {
  const hex = String(color || '').replace('#', '').trim();
  if (!/^[0-9a-f]{6}$/i.test(hex)) return 128;
  return Math.round(0.299 * parseInt(hex.slice(0, 2), 16) + 0.587 * parseInt(hex.slice(2, 4), 16) + 0.114 * parseInt(hex.slice(4, 6), 16));
}

/**
 * The "Tone" filter, shared by the gallery filters and /search/ so both show the same pictures.
 * @param {any} wp @param {string} tone 'dark' | 'light' @param {string} [colorFamily] when the item carries no `family`
 */
export function matchesToneFilter(wp, tone, colorFamily = '') {
  const { category, tags, family, color } = readFields(wp);
  const luma = lumaOf(color);
  if (tone === 'dark') return luma < 60 || category === 'dark' || tags.includes('amoled') || tags.includes('oled');
  if (tone === 'light') return luma >= 120 || (colorFamily || family) === 'white';
  return true;
}
