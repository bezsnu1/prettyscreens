/**
 * Hand-written theme pages at `/tag/<slug>/`, and where every other popular tag should lead.
 *
 * Search Console (Dec 2026): tag pages brought about one in nine Google clicks, so the best subjects
 * get a real page with its own text, while tags that repeat an existing hub point to that hub.
 * Keep this file free of `astro:` imports: tests and astro.config.mjs read it directly.
 */
import type { HubLink } from './seo-hubs';
import { tagSlug, isMotivationTagItem, type TagLikeWallpaper } from './tags.ts';

/** A theme page is shown to search engines only while it holds at least this many wallpapers. */
export const MIN_THEME_WALLPAPERS = 12;

export interface ThemePage {
  slug: string;
  /** Short name for chips and cards. */
  label: string;
  h1: string;
  /** Tag slugs whose wallpapers belong here (the page's own slug included). */
  tags: string[];
  /** Slug of the picture on the theme card, when the automatic pick does not show the subject. */
  cover?: string;
  /** Left out when TOP_TAG_OVERRIDES already holds a description for this slug. */
  description?: (n: number, n4k: number) => string;
  intro: string;
  tipsHeading: string;
  tips: { name: string; text: string }[];
  faqs: { q: string; a: string }[];
  /** Neighbouring theme pages. */
  related: string[];
  links: HubLink[];
}

const in4k = (n: number) => (n > 0 ? ` (${n} in 4K)` : '');

