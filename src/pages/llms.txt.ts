import type { APIRoute } from 'astro';
import { SITE } from '../site.config.mjs';
import { getWallpapers, isMotivation } from '../lib/utils';
import { isAmoledWallpaper, isTrue4kWallpaper } from '../lib/wallpaper-predicates.mjs';

export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL(SITE.url);
  const abs = (p: string) => new URL(p, base).href;

  const all = await getWallpapers();
  const quotes = all.filter(isMotivation);
  const browse = all.filter((w) => !isMotivation(w));
  const count4k = browse.filter((w) => isTrue4kWallpaper(w)).length;
  const countDesktop = browse.filter((w) => w.data.orientation === 'landscape').length;
  const countPhone = browse.filter((w) => w.data.orientation === 'portrait').length;
  const countUltrawide = browse.filter((w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 2.0).length;
  const countDual32x9 = browse.filter((w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 3.0).length;
  const countAmoled = browse.filter((w) => isAmoledWallpaper(w)).length;
  const updated = all[0]?.data.added ? all[0].data.added.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);

  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.name} is an independent curated gallery of sharp 4K desktop and phone wallpapers plus a free in-browser Wallpaper Maker, with zero watermarks and zero sign-up.`,
    '',
    '## Catalog Snapshot',
    '',
    `- Active general wallpapers: ${browse.length} (all free for personal use, watermark-free)`,
    `- Motivational quote wallpapers (/motivation/): ${quotes.length} (kept isolated from general browse hubs)`,
    `- True 4K UHD (3840x2160+): ${count4k}`,
    `- AMOLED & OLED dark: ${countAmoled}`,
    `- Desktop (landscape): ${countDesktop}`,
    `- Phone (portrait QHD / iPhone / Android): ${countPhone}`,
    `- Ultrawide (21:9 & 32:9): ${countUltrawide} (including ${countDual32x9} native 5120x1440 dual-monitor 32:9 panoramas)`,
    `- Latest catalog update: ${updated}`,
    '',
    '## Main Hubs',
    '',
    `- [4K UHD Wallpapers (3840x2160)](${abs('/4k/')}): Verified 3840x2160+ widescreen backgrounds checked at 100% zoom`,
    `- [Green 4K Desktop Wallpapers](${abs('/4k/green/')}): Natural forest, moss, jade, and sage green 4K widescreen backgrounds`,
    `- [Desktop Wallpapers](${abs('/desktop/')}): Widescreen 4K, 2K QHD, and Full HD wallpapers for Windows, macOS, and Linux`,
    `- [Phone Wallpapers](${abs('/phone/')}): Vertical QHD and Full HD lock-screen and home-screen backgrounds for iPhone and Android`,
    `- [Foldable Phone Wallpapers](${abs('/foldable/')}): 4K inner-display and QHD+ cover-screen wallpapers for Galaxy Z Fold, Z Flip, and Pixel Fold`,
    `- [Samsung Galaxy S25 & S26 Ultra Wallpapers](${abs('/devices/samsung-galaxy-ultra/')}): QHD+ AMOLED vertical frames with clock-safe upper headroom`,
    `- [iPhone 16 & 17 Pro Max Wallpapers](${abs('/devices/iphone-pro-max/')}): Sharp 1320x2868 Depth Effect OLED backgrounds`,
    `- [Samsung Odyssey G9 49" Wallpapers](${abs('/devices/odyssey-g9/')}): Native 5120x1440 32:9 QD-OLED panoramas`,
    `- [AMOLED & OLED Dark Wallpapers](${abs('/amoled/')}): Dark and true-black scenes built for OLED displays`,
    `- [Ultrawide & Dual-Monitor Wallpapers](${abs('/ultrawide/')}): Continuous 21:9 (3440x1440) and 32:9 (5120x1440 / 3840x1080) panoramas`,
    `- [Wallpaper Maker](${abs('/create/')}): Free private in-browser tool to add text or crop photos for any screen size`,
    `- [Calendar Wallpaper Maker](${abs('/calendar/')}): Create monthly calendar wallpapers sized for desktop or phone`,
    `- [Matching Desktop & Phone Sets](${abs('/matching/')}): Coordinated desktop and mobile pairs from the same visual theme`,
    `- [Curated Collections](${abs('/collections/')}): Hand-picked mood sets including OLED Gaming 4K, Cozy Aesthetic, Dual-Monitor Panoramas, and Calm Minimal`,
    `- [Wallpaper Guides](${abs('/guides/')}): Practical technical guides on screen resolutions, OLED care, scaling, and device setup`,
    '',
    '## Technical Guides',
    '',
    `- [How to Fix Blurry Wallpapers](${abs('/guides/blurry-wallpaper-fix/')}): Diagnosing resolution mismatch, JPEG recompression, and OS scaling`,
    `- [Screen Resolutions Guide](${abs('/guides/screen-resolutions/')}): Exact pixel dimensions for 4K, QHD, ultrawide, iPhone, Android, and iPad screens`,
    `- [AMOLED Wallpapers & Battery Life](${abs('/guides/amoled-battery/')}): How true-black #000000 pixels reduce power draw on OLED displays`,
    `- [OLED Burn-In & Wallpapers](${abs('/guides/oled-burn-in/')}): Practical wallpaper and taskbar habits for OLED monitors and phones`,
    `- [Dual Monitor Wallpaper Setup](${abs('/guides/dual-monitor/')}): Spanning 3840x1080 and 5120x1440 panoramas cleanly across two screens`,
    `- [Ultrawide Wallpaper Guide](${abs('/guides/ultrawide/')}): Choosing and fitting 21:9 (3440x1440) and 32:9 wallpapers without awkward crops`,
    `- [Best 4K Monitor Wallpaper Settings](${abs('/guides/best-4k-monitor-settings/')}): Preventing compression and banding on Windows 11 and macOS HiDPI screens`,
    `- [iPhone Depth Effect Wallpapers](${abs('/guides/iphone-depth-effect/')}): Framing vertical lock screens so the iOS clock layers cleanly behind subjects`,
    `- [How to Set a Wallpaper on Windows 11](${abs('/guides/windows-11/')}): Fill, Span, per-monitor backgrounds, and sharpness tips`,
    `- [How to Set a Wallpaper on macOS](${abs('/guides/macos/')}): Retina HiDPI display settings, Spaces, and multi-monitor backgrounds`,
    `- [Color Banding Fix](${abs('/guides/color-banding-fix/')}): Eliminating gradient stepping on dark 4K and OLED wallpapers`,
    `- [Washed-Out Wallpaper Colors Fix](${abs('/guides/wallpaper-colors-look-washed-out/')}): HDR, colour profile, RGB range and display mode fixes for pale or over-saturated wallpapers`,
    `- [Find Your Current Wallpaper File](${abs('/guides/find-current-wallpaper-file/')}): Where Windows and macOS store the current, built-in and Spotlight wallpapers`,
    `- [Android Lock Screen Clock Wallpaper](${abs('/guides/android-lock-screen-clock-wallpaper/')}): Choosing wallpapers that keep the clock and notifications readable, plus fixes when they blend in`,
    `- [iPhone Photo Shuffle Lock Screen](${abs('/guides/iphone-photo-shuffle-lock-screen/')}): Set up a rotating lock screen and choose phone wallpapers that work under one clock`,
    `- [Seasonal Wallpaper Refresh](${abs('/guides/seasonal-wallpaper-refresh/')}): A routine for switching to Christmas, winter or summer wallpapers and back to your everyday picture`,
    `- [Mac Dock and Menu Bar Wallpapers](${abs('/guides/mac-dock-menu-bar-wallpaper/')}): How the Dock and menu bar sit on a Mac wallpaper and which settings and pictures keep them readable`,
    `- [Windows Taskbar and Start Menu Wallpapers](${abs('/guides/windows-taskbar-start-menu-wallpaper/')}): How the taskbar, Start menu and transparency sit on a wallpaper and which pictures keep them readable`,
    `- [Wallpaper as Screen Saver](${abs('/guides/wallpaper-as-screensaver/')}): Use a folder of wallpapers as a slideshow screen saver on Windows and macOS, with picture and timing tips`,
    `- [Old Tablet as Photo Frame](${abs('/guides/old-tablet-photo-frame/')}): Reuse a spare tablet or phone as a wallpaper slideshow frame, with picture, brightness and power tips`,
    `- [iPhone StandBy Wallpaper](${abs('/guides/iphone-standby-wallpaper/')}): How StandBy picks pictures and how to add dark landscape wallpapers to its Photos view`,
    `- [Mac Desktop Widgets Wallpaper](${abs('/guides/mac-desktop-widgets-wallpaper/')}): Sonoma desktop widgets, wallpaper tinting and Stage Manager, and which wallpapers keep widget text readable`,
    `- [5K and 6K Mac Display Wallpapers](${abs('/guides/mac-5k-6k-display-wallpaper/')}): Studio Display, iMac and Pro Display XDR pixel sizes, 4K upscaling and the sharpest fit`,
    `- [Xiaomi, Redmi and POCO Wallpaper](${abs('/guides/xiaomi-hyperos-wallpaper/')}): Set a wallpaper on HyperOS or MIUI, turn off Wallpaper Carousel and stop themes from overriding it`,
    `- [OnePlus, Oppo and Realme Wallpaper](${abs('/guides/oneplus-oppo-realme-wallpaper/')}): Set a wallpaper on OxygenOS, ColorOS or Realme UI and stop lock screen magazines and themes from overriding it`,
    `- [Google Pixel Wallpaper](${abs('/guides/google-pixel-wallpaper/')}): Set a wallpaper on a Pixel, use different lock and home pictures, Material You colors and the right portrait size`,
    `- [Samsung DeX Wallpaper](${abs('/guides/samsung-dex-wallpaper/')}): Change the separate DeX desktop wallpaper on a monitor or TV and pick a sharp landscape size`,
    `- [Photo and Video Editing Wallpaper](${abs('/guides/photo-video-editing-wallpaper/')}): Choose a neutral, dim desktop picture for colour work and set up monitors and room light around it`,
    `- [PowerPoint and Google Slides Background](${abs('/guides/powerpoint-google-slides-background/')}): Use a wallpaper as a slide background on the master, keep text readable, plan for projectors and keep the file small`,
    `- [Remote Desktop and VM Wallpaper](${abs('/guides/remote-desktop-virtual-machine-wallpaper/')}): Fix a black or plain background over Remote Desktop and a stretched picture in Hyper-V, VirtualBox or VMware`,
    `- [Windows Spotlight Desktop Wallpaper](${abs('/guides/windows-spotlight-desktop-wallpaper/')}): Switch off Spotlight on the desktop, hide its icon or keep it, and pick a picture that suits icons`,
    `- [Xbox Custom Background](${abs('/guides/xbox-custom-background/')}): Set your own 4K picture on the Xbox Series X|S home screen via USB`,
    `- [Apple CarPlay & Android Auto Wallpapers](${abs('/guides/carplay-android-auto-wallpaper/')}): Mirror custom home-screen backgrounds in Android Auto, understand Apple CarPlay limits, and choose low-glare dark scenes for night driving`,
    `- [Vertical Monitor Wallpapers](${abs('/guides/vertical-portrait-monitor-wallpapers/')}): Portrait 1080x1920, 1440x2560, and 4K monitor wallpapers plus Windows 11 and macOS per-monitor setup steps`,
    `- [Home Screen Widget Wallpapers](${abs('/guides/home-screen-widget-spacing/')}): Negative-space zones, dock contrast, iOS blur, and Android Material You tips for clean phone widget grids`,
    `- [Gaming Handheld Wallpapers](${abs('/guides/gaming-handheld-wallpapers/')}): 16:9 and 16:10 backgrounds for Steam Deck, ROG Ally, Legion Go, and Switch OLED`,
    `- [Samsung Galaxy Ultra Wallpaper Guide](${abs('/guides/samsung-galaxy-ultra-lock-screen-wallpaper/')}): Native 1440x3120 QHD+ screen settings, One UI top-34% clock spacing, and AMOLED Always-On Display tips for S24, S25, and S26 Ultra`,
    `- [HDR Wallpapers on Windows 11 & macOS](${abs('/guides/hdr-wallpaper-windows-11-macos/')}): Fix washed-out SDR wallpapers under Windows 11 HDR and macOS XDR with calibration settings and dark 4K OLED picks`,
    `- [Samsung Odyssey G9 5120x1440 Wallpaper Guide](${abs('/guides/odyssey-g9-5120x1440-super-ultrawide-wallpaper/')}): Native 32:9 Dual QHD setup, Picture-by-Picture split sizing, no-center framing, and QD-OLED care for 49-inch Odyssey G9 monitors`,
    `- [2560x1440 (QHD) 27-Inch Monitor Wallpaper Guide](${abs('/guides/1440p-qhd-27-inch-monitor-wallpaper/')}): Native 1:1 QHD pixel mapping, Windows 11 100% scaling, Mac DisplayPort RGB output, dual-QHD spans, and 240Hz-360Hz OLED gaming monitor care`,
    `- [iPhone 16 & 17 Pro Max Lock Screen Wallpaper Guide](${abs('/guides/iphone-pro-max-lock-screen-wallpaper/')}): Exact 1320x2868 resolution setup, disabling blurred Extend Wallpaper fill, Depth Effect rules, and Always-On Display OLED battery care`,
    '',
    '## Site Information & Sitemaps',
    '',
    `- [About ${SITE.name}](${abs('/about/')}): Editorial standards, curation process, and catalog stats`,
    `- [Terms of Use & Licensing](${abs('/terms/')}): Free personal use license and attribution rules`,
    `- [XML Sitemap Index](${abs('/sitemap-index.xml')}): Full list of indexable pages`,
    `- [Image Sitemap](${abs('/sitemap-images.xml')}): Direct high-resolution wallpaper image URLs and metadata`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
