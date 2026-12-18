---
title: "Fix Android Wallpaper Scrolling & Zoom (One UI/Pixel)"
description: "Turn Android home-screen wallpaper scrolling on or off on Samsung One UI, Google Pixel, and Nova Launcher without blurry zoom or cut-off edges."
h1: "Android wallpaper scrolling and launcher quirks"
lead: "On many Android phones the wallpaper is wider than the screen so it can slide a little as you swipe between home pages. That is handy for panoramas and annoying for everything else. Here is how the main launchers behave and how to get a sharp, steady picture."
breadcrumb: "Android wallpaper scrolling"
group: "Phone"
badge: "Android"
indexTitle: "Android Wallpaper Scrolling and Launcher Quirks Fixed"
summary: "Why wallpapers look zoomed or slide between pages on Pixel, Samsung and Nova, and which file and setting to use."
order: 5
articleClass: "prose"
picks:
  mode: "preset"
  device: "phone"
quickAnswer: "Android wallpapers look zoomed in on the home screen when your launcher reserves extra horizontal width to slide across multiple app pages. Either turn off Wallpaper Scrolling inside your launcher's home settings (or pinch-to-fit in Wallpaper & style) or use a wider landscape/square crop when you want smooth multi-page panning."
faqs:
  - q: "Why does my Android home-screen wallpaper zoom in more than my lock screen?"
    a: "Your lock screen is a single static 20:9 frame, whereas many home launchers stretch the image across a virtual canvas up to twice as wide for page-swipe parallax. Applying a tight 9:20 portrait file to a scrolling canvas forces the launcher to crop the sides and top."
  - q: "How do I turn off wallpaper scrolling on Samsung One UI, Google Pixel, or Nova Launcher?"
    a: "Samsung One UI keeps static home wallpapers by default unless a wide panorama is chosen; on Pixel, pinch out slightly in the Wallpaper & style preview; in Nova Launcher or Lawnchair, long-press the home screen, tap the wallpaper picker, and toggle Wallpaper scrolling to Off."
  - q: "What wallpaper size works best if I actually want horizontal scrolling across Android pages?"
    a: "Download a square or 16:9 4K desktop file (3840x2160) whose vertical height is at least 2160 to 2400 pixels. That extra horizontal width lets the launcher pan smoothly across three to five home screens without upscaling blur."
faqId: "android-scrolling-faq-heading"
---

## Why the picture looks zoomed in

A scrolling launcher stretches the wallpaper to roughly twice the screen width, so the image can move across several home pages. If you apply a normal portrait file, the launcher enlarges it to fill that wider canvas and you see only the middle part. Turning scrolling off, or using a file that already matches the screen ratio, removes the extra zoom.

## Launcher by launcher

- **Google Pixel launcher:** the wallpaper stays still on the home screen and only shifts slightly with the page swipe. Pick the file for your exact resolution (for example 1080×2400) and choose **Home screen** or **Lock and home screens** in the preview.
- **Samsung One UI Home:** open **Settings → Wallpaper and style → Change wallpapers**. Under **Gallery**, the preview has a **Wallpaper scrolling** toggle for the home screen. Switch it off for a fixed picture; the crop in the preview is what you get.
- **Nova Launcher:** in **Nova Settings → Home screen → Wallpaper scrolling** choose **Off** for a fixed image, or keep it on and select **Wallpaper scroll with page count** for a smooth slide.
- **Lawnchair, Niagara and other launchers:** look for a *wallpaper scrolling* or *parallax* switch in the launcher's home screen settings. The name changes, the effect is the same.

## Which file to download

- **Scrolling off:** use the size that matches your screen, such as 1080×2400 or 1440×3200. Our [resolution pages](/resolution/) list every common phone size.
- **Scrolling on:** choose a wide picture or one with calm, even areas at the left and right edges. A busy subject near the border can slide out of view or get cut.
- **Panoramas:** they are designed for scrolling. Mountains, coasts and city skylines work best, because the horizon stays level while the view moves.

## Common problems

- **The wallpaper is blurry after setting it:** the launcher scaled a small file up. Download the largest option and read [how to fix a blurry wallpaper](/guides/blurry-wallpaper-fix/).
- **The lock screen and home screen crop differently:** the lock screen never scrolls, so it can look tighter or wider. Set them separately and see [lock screen vs home screen](/guides/lock-vs-home-screen/).
- **Subject cut off:** use the pinch gesture in the preview to move it back, or follow the steps in [zoomed or cropped wallpapers](/guides/wallpaper-zoomed-or-cropped/).
- **Folding phone:** the inner screen is nearly square and the cover screen is narrow, so each needs its own picture. See [foldable phone wallpapers](/guides/foldable-phone-wallpapers/).

New to this? The [Android wallpaper guide](/guides/android/) covers the basic steps, and the [Samsung guide](/guides/samsung/) goes deeper on One UI.

<div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
<a href="/phone/" class="btn">Browse phone wallpapers</a>
<a href="/amoled/" class="btn secondary">Browse AMOLED</a>
</div>
