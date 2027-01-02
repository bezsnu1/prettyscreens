import type { CollectionEntry } from 'astro:content';
import { curateOrder } from './utils';

type Wp = CollectionEntry<'wallpapers'>;

export interface Resolution {
  /** URL slug, e.g. "1920x1080" */
  slug: string;
  width: number;
  height: number;
  /** Short marketing name, e.g. "Full HD" */
  name: string;
  /** Optional SEO <title> override (30–60 chars). */
  seoTitle?: string;
  /** Optional meta description override (120–160 chars). */
  seoDescription?: string;
  /** Typical devices, used in titles and intro copy */
  devices: string;
  intro: string;
  /** Guide that explains how to set the wallpaper on these devices */
  guide: { href: string; label: string };
  /** Optional minimum active wallpaper count override (anti-thin-page guard). */
  minMatches?: number;
  /** 16:10 screens: list 16:9 pictures large enough to be cut to this size without enlarging. */
  cutFromWide?: boolean;
  /** List only pictures with a download of exactly this size. */
  nativeOnly?: boolean;
  /** Tags shown first on this page, so sizes of the same shape do not all open with the same pictures. */
  prefer?: string[];
}

export const RESOLUTIONS: Resolution[] = [
  {
    slug: '1920x1080',
    width: 1920,
    height: 1080,
    name: 'Full HD 1080p',
    seoTitle: 'Free 1920x1080 Wallpapers: Full HD 1080p Desktop',
    seoDescription:
      'Download free native 1920x1080 (Full HD 1080p, 16:9) wallpapers for laptops and desktop monitors. Crisp downscaled detail, zero watermarks, no sign-up.',
    devices: 'most laptops and 24-inch monitors',
    intro:
      '1920×1080 is still the most common desktop resolution, used by many 15-inch laptops, office monitors and budget gaming screens. Every wallpaper below is 16:9 and at least Full HD, so it fills the screen without stretching. Larger sources also downscale cleanly, which keeps gradients smooth and fine detail crisp.',
    guide: { href: '/guides/windows-11/', label: 'How to set a wallpaper on Windows 11' },
  },
  {
    slug: '2560x1440',
    width: 2560,
    height: 1440,
    name: '2K QHD 1440p',
    seoTitle: 'Free 2560x1440 Wallpapers: QHD 1440p 27-Inch Monitors',
    seoDescription:
      'Download free sharp 2560x1440 (QHD 1440p, 16:9) desktop wallpapers for 27-inch and 32-inch gaming and work monitors. Checked at 100% zoom, no watermarks.',
    devices: '27-inch QHD monitors and gaming displays',
    intro:
      '2560×1440 (QHD) is the sweet spot for 27-inch monitors and high-refresh gaming screens. At this density a 1080p image looks soft, so we only list 16:9 wallpapers with a native 2560×1440 file or larger. Download the QHD size for an exact match, or the 4K file if the same wallpaper also goes on a 4K screen.',
    guide: { href: '/guides/1440p-qhd-27-inch-monitor-wallpaper/', label: '2560×1440 (QHD) 27-inch monitor wallpaper guide' },
  },
  {
    slug: '3840x2160',
    width: 3840,
    height: 2160,
    name: '4K UHD 2160p',
    seoTitle: 'Free 3840x2160 Wallpapers: True 4K UHD (16:9 Desktop)',
    seoDescription:
      'Download free native 3840x2160 (True 4K UHD) wallpapers checked at 100% pixel zoom for 4K monitors, laptops, and TVs. Instant save, zero watermarks.',
    devices: '4K monitors, TVs and high-end laptops',
    intro:
      '3840×2160 is four times the pixels of Full HD, so wallpapers have to be made for it: upscaled 1080p images show blurry edges and banding. Everything on this page has a true 3840×2160 download in 16:9, ready for 4K monitors, 4K TVs used as screens and high-resolution laptop panels.',
    guide: { href: '/guides/best-4k-monitor-settings/', label: 'Best 4K monitor settings for wallpapers' },
  },
  {
    slug: '1920x1200',
    width: 1920,
    height: 1200,
    name: '16:10 laptop',
    seoTitle: 'Free 1920x1200 Wallpapers for 16:10 Laptops',
    seoDescription:
      'Free 1920x1200 wallpapers for 16:10 laptops and office monitors. Open a picture and the exact size is already selected. No watermark and no sign-up.',
    devices: '14-inch and 16-inch laptops with a 16:10 screen',
    intro:
      '1920×1200 is Full HD with 120 extra rows of pixels. Many 14-inch and 16-inch laptops use it, and so do older 24-inch office monitors. Most wallpapers are 16:9, so on this screen Windows cuts a strip from the left and right edge. The pictures below start as larger 16:9 files and are cut to 1920×1200 when you download. Calm, minimal scenes come first, because they keep icons and open windows easy to read.',
    guide: { href: '/guides/wallpaper-for-desktop-icons/', label: 'Wallpapers that keep desktop icons readable' },
    minMatches: 12,
    cutFromWide: true,
    prefer: ['minimal', 'calm'],
  },
  {
    slug: '2560x1600',
    width: 2560,
    height: 1600,
    name: '2.5K 16:10',
    seoTitle: 'Free 2560x1600 Wallpapers: 16:10 Laptop Screens',
    seoDescription:
      'Free 2560x1600 (WQXGA, 16:10) wallpapers for gaming and work laptops and 11-inch tablets. Cut from 4K files to your exact size, with no watermark.',
    devices: '16:10 laptops and tablets held sideways',
    intro:
      '2560×1600 is the 16:10 version of QHD. You find it on some laptops and on tablets such as the Galaxy Tab S9 and S11 and the Redmi Pad Pro, held sideways. A normal 2560×1440 wallpaper is 160 pixels too short here, so the system has to enlarge it. Every picture below has a 4K original, which leaves enough pixels to cut a true 2560×1600 file without enlarging anything.',
    guide: { href: '/guides/wallpaper-zoomed-or-cropped/', label: 'Why a wallpaper looks zoomed or cropped' },
    minMatches: 12,
    cutFromWide: true,
    prefer: ['night', 'space', 'gaming'],
  },
  {
    slug: '2880x1800',
    width: 2880,
    height: 1800,
    name: '2.8K 16:10',
    seoTitle: 'Free 2880x1800 Wallpapers: 2.8K OLED Laptops',
    seoDescription:
      'Free 2880x1800 (2.8K, 16:10) wallpapers for OLED laptops and older 15-inch Retina MacBook Pros. Dark scenes first, cut to your exact size from 4K files.',
    devices: 'OLED laptops with a 2.8K screen and older 15-inch Retina MacBook Pro models',
    intro:
      '2880×1800 is the usual 2.8K size of OLED laptops from 13 to 16 inches, and it was also the screen of the 15-inch Retina MacBook Pro. At this pixel density a Full HD wallpaper looks soft right away. The pictures below all have a 4K original, so the 2880×1800 cut stays sharp. Dark scenes come first, because black areas on an OLED screen use almost no power and look truly black.',
    guide: { href: '/guides/oled-burn-in/', label: 'OLED burn-in and wallpapers, explained' },
    minMatches: 12,
    cutFromWide: true,
    prefer: ['oled', 'dark'],
  },
  {
    slug: '3440x1440',
    width: 3440,
    height: 1440,
    name: 'Ultrawide 21:9',
    seoTitle: 'Free 3440x1440 Wallpapers: 21:9 Ultrawide & OLED',
    seoDescription:
      'Download free native 3440x1440 (21:9 UWQHD) ultrawide wallpapers for 34-inch curved and QD-OLED monitors. True panoramic framing with no stretching.',
    devices: '34-inch ultrawide monitors',
    intro:
      '3440×1440 is the standard for 34-inch ultrawide monitors. A normal 16:9 wallpaper loses its top and bottom on these screens, so this page lists only panoramic images close to 21:9. For a 16:9 favourite, open it, expand More sizes, and pick Ultrawide monitor to get an exact 3440×1440 file. The files here are 3840×1600, so they scale down to your screen, not up.',
    guide: { href: '/ultrawide/', label: 'Browse all ultrawide wallpapers' },
  },
  {
    slug: '2560x1080',
    width: 2560,
    height: 1080,
    name: 'Ultrawide 1080p',
    seoTitle: 'Free 2560x1080 Wallpapers: 21:9 WFHD Ultrawide',
    seoDescription:
      'Download free 2560x1080 (21:9 WFHD) panoramic ultrawide wallpapers for 29-inch and 34-inch 1080p widescreen monitors. No stretching, zero watermarks.',
    devices: '29-inch and entry-level ultrawide monitors',
    intro:
      '2560×1080 is the entry-level ultrawide format found on 29-inch and budget 34-inch monitors. It has the same 21:9 shape as 3440×1440 but fewer pixels, so the 3840×1600 panoramas below scale down cleanly. Pick a wide horizon or a calm gradient so desktop icons on the left stay easy to read.',
    guide: { href: '/ultrawide/', label: 'Browse all ultrawide wallpapers' },
  },
  {
    slug: '3840x1080',
    width: 3840,
    height: 1080,
    name: 'Dual 1080p / 32:9',
    seoTitle: 'Free 3840x1080 Wallpapers: 32:9 Dual-Monitor 1080p',
    seoDescription:
      'Download free 3840x1080 (32:9) dual-monitor wallpapers built to span two side-by-side 1080p displays seamlessly in Windows Span mode. Zero watermarks.',
    devices: 'two 1080p monitors side by side and 49-inch 1080p super-ultrawide displays',
    intro:
      '3840×1080 is two Full HD monitors side by side, or one 49-inch 32:9 screen that runs at 1080p. Every wallpaper on this page is a true 32:9 panorama made at 5120×1440, so it scales down to your screens without stretching. With two monitors the join falls exactly in the middle of the picture, so check what sits there before you download. In Windows 11, set the fit to Span to run one picture across both displays.',
    guide: { href: '/guides/dual-monitor/', label: 'How to set a wallpaper across dual monitors' },
  },
  {
    slug: '5120x1440',
    width: 5120,
    height: 1440,
    name: 'Dual 1440p / Super Ultrawide 32:9',
    seoTitle: '5120×1440 Wallpapers – Free 32:9 Dual-Monitor & G9',
    seoDescription:
      'Free native 5120×1440 (32:9 DQHD) wallpapers for dual 1440p monitors and 49-inch Odyssey G9 screens. Sharp bezel-safe panoramas, no watermarks or login.',
    devices: 'dual 27-inch QHD monitors and 49-inch 32:9 super-ultrawide screens',
    intro:
      '5120×1440 (DQHD) is two 27-inch QHD monitors side by side, or one 49-inch screen such as the Samsung Odyssey G9. A 16:9 picture loses half its height at this shape, so this page lists only true 32:9 panoramas with a full 5120×1440 file. On two monitors, set the fit to Span so both screens share one picture. The join falls exactly in the middle, so check what sits there before you download.',
    guide: { href: '/guides/dual-monitor/', label: 'How to set a wallpaper across dual monitors' },
  },
  {
    slug: '5760x1080',
    width: 5760,
    height: 1080,
    name: 'Triple 1080p / 48:9',
    seoTitle: 'Free 5760x1080 Wallpapers: 48:9 Triple-Monitor 1080p',
    seoDescription:
      'Download free native 5760x1080 (48:9) triple-monitor wallpapers built to span three side-by-side 1080p displays cleanly with bezel-safe framing.',
    devices: 'three 1080p Full HD monitors side by side',
    intro:
      '5760×1080 (48:9) spans three side-by-side Full HD monitors in a single continuous horizon. Every wallpaper listed here is composed at native 48:9 proportions with balanced focal points across all three panels so neither bezel cuts through the main subject. Use Span mode on Windows 11 or slice exact bezel-compensated left, center, and right files in our Triple-Monitor Splitter.',
    guide: { href: '/guides/triple-monitor-wallpaper-setup-guide/', label: 'Triple-monitor wallpaper setup guide' },
    minMatches: 4,
  },
  {
    slug: '7680x1440',
    width: 7680,
    height: 1440,
    name: 'Triple 1440p / 48:9',
    seoTitle: 'Free 7680x1440 Wallpapers: 48:9 Triple 1440p QHD',
    seoDescription:
      'Download free native 7680x1440 (48:9) triple-monitor QHD wallpapers for three 27-inch 1440p displays. Sharp at 100% zoom, zero watermarks or sign-up.',
    devices: 'three 27-inch QHD 1440p monitors side by side',
    intro:
      '7680×1440 (48:9) delivers native 1:1 sharpness across three 27-inch QHD monitors placed side by side. Standard 16:9 or even 32:9 wallpapers stretch or soften at this width, so this hub lists exclusively ultra-wide 48:9 panoramas checked at 100% pixel zoom. Download the full native file for Windows Span mode or open it directly in our Triple-Monitor Splitter for bezel-gap ZIP exports.',
    guide: { href: '/tools/triple-monitor-splitter/', label: 'Triple-Monitor Wallpaper Splitter' },
    minMatches: 4,
  },
  {
    slug: '11520x2160',
    width: 11520,
    height: 2160,
    name: 'Triple 4K / 48:9',
    seoTitle: 'Free 11520x2160 Wallpapers: 48:9 Triple 4K UHD',
    seoDescription:
      'Download free 11520x2160 (48:9) triple-4K panoramas for three side-by-side 27-inch or 32-inch 4K UHD monitors. Bezel-safe framing, zero watermarks.',
    devices: 'three 27-inch or 32-inch 4K UHD monitors side by side',
    intro:
      '11520×2160 (48:9) spans three side-by-side 4K UHD displays—nearly 25 megapixels across one continuous horizon. Because standard 16:9 files lose two-thirds of their height at this width, this page lists only true 48:9 panoramas framed around both 33% and 66% bezel seams. Use Windows Span mode for three identical aligned screens, or export bezel-trimmed left, center, and right crops in our Triple-Monitor Splitter.',
    guide: { href: '/guides/triple-monitor-48x9-resolutions/', label: '48:9 Triple-Monitor Resolution Guide' },
    minMatches: 4,
  },
  {
    slug: '1366x768',
    width: 1366,
    height: 768,
    name: 'HD 768p',
    seoTitle: '1366×768 Laptop Wallpapers – Free HD 768p (No Sign-Up)',
    seoDescription:
      'Download free 1366×768 (HD 768p) widescreen wallpapers for 14-inch and 15.6-inch laptops. Crisp downscaled detail with no stretching or watermarks.',
    devices: 'older and budget laptops',
    intro:
      '1366×768 remains common on older and budget laptops and small office PCs. It is close to 16:9, so every widescreen wallpaper here fits after a light downscale. Choose the Full HD download: it is small enough to load fast and still sharper than a file made at exactly 1366×768.',
    guide: { href: '/guides/windows-11/', label: 'How to set a wallpaper on Windows 11' },
  },
  {
    slug: '1170x2532',
    width: 1170,
    height: 2532,
    name: 'iPhone 12 / 13 / 14',
    seoTitle: 'Free 1170x2532 Wallpapers: iPhone 12, 13 & 14 OLED',
    seoDescription:
      'Download free wallpapers for 1170x2532 OLED screens: iPhone 12, 13, 14, and 12/13 Pro. Calm space for the clock, more pixels than the screen, no watermarks.',
    devices: 'iPhone 12, 13, 14, 16e and 17e',
    intro:
      '1170×2532 is the screen of the iPhone 12, 12 Pro, 13, 13 Pro, 14, 16e and 17e. These phones use a tall 19.5:9 shape, and every wallpaper here already matches it. The iPhone download is 1290×2796, a little larger than your screen, so it scales down and stays sharp. Pinch and drag it in the wallpaper preview so the clock and widgets sit over the calmer part of the image.',
    guide: { href: '/guides/iphone/', label: 'How to set a wallpaper on iPhone' },
  },
  {
    slug: '1179x2556',
    width: 1179,
    height: 2556,
    name: 'iPhone 15 / 16',
    seoTitle: 'Free 1179x2556 Wallpapers: iPhone 15 & 16 Dynamic OLED',
    seoDescription:
      'Download free wallpapers for 1179x2556 OLED screens: iPhone 14 Pro, 15, 15 Pro, and 16. Clean space for the Dynamic Island and clock, no watermarks.',
    devices: 'iPhone 14 Pro, 15, 15 Pro and 16',
    intro:
      '1179×2556 is used by the iPhone 14 Pro, 15, 15 Pro and 16. The Dynamic Island sits at the top, so portrait wallpapers with open sky or soft gradients up there look cleanest on the lock screen. All images below share the tall 19.5:9 shape and have more pixels than the screen. The iPhone 16 Pro, 17, 17 Pro and 18 Pro have a slightly larger 1206×2622 screen in almost the same shape, so these files fit them too.',
    guide: { href: '/guides/iphone-depth-effect/', label: 'iPhone depth effect wallpapers guide' },
  },
  {
    slug: '1206x2622',
    width: 1206,
    height: 2622,
    name: 'iPhone 17 / 17 Pro',
    seoTitle: 'Free 1206x2622 Wallpapers: iPhone 17, 17 Pro & 16 Pro',
    seoDescription:
      'Free 1206x2622 wallpapers for iPhone 17, 17 Pro, 18 Pro and 16 Pro. The exact size is already selected on every picture. No watermark, no sign-up.',
    devices: 'iPhone 17, 17 Pro, 18 Pro and 16 Pro',
    intro:
      '1206×2622 is the 6.3-inch screen of the iPhone 16 Pro, 17, 17 Pro and 18 Pro. Every file below is larger than that, so iOS never has to enlarge it. Calm pictures come first: they leave quiet space under the clock and the widgets, and they still look good behind Home Screen icons.',
    guide: { href: '/guides/iphone/', label: 'iPhone wallpaper sizes and setup' },
    minMatches: 12,
    prefer: ['calm', 'minimal'],
  },
  {
    slug: '1290x2796',
    width: 1290,
    height: 2796,
    name: 'iPhone Pro Max',
    seoTitle: 'Free 1290x2796 Wallpapers: iPhone 15 Pro Max & Plus',
    seoDescription:
      'Download free native 1290x2796 wallpapers for iPhone 14 Pro Max, 15 Pro Max, 15 Plus, and 16 Plus. Zero Extend Wallpaper top blur, zero watermarks.',
    devices: 'iPhone 14 Pro Max, 15 Plus, 15 Pro Max and 16 Plus',
    intro:
      '1290×2796 is the screen used by the iPhone 14 Pro Max, 15 Pro Max, 15 Plus, and 16 Plus. Most wallpapers here include a native 1290×2796 iPhone download, and the rest can be cropped to that exact size under More sizes. Darker images also save battery on these OLED panels, especially with an always-on display.',
    guide: { href: '/guides/iphone/', label: 'How to set a wallpaper on iPhone' },
  },
  {
    slug: '1320x2868',
    width: 1320,
    height: 2868,
    name: 'iPhone 16 / 17 Pro Max',
    seoTitle: '1320×2868 Wallpapers – iPhone 16 & 17 Pro Max OLED',
    seoDescription:
      'Download free sharp 1320×2868 wallpapers for iPhone 16 Pro Max and 17 Pro Max Super Retina OLED screens. Clock-safe upper framing, zero watermarks.',
    devices: 'iPhone 16 Pro Max, 17 Pro Max and 18 Pro Max',
    intro:
      '1320×2868 is the 6.9-inch screen of the iPhone 16 Pro Max, 17 Pro Max and 18 Pro Max. Most wallpapers below have a 1440×3120 download, which is larger than the screen, so fine texture stays crisp after iOS scales it down. Take that size where you see it, or the 1290×2796 file, which is about 2% smaller than the screen. Calm space at the top leaves room for the Dynamic Island and the clock.',
    guide: { href: '/guides/iphone-pro-max-lock-screen-wallpaper/', label: 'iPhone 16 & 17 Pro Max wallpaper guide' },
  },
  {
    slug: '1080x1920',
    width: 1080,
    height: 1920,
    name: 'Vertical Full HD 9:16',
    seoTitle: 'Free 1080x1920 Wallpapers: Vertical Full HD 9:16',
    seoDescription:
      'Download free 1080x1920 (vertical Full HD, 9:16) wallpapers for rotated 1080p monitors and 16:9 phones. Exact-size files, no watermarks, no sign-up.',
    devices: 'rotated 1080p monitors and older 16:9 phones',
    intro:
      '1080×1920 is Full HD turned upright. It is the size of a 1080p monitor rotated to portrait, and of phones with a 16:9 screen such as the iPhone 7 Plus and 8 Plus. Every wallpaper here is a 9:16 picture with an exact 1080×1920 download, so nothing is cropped. Each one also has a 1440×2560 file for a rotated QHD monitor. Most phones sold today are taller than this, so for those choose one of the 19.5:9 or 20:9 sizes below.',
    guide: { href: '/guides/vertical-portrait-monitor-wallpapers/', label: 'Vertical monitor wallpaper guide' },
  },
  {
    slug: '1080x2340',
    width: 1080,
    height: 2340,
    name: 'Android FHD+ 19.5:9',
    seoTitle: 'Free 1080x2340 Wallpapers for Galaxy S & A Phones',
    seoDescription:
      'Free 1080x2340 (FHD+, 19.5:9) wallpapers for Samsung Galaxy S and Galaxy A phones. The exact size is already selected on every picture. No watermark.',
    devices: 'Samsung Galaxy S and Galaxy A phones',
    intro:
      '1080×2340 is the screen of the smaller Galaxy S phones, such as the S23, S24 and S25, and of many Galaxy A models. A Galaxy S26 Ultra also shows this size until you switch it to QHD+ in the display settings. These phones have AMOLED screens, so dark pictures come first below. If your phone shows 1080×2400, use that page instead: it is 60 pixels taller.',
    guide: { href: '/guides/samsung/', label: 'How to set a wallpaper on a Samsung Galaxy' },
    minMatches: 12,
    prefer: ['oled', 'amoled', 'dark'],
  },
  {
    slug: '1080x2400',
    width: 1080,
    height: 2400,
    name: 'Android FHD+ 20:9',
    seoTitle: 'Free 1080x2400 Wallpapers: Fullscreen 20:9 Android',
    seoDescription:
      'Download free 1080x2400 (20:9 FHD+) fullscreen mobile wallpapers for Samsung Galaxy, Pixel, and Android phones. Instant save, no watermarks.',
    devices: 'Pixel 7 and 8, Galaxy S21 and many mid-range Android phones',
    intro:
      '1080×2400 (FHD+, 20:9) is a common Android size, used by the Pixel 7, 7a, 8 and 8a, the Galaxy S21 and S21+, and many mid-range phones. Two close sizes work with the same files: 1080×2340 on the Galaxy S22 to S26 and recent Galaxy A phones, and 1080×2424 on the Pixel 9, 10 and 11. The wallpapers below are 19.5:9 portraits, so a 20:9 screen trims only a thin strip from the sides and shows no black bars.',
    guide: { href: '/guides/android/', label: 'How to set a wallpaper on Android' },
  },
  {
    slug: '1440x3120',
    width: 1440,
    height: 3120,
    name: 'QHD+ 19.5:9',
    seoTitle: 'Free 1440x3120 Wallpapers: Galaxy S24, S25, S26 Ultra',
    seoDescription:
      'Native 1440x3120 (QHD+) wallpapers for the Galaxy S24, S25 and S26 Ultra. Only pictures with a full-size original file, free and without a watermark.',
    devices: 'Galaxy S24 Ultra, S25 Ultra and S26 Ultra',
    intro:
      '1440×3120 is the QHD+ screen of the Galaxy S24, S25 and S26 Ultra. This page lists only pictures that have a real 1440×3120 file, so nothing is cut or enlarged on the way to your phone. Check one setting first: some Ultra phones arrive set to FHD+, and you can switch to QHD+ under Settings, Display, Screen resolution.',
    guide: { href: '/guides/samsung-galaxy-ultra-lock-screen-wallpaper/', label: 'Galaxy Ultra lock screen wallpaper guide' },
    minMatches: 12,
    nativeOnly: true,
  },
  {
    slug: '1440x3200',
    width: 1440,
    height: 3200,
    name: 'Android QHD+ 20:9',
    seoTitle: 'Free 1440x3200 Wallpapers: QHD+ 20:9 Galaxy & Xiaomi',
    seoDescription:
      'Download free 1440x3200 (QHD+ 20:9) AMOLED wallpapers for Xiaomi Pro, OnePlus, and older Galaxy Ultra phones. Crisp lock-clock fit, no watermarks.',
    devices: 'Galaxy S20, S21 Ultra, Xiaomi Pro and other QHD+ Android phones',
    intro:
      '1440×3200 (QHD+, 20:9) is the screen of the Galaxy S20 series, the S21 Ultra and Xiaomi models such as the 14 Pro and 15 Pro. Newer Galaxy Ultra phones, including the S24, S25 and S26 Ultra, use 1440×3120 instead. Most wallpapers below have a 1440×3120 download: it matches those phones exactly, and on a 1440×3200 screen it has the full width and is only 80 pixels short in height. Dark images look especially deep on these OLED screens.',
    guide: { href: '/guides/android/', label: 'How to set a wallpaper on Android' },
  },
  {
    slug: '2048x2732',
    width: 2048,
    height: 2732,
    name: 'iPad Pro 12.9"',
    seoTitle: 'Free 2048x2732 Wallpapers: iPad Pro 12.9 & 13" Retina',
    seoDescription:
      'Download free 2048x2732 (4:3 Retina & Tandem OLED) wallpapers for 12.9-inch and 13-inch iPad Pro and iPad Air. Balanced for portrait and landscape.',
    devices: 'iPad Pro 12.9-inch',
    intro:
      '2048×2732 is the iPad Pro 12.9-inch screen in portrait. iPads use a squarer 3:4 shape and rotate, so the best wallpapers keep the subject in the centre. For an exact 2048×2732 file, open Wallpaper Maker, choose Custom under Size & crop and type the size.',
    guide: { href: '/ipad/', label: 'Browse iPad wallpapers' },
  },
];

