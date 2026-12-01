import type { CollectionEntry } from 'astro:content';

export interface CuratedCollection {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  match: (wp: CollectionEntry<'wallpapers'>) => boolean;
}

const hasAny = (wp: CollectionEntry<'wallpapers'>, words: string[]) => {
  const hay = `${wp.id} ${wp.data.title} ${wp.data.category} ${wp.data.tags.join(' ')}`.toLowerCase();
  return words.some((w) => hay.includes(w));
};

export const COLLECTIONS: CuratedCollection[] = [
  {
    slug: 'amoled-dark',
    title: 'AMOLED & Pitch Black',
    tagline: 'Deep blacks and moody low-glare scenes built for OLED displays.',
    description:
      'Curated pitch-black, obsidian, and dark-aesthetic wallpapers designed to reduce eye strain, make desktop and phone icons pop, and look crisp on OLED screens.',
    match: (wp) =>
      wp.data.category === 'dark' ||
      hasAny(wp, ['amoled', 'oled', 'obsidian', 'matte-black', 'black-background', 'black-sand']),
  },
  {
    slug: 'calm-minimal',
    title: 'Calm & Minimal',
    tagline: 'Uncluttered geometry, soft gradients, and serene architectural forms.',
    description:
      'Clean minimalist wallpapers featuring soft twilight horizons, ceramic arches, white architectural symmetry, and serene color fields for distraction-free screens.',
    match: (wp) =>
      wp.data.category === 'minimal' ||
      wp.data.category === 'architecture' ||
      hasAny(wp, ['minimal', 'calm', 'pastel', 'symmetry', 'arches']),
  },
  {
    slug: 'nordic-nature',
    title: 'Nordic & Wild Nature',
    tagline: 'Misty alpine lakes, aurora fjords, basalt coasts, and misty pine forests.',
    description:
      'Atmospheric nature wallpapers capturing northern lights over Norwegian fjords, misty cedar valleys, Icelandic black-sand beaches, and serene mountain lakes.',
    match: (wp) =>
      wp.data.category === 'nature' ||
      hasAny(wp, ['nordic', 'alpine', 'fjord', 'aurora', 'forest', 'pine', 'iceland']),
  },
  {
    slug: 'warm-golden-hour',
    title: 'Warm & Golden Hour',
    tagline: 'Sunlit dunes, terracotta sandstone, and warm sunset light.',
    description:
      'Warm-toned wallpapers bathed in golden hour light, featuring Saharan sand dunes, sandstone arches, sunlit concrete beams, and amber twilight skies.',
    match: (wp) => hasAny(wp, ['golden', 'desert', 'sandstone', 'terracotta', 'amber', 'sunset', 'warm', 'peach']),
  },
  {
    slug: 'deep-space-cosmos',
    title: 'Deep Space & Cosmos',
    tagline: 'Orbital horizons, planetary rings, and luminous starfields.',
    description:
      'High-resolution space and astronomy wallpapers showcasing glowing Earth horizons from orbit, sunlit Saturn rings, and deep-space amber nebulae.',
    match: (wp) =>
      wp.data.category === 'space' || hasAny(wp, ['space', 'nebula', 'saturn', 'orbit', 'cosmos', 'starfield', 'moon']),
  },
  {
    slug: 'pure-black-amoled-essentials',
    title: 'Pure Black AMOLED Essentials',
    tagline: 'True deep-black backgrounds crafted for maximum OLED contrast and battery efficiency.',
    description:
      'Essential pure-black and true-dark AMOLED wallpapers engineered to let OLED pixels turn off completely while highlighting subtle neon, metallic, and lunar accents.',
    match: (wp) =>
      hasAny(wp, ['amoled', 'oled', 'void', 'obsidian', 'eclipse', 'matte-black']),
  },
  {
    slug: 'nordic-minimalist-calm',
    title: 'Nordic Minimalist Calm',
    tagline: 'Misty fjords, pale dawn horizons, and serene Scandinavian simplicity.',
    description:
      'Calm Nordic-inspired minimalist wallpapers blending misty alpine lakes, soft twilight gradients, pine silhouettes, and uncluttered architectural forms.',
    match: (wp) =>
      hasAny(wp, ['nordic', 'misty', 'alpine', 'foggy', 'calm', 'minimal', 'pine', 'twilight']),
  },
  {
    slug: 'clean-workspace-light',
    title: 'Clean Workspace Light',
    tagline: 'Bright, airy porcelain, stone, and daylight palettes for calm focus.',
    description:
      'Daylight-ready minimalist wallpapers in warm linen, alabaster, ivory, and soft pastel tones built for clean Light Mode desktops and distraction-free work.',
    match: (wp) =>
      hasAny(wp, ['light', 'ivory', 'linen', 'porcelain', 'alabaster', 'pearl', 'white', 'pastel']),
  },
  {
    slug: 'cyberpunk-neon-nights',
    title: 'Cyberpunk & Neon Nights',
    tagline: 'Rain-slicked Tokyo alleys, laser prisms, and glowing midnight horizons.',
    description:
      'Futuristic neon and synthwave wallpapers with electric cyan, magenta, crimson, and nocturnal city reflections built to pop on high-contrast OLED screens.',
    match: (wp) =>
      hasAny(wp, ['cyberpunk', 'neon', 'tokyo', 'synth', 'laser', 'portal', 'magenta', 'violet']),
  },
];
