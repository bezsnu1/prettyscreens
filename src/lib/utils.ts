import { createHash } from 'node:crypto';
import { getCollection } from 'astro:content';
import { pickPrimaryImageDownload } from './image-seo';
import { SITE } from '../site.config.mjs';
import retiredList from '../data/retired.json';
import retireQueueMd from '../../docs/RETIRE_QUEUE.md?raw';
import proceduralMd from '../../docs/PROCEDURAL_ART.md?raw';
import { curateOrderPure, familyOf, getColorFamily, type ColorFamily } from './curate';
import { isExcludedFromHome, isMangaInkWallpaper } from './wallpaper-predicates.mjs';
import { moodField } from './moods.mjs';

export { familyOf, getColorFamily, isExcludedFromHome, isMangaInkWallpaper, type ColorFamily };

export const IMAGE_BASE: string = import.meta.env.PUBLIC_IMAGE_BASE || SITE.imageBase;
export const ADSENSE_CLIENT: string = import.meta.env.PUBLIC_ADSENSE_CLIENT || SITE.adsenseClient;
export const img = (path: string) => `${IMAGE_BASE}${path}`;

/** `sizes` of a gallery card in the column layout. Shared with the homepage preload: both must pick the same file. */
export const CARD_COLUMN_SIZES = '(max-width: 920px) 50vw, (max-width: 1220px) 34vw, 25vw';
/** AVIF candidates of a gallery card (600px thumb, then the preview for retina screens). */
export const cardAvifSrcset = (d: { thumb: string; preview: string; width: number }) =>
  `${img(d.thumb.replace(/\.webp$/, '.avif'))} 600w, ${img(d.preview.replace(/\.webp$/, '.avif'))} ${Math.min(1600, d.width)}w`;

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const titleCase = (s: string) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');

/** Canonical hub URLs for categories that live at top-level hubs (no 301 chains). */
export const CANONICAL_CATEGORY_HREF: Readonly<Record<string, string>> = {
  dark: '/dark/',
  minimal: '/minimal/',
};

export const categoryHref = (cat: string) => {
  const s = slugify(cat);
  return CANONICAL_CATEGORY_HREF[s] ?? `/category/${s}/`;
};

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

/** Every piece drawn by our own code, for the "Made with" line (unlike isCodeArt, includes the owner's picks). */
export const isCodeRendered = (slug: string) => CODE_ART.has(slug) || OWNER_PICKS.includes(slug);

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
      const fingerprint = all
        .map(
          (w) => {
            const dl = pickPrimaryImageDownload(w.data) ?? w.data.downloads[0];
            return `${w.id}:${w.data.added.getTime()}:${w.data.title}:${w.data.description}:${w.data.category}:${w.data.color}:${w.data.tags.join(',')}:${w.data.excludeFromHome ? 1 : 0}:${dl.file}:${dl.width}x${dl.height}:${JSON.stringify(moodField({ slug: w.id, ...w.data }))}`;
          },
        )
        .join('|');
      const v = createHash('sha256').update(`${all.length}:${fingerprint}`).digest('hex').slice(0, 10);
      return `/search-index.json?v=${v}`;
    });
  }
  return cachedSearchIndexUrl;
}

export function getResolutionTier(
  width: number,
  height: number,
): '48:9' | '32:9' | '21:9' | '4K' | '2K' | 'HD' | null {
  const ratio = width / Math.max(1, height);
  if (ratio >= 4.4) return '48:9';
  if (ratio >= 2.85) return '32:9';
  if (ratio >= 2.0) return '21:9';
  const longEdge = Math.max(width, height);
  if (longEdge >= 3840) return '4K';
  if (longEdge >= 2560) return '2K';
  if (longEdge >= 1920) return 'HD';
  return null;
}

const STATIC_OG_DIMS: Record<string, { w: number; h: number }> = {
  '/og-default.png': { w: 1200, h: 630 },
  '/og-4k.png': { w: 1200, h: 630 },
  '/og-amoled.png': { w: 1200, h: 630 },
  '/og-create.png': { w: 1200, h: 630 },
  '/og-discover.png': { w: 1200, h: 630 },
};

let cachedWpDimsMap: Promise<Map<string, { w: number; h: number }>> | null = null;

export async function resolveOgImageDims(
  imagePath: string | undefined,
): Promise<{ w: number; h: number } | undefined> {
  if (!imagePath) return undefined;
  const staticDims = STATIC_OG_DIMS[imagePath];
  if (staticDims) return staticDims;
  const match = imagePath.match(/\/wallpapers\/([a-z0-9-]+)\/(preview|thumb)\.(?:webp|avif)$/i);
  if (!match) return undefined;
  if (!cachedWpDimsMap) {
    cachedWpDimsMap = getAllWallpapers().then(
      (all) => new Map(all.map((w) => [w.id, { w: w.data.width, h: w.data.height }])),
    );
  }
  const dims = (await cachedWpDimsMap).get(match[1]);
  if (!dims || dims.w <= 0 || dims.h <= 0) return undefined;
  const cap = match[2].toLowerCase() === 'thumb' ? 600 : 1600;
  const outW = Math.min(cap, dims.w);
  const outH = Math.round((outW * dims.h) / dims.w);
  return { w: outW, h: outH };
}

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

// ---- Curated "Featured" order -------------------------------------------------------------
// Build-time ordering for the default grid sort: strong sharp photos first, with decoupled
// theme/category/series and colour penalties so even monochrome hubs (AMOLED, Black, Green)
// spread topics cleanly from the very first row. See src/lib/curate.ts for full scoring logic.
export type WallpaperEntry = Awaited<ReturnType<typeof getWallpapers>>[number];

/** Picks for guides, 404 and category overviews: browse wallpapers, strongest photos first. */
export async function getPickWallpapers() {
  return curateOrder((await getBrowseWallpapers()).filter((w) => !isExcludedFromHome(w)));
}

export function curateOrder<T extends WallpaperEntry>(items: T[]): T[] {
  return curateOrderPure(items, { codeArt: CODE_ART, queued: QUEUED });
}
