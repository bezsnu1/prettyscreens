---
route: "/tools/multi-monitor-cropper/"
title: "Custom Multi-Monitor Wallpaper Studio & Bezel Cropper"
description: "Crop any gallery wallpaper or local photo to exact multi-monitor, phone + desktop, ultrawide, and bezel-compensated resolutions. 100% browser Canvas PNG/WebP."
h1: "Custom Multi-Monitor Wallpaper Studio & Exact Bezel Cropper"
lead: "Pick any wallpaper from our curated 4K and panoramic gallery or drop your own photo locally, configure exact screen pixels and physical bezel width, check live clock and taskbar zones, and export pixel-exact PNG or WebP slices."
faqs:
  - q: "How does bezel compensation make horizons line up across two or three monitors?"
    a: "Physical monitor bezels occupy real horizontal space between glowing pixel grids. When bezel compensation is enabled, the studio trims out the exact width of those frames (in virtual pixels) from the source image so straight lines like ocean horizons, bridges, and rooflines pass behind the bezel at their true physical angle instead of jumping across the gap."
  - q: "How do I calculate my monitor bezel width in pixels?"
    a: "Measure the combined width of the two touching bezels in millimeters (for example, two 5 mm frames equal 10 mm total). Enter that millimeter number and your monitor diagonal inches into the built-in Bezel Calculator, or multiply (bezel_mm / 25.4) by your screen PPI. A typical pair of thin 27-inch 1440p bezels equals roughly 40 to 48 pixels."
  - q: "Can I crop one wallpaper for both my iPhone lock screen and my 1440p or 4K desktop?"
    a: "Yes. Choose the iPhone 16 Pro Max + Desktop 2560x1440 preset (or click + Add Phone next to any monitor setup), toggle the Lock Screen Clock overlay to keep the top 30% clear, and download each screen as a separate lossless PNG or sharp WebP file."
  - q: "Should I download separate screen files or a single wide span?"
    a: "Download separate files (or the all-in-one ZIP) whenever your monitors have different resolutions, mixed horizontal and vertical orientations, or different DPI scaling—and always on macOS. Use a Single Wide Span file for identical side-by-side monitors on Windows 11 Span mode or single-panel 32:9 displays like the Samsung Odyssey G9."
  - q: "Are my uploaded photos sent to a server?"
    a: "Never. Every drag, zoom, bezel cut, overlay preview, and PNG/WebP/ZIP export runs 100% locally inside your browser using HTML5 Canvas. Nothing is uploaded, stored, or watermarked."
---

## How to use the Custom Multi-Monitor Wallpaper Studio

1. **Choose your source image:** Click any curated wallpaper below, type a keyword into the **Search all wallpapers** bar to load any image from PrettyScreens, or drag and drop your own PNG, JPG, WebP, or AVIF photo directly onto the canvas.
2. **Select a screen preset or build your own desk:** Pick a one-click layout such as **Dual 27" 1440p + Vertical 1080p**, **iPhone 16 Pro Max + Desktop 2560×1440**, **Triple 48:9**, or **Ultrawide 3440×1440**. You can add up to 4 screens, customize exact width and height in pixels, shift vertical offsets (`Offset Y`), and set per-gap bezel width (`Bezel →`).
3. **Frame with live UI safe-zone previews:** Drag directly on the canvas to pan, scroll to zoom (`100%–300%`), and toggle the **Lock Screen Clock**, **Windows 11 Taskbar / macOS Dock**, and **Bezel Cut Guides** so no important landmark hides behind the clock, taskbar, or physical frame.
4. **Export pixel-exact PNG or WebP:** Choose **PNG (Lossless)** for zero compression banding or **WebP (92%)** for lightweight crispness, then download each screen individually, grab all screens in one `.ZIP` with setup steps, or export a **Single Wide Span** image.

## Quick reference: common mixed-monitor bezel & resolution targets

<div class="res-table-wrap" tabindex="0" role="group" aria-label="Scrollable table">
<table class="res-table">
<thead>
<tr>
<th>Desk configuration</th>
<th>Screen dimensions (px)</th>
<th>Typical bezel gap</th>
<th>Recommended export</th>
</tr>
</thead>
<tbody>
<tr>
<td>Dual 27&quot; 1440p + Vertical 24&quot; 1080p</td>
<td><code>2560×1440</code> + <code>2560×1440</code> + <code>1080×1920</code></td>
<td>44 px each</td>
<td>Separate files (.ZIP)</td>
</tr>
<tr>
<td>iPhone 16 Pro Max + 27&quot; QHD Desktop</td>
<td><code>1320×2868</code> + <code>2560×1440</code></td>
<td>0–32 px</td>
<td>Separate files (.ZIP)</td>
</tr>
<tr>
<td>Triple 27&quot; 1440p (48:9 Span)</td>
<td><code>2560×1440</code> × 3 (<code>7680×1440</code>)</td>
<td>44 px × 2</td>
<td>Single Span or .ZIP</td>
</tr>
<tr>
<td>34&quot; Ultrawide Curved 21:9</td>
<td><code>3440×1440</code></td>
<td>0 px</td>
<td>Single PNG / WebP</td>
</tr>
<tr>
<td>MacBook Pro 14&quot; + External 27&quot; 4K</td>
<td><code>3024×1964</code> + <code>3840×2160</code></td>
<td>52 px (bottom aligned)</td>
<td>Separate files (.ZIP)</td>
</tr>
</tbody>
</table>
</div>

## Learn how to apply mixed-monitor wallpapers cleanly

- [Mixed Horizontal + Vertical Monitor Wallpaper Setup on Windows 11](/guides/mixed-horizontal-vertical-monitor-wallpaper-windows-11/) — align mismatched heights, avoid Span distortion, and assign per-monitor slices cleanly.
- [Mixed-Resolution & Bezel Wallpaper Setup on macOS](/guides/mixed-resolution-bezel-wallpaper-setup-macos/) — handle Retina HiDPI scaling, Menu Bar and Dock margins, and per-display Spaces on Sonoma and Sequoia.
- [Dual-Monitor & Triple-Monitor Setup Guides](/guides/dual-monitor/) — deeper reference for standard two- and three-screen rigs.
