#!/usr/bin/env node
// Deterministic 12-Month Drip-Feed & Seasonal Drop Editorial Calendar Generator for PrettyScreens.com
// Maps all 5,000 blueprints (bestseller_blueprints.json), all 250 Multi-Device Setup Packs
// (pack_catalog_ready.json), 500 Pinterest pins, and all SEO guides (src/content/guides/*.md)
// into a cohesive 12-month (48-week) publishing & monetization calendar without winter/snow bloat.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

export const DEFAULT_BLUEPRINTS_PATH = path.join(__dirname, 'bestseller_blueprints.json');
export const DEFAULT_CATALOG_PATH = path.join(__dirname, 'pack_catalog_ready.json');
export const DEFAULT_GUIDES_DIR = path.join(REPO_ROOT, 'src/content/guides');
export const DEFAULT_OUTPUT_PATH = path.join(__dirname, 'editorial_calendar_12m.json');

export const FORMAT_ORDER = ['phone_9x16', 'desktop_16x9', 'ultrawide_21x9', 'dual_32x9', 'triple_48x9'];

export const MONTH_DEFINITIONS = [
  {
    month_number: 1,
    month_id: '2027-01',
    month_name: 'January 2027',
    season_window: 'Q1 · New Year Desk Reset & CES OLED Monitors',
    theme_title: 'New Year Minimalist Desk Reset & Dev IDE Focus',
    search_intent_drivers: [
      'CES new 4K OLED & 5K2K ultrawide monitor announcements',
      'New Year desk makeover, coding setup, and clean productivity searches',
      'Minimalist low-glare developer palettes (Nord, Poimandres, Vesper, Flexoki, Cyberdream)',
    ],
    anti_winter_policy:
      'Zero added snowy cabins (existing catalog already holds 35.3% winter items); channel January demand into clean studio minimalism, dark coding palettes, and crisp architectural calm.',
    pack_quota: 21,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 37 },
    preferred_categories: ['minimal', 'dark', 'architecture'],
    preferred_colors: ['gray', 'blue', 'black', 'white'],
    preferred_clusters: ['dev-desk-palettes', 'oled-4k-desktop', 'quiet-luxury-desk-minimal', 'topographic-bauhaus-minimal'],
    amoled_bonus: 2,
    amoled_cap: 135,
    depth_bonus: 1,
    featured_tools: ['/tools/wallpaper-color-palette/', '/tools/desktop-icon-organizer/', '/tools/screen-resolution/'],
    featured_rss_feeds: ['/pinterest-minimal.xml', '/pinterest-matching.xml'],
    guide_keywords: ['coding', 'focus', 'productivity', 'minimalist', 'desktop-icons', 'virtual-desktop', 'windows-11', 'linux', 'macos'],
    promo_campaign: 'New Year Setup Launch (`SETUP20` -20% on Wave 1 single packs + 3-Pack Mix $15)',
  },
  {
    month_number: 2,
    month_id: '2027-02',
    month_name: 'February 2027',
    season_window: 'Q1 · Galaxy S27 Ultra AMOLED & True-Black Battery Wave',
    theme_title: 'True-Black #000000 AMOLED & Crimson/Rose OLED Precision',
    search_intent_drivers: [
      'Samsung Galaxy S27 Ultra & flagship Android LTPO OLED launch wave',
      'Peak r/Amoledbackgrounds battery & pixel-off #000000 searches',
      'Valentine burgundy, rose-gold, velvet crimson & nocturnal botanical aesthetics',
    ],
    anti_winter_policy:
      'Zero icy snow landscapes; lean into deep `#000000` OLED obsidian, smoked ruby/rose fluted glass, and nocturnal chiaroscuro botanicals.',
    pack_quota: 21,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 38 },
    preferred_categories: ['dark', 'abstract', 'nature'],
    preferred_colors: ['black', 'red', 'pink', 'purple'],
    preferred_clusters: ['amoled-true-black', 'amoled-fluted-glass', 'oled-ultrawide-21x9'],
    amoled_bonus: 5,
    amoled_cap: 210,
    depth_bonus: 2,
    featured_tools: ['/tools/amoled-black-checker/', '/tools/lock-screen-preview/', '/tools/wallpaper-color-palette/'],
    featured_rss_feeds: ['/pinterest-amoled.xml', '/pinterest-phone.xml'],
    guide_keywords: ['amoled', 'oled', 'battery', 'samsung', 'android', 'always-on', 'burn-in', 'oneplus', 'xiaomi'],
    promo_campaign: 'OLED True-Black Spotlight (Free `/tools/amoled-black-checker/` funnel -> AMOLED Setup Packs)',
  },
  {
    month_number: 3,
    month_id: '2027-03',
    month_name: 'March 2027',
    season_window: 'Q1 · Spring Renewal, Botanical Green & Kyoto Dawn',
    theme_title: 'Spring Botanical Calm, Sage Green & Kyoto Rainy Courtyards',
    search_intent_drivers: [
      'Pinterest spring aesthetic refresh (sage green, matcha, pressed botanicals, pastel dawn)',
      'Kyoto spring travel, Shoji bamboo light & Shin-Hanga woodblock interest',
      'Balancing the catalog away from winter tones toward fresh evergreen greens and warm neutrals',
    ],
    anti_winter_policy:
      'Complete seasonal pivot to spring moss, eucalyptus sage, celadon ceramics, and pressed herbarium vellum.',
    pack_quota: 21,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 37 },
    preferred_categories: ['nature', 'minimal', 'architecture'],
    preferred_colors: ['green', 'pink', 'white'],
    preferred_clusters: ['japanese-kyoto-zen', 'quiet-luxury-botanical', 'evergreen-non-winter-nature', 'painterly-gouache-lofi'],
    amoled_bonus: 0,
    amoled_cap: 80,
    depth_bonus: 3,
    featured_tools: ['/tools/lock-screen-preview/', '/tools/wallpaper-color-palette/', '/tools/depth-effect-crop-checker/'],
    featured_rss_feeds: ['/pinterest-nature.xml', '/pinterest-quiet-luxury.xml'],
    guide_keywords: ['seasonal', 'light-and-dark', 'material-you', 'accent-color', 'rotate', 'photo-shuffle', 'google-pixel'],
    promo_campaign: 'Spring Refresh 3-Pack Mix ($15: 1 Sage Botanical + 1 Quiet Luxury + 1 Kyoto Pack)',
  },
  {
    month_number: 4,
    month_id: '2027-04',
    month_name: 'April 2027',
    season_window: 'Q2 · Quiet Luxury Architecture, Bauhaus & Retro-Analog Craft',
    theme_title: 'Quiet Luxury Travertine, Swiss Bauhaus & Tactile Analog Craft',
    search_intent_drivers: [
      'Spring workspace & Mac desk refreshes (r/macsetups white oak, travertine, brushed aluminum)',
      'High-CTR Pinterest boards for Quiet Luxury interiors, Bauhaus reliefs & topographic maps',
      'Tactile retro-industrial hardware aesthetics (Braun, hi-fi dials, cutting mats)',
    ],
    anti_winter_policy:
      'Warm daylight limestone, pale linen, honed travertine, and Swiss architectural geometry.',
    pack_quota: 20,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 38 },
    preferred_categories: ['architecture', 'minimal', 'abstract'],
    preferred_colors: ['white', 'gray', 'orange'],
    preferred_clusters: ['quiet-luxury-desk-minimal', 'topographic-swiss-bauhaus', 'topographic-bauhaus-minimal', 'retro-analog-tech', 'retro-analog-industrial'],
    amoled_bonus: 0,
    amoled_cap: 80,
    depth_bonus: 1,
    featured_tools: ['/tools/desktop-icon-organizer/', '/tools/wallpaper-color-palette/', '/tools/screen-resolution/'],
    featured_rss_feeds: ['/pinterest-quiet-luxury.xml', '/pinterest-minimal.xml'],
    guide_keywords: ['mac', 'dock', 'notch', '5k-6k', 'dpi', 'scaling', 'sharp', 'spot-true-4k', 'file-formats'],
    promo_campaign: 'Studio Craft & Bauhaus Feature (Apple/Mac Desk Matching Bundle Campaign)',
  },
  {
    month_number: 5,
    month_id: '2027-05',
    month_name: 'May 2027',
    season_window: 'Q2 · Ultrawide 21:9, Triple 48:9 Cockpit & Hard Sci-Fi Wave',
    theme_title: 'Ultrawide 21:9 QD-OLED, Sim-Racing & Orbital Hard Sci-Fi',
    search_intent_drivers: [
      'Computex monitor launches (34"–39" 21:9 QD-OLED & 48:9 triple sim-racing rigs)',
      'Motorsport spring Grand Prix season (Monaco/Spa/Suzuka unbranded circuit vistas)',
      'Deep-space orbital architecture & bezel-safe 7680x1440 triple-monitor demand',
    ],
    anti_winter_policy:
      'Zero winter overlap; focus on wet-asphalt night motorsport, orbital horizons, and high-contrast QD-OLED 21:9 / 48:9 vistas.',
    pack_quota: 21,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 105, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 37 },
    preferred_categories: ['space', 'cars', 'dark'],
    preferred_colors: ['blue', 'black', 'red', 'gray'],
    preferred_clusters: ['triple-monitor-48x9', 'oled-ultrawide-21x9', 'automotive-jdm-motorsport', 'cyber-noir-scifi', 'cyberpunk-scifi-noir'],
    amoled_bonus: 3,
    amoled_cap: 135,
    depth_bonus: 0,
    featured_tools: ['/tools/triple-monitor-splitter/', '/tools/dual-monitor-splitter/', '/tools/screen-resolution/'],
    featured_rss_feeds: ['/pinterest-dual-ultrawide.xml', '/pinterest-cars.xml'],
    guide_keywords: ['ultrawide', '3440x1440', 'triple-monitor', 'dual-vs-triple', 'gaming', 'steam-deck', 'xbox', 'carplay', 'hdr'],
    promo_campaign: 'Battlestation & Cockpit Drop (50-Pack Flagship Collection $69 push on r/WidescreenWallpaper)',
  },
  {
    month_number: 6,
    month_id: '2027-06',
    month_name: 'June 2027',
    season_window: 'Q2 · WWDC iOS 27 Liquid Glass & Spatial Depth Effect Surge',
    theme_title: 'WWDC Liquid Glass, Dichroic Refraction & Spatial Depth Effect',
    search_intent_drivers: [
      'Apple WWDC keynote & developer beta spike for iOS Liquid Glass lock screens',
      'Massive search volume for translucent fluted/frosted glass & 30%–36% Depth Effect crops',
      'High Pinterest saves for lavender, cobalt, glacier jade & rose optical refraction',
    ],
    anti_winter_policy:
      'Pure optical glass, crystal refraction, and clear summer-sky Depth Effect silhouettes.',
    pack_quota: 21,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 38 },
    preferred_categories: ['abstract', 'minimal', 'nature'],
    preferred_colors: ['purple', 'blue', 'pink', 'green'],
    preferred_clusters: ['ios26-liquid-glass', 'depth-effect-spatial', 'amoled-fluted-glass'],
    amoled_bonus: 1,
    amoled_cap: 80,
    depth_bonus: 5,
    featured_tools: ['/tools/depth-effect-crop-checker/', '/tools/lock-screen-preview/', '/tools/wallpaper-color-palette/'],
    featured_rss_feeds: ['/pinterest-phone.xml', '/pinterest-matching.xml'],
    guide_keywords: ['liquid-glass', 'depth-effect', 'dynamic-island', 'standby', 'lock-vs-home', 'widget', 'iphone', 'ipad'],
    promo_campaign: 'WWDC Lock Screen Wave (Lead magnet `/tools/depth-effect-crop-checker/` -> Liquid Glass Packs)',
  },
  {
    month_number: 7,
    month_id: '2027-07',
    month_name: 'July 2027',
    season_window: 'Q3 · Mediterranean Summer, Terracotta & Editorial Sports',
    theme_title: 'Mediterranean Sun, Coastal Cliffs, Gouache & Minimal Sports',
    search_intent_drivers: [
      'Peak summer searches for sunlit coastal vistas, Mediterranean plaster & desert dusk',
      'Summer grand-slam tennis, cycling, rowing & architectural sports aesthetics',
      'Directly remedies catalog historical gap (only 14 active summer wallpapers in baseline)',
    ],
    anti_winter_policy:
      '100% warm-season daylight & coastal dusk: Oaxaca terracotta, Amalfi citrus gouache, chalk headlands, clay courts, and azure surf.',
    pack_quota: 21,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 37 },
    preferred_categories: ['nature', 'sports', 'architecture'],
    preferred_colors: ['orange', 'red', 'blue', 'pink'],
    preferred_clusters: ['evergreen-non-winter-nature', 'architectural-sports-minimal', 'editorial-sports', 'painterly-gouache-lofi', 'wildlife-marine-minimal'],
    amoled_bonus: 0,
    amoled_cap: 80,
    depth_bonus: 3,
    featured_tools: ['/tools/lock-screen-preview/', '/tools/screen-resolution/', '/tools/wallpaper-color-palette/'],
    featured_rss_feeds: ['/pinterest-nature.xml', '/pinterest-quiet-luxury.xml'],
    guide_keywords: ['photo-to-wallpaper', 'zoomed', 'blurry', 'save-wallpaper', 'aspect-ratios', 'screen-resolutions', 'add-text', 'usage-rights'],
    promo_campaign: 'Mid-Year Summer Palette Refresh (3-Pack Coastal & Sports Bundle $15)',
  },
  {
    month_number: 8,
    month_id: '2027-08',
    month_name: 'August 2027',
    season_window: 'Q3 · Back-to-School & Multi-Monitor Productivity Setup Surge',
    theme_title: 'Back-to-School Dual 32:9, Vertical+Horizontal & Eye-Comfort Coding',
    search_intent_drivers: [
      'August student laptop + dual 27" monitor buying wave',
      'High-intent tutorials: matching phone+desktop, dual vertical+horizontal, eye-strain dark palettes',
      'Clean IDE themes (Catppuccin, Everforest, Gruvbox, Tokyo Night, Solarized, One Dark, Modus)',
    ],
    anti_winter_policy:
      'Clean matte productivity palettes tuned for 8–10h coding/study sessions without glare.',
    pack_quota: 21,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 38 },
    preferred_categories: ['minimal', 'architecture', 'nature'],
    preferred_colors: ['green', 'blue', 'gray', 'white'],
    preferred_clusters: ['dev-desk-palettes', 'dual-monitor-bezel-safe', 'quiet-luxury-desk-minimal', 'topographic-bauhaus-minimal'],
    amoled_bonus: 1,
    amoled_cap: 80,
    depth_bonus: 1,
    featured_tools: ['/tools/dual-monitor-splitter/', '/tools/vertical-horizontal-wallpaper-splitter/', '/tools/mac-dual-monitor-wallpaper-splitter/'],
    featured_rss_feeds: ['/pinterest-dual-ultrawide.xml', '/pinterest-minimal.xml'],
    guide_keywords: ['dual-monitor', 'vertical', 'matching-phone', 'eye-strain', 'eye-comfort', 'chromebook', 'powerpoint', 'video-call', 'remote-desktop'],
    promo_campaign: 'Back-to-School Desk Bundle (`SETUP20` on 4-Format Desk Packs $5 launch)',
  },
  {
    month_number: 9,
    month_id: '2027-09',
    month_name: 'September 2027',
    season_window: 'Q3 · iPhone 18 Pro Launch & Lock Screen Mega-Drop',
    theme_title: 'iPhone Pro Launch: Depth Effect, Titanium Craft & OLED Lock Screens',
    search_intent_drivers: [
      'Annual #1 mobile wallpaper search spike around iPhone Pro hardware unboxing week',
      'Peak queries for iPhone Pro Max resolution, Depth Effect peaks & true-black Dynamic Island hiding',
      'Titanium/bronze/obsidian hardware-matched palettes for new flagship phone finishes',
    ],
    anti_winter_policy:
      'Crisp autumn-transition granite peaks, brushed titanium hardware macros, and pure `#000000` Dynamic Island stealth backdrops.',
    pack_quota: 21,
    flagship_quota: 5,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 37 },
    preferred_categories: ['dark', 'abstract', 'nature'],
    preferred_colors: ['black', 'orange', 'purple', 'gray'],
    preferred_clusters: ['depth-effect-spatial', 'ios26-liquid-glass', 'amoled-true-black', 'retro-analog-tech'],
    amoled_bonus: 3,
    amoled_cap: 135,
    depth_bonus: 5,
    featured_tools: ['/tools/depth-effect-crop-checker/', '/tools/lock-screen-preview/', '/tools/amoled-black-checker/'],
    featured_rss_feeds: ['/pinterest-phone.xml', '/pinterest-amoled.xml'],
    guide_keywords: ['iphone-16-17', 'pro-max', 'focus-lock', 'iphone-android', 'foldable', 'live-vs-static', 'smartwatch', 'wont-change'],
    promo_campaign: 'iPhone Launch Week Mega-Push (5 Flagship + Mobile OLED Packs + 42 Dedicated Lock Screen Pins)',
  },
  {
    month_number: 10,
    month_id: '2027-10',
    month_name: 'October 2027',
    season_window: 'Q4 · Dark Academia, Autumn Foliage, Pixel Art & Atmospheric Noir',
    theme_title: 'Dark Academia, Autumn Kyoto Foliage, Gouache & Cyber-Noir',
    search_intent_drivers: [
      'Peak annual Pinterest search spike for Dark Academia, cozy rainy libraries & amber autumn ridges',
      'Halloween-adjacent atmospheric gothic architecture & moody fog (refined, zero tacky AI slop)',
      'Pixel art rainy lo-fi scenes & Shin-Hanga vermilion autumn woodblocks',
    ],
    anti_winter_policy:
      'Rich autumn copper, vermilion maple, espresso walnut, and rainy twilight — zero early winter snow.',
    pack_quota: 20,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 38 },
    preferred_categories: ['architecture', 'nature', 'dark'],
    preferred_colors: ['orange', 'red', 'purple', 'green'],
    preferred_clusters: ['cozy-dark-academia', 'cozy-academia-painterly', 'dark-fantasy-gothic', 'pixel-art-clean', 'japanese-kyoto-zen', 'cyber-noir-scifi'],
    amoled_bonus: 1,
    amoled_cap: 80,
    depth_bonus: 2,
    featured_tools: ['/tools/wallpaper-color-palette/', '/tools/lock-screen-preview/', '/tools/dual-monitor-splitter/'],
    featured_rss_feeds: ['/pinterest-monochrome-ink.xml', '/pinterest-nature.xml'],
    guide_keywords: ['washed-out', 'banding', 'webp-vs-avif', 'photo-video', 'browser-new-tab', 'find-current', 'windows-10', 'windows-lock'],
    promo_campaign: 'Cozy Autumn & Dark Academia Collection (3-Pack Warm/Noir Bundle $15)',
  },
  {
    month_number: 11,
    month_id: '2027-11',
    month_name: 'November 2027',
    season_window: 'Q4 · Black Friday / Cyber Monday 49" G9 & 48:9 Battlestation Peak',
    theme_title: 'Black Friday 49" Super-Ultrawide 32:9, Triple 48:9 & 4K OLED Upgrade',
    search_intent_drivers: [
      'Highest monitor upgrade volume of the year (49" Odyssey G9 5120x1440, 32" 4K OLED, triple 27" QHD)',
      'Peak digital-bundle conversion week (Black Friday / Cyber Monday anchor vault sale)',
      'High-CPM Q4 hardware affiliate window across 100+ SEO guides (`RecommendedGear`)',
    ],
    anti_winter_policy:
      'Hardware-first positioning: bezel-safe 32:9 & 48:9 rigs, high-contrast OLED gaming/automotive/space panoramas, and zero generic holiday clutter.',
    pack_quota: 21,
    flagship_quota: 5,
    format_quotas: { phone_9x16: 125, desktop_16x9: 105, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 37 },
    preferred_categories: ['space', 'cars', 'dark', 'minimal'],
    preferred_colors: ['black', 'blue', 'orange', 'red'],
    preferred_clusters: ['triple-monitor-48x9', 'dual-monitor-bezel-safe', 'oled-4k-desktop', 'automotive-jdm-motorsport', 'oled-ultrawide-21x9'],
    amoled_bonus: 4,
    amoled_cap: 210,
    depth_bonus: 0,
    featured_tools: ['/tools/dual-monitor-splitter/', '/tools/triple-monitor-splitter/', '/tools/amoled-black-checker/'],
    featured_rss_feeds: ['/pinterest-dual-ultrawide.xml', '/pinterest-gaming.xml'],
    guide_keywords: ['5120x1440', 'odyssey-g9', '1440p', 'best-4k-monitor', '4k-tv', 'smart-tv', 'compression', 'windows-taskbar', 'windows-spotlight'],
    promo_campaign: 'Black Friday / Cyber Monday Vault Event (250-Pack Studio Vault $149 + 50-Pack Flagship $69 + Amazon Affiliate push)',
  },
  {
    month_number: 12,
    month_id: '2027-12',
    month_name: 'December 2027',
    season_window: 'Q4 · Year-End Collector OLED Sanctuary & Deep Space Vault',
    theme_title: 'Deep Space Astronomy, Obsidian Gold Kintsugi & Calm Dark-Room OLED',
    search_intent_drivers: [
      'Holiday gifted phones, MacBooks, OLED TVs & monitors unboxed Dec 24–31',
      'Strong year-end demand for refined gold-on-obsidian, vinyl/jazz warmth & deep-space astronomy',
      'Evergreen collector vault gifting without bloating the already-full winter snow inventory',
    ],
    anti_winter_policy:
      'Deliberately skips snow/Christmas clichés (existing `/winter/` & `/christmas/` hubs are already saturated); delivers timeless obsidian-gold kintsugi, orbital astronomy, and warm nocturnal sanctuary aesthetics.',
    pack_quota: 21,
    flagship_quota: 4,
    format_quotas: { phone_9x16: 125, desktop_16x9: 104, ultrawide_21x9: 75, dual_32x9: 75, triple_48x9: 38 },
    preferred_categories: ['space', 'dark', 'abstract', 'architecture'],
    preferred_colors: ['black', 'orange', 'purple', 'blue'],
    preferred_clusters: ['amoled-true-black', 'amoled-fluted-glass', 'wildlife-marine-minimal', 'dev-desk-palettes'],
    amoled_bonus: 4,
    amoled_cap: 210,
    depth_bonus: 2,
    featured_tools: ['/tools/amoled-black-checker/', '/tools/lock-screen-preview/', '/tools/triple-monitor-splitter/'],
    featured_rss_feeds: ['/pinterest-space.xml', '/pinterest-amoled.xml'],
    guide_keywords: ['screensaver', 'old-tablet', 'samsung-dex', 'android-tablet', 'android-wallpaper-scrolling', 'display-scaling', 'macos-dual'],
    promo_campaign: 'Holiday Unboxing & Collector Archive Push (Giftable 250-Pack Studio Vault $149 + Free Unboxing Setup Tools)',
  },
];