/** Largest pixel size available for a wallpaper (source or biggest download). */
const maxSize = (w: Wp) => {
  let width = w.data.width;
  let height = w.data.height;
  for (const d of w.data.downloads) {
    if (d.width * d.height > width * height) {
      width = d.width;
      height = d.height;
    }
  }
  return { width, height };
};

/**
 * Wallpapers whose aspect ratio fits the target: ±8% for desktop sizes, ±16% for portrait
 * screens (phones always crop the sides of a 9:16–9:17.5 image on a 19.5:9/20:9 display, and
 * our portrait sources are ~0.515, i.e. 11–14% wider than modern phones). Images at least as
 * large as the target come first, then the best smaller ones.
 */
export function matchResolution(all: Wp[], r: Resolution): Wp[] {
  const target = r.cutFromWide ? 16 / 9 : r.width / r.height;
  const tolerance = r.height > r.width ? 0.16 : 0.08;
  const big = (w: Wp) => {
    const s = maxSize(w);
    return s.width >= r.width && s.height >= r.height;
  };
  const native = (w: Wp) => w.data.downloads.some((d) => d.width === r.width && d.height === r.height);
  const fits = all.filter(
    (w) =>
      Math.abs(w.data.width / w.data.height / target - 1) <= tolerance &&
      (!r.cutFromWide || big(w)) &&
      (!r.nativeOnly || native(w)),
  );
  const preferred = (w: Wp) => Boolean(r.prefer?.some((t) => t === w.data.category || w.data.tags.includes(t)));
  // Sharp-enough files first, then the preferred tags; inside each group, the curated order (the sort is stable).
  return curateOrder(fits).sort(
    (a, b) => Number(big(b)) - Number(big(a)) || Number(preferred(b)) - Number(preferred(a)),
  );
}

export const MIN_MATCHES = 6;

/** Resolutions that get a page (at least r.minMatches ?? MIN_MATCHES wallpapers), with their matches. */
export function builtResolutions(all: Wp[]) {
  return RESOLUTIONS.map((r) => ({ r, items: matchResolution(all, r) })).filter(
    ({ r, items }) => items.length >= (r.minMatches ?? MIN_MATCHES),
  );
}
