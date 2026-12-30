// Pure local personalization & anti-monoculture slotted ranker for the homepage (/).
// Shares localStorage key `wh_discover_taste_v1` with /discover/ (zero accounts, zero cookies, zero tracking).

import { extractThemeClusters, type ColorFamily } from './curate.ts';
import {
  createEmptyTasteProfile,
  sanitizeTasteProfile,
  SIGNAL_WEIGHTS,
  TASTE_STORAGE_KEY,
  type DiscoverSignal,
  type DiscoverTasteProfile,
} from './discover-engine.ts';

export { TASTE_STORAGE_KEY, SIGNAL_WEIGHTS, type DiscoverSignal, type DiscoverTasteProfile };

/** Gentle decay applied to existing weights on each new interaction so taste evolves naturally. */
export const TASTE_DECAY_FACTOR = 0.92;
/** Minimum positive taste signal required before personalizing / (1 download, 1 save, or ~3 views). */
export const HOME_TASTE_MIN_SIGNAL = 4;
/** Hard anti-monoculture cap: max 45% of a 24-card window (10 cards) from any single theme/category. */
export const HOME_TASTE_MAX_SHARE = 0.45;
export const HOME_BLOCK_SIZE = 6;
export const HOME_WINDOW_SIZE = 24;

/** Generic device/resolution/color/style tags excluded from thematic taste signals. */
export const TASTE_GENERIC_TAGS = new Set([
  'desktop', 'phone', 'mobile', '4k', '2k', 'hd', 'uhd', 'qhd', 'wallpaper', 'wallpapers',
  'ultrawide', 'dual-monitor', 'steam-deck', '32-9', '21-9', 'vertical', 'landscape', 'portrait',
  'amoled', 'oled', 'dark', 'light', 'black', 'white', 'gray', 'grey', 'blue', 'green',
  'red', 'pink', 'purple', 'orange', 'yellow', 'gold', 'silver', 'minimal', 'minimalist',
  'aesthetic', 'clean', 'modern', 'cinematic', 'moody', 'luxury',
]);

export interface HomeRankableCard {
  id: string;
  title?: string;
  category: string;
  tags: string[];
  colorFamily: string;
  baseRank: number;
}

export interface TasteSignalInput {
  id: string;
  category: string;
  tags?: string[];
  colorFamily?: string;
  title?: string;
}

export interface HomeRankOptions {
  recentSlugs?: readonly string[];
  windowSize?: number;
  maxShare?: number;
}

export interface HomeRankResult<T extends HomeRankableCard> {
  items: T[];
  personalized: boolean;
}

function clampWeight(v: number, min = -16, max = 32): number {
  if (!Number.isFinite(v)) return 0;
  return Math.round(Math.max(min, Math.min(max, v)) * 100) / 100;
}

function decayMap(map: Record<string, number>, factor: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(map)) {
    const next = clampWeight(v * factor);
    if (Math.abs(next) >= 0.25) out[k] = next;
  }
  return out;
}

export function extractCardThemes(item: Pick<HomeRankableCard, 'id' | 'title' | 'category' | 'tags'>): Set<string> {
  return extractThemeClusters({
    id: item.id,
    data: {
      title: item.title,
      category: item.category,
      tags: item.tags || [],
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      color: '#000000',
      family: 'black' as ColorFamily,
      added: new Date(0),
    },
  });
}

function primaryThemeOf(item: Pick<HomeRankableCard, 'id' | 'title' | 'category' | 'tags'>): string {
  const themes = extractCardThemes(item);
  for (const th of themes) return th;
  return (item.category || 'general').toLowerCase().trim() || 'general';
}

/**
 * Applies a new interaction signal to the shared taste profile with gentle weight decay (x0.92).
 * Also records downloaded slugs so already-downloaded wallpapers are not pushed back to the very top.
 */
