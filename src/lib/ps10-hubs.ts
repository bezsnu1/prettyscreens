/**
 * PS-10: Editorial hub guide blocks, Astra layout configuration, and per-page gallery ordering
 * rules for 10 priority color, resolution, and device hub pages.
 *
 * Design notes:
 * - 9 pages render a native closed <details class="ps10"><summary><h2>...</h2></summary>...</details>
 *   directly under the intro, followed immediately by filters and the uninterrupted gallery.
 * - Hard exception: /resolution/1179x2556/ renders a plain always-visible section (no <details>,
 *   no table, no pins) and sets `preserveOrder: true` so its image order stays 100% identical.
 * - Pinned slugs use strictly the 32 verified 1:1 wallpapers from Astra's review (no unverified
 *   `target12` promotions). The two 3840x1600 panoramas stay only in the /resolution/3840x1080/ FAQ text.
 * - Six rejected draft picks are demoted past position 24 on the 9 modified pages (never removed),
 *   and /mac/ demotes every wallpaper with aspect ratio > 1.80 past position 24.
 * - The 4 desktop peer hubs (/resolution/3840x2160/, /resolution/2560x1440/, /resolution/2560x1600/,
 *   and /mac/) coordinate top-12 reservation and 13-24 round-robin allocation so their leading
 *   24 cards stay disjoint whenever candidates exist.
 */

export type Ps10Path =
  | '/color/green/'
  | '/resolution/1080x2400/'
  | '/resolution/3840x2160/'
  | '/mac/'
  | '/devices/samsung-tablet/'
  | '/resolution/3840x1080/'
  | '/resolution/1179x2556/'
  | '/color/white/'
  | '/resolution/2560x1600/'
  | '/resolution/2560x1440/';

export type Ps10DesktopPeerPath =
  | '/resolution/3840x2160/'
  | '/resolution/2560x1440/'
  | '/resolution/2560x1600/'
  | '/mac/';

export type Ps10InlineSegment =
  | string
  | { strong: string }
  | { size: string }
  | { br: true }
  | { link: { href: string; label: string; size?: boolean } };

export interface Ps10PickItem {
  slug: string;
  label: string;
  /** Explanatory text placed directly after the link (without leading ": "). */
  note: string;
}

export interface Ps10LinkItem {
  href: string;
  label: string;
  note?: string;
  size?: boolean;
}

export type Ps10TableBlock = {
  type: 'table';
  id: string;
  caption: string;
  /** True only for 3-column tables (/mac/ and /resolution/3840x1080/) rendered in .ps10-scroll. */
  wide?: boolean;
  /** Optional <colgroup> widths from Astra's table spec. */
  colWidths?: readonly (string | undefined)[];
  headers: readonly string[];
  rows: readonly (readonly Ps10InlineSegment[][])[];
};

export type Ps10PicksBlock = {
  type: 'picks';
  /** Optional subheading rendered as <h3> above the list (omitted automatically if all picks are retired). */
  heading?: string;
  /** Optional lead paragraph rendered above the list (omitted automatically if all picks are retired). */
  lead?: readonly Ps10InlineSegment[];
  items: readonly Ps10PickItem[];
};

export type Ps10Block =
  | { type: 'paragraph'; segments: readonly Ps10InlineSegment[] }
  | { type: 'subheading'; text: string }
  | Ps10TableBlock
  | { type: 'links'; items: readonly Ps10LinkItem[] }
  | Ps10PicksBlock
  | {
      /** Paragraph with a fixed lead and 1-2 inline wallpaper recommendations filtered against retired.json. */
      type: 'inlinePicksParagraph';
      lead: readonly Ps10InlineSegment[];
      pluralIntro: string;
      singularIntro: string;
      picks: readonly Ps10PickItem[];
    };

export interface Ps10GuideConfig {
  path: Ps10Path;
  headingId: string;
  heading: string;
  /** True on 9 pages (native closed <details>); false on /resolution/1179x2556/ (plain visible section). */
  collapsible: boolean;
  blocks: readonly Ps10Block[];
}

export interface Ps10GalleryOrderRule {
  /** Hard exception: never alter gallery order on this page. */
  preserveOrder?: boolean;
  /** Verified 1:1 slugs pinned to the top of the gallery in exact order (retired/absent slugs skipped). */
  pinnedSlugs?: readonly string[];
  /** Demote items whose aspect ratio (width / height) is strictly greater than this threshold past position 24. */
  demoteAspectRatioAbove?: number;
  /** Prefer a specific orientation for leading non-pinned cards (e.g. uniform landscape top-12 on /color/white/). */
  preferOrientation?: 'landscape' | 'portrait';
  /** When combined with preferOrientation, keep leading cards within this max aspect ratio (e.g. <= 1.80 on /color/white/). */
  preferAspectRatioMax?: number;
}

export interface OrderableWallpaper {
  id: string;
  data: {
    width: number;
    height: number;
    orientation: string;
    category: string;
    tags: string[];
    downloads: { width: number; height: number }[];
  };
}

export const PS10_PATHS: readonly Ps10Path[] = [
  '/color/green/',
  '/resolution/1080x2400/',
  '/resolution/3840x2160/',
  '/mac/',
  '/devices/samsung-tablet/',
  '/resolution/3840x1080/',
  '/resolution/1179x2556/',
  '/color/white/',
  '/resolution/2560x1600/',
  '/resolution/2560x1440/',
];

export const PS10_DESKTOP_PEER_PATHS: readonly Ps10DesktopPeerPath[] = [
  '/resolution/3840x2160/',
  '/resolution/2560x1440/',
  '/resolution/2560x1600/',
  '/mac/',
];

