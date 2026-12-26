import { SITE } from '../site.config.mjs';

export interface MeshLink {
  href: string;
  label: string;
  kind: 'tool' | 'guide' | 'hub' | 'category';
}

export interface GuideCrossLinkBundle {
  tools: MeshLink[];
  galleries: MeshLink[];
  guides: MeshLink[];
}

export interface CategoryCrossLinkBundle {
  tools: MeshLink[];
  guides: MeshLink[];
}

export interface WebApplicationSchemaOptions {
  path: string;
  name: string;
  description: string;
  applicationCategory: 'DesignApplication' | 'UtilitiesApplication';
  operatingSystem?: string;
  featureList?: string[];
  relatedLinks?: ReadonlyArray<{ href: string; label: string }>;
}

export interface CollectionPageSchemaOptions {
  path: string;
  name: string;
  description?: string;
  numberOfItems: number;
  items: ReadonlyArray<{ url: string; name: string; image?: string }>;
  relatedHrefs?: ReadonlyArray<string>;
}

export function absUrl(site: URL | undefined, pathname: string): string {
  const base = site ?? new URL(SITE.url);
  return new URL(pathname, base).href;
}

export function organizationId(site: URL | undefined): string {
  return `${absUrl(site, '/')}#organization`;
}

export function websiteId(site: URL | undefined): string {
  return `${absUrl(site, '/')}#website`;
}

export function toolEntityId(site: URL | undefined, toolPath: string): string {
  return `${absUrl(site, toolPath)}#app`;
}

export function collectionEntityId(site: URL | undefined, pagePath: string): string {
  return `${absUrl(site, pagePath)}#collection`;
}

export function buildPublisherNode(site: URL | undefined) {
  return {
    '@type': 'Organization',
    '@id': organizationId(site),
    name: SITE.name,
    url: absUrl(site, '/'),
  };
}

export function buildWebApplicationJsonLd(site: URL | undefined, opts: WebApplicationSchemaOptions) {
  const pageUrl = absUrl(site, opts.path);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': toolEntityId(site, opts.path),
    name: opts.name,
    url: pageUrl,
    description: opts.description,
    applicationCategory: opts.applicationCategory,
    operatingSystem: opts.operatingSystem ?? 'Any (web browser)',
    browserRequirements: 'Requires HTML5 Canvas and JavaScript; runs locally in your browser',
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: buildPublisherNode(site),
    isPartOf: { '@id': websiteId(site) },
  };
  if (opts.featureList && opts.featureList.length > 0) {
    schema.featureList = opts.featureList;
  }
  if (opts.relatedLinks && opts.relatedLinks.length > 0) {
    const deduped = dedupeLinks(opts.relatedLinks);
    schema.isRelatedTo = deduped.map((link) => ({
      '@type': 'WebPage',
      name: link.label,
      url: absUrl(site, link.href),
    }));
  }
  return schema;
}

export function buildCollectionPageJsonLd(site: URL | undefined, opts: CollectionPageSchemaOptions) {
  const pageUrl = absUrl(site, opts.path);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': collectionEntityId(site, opts.path),
    name: opts.name,
    url: pageUrl,
    inLanguage: 'en',
    isPartOf: { '@id': websiteId(site) },
    publisher: { '@id': organizationId(site) },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: opts.numberOfItems,
      itemListElement: opts.items.map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name,
        url: item.url,
        ...(item.image ? { image: item.image } : {}),
      })),
    },
  };
  if (opts.description) {
    schema.description = opts.description;
  }
  if (opts.relatedHrefs && opts.relatedHrefs.length > 0) {
    const uniqueUrls = [...new Set(opts.relatedHrefs.map((h) => absUrl(site, h)))];
    schema.relatedLink = uniqueUrls;
  }
  return schema;
}

export function buildGuideMentions(site: URL | undefined, bundle: GuideCrossLinkBundle) {
  const mentions: Record<string, unknown>[] = [];
  for (const t of bundle.tools) {
    mentions.push({
      '@type': 'WebApplication',
      '@id': toolEntityId(site, t.href),
      name: t.label,
      url: absUrl(site, t.href),
    });
  }
  for (const g of bundle.galleries) {
    mentions.push({
      '@type': 'CollectionPage',
      '@id': collectionEntityId(site, g.href),
      name: g.label,
      url: absUrl(site, g.href),
    });
  }
  return mentions;
}

