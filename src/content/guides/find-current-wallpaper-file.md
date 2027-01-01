---
title: "Find Your Current Wallpaper File on Windows 11, 10 & Mac"
description: "Want to copy the desktop wallpaper you are using right now? Locate your current background, built-in images, and Spotlight photos on Windows and Mac."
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
quickAnswer: "Windows 11 and 10: press Win + R, paste %AppData%\\Microsoft\\Windows\\Themes and press Enter. The file called TranscodedWallpaper is a copy of your current desktop picture. Copy it to another folder and add .jpg to the name to open it. Windows keeps its own pictures in C:\\Windows\\Web\\Wallpaper. Mac: a picture you chose yourself is still in the folder or Photos library you picked it from, and the built-in ones are in /System/Library/Desktop Pictures."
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
    a: "Press Win + R, open %AppData%\\Microsoft\\Windows\\Themes and copy the file TranscodedWallpaper, which has no extension. Rename the copy to TranscodedWallpaper.jpg to open it. The path of the original file is in the registry, in the WallPaper value under HKEY_CURRENT_USER\\Control Panel\\Desktop."
  - q: "How do I find the original file path of my current wallpaper on macOS?"
    a: "If you set your own file, it is still in the folder you picked it from, often Downloads, Desktop or Pictures. A picture you chose from Photos is still in your Photos library. Built-in pictures are in /System/Library/Desktop Pictures: in Finder, choose Go > Go to Folder and paste that path. Some pictures are downloaded only when you select them, so not every one is in that folder."
  - q: "Can I extract my current lock-screen wallpaper file directly from an iPhone or Android phone?"
    a: "Neither iOS nor Android exposes a plain user folder containing the active lock-screen image once deleted from Photos/Gallery. Always star or move favorite downloads into a dedicated Wallpapers album right when you save them."
faqId: "find-current-wallpaper-faq-heading"
---

## Quick path (Windows & Mac)

- **Windows 11 & 10:** Press **Win + R**, paste `%AppData%\Microsoft\Windows\Themes`, copy the extensionless `TranscodedWallpaper` file to another folder, and rename the copy to `TranscodedWallpaper.jpg`.
- **macOS:** Custom photos remain in the folder or **Photos** library where you selected them; built-in system wallpapers are in `/System/Library/Desktop Pictures` (**Finder → Go → Go to Folder**). Exact paths can vary across Windows updates and macOS versions, and newer macOS releases store some downloaded aerials and dynamic wallpapers outside that folder.

## Windows: the picture on the desktop now

Whenever you set a wallpaper, Windows keeps a processed copy of it. To reach it:

1. Press **Win + R**, paste `%AppData%\Microsoft\Windows\Themes` and press Enter.
2. Find the file named **TranscodedWallpaper**. It has no extension.
3. Copy it to another folder, then rename the copy to `TranscodedWallpaper.jpg`.
4. Double-click it. It should open as a normal picture. If it does not, make a second copy and name it `TranscodedWallpaper.png`.

This copy is what Windows *displays*, so it may be recompressed or have a different size than the original. Some PCs also have a `CachedFiles` folder next to it, with a version sized for your screen.

## Windows: where the original file is

Windows also remembers the path of the picture you set. To read it:

1. Press **Win + R**, type `powershell` and press Enter.
2. Paste this line and press Enter. It only reads the setting and changes nothing.

```powershell
(Get-ItemProperty 'HKCU:\Control Panel\Desktop').WallPaper
```

The answer is a full path, for example a file in your Downloads folder. If that file was moved or deleted, or the path leads back to the Themes folder, the copy from the first section is your best option. Next time, keep the original in a fixed folder; see [how to save a wallpaper to your device](/guides/save-wallpaper-to-device/).

## Windows: the built-in pictures

The wallpapers that ship with Windows are ordinary image files. Open File Explorer and go to `C:\Windows\Web\Wallpaper` for the desktop pictures, sorted into folders, or `C:\Windows\Web\Screen` for the lock screen ones. Some PCs also have other sizes in `C:\Windows\Web\4K\Wallpaper`. Copy the file you want to your own folder and leave the original in place.

## Windows Spotlight: the daily pictures

Spotlight can run on the desktop and on the lock screen, and each keeps its pictures in a different place. Microsoft does not promise these locations, so they can change with an update.

- **Desktop:** while the picture you like is on the screen, run the PowerShell line above. It should show the path of that image. Copy the file to your own folder.
- **Lock screen:** press **Win + R** and open `%LocalAppData%\Packages\Microsoft.Windows.ContentDeliveryManager_cw5n1h2txyewy\LocalState\Assets`. The files have no extension. Sort them by size, copy the largest ones to your own folder and add `.jpg` to each name. Wide pictures are for monitors, tall ones for upright screens.

Windows replaces these files over time, so copy a favourite soon after you see it. If you would rather keep one picture for good, see [how to turn off Windows Spotlight](/guides/windows-spotlight-desktop-wallpaper/).

Spotlight pictures are made for Microsoft's services, so check the [usage rights guide](/guides/wallpaper-usage-rights/) before you reuse one anywhere other than your own screen.

## Mac: the current and the built-in pictures

**A picture you chose yourself** stays where it was when you set it. Check the folder you picked it from, often Downloads, Desktop or Pictures. **System Settings → Wallpaper** also shows the photos, folders and albums you added. If the picture came from the Photos app, the original is still in your Photos library.

**Built-in pictures** are in a system folder that you can open but not change:

1. In Finder, choose **Go → Go to Folder**.
2. Paste `/System/Library/Desktop Pictures` and press Return.
3. Copy the picture you want to your own folder.

Not every wallpaper is there. macOS downloads some pictures and moving aerials only when you select them, and keeps them elsewhere in the system. For a still image of one of those, hide your windows and press **Shift + Command + 3**. The screenshot is saved to your desktop, with the menu bar and any icons in it. For more Mac tips see the [macOS guide](/guides/macos/).

## Phones: much simpler

On iPhone and Android the system does not expose a wallpaper file. Use the Photos or Gallery app: the picture you chose is still in your library unless you deleted it, and the [lock screen and home screen guide](/guides/lock-vs-home-screen/) explains how to set a different one on each screen.

## After you find it

- **Check the size.** Compare it with your [screen resolution](/tools/screen-resolution/). If the picture is smaller, it will look soft, and the [blurry wallpaper guide](/guides/blurry-wallpaper-fix/) shows what to do.
- **Look for the source.** If you do not know where the picture came from, open Google in a browser, choose **Search by image** and upload your copy. You may find the original page and a larger version.
- **Do not upscale a small copy.** A 1920 × 1080 file stretched to 4K only gets blurrier. Start from a proper [4K wallpaper](/4k/) instead.
- **Want it on your phone?** A wide desktop picture needs a tall crop. Upload your copy to the free [Lock Screen Preview](/tools/lock-screen-preview/) to frame it and see where the clock will sit. If the crop does not work, see [matching phone and desktop wallpapers](/guides/matching-phone-and-desktop-wallpapers/).

## Can I use the picture elsewhere?

Using a picture as your own desktop is fine. Reposting, selling or putting a stock photo on a website is a different matter and depends on the licence of the original. Pictures from this site are free for personal use; the [terms page](/terms/) has the details.
