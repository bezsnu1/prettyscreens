// Shared similarity scoring, palette matching, contextual explore pills, and anti-loop Next queue.
// Pure ES/TS module used identically at build time (wallpaper/[slug].astro), client runtime (wallpaper-page.ts),
// and in unit tests (test/similar.test.mjs).
import {
  isAmoledWallpaper,
  isExcludedFromHome,
  isMangaInkWallpaper,
  isMotivationItem,
} from './wallpaper-predicates.mjs';

export interface SimilarWallpaperInput {
  id?: string;
  slug?: string;
  title?: string;
  category?: string;
  tags?: string[];
  color?: string;
  family?: string;
  palette?: string[];
  width?: number;
  height?: number;
  orientation?: string;
  excludeFromHome?: boolean;
  data?: {
    title: string;
    category: string;
    tags: string[];
    color: string;
    family?: string;
    palette?: string[];
    width: number;
    height: number;
    orientation: string;
    excludeFromHome?: boolean;
  };
}

export interface NormalizedSimilarItem {
  slug: string;
  title: string;
  category: string;
  tags: string[];
  color: string;
  family: string;
  palette: string[];
  width: number;
  height: number;
  orientation: string;
  isMotivation: boolean;
  isAmoled: boolean;
  isIndoor: boolean;
  isMangaInk: boolean;
  excludeFromHome: boolean;
  aspectBucket: '48-9' | '32-9' | '21-9' | 'standard';
}

export interface ContextPill {
  id: 'context';
  label: string;
  kind: 'aspect' | 'amoled' | 'category' | 'tag' | 'manga-ink';
  value: string;
}

export interface SimilarRankOptions {
  excludeSlugs?: Iterable<string>;
  isCodeArt?: (slug: string) => boolean;
  limit?: number;
}

export const GENERIC_SIMILAR_TAGS: ReadonlySet<string> = new Set([
  'desktop',
  'phone',
  '4k',
  '2k',
  'hd',
  'steam-deck',
  'minimal',
  'modern',
  'calm',
  'light',
  'dark',
  'aesthetic',
  'wallpaper',
  'background',
  'motivation',
]);

const INDOOR_RE =
  /\b(interior|living room|bedroom|kitchen|reading nook|fireplace|desk|workspace|study|library|conservatory|attic|sauna|cafe|café|studio|lounge|atrium|indoor|kissaten|tea room|window seat)\b/;

// Palette comparisons reuse the same small set of swatches across pages.
const rgbCache = new Map<string, [number, number, number]>();
function hexToRgb(hex: string): [number, number, number] {
  const cached = rgbCache.get(hex);
  if (cached) return cached;
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-f]{6}$/i.test(clean)) return [0, 0, 0];
  const value = parseInt(clean, 16);
  const rgb: [number, number, number] = [value >> 16, (value >> 8) & 255, value & 255];
  if (rgbCache.size < 8192) rgbCache.set(hex, rgb);
  return rgb;
}

export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

export function paletteDistance(aPalette: string[], bPalette: string[]): number {
  const own = aPalette.length ? aPalette : ['#000000'];
  const other = bPalette.length ? bPalette : ['#000000'];
  return own.reduce((sum, c) => sum + Math.min(...other.map((o) => colorDistance(c, o))), 0) / own.length;
}

function inferFamily(hex: string): string {
  const [r0, g0, b0] = hexToRgb(hex);
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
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

export function normalizeSimilarItem(wp: SimilarWallpaperInput): NormalizedSimilarItem {
  const d = wp.data ?? wp;
  const slug = String(wp.id ?? wp.slug ?? '');
  const title = String(d.title ?? '');
  const category = String(d.category ?? '').toLowerCase();
  const tags = Array.isArray(d.tags)
    ? [...new Set(d.tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean))]
    : [];
  const color = String(d.color ?? '#000000');
  const family = String(d.family || inferFamily(color)).toLowerCase();
  const palette = Array.isArray(d.palette) && d.palette.length ? d.palette : [color];
  const width = Number(d.width) || 0;
  const height = Number(d.height) || 1;
  const orientation = String(d.orientation || (height > width ? 'portrait' : 'landscape')).toLowerCase();
  const ratio = width / Math.max(1, height);
  const aspectBucket: '48-9' | '32-9' | '21-9' | 'standard' =
    orientation === 'landscape' && ratio >= 4.4
      ? '48-9'
      : orientation === 'landscape' && ratio >= 3.0
        ? '32-9'
        : orientation === 'landscape' && ratio >= 2.0
          ? '21-9'
          : 'standard';
  const hay = `${slug} ${title} ${tags.join(' ')}`.toLowerCase().replace(/-/g, ' ');

  return {
    slug,
    title,
    category,
    tags,
    color,
    family,
    palette,
    width,
    height,
    orientation,
    isMotivation: isMotivationItem(wp),
    isAmoled: isAmoledWallpaper(wp),
    isIndoor: INDOOR_RE.test(hay),
    isMangaInk: isMangaInkWallpaper(wp),
    excludeFromHome: isExcludedFromHome(wp),
    aspectBucket,
  };
}

