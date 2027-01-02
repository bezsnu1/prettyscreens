---
title: "macOS Dual-Monitor Span Fix (Sonoma & Sequoia)"
description: "No Span mode on Mac? Split 32:9 or 4K panoramas for MacBook Liquid Retina plus external 4K or vertical displays and stop Mission Control Spaces from resetting."
h1: "How to span one wallpaper across two monitors on macOS (Sonoma & Sequoia)"
lead: "Plug an external 4K, 1440p, or rotated vertical monitor into a MacBook or Mac Studio and you immediately hit a classic Apple omission: macOS has no Span wallpaper button. Because macOS binds every display and Mission Control Space to its own canvas—with distinct Retina backing pixels, Menu Bar height, and Dock margins—spanning one panorama cleanly requires native per-display files plus two System Settings tweaks."
breadcrumb: "macOS Dual-Monitor Span Fix"
group: "Desktop"
badge: "macOS"
indexTitle: "macOS Dual-Monitor Span Fix (Sonoma & Sequoia)"
summary: "Work around macOS's missing Span button with Liquid Retina + external 4K or vertical crops, bezel compensation, Show on all Spaces settings, and permanent folder caching."
order: 85
articleClass: "prose guide-article"
article:
  headline: "macOS Dual-Monitor Span Wallpaper Fix for Sonoma and Sequoia"
quickAnswer: "macOS has no Span option for wallpapers, so each display needs its own part of the picture. Split the panorama with our free Mac Dual-Monitor Splitter, using the real pixel size and diagonal of each screen. Save the files in ~/Pictures/Wallpapers, open System Settings -> Wallpaper, turn Show on all Spaces off, then set the matching file on each display with Fill Screen. macOS 26 and 27 have the same settings."
faqs:
  - q: "Why does macOS not have a built-in Span wallpaper option?"
    a: "macOS binds wallpapers independently to each connected display and Mission Control Space rather than rendering one unified virtual desktop canvas. Splitting a panorama into native per-display files gives each screen crisp HiDPI output while keeping one continuous horizon."
  - q: "What resolution should I enter for a MacBook Pro 14-inch, 16-inch, or MacBook Air Retina screen?"
    a: "Always use the panel's native physical backing resolution—ignore the 'Looks like 1512x982' or '1728x1117' logical UI readout in System Settings -> Displays. Enter 3024x1964 for MacBook Pro 14-inch, 3456x2234 for MacBook Pro 16-inch, 2560x1664 for MacBook Air 13.6-inch, or 2880x1864 for MacBook Air 15-inch so macOS HiDPI rendering stays razor sharp. The MacBook Pro with the PROLED XDR display uses 3024x1986 or 3472x2266."
  - q: "Why did both Mac monitors suddenly show the same wallpaper after I assigned them?"
    a: "When the Show on all Spaces toggle at the top of System Settings -> Wallpaper is ON (the default), macOS broadcasts your selection to every connected display and virtual Desktop. Switch Show on all Spaces OFF first, then click each monitor card independently at the top of the Wallpaper window to assign separate crops."
  - q: "How do I align a MacBook sitting below or beside a taller 27-inch 4K or vertical monitor?"
    a: "In the Mac Dual-Monitor Splitter, adjust Vertical offset or drag the screens in Arrange Screens mode until the preview mirrors your desk. Align Bottoms is a good start when both screens stand at the same level."
  - q: "Does macOS support WebP wallpapers or should I export PNG?"
    a: "macOS Sonoma and Sequoia natively display lossless PNG, JPG, and modern WebP files, though PNG remains the safest universal choice for macOS Wallpaper and Lock Screen transitions with zero gradient banding behind the translucent Menu Bar."
  - q: "Why does my Mac revert to the default wallpaper after rebooting or waking from clamshell mode?"
    a: "A common cause is a picture that is no longer where it was when you chose it, for example because you emptied Downloads. macOS can then lose it and show another one. Move the split files to a folder that stays put, such as ~/Pictures/Wallpapers/, and set them again from there."
faqId: "macos-dual-span-fix-faq-heading"
picks:
  mode: "grid"
  sectionId: "macos-span-picks-heading"
  heading: "Notch-clean 32:9 panoramas for dual Mac displays"
  href: "/devices/dual-monitor/"
  linkText: "Browse all 32:9 dual-monitor panoramas ->"
  queries:
    - pool: "browse"
      orientation: "landscape"
      minRatio: 2.8
      categories: ["dark", "minimal", "architecture", "nature"]
      limit: 6
  limit: 6
llmsTitle: "macOS Dual-Monitor Span Wallpaper Fix"
llmsSummary: "How to span one continuous bezel-compensated wallpaper across MacBook Liquid Retina and external 4K, 1440p, or vertical displays on macOS Sonoma and Sequoia"
---