export const THEME_PAGES: ThemePage[] = [
  {
    slug: 'cozy',
    label: 'Cozy',
    h1: 'Cozy wallpapers',
    tags: ['cozy'],
    intro:
      'A small warm light against cold or rain is what makes a picture feel cozy. This page collects exactly that: a log cabin window on a snowy evening, a steaming latte by a rainy cafe window, a fireplace throwing sparks, an attic bedroom under a round window. There are upright pictures for phones, 16:9 pictures for monitors and a few wide rooms for 32:9 desks.',
    tipsHeading: 'Making a cozy wallpaper work',
    tips: [
      { name: 'Keep the lamp free', text: 'Lamps, mugs and candles usually sit on one side. Put desktop folders on the darker side, so the warm spot stays visible.' },
      { name: 'Mind night mode', text: 'If your screen shifts to warm tones in the evening, amber scenes turn even more orange. A picture with some blue dusk in it stays balanced.' },
      { name: 'Lock screen', text: 'Pick a scene with a plain wall, window or steam at the top, because the clock sits there.' },
    ],
    faqs: [
      { q: 'What makes a wallpaper cozy?', a: 'One small warm light in a darker or colder place: a lamp, a candle, a fire or a lit window. That contrast reads as shelter. Soft materials such as wool, wood and paper do the rest.' },
      { q: 'Are there cozy wallpapers for autumn and winter?', a: 'Yes. Snowy cabins and frosted windows fit winter, while coffee, books and maple leaves fit autumn. The Cozy Winter Desktop collection gathers the snowy ones in one place.' },
    ],
    related: ['cabin', 'autumn', 'blue-hour', 'japan'],
    links: [
      { href: '/4k/cozy/', label: 'Cozy 4K Desktop' },
      { href: '/phone/cozy/', label: 'Cozy Phone Wallpapers' },
      { href: '/collections/cozy-winter-desktop/', label: 'Cozy Winter Desktop' },
      { href: '/collections/dark-academia-cozy-reading/', label: 'Dark Academia & Reading' },
    ],
  },
  {
    slug: 'ocean',
    label: 'Ocean',
    h1: 'Ocean wallpapers',
    tags: ['ocean', 'sea', 'beach', 'coast', 'waves', 'lagoon', 'sea-stacks', 'surfing', 'underwater'],
    description: (n, n4k) =>
      `${n} free ocean wallpapers${in4k(n4k)}: turquoise lagoons, sea stacks, lighthouses and moonlit swell for desktop, ultrawide and phone. No watermarks.`,
    intro:
      'Sea stacks in silky water, a ring-shaped island around a turquoise lagoon, black sand with foam lace, a humpback breaching below snowy peaks, a lighthouse in rough weather. The set runs from bright tropical blue to a near-black night swell, so there is one for a light desktop and one for a dark phone. Many of the long coastlines also come as true 21:9 and 32:9 panoramas.',
    tipsHeading: 'Placing icons around a horizon',
    tips: [
      { name: 'Respect the horizon', text: 'A sea horizon is one straight line across the whole screen. Keep icon rows fully above or below it, otherwise labels cut through the brightest part.' },
      { name: 'Two monitors', text: 'Coastlines are the easiest pictures to stretch over two screens, because no single object has to sit in the middle, where the bezels are.' },
      { name: 'Phone', text: 'For a lock screen choose an upright picture with open sky or deep water at the top and waves at the bottom.' },
    ],
    faqs: [
      { q: 'Do you have dark ocean wallpapers for OLED screens?', a: 'Yes. Look for the moonlit swell, the black tide between basalt columns and the glowing jellyfish. Large parts of those pictures are close to black, so they stay dim on an OLED phone at night.' },
      { q: 'Which ocean wallpaper works across two monitors?', a: 'Pick one of the 32:9 panoramas, such as the calm basalt sea stacks or the Malibu sunset wave. Each is one continuous picture, so half of it goes to each screen. The free Dual-Monitor Splitter cuts it into two files for you.' },
    ],
    related: ['turquoise', 'lake', 'sunset', 'aurora'],
    links: [
      { href: '/devices/dual-monitor/', label: 'Dual Monitor 32:9 Hub' },
      { href: '/tools/dual-monitor-splitter/', label: 'Dual-Monitor Splitter' },
      { href: '/color/blue/', label: 'Blue Wallpapers' },
      { href: '/summer/', label: 'Summer Wallpapers' },
    ],
  },
  {
    slug: 'sunset',
    label: 'Sunset',
    h1: 'Sunset wallpapers',
    tags: ['sunset'],
    description: (n, n4k) =>
      `${n} free sunset wallpapers${in4k(n4k)}: pink seas, golden lavender rows, red canyons and burgundy fjords for desktop, ultrawide and phone. No sign-up.`,
    intro:
      'The last light of the day in one place: lavender rows going gold, palm silhouettes over a pink sea, wind-carved snow, red canyon mesas and a castle ruin on a snowy hill. Colors range from soft pastel pink to deep burgundy, and most scenes keep a calm sky above the horizon.',
    tipsHeading: 'Getting a smooth sunset sky',
    tips: [
      { name: 'Clock on the sky', text: 'The sky is the smoothest part of a sunset. On a phone, choose one with the sun low in the frame so the clock sits on plain color.' },
      { name: 'Use the original file', text: 'Skies are the first thing to suffer from compression. Set the downloaded file itself, not a screenshot or a copy sent through a chat app.' },
      { name: 'Accent color', text: 'Orange and pink skies look natural with a warm accent. Windows can pick one from the picture under Settings, Personalization, Colors.' },
    ],
    faqs: [
      { q: 'Why does my sunset wallpaper show stripes in the sky?', a: 'That is called color banding. It appears when a smooth gradient is saved with heavy compression, or shown on a screen with few color steps. Download the full-size file, set it directly, and follow our color banding guide if stripes remain.' },
      { q: 'Sunset or sunrise: what is the difference on screen?', a: 'The sunsets here lean orange, red and violet, often with dark silhouettes. The sunrise page is paler and softer, with more mist. If you work with light windows open all day, the sunrise pictures blend in better.' },
    ],
    related: ['sunrise', 'blue-hour', 'desert', 'pastel'],
    links: [
      { href: '/guides/color-banding-fix/', label: 'Fix Color Banding' },
      { href: '/collections/warm-golden-hour/', label: 'Warm & Golden Hour' },
      { href: '/color/orange/', label: 'Orange Wallpapers' },
      { href: '/4k/nature/', label: 'Nature 4K Desktop' },
    ],
  },
  {
    slug: 'sunrise',
    label: 'Sunrise',
    h1: 'Sunrise wallpapers',
    tags: ['sunrise', 'dawn'],
    intro:
      'Early light is softer than evening light, and these wallpapers lean into it: mist in the valleys, a red fox in a frosty birch wood, hot air balloons over fog, ice turning pink at the edge of a lake. Most of them are low in contrast, which makes them easy to live with behind windows and icons all day.',
    tipsHeading: 'Morning light on your screen',
    tips: [
      { name: 'Watch the labels', text: 'Desktop icon labels are usually white. On a very pale sky they can get lost, so line icons up over trees, hills or water instead.' },
      { name: 'Light mode', text: 'Pale dawn skies sit well behind light windows and a light taskbar, where a dark picture would look like a hole in the screen.' },
      { name: 'Wake up to it', text: 'On an iPhone you can link a lock screen to a Focus, so a sunrise shows in the morning and something darker takes over at night.' },
    ],
    faqs: [
      { q: 'Are sunrise wallpapers good for work?', a: 'They are a practical choice. Misty dawn scenes have low contrast and few tiny details, so folders, text and windows stay easy to read on top of them.' },
      { q: 'Are there winter sunrises too?', a: 'Yes, a good part of this page is cold-weather dawn: frozen lakes with bubbles in the ice, snowy forest paths, icy coasts and a sauna cabin on a white shore.' },
    ],
    related: ['mist', 'sunset', 'pastel', 'field'],
    links: [
      { href: '/guides/iphone-focus-lock-screens/', label: 'iPhone Focus Lock Screens' },
      { href: '/collections/calm-nature-for-focus/', label: 'Calm Nature for Focus' },
      { href: '/light/', label: 'Light Mode Wallpapers' },
      { href: '/winter/', label: 'Winter Wallpapers' },
    ],
  },
  {
    slug: 'stars',
    label: 'Stars & Milky Way',
    h1: 'Star & Milky Way wallpapers',
    tags: ['stars', 'milky-way', 'night-sky'],
    description: (n, n4k) =>
      `${n} free star wallpapers${in4k(n4k)}: Milky Way arches over alpine lakes, spiral galaxies and comets for desktop, ultrawide and OLED phones. No sign-up.`,
    intro:
      'Milky Way arches over mountain lakes, spiral galaxies with golden cores, a comet above snowy peaks, a lava river glowing under the stars. The night landscapes keep a dark foreground where icons can sit. The deep-space ones are mostly black, which suits OLED screens.',
    tipsHeading: 'Keeping the stars sharp',
    tips: [
      { name: 'Match your resolution', text: 'A small star is only a pixel or two wide, so it is the first thing lost when a picture is resized. Download the size that matches your screen.' },
      { name: 'Icons on the ground', text: 'Put icons over the dark mountains or forest at the bottom and leave the bright band of the Milky Way clear.' },
      { name: 'Dim the room', text: 'On a regular LCD monitor black glows gray in a dark room. A slightly lower brightness brings the night back.' },
    ],
    faqs: [
      { q: 'Why do the stars look blurry on my screen?', a: 'Usually the picture was scaled. Because stars are so small, any resizing smears them. Choose your exact resolution in the size list on the wallpaper page and set the picture to fill the screen without extra zoom.' },
      { q: 'Are starry wallpapers good for OLED phones?', a: 'Yes. On an OLED screen black pixels are switched off, and a night sky is mostly black. The wallpapers tagged AMOLED here use true black backgrounds.' },
    ],
    related: ['aurora', 'blue-hour', 'desert', 'monochrome'],
    links: [
      { href: '/category/space/', label: 'Space Wallpapers' },
      { href: '/phone/space/', label: 'Space Phone Wallpapers' },
      { href: '/collections/deep-space-cosmos/', label: 'Deep Space & Cosmos' },
      { href: '/guides/blurry-wallpaper-fix/', label: 'Fix a Blurry Wallpaper' },
    ],
  },
  {
    slug: 'desert',
    label: 'Desert',
    h1: 'Desert wallpapers',
    tags: ['desert', 'dunes', 'sand-dunes', 'sandstone'],
    description: (n, n4k) =>
      `${n} free desert wallpapers${in4k(n4k)}: golden dunes, moonlit black sand, slot canyons and red mesas for desktop, ultrawide and phone. No sign-up.`,
    intro:
      'A dune is the simplest landscape there is: one curve, one shadow, one color. That is why it works so well behind icons. Here you will find golden Saharan ridges, moonlit black dunes, a slot canyon glowing orange, red sandstone mesas and wide panoramas for 21:9 and 32:9 monitors.',
    tipsHeading: 'Choosing between sand, stone and night',
    tips: [
      { name: 'Crowded desktop', text: 'Take a muted peach or dusty rose dune. It has almost no small detail, so dozens of icons stay readable.' },
      { name: 'Dark theme', text: 'The moonlit black dunes are the night version: thin silver edges on near-black sand.' },
      { name: 'Ultrawide', text: 'Use a canyon or mesa panorama made for 21:9 or 32:9. A 16:9 dune stretched to that width loses its top and bottom.' },
    ],
    faqs: [
      { q: 'Which desert wallpaper is best for a clean, minimal desktop?', a: 'The soft single-color dunes: muted peach, dusty rose, or the aerial view of beige and terracotta sand. They read almost like a plain background, with a gentle shadow for depth.' },
      { q: 'Are there desert wallpapers with stars?', a: 'Yes. A desert arch under the Milky Way core, a galactic arch over basalt and a silver dune at night are all on this page, and more night skies are on the star wallpapers page.' },
    ],
    related: ['sunset', 'stars', 'monochrome', 'gold'],
    links: [
      { href: '/collections/warm-neutral-beige-aesthetic/', label: 'Warm Neutral & Beige' },
      { href: '/minimal/', label: 'Minimal Wallpapers' },
      { href: '/ultrawide/', label: 'Ultrawide Wallpapers' },
      { href: '/color/orange/', label: 'Orange Wallpapers' },
    ],
  },
  {
    slug: 'gold',
    cover: 'golden-fireworks-snowy-fjord-reflection-4k',
    label: 'Gold',
    h1: 'Gold wallpapers',
    tags: ['gold', 'golden'],
    description: (n, n4k) =>
      `${n} free gold wallpapers${in4k(n4k)}: gold veins in black marble, golden larches, sparkle on navy and fireworks for desktop and phone. No watermarks.`,
    intro:
      'Gold means two things on this page. One is golden light, on larch forests, lavender rows and misty hills. The other is gold as a material: gold veins in marbled ink, confetti on black velvet, bubbles, sequins and fireworks over a fjord. The first kind is calm, the second is festive.',
    tipsHeading: 'Making gold look like gold',
    tips: [
      { name: 'Raise the brightness a little', text: 'Gold is a mix of bright highlights and brown shadows. On a very dim screen only the brown is left.' },
      { name: 'Go easy on widgets', text: 'Sparkle and bokeh already carry a lot of detail. One clock and one widget are enough on top of them.' },
      { name: 'Pick by season', text: 'Fireworks and confetti belong to New Year. Aspens and larches fit autumn. The marbled ink works all year.' },
    ],
    faqs: [
      { q: 'Do you have black and gold wallpapers?', a: 'Yes. Look for the liquid gold and black marble swirls, the gold and silver confetti on black velvet, and the golden sparkle on midnight navy.' },
      { q: 'Why does gold look yellow or flat on my screen?', a: 'The display is probably set to a cool or very vivid color mode. Switch the phone or monitor to its natural or standard mode, and the warm shadows that make gold look metallic come back.' },
    ],
    related: ['autumn', 'sunset', 'macro', 'desert'],
    links: [
      { href: '/new-year/', label: 'New Year Wallpapers' },
      { href: '/collections/warm-golden-hour/', label: 'Warm & Golden Hour' },
      { href: '/color/black/', label: 'Black Wallpapers' },
      { href: '/color/orange/', label: 'Orange Wallpapers' },
    ],
  },
  {
    slug: 'blue-hour',
    label: 'Blue hour',
    h1: 'Blue hour wallpapers',
    tags: ['blue-hour', 'twilight'],
    description: (n, n4k) =>
      `${n} free blue hour and twilight wallpapers${in4k(n4k)}: lit cabins, snowy ridges and violet dusk for desktop, ultrawide and phone. No watermarks.`,
    intro:
      'Blue hour is the short time after sunset or before sunrise when the sun is already below the horizon, the sky turns deep blue and the first lamps are on. Cabins with lit windows, a lighthouse in a storm, Lapland spruces and snowy ridges all change in it. Twilight scenes in violet and amethyst are here too.',
    tipsHeading: 'Between day and night',
    tips: [
      { name: 'Leave the lit window alone', text: 'Many of these pictures have a single warm light. Keep icons away from it, it is the point of the picture.' },
      { name: 'Dark mode with color', text: 'Dusk blue gives a dark theme some color without going fully black, so shapes stay visible behind windows.' },
      { name: 'Match phone and desktop', text: 'Blue hour looks consistent across scenes, so two different pictures still feel like a set.' },
    ],
    faqs: [
      { q: 'What is blue hour?', a: 'The period shortly before sunrise and after sunset when the sun is a few degrees below the horizon and only blue light reaches the sky. It often lasts around 20 to 40 minutes, and longer in the far north.' },
      { q: 'Blue hour or night wallpapers: which should I choose?', a: 'Night wallpapers drop to black, which suits OLED phones. Blue hour keeps shapes and color in the shadows, which suits regular monitors, where black tends to look gray.' },
    ],
    related: ['cabin', 'stars', 'aurora', 'sunset'],
    links: [
      { href: '/color/blue/', label: 'Blue Wallpapers' },
      { href: '/color/purple/', label: 'Purple Wallpapers' },
      { href: '/4k/night/', label: 'Night 4K Desktop' },
      { href: '/phone/night/', label: 'Night Phone Wallpapers' },
    ],
  },
  {
    slug: 'macro',
    label: 'Macro',
    h1: 'Macro wallpapers',
    tags: ['macro'],
    intro:
      'Up close, ordinary things turn into landscapes: scales on a butterfly wing, frost growing over a red leaf, dew on a lavender iris, ink curling through lit water, the cage of a titanium watch. Soft backgrounds and one crisp edge are the whole point of a macro picture.',
    tipsHeading: 'Using close-ups without the clutter',
    tips: [
      { name: 'Lock screen first', text: 'Strong textures compete with app icons. Use a macro on the lock screen and something plain on the home screen.' },
      { name: 'Subject low, clock high', text: 'Look for a petal or crystal in the lower half with a soft background above it.' },
      { name: 'Check it at 100%', text: 'Open the file at full size once. The subject should have a clean edge, while the background is meant to be soft.' },
    ],
    faqs: [
      { q: 'Why is part of a macro wallpaper blurry?', a: 'That is the macro look. Only a thin slice is in focus and everything in front of it and behind it melts away. If the subject itself looks soft too, the file was probably scaled, so download your exact resolution.' },
      { q: 'Are macro wallpapers good for a home screen?', a: 'The calm ones are: a single leaf, a petal or a drop on a plain background. Save crystals, sequins and frost patterns for the lock screen, where no icons cover them.' },
    ],
    related: ['botanical', 'flowers', 'gold', 'monochrome'],
    links: [
      { href: '/collections/tactile-craft-glass-paper/', label: 'Tactile Craft, Glass & Paper' },
      { href: '/collections/liquid-chrome-glass-textures/', label: 'Liquid Chrome & Glass' },
      { href: '/category/abstract/', label: 'Abstract Wallpapers' },
      { href: '/guides/lock-vs-home-screen/', label: 'Lock vs Home Screen' },
    ],
  },
  {
    slug: 'botanical',
    label: 'Botanical',
    h1: 'Botanical wallpapers',
    tags: ['botanical', 'ferns', 'leaves', 'monstera'],
    intro:
      'Leaves, ferns, moss and stems rather than bouquets: monstera with raindrops on sage plaster, eucalyptus in frosted glass, wet ferns on dark basalt, a maple canopy seen from below. The greens are mostly muted, so they sit quietly behind text and windows.',
    tipsHeading: 'Quiet green or deep forest',
    tips: [
      { name: 'One stem, lots of space', text: 'The still-life pictures with a single branch or vase leave most of the frame empty. They are the best pick for a desktop full of folders.' },
      { name: 'Full foliage', text: 'Rainforest and fern scenes are busier. They look best on a lock screen or on a second monitor without icons.' },
      { name: 'Pull the color out', text: 'The Wallpaper Color Palette tool reads the exact sage or moss shade, which you can reuse as an accent color.' },
    ],
    faqs: [
      { q: 'What is the difference between the botanical and flower pages?', a: 'Botanical is about leaves, moss, ferns and simple stems, so it is mostly green. The flower page gathers blossoms and lavender fields, with far more pink, violet and red.' },
      { q: 'Which botanical wallpaper is the calmest?', a: 'A single eucalyptus or olive stem against plaster or pale oak. There is one main shape, soft light and no strong contrast, so it almost disappears behind your work.' },
    ],
    related: ['flowers', 'macro', 'mist', 'japan'],
    links: [
      { href: '/collections/sage-green-botanical-aesthetic/', label: 'Sage Green & Botanical' },
      { href: '/color/green/', label: 'Green Wallpapers' },
      { href: '/phone/green/', label: 'Green Phone Wallpapers' },
      { href: '/tools/wallpaper-color-palette/', label: 'Wallpaper Color Palette' },
    ],
  },
  {
    slug: 'flowers',
    label: 'Flowers',
    h1: 'Flower wallpapers',
    tags: ['flowers', 'flower', 'wildflowers', 'lavender', 'cherry-blossom', 'peony', 'iris', 'camellia', 'calla-lily', 'sunflowers', 'magnolia', 'tulip', 'wisteria', 'lotus'],
    description: (n, n4k) =>
      `${n} free flower wallpapers${in4k(n4k)}: dewy peonies, black-background magnolia, cherry blossom and lavender rows for phone and desktop. No watermarks.`,
    intro:
      'Single blossoms and whole fields: a peony covered in raindrops, a white calla lily on charcoal, a cherry tree over a still pond, lavender rows at sunset, poppies in warm light. The close-ups are made for phones, the fields and canals fill a wide monitor.',
    tipsHeading: 'Flowers that leave room for the clock',
    tips: [
      { name: 'Bloom below the clock', text: 'For a lock screen pick a flower that sits in the middle or lower part of the picture, with soft color above it.' },
      { name: 'Black background', text: 'Magnolia and dahlia on black, or a calla lily on charcoal, look striking on OLED and keep the screen dim.' },
      { name: 'Fields for desktops', text: 'Rows of lavender lead the eye into the distance, so the picture has depth even with a few windows open.' },
    ],
    faqs: [
      { q: 'Do you have flower wallpapers with a black background?', a: 'Yes. The ivory magnolia and the crimson dahlia sit on pitch black, and two white calla lilies stand against dark charcoal. All of them are upright phone wallpapers.' },
      { q: 'Which flowers can I find here?', a: 'Peony, camellia, magnolia, iris, bougainvillea, calla lily, dahlia, tulip, crocus, snowdrop, wisteria, lavender, lupine, poppy, sunflower and cherry blossom.' },
    ],
    related: ['botanical', 'field', 'macro', 'pastel'],
    links: [
      { href: '/spring/', label: 'Spring Wallpapers' },
      { href: '/summer/', label: 'Summer Wallpapers' },
      { href: '/color/pink/', label: 'Pink Wallpapers' },
      { href: '/color/purple/', label: 'Purple Wallpapers' },
    ],
  },
  {
    slug: 'autumn',
    label: 'Autumn',
    h1: 'Autumn wallpapers',
    tags: ['autumn'],
    description: (n, n4k) =>
      `${n} free autumn and fall wallpapers${in4k(n4k)}: red maples, golden larches, a stone viaduct and a castle in fog for desktop and phone.`,
    intro:
      'Red maples over a Japanese garden, golden aspens, larches above a turquoise lake, a red train crossing a stone viaduct, and a cappuccino next to a notebook and fallen leaves. Some are loud with color, others are mostly fog with a little orange in it.',
    tipsHeading: 'Fall color without the noise',
    tips: [
      { name: 'When to switch', text: 'In much of the northern hemisphere leaves turn between late September and early November, a good moment to change the picture.' },
      { name: 'Red on black', text: 'The backlit maple leaf on pure black is the boldest phone option and stays dim on OLED.' },
      { name: 'Busy forest, plain icons', text: 'Leaves are full of small detail. On a home screen, fewer icons on the first page help more than a different picture.' },
    ],
    faqs: [
      { q: 'Are autumn and fall wallpapers the same thing here?', a: 'Yes. Both words lead to this page, whichever one you use for the season.' },
      { q: 'Which autumn wallpaper suits a work computer?', a: 'The misty vineyard hills and the hilltop castle in morning fog. The season is clearly there, but the contrast is low and the fog leaves room for windows and folders.' },
    ],
    related: ['mist', 'gold', 'cozy', 'japan'],
    links: [
      { href: '/collections/cozy-aesthetic-desktop/', label: 'Cozy Aesthetic Desktop' },
      { href: '/color/orange/', label: 'Orange Wallpapers' },
      { href: '/color/red/', label: 'Red Wallpapers' },
      { href: '/guides/seasonal-wallpaper-refresh/', label: 'Seasonal Refresh Guide' },
    ],
  },
  {
    slug: 'turquoise',
    label: 'Turquoise',
    h1: 'Turquoise wallpapers',
    tags: ['turquoise', 'teal'],
    description: (n, n4k) =>
      `${n} free turquoise and teal wallpapers${in4k(n4k)}: lagoons from above, glacial rivers, clear lake ice and glowing teal details for desktop and phone.`,
    intro:
      'Turquoise sits between blue and green, and water makes it in a few ways: shallow sea over white sand, rivers fed by glaciers, thick clear lake ice. All three are here, together with teal glass, glowing mushrooms on black and a peacock feather.',
    tipsHeading: 'Getting the blue-green right',
    tips: [
      { name: 'Natural color mode', text: 'Vivid phone modes push turquoise toward neon. Switch to the natural mode if the water looks unreal.' },
      { name: 'Views from above', text: 'Lagoons and river deltas seen from the air have no horizon, so they survive almost any crop.' },
      { name: 'Label contrast', text: 'White icon labels read well on deep teal and poorly on pale shallow water, so keep folders on the darker part.' },
    ],
    faqs: [
      { q: 'Is teal the same as turquoise?', a: 'They are close neighbors. Turquoise is lighter and brighter, teal is darker and more muted. Both are on this page, so you can compare them side by side.' },
      { q: 'Why does turquoise look different on my phone and my monitor?', a: 'Phones usually show a wider range of colors than office monitors, and blue-green is where the difference is easiest to see. A natural or sRGB display mode on both devices brings them closer.' },
    ],
    related: ['ocean', 'lake', 'aurora', 'macro'],
    links: [
      { href: '/color/blue/', label: 'Blue Wallpapers' },
      { href: '/color/green/', label: 'Green Wallpapers' },
      { href: '/summer/', label: 'Summer Wallpapers' },
      { href: '/guides/wallpaper-colors-look-washed-out/', label: 'Colors Look Washed Out?' },
    ],
  },
  {
    slug: 'mist',
    label: 'Mist & fog',
    h1: 'Mist & fog wallpapers',
    tags: ['mist', 'misty', 'fog'],
    description: (n, n4k) =>
      `${n} free misty and foggy wallpapers${in4k(n4k)}: layered pine ridges, quiet lakes and bridges in fog for desktop, ultrawide and phone. No sign-up.`,
    intro:
      'Fog takes detail away, which is exactly what a desktop needs. Layers of pines, a lone oak on a white field, a bridge disappearing into gray, rice terraces at sunrise: the eye still gets depth, while icons and windows stay readable.',
    tipsHeading: 'Why fog is easy to work with',
    tips: [
      { name: 'Built-in calm area', text: 'The foggy part of the picture works like a plain background. Put your folders there and leave the sharp trees free.' },
      { name: 'Send the file, not a copy', text: 'Soft gray gradients show compression quickly. Move the download by cable or cloud folder, not through a chat app that shrinks pictures.' },
      { name: 'Gray days, gray screens', text: 'If plain fog feels too cold, choose one with morning sun in it. The mist turns warm and the calm stays.' },
    ],
    faqs: [
      { q: 'Why are misty wallpapers good for work?', a: 'They have low contrast and few small shapes, so nothing in the background competes with text. The layers still give the picture depth, so it does not feel like an empty screen.' },
      { q: 'Are there foggy wallpapers for ultrawide monitors?', a: 'Yes. The green fjord valley at sunrise, the pine boathouse on a calm fjord and the black-and-white suspension bridge are stored as wide files, so nothing has to be stretched.' },
    ],
    related: ['sunrise', 'lake', 'field', 'monochrome'],
    links: [
      { href: '/collections/calm-nature-for-focus/', label: 'Calm Nature for Focus' },
      { href: '/collections/nordic-minimalist-calm/', label: 'Nordic Minimalist Calm' },
      { href: '/4k/forest/', label: 'Forest 4K Desktop' },
      { href: '/guides/wallpaper-for-focus-productivity/', label: 'Wallpapers for Focus' },
    ],
  },
  {
    slug: 'aurora',
    label: 'Aurora',
    h1: 'Aurora wallpapers',
    tags: ['aurora', 'northern-lights'],
    description: (n, n4k) =>
      `${n} free aurora wallpapers${in4k(n4k)}: northern lights over fjord cabins, frozen lakes and Lofoten peaks for desktop, ultrawide and phone. No sign-up.`,
    intro:
      'Green, pink and violet northern lights over fjord cabins, frozen lakes, a lighthouse and the peaks of Lofoten, plus two views from orbit with the glow along the night side of Earth. The sky does all the work here, so the ground stays dark and simple.',
    tipsHeading: 'Northern lights on a screen',
    tips: [
      { name: 'Use the dark ground', text: 'Snow, rock and forest at the bottom are the place for the dock and for icon rows. Leave the sky open.' },
      { name: 'Best on OLED', text: 'Bright curtains against a nearly black sky are what OLED screens show best.' },
      { name: 'Go wide', text: 'An aurora arc spreads sideways, so the wide view of Iceland basalt stacks in 21:9 looks natural on an ultrawide monitor.' },
    ],
    faqs: [
      { q: 'Are aurora and northern lights the same thing?', a: 'Northern lights are the aurora seen in the north. In the south the same glow is called southern lights. Green is the most common color, with pink and violet at the edges.' },
      { q: 'Which aurora wallpaper is best for a phone?', a: 'An upright one where the light rises from the horizon, such as the Norwegian fjord, the red cabin by a frozen lake or the pink aurora over a snowy spruce forest.' },
    ],
    related: ['stars', 'cabin', 'blue-hour', 'turquoise'],
    links: [
      { href: '/collections/nordic-nature/', label: 'Nordic & Wild Nature' },
      { href: '/winter/', label: 'Winter Wallpapers' },
      { href: '/category/space/', label: 'Space Wallpapers' },
      { href: '/phone/night/', label: 'Night Phone Wallpapers' },
    ],
  },
  {
    slug: 'cabin',
    label: 'Cabins',
    h1: 'Cabin wallpapers',
    tags: ['cabin'],
    description: (n, n4k) =>
      `${n} free cabin wallpapers${in4k(n4k)}: snowy log cabins, mountain huts under the Milky Way and red fjord houses for desktop and phone. No sign-up.`,
    intro:
      'Small wooden houses in big cold landscapes: a log cabin below alpine peaks, a mountain hut under the Milky Way, a sauna on a frozen shore, fjord cabins with the aurora overhead. One lit window is often the only warm point in the picture.',
    tipsHeading: 'A small house in a big picture',
    tips: [
      { name: 'Scale is the trick', text: 'The cabin is tiny on purpose. Do not zoom in to make it bigger, the empty snow around it gives you space for icons.' },
      { name: 'Clock over the sky', text: 'On the upright versions the house sits low and the sky fills the top, so the lock screen clock has room.' },
      { name: 'Evening pair', text: 'Use a cabin from outside on the desktop and a cozy interior on the phone. Together they read as one place.' },
    ],
    faqs: [
      { q: 'Do you have cabin wallpapers for phones?', a: 'Yes, several are upright: the timber cabin at blue hour, the glowing wooden house in the pines, the hut under the Milky Way and the red cabin with an aurora.' },
      { q: 'Are all the cabin wallpapers winter scenes?', a: 'Nearly all of them. Snow makes the lit window stand out, which is why the page leans that way. For warm interiors without snow, see the cozy page.' },
    ],
    related: ['cozy', 'aurora', 'blue-hour', 'stars'],
    links: [
      { href: '/collections/cozy-winter-desktop/', label: 'Cozy Winter Desktop' },
      { href: '/winter/', label: 'Winter Wallpapers' },
      { href: '/phone/cozy/', label: 'Cozy Phone Wallpapers' },
      { href: '/4k/mountains/', label: 'Mountain 4K Desktop' },
    ],
  },
  {
    slug: 'monochrome',
    label: 'Black & white',
    h1: 'Monochrome wallpapers',
    tags: ['monochrome', 'black-and-white'],
    description: (n, n4k) =>
      `${n} free monochrome wallpapers${in4k(n4k)}: black and white dunes, bridges in fog, ink art and moonlight for desktop, ultrawide and phone. No sign-up.`,
    intro:
      'Black, white and the grays between them: moonlit dunes, a suspension bridge in fog, ink drawings, a white spiral staircase, a crescent moon. With no color in the background, icons and widgets become the only colorful things on the screen.',
    tipsHeading: 'Building a black and white setup',
    tips: [
      { name: 'One accent color', text: 'Set a single accent color in your system. Against black and white it looks deliberate, not random.' },
      { name: 'Tinted icons', text: 'On an iPhone with iOS 18 or later, dark or tinted icons finish the look. Many Android phones offer themed icons too.' },
      { name: 'Choose your gray', text: 'High-contrast pictures suit a lock screen. Foggy grays are kinder behind windows on a monitor.' },
    ],
    faqs: [
      { q: 'Do black and white wallpapers save battery?', a: 'Only the dark ones, and only on OLED screens, where black pixels are switched off. A mostly white picture uses more power there, and on a regular LCD the wallpaper makes no real difference.' },
      { q: 'What is the difference between monochrome and black wallpapers?', a: 'Monochrome uses the full range from white to black. Black wallpapers stay dark almost everywhere and may include some color, for example a red edge or a blue planet.' },
    ],
    related: ['mist', 'stars', 'desert', 'macro'],
    links: [
      { href: '/color/black/', label: 'Black Wallpapers' },
      { href: '/color/gray/', label: 'Gray Wallpapers' },
      { href: '/minimal/', label: 'Minimal Wallpapers' },
    ],
  },
  {
    slug: 'field',
    label: 'Fields & meadows',
    h1: 'Field & meadow wallpapers',
    tags: ['field', 'meadow', 'hills', 'countryside', 'rice-terraces', 'vineyard'],
    description: (n, n4k) =>
      `${n} free field and meadow wallpapers${in4k(n4k)}: lavender rows, sunflowers, misty hills and rice terraces for desktop and phone. No watermarks.`,
    intro:
      'Open land with a low horizon: lavender rows, a sunflower field, misty vineyard hills, a red barn in the snow, rice terraces reflecting an orange sky. The lines run toward the distance, so even a small laptop screen gets a sense of space.',
    tipsHeading: 'Using open space',
    tips: [
      { name: 'Icons in the sky', text: 'The sky is usually the calmest half. On the desktop, move folders to the top corners and leave the rows of plants visible.' },
      { name: 'Follow the lines', text: 'Rows and roads pull the eye to one point. Do not cover that point with a widget.' },
      { name: 'Four seasons', text: 'There are spring meadows, summer sunflowers, autumn vineyards and snowy barns, so you can stay with one kind of view all year.' },
    ],
    faqs: [
      { q: 'Do you have simple rolling hills, like a classic computer background?', a: 'Yes. The winding road with a lone oak at sunrise and the blue hour hills with pines come closest: soft hills, open sky and very little else.' },
      { q: 'Which field wallpaper works on a phone?', a: 'The upright lavender rows with a lone tree, the purple lupines in a mountain meadow and the poppies at golden hour. Each keeps the flowers low and the sky at the top for the clock.' },
    ],
    related: ['flowers', 'sunrise', 'mist', 'lake'],
    links: [
      { href: '/summer/', label: 'Summer Wallpapers' },
      { href: '/spring/', label: 'Spring Wallpapers' },
      { href: '/4k/nature/', label: 'Nature 4K Desktop' },
      { href: '/phone/nature/', label: 'Nature Phone Wallpapers' },
    ],
  },
  {
    slug: 'lake',
    label: 'Lakes & rivers',
    h1: 'Lake & river wallpapers',
    tags: ['lake', 'frozen-lake', 'mountain-lake', 'river', 'stream'],
    description: (n, n4k) =>
      `${n} free lake and river wallpapers${in4k(n4k)}: mirror-calm tarns, a misty loch, clear lake ice and wooden docks for desktop, ultrawide and phone.`,
    intro:
      'Still water doubles everything above it, so a lake makes even a laptop screen feel wide. Here are mirror-calm mountain tarns, a Highland loch in mist, a wooden dock at dusk, clear ice full of bubbles, and rivers seen both from the bank and from the air.',
    tipsHeading: 'Working with reflections',
    tips: [
      { name: 'Mind the shoreline', text: 'In a mirrored view the shore runs across the middle of the screen. Keep icon rows on the sky or on the water, not on that line.' },
      { name: 'Ice as a texture', text: 'Cracks and frozen bubbles fill the whole frame, so they work best on a lock screen or a second monitor.' },
      { name: 'Vertical water', text: 'Streams and gorges suit phones, because the water leads from the bottom of the screen to the top.' },
    ],
    faqs: [
      { q: 'Are there frozen lake wallpapers?', a: 'Yes, plenty: turquoise alpine ice, frozen bubbles under the Milky Way, a snowy pier in the mist and a cracked lake with a green aurora.' },
      { q: 'Which lake wallpaper is best for an office screen?', a: 'The misty ones: a loch at silver dawn, lavender mist over calm water or the still lake with one lone tree. They have little contrast and no busy details behind your windows.' },
    ],
    related: ['mist', 'turquoise', 'ocean', 'aurora'],
    links: [
      { href: '/4k/mountains/', label: 'Mountain 4K Desktop' },
      { href: '/phone/nature/', label: 'Nature Phone Wallpapers' },
      { href: '/winter/', label: 'Winter Wallpapers' },
      { href: '/collections/calm-nature-for-focus/', label: 'Calm Nature for Focus' },
    ],
  },
  {
    slug: 'pastel',
    label: 'Pastel',
    h1: 'Pastel wallpapers',
    tags: ['pastel'],
    description: (n, n4k) =>
      `${n} free pastel wallpapers${in4k(n4k)}: soft pink skies, peach dunes, lavender mist and pale ice for phone and desktop. No watermarks, no sign-up.`,
    intro:
      'Pale pink, peach, lavender and ice blue without the candy look: sea ice at sunset, a stone cairn by a misty lake, white stairs on a pink wall, Mount Fuji mirrored at dusk. Colors stay soft, so the screen feels light without shouting.',
    tipsHeading: 'Soft color, readable icons',
    tips: [
      { name: 'Tame the brightness', text: 'Pastels are bright pictures. In the evening use the Dim slider on the wallpaper page and download a darker copy.' },
      { name: 'Dark clock text', text: 'On iPhone and most Android phones you can change the clock color. A deep gray or plum reads better on pale skies than white.' },
      { name: 'Light mode only', text: 'A pastel picture next to dark-mode windows looks harsh. It blends best with light menus and a light taskbar.' },
    ],
    faqs: [
      { q: 'Are pastel wallpapers too bright for the evening?', a: 'They can be. Every wallpaper page here has a Dim control: move the slider, see the result and download the darker version. The colors stay, only the glare goes.' },
      { q: 'Do you have pastel wallpapers that are not pink?', a: 'Yes. The succulent rosette leans green, the icy coast leans blue, the dunes are peach, and the misty lake and the lavender field stay violet.' },
    ],
    related: ['sunrise', 'flowers', 'sunset', 'mist'],
    links: [
      { href: '/light/', label: 'Light Mode Wallpapers' },
      { href: '/color/pink/', label: 'Pink Wallpapers' },
      { href: '/phone/pink/', label: 'Pink Phone Wallpapers' },
      { href: '/collections/aesthetic-phone-wallpapers/', label: 'Aesthetic Phone' },
    ],
  },
  {
    slug: '32-9',
    label: '32:9',
    h1: '32:9 wallpapers',
    tags: ['32-9', '32x9', 'dual-monitor', 'super-ultrawide'],
    intro:
      'Every wallpaper here is one continuous 32:9 panorama, twice as wide as a normal 16:9 monitor. It fits a single 49-inch super ultrawide, or two identical 16:9 monitors standing side by side. Coastlines, fjords, alpine roads, night skylines and quiet interiors were framed for this width from the start.',
    tipsHeading: 'Setting a 32:9 picture',
    tips: [
      { name: 'Windows, two monitors', text: 'Open Settings, Personalization, Background and choose Span. The picture then runs across both screens.' },
      { name: 'Mac, two monitors', text: 'macOS has no Span option. Cut the picture in two with the free splitter and set one half on each display.' },
      { name: 'One 49-inch monitor', text: 'Choose Fill. The file already has the right shape, so nothing gets cropped.' },
    ],
    faqs: [
      { q: 'What resolution is 32:9?', a: '5120×1440 on most 49-inch super ultrawide monitors and on two QHD screens, 3840×1080 on two Full HD screens and older 49-inch models, and 7680×2160 on two 4K screens or a 57-inch dual 4K monitor.' },
      { q: 'Can I use a 32:9 wallpaper on two different monitors?', a: 'It looks best when both have the same size and resolution. With a mixed pair, use the Dual-Monitor Splitter and set each half separately, so the horizon can be lined up by hand.' },
    ],
    related: ['ocean', 'mist', 'desert', 'blue-hour'],
    links: [
      { href: '/devices/dual-monitor/', label: 'Dual Monitor 32:9 Hub' },
      { href: '/devices/triple-monitor/', label: 'Triple Monitor 48:9 Hub' },
      { href: '/devices/odyssey-g9/', label: 'Odyssey G9 49" Hub' },
      { href: '/tools/dual-monitor-splitter/', label: 'Dual-Monitor Splitter' },
      { href: '/resolution/5120x1440/', label: '5120×1440 Wallpapers' },
      { href: '/resolution/3840x1080/', label: '3840×1080 Wallpapers' },
      { href: '/guides/ultrawide/', label: 'Ultrawide Wallpaper Guide' },
    ],
  },
  {
    slug: 'japan',
    label: 'Japan',
    h1: 'Japan wallpapers',
    tags: ['japan', 'japanese', 'kyoto', 'japanese-garden', 'zen-garden', 'bamboo'],
    description: (n, n4k) =>
      `${n} free Japan wallpapers${in4k(n4k)}: Kyoto moss gardens, bamboo groves, lantern alleys and temple roofs in snow for desktop, ultrawide and phone.`,
    intro:
      'Moss gardens in the rain, raked gravel, bamboo groves, an alley lit by paper lanterns, temple roofs under light snow and a tea room open to a white garden. This is the quiet side of Japan: wood, stone, water and paper, with no neon in sight.',
    tipsHeading: 'Quiet scenes, careful framing',
    tips: [
      { name: 'Look for the empty part', text: 'Raked gravel, fog between bamboo and plain walls are the natural place for folders and widgets.' },
      { name: 'Rain suits the evening', text: 'Wet stone and lantern light are dark enough for night work and warm enough not to feel gloomy.' },
      { name: 'Bamboo on a phone', text: 'Tall stems fit an upright screen and lead the eye up to the clock.' },
    ],
    faqs: [
      { q: 'Is there a Mount Fuji wallpaper?', a: 'Yes, Mount Fuji mirrored in a lake at pastel dusk. It is on the pastel page, because its colors belong there.' },
      { q: 'Do you have wallpapers in a Japanese art style?', a: 'A few: pink cherry blossom on gold washi paper and an indigo crane with a gold-leaf moon. For black and white drawings, see the manga and ink collection.' },
    ],
    related: ['mist', 'botanical', 'autumn', 'cozy'],
    links: [
      { href: '/collections/moody-rain-night-reflections/', label: 'Rain & Night Reflections' },
      { href: '/collections/tactile-craft-glass-paper/', label: 'Tactile Craft, Glass & Paper' },
      { href: '/4k/rain/', label: 'Rain 4K Desktop' },
    ],
  },
  {
    slug: 'wildlife',
    label: 'Animals',
    h1: 'Animal & wildlife wallpapers',
    tags: ['wildlife', 'animals', 'birds', 'bird'],
    description: (n) =>
      `${n} free animal and wildlife wallpapers: arctic foxes, snowy owls, a snow leopard, deer and wild horses, mostly for phone lock screens. No watermarks.`,
    intro:
      'Arctic foxes, snowy owls, a wolf among pines, a red deer stag in a highland glen, penguins on the ice and wild horses running through snow. Each picture has one clear animal and a quiet background, so it still works as a wallpaper and not only as a portrait.',
    tipsHeading: 'Animals and the clock',
    tips: [
      { name: 'Try the depth effect', text: 'On an iPhone the clock can sit slightly behind the head of an animal. It works when the head reaches just into the clock area.' },
      { name: 'Eyes above icons', text: 'On a home screen keep the face free. One empty icon row makes the difference.' },
      { name: 'White fur, bright screen', text: 'Snow scenes are bright. Lower the brightness a little at night or pick the owl at blue hour.' },
    ],
    faqs: [
      { q: 'Which animals can I find here?', a: 'Arctic and red foxes, a wolf, a snow leopard, snowy owls, cardinals, a robin, a waxwing, reindeer, a red deer stag, a mountain goat, a squirrel, penguins, a snow monkey, a humpback whale and wild horses.' },
      { q: 'Do these wallpapers work with the iPhone depth effect?', a: 'Many of them do, because the animal stands out clearly from a soft background. Check the picture first in the free Depth Effect tool, which shows how much of the subject overlaps the clock.' },
    ],
    related: ['mist', 'cabin', 'field', 'ocean'],
    links: [
      { href: '/tools/depth-effect-crop-checker/', label: 'Depth Effect Checker' },
      { href: '/guides/iphone-depth-effect/', label: 'iPhone Depth Effect Guide' },
      { href: '/winter/', label: 'Winter Wallpapers' },
      { href: '/phone/nature/', label: 'Nature Phone Wallpapers' },
    ],
  },
];