function dedupeLinks<T extends { href: string }>(items: ReadonlyArray<T>): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.href)) return false;
    seen.add(item.href);
    return true;
  });
}

// --- Core Reusable Link Registry (every href corresponds to a verified built page) ---
const TOOLS = {
  amoled: { href: '/tools/amoled-black-checker/', label: 'AMOLED True Black Checker', kind: 'tool' as const },
  lockScreen: { href: '/tools/lock-screen-preview/', label: 'Lock Screen Preview', kind: 'tool' as const },
  depthCheck: { href: '/tools/depth-effect-crop-checker/', label: 'Depth-Effect Crop Checker', kind: 'tool' as const },
  palette: { href: '/tools/wallpaper-color-palette/', label: 'Wallpaper Color Palette Extractor', kind: 'tool' as const },
  deskRgb: { href: '/tools/desk-rgb-theme-matcher/', label: 'Desk RGB LED & OS Theme Matcher', kind: 'tool' as const },
  iconOrg: { href: '/tools/desktop-icon-organizer/', label: 'Desktop Icon Organizer', kind: 'tool' as const },
  dualSplit: { href: '/tools/dual-monitor-splitter/', label: 'Dual-Monitor Splitter', kind: 'tool' as const },
  tripleSplit: { href: '/tools/triple-monitor-splitter/', label: 'Triple-Monitor Splitter', kind: 'tool' as const },
  customCropper: { href: '/tools/multi-monitor-cropper/', label: 'Custom Multi-Monitor Studio', kind: 'tool' as const },
  vertSplit: { href: '/tools/vertical-horizontal-wallpaper-splitter/', label: 'Vertical + Horizontal Splitter', kind: 'tool' as const },
  macSplit: { href: '/tools/mac-dual-monitor-wallpaper-splitter/', label: 'Mac Dual-Monitor Splitter', kind: 'tool' as const },
  ppiFinder: { href: '/tools/monitor-resolution-finder/', label: 'Monitor PPI & Resolution Finder', kind: 'tool' as const },
  printDpi: { href: '/tools/print-dpi-checker/', label: 'Print & Poster DPI Checker', kind: 'tool' as const },
  screenRes: { href: '/tools/screen-resolution/', label: 'Screen Resolution Finder', kind: 'tool' as const },
  maker: { href: '/create/', label: 'Wallpaper Maker', kind: 'tool' as const },
};