/**
 * Six draft candidates rejected during the 1:1 inspection. Kept in the catalog,
 * but demoted behind position 24 on all 9 modified PS-10 hubs.
 */
export const PS10_DEMOTED_SLUGS: ReadonlySet<string> = new Set([
  'sage-highland-hills-celadon-mist-layers-phone',
  'white-sailboat-deep-blue-sea-aerial-wake-4k',
  'kyoto-emerald-bamboo-grove-morning-mist',
  'minimal-snowfall-alpine-peaks-mist',
  'mechanical-chronograph-gear-train-oled-4k',
  'midnight-blue-wedge-sports-car-rooftop-rain-4k',
]);

export const PS10_GALLERY_ORDER: Readonly<Record<Ps10Path, Ps10GalleryOrderRule>> = {
  '/color/green/': {
    pinnedSlugs: [
      'kyoto-emerald-moss-basalt-garden-step-4k',
      'backlit-young-beech-leaves-spring-green-4k',
      'monstera-raindrops-sage-lime-plaster-sunbeam-4k',
      'misty-tea-plantation-rows-hills-sunrise-4k',
      'misty-emerald-golf-fairway-sunrise-dew-phone',
    ],
  },
  '/resolution/1080x2400/': {
    pinnedSlugs: [
      'minimal-red-namib-dune-s-curve-shadow-phone',
      'wet-crimson-running-track-dawn-mist-phone',
      'amoled-cratered-lunar-horizon-copper-eclipse-arc-phone',
    ],
  },
  '/resolution/3840x2160/': {
    pinnedSlugs: [
      'matte-black-helicopter-snowy-alpine-helipad-4k',
      'amoled-moonlit-black-desert-dunes-4k',
      'scifi-minimal-lunar-monolith-outpost-eclipse-4k',
    ],
  },
  '/mac/': {
    pinnedSlugs: [
      'still-misty-lake-lone-tree-right-focus-4k',
      'handmade-washi-paper-maple-leaf-shadow-desktop',
      'muted-peach-sand-dunes-calm-focus-desktop',
      'lavender-mist-calm-lake-pastel-dawn-4k',
    ],
    demoteAspectRatioAbove: 1.8,
  },
  '/devices/samsung-tablet/': {
    pinnedSlugs: [
      'glowing-blue-earth-horizon-orbit',
      'bamboo-forest-morning-sun-rays-stone-path-4k',
      'misty-tropical-rainforest-gorge-waterfall-4k',
    ],
  },
  '/resolution/3840x1080/': {
    pinnedSlugs: [
      'terracotta-dusk-sandstone-horizon-layers-dual-32x9',
      'amoled-edge-on-spiral-galaxy-dust-lane-void-dual-32x9',
      'matte-chalk-gray-gt-coupe-alpine-terrace-dual-32x9',
      'dual-monitor-hoover-dam-black-canyon-sunrise-32x9',
    ],
  },
  '/resolution/1179x2556/': {
    preserveOrder: true,
  },
  '/color/white/': {
    pinnedSlugs: [
      'white-hoarfrost-branches-foggy-sky-minimal-4k',
      'bw-minimal-ink-silhouette-flowing-hair-white-4k',
      'sage-ceramic-travertine-olive-branch-4k',
      'lone-oak-tree-snowy-field-winter-fog-4k',
    ],
    preferOrientation: 'landscape',
    preferAspectRatioMax: 1.8,
  },
  '/resolution/2560x1600/': {
    pinnedSlugs: [
      'ringed-gas-giant-rising-over-moon-horizon-4k',
      'forged-carbon-titanium-watch-gears-macro-oled-4k',
      'bw-penthouse-terrace-rain-skyline-night-4k',
    ],
  },
  '/resolution/2560x1440/': {
    pinnedSlugs: [
      'slate-blue-widebody-sedan-travertine-museum-4k',
      'empty-outdoor-basketball-court-amber-sunset-4k',
      'cyberpunk-rainy-seoul-crimson-reflections-night-4k',
    ],
  },
};

