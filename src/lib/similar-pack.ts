/**
 * Pure helpers for:
 * 1) Homepage Live Color Dots + 5-Format Aspect Ratio Filter Bar
 * 2) Wallpaper detail "Similar Vibe & Matching Setup Pack" matching engine
 *
 * Zero Astro runtime dependencies — runs identically in Astro SSR and `node --test`.
 */
import { bestPaletteDeltaE } from './color-match.ts';
import type { ColorFamily } from './curate.ts';
import type { ResolvedSetupPack, SetupPackDef } from './setup-packs.ts';
import { GENERIC_SIMILAR_TAGS, normalizeSimilarItem, type SimilarWallpaperInput } from './similar.ts';
import type { ScreenProfile } from './tools-math.ts';
import { isAmoledWallpaper, isMotivationItem } from './wallpaper-predicates.mjs';

export type AspectChipId = 'phone' | 'desktop' | 'ultrawide' | 'dual' | 'triple';

export interface AspectRatioChip {
  readonly id: AspectChipId;
  readonly label: string;
  readonly ratio: '9:16' | '16:9' | '21:9' | '32:9' | '48:9';
  readonly screen: ScreenProfile;
  readonly aspect?: '48-9';
  readonly fallbackHref: string;
}

/**
 * Strictly the 5 core screen formats promoted in the live filter bar.
 */
export const ASPECT_RATIO_CHIPS: readonly AspectRatioChip[] = [
  { id: 'phone', label: 'Phone 9:16', ratio: '9:16', screen: 'phone', fallbackHref: '/phone/' },
  { id: 'desktop', label: 'Desktop 16:9', ratio: '16:9', screen: 'desktop', fallbackHref: '/4k/' },
  { id: 'ultrawide', label: 'Ultrawide 21:9', ratio: '21:9', screen: 'ultrawide', fallbackHref: '/ultrawide/' },
  { id: 'dual', label: 'Dual 32:9', ratio: '32:9', screen: 'dual', fallbackHref: '/ultrawide/' },
  {
    id: 'triple',
    label: 'Triple 48:9',
    ratio: '48:9',
    screen: 'triple',
    aspect: '48-9',
    fallbackHref: '/devices/triple-monitor/',
  },
] as const;

export type LiveColorId = Extract<
  ColorFamily,
  'black' | 'blue' | 'purple' | 'green' | 'orange' | 'red' | 'pink' | 'gray' | 'white'
>;

export interface LiveColorDot {
  readonly id: LiveColorId;
  readonly label: string;
  readonly hex: string;
  readonly ring: string;
}

export const LIVE_COLOR_DOTS: readonly LiveColorDot[] = [
  { id: 'black', label: 'Black', hex: '#0d0d10', ring: 'rgba(255, 255, 255, 0.36)' },
  { id: 'blue', label: 'Blue', hex: '#2e6de6', ring: 'rgba(46, 109, 230, 0.52)' },
  { id: 'purple', label: 'Purple', hex: '#7c5ce6', ring: 'rgba(124, 92, 230, 0.52)' },
  { id: 'green', label: 'Green', hex: '#22a06b', ring: 'rgba(34, 160, 107, 0.52)' },
  { id: 'orange', label: 'Warm & Gold', hex: '#e08236', ring: 'rgba(224, 130, 54, 0.52)' },
  { id: 'red', label: 'Red', hex: '#d94048', ring: 'rgba(217, 64, 72, 0.52)' },
  { id: 'pink', label: 'Pink', hex: '#df65a3', ring: 'rgba(223, 101, 163, 0.52)' },
  { id: 'gray', label: 'Gray', hex: '#878991', ring: 'rgba(135, 137, 145, .5)' },
  { id: 'white', label: 'White', hex: '#f2f1ec', ring: 'rgba(29, 29, 31, 0.3)' },
] as const;

export function getAspectChipId(
  wp: Pick<SimilarWallpaperInput, 'width' | 'height' | 'orientation' | 'data'>,
): AspectChipId {
  const d = wp.data ?? wp;
  const w = Number(d.width) || 0;
  const h = Number(d.height) || 1;
  const orient = String(d.orientation || (h > w ? 'portrait' : 'landscape')).toLowerCase();
  if (orient === 'portrait') return 'phone';
  const r = w / Math.max(1, h);
  if (r >= 4.4) return 'triple';
  if (r >= 2.85) return 'dual';
  if (r >= 2.0) return 'ultrawide';
  return 'desktop';
}

export function countByAspectChip(
  wallpapers: readonly Pick<SimilarWallpaperInput, 'width' | 'height' | 'orientation' | 'data'>[],
): Record<AspectChipId, number> {
  const counts: Record<AspectChipId, number> = {
    phone: 0,
    desktop: 0,
    ultrawide: 0,
    dual: 0,
    triple: 0,
  };
  for (const wp of wallpapers) {
    counts[getAspectChipId(wp)] += 1;
  }
  return counts;
}