/**
 * Niche isolation rule for Similar / Same palette / PrevNext:
 * - Hard /motivation/ isolation always holds.
 * - Normal photorealistic wallpapers never recommend `excludeFromHome` or `manga-ink` items.
 * - Non-manga `excludeFromHome` wallpapers never get `manga-ink` illustrations mixed in.
 * - `manga-ink` wallpapers stay exclusively within `manga-ink` when >= 4 peers exist,
 *   and otherwise prioritize all available `manga-ink` peers ahead of any fallback.
 */
function isSimilarCandidateAllowed(
  target: NormalizedSimilarItem,
  candidate: NormalizedSimilarItem,
  mangaExclusive: boolean,
): boolean {
  if (candidate.isMotivation !== target.isMotivation) return false;
  if (target.isMangaInk) {
    return mangaExclusive ? candidate.isMangaInk : true;
  }
  if (candidate.isMangaInk) return false;
  if (!target.excludeFromHome && candidate.excludeFromHome) return false;
  return true;
}

/**
 * Compute similarity score between target wallpaper and candidate wallpaper.
 * Higher score = closer thematic, format, and visual match.
 */
export function scoreSimilarPair(
  target: NormalizedSimilarItem,
  candidate: NormalizedSimilarItem,
  opts?: { targetIsCodeArt?: boolean; candidateIsCodeArt?: boolean },
): { score: number; dist: number } {
  let specificShared = 0;
  let genericShared = 0;
  const targetTagSet = new Set(target.tags);
  for (const t of candidate.tags) {
    if (!targetTagSet.has(t)) continue;
    if (GENERIC_SIMILAR_TAGS.has(t)) genericShared++;
    else specificShared++;
  }

  let score = specificShared * 4 + (genericShared > 0 ? 0.5 : 0);

  if (target.aspectBucket === '48-9' && candidate.aspectBucket === '48-9') score += 3.5;
  else if (
    (target.aspectBucket === '48-9' && candidate.aspectBucket === '32-9') ||
    (target.aspectBucket === '32-9' && candidate.aspectBucket === '48-9')
  ) {
    score += 2;
  } else if (target.aspectBucket === '32-9' && candidate.aspectBucket === '32-9') score += 3;
  else if (target.aspectBucket === '21-9' && candidate.aspectBucket === '21-9') score += 2.5;

  if (target.isAmoled && candidate.isAmoled) score += 2.5;
  if (target.category && target.category === candidate.category) score += 2;
  score += target.orientation === candidate.orientation ? 2 : -8;
  score += target.isIndoor === candidate.isIndoor ? 1 : -3;
  if (target.family && target.family === candidate.family) score += 1.5;

  if (target.excludeFromHome && candidate.excludeFromHome && target.isMangaInk === candidate.isMangaInk) {
    score += 3;
  }

  if (opts?.candidateIsCodeArt && !opts?.targetIsCodeArt) {
    score -= 4;
  }

  // A similar view and palette can break a near tie, but never outweigh a specific subject tag.
  const forward = paletteDistance(target.palette, candidate.palette);
  const dist = (forward + paletteDistance(candidate.palette, target.palette)) / 2;
  if (target.palette.length && candidate.palette.length) score += Math.max(0, 1 - dist / 95);
  if (target.aspectBucket === candidate.aspectBucket && target.orientation === candidate.orientation) score += 0.3;
  const view = /\b(aerial|macro|silhouette|reflection|symmetry|panorama|close-up|minimal)\b/g;
  const framing = target.slug.match(view);
  if (framing) {
    const other = candidate.slug.match(view);
    if (other && framing.some(part => other.includes(part))) score += 0.75;
  }
  return { score, dist };
}

