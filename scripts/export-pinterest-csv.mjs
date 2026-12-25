#!/usr/bin/env node
/**
 * Pinterest Bulk-Upload & Tailwind CSV Exporter for PrettyScreens.
 *
 * Exports all active wallpapers (excluding retired.json), active Matching Desktop+Phone
 * Setup Pairs (pairs.json), live Curated Collections (collections.ts), and any optional
 * dedicated Setup Packs JSONs (src/data/setup-packs.json or src/content/setup-packs/*.json)
 * into a Pinterest Bulk Create / Tailwind ready CSV with:
 *   - Title (<= 100 chars, front-loaded SEO)
 *   - SEO Description (<= 500 chars)
 *   - Board Name (strict isolation for /motivation/ and monochrome manga-ink)
 *   - Destination URL (canonical HTTPS + optional UTM params)
 *   - Media URL (native 1000x1500 vertical pin.jpg on R2/CDN) & Pin Path
 *   - Alt Text (<= 500 chars, descriptive accessibility + visual SEO)
 *   - Keywords (5-10 deduplicated long-tail English keywords)
 *   - Optional round-robin multi-month Publish Date scheduling
 *
 * Usage:
 *   node scripts/export-pinterest-csv.mjs --out exports/pinterest-bulk.csv
 *   node scripts/export-pinterest-csv.mjs --format=pinterest --schedule-start=2027-01-01 --pins-per-day=5 --out exports/pinterest-official.csv
 *   node scripts/export-pinterest-csv.mjs --format=tailwind --include=wallpapers,pairs,collections,packs --out exports/tailwind.csv
 *
 * Zero external dependencies. Zero secrets. Safe for public repositories.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/site.config.mjs';
import {
  isAmoledWallpaper,
  isMangaInkWallpaper,
  isMotivationItem,
  isTrue4kWallpaper,
} from '../src/lib/wallpaper-predicates.mjs';
import { buildPinterestPinMeta } from '../src/lib/pinterest-feeds.ts';
import { COLLECTIONS, filterCollectionWallpapers, liveCollections } from '../src/lib/collections.ts';
import { SEASONS, matchesSeason } from '../src/lib/seasons.ts';
import { buildImageSeoTitle } from '../src/lib/image-seo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

export const PINTEREST_LIMITS = Object.freeze({
  titleMax: 100,
  descriptionMax: 500,
  altTextMax: 500,
  keywordsMaxCount: 10,
});

export const CSV_FORMATS = Object.freeze({
  /** Full Pinterest Bulk / Tailwind superset with every SEO & path field. */
  bulk: [
    { header: 'Title', key: 'title' },
    { header: 'Description', key: 'description' },
    { header: 'Board Name', key: 'boardName' },
    { header: 'Destination URL', key: 'destinationUrl' },
    { header: 'Media URL', key: 'mediaUrl' },
    { header: 'Pin Path', key: 'pinPath' },
    { header: 'Alt Text', key: 'altText' },
    { header: 'Keywords', key: 'keywords' },
    { header: 'Publish Date', key: 'publishDate' },
    { header: 'Item Type', key: 'itemType' },
  ],
  /** Exact 8-column header accepted directly by Pinterest Business Bulk Create Pins. */
  pinterest: [
    { header: 'Title', key: 'title' },
    { header: 'Media URL', key: 'mediaUrl' },
    { header: 'Pinterest board', key: 'boardName' },
    { header: 'Thumbnail', key: 'thumbnail' },
    { header: 'Description', key: 'description' },
    { header: 'Link', key: 'destinationUrl' },
    { header: 'Publish date', key: 'publishDate' },
    { header: 'Keywords', key: 'keywords' },
  ],
  /** Tailwind Bulk CSV importer columns. */
  tailwind: [
    { header: 'Title', key: 'title' },
    { header: 'Description', key: 'description' },
    { header: 'Board Name', key: 'boardName' },
    { header: 'Destination URL', key: 'destinationUrl' },
    { header: 'Image URL', key: 'mediaUrl' },
    { header: 'Alt Text', key: 'altText' },
    { header: 'Keywords', key: 'keywords' },
    { header: 'Schedule Date', key: 'publishDate' },
  ],
});

const CAR_TAGS = new Set(['car', 'cars', 'automotive', 'coupe', 'gt', 'supercar', 'hypercar']);
const QUIET_LUXURY_TAGS = new Set(['quiet-luxury', 'st-moritz', 'alpine-luxury', 'larp', 'private-jet']);
const GAMING_TAGS = new Set(['gaming', 'oled-gaming', 'desk-setup', 'battlestation']);
const MINIMAL_TAGS = new Set(['minimal', 'minimalist', 'cozy', 'wabi-sabi', 'sage', 'sage-green', 'warm-neutral', 'beige']);
const ARCHITECTURE_TAGS = new Set(['architecture', 'interior', 'brutalist', 'concrete', 'courtyard', 'minimal-architecture']);
const WINTER_TAGS = new Set(['winter', 'snow', 'snowy', 'ice', 'glacier', 'aurora', 'northern lights', 'christmas']);