const GUIDES = {
  amoledBattery: {
    href: '/guides/best-true-black-amoled-wallpapers-battery-life/',
    label: 'Best True Black AMOLED Wallpapers for Battery Life',
    kind: 'guide' as const,
  },
  oledBurnIn: {
    href: '/guides/oled-burn-in/',
    label: 'OLED Burn-In & True Black Guide',
    kind: 'guide' as const,
  },
  dualVsTriple: {
    href: '/guides/dual-vs-triple-monitor-wallpaper-setup-guide/',
    label: 'Dual vs Triple Monitor Setup & Bezel Guide',
    kind: 'guide' as const,
  },
  triple48x9: {
    href: '/guides/triple-monitor-48x9-resolutions/',
    label: '48:9 Triple-Monitor Resolutions Guide',
    kind: 'guide' as const,
  },
  mixedWin11: {
    href: '/guides/mixed-horizontal-vertical-monitor-wallpaper-windows-11/',
    label: 'Mixed Horizontal + Vertical Setup (Windows 11)',
    kind: 'guide' as const,
  },
  mixedMacos: {
    href: '/guides/mixed-resolution-bezel-wallpaper-setup-macos/',
    label: 'Mixed-Resolution & Bezel Setup (macOS)',
    kind: 'guide' as const,
  },
  tripleSetup: {
    href: '/guides/triple-monitor-wallpaper-setup-guide/',
    label: 'Triple-Monitor Setup Guide',
    kind: 'guide' as const,
  },
  dualSetup: {
    href: '/guides/dual-monitor/',
    label: 'Dual-Monitor Mixed Sizes Guide',
    kind: 'guide' as const,
  },
  deskMatching: {
    href: '/guides/minimalist-desk-setup-wallpaper-matching/',
    label: 'Minimalist Desk Setup Wallpaper Matching',
    kind: 'guide' as const,
  },
  matchAccent: {
    href: '/guides/match-accent-color-to-wallpaper/',
    label: 'Match Accent Color to Wallpaper Guide',
    kind: 'guide' as const,
  },
  liquidGlass: {
    href: '/guides/ios-26-liquid-glass-spatial-lock-screen-wallpapers/',
    label: 'iOS 26 Liquid Glass & Spatial Lock Screens',
    kind: 'guide' as const,
  },
  depthEffect: {
    href: '/guides/iphone-depth-effect/',
    label: 'iPhone Depth Effect Wallpaper Guide',
    kind: 'guide' as const,
  },
  true4kQuality: {
    href: '/guides/how-to-spot-true-4k-avoid-ai-slop-wallpapers/',
    label: 'True 4K vs Upscaled AI Slop Quality Guide',
    kind: 'guide' as const,
  },
  desktopIcons: {
    href: '/guides/wallpaper-for-desktop-icons/',
    label: 'Wallpapers for Clean Desktop Icons',
    kind: 'guide' as const,
  },
  best4kSettings: {
    href: '/guides/best-4k-monitor-settings/',
    label: 'Best 4K Monitor Settings',
    kind: 'guide' as const,
  },
  lockVsHome: {
    href: '/guides/lock-vs-home-screen/',
    label: 'Lock Screen vs Home Screen Guide',
    kind: 'guide' as const,
  },
  blurryFix: {
    href: '/guides/blurry-wallpaper-fix/',
    label: 'Fix Blurry or Stretched Wallpapers',
    kind: 'guide' as const,
  },
  matchingDevices: {
    href: '/guides/matching-phone-and-desktop-wallpapers/',
    label: 'Matching Phone & Desktop Wallpapers',
    kind: 'guide' as const,
  },
  focusWork: {
    href: '/guides/wallpaper-for-focus-productivity/',
    label: 'Wallpapers for Focus & Productivity',
    kind: 'guide' as const,
  },
  oledCalibrate: {
    href: '/guides/calibrate-oled-wallpapers-true-black-zero-burn-in/',
    label: 'Calibrate OLED Wallpapers for True Black & Zero Burn-In',
    kind: 'guide' as const,
  },
  superUltrawide: {
    href: '/guides/5120x1440-super-ultrawide-setup-scaling-guide/',
    label: '5120×1440 Super Ultrawide Setup & Scaling Guide',
    kind: 'guide' as const,
  },
  eyeStrainPalettes: {
    href: '/guides/best-minimalist-wallpaper-color-palettes-eye-strain-focus/',
    label: 'Minimalist Wallpaper Palettes for Eye Strain & Focus',
    kind: 'guide' as const,
  },
  depthFraming: {
    href: '/guides/iphone-android-lock-screen-depth-effect-framing-guide/',
    label: 'iPhone & Android Depth Effect Framing Guide',
    kind: 'guide' as const,
  },
  webpAvifPng: {
    href: '/guides/webp-vs-avif-vs-png-4k-wallpapers/',
    label: 'WebP vs AVIF vs PNG for 4K Wallpapers',
    kind: 'guide' as const,
  },
  ppi1440vs4k: {
    href: '/guides/best-wallpaper-resolution-27-inch-1440p-vs-4k-monitors/',
    label: '27" 1440p vs 4K Wallpaper Resolution Guide',
    kind: 'guide' as const,
  },
  oledMonitorBurnIn: {
    href: '/guides/prevent-oled-monitor-burn-in-dark-wallpapers/',
    label: 'Prevent OLED Monitor Burn-In with Dark Wallpapers',
    kind: 'guide' as const,
  },
  dualDiffRes: {
    href: '/guides/matching-dual-monitor-wallpapers-different-resolutions/',
    label: 'Match Dual Monitors with Different Resolutions',
    kind: 'guide' as const,
  },
  iphone1617ProDepth: {
    href: '/guides/iphone-16-17-pro-lock-screen-depth-effect-guide/',
    label: 'iPhone 16 & 17 Pro Lock Screen Depth Effect Guide',
    kind: 'guide' as const,
  },
  uw3440vs3840: {
    href: '/guides/3440x1440-vs-3840x1600-ultrawide-wallpaper-comparison/',
    label: '3440×1440 vs 3840×1600 Ultrawide Comparison',
    kind: 'guide' as const,
  },
  darkCodingFocus: {
    href: '/guides/best-minimalist-dark-wallpapers-coding-focus/',
    label: 'Best Minimalist Dark Wallpapers for Coding & Focus',
    kind: 'guide' as const,
  },
  mixedVerticalHorizontal: {
    href: '/guides/match-dual-vertical-horizontal-monitor-wallpapers/',
    label: 'Match Dual Vertical & Horizontal Monitor Wallpapers',
    kind: 'guide' as const,
  },
  oledBlackVsGrey: {
    href: '/guides/true-black-oled-vs-dark-grey-battery-test-explained/',
    label: 'True Black OLED vs Dark Grey Battery Test Explained',
    kind: 'guide' as const,
  },
  hdrBanding4k: {
    href: '/guides/4k-wallpaper-compression-avoiding-gradient-banding-hdr/',
    label: '4K Wallpaper Compression & HDR Banding Guide',
    kind: 'guide' as const,
  },
};

