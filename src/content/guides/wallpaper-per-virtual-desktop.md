---
title: "Set Different Wallpapers Per Virtual Desktop (PC/Mac)"
description: "Assign a unique 4K wallpaper to each Windows 11 Task View desktop or macOS Mission Control Space, plus fixes when Desktop 2 overwrites Desktop 1."
h1: "How to set a different wallpaper on each virtual desktop"
lead: "If you keep work, study and personal windows on separate virtual desktops, a different background for each one tells you where you are before you read a single title bar. Windows 11 and macOS both support it; here is how, and what to do elsewhere."
breadcrumb: "Wallpaper per virtual desktop"
group: "Desktop"
badge: "Desktop"
indexTitle: "Different Wallpaper on Each Virtual Desktop"
summary: "Give every Windows 11 virtual desktop or Mac Space its own background, and what to do on Windows 10 and Linux."
order: 26
articleClass: "prose"
picks:
  mode: "preset"
  device: "desktop"
quickAnswer: "On Windows 11 (22H2+), press Win + Tab to open Task View, right-click any desktop thumbnail at the top, and select Choose background (using Picture mode, not Slideshow). On macOS, switch to each Mission Control Space, open System Settings -> Wallpaper, and toggle off 'Show on all Spaces' before picking its dedicated image."
faqs:
  - q: "Why does changing the wallpaper on Desktop 2 also change Desktop 1 in Windows 11?"
    a: "Windows 11 shares one background across all virtual desktops whenever Background is set to Slideshow or Windows Spotlight. Switch Settings -> Personalization -> Background to Picture first, then right-click each desktop in Win + Tab."
  - q: "How do I stop macOS Sonoma or Sequoia from applying my new wallpaper to every Space?"
    a: "Open System Settings -> Wallpaper and turn off the 'Show on all Spaces' switch right below the preview before clicking another image inside a specific Mission Control Space."
  - q: "Can Windows 10 or Linux GNOME set a different wallpaper on each virtual desktop?"
    a: "Windows 10 and stock GNOME share a single wallpaper across workspaces natively (unlike Windows 11 and macOS Spaces), though KDE Plasma Activities allow separate per-activity desktop backgrounds and widget layouts."
faqId: "virtual-desktop-faq-heading"
---

## Windows 11

1. Press **Win + Tab** to open Task View.
2. Right-click the thumbnail of the desktop you want to change in the bar at the top.
3. Choose **Choose background**. Settings opens for that desktop only.
4. Pick a picture or browse to a file you downloaded, and repeat for the other desktops.

This option arrived in Windows 11 version 22H2, so on an older build, run Windows Update first. If the menu entry is missing, you are on a version that does not have it yet.

## Windows 10

Windows 10 uses one wallpaper for all virtual desktops, and there is no setting to change that. The usual workaround is a small third-party tool that swaps the picture when you switch desktops, but we cannot vouch for any of them, so read reviews and prefer ones that are open source. If you only need different pictures per screen, not per desktop, see the [Windows 10 wallpaper guide](/guides/windows-10/).

## Mac: Spaces

1. Open Mission Control (swipe up with three or four fingers, or press F3) and switch to the Space you want to change.
2. Open **System Settings, then Wallpaper** and choose a picture while you are on that Space.
3. Repeat on each Space. With several displays, click the display name first, because each screen keeps its own choice.

Per-Space wallpapers work when "Displays have separate Spaces" is on, which is the default. If a picture jumps to every Space, check that the wallpaper is not set to appear on all Spaces. Details on sizes and settings are in the [macOS wallpaper guide](/guides/macos/).

## Linux

GNOME and most other desktops share one wallpaper across workspaces by default. A few extensions and scripts can change it per workspace, but they depend on your desktop version, so check that one still supports it before you rely on it. See the [Linux wallpaper guide](/guides/linux/) for the basics.

## Phones have a version of this too

On iPhone, Lock Screens can be linked to Focus modes, so your Work Focus can show a calmer picture than your personal one. Android launchers vary, but many let you pick one picture per home screen page. The [lock screen vs home screen guide](/guides/lock-vs-home-screen/) explains how to choose a pair that works together.

## Picking a set that works together

- **Keep the brightness family close.** Four very different images feel jarring when you flick through them, so choose pictures with a similar light level and vary the colour or subject instead.
- **Use colour as a label.** Cool blue for focused work, warm amber for evening, green for reading. You recognise the desktop in a glance.
- **Choose calm detail for the busy desktop.** The desktop where icons and windows pile up works best with a quiet picture; see [wallpapers that work behind desktop icons](/guides/wallpaper-for-desktop-icons/).
- **Match the size.** Each desktop needs a file that fits your screen. If the picture looks soft, read the [blurry wallpaper fix](/guides/blurry-wallpaper-fix/).

## Quick answer

Windows 11: Task View, right-click a desktop, Choose background. Mac: switch to a Space, then set the wallpaper in System Settings. Windows 10 and most Linux desktops share one picture across desktops.

<div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
<a href="/desktop/" class="btn">Browse desktop wallpapers</a>
<a href="/minimal/" class="btn secondary">Minimal wallpapers</a>
</div>