const carsCollection = COLLECTIONS.find((c) => c.slug === 'cinematic-night-cars-4k');
const quietLuxuryCollection = COLLECTIONS.find((c) => c.slug === 'quiet-luxury-st-moritz');
const winterSeason = SEASONS.find((s) => s.slug === 'winter');

/** Strip control chars and collapse whitespace so every CSV field is clean single-line text. */
export function cleanSingleLine(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Neutralize spreadsheet formula triggers (=, +, -, @, tab, CR) at the start of text cells
 * to prevent CSV Formula Injection when opened in Excel or Google Sheets.
 */
export function sanitizeCsvCell(value) {
  const clean = cleanSingleLine(value);
  if (!clean) return '';
  if (/^[=+\-@\t\r]/.test(clean) && !/^-\d+(\.\d+)?$/.test(clean)) {
    return `'${clean}`;
  }
  return clean;
}

/** RFC 4180 CSV cell encoding with formula-injection protection. */
export function csvEscapeCell(value) {
  const safe = sanitizeCsvCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/** Fit text strictly within maxLen characters, cutting cleanly at word boundaries. */
export function fitMaxLength(text, maxLen, suffix = '') {
  const clean = cleanSingleLine(text);
  const tail = cleanSingleLine(suffix);
  const full = tail ? `${clean}${tail.startsWith(' ') ? tail : ` ${tail}`}` : clean;
  if (full.length <= maxLen) return full;

  const budget = Math.max(8, maxLen - (tail ? tail.length + 1 : 0));
  if (clean.length <= budget) {
    return tail ? `${clean} ${tail}`.slice(0, maxLen).trim() : clean;
  }
  const sliced = clean.slice(0, budget);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = (lastSpace > Math.floor(budget * 0.45) ? sliced.slice(0, lastSpace) : sliced).replace(
    /[\s–—|:;,.-]+$/,
    '',
  );
  const out = tail ? `${base || sliced.trim()} ${tail}` : base || sliced.trim();
  return out.length <= maxLen ? out : out.slice(0, maxLen).trim();
}

/** Normalize and deduplicate comma-separated long-tail keywords. */
export function buildKeywords(candidates, maxCount = PINTEREST_LIMITS.keywordsMaxCount) {
  const seen = new Set();
  const out = [];
  for (const raw of candidates) {
    const kw = cleanSingleLine(raw)
      .toLowerCase()
      .replace(/[#"'<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!kw || kw.length < 2 || seen.has(kw)) continue;
    seen.add(kw);
    out.push(kw);
    if (out.length >= maxCount) break;
  }
  return out.join(', ');
}

function normalizedTags(wp) {
  return (wp.data?.tags ?? []).map((t) => String(t).toLowerCase().trim()).filter(Boolean);
}

function hasAnyTag(wp, set) {
  return normalizedTags(wp).some((t) => set.has(t));
}

/** Append optional UTM tracking parameters without mutating hashes or existing params. */
export function appendUtmParams(urlStr, utm = {}) {
  const entries = Object.entries(utm).filter(([, v]) => Boolean(cleanSingleLine(v)));
  if (!entries.length) return urlStr;
  const u = new URL(urlStr);
  for (const [k, v] of entries) {
    u.searchParams.set(k, cleanSingleLine(v));
  }
  return u.href;
}

/**
 * Determine the optimal Pinterest Board Name for a wallpaper while preserving strict
 * isolation of /motivation/ quotes and monochrome manga-ink artwork.
 */
export function classifyWallpaperBoard(wp) {
  const d = wp.data;
  if (isMotivationItem(wp)) return 'Motivation & Quote Wallpapers';
  if (isMangaInkWallpaper(wp)) return 'Monochrome Manga & Ink Wallpapers';

  const ratio = d.height > 0 ? d.width / d.height : 1;
  const isPortrait = d.orientation === 'portrait';
  const isAmoled = isAmoledWallpaper(wp);
  const cat = String(d.category || '').toLowerCase();

  if (
    (quietLuxuryCollection &&
      filterCollectionWallpapers(quietLuxuryCollection, [wp]).length > 0) ||
    hasAnyTag(wp, QUIET_LUXURY_TAGS)
  ) {
    return 'Quiet Luxury & Alpine Wallpapers';
  }
  if (!isPortrait && ratio >= 2.0) {
    return 'Ultrawide 21:9 & Dual-Monitor 32:9 Wallpapers';
  }
  if (isPortrait && isAmoled) {
    return 'Pure Black AMOLED iPhone Wallpapers';
  }
  if (!isPortrait && isAmoled) {
    return 'Dark AMOLED 4K Desktop Wallpapers';
  }
  if (
    (carsCollection && filterCollectionWallpapers(carsCollection, [wp]).length > 0) ||
    hasAnyTag(wp, CAR_TAGS)
  ) {
    return 'Cinematic Cars & Automotive Wallpapers';
  }
  if (cat === 'space') {
    return 'Space, Planets & Cosmos Wallpapers';
  }
  if (cat === 'gaming' || hasAnyTag(wp, GAMING_TAGS)) {
    return 'OLED & Minimal Gaming Desk Wallpapers';
  }
  if (
    (winterSeason && matchesSeason(winterSeason, wp)) ||
    hasAnyTag(wp, WINTER_TAGS)
  ) {
    return 'Winter, Snow & Aurora Wallpapers';
  }
  if (cat === 'architecture' || hasAnyTag(wp, ARCHITECTURE_TAGS)) {
    return 'Architecture & Cozy Interior Wallpapers';
  }
  if (cat === 'minimal' || hasAnyTag(wp, MINIMAL_TAGS)) {
    return 'Calm Minimalist & Cozy Wallpapers';
  }
  if (isPortrait) {
    return 'iPhone & Android Lock Screen Wallpapers';
  }
  if (cat === 'nature') {
    return '4K Nature & Landscape Desktop Wallpapers';
  }
  return '4K Aesthetic Desktop Wallpapers';
}

/** Resolve native 1000x1500 pin.jpg path via media-manifest.json with graceful fallback. */
export function resolveWallpaperMedia(wp, mediaManifest, imageBase) {
  const cleanImageBase = imageBase.replace(/\/+$/, '');
  const entry = mediaManifest?.[wp.id];
  if (entry && entry['pin.jpg']) {
    const pinPath = `/wallpapers/${wp.id}/pin.jpg`;
    return {
      pinPath,
      mediaUrl: `${cleanImageBase}${pinPath}`,
      hasNativePin: true,
    };
  }
  const fallbackPath =
    (wp.data?.preview && String(wp.data.preview).startsWith('/') ? wp.data.preview : null) ||
    `/wallpapers/${wp.id}/preview.webp`;
  return {
    pinPath: fallbackPath,
    mediaUrl: `${cleanImageBase}${fallbackPath}`,
    hasNativePin: false,
  };
}

/** Build a Pinterest Bulk / Tailwind CSV row for an active wallpaper. */
export function buildWallpaperPinRow(wp, opts) {
  const { baseUrl, imageBase, mediaManifest, utm } = opts;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const d = wp.data;
  const meta = buildPinterestPinMeta(wp);
  const title = fitMaxLength(meta.title, PINTEREST_LIMITS.titleMax);

  const ratio = d.height > 0 ? d.width / d.height : 1;
  const isPortrait = d.orientation === 'portrait';
  const isAmoled = isAmoledWallpaper(wp);
  const is4k = isTrue4kWallpaper(wp);

  const formatKw =
    !isPortrait && ratio >= 4.5
      ? ['48:9 triple monitor wallpaper', 'triple monitor wallpaper', `${d.width}x${d.height} wallpaper`]
      : !isPortrait && ratio >= 3.0
        ? ['32:9 dual monitor wallpaper', 'super ultrawide wallpaper', 'odyssey g9 wallpaper']
        : !isPortrait && ratio >= 2.0
          ? ['21:9 ultrawide wallpaper', '34 inch ultrawide wallpaper', 'widescreen desktop wallpaper']
          : isPortrait && isAmoled
            ? ['pure black amoled wallpaper', 'oled iphone lock screen wallpaper', 'dark phone wallpaper']
            : isPortrait
              ? ['iphone lock screen wallpaper', 'aesthetic phone wallpaper', 'vertical qhd wallpaper']
              : is4k
                ? ['4k desktop wallpaper', 'uhd 3840x2160 wallpaper', 'macbook 4k wallpaper']
                : ['hd desktop wallpaper', 'aesthetic desktop background'];

  const boardName = classifyWallpaperBoard(wp);
  const rawKeywords = [
    ...formatKw,
    d.category ? `${String(d.category).toLowerCase()} wallpaper` : '',
    d.family ? `${String(d.family).toLowerCase()} wallpaper` : '',
    ...(d.tags || []).slice(0, 6),
    'free wallpaper no watermark',
  ];
  const keywords = buildKeywords(rawKeywords);

  const description = fitMaxLength(meta.description, PINTEREST_LIMITS.descriptionMax);

  const seoAltBase = buildImageSeoTitle({
    title: d.title,
    width: d.width,
    height: d.height,
    orientation: d.orientation,
    category: d.category,
    tags: d.tags || [],
    downloads: d.downloads,
  });
  const altText = fitMaxLength(
    d.description ? `${seoAltBase}. ${d.description}` : seoAltBase,
    PINTEREST_LIMITS.altTextMax,
  );

  const media = resolveWallpaperMedia(wp, mediaManifest, imageBase);
  const destinationUrl = appendUtmParams(`${cleanBase}/wallpaper/${wp.id}/`, utm);

  return {
    slug: wp.id,
    itemType: 'wallpaper',
    title,
    description,
    boardName,
    destinationUrl,
    mediaUrl: media.mediaUrl,
    pinPath: media.pinPath,
    thumbnail: '',
    altText,
    keywords,
    publishDate: '',
    hasNativePin: media.hasNativePin,
  };
}

/** Build a Pinterest Bulk / Tailwind CSV row for an active Matching Desktop + Phone Setup Pair. */
export function buildMatchingPairRow(pair, opts) {
  const { baseUrl, imageBase, mediaManifest, utm } = opts;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const { desktop, phone } = pair;
  const d = desktop.data;
  const p = phone.data;

  const title = fitMaxLength(
    `Matching Desktop & Phone Setup Pack: ${d.title}`,
    PINTEREST_LIMITS.titleMax,
  );
  const deskDims = `${d.width}×${d.height}`;
  const phoneDims = `${p.width}×${p.height}`;
  const rawDesc = [
    `Coordinated 2-screen wallpaper setup pack: ${d.title}.`,
    d.description ? d.description.replace(/[.!?]+$/, '') + '.' : '',
    `Includes native ${deskDims} desktop and clock-safe ${phoneDims} vertical phone files composed from the same scene — free download with zero watermarks.`,
  ]
    .filter(Boolean)
    .join(' ');
  const description = fitMaxLength(rawDesc, PINTEREST_LIMITS.descriptionMax);

  // Prefer the vertical phone pin.jpg for crisp 2:3 Pinterest visual framing, falling back to desktop pin.jpg
  const media = resolveWallpaperMedia(phone, mediaManifest, imageBase);
  const destinationUrl = appendUtmParams(`${cleanBase}/matching/#${desktop.id}`, utm);
  const altText = fitMaxLength(
    `Matching desktop (${deskDims}) and phone lock screen (${phoneDims}) wallpaper setup pack featuring ${d.title}. ${d.description || ''}`,
    PINTEREST_LIMITS.altTextMax,
  );
  const keywords = buildKeywords([
    'matching desktop and phone wallpaper',
    'desk setup wallpaper pack',
    'coordinated 4k and iphone wallpaper',
    d.category ? `${d.category} setup wallpaper` : '',
    ...(d.tags || []).slice(0, 4),
    ...(p.tags || []).slice(0, 3),
  ]);

  return {
    slug: `pair-${desktop.id}`,
    itemType: 'matching-pair',
    title,
    description,
    boardName: 'Matching Desktop & Phone Setup Packs',
    destinationUrl,
    mediaUrl: media.mediaUrl,
    pinPath: media.pinPath,
    thumbnail: '',
    altText,
    keywords,
    publishDate: '',
    hasNativePin: media.hasNativePin,
  };
}

/** Build a Pinterest Bulk / Tailwind CSV row for a live Curated Collection / Theme Setup Pack. */
export function buildCollectionPackRow(col, items, opts) {
  const { baseUrl, imageBase, mediaManifest, utm } = opts;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cover =
    (col.coverFilter ? items.find((w) => col.coverFilter(w)) : null) ||
    items.find((w) => w.data.orientation === 'portrait') ||
    items[0];
  if (!cover) return null;

  const title = fitMaxLength(
    `${col.title} Wallpaper Pack (${items.length}+ Free 4K & Phone)`,
    PINTEREST_LIMITS.titleMax,
  );
  const rawDesc = [
    col.description || col.tagline,
    `Explore ${items.length} curated high-resolution wallpapers in our ${col.title} setup pack — 4K desktop, ultrawide, and QHD+ phone sizes verified at 100% zoom, zero watermarks.`,
  ]
    .filter(Boolean)
    .join(' ');
  const description = fitMaxLength(rawDesc, PINTEREST_LIMITS.descriptionMax);

  const media = resolveWallpaperMedia(cover, mediaManifest, imageBase);
  const destinationUrl = appendUtmParams(`${cleanBase}/collections/${col.slug}/`, utm);
  const altText = fitMaxLength(
    `${col.title} curated wallpaper collection cover showing ${cover.data.title} — ${items.length} free 4K desktop and phone wallpapers.`,
    PINTEREST_LIMITS.altTextMax,
  );
  const boardName = col.includeMotivation
    ? 'Motivation & Quote Wallpapers'
    : 'Curated 4K Wallpaper Collections & Setup Packs';
  const keywords = buildKeywords([
    `${col.title.toLowerCase()} wallpaper`,
    `${col.slug.replace(/-/g, ' ')} wallpapers`,
    'curated wallpaper pack',
    '4k desktop and phone wallpaper collection',
    cover.data.category ? `${cover.data.category} aesthetic wallpaper` : '',
    ...(cover.data.tags || []).slice(0, 4),
  ]);

  return {
    slug: `collection-${col.slug}`,
    itemType: 'collection',
    title,
    description,
    boardName,
    destinationUrl,
    mediaUrl: media.mediaUrl,
    pinPath: media.pinPath,
    thumbnail: '',
    altText,
    keywords,
    publishDate: '',
    hasNativePin: media.hasNativePin,
  };
}

/**
 * Build a Pinterest Bulk / Tailwind CSV row for a dedicated Setup Pack JSON object
 * (auto-discovered from src/data/setup-packs.json, src/content/setup-packs/*.json, or --packs-dir).
 */
export function buildSetupPackRow(pack, opts) {
  const { baseUrl, imageBase, mediaManifest, bySlug, utm } = opts;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanImageBase = imageBase.replace(/\/+$/, '');
  const slug = cleanSingleLine(pack.slug || pack.id || '');
  const rawTitle = cleanSingleLine(pack.title || pack.name || slug);
  if (!slug || !rawTitle) return null;

  const title = fitMaxLength(
    /wallpaper|setup|pack/i.test(rawTitle) ? rawTitle : `${rawTitle} — Desk & Phone Setup Pack`,
    PINTEREST_LIMITS.titleMax,
  );
  const itemCount = Array.isArray(pack.items)
    ? pack.items.length
    : Array.isArray(pack.wallpapers)
      ? pack.wallpapers.length
      : Number(pack.count) || 0;
  const countPhrase = itemCount > 0 ? `Includes ${itemCount} matched screens` : 'Coordinated multi-screen wallpaper pack';
  const description = fitMaxLength(
    [
      cleanSingleLine(pack.description || pack.tagline || ''),
      `${countPhrase} for 4K desktop, ultrawide, and phone lock screens — free download, zero watermarks.`,
    ]
      .filter(Boolean)
      .join(' '),
    PINTEREST_LIMITS.descriptionMax,
  );

  // Resolve media URL: explicit mediaUrl -> coverSlug -> first item slug -> image/pinPath
  let pinPath = '';
  let mediaUrl = '';
  let hasNativePin = false;
  const coverSlug = cleanSingleLine(
    pack.coverSlug ||
      pack.cover ||
      (Array.isArray(pack.wallpapers) ? pack.wallpapers[0] : '') ||
      (Array.isArray(pack.items) && typeof pack.items[0] === 'string' ? pack.items[0] : ''),
  );
  if (pack.mediaUrl && /^https?:\/\//i.test(pack.mediaUrl)) {
    mediaUrl = cleanSingleLine(pack.mediaUrl);
    pinPath = cleanSingleLine(pack.pinPath || new URL(mediaUrl).pathname);
    hasNativePin = /pin\.jpe?g$/i.test(pinPath);
  } else if (coverSlug && bySlug?.has(coverSlug)) {
    const resolved = resolveWallpaperMedia(bySlug.get(coverSlug), mediaManifest, cleanImageBase);
    pinPath = resolved.pinPath;
    mediaUrl = resolved.mediaUrl;
    hasNativePin = resolved.hasNativePin;
  } else if (pack.pinPath || pack.image || pack.preview) {
    const rel = cleanSingleLine(pack.pinPath || pack.image || pack.preview);
    pinPath = rel.startsWith('/') ? rel : `/${rel}`;
    mediaUrl = /^https?:\/\//i.test(rel) ? rel : `${cleanImageBase}${pinPath}`;
    hasNativePin = /pin\.jpe?g$/i.test(pinPath);
  } else {
    return null;
  }

  const rawDest = cleanSingleLine(pack.url || pack.href || `/setup-packs/${slug}/`);
  const fullDest = /^https?:\/\//i.test(rawDest)
    ? rawDest
    : `${cleanBase}${rawDest.startsWith('/') ? rawDest : `/${rawDest}`}`;
  const destinationUrl = appendUtmParams(fullDest, utm);

  const altText = fitMaxLength(
    cleanSingleLine(pack.altText || `${rawTitle} coordinated desk and phone wallpaper setup pack. ${pack.description || ''}`),
    PINTEREST_LIMITS.altTextMax,
  );
  const boardName = cleanSingleLine(pack.board || pack.boardName || 'Desk & Phone Wallpaper Setup Packs');
  const keywords = buildKeywords([
    'desk setup wallpaper pack',
    'matching desktop and phone wallpapers',
    pack.category ? `${pack.category} setup pack` : '',
    ...(Array.isArray(pack.tags) ? pack.tags : []),
    ...(Array.isArray(pack.keywords) ? pack.keywords : []),
    'free 4k wallpaper bundle',
  ]);

  return {
    slug: `pack-${slug}`,
    itemType: 'setup-pack',
    title,
    description,
    boardName,
    destinationUrl,
    mediaUrl,
    pinPath,
    thumbnail: '',
    altText,
    keywords,
    publishDate: '',
    hasNativePin,
  };
}

/**
 * Interleave rows round-robin across boards so multi-month schedules never cluster
 * dozens of identical board pins back-to-back.
 */
export function interleaveByBoard(rows) {
  const buckets = new Map();
  for (const row of rows) {
    const key = row.boardName || 'General';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(row);
  }
  const lists = [...buckets.values()];
  const out = [];
  let idx = 0;
  let remaining = rows.length;
  while (remaining > 0) {
    let progressed = false;
    for (const list of lists) {
      if (idx < list.length) {
        out.push(list[idx]);
        remaining--;
        progressed = true;
      }
    }
    if (!progressed) break;
    idx++;
  }
  return out;
}

/**
 * Assign deterministic UTC Publish Dates (YYYY-MM-DDTHH:MM:SS) spread across active
 * daylight/evening Pinterest peak slots (default 14:00..22:00 UTC) at `pinsPerDay`.
 */
export function assignPublishSchedule(rows, { startDate, pinsPerDay = 5 }) {
  if (!startDate) return rows.map((r) => ({ ...r }));
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startDate).trim());
  if (!match) {
    throw new Error(`Invalid --schedule-start date "${startDate}" (expected YYYY-MM-DD)`);
  }
  const perDay = Math.max(1, Math.min(50, Math.floor(Number(pinsPerDay) || 5)));
  const startMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 14, 0, 0);
  const windowMinutes = 8 * 60; // 14:00 .. 22:00 UTC peak engagement window
  const slotStepMin = perDay > 1 ? Math.floor(windowMinutes / (perDay - 1)) : 0;

  return rows.map((row, index) => {
    const dayOffset = Math.floor(index / perDay);
    const slot = index % perDay;
    const ts = new Date(startMs + dayOffset * 86_400_000 + slot * slotStepMin * 60_000);
    const iso = ts.toISOString().slice(0, 19); // YYYY-MM-DDTHH:MM:SS (Pinterest Bulk Create format)
    return { ...row, publishDate: iso };
  });
}

/** Serialize normalized pin rows into RFC 4180 CSV string for the chosen target format. */
export function serializePinterestCsv(rows, { format = 'bulk', bom = false } = {}) {
  const schema = CSV_FORMATS[format];
  if (!schema) {
    throw new Error(`Unsupported CSV format "${format}". Expected one of: ${Object.keys(CSV_FORMATS).join(', ')}`);
  }
  const headerLine = schema.map((col) => csvEscapeCell(col.header)).join(',');
  const lines = [headerLine];
  for (const row of rows) {
    lines.push(schema.map((col) => csvEscapeCell(row[col.key] ?? '')).join(','));
  }
  const body = `${lines.join('\r\n')}\r\n`;
  return bom ? `\uFEFF${body}` : body;
}

/** Auto-discover optional dedicated Setup Packs JSON files (file or directory). */
export function loadDedicatedSetupPacks(rootDir, { packsFile = '', packsDir = '' } = {}) {
  const packs = [];
  const candidateFiles = [
    packsFile ? path.resolve(packsFile) : null,
    path.join(rootDir, 'src', 'data', 'setup-packs.json'),
  ].filter(Boolean);

  for (const filePath of candidateFiles) {
    if (!fs.existsSync(filePath)) continue;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (Array.isArray(parsed)) {
      packs.push(...parsed);
    } else if (parsed && Array.isArray(parsed.packs)) {
      packs.push(...parsed.packs);
    }
  }

  const candidateDirs = [
    packsDir ? path.resolve(packsDir) : null,
    path.join(rootDir, 'src', 'content', 'setup-packs'),
    path.join(rootDir, 'src', 'content', 'packs'),
  ].filter(Boolean);

  for (const dirPath of candidateDirs) {
    if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) continue;
    for (const file of fs.readdirSync(dirPath).sort()) {
      if (!file.endsWith('.json')) continue;
      const obj = JSON.parse(fs.readFileSync(path.join(dirPath, file), 'utf8'));
      if (obj && typeof obj === 'object') {
        packs.push({ slug: file.replace(/\.json$/, ''), ...obj });
      }
    }
  }

  return packs;
}