const GALLERIES = {
  amoled: { href: '/amoled/', label: 'AMOLED & OLED Gallery', kind: 'hub' as const },
  phoneAmoled: { href: '/phone/amoled/', label: 'AMOLED Phone Wallpapers', kind: 'hub' as const },
  fourK: { href: '/4k/', label: 'True 4K UHD Wallpapers', kind: 'hub' as const },
  fourKOled: { href: '/4k/oled/', label: '4K OLED Desktop Hub', kind: 'hub' as const },
  ultrawide: { href: '/ultrawide/', label: 'Ultrawide 21:9 Gallery', kind: 'hub' as const },
  dualHub: { href: '/devices/dual-monitor/', label: 'Dual-Monitor 32:9 Hub', kind: 'hub' as const },
  tripleHub: { href: '/devices/triple-monitor/', label: 'Triple-Monitor 48:9 Hub', kind: 'hub' as const },
  packsHub: { href: '/packs/', label: 'Complete Setup Packs', kind: 'hub' as const },
  minimalHub: { href: '/minimal/', label: 'Minimalist Wallpapers', kind: 'hub' as const },
  darkHub: { href: '/dark/', label: 'Dark Mode Wallpapers', kind: 'hub' as const },
  iphoneHub: { href: '/iphone/', label: 'iPhone 4K Wallpapers', kind: 'hub' as const },
  matchingHub: { href: '/matching/', label: 'Matching Phone + Desktop Sets', kind: 'hub' as const },
  catArch: { href: '/category/architecture/', label: 'Architecture Category', kind: 'category' as const },
  catAbstract: { href: '/category/abstract/', label: 'Abstract Category', kind: 'category' as const },
  catNature: { href: '/category/nature/', label: 'Nature Category', kind: 'category' as const },
  catSpace: { href: '/category/space/', label: 'Space Category', kind: 'category' as const },
  catCars: { href: '/category/cars/', label: 'Cars Category', kind: 'category' as const },
  catSports: { href: '/category/sports/', label: 'Sports Category', kind: 'category' as const },
};

