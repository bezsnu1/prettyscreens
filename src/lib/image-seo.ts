export interface ImageSeoInput {
  title: string;
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait' | 'square';
  category: string;
  tags: string[];
  downloads?: { label: string; width: number; height: number; file: string }[];
}

/** Pick the highest-pixel native download (preferring full-height tall portrait files over 9:16 1440x2560 crops). */
export function pickPrimaryImageDownload(d: ImageSeoInput) {
  const list = d.downloads ?? [];
  if (!list.length) return null;
  const orig = list.find((x) => /original/i.test(x.label));
  if (orig) return orig;
  const isTallPortrait =
    d.orientation === 'portrait' && (d.height >= 2700 || (d.width > 0 && d.height / d.width >= 1.78));
  if (isTallPortrait) {
    const tall = list.filter((x) => x.height >= 2700 || (x.width > 0 && x.height / x.width >= 1.9));
    if (tall.length) {
      return [...tall].sort((a, b) => b.height - a.height || b.width * b.height - a.width * a.height)[0];
    }
  }
  return [...list].sort((a, b) => {
    const areaDiff = b.width * b.height - a.width * a.height;
    if (areaDiff !== 0) return areaDiff;
    return d.orientation === 'portrait' ? b.height - a.height : b.width - a.width;
  })[0];
}

/** From this ratio up a panorama spans three 16:9 monitors (48:9 = 5.33), not two (32:9 = 3.56). */
const TRIPLE_RATIO = 4.4;

/**
 * 1) Full descriptive alt for #wp-main-img, lightbox, og:image:alt, and ImageObject.name.
 * Always includes scene title + exact format/device + "Wallpaper".
 */
export function buildImageSeoTitle(d: ImageSeoInput): string {
  const title = d.title.trim();
  if (!title) return 'Free High-Resolution Wallpaper';
  const cleanTitle = title.replace(/\s*[–—-]\s*wallpaper$/i, '').trim();
  const lowerTags = d.tags.map((t) => t.toLowerCase());
  const isQuote = d.category === 'motivation' || lowerTags.includes('motivation');
  const isAmoled = lowerTags.includes('amoled') || lowerTags.includes('oled');
  const ratio = d.height > 0 ? d.width / d.height : 1;
  const bothAxes4k = d.width >= 3840 && d.height >= 2160;
  const dims = `${d.width}×${d.height}`;

  let suffix: string;
  if (ratio >= TRIPLE_RATIO) {
    suffix = `48:9 Triple-Monitor Wallpaper (${dims})`;
  } else if (ratio >= 3.0) {
    suffix = `32:9 Dual-Monitor Wallpaper (${dims})`;
  } else if (ratio >= 2.0) {
    suffix = `21:9 Ultrawide Desktop Wallpaper (${dims})`;
  } else if (d.orientation === 'portrait') {
    if (isQuote) suffix = 'Motivational Phone Lock Screen Wallpaper';
    else if (isAmoled) suffix = 'Dark AMOLED iPhone & Android Wallpaper';
    else suffix = 'iPhone & Android Phone Lock Screen Wallpaper';
  } else if (d.orientation === 'square') {
    suffix = `Square Tablet & Foldable Wallpaper (${dims})`;
  } else if (isQuote) {
    suffix = bothAxes4k ? '4K Motivational Desktop Wallpaper' : 'Motivational Desktop Wallpaper';
  } else if (bothAxes4k) {
    suffix = isAmoled ? '4K OLED Dark Desktop Wallpaper (3840×2160)' : '4K UHD Desktop Wallpaper (3840×2160)';
  } else {
    suffix = `HD Desktop Wallpaper (${dims})`;
  }

  return `${cleanTitle} — ${suffix}`;
}

/**
 * 2) Compact alt for WallpaperCard.astro / matching.astro.
 * Repeats identical suffixes so Brotli compresses 48+ cards cleanly.
 */
export function buildCardImageAlt(d: ImageSeoInput): string {
  const title = d.title.trim();
  if (!title || /\bwallpaper\b/i.test(title)) return title;
  const lowerTags = d.tags.map((t) => t.toLowerCase());
  const isQuote = d.category === 'motivation' || lowerTags.includes('motivation');
  const isAmoled = lowerTags.includes('amoled') || lowerTags.includes('oled');
  const ratio = d.height > 0 ? d.width / d.height : 1;
  const bothAxes4k = d.width >= 3840 && d.height >= 2160;

  if (ratio >= TRIPLE_RATIO) return `${title} — 48:9 Triple-Monitor Wallpaper`;
  if (ratio >= 3.0) return `${title} — 32:9 Dual-Monitor Wallpaper`;
  if (ratio >= 2.0) return `${title} — 21:9 Ultrawide Wallpaper`;
  if (d.orientation === 'portrait') {
    if (isQuote) return `${title} — Quote Phone Wallpaper`;
    return isAmoled ? `${title} — AMOLED iPhone & Phone Wallpaper` : `${title} — iPhone & Phone Wallpaper`;
  }
  if (bothAxes4k) return `${title} — 4K Desktop Wallpaper`;
  return `${title} — Desktop Wallpaper`;
}

