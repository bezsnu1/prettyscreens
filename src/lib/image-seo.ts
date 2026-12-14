export interface ImageSeoInput {
  title: string;
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait' | 'square';
  category: string;
  tags: string[];
}

/**
 * Build a natural, search-friendly image title / alt string with format and device context
 * for Google Images (`<img id="wp-main-img" alt>`, `<image:title>` in sitemap-images.xml,
 * and `ImageObject.name`), without cluttering visible UI headings or card titles.
 */
export function buildImageSeoTitle(d: ImageSeoInput): string {
  const title = d.title.trim();
  if (!title || /\bwallpaper\b/i.test(title)) return title;

  const lowerTags = d.tags.map((t) => t.toLowerCase());
  const isQuote = d.category === 'motivation' || lowerTags.includes('motivation');
  const isAmoled = lowerTags.includes('amoled') || lowerTags.includes('oled');
  const ratio = d.height > 0 ? d.width / d.height : 1;
  const longEdge = Math.max(d.width, d.height);
  const tier = longEdge >= 3840 ? '4K' : longEdge >= 2560 ? '2K' : longEdge >= 1920 ? 'HD' : null;

  let suffix: string;
  if (ratio >= 3.0) {
    suffix = /32:9/i.test(title) ? 'Dual Monitor Wallpaper' : '32:9 Dual Monitor Wallpaper';
  } else if (ratio >= 2.0) {
    if (/21:9/i.test(title)) {
      suffix = /\bultrawide\b/i.test(title) ? 'Desktop Wallpaper' : 'Ultrawide Wallpaper';
    } else {
      suffix = '21:9 Ultrawide Wallpaper';
    }
  } else if (d.orientation === 'portrait') {
    if (isQuote) {
      suffix = 'Motivational Phone Wallpaper';
    } else if (isAmoled) {
      suffix = /\bamoled\b/i.test(title) ? 'Phone Lock Screen Wallpaper' : 'AMOLED Phone Wallpaper';
    } else {
      suffix = 'Phone Lock Screen Wallpaper';
    }
  } else if (d.orientation === 'square') {
    suffix = tier === '4K' && !/\b4k\b/i.test(title) ? '4K Square Wallpaper' : 'Square Wallpaper';
  } else if (isQuote) {
    suffix = 'Motivational Desktop Wallpaper';
  } else if (tier === '4K') {
    suffix = /\b4k\b/i.test(title) ? 'Desktop Wallpaper' : '4K Desktop Wallpaper';
  } else if (tier === '2K') {
    suffix = /\b2k\b/i.test(title) ? 'Desktop Wallpaper' : '2K Desktop Wallpaper';
  } else {
    suffix = 'Desktop Wallpaper';
  }

  return `${title} — ${suffix}`;
}
