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
quickAnswer: "GNOME (Ubuntu, Fedora): open Settings -> Appearance, click Add Picture and choose your file. KDE Plasma: right-click the desktop, choose Desktop and Wallpaper, click Add, pick the image and press Apply. Keep the file in a permanent folder such as ~/Pictures/Wallpapers. KDE can show a different picture on each monitor. GNOME needs a tool like HydraPaper for that."
faqs:
  - q: "Why does GNOME ask for both Light and Dark wallpapers or revert my background when switching style?"
    a: "GNOME keeps one background for the light style and one for the dark style, in the settings picture-uri and picture-uri-dark. If you changed only one of them, the old picture returns when the style switches. Add the picture again in Settings -> Appearance, or set both keys from the terminal."
  - q: "How do I set different wallpapers on two monitors in KDE Plasma and GNOME?"
    a: "In KDE Plasma, right-click the desktop on each monitor, choose Desktop and Wallpaper, and pick its picture with Positioning set to Scaled and cropped. In GNOME, use the HydraPaper app, or join both pictures into one wide image and use the spanned option."
  - q: "How can I set a Linux wallpaper from the terminal on Ubuntu or Fedora GNOME?"
    a: "Run gsettings set org.gnome.desktop.background picture-uri \"file:///home/USER/Pictures/Wallpapers/image.jpg\" with your own user name in place of USER. Repeat it with picture-uri-dark so the dark style uses the same picture."
faqId: "linux-wallpaper-faq-heading"
---

## Step 1: Download and keep the file

1. Open a wallpaper in your browser and click **Download**—the button preselects the best fit for your monitor.
2. Move the file from `~/Downloads` to a permanent folder such as `~/Pictures/Wallpapers`. KDE Plasma and the terminal command below point to the file itself, so the wallpaper is lost if you delete it. GNOME Settings makes its own copy, but keeping the original is still a good habit.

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

1. Right-click the desktop and choose **Desktop and Wallpaper…**. Older versions call it **Configure Desktop and Wallpaper…**.
2. Make sure the wallpaper type at the top is set to **Image**.
3. Click **Add…** and select your file, then choose it in the grid.
4. Set **Positioning** to **Scaled and cropped** and click **Apply**.

With several monitors, Plasma keeps a separate wallpaper for each screen: open the window from the desktop of each monitor. To use one picture everywhere, open **System Settings → Wallpaper** and tick **Set for all screens**. To change the login and lock screen too, type **Login Screen** or **Screen Locking** in the System Settings search box; both pages have their own background setting.

## Optional: rotate wallpapers automatically

KDE Plasma has a built-in slideshow. In the same window, change the wallpaper type from **Image** to **Slideshow**, click **Add…**, select `~/Pictures/Wallpapers` and set how often it should change. GNOME has no slideshow switch in Settings; the simplest route there is a GNOME Shell extension that rotates a folder of images, installed through the **Extension Manager** app. In both cases, download several wallpapers in the same size so the transition does not jump between sharp and soft images.

## Step 3: Multiple monitors and ultrawides

- GNOME Settings puts the same image on every monitor. For a different image on each screen, use the [HydraPaper](https://flathub.org/apps/org.gabmus.hydrapaper) app. For one panorama across two screens, use a wide image such as 5120×1440 from our [dual-monitor guide](/guides/dual-monitor/) and run `gsettings set org.gnome.desktop.background picture-options "spanned"`.
- For 21:9 monitors, use the [3440×1440 wallpapers](/resolution/3440x1440/) or pick **Ultrawide monitor** under **More sizes** on any landscape wallpaper page.

## Troubleshooting

- **Blurry with fractional scaling:** pick the file by your monitor's real pixel size, not the scaled one. The [blurry wallpaper guide](/guides/blurry-wallpaper-fix/) covers the rest.
- **Wallpaper disappears or goes back to the default:** the file was probably moved or deleted. Put it in `~/Pictures/Wallpapers` and set it again.
- **Dark style shows the old image (GNOME):** you only changed the light-style wallpaper. Run the `picture-uri-dark` command above, or choose the picture again in **Settings → Appearance**.
