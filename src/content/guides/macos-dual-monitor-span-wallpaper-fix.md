---
title: "Span One Wallpaper Across Two Monitors on macOS"
description: "Fix missing macOS Span mode in 30 seconds: split any 32:9 or 4K panorama for MacBook Retina plus external monitors and keep Spaces from resetting."
h1: "How to span one wallpaper across two monitors on macOS (Sonoma &amp; Sequoia)"
lead: "Plug an external 4K or 1440p display into a MacBook or Mac Studio and you quickly discover a classic Apple omission: macOS has no Span wallpaper button. Because Apple treats every display and Mission Control Space as an independent canvas, stretching one panoramic photo across two Mac screens requires two exact pre-cut files—a task that takes under 30 seconds in your browser with zero paid menu-bar apps."
breadcrumb: "macOS Dual-Monitor Span Fix"
group: "Desktop"
badge: "macOS"
indexTitle: "Span One Wallpaper Across Two Monitors on macOS"
summary: "Work around macOS's missing Span option with exact Retina + external 4K crops, physical inch matching, and Spaces persistence tips."
order: 85
article:
  headline: "How to Span One Continuous Wallpaper Across Two Monitors on macOS"
quickAnswer: "macOS does not include a built-in Span wallpaper fit mode. To span one continuous panorama across two Mac screens, open the free Mac Dual-Monitor Wallpaper Splitter, pick your MacBook Retina plus external 4K or dual-external preset, download the left and right crops as a ZIP into ~/Pictures/Wallpapers, turn off Show on all Spaces in System Settings -> Wallpaper, and assign each display its matching file."
faqs:
  - q: "Why doesn't macOS have a built-in Span wallpaper setting like Windows 11?"
    a: "macOS binds wallpapers to individual Mission Control Spaces on each connected display rather than rendering one shared virtual desktop surface. Splitting a 32:9 panorama into separate left and right files gives each display its native Retina image while creating a continuous horizon across your desk."
  - q: "What pixel resolution should I enter for a 14-inch or 16-inch MacBook Pro?"
    a: "Ignore the 'Looks like 1512×982' or '1728×1117' logical UI readout in System Settings -> Displays and use the physical Liquid Retina panel pixels instead: 3024×1964 for MacBook Pro 14-inch, 3456×2234 for MacBook Pro 16-inch, 2560×1664 for MacBook Air 13-inch, or 2880×1864 for MacBook Air 15-inch."
  - q: "Why did both Mac monitors suddenly show the same wallpaper after I assigned them?"
    a: "Leaving the Show on all Spaces toggle turned ON in System Settings -> Wallpaper causes macOS to broadcast your next wallpaper click to every connected display and virtual Desktop. Switch Show on all Spaces OFF first, then assign the left and right images separately."
faqId: "macos-dual-span-fix-faq-heading"
picks:
  mode: "grid"
  sectionId: "macos-span-picks-heading"
  heading: "Notch-clean 32:9 panoramas for dual Mac displays"
  href: "/devices/dual-monitor/"
  linkText: "Browse all 32:9 dual-monitor panoramas →"
  queries:
    - pool: "browse"
      orientation: "landscape"
      minRatio: 2.8
      categories: ["dark", "minimal", "architecture", "nature"]
      limit: 6
  limit: 6
llmsTitle: "macOS Dual-Monitor Span Wallpaper Fix"
llmsSummary: "How to span one continuous wallpaper across MacBook Liquid Retina and external 4K/1440p displays without third-party apps"
---

## Why manual cropping in Preview falls short on MacBooks

Many older tutorials suggest opening a [5120×1440 panorama](/resolution/5120x1440/) in macOS Preview, dragging a selection box across `2560` pixels, and saving two halves. That shortcut only works when you run **two identical external monitors** standing at the exact same height.

If your desk pairs a **MacBook Air or MacBook Pro** on a stand next to a 27-inch or 32-inch external monitor, two Apple-specific quirks ruin a simple 50/50 split:

- **Retina HiDPI density vs. external PPI:** A 14.2-inch MacBook Pro packs `3024×1964` physical pixels (`254 PPI`) into a compact screen, while a 27-inch 4K monitor spreads `3840×2160` pixels across nearly twice the physical width (`163 PPI`), and a 27-inch QHD monitor sits at `109 PPI`. Without physical diagonal-inch scaling, mountains or architectural lines shrink to half size on the laptop screen.
- **Camera notch and height offset:** Modern MacBooks sit lower on the desk and include a top camera housing, meaning both vertical offset and dark upper headroom matter.

## Common Mac dual-screen pixel & inch presets

When configuring the [Mac Dual-Monitor Wallpaper Splitter](/tools/mac-dual-monitor-wallpaper-splitter/), always target physical panel pixels rather than scaled macOS "Looks like" UI points:

