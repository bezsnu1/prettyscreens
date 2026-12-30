// Pure personalization, filtering, and dynamic queue ranking engine for /discover/ (TikTok-style feed).

import type { DiscoverFeedItem } from '../scripts/shared';
import { readHashOrSearchParams } from './tool-hardening.ts';
import { isMangaInkWallpaper } from './wallpaper-predicates.mjs';

export type DiscoverMode = 'foryou' | 'latest' | 'portrait' | 'landscape';
export type DiscoverMood = 'all' | 'amoled' | 'dark' | 'minimal' | 'nature' | 'space' | 'architecture';
export type DiscoverSignal = 'save' | 'download' | 'dwell' | 'skip' | 'more' | 'less';

export interface DiscoverFilterState {
  mood: DiscoverMood;
  collection: string;
  tag: string;
  color: string;
}

export interface DiscoverTasteProfile {
  tags: Record<string, number>;
  categories: Record<string, number>;
  colors: Record<string, number>;
  dismissed: string[];
  downloaded?: string[];
}

export const TASTE_STORAGE_KEY = 'wh_discover_taste_v1';

export const SIGNAL_WEIGHTS: Readonly<Record<DiscoverSignal, number>> = {
  save: 4,
  download: 5,
  dwell: 1.5,
  skip: -1,
  more: 6,
  less: -4,
};

export const DISCOVER_MOODS: ReadonlyArray<{ id: DiscoverMood; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'amoled', label: 'AMOLED' },
  { id: 'dark', label: 'Dark' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'nature', label: 'Nature' },
  { id: 'space', label: 'Space' },
  { id: 'architecture', label: 'Architecture' },
];

const GENERIC_DEVICE_TAGS = new Set(['desktop', 'phone', 'steam-deck', '4k', '2k', 'hd', 'wallpaper', 'wallpapers']);

export function createEmptyTasteProfile(): DiscoverTasteProfile {
  return { tags: {}, categories: {}, colors: {}, dismissed: [] };
}

export function createDefaultFilterState(): DiscoverFilterState {
  return { mood: 'all', collection: '', tag: '', color: '' };
}

/** Treat the old cat alias as mood at the same precedence as its own URL part. */
export function readDiscoverParams(loc: Pick<URL, 'search' | 'hash'>): URLSearchParams {
  const params = readHashOrSearchParams(loc);
  const fragment = new URLSearchParams(loc.hash.slice(1));
  if (fragment.has('cat') && !fragment.has('mood')) params.set('mood', fragment.get('cat')!);
  else if (!params.has('mood') && params.has('cat')) params.set('mood', params.get('cat')!);
  params.delete('cat');
  return params;
}

export function discoverUrl(href: string, filters: DiscoverFilterState, mode: DiscoverMode, slug?: string): URL {
  const url = new URL(href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  // "from" seeds the first order only. Replaying it would recreate a cleared filter.
  for (const key of ['w', 'collection', 'tag', 'color', 'mood', 'cat', 'orient', 'from']) {
    url.searchParams.delete(key);
    fragment.delete(key);
  }
  if (url.searchParams.get('mode') === 'latest') url.searchParams.delete('mode');
  if (fragment.get('mode') === 'latest') fragment.delete('mode');
  if (mode === 'latest') fragment.set('mode', 'latest');
  if (slug) fragment.set('w', slug);
  if (mode === 'portrait' || mode === 'landscape') fragment.set('orient', mode);
  if (filters.collection) fragment.set('collection', filters.collection);
  if (filters.tag) fragment.set('tag', filters.tag);
  if (filters.color) fragment.set('color', filters.color);
  if (filters.mood !== 'all') fragment.set('mood', filters.mood);
  url.hash = fragment.toString();
  return url;
}

export function hexLuma(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return 128;
  const n = parseInt(m[1], 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
}

function clampWeight(v: number, min = -16, max = 32): number {
  if (!Number.isFinite(v)) return 0;
  return Math.round(Math.max(min, Math.min(max, v)) * 100) / 100;
}

function trimWeights(map: Record<string, number>, limit = 64): Record<string, number> {
  const entries = Object.entries(map)
    .filter(([k, v]) => k && Number.isFinite(v) && Math.abs(v) >= 0.25)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, limit);
  return Object.fromEntries(entries);
}

export function sanitizeTasteProfile(raw: unknown): DiscoverTasteProfile {
  if (!raw || typeof raw !== 'object') return createEmptyTasteProfile();
  const obj = raw as Record<string, unknown>;
  const cleanMap = (m: unknown, limit: number): Record<string, number> => {
    if (!m || typeof m !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(m as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        const c = clampWeight(v);
        if (Math.abs(c) >= 0.25) out[k.toLowerCase().trim()] = c;
      }
    }
    return trimWeights(out, limit);
  };
  const dismissed = Array.isArray(obj.dismissed)
    ? obj.dismissed.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 80)
    : [];
  const downloaded = Array.isArray(obj.downloaded)
    ? obj.downloaded.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 40)
    : [];
  return {
    tags: cleanMap(obj.tags, 64),
    categories: cleanMap(obj.categories, 24),
    colors: cleanMap(obj.colors, 16),
    dismissed,
    ...(downloaded.length ? { downloaded } : {}),
  };
}

