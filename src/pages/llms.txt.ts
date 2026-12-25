import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../site.config.mjs';
import { getWallpapers, isMotivation } from '../lib/utils';
import { isAmoledWallpaper, isTrue4kWallpaper } from '../lib/wallpaper-predicates.mjs';
import { getBuilt4kHubs, getBuiltDeviceHubs, getBuiltPhoneHubs, STATIC_DEVICE_SUMMARIES } from '../lib/seo-hubs';
import { sortGuides } from '../lib/guides';
import { getLiveThemes } from '../lib/theme-pages';

export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL(SITE.url);
  const abs = (p: string) => new URL(p, base).href;

  const [all, rawGuides] = await Promise.all([getWallpapers(), getCollection('guides')]);
  const quotes = all.filter(isMotivation);
  const browse = all.filter((w) => !isMotivation(w));
  const count4k = browse.filter((w) => isTrue4kWallpaper(w)).length;
  const countDesktop = browse.filter((w) => w.data.orientation === 'landscape').length;
  const countPhone = browse.filter((w) => w.data.orientation === 'portrait').length;
  const countUltrawide = browse.filter((w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 2.0).length;
  const countDual32x9 = browse.filter((w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 3.0).length;
  const countAmoled = browse.filter((w) => isAmoledWallpaper(w)).length;
  const built4kHubs = getBuilt4kHubs(browse);
  const builtPhoneHubs = getBuiltPhoneHubs(browse);
  const builtDeviceHubs = getBuiltDeviceHubs(browse);
  const updated = all[0]?.data.added ? all[0].data.added.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);

  // Dynamically list all guides from the Astro Content Collection:
  // Featured technical guides with explicit llmsOrder come first, followed by the remaining guides in catalog order.
  const orderedGuides = sortGuides(rawGuides).sort((a, b) => {
    const ao = a.data.llmsOrder ?? Number.MAX_SAFE_INTEGER;
    const bo = b.data.llmsOrder ?? Number.MAX_SAFE_INTEGER;
    return ao - bo || a.data.order - b.data.order || a.id.localeCompare(b.id);
  });

  const guideLines = orderedGuides.map((g) => {
    const label = g.data.llmsTitle ?? g.data.indexTitle;
    const desc = g.data.llmsSummary ?? g.data.summary;
    return `- [${label}](${abs(`/guides/${g.id}/`)}): ${desc}`;
  });

  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.name} is an independent curated gallery of sharp 4K desktop, pure-black AMOLED, and 32:9 dual-monitor wallpapers (checked at 100% zoom), plus a free 100% local in-browser tool suite (Multi-Monitor Splitter with 2D Arrange Screens, Lock Screen Wallpaper Previewer, Wallpaper Color Palette & RGB Desk Light Matcher, AMOLED Black Checker, 2027 Vision Board Maker, Calendar Maker, Screen Size Finder, and Wallpaper Maker) with zero uploads, zero watermarks, and zero sign-up.`,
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
    `- Setup & technical guides (/guides/): ${orderedGuides.length}`,
    `- Latest catalog update: ${updated}`,
    '',
    '## Main Hubs',
    '',
    `- [Wallpapers by Device](${abs('/devices/')}): Dedicated hubs for iPhone Pro Max, Galaxy Ultra, Pixel, MacBook Pro/Air, iPad Pro, 34" Ultrawide, Dual 32:9, and 4K TV`,
    `- [4K UHD Wallpapers (3840x2160)](${abs('/4k/')}): Verified 3840x2160+ widescreen backgrounds checked at 100% zoom`,
    `- [Desktop Wallpapers](${abs('/desktop/')}): Widescreen 4K, 2K QHD, and Full HD wallpapers for Windows, macOS, and Linux`,
    `- [Phone Wallpapers](${abs('/phone/')}): Vertical QHD and Full HD lock-screen and home-screen backgrounds for iPhone and Android`,
    `- [Foldable Phone Wallpapers](${abs('/foldable/')}): 4K inner-display and QHD+ cover-screen wallpapers for Galaxy Z Fold, Z Flip, and Pixel Fold`,
    `- [AMOLED & OLED Dark Wallpapers](${abs('/amoled/')}): Dark and true-black scenes built for OLED displays`,
    `- [Ultrawide & Dual-Monitor Wallpapers](${abs('/ultrawide/')}): Continuous 21:9 (3440x1440) and 32:9 (5120x1440 / 3840x1080) panoramas`,
    `- [Free Wallpaper Tools](${abs('/tools/')}): Complete private, zero-upload browser tool suite (13 interactive tools: Custom Multi-Monitor Studio, Desk RGB & OS Theme Matcher, Monitor PPI & Day/Night Finder, Print & Poster DPI Checker, Multi-Monitor Splitter, AMOLED Black Checker, Lock Screen Preview, Depth Effect Checker, 2027 Vision Board, Calendar Maker, Icon Organizer, and Wallpaper Maker) with zero watermarks`,
    `- [Custom Multi-Monitor Studio & Exact Bezel Cropper](${abs('/tools/multi-monitor-cropper/')}): Pixel-exact browser cropper for 1–4 mixed horizontal, vertical, phone + desktop, ultrawide, or triple-screen setups with physical mm-to-px bezel compensation, live taskbar/lock-clock guides, and PNG/WebP/ZIP/Span export (supports \`?slug=\` and \`?w=&h=\`)`,
    `- [Wallpaper-to-Desk RGB & OS Theme Matcher](${abs('/tools/desk-rgb-theme-matcher/')}): Extract 5 dominant HEX colors and a WCAG-tuned Windows 11/macOS accent, copy 1-click Govee, Philips Hue CIE xy, WLED JSON, Razer Chroma, CSS, and VS Code theme codes, simulate Dark Bias LED vs Bright Daylight Office glare, and pair matching phone wallpapers (supports \`?slug=\`)`,
    `- [Monitor PPI & Ideal Wallpaper Resolution Finder](${abs('/tools/monitor-resolution-finder/')}): Calculate exact PPI, pixel pitch, Retina viewing distance (3438/PPI), blur-free HiDPI wallpaper dimensions, dual-monitor PPI mismatch ratios, and interactive Day/Night OLED pairs`,
    `- [Print & Poster DPI Checker (300 / 150 DPI)](${abs('/tools/print-dpi-checker/')}): Verify exact print DPI, edge crop loss (Borderless Fill vs White Mat Fit), and minimum viewing distance across A4, A3, A2, A1, 18x24", 24x36", and panoramic canvas sizes`,
    `- [Dual-Monitor Wallpaper Splitter](${abs('/tools/dual-monitor-splitter/')}): Split 32:9 panoramas or custom photos across 2–3 identical or mixed monitors using 2D interactive Arrange Screens drag-and-drop (like Windows/macOS Display Settings), physical diagonal-inch PPI scaling, bezel gap compensation, and zero-upload local ZIP export`,
    `- [iPhone & Android Lock Screen Wallpaper Previewer](${abs('/tools/lock-screen-preview/')}): Preview any photo behind the iPhone Dynamic Island or Android lock clock, check clock contrast, add a subtle Top Clock Dimmer, generate a blurred Home Screen companion, and export native PNGs or a 2-file ZIP locally (supports \`?bg=<slug>\`)`,
    `- [Wallpaper Color Palette & RGB Desk Light Matcher](${abs('/tools/wallpaper-color-palette/')}): Extract 5 dominant HEX, RGB, and HSL colors from any wallpaper in the browser to match Govee, Philips Hue, Nanoleaf, and Windows 11 accents, export a 1200x630 Palette Card PNG, and jump to matching color hubs (supports \`?bg=<slug>\`)`,
    `- [Vertical + Horizontal Wallpaper Splitter](${abs('/tools/vertical-horizontal-wallpaper-splitter/')}): Align one continuous wallpaper across a horizontal main screen and vertical 9:16 side monitor`,
    `- [Mac Dual-Monitor Wallpaper Splitter](${abs('/tools/mac-dual-monitor-wallpaper-splitter/')}): Work around missing macOS Span mode for MacBook Liquid Retina + external 4K/1440p displays`,
    `- [Triple-Monitor Wallpaper Splitter](${abs('/tools/triple-monitor-splitter/')}): Slice 5760x1080, 7680x1440, or PLP vertical-wing setups with dual bezel gaps and 3-file ZIP export`,
    `- [Stacked Monitor Wallpaper Splitter](${abs('/tools/stacked-monitor-wallpaper-splitter/')}): Split crisp top-and-bottom wallpapers for stacked displays or laptop-under-monitor desks`,
    `- [Screen Resolution & Wallpaper Size Finder](${abs('/tools/screen-resolution/')}): Instantly detect physical resolution, Retina/Windows DPR scaling, aspect ratio, and ideal wallpaper size`,
    `- [Wallpaper Maker](${abs('/create/')}): Free private in-browser tool to add text or crop photos for any screen size`,
    `- [Calendar Wallpaper Maker](${abs('/calendar/')}): Create minimal monthly calendar wallpapers sized for desktop or phone, pre-loading any catalog wallpaper via \`?bg=<slug>\` or using your own photo locally`,
    `- [2027 Vision Board Wallpaper Maker](${abs('/tools/vision-board-2027/')}): Build a private 4, 6, or 9-tile 2027 vision board wallpaper for iPhone, Android, iPad, or 4K desktop locally in your browser`,
    `- [AMOLED True Black % Checker & Pure Black Converter](${abs('/tools/amoled-black-checker/')}): Measure exact #000000 true-black pixel percentage and convert near-black shadows into pure OLED black PNG locally in your browser`,
    `- [Matching Desktop & Phone Sets](${abs('/matching/')}): Coordinated desktop and mobile pairs from the same visual theme`,
    `- [Curated Collections](${abs('/collections/')}): Hand-picked mood sets including OLED Gaming 4K, Cozy Aesthetic, Dual-Monitor Panoramas, and Calm Minimal`,
    `- [Wallpaper Guides](${abs('/guides/')}): Practical technical guides on screen resolutions, OLED care, scaling, and device setup`,
    '',
    '## Flagship Device Hubs',
    '',
    ...STATIC_DEVICE_SUMMARIES.map((d) => `- [${d.name} Wallpapers](${abs(`/devices/${d.slug}/`)}): ${d.resolutionBadge} — ${d.summary}`),
    ...builtDeviceHubs.map(({ hub, items }) => `- [${hub.name} Wallpapers](${abs(`/devices/${hub.slug}/`)}): ${hub.resolutionBadge} (${items.length} wallpapers)`),
    '',
    '## Themes (/tag/)',
    '',
    ...getLiveThemes(browse).map(({ theme, items }) => `- [${theme.h1}](${abs(`/tag/${theme.slug}/`)}): ${items.length} wallpapers`),
    '',
    '## 4K Desktop Hubs (/4k/)',
    '',
    ...built4kHubs.map(({ hub, items }) => `- [${hub.h1}](${abs(`/4k/${hub.slug}/`)}): ${items.length} true 4K wallpapers`),
    '',
    '## Phone Lock Screen Hubs (/phone/)',
    '',
    ...builtPhoneHubs.map(({ hub, items }) => `- [${hub.h1}](${abs(`/phone/${hub.slug}/`)}): ${items.length} vertical QHD+ wallpapers`),
    '',
    '## Technical Guides',
    '',
    ...guideLines,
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