function scorePackForMonth(pack, month) {
  let score = 0;
  if (month.preferred_categories.includes(pack.category)) score += 6;
  if (month.preferred_colors.includes(pack.target_color_family)) score += 4;
  if (pack.is_amoled) score += month.amoled_bonus * 1.6;
  if (pack.ios_depth_effect_ready) score += month.depth_bonus * 1.4;
  if (pack.formats.includes('triple_48x9') && (month.month_number === 5 || month.month_number === 11)) score += 4;
  const text = `${pack.pack_id} ${pack.pack_name} ${pack.theme}`.toLowerCase();
  if (month.month_number === 3 && /kyoto|bamboo|herbarium|botanical|sage|spring|moss|shin-hanga|celadon/.test(text)) score += 8;
  if (month.month_number === 4 && /travertine|bauhaus|carrara|limestone|birch|shaker|braun|analog|terrazzo/.test(text)) score += 8;
  if (month.month_number === 6 && /liquid-glass|fluted|prism|refractive|glass/.test(text)) score += 8;
  if (month.month_number === 7 && /amalfi|oaxaca|lisbon|apricot|dune|terracotta|tuscan|court|tennis|coastal|headland/.test(text)) score += 8;
  if (month.month_number === 8 && /nord|gruvbox|catppuccin|everforest|solarized|one-dark|zenburn|kanagawa|desk|dual/.test(text)) score += 6;
  if (month.month_number === 10 && /academia|autumn|ginkgo|larch|heather|pixel-art|gouache|viaduct|noir|bookbindery|observatory/.test(text)) score += 8;
  if (month.month_number === 11 && /sim-racing|flight-sim|aero|wind-tunnel|bathymetry|isobars|orbital|saturn|carbon/.test(text)) score += 7;
  if (month.month_number === 12 && /kintsugi|orbital|lunar|europa|nebula|solar|astrolabe|vinyl|art-deco|gold/.test(text)) score += 7;
  // Tiny deterministic tie-breaker by SKU index
  return score;
}

