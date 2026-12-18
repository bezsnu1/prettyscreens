---
title: "Find Your Current Wallpaper Folder (Windows 11 & Mac)"
description: "Copy the exact hidden folder paths for your current Windows 11 desktop picture (TranscodedWallpaper), Windows Spotlight cache, and macOS wallpapers."
h1: "How to find the wallpaper file you are using right now"
lead: "You like the picture on your desktop, but you do not remember where it came from, or you want the same image on your phone. The file is on your computer; it is just hidden in a few well-known places. Folder names can change between system versions, so treat the paths below as a map, not a promise."
breadcrumb: "Find your current wallpaper file"
group: "Desktop"
badge: "Windows"
indexTitle: "Find Your Current Wallpaper File on Windows and Mac"
summary: "Where the desktop picture, the built-in wallpapers and Windows Spotlight images are stored, and how to save a usable copy."
order: 63
article:
  headline: "How to Find the Wallpaper File You Are Using Right Now"
  description: "Where Windows and macOS keep the current desktop picture, the built-in wallpapers and Spotlight images, and how to get a usable copy."
quickAnswer: "On Windows, the picture currently on your desktop is kept as a file called TranscodedWallpaper in %AppData%\\Microsoft\\Windows\\Themes. Copy it and add the .jpg extension to open it. The built-in Windows pictures live in C:\\Windows\\Web\\Wallpaper and C:\\Windows\\Web\\4K\\Wallpaper. Windows Spotlight images are cached as extension-less files inside the ContentDeliveryManager LocalState\\Assets folder."
picks:
  mode: "grid"
  sectionId: "picks-heading"
  heading: "Fresh 4K pictures to replace it"
  href: "/4k/"
  linkText: "All 4K wallpapers →"
  queries:
    - pool: "browse"
      orientation: "landscape"
      minWidth: 3840
      maxRatio: 1.8499
      limit: 6
llmsTitle: "Find Your Current Wallpaper File"
llmsSummary: "Where Windows and macOS store the current, built-in and Spotlight wallpapers"
llmsOrder: 13
faqs:
  - q: "Where does Windows 11 store the exact image currently shown on my desktop?"
    a: "Press Win + R, run `%AppData%\\Microsoft\\Windows\\Themes`, and copy the extensionless `TranscodedWallpaper` file (or look inside the `CachedFiles` subfolder for the full-resolution cached `.jpg`), then rename the copy with `.jpg` at the end."
  - q: "How do I find the original file path of my current wallpaper on macOS?"
    a: "Open System Settings -> Wallpaper and hover over the active thumbnail, or query Finder for custom folders inside `~/Pictures`; built-in Apple aerials and stills live under `/System/Library/Desktop Pictures` and `/Library/Application Support/com.apple.idleassetsd`."
  - q: "Can I extract my current lock-screen wallpaper file directly from an iPhone or Android phone?"
    a: "Neither iOS nor Android exposes a plain user folder containing the active lock-screen image once deleted from Photos/Gallery. Always star or move favorite downloads into a dedicated Wallpapers album right when you save them."
faqId: "find-current-wallpaper-faq-heading"
---

## Windows: the picture on the desktop now

Whenever you set a wallpaper, Windows keeps a processed copy of it. To reach it:

1. Press **Win + R**, paste `%AppData%\Microsoft\Windows\Themes` and press Enter.
2. Find the file named **TranscodedWallpaper**. It has no extension.
3. Copy it to another folder, then rename the copy to `TranscodedWallpaper.jpg`.
4. Double-click it. It opens as a normal picture.

Be aware that this copy is what Windows *displays*. If the original was a PNG, or was larger than your screen, the copy may be recompressed or scaled. The folder also has a `CachedFiles` subfolder with the picture sized for your screen. If you need the full-quality original, look for the file you downloaded first, or see [how to save a wallpaper to your device](/guides/save-wallpaper-to-device/).

## Windows: the built-in pictures

The wallpapers that ship with Windows are ordinary image files. Open File Explorer and go to `C:\Windows\Web\Wallpaper` for the theme folders, or `C:\Windows\Web\4K\Wallpaper` for the same pictures in several larger sizes. You can copy them out, but you cannot edit them in place.

## Windows Spotlight: the daily pictures

Spotlight downloads new images in the background and stores them without a file extension. They sit in `%LocalAppData%\Packages\Microsoft.Windows.ContentDeliveryManager_cw5n1h2txyewy\LocalState\Assets`. Most files in that folder are small icons and ads. Sort by size and look for files above roughly 200 KB; copy them out and add `.jpg`. Landscape images are the desktop and lock-screen pictures, portrait ones are for phones and tablets. The folder is cleaned automatically, so copy a favourite soon after you see it.

Spotlight pictures are made for Microsoft's services, so check the [usage rights guide](/guides/wallpaper-usage-rights/) before you reuse one anywhere other than your own screen.

## Mac: the current and the built-in pictures

On a Mac, the quickest route is not a folder at all. Open **System Settings → Wallpaper**; if the picture came from your own folder, right-click the thumbnail and choose **Show in Finder** where that option is available, or note the folder name shown at the top of the list. Your own pictures stay exactly where you put them.

The built-in macOS wallpapers are stored inside the system volume, which is protected. Recent versions download the large dynamic and aerial ones on demand and keep them in a system folder you normally cannot browse. The practical way to get a copy is a screenshot of the full desktop, or the original download from Apple's wallpaper page for your macOS version. For more Mac tips see the [macOS guide](/guides/macos/).

## Phones: much simpler

On iPhone and Android the system does not expose a wallpaper file. Use the Photos or Gallery app: the picture you chose is still in your library, and the [lock screen and home screen guide](/guides/lock-vs-home-screen/) explains how to set a different one on each screen.

## After you find it

- **Check the size.** If it is below your screen resolution it will look soft. The [blurry wallpaper guide](/guides/blurry-wallpaper-fix/) shows how to judge this.
- **Do not upscale a small copy.** A 1920 × 1080 file stretched to 4K only gets blurrier. Start from a proper 4K original instead.
- **Want the same look on every device?** See [matching phone and desktop wallpapers](/guides/matching-phone-and-desktop-wallpapers/).

## Can I use the picture elsewhere?

Using a picture as your own desktop is fine. Reposting, selling or putting a stock photo on a website is a different matter and depends on the licence of the original. Pictures from this site are free for personal use; the [terms page](/terms/) has the details.
