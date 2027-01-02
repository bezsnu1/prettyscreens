---
route: "/tools/print-dpi-checker/"
title: "Print & Poster DPI Checker: Exact A3, A2 & 24×36″ Sharpness"
description: "Check how large any 4K, 8K, or local wallpaper prints at 300 or 150 DPI without pixelation. Compare A4, A3, A2, 24×36″ posters and crop loss in your browser."
h1: "Print & Poster DPI Checker (300 / 150 DPI Calculator)"
lead: "Test any PrettyScreens 4K wallpaper, 8K master, or local photo against A4, A3, A2, 18×24″, 24×36″, and panoramic canvas sizes to see exact effective DPI, edge crop loss, and crisp viewing distance before ordering a print."
faqs:
  - q: "How big can you print a 4K wallpaper (3840×2160) without pixelation?"
    a: "At 300 DPI, a 3840×2160 image prints at 12.8×7.2 inches (32.5×18.3 cm). Standard paper is not as wide as 16:9, so Fill page trims the sides and sharpness drops: 270 DPI on 8×10 inches, 261 DPI on A4, 185 DPI on A3 and 131 DPI on A2. That makes A3 and 12×18 inches the largest standard sizes that stay above the 150 DPI used for wall posters. With White border the whole image fits, and the same file reaches 328 DPI on A4 and 164 DPI on A2."
  - q: "What resolution do I need for a crisp 24×36 inch poster?"
    a: "A full 24×36 inch wall poster requires 3600×5400 pixels for crisp 150 DPI wall viewing and 7200×10800 pixels (about 78 megapixels) for 300 DPI sharpness up close. An 8K file has 33 megapixels and prints at 180 DPI with Fill page, which is enough for a wall. A 4K file reaches only 90 DPI with Fill page or 107 DPI with White border, so use an 8K file or 2× AI upscaling for a poster this large."
  - q: "What is the difference between 300 DPI and 150 DPI for printing?"
    a: "300 DPI (dots per inch) is the standard for photo books, desk frames, and gallery prints held 10–14 inches from your eyes. 150 DPI is the sweet spot for framed wall posters viewed from 2–4 feet away, where human 20/20 acuity (3438 / DPI inches) can no longer distinguish individual pixels."
  - q: "Why does borderless printing lower effective DPI on a 16:9 wallpaper?"
    a: "Standard posters like A3 (1.41:1) and 24×36 inches (1.5:1) are taller than a 16:9 (1.78:1) 4K wallpaper. Filling the sheet edge-to-edge crops about 16–20% of the width, leaving fewer pixels to stretch across the frame. Switching to White border preserves 100% of your wallpaper with zero crop loss."
  - q: "Does the Print Size Checker upload my photos?"
    a: "No. Local image decoding, pixel dimension verification, DPI calculation, and the framed poster canvas preview run 100% privately inside your browser."
---

## 300 DPI vs 150 DPI print resolution reference chart

Compare exact pixel requirements for popular ISO (`A4`, `A3`, `A2`) and US sizes (`8×10″`, `18×24″`, `24×36″`, `12×36″`). The last column shows the DPI you get from common files with **Fill page**, the checker's default mode. 4K is 3840×2160, 5K is 5120×2880 and 8K is 7680×4320.

<div class="res-table-wrap" tabindex="0" role="group" aria-label="Print and poster DPI pixel requirement chart">
<table class="res-table">
<thead>
<tr>
<th>Print / Poster Size</th>
<th>Physical Size</th>
<th>300 DPI (Gallery)</th>
<th>150 DPI (Wall Poster)</th>
<th>DPI with Fill page</th>
</tr>
</thead>
<tbody>
<tr>
<td><strong>8×10″ Frame</strong></td>
<td>20.3 × 25.4 cm</td>
<td>2400 × 3000 px</td>
<td>1200 × 1500 px</td>
<td>4K: 270, 5K: 360</td>
</tr>
<tr>
<td><strong>A4 Art Print</strong></td>
<td>21.0 × 29.7 cm</td>
<td>2481 × 3507 px</td>
<td>1241 × 1754 px</td>
<td>4K: 261, 5K: 348</td>
</tr>
<tr>
<td><strong>A3 Wall Print</strong></td>
<td>29.7 × 42.0 cm</td>
<td>3507 × 4962 px</td>
<td>1754 × 2481 px</td>
<td>4K: 185, 5K: 246, 8K: 370</td>
</tr>
<tr>
<td><strong>A2 Medium Poster</strong></td>
<td>42.0 × 59.4 cm</td>
<td>4962 × 7017 px</td>
<td>2481 × 3509 px</td>
<td>4K: 131, 5K: 174, 8K: 261</td>
</tr>
<tr>
<td><strong>18×24″ Studio Poster</strong></td>
<td>45.7 × 61.0 cm</td>
<td>5400 × 7200 px</td>
<td>2700 × 3600 px</td>
<td>4K: 120, 5K: 160, 8K: 240</td>
</tr>
<tr>
<td><strong>24×36″ Wall Poster</strong></td>
<td>61.0 × 91.4 cm</td>
<td>7200 × 10800 px</td>
<td>3600 × 5400 px</td>
<td>4K: 90, 5K: 120, 8K: 180</td>
</tr>
<tr>
<td><strong>12×36″ Panorama Canvas</strong></td>
<td>30.5 × 91.4 cm</td>
<td>3600 × 10800 px</td>
<td>1800 × 5400 px</td>
<td>5120×1440: 120, 8K: 213</td>
</tr>
</tbody>
</table>
</div>

## How to prepare a wallpaper for crisp printing

1. **Always download the highest-resolution original** — use [True 4K UHD Wallpapers](/4k/) (`3840×2160`), [Dual 32:9 (`5120×1440`)](/resolution/5120x1440/), or [Panoramic Collections](/collections/dual-monitor-panoramas/) instead of compressed previews.
2. **Match paper ratio before ordering** — if borderless fill trims key subjects on A3 or 24×36″ paper, switch to **White border** or reframe precisely in our [Multi-Monitor Cropper & Cropper](/tools/multi-monitor-cropper/).
3. **Check viewing distance, not just 300 DPI** — framed posters mounted above a desk or sofa are viewed from 3–6 feet away, where **150–200 DPI** looks indistinguishable from 300 DPI.