## Why Preview cropping fails on MacBook + external setups

Older tutorials suggest slicing a [5120x1440 panorama](/resolution/5120x1440/) down the middle in Preview. That only aligns when two identical external monitors sit at the exact same height. On a MacBook Air or MacBook Pro paired with an external `2560x1440`, `3440x1440` ultrawide, `3840x2160` 4K, or rotated `1080x1920` vertical monitor, two Apple-specific quirks break a 50/50 split:

- **Native backing pixels vs. logical HiDPI points & external PPI:** macOS may label a 27-inch 4K monitor as "Looks like 1920x1080" or "Looks like 2560x1440", yet the GPU still drives the full physical `3840x2160` panel (or renders at 2x HiDPI). Feeding a lower logical-resolution file immediately looks soft on Retina glass. Meanwhile, a 14.2-inch MacBook Pro packs `3024x1964` physical pixels (`254 PPI`) beside a 27-inch 4K (`163 PPI`) or QHD (`109 PPI`) monitor—without physical inch scaling, subjects shrink dramatically on the laptop screen.
- **Menu Bar, camera notch, Dock margins, and lower laptop deck:** Every macOS display draws a translucent top Menu Bar (plus the camera notch on newer MacBooks) and a bottom or side Dock, and open laptops sit lower than desktop monitor stands. Framing without live overlays puts horizons right behind the Menu Bar or hides foreground architecture behind the Dock.

## Mac physical pixel and inch reference table

Always use **physical backing pixels**—not scaled macOS "Looks like" UI points—inside the [Mac Dual-Monitor Splitter](/tools/mac-dual-monitor-wallpaper-splitter/) or [Multi-Monitor Cropper](/tools/multi-monitor-cropper/):

<div class="res-table-wrap" tabindex="0" role="group" aria-label="Scrollable table">
<table class="res-table">
<thead>
<tr>
<th>Mac desk setup or display</th>
<th>Physical pixels to enter</th>
<th>Physical inches / pairing</th>
<th>Alignment tip</th>
</tr>
</thead>
<tbody>
<tr>
<td>MacBook Air 13.6&quot; + 27&quot; 1440p QHD</td>
<td><code>2560x1664</code> + <a href="/resolution/2560x1440/">2560x1440</a></td>
<td><code>13.6&quot; + 27&quot;</code></td>
<td>Bottom-aligned with external desk stand</td>
</tr>
<tr>
<td>MacBook Air 15.3&quot; + 34&quot; Ultrawide</td>
<td><code>2880x1864</code> + <a href="/resolution/3440x1440/">3440x1440</a></td>
<td><code>15.3&quot; + 34&quot;</code></td>
<td>Bottom-aligned; check wide horizon seam</td>
</tr>
<tr>
<td>MacBook Pro 14&quot; Liquid Retina XDR + 27&quot; 4K UHD</td>
<td><code>3024x1964</code> + <a href="/resolution/3840x2160/">3840x2160</a></td>
<td><code>14.2&quot; + 27&quot;</code></td>
<td>Bottom-aligned; check top Menu Bar &amp; notch overlay</td>
</tr>
<tr>
<td>MacBook Pro 16&quot; Liquid Retina XDR + 27&quot; 4K / 5K</td>
<td><code>3456x2234</code> + <code>3840x2160</code> / <code>5120x2880</code></td>
<td><code>16.2&quot; + 27&quot;</code></td>
<td>Bottom-aligned with 27&quot; 4K or Studio Display</td>
</tr>
<tr>
<td>Apple Studio Display 27&quot; 5K (dual or mixed)</td>
<td><code>5120x2880</code> (+ <code>5120x2880</code> or <code>3840x2160</code>)</td>
<td><code>27&quot; + 27&quot;</code></td>
<td>Native 5K; pair with 5K, 4K, or rotated 1440p</td>
</tr>
<tr>
<td>Two 27&quot; 4K monitors</td>
<td><code>3840x2160</code> + <code>3840x2160</code></td>
<td><code>27&quot; + 27&quot;</code></td>
<td>Center horizon; calculate bezel with <code>(mm ÷ 25.4) × PPI</code></td>
</tr>
<tr>
<td>Rotated 24&quot;–27&quot; vertical coding screen</td>
<td><code>1080x1920</code> / <code>1440x2560</code></td>
<td><code>24&quot;–27&quot;</code> portrait wing</td>
<td>Center horizon; check Menu Bar &amp; Lock Screen clock zone</td>
</tr>
</tbody>
</table>
</div>

The MacBook Pro with the PROLED XDR display is slightly different: `3024x1986` at 14.2 inches or `3472x2266` at 16.3 inches. The [Screen Size Finder](/tools/screen-resolution/) shows the size your browser reports, which can differ from the panel when a Mac uses a scaled resolution, so go by the table for MacBooks. For laptop-only pictures, see the [MacBook Pro hub](/devices/macbook-pro/) and [MacBook Air hub](/devices/macbook-air/).

