---
route: "/tools/depth-effect-crop-checker/"
title: "Phone Depth-Effect Crop Checker (iOS & Android)"
description: "Check and crop any wallpaper for iPhone and Android Lock Screen Depth Effect. Align your subject cleanly behind the clock and export lossless PNG."
h1: "Phone Lock Screen Depth-Effect Crop Checker"
lead: "Make the Lock Screen clock tuck cleanly behind mountain peaks, architecture, or portraits on the first try. Preview exact iOS and Android Depth Effect overlap zones, nudge your crop, and export a ready-to-apply portrait PNG locally."
faqs:
  - q: "Why is the Depth Effect option grayed out on my iPhone Lock Screen?"
    a: "iOS disables Depth Effect automatically if you have widgets placed under the clock, if the subject covers too much of the clock digits (more than roughly 25 to 30% of the numeral height), or if the subject lacks a crisp, high-contrast edge against the background."
  - q: "Where should the top of my subject sit for iOS Depth Effect to trigger reliably?"
    a: "Position the highest peak, roofline, or silhouette edge right across the bottom 15 to 25% of the Lock Screen clock numerals—typically between 21% and 27% down from the top edge of a 1290x2796 canvas."
  - q: "Does Depth Effect work on Android phones as well as iPhones?"
    a: "Yes. Recent versions of Android, Samsung One UI, Xiaomi HyperOS, and Pixel lock screen themes support foreground-behind-clock layering, and they follow the same rule: clean subject separation in the upper-middle clock overlap band."
  - q: "Can I crop a horizontal 4K desktop photo into a Depth-Effect phone wallpaper?"
    a: "You can test any photo, though cropping a 3840x2160 landscape image vertically leaves only about 1000 px width. For razor-sharp subject edges that iOS segmentation detects easily, start with a native portrait file (1290x2796 or 1440x3120)."
  - q: "Does this tool upload my photos to a server?"
    a: "No. Cropping, safe-zone overlay rendering, and PNG export run 100% locally inside your browser on HTML5 Canvas."
---

## Why Depth Effect fails on most random phone wallpapers

The Lock Screen Depth Effect—where a mountain ridge, skyscraper spire, or foreground silhouette overlaps the lower edge of the time display—looks effortless when it works, yet fails silently on most downloaded images. iOS and Android segmentation engines enforce strict geometric rules before they allow a subject to layer in front of the clock:

1. **Exact vertical overlap band:** If your subject sits too low (below the clock), nothing overlaps. If it rises too high (covering more than ~30% of the clock digits), the OS refuses to enable Depth Effect so the time remains readable.
2. **Clean edge separation:** Soft mist, busy tree branches, or low-contrast shadows against a similar sky confuse the depth mask. Crisp silhouettes against open sky, solid color, or pure `#000000` black trigger reliably.
3. **Zero conflicting widgets on iOS:** Adding a widget row underneath the clock on iPhone immediately turns Depth Effect off, regardless of how well the image is cropped.

## Exact Depth-Effect vertical zones and export sizes

Use these coordinates inside the Depth-Effect Crop Checker to position your subject edge accurately before exporting:

<div class="res-table-wrap" tabindex="0" role="group" aria-label="Scrollable table">
<table class="res-table">
<thead>
<tr>
<th>Device / Target</th>
<th>Export resolution</th>
<th>Clock zone (% from top)</th>
<th>Ideal subject-top overlap band</th>
</tr>
</thead>
<tbody>
<tr>
<td>iPhone 16 Pro Max / 15 Pro Max</td>
<td><code>1290x2796</code> / <code>1320x2868</code></td>
<td><code>12% – 27%</code></td>
<td><code>21% – 26%</code> (bottom quarter of digits)</td>
</tr>
<tr>
<td>iPhone 16 / 15 / 14 (Standard &amp; Pro)</td>
<td><code>1179x2556</code> / <code>1206x2622</code></td>
<td><code>12% – 27%</code></td>
<td><code>21% – 26%</code> (keep top 18% completely clear)</td>
</tr>
<tr>
<td>Samsung Galaxy S24 / S25 Ultra</td>
<td><code>1440x3120</code></td>
<td><code>11% – 26%</code></td>
<td><code>20% – 25%</code> (crisp foreground silhouette)</td>
</tr>
<tr>
<td>Google Pixel Pro (20:9)</td>
<td><code>1344x2992</code> / <code>1440x3120</code></td>
<td><code>12% – 27%</code></td>
<td><code>21% – 26%</code> (test with large clock style)</td>
</tr>
</tbody>
</table>
</div>

## Step-by-step: align and export a Depth-Effect wallpaper in 30 seconds

1. **Drop your portrait wallpaper onto the canvas:** Start with a high-contrast vertical image featuring a clear peak, monument, architectural edge, or isolated object against clean sky or `#000000` space.
2. **Pan and zoom until the top edge hits the green overlap band:** Align the highest tip of your subject so it gently kisses the lower 15–25% of the clock numerals—never let it block the center bar of the digits.
3. **Check top headroom and bottom controls:** Make sure the Dynamic Island / status bar stays uncluttered and the bottom 13% leaves room for flashlight and camera buttons.
4. **Export lossless PNG and apply on your phone:** Download the cropped PNG, transfer it losslessly (AirDrop, Quick Share, or direct browser save), tap the `...` menu on the iOS Lock Screen editor, and confirm **Depth Effect** is checked (with no widgets under the clock).

## Troubleshooting when Depth Effect still will not activate

- **Remove Lock Screen widgets on iOS:** Even one small weather or battery widget disables Depth Effect.
- **Increase local contrast behind the subject tip:** If the top edge blends into clouds, nudge the crop slightly or pick a scene with cleaner sky separation. Read our dedicated [iPhone Depth Effect guide](/guides/iphone-depth-effect/) for iOS-specific tips.
- **Check full UI readability:** Test notifications and widget layouts in our [Lock Screen Previewer](/tools/lock-screen-preview/), or browse ready-to-crop vertical scenes in our [Phone Wallpapers gallery](/phone/) and [AMOLED Phone gallery](/phone/amoled/).
