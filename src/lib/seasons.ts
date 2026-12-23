import type { CollectionEntry } from 'astro:content';

type Wp = CollectionEntry<'wallpapers'>;

/**
 * Seasonal landing pages (/winter/, /christmas/, /new-year/, /spring/, /halloween/).
 * A page is built only when at least MIN_ITEMS wallpapers match, so new seasons appear on
 * their own once wallpapers with the right tags are added (tags first, then careful keywords).
 */
export interface Season {
  slug: string;
  /** Short name used in links, e.g. "Winter" */
  name: string;
  title: string;
  description: string;
  h1: string;
  /** 2–3 paragraphs, 150–250 words in total */
  intro: string[];
  /** 3 short practical tips (lock screen vs home screen, dark UI, scheduling) shown as a list */
  tips: string[];
  /** Exact tags that put a wallpaper on the page */
  tags: string[];
  /** Optional keyword match on title/description/tags (after `ignore` phrases are removed) */
  keywords?: RegExp;
  /** Phrases that look seasonal but are not (series names, materials) */
  ignore?: RegExp;
  /** Months (1–12) in which the homepage links to the page */
  months: number[];
  related: { href: string; label: string }[];
  faqs?: { q: string; a: string }[];
}

export const MIN_ITEMS = 6;

export const SEASONS: Season[] = [
  {
    slug: 'winter',
    name: 'Winter',
    title: 'Free Winter 4K Wallpapers: Snowy Peaks & Lock Screens',
    description:
      'Download free winter wallpapers in true 4K and QHD+ phone sizes: snowy alpine villages, frozen aurora lakes, and cozy frosted cabin windows, no login.',
    h1: 'Winter wallpapers',
    intro: [
      'Cold light is one of the best things that can happen to a screen. Snow reflects the sky, so winter scenes carry soft blues and clean whites that sit calmly behind icons and windows, while a night sky over a frozen fjord gives dark-mode setups a deep, quiet background with one bright accent.',
      'This page collects every wallpaper on the site with snow, ice, glaciers or the northern lights in it: alpine ridges at blue hour, icebergs drifting in a glacier lagoon, aurora curtains over the Lofoten islands. Desktop images are 16:9 and at least 2560 pixels wide, most of them native 4K; phone versions are tall 2K files that leave room for the clock on the lock screen.',
      'Tip: bright snowy images work best on light themes and with dark text widgets, while aurora and night scenes suit OLED phones, where the black sky costs almost no battery. Use the Phone or Desktop filter above the pictures to see only the shape you need.',
    ],
    tips: [
      'Lock screen: pick a tall image with calm sky or snow at the top, so the clock stays readable.',
      'Home screen: choose darker winter scenes, because white icon labels disappear on bright snow.',
      'Dark mode: aurora and night shots match dark UI and save battery on OLED screens.',
    ],
    tags: ['winter', 'snow', 'snowy', 'ice', 'glacier', 'aurora', 'northern lights', 'christmas'],
    keywords: /\b(winter|snow|snowy|snowfield|snow-capped|iceberg|icebergs|glacier lagoon|glacier peak|aurora|northern lights|frozen|blizzard)\b/i,
    ignore: /\b(slate glacier|frosted glass|ice blue|frozen(?:\s+[a-z-]+){0,3}\s+(?:moon|exoplanet|planet))\b/gi,
    months: [11, 12, 1, 2],
    related: [
      { href: '/collections/cozy-winter-desktop/', label: 'Cozy Winter Desktop collection' },
      { href: '/category/nature/', label: 'Nature wallpapers' },
      { href: '/amoled/', label: 'AMOLED wallpapers' },
      { href: '/guides/amoled-battery/', label: 'Do black wallpapers save battery?' },
    ],
  },
  {
    slug: 'christmas',
    name: 'Christmas',
    title: 'Free Christmas Wallpapers – Cozy 4K Desktop & Phone',
    description:
      'Free Christmas wallpapers for desktop and phone: warm lights, snowy evenings and quiet festive scenes. 4K and phone sizes, no watermarks, no sign-up.',
    h1: 'Christmas wallpapers',
    intro: [
      'Most Christmas backgrounds shout: glitter, cartoon reindeer, text that covers half the screen. The ones here are quieter. Warm window light on a snowy evening, a single tree, soft bokeh in deep red and gold — festive enough to feel the season, calm enough to keep on your desktop all December.',
      'Every image is made for real screens: 16:9 desktop files up to 4K, and tall phone versions with empty space at the top for the lock-screen clock. Colours stay dark or muted, so icons and widgets remain easy to read.',
      'When the holidays are over, the winter collection keeps the cold, clear mood without the decorations.',
    ],
    tips: [
      'Lock screen: warm-light scenes with an empty top third let the clock and notifications sit on a clean area.',
      'Home screen: dark red and green scenes keep icon labels readable; skip bright, busy ones.',
      'Set it in the first week of December and swap to the winter page after the holidays.',
    ],
    tags: ['christmas', 'xmas', 'holiday', 'festive', 'christmas lights'],
    months: [11, 12],
    related: [
      { href: '/winter/', label: 'Winter wallpapers' },
      { href: '/motivation/2027-goals/', label: 'Make a 2027 goals wallpaper' },
      { href: '/calendar/', label: 'Make a 2027 calendar wallpaper' },
      { href: '/guides/iphone/', label: 'How to set a wallpaper on iPhone' },
    ],
  },
  {
    slug: 'new-year',
    name: 'New Year',
    title: 'Free New Year 2027 Wallpapers: 4K Desktop & Phone',
    description:
      'Download free New Year 2027 wallpapers for iPhone, Android, and 4K desktop: midnight fireworks, golden bokeh, and dark OLED lock screens, no login.',
    h1: 'New Year wallpapers',
    intro: [
      'A new year is a good excuse to change the one picture you look at most often. This collection mixes celebration and calm: fireworks over a dark skyline, golden sparks on black, and clean minimal designs that feel like an empty page.',
      'Desktop files are 16:9 and up to 4K; phone versions are tall 2K images with space for the clock. Dark, high-contrast scenes look especially good on OLED phones.',
      'Looking for something that lasts past January? Try the minimal and dark collections linked below.',
    ],
    tips: [
      'Lock screen: fireworks on black look best here, because the bright sparks stay away from the clock.',
      'Home screen: pick a minimal, quiet design for icons; save the busy fireworks for the lock screen.',
      'Starting a goals list for 2027? Turn it into your wallpaper with the goals maker linked below.',
    ],
    tags: ['new-year', 'new year', 'fireworks', 'celebration'],
    months: [12, 1],
    related: [
      { href: '/motivation/2027-goals/', label: 'Make a 2027 goals wallpaper' },
      { href: '/calendar/', label: 'Make a 2027 calendar wallpaper' },
      { href: '/motivation/', label: 'Motivation wallpapers' },
      { href: '/minimal/', label: 'Minimal wallpapers' },
      { href: '/dark/', label: 'Dark wallpapers' },
    ],
  },
  {
    slug: 'spring',
    name: 'Spring',
    title: 'Spring Wallpapers – Blossoms & Fresh Green in 4K',
    description:
      'Free spring wallpapers for desktop and phone: cherry blossoms, fresh green hills and soft morning light. 4K and phone sizes, no watermarks.',
    h1: 'Spring wallpapers',
    intro: [
      'Spring is the season of soft colour: pale pink blossoms, fresh green hills and hazy morning light. These wallpapers bring that lightness to the screen without turning it into a postcard.',
      'Desktop images are 16:9 and up to 4K; phone versions are tall 2K files with room for the lock-screen clock. Light scenes pair well with light themes and dark widget text.',
      'For darker setups, the nature category has the same landscapes at dusk and at night.',
    ],
    tips: [
      'Lock screen: light blossom scenes work well, but switch the clock to a dark colour if it gets lost.',
      'Home screen: choose images with one calm area, so pink branches do not fight with icons.',
      'Dark mode: use the evening or dusk versions from the nature category instead of bright daylight.',
    ],
    tags: ['spring', 'blossom', 'cherry blossom', 'sakura'],
    months: [3, 4, 5],
    related: [
      { href: '/category/nature/', label: 'Nature wallpapers' },
      { href: '/light/', label: 'Light wallpapers' },
    ],
  },
  {
    slug: 'summer',
    name: 'Summer',
    title: 'Free Summer Wallpapers: 4K Coast, Lagoons & Phone',
    description:
      'Download free summer wallpapers in true 4K and QHD+ phone sizes: turquoise lagoons, sunlit coasts, and warm golden-hour skies. Zero watermarks.',
    h1: 'Summer wallpapers',
    intro: [
      'Warm daylight and open horizons bring instant energy to a screen without turning it into a crowded travel poster. This summer collection gathers sunlit wildflower meadows, turquoise lagoons, Mediterranean olive groves and golden-hour lavender fields shot with clean framing so icons and widgets stay easy to scan.',
      'Desktop images are 16:9 and up to true 4K, ready for laptops and external monitors; phone versions are tall portrait files with calm sky near the top for your lock-screen clock. Every download is free, full resolution, and watermark-free.',
      'Bright coastal and meadow scenes pair naturally with Light Mode setups, while warm sunset silhouettes and twilight water tones keep evening screens easy on the eyes.',
    ],
    tips: [
      'Lock screen: bright coastal skies leave a clean area for the clock; check it in direct sun, where glare hides pale text.',
      'Home screen: darker sunset and twilight scenes keep icon labels readable all day.',
      'Light mode setups suit the bright meadow and lagoon images; dark mode suits the sunset ones.',
    ],
    tags: ['summer', 'tropical', 'meadow', 'sunlit', 'sunflowers'],
    months: [6, 7, 8],
    related: [
      { href: '/collections/warm-golden-hour/', label: 'Warm & Golden Hour collection' },
      { href: '/category/nature/', label: 'Nature wallpapers' },
      { href: '/light/', label: 'Bright & light mode wallpapers' },
      { href: '/4k/', label: 'True 4K wallpapers' },
    ],
    faqs: [
      {
        q: 'Which summer wallpapers stay readable behind bright phone lock-screen clocks?',
        a: 'Choose tall coastal skies, soft morning horizons, or twilight water scenes with uncluttered space in the upper third so white or dark clock digits stay sharp even in outdoor sunlight.',
      },
      {
        q: 'Are all summer desktop wallpapers true 4K resolution?',
        a: 'Yes. Desktop summer scenes are available up to native 3840x2160 UHD (and downscaled 1440p/1080p sizes), checked at 100% zoom with zero watermarks or sign-up.',
      },
      {
        q: 'Do bright summer wallpapers work well with Light Mode and Dark Mode?',
        a: 'Turquoise lagoons and sunlit meadows pair naturally with Light Mode desktops, while warm golden-hour silhouettes and dusk coasts keep Dark Mode icons comfortable at night.',
      },
    ],
  },
  {
    slug: 'halloween',
    name: 'Halloween',
    title: 'Halloween Wallpapers – Moody Autumn Nights in 4K',
    description:
      'Free Halloween wallpapers for desktop and phone: misty forests, orange moons and moody autumn nights. 4K and phone sizes, no watermarks.',
    h1: 'Halloween wallpapers',
    intro: [
      'Halloween backgrounds do not need cartoon ghosts. The ones collected here rely on mood instead: fog between dark trees, an orange moon over a silent field, candle-warm light against deep black.',
      'Desktop files are 16:9 and up to 4K; phone versions are tall 2K images. The dark palettes suit dark mode and OLED screens.',
      'After October, the dark collection keeps the same atmosphere all year.',
    ],
    tips: [
      'Lock screen: fog and moon scenes give a clean dark area for the clock and notifications.',
      'Home screen: very dark images keep icon labels readable and look best in dark mode.',
      'On OLED phones the deep black areas switch pixels off, so moody scenes also save battery.',
    ],
    tags: ['halloween', 'spooky', 'pumpkin'],
    months: [10],
    related: [
      { href: '/dark/', label: 'Dark wallpapers' },
      { href: '/amoled/', label: 'AMOLED wallpapers' },
    ],
  },
];

export function matchesSeason(s: Season, w: Wp): boolean {
  const tags = (w.data.tags ?? []).map((t) => t.toLowerCase());
  if (
    s.slug === 'winter' &&
    w.data.category === 'space' &&
    !tags.includes('aurora') &&
    !tags.includes('northern lights') &&
    !/\b(aurora|northern lights)\b/i.test(`${w.data.title} ${w.data.description}`)
  ) {
    return false;
  }
  if (s.tags.some((t) => tags.includes(t))) return true;
  if (!s.keywords) return false;
  let text = `${w.data.title} ${w.data.description} ${tags.join(' ')}`;
  if (s.ignore) text = text.replace(s.ignore, ' ');
  return s.keywords.test(text);
}

/** Seasons with enough wallpapers to get a page, with their items (input order kept). */
export function builtSeasons(all: Wp[]) {
  return SEASONS.map((s) => ({ s, items: all.filter((w) => matchesSeason(s, w)) })).filter(
    ({ items }) => items.length >= MIN_ITEMS,
  );
}
