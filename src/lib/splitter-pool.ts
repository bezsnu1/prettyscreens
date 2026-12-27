import {
  computeMultiSplitLayout,
  type MonitorSpec,
  type SplitArrangement,
  type VerticalAlign,
} from './tools-math.ts';

export type SplitterPickerCategory =
  | 'all'
  | '48-9'
  | '32-9'
  | '21-9'
  | '4k'
  | 'dark'
  | 'cars'
  | 'nature'
  | 'architecture'
  | 'space';

export type SplitterFormatBadge = '48:9' | '32:9' | '21:9' | '4K' | 'HD';

export interface SplitterPoolCandidate {
  slug: string;
  title: string;
  category: string;
  tags?: readonly string[];
  orientation: string;
  width: number;
  height: number;
  code?: boolean;
}

// Cover-cropping a 600px-wide panorama leaves just 113px of height at 48:9.
// Give both the initial grid and filtered results the same higher-resolution source.
export function pickerSrcSet({ thumb, width, height }: { thumb: string; width: number; height: number }): string {
  if (width < 3 * height || !thumb.endsWith('/thumb.webp')) return '';
  const preview = thumb.slice(0, -'thumb.webp'.length) + 'preview.webp';
  return width >= 4.5 * height ? preview + ' 1x' : preview + ' 2x';
}

export interface SplitterSetupTarget {
  monitors: readonly MonitorSpec[];
  arrangement: SplitArrangement;
  bezelGap?: number;
  usePhysicalScale?: boolean;
  align?: VerticalAlign;
}

export interface SplitterPoolResult<T extends SplitterPoolCandidate> {
  items: T[];
  sharpCount: number;
  fallbackNotice: string | null;
  effectiveCategory: SplitterPickerCategory;
}

export const SPLITTER_PICKER_CATEGORIES: ReadonlyArray<{ id: SplitterPickerCategory; label: string }> = [
  { id: 'all', label: 'Best Fit (100%)' },
  { id: '48-9', label: '48:9 Triple' },
  { id: '32-9', label: 'Panoramas · 32:9 and wider' },
  { id: '21-9', label: '21:9 Ultrawide' },
  { id: '4k', label: '4K Desktop' },
  { id: 'dark', label: 'Dark / OLED' },
  { id: 'cars', label: 'Cars & Luxury' },
  { id: 'nature', label: 'Nature' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'space', label: 'Space' },
];

const FORMAT_CATEGORIES: ReadonlySet<SplitterPickerCategory> = new Set([
  '48-9',
  '32-9',
  '21-9',
  '4k',
]);

const CATEGORY_SHORT_LABELS: Partial<Record<SplitterPickerCategory, string>> = {
  '48-9': '48:9',
  '32-9': '32:9',
  '21-9': '21:9',
  '4k': '4K Desktop',
};

const CARS_LUXURY_RE =
  /\b(car|cars|automotive|coupe|gt|roadster|fastback|supercar|hypercar|suv|jet|yacht|superyacht|penthouse|st-moritz|quiet-luxury|chalet|helicopter)\b/i;

export function getSplitterFormatBadge(width: number, height: number): SplitterFormatBadge {
  const ratio = width / Math.max(1, height);
  if (ratio >= 4.5) return '48:9';
  if (ratio >= 2.8) return '32:9';
  if (ratio >= 2.0) return '21:9';
  return width >= 3000 ? '4K' : 'HD';
}

export interface SplitterEnlargementInfo {
  enlarged: boolean;
  level: 'sharp' | 'good' | 'soft';
  scale: number;
  pctText: string;
  reason: string;
  stageText: string;
  dialogText: string;
}

/**
 * Evaluates actual upscaling factor, sharpness level, and concrete cause (smaller source,
 * bezel gap, zoom) for both the live preview badge and the export dialog notice.
 */
