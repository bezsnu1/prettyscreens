import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../site.config.mjs';
import { getWallpapers, isMotivation } from '../lib/utils';
import { isAmoledWallpaper, isTrue4kWallpaper } from '../lib/wallpaper-predicates.mjs';
import { getBuilt4kHubs, getBuiltDeviceHubs, getBuiltPhoneHubs, STATIC_DEVICE_SUMMARIES } from '../lib/seo-hubs';
import { sortGuides } from '../lib/guides';
import { liveCollections, filterCollectionWallpapers } from '../lib/collections';
import { getLiveThemes } from '../lib/theme-pages';
import { SPLITTER_SETUPS, TOOL_GROUPS } from '../lib/tool-list';

export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL(SITE.url);
  const abs = (p: string) => new URL(p, base).href;
  const totalToolsCount =
    TOOL_GROUPS.reduce((sum, group) => sum + group.tools.length, 0) + SPLITTER_SETUPS.length;

  const [all, rawGuides] = await Promise.all([getWallpapers(), getCollection('guides')]);
  const quotes = all.filter(isMotivation);
  const browse = all.filter((w) => !isMotivation(w));
  const count4k = browse.filter((w) => isTrue4kWallpaper(w)).length;
  const countDesktop = browse.filter((w) => w.data.orientation === 'landscape').length;
  const countPhone = browse.filter((w) => w.data.orientation === 'portrait').length;
  const countUltrawide = browse.filter((w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 2.0).length;
  const countDual32x9 = browse.filter((w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 2.85 && w.data.width / w.data.height < 4.4).length;
  const countTriple48x9 = browse.filter((w) => w.data.orientation === 'landscape' && w.data.width / w.data.height >= 4.4).length;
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
    `> ${SITE.name} is an independent curated gallery of sharp 4K desktop, pure-black AMOLED, 32:9 dual-monitor, and 48:9 triple-monitor wallpapers (checked at 100% zoom), plus a free 100% local suite of ${totalToolsCount} interactive in-browser tools (Custom Multi-Monitor Bezel Cropper, Desk RGB & OS Theme Matcher, Monitor PPI & Day/Night Finder, Print & Poster DPI Checker, Multi-Monitor Splitter for 32:9 & 48:9 with 2D Arrange Screens, Lock Screen Wallpaper Previewer, Depth-Effect Crop Checker, Desktop Icon Organizer, Wallpaper Color Palette, AMOLED Black Checker, 2027 Vision Board Maker, Calendar Maker, Screen Size Finder, and Wallpaper Maker) with zero uploads, zero watermarks, and zero sign-up.`,
    '',
    '## Catalog Snapshot',
    '',
    `- Active general wallpapers: ${browse.length} (all free for personal use, watermark-free)`,
    `- Motivational quote wallpapers (/motivation/): ${quotes.length} (kept isolated from general browse hubs)`,
    `- True 4K UHD (3840x2160+): ${count4k}`,
    `- AMOLED & OLED dark: ${countAmoled}`,
    `- Desktop (landscape): ${countDesktop}`,
    `- Phone (portrait QHD / iPhone / Android): ${countPhone}`,
    `- Panoramas (21:9, 32:9 & 48:9): ${countUltrawide} (including ${countDual32x9} dual-monitor 32:9 and ${countTriple48x9} native 48:9 triple-monitor panoramas)`,
    `- Setup & technical guides (/guides/): ${orderedGuides.length}`,
    `- Latest catalog update: ${updated}`,
    '',
    '## Main Hubs',
    '',
    `- [Wallpapers by Device](${abs('/devices/')}): Dedicated hubs for iPhone Pro Max, Galaxy Ultra, Pixel, MacBook Pro/Air, iPad Pro, 34" Ultrawide, Dual 32:9, Triple 48:9, and 4K TV`,
    `- [4K UHD Wallpapers (3840x2160)](${abs('/4k/')}): Verified 3840x2160+ widescreen backgrounds checked at 100% zoom`,
    `- [Desktop Wallpapers](${abs('/desktop/')}): Widescreen 4K, 2K QHD, and Full HD wallpapers for Windows, macOS, and Linux`,
    `- [Phone Wallpapers](${abs('/phone/')}): Vertical QHD and Full HD lock-screen and home-screen backgrounds for iPhone and Android`,
    `- [Foldable Phone Wallpapers](${abs('/foldable/')}): 4K inner-display and QHD+ cover-screen wallpapers for Galaxy Z Fold, Z Flip, and Pixel Fold`,
    `- [AMOLED & OLED Dark Wallpapers](${abs('/amoled/')}): Dark and true-black scenes built for OLED displays`,
    `- [Ultrawide, Dual & Triple-Monitor Wallpapers](${abs('/ultrawide/')}): Continuous 21:9 (3440x1440), 32:9 (5120x1440 / 3840x1080), and 48:9 (5760x1080 / 7680x1440 / 11520x2160) panoramas`,
    `- [Free Wallpaper Tools](${abs('/tools/')}): Complete private, zero-upload suite of ${totalToolsCount} interactive browser tools (Custom Bezel Cropper, Desk RGB & OS Theme Matcher, Monitor PPI Finder, Print DPI Checker, Multi-Monitor Splitter for 32:9 & 48:9, Lock Screen Previewer, Depth-Effect Crop Checker, Desktop Icon Organizer, Wallpaper Color Palette, AMOLED Black Checker, 2027 Vision Board Maker, Calendar Maker, Screen Size Finder, and Wallpaper Maker) with zero watermarks`,
    `- [Custom Multi-Monitor Studio & Bezel Cropper](${abs('/tools/multi-monitor-cropper/')}): Crop any gallery wallpaper or local photo to mixed horizontal, vertical, phone + desktop, ultrawide 21:9/32:9, or triple-screen 48:9 setups with live bezel trim and UI guides (supports \`?bg=<slug>\`)`,
    `- [Wallpaper-to-Desk RGB & OS Theme Matcher](${abs('/tools/desk-rgb-theme-matcher/')}): Extract 5 dominant HEX colors and a WCAG-tuned Windows 11/macOS accent, copy Govee, Philips Hue xy, WLED JSON, Razer Chroma, CSS, and VS Code theme codes, and pair a matching phone wallpaper locally in the browser (supports \`?bg=<slug>\`)`,
    `- [Monitor PPI & Ideal Wallpaper Resolution Finder](${abs('/tools/monitor-resolution-finder/')}): Pick any monitor or phone diagonal and resolution to calculate exact PPI, Retina viewing distance, blur-free HiDPI wallpaper size, and matched Day/Night OLED wallpaper pairs`,
    `- [Print & Poster DPI Checker](${abs('/tools/print-dpi-checker/')}): Check maximum sharp print dimensions at 300 DPI or 150 DPI for any 4K, 8K, or local wallpaper with live A4, A3, A2, and 24x36-inch poster crop previews (supports \`?bg=<slug>\`)`,
    `- [Dual-Monitor Wallpaper Splitter](${abs('/tools/dual-monitor-splitter/')}): Split 32:9 panoramas or custom photos across 2–3 identical or mixed monitors using 2D interactive Arrange Screens drag-and-drop (like Windows/macOS Display Settings), physical diagonal-inch PPI scaling, bezel gap compensation, and zero-upload local ZIP export`,
    `- [Triple-Monitor Wallpaper Splitter](${abs('/tools/triple-monitor-splitter/')}): Slice 5760x1080, 7680x1440, 11520x2160 (Triple 4K / 48:9), or PLP vertical-wing setups with dual bezel gaps and 3-file ZIP export`,
    `- [Vertical + Horizontal Wallpaper Splitter](${abs('/tools/vertical-horizontal-wallpaper-splitter/')}): Align one continuous wallpaper across a horizontal main screen and vertical 9:16 side monitor`,
    `- [Mac Dual-Monitor Wallpaper Splitter](${abs('/tools/mac-dual-monitor-wallpaper-splitter/')}): Work around missing macOS Span mode for MacBook Liquid Retina + external 4K/1440p displays`,
    `- [Stacked Monitor Wallpaper Splitter](${abs('/tools/stacked-monitor-wallpaper-splitter/')}): Split crisp top-and-bottom wallpapers for stacked displays or laptop-under-monitor desks`,
    `- [iPhone & Android Lock Screen Wallpaper Previewer](${abs('/tools/lock-screen-preview/')}): Preview any photo behind the iPhone Dynamic Island or Android lock clock, check clock contrast, add a subtle Top Clock Dimmer, generate a blurred Home Screen companion, and export native PNGs or a 2-file ZIP locally (supports \`?bg=<slug>\`)`,
    `- [Phone Lock Screen Depth-Effect Crop Checker](${abs('/tools/depth-effect-crop-checker/')}): Frame mountain peaks, buildings, or portraits into the 30%–36% iOS Depth Effect and Spatial 3D clock overlap band and export exact 1320x2868 Pro Max or QHD+ PNGs locally`,
    `- [Wallpaper Color Palette & RGB Desk Light Matcher](${abs('/tools/wallpaper-color-palette/')}): Extract 5 dominant HEX, RGB, and HSL colors from any wallpaper in the browser to match Govee, Philips Hue, Nanoleaf, and Windows 11 accents, export a 1200x630 Palette Card PNG, and jump to matching color hubs (supports \`?bg=<slug>\`)`,
    `- [Desktop Icon Organizer Wallpaper Maker](${abs('/tools/desktop-icon-organizer/')}): Generate a 4-zone labeled desktop organizer wallpaper (Inbox, Projects, To-Do) with Windows taskbar and macOS Dock clearance, Minimal Dark, OLED Black, Warm Beige, and Sage themes, and lossless 4K, QHD, or MacBook Retina PNG export`,
    `- [Screen Resolution & Wallpaper Size Finder](${abs('/tools/screen-resolution/')}): Instantly detect physical resolution, Retina/Windows DPR scaling, aspect ratio, and ideal wallpaper size`,
    `- [Wallpaper Maker](${abs('/create/')}): Free private in-browser tool to add text or crop photos for any screen size`,
    `- [Quote Wallpaper Editor](${abs('/motivation/create/')}): Write custom quotes or reminders on a calm background sized for phone lock screens or desktop`,
    `- [Calendar Wallpaper Maker](${abs('/calendar/')}): Create minimal monthly 2026 and 2027 calendar wallpapers sized for desktop or phone, pre-loading any catalog wallpaper via \`?bg=<slug>\` or using your own photo locally`,
    `- [2027 Vision Board Wallpaper Maker](${abs('/tools/vision-board-2027/')}): Build a private 4, 6, or 9-tile 2027 vision board wallpaper for iPhone, Android, or 4K desktop locally in your browser`,
    `- [AMOLED True Black % Checker & Pure Black Converter](${abs('/tools/amoled-black-checker/')}): Measure exact #000000 true-black pixel percentage and convert near-black shadows into pure OLED black PNG locally in your browser`,
    `- [Matching Desktop & Phone Sets](${abs('/matching/')}): Coordinated desktop and mobile pairs from the same visual theme`,
    ...(SITE.packsEnabled
      ? [`- [Complete Multi-Device Setup Packs](${abs('/packs/')}): Cohesive 4K Desktop + Dual 32:9 / Triple 48:9 + Phone Lock Screen setups with copyable Desk LED HEX palettes`]
      : []),
    `- [Curated Collections](${abs('/collections/')}): Hand-picked mood sets including OLED Gaming 4K, Cozy Aesthetic, Dual-Monitor Panoramas, and Calm Minimal`,
    `- [Wallpaper Guides](${abs('/guides/')}): Practical technical guides (${orderedGuides.length} total) on screen resolutions, OLED care, scaling, and device setup`,
    '',
    '## Wallpaper collections by topic',
    '',
    ...liveCollections(browse).map(c => {
      const count = filterCollectionWallpapers(c, browse).length;
      return count ? '- [' + c.title + '](' + abs('/collections/' + c.slug + '/') + '): ' + count + ' wallpapers. ' + c.tagline : '';
    }).filter(Boolean),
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
