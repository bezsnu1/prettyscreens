// Thematic RSS 2.0 feeds for Pinterest's "auto-publish from RSS".
// Each feed emits up to 100 newest active wallpapers with an existing vertical 1000x1500 pin.jpg
// in <enclosure>, keeping /motivation/ and monochrome manga-ink strictly isolated from general feeds.
import { isAmoledWallpaper, isMangaInkWallpaper, isMotivationItem } from './wallpaper-predicates.mjs';

export const PINTEREST_FEED_LIMIT = 100;

export interface PinterestWallpaperData {
  title: string;
  description: string;
  category: string;
  orientation: 'landscape' | 'portrait' | 'square' | string;
  width: number;
  height: number;
  color: string;
  family?: string;
  tags: string[];
  added: Date;
}

export interface PinterestWallpaper {
  id: string;
  data: PinterestWallpaperData;
}

export interface PinterestFeedContext {
  matchingSlugs: ReadonlySet<string>;
  matchesCars?: (wp: PinterestWallpaper) => boolean;
  matchesWinter?: (wp: PinterestWallpaper) => boolean;
  matchesQuietLuxury?: (wp: PinterestWallpaper) => boolean;
}

export interface PinterestFeedDefinition {
  slug: string;
  title: string;
  description: string;
  channelPath: string;
  /** Exclusively true for /pinterest-motivation.xml; all other feeds strictly reject /motivation/ items. */
  motivationOnly?: boolean;
  /** Exclusively true for /pinterest-monochrome-ink.xml; all other feeds strictly reject manga-ink illustrations. */
  mangaInkOnly?: boolean;
  match: (wp: PinterestWallpaper, ctx: PinterestFeedContext) => boolean;
}

const MINIMAL_TAGS = new Set([
  'minimal',
  'minimalist',
  'cozy',
  'wabi-sabi',
  'sage',
  'sage-green',
  'warm-neutral',
  'beige',
]);

const CAR_TAGS = new Set(['car', 'cars', 'automotive', 'coupe', 'gt']);

const WINTER_TAGS = new Set([
  'winter',
  'snow',
  'snowy',
  'ice',
  'glacier',
  'aurora',
  'northern lights',
  'christmas',
]);

const QUIET_LUXURY_TAGS = new Set([
  'quiet-luxury',
  'st-moritz',
  'alpine-luxury',
  'larp',
  'private-jet',
]);

const GAMING_TAGS = new Set([
  'gaming',
  'oled-gaming',
  'desk-setup',
  'battlestation',
]);

function normalizedTags(wp: PinterestWallpaper): string[] {
  return (wp.data.tags ?? []).map((t) => String(t).toLowerCase().trim()).filter(Boolean);
}

function hasAnyTag(wp: PinterestWallpaper, set: ReadonlySet<string>): boolean {
  return normalizedTags(wp).some((t) => set.has(t));
}

