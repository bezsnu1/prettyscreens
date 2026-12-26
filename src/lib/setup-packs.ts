/**
 * Complete Multi-Device Setup Packs: curated Desk + Ultrawide/Dual/Triple + Phone Lock Screen
 * combinations paired with copyable HEX desk LED palettes and Lemon Squeezy / Ko-fi hooks.
 */
import type { CollectionEntry } from 'astro:content';

export type PackCategory = 'amoled' | 'multi-monitor' | 'calm';

export interface SetupPackDef {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: PackCategory;
  badge: string;
  deskLedLabel: string;
  /** Curated 5-color HEX palette matched to the full setup (ready for Govee / Hue / Nanoleaf). */
  palette: readonly [string, string, string, string, string];
  /** Primary desktop 16:9 4K wallpaper slug. */
  desktopSlug: string;
  /** Matching ultrawide 21:9, dual 32:9, or triple 48:9 panorama slug. */
  wideSlug: string;
  wideLabel: string;
  /** Matching vertical phone lock-screen slug. */
  phoneSlug: string;
  /** Suggested Lemon Squeezy Pro Bundle price (used when buyUrl or SITE.packsStoreUrl is configured). */
  bundlePrice: string;
  /** Optional direct Lemon Squeezy checkout URL for this pack (leave empty until uploaded). */
  buyUrl: string;
}