<div class="res-table-wrap">
<table class="res-table">
<thead>
<tr>
<th>Mac desk setup</th>
<th>Display 1 physical grid</th>
<th>Display 2 physical grid</th>
<th>Physical inches</th>
</tr>
</thead>
<tbody>
<tr>
<td>MacBook Pro 14&quot; + 27&quot; 4K UHD</td>
<td><code>3024×1964</code></td>
<td><a href="/resolution/3840x2160/">3840×2160</a></td>
<td><code>14.2&quot; + 27&quot;</code></td>
</tr>
<tr>
<td>MacBook Pro 16&quot; + 27&quot; 4K / 5K Studio</td>
<td><code>3456×2234</code></td>
<td><code>3840×2160</code> / <code>5120×2880</code></td>
<td><code>16.2&quot; + 27&quot;</code></td>
</tr>
<tr>
<td>MacBook Air 13&quot; + 27&quot; 1440p QHD</td>
<td><code>2560×1664</code></td>
<td><a href="/resolution/2560x1440/">2560×1440</a></td>
<td><code>13.6&quot; + 27&quot;</code></td>
</tr>
<tr>
<td>MacBook Air 15&quot; + 34&quot; Ultrawide</td>
<td><code>2880×1864</code></td>
<td><a href="/resolution/3440x1440/">3440×1440</a></td>
<td><code>15.3&quot; + 34&quot;</code></td>
</tr>
<tr>
<td>Dual 27&quot; 4K / Studio Displays (Mac mini)</td>
<td><code>3840×2160</code></td>
<td><code>3840×2160</code></td>
<td><code>27&quot; + 27&quot;</code></td>
</tr>
</tbody>
</table>
</div>

You can verify any connected monitor's true backing resolution in one click with our [Screen Resolution Finder](/tools/screen-resolution/) or browse dedicated 16:10 laptop picks in the [MacBook Pro hub](/devices/macbook-pro/) and [MacBook Air hub](/devices/macbook-air/).

## Step 1: Split your panorama locally in 15 seconds

1. Open the free [Mac Dual-Monitor Wallpaper Splitter](/tools/mac-dual-monitor-wallpaper-splitter/) (or click **Split for 2–3 monitors** directly on any wide wallpaper in our [Dual-Monitor 32:9 hub](/devices/dual-monitor/)).
2. Select **MacBook 14" + 27" 4K**, **Dual 1440p**, **Dual 4K**, or enter your custom pixel dimensions and diagonal inches. If your external monitor sits above your open MacBook instead of beside it, switch to the [Stacked Monitor Wallpaper Splitter](/tools/stacked-monitor-wallpaper-splitter/).
3. Drag the image on the preview canvas and adjust **Vertical Offset** plus **Bezel Gap** (`50–110 px` covers the gap between an open laptop chassis and an external bezel) until the horizon aligns across both frames.
4. Click **Download All (.ZIP)**. Everything runs locally on HTML5 Canvas inside Safari or Chrome—your files never leave your Mac.

## Step 2: Move files to a permanent folder and assign per display

macOS caches wallpaper paths by file location. If you assign an image straight out of `~/Downloads` and empty your Downloads folder next week, macOS reverts that screen to its stock graphic after rebooting or waking from clamshell sleep.

1. Unzip the folder and move `01-left` and `02-right` into **`~/Pictures/Wallpapers/`**.
2. Open **System Settings → Wallpaper**.
3. **Critical step:** Turn **Show on all Spaces** **OFF** before picking any image.
4. Click the **left display preview** at the top of the settings window, click **Add Photo → Choose**, select `01-left`, and set the fit dropdown to **Fill Screen**.
5. Click the **right display preview** at the top, click **Add Photo → Choose**, select `02-right`, and set it to **Fill Screen**.

## Step 3: Keep Mission Control Spaces and the MacBook notch clean

If you use multiple virtual Desktops in Mission Control, remember that when **Show on all Spaces** is off, existing extra Spaces keep whatever background they had previously. Either close unused Desktops in Mission Control (`Ctrl + Up Arrow`) before assigning your split files—newly created Spaces inherit the current display's wallpaper—or assign the matching half once per active Space.

Finally, for MacBook Pro and MacBook Air screens with a camera housing, dark upper sky or pure `#000000` top framing makes the notch disappear completely beside your external OLED or IPS monitor; see our [Mac menu bar & notch wallpaper guide](/guides/mac-menu-bar-notch-wallpaper/) and general [macOS wallpaper guide](/guides/macos/) for extra Dock and P3 color tips.

<div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
<a href="/tools/mac-dual-monitor-wallpaper-splitter/" class="btn">Open Mac Dual-Monitor Splitter</a>
<a href="/devices/dual-monitor/" class="btn secondary">32:9 Dual-Monitor Panoramas</a>
<a href="/devices/macbook-pro/" class="btn secondary">MacBook Pro XDR Hub</a>
<a href="/resolution/5120x1440/" class="btn secondary">5120×1440 Gallery</a>
<a href="/tools/dual-monitor-splitter/" class="btn secondary">All Multi-Monitor Tools</a>
</div>