export function describeSplitterEnlargement(input: {
  imgW: number;
  imgH: number;
  layout: ReturnType<typeof computeMultiSplitLayout>;
  monitors: readonly MonitorSpec[];
}): SplitterEnlargementInfo {
  const { imgW, imgH, layout, monitors } = input;
  const maxScaleOf = (l: ReturnType<typeof computeMultiSplitLayout>) =>
    Math.max(
      1,
      ...l.monitors.map((m) =>
        Math.max(m.width / Math.max(1, m.src.sw), m.height / Math.max(1, m.src.sh)),
      ),
    );
  const scale = maxScaleOf(layout);
  if (scale <= 1.00001) {
    return {
      enlarged: false,
      level: 'sharp',
      scale: 1,
      pctText: '',
      reason: '',
      stageText: 'No enlargement',
      dialogText: '',
    };
  }
  const pctText = scale < 1.01 ? '< 1%' : `${Math.round((scale - 1) * 100)}%`;
  const level: 'good' | 'soft' = layout.sharpness.level === 'soft' ? 'soft' : 'good';

  const noZoomNoBezel = computeMultiSplitLayout({
    imgW,
    imgH,
    monitors: [...monitors],
    arrangement: layout.arrangement,
    bezelGap: 0,
    zoom: 100,
    panX: 0,
    panY: 0,
    align: layout.align,
    usePhysicalScale: layout.usePhysicalScale,
  });
  const sourceTooSmall = maxScaleOf(noZoomNoBezel) > 1.00001;
  let bezelCauses = false;
  if (!sourceTooSmall && layout.bezelGap > 0) {
    const noZoomWithBezel = computeMultiSplitLayout({
      imgW,
      imgH,
      monitors: [...monitors],
      arrangement: layout.arrangement,
      bezelGap: layout.bezelGap,
      zoom: 100,
      panX: 0,
      panY: 0,
      align: layout.align,
      usePhysicalScale: layout.usePhysicalScale,
    });
    bezelCauses = maxScaleOf(noZoomWithBezel) > 1.00001;
  }

  const causes: string[] = [];
  if (sourceTooSmall) causes.push('smaller source');
  else if (bezelCauses) causes.push(layout.zoom > 100 ? 'bezel' : 'bezel gap');
  if (layout.zoom > 100) causes.push(`${layout.zoom}% zoom`);
  const reason = causes.join(' + ') || 'smaller source';

  const stageText = `Enlarged ${pctText} (${reason})`;
  const softSuffix = level === 'soft' ? ' — detail may look softer' : '';
  const dialogText = `Source ${imgW}×${imgH} · ${stageText}${softSuffix}`;
  return { enlarged: true, level, scale, pctText, reason, stageText, dialogText };
}

export function isEligibleSplitterWallpaper(item: SplitterPoolCandidate): boolean {
  if (item.orientation !== 'landscape') return false;
  if (item.code) return false;
  if (item.category === 'motivation') return false;
  if (item.tags?.some((t) => t.toLowerCase() === 'motivation')) return false;
  return true;
}

export function isWideSideBySideSetup(setup: SplitterSetupTarget): boolean {
  if (setup.arrangement === 'stacked') return false;
  if (!setup.monitors.length) return true;
  if (setup.monitors.some((m) => m.height > m.width)) return false;
  if (setup.monitors.every((m) => m.posX !== undefined && m.posY !== undefined)) {
    const layout = computeMultiSplitLayout({
      imgW: 5120,
      imgH: 1440,
      monitors: [...setup.monitors],
      arrangement: setup.arrangement,
      bezelGap: setup.bezelGap ?? 40,
      usePhysicalScale: Boolean(setup.usePhysicalScale),
      align: setup.align ?? 'center',
      zoom: 100,
    });
    if (layout.totalW / Math.max(1, layout.totalH) < 2.0) return false;
  }
  return true;
}

export function evaluateCandidateSharpness(
  item: Pick<SplitterPoolCandidate, 'width' | 'height'>,
  setup: SplitterSetupTarget,
): { level: 'sharp' | 'good' | 'soft'; ratio: number; totalW: number; totalH: number } {
  const layout = computeMultiSplitLayout({
    imgW: item.width,
    imgH: item.height,
    monitors: [...setup.monitors],
    arrangement: setup.arrangement,
    bezelGap: setup.bezelGap ?? 40,
    usePhysicalScale: Boolean(setup.usePhysicalScale),
    align: setup.align ?? 'center',
    zoom: 100,
  });
  return {
    level: layout.sharpness.level,
    ratio: layout.sharpness.ratio,
    totalW: layout.totalW,
    totalH: layout.totalH,
  };
}

