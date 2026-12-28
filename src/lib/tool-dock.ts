/**
 * Canonical interactive browser tool registry and deep-link builders
 * shared by ToolsQuickDock (Homepage + Wallpaper Detail) and PreviewQuickBar.
 */

export type ToolParamMode = 'bg' | 'slug' | 'dims' | 'none';
export type ToolDockGroup = 'multi-monitor' | 'preview' | 'color-print' | 'create';
export type WallpaperOrientation = 'landscape' | 'portrait' | 'square';
export type InstantPreviewMode = 'phone' | 'desktop' | 'dual' | 'triple';

export interface QuickDockTool {
  id: string;
  href: string;
  label: string;
  shortDesc: string;
  badge?: string;
  featured?: boolean;
  group: ToolDockGroup;
  paramMode: ToolParamMode;
  /** Splitter catalog pickers filter landscape images; skip ?bg= when caller explicitly passes portrait. */
  landscapeOnlyParam?: boolean;
  /** SVG shapes on a 24x24 viewBox using currentColor (matches ToolIcon.astro). */
  icon: string;
}

export interface ToolHrefContext {
  slug?: string;
  width?: number;
  height?: number;
  orientation?: WallpaperOrientation;
}

export interface WallpaperPreviewContext {
  slug: string;
  width: number;
  height: number;
  orientation: WallpaperOrientation;
  amoledTrueBlackPct?: number | null;
  amoledSavePct?: number | null;
}

export interface PreviewModeTrigger {
  mode: InstantPreviewMode;
  label: string;
  ariaLabel: string;
}

export interface PreviewToolHandoff {
  id: string;
  label: string;
  href: string;
  badge?: string;
  title: string;
  previewMode?: InstantPreviewMode;
}

export interface WallpaperPreviewActions {
  instantModes: PreviewModeTrigger[];
  toolLinks: PreviewToolHandoff[];
}

/**
 * All 14 interactive browser-local tools: Triple 48:9 Splitter prominently first
 * plus the other 13 canonical tools from ToolsSwitcher.astro. Every route maps directly
 * to an existing page under src/pages/ with zero redirects or dead links.
 */