function scoreBlueprintForMonth(bp, month) {
  let score = 0;
  if (month.preferred_categories.includes(bp.category)) score += 5;
  if (month.preferred_colors.includes(bp.target_color_family)) score += 4;
  if (month.preferred_clusters.includes(bp.demand_cluster)) score += 6;
  if (bp.is_amoled) score += month.amoled_bonus * 1.5;
  if (bp.ios_depth_effect_ready) score += month.depth_bonus * 1.5;
  if (bp.priority_tier === 'P0' && month.month_number <= 6) score += 0.5;
  return score;
}

function assignGuidesToMonths(guideSlugs) {
  const buckets = MONTH_DEFINITIONS.map(() => []);
  const baseQuota = Math.floor(guideSlugs.length / MONTH_DEFINITIONS.length);
  const extraSlots = guideSlugs.length % MONTH_DEFINITIONS.length;
  const targets = MONTH_DEFINITIONS.map((_, i) => baseQuota + (i < extraSlots ? 1 : 0));
  const remaining = [...guideSlugs].sort();

  // Pass 1: score each guide against all 12 months by keyword relevance
  const scored = remaining.map((slug) => {
    const scores = MONTH_DEFINITIONS.map((m) => {
      let s = 0;
      for (const kw of m.guide_keywords) {
        if (slug.includes(kw)) s += 10 + kw.length;
      }
      return s;
    });
    const best = Math.max(...scores);
    return { slug, scores, best };
  });

  // Assign highest-confidence keyword matches first, then fill remaining slots deterministically
  scored.sort((a, b) => b.best - a.best || a.slug.localeCompare(b.slug));

  for (const item of scored) {
    let bestMonthIdx = -1;
    let bestVal = -Infinity;
    for (let i = 0; i < 12; i++) {
      if (buckets[i].length >= targets[i]) continue;
      // Prefer months with highest keyword score; tie-break by fewest assigned so far then month index
      const val = item.scores[i] * 100 - buckets[i].length;
      if (val > bestVal) {
        bestVal = val;
        bestMonthIdx = i;
      }
    }
    buckets[bestMonthIdx].push(item.slug);
  }

  for (const b of buckets) b.sort();
  return buckets;
}