/**
 * Returns true when a wallpaper achieves native Sharp · 1:1 (no upscaling) for the active monitor setup.
 * For wide side-by-side setups (Dual 1080p, Dual 1440p, Triple), also rejects narrow 16:9 frames
 * that would crop away >50% of the vertical scene unless `allowStandardAspect` is explicitly set.
 */
export function isSharpFitForSetup(
  item: Pick<SplitterPoolCandidate, 'width' | 'height'>,
  setup: SplitterSetupTarget,
  options: { allowStandardAspect?: boolean } = {},
): boolean {
  const res = evaluateCandidateSharpness(item, setup);
  if (res.level !== 'sharp') return false;
  if (!options.allowStandardAspect && isWideSideBySideSetup(setup)) {
    const setupRatio = res.totalW / Math.max(1, res.totalH);
    const itemRatio = item.width / Math.max(1, item.height);
    if (setupRatio >= 2.8 && itemRatio < 2.0) return false;
  }
  return true;
}

export function matchesSplitterCategory(item: SplitterPoolCandidate, category: SplitterPickerCategory): boolean {
  if (!isEligibleSplitterWallpaper(item)) return false;
  const ratio = item.width / Math.max(1, item.height);
  if (category === 'all') return true;
  if (category === '48-9') return ratio >= 4.5;
  if (category === '32-9') return ratio >= 2.8;
  if (category === '21-9') return ratio >= 2.0 && ratio < 2.8;
  if (category === '4k') return ratio < 2.0 && item.width >= 3840;

  const tags = (item.tags || []).map((t) => t.toLowerCase());
  const hay = `${item.slug} ${item.title} ${tags.join(' ')}`.toLowerCase();

  if (category === 'dark') {
    return item.category === 'dark' || tags.includes('amoled') || tags.includes('oled') || /\b(amoled|oled)\b/.test(hay);
  }
  if (category === 'cars') {
    return item.category === 'cars' || CARS_LUXURY_RE.test(hay);
  }
  return item.category === category;
}

export function matchesSplitterQuery(item: SplitterPoolCandidate, query: string): boolean {
  const clean = query.trim().toLowerCase();
  if (!clean) return true;
  const tokens = clean.split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = `${item.slug} ${item.title} ${item.category} ${(item.tags || []).join(' ')}`.toLowerCase();
  return tokens.every((tok) => hay.includes(tok));
}

function tierForSort(item: SplitterPoolCandidate, preferTall: boolean): number {
  const ratio = item.width / Math.max(1, item.height);
  const is48x9 = ratio >= 4.5;
  const is32x9 = ratio >= 2.8 && ratio < 4.5;
  const is21x9 = ratio >= 2.0 && ratio < 2.8;
  const is4k = ratio < 2.0 && item.width >= 3840;

  if (preferTall) {
    if (is4k) return 0;
    if (is21x9) return 1;
    if (is32x9) return 2;
    if (is48x9) return 3;
    return 4;
  }
  if (is48x9) return 0;
  if (is32x9) return 1;
  if (is21x9) return 2;
  if (is4k) return 3;
  return 4;
}

function sortByTier<T extends SplitterPoolCandidate>(items: readonly T[], category: SplitterPickerCategory, preferTall: boolean): T[] {
  return items
    .map((item, idx) => ({ item, idx, tier: tierForSort(item, category === 'all' ? preferTall : false) }))
    .sort((a, b) => a.tier - b.tier || a.idx - b.idx)
    .map((entry) => entry.item);
}

function describeFallbackItems<T extends SplitterPoolCandidate>(items: readonly T[], wideSideBySide: boolean): string {
  if (wideSideBySide) {
    const has48x9 = items.some((item) => item.width / Math.max(1, item.height) >= 4.5);
    const has32x9 = items.some((item) => {
      const r = item.width / Math.max(1, item.height);
      return r >= 2.8 && r < 4.5 && item.width >= 5120;
    });
    if (has48x9 && has32x9) return 'widest 48:9 & 5120×1440 panoramas';
    if (has48x9) return 'widest 48:9 panoramas';
    if (has32x9) return 'widest 5120×1440 panoramas';
    return 'widest 21:9 panoramas';
  }
  const allTall4k = items.every((item) => item.width >= 3840 && item.height >= 2160);
  return allTall4k ? 'sharpest 4K wallpapers' : 'highest-resolution wide wallpapers';
}