export const QUICK_DOCK_TOOLS: readonly QuickDockTool[] = [
  {
    id: 'triple-splitter',
    href: '/tools/triple-monitor-splitter/',
    label: 'Triple 48:9 Splitter',
    shortDesc: 'Split one panorama across 3 monitors (5760×1080, 7680×1440, 11520×2160) with bezel compensation',
    badge: '48:9',
    featured: true,
    group: 'multi-monitor',
    paramMode: 'bg',
    landscapeOnlyParam: true,
    icon: '<rect x="1.75" y="7" width="6.25" height="9" rx="1.3"/><rect x="8.9" y="7" width="6.25" height="9" rx="1.3"/><rect x="16" y="7" width="6.25" height="9" rx="1.3"/>',
  },
  {
    id: 'dual-splitter',
    href: '/tools/dual-monitor-splitter/',
    label: 'Dual 32:9 Splitter',
    shortDesc: 'Span one wallpaper across 2 monitors with physical PPI scaling and bezel gap trim',
    badge: '32:9',
    featured: true,
    group: 'multi-monitor',
    paramMode: 'bg',
    landscapeOnlyParam: true,
    icon: '<rect x="2.5" y="5" width="8.5" height="11" rx="1.8"/><rect x="13" y="5" width="8.5" height="11" rx="1.8"/><path d="M5.5 19h2.5M16 19h2.5"/>',
  },
  {
    id: 'lock-screen-preview',
    href: '/tools/lock-screen-preview/',
    label: 'Live Lock Screen Mockup',
    shortDesc: 'Preview any wallpaper behind iPhone or Android lock screen clocks and widgets',
    badge: 'Live',
    featured: true,
    group: 'preview',
    paramMode: 'bg',
    icon: '<rect x="6.5" y="2.75" width="11" height="18.5" rx="2.4"/><path d="M10 5.5h4M10.5 18.25h3"/>',
  },
  {
    id: 'amoled-black-checker',
    href: '/tools/amoled-black-checker/',
    label: 'AMOLED True Black %',
    shortDesc: 'Measure pure #000000 OLED off-pixel percentage and clean near-black shadow noise',
    badge: 'OLED',
    featured: true,
    group: 'preview',
    paramMode: 'bg',
    icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor"/>',
  },
  {
    id: 'desk-rgb-matcher',
    href: '/tools/desk-rgb-theme-matcher/',
    label: 'Desk RGB HEX Matcher',
    shortDesc: 'Extract Govee, Philips Hue, WLED, Razer Chroma, and OS accent HEX codes',
    badge: 'HEX',
    featured: true,
    group: 'color-print',
    paramMode: 'slug',
    icon: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><circle cx="7.5" cy="9.5" r="1.4" fill="currentColor"/><circle cx="12" cy="9.5" r="1.4" fill="currentColor"/><circle cx="16.5" cy="9.5" r="1.4" fill="currentColor"/>',
  },
  {
    id: 'multi-monitor-cropper',
    href: '/tools/multi-monitor-cropper/',
    label: 'Custom Multi-Monitor Studio',
    shortDesc: 'Exact pixel cropping and bezel guides for mixed horizontal, vertical, and ultrawide desks',
    badge: 'Studio',
    featured: true,
    group: 'multi-monitor',
    paramMode: 'slug',
    icon: '<rect x="2" y="6" width="11.5" height="9" rx="1.5"/><rect x="15.5" y="3.5" width="6.5" height="14" rx="1.5"/><path d="M14.5 5v12" stroke-dasharray="2 2"/>',
  },
  {
    id: 'print-dpi-checker',
    href: '/tools/print-dpi-checker/',
    label: 'Print & Poster DPI',
    shortDesc: 'Check max A4, A3, A2, and 24×36″ poster size at 300 or 150 DPI without pixelation',
    badge: 'DPI',
    featured: true,
    group: 'color-print',
    paramMode: 'dims',
    icon: '<rect x="5" y="3" width="14" height="18" rx="1.8"/><path d="M8.5 7.5h7M8.5 11.5h7M8.5 15.5h4.5"/>',
  },
  {
    id: 'monitor-resolution-finder',
    href: '/tools/monitor-resolution-finder/',
    label: 'Resolution & PPI Finder',
    shortDesc: 'Calculate monitor PPI, Retina viewing distance, blur-free HiDPI sizes, and Day/Night pairs',
    badge: 'PPI',
    featured: true,
    group: 'color-print',
    paramMode: 'none',
    icon: '<rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8.5 20h7M12 16.5v3.5M6.5 8.5h4M6.5 12h7M15.5 8.5l2 2-2 2"/>',
  },
  {
    id: 'wallpaper-color-palette',
    href: '/tools/wallpaper-color-palette/',
    label: 'Color Palette Extractor',
    shortDesc: 'Pull 5 dominant HEX, CSS, and LED colors from any wallpaper locally',
    badge: 'RGB',
    group: 'color-print',
    paramMode: 'bg',
    icon: '<circle cx="12" cy="12" r="8.5"/><g fill="currentColor"><circle cx="9.2" cy="10" r="1.1"/><circle cx="14.5" cy="9.5" r="1.1"/><circle cx="15.2" cy="14.2" r="1.1"/><circle cx="9.5" cy="14.8" r="1.1"/></g>',
  },
  {
    id: 'wallpaper-maker',
    href: '/create/',
    label: 'Wallpaper Maker',
    shortDesc: 'Crop any wallpaper or local photo to your screen and add crisp typography',
    group: 'create',
    paramMode: 'bg',
    icon: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z"/><path d="M14.5 6.5l3 3"/>',
  },
  {
    id: 'calendar-maker',
    href: '/calendar/',
    label: 'Calendar 2027 Maker',
    shortDesc: 'Overlay any 2026 or 2027 monthly calendar onto a phone or desktop wallpaper',
    badge: '2027',
    group: 'create',
    paramMode: 'bg',
    icon: '<rect x="3.25" y="4.75" width="17.5" height="15.5" rx="2.6"/><path d="M7.5 3v3.5M16.5 3v3.5M3.25 9.5h17.5"/>',
  },
  {
    id: 'vision-board-2027',
    href: '/tools/vision-board-2027/',
    label: '2027 Vision Board',
    shortDesc: 'Arrange 4, 6, or 9 goal photos into a custom phone or desktop collage',
    group: 'create',
    paramMode: 'none',
    icon: '<rect x="3" y="3" width="8" height="8" rx="1.8"/><rect x="13" y="3" width="8" height="8" rx="1.8"/><rect x="3" y="13" width="8" height="8" rx="1.8"/><rect x="13" y="13" width="8" height="8" rx="1.8"/>',
  },
  {
    id: 'desktop-icon-organizer',
    href: '/tools/desktop-icon-organizer/',
    label: 'Icon Organizer',
    shortDesc: 'Add clean labeled zones like Inbox, Projects, and To-Do to keep desktop icons tidy',
    group: 'create',
    paramMode: 'none',
    icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M15 12h6"/>',
  },
  {
    id: 'depth-effect-crop',
    href: '/tools/depth-effect-crop-checker/',
    label: 'Depth Crop Checker',
    shortDesc: 'Align peaks, subjects, or skylines to overlap the iOS lock screen clock cleanly',
    group: 'preview',
    paramMode: 'none',
    icon: '<rect x="6.5" y="2.75" width="11" height="18.5" rx="2.4"/><path d="M9 8h6M8.5 16l3-4 1.8 2.2 1.2-1.4 1.5 2.2"/>',
  },
];

