import type { CollectionEntry } from 'astro:content';

export interface CuratedCollection {
  slug: string;
  title: string;
  /** Optional SEO <title> override (30–60 chars). Falls back to `${title} Wallpapers`. */
  seoTitle?: string;
  tagline: string;
  description: string;
  intro?: string;
  /** Optional FAQ block rendered with HubFaq and FAQPage JSON-LD on /collections/[slug]/. */
  faqId?: string;
  faqs?: { q: string; a: string }[];
  /** The page is built (and linked) only once this many wallpapers match. Default 1. */
  minItems?: number;
  /** Only dedicated motivation collections may include quote wallpapers (all other collections exclude /motivation/). */
  includeMotivation?: boolean;
  match: (wp: CollectionEntry<'wallpapers'>) => boolean;
  /** Optional: only pictures passing this test may be used as the cover on /collections/. */
  coverFilter?: (wp: CollectionEntry<'wallpapers'>) => boolean;
}

/** Quote wallpapers live exclusively in /motivation/ and dedicated motivation collections. */
export const isMotivationWallpaper = (wp: { data: { category: string; tags: string[] } }) =>
  wp.data.category === 'motivation' || wp.data.tags.includes('motivation');

/** Perceived brightness (0-255) of a wallpaper's dominant colour. */
export const luma = (wp: CollectionEntry<'wallpapers'>) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(wp.data.color || '');
  if (!m) return 128;
  const n = parseInt(m[1], 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
};

/** Spread between the strongest and weakest channel of the dominant colour (0-255): near 0 = grey/black. */
const chroma = (wp: CollectionEntry<'wallpapers'>) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(wp.data.color || '');
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return Math.max(...ch) - Math.min(...ch);
};

/** True when the dominant colour leans warm (red clearly above blue). */
const isWarm = (wp: CollectionEntry<'wallpapers'>) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(wp.data.color || '');
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return ((n >> 16) & 255) - (n & 255) >= 40;
};

const hasTag = (wp: CollectionEntry<'wallpapers'>, tag: string) => wp.data.tags.includes(tag);

// Whole words only (plural "s" allowed): plain substrings put "slice" into winter ("ice")
// and "moonlight" into the light collection.
const hasAny = (wp: CollectionEntry<'wallpapers'>, words: string[]) => {
  const hay = `${wp.id} ${wp.data.title} ${wp.data.category} ${wp.data.tags.join(' ')}`.toLowerCase().replace(/-/g, ' ');
  return words.some((w) => new RegExp(`\\b${w.replace(/-/g, ' ')}s?\\b`).test(hay));
};

