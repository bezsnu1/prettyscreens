---
route: "/tools/amoled-black-checker/"
title: "AMOLED True Black #000000 Checker (Free Local Tool)"
description: "Measure the exact percentage of true #000000 black pixels in any wallpaper locally. Spot fake dark grays, save OLED battery, and convert to lossless PNG."
h1: "AMOLED True Black (#000000) Pixel Checker"
lead: "Find out if your dark wallpaper actually turns OLED pixels off. Drop in any image to see how much of it is exact #000000, show those areas with a mask, and export a clean lossless PNG. Everything runs in your browser."
faqs:
  - q: "What percentage of true #000000 black makes a great AMOLED wallpaper?"
    a: "There is no official limit. This checker gives its top grade from 45% true black, calls 20 to 45% OLED friendly and 5 to 20% dark. Where the black sits matters too: large plain areas around the clock and along the edges look best on an OLED phone."
  - q: "Why does a wallpaper that looks black to my eyes show 0% true #000000 in the checker?"
    a: "JPEG compression, re-saving by apps and websites, or lifted shadows in an edit can shift pure #000000 pixels up to #020202, #050505, or #121212. Those shades look black in daylight, but the pixels still give off a little light."
  - q: "Does exporting as PNG preserve #000000 black pixels better than JPEG?"
    a: "Yes. JPEG works in small 8x8 blocks and can add faint noise to black areas, most often next to bright edges, so #000000 may become #010101 or #030303. PNG is lossless and keeps every #000000 pixel as it is."
  - q: "How much battery does a true #000000 wallpaper save on an OLED phone?"
    a: "Less than many pages claim, because a wallpaper is only on screen for short moments. In a 2021 Purdue University study of six Google apps on four OLED phones, switching from light to dark mode saved 3 to 9% of power on average at 30 to 50% brightness, and 39 to 47% at full brightness. That was dark mode inside apps, not a wallpaper, so treat a black wallpaper as a small extra."
  - q: "Does true #000000 black cause uneven burn-in on OLED phones or monitors?"
    a: "A pixel that is off does not age, so black areas are not the problem. Uneven wear comes from bright, still elements, such as a white taskbar or a fixed icon, shown at high brightness for a very long time. Our OLED burn-in guide lists safe habits."
---

## Why "dark" wallpapers often fail on OLED and AMOLED screens

On an LCD monitor, a constant backlight shines behind the entire panel whether a pixel is white or black. On an **OLED, AMOLED, LTPO OLED, or QD-OLED** screen, every individual pixel generates its own light. Only exact `#000000` (`RGB 0, 0, 0`) asks a pixel to give off no light at all.

Images labeled "AMOLED black" can fail this test. A small lift of the shadows in an edit, or strong JPEG compression, turns `#000000` into `#040404` or `#121212`. In a lit room you may not notice. At night you can see a faint gray glow next to the phone bezel.

## True black `#000000` vs. near-black dark grays

What the common dark shades mean on an OLED screen:

<div class="res-table-wrap" tabindex="0" role="group" aria-label="Scrollable table">
<table class="res-table">
<thead>
<tr>
<th>Hex shade</th>
<th>RGB values</th>
<th>OLED pixel</th>
<th>Visual &amp; battery result</th>
</tr>
</thead>
<tbody>
<tr>
<td><code>#000000</code> (True Black)</td>
<td><code>0, 0, 0</code></td>
<td>Off</td>
<td>No light at all; the picture blends into the bezel in a dark room</td>
</tr>
<tr>
<td><code>#010101</code> – <code>#050505</code> (JPEG noise)</td>
<td><code>1–5</code></td>
<td>On, extremely dim</td>
<td>Looks black, but does not count as true black; the threshold slider can clean it up</td>
</tr>
<tr>
<td><code>#121212</code> (Material Dark Gray)</td>
<td><code>18, 18, 18</code></td>
<td>On, dim</td>
<td>A gray area you can see in a dark room</td>
</tr>
<tr>
<td><code>#1E1E1E</code> – <code>#282828</code> (Charcoal)</td>
<td><code>30–40</code></td>
<td>On</td>
<td>Clearly gray next to true black; fine for windows and menus</td>
</tr>
</tbody>
</table>
</div>

## How the local AMOLED Black Checker works

1. **Add your picture:** Choose **Upload image**, drop a JPG, PNG, or WebP onto the preview, or click one of the samples. The picture stays in your browser and is not uploaded.
2. **Read the numbers:** **True Black (#000000)** is the share of exact `RGB(0, 0, 0)` pixels. **Near-Black** is the share of very dark pixels, up to `RGB 16`, that are not fully off. While you move the slider you see a rough share marked with ≈. The exact figure follows a moment later, counted from every pixel of the full-size picture. Pictures above about 16 megapixels keep the rough share until you download.
3. **See which areas are off:** Turn on **Show Off-Pixels Mask**. Every pixel that is exactly `#000000` turns green and the rest of the picture is dimmed.
4. **Clean up near-black noise:** Raise the **True Black Threshold** (0 to 24) until the background snaps to `#000000`. Keep it low, or dark detail in the subject will disappear too. **Soft shadow feather** softens the step between pure black and the shadows next to it.
5. **Save the result:** **Download Pure Black PNG (1:1)** keeps the original width and height.

## Best practices for OLED phones and 4K/32:9 OLED monitors

- **Keep the phone clock band pure black:** A plain `#000000` upper third keeps a white clock easy to read and blends in with the Dynamic Island or camera cutout. Test spacing with our [Lock Screen Previewer](/tools/lock-screen-preview/).
- **Avoid re-sending PNGs through chat apps:** Move the PNG with AirDrop, Quick Share, a USB cable, or a direct download in the phone browser. Chat apps often recompress pictures, and that can bring the near-black noise back.
- **Pair true black with safe desktop habits:** On QD-OLED and WOLED desktop monitors, use a dark wallpaper together with an auto-hiding taskbar, a short screen-off timer, and a new picture now and then. More in our [OLED Burn-In & True Black Battery Guide](/guides/oled-burn-in/).

Looking for dark wallpapers to start from? See our [AMOLED hub](/amoled/), [AMOLED phone gallery](/phone/amoled/), [Pure Black AMOLED Essentials](/collections/pure-black-amoled-essentials/), and [OLED Gaming Desktop 4K collection](/collections/oled-gaming-desktop-4k/).