export function buildEditorialCalendar(blueprintsData, catalogData, guideSlugs) {
  if (!blueprintsData || !Array.isArray(blueprintsData.blueprints)) {
    throw new Error('Invalid bestseller_blueprints.json input');
  }
  if (!catalogData || !Array.isArray(catalogData.packs)) {
    throw new Error('Invalid pack_catalog_ready.json input');
  }

  const bpById = new Map(blueprintsData.blueprints.map((bp) => [bp.id, bp]));
  const totalBlueprints = blueprintsData.blueprints.length;
  const totalPacks = catalogData.packs.length;

  // Prepare mutable month buckets
  const monthPacks = MONTH_DEFINITIONS.map(() => []);
  const monthFlagshipCount = MONTH_DEFINITIONS.map(() => 0);
  const monthFormatUsed = MONTH_DEFINITIONS.map(() => ({
    phone_9x16: 0,
    desktop_16x9: 0,
    ultrawide_21x9: 0,
    dual_32x9: 0,
    triple_48x9: 0,
  }));

  // 1. Assign Flagship packs first (exact flagship_quota per month), then Commercial packs (fill remaining pack_quota)
  const flagshipPacks = catalogData.packs.filter((p) => p.pack_tier === 'flagship_5_format');
  const commercialPacks = catalogData.packs.filter((p) => p.pack_tier !== 'flagship_5_format');

  function placePackGroup(packs, isFlagship) {
    const ranked = packs.map((p) => {
      const mScores = MONTH_DEFINITIONS.map((m) => scorePackForMonth(p, m));
      const sorted = [...mScores].sort((a, b) => b - a);
      const margin = sorted[0] - (sorted[1] ?? 0);
      return { pack: p, mScores, maxScore: sorted[0], margin };
    });
    // Place strongest seasonal affinities first (highest margin, then highest maxScore, then SKU)
    ranked.sort((a, b) => b.margin - a.margin || b.maxScore - a.maxScore || a.pack.sku.localeCompare(b.pack.sku));

    for (const entry of ranked) {
      let bestM = -1;
      let bestVal = -Infinity;
      for (let i = 0; i < 12; i++) {
        const m = MONTH_DEFINITIONS[i];
        if (monthPacks[i].length >= m.pack_quota) continue;
        if (isFlagship && monthFlagshipCount[i] >= m.flagship_quota) continue;
        // Ensure format quotas can absorb this pack
        let fits = true;
        for (const fmt of entry.pack.formats) {
          if (monthFormatUsed[i][fmt] + 1 > m.format_quotas[fmt]) {
            fits = false;
            break;
          }
        }
        if (!fits) continue;
        const val = entry.mScores[i] * 100 - monthPacks[i].length;
        if (val > bestVal) {
          bestVal = val;
          bestM = i;
        }
      }
      if (bestM === -1) {
        throw new Error(`Could not assign pack ${entry.pack.sku} to any month without violating quotas`);
      }
      monthPacks[bestM].push(entry.pack);
      if (isFlagship) monthFlagshipCount[bestM]++;
      for (const fmt of entry.pack.formats) {
        monthFormatUsed[bestM][fmt]++;
      }
    }
  }

  placePackGroup(flagshipPacks, true);
  placePackGroup(commercialPacks, false);

  // Sort packs inside each month: Flagship first, then by SKU
  for (const list of monthPacks) {
    list.sort((a, b) => {
      if (a.pack_tier !== b.pack_tier) return a.pack_tier === 'flagship_5_format' ? -1 : 1;
      return a.sku.localeCompare(b.sku);
    });
  }

  // 2. Collect pack blueprints into their pack's month
  const monthPackBps = MONTH_DEFINITIONS.map((_, i) => {
    const out = [];
    for (const pack of monthPacks[i]) {
      for (const res of pack.included_resolutions) {
        const bp = bpById.get(res.blueprint_id);
        if (!bp) throw new Error(`Missing blueprint ${res.blueprint_id} from pack ${pack.sku}`);
        out.push(bp);
      }
    }
    return out;
  });

  // 3. Assign all standalone blueprints by format & seasonal affinity so every month hits exact format_quotas
  const monthStandaloneBps = MONTH_DEFINITIONS.map(() => []);
  const monthAmoledUsed = monthPackBps.map((list) => list.filter((b) => b.is_amoled).length);
  const standalonesByFmt = Object.fromEntries(FORMAT_ORDER.map((f) => [f, []]));
  for (const bp of blueprintsData.blueprints) {
    if (!bp.setup_pack_id) standalonesByFmt[bp.format].push(bp);
  }

  for (const fmt of FORMAT_ORDER) {
    const pool = standalonesByFmt[fmt].map((bp) => {
      const mScores = MONTH_DEFINITIONS.map((m) => scoreBlueprintForMonth(bp, m));
      const sorted = [...mScores].sort((a, b) => b - a);
      return { bp, mScores, maxScore: sorted[0], margin: sorted[0] - (sorted[1] ?? 0) };
    });
    pool.sort((a, b) => b.margin - a.margin || b.maxScore - a.maxScore || a.bp.id.localeCompare(b.bp.id));

    for (const item of pool) {
      let bestM = -1;
      let bestVal = -Infinity;
      for (let i = 0; i < 12; i++) {
        const m = MONTH_DEFINITIONS[i];
        if (monthFormatUsed[i][fmt] >= m.format_quotas[fmt]) continue;
        const remainingRatio = (m.format_quotas[fmt] - monthFormatUsed[i][fmt]) / m.format_quotas[fmt];
        const amoledPenalty = item.bp.is_amoled && monthAmoledUsed[i] >= m.amoled_cap ? -5000 : 0;
        const val = item.mScores[i] * 100 + remainingRatio * 5 + amoledPenalty;
        if (val > bestVal) {
          bestVal = val;
          bestM = i;
        }
      }
      if (bestM === -1) {
        throw new Error(`No open ${fmt} monthly slot for standalone ${item.bp.id}`);
      }
      monthStandaloneBps[bestM].push(item.bp);
      monthFormatUsed[bestM][fmt]++;
      if (item.bp.is_amoled) monthAmoledUsed[bestM]++;
    }
  }

  // 4. Assign all SEO guides deterministically across the 12 months
  const monthGuides = assignGuidesToMonths(guideSlugs);

  // 5. Build structured 12-month & 48-week drip-feed payload
  const seenBpIds = new Set();
  const seenPackSkus = new Set();
  const seenGuideSlugs = new Set();

  const months = MONTH_DEFINITIONS.map((m, idx) => {
    const packs = monthPacks[idx];
    const packBps = monthPackBps[idx];
    const standBps = monthStandaloneBps[idx];
    const allBps = [...packBps, ...standBps];

    for (const p of packs) {
      if (seenPackSkus.has(p.sku)) throw new Error(`Duplicate pack assignment: ${p.sku}`);
      seenPackSkus.add(p.sku);
    }
    for (const bp of allBps) {
      if (seenBpIds.has(bp.id)) throw new Error(`Duplicate blueprint assignment: ${bp.id}`);
      seenBpIds.add(bp.id);
    }
    for (const g of monthGuides[idx]) {
      if (seenGuideSlugs.has(g)) throw new Error(`Duplicate guide assignment: ${g}`);
      seenGuideSlugs.add(g);
    }

    // Partition month's packs & standalones cleanly into 4 weekly drops (Weeks 1..4 of the month)
    const weeklyPacks = [[], [], [], []];
    packs.forEach((p, i) => weeklyPacks[i % 4].push(p));

    // Categorize standalones into weekly drip channels:
    // - Sunday: AMOLED & Depth Effect community drop
    // - Wednesday: Dual 32:9, Triple 48:9 & Dev IDE drop
    // - Monday: Free SEO Hero (Phone/4K/Ultrawide & general aesthetic)
    const sundayPool = [];
    const wednesdayPool = [];
    const mondayPool = [];

    for (const bp of standBps) {
      if (bp.format === 'dual_32x9' || bp.format === 'triple_48x9' || bp.demand_cluster === 'dev-desk-palettes') {
        wednesdayPool.push(bp);
      } else if (bp.is_amoled || bp.ios_depth_effect_ready) {
        sundayPool.push(bp);
      } else {
        mondayPool.push(bp);
      }
    }

    // Rebalance pools lightly if Monday/Sunday/Wednesday differ wildly so every publishing day stays steady
    while (mondayPool.length < 80 && sundayPool.length > 96) mondayPool.push(sundayPool.pop());
    while (mondayPool.length < 80 && wednesdayPool.length > 96) mondayPool.push(wednesdayPool.pop());
    while (sundayPool.length < 80 && mondayPool.length > 96) sundayPool.push(mondayPool.pop());
    while (sundayPool.length < 80 && wednesdayPool.length > 96) sundayPool.push(wednesdayPool.pop());

    const weeks = [0, 1, 2, 3].map((wIdx) => {
      const globalWeek = idx * 4 + wIdx + 1;
      const wPacks = weeklyPacks[wIdx];
      const wPackBps = wPacks.flatMap((p) => p.included_resolutions.map((r) => r.blueprint_id));
      const wMon = mondayPool.filter((_, i) => i % 4 === wIdx).map((b) => b.id);
      const wWed = wednesdayPool.filter((_, i) => i % 4 === wIdx).map((b) => b.id);
      const wSun = sundayPool.filter((_, i) => i % 4 === wIdx).map((b) => b.id);
      const totalWeekBps = wPackBps.length + wMon.length + wWed.length + wSun.length;
      return {
        week_of_year: globalWeek,
        week_of_month: wIdx + 1,
        label: `Week ${String(globalWeek).padStart(2, '0')} (${m.month_id} · W${wIdx + 1})`,
        total_blueprints: totalWeekBps,
        setup_packs_count: wPacks.length,
        pinterest_pack_pins_count: wPacks.length * 2,
        drops: {
          monday_seo_hero: {
            channel: 'Gallery Free SEO Drop + Pinterest RSS',
            count: wMon.length,
            blueprint_ids: wMon,
          },
          wednesday_multimonitor_dev: {
            channel: 'Dual/Triple & Dev IDE Drop + Reddit Native Value Share',
            count: wWed.length,
            blueprint_ids: wWed,
          },
          friday_setup_pack_launch: {
            channel: 'Lemon Squeezy + Ko-fi Paid Pack Drop + Free Lead Magnet + 2 Pins/Pack',
            pack_skus: wPacks.map((p) => p.sku),
            pack_ids: wPacks.map((p) => p.pack_id),
            blueprint_ids: wPackBps,
            count: wPackBps.length,
          },
          sunday_amoled_depth_community: {
            channel: 'AMOLED & iOS Depth Effect Drop + Weekly Digest',
            count: wSun.length,
            blueprint_ids: wSun,
          },
        },
      };
    });

    const countBy = (arr, fn) =>
      arr.reduce((acc, item) => {
        const k = String(fn(item));
        acc[k] = (acc[k] || 0) + 1;
        return acc;
      }, {});

    const retailValue = packs.reduce((sum, p) => sum + p.pricing.regular_price_usd, 0);
    const launchValue = packs.reduce((sum, p) => sum + p.pricing.launch_price_usd, 0);

    return {
      month_number: m.month_number,
      month_id: m.month_id,
      month_name: m.month_name,
      season_window: m.season_window,
      theme_title: m.theme_title,
      search_intent_drivers: m.search_intent_drivers,
      anti_winter_policy: m.anti_winter_policy,
      promo_campaign: m.promo_campaign,
      featured_tools: m.featured_tools,
      featured_rss_feeds: m.featured_rss_feeds,
      seo_guides_to_refresh: monthGuides[idx].map((slug) => `/guides/${slug}/`),
      metrics: {
        total_blueprints: allBps.length,
        pack_blueprints: packBps.length,
        standalone_blueprints: standBps.length,
        setup_packs_count: packs.length,
        flagship_packs_count: packs.filter((p) => p.pack_tier === 'flagship_5_format').length,
        commercial_packs_count: packs.filter((p) => p.pack_tier !== 'flagship_5_format').length,
        pinterest_pack_pins: packs.length * 2,
        daily_drip_avg: Number((allBps.length / 30).toFixed(1)),
        amoled_blueprints: allBps.filter((b) => b.is_amoled).length,
        ios_depth_effect_blueprints: allBps.filter((b) => b.ios_depth_effect_ready).length,
        pack_launch_value_usd: launchValue,
        pack_regular_value_usd: retailValue,
        by_format: countBy(allBps, (b) => b.format),
        by_category: countBy(allBps, (b) => b.category),
        by_color_family: countBy(allBps, (b) => b.target_color_family),
      },
      setup_packs: packs.map((p) => ({
        sku: p.sku,
        pack_id: p.pack_id,
        pack_name: p.pack_name,
        pack_tier: p.pack_tier,
        format_count: p.format_count,
        is_amoled: p.is_amoled,
        desk_rgb_accent: p.palette.desk_rgb_accent,
        launch_price_usd: p.pricing.launch_price_usd,
        regular_price_usd: p.pricing.regular_price_usd,
        free_lead_magnet_slug: p.funnel.free_lead_magnet_slug,
        primary_tool_url: p.funnel.primary_tool_url,
      })),
      weeks,
    };
  });

  // Strict global invariants
  if (seenBpIds.size !== totalBlueprints) {
    throw new Error(`Calendar assigned ${seenBpIds.size} blueprints, expected ${totalBlueprints}`);
  }
  if (seenPackSkus.size !== totalPacks) {
    throw new Error(`Calendar assigned ${seenPackSkus.size} packs, expected ${totalPacks}`);
  }
  if (seenGuideSlugs.size !== guideSlugs.length) {
    throw new Error(`Calendar assigned ${seenGuideSlugs.size} guides, expected ${guideSlugs.length}`);
  }

  return {
    schema_version: '2.0.0',
    generated_at: '2026-12-25',
    calendar_year: 2027,
    source_blueprints_version: blueprintsData.schema_version || '6.0.0',
    source_pack_catalog_version: catalogData.schema_version || '4.0.0',
    target_site: 'https://prettyscreens.com',
    cadence_strategy: {
      model: 'Evergreen Drip-Feed + Seasonal Hardware/Search Drop Windows (48 Weeks)',
      monthly_blueprint_volume: '416–417 blueprints/month',
      weekly_blueprint_volume: '104–105 blueprints/week (~13.7/day average)',
      weekly_schedule: {
        monday: 'Free SEO Hero Drop (Phone 9:16, 4K 16:9, Ultrawide 21:9) + Pinterest RSS syndication',
        wednesday: 'Multi-Monitor & Dev IDE Drop (Dual 32:9, Triple 48:9, coding palettes) + Reddit native-res community value share',
        friday: 'Paid Multi-Device Setup Pack Launch (5–6 packs on Lemon Squeezy & Ko-fi) + free single-format lead magnet + 2 unique Pinterest Pins/pack',
        sunday: 'AMOLED True-Black & iOS Depth Effect Community Drop + Weekly Newsletter/RSS roundup',
      },
      winter_bloat_guardrail:
        'Baseline catalog already holds 35.3% winter/snow items; all 12 months enforce zero winter/snow bloat and rebalance toward evergreen nature, OLED dark-room craft, quiet luxury, dev palettes, and multi-monitor rigs.',
    },
    summary: {
      total_months: months.length,
      total_weeks: months.reduce((s, m) => s + m.weeks.length, 0),
      total_blueprints_scheduled: seenBpIds.size,
      total_setup_packs_scheduled: seenPackSkus.size,
      total_flagship_packs_scheduled: months.reduce((s, m) => s + m.metrics.flagship_packs_count, 0),
      total_commercial_packs_scheduled: months.reduce((s, m) => s + m.metrics.commercial_packs_count, 0),
      total_pinterest_pack_pins_scheduled: months.reduce((s, m) => s + m.metrics.pinterest_pack_pins, 0),
      total_seo_guides_mapped: seenGuideSlugs.size,
      total_pack_retail_value_usd: months.reduce((s, m) => s + m.metrics.pack_regular_value_usd, 0),
      monthly_blueprint_counts: Object.fromEntries(months.map((m) => [m.month_id, m.metrics.total_blueprints])),
      monthly_pack_counts: Object.fromEntries(months.map((m) => [m.month_id, m.metrics.setup_packs_count])),
    },
    months,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');

  const [bpRaw, catRaw, guideFiles] = await Promise.all([
    fs.readFile(DEFAULT_BLUEPRINTS_PATH, 'utf8'),
    fs.readFile(DEFAULT_CATALOG_PATH, 'utf8'),
    fs.readdir(DEFAULT_GUIDES_DIR),
  ]);

  const guideSlugs = guideFiles.filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')).sort();
  const calendar = buildEditorialCalendar(JSON.parse(bpRaw), JSON.parse(catRaw), guideSlugs);

  console.log('12-MONTH EDITORIAL CALENDAR SUMMARY:', JSON.stringify(calendar.summary, null, 2));
  if (!dryRun) {
    await fs.writeFile(DEFAULT_OUTPUT_PATH, JSON.stringify(calendar, null, 2) + '\n', 'utf8');
    console.log(`✓ Wrote 12-month calendar (${calendar.summary.total_blueprints_scheduled} blueprints, ${calendar.summary.total_setup_packs_scheduled} packs, ${calendar.summary.total_seo_guides_mapped} guides) to ${path.relative(REPO_ROOT, DEFAULT_OUTPUT_PATH)}`);
  } else {
    console.log('(dry-run mode — no files written)');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