export const PS10_GUIDES: Readonly<Record<Ps10Path, Ps10GuideConfig>> = {
  '/color/green/': {
    path: '/color/green/',
    headingId: 'ps10-color-green-guide',
    heading: 'Which green suits your screen?',
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          'For a desktop full of icons, pick a dark or muted green with one calm side. For a lock screen, brighter leaves work well, because there are no app icons to compete with. Start with ',
          { link: { href: '/4k/green/', label: 'green 4K wallpapers for desktop' } },
          ' or ',
          { link: { href: '/phone/green/', label: 'green phone wallpapers' } },
          '.',
        ],
      },
      {
        type: 'table',
        id: 'ps10-table-color-green',
        caption: 'Green wallpaper shades and best screen uses',
        colWidths: ['40%', '60%'],
        headers: ['Shade', 'Where it works best'],
        rows: [
          [['Dark moss and deep forest'], ['Behind desktop icons and in dark rooms']],
          [['Muted sage'], ['Work screens, where you want color without glare']],
          [['Bright spring green'], ['Lock screens and desktops with few icons']],
          [['Misty hills and tea fields'], ['A summer look with open sky at the top']],
        ],
      },
      {
        type: 'picks',
        heading: 'Good places to start',
        items: [
          {
            slug: 'kyoto-emerald-moss-basalt-garden-step-4k',
            label: 'Sunlit Kyoto Moss Garden and Wet Basalt Stone Step',
            note: 'dark moss, with a soft, shadowy left side for icons.',
          },
          {
            slug: 'monstera-raindrops-sage-lime-plaster-sunbeam-4k',
            label: 'Sunlit Monstera With Raindrops on Matte Sage Plaster',
            note: 'a plain sage wall on the left, large leaves on the right.',
          },
          {
            slug: 'backlit-young-beech-leaves-spring-green-4k',
            label: 'Backlit Young Beech Leaves in Spring',
            note: 'fresh, bright green across the whole frame, best with few icons.',
          },
          {
            slug: 'misty-tea-plantation-rows-hills-sunrise-4k',
            label: 'Misty Tea Plantation at Sunrise',
            note: 'curved green rows under a pale morning sky.',
          },
          {
            slug: 'misty-emerald-golf-fairway-sunrise-dew-phone',
            label: 'Misty Emerald Golf Fairway at Sunrise',
            note: 'a phone wallpaper with a smooth, open morning sky for the clock.',
          },
        ],
      },
    ],
  },

  '/resolution/1080x2400/': {
    path: '/resolution/1080x2400/',
    headingId: 'ps10-res-1080x2400-guide',
    heading: "Is 1080×2400 your phone's size?",
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          'Find your model below. If your phone is in the second or third row, these wallpapers still fit: the difference is a thin strip at the sides or nothing at all.',
        ],
      },
      {
        type: 'table',
        id: 'ps10-table-1080x2400',
        caption: 'Android phone models matching 1080×2400 and close screen sizes',
        colWidths: ['7rem', undefined],
        headers: ['Screen size', 'Phones'],
        rows: [
          [
            [{ size: '1080×2400' }],
            [
              'Google Pixel 6, 6a, 7, 7a, 8, 8a;',
              { br: true },
              'Galaxy S20 FE, S21, S21+, S21 FE;',
              { br: true },
              'Galaxy A33 5G, A51, A52, A53 5G, A71, A72, A73 5G',
            ],
          ],
          [
            [{ link: { href: '/resolution/1080x2340/', label: '1080×2340', size: true } }],
            [
              'Galaxy S22, S22+, S23, S23+, S24, S25, S26;',
              { br: true },
              'Galaxy S24 FE, S25 FE, S26 FE;',
              { br: true },
              'Galaxy A34, A35, A36, A37, A54, A55, A56, A57 (5G models)',
            ],
          ],
          [
            [{ size: '1080×2424' }],
            ['Google Pixel 9, 9a, 10, 10a, 11'],
          ],
        ],
      },
      {
        type: 'paragraph',
        segments: [
          { strong: 'How much gets cut off?' },
          ' Our tallest files are ',
          { size: '1440×3120' },
          '. On a ',
          { size: '1080×2400' },
          ' screen about 2.5% of the width is trimmed in total, on ',
          { size: '1080×2424' },
          ' about 3.5%, and on ',
          { size: '1080×2340' },
          ' nothing.',
        ],
      },
      {
        type: 'paragraph',
        segments: [
          { strong: 'Is it 1080×2400 or 2400×1080?' },
          ' It is the same screen. Phone wallpapers are listed width first, so upright is ',
          { size: '1080×2400' },
          '.',
        ],
      },
      {
        type: 'paragraph',
        segments: [
          'Not sure which model you have? ',
          { link: { href: '/tools/screen-resolution/', label: 'Detect your screen size' } },
          '.',
        ],
      },
      {
        type: 'picks',
        heading: 'Good places to start',
        items: [
          {
            slug: 'minimal-red-namib-dune-s-curve-shadow-phone',
            label: 'Red Namib Desert Dune S-Curve Shadow',
            note: 'smooth deep blue sky at the top, where the clock sits.',
          },
          {
            slug: 'amoled-cratered-lunar-horizon-copper-eclipse-arc-phone',
            label: 'Cratered Lunar Horizon & Copper Eclipse Arc',
            note: 'the upper half is plain black, with the moon low in the frame.',
          },
          {
            slug: 'wet-crimson-running-track-dawn-mist-phone',
            label: 'Wet Crimson Running Track Fading Into Dawn Mist',
            note: 'pale mist on top, with white lane lines leading into the distance.',
          },
        ],
      },
    ],
  },

  '/resolution/3840x2160/': {
    path: '/resolution/3840x2160/',
    headingId: 'ps10-res-3840x2160-guide',
    heading: 'What will a 4K file look like on your screen?',
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          { size: '3840×2160' },
          ' is the 4K size used by monitors and TVs. On any 16:9 screen you see the whole picture. On other shapes the picture has to be cropped to fill the screen, and the table shows by how much.',
        ],
      },
      {
        type: 'table',
        id: 'ps10-table-3840x2160',
        caption: 'How a 3840×2160 4K file fits different display resolutions',
        colWidths: ['42%', '58%'],
        headers: ['Your screen', 'What you see'],
        rows: [
          [[{ size: '3840×2160' }], ['The whole picture, pixel for pixel']],
          [
            [
              { link: { href: '/resolution/2560x1440/', label: '2560×1440', size: true } },
              ' or ',
              { link: { href: '/resolution/1920x1080/', label: '1920×1080', size: true } },
            ],
            ['The whole picture, scaled down'],
          ],
          [
            [{ link: { href: '/resolution/2560x1600/', label: '2560×1600', size: true } }],
            ['About 10% of the width is cut'],
          ],
          [
            [{ link: { href: '/devices/macbook-air/', label: 'MacBook Air 13-inch' } }, ', ', { size: '2560×1664' }],
            ['About 13.5% of the width is cut'],
          ],
          [
            [{ link: { href: '/resolution/3440x1440/', label: '3440×1440', size: true } }],
            ['About 26% of the height is cut'],
          ],
          [
            [{ link: { href: '/resolution/5120x1440/', label: '5120×1440', size: true } }],
            ['Half of the height is cut and the rest is enlarged by a third'],
          ],
        ],
      },
      {
        type: 'paragraph',
        segments: ['For the last two rows, choose a wallpaper made for that size instead.'],
      },
      {
        type: 'picks',
        heading: 'Good places to start',
        lead: ['In all three the subject is on the right, which leaves the upper left free for icons.'],
        items: [
          {
            slug: 'matte-black-helicopter-snowy-alpine-helipad-4k',
            label: 'Matte Black Helicopter on Alpine Helipad',
            note: 'a black helicopter on a snowy ledge, with open blue sky at the upper left.',
          },
          {
            slug: 'amoled-moonlit-black-desert-dunes-4k',
            label: 'Moonlit Black Desert Dunes in Silver',
            note: 'thin silver ridges, with a nearly black left side.',
          },
          {
            slug: 'scifi-minimal-lunar-monolith-outpost-eclipse-4k',
            label: 'Minimal Lunar Outpost Under Ringed Planet',
            note: 'a gray outpost and a ringed planet under a black sky.',
          },
        ],
      },
    ],
  },

  '/mac/': {
    path: '/mac/',
    headingId: 'ps10-mac-guide',
    heading: 'What looks clean on a MacBook?',
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          'Pick a wallpaper with a smooth top, because the menu bar sits there, and with nothing important at the far left or right edge. MacBook screens are taller than a 4K wallpaper, so filling the screen trims about 5 to 7% from each side.',
        ],
      },
      {
        type: 'table',
        id: 'ps10-table-mac',
        caption: 'MacBook screen sizes and horizontal crop from a 4K file',
        wide: true,
        colWidths: ['44%', '24%', '32%'],
        headers: ['MacBook', 'Screen', 'Width cut from a 4K file'],
        rows: [
          [['MacBook Neo'], [{ size: '2408×1506' }], ['10.1%']],
          [[{ link: { href: '/devices/macbook-air/', label: 'MacBook Air 13-inch' } }], [{ size: '2560×1664' }], ['13.5%']],
          [[{ link: { href: '/devices/macbook-air/', label: 'MacBook Air 15-inch' } }], [{ size: '2880×1864' }], ['13.1%']],
          [
            [{ link: { href: '/devices/macbook-pro/', label: 'MacBook Pro 14-inch' } }, ', Liquid Retina XDR'],
            [{ size: '3024×1964' }],
            ['13.4%'],
          ],
          [['MacBook Pro 14-inch, PROLED XDR'], [{ size: '3024×1986' }], ['14.4%']],
          [
            [{ link: { href: '/devices/macbook-pro/', label: 'MacBook Pro 16-inch' } }, ', Liquid Retina XDR'],
            [{ size: '3456×2234' }],
            ['13.0%, enlarged about 3%'],
          ],
          [['MacBook Pro 16-inch, PROLED XDR'], [{ size: '3472×2266' }], ['13.8%, enlarged about 5%']],
        ],
      },
      {
        type: 'paragraph',
        segments: [
          'The cut is the total for both sides. If your MacBook has a notch, see our ',
          { link: { href: '/guides/mac-menu-bar-notch-wallpaper/', label: 'menu bar and notch tips' } },
          '. For an iMac or Studio Display, see the ',
          { link: { href: '/guides/mac-5k-6k-display-wallpaper/', label: '5K and 6K display guide' } },
          '.',
        ],
      },
      {
        type: 'picks',
        heading: 'Good places to start',
        items: [
          {
            slug: 'still-misty-lake-lone-tree-right-focus-4k',
            label: 'Still Misty Lake with One Lone Tree',
            note: 'pale sky under the menu bar and a single tree on the right.',
          },
          {
            slug: 'muted-peach-sand-dunes-calm-focus-desktop',
            label: 'Muted Peach Sand Dunes Minimalist',
            note: 'soft peach sand and a smooth, empty sky.',
          },
          {
            slug: 'lavender-mist-calm-lake-pastel-dawn-4k',
            label: 'Lavender Mist over a Calm Lake',
            note: 'light purple clouds over still water, with more detail near the Dock.',
          },
          {
            slug: 'handmade-washi-paper-maple-leaf-shadow-desktop',
            label: 'Handmade Washi Paper With Leaf Shadow',
            note: 'warm paper with one maple leaf shadow on the right.',
          },
        ],
      },
    ],
  },

  '/devices/samsung-tablet/': {
    path: '/devices/samsung-tablet/',
    headingId: 'ps10-samsung-tablet-guide',
    heading: 'What survives when you rotate the tablet?',
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          'A centered subject does. Held sideways, a Galaxy Tab shows almost all of a 4K wallpaper. Held upright, filling the screen uses only about the middle third of it, so anything near the left or right edge is gone.',
        ],
      },
      {
        type: 'table',
        id: 'ps10-table-samsung-tablet',
        caption: 'Samsung Galaxy Tab screen resolutions when held sideways',
        colWidths: [undefined, '7rem'],
        headers: ['Galaxy Tab', 'Screen, held sideways'],
        rows: [
          [['S9 Ultra, S10 Ultra, S11 Ultra, S12 Ultra'], [{ size: '2960×1848' }]],
          [['S9+, S10+, S12+'], [{ size: '2800×1752' }]],
          [['S9, S11, S9 FE+'], [{ link: { href: '/resolution/2560x1600/', label: '2560×1600', size: true } }]],
          [['S10 FE+'], [{ link: { href: '/resolution/2880x1800/', label: '2880×1800', size: true } }]],
          [['S9 FE, S10 FE'], [{ size: '2304×1440' }]],
          [['S10 Lite'], [{ size: '2112×1320' }]],
          [['A9+, A11+'], [{ link: { href: '/resolution/1920x1200/', label: '1920×1200', size: true } }]],
          [['A9, A11'], [{ size: '1340×800' }]],
        ],
      },
      {
        type: 'paragraph',
        segments: [
          { strong: 'By our math,' },
          ' a ',
          { size: '3840×2160' },
          ' file loses about 10% of its width when held sideways (about 6% on the A9 and A11). Upright, about 35% of the width is left. On the Ultra models that part is also enlarged about 1.4 times, so fine detail looks softer. Your tablet may position the picture differently, so check the preview before you apply it.',
        ],
      },
      {
        type: 'picks',
        heading: 'Good places to start',
        lead: ['Each keeps its main subject when the tablet turns.'],
        items: [
          {
            slug: 'glowing-blue-earth-horizon-orbit',
            label: 'Glowing Blue Earth Horizon From Orbit',
            note: 'the blue arc runs across the whole picture, so part of it always stays in view.',
          },
          {
            slug: 'misty-tropical-rainforest-gorge-waterfall-4k',
            label: 'Misty Tropical Rainforest Waterfall Gorge',
            note: 'the waterfall stands close to the center.',
          },
          {
            slug: 'bamboo-forest-morning-sun-rays-stone-path-4k',
            label: 'Bamboo Forest and Golden Sun Rays',
            note: 'the stone path and the sunbeams meet near the middle, between tall trunks.',
          },
        ],
      },
    ],
  },

  '/resolution/3840x1080/': {
    path: '/resolution/3840x1080/',
    headingId: 'ps10-res-3840x1080-guide',
    heading: 'What lands on the gap between your monitors?',
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          'With two ',
          { size: '1920×1080' },
          ' monitors, the join falls exactly in the middle of the picture. Choose a wallpaper with its subject fully on one side. On a single 32:9 screen there is no join, so a subject in the middle is fine.',
        ],
      },
      {
        type: 'picks',
        heading: 'For two monitors',
        items: [
          {
            slug: 'terracotta-dusk-sandstone-horizon-layers-dual-32x9',
            label: 'Terracotta Sandstone Butte at Dusk',
            note: 'the cliff fills the right screen, with open desert and sky on the left.',
          },
          {
            slug: 'matte-chalk-gray-gt-coupe-alpine-terrace-dual-32x9',
            label: 'Matte Chalk GT Coupe on Alpine Terrace',
            note: 'the car is entirely on the right screen, with mountains on the left.',
          },
          {
            slug: 'amoled-edge-on-spiral-galaxy-dust-lane-void-dual-32x9',
            label: 'Edge-On Spiral Galaxy & Dust Lane 32:9',
            note: 'the galaxy is on the left screen, and the right one is almost black.',
          },
        ],
      },
      {
        type: 'picks',
        heading: 'For one wide screen',
        items: [
          {
            slug: 'dual-monitor-hoover-dam-black-canyon-sunrise-32x9',
            label: 'Hoover Dam Black Canyon Sunrise',
            note: 'the towers stand near the middle, where a two-monitor join would cut through them.',
          },
        ],
      },
      {
        type: 'subheading',
        text: 'Which file do you need?',
      },
      {
        type: 'table',
        id: 'ps10-table-3840x1080',
        caption: 'Best file choice for 3840×1080, 5120×1440, and 3840×1440 setups',
        wide: true,
        colWidths: ['30%', '38%', '32%'],
        headers: ['Your setup', 'Best file', 'What is cut'],
        rows: [
          [[{ size: '3840×1080' }], [{ size: '3840×1080' }, ' panorama'], ['Nothing']],
          [
            [{ link: { href: '/resolution/5120x1440/', label: '5120×1440', size: true } }],
            [{ size: '5120×1440' }, ' panorama'],
            ['Nothing. Same shape, more pixels'],
          ],
          [
            [{ size: '3840×1440' }],
            [{ size: '3840×1600' }, ' ', { link: { href: '/ultrawide/', label: 'ultrawide wallpaper' } }],
            ['About 10% of the height'],
          ],
        ],
      },
      {
        type: 'inlinePicksParagraph',
        lead: [
          { strong: 'Is 3840×1440 the same as 32:9?' },
          ' No, it is 8:3, which is less wide. A ',
          { size: '5120×1440' },
          ' panorama loses 25% of its width there. A ',
          { size: '3840×1600' },
          ' file loses only about 10% of its height and is not enlarged.',
        ],
        pluralIntro: ' Two good ones are ',
        singularIntro: ' A good one is ',
        picks: [
          {
            slug: 'arctic-tundra-aurora-night-ultrawide',
            label: 'Arctic Tundra Under Emerald Northern Lights',
            note: 'with a green aurora over snow',
          },
          {
            slug: 'brutalist-concrete-monolith-fog-ultrawide',
            label: 'Cantilevered Brutalist Concrete Monolith in Pale Fog',
            note: 'with a concrete building on the right and pale sky on the left',
          },
        ],
      },
    ],
  },

  '/resolution/1179x2556/': {
    path: '/resolution/1179x2556/',
    headingId: 'ps10-res-1179x2556-guide',
    heading: 'Is this your iPhone, and what about the clock?',
    collapsible: false,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          { size: '1179×2556' },
          ' fits the iPhone 14 Pro, 15, 15 Pro, and 16. Our ',
          { size: '1440×3120' },
          ' files have the same shape, so almost nothing is cut off. For a clear clock, choose a picture with plain sky or soft color at the top and the subject in the lower half.',
        ],
      },
      {
        type: 'paragraph',
        segments: ['Different iPhone? Use the page for your size:'],
      },
      {
        type: 'links',
        items: [
          { href: '/resolution/1170x2532/', label: '1170×2532', note: 'iPhone 12, 12 Pro, 13, 13 Pro, 14, 16e, 17e', size: true },
          { href: '/resolution/1206x2622/', label: '1206×2622', note: 'iPhone 16 Pro, 17, 17 Pro, 18 Pro', size: true },
          { href: '/resolution/1290x2796/', label: '1290×2796', note: 'iPhone 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus', size: true },
          { href: '/resolution/1320x2868/', label: '1320×2868', note: 'iPhone 16 Pro Max, 17 Pro Max, 18 Pro Max', size: true },
        ],
      },
    ],
  },

  '/color/white/': {
    path: '/color/white/',
    headingId: 'ps10-color-white-guide',
    heading: 'Looking for a truly white, calm background?',
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          'Start with the near-white group below. The other two are light but not pure white: warm white has a cream tone, and winter scenes often lean blue. The picks here are for desktop. For a phone, go to ',
          { link: { href: '/phone/white/', label: 'white phone wallpapers' } },
          '.',
        ],
      },
      {
        type: 'picks',
        heading: 'Near-pure white',
        items: [
          {
            slug: 'white-hoarfrost-branches-foggy-sky-minimal-4k',
            label: 'White Hoarfrost Branches in Fog',
            note: 'frosted twigs at the upper left, clean white everywhere else.',
          },
          {
            slug: 'bw-minimal-ink-silhouette-flowing-hair-white-4k',
            label: 'Minimal Black Ink Silhouette on White',
            note: 'a black ink drawing on the right and an empty left half, white with a very slight warm tint.',
          },
        ],
      },
      {
        type: 'picks',
        heading: 'Warm white: paper and plaster',
        items: [
          {
            slug: 'sage-ceramic-travertine-olive-branch-4k',
            label: 'Sage Ceramic Bowl and Olive Branch on Travertine 4K',
            note: 'a cream wall in soft sunlight, with a green bowl on the right.',
          },
        ],
      },
      {
        type: 'picks',
        heading: 'Winter and snow',
        items: [
          {
            slug: 'lone-oak-tree-snowy-field-winter-fog-4k',
            label: 'Lone Oak Tree in a Foggy Snow Field',
            note: 'a bare oak on the right, with pale blue snow and fog around it.',
          },
        ],
      },
      {
        type: 'paragraph',
        segments: [
          { strong: 'Can you still read your icons?' },
          ' White icon labels can disappear on a light background. Put icons over a darker part of the picture, or see ',
          { link: { href: '/guides/wallpaper-for-desktop-icons/', label: 'wallpapers that keep desktop icons readable' } },
          '. For more desktop files, open ',
          { link: { href: '/4k/white/', label: 'white 4K wallpapers' } },
          '.',
        ],
      },
    ],
  },

  '/resolution/2560x1600/': {
    path: '/resolution/2560x1600/',
    headingId: 'ps10-res-2560x1600-guide',
    heading: "Why doesn't a 1440p wallpaper fit?",
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          'Because your screen is taller. ',
          { size: '2560×1600' },
          ' and ',
          { size: '2560×1440' },
          ' have the same width, but yours has 160 more rows of pixels. To fill them, a 1440p wallpaper is enlarged by about 11% and loses about 10% of its width. A 4K file is a better start: you lose the same 10% of the width, but nothing is enlarged.',
        ],
      },
      {
        type: 'table',
        id: 'ps10-table-2560x1600',
        caption: 'How 2560×1440, 4K, and 2560×1600 files fit a 2560×1600 display',
        colWidths: ['42%', '58%'],
        headers: ['File', 'On a 2560×1600 screen'],
        rows: [
          [
            [{ link: { href: '/resolution/2560x1440/', label: '2560×1440', size: true } }],
            ['Enlarged about 11%, loses about 10% of the width'],
          ],
          [
            [{ link: { href: '/resolution/3840x2160/', label: '3840×2160', size: true } }],
            ['Not enlarged, loses about 10% of the width'],
          ],
          [[{ size: '2560×1600' }, ' cut from 4K'], ['Exact fit']],
        ],
      },
      {
        type: 'paragraph',
        segments: [
          { strong: 'Is 2560×1600 the same as 4K?' },
          ' No. It has about 4.1 million pixels, and 4K has about 8.3 million.',
        ],
      },
      {
        type: 'paragraph',
        segments: [
          { strong: 'On a tablet?' },
          ' The Redmi Pad Pro, Galaxy Tab S9, and Galaxy Tab S11 use this size when held sideways. For what happens when you turn the tablet, see ',
          { link: { href: '/devices/samsung-tablet/', label: 'Samsung Galaxy Tab wallpapers' } },
          '.',
        ],
      },
      {
        type: 'picks',
        heading: 'Good places to start',
        lead: ['The crop only trims the outer edges, so the main subject stays in view.'],
        items: [
          {
            slug: 'forged-carbon-titanium-watch-gears-macro-oled-4k',
            label: 'Forged Carbon and Titanium Watch Movement Macro',
            note: 'dark gears along the right edge and a plain, nearly black left half.',
          },
          {
            slug: 'bw-penthouse-terrace-rain-skyline-night-4k',
            label: 'Rainy Penthouse Terrace & Foggy Skyline',
            note: 'a black and white city at night, with a dark, quiet sky.',
          },
          {
            slug: 'ringed-gas-giant-rising-over-moon-horizon-4k',
            label: 'Ringed Gas Giant Rising Over Its Moon',
            note: 'a golden ringed planet on the right and a dark, starry sky on the left.',
          },
        ],
      },
    ],
  },

  '/resolution/2560x1440/': {
    path: '/resolution/2560x1440/',
    headingId: 'ps10-res-2560x1440-guide',
    heading: 'Is "2K" the same as 2560×1440?',
    collapsible: true,
    blocks: [
      {
        type: 'paragraph',
        segments: [
          'On a monitor box, usually yes: "2K" there tends to mean ',
          { size: '2560×1440' },
          ', also called QHD or 1440p. In film production, 2K means ',
          { size: '2048×1080' },
          '. To be sure, check the resolution in your display settings or ',
          { link: { href: '/tools/screen-resolution/', label: 'detect your screen size' } },
          '.',
        ],
      },
      {
        type: 'subheading',
        text: 'Which file should you download?',
      },
      {
        type: 'table',
        id: 'ps10-table-2560x1440',
        caption: 'Recommended download size for 2560×1440 and multi-screen setups',
        colWidths: ['48%', '52%'],
        headers: ['Your screens', 'File'],
        rows: [
          [['One ', { size: '2560×1440' }, ' monitor'], [{ size: '2560×1440' }, ', an exact fit']],
          [
            ['A ', { size: '2560×1440' }, ' monitor and a ', { link: { href: '/resolution/3840x2160/', label: '4K screen' } }],
            [{ size: '3840×2160' }, '. It has the same shape and scales down cleanly'],
          ],
          [
            ['A ', { link: { href: '/resolution/2560x1600/', label: '2560×1600', size: true } }, ' laptop or tablet'],
            [{ size: '3840×2160' }, ', because a 1440p file would be enlarged'],
          ],
        ],
      },
      {
        type: 'paragraph',
        segments: [
          { strong: '27 or 32 inches?' },
          ' The file is the same. A 27-inch monitor has about 109 pixels per inch and a 32-inch one about 92, so the same wallpaper looks a little finer on the smaller screen.',
        ],
      },
      {
        type: 'picks',
        heading: 'Good places to start',
        items: [
          {
            slug: 'slate-blue-widebody-sedan-travertine-museum-4k',
            label: 'Slate Blue Sports Sedan by Travertine',
            note: 'a gray-blue car on the right and a plain stone wall on the left.',
          },
          {
            slug: 'empty-outdoor-basketball-court-amber-sunset-4k',
            label: 'Coastal Basketball Court at Sunset',
            note: 'a lone hoop, long shadows, and a smooth evening sky.',
          },
          {
            slug: 'cyberpunk-rainy-seoul-crimson-reflections-night-4k',
            label: 'Rainy Concrete City With Crimson Neon',
            note: 'one red line of light in a dark, wet street.',
          },
        ],
      },
    ],
  },
};

