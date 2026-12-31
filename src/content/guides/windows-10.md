---
title: "Set Sharp Windows 10 Wallpapers: 4K, Lock & 2 Screens"
description: "Change desktop and lock-screen wallpapers on Windows 10 at full 1080p, 1440p, or 4K sharpness, including per-monitor assignment and greyed-out fixes."
h1: "How to change the desktop wallpaper on Windows 10"
lead: "Plenty of PCs still run Windows 10, and its wallpaper settings look a little different from Windows 11. This guide covers the three quickest ways to set a background, how to pick the right fit, the lock screen, two monitors, and what to do when the picture looks soft or the option is greyed out."
breadcrumb: "Windows 10"
group: "Desktop"
badge: "Windows"
indexTitle: "How to Change the Desktop Wallpaper on Windows 10"
summary: "Three quick ways to set a sharp background on Windows 10, the right fit, lock screen, two monitors and fixes when it looks soft or is greyed out."
order: 11
picks:
  mode: "grid"
  sectionId: "pick-win10-heading"
  heading: "Pick a wallpaper for Windows 10"
  href: "/desktop/"
  linkText: "All desktop wallpapers →"
  queries:
    - pool: "picks"
      orientation: "landscape"
      limit: 6
quickAnswer: "Open Settings -> Personalization -> Background, confirm Background is set to Picture, click Browse to pick a wallpaper matching your monitor's native Recommended resolution (1920x1080, 2560x1440, or 3840x2160), and set Choose a fit to Fill so Windows 10 covers the screen without stretching."
faqs:
  - q: "How do I set two different wallpapers on dual monitors in Windows 10?"
    a: "Open Settings -> Personalization -> Background, add both images into your Recent images row via Browse, then right-click the first thumbnail -> Set for monitor 1 and right-click the second -> Set for monitor 2."
  - q: "Why are the Windows 10 wallpaper settings locked or showing a message at the top?"
    a: "Unactivated copies of Windows 10 disable Settings -> Personalization, though right-clicking an image file in File Explorer and clicking 'Set as desktop background' still applies it on standard home PCs (unless blocked by a corporate Group Policy)."
  - q: "Which fit mode should I pick for a 32:9 dual-monitor panorama in Windows 10?"
    a: "Select Span when applying a single wide 3840x1080 or 5120x1440 image across two side-by-side monitors of identical resolution; select Fill for all single-monitor setups."
faqId: "windows-10-faq-heading"
---

## Step 1: Get a file that matches your screen

Check your resolution first: right-click the desktop, choose **Display settings** and read **Display resolution** (the value marked *Recommended* is your screen's native size). Most laptops are 1920×1080; many monitors are 2560×1440 or 3840×2160. Then open any [desktop wallpaper](/desktop/) and click **Download** (the button preselects the best fit), or expand **More sizes** to pick your exact screen (including **Fit my screen exactly**). A file that is the same size as the screen, or larger with the same shape, stays sharp. Save it in a folder such as `Pictures\Wallpapers` rather than Downloads, so it does not get cleaned up by accident.

## Step 2: Set it as the background

### Method A: Settings (most control)

1. Right-click an empty part of the desktop and choose **Personalize**, or open **Settings → Personalization → Background**.
2. Under **Background**, choose **Picture**.
3. Click **Browse**, select your file and confirm with **Choose picture**.
4. Under **Choose a fit**, pick **Fill**. It covers the whole screen without black bars and without stretching; if the file already matches your resolution, nothing is cropped at all.

### Method B: Right-click the file

In File Explorer, right-click the image and choose **Set as desktop background**. Windows uses the fit you chose last time in Settings. This also works on a copy of Windows 10 that is not activated, where the Personalization page is locked.

### Method C: The Photos app

Open the picture in Photos, click the **…** menu and choose **Set as → Background** (some versions of the app say *Set as background*). The same menu also has a lock screen option.

## Which fit to choose

- **Fill:** the best choice almost always. Covers the screen and keeps proportions, trimming the edges only if the shape differs.
- **Fit:** shows the whole image, adding bars if the shape differs. Good for a picture you do not want cropped.
- **Stretch:** avoid it. It distorts the picture whenever the shape is not an exact match.
- **Center** and **Tile:** only for small images or patterns.
- **Span:** stretches one wide image across several monitors (see below).

## Lock screen

Go to **Settings → Personalization → Lock screen**, set **Background** to **Picture** and click **Browse**. If you choose **Windows spotlight**, Microsoft picks the image for you and changes it over time. A calm, darker wallpaper works best here, because the clock and notifications sit on top of it; our [lock vs home screen guide](/guides/lock-vs-home-screen/) explains how to pick a matching pair.

## Two monitors

- **A different picture on each screen:** add both images once in **Personalization → Background**, then right-click a thumbnail under *Choose your picture* and pick **Set for monitor 1** or **Set for monitor 2**.
- **One picture across both:** use a wide image (for two 1920×1080 screens side by side, 3840×1080) and choose the **Span** fit. The [dual-monitor guide](/guides/dual-monitor/) lists the sizes for other setups, and the [ultrawide guide](/guides/ultrawide/) covers 21:9 screens.

## A new wallpaper every day

Set **Background** to **Slideshow**, choose a folder of wallpapers and set **Change picture every** to anything from one minute to a day. Turn on **Shuffle** for a random order. On a laptop, turn on the option that lets the slideshow run on battery power if it stops changing when unplugged. Tips on building a good folder are in the [slideshow guide](/guides/rotate-wallpapers/).

## Fixes for common problems

- **The wallpaper looks soft or blocky.** Windows saves its own JPEG copy of the background at reduced quality, which can add banding in smooth skies. The fix is explained step by step in the [Windows sharpness guide](/guides/windows-dpi-scaling-sharp-wallpaper-guide/); also make sure the file is at least as large as your screen. More causes are listed in the [blurry wallpaper fix](/guides/blurry-wallpaper-fix/) and the [display scaling guide](/guides/display-scaling/).
- **The background is plain black.** Open **Settings → Ease of Access → Display** and make sure **Show desktop background image** is on. If it is black only over a remote connection, read [why Remote Desktop hides the wallpaper](/guides/remote-desktop-virtual-machine-wallpaper/).
- **The settings are greyed out.** Windows 10 locks Personalization until it is activated, and a work or school PC may be managed by an administrator. Method B (right-click the file) usually still works on an unactivated copy; on a managed PC, ask your IT team.
- **Icons are hard to read.** Pick an image with a quiet left side, where Windows places desktop icons; see [wallpapers for a desktop full of icons](/guides/wallpaper-for-desktop-icons/).

Microsoft ended support for Windows 10 on October 14, 2025, but all of the steps above still work. If you have moved to the newer system, follow the [Windows 11 guide](/guides/windows-11/) instead. For the sign-in screen, see [lock screen wallpaper on Windows](/guides/windows-lock-screen-wallpaper/).