/** Load active catalog from disk and build validated, deduplicated Pinterest CSV rows + stats. */
export function loadCatalogAndBuildRows(options = {}) {
  const rootDir = options.rootDir || DEFAULT_ROOT;
  const baseUrl = (options.baseUrl || SITE.url || 'https://prettyscreens.com').replace(/\/+$/, '');
  const imageBase = (options.imageBase || process.env.PUBLIC_IMAGE_BASE || SITE.imageBase || baseUrl).replace(
    /\/+$/,
    '',
  );
  const include = new Set(
    (options.include || ['wallpapers', 'pairs', 'collections', 'packs']).map((s) => String(s).toLowerCase().trim()),
  );
  const excludeMotivation = Boolean(options.excludeMotivation);
  const excludeManga = Boolean(options.excludeManga);
  const boardFilter = cleanSingleLine(options.board || '').toLowerCase();
  const utm = options.utm || {};

  const wallpapersDir = path.join(rootDir, 'src', 'content', 'wallpapers');
  const retiredPath = path.join(rootDir, 'src', 'data', 'retired.json');
  const pairsPath = path.join(rootDir, 'src', 'data', 'pairs.json');
  const manifestPath = path.join(rootDir, 'src', 'data', 'media-manifest.json');

  const retired = new Set(
    fs.existsSync(retiredPath) ? JSON.parse(fs.readFileSync(retiredPath, 'utf8')) : [],
  );
  const mediaManifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : {};

  const activeWallpapers = fs
    .readdirSync(wallpapersDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const id = f.replace(/\.json$/, '');
      const data = JSON.parse(fs.readFileSync(path.join(wallpapersDir, f), 'utf8'));
      data.added = new Date(data.added || 0);
      return { id, data };
    })
    .filter((w) => !retired.has(w.id))
    .sort((a, b) => b.data.added.getTime() - a.data.added.getTime() || a.id.localeCompare(b.id));

  const bySlug = new Map(activeWallpapers.map((w) => [w.id, w]));
  const rowOpts = { baseUrl, imageBase, mediaManifest, bySlug, utm };
  const rawRows = [];

  // 1. All active wallpapers
  if (include.has('wallpapers') || include.has('all')) {
    for (const wp of activeWallpapers) {
      if (excludeMotivation && isMotivationItem(wp)) continue;
      if (excludeManga && isMangaInkWallpaper(wp)) continue;
      rawRows.push(buildWallpaperPinRow(wp, rowOpts));
    }
  }

  // 2. Active Matching Desktop + Phone Setup Pairs (src/data/pairs.json)
  if ((include.has('pairs') || include.has('all')) && fs.existsSync(pairsPath)) {
    const rawPairs = JSON.parse(fs.readFileSync(pairsPath, 'utf8'));
    for (const entry of rawPairs) {
      if (!Array.isArray(entry) || entry.length < 2) continue;
      const desktop = bySlug.get(entry[0]);
      const phone = bySlug.get(entry[1]);
      if (!desktop || !phone) continue;
      rawRows.push(buildMatchingPairRow({ desktop, phone }, rowOpts));
    }
  }

  // 3. Live Curated Collections / Setup Packs (src/lib/collections.ts)
  if (include.has('collections') || include.has('all')) {
    const liveCols = liveCollections(activeWallpapers);
    for (const col of liveCols) {
      if (excludeMotivation && col.includeMotivation) continue;
      const items = filterCollectionWallpapers(col, activeWallpapers);
      const row = buildCollectionPackRow(col, items, rowOpts);
      if (row) rawRows.push(row);
    }
  }

  // 4. Dedicated Setup Packs (src/data/setup-packs.json, src/content/setup-packs/*.json, or --packs-dir)
  if (include.has('packs') || include.has('setup-packs') || include.has('all')) {
    const dedicatedPacks = loadDedicatedSetupPacks(rootDir, {
      packsFile: options.packsFile,
      packsDir: options.packsDir,
    });
    for (const pack of dedicatedPacks) {
      const row = buildSetupPackRow(pack, rowOpts);
      if (row) rawRows.push(row);
    }
  }

  // Deduplicate by (itemType, slug) & apply optional board filter
  const deduped = [];
  const seenKeys = new Set();
  for (const row of rawRows) {
    const key = `${row.itemType}:${row.slug}`;
    if (seenKeys.has(key)) continue;
    if (boardFilter && !row.boardName.toLowerCase().includes(boardFilter)) continue;
    seenKeys.add(key);
    deduped.push(row);
  }

  const ordered = options.interleave === false ? deduped : interleaveByBoard(deduped);
  const scheduled = options.scheduleStart
    ? assignPublishSchedule(ordered, {
        startDate: options.scheduleStart,
        pinsPerDay: options.pinsPerDay,
      })
    : ordered;

  // Compute summary diagnostics
  const countsByType = {};
  const countsByBoard = {};
  let nativePinCount = 0;
  let maxTitleLen = 0;
  let maxDescLen = 0;
  let maxAltLen = 0;

  for (const r of scheduled) {
    countsByType[r.itemType] = (countsByType[r.itemType] || 0) + 1;
    countsByBoard[r.boardName] = (countsByBoard[r.boardName] || 0) + 1;
    if (r.hasNativePin) nativePinCount++;
    if (r.title.length > maxTitleLen) maxTitleLen = r.title.length;
    if (r.description.length > maxDescLen) maxDescLen = r.description.length;
    if (r.altText.length > maxAltLen) maxAltLen = r.altText.length;
  }

  return {
    rows: scheduled,
    stats: {
      totalRows: scheduled.length,
      activeWallpapersCount: activeWallpapers.length,
      countsByType,
      countsByBoard,
      nativePinCount,
      nativePinPct: scheduled.length ? Math.round((nativePinCount / scheduled.length) * 1000) / 10 : 0,
      maxTitleLen,
      maxDescLen,
      maxAltLen,
      firstPublishDate: scheduled[0]?.publishDate || '',
      lastPublishDate: scheduled[scheduled.length - 1]?.publishDate || '',
    },
  };
}