export function applyTasteSignal(
  profile: DiscoverTasteProfile,
  item: Pick<DiscoverFeedItem, 'id' | 'category' | 'tags' | 'colorFamily'>,
  signal: DiscoverSignal,
): DiscoverTasteProfile {
  const delta = SIGNAL_WEIGHTS[signal];
  const prevDownloaded = Array.isArray(profile.downloaded) ? [...profile.downloaded] : [];
  const next: DiscoverTasteProfile = {
    tags: { ...profile.tags },
    categories: { ...profile.categories },
    colors: { ...profile.colors },
    dismissed: [...profile.dismissed],
    ...(prevDownloaded.length ? { downloaded: prevDownloaded } : {}),
  };

  const cat = (item.category || '').toLowerCase().trim();
  if (cat) {
    next.categories[cat] = clampWeight((next.categories[cat] || 0) + delta);
  }

  const fam = (item.colorFamily || '').toLowerCase().trim();
  if (fam) {
    next.colors[fam] = clampWeight((next.colors[fam] || 0) + delta);
  }

  for (const rawTag of item.tags || []) {
    const tag = rawTag.toLowerCase().trim();
    if (!tag || GENERIC_DEVICE_TAGS.has(tag)) continue;
    next.tags[tag] = clampWeight((next.tags[tag] || 0) + delta);
  }

  if (signal === 'less' && item.id) {
    next.dismissed = [item.id, ...next.dismissed.filter((id) => id !== item.id)].slice(0, 80);
  } else if ((signal === 'save' || signal === 'download' || signal === 'more') && item.id) {
    next.dismissed = next.dismissed.filter((id) => id !== item.id);
  }

  if (signal === 'download' && item.id) {
    next.downloaded = [item.id, ...prevDownloaded.filter((id) => id !== item.id)].slice(0, 80);
  }

  next.tags = trimWeights(next.tags, 64);
  next.categories = trimWeights(next.categories, 24);
  next.colors = trimWeights(next.colors, 16);
  return next;
}

export function isMotivationItem(item: Pick<DiscoverFeedItem, 'category' | 'tags'>): boolean {
  if ((item.category || '').toLowerCase() === 'motivation') return true;
  return (item.tags || []).some((t) => t.toLowerCase() === 'motivation');
}

export function matchesMood(item: DiscoverFeedItem, mood: DiscoverMood): boolean {
  if (mood === 'all') return true;
  const cat = (item.category || '').toLowerCase();
  const tags = (item.tags || []).map((t) => t.toLowerCase());
  const cols = item.collections || [];
  const hay = `${item.id} ${item.title} ${cat} ${tags.join(' ')}`.toLowerCase();
  const luma = hexLuma(item.color);

  switch (mood) {
    case 'amoled':
      return (
        cols.includes('amoled-dark') ||
        cols.includes('pure-black-amoled-essentials') ||
        /\b(amoled|oled|obsidian|void|pitch black|matte black)\b/.test(hay.replace(/-/g, ' ')) ||
        (cat === 'dark' && luma < 26)
      );
    case 'dark':
      return cat === 'dark' || luma < 52 || cols.includes('amoled-dark') || cols.includes('dark-mode-lock-screens') || tags.includes('dark') || tags.includes('night');
    case 'minimal':
      return cat === 'minimal' || cols.includes('calm-minimal') || cols.includes('minimal-work-desktop') || tags.includes('minimal') || tags.includes('minimalist');
    case 'nature':
      return (
        cat === 'nature' ||
        cat === 'winter' ||
        cols.includes('nordic-nature') ||
        cols.includes('calm-nature-for-focus') ||
        /\b(nature|forest|mountain|fjord|alpine|ocean|lake|aurora|glacier|tree|trees|desert)\b/.test(hay.replace(/-/g, ' '))
      );
    case 'space':
      return (
        cat === 'space' ||
        cols.includes('deep-space-cosmos') ||
        /\b(space|nebula|cosmos|orbit|saturn|galaxy|planet|starfield|astronomy|lunar)\b/.test(hay.replace(/-/g, ' '))
      );
    case 'architecture':
      return (
        cat === 'architecture' ||
        /\b(architecture|architectural|concrete|arches|building|skyline|city|interior|travertine|bridge)\b/.test(hay.replace(/-/g, ' '))
      );
    default:
      return true;
  }
}