const THEME_BY_SLUG = new Map(THEME_PAGES.map((t) => [t.slug, t]));
export const themeOf = (slug: string): ThemePage | undefined => THEME_BY_SLUG.get(slug);

/**
 * Tags that repeat a page we already have. Their `/tag/` address is redirected in public/_redirects
 * (test/theme-pages.test.mjs keeps both lists equal) and links go straight to the target.
 */
export const TAG_REDIRECTS: Readonly<Record<string, string>> = {
  // Seasons
  winter: '/winter/', snow: '/winter/', christmas: '/christmas/', 'new-year': '/new-year/', spring: '/spring/', summer: '/summer/',
  // Looks and formats
  light: '/light/', bright: '/light/', dark: '/dark/', amoled: '/amoled/', oled: '/amoled/', minimal: '/minimal/',
  ultrawide: '/ultrawide/', phone: '/phone/', desktop: '/desktop/', '4k': '/4k/',
  // Categories
  nature: '/category/nature/', space: '/category/space/', astronomy: '/category/space/', abstract: '/category/abstract/',
  architecture: '/category/architecture/', cars: '/category/cars/', automotive: '/category/cars/',
  sports: '/category/sports/', gaming: '/4k/gaming/',
  // Colors
  black: '/color/black/', white: '/color/white/', gray: '/color/gray/', blue: '/color/blue/', green: '/color/green/',
  red: '/color/red/', orange: '/color/orange/', pink: '/color/pink/', purple: '/color/purple/', violet: '/color/purple/',
  // Curated collections on the same subject
  warm: '/collections/warm-golden-hour/', 'warm-light': '/collections/warm-golden-hour/', 'golden-hour': '/collections/warm-golden-hour/',
  nordic: '/collections/nordic-nature/', norway: '/collections/nordic-nature/', fjord: '/collections/nordic-nature/',
  'quiet-luxury': '/collections/quiet-luxury-st-moritz/', 'st-moritz': '/collections/quiet-luxury-st-moritz/',
  larp: '/collections/quiet-luxury-st-moritz/',
  'dark-academia': '/collections/dark-academia-cozy-reading/', reading: '/collections/dark-academia-cozy-reading/',
  'warm-neutral': '/collections/warm-neutral-beige-aesthetic/', beige: '/collections/warm-neutral-beige-aesthetic/',
  'sage-green': '/collections/sage-green-botanical-aesthetic/',
  brutalist: '/collections/brutalist-dark-architecture-4k/', concrete: '/collections/brutalist-dark-architecture-4k/',
  // Motivation
  discipline: '/motivation/discipline/', stoicism: '/motivation/stoic/', stoic: '/motivation/stoic/', motivation: '/motivation/',
  // Same subject, other word
  sea: '/tag/ocean/', beach: '/tag/ocean/', coast: '/tag/ocean/', waves: '/tag/ocean/', lagoon: '/tag/ocean/', 'sea-stacks': '/tag/ocean/',
  dawn: '/tag/sunrise/', 'milky-way': '/tag/stars/', 'night-sky': '/tag/stars/', dunes: '/tag/desert/', 'sand-dunes': '/tag/desert/',
  golden: '/tag/gold/', twilight: '/tag/blue-hour/', leaves: '/tag/botanical/', ferns: '/tag/botanical/', flower: '/tag/flowers/',
  wildflowers: '/tag/flowers/', lavender: '/tag/flowers/', teal: '/tag/turquoise/', misty: '/tag/mist/', fog: '/tag/mist/',
  'northern-lights': '/tag/aurora/', 'black-and-white': '/tag/monochrome/', 'film-grain': '/tag/monochrome/', meadow: '/tag/field/', hills: '/tag/field/',
  countryside: '/tag/field/', 'frozen-lake': '/tag/lake/', 'mountain-lake': '/tag/lake/', river: '/tag/lake/', stream: '/tag/lake/',
  '32x9': '/tag/32-9/', 'super-ultrawide': '/tag/32-9/', 'dual-monitor': '/devices/dual-monitor/', 'steam-deck': '/devices/steam-deck/',
  'triple-monitor': '/devices/triple-monitor/', '48x9': '/devices/triple-monitor/', '48-9': '/devices/triple-monitor/',
  japanese: '/tag/japan/', kyoto: '/tag/japan/', 'japanese-garden': '/tag/japan/', 'zen-garden': '/tag/japan/', bamboo: '/tag/japan/',
  animals: '/tag/wildlife/', birds: '/tag/wildlife/', bird: '/tag/wildlife/',
};

