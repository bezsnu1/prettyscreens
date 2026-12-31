---
title: "125% or 150% Display Scaling: Pick Native 4K Pixels"
description: "See how Windows 150% scaling and macOS 'Looks like' sizes treat your wallpaper, which file size stays sharp, and how to fix soft backgrounds."
h1: "Display scaling and wallpapers: why a 4K image can still look soft"
lead: "You bought a 4K monitor, downloaded a 4K wallpaper, and the desktop still looks a little dull. Many people blame the 125% or 150% scaling setting. That is almost never the cause. Here is what scaling really does, and what to check instead."
breadcrumb: "Display scaling"
group: "Tips"
badge: "Tips · 4 min"
indexTitle: "Display Scaling and Wallpapers: Why 4K Looks Soft"
summary: "What 125% or 150% scaling really changes, five true causes of a soft wallpaper and a two-minute check to fix it."
order: 38
picks:
  mode: "grid"
  sectionId: "picks-heading"
  heading: "Sharp 4K backgrounds to test with"
  href: "/4k/"
  linkText: "All 4K wallpapers →"
  queries:
    - pool: "picks"
      orientation: "landscape"
      minWidth: 3840
      limit: 6
quickAnswer: "Display scaling changes the size of text, icons and windows. Windows still draws your wallpaper at the screen's full physical resolution at 125%, 150% or 200%. A Mac may resize the finished desktop a little to fit the panel, but it still needs a large file. For a 4K screen, always download 3840x2160 or larger, whatever your scaling setting is."
faqId: "display-scaling-faq-heading"
faqs:
  - q: "If my 4K monitor uses 150% scaling in Windows 11, should I download a 2560x1440 or 3840x2160 wallpaper?"
    a: "Always download the full 3840x2160 (4K) wallpaper. Windows draws the desktop background directly on the physical 3840x2160 pixel grid; a 2560x1440 file gets stretched by 50% and loses fine sharpness."
  - q: "Why does macOS say 'Looks like 1440p' or '1512x982' on a Retina display?"
    a: "The 'Looks like' sizes count points, not pixels. macOS draws two pixels for each point, so 'Looks like 2560x1440' is drawn at 5120x2880 and then fitted to the panel. Choose a wallpaper about twice the 'Looks like' size, and at least 3840x2160."
  - q: "How do I handle wallpapers across two monitors with different scaling percentages?"
    a: "Assign an individual wallpaper matched to each monitor's native physical resolution in Windows Personalization -> Background (right-click -> Set for monitor 1 / 2) or macOS System Settings -> Wallpaper instead of stretching one single low-resolution file across both."
---

## What display scaling changes (and what it does not)

Scaling in Windows (*Settings → System → Display → Scale*) makes text, icons and windows larger so they stay readable on a dense screen. It does not shrink or stretch your wallpaper. The background is drawn at the full pixel size of the panel, so a 3840×2160 monitor at 150% scaling still shows a 3840×2160 wallpaper, pixel for pixel. macOS works a little differently. It draws the whole desktop at twice the "Looks like" size, then fits the result to the panel. The wallpaper still needs a large file, so choose at least 3840×2160 there too.

So when a wallpaper looks soft, the reason is one of the things below, not the percentage you picked.

## Five real reasons a 4K wallpaper looks soft

1. **The file is smaller than the screen.** A 1920×1080 image on a 3840×2160 panel is enlarged by two, which always looks blurry. Check your real physical pixel size with our [Screen Resolution Finder](/tools/screen-resolution/) or the [screen resolution guide](/guides/screen-resolutions/) and download that size or larger.
2. **The wrong fit mode.** *Stretch* and *Tile* distort or repeat the picture. Choose **Fill** on Windows or **Fill Screen** on macOS, as described in the [Windows 11 guide](/guides/windows-11/).
3. **The screen is not running at its native resolution.** If a 4K monitor is set to 2560×1440 in the display settings, everything, including the wallpaper, is resampled by the monitor and looks fuzzy. The setting marked "(Recommended)" is the native one.
4. **Windows recompresses the image.** Windows saves a JPEG copy of your wallpaper at reduced quality, which can add banding to dark gradients. A PNG is widely reported to avoid this, and the [Wallpaper Maker](/create/) exports lossless PNG files. The [Windows sharpness guide](/guides/windows-dpi-scaling-sharp-wallpaper-guide/) also covers the registry fix.
5. **Scaled apps, not the wallpaper.** Some older programs are stretched by Windows at 125% or 150% and their text looks blurry. If only the app windows are soft and the desktop behind them is sharp, right-click the program, open *Properties → Compatibility → Change high DPI settings* and choose application scaling.

## A two-minute check

1. Open *Display settings* and confirm the resolution says "Recommended".
2. Press <kbd>Win</kbd> + <kbd>D</kbd> to show the bare desktop and look at a detailed area of the wallpaper from normal distance.
3. Open the wallpaper's own page here and zoom to 100%. If it is sharp there, the file is fine and the cause is one of the settings above.
4. Re-apply the picture with **Fill** and, if the gradient looks banded, try a PNG exported from the [Wallpaper Maker](/create/).

## Multiple monitors with different scaling

A laptop at 150% next to a 1080p monitor at 100% is common. Each screen gets its own wallpaper, drawn at that screen's own pixel size, so pick the right file per monitor rather than one huge image. The [dual-monitor guide](/guides/dual-monitor/) walks through it.

## Where to go next

If the picture itself seems blurry or stretched, start with the [blurry wallpaper fix](/guides/blurry-wallpaper-fix/). For colour, HDR and Retina notes, see the [4K monitor settings guide](/guides/best-4k-monitor-settings/), and browse the [4K wallpapers](/4k/) when you are ready for a fresh background. If it happens only inside a virtual machine, see how to [fix the wallpaper size in a VM](/guides/remote-desktop-virtual-machine-wallpaper/).