export interface FilterFeedOptions {
  allowExcluded?: boolean;
  onlyMangaInk?: boolean;
}

export function filterFeedItems(
  items: readonly DiscoverFeedItem[],
  filters: DiscoverFilterState,
  options: FilterFeedOptions = {},
): DiscoverFeedItem[] {
  const tagLower = filters.tag.toLowerCase().trim();
  const colorLower = filters.color.toLowerCase().trim();
  const col = filters.collection.trim();
  const explicitNicheFilter = Boolean(col || tagLower);

  return items.filter((w) => {
    // Hard isolation rule: quote wallpapers from /motivation/ never appear in /discover/.
    if (isMotivationItem(w)) return false;
    if (!explicitNicheFilter) {
      if (options.onlyMangaInk) {
        if (!isMangaInkWallpaper(w)) return false;
      } else if (!options.allowExcluded) {
        if (w.excludeFromHome || isMangaInkWallpaper(w)) return false;
      } else if (isMangaInkWallpaper(w)) {
        // Photorealistic niche entry (e.g. Quiet Luxury LARP) still keeps manga-ink out.
        return false;
      }
    }
    if (col && !w.collections?.includes(col)) return false;
    if (filters.mood !== 'all' && !matchesMood(w, filters.mood)) return false;
    if (tagLower && !(w.tags || []).some((t) => t.toLowerCase() === tagLower)) return false;
    if (colorLower) {
      const isHex = colorLower.startsWith('#');
      if (isHex) {
        const pal = [w.color, ...(w.palette || [])].map((c) => c.toLowerCase());
        if (!pal.includes(colorLower)) return false;
      } else if ((w.colorFamily || '').toLowerCase() !== colorLower) {
        return false;
      }
    }
    return true;
  });
}

/** Quality tier rank: 0 = sharp photo, 1 = procedural code art, 2 = flat retire-queued art. */
export function qualityTierRank(item: Pick<DiscoverFeedItem, 'code' | 'flat'>): number {
  if (item.flat) return 2;
  if (item.code) return 1;
  return 0;
}

export function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const a = [...arr];
  let s = seed >>> 0;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface RankContext {
  profile: DiscoverTasteProfile;
  savedIds: ReadonlySet<string>;
  recentIds: ReadonlySet<string>;
  nowMs?: number;
  month?: number;
}

export function scoreForYouItem(
  w: DiscoverFeedItem,
  ctx: RankContext,
  historyTagCounts?: ReadonlyMap<string, number>,
): number {
  let s = 0;
  const cat = (w.category || '').toLowerCase();
  const fam = (w.colorFamily || '').toLowerCase();

  // Live session & persisted taste signals
  s += ctx.profile.categories[cat] || 0;
  s += (ctx.profile.colors[fam] || 0) * 0.65;

  // Sum up to top 3 matching tag weights so multi-tag items don't run away uncontrollably
  const tagScores: number[] = [];
  for (const rawT of w.tags || []) {
    const t = rawT.toLowerCase();
    if (GENERIC_DEVICE_TAGS.has(t)) continue;
    const wgt = (ctx.profile.tags[t] || 0) + (historyTagCounts?.get(t) || 0) * 0.8;
    if (wgt !== 0) tagScores.push(wgt);
  }
  tagScores.sort((a, b) => Math.abs(b) - Math.abs(a));
  for (let i = 0; i < Math.min(3, tagScores.length); i++) {
    s += tagScores[i];
  }

  if (historyTagCounts && cat) {
    s += (historyTagCounts.get(cat) || 0) * 0.8;
  }

  // Freshness & seasonal bonus
  const now = ctx.nowMs ?? Date.now();
  const month = ctx.month ?? new Date(now).getMonth() + 1;
  const parsed = Date.parse(w.added);
  if (Number.isFinite(parsed)) {
    const ageDays = (now - parsed) / 86400000;
    if (ageDays < 7) s += 1.5;
    else if (ageDays < 21) s += 0.6;
  }
  if (w.months?.includes(month)) s += 2;

  // Do not lead with wallpapers the visitor already bookmarked
  if (ctx.savedIds.has(w.id)) s -= 40;
  else if (ctx.recentIds.has(w.id)) s -= 4;

  return s;
}