export function getPs10Guide(route: string): Ps10GuideConfig | undefined {
  return PS10_GUIDES[route as Ps10Path];
}

export function getPs10OrderRule(route: string): Ps10GalleryOrderRule | undefined {
  return PS10_GALLERY_ORDER[route as Ps10Path];
}

export function isPs10DesktopPeerRoute(route: string): route is Ps10DesktopPeerPath {
  return (PS10_DESKTOP_PEER_PATHS as readonly string[]).includes(route);
}

/** Filters retired wallpaper slugs out of a guide's pick blocks so withdrawn items leave no dead links. */
export function resolvePs10Blocks(
  blocks: readonly Ps10Block[],
  retiredSlugs: ReadonlySet<string>,
): Ps10Block[] {
  const out: Ps10Block[] = [];
  for (const block of blocks) {
    if (block.type === 'picks') {
      const live = block.items.filter((item) => !retiredSlugs.has(item.slug));
      if (live.length > 0) {
        out.push({ ...block, items: live });
      }
      continue;
    }
    if (block.type === 'inlinePicksParagraph') {
      const live = block.picks.filter((item) => !retiredSlugs.has(item.slug));
      out.push({ ...block, picks: live });
      continue;
    }
    out.push(block);
  }
  return out;
}

function isMotivationItem(item: OrderableWallpaper): boolean {
  if (item.data.category.toLowerCase() === 'motivation') return true;
  return item.data.tags.some((t) => t.toLowerCase() === 'motivation');
}