export function recordTasteSignal(
  profile: DiscoverTasteProfile,
  item: TasteSignalInput,
  signal: DiscoverSignal,
  opts: { decay?: number } = {},
): DiscoverTasteProfile {
  const decay = opts.decay ?? TASTE_DECAY_FACTOR;
  const delta = SIGNAL_WEIGHTS[signal];
  const next: DiscoverTasteProfile = {
    tags: decay === 1 ? { ...profile.tags } : decayMap(profile.tags, decay),
    categories: decay === 1 ? { ...profile.categories } : decayMap(profile.categories, decay),
    colors: decay === 1 ? { ...profile.colors } : decayMap(profile.colors, decay),
    dismissed: [...profile.dismissed],
    downloaded: [...(profile.downloaded || [])],
  };

  const cat = (item.category || '').toLowerCase().trim();
  if (cat && cat !== 'motivation') {
    next.categories[cat] = clampWeight((next.categories[cat] || 0) + delta);
  }

  const fam = (item.colorFamily || '').toLowerCase().trim();
  if (fam) {
    next.colors[fam] = clampWeight((next.colors[fam] || 0) + delta);
  }

  // Record specific thematic tags plus detected semantic cluster(s) so home cards match cleanly
  // even when DOM cards carry only a slim subset of data-tags.
  const tagKeys = new Set<string>();
  for (const rawTag of item.tags || []) {
    const tag = rawTag.toLowerCase().trim();
    if (tag && !TASTE_GENERIC_TAGS.has(tag)) tagKeys.add(tag);
  }
  const themes = extractCardThemes({
    id: item.id,
    title: item.title,
    category: item.category,
    tags: item.tags || [],
  });
  for (const th of themes) tagKeys.add(th);

  for (const key of tagKeys) {
    next.tags[key] = clampWeight((next.tags[key] || 0) + delta);
  }

  if (signal === 'download' && item.id) {
    next.downloaded = [item.id, ...(next.downloaded || []).filter((id) => id !== item.id)].slice(0, 40);
  }

  if (signal === 'less' && item.id) {
    next.dismissed = [item.id, ...next.dismissed.filter((id) => id !== item.id)].slice(0, 80);
  } else if ((signal === 'save' || signal === 'download' || signal === 'more') && item.id) {
    next.dismissed = next.dismissed.filter((id) => id !== item.id);
  }

  return sanitizeTasteProfile(next);
}

function positiveSum(map: Record<string, number>): number {
  let sum = 0;
  for (const v of Object.values(map)) {
    if (v > 0) sum += v;
  }
  return sum;
}

/**
 * True only when the visitor has accumulated meaningful positive taste signal
 * (>= 4 total positive weight: at least 1 download, 1 save, or ~3 viewed wallpapers).
 */
export function hasEnoughTasteSignal(profile: DiscoverTasteProfile | null | undefined): boolean {
  if (!profile) return false;
  const catSum = positiveSum(profile.categories);
  const maxTag = Math.max(0, ...Object.values(profile.tags));
  return Math.max(catSum, maxTag) >= HOME_TASTE_MIN_SIGNAL;
}

function dampedWeight(w: number): number {
  if (!Number.isFinite(w) || w === 0) return 0;
  return w > 0 ? Math.log1p(w) : -Math.log1p(Math.abs(w));
}

export function computeAffinityScore(
  item: HomeRankableCard,
  profile: DiscoverTasteProfile,
  recentSet?: ReadonlySet<string>,
): number {
  if (profile.dismissed.includes(item.id)) return -100;

  let score = 0;
  const cat = (item.category || '').toLowerCase().trim();
  if (cat && profile.categories[cat]) {
    score += dampedWeight(profile.categories[cat]) * 1.4;
  }

  const fam = (item.colorFamily || '').toLowerCase().trim();
  if (fam && profile.colors[fam]) {
    score += dampedWeight(profile.colors[fam]) * 0.45;
  }

  const keys = new Set<string>();
  for (const raw of item.tags || []) {
    const t = raw.toLowerCase().trim();
    if (t && !TASTE_GENERIC_TAGS.has(t)) keys.add(t);
  }
  for (const th of extractCardThemes(item)) keys.add(th);

  // Sum up to the top 3 matched thematic signals with logarithmic damping so heavy downloads
  // in one topic cannot crush all other user interests.
  const matchedWeights: number[] = [];
  for (const k of keys) {
    const w = profile.tags[k];
    if (w) matchedWeights.push(w);
  }
  matchedWeights.sort((a, b) => Math.abs(b) - Math.abs(a));
  for (const w of matchedWeights.slice(0, 3)) {
    score += dampedWeight(w) * 1.9;
  }

  // Demote already-downloaded and recently viewed wallpapers so fresh matches lead the shelf.
  if (profile.downloaded?.includes(item.id)) {
    score = score * 0.15 - 6;
  } else if (recentSet?.has(item.id)) {
    score -= 2.5;
  }

  return Math.round(score * 100) / 100;
}

