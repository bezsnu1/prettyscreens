export interface SplitterFaq {
  q: string;
  a: string;
}

export interface SplitterRelatedLink {
  href: string;
  label: string;
}

export interface SplitterPageDef {
  slug: string;
  url: string;
  breadcrumbLabel: string;
  defaultPreset: string;
  defaultBezel: number;
  defaultPickerTab: 'all' | '48-9' | '32-9' | '21-9' | '4k';
  title: string;
  description: string;
  h1: string;
  lead: string;
  webApplicationName: string;
  webApplicationDescription: string;
  quickAnswerLabel: string;
  quickAnswerText: string;
  gridHeading: string;
  gridHref: string;
  gridLinkText: string;
  faqId: string;
  faqs: ReadonlyArray<SplitterFaq>;
  relatedLinks: ReadonlyArray<SplitterRelatedLink>;
}

export const SPLITTER_PAGES: ReadonlyArray<SplitterPageDef> = [
  {
    slug: 'dual-monitor-splitter',
    url: '/tools/dual-monitor-splitter/',
    breadcrumbLabel: 'Dual-Monitor Splitter',
    defaultPreset: 'dual-1440p',
    defaultBezel: 0,
    defaultPickerTab: 'all',
    title: 'Dual-Monitor Wallpaper Splitter – Free 32:9 & Mixed Tool',
    description:
      'Split any 32:9 panorama or photo for 2-3 monitors on Mac & Windows. Mixed sizes, vertical+horizontal, bezel gap & ZIP export. 100% local.',
    h1: 'Dual-Monitor Wallpaper Splitter',
    lead: 'Cut a 32:9 panorama or any wide photo into one wallpaper file per monitor. Drag the picture into place, allow for the frame between the screens, and download it all in one ZIP.',
    webApplicationName: 'Dual-Monitor Wallpaper Splitter',
    webApplicationDescription:
      'Free browser tool to split panoramic wallpapers across 2 or 3 identical or mixed-resolution monitors with PPI physical-size matching, bezel-gap compensation, and lossless ZIP export.',
    quickAnswerLabel: 'How to apply split wallpapers on Windows 11 & macOS',
    quickAnswerText:
      'Export your screens as a single ZIP archive and unzip the numbered files. On Windows 11, open Settings -> Personalization -> Background, click Browse photos to load each image into Recent images, then right-click each thumbnail and choose Set for monitor 1 or Set for monitor 2 with fit set to Fill (or download the Single Span file for identical monitors and choose Span). On macOS, open System Settings -> Wallpaper, turn off Show on all Spaces, and assign each monitor its matching file.',
    gridHeading: 'Recommended native 32:9 dual-monitor panoramas',
    gridHref: '/devices/dual-monitor/',
    gridLinkText: 'All Dual-Monitor 32:9 →',
    faqId: 'dual-splitter-core-faq-heading',
    faqs: [
      {
        q: 'Should I download separate per-monitor files or a Single Span image?',
        a: 'If you use macOS or run two monitors with different resolutions, orientations, or physical heights, always export separate per-monitor files (ZIP) and apply them individually. Only choose a Single Span image on Windows 11 when both monitors have the exact same pixel resolution and sit level side by side.',
      },
      {
        q: 'How much Bezel Gap should I set between two side-by-side monitors?',
        a: 'For slim modern monitor bezels placed flush together, 40 to 72 pixels usually hides the combined plastic seam cleanly at 1440p, while thicker frames or angled monitors look most natural around 80 to 120 pixels. Drag the slider until diagonal lines and mountain ridges pass smoothly behind your physical frames.',
      },
      {
        q: 'Are my uploaded photos sent to a server or watermarked?',
        a: 'Never. All cropping, PPI scaling, bezel-gap math, and ZIP packaging run inside your browser. Your personal photos never leave your device, and every PNG or JPG export is completely free of watermarks.',
      },
      {
        q: 'What source resolution keeps a dual-monitor wallpaper sharp?',
        a: 'Add the horizontal widths of your monitors together: dual 1080p needs at least 3840x1080, dual 1440p needs 5120x1440, and dual 4K looks best from 7680px wide masters or calm low-detail atmospheric scenes. Check the live sharpness badge above the preview before exporting.',
      },
    ],
    relatedLinks: [
      { href: '/tools/multi-monitor-cropper/', label: 'Custom Multi-Monitor Studio' },
      { href: '/tools/vertical-horizontal-wallpaper-splitter/', label: 'Vertical + Horizontal Splitter' },
      { href: '/tools/mac-dual-monitor-wallpaper-splitter/', label: 'Mac Dual-Monitor Splitter' },
      { href: '/tools/triple-monitor-splitter/', label: 'Triple-Monitor Splitter' },
      { href: '/tools/stacked-monitor-wallpaper-splitter/', label: 'Stacked Monitor Splitter' },
      { href: '/tools/screen-resolution/', label: 'Check Screen Resolution' },
      { href: '/devices/dual-monitor/', label: 'Dual-Monitor 32:9 Hub' },
      { href: '/devices/triple-monitor/', label: 'Triple-Monitor 48:9 Hub' },
      { href: '/resolution/5120x1440/', label: '5120×1440 Panoramas' },
      { href: '/guides/5120x1440-super-ultrawide-setup-scaling-guide/', label: '5120×1440 Scaling Guide' },
      { href: '/guides/dual-vs-triple-monitor-wallpaper-setup-guide/', label: 'Dual vs Triple Bezel Guide' },
      { href: '/guides/dual-monitor/', label: 'Mixed Monitor & Bezel Guide' },
      { href: '/dark/', label: 'Dark Mode Wallpapers' },
      { href: '/category/nature/', label: 'Nature Panoramas' },
    ],
  },
  {
    slug: 'vertical-horizontal-wallpaper-splitter',
    url: '/tools/vertical-horizontal-wallpaper-splitter/',
    breadcrumbLabel: 'Vertical + Horizontal Splitter',
    defaultPreset: 'vh-27-1440p-24-1080p-vertical',
    defaultBezel: 48,
    defaultPickerTab: '4k',
    title: 'Vertical + Horizontal Wallpaper Splitter – Mixed Monitors',
    description:
      'Align one continuous wallpaper across a horizontal main screen and vertical side monitor with physical size matching and bezel gap. 100% local.',
    h1: 'Vertical + Horizontal Dual-Monitor Wallpaper Splitter',
    lead: 'Run one picture across a normal main monitor and a side screen turned upright. Enter the screen sizes in inches and line the two halves up, so the horizon stays level.',
    webApplicationName: 'Vertical + Horizontal Dual-Monitor Wallpaper Splitter',
    webApplicationDescription:
      'Free browser-based wallpaper splitter designed for horizontal-plus-vertical dual-monitor setups, matching physical PPI scale, vertical desk offset, and bezel gaps without uploading files.',
    quickAnswerLabel: 'How to align a horizontal + vertical monitor setup',
    quickAnswerText:
      'Enter each screen\'s pixel dimensions (such as 2560x1440 landscape + 1080x1920 portrait) and optional physical diagonal inches (for example 27" and 24"), swap Left/Right to match which side your vertical monitor stands on, and slide Vertical Offset until the preview frames match your desk height. Download the ZIP archive and assign each native crop separately in Fill mode on Windows 11 or Fill Screen on macOS—never use Windows Span on mixed orientations.',
    gridHeading: 'Tall-headroom 4K masters ideal for horizontal + vertical splits',
    gridHref: '/resolution/3840x2160/',
    gridLinkText: 'All 4K UHD Wallpapers →',
    faqId: 'vh-splitter-faq-heading',
    faqs: [
      {
        q: 'Why does Windows Span mode break on a horizontal plus vertical monitor setup?',
        a: 'Windows Span treats your entire multi-monitor layout as one giant bounding rectangle with thousands of invisible pixels above and below your landscape screen. Applying a single spanned file stretches and clips the photo wildly, whereas exporting two separate pre-aligned crops in Fill mode preserves 1:1 sharpness on both displays.',
      },
      {
        q: 'How do I keep the horizon level between a 27-inch 1440p monitor and a 24-inch 1080p vertical screen?',
        a: 'A 27-inch 1440p panel runs at roughly 109 PPI while a 24-inch 1080p panel runs at 92 PPI, so raw pixel crops make objects look larger on the 24-inch display. Enter both diagonal sizes in inches so the splitter scales each crop to real physical centimeters, then adjust Vertical Offset to match how high the portrait monitor sits on its arm.',
      },
      {
        q: 'Can I put my vertical monitor on the left side instead of the right?',
        a: 'Yes. Click Swap (or Rotate 90° on Monitor 1) so the tall 9:16 portrait frame sits on the left and your main 16:9 or 21:9 horizontal screen sits on the right before dragging the image into position.',
      },
      {
        q: 'What kind of source image works best for a landscape + portrait split?',
        a: 'Because a rotated 1920px or 2560px tall side monitor requires plenty of vertical headroom, high-resolution 4K UHD (3840x2160) or 5K photographs with open sky above and deep foreground below give the cleanest crop across both screens without soft upscaling.',
      },
    ],
    relatedLinks: [
      { href: '/tools/multi-monitor-cropper/', label: 'Custom Multi-Monitor Studio' },
      { href: '/tools/dual-monitor-splitter/', label: 'Core Dual-Monitor Splitter' },
      { href: '/guides/mixed-horizontal-vertical-monitor-wallpaper-windows-11/', label: 'Mixed Horizontal + Vertical (Win 11)' },
      { href: '/guides/match-dual-vertical-horizontal-monitor-wallpapers/', label: 'Vertical + Horizontal Matching Guide' },
      { href: '/guides/vertical-portrait-monitor-wallpapers/', label: 'Vertical Monitor Guide' },
      { href: '/guides/3440x1440-vs-3840x1600-ultrawide-wallpaper-comparison/', label: '3440×1440 vs 3840×1600 Guide' },
      { href: '/guides/minimalist-desk-setup-wallpaper-matching/', label: 'Minimalist Desk Matching Guide' },
      { href: '/resolution/3840x2160/', label: 'True 4K UHD Wallpapers' },
      { href: '/minimal/', label: 'Minimalist Wallpapers' },
      { href: '/tools/screen-resolution/', label: 'Detect Display Resolution' },
    ],
  },
  {
    slug: 'mac-dual-monitor-wallpaper-splitter',
    url: '/tools/mac-dual-monitor-wallpaper-splitter/',
    breadcrumbLabel: 'Mac Dual-Monitor Splitter',
    defaultPreset: 'macbook-14-plus-27-4k',
    defaultBezel: 56,
    defaultPickerTab: '32-9',
    title: 'Mac Dual-Monitor Wallpaper Splitter – MacBook + 4K Screen',
    description:
      'Fix missing macOS Span mode. Cut one panorama into exact MacBook Retina and external 4K or 1440p wallpapers with physical scale alignment.',
    h1: 'Mac & MacBook Dual-Monitor Wallpaper Splitter',
    lead: "Put one wide picture across two Mac displays, or a MacBook beside a monitor. macOS has no Span option, so this tool cuts the picture into one file per screen.",
    webApplicationName: 'Mac Dual-Monitor Wallpaper Splitter',
    webApplicationDescription:
      'Client-side macOS dual-monitor wallpaper splitter supporting MacBook Air/Pro Liquid Retina physical pixel grids paired with external 4K, 5K, or 1440p monitors.',
    quickAnswerLabel: 'How to span one wallpaper across two displays on macOS',
    quickAnswerText:
      'Because macOS Sequoia and Sonoma have no built-in Span wallpaper option, export your Left and Right Retina crops as a ZIP archive here and unzip them into a permanent folder (such as ~/Pictures/Wallpapers). Open System Settings -> Wallpaper, switch Show on all Spaces OFF first, click each display thumbnail at the top of the window, add its matching image via Add Photo -> Choose, and set both displays to Fill Screen.',
    gridHeading: 'Notch-clean 32:9 panoramas for MacBook & dual Mac setups',
    gridHref: '/devices/macbook-pro/',
    gridLinkText: 'MacBook Pro Retina Hub →',
    faqId: 'mac-splitter-faq-heading',
    faqs: [
      {
        q: 'Why does macOS show a smaller resolution like 1512×982 or 1920×1080 in System Settings?',
        a: "macOS Displays reports logical UI scaling ('Looks like 1512×982' or 'Looks like 2560×1440') rather than the physical panel grid, while the wallpaper engine renders at full Retina backing pixels. Use our MacBook 14\" (3024×1964), MacBook 16\" (3456×2234), or 4K (3840×2160) presets so every physical pixel stays razor sharp.",
      },
      {
        q: 'How do I match physical image scale between a 14-inch MacBook Pro and a 27-inch external monitor?',
        a: 'A 14.2-inch MacBook screen sits at 254 PPI, far denser than a 27-inch 4K (163 PPI) or 1440p (109 PPI) display. Enabling physical diagonal inches (14.2" + 27") scales the laptop crop to true physical size so horizons and coastlines line up at eye level across your laptop stand and monitor.',
      },
      {
        q: 'Why did my second Mac monitor revert to the default wallpaper when switching Mission Control Spaces?',
        a: 'When Show on all Spaces is turned ON, macOS overwrites every connected monitor with a single image; when it is OFF, newly created virtual Desktops start with the system default until assigned. Turn Show on all Spaces OFF before assigning your left and right files, or remove extra unused Spaces in Mission Control.',
      },
      {
        q: 'Where should I save split wallpaper files on a Mac so they stay applied after reboot?',
        a: 'Move the unzipped PNG or JPG files out of Downloads or mounted temporary folders into a permanent folder like Pictures/Wallpapers before selecting them in System Settings -> Wallpaper, preventing macOS from losing the file path after sleep or restart.',
      },
    ],
    relatedLinks: [
      { href: '/tools/multi-monitor-cropper/', label: 'Custom Multi-Monitor Studio' },
      { href: '/guides/mixed-resolution-bezel-wallpaper-setup-macos/', label: 'Mixed-Resolution macOS Guide' },
      { href: '/guides/macos-dual-monitor-span-wallpaper-fix/', label: 'macOS Dual-Monitor Span Fix' },
      { href: '/guides/minimalist-desk-setup-wallpaper-matching/', label: 'Minimalist Desk Matching Guide' },
      { href: '/devices/macbook-pro/', label: 'MacBook Pro 14" & 16" Hub' },
      { href: '/devices/macbook-air/', label: 'MacBook Air 13" & 15" Hub' },
      { href: '/guides/macos/', label: 'macOS Wallpaper Setup Guide' },
      { href: '/guides/mac-menu-bar-notch-wallpaper/', label: 'Hide MacBook Camera Notch' },
      { href: '/category/architecture/', label: 'Architecture Gallery' },
      { href: '/tools/dual-monitor-splitter/', label: 'All Multi-Monitor Layouts' },
    ],
  },
  {
    slug: 'triple-monitor-splitter',
    url: '/tools/triple-monitor-splitter/',
    breadcrumbLabel: 'Triple-Monitor Splitter',
    defaultPreset: 'triple-1080p',
    defaultBezel: 0,
    defaultPickerTab: '32-9',
    title: 'Triple-Monitor Wallpaper Splitter – 5760×1080 & 7680×1440',
    description:
      'Free browser tool to split wide wallpapers across 3 monitors (5760×1080, 7680×1440, 11520×2160) with bezel gap and drag framing. No uploads.',
    h1: 'Triple-Monitor Wallpaper Splitter',
    lead: 'Cut one 48:9 panorama for three monitors side by side: 5760×1080, 7680×1440, 11520×2160, or a center screen flanked by upright wings. Both frame seams are accounted for.',
    webApplicationName: 'Triple-Monitor Wallpaper Splitter',
    webApplicationDescription:
      '100% client-side triple-monitor wallpaper splitter for 5760x1080, 7680x1440, 11520x2160, and mixed PLP 3-screen setups with dual bezel-gap trim and single-click ZIP download.',
    quickAnswerLabel: 'How to set a 3-screen wallpaper on Windows 11 & macOS',
    quickAnswerText:
      'Select Triple 1080p (5760×1080), Triple 1440p (7680×1440), Triple 4K (11520×2160), or PLP Triple with rotated portrait wings, adjust Bezel Gap so straight lines pass naturally behind both frame seams, then open Export options and click Download All (.ZIP). On Windows 11, either apply the Single Span export in Span mode for three identical aligned screens, or browse all three numbered crops and right-click each thumbnail to Set for monitor 1, 2, and 3 in Fill mode.',
    gridHeading: 'Native 48:9 & super-wide 32:9 panoramas ready for 3-screen splitting',
    gridHref: '/devices/triple-monitor/',
    gridLinkText: 'All Triple-Monitor 48:9 →',
    faqId: 'triple-splitter-faq-heading',
    faqs: [
      {
        q: 'What combined wallpaper resolution do three monitors require?',
        a: 'Three Full HD 1080p monitors span 5760×1080 (48:9), three QHD 1440p monitors span 7680×1440, and three 4K UHD panels reach 11520×2160. When your source image is narrower than 7680px, choose atmospheric mountain horizons, dark OLED minimalism, or deep-space scenes that remain clean at mild zoom.',
      },
      {
        q: 'Can I split a wallpaper for a center ultrawide or 16:9 screen flanked by two vertical monitors?',
        a: "Yes. Pick the PLP Triple preset (or click Rotate 90° on Monitor 1 and Monitor 3) while keeping Monitor 2 (Center) at 2560×1440 or 3440×1440. Exporting the 3-file ZIP lets Windows 11 and macOS fill a PLP ('Tie-Fighter') desk cleanly with zero distortion.",
      },
      {
        q: 'Why does downloading a single ZIP work better than clicking three separate downloads?',
        a: 'Modern browsers like Chrome, Edge, and Safari often block or prompt when a page triggers three simultaneous file downloads. Our local ZIP packager bundles 01-left, 02-center, and 03-right plus quick setup notes into one instant download with zero server uploads.',
      },
      {
        q: 'How do I stop my triple-monitor horizon from stepping up or down in Windows 11?',
        a: 'If you use a Single Span file, open Windows Settings -> System -> Display and snap boxes 1, 2, and 3 to the exact same vertical baseline. If your side wings sit physically higher or lower on monitor arms, export the 3 separate files with Vertical Offset applied and set each screen to Fill.',
      },
    ],
    relatedLinks: [
      { href: '/devices/triple-monitor/', label: 'Triple-Monitor 48:9 Hub' },
      { href: '/tools/multi-monitor-cropper/', label: 'Custom Multi-Monitor Studio' },
      { href: '/guides/dual-vs-triple-monitor-wallpaper-setup-guide/', label: 'Dual vs Triple Monitor Guide' },
      { href: '/guides/triple-monitor-wallpaper-setup-guide/', label: 'Triple-Monitor Setup Guide' },
      { href: '/guides/triple-monitor-48x9-resolutions/', label: '48:9 Resolutions (5760 to 11520)' },
      { href: '/guides/sim-racing-triple-monitor-wallpaper-setup/', label: 'Sim Racing 3-Screen Guide' },
      { href: '/tools/dual-monitor-splitter/', label: '2-Monitor Wallpaper Splitter' },
      { href: '/tools/vertical-horizontal-wallpaper-splitter/', label: 'Vertical + Horizontal Splitter' },
      { href: '/devices/dual-monitor/', label: '32:9 Dual-Monitor Hub' },
      { href: '/resolution/5120x1440/', label: '5120×1440 Downloads' },
      { href: '/ultrawide/', label: '21:9 Ultrawide Gallery' },
      { href: '/category/space/', label: 'Space Category' },
      { href: '/category/cars/', label: 'Cars Category' },
    ],
  },
  {
    slug: 'stacked-monitor-wallpaper-splitter',
    url: '/tools/stacked-monitor-wallpaper-splitter/',
    breadcrumbLabel: 'Stacked Monitor Splitter',
    defaultPreset: 'stacked-dual-1440p',
    defaultBezel: 40,
    defaultPickerTab: '4k',
    title: 'Stacked Monitor Wallpaper Splitter – Top & Bottom Screens',
    description:
      'Split one crisp wallpaper across stacked top-and-bottom monitors or laptop-under-display setups with gap compensation. Free, 100% in browser.',
    h1: 'Stacked Monitor Wallpaper Splitter (Top & Bottom)',
    lead: 'Cut a tall or 4K picture into a top and a bottom wallpaper, for two monitors one above the other or a laptop below your main screen.',
    webApplicationName: 'Stacked Monitor Wallpaper Splitter',
    webApplicationDescription:
      'Local browser tool to split wallpapers vertically across stacked top-and-bottom dual monitors or laptop-under-monitor desks with horizontal bezel-gap and PPI compensation.',
    quickAnswerLabel: 'How to apply top & bottom stacked monitor wallpapers',
    quickAnswerText:
      'Pick Stacked 1440p or Stacked Monitor + Laptop, set the horizontal Bezel Gap between your upper and lower frames, and download the 2-file ZIP archive. On Windows 11, first verify in Settings -> System -> Display that Monitor 2 is positioned directly above Monitor 1, then in Personalization -> Background right-click the Top and Bottom thumbnails to assign each screen in Fill mode. On macOS, disable Show on all Spaces in System Settings -> Wallpaper and assign Top and Bottom per display.',
    gridHeading: 'Crisp 4K UHD backgrounds with vertical headroom for stacked monitors',
    gridHref: '/resolution/3840x2160/',
    gridLinkText: 'All 4K UHD Wallpapers →',
    faqId: 'stacked-splitter-faq-heading',
    faqs: [
      {
        q: 'What source image dimensions work best for two vertically stacked monitors?',
        a: 'Two stacked 1440p screens cover 2560×2880 total pixels (almost a 1:1 square), while a laptop below a 4K monitor reaches over 3000px tall. High-resolution 4K UHD landscapes (3840×2160) or tall QHD+ portrait photographs (1440×3120) with rich sky-to-foreground depth crop far more sharply than thin 32:9 strips.',
      },
      {
        q: 'How do I align a smaller laptop screen centered underneath a 27-inch or 34-inch monitor?',
        a: 'Select the Stacked Monitor + Laptop preset (or enter your upper monitor and lower laptop resolutions plus physical diagonal inches, such as 34" above 14"). Matching physical PPI ensures trees, architecture, or starfields stay the same real-world width as your eyes move down from the external display to the laptop.',
      },
      {
        q: 'Why does there need to be a horizontal bezel gap on stacked displays?',
        a: 'Stacked setups usually combine a thicker bottom chin bezel on the upper monitor with the top bezel or webcam housing on the lower screen—often 15 to 30 mm of physical plastic. Trimming 40 to 90 px horizontally hides that dead band so vertical architecture and waterfalls connect naturally.',
      },
      {
        q: 'Does this stacked splitter upload my files or require an account?',
        a: 'No. Every crop and ZIP export runs inside your own browser: nothing is uploaded, and there is no sign-up and no watermark.',
      },
    ],
    relatedLinks: [
      { href: '/tools/multi-monitor-cropper/', label: 'Custom Multi-Monitor Studio' },
      { href: '/tools/dual-monitor-splitter/', label: 'Side-by-Side Dual Splitter' },
      { href: '/tools/mac-dual-monitor-wallpaper-splitter/', label: 'MacBook + External Splitter' },
      { href: '/guides/dual-vs-triple-monitor-wallpaper-setup-guide/', label: 'Dual vs Triple Monitor Guide' },
      { href: '/guides/minimalist-desk-setup-wallpaper-matching/', label: 'Minimalist Desk Matching Guide' },
      { href: '/resolution/3840x2160/', label: '4K UHD (3840×2160) Gallery' },
      { href: '/dark/', label: 'Dark Mode Wallpapers' },
      { href: '/tools/screen-resolution/', label: 'Screen Resolution Finder' },
    ],
  },
];

export function getSplitterPage(slug: string): SplitterPageDef {
  const found = SPLITTER_PAGES.find((p) => p.slug === slug);
  if (!found) throw new Error(`Unknown splitter page slug: ${slug}`);
  return found;
}