const CATEGORY_MESH: Record<string, CategoryCrossLinkBundle> = {
  dark: {
    tools: [TOOLS.amoled, TOOLS.ppiFinder, TOOLS.deskRgb, TOOLS.lockScreen, TOOLS.palette],
    guides: [GUIDES.darkCodingFocus, GUIDES.oledBlackVsGrey, GUIDES.oledCalibrate, GUIDES.oledMonitorBurnIn],
  },
  minimal: {
    tools: [TOOLS.deskRgb, TOOLS.iconOrg, TOOLS.palette, TOOLS.lockScreen],
    guides: [GUIDES.darkCodingFocus, GUIDES.eyeStrainPalettes, GUIDES.deskMatching, GUIDES.liquidGlass],
  },
  architecture: {
    tools: [TOOLS.iconOrg, TOOLS.customCropper, TOOLS.deskRgb, TOOLS.dualSplit, TOOLS.vertSplit],
    guides: [GUIDES.mixedVerticalHorizontal, GUIDES.deskMatching, GUIDES.iphone1617ProDepth, GUIDES.superUltrawide],
  },
  abstract: {
    tools: [TOOLS.lockScreen, TOOLS.amoled, TOOLS.deskRgb, TOOLS.palette],
    guides: [GUIDES.hdrBanding4k, GUIDES.liquidGlass, GUIDES.oledCalibrate, GUIDES.webpAvifPng],
  },
  nature: {
    tools: [TOOLS.customCropper, TOOLS.dualSplit, TOOLS.tripleSplit, TOOLS.depthCheck],
    guides: [GUIDES.uw3440vs3840, GUIDES.dualVsTriple, GUIDES.depthFraming, GUIDES.hdrBanding4k],
  },
  space: {
    tools: [TOOLS.amoled, TOOLS.tripleSplit, TOOLS.customCropper, TOOLS.depthCheck],
    guides: [GUIDES.oledBlackVsGrey, GUIDES.hdrBanding4k, GUIDES.oledCalibrate, GUIDES.superUltrawide],
  },
  cars: {
    tools: [TOOLS.dualSplit, TOOLS.tripleSplit, TOOLS.customCropper, TOOLS.ppiFinder, TOOLS.screenRes],
    guides: [GUIDES.uw3440vs3840, GUIDES.superUltrawide, GUIDES.dualVsTriple, GUIDES.ppi1440vs4k],
  },
  sports: {
    tools: [TOOLS.ppiFinder, TOOLS.screenRes, TOOLS.iconOrg, TOOLS.lockScreen],
    guides: [GUIDES.true4kQuality, GUIDES.eyeStrainPalettes, GUIDES.webpAvifPng],
  },
  motivation: {
    tools: [TOOLS.maker, TOOLS.lockScreen, TOOLS.iconOrg],
    guides: [GUIDES.eyeStrainPalettes, GUIDES.lockVsHome, GUIDES.focusWork],
  },
};

export function getCategoryCrossLinks(category: string): CategoryCrossLinkBundle {
  const key = category.trim().toLowerCase();
  return (
    CATEGORY_MESH[key] ?? {
      tools: [TOOLS.ppiFinder, TOOLS.screenRes, TOOLS.deskRgb, TOOLS.palette, TOOLS.lockScreen],
      guides: [GUIDES.true4kQuality, GUIDES.deskMatching, GUIDES.hdrBanding4k],
    }
  );
}