/**
 * Rank similar wallpapers with strict /motivation/ and niche (`manga-ink` / `excludeFromHome`) isolation.
 * Motivation quotes only see motivation quotes; general photorealistic wallpapers never see motivation,
 * manga-ink, or `excludeFromHome` items; manga-ink wallpapers prioritize (or exclusively show when >= 4)
 * other manga-ink wallpapers.
 */
export function rankSimilarWallpapers<T extends SimilarWallpaperInput>(
  target: SimilarWallpaperInput,
  pool: T[],
  opts: SimilarRankOptions = {},
): T[] {
  const tNorm = normalizeSimilarItem(target);
  const excluded = new Set<string>(opts.excludeSlugs ?? []);
  excluded.add(tNorm.slug);
  const isCode = opts.isCodeArt;
  const targetIsCode = isCode ? isCode(tNorm.slug) : false;

  const normalizedPool: { item: T; norm: NormalizedSimilarItem }[] = [];
  for (const cand of pool) {
    const cNorm = normalizeSimilarItem(cand);
    if (!cNorm.slug || excluded.has(cNorm.slug)) continue;
    if (cNorm.isMotivation !== tNorm.isMotivation) continue;
    normalizedPool.push({ item: cand, norm: cNorm });
  }

  const mangaPeerCount = tNorm.isMangaInk ? normalizedPool.filter((e) => e.norm.isMangaInk).length : 0;
  const mangaExclusive = tNorm.isMangaInk && mangaPeerCount >= 4;

  const scored: { item: T; nicheTier: number; score: number; dist: number }[] = [];
  for (const { item: cand, norm: cNorm } of normalizedPool) {
    if (!isSimilarCandidateAllowed(tNorm, cNorm, mangaExclusive)) continue;

    const { score, dist } = scoreSimilarPair(tNorm, cNorm, {
      targetIsCodeArt: targetIsCode,
      candidateIsCodeArt: isCode ? isCode(cNorm.slug) : false,
    });
    const nicheTier = tNorm.isMangaInk ? (cNorm.isMangaInk ? 0 : 1) : 0;
    scored.push({ item: cand, nicheTier, score, dist });
  }

  scored.sort((a, b) => a.nicheTier - b.nicheTier || b.score - a.score || a.dist - b.dist);
  const limited = opts.limit ? scored.slice(0, opts.limit) : scored;
  return limited.map((s) => s.item);
}

/**
 * Rank closest palette matches with strict /motivation/ and niche isolation, excluding already shown cards.
 */
export function rankSamePaletteWallpapers<T extends SimilarWallpaperInput>(
  target: SimilarWallpaperInput,
  pool: T[],
  opts: SimilarRankOptions = {},
): T[] {
  const tNorm = normalizeSimilarItem(target);
  const excluded = new Set<string>(opts.excludeSlugs ?? []);
  excluded.add(tNorm.slug);
  const isCode = opts.isCodeArt;
  const targetIsCode = isCode ? isCode(tNorm.slug) : false;

  const normalizedPool: { item: T; norm: NormalizedSimilarItem }[] = [];
  for (const cand of pool) {
    const cNorm = normalizeSimilarItem(cand);
    if (!cNorm.slug || excluded.has(cNorm.slug)) continue;
    if (cNorm.isMotivation !== tNorm.isMotivation) continue;
    normalizedPool.push({ item: cand, norm: cNorm });
  }

  const mangaPeerCount = tNorm.isMangaInk ? normalizedPool.filter((e) => e.norm.isMangaInk).length : 0;
  const mangaExclusive = tNorm.isMangaInk && mangaPeerCount >= 4;

  const scored: { item: T; nicheTier: number; dist: number }[] = [];
  for (const { item: cand, norm: cNorm } of normalizedPool) {
    if (!isSimilarCandidateAllowed(tNorm, cNorm, mangaExclusive)) continue;

    const sameOrientPenalty = cNorm.orientation === tNorm.orientation ? 0 : 1000;
    const familyBonus = cNorm.family === tNorm.family ? -18 : 0;
    const renderPenalty = isCode && isCode(cNorm.slug) && !targetIsCode ? 45 : 0;
    const dist = paletteDistance(tNorm.palette, cNorm.palette) + sameOrientPenalty + renderPenalty + familyBonus;
    const nicheTier = tNorm.isMangaInk ? (cNorm.isMangaInk ? 0 : 1) : 0;
    scored.push({ item: cand, nicheTier, dist });
  }

  scored.sort((a, b) => a.nicheTier - b.nicheTier || a.dist - b.dist);
  const limited = opts.limit ? scored.slice(0, opts.limit) : scored;
  return limited.map((s) => s.item);
}

