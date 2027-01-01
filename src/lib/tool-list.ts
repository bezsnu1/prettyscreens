// One list of our tools for the header menu and the /tools/ page. Plain words first: what the visitor gets.
export interface ToolItem {
  href: string;
  /** Full name: /tools/ cards and structured data. */
  name: string;
  /** Short name in the header menu. */
  short: string;
  /** One line in the header menu. */
  line: string;
  /** One or two plain sentences on the card. */
  desc: string;
  /** SVG shapes on a 24×24 grid, drawn with currentColor. */
  icon: string;
}

export interface ToolGroup {
  id: string;
  title: string;
  lead: string;
  tools: ToolItem[];
}

const maker: ToolItem = {
  href: '/create/',
  name: 'Wallpaper Maker',
  short: 'Wallpaper Maker',
  line: 'Your photo or ours, cut to your screen',
  desc: 'Take one of our pictures, a color or your own photo, crop it to your screen and add words if you like.',
  icon: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z"/><path d="M14.5 6.5l3 3"/>',
};
const wallpaperResizer: ToolItem = {
  href: '/tools/wallpaper-resizer/',
  name: 'No-Crop Wallpaper Resizer',
  short: 'No-Crop Wallpaper Resizer',
  line: 'Keep the whole photo on screen',
  desc: 'Fit a photo to your screen. Fill the space around it with a gradient, blur, solid color, or frame.',
  icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="7" y="7.5" width="10" height="9" rx="1"/>',
};
const quotes: ToolItem = {
  href: '/motivation/create/',
  name: 'Quote Wallpaper Maker',
  short: 'Quote Wallpaper Maker',
  line: 'Your own words on a calm picture',
  desc: 'Write your own quote or reminder and set it on a calm picture, for a lock screen or a desktop.',
  icon: '<path d="M4 5.5h16M4 10h16M4 14.5h10M4 19h6"/>',
};
const calendar: ToolItem = {
  href: '/calendar/',
  name: 'Calendar Maker',
  short: 'Calendar Maker',
  line: 'A month on your phone or desktop',
  desc: 'Put any month of 2026 or 2027 on a picture, so the dates are always one glance away.',
  icon: '<rect x="3.25" y="4.75" width="17.5" height="15.5" rx="2.6"/><path d="M7.5 3v3.5M16.5 3v3.5M3.25 9.5h17.5"/>',
};
const visionBoard: ToolItem = {
  href: '/tools/vision-board-2027/',
  name: 'Vision Board Maker',
  short: 'Vision Board Maker',
  line: 'Your goals as a photo collage',
  desc: 'Collect 4, 6 or 9 photos of your plans for 2027 in one collage for a phone or desktop.',
  icon: '<rect x="3" y="3" width="8" height="8" rx="1.8"/><rect x="13" y="3" width="8" height="8" rx="1.8"/><rect x="3" y="13" width="8" height="8" rx="1.8"/><rect x="13" y="13" width="8" height="8" rx="1.8"/>',
};
const lockScreen: ToolItem = {
  href: '/tools/lock-screen-preview/',
  name: 'Lock Screen Preview',
  short: 'Lock Screen Preview',
  line: 'See a picture behind the clock first',
  desc: 'See a picture behind the clock of an iPhone or Android phone, check that the time is easy to read, and get a blurred copy for the home screen.',
  icon: '<rect x="6.5" y="2.75" width="11" height="18.5" rx="2.4"/><path d="M10 5.5h4M10.5 18.25h3"/>',
};
const depth: ToolItem = {
  href: '/tools/depth-effect-crop-checker/',
  name: 'Depth Effect Checker',
  short: 'Depth Effect Checker',
  line: 'Let a peak overlap the clock',
  desc: 'Place a mountain peak, a building or a person so that it slightly overlaps the lock screen clock.',
  icon: '<rect x="6.5" y="2.75" width="11" height="18.5" rx="2.4"/><path d="M9 8h6M8.5 16l3-4 1.8 2.2 1.2-1.4 1.5 2.2"/>',
};
const amoled: ToolItem = {
  href: '/tools/amoled-black-checker/',
  name: 'AMOLED Black Checker',
  short: 'AMOLED Black Checker',
  line: 'How much of a picture is pure black',
  desc: 'See how much of a picture is pure black, where OLED pixels switch off, and turn dark gray into real black.',
  icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor"/>',
};
const splitter: ToolItem = {
  href: '/tools/dual-monitor-splitter/',
  name: 'Dual-Monitor Splitter',
  short: 'Dual-Monitor Splitter',
  line: 'One picture across 2 or 3 screens',
  desc: 'Spread one picture across two or three monitors, even of different sizes. The edges of the monitors are taken into account.',
  icon: '<rect x="2.5" y="5" width="8.5" height="11" rx="1.8"/><rect x="13" y="5" width="8.5" height="11" rx="1.8"/><path d="M5.5 19h2.5M16 19h2.5"/>',
};
const customCropper: ToolItem = {
  href: '/tools/multi-monitor-cropper/',
  name: 'Multi-Monitor Cropper',
  short: 'Multi-Monitor Cropper',
  line: 'Line up screens of different sizes',
  desc: 'Crop any gallery wallpaper or local photo to mixed horizontal, vertical, phone + desktop, ultrawide, or triple-screen setups with live bezel and UI guides.',
  icon: '<rect x="2" y="6" width="11.5" height="9" rx="1.5"/><rect x="15.5" y="3.5" width="6.5" height="14" rx="1.5"/><path d="M14.5 5v12" stroke-dasharray="2 2"/>',
};
const organizer: ToolItem = {
  href: '/tools/desktop-icon-organizer/',
  name: 'Desktop Icon Organizer',
  short: 'Desktop Icon Organizer',
  line: 'Labeled areas for your icons',
  desc: 'A wallpaper with labeled areas such as Inbox, Projects and To-Do, so the icons on your desktop stay in order.',
  icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M15 12h6"/>',
};
const deskRgbMatcher: ToolItem = {
  href: '/tools/desk-rgb-theme-matcher/',
  name: 'Desk RGB Matcher',
  short: 'Desk RGB Matcher',
  line: 'Match your desk lights to a photo',
  desc: 'Extract 5 dominant HEX colors and a WCAG-tuned Windows 11/macOS accent, copy Govee, Philips Hue xy, WLED JSON, Razer Chroma, CSS and VS Code theme codes, and pair a matching phone wallpaper.',
  icon: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><circle cx="7.5" cy="9.5" r="1.4" fill="currentColor"/><circle cx="12" cy="9.5" r="1.4" fill="currentColor"/><circle cx="16.5" cy="9.5" r="1.4" fill="currentColor"/>',
};
const palette: ToolItem = {
  href: '/tools/wallpaper-color-palette/',
  name: 'Color Palette',
  short: 'Color Palette',
  line: 'Colors for desk lights and accents',
  desc: 'Get the five main colors of any picture as codes for your desk lights, Windows accent color or design work.',
  icon: '<circle cx="12" cy="12" r="8.5"/><g fill="currentColor"><circle cx="9.2" cy="10" r="1.1"/><circle cx="14.5" cy="9.5" r="1.1"/><circle cx="15.2" cy="14.2" r="1.1"/><circle cx="9.5" cy="14.8" r="1.1"/></g>',
};
const monitorPpiFinder: ToolItem = {
  href: '/tools/monitor-resolution-finder/',
  name: 'Monitor PPI Finder',
  short: 'Monitor PPI Finder',
  line: 'Find a sharp size for your monitor',
  desc: 'Pick any monitor or phone diagonal and resolution to calculate exact PPI, Retina viewing distance, blur-free HiDPI wallpaper size, and matched Day/Night OLED pairs.',
  icon: '<rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8.5 20h7M12 16.5v3.5M6.5 8.5h4M6.5 12h7M15.5 8.5l2 2-2 2"/>',
};
const printDpiChecker: ToolItem = {
  href: '/tools/print-dpi-checker/',
  name: 'Print Size Checker',
  short: 'Print Size Checker',
  line: 'See how large you can print a picture',
  desc: 'Check how large any 4K, 8K, or local wallpaper prints at 300 DPI or 150 DPI without pixelation, with live A4/A3/A2/24×36″ crop previews.',
  icon: '<rect x="5" y="3" width="14" height="18" rx="1.8"/><path d="M8.5 7.5h7M8.5 11.5h7M8.5 15.5h4.5"/>',
};
const screenSize: ToolItem = {
  href: '/tools/screen-resolution/',
  name: 'Screen Size Finder',
  short: 'Screen Size Finder',
  line: 'Your exact size and what fits it',
  desc: 'Shows the exact size of your screen at once, and which wallpapers fit it without blur.',
  icon: '<rect x="3" y="4.5" width="18" height="12.5" rx="2"/><path d="M8.5 20h7M12 17v3M8 9.5l-1.5 1.5L8 12.5M16 9.5l1.5 1.5L16 12.5"/>',
};