export function getGuideCrossLinks(slug: string, group: 'Phone' | 'Desktop' | 'Tips'): GuideCrossLinkBundle {
  const selfHref = `/guides/${slug}/`;
  const s = slug.toLowerCase();

  let tools: MeshLink[];
  let galleries: MeshLink[];
  let guides: MeshLink[];

  if (/oled|amoled|eye-comfort|always-on/.test(s)) {
    tools = [TOOLS.amoled, TOOLS.ppiFinder, TOOLS.deskRgb, TOOLS.lockScreen, TOOLS.palette];
    galleries = [GALLERIES.amoled, GALLERIES.phoneAmoled, GALLERIES.darkHub, GALLERIES.catSpace, GALLERIES.fourKOled];
    guides = [GUIDES.oledBlackVsGrey, GUIDES.oledCalibrate, GUIDES.oledMonitorBurnIn, GUIDES.amoledBattery, GUIDES.oledBurnIn];
  } else if (/dual|triple|ultrawide|3440|3840x1600|5120|odyssey|vertical|span|mixed|bezel|48x9|sim-racing/.test(s)) {
    tools = [TOOLS.customCropper, TOOLS.ppiFinder, TOOLS.deskRgb, TOOLS.dualSplit, TOOLS.tripleSplit, TOOLS.vertSplit, TOOLS.macSplit, TOOLS.screenRes];
    galleries = [GALLERIES.dualHub, GALLERIES.tripleHub, GALLERIES.ultrawide, GALLERIES.catNature, GALLERIES.catArch, GALLERIES.catSpace];
    guides = [GUIDES.uw3440vs3840, GUIDES.mixedVerticalHorizontal, GUIDES.dualDiffRes, GUIDES.superUltrawide, GUIDES.dualVsTriple, GUIDES.mixedWin11, GUIDES.mixedMacos, GUIDES.triple48x9];
  } else if (/liquid-glass|depth|iphone|lock-screen|android|samsung|pixel|xiaomi|oneplus|foldable/.test(s) || group === 'Phone') {
    tools = [TOOLS.lockScreen, TOOLS.depthCheck, TOOLS.amoled, TOOLS.ppiFinder];
    galleries = [GALLERIES.iphoneHub, GALLERIES.phoneAmoled, GALLERIES.minimalHub, GALLERIES.catAbstract, GALLERIES.catArch];
    guides = [GUIDES.iphone1617ProDepth, GUIDES.depthFraming, GUIDES.liquidGlass, GUIDES.oledBlackVsGrey, GUIDES.depthEffect];
  } else if (/coding|desk|icon|color|palette|eye-strain|accent|material-you|focus|matching|light-and-dark|mac|windows|browser|chromebook/.test(s)) {
    tools = [TOOLS.deskRgb, TOOLS.palette, TOOLS.iconOrg, TOOLS.customCropper, TOOLS.ppiFinder, TOOLS.screenRes];
    galleries = [GALLERIES.minimalHub, GALLERIES.darkHub, GALLERIES.catArch, GALLERIES.fourK, GALLERIES.packsHub, GALLERIES.matchingHub];
    guides = [GUIDES.darkCodingFocus, GUIDES.eyeStrainPalettes, GUIDES.deskMatching, GUIDES.matchAccent, GUIDES.desktopIcons, GUIDES.matchingDevices];
  } else if (/4k|slop|webp|avif|png|compression|blurry|banding|scaling|resolution|aspect|format|hdr|tv|qhd|1440p|27-inch|xbox/.test(s)) {
    tools = [TOOLS.ppiFinder, TOOLS.screenRes, TOOLS.amoled, TOOLS.iconOrg];
    galleries = [GALLERIES.fourK, GALLERIES.fourKOled, GALLERIES.darkHub, GALLERIES.minimalHub, GALLERIES.catSpace];
    guides = [GUIDES.hdrBanding4k, GUIDES.ppi1440vs4k, GUIDES.webpAvifPng, GUIDES.true4kQuality, GUIDES.best4kSettings, GUIDES.blurryFix];
  } else {
    tools = [TOOLS.ppiFinder, TOOLS.screenRes, TOOLS.deskRgb, TOOLS.palette, TOOLS.dualSplit];
    galleries = [GALLERIES.fourK, GALLERIES.minimalHub, GALLERIES.darkHub, GALLERIES.amoled, GALLERIES.catArch];
    guides = [GUIDES.true4kQuality, GUIDES.darkCodingFocus, GUIDES.oledCalibrate, GUIDES.uw3440vs3840];
  }

  return {
    tools: dedupeLinks(tools),
    galleries: dedupeLinks(galleries),
    guides: dedupeLinks(guides).filter((g) => g.href !== selfHref).slice(0, 3),
  };
}

