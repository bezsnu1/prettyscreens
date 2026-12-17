import { createHash } from 'node:crypto';
import { getCollection } from 'astro:content';
import { SITE } from '../site.config.mjs';
import retiredList from '../data/retired.json';
import retireQueueMd from '../../docs/RETIRE_QUEUE.md?raw';
import proceduralMd from '../../docs/PROCEDURAL_ART.md?raw';

export const IMAGE_BASE: string = import.meta.env.PUBLIC_IMAGE_BASE || SITE.imageBase;
export const ADSENSE_CLIENT: string = import.meta.env.PUBLIC_ADSENSE_CLIENT || SITE.adsenseClient;
export const img = (path: string) => `${IMAGE_BASE}${path}`;

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const titleCase = (s: string) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');

// Retired wallpapers (owner 2026-12-05: old flat code art "looks like Paint") keep their page and
// files so no link breaks, but are left out of every listing, feed, search and sitemap, and their
// page is noindex. Retire more in src/data/retired.json as better wallpapers replace them.
export const RETIRED: ReadonlySet<string> = new Set(retiredList as string[]);
export const isRetired = (slug: string) => RETIRED.has(slug);
// Flat pieces still waiting in docs/RETIRE_QUEUE.md stay listed, but sink to the end of the curated order.
const QUEUED: ReadonlySet<string> = new Set([...retireQueueMd.matchAll(/^- ([a-z0-9-]+) \|/gm)].map((m) => m[1]));
export const isRetireQueued = (slug: string) => QUEUED.has(slug);
export const isCodeArt = (slug: string) => CODE_ART.has(slug);
// Code-rendered pieces (registry in docs/PROCEDURAL_ART.md) read as renders next to the photos, so the
// "Best" order puts them behind. The two the owner named as the style to follow keep their place.
const OWNER_PICKS = ['echeveria-succulent-rosette-dew-drops-phone', 'sunlit-pool-caustics-floating-leaf-4k'];
const CODE_ART: ReadonlySet<string> = new Set(
  [...proceduralMd.matchAll(/^([a-z0-9]+(?:-[a-z0-9]+)+) \|/gm)].map((m) => m[1]).filter((id) => !OWNER_PICKS.includes(id)),
);

/** Every wallpaper, including retired ones — only for building their own pages. */
export async function getAllWallpapers() {
  const all = await getCollection('wallpapers');
  return all.sort((a, b) => b.data.added.getTime() - a.data.added.getTime());
}

/** Listed wallpapers (retired ones left out). Use this everywhere except the wallpaper page paths. */
export async function getWallpapers() {
  return (await getAllWallpapers()).filter((w) => !RETIRED.has(w.id));
}

/** Quote wallpapers live only in /motivation/ (owner 2026-12-05). */
export const isMotivation = (w: { data: { tags: string[]; category: string } }) =>
  w.data.category === 'motivation' || w.data.tags.includes('motivation');

/** Listed wallpapers without quote wallpapers: for Desktop/Phone/device/colour/season browsing. */
export async function getBrowseWallpapers() {
  return (await getWallpapers()).filter((w) => !isMotivation(w));
}

let cachedSearchIndexUrl: Promise<string> | null = null;
/** Versioned URL for /search-index.json so every catalog deploy busts browser, SW, and edge cache. */
export function getSearchIndexUrl(): Promise<string> {
  if (!cachedSearchIndexUrl) {
    cachedSearchIndexUrl = getWallpapers().then((all) => {
      const fingerprint = all.map((w) => `${w.id}:${w.data.added.getTime()}`).join('|');
      const v = createHash('sha256').update(`${all.length}:${fingerprint}`).digest('hex').slice(0, 10);
      return `/search-index.json?v=${v}`;
    });
  }
  return cachedSearchIndexUrl;
}

export function getResolutionTier(width: number, height: number): '4K' | '2K' | 'HD' | null {
  const longEdge = Math.max(width, height);
  if (longEdge >= 3840) return '4K';
  if (longEdge >= 2560) return '2K';
  if (longEdge >= 1920) return 'HD';
  return null;
}

