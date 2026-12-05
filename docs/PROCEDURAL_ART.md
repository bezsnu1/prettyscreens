# Code-rendered wallpapers — quality bar & idea registry

Owner (2026-12-03): code-drawn wallpapers must **never repeat** and must be **polished, high quality**.
Every agent that adds a code-rendered wallpaper must follow this file. If a wallpaper doesn't meet the bar, don't publish it.

## Known problem (do not repeat it)
Many existing procedural wallpapers are the **same template in a different colour** (e.g. the AMOLED "prism", "laser orbit / neon waves", "horizon lines" phone series, "minimal waves" desktop series). `npm run similar` shows them. A new colour is **not** a new wallpaper.
Owner decision 2026-12-03: **keep the existing ones as they are** — do not hide, noindex, merge or delete them. Just never add more like them.

## Owner's reference style (2026-12-05) — make every new code wallpaper like these
Owner: the new code wallpapers `echeveria-succulent-rosette-dew-drops-phone` and `sunlit-pool-caustics-floating-leaf-4k` are **the style to follow**; the older code art "looks pale". So:
- **A real-world subject rendered like a photo** (plant, water, stone, glass, light on a surface, food, fabric macro), not an abstract gradient, neon line or flat shape.
- **Real light physics:** caustics, specular highlights, dew/water drops, subsurface glow, soft contact shadows, depth of field.
- **Full, rich colour and deep contrast:** true darks and bright highlights in the same image. No washed-out pastel fog, no grey haze over everything.
- **Sharp micro-detail at 100%** (veins, ripples, droplets, grain).
- **Measured gate before publishing** (400 px downscale, luminance 5th–95th percentile spread and mean HSV saturation): **contrast ≥ 0.35 and saturation ≥ 0.20**. References: echeveria 0.53 / 0.25, pool 0.40 / 0.62. Older pale code art scored 0.07–0.18 contrast. If an image fails the gate, rework the light and colour; do not publish it.
## Hard rules
1. **New idea every time.** Each wallpaper = a new combination of *motif + technique + composition*. Before you start, read the registry below; your motif+technique pair must not be there. Changing only the palette, the seed or line count does not count.
2. **Similarity gate.** After rendering, run `npm run similar -- path/to/image.png`. If it fails (score < 0.05 to anything in the catalog), throw the image away and change the idea — don't just tweak colours.
3. **Look at it.** Render a preview, open it and judge it honestly at phone and desktop size before publishing. Ask: would someone pick this over a photo? If not, don't publish.
4. **Resolution:** desktop 3840×2160, phone 1440×3120 (ultrawide 5120×2160 optional). Render natively at that size — no upscaling.
5. **Max 2 code wallpapers per run.** Quality over quantity.
6. **No copying famous designs** (album covers, logos, film posters, brand shapes). Original compositions only.
7. Add a line to the registry for every published wallpaper.

## Quality checklist (all must be true)
- **Depth:** at least 3 layers (background, mid, foreground/detail) — not a flat gradient with one shape.
- **Light:** believable light — glow falloff, soft shadows, atmospheric haze or rim light. No hard, flat neon lines on pure black as the whole idea.
- **Texture:** subtle film grain/noise (1–3%) to kill gradient banding; dithering on dark gradients.
- **Composition:** clear focal point using thirds or golden ratio; phone wallpapers keep the top ~25% (clock) and bottom ~12% (dock) calm; desktop keeps the left third calm for icons.
- **Colour:** harmonious palette of 3–5 colours with one accent; check it in both a dark and a light UI mockup.
- **Detail at 100%:** crop a 1000×1000 piece at full resolution — it must still look intentional (no jaggies, no aliasing, no banding, no obvious repetition).
- **Text** (only for motivational wallpapers): professional typography — see Phase 12 in `ROADMAP.md`.

## Technique ideas (combine with a motif — each combination once)
Flow fields · domain-warped noise · reaction–diffusion · Voronoi/Delaunay · L-systems & recursive trees · particle trails · ray-marched SDF shapes (soft shadows, AO) · metaballs · contour/topographic lines from noise · watercolour bleed simulation · paper-cut layered parallax · halftone & risograph print · glass/caustics · Truchet tiles · circle packing · strange attractors · phyllotaxis · moiré · procedural terrain with atmospheric perspective · aurora curtains · starfield + nebula volumes · ink-in-water simulation.

