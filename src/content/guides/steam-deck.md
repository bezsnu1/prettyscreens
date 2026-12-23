---
title: "How to Change Steam Deck Wallpaper (1280x800 Guide)"
description: "Set a custom 1280x800 wallpaper on Steam Deck LCD or OLED in Desktop Mode in 1 minute, plus external 4K monitor dock sizing and slideshow setup."
h1: "How to change the desktop wallpaper on Steam Deck"
lead: "The Steam Deck has two faces: Game Mode, the console-style Steam interface, and Desktop Mode, a full Linux desktop running KDE Plasma. The desktop wallpaper belongs to Desktop Mode; Game Mode uses the Steam interface and does not show it. This guide covers Desktop Mode, which works the same on the LCD and OLED models."
breadcrumb: "Steam Deck"
group: "Desktop"
badge: "Steam Deck"
indexTitle: "How to Change the Desktop Wallpaper on Steam Deck"
summary: "Switch to Desktop Mode, get the right 1280×800 size and set a sharp wallpaper on the Deck and a docked monitor."
order: 47
picks:
  mode: "grid"
  sectionId: "pick-deck-heading"
  heading: "Wallpapers for Steam Deck"
  href: "/desktop/"
  linkText: "All desktop wallpapers →"
  queries:
    - pool: "picks"
      orientation: "landscape"
      minWidth: 2560
      offset: 24
      limit: 6
quickAnswer: "Press the Steam button -> Power -> Switch to Desktop to enter KDE Plasma, download a 16:10 or 16:9 landscape wallpaper (at least 1280x800, or 3840x2160 if you use an external dock), right-click the desktop, choose Configure Desktop and Wallpaper, and add your saved image with Positioning set to Scaled and Cropped."
faqs:
  - q: "Can I change the background inside Steam Deck Game Mode as well as Desktop Mode?"
    a: "Desktop Mode uses standard KDE Plasma wallpapers natively with zero extra tools, while Game Mode uses Steam's Big Picture UI by default (custom Game Mode backgrounds require third-party Decky Loader CSS themes, which are optional)."
  - q: "Where should I store wallpapers on Steam Deck so they survive SteamOS updates?"
    a: "Save them inside `/home/deck/Pictures/Wallpapers`. Your `/home/deck` directory is preserved across immutable SteamOS system updates."
  - q: "Which wallpapers look best and save power on Steam Deck OLED?"
    a: "True-black AMOLED space scenes, nocturnal rainy coupes, and dark brutalist architecture turn off unlit pixels on the 7.4-inch HDR OLED panel while keeping KDE taskbar and desktop shortcut labels crisp."
faqId: "steam-deck-faq-heading"
---

## Step 1: Switch to Desktop Mode

1. Press the **Steam** button and open **Power**.
2. Choose **Switch to Desktop**. The Deck restarts the session into KDE Plasma.
3. Typing is easier with the on-screen keyboard: press **Steam + X** to show it whenever you need it.

## Step 2: Download a wallpaper in the right size

Both Steam Deck models have a 1280×800 screen, a 16:10 shape. A 16:9 wallpaper only loses a thin strip on the sides, so almost any landscape image works. If you dock the Deck to a 1440p or 4K monitor, download the larger file so it stays sharp there too.

1. Open a wallpaper in the browser on the Deck (Firefox from the Discover store, or Chrome).
2. Click **Download**. For an exact fit on the built-in screen, expand **More sizes** and pick **Fit my screen exactly**.
3. Move the file from **Downloads** to **Pictures** in the **Dolphin** file manager, so it is not deleted with other downloads.

## Step 3: Set it as the wallpaper

1. Right-click the desktop (by default the left trigger acts as the right mouse button) and choose **Configure Desktop and Wallpaper…**.
2. Keep **Wallpaper type** on **Image** and click **Add Image…**.
3. Select your file, set **Positioning** to **Scaled and Cropped**, then click **Apply**.

Prefer the file manager? In Dolphin, right-click the image and look for a **Set as Wallpaper** entry; on some Plasma versions it sits under **Actions**.

## Step 4: Docked to a monitor

- KDE Plasma keeps a separate wallpaper per screen. With the Deck docked, open **Configure Desktop and Wallpaper…** from the external monitor's desktop to set it there.
- For a 4K TV or monitor, use the 4K download; for an ultrawide, see the [3440×1440 wallpapers](/resolution/3440x1440/).

## Optional: a rotating slideshow

Because Desktop Mode is KDE Plasma, you can rotate several wallpapers. Put a few downloads in one folder, such as **Pictures/Wallpapers**, open **Configure Desktop and Wallpaper…**, switch **Wallpaper type** to **Slideshow**, add that folder and choose an interval. Keep the interval long, for example an hour, because each change briefly uses the GPU, and on battery every bit of idle time helps. Darker images are also easier on the eyes when you use the Deck in bed or on a train at night.

## Tips

- **OLED model:** dark images with true black areas look especially deep on the Steam Deck OLED. See [AMOLED wallpapers](/amoled/).
- **Returning to Game Mode:** double-click **Return to Gaming Mode** on the desktop. Your wallpaper stays set for the next time you use Desktop Mode.
- More about Plasma settings and multi-monitor setups is in the [Linux wallpaper guide](/guides/linux/); blurry results are covered in the [blurry wallpaper fix](/guides/blurry-wallpaper-fix/).