const TOOL_BY_ID = new Map<string, QuickDockTool>(QUICK_DOCK_TOOLS.map((t) => [t.id, t]));

/**
 * Safely appends supported hash parameters (#bg=, #slug=, or #w=&h=) for tools
 * that genuinely consume them, keeping tool deep-links out of search-engine crawl budgets.
 */
export function buildToolHref(
  tool: Pick<QuickDockTool, 'href' | 'paramMode' | 'landscapeOnlyParam'>,
  ctx?: ToolHrefContext,
): string {
  if (!ctx || tool.paramMode === 'none') return tool.href;

  const sep = tool.href.includes('#') ? '&' : '#';
  const cleanSlug = typeof ctx.slug === 'string' ? ctx.slug.trim() : '';

  if (tool.paramMode === 'bg') {
    if (!cleanSlug) return tool.href;
    if (tool.landscapeOnlyParam && ctx.orientation === 'portrait') return tool.href;
    return `${tool.href}${sep}bg=${encodeURIComponent(cleanSlug)}`;
  }

  if (tool.paramMode === 'slug') {
    if (!cleanSlug) return tool.href;
    return `${tool.href}${sep}slug=${encodeURIComponent(cleanSlug)}`;
  }

  if (tool.paramMode === 'dims') {
    const w = typeof ctx.width === 'number' && Number.isFinite(ctx.width) ? Math.round(ctx.width) : 0;
    const h = typeof ctx.height === 'number' && Number.isFinite(ctx.height) ? Math.round(ctx.height) : 0;
    if (w > 0 && h > 0) {
      return `${tool.href}${sep}w=${w}&h=${h}`;
    }
    return tool.href;
  }

  return tool.href;
}

/**
 * Builds structured 1-click in-page live mockup triggers and direct tool hand-off links
 * for PreviewQuickBar on wallpaper detail pages.
 */
