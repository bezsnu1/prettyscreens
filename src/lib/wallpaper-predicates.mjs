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
  return { category, tags, width, height, family, color };
}

/**
 * Quote wallpapers belong exclusively in /motivation/ and never in general hubs, search, or counts.
 * @param {any} wp
 */
export function isMotivationItem(wp) {
  const { category, tags } = readFields(wp);
  return category === 'motivation' || tags.includes('motivation');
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