## Step 1: Split your panorama

You can slice pixel-exact Mac files locally in your browser (zero uploads) using either of two tools:

- **Fast two-screen presets:** Open the free [Mac Dual-Monitor Splitter](/tools/mac-dual-monitor-wallpaper-splitter/) (or the [Stacked-Monitor Splitter](/tools/stacked-monitor-wallpaper-splitter/) if your external display sits above an open MacBook), choose **MacBook Air + 4K** or **MacBook 14" + 27" 4K**, and arrange both frames in **2D Arrange Screens** mode.
- **Screens with a similar PPI, with a Menu Bar and Dock preview:** Open the [Multi-Monitor Cropper](/tools/multi-monitor-cropper/), pick your layout, set **Vertical align** to **Bottom desk line** (or fine-tune `Offset Y`) when your screens stand at the same level, and switch **Desktop OS guide** to **macOS Menu Bar + Dock** so the horizon avoids both bars. The cropper matches pixels, not inches. For a MacBook beside an external monitor use the splitter, or objects will look larger on the monitor.

To set the bezel gap in the splitter, measure the combined dead border between the two active screen areas (in millimeters or inches) and multiply by the PPI of your sharpest screen, the one with the highest PPI: **`bezel pixels = (bezel in mm ÷ 25.4) × PPI`**. For example, a 14 mm (0.55 in) combined gap is about **60 px** if that screen is a 27-inch 1440p monitor (~109 PPI), or about **90 px** if it is a 27-inch 4K monitor (~163 PPI). A MacBook is usually the sharpest screen on the desk: the same 14 mm is about **124 px** with a 13.6-inch MacBook Air (~225 PPI) and about **140 px** with a 14-inch MacBook Pro (~254 PPI). Set **Bezel Gap Trim** to that number before you drag the screens, because the slider no longer moves screens that you have dragged, then fine-tune by eye until straight lines cross the seam cleanly. Keep **PNG (Lossless 1:1)** selected and click **Download All (.ZIP)**.

## Step 2: Save permanently and turn off Show on all Spaces

1. Unzip the archive in Finder and move the individual screen files into **`~/Pictures/Wallpapers/`** or another folder that stays put (file names start with `01` / `screen1` for the first display and `02` / `screen2` for the second).
2. Open **System Settings -> Wallpaper**.
3. Switch **Show on all Spaces** **OFF** before clicking any thumbnail—otherwise macOS pushes your selection onto every connected display.
4. Click the thumbnail card for your **Built-in Retina Display** (or left external display) at the top of the Wallpaper window. Under **Your Photos**, click **Add Photo → Choose File** (**Choose…** on Sonoma and Sequoia), pick the first slice, and set scaling to **Fill Screen**.
5. Click the second display card (and third if you run a triple or rotated vertical coding wing) and assign its matching slice with **Fill Screen**.

### Keep horizons level in Displays → Arrange

Open **System Settings → Displays → Arrange…** and verify the white Menu Bar strip sits on your primary monitor and the vertical edge alignment of the blue display boxes mirrors your physical desk. If you switch frequently between macOS and Windows 11 on a USB-C dock, see our companion [Windows 11 mixed horizontal + vertical guide](/guides/match-dual-vertical-horizontal-monitor-wallpapers/) and general [macOS wallpaper guide](/guides/macos/).

## Step 3: Mission Control Spaces and hiding the MacBook notch

When **Show on all Spaces** is off, every Space keeps its own wallpaper. If you use several, set the pictures in each Space, or close the ones you do not need in Mission Control (`Control + Up Arrow`) first. For MacBooks with a camera housing, pick scenes with dark upper skies or `#000000` headroom; see our [Mac menu bar & notch guide](/guides/mac-menu-bar-notch-wallpaper/) and general [macOS wallpaper guide](/guides/macos/). Setting up a standard Windows 11 or mixed PC desk instead? Read our main [Dual-Monitor & Mixed Wallpaper Guide](/guides/dual-monitor/).

<div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
<a href="/tools/mac-dual-monitor-wallpaper-splitter/" class="btn">Open Mac Dual-Monitor Splitter</a>
<a href="/tools/multi-monitor-cropper/" class="btn secondary">Multi-Monitor Cropper</a>
<a href="/guides/match-dual-vertical-horizontal-monitor-wallpapers/" class="btn secondary">Windows 11 Mixed-Monitor Guide</a>
<a href="/devices/macbook-pro/" class="btn secondary">MacBook Pro XDR Hub</a>
<a href="/guides/dual-monitor/" class="btn secondary">General Dual-Monitor Guide</a>
</div>
