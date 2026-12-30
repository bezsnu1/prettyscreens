export type ColorFamily = 'black' | 'white' | 'gray' | 'blue' | 'purple' | 'green' | 'orange' | 'red' | 'pink';

export interface CuratableWallpaper {
  id: string;
  data: {
    title?: string;
    category: string;
    tags: string[];
    width: number;
    height: number;
    orientation: string;
    color: string;
    family?: ColorFamily;
    added: Date;
  };
}

export interface CurateOptions {
  codeArt?: ReadonlySet<string>;
  queued?: ReadonlySet<string>;
}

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

export const familyOf = (wp: { data: { family?: ColorFamily; color: string } }): ColorFamily =>
  wp.data.family ?? getColorFamily(wp.data.color);

const PREFIX_SKIP = new Set([
  'amoled', 'oled', 'dark', 'black', 'white', 'minimal', 'abstract', 'deep', 'moody', 'matte', 'pure', 'midnight',
]);

export function seriesKey(id: string): string {
  const parts = id.toLowerCase().split('-').filter(Boolean);
  const trimmed = parts.length > 2 && PREFIX_SKIP.has(parts[0]) ? parts.slice(1) : parts;
  return trimmed.slice(0, 2).join('-');
}

const hexToRgb = (hex: string) => {
  const c = (hex || '#000000').replace('#', '');
  return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) || 0);
};

const colorDistance = (a: string, b: string) => {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};

const GENERIC_TAGS = new Set([
  'desktop', 'phone', 'mobile', '4k', '2k', 'hd', 'uhd', 'qhd', 'amoled', 'oled', 'dark', 'black', 'white', 'gray',
  'grey', 'blue', 'green', 'red', 'pink', 'purple', 'orange', 'yellow', 'gold', 'silver', 'aesthetic', 'minimal',
  'minimalist', 'calm', 'cozy', 'nature', 'macro', 'botanical', 'rain', 'winter', 'snow', 'ultrawide', 'dual-monitor', 'steam-deck',
  '32-9', '21-9', 'abstract', 'cinematic', 'moody', 'bokeh', 'night', 'luxury', 'clean', 'modern', 'vertical',
]);

const THEME_CLUSTERS: ReadonlyArray<[string, ReadonlySet<string>]> = [
  ['space', new Set([
    'space', 'cosmos', 'cosmic', 'moon', 'lunar', 'crescent', 'planet', 'planets', 'saturn', 'jupiter', 'mercury',
    'mars', 'venus', 'neptune', 'uranus', 'pluto', 'eclipse', 'nebula', 'galaxy', 'galaxies', 'enceladus', 'europa',
    'titan', 'orbit', 'orbital', 'asteroid', 'comet', 'starfield', 'stars', 'milky', 'supernova', 'earth', 'astronaut',
    'solar', 'aurora', 'rings', 'crater', 'craters',
  ])],
  ['cars', new Set([
    'car', 'cars', 'automotive', 'coupe', 'roadster', 'fastback', 'tourer', 'supercar', 'porsche', 'ferrari', 'gt',
    'sedan', 'headlights', 'taillights', 'cockpit', 'classic', 'motorsport', 'rally', 'drift',
  ])],
  ['flowers', new Set([
    'flower', 'flowers', 'petal', 'petals', 'orchid', 'iris', 'peony', 'camellia', 'rose', 'roses', 'tulip', 'lily',
    'magnolia', 'blossom', 'bougainvillea', 'flora', 'sakura', 'lotus', 'poppy', 'dahlia', 'botanical',
  ])],
  ['ocean', new Set([
    'ocean', 'sea', 'wave', 'waves', 'surf', 'tide', 'coast', 'coastal', 'beach', 'shore', 'swell', 'harbor', 'pier',
    'lighthouse', 'breakwater', 'cove', 'quay', 'water', 'seafoam', 'ripple',
  ])],
  ['mountains', new Set([
    'mountain', 'mountains', 'alpine', 'peak', 'peaks', 'ridge', 'ridges', 'glacier', 'summit', 'fjord', 'valley',
    'canyon', 'cliff', 'cliffs', 'volcano', 'basalt', 'crag', 'highland',
  ])],
  ['forest', new Set([
    'forest', 'woods', 'pine', 'moss', 'fern', 'canopy', 'trees', 'tree', 'jungle', 'bamboo', 'foliage', 'leaves',
    'leaf', 'woodland', 'cedar', 'redwood', 'cypress',
  ])],
  ['desert', new Set(['desert', 'dune', 'dunes', 'sand', 'sahara', 'mesa', 'arid', 'wadi'])],
  ['architecture', new Set([
    'architecture', 'building', 'skyscraper', 'facade', 'concrete', 'brutalist', 'interior', 'hallway', 'staircase',
    'arch', 'arches', 'bridge', 'tower', 'cathedral', 'temple', 'courtyard', 'colonnade', 'monolith', 'atrium',
  ])],
  ['material', new Set([
    'glass', 'fluted', 'chrome', 'liquid', 'silk', 'ribbon', 'fabric', 'fluid', 'metallic', 'sculpture', 'marble',
    'stone', 'obsidian', 'ceramic', 'porcelain', 'linen', 'plaster', 'crystal', 'prism', 'foil', 'carbon',
  ])],
  ['city', new Set([
    'city', 'cityscape', 'skyline', 'street', 'alley', 'subway', 'urban', 'metropolis', 'tokyo', 'manhattan',
    'london', 'paris', 'neon', 'downtown', 'rooftop',
  ])],
  ['animals', new Set([
    'animal', 'wildlife', 'bird', 'owl', 'wolf', 'deer', 'fox', 'cat', 'lion', 'whale', 'butterfly', 'jellyfish',
    'koi', 'eagle', 'horse', 'panther', 'raven', 'feathers',
  ])],
  ['horology', new Set(['watch', 'horology', 'chronograph', 'dial', 'gear', 'camera', 'lens', 'vinyl', 'audio'])],
];