export const PINTEREST_FEEDS: readonly PinterestFeedDefinition[] = [
  {
    slug: 'phone',
    title: 'Phone Wallpapers',
    description:
      'Vertical QHD+ phone lock screen and home screen wallpapers framed with clean clock zones. Free, sharp, and watermark-free.',
    channelPath: '/phone/',
    match: (wp) => wp.data.orientation === 'portrait',
  },
  {
    slug: 'dual-ultrawide',
    title: 'Ultrawide 21:9 & Dual-Monitor 32:9 Wallpapers',
    description:
      'Native 21:9 ultrawide (3840x1600) and 32:9 dual-monitor (5120x1440) panoramic wallpapers with bezel-safe horizons.',
    channelPath: '/collections/dual-monitor-panoramas/',
    match: (wp) =>
      wp.data.orientation === 'landscape' &&
      wp.data.height > 0 &&
      wp.data.width / wp.data.height >= 2.0,
  },
  {
    slug: 'matching',
    title: 'Matching Desktop & Phone Wallpaper Sets',
    description:
      'Coordinated desktop 4K and phone wallpaper pairs composed from the same scene for seamless multi-device setups.',
    channelPath: '/matching/',
    match: (wp, ctx) => ctx.matchingSlugs.has(wp.id),
  },
  {
    slug: 'amoled',
    title: 'AMOLED & Pure Black OLED Wallpapers',
    description:
      'Deep obsidian and true-black AMOLED wallpapers crafted for OLED smartphones and monitors with crisp icon and clock contrast.',
    channelPath: '/amoled/',
    match: (wp) => isAmoledWallpaper(wp),
  },
  {
    slug: 'minimal',
    title: 'Minimal, Cozy & Warm Neutral Wallpapers',
    description:
      'Calm minimalist, wabi-sabi, sage green, and cozy warm-neutral wallpapers in 4K and QHD+ for uncluttered screens.',
    channelPath: '/minimal/',
    match: (wp) => wp.data.category === 'minimal' || hasAnyTag(wp, MINIMAL_TAGS),
  },
  {
    slug: 'motivation',
    title: 'Motivation & Quote Wallpapers',
    description:
      'Short, readable motivational and stoic quote wallpapers set in refined typography with lock-screen and desktop safe zones.',
    channelPath: '/motivation/',
    motivationOnly: true,
    match: (wp) => isMotivationItem(wp),
  },
  {
    slug: 'nature',
    title: 'Nature & Landscape Wallpapers',
    description:
      'Crisp 4K and phone nature wallpapers featuring misty alpine lakes, forests, coastal cliffs, and quiet horizons.',
    channelPath: '/category/nature/',
    match: (wp) => wp.data.category === 'nature',
  },
  {
    slug: 'cars',
    title: 'Night Cars & Automotive Wallpapers',
    description:
      'Atmospheric 4K, ultrawide, and phone automotive wallpapers featuring classic sports coupes and grand tourers after rain.',
    channelPath: '/collections/cinematic-night-cars-4k/',
    match: (wp, ctx) => (ctx.matchesCars ? ctx.matchesCars(wp) : false) || hasAnyTag(wp, CAR_TAGS),
  },
  {
    slug: 'space',
    title: 'Space, Planets & Cosmos Wallpapers',
    description:
      'High-resolution space and astronomy wallpapers showcasing glowing nebulae, planetary rings, eclipses, and deep starfields.',
    channelPath: '/category/space/',
    match: (wp) => wp.data.category === 'space',
  },
  {
    slug: 'winter',
    title: 'Winter, Snow & Aurora Wallpapers',
    description:
      'Atmospheric winter wallpapers in 4K and phone sizes: snow-dusted peaks, frozen fjords, northern lights, and cozy seasonal scenes.',
    channelPath: '/winter/',
    match: (wp, ctx) => (ctx.matchesWinter ? ctx.matchesWinter(wp) : hasAnyTag(wp, WINTER_TAGS)),
  },
  {
    slug: 'quiet-luxury',
    title: 'Quiet Luxury & St. Moritz Wallpapers',
    description:
      'Alpine winter supercars, stone hotel driveways, monochrome tarmac jets, and understated quiet luxury wallpapers in 4K and QHD+.',
    channelPath: '/collections/quiet-luxury-st-moritz/',
    match: (wp, ctx) =>
      (ctx.matchesQuietLuxury ? ctx.matchesQuietLuxury(wp) : false) ||
      hasAnyTag(wp, QUIET_LUXURY_TAGS),
  },
  {
    slug: 'monochrome-ink',
    title: 'Monochrome Manga & Ink Wallpapers',
    description:
      'Original high-contrast black-and-white manga ink illustrations, fine-line closeups, and monochrome silhouettes in 4K and QHD+.',
    channelPath: '/collections/monochrome-manga-ink/',
    mangaInkOnly: true,
    match: (wp) => isMangaInkWallpaper(wp),
  },
  {
    slug: 'gaming',
    title: 'Aesthetic OLED & Minimal Gaming Wallpapers',
    description:
      'Low-glare dark OLED, minimal desk-setup, and atmospheric no-RGB gaming wallpapers in native 4K, ultrawide, and QHD+ phone sizes.',
    channelPath: '/4k/gaming/',
    match: (wp) => wp.data.category === 'gaming' || hasAnyTag(wp, GAMING_TAGS),
  },
];

/** Filter wallpapers for a thematic Pinterest feed while strictly isolating /motivation/ and monochrome manga-ink. */
export function filterPinterestFeedWallpapers<T extends PinterestWallpaper>(
  feed: PinterestFeedDefinition,
  wallpapers: readonly T[],
  ctx: PinterestFeedContext,
): T[] {
  return wallpapers.filter((wp) => {
    const isMot = isMotivationItem(wp);
    if (feed.motivationOnly) return isMot && feed.match(wp, ctx);
    if (isMot) return false;
    const isManga = isMangaInkWallpaper(wp);
    if (feed.mangaInkOnly) return isManga && feed.match(wp, ctx);
    if (isManga) return false;
    return feed.match(wp, ctx);
  });
}

/** Main photographic /pinterest.xml filter: excludes /motivation/ quotes and monochrome manga-ink illustrations. */
export function filterMainPinterestWallpapers<T extends PinterestWallpaper>(wallpapers: readonly T[]): T[] {
  return wallpapers.filter((wp) => !isMotivationItem(wp) && !isMangaInkWallpaper(wp));
}

export const escapeXml = (str: string): string =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export interface PinterestFeedItemInput {
  wp: PinterestWallpaper;
  pinSizeBytes: number;
}

export function renderPinterestFeedXml(opts: {
  siteName: string;
  baseUrl: string;
  feed: PinterestFeedDefinition;
  items: readonly PinterestFeedItemInput[];
}): string {
  const base = opts.baseUrl.replace(/\/$/, '');
  const selfUrl = `${base}/pinterest-${opts.feed.slug}.xml`;
  const channelUrl = `${base}${opts.feed.channelPath}`;

  const itemsXml = opts.items
    .map(({ wp, pinSizeBytes }) => {
      const d = wp.data;
      const link = `${base}/wallpaper/${wp.id}/`;
      const device = d.orientation === 'portrait' ? 'phone' : 'desktop';
      return `    <item>
      <title>${escapeXml(`${d.title} – ${device} wallpaper`)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${d.added.toUTCString()}</pubDate>
      <description>${escapeXml(d.description)}</description>
      <enclosure url="${escapeXml(`${base}/wallpapers/${wp.id}/pin.jpg`)}" type="image/jpeg" length="${pinSizeBytes}" />
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${opts.siteName} – ${opts.feed.title}`)}</title>
    <link>${escapeXml(channelUrl)}</link>
    <description>${escapeXml(opts.feed.description)}</description>
    <language>en-us</language>
    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />${itemsXml ? `\n${itemsXml}` : ''}
  </channel>
</rss>
`;
}
