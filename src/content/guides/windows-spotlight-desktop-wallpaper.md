---
title: "Turn Off Windows Spotlight & Remove Desktop Icon"
description: "Switch Windows 11 off Windows Spotlight back to your own 4K wallpaper, remove the 'Learn about this picture' desktop icon, or save Spotlight images."
h1: "Windows Spotlight on the desktop: turn it off or use your own picture"
lead: "On recent Windows 11 builds, Spotlight is not only for the lock screen. It can also rotate the desktop wallpaper and place a small “Learn about this picture” icon on it. Some people enjoy the variety; others just want one stable wallpaper and an empty desktop."
breadcrumb: "Windows Spotlight desktop wallpaper"
group: "Desktop"
badge: "Windows"
indexTitle: "Windows Spotlight Desktop Wallpaper: Turn It Off or Hide the Icon"
summary: "Stop Spotlight changing your desktop, remove its icon, save a photo you like and pick calm 4K replacements."
order: 76
article:
  headline: "Windows Spotlight Desktop Wallpaper: Turn It Off or Use Your Own"
  description: "What Windows Spotlight does on the desktop, how to switch back to your own picture, hide its icon, and what to look for in a wallpaper you keep."
quickAnswer: "Windows Spotlight puts a changing Microsoft photo on your desktop and adds a “Learn about this picture” icon on top. To stop it, open Settings → Personalization → Background and change “Personalize your background” to Picture, then choose your own image. The icon disappears and the wallpaper stays put."
picks:
  mode: "grid"
  sectionId: "picks-heading"
  heading: "Calm 4K picks to replace Spotlight"
  href: "/4k/"
  linkText: "All 4K wallpapers →"
  queries:
    - pool: "browse"
      orientation: "landscape"
      minWidth: 3840
      minRatio: 1.5
      maxRatio: 1.8
      tags: ["minimal", "dark", "aesthetic"]
      limit: 6
llmsTitle: "Windows Spotlight Desktop Wallpaper"
llmsSummary: "Switch off Spotlight on the desktop, hide its icon or keep it, and pick a picture that suits icons"
llmsOrder: 31
faqs:
  - q: "How do I get rid of the 'Learn about this picture' icon stuck on my Windows 11 desktop?"
    a: "Right-click the desktop -> Personalize -> Background and change 'Personalize your background' from Windows Spotlight to Picture (or Slideshow). The icon goes away together with Spotlight."
  - q: "Why did Windows 11 switch my desktop back to Windows Spotlight after an update?"
    a: "Since late 2024, Windows updates have made Spotlight the default desktop background, so it can appear even if you never chose it. Open Settings -> Personalization -> Background, set Personalize your background to Picture and choose your own file. Your picture then replaces Spotlight."
  - q: "Where can I save a Windows Spotlight photo I actually liked before switching off Spotlight?"
    a: "It depends on the screen. For the desktop photo, the line (Get-ItemProperty 'HKCU:\\Control Panel\\Desktop').WallPaper in PowerShell shows where the current picture is, so you can copy that file to Pictures. It only reads the setting. Lock screen photos are in a different place, the hidden Assets folder of Windows Spotlight. Our guide to finding your current wallpaper file, linked in the section on saving a Spotlight picture, has the steps for both."
faqId: "windows-spotlight-faq-heading"
---

## What Spotlight does

Windows downloads a new photo from Microsoft every day or so and sets it as your background. The picture is chosen for you, and it needs an internet connection to refresh. Open the icon on the desktop to read about the photo, or right-click it to switch to a different one or rate it. Some builds call the icon “Learn more about this picture”.

Since late 2024, updates for Windows 11 and Windows 10 have made Spotlight the default desktop background, so it can be on even if you never chose it. Menu names and available options vary a little between Windows versions and updates, so if a label differs from what we write here, look for the same setting nearby.

## Switch to your own wallpaper

1. Right-click an empty part of the desktop and choose **Personalize**, then open **Background**.
2. Next to **Personalize your background**, change *Windows Spotlight* to **Picture**.
3. Click **Browse photos** and select the image, or choose a recent one from the list.
4. Pick a **fit** option. *Fill* is right when the picture has your screen’s aspect ratio.

If the picture jumps back or the setting is greyed out, the [wallpaper won’t change guide](/guides/wallpaper-wont-change/) covers the usual causes, such as work-managed devices and power-saving rules.

## Keep Spotlight but hide the icon

Windows Settings has no switch for this icon. You have three options:

- **Use a normal picture or a slideshow.** This is the clean fix, and the icon goes away with Spotlight.
- **Hide every desktop icon.** Right-click the desktop, choose **View** and untick **Show desktop icons**. Spotlight keeps changing the photo.
- **Edit the registry.** This hides only the Spotlight icon, but Microsoft does not document it and an update may undo it. Back up the registry first. In **Registry Editor**, open `HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Explorer\HideDesktopIcons\NewStartPanel`, create a **DWORD (32-bit)** value named `{2cc5ca98-6485-489a-920e-b3e88a6ccce3}` and set it to **1**. Sign out and back in. Set it to **0** to bring the icon back.

## Save a Spotlight picture you like

The desktop and the lock screen keep their Spotlight pictures in different places. For the desktop, one PowerShell line shows the path of the picture you see now. For the lock screen, the pictures are in a hidden folder and have no file extension. The steps for both are in [where to find your current wallpaper file](/guides/find-current-wallpaper-file/). Copy the file before you switch Spotlight off, because Windows replaces these pictures over time.

They are meant for use inside Windows, so read the [usage rights guide](/guides/wallpaper-usage-rights/) before reusing one elsewhere. A safer route is to choose a wallpaper from a library whose licence is clear.

## What to look for in a picture you keep

- **Quiet left side.** Desktop icons stack in the top-left corner, so a calm area there keeps names readable. See the [desktop icons guide](/guides/wallpaper-for-desktop-icons/).
- **Native resolution.** A 4K display needs a 3840×2160 file. Spotlight pictures are usually sharp; a small download is not. If yours looks soft, try the [blurry wallpaper fix](/guides/blurry-wallpaper-fix/).
- **Consistent mood across desktops.** If you use several virtual desktops, give each its own picture as in the [virtual desktop guide](/guides/wallpaper-per-virtual-desktop/).
- **Match the lock screen.** Spotlight often stays on the lock screen even after you change the desktop, so set both deliberately with the [lock screen guide](/guides/windows-lock-screen-wallpaper/).

## Want variety without Spotlight?

Choose **Slideshow** in the same menu, point it at a folder of your own favourites and set how often it changes. The [rotating wallpapers guide](/guides/rotate-wallpapers/) explains folder setup and timing, and our [Windows 11 guide](/guides/windows-11/) lists the other background settings.