// Alternating 6-card block slot templates: 3 taste slots in even blocks, 2 in odd blocks -> 10/24 = 41.7% (<= 45%),
// with zero adjacent taste slots across block boundaries.
const EVEN_BLOCK_TASTE_SLOTS = new Set([0, 2, 5]);
const ODD_BLOCK_TASTE_SLOTS = new Set([1, 4]);

function isTasteSlot(position: number): boolean {
  const blockIdx = Math.floor(position / HOME_BLOCK_SIZE);
  const inBlock = position % HOME_BLOCK_SIZE;
  return blockIdx % 2 === 0 ? EVEN_BLOCK_TASTE_SLOTS.has(inBlock) : ODD_BLOCK_TASTE_SLOTS.has(inBlock);
}

function hasThemeOverlap(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  for (const th of a) if (b.has(th)) return true;
  return false;
}

/**
 * Slotted Diversity-Capped Ranker for the homepage (/):
 * - New visitors (insufficient signal): returns items in exact SSR order (`personalized: false`).
 * - Returning visitors: gently boosts favorite themes (~35-42% of slots) while guaranteeing:
 *   1. Max 45% (10/24) of any single theme cluster or category in a 24-card window (max 3 per 6-card block),
 *   2. Zero back-to-back same theme cluster in the 24-card window whenever alternatives exist,
 *   3. Fresh matches prioritized over already-downloaded / recently viewed wallpapers.
 */