interface ItemMeta {
  series: string;
  category: string;
  family: ColorFamily;
  color: string;
  themes: Set<string>;
  subjects: Set<string>;
  score: number;
  tier: number;
}

function tokenizeMeta(w: CuratableWallpaper): string[] {
  const raw = `${w.id} ${w.data.title ?? ''} ${w.data.category} ${(w.data.tags || []).join(' ')}`.toLowerCase();
  return raw.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
}

export function extractThemeClusters(w: CuratableWallpaper): Set<string> {
  const tokens = tokenizeMeta(w);
  const found = new Set<string>();
  const cat = w.data.category.toLowerCase();
  if (cat === 'space') found.add('space');
  else if (cat === 'architecture') found.add('architecture');
  for (const tok of tokens) {
    for (const [cluster, words] of THEME_CLUSTERS) {
      if (words.has(tok)) found.add(cluster);
    }
  }
  return found;
}

function extractSubjectTags(w: CuratableWallpaper): Set<string> {
  const out = new Set<string>();
  for (const raw of w.data.tags || []) {
    const t = raw.toLowerCase().trim();
    if (t && !GENERIC_TAGS.has(t)) out.add(t);
  }
  return out;
}

/**
 * Resolution & completeness score without artificial category bias between photographic categories.
 * Tier ordering (real photos > CODE_ART > QUEUED) is enforced separately as a hard tier boundary.
 */
export function qualityScore(w: CuratableWallpaper, opts: CurateOptions = {}): number {
  const long = Math.max(w.data.width, w.data.height);
  let s = long >= 3840 ? 3 : long >= 2560 ? 2 : long >= 1920 ? 1 : 0;
  if ((w.data.tags || []).length >= 6) s += 0.25;
  if (opts.codeArt?.has(w.id)) s -= 3;
  if (opts.queued?.has(w.id)) s -= 6;
  return s;
}

function buildMeta(w: CuratableWallpaper, opts: CurateOptions): ItemMeta {
  const tier = opts.queued?.has(w.id) ? 2 : opts.codeArt?.has(w.id) ? 1 : 0;
  return {
    series: seriesKey(w.id),
    category: (w.data.category || '').toLowerCase(),
    family: familyOf(w),
    color: w.data.color,
    themes: extractThemeClusters(w),
    subjects: extractSubjectTags(w),
    score: qualityScore(w, opts),
    tier,
  };
}

function countOverlap(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const item of a) if (b.has(item)) n++;
  return n;
}

/**
 * Soft diversity penalty scoring: separates theme/category/series penalties from color penalties
 * so monochrome listings (AMOLED, Black, Green, White) still spread categories and subjects from
 * the very first row.
 */