const TOOL_MESH: Record<string, MeshLink[]> = {
  '/tools/print-dpi-checker/': [
    TOOLS.customCropper,
    TOOLS.ppiFinder,
    TOOLS.deskRgb,
    TOOLS.screenRes,
    GUIDES.true4kQuality,
    GUIDES.hdrBanding4k,
    GUIDES.webpAvifPng,
    GUIDES.ppi1440vs4k,
    GALLERIES.fourK,
    GALLERIES.ultrawide,
    GALLERIES.dualHub,
  ],
  '/tools/monitor-resolution-finder/': [
    GUIDES.ppi1440vs4k,
    GUIDES.oledMonitorBurnIn,
    GUIDES.dualDiffRes,
    GUIDES.oledCalibrate,
    TOOLS.printDpi,
    TOOLS.customCropper,
    TOOLS.deskRgb,
    TOOLS.screenRes,
    TOOLS.amoled,
    GALLERIES.fourK,
    GALLERIES.fourKOled,
    GALLERIES.dualHub,
  ],
  '/tools/desk-rgb-theme-matcher/': [
    TOOLS.customCropper,
    TOOLS.ppiFinder,
    TOOLS.palette,
    TOOLS.amoled,
    GUIDES.darkCodingFocus,
    GUIDES.deskMatching,
    GUIDES.eyeStrainPalettes,
    GUIDES.matchAccent,
    GUIDES.mixedWin11,
    GUIDES.mixedMacos,
    GALLERIES.packsHub,
    GALLERIES.darkHub,
  ],
  '/tools/multi-monitor-cropper/': [
    TOOLS.ppiFinder,
    TOOLS.printDpi,
    TOOLS.deskRgb,
    GUIDES.dualDiffRes,
    GUIDES.mixedVerticalHorizontal,
    GUIDES.mixedWin11,
    GUIDES.mixedMacos,
    GUIDES.uw3440vs3840,
    GUIDES.superUltrawide,
    GUIDES.dualVsTriple,
    GUIDES.triple48x9,
    TOOLS.dualSplit,
    TOOLS.tripleSplit,
    TOOLS.vertSplit,
    GALLERIES.dualHub,
    GALLERIES.tripleHub,
    GALLERIES.packsHub,
  ],
  '/tools/amoled-black-checker/': [
    GUIDES.oledBlackVsGrey,
    GUIDES.oledCalibrate,
    GUIDES.oledMonitorBurnIn,
    GUIDES.amoledBattery,
    GUIDES.oledBurnIn,
    GUIDES.hdrBanding4k,
    GUIDES.webpAvifPng,
    TOOLS.ppiFinder,
    TOOLS.deskRgb,
    GALLERIES.phoneAmoled,
    GALLERIES.amoled,
    GALLERIES.fourKOled,
    GALLERIES.darkHub,
  ],
  '/tools/lock-screen-preview/': [
    GUIDES.lockVsHome,
    GUIDES.iphone1617ProDepth,
    GUIDES.depthFraming,
    GUIDES.liquidGlass,
    GUIDES.oledBlackVsGrey,
    GALLERIES.iphoneHub,
    GALLERIES.phoneAmoled,
    GALLERIES.catAbstract,
    GALLERIES.minimalHub,
  ],
  '/tools/depth-effect-crop-checker/': [
    GUIDES.iphone1617ProDepth,
    GUIDES.depthFraming,
    GUIDES.liquidGlass,
    TOOLS.lockScreen,
    GALLERIES.iphoneHub,
    GALLERIES.minimalHub,
    GALLERIES.catNature,
    GALLERIES.catArch,
  ],
  '/tools/wallpaper-color-palette/': [
    TOOLS.deskRgb,
    TOOLS.customCropper,
    GUIDES.darkCodingFocus,
    GUIDES.eyeStrainPalettes,
    GUIDES.deskMatching,
    GUIDES.mixedVerticalHorizontal,
    GUIDES.matchAccent,
    GUIDES.true4kQuality,
    GALLERIES.minimalHub,
    GALLERIES.packsHub,
    GALLERIES.matchingHub,
  ],
  '/tools/desktop-icon-organizer/': [
    TOOLS.deskRgb,
    GUIDES.darkCodingFocus,
    GUIDES.eyeStrainPalettes,
    GUIDES.deskMatching,
    GUIDES.desktopIcons,
    TOOLS.palette,
    GALLERIES.minimalHub,
    GALLERIES.fourK,
    GALLERIES.catArch,
  ],
  '/tools/screen-resolution/': [
    TOOLS.ppiFinder,
    TOOLS.printDpi,
    GUIDES.ppi1440vs4k,
    GUIDES.uw3440vs3840,
    GUIDES.superUltrawide,
    GUIDES.hdrBanding4k,
    GUIDES.webpAvifPng,
    GUIDES.true4kQuality,
    GUIDES.dualVsTriple,
    TOOLS.customCropper,
    TOOLS.dualSplit,
    TOOLS.tripleSplit,
    GALLERIES.fourK,
    GALLERIES.ultrawide,
    GALLERIES.tripleHub,
  ],
};