export const COLLECTIONS: CuratedCollection[] = [
  {
    slug: 'amoled-dark',
    title: 'AMOLED & Pitch Black',
    seoTitle: 'Free Pitch-Black AMOLED Wallpapers: 4K OLED & Phone',
    tagline: 'Deep blacks and moody low-glare scenes built for OLED displays.',
    description:
      'Download free pitch-black AMOLED and obsidian dark wallpapers for OLED phones and 4K monitors. Save battery, cut night glare, and keep icons razor sharp.',
    intro:
      'Pitch-black wallpapers for OLED and AMOLED screens, where a truly black pixel is switched off and icons, widgets and text stand out sharply. The set mixes pure dark fields with obsidian textures and a few restrained accents, in both phone and desktop sizes. Use them on a night-mode phone, a dim bedroom desk or any dark-theme setup where a bright background would feel harsh.',
    match: (wp) =>
      wp.data.category === 'dark' ||
      hasAny(wp, ['amoled', 'oled', 'obsidian', 'matte-black', 'black-background']),
    // Near-black dominant colours give an empty-looking tile: the cover needs a visible lit subject.
    coverFilter: (wp) => luma(wp) < 45 && luma(wp) >= 14 && chroma(wp) >= 14,
  },
  {
    slug: 'calm-minimal',
    title: 'Calm & Minimal',
    seoTitle: 'Free Calm Minimalist Wallpapers: Clean 4K & Phone',
    tagline: 'Uncluttered geometry, soft gradients, and serene architectural forms.',
    description:
      'Download free calm minimalist wallpapers in native 4K and QHD+: quiet plaster arches, soft horizons, and uncluttered negative space with no watermarks.',
    intro:
      'Wallpapers for people who want the screen to stay quiet: soft gradients, pale arches, plain architectural forms and wide empty areas. Nothing here competes with open windows or home-screen icons, and the low-contrast palettes are gentle on tired eyes. Choose a landscape piece for a work desktop or a portrait one for a phone that should feel uncluttered.',
    match: (wp) =>
      wp.data.category === 'minimal' ||
      wp.data.category === 'architecture' ||
      hasAny(wp, ['minimal', 'minimalist', 'calm', 'pastel', 'symmetry', 'arches']),
    // Cover: a quiet, light, low-saturation scene, not a vivid aerial pattern.
    coverFilter: (wp) => luma(wp) >= 120 && chroma(wp) <= 70 && (wp.data.category === 'minimal' || wp.data.category === 'architecture'),
  },
  {
    slug: 'nordic-nature',
    title: 'Nordic & Wild Nature',
    seoTitle: 'Free Nordic Nature 4K Wallpapers: Fjords & Auroras',
    tagline: 'Misty alpine lakes, aurora fjords, basalt coasts, and misty pine forests.',
    description:
      'Download free Nordic nature wallpapers in true 4K and phone sizes: Norwegian fjords, emerald auroras, black-sand coasts, and misty cedar valleys.',
    intro:
      'Northern landscapes in high resolution: aurora over cold fjords, misty pine valleys, black-sand coasts and still mountain lakes. The colours stay cool and muted, so desktop icons remain readable while the scene still feels spacious. Pick a wide piece for a monitor, or a tall one for a phone lock screen when you want a calm outdoor mood.',
    match: (wp) =>
      wp.data.category === 'nature' ||
      hasAny(wp, ['nordic', 'alpine', 'fjord', 'aurora', 'forest', 'pine', 'iceland']),
    coverFilter: (wp) => hasAny(wp, ['nordic', 'alpine', 'fjord', 'aurora', 'pine', 'iceland']),
  },
  {
    slug: 'warm-golden-hour',
    title: 'Warm & Golden Hour',
    seoTitle: 'Warm Wallpapers – Golden Hour, Amber & Desert in 4K',
    tagline: 'Sunlit dunes, terracotta sandstone, and warm sunset light.',
    description:
      'Warm-toned wallpapers bathed in golden hour light, featuring Saharan sand dunes, sandstone arches, sunlit concrete beams, and amber twilight skies.',
    intro:
      'Warm light in every frame: sunlit dunes, terracotta sandstone, amber skies and the soft glow just before sunset. These wallpapers suit anyone who finds blue and black themes cold, and they pair well with light-mode interfaces and wooden desks. Landscape and portrait versions are both included, so the same mood can travel from monitor to phone.',
    match: (wp) => hasAny(wp, ['golden', 'desert', 'sandstone', 'terracotta', 'amber', 'sunset', 'warm', 'peach']),
    // A near-black "warm" tile (e.g. a Milky Way) is a poor cover: show a visibly sunlit, warm-coloured scene.
    coverFilter: (wp) => luma(wp) >= 95 && isWarm(wp) && hasAny(wp, ['golden', 'sunset', 'sandstone', 'terracotta', 'amber', 'peach']),
  },
  {
    slug: 'deep-space-cosmos',
    title: 'Deep Space & Cosmos',
    seoTitle: 'Space Wallpapers – 4K Planets, Nebulae & Cosmos (Free)',
    tagline: 'Orbital horizons, planetary rings, and luminous starfields.',
    description:
      'High-resolution space and astronomy wallpapers showcasing glowing Earth horizons from orbit, sunlit Saturn rings, and deep-space amber nebulae.',
    intro:
      'Space scenes for your screen: glowing Earth horizons seen from orbit, ringed planets, amber nebulae and dense starfields. Most pieces sit on dark backgrounds, so they work well on OLED displays and behind busy desktops. Choose one when you want depth and scale behind your windows rather than a flat colour.',
    match: (wp) =>
      wp.data.category === 'space' || hasAny(wp, ['space', 'nebula', 'saturn', 'orbit', 'cosmos', 'starfield', 'moon']),
    // Grey/black dominant colours make empty-looking tiles: cover must be a real space scene with visible colour.
    coverFilter: (wp) => wp.data.category === 'space' && chroma(wp) >= 24,
  },
  {
    slug: 'pure-black-amoled-essentials',
    title: 'Pure Black AMOLED Essentials',
    seoTitle: 'Pure Black #000000 AMOLED Wallpapers: Free 4K & QHD+',
    tagline: 'True deep-black backgrounds crafted for maximum OLED contrast and battery efficiency.',
    description:
      'True #000000 pure-black AMOLED wallpapers that turn off OLED subpixels for battery savings and crisp lock-screen clock contrast. Free 4K & QHD+, no login.',
    intro:
      'A tighter pick for OLED owners: backgrounds that stay close to true black, with only a thin metallic edge, a small eclipse ring or a faint neon line breaking the dark. Because most of the screen is off, they save a little battery and give the strongest contrast. Best on phones with an OLED panel, and on desktop monitors used in a dark room.',
    match: (wp) =>
      hasAny(wp, ['amoled', 'oled', 'void', 'obsidian', 'eclipse', 'matte-black']),
    // Near-black dominant colours give an empty-looking tile: the cover needs a visible lit subject.
    coverFilter: (wp) => luma(wp) < 45 && luma(wp) >= 14 && chroma(wp) >= 14,
  },
  {
    slug: 'nordic-minimalist-calm',
    title: 'Nordic Minimalist Calm',
    seoTitle: 'Nordic Minimalist Wallpapers: Misty 4K & Lock Screens',
    tagline: 'Misty fjords, pale dawn horizons, and serene Scandinavian simplicity.',
    description:
      'Free Nordic minimalist wallpapers in 4K and QHD+: misty alpine lakes, soft blue-hour twilight, quiet pine silhouettes, and calm icon-safe framing.',
    intro:
      'Scandinavian simplicity on a screen: pale dawn horizons, fog over still water, single pine silhouettes and soft twilight gradients. The tones are cold but gentle, and there is always some empty space for widgets, clocks and icons. A good fit for reading, writing or any day when you want less visual noise.',
    match: (wp) =>
      hasAny(wp, ['nordic', 'misty', 'alpine', 'foggy', 'calm', 'minimal', 'minimalist', 'pine', 'twilight']),
  },
  {
    slug: 'clean-workspace-light',
    title: 'Clean Workspace Light',
    seoTitle: 'Light Mode Workspace Wallpapers: Bright 4K Minimal',
    tagline: 'Bright, airy porcelain, stone, and daylight palettes for calm focus.',
    description:
      'Free daylight minimalist wallpapers in warm linen, ivory plaster, and travertine built for clean Light Mode 4K monitors, MacBooks, and phones.',
    intro:
      'Bright backgrounds for light-mode desktops and phones: linen, ivory, alabaster, pearl and soft pastel fields with very little contrast. They keep dark text and icons easy to read and make a daytime workspace feel airy. Use them with a white or light-grey interface, and switch to a darker collection for evening.',
    // The picture itself must be bright, whatever its tags say.
    match: (wp) =>
      luma(wp) > 120 &&
      hasAny(wp, ['light', 'ivory', 'linen', 'porcelain', 'alabaster', 'pearl', 'white', 'pastel', 'snow', 'minimal']),
  },
  {
    slug: 'cyberpunk-neon-nights',
    title: 'Cyberpunk & Neon Nights',
    seoTitle: 'Cyberpunk & Neon Night Wallpapers: 4K OLED & Phone',
    tagline: 'Rain-slicked Tokyo alleys, laser prisms, and glowing midnight horizons.',
    description:
      'Download free nocturnal neon and cyberpunk city wallpapers in 4K, ultrawide, and QHD+ phone sizes with rich wet-street reflections for OLED displays.',
    intro:
      'Neon after dark: rain-slick alleys, laser prisms, magenta and cyan glow, and city reflections on wet pavement. The black surroundings keep colours vivid on OLED and gaming monitors, and the strong accents make a dark desktop feel alive. Choose a wide piece for a gaming setup or a tall one for a high-energy lock screen.',
    match: (wp) =>
      hasAny(wp, ['cyberpunk', 'neon', 'tokyo', 'synth', 'synthwave', 'laser', 'portal', 'magenta']),
    // Covers: crisp nocturnal neon city/street photography (no old abstract bubble renders).
    coverFilter: (wp) =>
      wp.id === 'rainy-tokyo-lantern-alley-night' ||
      (wp.data.category !== 'abstract' && hasAny(wp, ['tokyo', 'cyberpunk', 'city', 'alley', 'neon'])),
  },
  {
    slug: 'aesthetic-phone-wallpapers',
    title: 'Aesthetic Phone',
    seoTitle: 'Free Aesthetic Phone Wallpapers: QHD+ Lock Screens',
    tagline: 'Warm plaster, matcha linen, fluted glass, and editorial vertical scenes framed for mobile lock screens.',
    description:
      'Download free QHD+ aesthetic phone wallpapers framed with clean top headroom for iPhone and Android clocks: sage ceramic, fluted glass, and warm linen.',
    intro:
      'A calm aesthetic phone wallpaper sets the mood every time you lift your screen without fighting widgets, alerts, or the lock-screen clock. This curated vertical set focuses on warm editorial scenes: sunlit limewash arches, sage matcha linen, rainy cottage windows, travertine staircases, botanical glass, and quiet reading nooks cropped for tall 9:19.5 smartphone displays. Every image keeps the upper third clean so iOS Depth Effect and Android clocks stay sharp at a glance, with zero watermarks.',
    coverFilter: (wp) =>
      [
        'matcha-ceramic-cup-sunlit-linen-phone',
        'wabi-sabi-sunlit-plaster-arch-phone',
        'minimal-oak-shelf-eucalyptus-vase-plaster-wall-phone',
        'rainy-window-warm-interior-aesthetic-phone',
        'cappuccino-latte-art-notebook-autumn-leaves-table-phone',
        'rose-magenta-ceramic-minimal-phone',
        'velvet-rose-peony-dew-phone',
        'plum-orchid-reeded-glass-phone',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      wp.data.orientation === 'portrait' &&
      hasAny(wp, [
        'aesthetic',
        'warm-neutral',
        'beige',
        'sage-green',
        'matcha',
        'wabi-sabi',
        'plaster',
        'linen',
        'travertine',
        'terracotta',
        'ceramic',
        'reeded-glass',
        'cappuccino',
        'reading',
        'dark-academia',
        'bougainvillea',
        '35mm-film',
        'peony',
        'champagne-blush',
        'pastel-pink',
        'rainy-window',
        'terrarium',
        'paper-relief',
      ]) &&
      !hasAny(wp, [
        'amoled',
        'cyberpunk',
        'neon',
        'sci-fi',
        'scifi',
        '3d-render',
        '3d-shape',
        'chrome',
        'titanium',
        'bismuth',
        'fractal',
        'christmas',
        'new-year',
        'aurora',
        'glacier',
        'ice',
        'coupe',
        'frog',
        'soap-bubble',
        'ink-drops',
        'prism',
        'space',
        'planet',
        'nebula',
        'eclipse',
        'monolith',
        'cobalt-glass',
        'cobalt-blue',
        'molten',
        'butterfly',
        'peacock',
        'glass-marbles',
        'succulent',
      ]),
  },
  {
    slug: 'cozy-winter-desktop',
    title: 'Cozy Winter Desktop',
    seoTitle: 'Cozy Winter Desktop Wallpapers – Calm 4K & Snow Scenes',
    tagline: 'Snow-dusted peaks, blue-hour glaciers, frosted glass, and northern lights for widescreen displays.',
    description:
      'Download free cozy winter desktop wallpapers in crisp 4K: snowy alpine cabins, soft blue-hour peaks, glowing auroras, and calm frosted scenes. No login.',
    intro:
      'Looking for a calm, cozy winter desktop wallpaper without noisy holiday clutter? This curated 4K widescreen set pairs warm twilight snow cabins, soft frosted horizons, and blue-hour alpine peaks that keep desktop icons easy to read. Bring calm seasonal atmosphere to your workspace with widescreen winter desktop backgrounds that balance crisp cold-weather clarity with quiet visual warmth. Instead of noisy holiday clutter, this collection gathers serene alpine peaks at blue hour, icy glacial lagoons at dusk, emerald northern lights arching over snow ridges, and delicate frosted-glass horizons rendered in high resolution for 1440p and 4K monitors. The cool slate, deep cobalt, and soft silver palettes pair naturally with dark-mode code editors, browsers, and macOS or Windows taskbars without harsh white glare during long winter afternoons. Each wallpaper is composed with open sky or soft atmospheric mist so desktop folders and widgets stay easy to scan. Pick a deep aurora fjord for late-night focus or a pale misty snow ridge for bright morning light.',
    coverFilter: (wp) =>
      [
        'cozy-winter-frosted-window-ceramic-mug-4k',
        'cozy-winter-hearth-linen-books-lamp-4k',
      ].includes(wp.id) ||
      wp.data.category === 'nature' ||
      hasAny(wp, ['photo', 'christmas']),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.orientation === 'landscape' &&
      hasAny(wp, ['winter', 'snow', 'snowy', 'snowfall', 'glacier', 'ice', 'icy', 'frost', 'frosted', 'frozen', 'arctic']) &&
      !hasAny(wp, ['eucalyptus', 'sage', 'sage-green', 'botanical', 'planet', 'exoplanet', 'nebula', 'gas-giant', 'volcanic-moon', 'ice-moon', 'icy-moon']),
  },
  {
    slug: 'minimal-work-desktop',
    title: 'Minimal Work Desktop',
    seoTitle: 'Minimalist Work Desktop Wallpapers: Calm 4K & 21:9',
    tagline: 'Low-clutter architecture, soft horizons, and muted surfaces built for deep daily focus.',
    description:
      'Download free minimalist 4K and ultrawide work desktop wallpapers: quiet architectural lines, matte ceramics, and calm left space for readable icons.',
    intro:
      'Your desktop background sits behind every spreadsheet, document, and meeting window all day, so visual restraint directly reduces screen fatigue. This minimal work desktop collection gathers uncluttered widescreen compositions with calm negative space, balanced matte tones, and crisp architectural lines that never fight with desktop icons or open toolbars. Inside you will find warm travertine portals, Scandinavian ceramic curves, muted desert contours, and soft atmospheric horizons available in clean 2K and 4K formats for laptops and external monitors. Both dark charcoal and airy daylight palettes are represented so you can match your operating system theme without straining your eyes. Use the resolution and color filters below to dial in a quiet backdrop that keeps your attention on the work in front of you rather than busy visual noise.',
    match: (wp) =>
      wp.data.orientation === 'landscape' &&
      (wp.data.category === 'minimal' ||
        wp.data.category === 'architecture' ||
        hasAny(wp, ['minimal', 'minimalist', 'calm', 'clean', 'ceramic', 'linen', 'sand', 'matte', 'contour'])),
  },
  {
    slug: 'dark-mode-lock-screens',
    title: 'Dark Mode Lock Screens',
    seoTitle: 'Dark Mode Lock Screen Wallpapers: Free AMOLED Phone',
    tagline: 'Deep obsidian shadows and restrained luminous accents tailored for OLED phone lock screens.',
    description:
      'Download free dark-mode phone lock screens in native QHD+: pitch-black AMOLED horizons, subtle glass prisms, and calm upper space for crisp white clocks.',
    intro:
      'Checking your phone in a dim room should never feel like staring into a flashlight. These dark mode lock screen wallpapers are selected specifically for portrait OLED and AMOLED displays, combining deep near-black and pitch-black backgrounds with restrained focal accents—a thin horizon line, a moonlit silhouette, a subtle glass prism, or distant starlight. Because OLED panels switch off individual pixels in true black regions, darker lock screens look inkier, reduce nighttime glare, and help preserve battery life across always-on display modes. Each vertical frame keeps the upper portion calm and dark so white clock digits, widgets, and incoming alerts maintain effortless contrast. Whether you prefer pure minimalist obsidian geometry or nocturnal cosmic vistas, every background downloads cleanly at native smartphone resolution with zero compression artifacts.',
    // Dark but not empty: the tile needs a visible lit subject.
    coverFilter: (wp) => luma(wp) < 70 && luma(wp) >= 14 && chroma(wp) >= 14,
    match: (wp) =>
      wp.data.orientation === 'portrait' &&
      (wp.data.category === 'dark' ||
        hasAny(wp, ['amoled', 'oled', 'obsidian', 'midnight', 'eclipse', 'night', 'black'])),
  },
  {
    slug: 'dual-monitor-panoramas',
    title: 'Dual-Monitor & Super Ultrawide Panoramas',
    seoTitle: 'Dual-Monitor Wallpapers (5120×1440 & 3840×1080) – 32:9',
    tagline: 'Continuous 21:9 and 32:9 panoramas sized for 3840x1080, 5120x1440, and dual-screen desks.',
    description:
      'Free 32:9 dual-monitor (5120×1440, 3840×1080) and 21:9 ultrawide wallpapers. Bezel-safe horizons built to span two screens cleanly, zero watermarks.',
    intro:
      'Standard 16:9 images lose their framing when stretched across two side-by-side displays or a 49-inch 32:9 super ultrawide screen. This dual monitor wallpaper collection gathers expansive 21:9 and 32:9 panoramas crafted for 3840x1080, 5120x1440, and 3440x1440 setups, keeping continuous horizons clean across the center bezel gap. From rainy Kyoto lantern streets and brutalist concrete pavilions to sweeping fjords and desert monoliths, each wide composition balances open space for desktop icons with sharp native detail. Use Span mode on Windows or macOS for one seamless desk.',
    coverFilter: (wp) =>
      (wp.data.width >= 5120 && wp.data.width / wp.data.height >= 3.0) ||
      [
        'dark-cedar-pavilion-still-lake-dual-32x9',
        'orbital-planet-crescent-moon-void-dual-32x9',
        'brutalist-concrete-gallery-twin-beams-dual-32x9',
        'basalt-sea-stacks-calm-horizon-dual-32x9',
        'desert-concrete-pavilion-horizon-dual-32x9',
        'dark-brushed-slate-ridges-oled-dual-32x9',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.orientation === 'landscape' &&
      (wp.data.width / wp.data.height >= 2.0 ||
        hasAny(wp, [
          'ultrawide',
          '21-9',
          '32-9',
          'dual-monitor',
          'super-ultrawide',
          '5120x1440',
          '3840x1080',
          'panorama',
          'panoramic',
        ])),
  },
  {
    slug: 'calm-nature-for-focus',
    title: 'Calm Nature for Focus',
    seoTitle: 'Calm Nature Wallpapers for Focus: Misty 4K Desktops',
    tagline: 'Misty forests, still alpine lakes, gentle hills, and quiet horizons for unhurried work.',
    description:
      'Download free low-distraction 4K nature wallpapers for work and study: misty spruce forests, still alpine water, and soft horizons that rest your eyes.',
    intro:
      'Studies on visual rest consistently point to soft natural horizons, muted greens, and atmospheric mist as the easiest scenes for tired eyes to settle on between deep work blocks. Calm nature for focus brings together unhurried outdoor compositions—still Nordic lakes at twilight, misty Pacific Northwest cedar valleys, rolling sage hills, and quiet ocean horizons—selected for low visual chaos and gentle tonal transitions. Unlike over-saturated travel postcards that distract from open apps, these natural backgrounds keep contrast balanced so text, terminal windows, and browser tabs remain comfortable to read over long sessions. Both widescreen desktop monitors and vertical mobile screens are covered, making it easy to carry the same peaceful outdoor mood from your morning desk setup to your phone lock screen.',
    match: (wp) =>
      wp.data.category === 'nature' ||
      hasAny(wp, ['mist', 'misty', 'fog', 'foggy', 'lake', 'fjord', 'forest', 'pine', 'hill', 'ocean', 'alpine']),
  },
  {
    slug: 'architectural-light-brutalism',
    title: 'Architectural Light & Brutalism',
    seoTitle: 'Architectural Light & Concrete Wallpapers: Free 4K',
    tagline: 'Sculpted concrete, travertine arches, spiral stairwells, and dramatic architectural shadows.',
    description:
      'Free 4K desktop and QHD+ phone architecture wallpapers: sunlit travertine arches, board-formed concrete shadows, and clean gallery geometry, no login.',
    intro:
      'Architecture reduced to pure light, shadow, and material: raw brutalist concrete, sunlit travertine colonnades, spiral stone staircases, and quiet modernist courtyards. Crisp lines and uncluttered planes leave natural breathing room for desktop icons, widgets, and lock-screen clocks without visual clutter. Choose a wide 4K or ultrawide frame for a clean studio monitor, or a vertical stairwell and arch composition for a calm, gallery-inspired phone screen.',
    minItems: 8,
    coverFilter: (wp) =>
      [
        'brutalist-concrete-balconies-golden-hour-4k',
        'brutalist-concrete-gallery-sunlight-beam',
        'blush-dawn-travertine-arches-minimal-4k',
        'amoled-brutalist-glass-atrium-night-phone',
        'minimalist-white-spiral-staircase-geometry',
        'sunlit-travertine-limestone-spiral-staircase-phone',
      ].includes(wp.id),
    match: (wp) =>
      (wp.data.category === 'architecture' || hasAny(wp, ['brutalist', 'travertine', 'colonnade'])) &&
      hasAny(wp, [
        'brutalist',
        'concrete',
        'travertine',
        'limestone',
        'spiral',
        'atrium',
        'arches',
        'colonnade',
        'monolith',
        'modernist',
        'modern-house',
        'skyscrapers',
        'stairs',
        'curved',
        'courtyard',
      ]) &&
      !hasAny(wp, ['christmas', 'village', 'castle', 'temple', 'library', 'bedroom', 'cabin', 'harbour']),
  },
  {
    slug: 'oled-gaming-desktop-4k',
    title: 'OLED & Dark Gaming Setups 4K',
    seoTitle: 'OLED & Dark Gaming Wallpapers 4K (3840×2160) – Free',
    tagline: 'True-black OLED 4K scenes, nocturnal streets, dark mechanics, and atmospheric worlds built for distraction-free gaming desks.',
    description:
      'Free true 4K (3840×2160) dark gaming & OLED desktop wallpapers: pitch-black shadows, moody rain streets, and icon-safe left zones. No watermarks or login.',
    intro:
      'Built for OLED monitors and dark-mode gaming desks, this curated 4K set trades noisy neon clutter for rich true-black depth and sharp fine detail. Inside you will find rain-slicked Kyoto alleys, dark anodized mechanical macros, classic coupes in wet slate, volcanic basalt, and moody deep-space horizons. Low average brightness keeps late-night sessions comfortable on the eyes while leaving calm shadow on the left side for game launchers, taskbar icons, and widgets. Every image is watermark-free at native 4K or ultrawide resolution.',
    minItems: 8,
    coverFilter: (wp) =>
      [
        'vacuum-tube-amp-amber-glow-oled-4k',
        'dark-brutalist-observatory-slit-sky-4k',
        'anodized-carbon-titanium-macro-oled-4k',
        'rainy-night-jdm-coupe-cinestill-4k',
        'misty-northern-stone-ruins-dusk-4k',
        'dark-brushed-slate-ridges-oled-dual-32x9',
        'haute-horlogerie-calibre-macro-4k',
        'vintage-red-italian-gt-headlight-rain-4k',
        'british-racing-green-vintage-coupe-rain-slate-4k',
        'rainy-kyoto-lantern-alley-night-ultrawide',
        'cantilevered-concrete-pavilion-dusk-ultrawide',
        'amethyst-geode-crystal-macro-4k',
        'obsidian-basalt-rain-dark-4k',
        'volcanic-ember-black-basalt-dark-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.orientation === 'landscape' &&
      wp.data.width >= 3440 &&
      luma(wp) < 60 &&
      (wp.data.category === 'dark' ||
        hasAny(wp, [
          'gaming',
          'oled',
          'amoled',
          'cyberpunk',
          'sci-fi',
          'scifi',
          'jdm',
          'obsidian',
          'volcanic',
          'calibre',
          'horology',
          'coupe',
          'headlight',
          'neon',
          'synthwave',
          'monolith',
          'pavilion',
          'ruin',
          'nebula',
          'eclipse',
          'galaxy',
          'orbit',
          'geode',
          'prism',
          'vinyl',
          'lantern-alley',
          'rainy-night',
          'cinestill',
          'anodized',
          'carbon-fiber',
          'dark-rpg',
          'dark-fantasy',
          'tube-amp',
          'hifi',
          'hi-fi',
          'observatory',
          'brutalist',
        ])) &&
      !hasAny(wp, [
        'christmas',
        'holiday',
        'cabin',
        'fireplace',
        'candle',
        'bauble',
        'tea',
        'cozy',
        'cottage',
        'living-room',
        'tea-room',
        'nautilus',
        'veranda',
        'moss-garden',
        'garden',
        'blossom',
        'camellia',
        'peony',
        'village',
      ]),
  },
  {
    slug: 'cozy-aesthetic-desktop',
    title: 'Cozy & Editorial Aesthetic Desktop',
    seoTitle: 'Cozy Aesthetic Desktop Wallpapers – Calm 4K (No Login)',
    tagline: 'Warm plaster light, tactile glass, Japanese craft, and calm interiors curated for aesthetic desktop setups.',
    description:
      'Free cozy & editorial aesthetic desktop wallpapers in crisp 4K: rainy Kyoto windows, sunlit plaster, wabi-sabi ceramics, and warm minimal scenes. No sign-up.',
    intro:
      'Designed for calm, editorial desktops, this collection brings together tactile surfaces and quiet interiors without over-processed gloss. Explore sunlit oak desks, Japanese tatami tea rooms, handmade washi paper, fluted Murano glass caustics, travertine arches, and warm rainy-window sanctuaries at crisp 4K resolution. Muted terracotta, linen, sage, and dusty blush tones sit comfortably behind light-mode or dark-mode toolbars while leaving breathing room for folders and widgets. Pick a daylight plaster scene for morning focus or a rainy library corner for evening reading.',
    minItems: 8,
    coverFilter: (wp) =>
      [
        'cozy-kyoto-kissaten-window-rain-4k',
        'sunlit-linen-wabi-sabi-ceramic-4k',
        'minimal-oak-desk-plaster-wall-window-shadows-4k',
        'zen-bonsai-low-table-sunlit-plaster-wall-4k',
        'nihonga-sakura-gold-washi-4k',
        'murano-orchid-glass-caustics-4k',
        'orchid-magenta-glass-folds-4k',
        'blush-dawn-travertine-arches-minimal-4k',
        'cozy-library-green-lamp-rainy-arched-window-4k',
        'tatami-tea-room-open-to-snowy-garden-red-maple-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.orientation === 'landscape' &&
      wp.data.width >= 3440 &&
      hasAny(wp, [
        'aesthetic',
        'wabi-sabi',
        'wabi',
        'matcha',
        'cafe',
        'kissaten',
        'coffee',
        'sage',
        'analog-film',
        'ceramic',
        'stoneware',
        'plaster',
        'stucco',
        'linen',
        'travertine',
        'terracotta',
        'murano',
        'washi',
        'nihonga',
        'tatami',
        'bonsai',
        'desk',
        'cozy',
        'attic',
        'living-room',
        'tea-room',
        'camellia',
        'peony',
        'sakura',
        'bauhaus',
        'blush',
        'library',
        'bookshop',
        'steaming-tea',
        'window-seat',
        'still-life',
        'fluted-glass',
        'reeded-glass',
      ]) &&
      !hasAny(wp, [
        'cyberpunk',
        'neon',
        'sci-fi',
        'scifi',
        'nebula',
        'galaxy',
        'planet',
        'eclipse',
        'christmas',
        'bauble',
        'santa',
        'headlight',
        'coupe',
        'calibre',
        'amethyst',
        'volcanic',
        'lava',
        'reindeer',
        'tundra',
        'sea-ice',
        'glacier',
        'basalt',
        'brutalist-concrete-monolith',
        'terracotta-brutalist',
        'sandstone-canyon',
      ]),
  },
  {
    slug: 'warm-neutral-beige-aesthetic',
    title: 'Warm Neutral & Beige Aesthetic',
    seoTitle: 'Warm Neutral & Beige Aesthetic Wallpapers – 4K & Phone',
    tagline: 'Sunlit limewash plaster, cream linen, travertine arches, and warm wabi-sabi ceramics.',
    description:
      'Free warm neutral and beige aesthetic wallpapers in true 4K and QHD+: sunlit plaster walls, cream linen, travertine arches, and oak desks. No watermarks.',
    intro:
      'Quiet beige, sand, and cream backgrounds built for calm screens without harsh blue glare. This warm neutral aesthetic collection gathers sunlit limewash plaster walls, raw linen, handmade washi paper, travertine arches, and oak studio desks in natural daylight. Every frame leaves uncluttered breathing room near the left desktop edge or upper phone third so folder labels, widgets, and lock-screen clocks stay legible at a glance. All downloads are watermark-free at native 4K and portrait phone resolutions.',
    minItems: 8,
    coverFilter: (wp) =>
      [
        'sunlit-linen-wabi-sabi-ceramic-4k',
        'wabi-sabi-sunlit-plaster-arch-phone',
        'minimal-oak-desk-plaster-wall-window-shadows-4k',
        'minimal-oak-shelf-eucalyptus-vase-plaster-wall-phone',
        'blush-dawn-travertine-arches-minimal-4k',
        'handmade-washi-paper-maple-leaf-shadow-desktop',
        'sunlit-travertine-limestone-spiral-staircase-phone',
        'zen-bonsai-low-table-sunlit-plaster-wall-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      hasAny(wp, [
        'warm-neutral',
        'beige',
        'plaster',
        'linen',
        'travertine',
        'wabi-sabi',
        'washi-paper',
        'limestone',
        'terracotta',
        'champagne-blush',
        'oak-desk',
        'oak-shelf',
      ]) &&
      !hasAny(wp, [
        'cyberpunk',
        'neon',
        'sci-fi',
        'scifi',
        'space',
        'amoled',
        'christmas',
        'new-year',
        'fireworks',
        'sparkler',
        'winter',
        'snow',
        '3d-shape',
        '3d-render',
        'glass-marbles',
        'orchid',
        'rose-magenta',
        'matcha',
        'nihonga',
        'brutalist-concrete-monolith',
        'terracotta-brutalist',
        'dark-academia',
        'kissaten',
        'rainy',
        'canyon',
      ]),
  },
  {
    slug: 'sage-green-botanical-aesthetic',
    title: 'Sage Green & Botanical Aesthetic',
    seoTitle: 'Sage Green & Matcha Aesthetic Wallpapers – 4K & Phone',
    tagline: 'Ceremonial matcha linen, misty moss gardens, fluted botanical glass, and quiet olive groves.',
    description:
      'Download free sage green and botanical aesthetic wallpapers in 4K and QHD+: matcha ceramic bowls, eucalyptus, Kyoto moss gardens, and sunlit leaves. No login.',
    intro:
      'Soft sage green, eucalyptus, and muted moss tones bring restful natural colour to daily screens without the visual noise of oversaturated landscapes. Inside this botanical aesthetic set you will find whisked matcha on crinkled linen, architectural fluted glass over ferns, rainy cottage terrariums, Kyoto zen verandas, and misty hillside tea terraces. Balanced mid-tones pair comfortably with both light-mode and dark-mode interfaces while leaving calm space for desktop icons and lock-screen clocks. Every wallpaper downloads sharp and watermark-free.',
    minItems: 8,
    coverFilter: (wp) =>
      [
        'matcha-ceramic-cup-sunlit-linen-phone',
        'emerald-botanical-fluted-glass-ultrawide',
        'minimal-oak-shelf-eucalyptus-vase-plaster-wall-phone',
        'glass-terrarium-moss-ferns-rainy-cottage-window-phone',
        'kyoto-cedar-veranda-raked-zen-garden-mist-4k',
        'kyoto-moss-garden-stepping-stones-ultrawide',
        'brutalist-concrete-courtyard-moss-jade-vessel-phone',
        'misty-tea-plantation-rows-hills-sunrise-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      hasAny(wp, [
        'sage-green',
        'sage',
        'matcha',
        'eucalyptus',
        'terrarium',
        'bonsai',
        'zen-garden',
        'moss-garden',
        'tea-plantation',
        'olive-tree',
        'emerald-botanical',
        'monstera',
        'fern-frond',
      ]) &&
      hasAny(wp, [
        'green',
        'sage',
        'matcha',
        'botanical',
        'moss',
        'fern',
        'plant',
        'leaves',
        'bonsai',
        'olive',
        'tea',
        'eucalyptus',
      ]) &&
      !hasAny(wp, [
        'cyberpunk',
        'neon',
        'sci-fi',
        'scifi',
        'christmas',
        'winter',
        'frost',
        'snow',
        'frog',
        '3d-shape',
        '3d-render',
        'amoled',
        'coral-camellia',
        'waterfall',
        'rainforest',
        'stream',
        'redwood',
        'old-growth',
        'succulent',
      ]),
  },
  {
    slug: 'dark-academia-cozy-reading',
    title: 'Dark Academia & Cozy Reading',
    seoTitle: 'Free Dark Academia Wallpapers: 4K Study & Lock Screen',
    tagline: 'Wood-paneled libraries, green banker lamps, vintage books, steaming tea, and rainy windows.',
    description:
      'Download free dark academia wallpapers in true 4K and QHD+: rainy library windows, brass desk lamps, leather-bound books, and warm walnut study nooks.',
    intro:
      'Warm timber shelves, glowing brass reading lamps, stacked vintage books, and rain-streaked glass set an unhurried study mood across laptops, monitors, and phone lock screens. This dark academia and cozy reading collection mixes quiet oak libraries, Kyoto kissaten coffee counters, candlelit reading nooks, and steaming ceramic mugs in rich low-glare shadows. Deep walnut and amber palettes sit easily behind writing apps, note tools, and dark-mode desktops while preserving clear contrast for icons and clocks without a single watermark.',
    minItems: 8,
    coverFilter: (wp) =>
      [
        'cozy-library-green-lamp-rainy-arched-window-4k',
        'cozy-reading-nook-candle-books-snowy-window-phone',
        'cozy-kyoto-kissaten-window-rain-4k',
        'cozy-winter-hearth-linen-books-lamp-4k',
        'cappuccino-latte-art-notebook-autumn-leaves-table-phone',
        'rainy-window-city-bokeh-steaming-tea-night-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      hasAny(wp, [
        'dark-academia',
        'library',
        'bookshop',
        'books',
        'reading',
        'kissaten',
        'steaming-tea',
        'cappuccino',
        'notebook',
        'hearth',
        'window-seat',
        'attic-bedroom',
        'ceramic-mug',
        'academia',
      ]) &&
      !hasAny(wp, [
        'christmas',
        'santa',
        'bauble',
        'snow-globe',
        'cyberpunk',
        'neon',
        'sci-fi',
        'scifi',
        'space',
        'new-year',
      ]),
  },
  {
    slug: 'tactile-craft-glass-paper',
    title: 'Tactile Craft, Glass & Paper',
    seoTitle: 'Tactile Craft, Fluted Glass & Washi Wallpapers 4K',
    tagline: 'Fluted Murano glass, handmade washi paper, raku ceramics, and sculpted plaster reliefs.',
    description:
      'Free 4K tactile craft wallpapers: fluted Murano glass, handmade Japanese washi paper, raku ceramics, and sunlit plaster reliefs. Zero watermarks.',
    intro:
      'Physical material detail brings calm depth to high-DPI displays without loud color noise. This curated studio collection gathers fluted and reeded glass caustics, hand-blown Murano ribbons, Japanese washi paper, black raku ceramics, tadelakt plaster, and Bauhaus paper reliefs in crisp 4K and phone resolutions. Natural surface grain and quiet shadow zones keep desktop icons, toolbars, and lock-screen clocks legible all day, with clean watermark-free downloads.',
    minItems: 8,
    coverFilter: (wp) =>
      [
        'coral-camellia-fluted-glass-4k',
        'brushed-titanium-ribbed-glass-prism-y2k-4k',
        'black-raku-ceramic-slate-shadow-4k',
        'smoked-fluted-glass-amber-light-4k',
        'raw-limestone-niche-dried-poppy-shadow-4k',
        'rose-murano-glass-ribbons-stone-4k',
        'emerald-botanical-fluted-glass-ultrawide',
        'plum-orchid-reeded-glass-phone',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      hasAny(wp, [
        'murano',
        'fluted-glass',
        'reeded-glass',
        'ribbed-glass',
        'glass-block',
        'glass-folds',
        'washi',
        'raku',
        'stoneware',
        'paper-relief',
        'tadelakt',
        'bauhaus',
        'nihonga',
        'ceramic',
      ]) &&
      !hasAny(wp, [
        'christmas',
        'bauble',
        'santa',
        'cyberpunk',
        'neon',
        'sci-fi',
        'space',
        'cafe',
        'coffee',
        'cappuccino',
        'mug',
        'matcha',
        'tea-room',
      ]),
  },
  {
    slug: 'moody-sports-photography-4k',
    title: 'Moody Sports Scenes',
    seoTitle: 'Free 4K Moody Sports Wallpapers: Track & Court',
    tagline: 'Empty clay courts, misty rowing docks, chalk-dusted rings, and quiet stadiums.',
    description:
      'Moody editorial sports wallpapers in true 4K and QHD+: sunlit red-clay tennis courts, misty alpine cyclists, dawn tracks, and quiet pools.',
    intro:
      'Editorial sports scenes built around atmosphere rather than loud logos: freshly brushed red-clay tennis courts, empty dawn running tracks, misty alpine climbs, wooden velodromes, and vintage boxing rings. Each frame leaves quiet negative space along the edges so desktop icons and phone lock-screen clocks stay clear. Pick a wide 4K or 21:9 view for a focused workstation, or a vertical frame for an understated athletic lock screen.',
    minItems: 8,
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      (wp.data.category === 'sports' ||
        hasAny(wp, ['tennis', 'velodrome', 'rowing', 'boxing', 'skatebowl', 'running-track'])),
    coverFilter: (wp) =>
      wp.data.category === 'sports' && wp.data.orientation === 'landscape' && luma(wp) >= 35,
  },
  {
    slug: 'cinematic-night-cars-4k',
    title: 'Night Cars After Rain',
    seoTitle: 'Free 4K Night Car Wallpapers: Rainy Coupes & OLED',
    tagline: 'Classic sports coupes on rain-slicked rooftops under warm sodium lamps.',
    description:
      'Download free dark automotive wallpapers in 4K, 21:9 ultrawide, and QHD+ phone sizes: classic 80s and 90s coupes on wet asphalt under warm streetlights.',
    intro:
      'Classic 1980s and 1990s sports coupes and grand tourers standing alone on rain-washed rooftops, alpine passes, and wet city concrete after dark. Warm amber streetlamps reflect across damp pavement while deep overcast skies keep glare low on OLED monitors and phone screens. Unbadged bodywork and generous empty space on the left or upper frame keep desktop shortcuts and lock-screen clocks crisp without neon clutter.',
    minItems: 10,
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      !hasTag(wp, 'daylight') &&
      !hasTag(wp, 'street-spotting') &&
      (hasTag(wp, 'cars') ||
        hasTag(wp, 'automotive') ||
        hasAny(wp, ['coupe', 'grand-tourer', 'roadster', 'sports-car', 'fastback'])),
    coverFilter: (wp) =>
      (hasTag(wp, 'cars') || hasTag(wp, 'automotive')) &&
      wp.data.orientation === 'landscape' &&
      hasAny(wp, ['night', 'rain', 'rooftop', 'dusk']),
  },
  {
    slug: 'moody-rain-night-reflections',
    title: 'Rain & Night Reflections',
    seoTitle: 'Rainy Night & Window Wallpapers: Free 4K & Phone',
    tagline: 'Rain-streaked cafe glass, lantern-lit Kyoto alleys, and wet basalt after dark.',
    description:
      'Download free rainy-night wallpapers in true 4K, 21:9, and QHD+ phone formats: rain-streaked Kyoto cafe glass, wet basalt reflections, and warm bokeh.',
    intro:
      'Quiet rainy evenings captured on glass, stone, and wet pavement: lantern-lit Kyoto backstreets, rain-beaded cafe and tea-room windows, dark volcanic basalt, and warm amber reflections after dusk. Deep shadows reduce nighttime monitor glare while soft bokeh across the left margin or upper third keeps desktop icons and phone lock-screen clocks effortless to read. Download crisp 4K, 21:9, 32:9, and portrait QHD+ sizes with zero watermarks.',
    minItems: 10,
    coverFilter: (wp) =>
      [
        'cozy-kyoto-kissaten-window-rain-4k',
        'rainy-kyoto-lantern-alley-night-ultrawide',
        'rain-on-window-city-lights-bokeh-night-4k',
        'rainy-night-kyoto-concrete-courtyard-4k',
        'cozy-library-green-lamp-rainy-arched-window-4k',
        'minimal-japanese-cedar-eaves-rain-garden-dual-32x9',
        'obsidian-basalt-rain-dark-4k',
        'celadon-tea-bowl-rainy-cedar-forest-window-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      hasAny(wp, [
        'rain',
        'rainy',
        'raindrops',
        'puddle',
        'wet-slate',
        'wet-urban',
        'wet-cobbles',
      ]) &&
      hasAny(wp, [
        'night',
        'dusk',
        'lantern',
        'window',
        'reflection',
        'alley',
        'kissaten',
        'bokeh',
        'basalt',
        'slate',
        'rooftop',
        'courtyard',
        'eaves',
      ]) &&
      !hasAny(wp, [
        'christmas',
        'santa',
        'bauble',
        'snow-globe',
        'frog',
        'butterfly',
      ]),
  },
  {
    slug: 'brutalist-dark-architecture-4k',
    title: 'Brutalist & Concrete Architecture',
    seoTitle: 'Brutalist Concrete Wallpapers: Free 4K, 32:9 & OLED',
    tagline: 'Board-formed concrete, foggy basalt portals, and quiet monolithic courtyards.',
    description:
      'Download free brutalist concrete and monolithic dark architecture wallpapers in native 4K, 21:9, 32:9 dual-monitor, and phone sizes. Zero watermarks.',
    intro:
      'Raw architectural studies in board-formed concrete, dark volcanic basalt, travertine colonnades, and monolithic courtyards set in coastal fog, dusk shadow, and raking geometry. Low-glare stone surfaces and deep structural recesses keep OLED and 4K monitors calm after dark, while clean shaded margins leave desktop icons and lock-screen clocks effortless to read. Download native 16:9 4K, 21:9 ultrawide, 32:9 dual-monitor, and QHD+ portrait sizes free.',
    minItems: 10,
    coverFilter: (wp) =>
      [
        'brutalist-dark-basalt-hangar-portal-fog-ultrawide',
        'brutalist-concrete-observatory-coastal-fog-oled-4k',
        'dark-brutalist-observatory-slit-sky-4k',
        'rainy-night-kyoto-concrete-courtyard-4k',
        'cantilevered-concrete-pavilion-dusk-ultrawide',
        'brutalist-concrete-gallery-twin-beams-dual-32x9',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      !['sports', 'space', 'nature'].includes(wp.data.category) &&
      !hasAny(wp, [
        'car',
        'automotive',
        'coupe',
        'fastback',
        'roadster',
        'carbon-fiber',
        'tourbillon',
        'christmas',
        'fireworks',
        'castle',
      ]) &&
      (hasAny(wp, [
        'brutalist',
        'concrete',
        'bunker',
        'hangar',
        'colonnade',
        'observatory',
        'tadelakt',
      ]) ||
        (wp.id.includes('monolith') &&
          (wp.data.category === 'architecture' || wp.data.category === 'dark'))) &&
      (wp.data.category === 'dark' ||
        luma(wp) <= 120 ||
        hasAny(wp, ['dark', 'night', 'dusk', 'fog', 'rain', 'shadow', 'amoled', 'oled'])),
  },
  {
    slug: 'liquid-chrome-glass-textures',
    title: 'Liquid Chrome & Fluted Glass',
    seoTitle: 'Liquid Chrome & Fluted Glass Wallpapers: 4K & Phone',
    tagline: 'Cast fluted glass, Murano prisms, and mirror-bright liquid chrome reflections.',
    description:
      'Tactile liquid chrome, fluted architectural glass, and Murano prism wallpapers in 4K and phone sizes: crisp caustics, modern Y2K metal, and calm icon space.',
    intro:
      'Studio macro studies of cast fluted glass, translucent Murano prisms, frosted fuchsia slabs, and mirror-polished liquid chrome with crisp optical refraction and natural micro-bubbles. Saturated amethyst, orchid rose, molten ruby, and smoked charcoal surfaces bring modern Y2K tactility without plastic glare, while calm shaded margins keep 4K desktop icons and phone lock-screen clocks effortless to read. Download native landscape and QHD+ portrait editions free.',
    minItems: 10,
    coverFilter: (wp) =>
      [
        'deep-amethyst-fluted-glass-liquid-chrome-wave-4k',
        'fluted-orchid-rose-murano-prism-brushed-chrome-4k',
        'molten-ruby-cast-glass-dark-chrome-arc-4k',
        'brushed-titanium-ribbed-glass-prism-y2k-4k',
        'fluted-plum-glass-architectural-refraction-4k',
        'crimson-murano-glass-folds-shadow-red-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      !['nature', 'sports', 'space'].includes(wp.data.category) &&
      !hasAny(wp, [
        'car',
        'automotive',
        'coupe',
        'fastback',
        'roadster',
        'tourbillon',
        'watch',
        'skyscraper',
        'house',
        'conservatory',
        'greenhouse',
        'window',
        'courtyard',
        'atrium',
        'tea',
        'matcha',
        'coffee',
        'pitcher',
        'floral',
        'camellia',
        'botanical',
        'sailboat',
        'frost',
        'ice-crystal',
      ]) &&
      (hasAny(wp, [
        'liquid-chrome',
        'fluted-glass',
        'ribbed-glass',
        'reeded-glass',
        'murano',
        'y2k',
        'caustics',
      ]) ||
        (hasAny(wp, ['glass', 'prism']) &&
          (wp.data.category === 'abstract' ||
            hasAny(wp, [
              'chrome',
              'titanium',
              'smoked-glass',
              'glass-block',
              'glass-folds',
              'glass-ribbon',
              'glass-prism',
            ])))),
  },
  {
    slug: 'modern-minimal-oled-aesthetic',
    title: 'Modern Minimal & OLED Aesthetic',
    seoTitle: 'Modern Minimal OLED Wallpapers: 4K, 32:9 & Phone',
    tagline: 'Brushed titanium, smoked fluted glass, moonlit dunes, and silver-rimmed pure #000000 forms.',
    description:
      'Download free modern minimal OLED and #000000 AMOLED wallpapers in 4K, 32:9, and QHD+ phone sizes: brushed titanium, smoked glass, and moonlit dunes.',
    intro:
      'Sculptural dark minimalism built for high-contrast OLED, Mini-LED, and dual-monitor setups: brushed anodized titanium, smoked fluted glass, forged carbon, black raku ceramics, and silver-rimmed desert ridges emerging from pure #000000 darkness. Every frame keeps generous negative space along the upper third on QHD+ phones for lock-screen clocks or across the left margin and center seam on 4K and 5120x1440 32:9 displays. Download native desktop, ultrawide, and vertical files free with zero watermarks.',
    minItems: 12,
    includeMotivation: false,
    faqId: 'faq-collection-modern-minimal-oled-aesthetic',
    faqs: [
      {
        q: 'Why do modern minimal OLED wallpapers keep the upper or left area pure #000000 black?',
        a: 'True #000000 black powers off OLED pixels completely, cutting nighttime glare while keeping smartphone lock-screen clocks in the top 34% zone and desktop icons along the left edge razor sharp.',
      },
      {
        q: 'Which screen sizes are included in the Modern Minimal & OLED Aesthetic collection?',
        a: 'The collection spans true 4K UHD (3840x2160), vertical QHD+ phone frames (1440x3120), 21:9 ultrawide, and bezel-safe 5120x1440 32:9 panoramas that also work directly in our free Dual-Monitor Wallpaper Splitter (/tools/dual-monitor-splitter/).',
      },
      {
        q: 'Do dark titanium and smoked-glass wallpapers suit MacBook Liquid Retina XDR and iPhone Pro displays?',
        a: 'Yes. Natural brushed-metal grain, smoked glass refraction, and subtle silver rim light prevent flat gradient banding on Mini-LED and Super Retina XDR screens while blending cleanly into the MacBook notch and iPhone Dynamic Island.',
      },
    ],
    coverFilter: (wp) =>
      [
        'amoled-moonlit-black-desert-dunes-4k',
        'amoled-brushed-titanium-curved-blades-linear-rim-dual-32x9',
        'amoled-smoked-fluted-glass-basalt-amber-slit-dual-32x9',
        'amoled-obsidian-ridge-silver-horizon-4k',
        'smoked-fluted-glass-amber-light-4k',
        'anodized-carbon-titanium-macro-oled-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      (hasTag(wp, 'amoled') || hasTag(wp, 'oled') || wp.id.startsWith('amoled-')) &&
      (wp.data.category === 'minimal' ||
        hasTag(wp, 'minimal') ||
        hasAny(wp, [
          'titanium',
          'forged-carbon',
          'carbon-fiber',
          'smoked-glass',
          'smoked-fluted-glass',
          'matte-black',
          'obsidian-ridge',
          'moonlit-black-desert',
          'silver-rim',
          'black-raku',
          'monolith',
        ])) &&
      !hasAny(wp, [
        'christmas',
        'new-year',
        'winter',
        'snow',
        'frost',
        'pine',
        'car',
        'coupe',
        'gt',
        'roadster',
        'fastback',
        'cyberpunk',
        'neon',
        'tokyo',
        'alley',
        'flower',
        'floral',
        'orchid',
        'feather',
        'earthrise',
        'nebula',
        'galaxy',
        'planet',
        'saturn',
        'mars',
      ]),
  },
  {
    slug: 'warm-architectural-minimal',
    title: 'Warm Architectural Minimal',
    seoTitle: 'Warm Architectural Minimal Wallpapers: 4K & Phone',
    tagline: 'Sunlit travertine alcoves, limewash plaster shadows, limestone colonnades, and warm dawn sand.',
    description:
      'Download free warm architectural minimal wallpapers in 4K, 21:9, 32:9, and QHD+ phone sizes: sunlit travertine arches, limewash plaster, and soft sand.',
    intro:
      'Tactile daylight minimalism crafted for bright workspaces, high-DPI Retina and Studio monitors, ultrawide desks, and light-mode smartphones: sculpted Roman travertine alcoves, hand-troweled limewash plaster staircases, sunlit limestone colonnades, raw linen shadows, and soft dawn desert curves. Every frame leaves calm matte headroom across the top third on 1440x3120 phones for lock-screen clocks or shaded masonry and bezel-safe open centers on 4K, 21:9, and 5120x1440 32:9 displays. Download native files free with zero watermarks.',
    minItems: 12,
    includeMotivation: false,
    faqId: 'faq-collection-warm-architectural-minimal',
    faqs: [
      {
        q: 'Why do warm travertine, plaster, and sand wallpapers reduce daytime glare compared to pure white?',
        a: 'Natural cream, oatmeal, and sand mid-tones reflect soft warmth that complements Light Mode windows on Mac Studio Display, MacBook Retina, and 4K monitors without the harsh eye strain of clinical #FFFFFF backgrounds, while shaded left or upper zones keep icons and lock-screen clocks legible.',
      },
      {
        q: 'Are native 32:9 dual-monitor and 21:9 ultrawide sizes included in Warm Architectural Minimal?',
        a: 'Yes. Alongside true 4K (3840x2160) and QHD+ vertical phone pairs (1440x3120), the collection includes native 3840x1600 21:9 courtyards and 5120x1440 32:9 panoramas framed without hard center objects, ready for Span mode or exact bezel-gap slicing in our free Dual-Monitor Wallpaper Splitter (/tools/dual-monitor-splitter/).',
      },
      {
        q: 'How do I pick the sharpest architectural file for my exact monitor or phone scaling?',
        a: "Open our free Screen Resolution & Size Finder (/tools/screen-resolution/) to check your display's physical pixel dimensions and DPR scaling, then download the matching 4K, ultrawide, 32:9, or QHD+ vertical master directly with zero watermarks.",
      },
    ],
    coverFilter: (wp) =>
      [
        'warm-travertine-sculpted-alcove-low-sun-4k',
        'sunlit-limestone-colonnade-terrace-dual-32x9',
        'warm-limewash-plaster-stepped-shadow-ultrawide',
        'warm-chalk-desert-horizon-sand-curves-dual-32x9',
        'blush-dawn-travertine-arches-minimal-4k',
        'sunlit-linen-wabi-sabi-ceramic-4k',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      luma(wp) >= 75 &&
      (wp.data.category === 'architecture' || wp.data.category === 'minimal') &&
      hasAny(wp, [
        'travertine',
        'limestone',
        'limewash',
        'plaster',
        'stucco',
        'tadelakt',
        'alcove',
        'colonnade',
        'arches',
        'courtyard',
        'linen',
        'chalk-desert',
        'sand-dune',
        'sand-curves',
        'alabaster',
      ]) &&
      !hasAny(wp, [
        'amoled',
        'oled',
        'night',
        'rain',
        'rainy',
        'raindrop',
        'monstera',
        'paper-relief',
        'cobalt',
        'murano',
        'cyberpunk',
        'neon',
        'sci-fi',
        'scifi',
        'space',
        'christmas',
        'new-year',
        'winter',
        'snow',
        'frost',
        'car',
        'coupe',
        'fastback',
        'roadster',
        'kissaten',
        'cafe',
        'coffee',
        'matcha',
        'library',
        'dark-academia',
        'bougainvillea',
        'orchid',
        'rose-magenta',
        'canyon',
      ]),
  },
  {
    slug: 'european-street-supercars',
    title: 'European Street Supercars',
    seoTitle: 'European Street Supercars: 4K Wallpapers',
    tagline: 'Overcast daylight sports cars and grand tourers framed against quiet European stone streets.',
    description:
      'Download free European street supercar wallpapers in true 4K, QHD+ phone, and 32:9 dual-monitor sizes: overcast daylight stone streets, no watermarks.',
    intro:
      'Curbside sports cars, grand tourers, roadsters, and shooting brakes in cool, overcast European daylight against sandstone townhouses, Renaissance stone arcades, alpine driveways, and quiet cobbles. Natural documentary-style framing replaces neon glare and studio gloss with muted slate, chalk, British green, oxblood, and silver bodywork free of badges or street signage. Every master is verified at 100% zoom across 3840x2160 4K desktops, clock-safe 1440x3120 phones, and bezel-safe 5120x1440 32:9 dual-monitor panoramas, ready to download free with zero watermarks.',
    minItems: 6,
    includeMotivation: false,
    faqId: 'faq-collection-european-street-supercars',
    faqs: [
      {
        q: 'How do European Street Supercars differ from nocturnal rainy car wallpapers?',
        a: 'Instead of dark rooftops, wet neon reflections, or warm sodium lamps after dusk, every frame in this collection is set in cool, diffused European overcast daylight against limestone townhouses, Renaissance stone arcades, cobblestones, and alpine passes, giving daytime and light-mode displays natural color depth without harsh HDR glare.',
      },
      {
        q: 'Are vertical supercar wallpapers framed with clean space for phone lock-screen clocks?',
        a: 'Yes. Every 1440x3120 QHD+ portrait frame places the car in the lower half beneath calm, uncluttered sandstone facades or soft overcast sky across the upper third, keeping iPhone iOS Depth Effect and Android lock-screen clocks crisp and easy to read.',
      },
      {
        q: 'Can I split the 32:9 European supercar panoramas across two or three monitors without cutting the car?',
        a: 'Yes. Our native 5120x1440 32:9 street-spotting panoramas keep the 50% center bezel zone completely clear of the car, placing the vehicle cleanly on one screen and calm European architecture on the other. Open any panorama in our free Dual-Monitor Wallpaper Splitter (/tools/dual-monitor-splitter/) to export exact left and right monitor files with custom bezel-gap compensation.',
      },
    ],
    coverFilter: (wp) =>
      wp.data.orientation === 'landscape' &&
      wp.data.width >= 3840 &&
      wp.data.height >= 2160 &&
      hasTag(wp, 'street-spotting'),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      (hasTag(wp, 'street-spotting') ||
        (hasTag(wp, 'daylight') &&
          (hasTag(wp, 'cars') ||
            hasTag(wp, 'supercar') ||
            hasTag(wp, 'automotive') ||
            hasAny(wp, [
              'supercar',
              'coupe',
              'roadster',
              'speedster',
              'shooting-brake',
              'fastback',
              'grand-tourer',
            ])))) &&
      !hasAny(wp, ['night', 'rain', 'rainy', 'rainy-night', 'fog', 'amoled', 'oled', 'cyberpunk', 'neon']),
  },
  {
    slug: 'dual-monitor-oled-dark',
    title: 'Dual-Monitor OLED & True Black',
    seoTitle: 'OLED Dual-Monitor 5120×1440 Wallpapers',
    tagline: 'Bezel-safe 5120×1440 32:9 panoramas with pure #000000 black zones for OLED desks and Odyssey G9.',
    description:
      'Free 5120×1440 32:9 OLED dual-monitor wallpapers: pure #000000 black seams, deep space voids, brushed titanium, and dark stone with zero watermarks.',
    intro:
      'Crafted natively at 5120×1440 (32:9) for dual 27-inch 1440p setups and 49-inch super-ultrawide OLED monitors, this collection pairs pure #000000 black voids with tactile low-glare detail: orbital lunar crescents, emission dust pillars, brushed anodized titanium, forged carbon, volcanic obsidian, and smoked fluted glass. Every panorama keeps the 50% center bezel zone free of sliced subjects so physical monitor borders disappear cleanly into true black while OLED subpixels power down to eliminate night glare. Download full-resolution spans free or slice custom left-and-right files in our Dual-Monitor Wallpaper Splitter with zero watermarks.',
    minItems: 12,
    includeMotivation: false,
    faqId: 'faq-collection-dual-monitor-oled-dark',
    faqs: [
      {
        q: 'Why do pure #000000 center zones work best on dual-monitor OLED setups?',
        a: 'Placing true #000000 darkness across the 47%–53% center seam hides physical monitor bezels in dim rooms, avoids slicing planets or hardware across two panels, and switches off OLED subpixels to cut glare and static wear.',
      },
      {
        q: 'Do these 5120×1440 32:9 OLED wallpapers fit 49-inch super-ultrawide and dual 1080p screens?',
        a: 'Yes. Every panorama downloads natively at 5120×1440 (dual 1440p / 49-inch 32:9) alongside crisp 3840×1080 dual-1080p and 3440×1440 21:9 editions, with zero watermarks or sign-up.',
      },
      {
        q: 'How can I split a 32:9 OLED panorama for mixed monitor sizes or a vertical side screen?',
        a: 'Open any wallpaper in our free Dual-Monitor Wallpaper Splitter (/tools/dual-monitor-splitter/) to match physical monitor inches (PPI), add exact bezel-gap compensation, or export separate files for vertical-plus-horizontal layouts.',
      },
    ],
    coverFilter: (wp) =>
      wp.data.width >= 5120 &&
      wp.data.width / wp.data.height >= 3.0 &&
      [
        'amoled-brushed-titanium-curved-blades-linear-rim-dual-32x9',
        'amoled-smoked-fluted-glass-basalt-amber-slit-dual-32x9',
        'amoled-crimson-emission-dust-pillars-dark-void-dual-32x9',
        'amoled-moonlit-black-desert-dunes-dual-32x9',
        'amoled-forged-carbon-anodized-desk-amber-slit-gaming-dual-32x9',
        'dark-brushed-slate-ridges-oled-dual-32x9',
        'twin-obsidian-monoliths-black-mirror-lagoon-dual-32x9',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      wp.data.orientation === 'landscape' &&
      wp.data.width / wp.data.height >= 2.8 &&
      luma(wp) <= 65 &&
      (wp.data.category === 'dark' || hasTag(wp, 'amoled') || hasTag(wp, 'oled') || wp.id.startsWith('amoled-')) &&
      !hasAny(wp, ['car', 'coupe', 'fastback', 'roadster', 'supercar', 'grand-tourer']),
  },
  {
    slug: 'dual-monitor-cars-night',
    title: 'Dual-Monitor Night Cars',
    seoTitle: 'Night Car Dual-Monitor & 32:9 Wallpapers',
    tagline: 'Bezel-safe 32:9 and 21:9 rainy-night grand tourers and classic coupes framed across wide dual-screen desks.',
    description:
      'Download free dual-monitor night car wallpapers in 5120×1440 32:9 and 3840×1600 21:9: rainy classic coupes, wet asphalt reflections, bezel-safe seams.',
    intro:
      'Classic unbadged 1980s and 1990s grand tourers, louvered fastbacks, and wedge coupes after rain across harbor quays, alpine switchbacks, concrete viaducts, and misty rooftops for multi-monitor setups. Native 5120×1440 (32:9) panoramas park the car cleanly on one screen while wet asphalt reflections, tunnel portals, and low-glare darkness stretch uninterrupted across the 50% center bezel seam and companion monitor for readable desktop icons. Native 3840×1600 (21:9) ultrawide masters are also included for mixed dual-screen desks and instant custom slicing in our free Dual-Monitor Wallpaper Splitter.',
    minItems: 8,
    includeMotivation: false,
    faqId: 'faq-collection-dual-monitor-cars-night',
    faqs: [
      {
        q: 'Do dual-monitor night car wallpapers avoid cutting the car across the center bezel?',
        a: 'Yes. Our native 5120×1440 32:9 panoramas follow a strict no-hard-center rule, parking the coupe cleanly on the left or right display while wet pavement, mist, and dark architecture span smoothly across the 50% monitor gap.',
      },
      {
        q: 'Why are both 32:9 (5120×1440) and 21:9 (3840×1600) car panoramas included?',
        a: 'Native 5120×1440 files fit twin 1440p monitors and 49-inch 32:9 displays 1:1, while taller 3840×1600 21:9 masters provide extra vertical headroom for mixed 27-inch plus 24-inch or vertical-plus-horizontal splits in our Dual-Monitor Wallpaper Splitter (/tools/dual-monitor-splitter/).',
      },
      {
        q: 'Are daytime supercar panoramas mixed into Dual-Monitor Night Cars?',
        a: 'No. This collection is strictly reserved for nocturnal, dusk, and rain-slicked automotive scenes with low OLED-friendly glare; overcast daylight street scenes live separately in European Street Supercars (/collections/european-street-supercars/).',
      },
    ],
    coverFilter: (wp) =>
      wp.data.orientation === 'landscape' &&
      wp.data.width >= 5120 &&
      wp.data.width / wp.data.height >= 2.8 &&
      !hasTag(wp, 'daylight') &&
      !hasTag(wp, 'street-spotting'),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      wp.data.orientation === 'landscape' &&
      wp.data.width >= 3440 &&
      wp.data.width / wp.data.height >= 2.0 &&
      !hasTag(wp, 'daylight') &&
      !hasTag(wp, 'street-spotting') &&
      (hasTag(wp, 'cars') ||
        hasTag(wp, 'automotive') ||
        hasAny(wp, ['coupe', 'grand-tourer', 'roadster', 'sports-car', 'fastback'])),
  },
  {
    slug: 'dual-monitor-nature-panoramas',
    title: 'Dual-Monitor Nature Panoramas',
    seoTitle: 'Nature Dual-Monitor 5120×1440 Wallpapers',
    tagline: 'Bezel-safe 5120×1440 32:9 fjords, misty cedar forests, basalt coasts, and alpine valleys across two screens.',
    description:
      'Free 5120×1440 32:9 dual-monitor nature wallpapers: misty Nordic fjords, emerald moss rivers, basalt sea stacks, and alpine valleys. Zero watermarks.',
    intro:
      'Wide outdoor landscapes composed natively at 5120×1440 (32:9) so horizons flow naturally across twin side-by-side monitors or a 49-inch super-ultrawide display without stretched pixels. Explore misty Norwegian fjords at golden dusk, mossy Yakushima cedar forests, basalt sea stacks, Dolomite larch valleys, emerald rainforest streams, and moonlit ocean swells. Prominent peaks, sea stacks, and trees sit anchored off-center so the 50% bezel seam crosses calm water, mist, or open ridges while muted natural tones keep desktop icons readable all day. Slice custom multi-screen packs anytime in our free Dual-Monitor Wallpaper Splitter.',
    minItems: 12,
    includeMotivation: false,
    faqId: 'faq-collection-dual-monitor-nature-panoramas',
    faqs: [
      {
        q: 'How are 32:9 nature panoramas framed so the monitor bezel does not ruin the landscape?',
        a: 'Every 5120×1440 panorama places hero peaks, sea stacks, or boathouses clearly on the left or right third while open water, atmospheric valley mist, or gentle horizon lines bridge the 50% center bezel gap.',
      },
      {
        q: 'Can I match horizon heights across two different monitor sizes like 27-inch 1440p and 24-inch 1080p?',
        a: 'Yes. Load any nature panorama directly into our free Dual-Monitor Wallpaper Splitter (/tools/dual-monitor-splitter/), enable physical inch (PPI) matching and vertical offset, and download aligned left and right files in one ZIP.',
      },
      {
        q: 'Are these 32:9 nature wallpapers calm enough for long daytime coding or office work?',
        a: 'Yes. We curate muted emerald moss, Nordic slate water, soft morning mist, and balanced twilight horizons rather than oversaturated HDR postcards, giving tired eyes natural depth while keeping desktop icons legible.',
      },
    ],
    coverFilter: (wp) =>
      wp.data.category === 'nature' && wp.data.width >= 5120 && wp.data.width / wp.data.height >= 3.0,
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      wp.data.orientation === 'landscape' &&
      wp.data.width / wp.data.height >= 2.8 &&
      (wp.data.category === 'nature' ||
        hasAny(wp, ['nature', 'fjord', 'forest', 'moss', 'ocean', 'lagoon', 'desert', 'mountains'])) &&
      !hasAny(wp, [
        'car',
        'coupe',
        'fastback',
        'roadster',
        'supercar',
        'space',
        'planet',
        'nebula',
        'galaxy',
        'eclipse',
        'gaming',
        'bunker',
        'heatsink',
        'pavilion',
        'terrace',
        'eaves',
        'raked-gravel',
      ]),
  },
  {
    slug: 'quiet-luxury-st-moritz',
    title: 'Quiet Luxury & St. Moritz',
    seoTitle: 'Quiet Luxury & St. Moritz Wallpapers: 4K & Phone',
    tagline: 'Snowy alpine supercars, stone hotel driveways, monochrome tarmac jets, and understated Old Money restraint.',
    description:
      'Free 4K and QHD+ Quiet Luxury & St. Moritz wallpapers: snowy alpine supercars, stone hotel driveways, and monochrome private-jet scenes. No watermarks.',
    intro:
      'Understated alpine winter scenes and crisp monochrome editorial frames inspired by St. Moritz and European quiet luxury: matte supercars on snowy stone hotel driveways, frozen mountain lakes under clear winter skies, unbadged track coupes against limestone storefronts, and high-contrast black-and-white tarmac scenes. Every master avoids loud logos or neon gloss while leaving calm sky, snow, or dark architectural space along the upper phone third and left desktop margin so lock-screen clocks and icons stay crisp without watermarks.',
    minItems: 4,
    includeMotivation: false,
    faqId: 'faq-collection-quiet-luxury-st-moritz',
    faqs: [
      {
        q: 'What defines the Quiet Luxury & St. Moritz wallpaper style?',
        a: 'Natural 35mm documentary lighting, restrained monochrome or cool alpine winter palettes, stone chalets, frozen mountain lakes, and clean unbadged silhouettes with zero visible brand logos or distracting neon effects.',
      },
      {
        q: 'Are both QHD+ phone lock screens and 4K desktop sizes included?',
        a: 'Yes. The collection spans vertical QHD+ smartphone frames (1440×3120) composed with clean upper headroom for iPhone and Android lock-screen clocks alongside native 4K UHD (3840×2160) and 32:9 dual-monitor panoramas.',
      },
      {
        q: 'How are Quiet Luxury & St. Moritz wallpapers organized across the site?',
        a: 'Every wallpaper in this series also appears across the main homepage, category galleries, and search, while this dedicated collection gathers all alpine resort, lakeside, coastal villa, and monochrome tarmac frames into one focused gallery.',
      },
    ],
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      (hasTag(wp, 'quiet-luxury') ||
        hasTag(wp, 'st-moritz') ||
        hasTag(wp, 'alpine-luxury') ||
        hasTag(wp, 'larp') ||
        hasTag(wp, 'private-jet')),
  },
  {
    slug: 'aerial-landscapes',
    title: 'From above',
    seoTitle: 'Aerial Wallpapers for Desktops and Phones',
    tagline: 'Small boats, winding roads and coastlines seen from above.',
    description: 'Explore aerial wallpaper photography, from a single sailboat crossing blue water to mountain roads and pink salt ponds.',
    minItems: 6,
    match: (wp) => hasAny(wp, ['aerial', 'top-down', 'bird-eye']),
  },
  {
    slug: 'macro-textures',
    title: 'Up close',
    seoTitle: 'Macro Wallpapers of Flowers, Stone and Textures',
    tagline: 'Get close to the grain of stone, the folds of a petal and the weave of fabric.',
    description: 'Find macro wallpapers for your phone and desktop. Explore mineral textures, tiny drops of water and delicate flower petals in close detail.',
    minItems: 6,
    match: (wp) => hasAny(wp, ['macro']),
  },
  {
    slug: 'monochrome-manga-ink',
    title: 'Monochrome Manga & Ink Art',
    seoTitle: 'Monochrome Manga & Ink Wallpapers: 4K & Phone',
    tagline: 'Original high-contrast black-and-white ink silhouettes, fine-line screen-tone art, and pure negative space.',
    description:
      'Download free high-contrast black-and-white manga ink and monochrome silhouette wallpapers in native 4K and QHD+ phone sizes. Original art, no watermarks.',
    intro:
      'Original black-and-white ink illustrations crafted strictly in pure ink black and crisp paper white: flowing minimalist silhouettes with generous negative space alongside ultra-sharp fine-line monochrome closeups rendered with clean hatching and subtle screen tones. Built without color noise or copyrighted characters, every 4K desktop, 32:9 dual-monitor, and QHD+ phone frame keeps clear breathing room for desktop icons and lock-screen clocks while staying cleanly grouped with other ink artworks rather than realistic landscapes.',
    minItems: 4,
    includeMotivation: false,
    faqId: 'faq-collection-monochrome-manga-ink',
    faqs: [
      {
        q: 'Are all Monochrome Manga & Ink Art wallpapers original and free of copyrighted characters?',
        a: 'Yes. Every piece in this collection is an original high-contrast black-and-white ink illustration or silhouette with zero third-party anime, manga, or game characters, completely free for personal desktop and phone use.',
      },
      {
        q: 'Do black-and-white ink wallpapers work well on OLED phones and light-mode desktops?',
        a: 'Yes. Pure #000000 dark ink backgrounds power off OLED subpixels for deep contrast and crisp white lock-screen clocks, while stark black-on-white silhouette pieces leave wide uncluttered space for light-mode desktops and icon labels.',
      },
      {
        q: 'How are monochrome ink wallpapers separated from nature and landscapes on PrettyScreens?',
        a: 'Ink illustrations stay focused inside this dedicated collection, search results, and ink-to-ink similar recommendations so you can browse monochrome line art continuously without mixing unrelated landscapes into your feed.',
      },
    ],
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.category !== 'motivation' &&
      (wp.data.category === 'illustration' ||
        wp.data.category === 'monochrome-ink' ||
        hasTag(wp, 'manga-ink') ||
        hasTag(wp, 'monochrome-art') ||
        hasTag(wp, 'ink-silhouette')),
  },
  // Motivation collections: published automatically once each has six wallpapers.
  {
    slug: 'discipline-lock-screens',
    title: 'Discipline Lock Screens',
    seoTitle: 'Free Discipline Wallpapers: Dark Lock Screen Quotes',
    tagline: 'Short, firm reminders set low on dark pictures, clear of the clock.',
    description:
      'Download free discipline phone wallpapers with short, clean typography placed below your lock-screen clock on dark desert, mountain, and OLED scenes.',
    intro:
      'Phone lock screens that carry one short, firm line about showing up and keeping your word. Each piece uses a dark desert, gold or mountain scene, with the text placed low so the clock and notifications stay clear. Set one as your lock screen to see the reminder every time you pick up the phone.',
    minItems: 6,
    includeMotivation: true,
    faqId: 'faq-collection-discipline-lock-screens',
    faqs: [
      {
        q: 'Will these discipline lock-screen quotes get covered by the iPhone or Android clock?',
        a: 'Rarely. The quote sits below the usual clock and above the flashlight and camera buttons. A very large clock or a full row of widgets can come close, so try yours in the Lock Screen Previewer (/tools/lock-screen-preview/) first.',
      },
      {
        q: 'What resolution are these discipline phone wallpapers?',
        a: 'Each one comes in tall phone sizes such as 1290x2796 and 1440x2560, without watermarks.',
      },
      {
        q: 'Can I write my own discipline quote on a dark lock screen?',
        a: 'Yes. Open the PrettyScreens Quote Editor (/motivation/create/) to set any custom reminder in refined serif type and download a ready-to-use PNG.',
      },
    ],
    match: (wp) => wp.data.orientation === 'portrait' && hasTag(wp, 'discipline'),
  },
  {
    slug: 'stoic-phone-wallpapers',
    title: 'Stoic Phone Quotes',
    seoTitle: 'Free Stoic Quote Wallpapers: Seneca & Epictetus',
    tagline: 'Seneca, Epictetus and short Stoic sayings on quiet fjords, auroras and cold coasts.',
    description:
      'Download free Stoic phone lock-screen wallpapers with lines from Seneca and Epictetus and short Stoic sayings, set cleanly below the clock.',
    intro:
      'Lines from the Stoics and short Stoic sayings set in a calm serif over cold coasts, fjords and aurora skies. The text sits in the lower part of the screen, away from the clock and the notification area. They suit a lock screen you glance at many times a day, when a short reminder to stay steady is more useful than a photo alone.',
    minItems: 6,
    includeMotivation: true,
    faqId: 'faq-collection-stoic-phone-wallpapers',
    faqs: [
      {
        q: 'Are the Marcus Aurelius and Seneca quotes in this collection accurate?',
        a: "The line about imagination is from Seneca's Moral Letters (letter 13). Lines that we could not trace to an ancient text carry no author name, and some lines are shortened, so check a published translation before you cite them.",
      },
      {
        q: 'Are these Stoic lock screens dark-mode and OLED friendly?',
        a: 'Yes. The collection uses calm night skies, fjords, and dark coastal horizons that reduce evening glare and pair cleanly with dark OLED lock screens.',
      },
      {
        q: 'Where can I find desktop 4K versions of Stoic quote wallpapers?',
        a: 'Visit the full Stoic motivation hub (/motivation/stoic/) and filter by Landscape to download native 3840x2160 4K desktop editions.',
      },
    ],
    match: (wp) => wp.data.orientation === 'portrait' && (hasTag(wp, 'stoic') || hasTag(wp, 'stoicism')),
  },
  {
    slug: 'study-focus-desktops',
    title: 'Study Focus Desktops',
    seoTitle: 'Study & Deep Work 4K Wallpapers: Clean Focus Quotes',
    tagline: 'Plain light, concrete and stone with one quiet line for long study sessions.',
    description:
      'Download free 4K study and deep-work desktop wallpapers pairing one quiet reminder with calm stone, mist, and dark slate that keeps desktop icons readable.',
    intro:
      'Desktop backgrounds for long study sessions: plain concrete, stone and soft light with a single short line about deep work. The text sits to one side, so windows and icons are not covered. Use them on a laptop or monitor when you want a quiet nudge to start, without a busy picture pulling your eyes away from the page.',
    minItems: 6,
    includeMotivation: true,
    match: (wp) => wp.data.orientation === 'landscape' && hasTag(wp, 'study and focus'),
  },
];

/** Match helper enforcing strict /motivation/ isolation for all general collections. */
export const matchesCollection = (col: CuratedCollection, wp: CollectionEntry<'wallpapers'>): boolean =>
  (col.includeMotivation ? true : !isMotivationWallpaper(wp)) && col.match(wp);

/** Return wallpapers belonging to a collection while blocking /motivation/ leaks in general collections. */
export const filterCollectionWallpapers = <T extends CollectionEntry<'wallpapers'>>(
  col: CuratedCollection,
  all: T[],
): T[] => all.filter((wp) => matchesCollection(col, wp));

/** Collections with enough wallpapers to publish (see `minItems`). */
export const liveCollections = (all: CollectionEntry<'wallpapers'>[]) =>
  COLLECTIONS.filter((c) => filterCollectionWallpapers(c, all).length >= (c.minItems ?? 1));