/**
 * 3) High-CTR HTML <title> for /wallpaper/[slug]/ (target <= 60 chars so Google never truncates "Wallpaper").
 * Guarantees "Wallpaper" + Device/4K on 100% of wallpaper pages.
 */
export function buildWallpaperPageTitle(d: ImageSeoInput, maxLen = 60): string {
  const t = d.title.trim().replace(/\s+/g, ' ');
  const lowerTags = d.tags.map((x) => x.toLowerCase());
  const isAmoled = lowerTags.includes('amoled') || lowerTags.includes('oled');
  const ratio = d.height > 0 ? d.width / d.height : 1;
  const bothAxes4k = d.width >= 3840 && d.height >= 2160;
  const has4k = /\b4k\b/i.test(t);
  const hasAmoled = /\bamoled\b/i.test(t);

  const suffixes =
    ratio >= TRIPLE_RATIO
      ? ['– 48:9 Triple-Monitor Wallpaper', '– 48:9 Triple Wallpaper', '– 48:9 Wallpaper']
      : ratio >= 3.0
      ? ['– 32:9 Dual-Monitor Wallpaper', '– 32:9 Dual Wallpaper', '– Dual Monitor Wallpaper', '– 32:9 Wallpaper']
      : ratio >= 2.0
        ? ['– 21:9 Ultrawide Wallpaper', '– Ultrawide Wallpaper', '– 21:9 Wallpaper']
        : d.orientation === 'portrait'
          ? isAmoled && !hasAmoled
            ? ['– AMOLED Phone Wallpaper', '– AMOLED Wallpaper', '– Phone Wallpaper']
            : ['– Free iPhone & Phone Wallpaper', '– iPhone & Phone Wallpaper', '– Phone Wallpaper']
          : bothAxes4k && !has4k
            ? ['– Free 4K Desktop Wallpaper', '– 4K Desktop Wallpaper', '– Free 4K Wallpaper', '– 4K Wallpaper']
            : ['– Free Desktop Wallpaper', '– Desktop Wallpaper', '– Free Wallpaper', '– Wallpaper'];

  for (const suffix of suffixes) {
    const candidate = `${t} ${suffix}`;
    if (candidate.length <= maxLen) return candidate;
  }

  const shortSuffix = suffixes[suffixes.length - 1];
  const budget = Math.max(10, maxLen - shortSuffix.length - 1);
  const cut = t.slice(0, budget);
  const lastSpace = cut.lastIndexOf(' ');
  const trimmed = (lastSpace > 8 ? cut.slice(0, lastSpace) : cut).replace(/[\s–—|:,-]+$/, '');
  return `${trimmed || cut.trim()} ${shortSuffix}`;
}

/**
 * 4) Concise semantic <figcaption> directly under #wp-main-img inside <figure>.
 */
export function buildImageFigcaption(d: ImageSeoInput): string {
  const ratio = d.height > 0 ? d.width / d.height : 1;
  if (ratio >= TRIPLE_RATIO) {
    return `${d.title} — free ${d.width}×${d.height} (48:9) triple-monitor wallpaper. Instant download, no watermark.`;
  }
  if (ratio >= 3.0) {
    return `${d.title} — free ${d.width}×${d.height} (32:9) dual-monitor wallpaper. Instant download, no watermark.`;
  }
  if (ratio >= 2.0) {
    return `${d.title} — free ${d.width}×${d.height} (21:9) ultrawide desktop wallpaper. Instant download, no watermark.`;
  }
  if (d.orientation === 'portrait') {
    return `${d.title} — free ${d.width}×${d.height} vertical wallpaper for iPhone and Android lock screens. No watermark.`;
  }
  const tierLabel = d.width >= 3840 && d.height >= 2160 ? '4K UHD ' : '';
  return `${d.title} — free ${tierLabel}${d.width}×${d.height} desktop wallpaper. Instant download, no watermark.`;
}

/** Safe social/OG image byte limit (< 5 MB platform cap on X/Facebook/Discord). */
export const OG_IMAGE_MAX_BYTES = 4_500_000;

export interface WallpaperSocialImageInput {
  fullUrl: string;
  fullWidth: number;
  fullHeight: number;
  fullType: string;
  fullBytes?: number;
  previewUrl: string;
  previewWidth: number;
  previewHeight: number;
  previewType?: string;
}

export interface WallpaperSocialImage {
  url: string;
  width: number;
  height: number;
  type: string;
  usedFallback: boolean;
}

/**
 * Unifies og:image / twitter:image on the canonical full-resolution wallpaper URL,
 * falling back to preview.webp only when the file exceeds the 4.5 MB social cap.
 */
export function resolveWallpaperSocialImage(
  input: WallpaperSocialImageInput,
  maxBytes = OG_IMAGE_MAX_BYTES,
): WallpaperSocialImage {
  const exceedsLimit = typeof input.fullBytes === 'number' && input.fullBytes > maxBytes;
  if (exceedsLimit || !input.fullUrl) {
    return {
      url: input.previewUrl,
      width: input.previewWidth,
      height: input.previewHeight,
      type: input.previewType ?? 'image/webp',
      usedFallback: true,
    };
  }
  return {
    url: input.fullUrl,
    width: input.fullWidth,
    height: input.fullHeight,
    type: input.fullType,
    usedFallback: false,
  };
}