function titleWord(s: string): string {
  return s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');
}

/** Resolve the single contextual discovery pill for the Keep Exploring bar. */
export function resolveContextPill(target: SimilarWallpaperInput): ContextPill {
  const norm = normalizeSimilarItem(target);
  if (norm.isMotivation) {
    const moodTag = norm.tags.find((t) => ['stoic', 'discipline', 'focus', 'calm', 'study', 'morning', 'consistency'].includes(t));
    if (moodTag) {
      return { id: 'context', label: `More ${titleWord(moodTag)}`, kind: 'tag', value: moodTag };
    }
    return { id: 'context', label: 'More Quotes', kind: 'category', value: 'motivation' };
  }
  if (norm.isMangaInk) {
    return { id: 'context', label: 'More Manga Ink', kind: 'manga-ink', value: 'manga-ink' };
  }
  if (norm.aspectBucket === '48-9') {
    return { id: 'context', label: 'Triple 48:9', kind: 'aspect', value: '48-9' };
  }
  if (norm.aspectBucket === '32-9') {
    return { id: 'context', label: 'Dual 32:9', kind: 'aspect', value: '32-9' };
  }
  if (norm.aspectBucket === '21-9') {
    return { id: 'context', label: 'Ultrawide 21:9', kind: 'aspect', value: '21-9' };
  }
  if (norm.isAmoled || norm.category === 'dark') {
    return { id: 'context', label: 'AMOLED', kind: 'amoled', value: 'amoled' };
  }
  return {
    id: 'context',
    label: `More ${titleWord(norm.category || 'Wallpapers')}`,
    kind: 'category',
    value: norm.category || 'nature',
  };
}

/** Test whether a candidate matches a given ContextPill (still respecting /motivation/ and niche isolation). */
export function matchesContextPill(target: SimilarWallpaperInput, candidate: SimilarWallpaperInput, pill: ContextPill): boolean {
  const tNorm = normalizeSimilarItem(target);
  const cNorm = normalizeSimilarItem(candidate);
  if (cNorm.isMotivation !== tNorm.isMotivation) return false;
  if (!tNorm.isMangaInk && cNorm.isMangaInk) return false;
  if (!tNorm.isMangaInk && !tNorm.excludeFromHome && cNorm.excludeFromHome) return false;
  if (pill.kind === 'manga-ink') return cNorm.isMangaInk;
  if (pill.kind === 'aspect') {
    if (pill.value === '48-9') return cNorm.aspectBucket === '48-9' || cNorm.aspectBucket === '32-9';
    return cNorm.aspectBucket === pill.value;
  }
  if (pill.kind === 'amoled') return cNorm.isAmoled || cNorm.category === 'dark';
  if (pill.kind === 'tag') return cNorm.tags.includes(pill.value);
  return cNorm.category === pill.value;
}

/**
 * Pick the first unvisited slug from an ordered queue of similar slugs to prevent A<->B Next loops
 * and never collide with the Previous pager link (`prevSlug`).
 */
export function pickUnvisitedNextSlug(
  queue: string[],
  recentSlugs: Iterable<string>,
  currentSlug: string,
  prevSlug?: string | null,
): string | null {
  const visited = new Set<string>(recentSlugs);
  visited.add(currentSlug);
  if (prevSlug) visited.add(prevSlug);
  const cleanQueue = queue.filter((s) => s && s !== currentSlug && s !== prevSlug);
  const fresh = cleanQueue.find((s) => !visited.has(s));
  return fresh ?? cleanQueue[0] ?? null;
}