export const SETUP_PACKS: readonly SetupPackDef[] = [
  {
    slug: 'moonlit-obsidian-amoled',
    title: 'Moonlit Obsidian AMOLED Setup',
    tagline: 'Pure-black OLED desk + iPhone lock screen with cool silver rim light',
    description:
      'Built for OLED monitors and flagship smartphones: deep true-black desert ridges across 4K desktop, 32:9 super-ultrawide, and vertical phone screens with zero glare.',
    category: 'amoled',
    badge: 'AMOLED True Black',
    deskLedLabel: 'Cool Moonlight (5500K)',
    palette: ['#080808', '#1C2028', '#485060', '#8A96A8', '#DCE4F0'],
    desktopSlug: 'amoled-moonlit-black-desert-dunes-4k',
    wideSlug: 'amoled-moonlit-black-desert-dunes-dual-32x9',
    wideLabel: 'Dual 32:9 (5120×1440)',
    phoneSlug: 'amoled-moonlit-black-desert-dunes',
    bundlePrice: '$9',
    buyUrl: '',
  },
  {
    slug: 'desert-canyon-triple-48x9',
    title: 'Desert Sunset Triple 48:9 Flagship',
    tagline: 'Native 48:9 triple-monitor canyon panorama + warm amber 4K & phone pair',
    description:
      'Flagship warm-hour setup anchoring three monitors in native 48:9 (5760×1080) alongside golden-hour desert dunes in 4K desktop and portrait phone framing.',
    category: 'multi-monitor',
    badge: 'Triple 48:9 Flagship',
    deskLedLabel: 'Warm Amber (2700K)',
    palette: ['#381808', '#784830', '#C07848', '#D89060', '#F4C095'],
    desktopSlug: 'golden-hour-saharan-desert-dunes',
    wideSlug: 'grand-canyon-horseshoe-bend-colorado-sunset-triple-48x9',
    wideLabel: 'Triple 48:9 (5760×1080)',
    phoneSlug: 'saharan-dune-s-curve-ridge-golden-hour-phone',
    bundlePrice: '$14',
    buyUrl: '',
  },
  {
    slug: 'dark-academia-brass-study',
    title: 'Dark Academia Brass Study Setup',
    tagline: 'Walnut oak, linen books, and warm brass lamp tones across every screen',
    description:
      'Cozy late-night focus aesthetic pairing a 4K study scene, a 32:9 dual-monitor library panorama, and a dark-top phone lock screen for effortless clock readability.',
    category: 'calm',
    badge: 'Warm Focus Desk',
    deskLedLabel: 'Edison Brass (2400K)',
    palette: ['#180808', '#483018', '#784830', '#B8844A', '#E6C28B'],
    desktopSlug: 'dark-academia-linen-books-brass-lamp-4k',
    wideSlug: 'cozy-dark-oak-study-brass-lamp-linen-books-dual-32x9',
    wideLabel: 'Dual 32:9 (5120×1440)',
    phoneSlug: 'dark-academia-linen-books-brass-lamp-phone',
    bundlePrice: '$9',
    buyUrl: '',
  },
  {
    slug: 'solar-eclipse-cosmos-oled',
    title: 'Solar Eclipse Corona OLED Setup',
    tagline: 'Deep space corona ring across 4K, 32:9 dual OLED, and phone lock screen',
    description:
      'High-contrast astronomical suite combining pure obsidian voids with crisp blue-white solar corona streamers — ideal for OLED panels and ice-blue bias lighting.',
    category: 'amoled',
    badge: 'OLED Space Suite',
    deskLedLabel: 'Ice Corona Blue',
    palette: ['#05070C', '#0B1D36', '#244A75', '#8DB5E0', '#F0F6FF'],
    desktopSlug: 'total-solar-eclipse-corona-mountain-silhouette-4k',
    wideSlug: 'amoled-diamond-ring-solar-eclipse-corona-streamers-dual-32x9',
    wideLabel: 'Dual 32:9 (5120×1440)',
    phoneSlug: 'total-solar-eclipse-corona-twilight-peaks-phone',
    bundlePrice: '$12',
    buyUrl: '',
  },
  {
    slug: 'dolomites-golden-autumn',
    title: 'Dolomites Golden Larch Alpine Setup',
    tagline: 'Crisp limestone peaks and autumn larches for bright or wooden desks',
    description:
      'Balanced alpine panorama spanning 4K desktop, 32:9 dual-monitor ridge view, and cloud-sea vertical phone framing — tailored for natural oak and warm daylight setups.',
    category: 'multi-monitor',
    badge: 'Alpine Panorama',
    deskLedLabel: 'Golden Hour Daylight',
    palette: ['#1F1C18', '#604830', '#A87C44', '#C0A890', '#E8DFD5'],
    desktopSlug: 'italian-dolomites-golden-larch-autumn-peaks',
    wideSlug: 'dolomite-golden-larches-limestone-misty-valley-dual-32x9',
    wideLabel: 'Dual 32:9 (5120×1440)',
    phoneSlug: 'dolomites-peak-cloud-sea-golden-larches-trail-phone',
    bundlePrice: '$9',
    buyUrl: '',
  },
  {
    slug: 'kyoto-moss-cedar-sanctuary',
    title: 'Kyoto Moss & Cedar Zen Setup',
    tagline: 'Wet basalt, emerald moss, and quiet dark cedar tones for calm workdays',
    description:
      'Low-distraction organic green palette crafted for developers and writers: matte dark stone on desktop and phone paired with a tranquil 32:9 cedar lakeside panorama.',
    category: 'calm',
    badge: 'Calm Minimal Zen',
    deskLedLabel: 'Forest Sage Glow',
    palette: ['#0D140C', '#1F3318', '#3F5E2A', '#6D8C54', '#B8C9A8'],
    desktopSlug: 'kyoto-emerald-moss-basalt-garden-step-4k',
    wideSlug: 'dark-cedar-pavilion-still-lake-dual-32x9',
    wideLabel: 'Dual 32:9 (5120×1440)',
    phoneSlug: 'kyoto-emerald-moss-basalt-garden-step-phone',
    bundlePrice: '$9',
    buyUrl: '',
  },
  {
    "slug": "northern-lights",
    "title": "Northern lights",
    "tagline": "Green aurora over Arctic peaks and quiet fjords.",
    "description": "Green aurora over Arctic peaks and quiet fjords.",
    "category": "calm",
    "badge": "Dual 32:9",
    "deskLedLabel": "Northern lights",
    "palette": [
      "#091824",
      "#12344B",
      "#1F7169",
      "#42CCA7",
      "#B1F1E3"
    ],
    "desktopSlug": "lofoten-winter-peaks-emerald-aurora-fjord",
    "wideSlug": "dual-nordic-icy-fjord-subtle-aurora-night-32x9",
    "wideLabel": "Dual 32:9 (5120×1440)",
    "phoneSlug": "emerald-aurora-norwegian-fjord-night",
    "bundlePrice": "$9",
    "buyUrl": ""
  },
  {
    "slug": "alpine-drive",
    "title": "Alpine drive",
    "tagline": "Silver cars, blue shadows and snow around St. Moritz.",
    "description": "Silver cars, blue shadows and snow around St. Moritz.",
    "category": "multi-monitor",
    "badge": "Dual 32:9",
    "deskLedLabel": "Alpine drive",
    "palette": [
      "#101928",
      "#314157",
      "#68819C",
      "#BECFDB",
      "#F0F4FA"
    ],
    "desktopSlug": "st-moritz-frozen-lake-hypercars-alpine-4k",
    "wideSlug": "dual-st-moritz-snowy-pass-silver-coupe-dusk-32x9",
    "wideLabel": "Dual 32:9 (5120×1440)",
    "phoneSlug": "st-moritz-frozen-lake-hypercar-alpine-sun-phone",
    "bundlePrice": "$9",
    "buyUrl": ""
  },
  {
    "slug": "forest-light",
    "title": "Forest light",
    "tagline": "A walk through redwoods and mossy river beds.",
    "description": "A walk through redwoods and mossy river beds.",
    "category": "calm",
    "badge": "Dual 32:9",
    "deskLedLabel": "Forest light",
    "palette": [
      "#111E16",
      "#23482F",
      "#537543",
      "#92A856",
      "#E8D9A4"
    ],
    "desktopSlug": "ancient-california-redwood-forest-sunbeams",
    "wideSlug": "rainforest-emerald-river-mossy-basalt-cascades-dual-32x9",
    "wideLabel": "Dual 32:9 (5120×1440)",
    "phoneSlug": "redwood-fern-trail-misty-sunbeams-phone",
    "bundlePrice": "$9",
    "buyUrl": ""
  },
  {
    "slug": "after-the-rain",
    "title": "After the rain",
    "tagline": "A quiet window, a cup of tea and a moss garden.",
    "description": "A quiet window, a cup of tea and a moss garden.",
    "category": "calm",
    "badge": "Dual 32:9",
    "deskLedLabel": "After the rain",
    "palette": [
      "#102019",
      "#2A423C",
      "#607E6C",
      "#97B3A1",
      "#E1E0CA"
    ],
    "desktopSlug": "celadon-tea-bowl-rainy-cedar-forest-window-4k",
    "wideSlug": "velvet-moss-glade-bamboo-stone-basin-mist-dual-32x9",
    "wideLabel": "Dual 32:9 (5120×1440)",
    "phoneSlug": "celadon-tea-bowl-rainy-cedar-forest-window-phone",
    "bundlePrice": "$9",
    "buyUrl": ""
  },
];

export interface ResolvedSetupPack extends SetupPackDef {
  desktop: CollectionEntry<'wallpapers'>;
  wide: CollectionEntry<'wallpapers'>;
  phone: CollectionEntry<'wallpapers'>;
}

export function resolveSetupPacks(
  wallpapers: CollectionEntry<'wallpapers'>[],
): ResolvedSetupPack[] {
  const bySlug = new Map(wallpapers.map((w) => [w.id, w]));
  const out: ResolvedSetupPack[] = [];
  for (const def of SETUP_PACKS) {
    const desktop = bySlug.get(def.desktopSlug);
    const wide = bySlug.get(def.wideSlug);
    const phone = bySlug.get(def.phoneSlug);
    if (desktop && wide && phone) {
      out.push({ ...def, desktop, wide, phone });
    }
  }
  return out;
}
