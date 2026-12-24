---
title: "macOS Dual-Monitor Span Fix (Sonoma & Sequoia)"
description: "No Span mode on Mac? Split 32:9 or 4K panoramas for MacBook Liquid Retina plus external displays and stop Mission Control Spaces from resetting."
h1: "How to span one wallpaper across two monitors on macOS (Sonoma & Sequoia)"
lead: "Plug an external 4K or 1440p monitor into a MacBook or Mac Studio and you immediately hit a classic Apple omission: macOS has no Span wallpaper button. Because macOS binds every display and Mission Control Space to its own canvas, spanning one panorama cleanly requires native Retina-matched left and right files plus two specific System Settings tweaks."
breadcrumb: "macOS Dual-Monitor Span Fix"
group: "Desktop"
badge: "macOS"
indexTitle: "macOS Dual-Monitor Span Fix (Sonoma & Sequoia)"
summary: "Work around macOS's missing Span button with Liquid Retina + external 4K crops, Show on all Spaces settings, and permanent folder caching."
order: 85
articleClass: "prose guide-article"
article:
  headline: "macOS Dual-Monitor Span Wallpaper Fix for Sonoma and Sequoia"
quickAnswer: "macOS has no built-in Span wallpaper fit mode. To span one panorama across a MacBook and external monitor (or two external Mac displays), export native left and right files in our free Mac Dual-Monitor Wallpaper Splitter using physical Liquid Retina pixel counts, save them inside ~/Pictures/Wallpapers/, turn Show on all Spaces OFF in System Settings -> Wallpaper, and assign each display its matching file in Fill Screen mode."
faqs:
  - q: "Why does macOS not have a built-in Span wallpaper option?"
    a: "macOS binds wallpapers independently to each connected display and Mission Control Space rather than rendering one unified virtual desktop canvas. Splitting a panorama into two native files gives each display crisp HiDPI output while keeping one continuous horizon."
  - q: "What resolution should I enter for a 14-inch or 16-inch MacBook Pro?"
    a: "Ignore the 'Looks like 1512x982' or '1728x1117' logical UI readout in System Settings -> Displays and enter the physical Liquid Retina panel pixels instead: 3024x1964 for MacBook Pro 14-inch, 3456x2234 for MacBook Pro 16-inch, 2560x1664 for MacBook Air 13-inch, or 2880x1864 for MacBook Air 15-inch."
  - q: "Why did both Mac monitors suddenly show the same wallpaper after I assigned them?"
    a: "When the Show on all Spaces toggle is ON in System Settings -> Wallpaper, macOS broadcasts your selection to every connected display and virtual Desktop. Turn Show on all Spaces OFF first, then assign the left and right crops separately."
  - q: "Why does my Mac revert to the default wallpaper after rebooting or waking from clamshell mode?"
    a: "macOS stores a file path reference to your wallpaper. If you assign images directly from ~/Downloads and later empty Downloads, macOS falls back to the stock background on the next wake or restart. Always move split files to a permanent folder like ~/Pictures/Wallpapers/ first."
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
llmsSummary: "How to span one continuous wallpaper across MacBook Liquid Retina and external 4K/1440p displays on macOS Sonoma and Sequoia"
---

## Why Preview cropping fails on MacBook + external setups

Older tutorials suggest slicing a [5120x1440 panorama](/resolution/5120x1440/) down the middle in Preview. That only aligns when two identical external monitors sit at the exact same height. On a MacBook Air or MacBook Pro next to a 27-inch external display, two Apple-specific quirks break a 50/50 split:

- **Liquid Retina HiDPI density vs. external PPI:** A 14.2-inch MacBook Pro packs `3024x1964` physical pixels (`254 PPI`), whereas a 27-inch 4K monitor runs at `163 PPI` and a 27-inch QHD display at `109 PPI`. Without physical inch scaling, subjects shrink dramatically on the MacBook screen.
- **Notch and lower laptop deck:** Open MacBooks sit lower than desktop monitor stands and carry a top camera housing, requiring vertical offset and dark upper headroom.

## Mac physical pixel and inch reference table

Always use **physical backing pixels**—not scaled macOS "Looks like" UI points—inside the [Mac Dual-Monitor Wallpaper Splitter](/tools/mac-dual-monitor-wallpaper-splitter/):

