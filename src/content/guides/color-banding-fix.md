---
title: "Fix Wallpaper Color Banding & Dark Gradient Stripes"
description: "Stop ugly rings and stripes in dark skies and smooth wallpaper gradients on Windows 11, macOS, OLED monitors, and phones with 10-bit and PNG fixes."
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
quickAnswer: "Color banding (visible rings or steps in dark skies and smooth gradients) usually comes from a compressed copy of the picture, the extra JPEG compression Windows adds to backgrounds, or an 8-bit or Limited RGB signal. Download the original file again, save it as PNG before you set it on Windows, and set your graphics driver to Full RGB, with 10-bit color if your screen supports it."
faqs:
  - q: "Why does a smooth dark wallpaper look fine in my browser but banded on my Windows desktop?"
    a: "Windows is reported to save its own copy of a JPG background at about 85% quality, in a file called TranscodedWallpaper. Saving the wallpaper as PNG before you set it is the usual way to avoid that extra pass. The other is to create the DWORD JPEGImportQuality with the value 100 in HKCU\\Control Panel\\Desktop. Back up that registry key first with File → Export, and delete the value to undo the change."
  - q: "How do I fix gradient banding on an external monitor connected via HDMI or DisplayPort?"
    a: "Open NVIDIA Control Panel, AMD Software or Intel's graphics app and set the output range to Full (0-255) instead of Limited (16-235). Choose 10 bpc color depth if your display offers it. If the monitor has its own HDMI range or black level option, set it to match."
  - q: "Why do dark gradients show faint rings on OLED phones at very low bedtime brightness?"
    a: "At very low brightness an OLED panel shows near-black greys with very little light, so small differences between those greys can appear as rings or blotches. Pure black (#000000) pixels are simply off. A true black wallpaper, or a photo with natural grain, hides the effect."
faqId: "color-banding-faq-heading"
---

Color banding almost never means your monitor is broken. It usually comes from one of four things: heavy file compression, an 8-bit display signal, a mismatched color profile, or Windows recompressing your background behind the scenes. Work through the fixes below in order.

## Step 1: Start with a clean, high-resolution file

Every extra round of JPEG compression throws away subtle brightness steps in shadows, turning a smooth sky into visible blocks.

- **Download the full-size image directly on the device you use.** Sending a wallpaper through messaging apps strips fine tonal detail.
- **Avoid double-saving or screenshots.** Always use the original file from the **Download** button or **More sizes** rather than saving a thumbnail. For more on how compression affects clarity, see our [wallpaper file formats guide](/guides/wallpaper-file-formats/) and [blurry wallpaper fix](/guides/blurry-wallpaper-fix/).

## Step 2: Stop Windows from recompressing your desktop wallpaper

Windows 10 and Windows 11 are reported to save their own copy of a JPEG wallpaper at about 85% quality (`TranscodedWallpaper`). On dark gradients that extra pass can add banding even when the original photo is clean.

1. **Quick fix without editing settings:** convert the wallpaper to a **PNG** file (open it in Paint and choose **Save as → PNG picture**) and set the PNG as your background. This avoids the JPEG quality setting. Start from the original download, because a PNG cannot bring back detail that an earlier copy has lost.
2. **Optional Windows registry tweak for JPEG files:** open `regedit`, go to `HKEY_CURRENT_USER\Control Panel\Desktop`, create a 32-bit DWORD named `JPEGImportQuality`, set its decimal value to `100`, sign out and back in, then set the wallpaper again. First back up that key with **File → Export**. To undo the change, delete `JPEGImportQuality` and sign in again.

## Step 3: Enable 10-bit color and full RGB range on your monitor

Standard 8-bit color only provides 256 shades per channel. Across a wide 27-inch or 34-inch monitor, a dark gray-to-black gradient has very few brightness steps available, so transitions become visible.

1. **Set the output range to Full (0–255).** Limited (16–235) uses fewer steps, and a mismatch between the graphics card and the monitor turns black grey or crushes the shadows. On NVIDIA it is **Display → Change resolution → Output dynamic range** in NVIDIA Control Panel ([NVIDIA help](https://www.nvidia.com/content/Control-Panel-Help/vLatest/en-us/mergedProjects/nvdsp/To_change_the_RGB_range.htm)). On AMD it is **Pixel Format → RGB 4:4:4 Pixel Format PC Standard (Full RGB)** in the **Display** settings of AMD Software ([AMD support](https://www.amd.com/en/resources/support-articles/faqs/DH3-007.html)).
2. **Choose 10 bpc color depth if your display offers it.** The option is on the same NVIDIA and AMD pages. Expect a smaller gain than from steps 1 and 2, because Windows [draws the desktop at 8 bits per channel](https://learn.microsoft.com/en-us/windows/win32/direct3darticles/high-dynamic-range) unless HDR or automatic color management is on.
3. **Check Windows HDR and Night light.** HDR on an entry-level screen can cause washed-out shadows and stepped gradients, so turn it off and compare. For full monitor tuning, see our [4K monitor settings guide](/guides/best-4k-monitor-settings/). If colours look pale rather than striped, read [why wallpaper colours look washed out](/guides/wallpaper-colors-look-washed-out/).

## Step 4: Check OLED phone brightness and display modes

Phones with OLED and AMOLED panels can show faint banding or dark gray blotches at very low screen brightness, especially on near-black grays (such as `#0c0c10`) rather than pure black (`#000000`).

- **Pick true black over muddy dark gray.** On OLED displays, `#000000` pixels turn off completely instead of trying to render dim near-black steps. Browse our [pure black AMOLED wallpapers](/amoled/) for clean night setups, and read [how AMOLED wallpapers affect battery](/guides/oled-burn-in/).
- **Check Extra Dim and color mode on Android:** turning off **Extra dim** or switching from a vivid color mode to **Natural** can smooth out shadow transitions. On Pixel 9 and earlier, Extra dim is under **Settings → Accessibility**; on Pixel 10 and later it is part of the brightness slider ([Google support](https://support.google.com/accessibility/android/answer/11183305)).
- **Turn off wallpaper dimming while you compare.** Some Android phones darken the wallpaper when dark mode is on, which squeezes the darkest shades into fewer steps.

## Step 5: Choose photos with subtle natural grain

Ultra-smooth synthetic gradients expose every limit of 8-bit displays. Real photography with fine natural texture (like mist, snow, stone, film grain, or soft starfields) works like dithering and makes the steps much harder to see.

If a wallpaper still shows harsh bands when zoomed to 100% in your browser, and looks the same on a second device, the issue is probably in the source file. [Let us know the page link](/contact/) so we can replace it, or explore our [dark wallpapers](/dark/) and [native 4K collection](/resolution/3840x2160/) built from sharp, finely textured scenes.
