/**
 * Canonical interactive browser tool registry and deep-link builders
 * shared by ToolsQuickDock (Homepage + Wallpaper Detail).
 */
import { getCanonicalToolName } from './tool-list.ts';

export type ToolParamMode = 'bg' | 'slug' | 'dims' | 'none';
export type ToolDockGroup = 'multi-monitor' | 'preview' | 'color-print' | 'create';
export type WallpaperOrientation = 'landscape' | 'portrait' | 'square';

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

/**
 * All 14 interactive browser-local tools: Triple-Monitor Splitter prominently first
 * plus the other 13 canonical tools from ToolsSwitcher.astro. Every route maps directly
 * to an existing page under src/pages/ with zero redirects or dead links.
 */
export const QUICK_DOCK_TOOLS: readonly QuickDockTool[] = [
  {
    id: 'triple-splitter',
    href: '/tools/triple-monitor-splitter/',
    label: getCanonicalToolName('/tools/triple-monitor-splitter/'),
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
    label: getCanonicalToolName('/tools/dual-monitor-splitter/'),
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
    label: getCanonicalToolName('/tools/lock-screen-preview/'),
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
    label: getCanonicalToolName('/tools/amoled-black-checker/'),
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
    label: getCanonicalToolName('/tools/desk-rgb-theme-matcher/'),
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
    label: getCanonicalToolName('/tools/multi-monitor-cropper/'),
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
    label: getCanonicalToolName('/tools/print-dpi-checker/'),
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
    label: getCanonicalToolName('/tools/monitor-resolution-finder/'),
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
    label: getCanonicalToolName('/tools/wallpaper-color-palette/'),
    shortDesc: 'Pull 5 dominant HEX, CSS, and LED colors from any wallpaper locally',
    badge: 'RGB',
    group: 'color-print',
    paramMode: 'bg',
    icon: '<circle cx="12" cy="12" r="8.5"/><g fill="currentColor"><circle cx="9.2" cy="10" r="1.1"/><circle cx="14.5" cy="9.5" r="1.1"/><circle cx="15.2" cy="14.2" r="1.1"/><circle cx="9.5" cy="14.8" r="1.1"/></g>',
  },
  {
    id: 'wallpaper-maker',
    href: '/create/',
    label: getCanonicalToolName('/create/'),
    shortDesc: 'Crop any wallpaper or local photo to your screen and add crisp typography',
    group: 'create',
    paramMode: 'bg',
    icon: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z"/><path d="M14.5 6.5l3 3"/>',
  },
  {
    id: 'wallpaper-resizer',
    href: '/tools/wallpaper-resizer/',
    label: getCanonicalToolName('/tools/wallpaper-resizer/'),
    shortDesc: 'Keep the whole photo on screen',
    featured: false,
    group: 'create',
    paramMode: 'bg',
    icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="7" y="7.5" width="10" height="9" rx="1"/>',
  },
  {
    id: 'calendar-maker',
    href: '/calendar/',
    label: getCanonicalToolName('/calendar/'),
    shortDesc: 'Overlay any 2026 or 2027 monthly calendar onto a phone or desktop wallpaper',
    badge: '2027',
    group: 'create',
    paramMode: 'bg',
    icon: '<rect x="3.25" y="4.75" width="17.5" height="15.5" rx="2.6"/><path d="M7.5 3v3.5M16.5 3v3.5M3.25 9.5h17.5"/>',
  },
  {
    id: 'vision-board-2027',
    href: '/tools/vision-board-2027/',
    label: getCanonicalToolName('/tools/vision-board-2027/'),
    shortDesc: 'Arrange 4, 6, or 9 goal photos into a custom phone or desktop collage',
    group: 'create',
    paramMode: 'none',
    icon: '<rect x="3" y="3" width="8" height="8" rx="1.8"/><rect x="13" y="3" width="8" height="8" rx="1.8"/><rect x="3" y="13" width="8" height="8" rx="1.8"/><rect x="13" y="13" width="8" height="8" rx="1.8"/>',
  },
  {
    id: 'desktop-icon-organizer',
    href: '/tools/desktop-icon-organizer/',
    label: getCanonicalToolName('/tools/desktop-icon-organizer/'),
    shortDesc: 'Add clean labeled zones like Inbox, Projects, and To-Do to keep desktop icons tidy',
    group: 'create',
    paramMode: 'none',
    icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M15 12h6"/>',
  },
  {
    id: 'depth-effect-crop',
    href: '/tools/depth-effect-crop-checker/',
    label: getCanonicalToolName('/tools/depth-effect-crop-checker/'),
    shortDesc: 'Align peaks, subjects, or skylines to overlap the iOS lock screen clock cleanly',
    group: 'preview',
    paramMode: 'none',
    icon: '<rect x="6.5" y="2.75" width="11" height="18.5" rx="2.4"/><path d="M9 8h6M8.5 16l3-4 1.8 2.2 1.2-1.4 1.5 2.2"/>',
  },
];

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
