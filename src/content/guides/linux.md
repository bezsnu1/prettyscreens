---
title: "Set Linux Desktop Wallpapers Sharp (GNOME & KDE)"
description: "Change your Linux desktop wallpaper on Ubuntu, Fedora, GNOME, and KDE Plasma via GUI or terminal, with crisp 4K scaling and multi-monitor settings."
h1: "How to change the wallpaper on Linux (GNOME and KDE Plasma)"
lead: "Most Linux desktops use either GNOME (Ubuntu, Fedora Workstation, Debian's default) or KDE Plasma (Kubuntu, Fedora KDE, openSUSE, Steam Deck desktop mode). Both make it easy to use your own image. Pick the section for your desktop below; menu names match current releases and may differ slightly on older ones."
breadcrumb: "Linux"
group: "Desktop"
badge: "Linux"
indexTitle: "How to Change the Wallpaper on Linux (GNOME & KDE)"
summary: "Set a wallpaper on Ubuntu, Fedora and KDE Plasma from the settings, the file manager or one gsettings command."
order: 46
picks:
  mode: "grid"
  sectionId: "pick-linux-heading"
  heading: "4K wallpapers for your Linux desktop"
  href: "/resolution/3840x2160/"
  linkText: "All 4K wallpapers →"
  queries:
    - pool: "picks"
      orientation: "landscape"
      minWidth: 3840
      offset: 18
      limit: 6
quickAnswer: "Save your downloaded wallpaper into a permanent folder like ~/Pictures/Wallpapers, then open Settings -> Appearance (GNOME) or right-click the desktop -> Configure Desktop and Wallpaper (KDE Plasma) and add the file. KDE Plasma sets individual wallpapers per monitor natively, while GNOME uses Appearance or per-monitor tools like HydraPaper."
faqs:
  - q: "Why does GNOME ask for both Light and Dark wallpapers or revert my background when switching style?"
    a: "GNOME stores separate background URIs (`picture-uri` and `picture-uri-dark`) for Default and Dark appearance styles. When adding a custom image in Settings -> Appearance, verify it stays active after toggling Dark Style."
  - q: "How do I set different wallpapers on two monitors in KDE Plasma and GNOME?"
    a: "In KDE Plasma, right-click directly on each monitor's desktop, click Configure Desktop and Wallpaper, and pick its native-resolution image with Positioning set to Scaled and Cropped. In GNOME, use HydraPaper or stitch a combined dual-monitor canvas."
  - q: "How can I set a Linux wallpaper from the terminal on Ubuntu or Fedora GNOME?"
    a: "Run `gsettings set org.gnome.desktop.background picture-uri \"file:///home/USER/Pictures/Wallpapers/image.jpg\"` and repeat with `picture-uri-dark` so both light and dark GNOME themes use the same sharp 4K file."
faqId: "linux-wallpaper-faq-heading"
---

## Step 1: Download and keep the file

1. Open a wallpaper in your browser and click **Download**—the button preselects the best fit for your monitor.
2. Move the file from `~/Downloads` to a permanent folder such as `~/Pictures/Wallpapers`. Both desktops point to the file, so if you delete it later the wallpaper disappears.

## Step 2a: GNOME (Ubuntu, Fedora Workstation)

1. Open **Settings** and go to **Appearance** (called **Background** on some versions).
2. Click **Add Picture…** and choose your file. It is applied right away.
3. Faster: in the **Files** app, right-click the image and choose **Set as Background**.

GNOME stores separate wallpapers for the light and dark style. From a terminal you can set both at once:

```bash
gsettings set org.gnome.desktop.background picture-uri "file://$HOME/Pictures/Wallpapers/wallpaper.jpg"
gsettings set org.gnome.desktop.background picture-uri-dark "file://$HOME/Pictures/Wallpapers/wallpaper.jpg"
gsettings set org.gnome.desktop.background picture-options "zoom"
```

The `zoom` option fills the screen while keeping the aspect ratio; avoid `stretched`, which distorts the image.

## Step 2b: KDE Plasma (Kubuntu, Fedora KDE, openSUSE)

1. Right-click the desktop and choose **Configure Desktop and Wallpaper…**.
2. Make sure **Wallpaper type** is set to **Image**.
3. Click **Add Image…** and select your file, then choose it in the grid.
4. Set **Positioning** to **Scaled and Cropped** and click **Apply**.

With several monitors, Plasma keeps a separate wallpaper for each screen: open the dialog from the desktop of each monitor. To change the login and lock screen too, type **Login Screen** or **Screen Locking** in the System Settings search box; both pages have their own background setting.

## Optional: rotate wallpapers automatically

KDE Plasma has a built-in slideshow. In **Configure Desktop and Wallpaper…**, change **Wallpaper type** to **Slideshow**, click **Add Folder…**, select `~/Pictures/Wallpapers` and set how often it should change. GNOME has no slideshow switch in Settings; the simplest route there is a GNOME Shell extension that rotates a folder of images, installed through the **Extension Manager** app. In both cases, download several wallpapers in the same size so the transition does not jump between sharp and soft images.

## Step 3: Multiple monitors and ultrawides

- GNOME shows the same image on every monitor. For a different image per screen or a single panorama across two screens, use a combined image such as 5120×1440 from our [dual-monitor guide](/guides/dual-monitor/) with the `spanned` picture option.
- For 21:9 monitors, use the [3440×1440 wallpapers](/resolution/3440x1440/) or pick **Ultrawide monitor** under **More sizes** on any wallpaper page.

## Troubleshooting

- **Blurry with fractional scaling:** the wallpaper is drawn at native resolution, so pick the file by your monitor's real pixel size, not the scaled one. The [blurry wallpaper guide](/guides/blurry-wallpaper-fix/) covers the rest.
- **Wallpaper resets after reboot:** the file probably moved or was in a temporary folder. Put it in `~/Pictures` and set it again.
- **Dark style shows the old image (GNOME):** you only changed the light-style wallpaper. Run the `picture-uri-dark` command above, or set the image again while the dark style is active.
