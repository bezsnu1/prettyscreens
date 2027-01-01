---
title: "Why Won't My Wallpaper Change? Windows, Mac & Phone Fixes"
description: "Wallpaper stuck, greyed out, or resetting after a restart on Windows, Mac, iPhone, or Android? Find out which setting is overriding your background."
h1: "Wallpaper won't change or keeps switching back"
lead: "You pick a new wallpaper, and either nothing happens, the option is greyed out, or the old picture returns after a restart. Almost every case comes from one of a few built-in settings. Start with the most common causes below, then follow the steps for your device."
breadcrumb: "Wallpaper will not change"
group: "Tips"
badge: "Fix"
indexTitle: "Wallpaper Won't Change or Keeps Resetting"
summary: "Slideshow, Focus, theme sync and managed-PC settings that override your choice on Windows, Mac, iPhone and Android."
order: 61
articleClass: "prose"
quickAnswer: "Something automatic is usually replacing your picture. On Windows, open Settings, Personalization, Background and switch Windows spotlight or Slideshow to Picture. On iPhone, look for Photo Shuffle or a Focus linked to another Lock Screen. On a Mac, choose a still picture instead of a dynamic or shuffled one. On a Samsung phone, turn off Dynamic Lock screen. If the setting is greyed out, Windows is not activated, or your work or school manages the PC."
picks:
  mode: "grid"
  sectionId: "picks-heading"
  heading: "4K pictures to set next"
  href: "/desktop/"
  linkText: "All desktop wallpapers →"
  queries:
    - pool: "picks"
      orientation: "landscape"
      minWidth: 3840
      minHeight: 2160
      maxRatio: 1.8499
      categories: ["nature"]
      limit: 6
faqId: "wont-change-faq-heading"
faqs:
  - q: "Why is the wallpaper setting greyed out on Windows 10 or Windows 11?"
    a: "Personalization is locked when Windows is unactivated or when Group Policy / MDM manages a work or school PC. On an unactivated personal PC, you can usually still right-click an image file in File Explorer and choose 'Set as desktop background'."
  - q: "Why does my iPhone wallpaper change by itself at night or at work?"
    a: "A Focus such as Sleep or Work is probably linked to a different Lock Screen. Open Settings, tap Focus, tap the Focus that is on at that time, and change or remove the Lock Screen chosen there. If the picture changes all day long, check whether your Lock Screen uses Photo Shuffle."
  - q: "Why does my Windows or Mac wallpaper reset to the default after restarting?"
    a: "Most often the image was applied from a temporary folder, a cloud-only OneDrive/iCloud placeholder, or an external drive not yet mounted at login. Copy the JPG or PNG into a permanent local folder like Pictures/Wallpapers and set it again from there."
---

## Most common causes at a glance

- **Windows 10 & 11:** Unactivated Windows or work/school Group Policy (background option greyed out), or **Windows spotlight** / **Slideshow** replacing your image automatically.
- **iPhone (iOS):** A **Focus** mode linked to another Lock Screen, or **Photo Shuffle** rotating photos on tap, lock, or schedule.
- **Mac (macOS):** A **Dynamic** or **Shuffle** wallpaper selected, or the original source folder was moved or deleted.
- **Android & Samsung:** **Dynamic Lock screen** (Samsung Wallpaper services), Pixel **Daily wallpaper**, or an active Galaxy Theme overriding your picture.

## Windows 10 and 11

