---
title: "Do Live Wallpapers Drain Battery or FPS? Real Numbers"
description: "Compare GPU, RAM, and OLED battery draw between animated live wallpapers and static 4K/AMOLED images on Windows gaming PCs, MacBooks, and phones."
h1: "Live vs static wallpapers: what do they really cost?"
lead: "An animated wallpaper looks great for the first hour. After that you may notice a warmer phone, a fan that spins up or a battery that drops faster. Here is where the cost comes from, how big it is and how to decide."
breadcrumb: "Live vs static"
group: "Tips"
badge: "Tips · 4 min"
indexTitle: "Live vs Static Wallpapers: Battery and Speed"
summary: "What animated wallpapers really cost on phones and PCs, and when a still picture is the smarter choice."
order: 13
articleClass: "prose"
quickAnswer: "A still wallpaper is drawn once and then costs almost nothing. An animated one keeps the graphics hardware working whenever you can see it. On a PC, Wallpaper Engine and Lively pause while you play a full-screen game, so the main cost there is memory (Wallpaper Engine advises creators to stay around 300 MB of video memory). On a phone or a laptop battery, a still picture or a timed slideshow is the safer choice."
faqs:
  - q: "Do live wallpapers slow down games on Windows 11?"
    a: "Usually not much. Wallpaper Engine and Lively pause by default while a game runs full screen. A paused wallpaper still holds video memory: Wallpaper Engine's guide for creators recommends around 300 MB or less for a scene and accepts up to 500 MB. If your game needs that memory, set Wallpaper Engine to stop instead of pause. A still wallpaper needs no ongoing GPU work."
  - q: "How much phone battery do animated lock-screen wallpapers use compared to static AMOLED images?"
    a: "There is no reliable single figure, because it depends on the phone, the brightness and how long the animation runs. A short lock-screen animation plays only for moments, so its cost is small. A still image that is mostly black is the cheapest choice on OLED, because it is drawn once and black pixels are switched off."
  - q: "What is the best zero-battery alternative if one static wallpaper feels repetitive?"
    a: "Set up a daily or hourly static slideshow (iPhone Photo Shuffle, Windows 11/macOS folder slideshow) of 6 to 12 curated 4K or QHD+ scenes sharing a similar palette."
faqId: "live-vs-static-faq-heading"
---

## What counts as a live wallpaper

- **Short clips and video loops**, such as a Live Photo or an MP4 set through an app. On iPhone (iOS 17 or later) a Live Photo wallpaper [plays on the Lock Screen when you wake the phone](https://support.apple.com/120734).
- **Rendered scenes** that draw something every frame, like particles, weather or a 3D room.
- **Slideshows** that swap pictures on a timer. These are cheap, see the [guide to rotating wallpapers](/guides/rotate-wallpapers/).

## Where the battery goes

A still picture is drawn once and then costs almost nothing. An animation forces the screen to refresh with new content, keeps the graphics chip awake and often the processor too. The result depends on three things:

- **How long it plays.** Many phones only animate the lock screen while it is on, so the cost is small. A wallpaper that runs behind a launcher all day is much more expensive.
- **How bright the picture is.** On OLED, bright scenes cost more than dark ones. For scale, Purdue University researchers [measured dark mode in six apps](https://www.purdue.edu/newsroom/archive/releases/2021/Q3/dark-mode-may-not-save-your-phones-battery-life-as-much-as-you-think,-but-there-are-a-few-silver-linings.html) on OLED phones: it saved 39 to 47% of power at full brightness, but only 3 to 9% at 30 to 50% brightness. That was about apps, not wallpapers, but it shows how much brightness matters. See the [OLED battery and burn-in guide](/guides/oled-burn-in/).
- **How well it is built.** A short, compressed loop is cheap. A badly optimised scene can keep the processor busy even when you do not look at it.

No single wallpaper figure fits every device. Expect a small difference from a short lock-screen loop and a noticeable one from an always-running scene. If you want to know for your own phone, compare the battery percentage over a few identical days.

## On a computer

Desktop animated wallpapers (such as video backgrounds or apps from Steam and the Microsoft Store) use the graphics card and memory while they run. The two best-known apps handle games well:

- **Wallpaper Engine** [pauses while you are in a game](https://help.wallpaperengine.io/en/performance/game.html) by default. You can change that to **Stop (free memory)**. For scene wallpapers, its creator guide [recommends around 300 MB of video memory or less](https://docs.wallpaperengine.io/en/scene/performance/texture.html).
- **Lively** also [pauses behind full-screen apps and games](https://github.com/rocksdanister/lively/wiki/Performance).

Both can pause on battery power, so turn that on for a laptop. An animation that keeps playing on a second monitor still uses the graphics card while you play on the first.

## Is a static wallpaper boring?

Not if the picture itself has depth. Rich light, fine detail and a clean focal point give the feeling of life without a single moving pixel. A high-resolution still also tends to look sharper than a compressed video loop. If you want some variety, switch pictures on a schedule instead of animating one.

## How to choose

1. **Phone, lock screen only:** an animation is fine if you enjoy it; the cost is small because it plays briefly.
2. **Phone home screen:** pick static. You rarely look at the background and icons cover most of it.
3. **Laptop on battery:** choose static, or set the animation to pause on battery.
4. **Desktop PC:** animated is fine if it pauses in full-screen apps and you like it.
5. **Older or low-end device:** static always. See the [sharpness guide](/guides/blurry-wallpaper-fix/) to get the best from a still image.

## Tips to keep an animated wallpaper cheap

- Choose short loops at a modest frame rate instead of long high-frame-rate clips.
- Prefer dark scenes on OLED screens.
- Turn off battery-saver exceptions that let the wallpaper keep running.
- Remove it if the device gets warm while idle.

All wallpapers on this site are still images, so nothing keeps running in the background. Browse [4K wallpapers](/4k/) for desktop detail or [AMOLED wallpapers](/amoled/) for dark, efficient phone backgrounds.

<div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
<a href="/4k/" class="btn">Browse 4K wallpapers</a>
<a href="/amoled/" class="btn secondary">AMOLED wallpapers</a>
</div>
