import { getCollection } from 'astro:content';
import { SITE } from '../site.config.mjs';

export const IMAGE_BASE: string = import.meta.env.PUBLIC_IMAGE_BASE || SITE.imageBase;
export const ADSENSE_CLIENT: string = import.meta.env.PUBLIC_ADSENSE_CLIENT || SITE.adsenseClient;
export const img = (path: string) => `${IMAGE_BASE}${path}`;

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const titleCase = (s: string) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');

export async function getWallpapers() {
  const all = await getCollection('wallpapers');
  return all.sort((a, b) => b.data.added.getTime() - a.data.added.getTime());
}
