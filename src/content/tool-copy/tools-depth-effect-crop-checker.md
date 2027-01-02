---
route: "/tools/depth-effect-crop-checker/"
title: "Phone Depth-Effect Crop Checker (iOS & Android)"
description: "Check and crop any wallpaper for iPhone and Android Lock Screen Depth Effect. Align your subject cleanly behind the clock and export lossless PNG."
h1: "Phone Lock Screen Depth-Effect Crop Checker"
lead: "Line up a mountain peak, rooftop, or portrait so it can overlap the bottom of the Lock Screen clock. Drag the picture until the tip touches the green band, then save it for your phone."
faqs:
  - q: "Why is the Depth Effect option grayed out on my iPhone Lock Screen?"
    a: "Apple offers it only for pictures that support layering, and does not publish the exact rules. The usual reasons are widgets placed right under the clock, a subject that covers too much of the time or does not reach it, and a subject without a clear edge against the background."
  - q: "Where should the top of my subject sit for iOS Depth Effect to trigger reliably?"
    a: "Let the highest point of the subject touch only the bottom of the clock digits. In this tool that is the green band, 21% to 26% down from the top edge. It is a guide, not an Apple rule: the clock can be resized on newer iPhones, so make the final adjustment on the phone."
  - q: "Does Depth Effect work on Android phones as well as iPhones?"
    a: "It depends on the phone. Some Android phones offer their own version, for example Xiaomi phones with HyperOS, while others do not have it. The name and the menu differ by brand and software version. The framing is the same: a clear subject that touches only the bottom of the clock."
  - q: "Can I crop a horizontal 4K desktop photo into a Depth-Effect phone wallpaper?"
    a: "You can, but a phone-shaped crop of a 3840x2160 picture is only about 1000 pixels wide, so the exported file is enlarged and looks softer. A picture that is already portrait, 1290x2796 or larger, gives a sharper result."
  - q: "Does this tool upload my photos to a server?"
    a: "No. The crop, the guides, and the PNG export all run in your browser. The guides are never part of the exported file."
---

## Why Depth Effect fails on many phone wallpapers

With Depth Effect, a mountain ridge, a tower, or a person stands in front of the lower edge of the time. The phone decides on its own whether a picture is suitable. Three things help:

1. **The subject touches the clock, but only just:** If it sits below the clock, there is nothing to overlap. If it covers much of the digits, the time becomes hard to read and the phone may not offer the effect.
2. **A clear edge:** Mist, thin branches, and shadows that match the sky are hard to separate. A crisp outline against open sky, a plain color, or `#000000` black works better.
3. **No widgets under the clock:** On iPhone, widgets in the row below the time usually turn Depth Effect off.

This checker shows where the clock sits and where your subject meets it. It cannot run the phone's own subject detection, so the last test is always on the phone.

## Screen presets and the overlap band

The green band is the same for every preset, because it is measured as a share of the screen height. In the preview the clock digits run from about 13% to 23%, and the band from 21% to 26%, so it covers the lower edge of the digits and a little space below.

This clock position is an approximation. Apple does not publish exact values, so we measured screenshots on Apple's developer site. In iOS 26 and later the digits start about 13% from the top and, at the standard size, end at about 23%. In screenshots from before iOS 26 they sit slightly lower, from about 16% to 24%. The [Lock Screen Preview](/tools/lock-screen-preview/) uses the same position.

<div class="res-table-wrap" tabindex="0" role="group" aria-label="Scrollable table">
<table class="res-table">
<thead>
<tr>
<th>Preset in the tool</th>
<th>Export size</th>
<th>Also use it for</th>
</tr>
</thead>
<tbody>
<tr>
<td>iPhone 16/17 Pro Max</td>
<td><code>1320x2868</code></td>
<td>iPhone 16 Pro Max and 17 Pro Max</td>
</tr>
<tr>
<td>iPhone 15 Pro Max</td>
<td><code>1290x2796</code></td>
<td>iPhone 14 Pro Max, 15 Plus, and 16 Plus</td>
</tr>
<tr>
<td>iPhone 17 / 16 Pro</td>
<td><code>1206x2622</code></td>
<td>iPhone 16 Pro, 17, and 17 Pro</td>
</tr>
<tr>
<td>iPhone 16 / 15 Pro</td>
<td><code>1179x2556</code></td>
<td>iPhone 14 Pro, 15, 15 Pro, and 16</td>
</tr>
<tr>
<td>Galaxy S25 Ultra</td>
<td><code>1440x3120</code></td>
<td>Other tall Galaxy phones; the phone scales the picture to fit</td>
</tr>
<tr>
<td>Pixel 9 Pro XL</td>
<td><code>1344x2992</code></td>
<td>Other tall Pixel phones; the phone scales the picture to fit</td>
</tr>
</tbody>
</table>
</div>

## Step by step: line up and export a Depth Effect wallpaper

1. **Choose your phone and picture:** Pick a screen preset, then use **Upload photo** or click one of the portrait samples. A clear peak, tower, or person against plain sky works best.
2. **Move the subject into the green band:** Drag the picture, or use the **Move up or down** and **Move left or right** sliders. If the picture does not move far enough, raise **Zoom**. The highest point of the subject should end inside the band, not above it.
3. **Check the rest of the screen:** Keep the area above the clock plain, and leave room at the bottom for the flashlight and camera buttons.
4. **Save and set it on your phone:** Use **Download PNG** and move the file with AirDrop, Quick Share, or a direct download. On iPhone, touch and hold the Lock Screen, tap **Customize**, and turn on **Depth Effect**. Depending on the picture it is a button of its own or an option under the **More** button. If there is no such option, the phone has not found a layer it can use.

## Troubleshooting when Depth Effect still will not activate

- **Remove the widgets under the clock on iPhone:** Then open **Customize** again and look for Depth Effect.
- **Look at the top edge of the subject:** If it blends into clouds, move the crop a little or pick a scene with a plainer sky. Our [iPhone Depth Effect guide](/guides/iphone-depth-effect/) has more iPhone tips.
- **Check that the time stays readable:** See the date, clock, widget row, and bottom buttons over your picture in the [Lock Screen Preview](/tools/lock-screen-preview/), or start from a portrait picture in our [Phone Wallpapers gallery](/phone/) and [AMOLED Phone gallery](/phone/amoled/).