## Registry (append one line per published code wallpaper)
<!-- slug | motif | technique | composition | palette -->
<!-- Motivation quote wallpapers (Phase 12) are not procedural: they reuse existing photos as backgrounds via scripts/motivation-wallpapers.mjs; add new entries to ITEMS there. -->
christmas-eve-fir-forest-cabin-moonlight-4k | fir forest + lit cabin under moon | paper-cut layered ridges (stacked-tier SVG firs, mist bands, grain) rendered with sharp | moon upper right, cabin lower left third, calm left third | navy/steel blue + one amber accent
new-year-fireworks-harbour-skyline-4k | fireworks over harbour skyline with water reflection | additive particle trails (drag + gravity) with blurred glow passes, mirrored ripple reflection (scripts/render-fireworks-skyline.mjs) | bursts right two thirds, calm left third, horizon at 64% | indigo/plum + gold, rose, ice-blue accents
christmas-string-lights-frosted-window-bokeh-4k | Christmas string lights behind frosted glass | depth-layered bokeh discs on catenary strands + fBm frost mask over blurred glass (scripts/render-frosted-window-lights.mjs) | strands upper/centre, frost from bottom-right, calm dark left third | night navy + amber, red, green, cream accents
christmas-snow-globe-cabin-moonlit-night-phone | snow globe with lit cabin on a dark table | SVG scene clipped to a sphere (depth-blurred snowflakes) + glass pass (rim light, specular arcs, caustic glow) over blurred warm bokeh (scripts/render-snow-globe.mjs) | globe centred at 54% height, calm top quarter, tabletop in dock zone | navy/steel blue + warm amber and brass accents
new-year-sparkler-light-painting-night-4k | sparkler long-exposure light painting | parametric Lissajous ribbon + ballistic spark particles (drag, gravity, sub-stepped trails) with multi-scale blurred glow over defocused bokeh (scripts/render-sparkler-light-painting.mjs) | swoosh right two thirds, calm dark left third | deep navy + gold/amber, white-hot core
new-year-sky-lanterns-mountain-lake-night-4k | sky lanterns over mountain lake | fBm ridgelines with atmospheric perspective + 3 depth layers of lanterns with depth-of-field blur + rippled lake mirror (scripts/render-sky-lanterns.mjs) | lanterns across upper two thirds, horizon at 70%, calmer left side | indigo/violet + amber lantern glow
christmas-glass-baubles-glossy-table-bokeh-4k | Christmas baubles on a glossy table | analytic ray tracing (spheres + glossy floor, 3 bounces, fresnel, jittered reflections, contact shadows) against a procedural bokeh environment (scripts/render-glass-baubles.mjs) | group right of centre at 45% height, calm dark left third | near-black navy + red, gold, green, silver accents
christmas-light-ribbon-tree-bokeh-night-phone | Christmas tree made only of a light garland | 3D helix on a cone, perspective projection with true depth of field (in-focus front strand, far/inner lights as energy-conserving bokeh discs) + star flare (scripts/render-light-helix-tree.mjs) | tree centred, tip at 20%, calm top quarter and dock zone | green-black night + gold, cream, red, mint accents
christmas-frost-crystal-snowflake-bokeh-4k | macro snowflake (ice crystal) with Christmas-light bokeh | recursive branching growth with 6-fold symmetry, tapered strokes + multi-scale glow, defocused crystals at other depths (scripts/render-frost-crystal.mjs) | crystal right of centre, calm left third | deep blue + warm amber bokeh accent
new-year-midnight-golden-clock-countdown-4k | New Year midnight clock dial with confetti | polar tick geometry + fading arc-segment second-hand comet, god-rays, 3-depth tumbling confetti with depth-of-field (scripts/render-midnight-dial.mjs) | dial right of centre, calm left third | midnight navy + gold, orange accent
new-year-champagne-bubbles-golden-toast-4k | champagne bubbles rising in a toast glass (macro) | bubble streams with growth + wobble, refractive-shell shading (rim, specular, refracted glow), 5 depth layers with depth-of-field blur, backlit liquid and foam line (scripts/render-champagne-bubbles.mjs) | glow right of centre, calm dark left third | amber/gold on near-black brown
new-year-golden-ribbons-night-phone | curling metallic New Year ribbons | parametric 3D ribbon strips (twisting width vector), per-quad metal shading from normal (diffuse, specular, stripe environment reflection), painter-sorted, depth-of-field blur on near/far ribbons + bokeh dust (scripts/render-gold-ribbons.mjs) | ribbons centred between 30% and 80% height, calm top quarter and dock zone | night navy + gold, rose-gold, silver accents
christmas-snowy-fir-lane-warm-light-phone | snowy lane between fir walls leading to one warm light | 3D procedural firs (drooping branch tiers, needle fringe, lumpy snow pads) in a shift-lens perspective, rendered into 9 depth slices with atmospheric fog and depth blur, noise drifts on the snow (scripts/render-fir-lane-blue-hour.mjs) | vanishing point at 57% height, open sky in the top quarter, empty snow in the dock zone | blue-hour navy/steel blue + one amber light
echeveria-succulent-rosette-dew-drops-phone | echeveria succulent rosette from above with dew drops | phyllotaxis (golden-angle leaves) + per-leaf analytic SDF with cylindrical normal shading, painter-ordered soft contact shadows, refractive dew drops, depth-blurred neighbour rosettes (scripts/render-succulent-rosette.mjs) | rosette centred at 55% height, dark calm top quarter and dock zone | sage/blue-green + coral tip accent on near-black green
sunlit-pool-caustics-floating-leaf-4k | sunlit swimming-pool floor from above with a floating leaf | photon-splatted caustics through an analytic wave height field (RGB dispersion), refracted tile lookup, leaf SDF with meniscus + floor shadow blocking caustic light (scripts/render-pool-caustics.mjs) | leaf on the upper-right third point, travertine coping as calm left fifth | turquoise/cyan + leaf-green accent + warm stone
rain-on-window-city-lights-bokeh-night-4k | rain on a fogged window, blurred city street lights | bokeh discs (rim + onion rings) for the defocused city, condensation fog cleared by running trails, ~10k drops as refracting lenses (inverted sharp view, Fresnel rim, specular, focus crescent) (scripts/render-rain-window-city-bokeh.mjs) | light band at 60% height in the right two thirds, dark calm left third | night navy + amber, red, teal accents
backlit-citrus-slices-orange-lime-macro-4k | backlit orange, lime and blood-orange slices on black (macro) | polar slice shader: rind with oil glands, pith ring, curved membranes, radially stretched Voronoi juice vesicles with per-cell glints; depth-of-field layers + bloom (scripts/render-backlit-citrus-slices.mjs) | sharp orange on the right thirds point, blurred slices top right and bottom centre, near-black left half | black + orange, lime green, crimson