function parseCliArgs(argv) {
  const opts = {
    format: 'bulk',
    out: '',
    include: ['wallpapers', 'pairs', 'collections', 'packs'],
    scheduleStart: '',
    pinsPerDay: 5,
    interleave: true,
    bom: false,
    board: '',
    excludeMotivation: false,
    excludeManga: false,
    packsFile: '',
    packsDir: '',
    baseUrl: SITE.url,
    imageBase: process.env.PUBLIC_IMAGE_BASE || SITE.imageBase,
    utm: {},
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const nextVal = () => {
      if (arg.includes('=')) return arg.slice(arg.indexOf('=') + 1);
      return argv[++i] ?? '';
    };

    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--bom') opts.bom = true;
    else if (arg === '--no-interleave') opts.interleave = false;
    else if (arg === '--exclude-motivation') opts.excludeMotivation = true;
    else if (arg === '--exclude-manga') opts.excludeManga = true;
    else if (arg === '--format' || arg.startsWith('--format=')) opts.format = nextVal().toLowerCase();
    else if (arg === '--out' || arg.startsWith('--out=')) opts.out = nextVal();
    else if (arg === '--include' || arg.startsWith('--include=')) {
      opts.include = nextVal()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === '--schedule-start' || arg.startsWith('--schedule-start=')) opts.scheduleStart = nextVal();
    else if (arg === '--pins-per-day' || arg.startsWith('--pins-per-day=')) opts.pinsPerDay = Number(nextVal()) || 5;
    else if (arg === '--board' || arg.startsWith('--board=')) opts.board = nextVal();
    else if (arg === '--packs-file' || arg.startsWith('--packs-file=')) opts.packsFile = nextVal();
    else if (arg === '--packs-dir' || arg.startsWith('--packs-dir=')) opts.packsDir = nextVal();
    else if (arg === '--base-url' || arg.startsWith('--base-url=')) opts.baseUrl = nextVal();
    else if (arg === '--image-base' || arg.startsWith('--image-base=')) opts.imageBase = nextVal();
    else if (arg === '--utm-source' || arg.startsWith('--utm-source=')) opts.utm.utm_source = nextVal();
    else if (arg === '--utm-medium' || arg.startsWith('--utm-medium=')) opts.utm.utm_medium = nextVal();
    else if (arg === '--utm-campaign' || arg.startsWith('--utm-campaign=')) opts.utm.utm_campaign = nextVal();
  }
  return opts;
}