export function formatWallpaperBadge(
  wp: Pick<SimilarWallpaperInput, 'width' | 'height' | 'orientation' | 'data'>,
): string {
  const d = wp.data ?? wp;
  const chip = getAspectChipId(wp);
  if (chip === 'phone') return 'iPhone 9:16';
  if (chip === 'triple') return 'Triple 48:9';
  if (chip === 'dual') return 'Dual 32:9';
  if (chip === 'ultrawide') return 'Ultrawide 21:9';
  const w = Number(d.width) || 0;
  return w >= 3840 ? '4K 16:9' : w >= 2560 ? '2K 16:9' : 'HD 16:9';
}

export interface SetupPackMatch<TPack extends SetupPackDef = ResolvedSetupPack> {
  pack: TPack;
  reason: string;
  isDirectMember: boolean;
}

const seriesBaseKey = (slug: string): string =>
  slug.replace(/-(4k|phone|mobile|desktop|21-9|ultrawide|uhd|dual-32x9|triple-48x9|48x9|48-9)$/, '');

function extractPaletteHexes(wp: SimilarWallpaperInput): string[] {
  const d = wp.data ?? wp;
  const list: string[] = [];
  if (d.color) list.push(String(d.color));
  if (Array.isArray(d.palette)) {
    for (const hex of d.palette) {
      if (hex && !list.includes(hex)) list.push(String(hex));
    }
  }
  return list.slice(0, 5);
}

/**
 * Matches a wallpaper to the best Complete Multi-Device Setup Pack.
 * - Returns `null` for `/motivation/` quote wallpapers (strict quote isolation).
 * - Priority 1: Direct member of a pack (desktop, wide, or phone slot).
 * - Priority 2: Closest perceptual CIELAB palette + AMOLED / category affinity match.
 */
export function matchSetupPackForWallpaper<TPack extends SetupPackDef = ResolvedSetupPack>(
  wp: SimilarWallpaperInput,
  resolvedPacks: readonly TPack[],
): SetupPackMatch<TPack> | null {
  if (!resolvedPacks.length || isMotivationItem(wp)) return null;

  const wpSlug = String(wp.id ?? wp.slug ?? '');
  const direct = resolvedPacks.find(
    (pack) => pack.desktopSlug === wpSlug || pack.wideSlug === wpSlug || pack.phoneSlug === wpSlug,
  );
  if (direct) {
    return {
      pack: direct,
      reason: 'Included in this Setup Pack',
      isDirectMember: true,
    };
  }

  const d = wp.data ?? wp;
  const wpHexes = extractPaletteHexes(wp);
  const wpIsAmoled = isAmoledWallpaper(wp);
  const wpCat = String(d.category ?? '').toLowerCase();
  const wpTags = new Set(
    Array.isArray(d.tags) ? d.tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean) : [],
  );
  const chipId = getAspectChipId(wp);

  let bestPack: TPack = resolvedPacks[0];
  let bestScore = Infinity;

  for (const pack of resolvedPacks) {
    const primaryDist = wpHexes.length ? bestPaletteDeltaE(wpHexes[0], pack.palette) : 50;
    const avgDist =
      wpHexes.length > 1
        ? wpHexes.reduce((sum, hex) => sum + bestPaletteDeltaE(hex, pack.palette), 0) / wpHexes.length
        : primaryDist;

    let score = primaryDist * 0.45 + avgDist * 0.55;

    // AMOLED & screen format affinity bonuses (lower score = stronger match)
    if (wpIsAmoled && pack.category === 'amoled') score -= 10;
    else if (!wpIsAmoled && pack.category === 'amoled') score += 4;

    if ((chipId === 'triple' || chipId === 'dual') && pack.category === 'multi-monitor') score -= 6;
    if (chipId === 'triple' && pack.slug.includes('48x9')) score -= 8;

    if (pack.category === 'calm' && (wpCat === 'minimal' || wpTags.has('calm') || wpTags.has('cozy') || wpTags.has('zen'))) {
      score -= 5;
    }

    // Thematic mood affinity nudges to break close palette ties
    if ((pack.slug.includes('eclipse') || pack.slug.includes('cosmos')) && (wpCat === 'space' || wpTags.has('space') || wpTags.has('cosmos') || wpTags.has('eclipse'))) {
      score -= 12;
    }
    if ((pack.slug.includes('kyoto') || pack.slug.includes('moss')) && (wpTags.has('moss') || wpTags.has('forest') || wpTags.has('japan') || wpTags.has('zen') || wpCat === 'nature')) {
      score -= 6;
    }
    if (pack.slug.includes('academia') && (wpTags.has('cozy') || wpTags.has('study') || wpTags.has('interior') || wpTags.has('books') || wpCat === 'minimal')) {
      score -= 6;
    }
    if (pack.slug.includes('dolomites') && (wpCat === 'nature' || wpTags.has('mountains') || wpTags.has('autumn') || wpTags.has('alpine'))) {
      score -= 6;
    }
    if (pack.slug.includes('desert') && (wpTags.has('desert') || wpTags.has('canyon') || wpTags.has('sunset') || wpTags.has('dunes'))) {
      score -= 8;
    }

    if (score < bestScore) {
      bestScore = score;
      bestPack = pack;
    }
  }

  return {
    pack: bestPack,
    reason: 'Matched to this color palette & mood',
    isDirectMember: false,
  };
}

