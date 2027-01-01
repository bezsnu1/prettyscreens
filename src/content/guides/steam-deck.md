---
title: "How to Change Steam Deck Wallpaper (OLED & LCD + 1280x800)"
description: "Change your Steam Deck OLED or LCD desktop wallpaper with sharp 1280x800 sizing, external 4K dock display settings, and optional KDE Plasma slideshow tips."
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
  href: "/devices/steam-deck/"
  linkText: "All Steam Deck wallpapers →"
  queries:
    - pool: "picks"
      orientation: "landscape"
      minWidth: 2560
      offset: 24
      limit: 6
quickAnswer: "Press the Steam button, open Power and choose Switch to Desktop. Save a landscape wallpaper of at least 1280x800, or 3840x2160 if you dock to a 4K screen. Right-click an empty part of the desktop with the left trigger (L2), choose Configure Desktop and Wallpaper, add your picture, set Positioning to Scaled and Cropped and click Apply."
faqs:
  - q: "Can I change the background inside Steam Deck Game Mode as well as Desktop Mode?"
    a: "Not with a built-in wallpaper setting. The picture you set shows only in Desktop Mode. Third-party add-ons such as Decky Loader can restyle Game Mode, but Valve does not make them and a system update can break them."
  - q: "Where should I store wallpapers on Steam Deck so they survive SteamOS updates?"
    a: "Save them inside `/home/deck/Pictures/Wallpapers`. SteamOS updates replace the system files but leave your `/home/deck` folder alone."
  - q: "Which wallpapers look best and save power on Steam Deck OLED?"
    a: "Pictures with large areas of pure black, such as space scenes or dark architecture. Black pixels are switched off on the 7.4-inch OLED screen, so they use less power, and icon labels stay easy to read. It only matters in Desktop Mode, because Game Mode does not show your wallpaper."
faqId: "steam-deck-faq-heading"
---

Looking for ready-to-use images first? Browse our [22 hand-picked Steam Deck wallpapers (1280×800)](/devices/steam-deck/). Every pick opens pre-sized for the Deck's 16:10 LCD and OLED displays, with 4K downloads included if you dock to an external monitor.

## Step 1: Switch to Desktop Mode

1. Press the **Steam** button and open **Power**.
2. Choose **Switch to Desktop**. The Deck restarts the session into KDE Plasma.
3. Move the pointer with the right trackpad. The right trigger (R2) is a left click and the left trigger (L2) is a right click.
4. To type, press **Steam + X** for the on-screen keyboard. It works while Steam is running.

## Step 2: Download a wallpaper in the right size

Both Steam Deck models have a 1280×800 screen, a 16:10 shape. A 16:9 wallpaper only loses a thin strip on the sides, so almost any landscape image works. If you dock the Deck to a 1440p or 4K monitor, download the larger file so it stays sharp there too.

1. Open a wallpaper in the browser on the Deck (Firefox from the Discover store, or Chrome).
2. Click **Download**. For an exact fit on the built-in screen, expand **More sizes** and pick **Fit my screen exactly**.
3. Move the file from **Downloads** to **Pictures** in the **Dolphin** file manager, so it is not deleted with other downloads.

## Step 3: Set it as the wallpaper

1. Right-click an empty part of the desktop (press **L2**) and choose **Configure Desktop and Wallpaper…**.
2. Keep **Wallpaper type** on **Image** and click **Add Image…**.
3. Select your file, set **Positioning** to **Scaled and Cropped**, then click **Apply**.

Prefer the file manager? In Dolphin, right-click the image and look for a **Set as Wallpaper** entry; on some Plasma versions it sits under **Actions**.

## Step 4: Docked to a monitor

- KDE Plasma keeps a separate wallpaper per screen. With the Deck docked, open **Configure Desktop and Wallpaper…** from the external monitor's desktop to set it there.
- For a 4K TV or monitor, use the 4K download; for an ultrawide, see the [3440×1440 wallpapers](/resolution/3440x1440/).
- Is there an Xbox on the same TV? See how to add a [custom background on Xbox Series X|S](/guides/xbox-custom-background/).

## Optional: a rotating slideshow

Because Desktop Mode is KDE Plasma, you can rotate several wallpapers. Put a few downloads in one folder, such as **Pictures/Wallpapers**, open **Configure Desktop and Wallpaper…**, switch **Wallpaper type** to **Slideshow**, add that folder and choose an interval. An interval of an hour or so is plenty on battery. Darker images are also easier on the eyes when you use the Deck in bed or on a train at night.

## Tips

- **OLED model:** dark images with true black areas look especially deep on the Steam Deck OLED. See [AMOLED wallpapers](/amoled/).
- **Returning to Game Mode:** double-click **Return to Gaming Mode** on the desktop. Your wallpaper stays set for the next time you use Desktop Mode.
- More about Plasma settings and multi-monitor setups is in the [Linux wallpaper guide](/guides/linux/); blurry results are covered in the [blurry wallpaper fix](/guides/blurry-wallpaper-fix/).