function printHelp() {
  console.log(`PrettyScreens Pinterest Bulk-Upload & Tailwind CSV Exporter

Usage:
  node scripts/export-pinterest-csv.mjs [options]

Options:
  --format=<bulk|pinterest|tailwind>   CSV column format (default: bulk)
  --out=<file.csv>                     Write CSV to file (default: stdout)
  --include=<list>                     wallpapers,pairs,collections,packs (default: all)
  --schedule-start=<YYYY-MM-DD>        Optional UTC schedule start date
  --pins-per-day=<N>                   Scheduled pins per day (default: 5)
  --no-interleave                      Keep newest-first order instead of board round-robin
  --board=<substring>                  Export only rows matching a board name
  --exclude-motivation                 Exclude /motivation/ quote pins
  --exclude-manga                      Exclude monochrome manga-ink pins
  --packs-file=<path.json>             Extra dedicated Setup Packs JSON array
  --packs-dir=<dir>                    Extra directory of Setup Pack JSON files
  --base-url=<https://...>             Override site base URL (default: ${SITE.url})
  --image-base=<https://...>           Override image CDN base URL (default: ${SITE.imageBase})
  --utm-source=<s> --utm-medium=<m>    Optional UTM tracking parameters on Destination URL
  --bom                                Prepend UTF-8 BOM for Excel compatibility
  -h, --help                           Show this help message
`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }
  const { rows, stats } = loadCatalogAndBuildRows(opts);
  const csv = serializePinterestCsv(rows, { format: opts.format, bom: opts.bom });

  if (opts.out) {
    const outPath = path.resolve(opts.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, csv, 'utf8');
    console.log(
      `✓ Exported ${stats.totalRows} Pinterest pins (${opts.format}) -> ${opts.out}`,
    );
    console.log(
      `  Breakdown: ${Object.entries(stats.countsByType)
        .map(([k, v]) => `${k}=${v}`)
        .join(', ')}`,
    );
    console.log(
      `  Boards: ${Object.keys(stats.countsByBoard).length} | Native 1000×1500 pin.jpg: ${stats.nativePinCount}/${stats.totalRows} (${stats.nativePinPct}%)`,
    );
    console.log(
      `  Max lengths: Title ${stats.maxTitleLen}/${PINTEREST_LIMITS.titleMax} · Description ${stats.maxDescLen}/${PINTEREST_LIMITS.descriptionMax} · Alt ${stats.maxAltLen}/${PINTEREST_LIMITS.altTextMax}`,
    );
    if (stats.firstPublishDate) {
      console.log(`  Schedule span: ${stats.firstPublishDate} -> ${stats.lastPublishDate}`);
    }
  } else {
    process.stdout.write(csv);
  }
}
