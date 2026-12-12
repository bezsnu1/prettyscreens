import type { CollectionEntry } from 'astro:content';

export interface CuratedCollection {
  slug: string;
  title: string;
  /** Optional SEO <title> override (30–60 chars). Falls back to `${title} Wallpapers`. */
  seoTitle?: string;
  tagline: string;
  description: string;
  intro?: string;
  /** The page is built (and linked) only once this many wallpapers match. Default 1. */
  minItems?: number;
  match: (wp: CollectionEntry<'wallpapers'>) => boolean;
  /** Optional: only pictures passing this test may be used as the cover on /collections/. */
  coverFilter?: (wp: CollectionEntry<'wallpapers'>) => boolean;
}

/** Perceived brightness (0-255) of a wallpaper's dominant colour. */
export const luma = (wp: CollectionEntry<'wallpapers'>) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(wp.data.color || '');
  if (!m) return 128;
  const n = parseInt(m[1], 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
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
    tagline: 'Deep blacks and moody low-glare scenes built for OLED displays.',
    description:
      'Curated pitch-black, obsidian, and dark-aesthetic wallpapers designed to reduce eye strain, make desktop and phone icons pop, and look crisp on OLED screens.',
    intro:
      'Pitch-black wallpapers for OLED and AMOLED screens, where a truly black pixel is switched off and icons, widgets and text stand out sharply. The set mixes pure dark fields with obsidian textures and a few restrained accents, in both phone and desktop sizes. Use them on a night-mode phone, a dim bedroom desk or any dark-theme setup where a bright background would feel harsh.',
    match: (wp) =>
      wp.data.category === 'dark' ||
      hasAny(wp, ['amoled', 'oled', 'obsidian', 'matte-black', 'black-background']),
    coverFilter: (wp) => luma(wp) < 45,
  },
  {
    slug: 'calm-minimal',
    title: 'Calm & Minimal',
    tagline: 'Uncluttered geometry, soft gradients, and serene architectural forms.',
    description:
      'Clean minimalist wallpapers with soft twilight horizons, ceramic arches, white architectural symmetry, and serene color fields for calm screens.',
    intro:
      'Wallpapers for people who want the screen to stay quiet: soft gradients, pale arches, plain architectural forms and wide empty areas. Nothing here competes with open windows or home-screen icons, and the low-contrast palettes are gentle on tired eyes. Choose a landscape piece for a work desktop or a portrait one for a phone that should feel uncluttered.',
    match: (wp) =>
      wp.data.category === 'minimal' ||
      wp.data.category === 'architecture' ||
      hasAny(wp, ['minimal', 'minimalist', 'calm', 'pastel', 'symmetry', 'arches']),
  },
  {
    slug: 'nordic-nature',
    title: 'Nordic & Wild Nature',
    tagline: 'Misty alpine lakes, aurora fjords, basalt coasts, and misty pine forests.',
    description:
      'Atmospheric nature wallpapers capturing northern lights over Norwegian fjords, misty cedar valleys, Icelandic black-sand beaches, and serene mountain lakes.',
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
  },
  {
    slug: 'pure-black-amoled-essentials',
    title: 'Pure Black AMOLED Essentials',
    seoTitle: 'Pure Black AMOLED Wallpapers (#000000) – OLED Essentials',
    tagline: 'True deep-black backgrounds crafted for maximum OLED contrast and battery efficiency.',
    description:
      'True #000000 pure-black AMOLED wallpapers that switch off OLED pixels for battery savings and crisp lock-screen clock contrast. Free 4K & QHD+, no sign-up.',
    intro:
      'A tighter pick for OLED owners: backgrounds that stay close to true black, with only a thin metallic edge, a small eclipse ring or a faint neon line breaking the dark. Because most of the screen is off, they save a little battery and give the strongest contrast. Best on phones with an OLED panel, and on desktop monitors used in a dark room.',
    match: (wp) =>
      hasAny(wp, ['amoled', 'oled', 'void', 'obsidian', 'eclipse', 'matte-black']),
    coverFilter: (wp) => luma(wp) < 45,
  },
  {
    slug: 'nordic-minimalist-calm',
    title: 'Nordic Minimalist Calm',
    tagline: 'Misty fjords, pale dawn horizons, and serene Scandinavian simplicity.',
    description:
      'Calm Nordic-inspired minimalist wallpapers blending misty alpine lakes, soft twilight gradients, pine silhouettes, and uncluttered architectural forms.',
    intro:
      'Scandinavian simplicity on a screen: pale dawn horizons, fog over still water, single pine silhouettes and soft twilight gradients. The tones are cold but gentle, and there is always some empty space for widgets, clocks and icons. A good fit for reading, writing or any day when you want less visual noise.',
    match: (wp) =>
      hasAny(wp, ['nordic', 'misty', 'alpine', 'foggy', 'calm', 'minimal', 'minimalist', 'pine', 'twilight']),
  },
  {
    slug: 'clean-workspace-light',
    title: 'Clean Workspace Light',
    tagline: 'Bright, airy porcelain, stone, and daylight palettes for calm focus.',
    description:
      'Daylight-ready minimalist wallpapers in warm linen, alabaster, ivory, and soft pastel tones built for clean Light Mode desktops and distraction-free work.',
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
    tagline: 'Rain-slicked Tokyo alleys, laser prisms, and glowing midnight horizons.',
    description:
      'Futuristic neon and synthwave wallpapers with electric cyan, magenta, crimson, and nocturnal city reflections built to pop on high-contrast OLED screens.',
    intro:
      'Neon after dark: rain-slick alleys, laser prisms, magenta and cyan glow, and city reflections on wet pavement. The black surroundings keep colours vivid on OLED and gaming monitors, and the strong accents make a dark desktop feel alive. Choose a wide piece for a gaming setup or a tall one for a high-energy lock screen.',
    match: (wp) =>
      hasAny(wp, ['cyberpunk', 'neon', 'tokyo', 'synth', 'synthwave', 'laser', 'portal', 'magenta']),
    // Covers: only the photographic pieces; the flat ring/portal renders stay out of the thumbnails.
    coverFilter: (wp) =>
      [
        'rainy-tokyo-lantern-alley-night',
        'emerald-magenta-emission-nebula-dust-pillars-4k',
        'oil-droplets-on-water-teal-magenta-gold-4k',
        'ink-drops-backlit-water-magenta-ultramarine-swirl-phone',
      ].includes(wp.id),
  },
  {
    slug: 'aesthetic-phone-wallpapers',
    title: 'Aesthetic Phone',
    seoTitle: 'Aesthetic Phone Wallpapers – Clock-Safe QHD+ Lock Screens',
    tagline: 'Soft palettes, glass light, and vertical compositions framed for mobile lock screens.',
    description:
      'Free QHD+ aesthetic phone wallpapers framed for clean iPhone & Android lock screens: matcha linen, fluted glass, and soft minimal light. No watermarks.',
    intro:
      'A great aesthetic phone wallpaper sets the tone every time you lift your screen without competing against widgets, notification cards, or the lock-screen clock. This curated vertical set focuses on quiet visual harmony: soft frosted-glass refractions, silk waves, misty dawn gradients, and tactile minimal textures cropped specifically for tall 9:16 and 9:19.5 smartphone displays. Every image leaves generous visual breathing room near the upper third so time and date typography stay legible at a glance, whether you use iOS depth effects or a clean Android home screen with minimal icon packs. Pair the lighter porcelain and lavender scenes with soft neutral widgets during the day, or choose the moody sapphire and violet pieces for evening comfort. All downloads are watermark-free and sized cleanly for modern retina and QHD phones.',
    coverFilter: (wp) =>
      [
        'matcha-ceramic-cup-sunlit-linen-phone',
        'plum-orchid-reeded-glass-phone',
        'rainy-window-warm-interior-aesthetic-phone',
        'wabi-sabi-sunlit-plaster-arch-phone',
        'rose-magenta-ceramic-minimal-phone',
        'velvet-rose-peony-dew-phone',
      ].includes(wp.id),
    match: (wp) =>
      !hasTag(wp, 'motivation') &&
      wp.data.orientation === 'portrait' &&
      (wp.data.category === 'minimal' ||
        wp.data.category === 'abstract' ||
        hasAny(wp, [
          'aesthetic',
          'cozy',
          'wabi-sabi',
          'matcha',
          'ceramic',
          'linen',
          'plaster',
          'terracotta',
          'reeded-glass',
          'botanical',
          'floral',
          'rainy-window',
          'rain',
          'window',
          'pastel',
          'silk',
          'glass',
          'gradient',
          'lavender',
          'aurora',
          'soft',
          'minimal',
        ])),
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
      hasAny(wp, ['winter', 'snow', 'snowy', 'snowfall', 'glacier', 'ice', 'icy', 'frost', 'frosted', 'frozen', 'arctic']),
  },
  {
    slug: 'minimal-work-desktop',
    title: 'Minimal Work Desktop',
    tagline: 'Low-clutter architecture, soft horizons, and muted surfaces built for deep daily focus.',
    description:
      'Minimal work desktop wallpapers in 4K: quiet architectural geometry, matte horizons, ceramic curves, and calm low-contrast scenes for distraction-free screens.',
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
    tagline: 'Deep obsidian shadows and restrained luminous accents tailored for OLED phone lock screens.',
    description:
      'Dark mode lock screen wallpapers for OLED phones: true-black AMOLED accents, nocturnal horizons, glowing prisms, and low-glare vertical night scenes.',
    intro:
      'Checking your phone in a dim room should never feel like staring into a flashlight. These dark mode lock screen wallpapers are selected specifically for portrait OLED and AMOLED displays, combining deep near-black and pitch-black backgrounds with restrained focal accents—a thin horizon line, a moonlit silhouette, a subtle glass prism, or distant starlight. Because OLED panels switch off individual pixels in true black regions, darker lock screens look inkier, reduce nighttime glare, and help preserve battery life across always-on display modes. Each vertical frame keeps the upper portion calm and dark so white clock digits, widgets, and incoming alerts maintain effortless contrast. Whether you prefer pure minimalist obsidian geometry or nocturnal cosmic vistas, every background downloads cleanly at native smartphone resolution with zero compression artifacts.',
    coverFilter: (wp) => luma(wp) < 70,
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
    tagline: 'Misty forests, still alpine lakes, gentle hills, and quiet horizons for unhurried work.',
    description:
      'Calm nature wallpapers for focus in 4K and QHD: misty pine forests, tranquil alpine lakes, rolling foggy hills, and serene coastal horizons.',
    intro:
      'Studies on visual rest consistently point to soft natural horizons, muted greens, and atmospheric mist as the easiest scenes for tired eyes to settle on between deep work blocks. Calm nature for focus brings together unhurried outdoor compositions—still Nordic lakes at twilight, misty Pacific Northwest cedar valleys, rolling sage hills, and quiet ocean horizons—selected for low visual chaos and gentle tonal transitions. Unlike over-saturated travel postcards that distract from open apps, these natural backgrounds keep contrast balanced so text, terminal windows, and browser tabs remain comfortable to read over long sessions. Both widescreen desktop monitors and vertical mobile screens are covered, making it easy to carry the same peaceful outdoor mood from your morning desk setup to your phone lock screen.',
    match: (wp) =>
      wp.data.category === 'nature' ||
      hasAny(wp, ['mist', 'misty', 'fog', 'foggy', 'lake', 'fjord', 'forest', 'pine', 'hill', 'ocean', 'alpine']),
  },
  {
    slug: 'architectural-light-brutalism',
    title: 'Architectural Light & Brutalism',
    tagline: 'Sculpted concrete, travertine arches, spiral stairwells, and dramatic architectural shadows.',
    description:
      'Free 4K desktop and phone wallpapers showcasing brutalist concrete, sunlit travertine colonnades, spiral staircases, and minimalist architectural geometry.',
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
      'Built for OLED monitors and dark-mode gaming desks, this curated 4K set trades noisy neon clutter for rich true-black depth and sharp photographic detail. Inside you will find rain-slicked Kyoto alleys, dark anodized mechanical macros, classic coupes in wet slate, volcanic basalt, and moody deep-space horizons. Low average brightness keeps late-night sessions comfortable on the eyes while leaving calm shadow on the left side for game launchers, taskbar icons, and widgets. Every image is watermark-free at native 4K or ultrawide resolution.',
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
      'Designed for calm, editorial desktops, this collection brings together tactile surfaces and quiet interiors without over-processed AI gloss. Explore sunlit oak desks, Japanese tatami tea rooms, handmade washi paper, fluted Murano glass caustics, travertine arches, and warm rainy-window sanctuaries captured at crisp 4K resolution. Muted terracotta, linen, sage, and dusty blush tones sit comfortably behind light-mode or dark-mode toolbars while leaving breathing room for folders and widgets. Pick a daylight plaster scene for morning focus or a rainy library corner for evening reading.',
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
  // Motivation collections: published automatically once each has six wallpapers.
  {
    slug: 'discipline-lock-screens',
    title: 'Discipline Lock Screens',
    tagline: 'Short, firm reminders set low on dark pictures, clear of the clock.',
    description:
      'Discipline lock screen wallpapers for phones: short lines about showing up and keeping promises, set in clean type on dark desert, gold and mountain scenes.',
    intro:
      'Phone lock screens that carry one short, firm line about showing up and keeping your word. Each piece uses a dark desert, gold or mountain scene, with the text placed low so the clock and notifications stay clear. Set one as your lock screen to see the reminder every time you pick up the phone.',
    minItems: 6,
    match: (wp) => wp.data.orientation === 'portrait' && hasTag(wp, 'discipline'),
  },
  {
    slug: 'stoic-phone-wallpapers',
    title: 'Stoic Phone Quotes',
    tagline: 'Seneca and Marcus Aurelius on quiet fjords, auroras and cold coasts.',
    description:
      'Stoic phone wallpapers with lines from Seneca and Marcus Aurelius, set in a calm serif on dark fjords, auroras and northern skies. Lock-screen safe layout.',
    intro:
      'Lines from Seneca and Marcus Aurelius set in a calm serif over cold coasts, fjords and aurora skies. The text sits in the lower part of the screen, away from the clock and the notification area. They suit a lock screen you glance at many times a day, when a short reminder to stay steady is more useful than a photo alone.',
    minItems: 6,
    match: (wp) => wp.data.orientation === 'portrait' && hasTag(wp, 'stoic'),
  },
  {
    slug: 'study-focus-desktops',
    title: 'Study Focus Desktops',
    tagline: 'Plain light, concrete and stone with one quiet line for long study sessions.',
    description:
      'Study focus desktop backgrounds in 4K: one short line about deep work on calm concrete, stone and soft light, with open space left for icons and windows.',
    intro:
      'Desktop backgrounds for long study sessions: plain concrete, stone and soft light with a single short line about deep work. The text sits to one side, so windows and icons are not covered. Use them on a laptop or monitor when you want a quiet nudge to start, without a busy picture pulling your eyes away from the page.',
    minItems: 6,
    match: (wp) => wp.data.orientation === 'landscape' && hasTag(wp, 'study and focus'),
  },
];

/** Collections with enough wallpapers to publish (see `minItems`). */
export const liveCollections = (all: CollectionEntry<'wallpapers'>[]) =>
  COLLECTIONS.filter((c) => all.filter(c.match).length >= (c.minItems ?? 1));