/**
 * Diversity spacing within a single quality tier: avoids back-to-back items sharing
 * the same category or colorFamily whenever other candidates exist nearby in rank order.
 */
export function diversifySlice(
  ranked: readonly DiscoverFeedItem[],
  prev?: Pick<DiscoverFeedItem, 'category' | 'colorFamily'> | null,
  windowSize = 18,
): DiscoverFeedItem[] {
  if (ranked.length <= 1) return [...ranked];
  const pool = [...ranked];
  const out: DiscoverFeedItem[] = [];
  let lastCat = (prev?.category || '').toLowerCase();
  let lastColor = (prev?.colorFamily || '').toLowerCase();

  while (pool.length) {
    const limit = Math.min(pool.length, windowSize);
    let pickIdx = -1;

    if (lastCat || lastColor) {
      // 1st choice (local window): differs in BOTH category and colorFamily
      for (let i = 0; i < limit; i++) {
        const c = (pool[i].category || '').toLowerCase();
        const f = (pool[i].colorFamily || '').toLowerCase();
        if (c !== lastCat && f !== lastColor) {
          pickIdx = i;
          break;
        }
      }
      // 2nd choice (local window): differs in category (avoid back-to-back same category even with different colors)
      if (pickIdx < 0 && lastCat) {
        for (let i = 0; i < limit; i++) {
          const c = (pool[i].category || '').toLowerCase();
          if (c !== lastCat) {
            pickIdx = i;
            break;
          }
        }
      }
      // 3rd choice (full remaining slice): differs in BOTH category and colorFamily
      if (pickIdx < 0 && pool.length > limit) {
        for (let i = limit; i < pool.length; i++) {
          const c = (pool[i].category || '').toLowerCase();
          const f = (pool[i].colorFamily || '').toLowerCase();
          if (c !== lastCat && f !== lastColor) {
            pickIdx = i;
            break;
          }
        }
      }
      // 4th choice (full remaining slice): differs in category before ever repeating the same category
      if (pickIdx < 0 && lastCat && pool.length > limit) {
        for (let i = limit; i < pool.length; i++) {
          const c = (pool[i].category || '').toLowerCase();
          if (c !== lastCat) {
            pickIdx = i;
            break;
          }
        }
      }
      // 5th choice (fallback when only one category remains): differ in colorFamily
      if (pickIdx < 0 && lastColor) {
        for (let i = 0; i < pool.length; i++) {
          const f = (pool[i].colorFamily || '').toLowerCase();
          if (f !== lastColor) {
            pickIdx = i;
            break;
          }
        }
      }
    }

    const chosen = pool.splice(pickIdx >= 0 ? pickIdx : 0, 1)[0];
    out.push(chosen);
    lastCat = (chosen.category || '').toLowerCase();
    lastColor = (chosen.colorFamily || '').toLowerCase();
  }
  return out;
}

function rankTierSlice(
  tierItems: readonly DiscoverFeedItem[],
  ctx: RankContext,
  historyTagCounts: ReadonlyMap<string, number>,
  seed: number,
  exploreEvery = 4,
  prev?: Pick<DiscoverFeedItem, 'category' | 'colorFamily'> | null,
): DiscoverFeedItem[] {
  if (tierItems.length <= 1) return [...tierItems];
  const shuffled = seededShuffle(tierItems, seed);
  const scores = new Map<string, number>();
  for (const w of shuffled) {
    scores.set(w.id, scoreForYouItem(w, ctx, historyTagCounts));
  }
  const ranked = [...shuffled].sort((a, b) => (scores.get(b.id) || 0) - (scores.get(a.id) || 0));

  // Interleave top personalized matches with fresh exploration picks within the same quality tier
  // so photos always stay ahead of code renders while the feed never feels repetitive.
  const out: DiscoverFeedItem[] = [];
  const used = new Set<string>();
  let r = 0;
  let f = 0;
  while (out.length < tierItems.length) {
    const pickExplore = exploreEvery > 0 && out.length % exploreEvery === exploreEvery - 1;
    const src = pickExplore ? shuffled : ranked;
    const idx = pickExplore ? f++ : r++;
    const candidate = src[idx % src.length];
    if (candidate && !used.has(candidate.id)) {
      used.add(candidate.id);
      out.push(candidate);
    }
    if (r + f > tierItems.length * 4) break;
  }
  for (const w of ranked) {
    if (!used.has(w.id)) out.push(w);
  }
  return diversifySlice(out, prev);
}