export function rankHomeCards<T extends HomeRankableCard>(
  items: readonly T[],
  profile: DiscoverTasteProfile | null | undefined,
  opts: HomeRankOptions = {},
): HomeRankResult<T> {
  const baseOrdered = [...items].sort((a, b) => a.baseRank - b.baseRank);
  if (!profile || !hasEnoughTasteSignal(profile) || baseOrdered.length <= 2) {
    return { items: baseOrdered, personalized: false };
  }

  const windowSize = opts.windowSize ?? HOME_WINDOW_SIZE;
  const maxShare = opts.maxShare ?? HOME_TASTE_MAX_SHARE;
  const maxPerWindow = Math.max(1, Math.floor(windowSize * maxShare));
  const maxPerBlock = 3;
  const recentSet = new Set(opts.recentSlugs || []);
  const downloadedSet = new Set(profile.downloaded || []);
  const dismissedSet = new Set(profile.dismissed || []);

  const meta = new Map<
    string,
    { item: T; affinity: number; themes: Set<string>; primary: string; category: string; family: string }
  >();
  for (const item of baseOrdered) {
    const themes = extractCardThemes(item);
    meta.set(item.id, {
      item,
      affinity: computeAffinityScore(item, profile, recentSet),
      themes,
      primary: primaryThemeOf(item),
      category: (item.category || '').toLowerCase().trim(),
      family: (item.colorFamily || '').toLowerCase().trim(),
    });
  }

  const tastePool = baseOrdered
    .filter((w) => (meta.get(w.id)?.affinity ?? 0) > 0.6 && !dismissedSet.has(w.id))
    .sort((a, b) => {
      const diff = (meta.get(b.id)?.affinity ?? 0) - (meta.get(a.id)?.affinity ?? 0);
      return diff !== 0 ? diff : a.baseRank - b.baseRank;
    });

  // If nothing in this bucket actually matches the visitor's taste, keep neutral SSR order.
  if (tastePool.length === 0) {
    return { items: baseOrdered, personalized: false };
  }

  // Neutral exploration pool preserves SSR quality order while pushing downloaded/dismissed items down.
  const explorePool = [...baseOrdered].sort((a, b) => {
    const da = dismissedSet.has(a.id) ? 2 : downloadedSet.has(a.id) ? 1 : 0;
    const db = dismissedSet.has(b.id) ? 2 : downloadedSet.has(b.id) ? 1 : 0;
    return da - db || a.baseRank - b.baseRank;
  });

  // Identify dominant user theme(s) so explore slots actively bring contrasting genres.
  const dominantThemes = new Set<string>();
  const topTaste = tastePool.slice(0, 3);
  for (const w of topTaste) {
    const m = meta.get(w.id);
    if (m) dominantThemes.add(m.primary);
  }

  const used = new Set<string>();
  const out: T[] = [];

  const countsInSlice = (start: number) => {
    const themeCounts = new Map<string, number>();
    const catCounts = new Map<string, number>();
    for (let i = start; i < out.length; i++) {
      const m = meta.get(out[i].id)!;
      themeCounts.set(m.primary, (themeCounts.get(m.primary) ?? 0) + 1);
      if (m.category) catCounts.set(m.category, (catCounts.get(m.category) ?? 0) + 1);
    }
    return { themeCounts, catCounts };
  };

  const violatesAdjacency = (candId: string, prevId: string | undefined): boolean => {
    if (!prevId) return false;
    const cm = meta.get(candId)!;
    const pm = meta.get(prevId)!;
    if (cm.primary === pm.primary) return true;
    if (cm.themes.size > 0 && pm.themes.size > 0 && hasThemeOverlap(cm.themes, pm.themes)) return true;
    return false;
  };

  const pickFrom = (
    pool: T[],
    optsPick: { avoidDominant?: boolean; enforceCaps: boolean; enforceAdjacency: boolean },
  ): T | undefined => {
    const winStart = Math.floor(out.length / windowSize) * windowSize;
    const blockStart = Math.floor(out.length / HOME_BLOCK_SIZE) * HOME_BLOCK_SIZE;
    const { themeCounts: winThemes, catCounts: winCats } = countsInSlice(winStart);
    const { themeCounts: blockThemes } = countsInSlice(blockStart);
    const prev = out[out.length - 1];
    const prev2 = out[out.length - 2];

    const passes = (cand: T, strictExplore: boolean): boolean => {
      if (used.has(cand.id)) return false;
      const cm = meta.get(cand.id)!;
      if (optsPick.enforceAdjacency && violatesAdjacency(cand.id, prev?.id)) return false;
      if (optsPick.enforceCaps) {
        if ((winThemes.get(cm.primary) ?? 0) >= maxPerWindow) return false;
        if (cm.category && (winCats.get(cm.category) ?? 0) >= maxPerWindow) return false;
        if ((blockThemes.get(cm.primary) ?? 0) >= maxPerBlock) return false;
      }
      if (strictExplore) {
        if (dominantThemes.has(cm.primary)) return false;
        if (prev && meta.get(prev.id)?.family === cm.family) return false;
        if (prev2 && meta.get(prev2.id)?.primary === cm.primary) return false;
      }
      return true;
    };

    if (optsPick.avoidDominant) {
      const strict = pool.find((c) => passes(c, true));
      if (strict) return strict;
      // Relax color/prev2 check while still avoiding dominant theme & adjacency
      const nonDom = pool.find((c) => !used.has(c.id) && !dominantThemes.has(meta.get(c.id)!.primary) && passes(c, false));
      if (nonDom) return nonDom;
    }

    return pool.find((c) => passes(c, false));
  };

  for (let pos = 0; pos < baseOrdered.length; pos++) {
    const wantTaste = isTasteSlot(pos);
    let chosen: T | undefined;

    if (wantTaste) {
      chosen =
        pickFrom(tastePool, { enforceCaps: true, enforceAdjacency: true }) ??
        pickFrom(explorePool, { avoidDominant: true, enforceCaps: true, enforceAdjacency: true }) ??
        pickFrom(explorePool, { enforceCaps: false, enforceAdjacency: true }) ??
        explorePool.find((c) => !used.has(c.id));
    } else {
      chosen =
        pickFrom(explorePool, { avoidDominant: true, enforceCaps: true, enforceAdjacency: true }) ??
        pickFrom(explorePool, { enforceCaps: true, enforceAdjacency: true }) ??
        pickFrom(explorePool, { enforceCaps: false, enforceAdjacency: true }) ??
        explorePool.find((c) => !used.has(c.id));
    }

    if (!chosen) break;
    used.add(chosen.id);
    out.push(chosen);
  }

  return { items: out, personalized: true };
}

// ---------- Safe browser localStorage helpers ----------

export function readTasteProfile(): DiscoverTasteProfile {
  try {
    const raw = localStorage.getItem(TASTE_STORAGE_KEY);
    if (!raw) return createEmptyTasteProfile();
    return sanitizeTasteProfile(JSON.parse(raw));
  } catch {
    return createEmptyTasteProfile();
  }
}

export function writeTasteProfile(profile: DiscoverTasteProfile): void {
  try {
    localStorage.setItem(TASTE_STORAGE_KEY, JSON.stringify(sanitizeTasteProfile(profile)));
  } catch {
    /* ignore storage quota / private mode */
  }
}

export function clearTasteProfile(): void {
  try {
    localStorage.removeItem(TASTE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function trackLocalTaste(item: TasteSignalInput, signal: DiscoverSignal): DiscoverTasteProfile {
  const current = readTasteProfile();
  const next = recordTasteSignal(current, item, signal);
  writeTasteProfile(next);
  return next;
}