const COMPLEMENTARY_PRIORITY: Readonly<Record<AspectChipId, readonly AspectChipId[]>> = {
  desktop: ['phone', 'dual', 'ultrawide', 'triple'],
  phone: ['desktop', 'dual', 'ultrawide', 'triple'],
  ultrawide: ['phone', 'desktop', 'dual', 'triple'],
  dual: ['phone', 'desktop', 'triple', 'ultrawide'],
  triple: ['desktop', 'phone', 'dual', 'ultrawide'],
};

/**
 * Picks up to `limit` (default 4) non-motivation, non-self wallpapers with matching palette & mood,
 * prioritizing complementary screen formats (e.g. a matching iPhone 9:16 or Dual 32:9 sibling for a 4K desktop)
 * so visitors can build a cohesive multi-device setup.
 */
export function pickSimilarVibeWallpapers<T extends SimilarWallpaperInput>(
  wp: SimilarWallpaperInput,
  pool: readonly T[],
  limit = 4,
  excludeSlugs?: Iterable<string>,
): T[] {
  if (limit <= 0 || isMotivationItem(wp)) return [];

  const tNorm = normalizeSimilarItem(wp);
  const tChip = getAspectChipId(wp);
  const tBase = seriesBaseKey(tNorm.slug);
  const tHexes = extractPaletteHexes(wp);
  const tTagSet = new Set(tNorm.tags);

  const excluded = new Set<string>(excludeSlugs ?? []);
  excluded.add(tNorm.slug);

  interface ScoredCandidate {
    item: T;
    slug: string;
    chip: AspectChipId;
    thematicScore: number;
    paletteDelta: number;
    vibeScore: number;
  }

  const scored: ScoredCandidate[] = [];

  for (const cand of pool) {
    if (isMotivationItem(cand)) continue;
    const cNorm = normalizeSimilarItem(cand);
    if (!cNorm.slug || excluded.has(cNorm.slug)) continue;
    // Preserve niche isolation for normal photorealistic wallpapers
    if (!tNorm.isMangaInk && cNorm.isMangaInk) continue;
    if (!tNorm.excludeFromHome && cNorm.excludeFromHome) continue;

    let specificShared = 0;
    let genericShared = 0;
    for (const tag of cNorm.tags) {
      if (!tTagSet.has(tag)) continue;
      if (GENERIC_SIMILAR_TAGS.has(tag)) genericShared += 1;
      else specificShared += 1;
    }

    let thematicScore = specificShared * 4 + (genericShared > 0 ? 0.5 : 0);
    if (tBase && seriesBaseKey(cNorm.slug) === tBase) thematicScore += 8;
    if (tNorm.category && tNorm.category === cNorm.category) thematicScore += 2.5;
    if (tNorm.isAmoled && cNorm.isAmoled) thematicScore += 2.5;
    if (tNorm.family && tNorm.family === cNorm.family) thematicScore += 2;
    thematicScore += tNorm.isIndoor === cNorm.isIndoor ? 1 : -2;

    const cHexes = extractPaletteHexes(cand);
    const paletteDelta =
      tHexes.length && cHexes.length
        ? tHexes.slice(0, 4).reduce((sum, hex) => sum + bestPaletteDeltaE(hex, cHexes), 0) /
          Math.min(4, tHexes.length)
        : 50;
    const paletteBonus = Math.max(0, 38 - paletteDelta) * 0.25;

    scored.push({
      item: cand,
      slug: cNorm.slug,
      chip: getAspectChipId(cand),
      thematicScore,
      paletteDelta,
      vibeScore: thematicScore + paletteBonus,
    });
  }

  scored.sort((a, b) => b.vibeScore - a.vibeScore || a.paletteDelta - b.paletteDelta || a.slug.localeCompare(b.slug));

  const picked: ScoredCandidate[] = [];
  const used = new Set<string>();
  const addCandidate = (c: ScoredCandidate | undefined) => {
    if (!c || used.has(c.slug) || picked.length >= limit) return;
    picked.push(c);
    used.add(c.slug);
  };

  // Prioritize up to 2 strong complementary screen formats for multi-device cohesion
  const maxComplementary = Math.min(2, Math.max(1, limit - 1));
  let compPicked = 0;
  for (const wantedChip of COMPLEMENTARY_PRIORITY[tChip]) {
    if (compPicked >= maxComplementary) break;
    const match = scored.find(
      (c) =>
        !used.has(c.slug) &&
        c.chip === wantedChip &&
        (c.paletteDelta <= 45 || c.thematicScore >= 2.5),
    );
    if (match) {
      addCandidate(match);
      compPicked += 1;
    }
  }

  // Fill remaining slots with top overall vibe matches
  for (const cand of scored) {
    if (picked.length >= limit) break;
    addCandidate(cand);
  }

  return picked.map((p) => p.item);
}
