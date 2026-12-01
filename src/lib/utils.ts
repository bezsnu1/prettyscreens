import { getCollection } from 'astro:content';
import { SITE } from '../site.config.mjs';

export const IMAGE_BASE: string = import.meta.env.PUBLIC_IMAGE_BASE || SITE.imageBase;
export const ADSENSE_CLIENT: string = import.meta.env.PUBLIC_ADSENSE_CLIENT || SITE.adsenseClient;
export const img = (path: string) => `${IMAGE_BASE}${path}`;

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const titleCase = (s: string) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');

export async function getWallpapers() {
  const all = await getCollection('wallpapers');
  return all.sort((a, b) => b.data.added.getTime() - a.data.added.getTime());
}

export function getResolutionTier(width: number, height: number): '4K' | '2K' | 'HD' | null {
  const longEdge = Math.max(width, height);
  if (longEdge >= 3840) return '4K';
  if (longEdge >= 2560) return '2K';
  if (longEdge >= 1920) return 'HD';
  return null;
}

export type ColorFamily = 'black' | 'white' | 'gray' | 'blue' | 'purple' | 'green' | 'orange' | 'red' | 'pink';

export const COLOR_META: Record<ColorFamily, { label: string; swatch: string; intro: string }> = {
  black: {
    label: 'Black',
    swatch: '#121214',
    intro: 'Deep pitch-black and dark-toned wallpapers built for OLED displays, low-glare night setups, and razor-sharp icon legibility.',
  },
  white: {
    label: 'White',
    swatch: '#ecebe6',
    intro: 'Bright, airy white and light-neutral wallpapers that bring crisp gallery simplicity to modern light-mode desktops and phones.',
  },
  gray: {
    label: 'Gray',
    swatch: '#8b909a',
    intro: 'Balanced slate, silver, and monochrome gray wallpapers offering understated elegance for distraction-free workspaces.',
  },
  blue: {
    label: 'Blue',
    swatch: '#3b6fd8',
    intro: 'Calm cobalt, twilight indigo, and deep ocean-blue wallpapers that pair naturally with both dark and light system themes.',
  },
  purple: {
    label: 'Purple',
    swatch: '#7b5cd6',
    intro: 'Atmospheric violet, lavender, and twilight-purple wallpapers blending soft gradients with modern abstract depth.',
  },
  green: {
    label: 'Green',
    swatch: '#2e9e66',
    intro: 'Refreshing emerald, evergreen forest, and aurora-green wallpapers inspired by calm natural landscapes.',
  },
  orange: {
    label: 'Warm & Gold',
    swatch: '#d98a42',
    intro: 'Sunlit amber, terracotta, and warm sandstone wallpapers bringing golden-hour warmth to desktop and mobile screens.',
  },
  red: {
    label: 'Red',
    swatch: '#cc444b',
    intro: 'Bold crimson and warm ruby wallpapers that add dramatic energy and contrast to your setup.',
  },
  pink: {
    label: 'Pink',
    swatch: '#d96ba0',
    intro: 'Soft rose, pastel dusk, and modern magenta wallpapers designed for vibrant yet clean home screens.',
  },
};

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