/**
 * Resolves the active splitter wallpaper pool with optional dynamic 100% Sharp (1:1) filtering.
 * For extreme setups (e.g. Dual 4K 7680px, Triple 1440p, PLP Triple, Stacked 1440p) where no catalog
 * image reaches 1:1 yet, falls back to the sharpest matching pool for the setup geometry, broadens
 * only format filters that conflict with the fallback pool, and always reports required dimensions
 * and upscaling honestly.
 */
export function resolveSplitterPool<T extends SplitterPoolCandidate>(
  items: readonly T[],
  options: {
    category?: SplitterPickerCategory;
    query?: string;
    preferTall?: boolean;
    sharpOnly?: boolean;
    setup?: SplitterSetupTarget;
  } = {},
): SplitterPoolResult<T> {
  const category = options.category ?? 'all';
  const query = options.query ?? '';
  const preferTall = Boolean(options.preferTall);
  const setup = options.setup;
  const sharpOnly = Boolean(setup && (options.sharpOnly ?? true));

  const eligible = items.filter((item) => isEligibleSplitterWallpaper(item));

  if (!sharpOnly || !setup) {
    const filtered = eligible.filter((item) => matchesSplitterCategory(item, category) && matchesSplitterQuery(item, query));
    const sorted = sortByTier(filtered, category, preferTall);
    const sharpCount = setup
      ? sorted.filter((item) => isSharpFitForSetup(item, setup, { allowStandardAspect: category === '4k' })).length
      : sorted.length;
    return {
      items: sorted,
      sharpCount,
      fallbackNotice: null,
      effectiveCategory: category,
    };
  }

  const allowStd = category === '4k';
  const sharpAll = eligible.filter((item) => isSharpFitForSetup(item, setup, { allowStandardAspect: allowStd }));

  if (sharpAll.length > 0) {
    const matched = sharpAll.filter((item) => matchesSplitterCategory(item, category) && matchesSplitterQuery(item, query));
    return {
      items: sortByTier(matched, category, preferTall),
      sharpCount: matched.length,
      fallbackNotice: null,
      effectiveCategory: category,
    };
  }

  // Extreme resolution fallback (e.g. Dual 4K 7680x2160, Triple 1440p, PLP Triple, Stacked 1440p):
  // never hide resolution requirements, never present enlarged files as native, and distinguish
  // genuine lack of matching files from an incompatible aspect-format filter.
  const wideSideBySide = isWideSideBySideSetup(setup);
  const setupMetrics = evaluateCandidateSharpness({ width: 5120, height: 1440 }, setup);
  const setupDims = `${setupMetrics.totalW}×${setupMetrics.totalH}`;
  let fallbackBase: T[];

  if (wideSideBySide) {
    fallbackBase = eligible.filter((item) => item.width >= 5120 && item.width / Math.max(1, item.height) >= 2.8);
    if (!fallbackBase.length) {
      fallbackBase = eligible.filter((item) => item.width / Math.max(1, item.height) >= 2.0);
    }
  } else {
    fallbackBase = eligible.filter((item) => item.width >= 3840 && item.height >= 2160);
    if (!fallbackBase.length) {
      fallbackBase = eligible.filter((item) => item.width >= 3840);
    }
  }

  let matched = fallbackBase.filter((item) => matchesSplitterCategory(item, category) && matchesSplitterQuery(item, query));
  let effectiveCategory: SplitterPickerCategory = category;
  let broadenedFromCategory: SplitterPickerCategory | null = null;

  if (matched.length === 0 && fallbackBase.length > 0 && FORMAT_CATEGORIES.has(category)) {
    const categoryExistsInCatalog = eligible.some((item) => matchesSplitterCategory(item, category));
    const categoryCompatibleWithFallback = fallbackBase.some((item) => matchesSplitterCategory(item, category));
    if (categoryExistsInCatalog && !categoryCompatibleWithFallback) {
      const queryMatchedFallback = fallbackBase.filter((item) => matchesSplitterQuery(item, query));
      if (queryMatchedFallback.length > 0) {
        matched = queryMatchedFallback;
        effectiveCategory = 'all';
        broadenedFromCategory = category;
      }
    }
  }

  if (!matched.length) {
    return {
      items: [],
      sharpCount: 0,
      fallbackNotice: null,
      effectiveCategory,
    };
  }

  // A longer panorama can be too short for a Retina or vertical screen. Rank by
  // the weakest monitor's pixel coverage, keeping the curated order for ties.
  const ranked = sortByTier(matched, effectiveCategory, preferTall)
    .map((item) => ({ item, eval: evaluateCandidateSharpness(item, setup) }))
    .sort((a, b) => b.eval.ratio - a.eval.ratio);
  const rankedItems = ranked.map((entry) => entry.item);
  const bestLevel = ranked[0].eval.level;
  const qualitySuffix = bestLevel === 'soft' ? '(enlarged · may look softer)' : '(enlarged)';
  const fallbackDesc = describeFallbackItems(rankedItems, wideSideBySide);
  const fallbackNotice = broadenedFromCategory
    ? `No native ${setupDims} match in ${CATEGORY_SHORT_LABELS[broadenedFromCategory] ?? broadenedFromCategory} · Showing ${fallbackDesc} instead ${qualitySuffix}`
    : `No native ${setupDims} match · Showing ${fallbackDesc} ${qualitySuffix}`;

  return {
    items: rankedItems,
    sharpCount: 0,
    fallbackNotice,
    effectiveCategory,
  };
}

