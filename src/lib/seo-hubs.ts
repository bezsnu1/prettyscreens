// Programmatic SEO Matrix, Flagship Device Hubs, Category/Color CTR copy, and Top 25 Tag Overrides.
// Pure module (no astro:content or ?raw imports) so both Astro pages and node --test share one source of truth.
import { isAmoledWallpaper, isMotivationItem, isTrue4kWallpaper } from './wallpaper-predicates.mjs';
import { STEAM_DECK_TAG, steamDeckPriority } from './steam-deck.ts';

export interface WallpaperLike {
  id: string;
  data: {
    title: string;
    description?: string;
    category: string;
    tags: string[];
    color: string;
    family?: string;
    width: number;
    height: number;
    orientation: string;
    thumb: string;
    preview: string;
  };
}

export interface HubFaqEntry {
  q: string;
  a: string;
}

export interface HubLink {
  href: string;
  label: string;
}

export interface MatrixHubDef {
  slug: string;
  kind: 'topic' | 'color';
  shortLabel: string;
  h1: string;
  seoTitle: string;
  /** Function or static string returning a 120–160 char meta description. */
  seoDescription: (count: number) => string;
  intro: string;
  tipsHeading: string;
  tipsLead: string;
  relatedLinks: HubLink[];
  faqs: HubFaqEntry[];
  /** Custom match predicate applied on top of format gate (true 4K or portrait) and non-motivation isolation. */
  match: (wp: WallpaperLike) => boolean;
  /** Optional custom format gate (used by /4k/green/ to preserve its exact 3840w landscape pool 1:1). */
  allowWide4k?: boolean;
}

export type DeviceGroup = 'phones-tablets' | 'laptops' | 'handhelds' | 'monitors-tv';

export interface DeviceHubDef {
  slug: string;
  group: DeviceGroup;
  name: string;
  resolutionBadge: string;
  countSuffix: string;
  parentBreadcrumb: HubLink;
  h1: string;
  seoTitle: string;
  seoDescription: (count: number) => string;
  intro: string;
  tipsHeading: string;
  tipsLead: string;
  relatedLinks: HubLink[];
  faqs: HubFaqEntry[];
  match: (wp: WallpaperLike) => boolean;
  priority?: (wp: WallpaperLike) => number;
  /** Use the top wallpaper by `priority` as the card picture on /devices/, not an automatic pick. */
  coverFirst?: boolean;
}

export interface StaticDeviceSummary {
  slug: string;
  group: DeviceGroup;
  name: string;
  resolutionBadge: string;
  summary: string;
  guideHref: string;
  match: (wp: WallpaperLike) => boolean;
}

export interface TagSeoOverride {
  title: string;
  description: (count: number, count4k: number) => string;
  collections?: HubLink[];
}

export const MIN_HUB_WALLPAPERS = 12;

export const HOME_SEO = {
  title: 'Free 4K, Phone & AMOLED Wallpapers',
  description:
    'Download free true 4K (3840×2160), pure-black AMOLED, phone, and 32:9 dual-monitor wallpapers. Checked at 100% zoom, zero watermarks, no sign-up.',
} as const;

// ---- Shared matching helpers (no external dependencies) -----------------------------------