function sanitizePool<T extends OrderableWallpaper>(
  items: readonly T[],
  retiredSlugs: ReadonlySet<string>,
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (seen.has(item.id) || retiredSlugs.has(item.id) || isMotivationItem(item)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function isDemotedByRule(item: OrderableWallpaper, rule: Ps10GalleryOrderRule): boolean {
  if (PS10_DEMOTED_SLUGS.has(item.id)) return true;
  if (rule.demoteAspectRatioAbove !== undefined) {
    const ratio = item.data.width / Math.max(1, item.data.height);
    if (ratio > rule.demoteAspectRatioAbove) return true;
  }
  return false;
}

function partitionCandidates<T extends OrderableWallpaper>(
  cleanItems: readonly T[],
  rule: Ps10GalleryOrderRule,
  retiredSlugs: ReadonlySet<string>,
): { pinned: T[]; eligible: T[]; demoted: T[] } {
  const byId = new Map<string, T>();
  for (const item of cleanItems) byId.set(item.id, item);

  const pinned: T[] = [];
  const pinnedSet = new Set<string>();
  for (const slug of rule.pinnedSlugs ?? []) {
    if (retiredSlugs.has(slug) || pinnedSet.has(slug)) continue;
    const match = byId.get(slug);
    if (match) {
      pinned.push(match);
      pinnedSet.add(slug);
    }
  }

  const eligible: T[] = [];
  const demoted: T[] = [];
  for (const item of cleanItems) {
    if (pinnedSet.has(item.id)) continue;
    if (isDemotedByRule(item, rule)) {
      demoted.push(item);
    } else {
      eligible.push(item);
    }
  }

  if (rule.preferOrientation) {
    const matchesPreferred = (item: T) => {
      if (item.data.orientation !== rule.preferOrientation) return false;
      if (rule.preferAspectRatioMax !== undefined) {
        const ratio = item.data.width / Math.max(1, item.data.height);
        if (ratio > rule.preferAspectRatioMax) return false;
      }
      return true;
    };
    const preferred: T[] = [];
    const others: T[] = [];
    for (const item of eligible) {
      if (matchesPreferred(item)) preferred.push(item);
      else others.push(item);
    }
    return { pinned, eligible: [...preferred, ...others], demoted };
  }

  return { pinned, eligible, demoted };
}

/**
 * Applies the configured PS-10 gallery ordering rule for a single route.
 * - Preserves input items 100% unchanged when no rule exists or `preserveOrder` is true.
 * - Skips retired, motivation, and duplicate IDs without ever adding items outside the page pool.
 * - Pins only verified `pinnedSlugs`, keeps the stable base order of eligible items, and demotes
 *   the 6 rejected draft picks (plus >1.80 aspect ratios on /mac/) behind position 24.
 */
export function applyPs10GalleryOrder<T extends OrderableWallpaper>(
  route: string,
  items: readonly T[],
  retiredSlugs: ReadonlySet<string> = new Set(),
): T[] {
  const rule = getPs10OrderRule(route);
  if (!rule || rule.preserveOrder || items.length <= 1) {
    return [...items];
  }

  const clean = sanitizePool(items, retiredSlugs);
  const { pinned, eligible, demoted } = partitionCandidates(clean, rule, retiredSlugs);
  return [...pinned, ...eligible, ...demoted];
}

/**
 * Coordinates the top-24 ordering across the 4 desktop peer hubs (/resolution/3840x2160/,
 * /resolution/2560x1440/, /resolution/2560x1600/, and /mac/) per Astra's de-duplication rule:
 * 1. Start from each page's own filtered base pool (no retired, no motivation, no duplicate IDs,
 *    never adding items from outside a page's pool).
 * 2. Place each page's verified `pinnedSlugs` first and reserve them across the 4 peers.
 * 3. Reserve top-12 slots across all 4 peers (round-robin from each page's eligible pool,
 *    keeping the 6 rejected picks and >1.80 on /mac/ demoted behind position 24).
 * 4. Fill slots 13-24 one per page in turn (round-robin) without repeats across the 4 peers
 *    whenever candidates exist.
 * 5. Keep the full catalog intact: remaining eligible items follow in stable base order,
 *    followed by demoted items at the tail.
 */
export function allocatePs10DesktopPeers<T extends OrderableWallpaper>(
  pools: Readonly<Record<Ps10DesktopPeerPath, readonly T[]>>,
  retiredSlugs: ReadonlySet<string> = new Set(),
): Record<Ps10DesktopPeerPath, T[]> {
  const prepared = {} as Record<Ps10DesktopPeerPath, { pinned: T[]; eligible: T[]; demoted: T[] }>;
  const chosen = {} as Record<Ps10DesktopPeerPath, T[]>;
  const used = new Set<string>();

  for (const route of PS10_DESKTOP_PEER_PATHS) {
    const clean = sanitizePool(pools[route] ?? [], retiredSlugs);
    const rule = PS10_GALLERY_ORDER[route];
    const parts = partitionCandidates(clean, rule, retiredSlugs);
    prepared[route] = parts;
    chosen[route] = [...parts.pinned];
    for (const item of parts.pinned) used.add(item.id);
  }

  const pickNextUnique = (route: Ps10DesktopPeerPath): T | undefined => {
    for (const item of prepared[route].eligible) {
      if (!used.has(item.id)) return item;
    }
    return undefined;
  };

  // Phase 1: fill top 12 across all 4 desktop peers with zero cross-page repeats.
  for (let round = 0; round < 12; round++) {
    let progressed = false;
    for (const route of PS10_DESKTOP_PEER_PATHS) {
      if (chosen[route].length >= 12) continue;
      const next = pickNextUnique(route);
      if (next) {
        chosen[route].push(next);
        used.add(next.id);
        progressed = true;
      }
    }
    if (!progressed) break;
  }

  // Phase 2: fill positions 13-24 one per page in turn with zero cross-page repeats.
  for (let target = 13; target <= 24; target++) {
    let progressed = false;
    for (const route of PS10_DESKTOP_PEER_PATHS) {
      if (chosen[route].length >= target) continue;
      const next = pickNextUnique(route);
      if (next) {
        chosen[route].push(next);
        used.add(next.id);
        progressed = true;
      }
    }
    if (!progressed) break;
  }

  const result = {} as Record<Ps10DesktopPeerPath, T[]>;
  for (const route of PS10_DESKTOP_PEER_PATHS) {
    const chosenIds = new Set(chosen[route].map((w) => w.id));
    const remainingEligible = prepared[route].eligible.filter((w) => !chosenIds.has(w.id));
    result[route] = [...chosen[route], ...remainingEligible, ...prepared[route].demoted];
  }

  return result;
}
