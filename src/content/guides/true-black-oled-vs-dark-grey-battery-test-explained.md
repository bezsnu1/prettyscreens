---
title: "True Black OLED vs Dark Grey Battery Test Explained"
description: "How much battery does #000000 true black actually save versus #121212 dark grey on OLED displays? Real physics, APL curves, and Always-On Display math."
h1: "True black OLED (#000000) vs dark grey (#121212): battery test & physics explained"
lead: "Online wallpaper debates swing between two extremes: claiming pure #000000 black doubles phone battery life, or dismissing it completely as no different from #121212 dark grey. Both claims miss how modern LTPO AMOLED panels actually consume power. Here is the real display engineering—Average Picture Level (APL), TFT backplane overhead, outdoor brightness scaling, and Always-On Display math—so you know exactly when pure #000000 pays off."
breadcrumb: "OLED Black vs Dark Grey Test"
group: "Phone"
badge: "OLED Lab · 6 min"
indexTitle: "True Black OLED vs Dark Grey Battery Test Explained"
summary: "Real OLED power physics comparing #000000 true black, #121212 Material Dark, #282A36 charcoal, and #FFFFFF white—covering APL curves, 1Hz Always-On Display, and dark-room glow."
order: 104
articleClass: "prose guide-article"
article:
  headline: "True Black OLED (#000000) vs Dark Grey (#121212) Battery Test Explained: Real Power Math and APL Physics"
  description: "Breakdown of real AMOLED power draw comparing pure #000000 black, #121212 dark grey, and #FFFFFF white across brightness tiers, Always-On Display 1Hz modes, and dark-room visuals."
datePublished: "2026-12-25"
dateModified: "2026-12-25"
quickAnswer: "Switching from a bright #FFFFFF wallpaper to dark mode saves massive OLED display power (up to 35%–47% of screen draw at high outdoor brightness). Going further from #121212 dark grey down to pure #000000 true black adds only a modest 2%–5% extra battery savings during active use because OLED driver circuitry draws a fixed baseline—yet pure #000000 delivers dramatic real-world wins on 1Hz Always-On Display, zero dark-room grey glow, and invisible bezel blending."
faqs:
  - q: "How much extra battery does #000000 save compared to #121212 dark grey on an AMOLED phone?"
    a: "Under standard gamma 2.2 encoding, sRGB #121212 outputs only ~0.6% of peak linear pixel light. Because the display's DDIC driver chip and LTPO backplane consume a fixed baseline whenever the screen is awake, #000000 saves roughly 2%–5% more display power than #121212—while both save 35%–47% compared to bright white at high brightness."
  - q: "Then why do OLED enthusiasts still insist on pure #000000 wallpapers over #121212?"
    a: "Three practical reasons beyond active battery draw: (1) in a dark bedroom, #121212 glows visibly as a grey rectangle against the phone frame whereas #000000 disappears invisibly into the bezels; (2) on 1Hz Always-On Display running for 14+ hours daily, keeping 75%–85% of pixels physically off compounds real idle savings; and (3) pure black creates maximum contrast behind thin Lock Screen clock fonts."
  - q: "What is APL (Average Picture Level) on OLED screens?"
    a: "APL measures the average luminance of all pixels across the frame from 0% (all #000000 black) to 100% (full-screen peak white). OLED pixel emission power scales almost linearly with APL—meaning a 75% true-black wallpaper with one calm focal accent draws dramatically less current than a sunlit snowfield or pastel gradient."
  - q: "Why do some people prefer #1A1C22 dark charcoal instead of #000000 on desktop monitors?"
    a: "On desktop setups where you read bright text windows for hours, pure #000000 can aggravate astigmatism halation and occasionally reveal faint purple scroll smear on lower-refresh OLEDs at minimum brightness. Soft charcoal (#1A1C22–#282A36) avoids both while still cutting power heavily compared to white."
  - q: "How can I check whether my wallpaper is genuinely #000000 or actually #121212 dark grey?"
    a: "Drop the image into the PrettyScreens AMOLED Black Checker. It inspects raw pixel RGB values locally in your browser and separates pure #000000 (off) pixels from near-black #0A0A0A–#141414 charcoal instantly."
faqId: "oled-black-vs-grey-test-faq-heading"
gear:
  - label: "USB-C inline wattage meter for display tests"
    query: "USB-C inline power wattage meter"
  - label: "Slim wireless OLED charging pad"
    query: "Qi2 matte black wireless charging pad"
picks:
  mode: "grid"
  sectionId: "oled-black-vs-grey-test-picks-heading"
  heading: "Verified true-black AMOLED phone wallpapers"
  href: "/phone/amoled/"
  linkText: "Browse all AMOLED phone wallpapers →"
  queries:
    - pool: "browse"
      orientation: "portrait"
      categories: ["dark"]
      tags: ["amoled", "oled", "black"]
      limit: 4
    - pool: "browse"
      orientation: "portrait"
      categories: ["space"]
      limit: 2
  limit: 6
llmsTitle: "True Black OLED vs Dark Grey Battery Test Explained"
llmsSummary: "Display physics comparing pure #000000 true black vs #121212 dark grey and #FFFFFF white on AMOLED phones—covering gamma linear light, APL power curves, and 1Hz AOD impact"
llmsOrder: 56
---

## The hidden math: why `#121212` is darker than it looks (and still glows)

Because human vision perceives brightness logarithmically, sRGB images encode tones with a **~2.2 power gamma curve**. That curve explains the biggest surprise in OLED battery testing:

- `RGB(18, 18, 18)` (`#121212`, Material Design Dark Grey) represents `7%` of the 0–255 scale—yet in actual linear photon emission, **`(18/255)^2.2` is only ~0.55% of full white luminance**.
- Meanwhile, an active OLED display spends a fixed **baseline power floor** (often `250–450 mW` on flagship phones) simply running its Display Driver IC (DDIC), touch digitizer, and LTPO row/column scan transistors—even when displaying an all-black screen.

Put those two facts together and the real-world power hierarchy snaps into crystal focus:

<div class="res-table-wrap" tabindex="0" role="group" aria-label="Scrollable table">
<table class="res-table">
<thead>
<tr>
<th>Background tone</th>
<th>Linear light output (vs white)</th>
<th>Relative OLED display power (high brightness)</th>
<th>Dark-room appearance &amp; bezel edge</th>
</tr>
</thead>
<tbody>
<tr>
<td><strong>Pure Black (<code>#000000</code>)</strong></td>
<td><strong><code>0.00%</code></strong> (diodes physically off)</td>
<td><strong>Baseline floor</strong> (~40%–47% lower than white)</td>
<td>Invisible seam into glass bezels; zero dark-room glow</td>
</tr>
<tr>
<td><strong>Material Dark Grey (<code>#121212</code>)</strong></td>
<td><code>~0.55%</code></td>
<td>+2% – 5% above pure black</td>
<td>Faint uniform slate rectangle visible in a pitch-black bedroom</td>
</tr>
<tr>
<td><strong>Coding Charcoal (<code>#282A36</code>)</strong></td>
<td><code>~2.1%</code></td>
<td>+6% – 10% above pure black</td>
<td>Clearly lit matte dark grey; eliminates scroll smear &amp; halation</td>
</tr>
<tr>
<td><strong>Mid-Tone Photo / Nature (<code>~40% APL</code>)</strong></td>
<td><code>~25% – 40%</code></td>
<td>+30% – 55% above pure black</td>
<td>Vibrant daylight look; heavier battery draw outdoors</td>
</tr>
<tr>
<td><strong>Pure White (<code>#FFFFFF</code>)</strong></td>
<td><strong><code>100%</code></strong></td>
<td>Peak display power draw (1.7×–2.0× vs black)</td>
<td>Maximum glare in dim rooms; fastest organic pixel aging</td>
</tr>
</tbody>
</table>
</div>

For the broader guide to pixel wear and desktop calibration, read our [OLED Burn-In & True Black Guide](/guides/oled-burn-in/) and [How to Calibrate OLED Wallpapers for True Black](/guides/calibrate-oled-wallpapers-true-black-zero-burn-in/).

## Where pure `#000000` delivers its biggest real-world advantage

If `#000000` only edges out `#121212` by a few percent while you scroll apps, why does a verified true-black wallpaper still feel noticeably better day-to-day?

1. **Always-On Display (AOD) runs for 12–16 hours every day:** When LTPO panels drop to `1 Hz`, backplane overhead shrinks dramatically—so the share of power consumed by *lit pixels* rises. A wallpaper with **70%–85% pure `#000000`** (checked via our [AMOLED Black Checker](/tools/amoled-black-checker/)) keeps almost every pixel switched off for hours on your desk or nightstand.
2. **True infinite-contrast aesthetics at night:** Human dark-adapted eyes are extraordinarily sensitive to `0.5%` luminance. In a dark bedroom, `#121212` reveals the exact rectangular outline of your screen inside the bezels; true `#000000` melts seamlessly into the black glass front so a sunlit lunar arc, dark orchid, or smoked glass prism appears to float in midair.
3. **Zero wasted blue-subpixel aging:** Blue OLED subpixels have the lowest luminous efficiency and shortest half-life. Switching off unused upper-third background pixels around your Lock Screen clock preserves panel uniformity over multi-year ownership.

## When dark grey (`#1C1F26`–`#282A36`) actually beats pure black

Honest engineering means knowing the trade-offs too. Pick a soft dark-grey palette instead of pure `#000000` when:

- You spend hours reading white monospace text on a desktop monitor and suffer from **astigmatism halation** (covered in our [Minimalist Dark Wallpapers for Coding & Focus](/guides/best-minimalist-dark-wallpapers-coding-focus/) guide).
- You run a bright sunlit office where glossy QD-OLED glass already reflects ambient light—a matte `#22252B` slate or warm charcoal wallpaper looks more natural than fighting mirror reflections.

## Verify any wallpaper's real black percentage in 5 seconds

1. Open our free browser-based [AMOLED Black Checker](/tools/amoled-black-checker/) and drop in your wallpaper.
2. Check that **True Black (`#000000`)** hits **>=55%** (or **70%–85%** for dedicated Always-On Display lock screens) rather than hidden `#0F1115` compression haze.
3. Preview real clock legibility in our [Lock Screen Preview](/tools/lock-screen-preview/) tool, then browse verified true-black designs in our [Dark](/dark/) and [Space](/category/space/) galleries—or compare everyday battery picks in our [Best True Black AMOLED Wallpapers for Battery Life](/guides/best-true-black-amoled-wallpapers-battery-life/) guide.

<p class="row" style="margin-top: 24px;">
  <a class="btn" href="/tools/amoled-black-checker/">Measure Exact #000000 %</a>
  <a class="btn ghost" href="/phone/amoled/">AMOLED Phone Gallery</a>
  <a class="btn ghost" href="/category/space/">True-Black Space Category</a>
</p>