export interface BuildFeedOrderOptions {
  items: readonly DiscoverFeedItem[];
  mode: DiscoverMode;
  filters: DiscoverFilterState;
  phoneViewport: boolean;
  allowSuperwide?: boolean;
  profile: DiscoverTasteProfile;
  savedList?: readonly string[];
  recentList?: readonly string[];
  startSlug?: string;
  nowMs?: number;
}

export function buildFeedOrder(opts: BuildFeedOrderOptions): DiscoverFeedItem[] {
  const cleanAll = opts.items.filter((w) => !isMotivationItem(w));
  const startEntry = opts.startSlug ? cleanAll.find((w) => w.id === opts.startSlug) : undefined;
  const startIsMangaInk = startEntry ? isMangaInkWallpaper(startEntry) : false;
  const startIsExcluded = Boolean(startEntry?.excludeFromHome);
  const mangaCount = startIsMangaInk ? cleanAll.filter((w) => isMangaInkWallpaper(w)).length : 0;
  const filterOpts: FilterFeedOptions = startIsMangaInk
    ? mangaCount >= 4
      ? { onlyMangaInk: true }
      : { allowExcluded: true }
    : startIsExcluded
      ? { allowExcluded: true }
      : {};
  const pool = filterFeedItems(cleanAll, opts.filters, filterOpts);
  // When entering from a manga-ink wallpaper before 4 manga-ink pieces exist, keep all manga-ink peers in the pool too.
  if (startIsMangaInk && mangaCount < 4 && !opts.filters.collection.trim() && !opts.filters.tag.trim()) {
    const existingIds = new Set(pool.map((w) => w.id));
    for (const w of cleanAll) {
      if (isMangaInkWallpaper(w) && !existingIds.has(w.id)) {
        pool.push(w);
        existingIds.add(w.id);
      }
    }
  }
  const dismissedSet = new Set(opts.profile.dismissed);

  let list = pool;
  if (opts.mode === 'portrait' || opts.mode === 'landscape') {
    list = pool.filter((w) => w.orientation === opts.mode);
  } else if (opts.mode === 'latest') {
    list = [...pool].sort((a, b) => Date.parse(b.added) - Date.parse(a.added));
  } else if (opts.mode === 'foryou') {
    const activePool = pool.filter((w) => !dismissedSet.has(w.id));
    const workingPool = activePool.length >= 4 ? activePool : pool;
    const prefOrient = opts.phoneViewport ? 'portrait' : 'landscape';
    const hasExplicitFilter =
      opts.filters.mood !== 'all' || Boolean(opts.filters.collection || opts.filters.tag || opts.filters.color);
    const orientFit = workingPool.filter((w) => w.orientation === prefOrient);
    // On standard 16:9 / phone screens, keep extreme 32:9 dual-monitor strips out of default For You unless explicitly filtered.
    const ratioFit =
      !hasExplicitFilter && !opts.allowSuperwide
        ? orientFit.filter((w) => w.width / Math.max(1, w.height) < 2.8)
        : orientFit;
    const shapePool = ratioFit.length >= 10 ? ratioFit : orientFit;
    // When no narrow tag/mood filter forces mixed orientations, prefer the visitor's screen shape
    const base = shapePool.length >= (hasExplicitFilter ? 4 : 10) ? shapePool : workingPool;

    const savedIds = new Set(opts.savedList || []);
    const recentIds = new Set(opts.recentList || []);
    const historySeeds = new Set([...savedIds, ...recentIds]);
    const historyTagCounts = new Map<string, number>();
    for (const w of cleanAll) {
      if (!historySeeds.has(w.id)) continue;
      for (const t of [...(w.tags || []), w.category]) {
        const k = t.toLowerCase();
        if (!GENERIC_DEVICE_TAGS.has(k)) {
          historyTagCounts.set(k, (historyTagCounts.get(k) || 0) + 1);
        }
      }
    }

    const nowMs = opts.nowMs ?? Date.now();
    const daySeed = Math.floor(nowMs / 86400000) * 7919 + base.length;
    const ctx: RankContext = { profile: opts.profile, savedIds, recentIds, nowMs };

    const startHit = opts.startSlug
      ? base.find((w) => w.id === opts.startSlug) ||
        pool.find((w) => w.id === opts.startSlug) ||
        (!opts.filters.collection ? cleanAll.find((w) => w.id === opts.startSlug) : undefined)
      : undefined;
    const restBase = startHit ? base.filter((w) => w.id !== startHit.id) : base;

    // Strict quality tiers: 0 = photos, 1 = code art, 2 = flat retire-queued art
    const photos = restBase.filter((w) => qualityTierRank(w) === 0);
    const codeRenders = restBase.filter((w) => qualityTierRank(w) === 1);
    const flatRenders = restBase.filter((w) => qualityTierRank(w) === 2);

    const rankedPhotos = rankTierSlice(photos, ctx, historyTagCounts, daySeed, 4, startHit ?? null);
    const rankedCode = rankTierSlice(
      codeRenders,
      ctx,
      historyTagCounts,
      daySeed + 17,
      4,
      rankedPhotos.length ? rankedPhotos[rankedPhotos.length - 1] : startHit ?? null,
    );
    const rankedFlat = rankTierSlice(
      flatRenders,
      ctx,
      historyTagCounts,
      daySeed + 31,
      0,
      rankedCode.length ? rankedCode[rankedCode.length - 1] : rankedPhotos[rankedPhotos.length - 1] ?? startHit ?? null,
    );

    list = [...(startHit ? [startHit] : []), ...rankedPhotos, ...rankedCode, ...rankedFlat];
  }

  // Enforce flat retire-queued pieces last everywhere except chronological "Latest"
  if (opts.mode !== 'latest') {
    list = [...list.filter((w) => !w.flat), ...list.filter((w) => w.flat)];
  }

  if (opts.startSlug) {
    const hit =
      list.find((w) => w.id === opts.startSlug) ||
      pool.find((w) => w.id === opts.startSlug) ||
      (!opts.filters.collection ? cleanAll.find((w) => w.id === opts.startSlug) : undefined);
    if (hit) {
      list = [hit, ...list.filter((w) => w.id !== opts.startSlug)];
    }
  }

  return list;
}

