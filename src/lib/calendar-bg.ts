import { sanitizeSafeUrl } from './tool-hardening.ts';

export interface CalendarSearchIndexItem {
  slug: string;
  title: string;
  category?: string;
  tags?: string[];
  orientation: 'landscape' | 'portrait' | string;
  width: number;
  height: number;
  thumb: string;
  color?: string;
  dl?: string;
}

export interface ResolvedCalendarBg {
  slug: string;
  title: string;
  thumb: string;
  wide: string;
  tall: string;
  color: string;
  suggestedSize: '1290x2796' | '1920x1080' | '2560x1440' | '3840x2160';
}

export function isShareableCalendarBg(bg: unknown): boolean {
  const clean = String(bg ?? '').trim().toLowerCase();
  return Boolean(clean) && clean !== 'custom-upload';
}

export function isMotivationCalendarItem(item: Pick<CalendarSearchIndexItem, 'category' | 'tags'>): boolean {
  if ((item.category || '').toLowerCase() === 'motivation') return true;
  return Array.isArray(item.tags) && item.tags.some((t) => String(t).toLowerCase() === 'motivation');
}

export function pickCalendarSizeForItem(item: Pick<CalendarSearchIndexItem, 'orientation' | 'width' | 'height'>): ResolvedCalendarBg['suggestedSize'] {
  const portrait = item.orientation === 'portrait' || item.height > item.width;
  if (portrait) return '1290x2796';
  if (item.width >= 3200) return '3840x2160';
  if (item.width >= 2400) return '2560x1440';
  return '1920x1080';
}

export function resolveCalendarBgFromIndex(
  slug: string,
  items: readonly CalendarSearchIndexItem[],
): ResolvedCalendarBg | null {
  const clean = (slug || '').trim();
  if (!clean) return null;
  const match = items.find((w) => w.slug === clean);
  if (!match || isMotivationCalendarItem(match) || !match.thumb) return null;
  const safeThumb = sanitizeSafeUrl(match.thumb);
  if (!safeThumb) return null;
  const full = match.dl
    ? safeThumb.replace(/\/[^/]+$/, `/${match.dl}`)
    : safeThumb.replace(/thumb\.webp$/, 'preview.webp');
  const safeFull = sanitizeSafeUrl(full);
  if (!safeFull) return null;
  const safeColor = typeof match.color === 'string' && /^#[0-9a-f]{6}$/i.test(match.color) ? match.color : '#111111';
  return {
    slug: match.slug,
    title: match.title || match.slug,
    thumb: safeThumb,
    wide: safeFull,
    tall: safeFull,
    color: safeColor,
    suggestedSize: pickCalendarSizeForItem(match),
  };
}