export type ColorFamily = 'black' | 'white' | 'gray' | 'blue' | 'purple' | 'green' | 'orange' | 'red' | 'pink';

export const COLOR_META: Record<ColorFamily, { label: string; swatch: string; intro: string }> = {
  black: {
    label: 'Black',
    swatch: '#121214',
    intro: 'Deep pitch-black and dark-toned wallpapers built for OLED displays, low-glare night setups, and razor-sharp icon legibility.',
  },
  white: {
    label: 'White',
    swatch: '#ecebe6',
    intro: 'Bright, airy white and light-neutral wallpapers that bring crisp gallery simplicity to modern light-mode desktops and phones.',
  },
  gray: {
    label: 'Gray',
    swatch: '#8b909a',
    intro: 'Balanced slate, silver, and monochrome gray wallpapers offering understated elegance for distraction-free workspaces.',
  },
  blue: {
    label: 'Blue',
    swatch: '#3b6fd8',
    intro: 'Calm cobalt, twilight indigo, and deep ocean-blue wallpapers that pair naturally with both dark and light system themes.',
  },
  purple: {
    label: 'Purple',
    swatch: '#7b5cd6',
    intro: 'Atmospheric violet, lavender, and twilight-purple wallpapers blending soft gradients with modern abstract depth.',
  },
  green: {
    label: 'Green',
    swatch: '#2e9e66',
    intro: 'Refreshing emerald, evergreen forest, and aurora-green wallpapers inspired by calm natural landscapes.',
  },
  orange: {
    label: 'Warm & Gold',
    swatch: '#d98a42',
    intro: 'Sunlit amber, terracotta, and warm sandstone wallpapers bringing golden-hour warmth to desktop and mobile screens.',
  },
  red: {
    label: 'Red',
    swatch: '#cc444b',
    intro: 'Bold crimson and warm ruby wallpapers that add dramatic energy and contrast to your setup.',
  },
  pink: {
    label: 'Pink',
    swatch: '#d96ba0',
    intro: 'Soft rose, pastel dusk, and modern magenta wallpapers designed for vibrant yet clean home screens.',
  },
};

/** The colour family of a wallpaper: measured from its pixels, else guessed from the dominant hex. */
export const familyOf = (wp: { data: { family?: ColorFamily; color: string } }): ColorFamily =>
  wp.data.family ?? getColorFamily(wp.data.color);

export function getColorFamily(hex: string): ColorFamily {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-f]{6}$/i.test(clean)) return 'black';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (l <= 0.14) return 'black';
  if (l >= 0.85 && s < 0.25) return 'white';
  if (s < 0.16) return l > 0.68 ? 'white' : 'gray';

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }

  if (h < 18 || h >= 345) return 'red';
  if (h < 55) return 'orange';
  if (h < 165) return 'green';
  if (h < 245) return 'blue';
  if (h < 295) return 'purple';
  return 'pink';
}

// ---- Curated "Featured" order -------------------------------------------------------------
// Build-time ordering for the default grid sort: the best-looking, most varied wallpapers first
// (higher resolution, photographic categories) and never two look-alikes next to each other.
// Nothing is hidden – this only changes the order. Orientation groups are curated separately
// and then interleaved proportionally, so filtering to one device still gives a varied run.
const PHOTO_CATEGORIES = new Set(['nature', 'landscape', 'space', 'city', 'ocean', 'mountains', 'winter']);
const seriesKey = (id: string) => id.split('-').slice(0, 2).join('-');
const hexToRgb = (hex: string) => {
  const c = (hex || '#000000').replace('#', '');
  return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) || 0);
};
const colorDistance = (a: string, b: string) => {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};

export type WallpaperEntry = Awaited<ReturnType<typeof getWallpapers>>[number];

function qualityScore(w: WallpaperEntry): number {
  const long = Math.max(w.data.width, w.data.height);
  let s = long >= 3840 ? 3 : long >= 2560 ? 2 : long >= 1920 ? 1 : 0;
  if (PHOTO_CATEGORIES.has(w.data.category)) s += 1.5;
  if (w.data.tags.length >= 6) s += 0.25;
  if (CODE_ART.has(w.id)) s -= 3;
  if (QUEUED.has(w.id)) s -= 6;
  return s;
}