<div class="res-table-wrap" tabindex="0" role="group" aria-label="Scrollable table">
<table class="res-table">
<thead>
<tr>
<th>Mac desk setup</th>
<th>Display 1 physical pixels</th>
<th>Display 2 physical pixels</th>
<th>Physical inches</th>
</tr>
</thead>
<tbody>
<tr>
<td>MacBook Pro 14&quot; + 27&quot; 4K UHD</td>
<td><code>3024x1964</code></td>
<td><a href="/resolution/3840x2160/">3840x2160</a></td>
<td><code>14.2&quot; + 27&quot;</code></td>
</tr>
<tr>
<td>MacBook Pro 16&quot; + 27&quot; 4K / 5K Studio</td>
<td><code>3456x2234</code></td>
<td><code>3840x2160</code> / <code>5120x2880</code></td>
<td><code>16.2&quot; + 27&quot;</code></td>
</tr>
<tr>
<td>MacBook Air 13&quot; + 27&quot; 1440p QHD</td>
<td><code>2560x1664</code></td>
<td><a href="/resolution/2560x1440/">2560x1440</a></td>
<td><code>13.6&quot; + 27&quot;</code></td>
</tr>
<tr>
<td>MacBook Air 15&quot; + 34&quot; Ultrawide</td>
<td><code>2880x1864</code></td>
<td><a href="/resolution/3440x1440/">3440x1440</a></td>
<td><code>15.3&quot; + 34&quot;</code></td>
</tr>
<tr>
<td>Dual 27&quot; 4K / Studio Displays (Mac mini)</td>
<td><code>3840x2160</code></td>
<td><code>3840x2160</code></td>
<td><code>27&quot; + 27&quot;</code></td>
</tr>
</tbody>
</table>
</div>

Verify your connected Mac panels in one click with the [Screen Resolution Finder](/tools/screen-resolution/) or browse dedicated laptop crops in the [MacBook Pro hub](/devices/macbook-pro/) and [MacBook Air hub](/devices/macbook-air/).

## Step 1: Split your panorama locally in 15 seconds

1. Open the free [Mac Dual-Monitor Wallpaper Splitter](/tools/mac-dual-monitor-wallpaper-splitter/) (or use the [Stacked Monitor Splitter](/tools/stacked-monitor-wallpaper-splitter/) if your external display sits above an open MacBook).
2. Choose **MacBook Air + 4K**, **MacBook 14" + 27" 4K**, or enter your custom physical pixels and diagonal inches.
3. Align both frames in **2D Arrange Screens** mode and set **Bezel Gap** to `50–110 px` to account for the gap between the laptop chassis and external monitor bezel.
4. Click **Download All (.ZIP)**. Processing runs 100% locally on HTML5 Canvas inside Safari or Chrome.

## Step 2: Save permanently and turn off Show on all Spaces

1. Unzip the archive and move `01-left` and `02-right` into **`~/Pictures/Wallpapers/`** so macOS never loses the path after emptying Downloads.
2. Open **System Settings -> Wallpaper**.
3. Switch **Show on all Spaces** **OFF** before clicking any thumbnail.
4. Select the **left display preview** at the top, click **Add Photo -> Choose**, select `01-left`, and pick **Fill Screen**.
5. Select the **right display preview**, choose `02-right`, and set it to **Fill Screen**.

## Step 3: Mission Control Spaces and hiding the MacBook notch

When **Show on all Spaces** is off, existing extra virtual Desktops keep their older wallpaper. Close unused Spaces in Mission Control (`Ctrl + Up Arrow`) before assigning your split files—new Spaces inherit the current display's image automatically. For MacBooks with a camera housing, pick scenes with dark upper skies or `#000000` headroom; see our [Mac menu bar & notch guide](/guides/mac-menu-bar-notch-wallpaper/) and general [macOS wallpaper guide](/guides/macos/). Setting up a Windows 11 or mixed PC desk instead? Read our main [Dual-Monitor & Mixed Wallpaper Guide](/guides/dual-monitor/).

<div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
<a href="/tools/mac-dual-monitor-wallpaper-splitter/" class="btn">Open Mac Dual-Monitor Splitter</a>
<a href="/devices/dual-monitor/" class="btn secondary">32:9 Dual-Monitor Panoramas</a>
<a href="/devices/macbook-pro/" class="btn secondary">MacBook Pro XDR Hub</a>
<a href="/guides/dual-monitor/" class="btn secondary">General Dual-Monitor Guide</a>
</div>
