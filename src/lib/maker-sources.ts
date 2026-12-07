import fs from 'node:fs';
import path from 'node:path';
import { getBrowseWallpapers, img, isCodeArt } from './utils';

// Backgrounds for the wallpaper maker (/create/ and /motivation/create/).
// Hand-picked sharp photographic wallpapers first, then every other listed wallpaper that is not
// queued for retirement as flat code art (docs/RETIRE_QUEUE.md), newest first.
const PICKS = [
  'golden-hour-saharan-desert-dunes',
  'nordic-dark-fjord-cliffs-silver-mist-phone',
  'misty-nordic-alpine-lake-twilight',
  'moonlit-silver-desert-dune-milky-way-phone',
  'kyoto-emerald-bamboo-grove-morning-mist',
  'lofoten-winter-peaks-emerald-aurora-fjord',
  'scottish-highland-misty-loch-silver-dawn',
  'dolomites-solitary-snow-spire-cloud-sea-phone',
  'italian-dolomites-golden-larch-autumn-peaks',
  'ancient-california-redwood-forest-sunbeams',
  'rain-on-window-city-lights-bokeh-night-4k',
  'sunlit-pool-caustics-floating-leaf-4k',
  'emerald-aurora-norwegian-fjord-night',
  'mount-fuji-mirror-reflection-pastel-twilight',
];

const MAX_SOURCES = 240;

export type MakerSource = { slug: string; title: string; color: string; thumb: string; preview: string; full: string; o: string };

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
  const toSrc = (w: (typeof all)[number]): MakerSource => ({
    slug: w.id,
    title: w.data.title,
    color: w.data.color,
    thumb: img(w.data.thumb),
    preview: img(w.data.preview),
    full: img(best(w).file),
    o: w.data.orientation,
  });
  const picked = PICKS.map((id) => all.find((w) => w.id === id)).filter((w): w is (typeof all)[number] => Boolean(w));
  // Photos before code renders.
  const rest = all.filter((w) => !PICKS.includes(w.id)).sort((a, b) => Number(isCodeArt(a.id)) - Number(isCodeArt(b.id)));
  // Every source is inlined in the page (JSON + thumbnail markup), so cap the list to keep
  // /create/ and /motivation/create/ under the 320 KB HTML budget as the catalogue grows.
  return [...picked, ...rest].slice(0, MAX_SOURCES).map(toSrc);
}