function curateGroup(list: WallpaperEntry[]): WallpaperEntry[] {
  // Stable base order: quality first, newest as the tie-break.
  const pool = [...list].sort(
    (a, b) => qualityScore(b) - qualityScore(a) || b.data.added.getTime() - a.data.added.getTime()
  );
  const out: WallpaperEntry[] = [];
  while (pool.length) {
    const recent = out.slice(-4);
    // First candidate (within the best 40) that differs in series and colour from the recent ones.
    const window = Math.min(pool.length, 40);
    let pickIdx = -1;
    for (let i = 0; i < window; i++) {
      const c = pool[i];
      const clash = recent.some(
        (r, k) =>
          seriesKey(r.id) === seriesKey(c.id) ||
          (k >= recent.length - 2 && colorDistance(r.data.color, c.data.color) < 60)
      );
      if (!clash) {
        pickIdx = i;
        break;
      }
    }
    out.push(pool.splice(pickIdx === -1 ? 0 : pickIdx, 1)[0]);
  }
  return out;
}

/** Picks for guides, 404 and category overviews: browse wallpapers, strongest photos first. */
export async function getPickWallpapers() {
  return curateOrder(await getBrowseWallpapers());
}

export function curateOrder<T extends WallpaperEntry>(items: T[]): T[] {
  const groups = new Map<string, WallpaperEntry[]>();
  for (const w of items) groups.set(w.data.orientation, [...(groups.get(w.data.orientation) ?? []), w]);
  const ranked: { w: WallpaperEntry; pos: number }[] = [];
  for (const g of groups.values()) {
    curateGroup(g).forEach((w, i) => ranked.push({ w, pos: (i + 0.5) / g.length }));
  }
  // Photos, then code renders, then flat pieces: the variety rule above must not pull renders forward.
  const q = (w: WallpaperEntry) => (QUEUED.has(w.id) ? 2 : CODE_ART.has(w.id) ? 1 : 0);
  const merged = ranked.sort((a, b) => q(a.w) - q(b.w) || a.pos - b.pos).map((r) => r.w as T);
  return spreadColours(merged, q);
}

/**
 * Interleaving the orientation groups can put several look-alikes in a row (e.g. five pink flowers
 * in the first row of a mixed-orientation page). Re-spread the merged list: within a short window
 * and the same quality tier, prefer an item whose colour family differs from the last two picks.
 */
const GENERIC_TAGS = new Set([
  'desktop', 'phone', '4k', '2k', 'hd', 'amoled', 'oled', 'dark', 'black', 'white', 'gray', 'blue', 'green', 'red', 'pink',
  'purple', 'orange', 'yellow', 'gold', 'aesthetic', 'minimal', 'calm', 'cozy', 'nature', 'macro', 'botanical', 'flowers',
  'rain', 'winter', 'snow', 'ultrawide', 'dual-monitor', '32-9', 'abstract', 'cinematic', 'moody', 'bokeh',
]);
const subjectTags = (w: WallpaperEntry) => (w.data.tags || []).filter((t: string) => !GENERIC_TAGS.has(t.toLowerCase()));

function spreadColours<T extends WallpaperEntry>(list: T[], tier: (w: WallpaperEntry) => number): T[] {
  const pool = [...list];
  const out: T[] = [];
  while (pool.length) {
    const recent = out.slice(-3);
    const wide = out.slice(-6);
    const first = pool[0];
    let pick = 0;
    for (let i = 0; i < Math.min(pool.length, 12) && tier(pool[i]) === tier(first); i++) {
      const c = pool[i];
      const subj = subjectTags(c);
      const sameSubject = wide.some((r) => subjectTags(r).some((t: string) => subj.includes(t)));
      const clash = sameSubject || recent.some(
        (r, k) =>
          seriesKey(r.id) === seriesKey(c.id) ||
          (k >= recent.length - 2 && (familyOf(r) === familyOf(c) || colorDistance(r.data.color, c.data.color) < 60))
      );
      if (!clash) {
        pick = i;
        break;
      }
    }
    out.push(pool.splice(pick, 1)[0]);
  }
  return out;
}