function spreadByDiversity<T extends CuratableWallpaper>(
  sortedPool: T[],
  metaMap: Map<string, ItemMeta>,
  windowSize: number,
): T[] {
  const pool = [...sortedPool];
  const out: T[] = [];

  while (pool.length) {
    const first = pool[0];
    const firstMeta = metaMap.get(first.id)!;
    const recent = out.slice(-6);
    const inTopRows = out.length < 8;
    const limit = Math.min(pool.length, windowSize);

    let bestIdx = 0;
    let bestPenalty = Infinity;

    for (let i = 0; i < limit; i++) {
      const cand = pool[i];
      const cm = metaMap.get(cand.id)!;
      // Never pull lower quality tiers (CODE_ART / QUEUED) ahead of higher tiers (real photos).
      if (cm.tier !== firstMeta.tier) break;

      let penalty = i * 0.45;
      const scoreDrop = Math.max(0, firstMeta.score - cm.score);
      if (scoreDrop > 0) penalty += scoreDrop * 12;

      for (let k = 0; k < recent.length; k++) {
        const rm = metaMap.get(recent[k].id)!;
        const dist = recent.length - k; // 1 = immediate previous, up to 6

        // 1. Same series (strongest anti-clumping guard)
        if (rm.series === cm.series) {
          penalty += dist <= 2 ? 120 : 60 / dist;
        }

        // 2. Same semantic theme cluster (e.g. moon/planet/nebula/space, cars, flowers, ocean)
        const themeOverlap = countOverlap(rm.themes, cm.themes);
        if (themeOverlap > 0) {
          const baseTheme = dist === 1 ? 85 : dist === 2 ? 55 : dist <= 4 ? 32 : 16;
          penalty += baseTheme + Math.min(2, themeOverlap - 1) * 18;
          if (inTopRows) penalty += 36;
        }

        // 3. Repeated specific subject tags
        const subjOverlap = countOverlap(rm.subjects, cm.subjects);
        if (subjOverlap > 0) {
          const capped = Math.min(2, subjOverlap);
          penalty += dist === 1 ? 45 * capped : (26 * capped) / dist;
        }

        // 4. Repeated category (high penalty back-to-back & inside first rows)
        if (rm.category === cm.category) {
          penalty += dist === 1 ? 52 : dist === 2 ? 28 : dist <= 4 ? 14 : 6;
          if (inTopRows) penalty += 24;
        }

        // 5. Color similarity (moderate, decoupled penalty: active on multicolor pages, cancels out on monochrome pages)
        if (dist <= 3) {
          if (rm.family === cm.family) {
            penalty += dist === 1 ? 16 : dist === 2 ? 9 : 4;
          }
          if (dist <= 2 && colorDistance(rm.color, cm.color) < 60) {
            penalty += dist === 1 ? 14 : 7;
          }
        }
      }

      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestIdx = i;
        if (penalty === 0) break;
      }
    }

    out.push(pool.splice(bestIdx, 1)[0]);
  }

  return out;
}

export function curateOrderPure<T extends CuratableWallpaper>(items: T[], opts: CurateOptions = {}): T[] {
  if (items.length <= 1) return [...items];

  const metaMap = new Map<string, ItemMeta>();
  for (const w of items) metaMap.set(w.id, buildMeta(w, opts));

  const groups = new Map<string, T[]>();
  for (const w of items) {
    const g = groups.get(w.data.orientation);
    if (g) g.push(w);
    else groups.set(w.data.orientation, [w]);
  }

  const ranked: { w: T; pos: number; tier: number }[] = [];
  for (const g of groups.values()) {
    const baseSorted = [...g].sort((a, b) => {
      const ma = metaMap.get(a.id)!;
      const mb = metaMap.get(b.id)!;
      return ma.tier - mb.tier || mb.score - ma.score || b.data.added.getTime() - a.data.added.getTime();
    });
    const diversified = spreadByDiversity(baseSorted, metaMap, 56);
    diversified.forEach((w, i) => ranked.push({ w, pos: (i + 0.5) / g.length, tier: metaMap.get(w.id)!.tier }));
  }

  const merged = ranked.sort((a, b) => a.tier - b.tier || a.pos - b.pos).map((r) => r.w);
  if (groups.size <= 1) return merged;
  return spreadByDiversity(merged, metaMap, 40);
}