/** Address a link to this tag should use: the better page when there is one, else the tag page. */
export const tagHref = (tag: string): string => {
  const slug = tagSlug(tag);
  return TAG_REDIRECTS[slug] ?? `/tag/${slug}/`;
};

export const isRedirectedTag = (tag: string): boolean => tagSlug(tag) in TAG_REDIRECTS;

/** Wallpapers for a theme page: any of its tags, quote wallpapers left out. */
export function getThemePool<T extends TagLikeWallpaper>(wallpapers: T[], theme: ThemePage): T[] {
  const tags = new Set(theme.tags);
  return wallpapers.filter((w) => !isMotivationTagItem(w) && w.data.tags.some((t) => tags.has(tagSlug(t))));
}

/** Theme pages with enough wallpapers to be indexed, linked and listed in the sitemap. */
export function getLiveThemes<T extends TagLikeWallpaper>(wallpapers: T[]): { theme: ThemePage; items: T[] }[] {
  return THEME_PAGES.map((theme) => ({ theme, items: getThemePool(wallpapers, theme) })).filter(
    ({ items }) => items.length >= MIN_THEME_WALLPAPERS,
  );
}

/**
 * Tag slugs safe to render as internal `<a href={tagHref(tag)}>` links:
 * strictly live indexed THEME_PAGES plus TAG_REDIRECTS pointing to live canonical destinations
 * (never thin/noindex `/tag/*` pages).
 */
export function getLinkableTagSlugs<T extends TagLikeWallpaper>(wallpapers: T[]): Set<string> {
  const liveThemeSlugs = new Set(getLiveThemes(wallpapers).map(({ theme }) => theme.slug));
  const linkable = new Set<string>(liveThemeSlugs);
  for (const [slug, target] of Object.entries(TAG_REDIRECTS)) {
    const m = /^\/tag\/([^/]+)\/$/.exec(target);
    if (!m || liveThemeSlugs.has(m[1])) {
      linkable.add(slug);
    }
  }
  return linkable;
}
