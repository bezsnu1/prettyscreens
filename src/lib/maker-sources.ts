import fs from 'node:fs';
import path from 'node:path';
import { familyOf, getBrowseWallpapers, img, isCodeArt } from './utils';

// Backgrounds for the wallpaper maker (/create/ and /motivation/create/).
// Hand-picked sharp photographic wallpapers first, then every other listed browse wallpaper
// (never /motivation/ quotes, never retired or queued flat code art).
const PICKS = [
  'lofoten-winter-peaks-emerald-aurora-fjord',
  'italian-dolomites-golden-larch-autumn-peaks',
  'ancient-california-redwood-forest-sunbeams',
  'nordic-dark-fjord-cliffs-silver-mist-phone',
  'misty-nordic-alpine-lake-twilight',
  'moonlit-silver-desert-dune-milky-way-phone',
  'kyoto-emerald-bamboo-grove-morning-mist',
  'scottish-highland-misty-loch-silver-dawn',
  'dolomites-solitary-snow-spire-cloud-sea-phone',
  'rain-on-window-city-lights-bokeh-night-4k',
  'sunlit-pool-caustics-floating-leaf-4k',
  'emerald-aurora-norwegian-fjord-night',
  'mount-fuji-mirror-reflection-pastel-twilight',
];

const DARK_TAGS = new Set(['dark', 'amoled', 'oled', 'night', 'midnight']);
const NATURE_CATS = new Set(['nature', 'landscape', 'mountains', 'ocean', 'winter', 'forest', 'spring', 'autumn']);
const NATURE_TAGS = new Set(['nature', 'mountains', 'forest', 'ocean', 'landscape', 'aurora', 'lake', 'fjord', 'trees', 'sea']);

export type MakerSource = {
  slug: string;
  title: string;
  color: string;
  thumb: string;
  preview: string;
  full: string;
  o: string;
  w: number;
  h: number;
  cat: string;
  k: string;
  d?: 1;
  n?: 1;
};

const hexLuma = (hex: string): number => {
  const c = (hex || '').replace('#', '');
  if (c.length !== 6) return 128;
  const r = parseInt(c.slice(0, 2), 16) || 0;
  const g = parseInt(c.slice(2, 4), 16) || 0;
  const b = parseInt(c.slice(4, 6), 16) || 0;
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

export async function makerSources(): Promise<MakerSource[]> {
  let queued = new Set<string>();
  try {
    const q = fs.readFileSync(path.join(process.cwd(), 'docs', 'RETIRE_QUEUE.md'), 'utf8');
    queued = new Set([...q.matchAll(/^- ([a-z0-9-]+) \|/gm)].map((m) => m[1]));
  } catch {
    /* no queue: use everything */
  }
  const all = (await getBrowseWallpapers()).filter((w) => !queued.has(w.id));
  const best = (w: (typeof all)[number]) => [...w.data.downloads].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const toSrc = (w: (typeof all)[number]): MakerSource => {
    const tags = w.data.tags.map((t) => t.toLowerCase());
    const cat = w.data.category.toLowerCase();
    const isDark = familyOf(w) === 'black' || hexLuma(w.data.color) < 42 || tags.some((t) => DARK_TAGS.has(t));
    const isNature = NATURE_CATS.has(cat) || tags.some((t) => NATURE_TAGS.has(t));
    return {
      slug: w.id,
      title: w.data.title,
      color: w.data.color,
      thumb: img(w.data.thumb),
      preview: img(w.data.preview),
      full: img(best(w).file),
      o: w.data.orientation,
      w: w.data.width,
      h: w.data.height,
      cat,
      k: tags.slice(0, 6).join(' '),
      ...(isDark ? { d: 1 as const } : {}),
      ...(isNature ? { n: 1 as const } : {}),
    };
  };
  const picked = PICKS.map((id) => all.find((w) => w.id === id)).filter((w): w is (typeof all)[number] => Boolean(w));
  // Photos before code renders.
  const rest = all.filter((w) => !PICKS.includes(w.id)).sort((a, b) => Number(isCodeArt(a.id)) - Number(isCodeArt(b.id)));
  // No cap: the pages inline only the first few (components/Maker.astro), the rest is /maker-sources.json.
  return [...picked, ...rest].map(toSrc);
}