- **Slideshow or Spotlight is active.** Open **Settings → Personalization → Background** and look at **Personalize your background**. If it says **Slideshow** or **Windows spotlight**, Windows replaces your picture on its own. Switch it to **Picture**. The [Windows Spotlight guide](/guides/windows-spotlight-desktop-wallpaper/) covers this in full.
- **The setting is greyed out.** Windows that is not activated, or a work or school PC managed by an administrator, can lock personalization. Activate Windows if that is the cause. Until then, you can usually still right-click a picture in File Explorer and choose **Set as desktop background**. On a managed PC only the administrator can change it.
- **You are on a remote PC.** The connection itself can hide the picture; see [background missing in Remote Desktop](/guides/remote-desktop-virtual-machine-wallpaper/).
- **Another PC overwrites it.** Windows can sync personalization, including the wallpaper, between PCs signed in to the same Microsoft account. Open **Settings → Accounts → Windows backup → Remember my preferences** and turn off **Personalization**.
- **Only one screen or virtual desktop changed.** In **Background**, right-click the picture under **Recent images** and choose where to use it, for example **Set for all desktops**.
- **The picture sits in a protected or cloud-only folder.** Copy the file to **Pictures** on the local drive and choose it from there. A file that lives only in OneDrive or on a disconnected drive can fail to load after a restart. If the original is gone, Windows may still have a copy; see [how to find your current wallpaper file](/guides/find-current-wallpaper-file/).

For the normal steps, see the [Windows 11 guide](/guides/windows-11/) or the [Windows 10 guide](/guides/windows-10/).

## Mac

- **A dynamic or shuffled wallpaper is selected.** In **System Settings → Wallpaper**, a dynamic wallpaper can change with the time of day, and a shuffled one rotates through several scenes. Choose a single picture instead. If you like the dynamic one, pick **Light (Still)** or **Dark (Still)** from the pop-up menu next to its thumbnail, where the menu appears.
- **Each Space or display has its own wallpaper.** Turn on **Show on all Spaces** in the same window to use one picture on every desktop space and display. To keep them different, see [different wallpaper per virtual desktop](/guides/wallpaper-per-virtual-desktop/).
- **The source file moved.** If you chose a picture from a folder and later renamed or deleted that folder, macOS can lose the picture and show another one. Keep wallpapers in a folder that stays put.

## iPhone

- **A Focus is linked to a different lock screen.** A Focus mode can switch the lock screen when it turns on, so your wallpaper seems to change at work or at night. Open **Settings → Focus**, tap the Focus and check which Lock Screen is chosen there. See [Focus and lock screen sets](/guides/iphone-focus-lock-screens/).
- **Only one screen was updated.** The lock screen and the Home Screen are set separately. When you add a picture, choose **Set as Wallpaper Pair** to use it on both, or **Customize Home Screen** to pick a second one. The [lock vs home screen guide](/guides/lock-vs-home-screen/) explains the difference.
- **Photo Shuffle is on.** It changes the picture on tap, on lock, hourly or daily. Touch and hold the Lock Screen, tap the **+** button and add a single photo instead. If you want to keep it, see [how Photo Shuffle works](/guides/iphone-photo-shuffle-lock-screen/).

## Android and Samsung

- **A daily or dynamic wallpaper is on.** On a Pixel, **Daily wallpaper** swaps the picture for you. It does not work with personal photos, so set one of your own instead. On a Galaxy, open **Settings → Wallpaper and style → Change wallpapers** and look for **Dynamic Lock screen** under **Wallpaper services**. If it is in use, switch it off or pick a lock screen picture from **Gallery** instead. Check any wallpaper changer app you installed too.
- **A theme overrides it.** On Samsung, applying a theme from Galaxy Themes also sets the wallpaper. Set your picture after the theme, not before.
- **The launcher was reset.** Clearing the launcher's data or switching launchers can restore the default. Set the picture again and check the [launcher scrolling quirks](/guides/android-wallpaper-scrolling/) if it looks shifted.

Step-by-step setup is in the [Android guide](/guides/android/) and the [Samsung guide](/guides/samsung/).

## If it still will not change

1. Restart the device once, then set the picture again.
2. Try a different file, ideally a JPG. If that works, the first file may be an unsupported format; see [wallpaper file formats](/guides/wallpaper-file-formats/).
3. Check that the download finished completely and is not a zero-byte file; [saving a wallpaper to your device](/guides/save-wallpaper-to-device/) shows where the files go.
4. Update the operating system. Personalization bugs are fixed in updates fairly often.

Once the setting sticks, use a file that fits your screen, so you do not have to fix it twice. Browse [desktop wallpapers](/desktop/) for a PC or Mac, [phone wallpapers](/phone/) for iPhone and Android, or start with the [newest wallpapers](/new/).