/**
 * Dynamically re-ranks the unviewed tail of the `For You` queue after a live user signal
 * without repeating already-seen wallpapers or violating photo > code > flat quality tiers.
 */
export function reRankForYouTail(
  currentOrder: readonly DiscoverFeedItem[],
  keepCount: number,
  seenIds: ReadonlySet<string>,
  ctx: RankContext,
): DiscoverFeedItem[] {
  const safeKeep = Math.max(0, Math.min(currentOrder.length, keepCount));
  const head = currentOrder.slice(0, safeKeep);
  const headIds = new Set(head.map((w) => w.id));
  const dismissedSet = new Set(ctx.profile.dismissed);

  const tailCandidates = currentOrder
    .slice(safeKeep)
    .filter((w) => !headIds.has(w.id) && !seenIds.has(w.id) && !dismissedSet.has(w.id) && !isMotivationItem(w));

  if (tailCandidates.length <= 1) {
    return [...head, ...tailCandidates];
  }

  const sortByScore = (arr: DiscoverFeedItem[]) =>
    [...arr].sort((a, b) => scoreForYouItem(b, ctx) - scoreForYouItem(a, ctx));

  const headLast = head.length ? head[head.length - 1] : null;
  const photos = diversifySlice(sortByScore(tailCandidates.filter((w) => qualityTierRank(w) === 0)), headLast);
  const codeRenders = diversifySlice(
    sortByScore(tailCandidates.filter((w) => qualityTierRank(w) === 1)),
    photos.length ? photos[photos.length - 1] : headLast,
  );
  const flatRenders = diversifySlice(
    sortByScore(tailCandidates.filter((w) => qualityTierRank(w) === 2)),
    codeRenders.length ? codeRenders[codeRenders.length - 1] : photos.length ? photos[photos.length - 1] : headLast,
  );

  return [...head, ...photos, ...codeRenders, ...flatRenders];
}