function hexLuma(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return 128;
  const n = parseInt(m[1], 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
}

export function inferColorFamily(hex: string): string {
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

export function getWallpaperFamily(wp: WallpaperLike): string {
  return (wp.data.family || inferColorFamily(wp.data.color)).toLowerCase();
}

function haystack(wp: WallpaperLike): string {
  return `${wp.id} ${wp.data.title} ${wp.data.category} ${(wp.data.tags || []).join(' ')}`
    .toLowerCase()
    .replace(/-/g, ' ');
}

function hasAnyWord(wp: WallpaperLike, words: string[]): boolean {
  const hay = haystack(wp);
  return words.some((w) => new RegExp(`\\b${w.replace(/-/g, ' ')}s?\\b`).test(hay));
}

function hasAnyTag(wp: WallpaperLike, tags: string[]): boolean {
  const set = new Set((wp.data.tags || []).map((t) => t.toLowerCase()));
  return tags.some((t) => set.has(t));
}

const GREEN_4K_RE = /\b(green|emerald|sage|moss|forest|pine|matcha|fern|jade|cedar)\b/;
const NEON_RE = /\bneon\b/;

// Shared topic predicates
const matchNature = (w: WallpaperLike) => w.data.category === 'nature';
const matchMinimal = (w: WallpaperLike) => w.data.category === 'minimal' || hasAnyWord(w, ['minimal', 'minimalist']);
const matchDark = (w: WallpaperLike) => w.data.category === 'dark' || hasAnyWord(w, ['dark', 'obsidian', 'midnight']);
const matchNight = (w: WallpaperLike) =>
  hasAnyWord(w, ['night', 'midnight', 'nocturnal', 'twilight', 'dusk', 'lantern', 'moonlit']);
const matchAesthetic = (w: WallpaperLike) =>
  hasAnyWord(w, ['aesthetic', 'wabi-sabi', 'plaster', 'linen', 'ceramic', 'matcha', 'travertine', 'cozy']);
const matchMountains = (w: WallpaperLike) =>
  hasAnyWord(w, ['mountain', 'alpine', 'peak', 'dolomites', 'ridge', 'summit', 'fjord']);
const matchRain = (w: WallpaperLike) => hasAnyWord(w, ['rain', 'rainy', 'raindrop', 'wet', 'puddle', 'drizzle']);
const matchArchitecture = (w: WallpaperLike) =>
  w.data.category === 'architecture' ||
  hasAnyWord(w, ['architecture', 'brutalist', 'concrete', 'travertine', 'arch', 'colonnade', 'staircase']);
const matchForest = (w: WallpaperLike) =>
  hasAnyWord(w, ['forest', 'pine', 'cedar', 'moss', 'woods', 'redwood', 'bamboo', 'fern']);
const matchAbstract = (w: WallpaperLike) =>
  w.data.category === 'abstract' ||
  hasAnyWord(w, ['abstract', 'gradient', 'fluid', 'glass', 'prism', 'chrome', 'ribbon']);
const matchSpace = (w: WallpaperLike) =>
  w.data.category === 'space' ||
  hasAnyWord(w, ['space', 'nebula', 'planet', 'saturn', 'jupiter', 'moon', 'lunar', 'orbit', 'cosmos', 'eclipse', 'galaxy', 'starfield']);
const matchCars = (w: WallpaperLike) =>
  hasAnyWord(w, ['car', 'coupe', 'fastback', 'roadster', 'gt', 'jdm', 'porsche', 'headlight', 'taillight', 'supercar', 'grand-tourer']);
const matchCozy = (w: WallpaperLike) =>
  hasAnyWord(w, ['cozy', 'warm', 'cafe', 'kissaten', 'library', 'fireplace', 'hearth', 'tea', 'coffee', 'mug', 'window-seat', 'reading']);
const matchGaming = (w: WallpaperLike) =>
  hasAnyTag(w, ['gaming', 'cyberpunk', 'oled-gaming', 'sci-fi', 'scifi', 'synthwave', 'neon']);

// Shared color predicates
const matchColorBlack = (w: WallpaperLike) => getWallpaperFamily(w) === 'black' || hasAnyTag(w, ['black', 'amoled', 'true-black', 'obsidian']);
const matchColorBlue = (w: WallpaperLike) => getWallpaperFamily(w) === 'blue' || hasAnyTag(w, ['blue', 'cobalt', 'navy', 'indigo', 'ocean']);
const matchColorWhite = (w: WallpaperLike) => getWallpaperFamily(w) === 'white' || hasAnyTag(w, ['white', 'ivory', 'linen', 'porcelain', 'snow']);
const matchColorPink = (w: WallpaperLike) =>
  getWallpaperFamily(w) === 'pink' || hasAnyTag(w, ['pink', 'rose', 'magenta', 'fuchsia', 'orchid', 'pastel-pink', 'blush']);
const matchColorPurple = (w: WallpaperLike) =>
  getWallpaperFamily(w) === 'purple' || hasAnyTag(w, ['purple', 'violet', 'amethyst', 'lavender', 'plum', 'lilac']);
const matchColorRed = (w: WallpaperLike) =>
  getWallpaperFamily(w) === 'red' || hasAnyTag(w, ['red', 'crimson', 'ruby', 'scarlet', 'burgundy', 'carmine']);
const matchColorGreenPhone = (w: WallpaperLike) =>
  getWallpaperFamily(w) === 'green' || hasAnyTag(w, ['green', 'emerald', 'sage', 'sage-green', 'moss', 'matcha', 'jade', 'forest']);

// ---- 1A. Matryca /4k/[slug]/ --------------------------------------------------------------

export const FOURK_HUBS: MatrixHubDef[] = [
  // Preserves /4k/green/ 1:1 (exact URL, predicate, title, description & intro)
  {
    slug: 'green',
    kind: 'color',
    shortLabel: 'Green 4K',
    h1: 'Green 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Green 4K Desktop Wallpapers (3840×2160) – Forest & Sage',
    seoDescription: () =>
      'Free true 4K (3840×2160) green desktop wallpapers: misty pine forests, emerald moss gardens, and calm sage tones. Checked at 100% zoom, no sign-up.',
    intro:
      'Muted forest greens, misty cedar valleys, Japanese moss gardens, and calm sage tones ease visual fatigue across long workdays on wide monitors. Every background on this page is a true widescreen 4K (3840×2160) or ultrawide image checked at 100% zoom, selected for natural color depth rather than oversaturated neon foliage, with calm shadow or atmospheric mist along the left edge so desktop icons stay clear.',
    tipsHeading: 'More green and 4K desktop collections',
    tipsLead:
      'Pair your widescreen monitor with matching portrait picks, botanical aesthetic sets, or icon-readability tuning tips.',
    relatedLinks: [
      { href: '/color/green/', label: 'All Green Wallpapers' },
      { href: '/phone/green/', label: 'Green Phone Wallpapers' },
      { href: '/collections/sage-green-botanical-aesthetic/', label: 'Sage Green & Botanical' },
      { href: '/guides/wallpaper-for-desktop-icons/', label: 'Desktop Icon Readability Guide' },
    ],
    faqs: [
      {
        q: 'Why do muted green 4K wallpapers reduce eye strain on large monitors?',
        a: 'Natural sage, pine, and moss mid-tones reflect balanced luminance across wide 27-inch to 32-inch panels, avoiding both harsh white glare and heavy contrast spikes around desktop icons.',
      },
      {
        q: 'Are all green desktop wallpapers here true 4K resolution?',
        a: 'Yes. Every widescreen image on this page is at least 3840 pixels wide (16:9 3840×2160 UHD or wider ultrawide panoramas) and inspected at 100% zoom before publishing.',
      },
      {
        q: 'Can I get matching green wallpapers for my phone too?',
        a: 'Yes. Browse our vertical Green Phone Wallpapers hub or check Matching Sets for coordinated 4K desktop and QHD+ mobile pairs shot in the same mood.',
      },
    ],
    allowWide4k: true,
    match: (wp) => {
      const hay = `${wp.id} ${wp.data.title} ${(wp.data.tags || []).join(' ')}`.toLowerCase().replace(/-/g, ' ');
      if (NEON_RE.test(hay)) return false;
      return getWallpaperFamily(wp) === 'green' || GREEN_4K_RE.test(hay);
    },
  },
  {
    slug: 'nature',
    kind: 'topic',
    shortLabel: 'Nature 4K',
    h1: 'Nature 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Nature 4K Wallpapers (3840×2160) – Crisp Landscapes',
    seoDescription: (n) =>
      `Download ${n} free true 4K (3840×2160) nature wallpapers: alpine peaks, misty fjords, cedar forests, and calm oceans. Sharp at 100% zoom, no sign-up.`,
    intro:
      'Wide natural horizons bring calm depth to 27-inch and 32-inch UHD displays without competing against open windows or taskbar icons. This true 4K nature hub gathers misty alpine lakes, Nordic pine ridges, volcanic coastlines, and quiet dawn skies at full 3840×2160 resolution. Each frame is verified at 100% zoom for clean foliage and cloud detail, with natural color grading free from oversaturated HDR glare.',
    tipsHeading: 'Best monitor settings for 4K nature scenes',
    tipsLead:
      'Use Windows Fill or macOS Fill Screen at native 3840×2160 to preserve crisp horizon lines without soft scaling.',
    relatedLinks: [
      { href: '/category/nature/', label: 'All Nature Wallpapers' },
      { href: '/phone/nature/', label: 'Nature Phone Wallpapers' },
      { href: '/collections/nordic-nature/', label: 'Nordic & Wild Nature' },
      { href: '/guides/best-4k-monitor-settings/', label: '4K Monitor Settings Guide' },
    ],
    faqs: [
      {
        q: 'Are these 4K nature wallpapers native 3840×2160 without upscaling blur?',
        a: 'Yes. Every landscape background in this hub measures at least 3840×2160 on both axes and passes a 100% zoom sharpness check before entering the catalog.',
      },
      {
        q: 'Which nature scenes keep desktop icons easiest to read?',
        a: 'Misty lakes, overcast fjords, and dusk mountain ridges with calm sky or water on the left side offer clean contrast behind white desktop icon labels.',
      },
      {
        q: 'Can I download smaller 1440p or 1080p versions from the same page?',
        a: 'Yes. Open any wallpaper to grab the exact 3840×2160 4K master alongside matching 2560×1440 QHD and 1920×1080 Full HD files with one click.',
      },
    ],
    match: matchNature,
  },
  {
    slug: 'minimal',
    kind: 'topic',
    shortLabel: 'Minimal 4K',
    h1: 'Minimalist 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Minimalist 4K Wallpapers – Clean Desktop Backgrounds',
    seoDescription: (n) =>
      `Browse ${n} free minimalist 4K (3840×2160) desktop wallpapers: calm geometry, matte stone, soft light, and clutter-free focus. Zero watermarks, no login.`,
    intro:
      'Uncluttered desktops make everyday work noticeably calmer, especially on high-density 4K and Retina screens where visual noise multiplies quickly. These minimalist 4K wallpapers pair quiet negative space with tactile stone, brushed titanium, sunlit plaster, and soft architectural shadows at full 3840×2160 clarity. Smooth tonal transitions prevent gradient banding on 8-bit and 10-bit displays while keeping toolbars, folders, and widgets easy to scan.',
    tipsHeading: 'Pair minimal 4K backdrops with clean workspaces',
    tipsLead:
      'Explore daylight light-mode sets, calm desktop layouts, or fix banding on high-contrast panels.',
    relatedLinks: [
      { href: '/minimal/', label: 'All Minimal Wallpapers' },
      { href: '/phone/minimal/', label: 'Minimal Phone Wallpapers' },
      { href: '/collections/minimal-work-desktop/', label: 'Minimal Work Desktop' },
      { href: '/guides/color-banding-fix/', label: 'Fix Gradient Banding Guide' },
    ],
    faqs: [
      {
        q: 'Do minimalist 4K wallpapers suffer from color banding on monitors?',
        a: 'Our 4K masters use subtle natural grain and clean tonal depth to minimize banding on both 8-bit and 10-bit monitors. If you still notice stripes, check our Color Banding Fix guide.',
      },
      {
        q: 'Are both dark-mode and light-mode minimal wallpapers included?',
        a: 'Yes. Use the color filter bar above the gallery to isolate pitch-black obsidian scenes for dark mode or warm linen and porcelain backdrops for bright rooms.',
      },
      {
        q: 'Do these 4K minimal backgrounds fit MacBook Retina screens?',
        a: 'Yes, with Fill Screen. A 3840×2160 file scales down on the 14-inch MacBook Pro (3024×1964) and matches external 4K monitors exactly. On the 16-inch MacBook Pro (3456×2234) it is enlarged by about 3%, which is hard to see.',
      },
    ],
    match: matchMinimal,
  },
  {
    slug: 'dark',
    kind: 'topic',
    shortLabel: 'Dark 4K',
    h1: 'Dark 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Dark 4K Wallpapers (3840×2160) – Low-Glare Desktop',
    seoDescription: (n) =>
      `Download ${n} free dark 4K (3840×2160) desktop wallpapers built for OLED monitors and night setups. Rich shadows, sharp textures, no watermarks or login.`,
    intro:
      'Bright desktop backgrounds turn into a glare lamp during evening coding, editing, or gaming sessions. This dark 4K UHD collection gathers low-luminance scenes in true 3840×2160 resolution—charcoal basalt, nocturnal streets, brushed dark metal, moonlit dunes, and deep architectural shadow. Every frame balances deep blacks with fine surface texture so OLED and VA monitors look rich rather than muddy while white folder labels stay crisp.',
    tipsHeading: 'Night comfort and OLED monitor care',
    tipsLead:
      'Combine dark 4K backgrounds with pure-black OLED picks and night-eye comfort practices.',
    relatedLinks: [
      { href: '/dark/', label: 'All Dark Wallpapers' },
      { href: '/phone/dark/', label: 'Dark Phone Wallpapers' },
      { href: '/amoled/', label: 'AMOLED & OLED Hub' },
      { href: '/guides/wallpaper-eye-comfort-night/', label: 'Night Eye Comfort Guide' },
    ],
    faqs: [
      {
        q: 'What is the difference between Dark 4K and pure AMOLED 4K wallpapers?',
        a: 'Dark 4K wallpapers include moody slate, midnight blue, and deep charcoal scenes with low overall brightness, while OLED/AMOLED hubs prioritize large true #000000 black regions.',
      },
      {
        q: 'Are dark 4K wallpapers better for OLED desktop monitors?',
        a: 'Yes. Lower average pixel brightness reduces glare in dim rooms and helps minimize long-term static wear on OLED and QD-OLED gaming monitors.',
      },
      {
        q: 'Can I download these dark wallpapers without signing up?',
        a: 'Yes. Every 3840×2160 master downloads directly in one click with zero watermarks or account gates.',
      },
    ],
    match: matchDark,
  },
  {
    slug: 'night',
    kind: 'topic',
    shortLabel: 'Night 4K',
    h1: 'Night 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Night 4K Wallpapers (3840×2160) – Rain, Stars & Dusk',
    seoDescription: (n) =>
      `Explore ${n} free night 4K (3840×2160) desktop wallpapers: rain-lit streets, moonlit peaks, starfields, and blue-hour horizons. Crisp detail, no sign-up.`,
    intro:
      'After-dark scenes bring cinematic atmosphere to widescreen setups without harsh highlights. Our night 4K hub collects twilight coastlines, wet lantern-lit alleys, nocturnal coastal highways, and moonlit alpine ridges at full 3840×2160 clarity. Restrained specular reflections keep highlights controlled on HDR and OLED panels while generous dark sky and shadow zones preserve clean contrast behind desktop icons and widgets.',
    tipsHeading: 'Explore more nocturnal & dusk collections',
    tipsLead:
      'Jump to rain reflections, cinematic night cars, or matching vertical night wallpapers for your lock screen.',
    relatedLinks: [
      { href: '/phone/night/', label: 'Night Phone Wallpapers' },
      { href: '/collections/moody-rain-night-reflections/', label: 'Moody Rain & Night Reflections' },
      { href: '/collections/cinematic-night-cars-4k/', label: 'Cinematic Night Cars 4K' },
      { href: '/guides/hdr-wallpaper-windows-11-macos/', label: 'HDR Wallpaper Guide' },
    ],
    faqs: [
      {
        q: 'Do night 4K wallpapers look washed out when Windows HDR is enabled?',
        a: 'Standard sRGB wallpapers can appear lifted if your SDR brightness slider in Windows HDR is set too high. Check our HDR Wallpaper guide for quick calibration steps.',
      },
      {
        q: 'Are night city and nature scenes both included in this 4K hub?',
        a: 'Yes. You will find rain-slicked lantern alleys, coastal night cars, starlit mountain passes, and quiet twilight seas—all filtered to full 3840×2160 UHD.',
      },
      {
        q: 'How do I pair a night desktop wallpaper with a matching phone screen?',
        a: 'Visit our Matching Sets page or switch to the Night Phone Wallpapers hub to grab vertical QHD+ frames with matching nocturnal color grading.',
      },
    ],
    match: matchNight,
  },
  {
    slug: 'aesthetic',
    kind: 'topic',
    shortLabel: 'Aesthetic 4K',
    h1: 'Aesthetic 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Aesthetic 4K Wallpapers – Calm Editorial Desktops',
    seoDescription: (n) =>
      `Download ${n} free aesthetic 4K (3840×2160) desktop wallpapers: sunlit plaster, matcha ceramics, fluted glass, and cozy light. Sharp at 100% zoom, no login.`,
    intro:
      'Editorial calm replaces synthetic gloss across this curated 4K aesthetic hub. Expect warm limewash plaster, wabi-sabi stoneware, sunlit oak desks, fluted Murano glass caustics, and soft matcha linen rendered at full 3840×2160 sharpness. Balanced mid-tones pair cleanly with macOS Sonoma widgets, Windows 11 translucent taskbars, and clean browser themes while leaving calm breathing room around every folder and dock icon.',
    tipsHeading: 'Curated aesthetic moods for desktop & phone',
    tipsLead:
      'Discover warm beige neutrals, sage botanicals, or matching clock-safe aesthetic phone backgrounds.',
    relatedLinks: [
      { href: '/phone/aesthetic/', label: 'Aesthetic Phone Wallpapers' },
      { href: '/collections/cozy-aesthetic-desktop/', label: 'Cozy & Editorial Aesthetic' },
      { href: '/collections/warm-neutral-beige-aesthetic/', label: 'Warm Neutral & Beige' },
      { href: '/guides/mac-desktop-widgets-wallpaper/', label: 'Desktop Widgets Guide' },
    ],
    faqs: [
      {
        q: 'What makes a 4K aesthetic wallpaper work well behind desktop widgets?',
        a: 'Soft tonal contrast and open plaster, linen, or sky regions let semi-transparent macOS and Windows widgets remain readable without obscuring the main subject.',
      },
      {
        q: 'Are these aesthetic 4K wallpapers free for personal Mac and PC use?',
        a: 'Yes. Every background downloads at full 3840×2160 resolution with zero watermarks and no sign-up required.',
      },
      {
        q: 'Where can I find matching vertical aesthetic wallpapers for iPhone?',
        a: 'Open our Aesthetic Phone Wallpapers hub for QHD+ vertical scenes framed specifically around the iOS lock-screen clock and Dynamic Island.',
      },
    ],
    match: matchAesthetic,
  },
  {
    slug: 'mountains',
    kind: 'topic',
    shortLabel: 'Mountains 4K',
    h1: 'Mountain 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Mountain 4K Wallpapers (3840×2160) – Alpine & Peaks',
    seoDescription: (n) =>
      `Get ${n} free mountain 4K (3840×2160) desktop wallpapers: Dolomites ridges, misty alpine lakes, snow peaks, and dramatic fjords. No watermarks or sign-up.`,
    intro:
      'Towering granite faces, blue-hour alpine passes, and mist-draped Dolomites ridges give widescreen monitors natural depth and scale. Every mountain background here is true 3840×2160 4K UHD, inspected at 100% zoom so rock striations, conifer silhouettes, and low clouds stay crisp even on 32-inch panels. Expansive upper skies keep your top menu bar and left desktop icon column uncluttered from sunrise to midnight.',
    tipsHeading: 'More alpine & landscape collections',
    tipsLead:
      'Explore winter peaks, Nordic nature scenes, or portrait mountain wallpapers framed for tall phone screens.',
    relatedLinks: [
      { href: '/phone/mountains/', label: 'Mountain Phone Wallpapers' },
      { href: '/collections/nordic-nature/', label: 'Nordic & Wild Nature' },
      { href: '/collections/cozy-winter-desktop/', label: 'Cozy Winter Desktop' },
      { href: '/guides/display-scaling/', label: 'Display Scaling Guide' },
    ],
    faqs: [
      {
        q: 'Why do mountain wallpapers look so sharp on 4K displays?',
        a: 'Fine rock texture, ridgeline contrast, and layered mist take full advantage of 3840×2160 pixel density without turning noisy when viewed from normal desk distance.',
      },
      {
        q: 'Do these mountain 4K backgrounds include both summer and snowy peaks?',
        a: 'Yes. Filter by color above to pick cool snowy blue-hour peaks, golden autumn larch slopes, or dark volcanic ridges.',
      },
      {
        q: 'Can I crop a 4K mountain scene for a 21:9 ultrawide monitor?',
        a: 'Yes. Open any wallpaper and use More sizes or the Wallpaper Maker to export a sharp 3440×1440 crop, or visit our dedicated Ultrawide 34-inch hub.',
      },
    ],
    match: matchMountains,
  },
  {
    slug: 'rain',
    kind: 'topic',
    shortLabel: 'Rain 4K',
    h1: 'Rain & Rainy Window 4K Wallpapers (3840×2160)',
    seoTitle: 'Rain 4K Wallpapers (3840×2160) – Wet Reflections & Cozy',
    seoDescription: (n) =>
      `Download ${n} free rain 4K (3840×2160) wallpapers: rain-streaked windows, wet harbor reflections, and moody night streets. Sharp at 100% zoom, no login.`,
    intro:
      'Wet asphalt reflections, beaded window glass, and rain-drenched coastal concrete deliver quiet, meditative focus for long desk sessions. This true 4K rain hub pairs warm indoor rainy-window study scenes with nocturnal downpours over classic coupes, Kyoto lantern alleys, and misty piers. Every 3840×2160 frame retains crisp droplet speculars and smooth shadow gradients with zero compression artifacts.',
    tipsHeading: 'Cozy rain moods and nocturnal reflections',
    tipsLead:
      'Dive deeper into rainy night streets, dark academia libraries, or vertical rain wallpapers for OLED phones.',
    relatedLinks: [
      { href: '/phone/rain/', label: 'Rain Phone Wallpapers' },
      { href: '/collections/moody-rain-night-reflections/', label: 'Moody Rain & Night Reflections' },
      { href: '/collections/dark-academia-cozy-reading/', label: 'Dark Academia & Cozy Reading' },
      { href: '/guides/wallpaper-for-focus-productivity/', label: 'Focus & Productivity Guide' },
    ],
    faqs: [
      {
        q: 'Are both cozy rainy windows and rainy night city scenes included?',
        a: 'Yes. The hub combines warm café and library rain windows with wet nocturnal harbor streets, forests, and cinematic car reflections in full 3840×2160 4K.',
      },
      {
        q: 'Do rain droplets stay sharp on 27-inch and 32-inch 4K monitors?',
        a: 'Yes. Each image is inspected at 100% zoom so rain streaks, puddle ripples, and window condensation stay crisp rather than soft or smeared.',
      },
      {
        q: 'Are vertical rain wallpapers available for iPhone and Android?',
        a: 'Yes. Visit the Rain Phone Wallpapers hub for portrait QHD+ rainy glass and wet street scenes.',
      },
    ],
    match: matchRain,
  },
  {
    slug: 'architecture',
    kind: 'topic',
    shortLabel: 'Architecture 4K',
    h1: 'Architecture 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Architecture 4K Wallpapers – Brutalist & Minimal Lines',
    seoDescription: (n) =>
      `Browse ${n} free architecture 4K (3840×2160) desktop wallpapers: brutalist concrete, sunlit travertine arches, and clean symmetry. Zero watermarks.`,
    intro:
      'Clean structural geometry naturally organizes a busy desktop. This true 4K architecture hub highlights board-formed brutalist concrete, sunlit Mediterranean plaster arches, limestone colonnades, and modern dark glass pavilions at full 3840×2160 resolution. Strong leading lines and calm matte planes give monitors a gallery-grade backdrop where app windows and file icons align cleanly without visual clutter.',
    tipsHeading: 'Architectural collections & desktop guides',
    tipsLead:
      'Explore dark brutalist studies, light architectural minimalism, or portrait stairwell scenes for phones.',
    relatedLinks: [
      { href: '/category/architecture/', label: 'All Architecture Wallpapers' },
      { href: '/phone/architecture/', label: 'Architecture Phone Wallpapers' },
      { href: '/collections/architectural-light-brutalism/', label: 'Architectural Light & Brutalism' },
      { href: '/collections/brutalist-dark-architecture-4k/', label: 'Brutalist Dark Architecture 4K' },
    ],
    faqs: [
      {
        q: 'Why do architectural 4K wallpapers suit productivity monitors?',
        a: 'Repeating arches, matte stone planes, and clean geometric shadows create structured negative space that keeps icons and split-screen windows easy to scan.',
      },
      {
        q: 'Does this hub include both dark brutalist and sunlit minimal buildings?',
        a: 'Yes. Use the color filter chips to switch between charcoal concrete night studies and warm travertine or white gallery interiors.',
      },
      {
        q: 'Are straight architectural edges free of aliasing at 4K?',
        a: 'Yes. Every 3840×2160 file is verified at 100% zoom for crisp edges and clean tonal falloff.',
      },
    ],
    match: matchArchitecture,
  },
  {
    slug: 'forest',
    kind: 'topic',
    shortLabel: 'Forest 4K',
    h1: 'Forest 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Forest 4K Wallpapers (3840×2160) – Pine, Moss & Mist',
    seoDescription: (n) =>
      `Download ${n} free forest 4K (3840×2160) desktop wallpapers: misty pine valleys, Pacific cedar woods, bamboo shadows, and moss gardens. No login.`,
    intro:
      'Layered forest fog, towering evergreens, and sunlit bamboo canopies turn wide monitors into a restful window outdoors. Each 3840×2160 forest scene here is checked at 100% zoom so needles, moss textures, and drifting valley mist remain finely resolved instead of turning into mushy foliage blur. Natural desaturated greens keep desktop icons legible across bright mornings and dim evening work blocks.',
    tipsHeading: 'Related forest & green desktop hubs',
    tipsLead:
      'Pair misty woodland 4K scenes with our Green 4K desktop hub, Calm Nature collection, or portrait forest lock screens.',
    relatedLinks: [
      { href: '/4k/green/', label: 'Green 4K Desktop' },
      { href: '/phone/forest/', label: 'Forest Phone Wallpapers' },
      { href: '/collections/calm-nature-for-focus/', label: 'Calm Nature for Focus' },
      { href: '/guides/wallpaper-for-desktop-icons/', label: 'Desktop Icon Readability' },
    ],
    faqs: [
      {
        q: 'Why do many online forest wallpapers look blurry on 4K monitors?',
        a: 'Dense tree foliage breaks heavy JPEG compression and soft AI upscalers. Every 4K forest wallpaper here is checked at 100% zoom to ensure crisp leaf and bark texture.',
      },
      {
        q: 'Are misty dark forests good for dark-mode setups?',
        a: 'Yes. Overcast cedar and pine scenes with low-glare shadows pair naturally with dark taskbars and code editors.',
      },
      {
        q: 'Can I get matching forest wallpapers for my smartphone?',
        a: 'Yes. Browse our Forest Phone Wallpapers hub for tall vertical woodland frames sized for iPhone and Android.',
      },
    ],
    match: matchForest,
  },
  {
    slug: 'abstract',
    kind: 'topic',
    shortLabel: 'Abstract 4K',
    h1: 'Abstract 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Abstract 4K Wallpapers (3840×2160) – Glass & Chrome',
    seoDescription: (n) =>
      `Download ${n} free abstract 4K (3840×2160) desktop wallpapers: fluted Murano glass, liquid chrome, brushed titanium, and calm sculptural curves. No login.`,
    intro:
      'Sculptural surfaces and optical light play give modern displays a signature flagship aesthetic without loud visual chaos. This true 4K abstract hub features ribbed Murano glass caustics, liquid chrome arcs, anodized titanium folds, and tactile paper reliefs at full 3840×2160 precision. Smooth transitions and deep specular contrast look especially crisp on OLED, Mini-LED, and Apple Liquid Retina XDR panels.',
    tipsHeading: 'More sculptural glass & tactile textures',
    tipsLead:
      'Explore Liquid Chrome & Glass, Tactile Craft collections, or portrait abstract lock screens.',
    relatedLinks: [
      { href: '/category/abstract/', label: 'All Abstract Wallpapers' },
      { href: '/phone/abstract/', label: 'Abstract Phone Wallpapers' },
      { href: '/collections/liquid-chrome-glass-textures/', label: 'Liquid Chrome & Glass' },
      { href: '/collections/tactile-craft-glass-paper/', label: 'Tactile Craft, Glass & Paper' },
    ],
    faqs: [
      {
        q: 'Do abstract 4K glass and metal wallpapers work well on Retina displays?',
        a: 'Yes. Fine optical reflections, brushed metal grain, and clean glass ridges showcase high-DPI sharpness on MacBook Pro XDR, Studio Display, and 4K OLED screens.',
      },
      {
        q: 'Are these abstract backgrounds noisy or icon-safe?',
        a: 'Every frame is curated for balanced negative space so desktop shortcuts, docks, and menu bars remain clear.',
      },
      {
        q: 'Can I recolor or crop an abstract wallpaper for another aspect ratio?',
        a: 'Yes. Open any wallpaper and choose More sizes or launch the free in-browser Wallpaper Maker for exact screen dimensions.',
      },
    ],
    match: matchAbstract,
  },
  {
    slug: 'space',
    kind: 'topic',
    shortLabel: 'Space 4K',
    h1: 'Space & Cosmos 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Space 4K Wallpapers (3840×2160) – Planets & Cosmos',
    seoDescription: (n) =>
      `Download ${n} free space 4K (3840×2160) desktop wallpapers: orbital Earth horizons, Saturn rings, eclipses, and deep nebulae for OLED monitors. No login.`,
    intro:
      'Deep-space darkness and razor-sharp planetary horizons are made for 4K UHD and OLED screens. Our space 4K hub collects orbital sunrises, ringed gas giants, lunar eclipses, and emission nebulae rendered at native 3840×2160 resolution. Expansive void black lets OLED pixels stay off while luminous planetary arcs anchor the composition away from your left-side desktop icon zone.',
    tipsHeading: 'Cosmic setups & OLED monitor care',
    tipsLead:
      'Browse the full Deep Space collection, pure-black AMOLED picks, or vertical cosmic lock screens.',
    relatedLinks: [
      { href: '/category/space/', label: 'All Space Wallpapers' },
      { href: '/phone/space/', label: 'Space Phone Wallpapers' },
      { href: '/collections/deep-space-cosmos/', label: 'Deep Space & Cosmos' },
      { href: '/guides/oled-burn-in/', label: 'OLED Burn-In Protection Guide' },
    ],
    faqs: [
      {
        q: 'Are space 4K wallpapers ideal for OLED and QD-OLED monitors?',
        a: 'Yes. Deep cosmic black surrounds luminous planets and nebulae, delivering dramatic contrast while keeping average screen brightness low.',
      },
      {
        q: 'Do starfields stay sharp without compression artifacts at 4K?',
        a: 'Yes. Every 3840×2160 space master is checked at 100% zoom so stars, dust pillars, and planetary rings stay crisp.',
      },
      {
        q: 'Are there vertical space wallpapers for iPhone and Android?',
        a: 'Yes. Switch to our Space Phone Wallpapers hub for portrait lunar eclipses, Saturn rings, and orbital earthrise backgrounds.',
      },
    ],
    match: matchSpace,
  },
  {
    slug: 'cars',
    kind: 'topic',
    shortLabel: 'Cars 4K',
    h1: 'Car & Automotive 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Car 4K Wallpapers (3840×2160) – Rainy Night Coupes',
    seoDescription: (n) =>
      `Download ${n} free car 4K (3840×2160) desktop wallpapers: 80s & 90s coupes, wet concrete garages, misty harbor quays, and night headlights. No sign-up.`,
    intro:
      'A quiet, cinematic 35mm look replaces loud neon car art across this 4K car wallpaper hub. Discover 1980s and 1990s grand tourers, louvered fastbacks, and classic European coupes parked in rainy brutalist garages, misty harbor piers, and dusk mountain switchbacks at native 3840×2160 resolution. Deep wet-asphalt shadows keep desktop icons crisp while subtle headlight halation brings OLED monitors to life.',
    tipsHeading: 'Explore more automotive & panoramic frames',
    tipsLead:
      'See the full Cinematic Night Cars collection (including 21:9 ultrawide shots) or check 4K display calibration.',
    relatedLinks: [
      { href: '/collections/cinematic-night-cars-4k/', label: 'Cinematic Night Cars 4K' },
      { href: '/devices/ultrawide-34-inch/', label: '34-inch Ultrawide Hub' },
      { href: '/4k/rain/', label: 'Rain 4K Wallpapers' },
      { href: '/guides/best-4k-monitor-settings/', label: '4K Monitor Settings' },
    ],
    faqs: [
      {
        q: 'What style of car wallpapers are included in this 4K hub?',
        a: 'We focus on atmospheric night scenes: classic 80s and 90s grand tourers, fastbacks, and coupes in rain, fog, harbors, and concrete garages, without flashy text overlays or watermarks.',
      },
      {
        q: 'Are ultrawide 21:9 car wallpapers also available?',
        a: 'Yes. Visit the Cinematic Night Cars 4K collection or the 34-inch Ultrawide hub for native 3840×1600 wide automotive compositions.',
      },
      {
        q: 'Are all 4K car downloads free for personal desktop use?',
        a: 'Yes. Every 3840×2160 file downloads immediately with no account required.',
      },
    ],
    match: matchCars,
  },
  {
    slug: 'cozy',
    kind: 'topic',
    shortLabel: 'Cozy 4K',
    h1: 'Cozy 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Cozy 4K Wallpapers (3840×2160) – Warm Lamps & Rain',
    seoDescription: (n) =>
      `Download ${n} free cozy 4K (3840×2160) desktop wallpapers: rainy Kyoto cafes, warm reading lamps, linen books, and hearth light. Zero watermarks, no login.`,
    intro:
      'Warm tungsten glow, steaming ceramic tea bowls, and rain-streaked wood windows make long study or writing sessions feel grounded. Every cozy 4K wallpaper here delivers native 3840×2160 texture across Kyoto kissaten counters, green-lamp libraries, frosted winter windowsills, and sunlit oak interiors. Balanced amber and walnut shadows keep eye fatigue low without washing out desktop folders or dock icons.',
    tipsHeading: 'More cozy study & seasonal moods',
    tipsLead:
      'Browse Dark Academia libraries, Cozy Winter desktops, or vertical cozy backgrounds for your phone.',
    relatedLinks: [
      { href: '/phone/cozy/', label: 'Cozy Phone Wallpapers' },
      { href: '/collections/cozy-aesthetic-desktop/', label: 'Cozy & Editorial Aesthetic' },
      { href: '/collections/dark-academia-cozy-reading/', label: 'Dark Academia & Cozy Reading' },
      { href: '/collections/cozy-winter-desktop/', label: 'Cozy Winter Desktop' },
    ],
    faqs: [
      {
        q: 'Do warm cozy 4K wallpapers work with both light and dark OS themes?',
        a: 'Yes. Muted amber, cedar, and linen tones complement dark-mode editors at night while staying inviting next to light-mode windows during the day.',
      },
      {
        q: 'Are these cozy backgrounds sharp enough for 27-inch and 32-inch 4K screens?',
        a: 'Yes. Every image on this page measures at least 3840×2160 and passes 100% zoom inspection for fine paper, wood, and rain-glass texture.',
      },
      {
        q: 'Where can I find vertical cozy wallpapers for my phone lock screen?',
        a: 'Visit our Cozy Phone Wallpapers hub for portrait QHD+ rainy nooks, café tables, and warm candlelit interiors.',
      },
    ],
    match: matchCozy,
  },
  {
    slug: 'oled',
    kind: 'topic',
    shortLabel: 'OLED 4K',
    h1: 'OLED & AMOLED 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'OLED 4K Wallpapers (3840×2160) – Pure Black Monitors',
    seoDescription: (n) =>
      `Download ${n} free OLED & AMOLED 4K (3840×2160) desktop wallpapers with true #000000 blacks and crisp luminous highlights. Zero watermarks, no sign-up.`,
    intro:
      'Self-emissive OLED and QD-OLED monitors shine brightest when true black surrounds a single sharp focal subject. This OLED 4K hub collects true 3840×2160 pitch-black compositions—anodized carbon macros, lunar eclipses, brushed titanium ridges, glowing tube amplifiers, and obsidian minimalism. Large dark fields keep average picture luminance low, reduce room glare, and help protect OLED panels during long desktop work or gaming sessions.',
    tipsHeading: 'OLED display care & dark collections',
    tipsLead:
      'Pair your OLED desktop with burn-in prevention habits, OLED Gaming sets, or pure-black phone backgrounds.',
    relatedLinks: [
      { href: '/amoled/', label: 'All AMOLED & OLED' },
      { href: '/phone/amoled/', label: 'AMOLED Phone Wallpapers' },
      { href: '/collections/pure-black-amoled-essentials/', label: 'Pure Black AMOLED Essentials' },
      { href: '/guides/oled-burn-in/', label: 'OLED Burn-In Guide' },
    ],
    faqs: [
      {
        q: 'Do pure-black 4K wallpapers help prevent OLED monitor burn-in?',
        a: 'Yes. Switching off pixels across large black regions lowers average panel brightness and heat, especially when combined with auto-hidden taskbars and periodic wallpaper rotation.',
      },
      {
        q: 'Are these OLED 4K backgrounds true 3840×2160 resolution?',
        a: 'Yes. Every image on this page meets full 3840×2160 4K UHD specifications and is verified at 100% zoom.',
      },
      {
        q: 'Can I get pure-black OLED wallpapers for a 49-inch super ultrawide monitor?',
        a: 'Yes. Visit our Samsung Odyssey G9 49" hub or Dual Monitor 32:9 hub for native 5120×1440 dark OLED panoramas.',
      },
    ],
    match: (wp) => isAmoledWallpaper(wp),
  },
  {
    slug: 'gaming',
    kind: 'topic',
    shortLabel: 'Gaming 4K',
    h1: 'Gaming & OLED Setup 4K Wallpapers (3840×2160)',
    seoTitle: 'Gaming 4K Wallpapers (3840×2160) – Dark OLED Setups',
    seoDescription: (n) =>
      `Download ${n} free 4K (3840×2160) gaming desktop wallpapers built for OLED monitors: anodized carbon, dark mecha craft, and moody nocturnal scenes. No login.`,
    intro:
      'Modern gaming desks deserve sharper craft than generic neon clipart. This 4K gaming hub brings together low-glare OLED desktop scenes—CNC-machined carbon fiber, warm vacuum-tube hi-fi glow, dark Nordic ruins, and nocturnal JDM street frames—at native 3840×2160 clarity. Calm left-hand shadows keep game launchers, Steam shortcuts, and taskbar pins crisp while deep blacks showcase high-refresh OLED contrast.',
    tipsHeading: 'Upgrade your gaming monitor backdrop',
    tipsLead:
      'Check our wider OLED Gaming 4K collection, super-ultrawide Odyssey G9 panoramas, or Steam Deck setup tips.',
    relatedLinks: [
      { href: '/collections/oled-gaming-desktop-4k/', label: 'OLED & Dark Gaming Setups 4K' },
      { href: '/devices/odyssey-g9/', label: 'Odyssey G9 49" Hub' },
      { href: '/devices/ultrawide-34-inch/', label: '34-inch Ultrawide Hub' },
      { href: '/guides/steam-deck/', label: 'Steam Deck Wallpaper Guide' },
      { href: '/guides/xbox-custom-background/', label: 'Custom Xbox Background Guide' },
      { href: '/devices/steam-deck/', label: 'Steam Deck Wallpapers' },
    ],
    faqs: [
      {
        q: 'Why do these 4K gaming wallpapers avoid loud rainbow neon clutter?',
        a: 'Restrained dark palettes with crisp material lighting look cleaner behind launchers, Discord, and overlays, and produce far less eye fatigue during late-night gaming sessions.',
      },
      {
        q: 'Are these gaming wallpapers sized for 4K 144Hz/240Hz OLED monitors?',
        a: 'Yes. Every image is native 3840×2160 16:9 UHD, with 1440p QHD downloads also included on each wallpaper page.',
      },
      {
        q: 'Where can I find 32:9 or 21:9 gaming monitor wallpapers?',
        a: 'Open our 34-inch 21:9 Ultrawide hub or 5120×1440 Dual Monitor & Odyssey G9 hubs for true panoramic gaming backdrops.',
      },
    ],
    match: matchGaming,
  },
  {
    slug: 'black',
    kind: 'color',
    shortLabel: 'Black 4K',
    h1: 'Black 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Black 4K Wallpapers (3840×2160) – Pure Dark Desktop',
    seoDescription: (n) =>
      `Download ${n} free black 4K (3840×2160) desktop wallpapers: pitch-black OLED surfaces, volcanic basalt, and dark minimalism. Zero watermarks, no sign-up.`,
    intro:
      'True black and deep obsidian backgrounds deliver strong icon contrast and calm focus on modern dark-mode computers. Every black 4K wallpaper on this page measures at least 3840×2160 and replaces flat empty fills with subtle physical texture—matte stone, brushed titanium, dark ripples, and crisp rim light—so OLED and Mini-LED screens stay dramatic without harsh room glare.',
    tipsHeading: 'More black & OLED desktop options',
    tipsLead:
      'Explore all Black color picks, pure-black AMOLED phone lock screens, or OLED display care tips.',
    relatedLinks: [
      { href: '/color/black/', label: 'All Black Wallpapers' },
      { href: '/phone/black/', label: 'Black Phone Wallpapers' },
      { href: '/4k/oled/', label: 'OLED 4K Wallpapers' },
      { href: '/guides/oled-burn-in/', label: 'OLED Burn-In Guide' },
    ],
    faqs: [
      {
        q: 'Are black 4K wallpapers completely flat black or textured?',
        a: 'Every black 4K wallpaper pairs large deep-black or near-black negative space with crisp tactile subjects—basalt, carbon, cosmic horizons, or subtle metal reflections—checked at 100% zoom.',
      },
      {
        q: 'Do black desktop wallpapers look crisp on matte IPS monitors as well as OLED?',
        a: 'Yes. Subtle tonal gradients and rim lighting prevent IPS panels from looking flat while preserving deep contrast on OLED and VA displays.',
      },
      {
        q: 'Can I download matching black wallpapers for my phone?',
        a: 'Yes. Visit our Black Phone Wallpapers or AMOLED Phone Wallpapers hubs for vertical QHD+ picks.',
      },
    ],
    match: matchColorBlack,
  },
  {
    slug: 'blue',
    kind: 'color',
    shortLabel: 'Blue 4K',
    h1: 'Blue 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Blue 4K Wallpapers (3840×2160) – Ocean, Dusk & Cobalt',
    seoDescription: (n) =>
      `Browse ${n} free blue 4K (3840×2160) desktop wallpapers: deep ocean horizons, alpine twilight, cobalt glass, and icy glaciers. Checked at 100% zoom.`,
    intro:
      'From midnight indigo fjords to crisp cobalt architectural shadows and sunlit coastal horizons, blue remains one of the most balanced hues for all-day desktop work. Every blue 4K wallpaper in this hub is native 3840×2160 UHD, inspected at 100% zoom so ocean swells, glacier textures, and twilight gradients display smoothly without banding on Windows, macOS, and Linux screens.',
    tipsHeading: 'More blue palettes & matching phone screens',
    tipsLead:
      'See every Blue wallpaper across all sizes, switch to vertical blue phone screens, or fine-tune accent colors.',
    relatedLinks: [
      { href: '/color/blue/', label: 'All Blue Wallpapers' },
      { href: '/phone/blue/', label: 'Blue Phone Wallpapers' },
      { href: '/collections/nordic-minimalist-calm/', label: 'Nordic Minimalist Calm' },
      { href: '/guides/match-accent-color-to-wallpaper/', label: 'Match Accent Color Guide' },
    ],
    faqs: [
      {
        q: 'Which shades of blue are featured in this 4K desktop hub?',
        a: 'You will find twilight navy, alpine glacier blue, calm slate sea, cobalt glass, and atmospheric starry skies—all in true 3840×2160 resolution.',
      },
      {
        q: 'Do blue 4K wallpapers pair well with Windows 11 and macOS accent colors?',
        a: 'Yes. Cool blue palettes sit harmoniously with both default system blues and neutral graphite dark-mode toolbars.',
      },
      {
        q: 'Are vertical blue wallpapers available for iPhone and Android?',
        a: 'Yes. Open our Blue Phone Wallpapers hub for clock-safe portrait QHD+ backgrounds.',
      },
    ],
    match: matchColorBlue,
  },
  {
    slug: 'pink',
    kind: 'color',
    shortLabel: 'Pink 4K',
    h1: 'Pink & Rose 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Pink 4K Wallpapers (3840×2160) – Rose, Blush & Glass',
    seoDescription: (n) =>
      `Download ${n} free pink 4K (3840×2160) desktop wallpapers: blush travertine, Murano rose glass, camellia macros, and pastel dusk skies. No sign-up.`,
    intro:
      'Refined blush plaster, blown Venetian rose glass, rainy camellia petals, and soft sakura dawn horizons bring warmth to 4K monitors without artificial bubblegum saturation. Every pink 4K wallpaper here measures at least 3840×2160 and passes 100% zoom sharpness checks, giving MacBook, Studio Display, and Windows desktops crisp botanical and architectural detail with clean contrast for icons.',
    tipsHeading: 'More pink, rose & aesthetic collections',
    tipsLead:
      'Explore all Pink color picks, portrait pink phone lock screens, or liquid chrome and glass textures.',
    relatedLinks: [
      { href: '/color/pink/', label: 'All Pink Wallpapers' },
      { href: '/phone/pink/', label: 'Pink Phone Wallpapers' },
      { href: '/collections/liquid-chrome-glass-textures/', label: 'Liquid Chrome & Glass' },
      { href: '/collections/cozy-aesthetic-desktop/', label: 'Cozy & Editorial Aesthetic' },
    ],
    faqs: [
      {
        q: 'Are both soft pastel pink and deep magenta 4K wallpapers included?',
        a: 'Yes. The gallery spans airy blush travertine and dusty rose plaster alongside rich orchid and dark-mode fuchsia Murano glass.',
      },
      {
        q: 'Do pink 4K wallpapers stay readable behind white desktop icons?',
        a: 'Dark rose, dusk magenta, and shaded blush compositions keep white labels legible, while pale pastel pieces pair cleanly with macOS light mode.',
      },
      {
        q: 'Can I match a pink desktop with a vertical pink phone wallpaper?',
        a: 'Yes. Visit our Pink Phone Wallpapers hub or Matching Sets for coordinated desktop and mobile pairs.',
      },
    ],
    match: matchColorPink,
  },
  {
    slug: 'purple',
    kind: 'color',
    shortLabel: 'Purple 4K',
    h1: 'Purple & Violet 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Purple 4K Wallpapers (3840×2160) – Amethyst & Dusk',
    seoDescription: (n) =>
      `Download ${n} free purple 4K (3840×2160) desktop wallpapers: amethyst crystal, kiln-cast violet glass, and twilight skies. Sharp at 100% zoom, no login.`,
    intro:
      'Deep amethyst mineral slabs, fluted violet Murano prisms, and twilight mountain horizons lend rich atmospheric color to widescreen OLED and IPS displays. Each purple 4K wallpaper is native 3840×2160 UHD, curated for natural optical depth rather than oversaturated neon gradients. Low-glare plum and indigo shadows keep left-hand desktop shortcuts crisp all evening.',
    tipsHeading: 'Explore purple phone & glass hubs',
    tipsLead:
      'Jump to all Purple color wallpapers, vertical purple phone screens, or our Liquid Chrome & Glass collection.',
    relatedLinks: [
      { href: '/color/purple/', label: 'All Purple Wallpapers' },
      { href: '/phone/purple/', label: 'Purple Phone Wallpapers' },
      { href: '/collections/liquid-chrome-glass-textures/', label: 'Liquid Chrome & Glass' },
      { href: '/guides/best-4k-monitor-settings/', label: '4K Monitor Settings' },
    ],
    faqs: [
      {
        q: 'Do deep purple 4K wallpapers look great on OLED monitors?',
        a: 'Yes. Amethyst, plum, and deep twilight violet highlights pop cleanly against dark shadows on OLED and QD-OLED panels without eye strain.',
      },
      {
        q: 'Are all purple desktop wallpapers here full 3840×2160 resolution?',
        a: 'Yes. Every background meets true 4K 3840×2160 standards and is checked at 100% zoom.',
      },
      {
        q: 'Can I find matching purple wallpapers for iPhone and Android?',
        a: 'Yes. Check our Purple Phone Wallpapers hub and Matching Sets for coordinated amethyst and violet pairs.',
      },
    ],
    match: matchColorPurple,
  },
  {
    slug: 'white',
    kind: 'color',
    shortLabel: 'White 4K',
    h1: 'White & Light Minimal 4K Wallpapers (3840×2160)',
    seoTitle: 'White 4K Wallpapers (3840×2160) – Airy Light Mode',
    seoDescription: (n) =>
      `Browse ${n} free white 4K (3840×2160) desktop wallpapers: porcelain architecture, snow minimalism, warm linen, and daylight calm. Zero watermarks.`,
    intro:
      'Daylight workspaces feel open and serene when paired with refined ivory, alabaster, snow, and pale limestone textures instead of harsh pure-white glare. Every white 4K wallpaper in this hub measures at least 3840×2160, pairing soft architectural shadows and crisp snow grain with clean breathing room for light-mode macOS and Windows 11 interfaces.',
    tipsHeading: 'More daylight & light-mode collections',
    tipsLead:
      'Browse Clean Workspace Light, switch between Light and Dark mode automatically, or grab white phone screens.',
    relatedLinks: [
      { href: '/color/white/', label: 'All White Wallpapers' },
      { href: '/phone/white/', label: 'White Phone Wallpapers' },
      { href: '/collections/clean-workspace-light/', label: 'Clean Workspace Light' },
      { href: '/guides/light-and-dark-mode-wallpapers/', label: 'Light & Dark Mode Guide' },
    ],
    faqs: [
      {
        q: 'Do white 4K wallpapers cause glare on bright monitors?',
        a: 'Our light-mode selection favors warm linen, soft alabaster, and shaded snow tones rather than blinding #FFFFFF flat screens, keeping daytime readability comfortable.',
      },
      {
        q: 'Can macOS or Windows switch automatically between white and dark 4K wallpapers?',
        a: 'Yes. Follow our Light and Dark Mode Wallpapers guide to pair a daylight white scene with a dark evening wallpaper.',
      },
      {
        q: 'Are vertical white minimal wallpapers available for phones?',
        a: 'Yes. Visit the White Phone Wallpapers hub for clean portrait QHD+ lock screens.',
      },
    ],
    match: matchColorWhite,
  },
  {
    slug: 'red',
    kind: 'color',
    shortLabel: 'Red 4K',
    h1: 'Red & Crimson 4K Desktop Wallpapers (3840×2160)',
    seoTitle: 'Red 4K Wallpapers (3840×2160) – Ruby, Crimson & Dark',
    seoDescription: (n) =>
      `Download ${n} free red 4K (3840×2160) desktop wallpapers: molten ruby glass, classic red coupes, crimson maple leaves, and dramatic contrast. No login.`,
    intro:
      'Deep ruby cast glass, rain-soaked oxblood coupes, autumn Japanese maples, and volcanic ember horizons bring bold editorial energy to wide 4K monitors without fatiguing neon reds. Every red 4K wallpaper here is true 3840×2160 UHD inspected at 100% zoom, pairing rich crimson focal points with balanced dark or neutral shadows so icons and menus stay clear.',
    tipsHeading: 'Explore red phone & color hubs',
    tipsLead:
      'Browse all Red color wallpapers, vertical red lock screens, or cinematic night car 4K frames.',
    relatedLinks: [
      { href: '/color/red/', label: 'All Red Wallpapers' },
      { href: '/phone/red/', label: 'Red Phone Wallpapers' },
      { href: '/4k/cars/', label: 'Car 4K Wallpapers' },
      { href: '/collections/liquid-chrome-glass-textures/', label: 'Liquid Chrome & Glass' },
    ],
    faqs: [
      {
        q: 'Why do muted crimson and ruby 4K wallpapers look cleaner than bright red?',
        a: 'Oversaturated pure red clips easily on wide-gamut monitors and fatigues the eyes, while deep ruby, oxblood, and terracotta maintain rich texture and clear icon contrast.',
      },
      {
        q: 'Are all red wallpapers on this page native 3840×2160?',
        a: 'Yes. Every landscape frame here is true 4K UHD (3840×2160+) with zero watermarks.',
      },
      {
        q: 'Can I get matching vertical red wallpapers for my phone?',
        a: 'Yes. Open our Red Phone Wallpapers hub for portrait QHD+ crimson and burgundy backgrounds.',
      },
    ],
    match: matchColorRed,
  },
];

// ---- 1B. Matryca /phone/[slug]/ -----------------------------------------------------------

export const PHONE_HUBS: MatrixHubDef[] = [
  {
    slug: 'nature',
    kind: 'topic',
    shortLabel: 'Nature Phone',
    h1: 'Nature Phone Wallpapers (QHD+ Lock Screen)',
    seoTitle: 'Nature Phone Wallpapers – Clock-Safe QHD+ Vertical',
    seoDescription: (n) =>
      `Download ${n} free vertical nature phone wallpapers in crisp QHD+: misty mountains, pine forests, coastal dawn, and calm skies for iPhone & Android.`,
    intro:
      'Tall smartphone displays showcase vertical landscapes at their best when open sky or soft mist fills the upper third behind the lock-screen clock. This portrait nature hub collects misty alpine peaks, cedar forests, coastal waves, and wild botanical macros sized natively for iPhone Super Retina and Android QHD+ panels. Every image is inspected at 100% zoom with zero watermarks or sign-up.',
    tipsHeading: 'Sharp vertical nature setups for iOS & Android',
    tipsLead:
      'Learn how to prevent unwanted iOS zoom cropping or enable Depth Effect behind mountain and tree silhouettes.',
    relatedLinks: [
      { href: '/4k/nature/', label: 'Nature 4K Desktop' },
      { href: '/guides/iphone-depth-effect/', label: 'iPhone Depth Effect Guide' },
      { href: '/guides/wallpaper-zoomed-or-cropped/', label: 'Fix Zoomed Wallpaper' },
      { href: '/devices/iphone-pro-max/', label: 'iPhone 16 & 17 Pro Max' },
    ],
    faqs: [
      {
        q: 'Are these vertical nature wallpapers sized for iPhone Pro Max and Galaxy Ultra?',
        a: 'Yes. Portrait files are supplied in native QHD+ (1440×3120 / 1290×2796+) so they stay razor-sharp on tall 19.5:9 and 20:9 displays without soft stretching.',
      },
      {
        q: 'Do nature phone wallpapers leave room for the lock-screen clock?',
        a: 'Yes. Every vertical composition prioritizes open sky, water, or quiet atmospheric tones in the top third so clock digits and widgets remain clear.',
      },
      {
        q: 'Can I preview Lock Screen and Home Screen icons before downloading?',
        a: 'Yes. Open any wallpaper page to toggle live Lock Screen and Home Screen icon overlays before saving the file.',
      },
    ],
    match: matchNature,
  },
  {
    slug: 'minimal',
    kind: 'topic',
    shortLabel: 'Minimal Phone',
    h1: 'Minimalist Phone Wallpapers (QHD+ Lock Screen)',
    seoTitle: 'Minimalist Phone Wallpapers – Clean QHD+ Lock Screens',
    seoDescription: (n) =>
      `Browse ${n} free minimalist phone wallpapers in QHD+ for iPhone and Android: calm geometry, ceramic curves, and clutter-free app grids. Zero watermarks.`,
    intro:
      'Busy lock screens make notifications and app icons harder to scan every time you pick up your phone. Our minimalist phone hub gathers clean vertical plaster arches, matte stone forms, soft gradients, and quiet negative-space studies composed for 19.5:9 and 20:9 smartphones. Crisp QHD+ resolution keeps fine textures smooth across Retina and OLED displays while leaving open breathing room around widgets.',
    tipsHeading: 'Keep your phone home screen calm & organized',
    tipsLead:
      'Dial in icon spacing, pair matching desktop minimalism, or set up separate Focus Lock Screens.',
    relatedLinks: [
      { href: '/4k/minimal/', label: 'Minimal 4K Desktop' },
      { href: '/guides/home-screen-widget-spacing/', label: 'Widget Spacing Guide' },
      { href: '/guides/lock-vs-home-screen/', label: 'Lock vs Home Screen Guide' },
      { href: '/guides/iphone-focus-lock-screens/', label: 'iPhone Focus Lock Screens' },
    ],
    faqs: [
      {
        q: 'Why do minimalist phone wallpapers improve Home Screen usability?',
        a: 'Calm negative space and low visual contrast let app labels, notification badges, and translucent widgets stand out instantly without clutter.',
      },
      {
        q: 'Are both bright light-mode and dark minimalist phone backgrounds available?',
        a: 'Yes. Use the color chips above the grid to filter for airy white linen and sand tones or deep matte black minimalism.',
      },
      {
        q: 'Do these vertical minimal wallpapers work without cropping on tall screens?',
        a: 'Yes. Every portrait file matches modern tall phone proportions cleanly, and you can also export an exact custom crop in More sizes.',
      },
    ],
    match: matchMinimal,
  },
  {
    slug: 'dark',
    kind: 'topic',
    shortLabel: 'Dark Phone',
    h1: 'Dark Phone Wallpapers (OLED & Night Lock Screens)',
    seoTitle: 'Dark Phone Wallpapers – Low-Glare QHD+ OLED Screens',
    seoDescription: (n) =>
      `Download ${n} free dark phone wallpapers in QHD+: deep shadows, obsidian textures, and moody night scenes built for low-glare OLED lock screens. No login.`,
    intro:
      'Checking notifications in a dark bedroom is far gentler on the eyes when your wallpaper stays deep and restrained. This dark phone hub gathers vertical obsidian surfaces, shadowed architecture, nocturnal oceans, and low-glare portrait studies tailored for OLED smartphones. Quiet upper-third shadows give white clock digits and lock-screen widgets reliable contrast from dusk until morning.',
    tipsHeading: 'Dark-mode phone tips & battery savings',
    tipsLead:
      'Explore pure-black AMOLED lock screens, Always-On Display tips, or matching dark 4K desktop backgrounds.',
    relatedLinks: [
      { href: '/4k/dark/', label: 'Dark 4K Desktop' },
      { href: '/phone/amoled/', label: 'AMOLED Phone Wallpapers' },
      { href: '/collections/dark-mode-lock-screens/', label: 'Dark Mode Lock Screens' },
      { href: '/guides/always-on-display-wallpaper/', label: 'Always-On Display Guide' },
    ],
    faqs: [
      {
        q: 'Do dark phone wallpapers help save battery on iPhone and Android?',
        a: 'On OLED and AMOLED phones, darker pixels draw significantly less power than bright white backgrounds—especially with Always-On Display turned on.',
      },
      {
        q: 'Will my lock-screen clock stay readable over these dark wallpapers?',
        a: 'Yes. Every vertical frame keeps low-glare shadow across the upper third so light clock typography and notifications pop cleanly.',
      },
      {
        q: 'Are all dark phone wallpapers watermark-free?',
        a: 'Yes. Download full vertical QHD+ files in one click with no sign-up or watermark.',
      },
    ],
    match: matchDark,
  },
  {
    slug: 'aesthetic',
    kind: 'topic',
    shortLabel: 'Aesthetic Phone',
    h1: 'Aesthetic Phone Wallpapers (Clock-Safe QHD+)',
    seoTitle: 'Aesthetic Phone Wallpapers – Warm Plaster, Sage & Cozy',
    seoDescription: (n) =>
      `Download ${n} free aesthetic phone wallpapers in QHD+: sunlit limewash arches, matcha linen, rainy windows, and editorial calm for iPhone & Android.`,
    intro:
      'Warm editorial textures bring personality to your lock screen without fighting widgets or app icons. This vertical aesthetic hub curates sunlit limewash arches, matcha ceramic bowls, travertine staircases, rainy café windows, and botanical glass framed specifically for 9:19.5 smartphone displays. Clean upper headroom preserves iOS Depth Effect layering and crisp clock legibility with zero watermarks.',
    tipsHeading: 'Curate an editorial phone setup',
    tipsLead:
      'Browse warm neutral tones, sage botanicals, or set up rotating aesthetic lock screens on iPhone.',
    relatedLinks: [
      { href: '/4k/aesthetic/', label: 'Aesthetic 4K Desktop' },
      { href: '/collections/aesthetic-phone-wallpapers/', label: 'Aesthetic Phone Collection' },
      { href: '/collections/sage-green-botanical-aesthetic/', label: 'Sage Green & Botanical' },
      { href: '/guides/iphone-photo-shuffle-lock-screen/', label: 'iPhone Photo Shuffle Guide' },
    ],
    faqs: [
      {
        q: 'How do I stop iOS from blurring the top of an aesthetic phone wallpaper?',
        a: 'Avoid pinching outward past the top edge, which triggers Extend Wallpaper blur. Download our tall native QHD+ files so the image fills the full 19.5:9 screen cleanly.',
      },
      {
        q: 'Do these aesthetic vertical wallpapers work with iOS Depth Effect?',
        a: 'Yes. Subjects framed below clean plaster, sky, or negative space let iOS layer the subject naturally slightly in front of the lock-screen clock.',
      },
      {
        q: 'Are matching desktop versions available for these aesthetic scenes?',
        a: 'Yes. Many of our aesthetic phone wallpapers belong to Matching Sets with a dedicated 4K desktop counterpart.',
      },
    ],
    match: matchAesthetic,
  },
  {
    slug: 'night',
    kind: 'topic',
    shortLabel: 'Night Phone',
    h1: 'Night Phone Wallpapers (QHD+ Vertical Lock Screens)',
    seoTitle: 'Night Phone Wallpapers – Moonlit, Rain & Starry QHD+',
    seoDescription: (n) =>
      `Explore ${n} free night phone wallpapers in QHD+: moonlit dunes, rainy lantern alleys, starry peaks, and twilight skies for iPhone and Android OLED.`,
    intro:
      'Nocturnal skies, glowing lanterns on wet pavement, and moonlit alpine silhouettes give tall OLED phone displays rich depth after dark. Every vertical night wallpaper here is composed in native QHD+ portrait proportions with clean dark sky across the top third for clock digits and status icons. Low overall brightness makes midnight phone checks comfortable without blinding glare.',
    tipsHeading: 'Pair nocturnal lock screens with OLED modes',
    tipsLead:
      'Explore rainy night reflections, AMOLED phone backgrounds, or Android lock-screen clock tips.',
    relatedLinks: [
      { href: '/4k/night/', label: 'Night 4K Desktop' },
      { href: '/phone/amoled/', label: 'AMOLED Phone Wallpapers' },
      { href: '/collections/moody-rain-night-reflections/', label: 'Moody Rain & Reflections' },
      { href: '/guides/android-lock-screen-clock-wallpaper/', label: 'Android Clock Styling Guide' },
    ],
    faqs: [
      {
        q: 'Are night phone wallpapers sharp on high-DPI OLED displays?',
        a: 'Yes. Every portrait night image is inspected at 100% zoom to ensure clean low-light grain without blotchy shadow compression.',
      },
      {
        q: 'Do these night lock screens pair well with Always-On Display?',
        a: 'Yes. Dark night skies keep OLED power consumption low while letting white clock typography remain crisp.',
      },
      {
        q: 'Can I download these night phone wallpapers for free?',
        a: 'Yes. All portrait QHD+ downloads are completely free for personal use without an account.',
      },
    ],
    match: matchNight,
  },
  {
    slug: 'amoled',
    kind: 'topic',
    shortLabel: 'AMOLED Phone',
    h1: 'AMOLED Pure Black Phone Wallpapers (#000000 QHD+)',
    seoTitle: 'AMOLED Phone Wallpapers – Pure Black #000000 OLED',
    seoDescription: (n) =>
      `Download ${n} free pure-black AMOLED phone wallpapers in QHD+ for iPhone & Galaxy OLED displays. Save battery, boost clock contrast, zero watermarks.`,
    intro:
      'True #000000 black pixels switch off completely on smartphone OLED and Dynamic AMOLED panels, producing infinite contrast and measurably lower screen power draw. This AMOLED phone hub collects vertical pitch-black compositions—lunar eclipses, dark botanical chiaroscuro, orbital horizons, and brushed metal edges—with pure dark headroom across the Dynamic Island, camera punch-hole, and lock-screen clock.',
    tipsHeading: 'Maximize OLED battery life & contrast',
    tipsLead:
      'Read how AMOLED saves phone battery, or jump straight to flagship iPhone Pro Max and Galaxy Ultra hubs.',
    relatedLinks: [
      { href: '/4k/oled/', label: 'OLED 4K Desktop' },
      { href: '/devices/samsung-galaxy-ultra/', label: 'Galaxy S25 & S26 Ultra' },
      { href: '/devices/iphone-pro-max/', label: 'iPhone 16 & 17 Pro Max' },
      { href: '/guides/oled-burn-in/', label: 'AMOLED Battery Savings Guide' },
    ],
    faqs: [
      {
        q: 'Do true-black AMOLED phone wallpapers really save battery?',
        a: 'Yes. On OLED iPhone, Galaxy, and Pixel screens, pure black pixels draw near-zero current compared to bright white or pastel backgrounds, especially with Always-On Display enabled.',
      },
      {
        q: 'Will these AMOLED wallpapers hide the Dynamic Island or selfie camera cutout?',
        a: 'Yes. Pitch-black upper framing blends cleanly with the Dynamic Island on iPhone and the centered punch-hole camera on Galaxy and Pixel flagships.',
      },
      {
        q: 'What resolution are the AMOLED phone downloads?',
        a: 'Native portrait QHD+ (1440×3120 / 1290×2796+) plus Full HD options—completely free and watermark-free.',
      },
    ],
    match: (wp) => isAmoledWallpaper(wp),
  },
  {
    slug: 'architecture',
    kind: 'topic',
    shortLabel: 'Architecture Phone',
    h1: 'Architecture Phone Wallpapers (QHD+ Vertical)',
    seoTitle: 'Architecture Phone Wallpapers – Arches & Brutalism',
    seoDescription: (n) =>
      `Browse ${n} free architecture phone wallpapers in QHD+: spiral staircases, sunlit plaster arches, brutalist concrete, and clean vertical geometry. No login.`,
    intro:
      'Vertical stairwells, sunlit travertine arches, and dramatic brutalist light shafts suit tall smartphone proportions naturally. Every architectural phone wallpaper on this page is framed natively in portrait QHD+ so structural lines align symmetrically around your clock and app rows. Clean matte concrete and limestone planes give both light-mode and dark-mode icons crisp readability.',
    tipsHeading: 'More architectural wallpapers & phone guides',
    tipsLead:
      'Explore Architectural Light & Brutalism across desktop and mobile, or tune your phone icon layout.',
    relatedLinks: [
      { href: '/4k/architecture/', label: 'Architecture 4K Desktop' },
      { href: '/collections/architectural-light-brutalism/', label: 'Architectural Light & Brutalism' },
      { href: '/guides/iphone/', label: 'iPhone Wallpaper Guide' },
      { href: '/guides/android/', label: 'Android Wallpaper Guide' },
    ],
    faqs: [
      {
        q: 'Why do architectural scenes look so clean on portrait phone screens?',
        a: 'Tall columns, spiral stairs, and vertical shadow beams naturally follow the 19.5:9 smartphone frame while leaving open upper plaster or sky for the clock.',
      },
      {
        q: 'Are both sunlit Mediterranean arches and dark concrete interiors included?',
        a: 'Yes. Filter by color above to pick warm travertine daylight or dark brutalist night architecture.',
      },
      {
        q: 'Do I need an account to download QHD+ architecture wallpapers?',
        a: 'No. Every portrait wallpaper downloads directly at full resolution with zero watermarks.',
      },
    ],
    match: matchArchitecture,
  },
  {
    slug: 'mountains',
    kind: 'topic',
    shortLabel: 'Mountains Phone',
    h1: 'Mountain Phone Wallpapers (QHD+ Alpine Lock Screens)',
    seoTitle: 'Mountain Phone Wallpapers – Alpine Peaks in QHD+',
    seoDescription: (n) =>
      `Download ${n} free vertical mountain phone wallpapers in QHD+: misty Dolomites peaks, snowy ridges, and dramatic alpine skies for iPhone & Android.`,
    intro:
      'Steep alpine spires and mist-filled valleys draw the eye upward across tall smartphone displays, leaving clean sky above the peak for your lock-screen clock and widgets. Every portrait mountain wallpaper here is verified at 100% zoom in native QHD+ resolution so snow ridgelines, pine slopes, and twilight clouds stay razor-sharp on Retina and OLED panels.',
    tipsHeading: 'Depth Effect & alpine desktop pairs',
    tipsLead:
      'Enable iOS Depth Effect over crisp mountain peaks or grab matching 4K desktop mountain landscapes.',
    relatedLinks: [
      { href: '/4k/mountains/', label: 'Mountain 4K Desktop' },
      { href: '/guides/iphone-depth-effect/', label: 'iPhone Depth Effect Guide' },
      { href: '/collections/nordic-nature/', label: 'Nordic & Wild Nature' },
      { href: '/devices/google-pixel/', label: 'Google Pixel Hub' },
    ],
    faqs: [
      {
        q: 'Do vertical mountain peaks trigger iPhone Depth Effect nicely?',
        a: 'Yes. Crisp peaks rising against open sky or soft fog give iOS a clean foreground silhouette to layer subtly over the lock-screen clock.',
      },
      {
        q: 'Are these mountain phone wallpapers cropped from landscape photos?',
        a: 'No. Every portrait wallpaper is composed natively in vertical orientation at full smartphone QHD+ density.',
      },
      {
        q: 'Can I download matching mountain wallpapers for my laptop too?',
        a: 'Yes. Visit our Mountain 4K Desktop hub or Matching Sets for coordinated phone and desktop scenes.',
      },
    ],
    match: matchMountains,
  },
  {
    slug: 'forest',
    kind: 'topic',
    shortLabel: 'Forest Phone',
    h1: 'Forest Phone Wallpapers (QHD+ Misty Woodland)',
    seoTitle: 'Forest Phone Wallpapers – Pine, Moss & Mist in QHD+',
    seoDescription: (n) =>
      `Download ${n} free forest phone wallpapers in QHD+: misty pine trees, emerald moss, rainy ferns, and calm woodland paths for iPhone & Android. No login.`,
    intro:
      'Tall evergreens, drifting woodland mist, and emerald moss gardens fit vertical smartphone framing naturally. Our forest phone hub collects sharp QHD+ portrait woodland scenes with muted natural greens and calm canopy mist near the top edge so clock digits and widgets remain clear. Every file is inspected at 100% zoom so needles and fern fronds stay crisp without mushy compression.',
    tipsHeading: 'Green palettes & peaceful lock screens',
    tipsLead:
      'Explore vertical green phone picks, sage botanicals, or matching 4K forest desktop wallpapers.',
    relatedLinks: [
      { href: '/4k/forest/', label: 'Forest 4K Desktop' },
      { href: '/phone/green/', label: 'Green Phone Wallpapers' },
      { href: '/collections/calm-nature-for-focus/', label: 'Calm Nature for Focus' },
      { href: '/guides/material-you-wallpaper-colors/', label: 'Material You Color Guide' },
    ],
    faqs: [
      {
        q: 'Do green forest wallpapers work well with Android Material You theming?',
        a: 'Yes. Muted pine and moss greens generate calm, readable sage and forest system accent palettes across Pixel and Samsung One UI.',
      },
      {
        q: 'Are these portrait forest scenes sharp on QHD+ phone screens?',
        a: 'Yes. Every vertical file is checked at 100% zoom for clean foliage detail and zero watermarks.',
      },
      {
        q: 'Where can I get a matching forest wallpaper for my desktop?',
        a: 'Open our Forest 4K Desktop hub for native 3840×2160 pine and cedar panoramas.',
      },
    ],
    match: matchForest,
  },
  {
    slug: 'space',
    kind: 'topic',
    shortLabel: 'Space Phone',
    h1: 'Space & Planet Phone Wallpapers (AMOLED QHD+)',
    seoTitle: 'Space Phone Wallpapers – Planets & Eclipse in QHD+',
    seoDescription: (n) =>
      `Download ${n} free space phone wallpapers in QHD+: lunar eclipses, Saturn rings, orbital Earth horizons, and pure-black OLED starfields. No sign-up.`,
    intro:
      'Deep orbital darkness and glowing planetary crescents turn OLED smartphone lock screens into miniature observatories. Every vertical space wallpaper in this hub is composed natively in portrait QHD+ with deep void black across the top third so clock digits, widgets, and Always-On Display stay clear to read while conserving OLED battery life.',
    tipsHeading: 'Cosmic AMOLED & battery tips',
    tipsLead:
      'Combine cosmic vertical backgrounds with AMOLED battery guides or matching 4K space desktop views.',
    relatedLinks: [
      { href: '/4k/space/', label: 'Space 4K Desktop' },
      { href: '/phone/amoled/', label: 'AMOLED Phone Wallpapers' },
      { href: '/collections/deep-space-cosmos/', label: 'Deep Space & Cosmos' },
      { href: '/guides/oled-burn-in/', label: 'AMOLED Battery Guide' },
    ],
    faqs: [
      {
        q: 'Are vertical space wallpapers optimized for OLED phones?',
        a: 'Yes. Most cosmic portrait frames feature true-black or near-black upper space fields that switch off OLED pixels and make glowing planets stand out crisply.',
      },
      {
        q: 'Will the Dynamic Island overlap the planet on iPhone?',
        a: 'No. Planets, moons, and horizons are positioned cleanly in the middle or lower two-thirds, leaving dark sky across the top cutout and clock zone.',
      },
      {
        q: 'Are all QHD+ space downloads free without registration?',
        a: 'Yes. Every vertical image downloads directly with no watermarks or account walls.',
      },
    ],
    match: matchSpace,
  },
  {
    slug: 'cozy',
    kind: 'topic',
    shortLabel: 'Cozy Phone',
    h1: 'Cozy Phone Wallpapers (Warm QHD+ Lock Screens)',
    seoTitle: 'Cozy Phone Wallpapers – Rainy Windows & Warm QHD+',
    seoDescription: (n) =>
      `Download ${n} free cozy phone wallpapers in QHD+: warm coffee light, rainy cottage windows, reading nooks, and autumn calm for iPhone & Android.`,
    intro:
      'Bring quiet coffee-shop warmth to every glance at your phone. Our vertical cozy hub collects candlelit reading corners, rainy windowpanes, ceramic mugs, and warm linen textures sized natively for tall QHD+ smartphone screens. Soft amber mid-tones and calm upper framing keep lock-screen typography clear without feeling harsh at night.',
    tipsHeading: 'More cozy collections & seasonal setups',
    tipsLead:
      'Pair your phone with Dark Academia reading rooms, seasonal refreshes, or matching 4K cozy desktops.',
    relatedLinks: [
      { href: '/4k/cozy/', label: 'Cozy 4K Desktop' },
      { href: '/collections/dark-academia-cozy-reading/', label: 'Dark Academia & Cozy Reading' },
      { href: '/collections/aesthetic-phone-wallpapers/', label: 'Aesthetic Phone Collection' },
      { href: '/guides/seasonal-wallpaper-refresh/', label: 'Seasonal Refresh Guide' },
    ],
    faqs: [
      {
        q: 'Are cozy phone wallpapers comfortable to view in dim rooms?',
        a: 'Yes. Warm tungsten highlights and deep wood or rain-shadow tones avoid cool blue glare while keeping lock-screen clocks legible.',
      },
      {
        q: 'What resolution do these cozy portrait wallpapers download in?',
        a: 'Every portrait wallpaper includes native QHD+ (1440×3120 / 1290×2796+) and Full HD mobile sizes with zero watermarks.',
      },
      {
        q: 'Can I match a cozy phone wallpaper with my laptop screen?',
        a: 'Yes. Browse our Cozy 4K Desktop hub or Matching Sets for coordinated warm interiors.',
      },
    ],
    match: matchCozy,
  },
  {
    slug: 'abstract',
    kind: 'topic',
    shortLabel: 'Abstract Phone',
    h1: 'Abstract Phone Wallpapers (Glass & Sculptural QHD+)',
    seoTitle: 'Abstract Phone Wallpapers – Glass & Liquid QHD+',
    seoDescription: (n) =>
      `Browse ${n} free abstract phone wallpapers in QHD+: ribbed Murano glass, liquid chrome drops, prism light, and clean modern curves. Zero watermarks.`,
    intro:
      'Sculptural glass ribbons, liquid chrome droplets, and soft optical prisms give modern OLED smartphones a crisp, flagship-launch look. Every vertical abstract wallpaper here is rendered in native portrait QHD+ and inspected at 100% zoom so metallic curves and translucent glass gradients stay silky smooth without banding behind your icons.',
    tipsHeading: 'Glass textures & lock-screen customization',
    tipsLead:
      'Explore Liquid Chrome & Glass, Tactile Craft collections, or match your phone accent colors cleanly.',
    relatedLinks: [
      { href: '/4k/abstract/', label: 'Abstract 4K Desktop' },
      { href: '/collections/liquid-chrome-glass-textures/', label: 'Liquid Chrome & Glass' },
      { href: '/collections/tactile-craft-glass-paper/', label: 'Tactile Craft, Glass & Paper' },
      { href: '/guides/match-accent-color-to-wallpaper/', label: 'Match Accent Colors' },
    ],
    faqs: [
      {
        q: 'Do abstract glass and chrome wallpapers stay crisp behind app icons?',
        a: 'Yes. Clean directional light and calm background planes let Home Screen icons and folder labels stay easy to scan.',
      },
      {
        q: 'Can I preview how an abstract wallpaper looks on my Home Screen first?',
        a: 'Yes. Every wallpaper page includes interactive Lock Screen and Home Screen icon previews before you download.',
      },
      {
        q: 'Are these abstract phone wallpapers free for iPhone and Android?',
        a: 'Yes. All downloads are watermark-free and require zero sign-up.',
      },
    ],
    match: matchAbstract,
  },
  {
    slug: 'rain',
    kind: 'topic',
    shortLabel: 'Rain Phone',
    h1: 'Rain & Raindrop Phone Wallpapers (QHD+ Vertical)',
    seoTitle: 'Rain Phone Wallpapers – Wet Glass & Night QHD+',
    seoDescription: (n) =>
      `Download ${n} free vertical rain phone wallpapers in QHD+: rain-streaked windows, dew macros, and wet nocturnal reflections for iPhone & Android.`,
    intro:
      'Fine rain beads on window glass, dew-drenched petals, and rain-slicked midnight reflections give vertical phone screens calm atmospheric texture. Every portrait rain wallpaper here is verified at 100% zoom in native QHD+ resolution so individual droplets stay sharp while muted sky or dark glass across the top third keeps your clock easy to read.',
    tipsHeading: 'More rainy moods & dark lock screens',
    tipsLead:
      'Explore Moody Rain Reflections, vertical night lock screens, or matching 4K rain desktop backgrounds.',
    relatedLinks: [
      { href: '/4k/rain/', label: 'Rain 4K Desktop' },
      { href: '/collections/moody-rain-night-reflections/', label: 'Moody Rain & Night Reflections' },
      { href: '/phone/night/', label: 'Night Phone Wallpapers' },
      { href: '/guides/save-wallpaper-to-device/', label: 'How to Save Wallpapers' },
    ],
    faqs: [
      {
        q: 'Are raindrop details sharp on Retina and QHD+ phone screens?',
        a: 'Yes. Every portrait rain scene passes 100% zoom inspection so fine droplets and wet reflections remain crisp without soft blur.',
      },
      {
        q: 'Are both cozy indoor rain windows and dark street reflections included?',
        a: 'Yes. The hub includes misty botanical dew, rainy café windows, and nocturnal wet pavement reflections.',
      },
      {
        q: 'Do I need an app to download and set these rain wallpapers?',
        a: 'No. Tap Download on any wallpaper page to save the full-resolution image directly to your Photos or Gallery app.',
      },
    ],
    match: matchRain,
  },
  // Dormant until >= 12 portrait wallpapers exist in catalog (auto-activates at threshold!)
  {
    slug: 'cars',
    kind: 'topic',
    shortLabel: 'Cars Phone',
    h1: 'Car Phone Wallpapers (Nocturnal QHD+ Vertical)',
    seoTitle: 'Car Phone Wallpapers – Rainy Night Coupes in QHD+',
    seoDescription: (n) =>
      `Download ${n} free vertical car phone wallpapers in QHD+: classic 80s & 90s coupes, wet concrete garages, and moody headlights for OLED lock screens.`,
    intro:
      'Classic 1980s and 1990s coupes framed vertically in rain-slicked concrete garages and misty coastal harbors bring editorial 35mm automotive mood to tall phone displays. Each portrait QHD+ frame places dark rain sky or shadowed architecture in the upper third so your lock-screen clock stays crisp above glowing taillights and wet bodywork.',
    tipsHeading: 'More cinematic automotive backgrounds',
    tipsLead:
      'Browse the full Cinematic Night Cars 4K collection or pair your phone with a matching 4K car desktop.',
    relatedLinks: [
      { href: '/4k/cars/', label: 'Car 4K Desktop' },
      { href: '/collections/cinematic-night-cars-4k/', label: 'Cinematic Night Cars 4K' },
      { href: '/matching/', label: 'Matching Desktop & Phone Sets' },
    ],
    faqs: [
      {
        q: 'Are these car phone wallpapers framed natively for vertical screens?',
        a: 'Yes. Each image is composed in portrait QHD+ (1440×3120) so the car sits cleanly below the lock-screen clock without awkward cropping.',
      },
      {
        q: 'Do any vertical car wallpapers have matching 4K desktop pairs?',
        a: 'Yes. Look for the Matching desktop wallpaper card on individual car pages or visit our Matching Sets hub.',
      },
      {
        q: 'Are all car phone downloads free and watermark-free?',
        a: 'Yes. Download directly at full portrait resolution with no account required.',
      },
    ],
    match: matchCars,
  },
  // Dormant until >= 12 portrait wallpapers exist in catalog (auto-activates at threshold!)
  {
    slug: 'gaming',
    kind: 'topic',
    shortLabel: 'Gaming Phone',
    h1: 'Gaming & OLED Phone Wallpapers (QHD+ Vertical)',
    seoTitle: 'Gaming Phone Wallpapers – Dark OLED QHD+ Vertical',
    seoDescription: (n) =>
      `Download ${n} free dark gaming phone wallpapers in QHD+: anodized carbon, cyberpunk rain alleys, and high-contrast OLED lock screens. Zero watermarks.`,
    intro:
      'High-contrast dark hardware macros, nocturnal cyber alleys, and pure-black OLED geometry give mobile gaming setups a sharp, low-glare lock screen. Every vertical QHD+ frame keeps clean dark space across the upper third so clocks, notifications, and punch-hole cameras sit neatly out of the way.',
    tipsHeading: 'More dark OLED gaming hubs',
    tipsLead:
      'Match your phone with 4K OLED Gaming desktop scenes or check gaming handheld setup guides.',
    relatedLinks: [
      { href: '/4k/gaming/', label: 'Gaming 4K Desktop' },
      { href: '/collections/oled-gaming-desktop-4k/', label: 'OLED & Dark Gaming 4K' },
      { href: '/guides/gaming-handheld-wallpapers/', label: 'Gaming Handheld Guide' },
    ],
    faqs: [
      {
        q: 'Are gaming phone wallpapers optimized for OLED screens?',
        a: 'Yes. Deep obsidian shadows and crisp accent lighting maximize contrast while reducing power draw on OLED panels.',
      },
      {
        q: 'What resolution do portrait gaming wallpapers use?',
        a: 'Native vertical QHD+ (1440×3120 / 1290×2796+) with clean Full HD tiers included.',
      },
      {
        q: 'Are they free without watermarks or sign-up?',
        a: 'Yes. Every file downloads in one click for personal use.',
      },
    ],
    match: matchGaming,
  },
  // Phone Color Hubs
  {
    slug: 'black',
    kind: 'color',
    shortLabel: 'Black Phone',
    h1: 'Black Phone Wallpapers (OLED & Dark QHD+)',
    seoTitle: 'Black Phone Wallpapers – Pure Dark OLED Lock Screens',
    seoDescription: (n) =>
      `Download ${n} free black phone wallpapers in QHD+: pure #000000 AMOLED voids, matte stone, and subtle luminous accents for iPhone & Android. No login.`,
    intro:
      'Pure black and charcoal portrait backgrounds make white lock-screen clocks, notifications, and colorful app icons pop with zero visual clutter. Every vertical black phone wallpaper here is verified at 100% zoom in native QHD+ resolution, combining deep OLED-friendly darkness with refined rim light, cosmic horizons, or matte tactile surfaces.',
    tipsHeading: 'Black & AMOLED resources for phones',
    tipsLead:
      'Explore pure-black AMOLED essentials, Galaxy Ultra setups, or matching black 4K desktop scenes.',
    relatedLinks: [
      { href: '/color/black/', label: 'All Black Wallpapers' },
      { href: '/4k/black/', label: 'Black 4K Desktop' },
      { href: '/phone/amoled/', label: 'AMOLED Phone Hub' },
      { href: '/guides/oled-burn-in/', label: 'AMOLED Battery Guide' },
    ],
    faqs: [
      {
        q: 'Do black phone wallpapers hide the iPhone Dynamic Island and notch?',
        a: 'Yes. True-black upper framing blends cleanly with the Dynamic Island, notch, or Android punch-hole camera.',
      },
      {
        q: 'Are these black phone wallpapers suitable for Always-On Display?',
        a: 'Yes. Minimal bright pixels keep Always-On Display subtle and energy-efficient on OLED panels.',
      },
      {
        q: 'Can I download full QHD+ black wallpapers without an account?',
        a: 'Yes. Every vertical download is direct, free, and watermark-free.',
      },
    ],
    match: matchColorBlack,
  },
  {
    slug: 'green',
    kind: 'color',
    shortLabel: 'Green Phone',
    h1: 'Green & Sage Phone Wallpapers (QHD+ Vertical)',
    seoTitle: 'Green Phone Wallpapers – Sage, Matcha & Forest QHD+',
    seoDescription: (n) =>
      `Download ${n} free green phone wallpapers in QHD+: sage botanicals, matcha linen, misty pine forests, and emerald glass for iPhone & Android. No login.`,
    intro:
      'Calm sage botanicals, matcha ceramic tones, misty evergreens, and fluted emerald glass give tall smartphone screens restful color without loud neon glare. Every portrait green wallpaper on this page is sized natively for QHD+ iPhone and Android displays with uncluttered upper framing so your lock-screen clock and widgets stay clear at a glance.',
    tipsHeading: 'More green & botanical setups',
    tipsLead:
      'Pair your phone with Green 4K Desktop backgrounds, Sage Botanical collections, or Material You green accents.',
    relatedLinks: [
      { href: '/color/green/', label: 'All Green Wallpapers' },
      { href: '/4k/green/', label: 'Green 4K Desktop' },
      { href: '/collections/sage-green-botanical-aesthetic/', label: 'Sage Green & Botanical' },
      { href: '/guides/material-you-wallpaper-colors/', label: 'Material You Colors' },
    ],
    faqs: [
      {
        q: 'Does this green phone hub include both sage aesthetic and deep forest tones?',
        a: 'Yes. You will find soft sunlit matcha and eucalyptus alongside deep pine forests, moss gardens, and dark emerald glass.',
      },
      {
        q: 'Are these green phone wallpapers sharp on iPhone Pro Max and Pixel Pro?',
        a: 'Yes. Every vertical file downloads in full QHD+ portrait resolution with zero watermarks.',
      },
      {
        q: 'Can I get a matching green wallpaper for my 4K desktop monitor?',
        a: 'Yes. Visit our Green 4K Desktop hub or Matching Sets for coordinated green pairs.',
      },
    ],
    match: matchColorGreenPhone,
  },
  {
    slug: 'pink',
    kind: 'color',
    shortLabel: 'Pink Phone',
    h1: 'Pink & Rose Phone Wallpapers (QHD+ Vertical)',
    seoTitle: 'Pink Phone Wallpapers – Rose, Blush & Orchid QHD+',
    seoDescription: (n) =>
      `Download ${n} free pink phone wallpapers in QHD+: blush plaster, peony dew macros, Murano orchid glass, and soft rose lock screens. Zero watermarks.`,
    intro:
      'Editorial blush plaster, dew-kissed rose peonies, blown Murano fuchsia glass, and soft dusk skies bring refined pink hues to vertical phone displays. Every QHD+ portrait frame here avoids flat synthetic gradients in favor of crisp natural texture and calm upper headroom so your iPhone or Android clock reads clearly.',
    tipsHeading: 'More rose & pastel aesthetic hubs',
    tipsLead:
      'Explore all Pink wallpapers, Aesthetic Phone picks, or matching Pink 4K desktop screens.',
    relatedLinks: [
      { href: '/color/pink/', label: 'All Pink Wallpapers' },
      { href: '/4k/pink/', label: 'Pink 4K Desktop' },
      { href: '/phone/aesthetic/', label: 'Aesthetic Phone Wallpapers' },
      { href: '/guides/iphone-pro-max-lock-screen-wallpaper/', label: 'iPhone Pro Max Lock Screen Guide' },
    ],
    faqs: [
      {
        q: 'Are both soft pastel blush and moody magenta phone wallpapers included?',
        a: 'Yes. Browse bright daylight plaster and soft petals alongside deep dark-mode orchid and liquid-chrome fuchsia frames.',
      },
      {
        q: 'Will white lock-screen text remain legible on pink phone backgrounds?',
        a: 'Yes. On lighter blush scenes, iOS and Android automatically apply subtle clock contrast—or you can pick a deeper rose hue for maximum legibility.',
      },
      {
        q: 'Are all pink phone downloads free without watermarks?',
        a: 'Yes. Every portrait QHD+ image downloads directly in one click.',
      },
    ],
    match: matchColorPink,
  },
  {
    slug: 'purple',
    kind: 'color',
    shortLabel: 'Purple Phone',
    h1: 'Purple & Violet Phone Wallpapers (QHD+ Vertical)',
    seoTitle: 'Purple Phone Wallpapers – Amethyst & Twilight QHD+',
    seoDescription: (n) =>
      `Download ${n} free purple phone wallpapers in QHD+: amethyst glass, violet iris petals, lavender dusk, and dark OLED plum lock screens. No sign-up.`,
    intro:
      'Luminous amethyst crystal, fluted violet glass, and dusk indigo horizons deliver rich OLED color depth across tall smartphone lock screens. Each vertical purple wallpaper is checked at 100% zoom in native QHD+ portrait proportions, balancing glowing mid-screen highlights with quiet upper shadows for crisp clock and widget readability.',
    tipsHeading: 'More violet & twilight hubs',
    tipsLead:
      'Browse all Purple wallpapers, Liquid Chrome & Glass textures, or matching Purple 4K desktop scenes.',
    relatedLinks: [
      { href: '/color/purple/', label: 'All Purple Wallpapers' },
      { href: '/4k/purple/', label: 'Purple 4K Desktop' },
      { href: '/collections/liquid-chrome-glass-textures/', label: 'Liquid Chrome & Glass' },
      { href: '/guides/match-accent-color-to-wallpaper/', label: 'Match Accent Colors' },
    ],
    faqs: [
      {
        q: 'Do purple phone wallpapers look vivid on OLED displays?',
        a: 'Yes. Deep plum, amethyst, and lavender tones paired with dark shadow areas produce rich contrast on Super Retina and Dynamic AMOLED panels.',
      },
      {
        q: 'Are there matching purple desktop and phone sets?',
        a: 'Yes. Visit Matching Sets or our Purple 4K Desktop hub for coordinated violet backgrounds.',
      },
      {
        q: 'Do these vertical wallpapers require cropping on modern tall phones?',
        a: 'No. They are composed natively in tall 9:19.5 portrait ratios for minimal scaling or cropping.',
      },
    ],
    match: matchColorPurple,
  },
  {
    slug: 'blue',
    kind: 'color',
    shortLabel: 'Blue Phone',
    h1: 'Blue Phone Wallpapers (Ocean, Dusk & Cobalt QHD+)',
    seoTitle: 'Blue Phone Wallpapers – Twilight, Ocean & Cobalt QHD+',
    seoDescription: (n) =>
      `Browse ${n} free blue phone wallpapers in QHD+: midnight alpine skies, calm ocean waves, cobalt glass, and icy blue-hour scenes for iPhone & Android.`,
    intro:
      'Cool twilight skies, tranquil ocean swells, and crisp cobalt reflections create a calm, timeless backdrop for everyday phone use. Every vertical blue wallpaper here downloads at full QHD+ smartphone resolution, framed with clean sky or deep navy across the upper third so your clock, weather widget, and status bar stay razor-sharp.',
    tipsHeading: 'More blue & Nordic phone setups',
    tipsLead:
      'Explore all Blue color picks, Nordic Minimalist Calm, or matching Blue 4K desktop backgrounds.',
    relatedLinks: [
      { href: '/color/blue/', label: 'All Blue Wallpapers' },
      { href: '/4k/blue/', label: 'Blue 4K Desktop' },
      { href: '/collections/nordic-minimalist-calm/', label: 'Nordic Minimalist Calm' },
      { href: '/guides/iphone/', label: 'iPhone Setup Guide' },
    ],
    faqs: [
      {
        q: 'Which blue tones work best for both daytime and nighttime phone use?',
        a: 'Deep slate blue, twilight indigo, and overcast coastal horizons stay comfortable in dim rooms while remaining clear outdoors.',
      },
      {
        q: 'Are all blue phone wallpapers native vertical QHD+?',
        a: 'Yes. Every file is composed vertically and verified at 100% zoom with zero watermarks.',
      },
      {
        q: 'Can I pair a blue phone screen with a matching desktop wallpaper?',
        a: 'Yes. Visit our Blue 4K Desktop hub or Matching Sets for coordinated blue palettes.',
      },
    ],
    match: matchColorBlue,
  },
  {
    slug: 'white',
    kind: 'color',
    shortLabel: 'White Phone',
    h1: 'White & Light Minimal Phone Wallpapers (QHD+)',
    seoTitle: 'White Phone Wallpapers – Clean Light Mode QHD+',
    seoDescription: (n) =>
      `Download ${n} free white phone wallpapers in QHD+: sunlit alabaster arches, minimalist snow, warm linen, and airy light-mode lock screens. No login.`,
    intro:
      'Clean alabaster plaster, sunlit snow ridges, and pale travertine curves bring gallery clarity to light-mode smartphones without stark clinical flatness. Each vertical white wallpaper comes in crisp QHD+ portrait resolution with gentle daylight gradients that keep dark lock-screen clock typography and colorful app icons looking crisp and balanced.',
    tipsHeading: 'Daylight setups & light/dark automation',
    tipsLead:
      'Explore Clean Workspace Light, White 4K Desktops, or schedule automatic light-to-dark lock screens.',
    relatedLinks: [
      { href: '/color/white/', label: 'All White Wallpapers' },
      { href: '/4k/white/', label: 'White 4K Desktop' },
      { href: '/collections/clean-workspace-light/', label: 'Clean Workspace Light' },
      { href: '/guides/light-and-dark-mode-wallpapers/', label: 'Light & Dark Mode Guide' },
    ],
    faqs: [
      {
        q: 'Can I set a dark clock font over white phone wallpapers on iPhone and Android?',
        a: 'Yes. Both iOS and Android let you customize lock-screen clock colors to deep charcoal or automatically adapt text contrast over light backgrounds.',
      },
      {
        q: 'Are these white phone wallpapers sharp at QHD+ resolution?',
        a: 'Yes. Soft plaster, linen, and snow textures are verified at 100% zoom with zero watermarks.',
      },
      {
        q: 'Where can I find light minimal wallpapers for my desktop?',
        a: 'Visit our White 4K Desktop hub for matching 3840×2160 daylight backgrounds.',
      },
    ],
    match: matchColorWhite,
  },
  {
    slug: 'red',
    kind: 'color',
    shortLabel: 'Red Phone',
    h1: 'Red & Crimson Phone Wallpapers (QHD+ Vertical)',
    seoTitle: 'Red Phone Wallpapers – Crimson, Ruby & Dark QHD+',
    seoDescription: (n) =>
      `Download ${n} free red phone wallpapers in QHD+: ruby blossoms, oxblood coupes, crimson running tracks, and moody dark contrast for iPhone & Android.`,
    intro:
      'Rich crimson petals, wet terracotta geometry, and moody burgundy shadows deliver striking color presence on high-contrast smartphone OLED screens. Every portrait red wallpaper here is inspected at 100% zoom in native QHD+ proportions, trading harsh neon clipping for refined ruby depth and clean clock-safe headroom.',
    tipsHeading: 'More crimson & color-matched setups',
    tipsLead:
      'Browse all Red color wallpapers, Red 4K Desktops, or fine-tune accent colors to match crimson tones.',
    relatedLinks: [
      { href: '/color/red/', label: 'All Red Wallpapers' },
      { href: '/4k/red/', label: 'Red 4K Desktop' },
      { href: '/guides/match-accent-color-to-wallpaper/', label: 'Match Accent Color Guide' },
      { href: '/guides/android/', label: 'Android Wallpaper Guide' },
    ],
    faqs: [
      {
        q: 'Do deep crimson and burgundy wallpapers look clean on OLED phone screens?',
        a: 'Yes. Rich dark reds paired with deep shadows avoid color clipping while giving lock-screen clocks strong contrast.',
      },
      {
        q: 'Are all red phone downloads free and watermark-free?',
        a: 'Yes. Every vertical QHD+ file downloads directly without an account.',
      },
      {
        q: 'Can I match my red phone screen with a red 4K desktop?',
        a: 'Yes. Open our Red 4K Desktop hub for full 3840×2160 crimson and ruby scenes.',
      },
    ],
    match: matchColorRed,
  },
];

// ---- 1C. Flagship Device Hubs (/devices/ + 3 existing static + 7 new dynamic) -------------

export const STATIC_DEVICE_SUMMARIES: StaticDeviceSummary[] = [
  {
    slug: 'iphone-pro-max',
    group: 'phones-tablets',
    name: 'iPhone 16 & 17 Pro Max',
    resolutionBadge: '1320×2868 · 6.9″ OLED',
    summary: 'Clock-safe QHD+ vertical frames tuned for Super Retina XDR, Dynamic Island, and iOS Depth Effect.',
    guideHref: '/guides/iphone-pro-max-lock-screen-wallpaper/',
    match: (w) => w.data.orientation === 'portrait' && w.data.width >= 1440 && w.data.height >= 2868,
  },
  {
    slug: 'samsung-galaxy-ultra',
    group: 'phones-tablets',
    name: 'Samsung Galaxy S25 & S26 Ultra',
    resolutionBadge: '1440×3120 · QHD+ AMOLED',
    summary: 'Sharp 1440p Dynamic AMOLED 2X lock screens with pure #000000 black options and One UI clock clearance.',
    guideHref: '/guides/samsung-galaxy-ultra-lock-screen-wallpaper/',
    match: (w) => w.data.orientation === 'portrait' && w.data.width >= 1440,
  },
  {
    slug: 'odyssey-g9',
    group: 'monitors-tv',
    name: 'Samsung Odyssey G9 49″',
    resolutionBadge: '5120×1440 · 32:9',
    summary: 'Exact 5120×1440 panoramas for the 49-inch G9 and OLED G9, darkest first, most with the subject to one side.',
    guideHref: '/guides/odyssey-g9-5120x1440-super-ultrawide-wallpaper/',
    match: (w) => w.data.width >= 5120 && w.data.width / w.data.height >= 3.0 && w.data.width / w.data.height < 4.4,
  },
];

export const DYNAMIC_DEVICE_HUBS: DeviceHubDef[] = [
  {
    slug: 'macbook-pro',
    group: 'laptops',
    name: 'MacBook Pro 14″ & 16″',
    resolutionBadge: '3456×2234 / 4K · Liquid Retina XDR',
    countSuffix: '4K XDR picks',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'MacBook Pro 14″ & 16″ Wallpapers (Liquid Retina XDR 4K)',
    seoTitle: 'MacBook Pro 14" & 16" Wallpapers – 4K Liquid Retina XDR',
    seoDescription: (n) =>
      `Download ${n} sharp 4K wallpapers for MacBook Pro 14" & 16" Liquid Retina XDR (3456×2234). Notch-safe top edges, deep Mini-LED contrast, zero watermarks.`,
    intro:
      'Apple Liquid Retina XDR Mini-LED displays on the 14-inch (3024×1964) and 16-inch (3456×2234) MacBook Pro expose soft upscaling and banding immediately. Every widescreen wallpaper here is at least 3840 pixels wide and checked at 100% zoom so dark obsidian shadows, brushed metal textures, and natural horizons stay razor-sharp from edge to edge while keeping the macOS menu bar and camera notch clean.',
    tipsHeading: 'Dial in your MacBook Pro notch, Dock & P3 contrast',
    tipsLead:
      'Keep the camera notch discreet with dark upper sky, align desktop widgets cleanly, or explore exact 5K/6K tips.',
    relatedLinks: [
      { href: '/mac/', label: 'All MacBook Wallpapers' },
      { href: '/guides/mac-menu-bar-notch-wallpaper/', label: 'Mac Notch & Menu Bar Guide' },
      { href: '/guides/mac-5k-6k-display-wallpaper/', label: 'Mac 5K & 6K Display Guide' },
      { href: '/guides/macos/', label: 'macOS Wallpaper Setup' },
    ],
    faqs: [
      {
        q: 'What wallpaper resolution is sharpest for MacBook Pro 14-inch and 16-inch?',
        a: 'A file at least as large as your screen: 3024×1964 on the 14-inch and 3456×2234 on the 16-inch. With Fill Screen, a 3840×2160 (4K) file scales down on the 14-inch. On the 16-inch it is 74 pixels short in height, so it is enlarged by about 3%, which is hard to see.',
      },
      {
        q: 'How do I make the MacBook Pro camera notch blend in smoothly?',
        a: 'Pick a dark-sky or obsidian-top wallpaper from the gallery above—the dark upper band hides the notch naturally while keeping menu-bar icons high contrast.',
      },
      {
        q: 'Do these MacBook Pro wallpapers avoid gradient banding on XDR screens?',
        a: 'Yes. Fine natural grain and smooth tonal transitions keep skies and dark gradients clean on high-contrast Mini-LED panels.',
      },
    ],
    match: (w) => w.data.orientation === 'landscape' && w.data.width >= 3456,
    priority: (w) => (isTrue4kWallpaper(w) ? 2 : 1) + (isAmoledWallpaper(w) || w.data.category === 'minimal' ? 1 : 0),
  },
  {
    slug: 'macbook-air',
    group: 'laptops',
    name: 'MacBook Air 13″ & 15″',
    resolutionBadge: '2880×1864 / 4K · Liquid Retina',
    countSuffix: 'Retina picks',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'MacBook Air 13″ & 15″ Wallpapers (Liquid Retina 4K)',
    seoTitle: 'MacBook Air 13" & 15" Wallpapers – Crisp 4K Retina',
    seoDescription: (n) =>
      `Browse ${n} free 4K Retina wallpapers for MacBook Air 13" & 15" (2560×1664 & 2880×1864). Calm minimal aesthetics, notch-clean framing, no sign-up.`,
    intro:
      'Designed for the crisp Liquid Retina screens on MacBook Air 13-inch (2560×1664) and 15-inch (2880×1864), every widescreen wallpaper here exceeds native laptop pixel width so fine detail stays sharp under macOS HiDPI scaling. Explore sunlit plaster minimalism, calm sage botanicals, and low-glare dark landscapes that leave uncluttered space along the top menu bar and bottom Dock.',
    tipsHeading: 'MacBook Air scaling, Dock & widget tips',
    tipsLead:
      'Set Fill Screen for zero borders, organize macOS desktop widgets cleanly, or pair your MacBook with a matching iPhone set.',
    relatedLinks: [
      { href: '/mac/', label: 'All MacBook Wallpapers' },
      { href: '/matching/', label: 'Matching Mac & iPhone Sets' },
      { href: '/guides/mac-dock-menu-bar-wallpaper/', label: 'Mac Dock & Menu Bar Guide' },
      { href: '/guides/mac-menu-bar-notch-wallpaper/', label: 'Mac Notch Wallpaper Tips' },
    ],
    faqs: [
      {
        q: 'Should I download 4K wallpapers for a MacBook Air 13-inch or 15-inch?',
        a: 'Yes. Using a 3840×2160 4K file gives macOS plenty of horizontal pixels for both the 2560×1664 13-inch and 2880×1864 15-inch Liquid Retina panels without soft upscaling.',
      },
      {
        q: 'Which macOS wallpaper fill mode works best on MacBook Air?',
        a: 'Choose Fill Screen in System Settings → Wallpaper so the 16:9 4K image fills the slightly taller 16:10 display cleanly without black bars or distortion.',
      },
      {
        q: 'Are there light and dark wallpapers that pair well with Midnight or Starlight MacBook Air finishes?',
        a: 'Yes. Use the color filters above to pair Midnight laptops with deep navy/black scenes or Starlight and Silver finishes with warm linen, sage, and travertine tones.',
      },
    ],
    match: (w) => w.data.orientation === 'landscape' && w.data.width >= 2880,
    priority: (w) =>
      (w.data.category === 'minimal' || hasAnyWord(w, ['aesthetic', 'sage', 'linen', 'calm']) ? 2 : 0) +
      (isTrue4kWallpaper(w) ? 1 : 0),
  },
  {
    slug: 'google-pixel',
    group: 'phones-tablets',
    name: 'Google Pixel 9 & 10 Pro',
    resolutionBadge: '1440×3120 · Super Actua OLED',
    countSuffix: 'Pixel OLED picks',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'Google Pixel 9 & 10 Pro Wallpapers (OLED QHD+)',
    seoTitle: 'Google Pixel 9 & 10 Pro Wallpapers – Material You OLED',
    seoDescription: (n) =>
      `Download ${n} sharp vertical OLED wallpapers for Google Pixel 9 & 10 Pro (1440×3120). Clean Material You color palettes, clock-safe framing, zero watermarks.`,
    intro:
      'Google Pixel Super Actua OLED displays pair high brightness with Android Material You dynamic theming, meaning your wallpaper sets the color palette for your entire phone. Every vertical QHD+ background here is checked at 100% zoom with cohesive natural palettes—sage greens, warm terracotta, deep cobalt, and pure OLED black—plus calm upper space for the oversized Pixel lock-screen clock and At a Glance widget.',
    tipsHeading: 'Material You theming & Pixel lock-screen setup',
    tipsLead:
      'Frame the picture in the preview, then choose which of its colors Android uses for buttons and icons.',
    relatedLinks: [
      { href: '/android/', label: 'All Android Wallpapers' },
      { href: '/guides/google-pixel-wallpaper/', label: 'Google Pixel Wallpaper Guide' },
      { href: '/guides/material-you-wallpaper-colors/', label: 'Material You Color Guide' },
      { href: '/guides/android-wallpaper-scrolling/', label: 'Android Wallpaper Scrolling' },
    ],
    faqs: [
      {
        q: 'What resolution should I download for Google Pixel 9 Pro and 10 Pro XL?',
        a: 'Download the native QHD+ vertical file (1440×3120 or higher). It exceeds the 1280×2856 and 1344×2992 Super Actua displays for razor-sharp rendering.',
      },
      {
        q: 'How do these wallpapers work with Android Material You accent colors?',
        a: 'Cohesive natural tones like sage green, twilight blue, warm terracotta, and amethyst produce balanced, readable Material You palettes without harsh neon UI buttons.',
      },
      {
        q: 'Will the large Pixel lock-screen clock stay readable over these backgrounds?',
        a: 'Yes. Every vertical frame keeps quiet sky, stone, or dark OLED shadow across the upper third so the centered two-line Pixel clock stays clean.',
      },
    ],
    match: (w) => w.data.orientation === 'portrait' && w.data.width >= 1080,
    priority: (w) =>
      (w.data.width >= 1440 ? 2 : 0) +
      (isAmoledWallpaper(w) || hasAnyWord(w, ['sage', 'terracotta', 'minimal', 'aesthetic']) ? 1 : 0),
  },
  {
    slug: 'ipad-pro',
    group: 'phones-tablets',
    name: 'iPad Pro M4 OLED & Air',
    resolutionBadge: '2752×2064 / 4K · Tandem OLED',
    countSuffix: '4K & QHD+ picks',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'iPad Pro M4 OLED & iPad Air Wallpapers (4K)',
    seoTitle: 'iPad Pro M4 OLED & Air Wallpapers – Sharp 4K & Dark',
    seoDescription: (n) =>
      `Download ${n} crisp 4K wallpapers for iPad Pro M4 Tandem OLED & iPad Air (11" & 13"). Sharp in landscape and portrait rotation, zero watermarks or login.`,
    intro:
      'Rotating an iPad between Magic Keyboard landscape mode and handheld portrait reading crops ordinary backgrounds aggressively. Every wallpaper here offers 2560px to 3840px+ native detail—prioritizing true 4K UHD landscapes and deep Tandem OLED blacks—so your 11-inch or 13-inch iPad Pro stays razor-sharp in both orientations without soft iPadOS zooming.',
    tipsHeading: 'iPad Pro orientation, OLED & widget setup',
    tipsLead:
      'Check exact 4:3 iPad pixel dimensions, browse 2048×2732 tablet files, or prevent OLED burn-in on static dashboards.',
    relatedLinks: [
      { href: '/ipad/', label: 'iPad Overview Hub' },
      { href: '/resolution/', label: 'All Screen Resolutions' },
      { href: '/guides/ipad/', label: 'iPad Wallpaper Setup Guide' },
      { href: '/guides/oled-burn-in/', label: 'OLED Display Care Guide' },
    ],
    faqs: [
      {
        q: 'Should I choose landscape or portrait wallpapers for iPad Pro?',
        a: 'If you keep your iPad Pro docked on a Magic Keyboard most of the time, choose a 3840×2160 landscape 4K file; if you mostly read vertically, filter to Phone/Portrait QHD+ for tall framing.',
      },
      {
        q: 'Do dark OLED wallpapers look noticeably better on iPad Pro M4?',
        a: 'Yes. The M4 Ultra Retina XDR Tandem OLED panel turns pure #000000 pixels completely off, making dark minimalist and cosmic backgrounds appear inkier with zero blooming.',
      },
      {
        q: 'How can I crop a wallpaper to exact 4:3 iPad proportions?',
        a: 'In Wallpaper Maker, choose Custom and enter 2732×2048 for landscape or 2048×2732 for portrait. Adjust the frame before exporting.',
      },
    ],
    match: (w) => Math.max(w.data.width, w.data.height) >= 2560,
    priority: (w) => (isTrue4kWallpaper(w) ? 2 : 0) + (isAmoledWallpaper(w) ? 1 : 0),
  },
  {
    slug: 'dual-monitor',
    group: 'monitors-tv',
    name: 'Dual Monitor 32:9',
    resolutionBadge: '5120×1440 & 3840×1080 · 32:9',
    countSuffix: 'native 32:9',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'Dual Monitor 32:9 Wallpapers (5120×1440 & 3840×1080)',
    seoTitle: 'Dual Monitor Wallpapers 32:9 – 5120×1440 & 3840×1080',
    seoDescription: (n) =>
      `Download ${n} native 32:9 dual-monitor wallpapers (5120×1440 & 3840×1080). Bezel-safe continuous horizons built to span two screens cleanly, no login.`,
    intro:
      'A normal 16:9 picture loses half of its height when you spread it across two monitors side by side. Every wallpaper on this page is a 32:9 file at 5120×1440, the exact size of two 1440p monitors, and it scales down to 3840×1080 for two 1080p monitors. In most of them the main subject sits to one side, so the gap between your screens falls on water, sky or open ground.',
    tipsHeading: 'Setting one picture across two monitors',
    tipsLead:
      'Windows has a Span setting that spreads one picture across both monitors. macOS sets a picture for each display, so cut the panorama into two files with the splitter first. The splitter also helps when your two monitors differ in size.',
    relatedLinks: [
      { href: '/tools/dual-monitor-splitter/', label: 'Dual-Monitor Splitter' },
      { href: '/tools/vertical-horizontal-wallpaper-splitter/', label: 'Vertical + Horizontal Splitter' },
      { href: '/tools/mac-dual-monitor-wallpaper-splitter/', label: 'Mac Dual-Monitor Splitter' },
      { href: '/tools/triple-monitor-splitter/', label: 'Triple-Monitor Splitter' },
      { href: '/tools/stacked-monitor-wallpaper-splitter/', label: 'Stacked-Monitor Splitter' },
      { href: '/devices/triple-monitor/', label: 'Triple Monitor 48:9 Hub' },
      { href: '/devices/odyssey-g9/', label: 'Odyssey G9 49" Hub' },
      { href: '/ultrawide/', label: 'All Ultrawide Panoramas' },
      { href: '/resolution/5120x1440/', label: '5120×1440 Resolution' },
      { href: '/resolution/3840x1080/', label: '3840×1080 Resolution' },
      { href: '/guides/dual-monitor/', label: 'Mixed Monitor & Bezel Guide' },
      { href: '/guides/macos-dual-monitor-span-wallpaper-fix/', label: 'macOS Span Fix' },
    ],
    faqs: [
      {
        q: 'How do I span one 32:9 wallpaper cleanly across two 16:9 monitors on Windows 11?',
        a: 'Open Settings → Personalization → Background, select your 5120×1440 or 3840×1080 file, and set Choose a fit to Span so the panorama flows across both displays.',
      },
      {
        q: 'Will 5120×1440 wallpapers work on dual 1080p monitors (3840×1080)?',
        a: 'Yes. Both 5120×1440 (dual 1440p) and 3840×1080 (dual 1080p) share the exact same 32:9 aspect ratio, so 5120×1440 downscales cleanly onto dual 1080p screens.',
      },
      {
        q: 'What should be in the middle of a dual-monitor wallpaper?',
        a: 'Something that can be cut without harm, such as sky, water, a wall or open ground. The two monitor frames meet exactly there, so a car or planet in the middle would be split in half. Most pictures here keep the main subject to one side, but check the preview before you download.',
      },
    ],
    match: (w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 3.0 && w.data.width / w.data.height < 4.4,
    priority: (w) => (isAmoledWallpaper(w) || hexLuma(w.data.color) < 60 ? 1 : 0),
  },
  {
    slug: 'triple-monitor',
    group: 'monitors-tv',
    name: 'Triple Monitor 48:9',
    resolutionBadge: '5760×1080 · 7680×1440 · 11520×2160',
    countSuffix: '48:9 & wide panoramas',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'Triple Monitor 48:9 Wallpapers (5760×1080, 7680×1440 & 11520×2160)',
    seoTitle: 'Triple Monitor 48:9 Wallpapers – 5760×1080 & 7680×1440',
    seoDescription: (n) =>
      `Download ${n} triple-monitor 48:9 & super-wide wallpapers for 5760×1080, 7680×1440, and 11520×2160 desks. Bezel-safe framing, zero watermarks.`,
    intro:
      'Three side-by-side 16:9 monitors create a sweeping 48:9 (16:3) canvas: 5760×1080 on triple 1080p, 7680×1440 on triple 1440p, or 11520×2160 on triple 4K. Ordinary 16:9 images lose two-thirds of their height at this ratio. This hub puts native 48:9 panoramas first, followed by sharp 5120×1440 super-wide horizons with calm outer thirds ready for Windows Span or bezel-trimmed splitting.',
    tipsHeading: 'Spanning one image across three monitors cleanly',
    tipsLead:
      'With three equal horizontal screens on Windows 11, align all three display boxes flush in Display Settings and pick Span—or open any scene in the Triple-Monitor Splitter to trim both physical bezel seams (40–90 px) and download a 3-file ZIP for macOS, angled sim-racing wings, or PLP vertical side screens.',
    relatedLinks: [
      { href: '/tools/triple-monitor-splitter/', label: 'Triple-Monitor Wallpaper Splitter' },
      { href: '/guides/triple-monitor-wallpaper-setup-guide/', label: 'Triple-Monitor Setup Guide' },
      { href: '/guides/triple-monitor-48x9-resolutions/', label: '48:9 Resolutions (5760 to 11520)' },
      { href: '/guides/sim-racing-triple-monitor-wallpaper-setup/', label: 'Sim Racing 3-Screen Guide' },
      { href: '/devices/dual-monitor/', label: 'Dual Monitor 32:9 Hub' },
      { href: '/ultrawide/', label: 'All Ultrawide & Panoramic Art' },
      { href: '/resolution/5120x1440/', label: '5120×1440 Super-Wide Downloads' },
      { href: '/tools/screen-resolution/', label: 'Check Screen Resolution' },
    ],
    faqs: [
      {
        q: 'What resolution do I need for a triple-monitor 48:9 wallpaper?',
        a: 'Multiply one monitor width by three while keeping the height: three Full HD displays use 5760×1080, three 27-inch QHD displays use 7680×1440, and three 4K UHD panels use 11520×2160. Every 48:9 and 32:9 image here also offers ready 5760×1080 and 7680×1440 exports under More sizes or in the Triple-Monitor Splitter.',
      },
      {
        q: 'Should I use Windows 11 Span mode or three separate files from the Triple-Monitor Splitter?',
        a: 'Use Windows 11 Span mode only when all three monitors have the exact same resolution and sit completely level side by side. For macOS, NVIDIA Surround with bezel correction, angled cockpit monitors, mixed resolutions, or rotated vertical side wings (PLP), export the 3-file ZIP and set each display to Fill.',
      },
      {
        q: 'Where do the bezels land on a 48:9 triple-monitor wallpaper?',
        a: 'Unlike a dual-monitor setup where one bezel cuts straight down the 50% center, a three-screen desk frames the main subject on the center monitor (33% to 66%) with two bezel seams flanking it. Panoramas with open sky, canyon walls, ridges, or dark space across those 33% and 66% joins look seamless across all three panels.',
      },
    ],
    match: (w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 3.0,
    priority: (w) =>
      (w.data.width / w.data.height >= 4.4 ? 10 : 0) + (isAmoledWallpaper(w) || hexLuma(w.data.color) < 60 ? 1 : 0),
  },
  {
    slug: 'ultrawide-34-inch',
    group: 'monitors-tv',
    name: '34″ Ultrawide 21:9',
    resolutionBadge: '3440×1440 & 3840×1600 · 21:9',
    countSuffix: 'native 21:9',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: '34-Inch Ultrawide 21:9 Wallpapers (3440×1440 & 3840×1600)',
    seoTitle: '34-Inch Ultrawide Wallpapers – 3440×1440 & 21:9',
    seoDescription: (n) =>
      `Download ${n} native 21:9 ultrawide wallpapers (3840×1600 & 3440×1440) for 34" & 38" curved monitors. True panoramic framing, sharp at 100% zoom, no login.`,
    intro:
      'A normal 16:9 picture loses about a quarter of its height on a 34-inch 3440×1440 or 38-inch 3840×1600 monitor. Every wallpaper in this hub is a 3840×1600 file. That is an exact fit for 38-inch screens and almost the same shape as 3440×1440, so next to nothing is cut off. The pictures range from rainy Kyoto alleys and concrete pavilions to fjords, moss gardens and mountain roads.',
    tipsHeading: 'Ultrawide framing & monitor calibration',
    tipsLead:
      'Explore all panoramic sizes, jump to 3440×1440 exact downloads, or read our Ultrawide monitor guide.',
    relatedLinks: [
      { href: '/ultrawide/', label: 'All Ultrawide Panoramas' },
      { href: '/resolution/3440x1440/', label: '3440×1440 Exact Size' },
      { href: '/devices/dual-monitor/', label: 'Dual Monitor 32:9 Hub' },
      { href: '/guides/ultrawide/', label: 'Ultrawide Wallpaper Guide' },
    ],
    faqs: [
      {
        q: 'Do 3840×1600 wallpapers fit 34-inch 3440×1440 monitors cleanly?',
        a: 'Yes. The two shapes are almost identical (2.40:1 and 2.39:1), so a 3840×1600 file only has to shrink a little to fill a 3440×1440 screen, and it stays sharp.',
      },
      {
        q: 'Do these wallpapers fit a 49-inch 32:9 monitor?',
        a: 'Not well. A 32:9 screen is much wider, so it would cut about a third off the height of a 3840×1600 picture and enlarge the rest. Use the 5120×1440 wallpapers on the Dual Monitor 32:9 or Odyssey G9 page instead.',
      },
      {
        q: 'Can I download exact 3440×1440 or 2560×1080 sizes?',
        a: 'Yes. Open any wallpaper page to choose the native 3840×1600 master or export an exact 3440×1440 / 2560×1080 crop via More sizes.',
      },
    ],
    match: (w) => {
      const ratio = w.data.width / Math.max(1, w.data.height);
      return w.data.orientation === 'landscape' && ratio >= 2.0 && ratio < 3.0;
    },
    priority: (w) => (w.data.width >= 3840 ? 2 : 1) + (isAmoledWallpaper(w) ? 1 : 0),
  },
  {
    slug: '4k-tv',
    group: 'monitors-tv',
    name: '4K UHD & OLED TV',
    resolutionBadge: '3840×2160 · 16:9 Smart TV',
    countSuffix: 'true 4K TV picks',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: '4K UHD & OLED TV Ambient Wallpapers (3840×2160)',
    seoTitle: '4K TV & OLED Ambient Wallpapers (3840×2160) – Free',
    seoDescription: (n) =>
      `Download ${n} free 4K UHD (3840×2160) ambient wallpapers for Samsung Frame, LG OLED, Apple TV, and Google TV. Crisp living-room art, zero watermarks.`,
    intro:
      'Large 55-inch to 77-inch 4K living-room televisions magnify every compression block and soft edge. Every ambient TV background on this page is true 16:9 3840×2160 4K UHD verified at 100% zoom—spanning tranquil alpine landscapes, warm gallery plaster, cozy rainy hearths, and deep-black OLED cosmic scenes built for LG OLED, Samsung The Frame, Apple TV Aerial folders, and Chromecast Ambient Mode.',
    tipsHeading: 'Load 4K ambient art onto your Smart TV safely',
    tipsLead:
      'Follow our Smart TV guide for USB, Apple TV, and Google Photos transfer tips plus OLED static-image care.',
    relatedLinks: [
      { href: '/4k/', label: 'All 4K UHD Wallpapers' },
      { href: '/guides/smart-tv/', label: 'Smart TV Wallpaper Guide' },
      { href: '/guides/4k-tv-ambient-wallpaper-setup-guide/', label: '4K TV Ambient Settings & Slideshow Timers' },
      { href: '/guides/oled-burn-in/', label: 'OLED Burn-In Protection' },
      { href: '/guides/hdr-wallpaper-windows-11-macos/', label: 'HDR & Color Guide' },
    ],
    faqs: [
      {
        q: 'Are all TV wallpapers here exact 16:9 4K UHD (3840×2160)?',
        a: 'Yes. Every background matches standard 16:9 4K TV proportions natively so it fills the entire screen with zero black letterbox bars.',
      },
      {
        q: 'How do I display these 4K wallpapers on LG OLED, Samsung Frame, or Apple TV?',
        a: 'Save your favorite 3840×2160 images to a dedicated Google Photos, iCloud Shared Album, Samsung SmartThings Art folder, or USB drive—step-by-step instructions are in our Smart TV guide.',
      },
      {
        q: 'Which wallpapers are safest for OLED TVs left in ambient mode?',
        a: 'Rotate a playlist of 5–10 darker low-glare or cosmic scenes every 10–15 minutes so no bright static element stays fixed on the OLED panel.',
      },
    ],
    match: (w) => isTrue4kWallpaper(w),
    priority: (w) =>
      (w.data.category === 'nature' || w.data.category === 'space' || hasAnyWord(w, ['cozy', 'plaster', 'glass', 'mist'])
        ? 1
        : 0),
  },
  {
    slug: 'steam-deck',
    group: 'handhelds',
    name: 'Steam Deck',
    resolutionBadge: '1280×800 · 16:10',
    countSuffix: 'hand-picked for a small screen',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'Steam Deck wallpapers for LCD and OLED',
    seoTitle: 'Steam Deck Wallpapers: Free Picks for LCD and OLED',
    seoDescription: (n) =>
      `${n} free Steam Deck wallpapers picked by hand for a 7-inch screen: one clear subject and nothing important cut off. For LCD and OLED, no sign-up.`,
    intro:
      'A picture that looks great on a big monitor can turn to mush on a Steam Deck\'s native 1280×800 (16:10) display. Because the screen is only about 6 inches wide, thin lines and tiny details disappear. We picked these wallpapers by hand for that size: a subject you can recognize at a glance, with a calm area for icons. On each wallpaper page, the dedicated 1280×800 Steam Deck download fits 16:10 cleanly without extra cropping, while a full 3840×2160 (16:9) file trims lightly at the sides (about 5% per side) with nothing important cut off. They show in Desktop Mode.',
    tipsHeading: 'How to choose a wallpaper for a 7-inch screen',
    tipsLead:
      'Judge it small: shrink the preview to about 6 inches wide, and if you cannot name the subject at a glance, skip it. Mind the sides: the Steam Deck size on our wallpaper pages is already cropped to fit. If you use a full 16:9 picture instead, about 5% disappears on the left and 5% on the right. Match your model: choose deep blacks for OLED, and brighter or more colorful pictures for LCD, where black can look dark gray.',
    relatedLinks: [
      { href: '/guides/steam-deck/', label: 'How to set a wallpaper on Steam Deck' },
      { href: '/guides/gaming-handheld-wallpapers/', label: 'Sizes for ROG Ally, Legion Go and other handhelds' },
      { href: '/4k/gaming/', label: '4K gaming wallpapers for a docked monitor' },
      { href: '/amoled/', label: 'AMOLED wallpapers' },
    ],
    faqs: [
      {
        q: 'Should I choose a different wallpaper for Steam Deck LCD and Steam Deck OLED?',
        a: 'It helps. Both have 1280 x 800 pixels, but Valve lists a typical brightness of 400 nits for the 7-inch LCD and 600 nits in SDR for the 7.4-inch OLED. An OLED screen switches black pixels off, so dark scenes keep their depth. An LCD has a backlight behind the whole picture, so mid-tones and clear color usually look better than near-black scenes.',
      },
      {
        q: 'How much of a 4K wallpaper gets cut off on the Steam Deck?',
        a: 'If you pick the Steam Deck size, the 1280x800 file already fits the whole screen, so nothing more is cut. We trim the sides and a thin strip at the bottom in advance. If you set the full 3840x2160 picture and let it fill the 16:10 screen, 192 pixels are hidden on the left and 192 on the right. That is 5% on each side, and the full height stays visible.',
      },
    ],
    match: (wp) =>
      !isMotivationItem(wp) &&
      wp.data.orientation === 'landscape' &&
      wp.data.height >= 1600 &&
      (wp.data.tags || []).includes(STEAM_DECK_TAG),
    priority: (wp) => steamDeckPriority(wp.id),
    coverFirst: true,
  },
  {
    slug: 'windows-11-laptop',
    group: 'laptops',
    name: 'Windows 11 Laptop',
    resolutionBadge: '1920×1080 · 2560×1600 · 4K UHD',
    countSuffix: 'sharp Windows laptop picks',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'Windows 11 Laptop Wallpapers (4K, QHD+ & 16:10)',
    seoTitle: 'Free Windows 11 Laptop Wallpapers: Sharp 4K & 16:10',
    seoDescription: (n) =>
      `Download ${n} free Windows 11 laptop wallpapers in native 4K (3840×2160) and 16:10. Clean left icon space, crisp centered taskbar contrast, no login.`,
    intro:
      'Modern Windows 11 laptops pair sharp 16:9 and 16:10 high-DPI screens with 125% to 150% display scaling, which exposes blurry upscaling and JPEG banding immediately. Every widescreen wallpaper here is at least 3840 pixels wide, verified at 100% zoom, and framed with calm negative space on the left and bottom so desktop shortcuts, translucent taskbar icons, and the centered Start menu stay crisp without visual clutter.',
    tipsHeading: 'Keep Windows 11 laptop wallpapers sharp at 125%–150% DPI',
    tipsLead:
      "Check your real panel pixels, choose Fill, and save dark gradients as PNG to avoid the extra JPEG compression Windows applies.",
    relatedLinks: [
      { href: '/guides/windows-11/', label: 'Windows 11 wallpaper setup guide' },
      { href: '/guides/windows-dpi-scaling-sharp-wallpaper-guide/', label: 'Keep wallpapers sharp on 125%–150% DPI' },
      { href: '/guides/windows-taskbar-start-menu-wallpaper/', label: 'Wallpapers for the taskbar & Start menu' },
      { href: '/resolution/1920x1200/', label: '1920×1200 Laptop Wallpapers' },
      { href: '/resolution/2560x1600/', label: '2560×1600 Laptop Wallpapers' },
      { href: '/resolution/2880x1800/', label: '2880×1800 OLED Laptop Wallpapers' },
      { href: '/tools/screen-resolution/', label: 'Screen Size Finder' },
      { href: '/tools/dual-monitor-splitter/', label: 'Dual-Monitor Splitter' },
    ],
    faqs: [
      {
        q: 'What wallpaper size should I download for a Windows 11 laptop running at 125% or 150% scaling?',
        a: 'Always download the native 3840x2160 (4K) or matching physical panel resolution rather than the smaller scaled size reported by apps. Windows 11 renders your desktop background on the physical pixel grid, so a full 4K file scales down cleanly on 1080p, 16:10 QHD+, and 4K laptops.',
      },
      {
        q: 'Why do dark gradients look banded after setting a JPG wallpaper on Windows 11?',
        a: 'Windows saves its own copy of a JPG background in a file called TranscodedWallpaper, reportedly at about 85% quality. Downloading high-detail 4K masters or exporting a lossless PNG through our local Wallpaper Maker keeps dark OLED and twilight gradients smooth.',
      },
      {
        q: 'How do I set different wallpapers on my Windows 11 laptop screen and an external monitor?',
        a: 'Open Settings -> Personalization -> Background, browse both images into Recent images, right-click each thumbnail, and choose Set for monitor 1 or Set for monitor 2 in Fill mode. For one continuous scene across mismatched sizes, use our Dual-Monitor Splitter.',
      },
    ],
    match: (wp) =>
      !isMotivationItem(wp) &&
      wp.data.orientation === 'landscape' &&
      wp.data.width >= 3840 &&
      wp.data.width / wp.data.height <= 2.0,
    priority: (wp) =>
      (wp.data.tags.includes('minimal') || wp.data.tags.includes('oled') || wp.data.tags.includes('dark') ? 2 : 0) +
      (wp.data.category === 'architecture' || wp.data.category === 'dark' ? 1 : 0),
  },
  {
    slug: 'samsung-tablet',
    group: 'phones-tablets',
    name: 'Samsung Galaxy Tab',
    resolutionBadge: 'Up to 2960×1848 · 16:10',
    countSuffix: 'Galaxy Tab picks',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'Samsung Galaxy Tab Wallpapers (Tab S9 to S12, 16:10)',
    seoTitle: 'Free Samsung Tablet Wallpapers: Galaxy Tab 4K & OLED',
    seoDescription: (n) =>
      `Download ${n} free Samsung Galaxy Tab wallpapers in crisp 4K and pure-black AMOLED. Sized cleanly for 16:10 landscape, portrait rotation, and DeX.`,
    intro:
      'Most Samsung Galaxy Tab screens have a wide 16:10 shape, up to 2960×1848 pixels on the Ultra models. The Tab S9, S9+, S10+, S11, S12+, and all Ultra models since the S9 have AMOLED screens, where pure black pixels emit no light. The FE models and the Tab S10 Lite have LCD screens, so a black wallpaper is a matter of taste there. Every wallpaper on this page is a landscape file at least 3840 pixels wide.',
    tipsHeading: 'Optimize wallpapers for Galaxy Tab rotation & Samsung DeX',
    tipsLead:
      'Keep your home screen crisp across portrait rotation, split-screen multitasking, and external monitor DeX sessions.',
    relatedLinks: [
      { href: '/guides/samsung-dex-wallpaper/', label: 'Samsung DeX external monitor guide' },
      { href: '/guides/samsung/', label: 'Samsung One UI wallpaper guide' },
      { href: '/amoled/', label: 'Pure-black AMOLED wallpapers' },
      { href: '/devices/ipad-pro/', label: 'iPad Pro tablet wallpapers' },
    ],
    faqs: [
      {
        q: 'What wallpaper resolution fits Samsung Galaxy Tab S9, S10+, and S10 Ultra?',
        a: 'The Galaxy Tab S9 is 2560x1600, the S9+ and S10+ are 2800x1752, and the S9 Ultra and S10 Ultra are 2960x1848. The Tab S9 FE is smaller, at 2304x1440. In landscape, a 3840x2160 file fills any of these screens without enlarging and loses about 10% of its width. In portrait, filling the screen uses only about the middle 35% of that file and enlarges it, so choose a centered subject.',
      },
      {
        q: 'Do pure black AMOLED wallpapers save battery on Samsung Galaxy Tab displays?',
        a: 'It depends on the model. The Tab S9, S9+, S10+, S11, S12+, and all Ultra models since the S9 have AMOLED screens, where pure black pixels emit no light, so a dark wallpaper can use less screen power. The Tab S9 FE, S9 FE+, S10 FE, S10 FE+, and S10 Lite have LCD screens with a backlight, so do not expect a battery gain from a black wallpaper there.',
      },
      {
        q: 'Can I use a separate wallpaper for Samsung DeX on an external monitor?',
        a: "On versions before One UI 8, yes: the DeX desktop has its own wallpaper setting. Samsung redesigned DeX in One UI 8, and its current help does not describe the wallpaper steps, so check your tablet's home screen after you change it. A 3840x2160 landscape file fits most external monitors.",
      },
    ],
    match: (wp) =>
      !isMotivationItem(wp) &&
      wp.data.orientation === 'landscape' &&
      wp.data.width >= 3840 &&
      wp.data.width / wp.data.height <= 1.95,
    priority: (wp) =>
      (wp.data.tags.includes('amoled') || wp.data.tags.includes('oled') ? 3 : 0) +
      (wp.data.tags.includes('minimal') || wp.data.category === 'dark' ? 1 : 0),
  },
  {
    slug: 'apple-watch',
    group: 'phones-tablets',
    name: 'Apple Watch',
    resolutionBadge: '416×496 · OLED Watch Faces',
    countSuffix: 'OLED watch face picks',
    parentBreadcrumb: { href: '/devices/', label: 'Devices' },
    h1: 'Apple Watch Wallpaper Ideas (Series 10, Ultra & OLED Faces)',
    seoTitle: 'Free Apple Watch Wallpapers: Minimal & Dark OLED Faces',
    seoDescription: (n) =>
      `Download ${n} free Apple Watch wallpaper ideas with clean dark OLED contrast, bold focal subjects, and uncluttered time zones for Series 10 & Ultra.`,
    intro:
      'A smartwatch display is barely two inches tall, so busy landscapes turn into muddy clutter the moment watchOS places digital numerals and complications on top. Every vertical wallpaper here is picked for high-contrast OLED clarity, deep pure-black edges that blend invisibly into the bezel, and clean upper or lower space so the time stays readable at a quick glance in sunlight or dark rooms.',
    tipsHeading: 'Set a sharp custom photo watch face in under a minute',
    tipsLead:
      'Sync your favorite dark OLED scenes through the iPhone Watch app and keep numerals legible over complications.',
    relatedLinks: [
      { href: '/guides/smartwatch-ereader-wallpaper/', label: 'Smartwatch & e-reader wallpaper guide' },
      { href: '/phone/amoled/', label: 'AMOLED vertical wallpapers' },
      { href: '/collections/pure-black-amoled-essentials/', label: 'Pure Black AMOLED Essentials' },
      { href: '/devices/iphone-pro-max/', label: 'Matching iPhone Pro Max wallpapers' },
    ],
    faqs: [
      {
        q: 'How do I set a downloaded image as my Apple Watch wallpaper?',
        a: 'Save the vertical image to your iPhone Photos app, open it, tap Share -> Create Watch Face -> Photos Watch Face, adjust time position (Top or Bottom) and complications, then tap Add to sync it straight to your watch.',
      },
      {
        q: 'Why do pure black OLED wallpapers look best on Apple Watch Series 10 and Ultra?',
        a: 'True #000000 black pixels switch completely off on the Apple Watch OLED screen, making the wallpaper merge cleanly into the dark glass bezel while reducing Always-On Display battery draw.',
      },
      {
        q: 'What image resolution works best for an Apple Watch Photos face?',
        a: 'Apple Watch screens range from 368x448 up to 416x496 (Series 10 46mm) and 410x502 (Ultra 2). Any sharp vertical portrait wallpaper on PrettyScreens scales down cleanly in the Photos face cropper without pixelation.',
      },
    ],
    match: (wp) =>
      !isMotivationItem(wp) &&
      wp.data.orientation === 'portrait' &&
      (wp.data.tags.includes('amoled') ||
        wp.data.tags.includes('oled') ||
        wp.data.tags.includes('minimal') ||
        wp.data.category === 'dark' ||
        wp.data.category === 'space' ||
        wp.data.category === 'abstract'),
    priority: (wp) =>
      (wp.data.tags.includes('amoled') || wp.data.tags.includes('oled') ? 3 : 0) +
      (wp.data.tags.includes('minimal') ? 1 : 0),
  },
];

// ---- Hub Filtering & Discovery Helpers ----------------------------------------------------

export function filter4kHubWallpapers<T extends WallpaperLike>(hub: MatrixHubDef, pool: T[]): T[] {
  return pool.filter((wp) => {
    if (isMotivationItem(wp)) return false;
    const okFormat = hub.allowWide4k
      ? wp.data.orientation === 'landscape' && wp.data.width >= 3840
      : isTrue4kWallpaper(wp);
    if (!okFormat) return false;
    return hub.match(wp);
  });
}

export function filterPhoneHubWallpapers<T extends WallpaperLike>(hub: MatrixHubDef, pool: T[]): T[] {
  return pool.filter((wp) => {
    if (isMotivationItem(wp)) return false;
    if (wp.data.orientation !== 'portrait') return false;
    return hub.match(wp);
  });
}

export function filterDeviceHubWallpapers<T extends WallpaperLike>(hub: DeviceHubDef, pool: T[]): T[] {
  return pool.filter((wp) => {
    if (isMotivationItem(wp)) return false;
    return hub.match(wp);
  });
}

export function getBuilt4kHubs<T extends WallpaperLike>(
  pool: T[],
  minItems = MIN_HUB_WALLPAPERS,
): { hub: MatrixHubDef; items: T[] }[] {
  return FOURK_HUBS.map((hub) => ({ hub, items: filter4kHubWallpapers(hub, pool) })).filter(
    ({ items }) => items.length >= minItems,
  );
}

export function getBuiltPhoneHubs<T extends WallpaperLike>(
  pool: T[],
  minItems = MIN_HUB_WALLPAPERS,
): { hub: MatrixHubDef; items: T[] }[] {
  return PHONE_HUBS.map((hub) => ({ hub, items: filterPhoneHubWallpapers(hub, pool) })).filter(
    ({ items }) => items.length >= minItems,
  );
}

export function getBuiltDeviceHubs<T extends WallpaperLike>(
  pool: T[],
  minItems = MIN_HUB_WALLPAPERS,
): { hub: DeviceHubDef; items: T[] }[] {
  return DYNAMIC_DEVICE_HUBS.map((hub) => ({ hub, items: filterDeviceHubWallpapers(hub, pool) })).filter(
    ({ items }) => items.length >= minItems,
  );
}

/** Drop links pointing to /4k/[slug]/ or /phone/[slug]/ hubs that are currently below MIN_HUB_WALLPAPERS. */
export function filterLiveHubLinks(
  links: HubLink[],
  active4kSlugs: ReadonlySet<string>,
  activePhoneSlugs: ReadonlySet<string>,
): HubLink[] {
  return links.filter((link) => {
    const m4k = /^\/4k\/([a-z0-9-]+)\/$/.exec(link.href);
    if (m4k) return active4kSlugs.has(m4k[1]);
    const mPhone = /^\/phone\/([a-z0-9-]+)\/$/.exec(link.href);
    if (mPhone) return activePhoneSlugs.has(mPhone[1]);
    return true;
  });
}

/** Pick the strongest upward /4k/[slug]/ or /phone/[slug]/ hub link for an individual wallpaper page. */
export function resolveWallpaperHubLink(
  wp: WallpaperLike,
  active4kSlugs: ReadonlySet<string>,
  activePhoneSlugs: ReadonlySet<string>,
): HubLink | null {
  if (isMotivationItem(wp)) return null;
  const cat = (wp.data.category || '').toLowerCase();
  const fam = getWallpaperFamily(wp);

  if (wp.data.orientation === 'portrait') {
    const candidates: [string, string][] = [
      [cat, `${titleLabel(cat)} Phone Wallpapers`],
      ...(isAmoledWallpaper(wp) ? ([['amoled', 'AMOLED Phone Wallpapers']] as [string, string][]) : []),
      [fam, `${titleLabel(fam)} Phone Wallpapers`],
    ];
    for (const [slug, label] of candidates) {
      if (slug && activePhoneSlugs.has(slug)) {
        return { href: `/phone/${slug}/`, label };
      }
    }
    return { href: '/phone/', label: 'Phone Wallpapers' };
  }

  if (wp.data.orientation === 'landscape' && wp.data.width / Math.max(1, wp.data.height) >= 4.4) {
    return { href: '/devices/triple-monitor/', label: 'Triple Monitor 48:9 Wallpapers' };
  }

  if (wp.data.orientation === 'landscape' && (isTrue4kWallpaper(wp) || wp.data.width >= 3840)) {
    const candidates: [string, string][] = [
      [cat, `${titleLabel(cat)} 4K Wallpapers`],
      ...(isAmoledWallpaper(wp) ? ([['oled', 'OLED 4K Wallpapers']] as [string, string][]) : []),
      [fam, `${titleLabel(fam)} 4K Wallpapers`],
    ];
    for (const [slug, label] of candidates) {
      if (slug && active4kSlugs.has(slug)) {
        return { href: `/4k/${slug}/`, label };
      }
    }
    return { href: '/4k/', label: '4K UHD Wallpapers' };
  }

  return null;
}

function titleLabel(slug: string): string {
  if (slug === 'oled') return 'OLED';
  if (slug === 'amoled') return 'AMOLED';
  return slug.replace(/(^|-)\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');
}

// ---- Category & Color CTR Titles & Meta Descriptions (46–54 / 125–158 chars) --------------

export const CATEGORY_SEO_TITLES: Record<string, string> = {
  nature: 'Free Nature Wallpapers: 4K Landscapes & Lock Screens',
  minimal: 'Free Minimalist Wallpapers: Clean 4K Desk & Phone',
  dark: 'Free Dark & OLED Wallpapers: 4K Desktop & Phone',
  abstract: 'Free Abstract 4K Wallpapers: Fluted Glass & Chrome',
  space: 'Free 4K Space & Astronomy Wallpapers: AMOLED & PC',
  architecture: 'Free Architecture Wallpapers: 4K Concrete & Minimal',
  cars: 'Free 4K Car Wallpapers: Supercars, GT & Dual 32:9',
  sports: 'Free 4K Sports Wallpapers: Courts, Tracks & Stadiums',
  motivation: 'Free Motivational Quote Wallpapers: 4K & Lock Screen',
};

export const COLOR_SEO_TITLES: Record<string, string> = {
  black: 'Free Black Wallpapers: True 4K, Pure AMOLED & Phone',
  green: 'Free Green Wallpapers: Sage, Emerald & Forest in 4K',
  blue: 'Free Blue Wallpapers: Midnight Navy, Ocean & 4K Sky',
  purple: 'Free Purple & Violet Wallpapers: 4K, AMOLED & Phone',
  pink: 'Free Pink & Rose Aesthetic Wallpapers: 4K & Phone',
  red: 'Free Red & Crimson Wallpapers: Dark 4K, OLED & Phone',
  white: 'Free White & Cream Minimal Wallpapers: 4K & Phone',
  gray: 'Free Gray & Matte Slate Wallpapers: 4K Work & Phone',
  orange: 'Free Warm Amber & Terracotta Wallpapers: 4K & Phone',
};

export function buildCategoryCtrDescription(category: string, count: number, count4k: number): string {
  const key = category.toLowerCase();
  const tier = count4k > 0 ? ` (${count4k} true 4K)` : '';
  const map: Record<string, string> = {
    nature: 'Download free 4K and QHD+ nature wallpapers: misty Nordic fjords, golden alpine peaks, emerald forests, and calm lakes checked at 100% zoom, no sign-up.',
    minimal: 'Download free minimalist 4K desktop and QHD+ phone wallpapers: warm limewash plaster, wabi-sabi ceramics, and calm negative space with zero watermarks.',
    dark: 'Download free dark aesthetic and pure-black AMOLED wallpapers in true 4K, ultrawide, and QHD+ phone sizes. Low night glare, crisp icons, no watermarks.',
    abstract: 'Download free abstract 4K desktop and QHD+ phone wallpapers: tactile fluted Murano glass, liquid chrome waves, and dark macro textures, zero sign-up.',
    space: 'Download free true 4K and pure-black AMOLED space wallpapers: deep-sky nebulae, ringed planets, lunar horizons, and starry skies with zero watermarks.',
    architecture: 'Download free 4K and QHD+ architectural wallpapers: brutalist concrete monoliths, sunlit Mediterranean arches, and quiet Kyoto timber interiors.',
    cars: 'Download free 4K, ultrawide 21:9, dual 32:9, and phone car wallpapers: modern supercars, hypercars, alpine coupes, and wet night drives with zero watermarks.',
    sports: 'Download free editorial 4K and phone sports wallpapers: red-clay tennis courts, misty alpine road cycling, morning pools, and stadium night lights.',
    motivation: 'Download free motivational quote wallpapers for phone lock screens and 4K desktops: Stoic wisdom and discipline reminders placed clear of your clock.',
  };
  return (
    map[key] ??
    `Download ${count} free ${key} wallpapers${tier} for 4K desktop monitors and QHD+ phones. Checked at 100% zoom with zero watermarks or sign-up.`
  );
}

export function buildColorCtrDescription(family: string, label: string, count: number, count4k: number): string {
  const tier = count4k > 0 ? ` (${count4k} true 4K)` : '';
  const map: Record<string, string> = {
    black: 'Download free black and pitch-dark #000000 AMOLED wallpapers for iPhone, Android, and 4K OLED monitors. Save battery and keep icons crisp, no sign-up.',
    blue: 'Download free midnight navy, twilight indigo, glacier, and ocean blue wallpapers for 4K desktop monitors and QHD+ phone lock screens. Zero watermarks.',
    green: 'Download free emerald, sage, matcha, and misty forest green wallpapers in native 4K and QHD+ phone sizes. Calm eye-friendly palettes, zero watermarks.',
    white: 'Download free off-white, warm alabaster, sunlit linen, and snowy minimal wallpapers built for bright Light Mode 4K desktops, MacBooks, and phones.',
    purple: 'Download free deep amethyst, royal violet, twilight alpine, and purple AMOLED wallpapers in native 4K, 21:9 ultrawide, and QHD+ phone resolutions.',
    pink: 'Download free blush rose, pastel sunset, botanical camellia, and Murano pink glass wallpapers for QHD+ phone lock screens and 4K desktop monitors.',
    red: 'Download free deep crimson, cherry automotive, autumn maple, and red-black AMOLED wallpapers in true 4K desktop and QHD+ phone sizes. No watermarks.',
    orange: 'Download free golden-hour desert, warm amber, copper eclipse, and terracotta wallpapers in native 4K desktop and QHD+ smartphone sizes. No sign-up.',
    gray: 'Download free neutral slate, brushed titanium, concrete, and monochrome gray wallpapers in native 4K and QHD+ for calm, color-accurate workspaces.',
  };
  return (
    map[family.toLowerCase()] ??
    `Download ${count} free ${label.toLowerCase()} color wallpapers${tier} for 4K desktop monitors and QHD+ phones. Checked at 100% zoom, zero watermarks.`
  );
}

// ---- Top 25 TAG_OVERRIDES for src/pages/tag/[tag].astro -----------------------------------

export const TOP_TAG_OVERRIDES: Record<string, TagSeoOverride> = {
  aesthetic: {
    title: 'Aesthetic Wallpapers – Calm 4K Desktop & Phone Picks',
    description: (n, n4k) =>
      `Download ${n} free aesthetic wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: sunlit plaster, matcha linen, fluted glass, and cozy calm for desktop & phone. No login.`,
    collections: [
      { href: '/collections/aesthetic-phone-wallpapers/', label: 'Aesthetic Phone Collection' },
      { href: '/collections/cozy-aesthetic-desktop/', label: 'Cozy & Editorial Aesthetic Desktop' },
      { href: '/collections/warm-neutral-beige-aesthetic/', label: 'Warm Neutral & Beige' },
    ],
  },
  amoled: {
    title: 'AMOLED Wallpapers – Pure Black #000000 4K & Phone',
    description: (n, n4k) =>
      `Browse ${n} free AMOLED wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''} with true #000000 blacks to save OLED battery and boost clock contrast. Zero watermarks.`,
    collections: [
      { href: '/collections/pure-black-amoled-essentials/', label: 'Pure Black AMOLED Essentials' },
      { href: '/collections/amoled-dark/', label: 'AMOLED & Pitch Black' },
      { href: '/phone/amoled/', label: 'AMOLED Phone Hub' },
    ],
  },
  oled: {
    title: 'OLED Wallpapers – High-Contrast 4K Monitors & Phones',
    description: (n, n4k) =>
      `Download ${n} free OLED wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''} built for deep blacks, crisp highlights, and low-glare night viewing. Zero watermarks.`,
    collections: [
      { href: '/4k/oled/', label: 'OLED 4K Desktop Hub' },
      { href: '/collections/oled-gaming-desktop-4k/', label: 'OLED & Dark Gaming 4K' },
      { href: '/collections/pure-black-amoled-essentials/', label: 'Pure Black AMOLED Essentials' },
    ],
  },
  dark: {
    title: 'Dark Wallpapers – Low-Glare 4K Desktop & OLED Phone',
    description: (n, n4k) =>
      `Explore ${n} free dark wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''} with rich shadows and calm icon contrast for OLED phones and night desks. No sign-up.`,
    collections: [
      { href: '/4k/dark/', label: 'Dark 4K Desktop' },
      { href: '/phone/dark/', label: 'Dark Phone Wallpapers' },
      { href: '/collections/dark-mode-lock-screens/', label: 'Dark Mode Lock Screens' },
    ],
  },
  minimal: {
    title: 'Minimal Wallpapers – Clean 4K Desktop & Phone Sets',
    description: (n, n4k) =>
      `Download ${n} free minimal wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: calm geometry, uncluttered space, and crisp icons for desktop & phone. No login.`,
    collections: [
      { href: '/collections/calm-minimal/', label: 'Calm & Minimal' },
      { href: '/collections/minimal-work-desktop/', label: 'Minimal Work Desktop' },
      { href: '/4k/minimal/', label: 'Minimal 4K Desktop' },
    ],
  },
  night: {
    title: 'Night Wallpapers – Moody 4K Streets, Stars & Dusk',
    description: (n, n4k) =>
      `Browse ${n} free night wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: moonlit landscapes, rainy lantern alleys, and twilight horizons for desktop & phone.`,
    collections: [
      { href: '/4k/night/', label: 'Night 4K Desktop' },
      { href: '/phone/night/', label: 'Night Phone Wallpapers' },
      { href: '/collections/moody-rain-night-reflections/', label: 'Moody Rain & Night Reflections' },
    ],
  },
  cars: {
    title: 'Car Wallpapers – Rainy Night 4K Coupes & Classics',
    description: (n, n4k) =>
      `Download ${n} free car wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: classic 80s & 90s coupes in wet garages, misty harbors, and dusk rain. Zero watermarks.`,
    collections: [
      { href: '/collections/cinematic-night-cars-4k/', label: 'Cinematic Night Cars 4K' },
      { href: '/4k/cars/', label: 'Car 4K Desktop Hub' },
    ],
  },
  gaming: {
    title: 'Gaming Wallpapers – Sharp 4K OLED & Dark Setups',
    description: (n, n4k) =>
      `Download ${n} free gaming wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''} for OLED monitors and dark desks: anodized carbon, moody scenes, zero neon clutter.`,
    collections: [
      { href: '/collections/oled-gaming-desktop-4k/', label: 'OLED & Dark Gaming 4K' },
      { href: '/4k/gaming/', label: 'Gaming 4K Desktop Hub' },
      { href: '/devices/odyssey-g9/', label: 'Odyssey G9 49" Hub' },
    ],
  },
  mountains: {
    title: 'Mountain Wallpapers – Crisp 4K Alpine Peaks & Phone',
    description: (n, n4k) =>
      `Browse ${n} free mountain wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: misty Dolomites, snow ridges, and alpine lakes for 4K monitors & phones. No sign-up.`,
    collections: [
      { href: '/4k/mountains/', label: 'Mountain 4K Desktop' },
      { href: '/phone/mountains/', label: 'Mountain Phone Wallpapers' },
      { href: '/collections/nordic-nature/', label: 'Nordic & Wild Nature' },
    ],
  },
  forest: {
    title: 'Forest Wallpapers – Misty Pine & Moss in 4K & Phone',
    description: (n, n4k) =>
      `Download ${n} free forest wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: foggy pine valleys, cedar woods, and peaceful emerald moss for desktop & phone.`,
    collections: [
      { href: '/4k/forest/', label: 'Forest 4K Desktop' },
      { href: '/phone/forest/', label: 'Forest Phone Wallpapers' },
      { href: '/collections/calm-nature-for-focus/', label: 'Calm Nature for Focus' },
    ],
  },
  rain: {
    title: 'Rain Wallpapers – Cozy Windows & Wet Nights in 4K',
    description: (n, n4k) =>
      `Explore ${n} free rain wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: rain-streaked glass, wet city reflections, and calm rainy scenes for desktop & phone.`,
    collections: [
      { href: '/collections/moody-rain-night-reflections/', label: 'Moody Rain & Night Reflections' },
      { href: '/4k/rain/', label: 'Rain 4K Desktop' },
      { href: '/phone/rain/', label: 'Rain Phone Wallpapers' },
    ],
  },
  space: {
    title: 'Space Wallpapers – 4K Planets, Eclipses & Nebulae',
    description: (n, n4k) =>
      `Download ${n} free space wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: orbital Earth horizons, Saturn rings, and deep-black OLED cosmos. Zero watermarks.`,
    collections: [
      { href: '/collections/deep-space-cosmos/', label: 'Deep Space & Cosmos' },
      { href: '/4k/space/', label: 'Space 4K Desktop' },
      { href: '/phone/space/', label: 'Space Phone Wallpapers' },
    ],
  },
  architecture: {
    title: 'Architecture Wallpapers – Brutalist & Minimal 4K',
    description: (n, n4k) =>
      `Browse ${n} free architecture wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: brutalist concrete, travertine arches, and spiral stairwells. Zero watermarks.`,
    collections: [
      { href: '/collections/architectural-light-brutalism/', label: 'Architectural Light & Brutalism' },
      { href: '/collections/brutalist-dark-architecture-4k/', label: 'Brutalist Dark Architecture 4K' },
      { href: '/4k/architecture/', label: 'Architecture 4K Desktop' },
    ],
  },
  cozy: {
    title: 'Free Cozy Wallpapers: Warm 4K Backgrounds & Phone',
    description: (n, n4k) =>
      `Download ${n} free cozy background wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: warm lamp light, rainy windows, and calm autumn interiors. Zero watermarks.`,
    collections: [
      { href: '/collections/cozy-aesthetic-desktop/', label: 'Cozy & Editorial Aesthetic Desktop' },
      { href: '/collections/cozy-winter-desktop/', label: 'Cozy Winter Desktop' },
      { href: '/collections/warm-golden-hour/', label: 'Warm & Golden Hour' },
    ],
  },
  warm: {
    title: 'Free Warm Wallpapers: Golden Hour, Amber & Cozy 4K',
    description: (n, n4k) =>
      `Browse ${n} free warm aesthetic wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: golden-hour light, amber sunsets, and terracotta minimalism for desktop & phone.`,
    collections: [
      { href: '/collections/warm-golden-hour/', label: 'Warm & Golden Hour' },
      { href: '/collections/warm-neutral-beige-aesthetic/', label: 'Warm Neutral & Beige' },
      { href: '/collections/cozy-aesthetic-desktop/', label: 'Cozy & Editorial Aesthetic Desktop' },
    ],
  },
  winter: {
    title: 'Winter Wallpapers – Snowy Peaks & Calm 4K Scenes',
    description: (n, n4k) =>
      `Download ${n} free winter wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: snow-dusted pines, blue-hour glaciers, and cozy frosted windows for desktop & phone.`,
    collections: [
      { href: '/collections/cozy-winter-desktop/', label: 'Cozy Winter Desktop' },
      { href: '/winter/', label: 'Winter Seasonal Hub' },
    ],
  },
  sunrise: {
    title: 'Sunrise Wallpapers – Golden Dawn 4K & Phone Skies',
    description: (n, n4k) =>
      `Browse ${n} free sunrise wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: warm golden-hour horizons, misty valleys, and soft morning light. Zero watermarks.`,
    collections: [
      { href: '/collections/warm-golden-hour/', label: 'Warm & Golden Hour' },
      { href: '/4k/nature/', label: 'Nature 4K Desktop' },
    ],
  },
  macro: {
    title: 'Macro Wallpapers – Razor-Sharp 4K Textures & Dew',
    description: (n, n4k) =>
      `Download ${n} free macro wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: crystalline minerals, dew-covered petals, and brushed titanium checked at 100% zoom.`,
    collections: [
      { href: '/collections/tactile-craft-glass-paper/', label: 'Tactile Craft, Glass & Paper' },
      { href: '/collections/liquid-chrome-glass-textures/', label: 'Liquid Chrome & Glass' },
    ],
  },
  pink: {
    title: 'Pink Wallpapers – Blush Plaster & Rose Glass in 4K',
    description: (n, n4k) =>
      `Download ${n} free pink wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: editorial rose glass, peony macros, and pastel dusk skies for desktop & phone.`,
    collections: [
      { href: '/4k/pink/', label: 'Pink 4K Desktop' },
      { href: '/phone/pink/', label: 'Pink Phone Wallpapers' },
      { href: '/color/pink/', label: 'All Pink Wallpapers' },
    ],
  },
  purple: {
    title: 'Purple Wallpapers – Amethyst & Violet 4K & Phone',
    description: (n, n4k) =>
      `Browse ${n} free purple wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: amethyst crystal, kiln-cast violet glass, and moody twilight skies. Zero watermarks.`,
    collections: [
      { href: '/4k/purple/', label: 'Purple 4K Desktop' },
      { href: '/phone/purple/', label: 'Purple Phone Wallpapers' },
      { href: '/color/purple/', label: 'All Purple Wallpapers' },
    ],
  },
  green: {
    title: 'Green Wallpapers – Sage, Emerald & Forest 4K & Phone',
    description: (n, n4k) =>
      `Download ${n} free green wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: misty cedar forests, matcha linen, and calm moss gardens for desktop & phone.`,
    collections: [
      { href: '/4k/green/', label: 'Green 4K Desktop' },
      { href: '/phone/green/', label: 'Green Phone Wallpapers' },
      { href: '/collections/sage-green-botanical-aesthetic/', label: 'Sage Green & Botanical' },
    ],
  },
  blue: {
    title: 'Blue Wallpapers – Ocean, Twilight & Cobalt 4K & Phone',
    description: (n, n4k) =>
      `Browse ${n} free blue wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: calm cobalt skies, alpine glaciers, and deep ocean horizons for desktop & phone.`,
    collections: [
      { href: '/4k/blue/', label: 'Blue 4K Desktop' },
      { href: '/phone/blue/', label: 'Blue Phone Wallpapers' },
      { href: '/color/blue/', label: 'All Blue Wallpapers' },
    ],
  },
  black: {
    title: 'Black Wallpapers – Pitch-Black OLED 4K & Phone',
    description: (n, n4k) =>
      `Download ${n} free black wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: obsidian minimalism, matte stone, and pure-black OLED backgrounds. No sign-up.`,
    collections: [
      { href: '/4k/black/', label: 'Black 4K Desktop' },
      { href: '/phone/black/', label: 'Black Phone Wallpapers' },
      { href: '/collections/amoled-dark/', label: 'AMOLED & Pitch Black' },
    ],
  },
  ultrawide: {
    title: 'Ultrawide Wallpapers – 21:9 & 32:9 Native Panoramas',
    description: (n, n4k) =>
      `Download ${n} free ultrawide wallpapers${n4k > 0 ? ` (${n4k} at 3840w+)` : ''} for 3440×1440, 3840×1600, and 5120×1440 curved monitors. Zero watermarks.`,
    collections: [
      { href: '/devices/ultrawide-34-inch/', label: '34-inch Ultrawide 21:9 Hub' },
      { href: '/collections/dual-monitor-panoramas/', label: 'Dual-Monitor & Ultrawide Panoramas' },
      { href: '/ultrawide/', label: 'All Ultrawide Wallpapers' },
    ],
  },
  'dual-monitor': {
    title: 'Dual Monitor Wallpapers – 5120×1440 & 3840×1080 32:9',
    description: (n) =>
      `Download ${n} free native 32:9 dual-monitor wallpapers (5120×1440 & 3840×1080) with bezel-safe continuous horizons. Sharp at 100% zoom, no sign-up.`,
    collections: [
      { href: '/devices/dual-monitor/', label: 'Dual Monitor 32:9 Hub' },
      { href: '/devices/odyssey-g9/', label: 'Odyssey G9 49" Hub' },
      { href: '/tools/dual-monitor-splitter/', label: 'Dual-Monitor Splitter' },
      { href: '/collections/dual-monitor-panoramas/', label: 'Dual-Monitor Panoramas' },
    ],
  },
  // Title and description repeat what the tag page builds by default; only the links are added.
  '32-9': {
    title: '32:9 Wallpapers – Free 4K Desktop Backgrounds',
    description: (n, n4k) =>
      `${n} free 32:9 wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''} for desktop. Sharp, full-resolution downloads sized for your screen, no watermarks or sign-up.`,
    collections: [
      { href: '/devices/dual-monitor/', label: 'Dual Monitor 32:9 Hub' },
      { href: '/devices/odyssey-g9/', label: 'Odyssey G9 49" Hub' },
      { href: '/tools/dual-monitor-splitter/', label: 'Dual-Monitor Splitter' },
      { href: '/guides/ultrawide/', label: 'Ultrawide Wallpaper Guide' },
    ],
  },
  botanical: {
    title: 'Botanical Wallpapers – Sage Leaves, Moss & Glass 4K',
    description: (n, n4k) =>
      `Explore ${n} free botanical wallpapers${n4k > 0 ? ` (${n4k} in 4K)` : ''}: eucalyptus stems, Kyoto moss gardens, fluted plant glass, and calm foliage.`,
    collections: [
      { href: '/collections/sage-green-botanical-aesthetic/', label: 'Sage Green & Botanical' },
      { href: '/4k/green/', label: 'Green 4K Desktop' },
      { href: '/phone/green/', label: 'Green Phone Wallpapers' },
    ],
  },
};