export function buildWallpaperPreviewActions(ctx: WallpaperPreviewContext): WallpaperPreviewActions {
  const hrefCtx: ToolHrefContext = {
    slug: ctx.slug,
    width: ctx.width,
    height: ctx.height,
    orientation: ctx.orientation,
  };

  const phoneMode: PreviewModeTrigger = {
    mode: 'phone',
    label: 'iPhone Lock',
    ariaLabel: 'Preview this wallpaper on an iPhone lock screen',
  };
  const desktopMode: PreviewModeTrigger = {
    mode: 'desktop',
    label: 'Desktop',
    ariaLabel: 'Preview this wallpaper on a macOS or Windows desktop',
  };
  const dualMode: PreviewModeTrigger = {
    mode: 'dual',
    label: 'Dual 32:9',
    ariaLabel: 'Preview this wallpaper across a Dual 32:9 monitor setup',
  };
  const tripleMode: PreviewModeTrigger = {
    mode: 'triple',
    label: 'Triple 48:9',
    ariaLabel: 'Preview this wallpaper across a Triple 48:9 monitor setup',
  };

  const instantModes: PreviewModeTrigger[] =
    ctx.orientation === 'portrait'
      ? [phoneMode, desktopMode, dualMode, tripleMode]
      : [desktopMode, phoneMode, dualMode, tripleMode];

  const lockTool = TOOL_BY_ID.get('lock-screen-preview')!;
  const studioTool = TOOL_BY_ID.get('multi-monitor-cropper')!;
  const tripleTool = TOOL_BY_ID.get('triple-splitter')!;
  const amoledTool = TOOL_BY_ID.get('amoled-black-checker')!;
  const rgbTool = TOOL_BY_ID.get('desk-rgb-matcher')!;
  const dpiTool = TOOL_BY_ID.get('print-dpi-checker')!;

  const hasAmoledPct =
    typeof ctx.amoledTrueBlackPct === 'number' &&
    Number.isFinite(ctx.amoledTrueBlackPct) &&
    ctx.amoledTrueBlackPct >= 0;
  const amoledPctRounded = hasAmoledPct ? Math.round(ctx.amoledTrueBlackPct as number) : null;
  const hasAmoledSave =
    typeof ctx.amoledSavePct === 'number' &&
    Number.isFinite(ctx.amoledSavePct) &&
    ctx.amoledSavePct > 0;

  const amoledTitle =
    amoledPctRounded !== null
      ? `Inspect ${amoledPctRounded}% true black OLED pixels${hasAmoledSave ? ` (~${Math.round(ctx.amoledSavePct as number)}% battery saved)` : ''} in AMOLED Checker`
      : 'Measure true #000000 OLED black percentage in AMOLED Checker';

  const dimsNote =
    ctx.width > 0 && ctx.height > 0 ? ` (${Math.round(ctx.width)}×${Math.round(ctx.height)} px)` : '';

  const toolLinks: PreviewToolHandoff[] = [
    {
      id: 'lock-screen-preview',
      label: 'iPhone Lock Screen',
      href: buildToolHref(lockTool, hrefCtx),
      title: 'Open this wallpaper in the interactive iPhone & Android Lock Screen Mockup',
      previewMode: 'phone',
    },
    {
      id: 'multi-monitor-cropper',
      label: 'Dual 32:9 Studio',
      href: buildToolHref(studioTool, hrefCtx),
      title: 'Open this wallpaper in Custom Multi-Monitor Studio for Dual 32:9 & mixed-monitor cropping',
      previewMode: 'dual',
    },
    {
      id: 'triple-splitter',
      label: 'Triple 48:9 Splitter',
      href: buildToolHref(tripleTool, hrefCtx),
      title: 'Split for three monitors (48:9) with physical bezel compensation',
      previewMode: 'triple',
    },
    {
      id: 'amoled-black-checker',
      label: 'AMOLED True Black %',
      href: buildToolHref(amoledTool, hrefCtx),
      badge: amoledPctRounded !== null ? `${amoledPctRounded}% Black` : undefined,
      title: amoledTitle,
    },
    {
      id: 'desk-rgb-matcher',
      label: 'Desk RGB HEX',
      href: buildToolHref(rgbTool, hrefCtx),
      title: 'Extract Govee, Philips Hue, WLED, and OS accent HEX codes from this wallpaper',
    },
    {
      id: 'print-dpi-checker',
      label: 'Print DPI',
      href: buildToolHref(dpiTool, hrefCtx),
      title: `Check max sharp poster and photo print sizes${dimsNote} at 300 & 150 DPI`,
    },
  ];

  return { instantModes, toolLinks };
}