export function getToolCrossLinks(toolPath: string): MeshLink[] {
  return dedupeLinks(
    TOOL_MESH[toolPath] ?? [GUIDES.true4kQuality, GUIDES.deskMatching, GALLERIES.fourK, GALLERIES.minimalHub],
  );
}

const HUB_MESH: Record<string, MeshLink[]> = {
  '/amoled/': [
    TOOLS.amoled,
    TOOLS.ppiFinder,
    TOOLS.deskRgb,
    TOOLS.lockScreen,
    GUIDES.oledBlackVsGrey,
    GUIDES.oledCalibrate,
    GUIDES.oledMonitorBurnIn,
    GUIDES.amoledBattery,
    GALLERIES.phoneAmoled,
    GALLERIES.fourKOled,
    GALLERIES.packsHub,
  ],
  '/dark/': [
    TOOLS.amoled,
    TOOLS.deskRgb,
    TOOLS.palette,
    GUIDES.darkCodingFocus,
    GUIDES.oledBlackVsGrey,
    GUIDES.oledCalibrate,
    GUIDES.oledMonitorBurnIn,
    GUIDES.amoledBattery,
    GUIDES.eyeStrainPalettes,
    GALLERIES.amoled,
    GALLERIES.fourKOled,
  ],
  '/minimal/': [
    TOOLS.deskRgb,
    TOOLS.iconOrg,
    TOOLS.palette,
    TOOLS.lockScreen,
    GUIDES.darkCodingFocus,
    GUIDES.eyeStrainPalettes,
    GUIDES.deskMatching,
    GUIDES.liquidGlass,
    GALLERIES.catArch,
    GALLERIES.catAbstract,
    GALLERIES.packsHub,
  ],
  '/ultrawide/': [
    TOOLS.customCropper,
    TOOLS.ppiFinder,
    TOOLS.dualSplit,
    TOOLS.tripleSplit,
    TOOLS.vertSplit,
    GUIDES.uw3440vs3840,
    GUIDES.superUltrawide,
    GUIDES.mixedVerticalHorizontal,
    GUIDES.dualDiffRes,
    GUIDES.dualVsTriple,
    GUIDES.triple48x9,
    GALLERIES.dualHub,
    GALLERIES.tripleHub,
  ],
  '/4k/': [
    TOOLS.ppiFinder,
    TOOLS.printDpi,
    TOOLS.screenRes,
    TOOLS.customCropper,
    TOOLS.deskRgb,
    TOOLS.iconOrg,
    TOOLS.palette,
    GUIDES.ppi1440vs4k,
    GUIDES.hdrBanding4k,
    GUIDES.webpAvifPng,
    GUIDES.true4kQuality,
    GALLERIES.fourKOled,
    GALLERIES.packsHub,
  ],
  '/iphone/': [
    TOOLS.lockScreen,
    TOOLS.depthCheck,
    TOOLS.amoled,
    GUIDES.lockVsHome,
    GUIDES.iphone1617ProDepth,
    GUIDES.depthFraming,
    GUIDES.liquidGlass,
    GALLERIES.phoneAmoled,
    GALLERIES.catAbstract,
  ],
};

export function getHubCrossLinks(hubPath: string): MeshLink[] {
  return dedupeLinks(HUB_MESH[hubPath] ?? [TOOLS.screenRes, GUIDES.true4kQuality, GALLERIES.fourK]).filter(
    (link) => link.href !== hubPath,
  );
}