export const TOOL_GROUPS: ToolGroup[] = [
  { id: 'make', title: 'Make your own wallpaper', lead: 'Start from our pictures or your own photo.', tools: [maker, wallpaperResizer, quotes, calendar, visionBoard] },
  { id: 'phone', title: 'Check it on your phone', lead: 'See the result before you download it.', tools: [lockScreen, depth, amoled] },
  { id: 'desk', title: 'Fit a monitor', lead: 'Find the right size or split a picture across displays.', tools: [screenSize, splitter, customCropper, monitorPpiFinder] },
  { id: 'finish', title: 'Colors, icons and prints', lead: 'Match your desk or check a print.', tools: [palette, deskRgbMatcher, organizer, printDpiChecker] },
];

/** The splitter, already set up for a common desk. */
export const SPLITTER_SETUPS = [
  { href: '/tools/vertical-horizontal-wallpaper-splitter/', name: 'Vertical + Horizontal Splitter', desc: 'One monitor turned on its side', icon: '<rect x="2.5" y="7" width="12" height="8.5" rx="1.6"/><rect x="16.5" y="3.5" width="5" height="16" rx="1.6"/>' },
  { href: '/tools/mac-dual-monitor-wallpaper-splitter/', name: 'Mac Dual-Monitor Splitter', desc: 'A MacBook with an extra screen', icon: '<rect x="2.5" y="4" width="11" height="8.5" rx="1.6"/><rect x="14" y="11" width="7.5" height="5.5" rx="1.2"/><path d="M12.5 19h10.5M6 15.5h4"/>' },
  { href: '/tools/triple-monitor-splitter/', name: 'Triple-Monitor Splitter', desc: 'Three monitors in a row (48:9: 5760×1080, 7680×1440, 11520×2160)', icon: '<rect x="1.75" y="7" width="6.25" height="9" rx="1.3"/><rect x="8.9" y="7" width="6.25" height="9" rx="1.3"/><rect x="16" y="7" width="6.25" height="9" rx="1.3"/>' },
  { href: '/tools/stacked-monitor-wallpaper-splitter/', name: 'Stacked-Monitor Splitter', desc: 'One monitor above the other', icon: '<rect x="4" y="3" width="16" height="8" rx="1.6"/><rect x="6.5" y="13.5" width="11" height="6.5" rx="1.6"/>' },
];

/** Canonical tool name lookup keyed by route href (single source of truth across UI). */
export const CANONICAL_TOOL_NAMES: Readonly<Record<string, string>> = Object.fromEntries([
  ...TOOL_GROUPS.flatMap((g) => g.tools.map((t) => [t.href, t.name] as const)),
  ...SPLITTER_SETUPS.map((s) => [s.href, s.name] as const),
]);

export function getCanonicalToolName(href: string): string {
  const name = CANONICAL_TOOL_NAMES[href];
  if (!name) throw new Error(`Unknown tool route: ${href}`);
  return name;
}

/** Header menu. The maker has its own Create button there. */
export const MENU_TOOLS: ToolItem[] = [screenSize, lockScreen, amoled, palette];
