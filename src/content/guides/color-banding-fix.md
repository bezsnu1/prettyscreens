---
title: "Wallpaper Color Banding? How to Fix Stripes in Dark Gradients"
description: "Why dark skies and smooth gradients show steps or stripes on Windows, macOS, OLED phones, and 8-bit monitors, plus exact steps to fix banding."
h1: "Wallpaper color banding? How to fix stripes in dark gradients"
lead: "Have you ever set a smooth night sky, misty dawn, or dark minimalist wallpaper and noticed harsh steps or concentric rings across the background instead of a smooth fade? That stair-stepping effect is called <strong>color banding</strong>. It shows up most often in dark blues, deep grays, twilight skies, and subtle gradients on both desktop monitors and OLED phones."
breadcrumb: "Color banding in wallpapers"
group: "Tips"
badge: "Fix"
indexTitle: "Wallpaper Color Banding? How to Fix Stripes in Dark Gradients"
summary: "Why night skies and smooth gradients show stripes on Windows, OLED phones and 8-bit displays, and how to fix them."
order: 62
article:
  headline: "Wallpaper Color Banding? How to Fix Stripes in Dark Gradients"
  description: "Why dark skies and smooth gradients show ugly steps or stripes on Windows, macOS, OLED phones and 8-bit monitors, and exact steps to fix wallpaper color banding."
picks:
  mode: "grid"
  sectionId: "clean-dark-heading"
  heading: "Clean dark 4K wallpapers with smooth shadows"
  href: "/dark/"
  linkText: "All dark wallpapers →"
  queries:
    - pool: "browse"
      orientation: "landscape"
      minWidth: 3840
      categories: ["dark"]
      tags: ["amoled", "dark"]
      categoriesOrTags: true
      limit: 6
llmsTitle: "Color Banding Fix"
llmsSummary: "Eliminating gradient stepping on dark 4K and OLED wallpapers"
llmsOrder: 11
---

Color banding almost never means your monitor is broken. It usually comes from one of four things: heavy file compression, an 8-bit display signal, a mismatched color profile, or Windows recompressing your background behind the scenes. Work through the fixes below in order.

## Step 1: Start with a clean, high-resolution file

Every extra round of JPEG compression throws away subtle brightness steps in shadows, turning a smooth sky into visible blocks.

- **Download the full-size image directly on the device you use.** Sending a wallpaper through messaging apps strips fine tonal detail.
- **Avoid double-saving or screenshots.** Always use the original file from the **Download** button or **More sizes** rather than saving a thumbnail. For more on how compression affects clarity, see our [wallpaper file formats guide](/guides/wallpaper-file-formats/) and [blurry wallpaper fix](/guides/blurry-wallpaper-fix/).

## Step 2: Stop Windows from recompressing your desktop wallpaper

By default, Windows 10 and Windows 11 re-save JPEG wallpapers at roughly 85% quality in a hidden cache (`TranscodedWallpaper`). On dark gradients, that extra compression pass creates obvious banding even when the original photo is clean.

1. **Quick fix without editing settings:** convert the wallpaper to a **PNG** file (using Photos, Paint, or Preview) and set the PNG as your background. Windows applies far less aggressive lossy compression to PNG sources.
2. **Optional Windows registry tweak for JPEG files:** open `regedit`, go to `HKEY_CURRENT_USER\Control Panel\Desktop`, create a 32-bit DWORD named `JPEGImportQuality`, set its decimal value to `100`, and sign out and back in.

## Step 3: Enable 10-bit color and full RGB range on your monitor

Standard 8-bit color only provides 256 shades per channel. Across a wide 27-inch or 34-inch monitor, a dark gray-to-black gradient has very few brightness steps available, so transitions become visible.

1. **Windows (NVIDIA / AMD / Intel):** open your graphics control panel, go to **Display → Change resolution** (or **Display → Color Depth**), and switch **Output color depth** from `8 bpc` to **10 bpc** if your display supports it.
2. **Set Output dynamic range to Full (0–255):** HDMI connections frequently default to **Limited (16–235)**, which crushes dark tones and makes banding much worse.
3. **Check Windows HDR and Night Light:** turning on HDR on a non-HDR or entry-level screen often causes washed-out shadows and stepped gradients. For full monitor tuning, see our [4K monitor settings guide](/guides/best-4k-monitor-settings/). If colours look pale rather than striped, read [why wallpaper colours look washed out](/guides/wallpaper-colors-look-washed-out/).

## Step 4: Check OLED phone brightness and display modes

Phones with OLED and AMOLED panels can show faint banding or dark gray blotches at very low screen brightness (0% to 15%), especially on near-black grays (`#0c0c10` to `#1c1c22`) rather than pure black (`#000000`).

- **Pick true black over muddy dark gray.** On OLED displays, `#000000` pixels turn off completely instead of trying to render dim near-black steps. Browse our [pure black AMOLED wallpapers](/amoled/) for clean night setups, and read [how AMOLED wallpapers affect battery](/guides/amoled-battery/).
- **Check Extra Dim and color mode on Android:** turning off **Extra Dim** or switching from a heavily boosted vivid mode to **Natural** often smooths out shadow transitions immediately.
- **Turn off lock screen dimming overlays when testing:** iOS Focus dimming and Android dark-theme wallpaper dimming compress the darkest shades into fewer steps.

## Step 5: Choose photos with subtle natural grain

Ultra-smooth synthetic gradients expose every limit of 8-bit displays. Real photography with fine natural texture (like mist, snow, stone, film grain, or soft starfields) acts as built-in dithering, hiding tonal steps naturally across every screen.

If a wallpaper still shows harsh bands when zoomed to 100% in your browser, the issue is in the source file itself. [Let us know the page link](/contact/) so we can replace it, or explore our [dark wallpapers](/dark/) and [native 4K collection](/resolution/3840x2160/) built from sharp photography.