export function filterSplitterPool<T extends SplitterPoolCandidate>(
  items: readonly T[],
  options: {
    category?: SplitterPickerCategory;
    query?: string;
    preferTall?: boolean;
    sharpOnly?: boolean;
    setup?: SplitterSetupTarget;
  } = {},
): T[] {
  return resolveSplitterPool(items, options).items;
}

export function shuffleList<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Draws the next random slug from a non-repeating shuffle deck.
 * Never repeats until the full pool is exhausted, and avoids returning `currentSlug` when pool.length > 1.
 */
export function drawFromShuffleDeck(
  poolSlugs: readonly string[],
  currentSlug: string,
  queue: readonly string[],
  rng: () => number = Math.random,
): { slug: string | null; queue: string[] } {
  if (!poolSlugs.length) return { slug: null, queue: [] };
  if (poolSlugs.length === 1) return { slug: poolSlugs[0], queue: [] };

  const poolSet = new Set(poolSlugs);
  let nextQueue = queue.filter((s) => poolSet.has(s) && s !== currentSlug);

  if (!nextQueue.length) {
    nextQueue = shuffleList(
      poolSlugs.filter((s) => s !== currentSlug),
      rng,
    );
  }

  const [picked, ...rest] = nextQueue;
  return { slug: picked ?? poolSlugs[0], queue: rest };
}

export function stepInPool(poolSlugs: readonly string[], currentSlug: string, delta: -1 | 1): string | null {
  if (!poolSlugs.length) return null;
  const idx = poolSlugs.indexOf(currentSlug);
  if (idx < 0) return delta > 0 ? poolSlugs[0] : poolSlugs[poolSlugs.length - 1];
  const nextIdx = (idx + delta + poolSlugs.length) % poolSlugs.length;
  return poolSlugs[nextIdx];
}

// These full-size panoramas were inspected at 100%. Promote only eligible results.
const classicPicks = new Map([
  ['dolomite-golden-larches-limestone-misty-valley-dual-32x9','Dolomites'],
  ['dual-nordic-icy-fjord-subtle-aurora-night-32x9','Northern lights'],
  ['nordic-granite-fjord-headland-golden-dusk-mirror-dual-32x9','Golden fjord'],
  ['dual-tokyo-rainy-skyline-panorama-32x9','Tokyo at dusk'],
]);
export function previewName(w: {slug:string; title:string}) {
  return classicPicks.get(w.slug) ?? w.title;
}
export function classicOrder<T extends {slug:string}>(items: T[]) {
  const picks = Array.from(classicPicks.keys()).flatMap(slug=>items.filter(w=>w.slug===slug));
  return [...picks,...items.filter(w=>!classicPicks.has(w.slug))];
}
