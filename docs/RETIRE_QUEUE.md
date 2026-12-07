# Retiring the old flat code art (owner 2026-12-05)

Owner: the old code-drawn wallpapers "look like a 5-year-old made them in Paint" — replace them, **gradually**.

## How retiring works
- `src/data/retired.json` lists retired slugs. A retired wallpaper keeps its page and files (no 404, slug unchanged),
  but is left out of every listing, feed, search, RSS, sitemap and "similar" grid, and its page is `noindex`
  (`getWallpapers()` in `src/lib/utils.ts` filters them; `getAllWallpapers()` is only for building their pages).
- Never delete the JSON or the image files of a retired wallpaper, and never change its slug.
- Undo = remove the slug from `retired.json`.

## Rule for every run that publishes new wallpapers
For each new wallpaper you publish (code-rendered per `docs/PROCEDURAL_ART.md`, or a new Gemini image), move
**2 slugs** from the queue below into `src/data/retired.json` — prefer the same orientation (phone/desktop) and a
similar colour or category, so no section empties out. Delete those lines from this queue in the same commit.
Before pushing, check that no category, tag, colour or device page you link to has become empty (`npm run audit` must pass).
If a retired wallpaper is used as the background of a motivation quote wallpaper, the quote wallpaper stays listed
until it is re-made over a better background.

## Retired so far
- 2026-12-05: 78 (the worst: AMOLED line/ring/prism phone series, amoled-cyan, emerald-void, midnight-cobalt,
  porcelain-mist, slate-glacier, and the flat "two circles + line" series).
- 2026-12-05: 4 more for 2 new code wallpapers (rain-on-window, backlit citrus): tokyo-neon-skyline-midnight-rain-4k, obsidian-violet-silk-flow-4k, obsidian-topographic-amber-contours-4k, matte-black-topographic-gold-contours.
- 2026-12-05: 4 more for 2 aesthetic code wallpapers (golden-hour shadows, cotton-candy sunset): solar-amber-prism-pulse-phone, solar-amber-zero-horizon-phone, obsidian-violet-silk-flow-21-9, obsidian-violet-kinetic-spiral-21-9.
- 2026-12-05: 2 more for the backlit honeycomb code wallpaper: crimson-velvet-erg-dunes-4k, crimson-velvet-canyon-echo-4k.
- 2026-12-05: 2 more for the dew spider web code wallpaper: nordic-emerald-bauhaus-balance-phone, nordic-emerald-nordic-frame-phone.
- 2026-12-06: 2 more for the soap bubble code wallpaper: cobalt-midnight-3d-metallic-spheres-4k, amethyst-saturn-rings-starfield-4k.
- 2026-12-06: 2 more for the Advent candle code wallpaper: calm-foggy-hills-pastel-dawn-focus, crimson-velvet-glass-atrium-4k.
- 2026-12-06: 2 more for the ink-in-water code wallpaper: royal-amethyst-silk-flow-phone, royal-amethyst-facet-shards-phone.
- 2026-12-06: 2 more for the aurora frozen-lake code wallpaper: emerald-moss-velvet-waves-4k, deep-ocean-cobalt-wave-layers-4k.
- 2026-12-06: 2 more for the glittering snow drifts code wallpaper: obsidian-violet-kinetic-spiral-phone, obsidian-violet-velvet-orbs-phone.
- 2026-12-06: 2 more for the frozen lake ice code wallpaper: jade-frosted-glass-horizon-4k, indigo-cyan-wave-interference-ribbons.
- 2026-12-06: 2 more for the frosted holly code wallpaper: crimson-velvet-metro-tower-phone, crimson-velvet-mirage-ridge-phone.
- 2026-12-06: 2 more for the backlit icicles code wallpaper: minimal-pearl-morning-mist-light-4k, minimal-alabaster-stone-arches-light-4k.
- 2026-12-06: 2 more for the street lamp in falling snow code wallpaper: crimson-velvet-metro-tower-4k, crimson-velvet-monolith-plaza-4k.
- 2026-12-06: 2 more for the winter spice flat lay code wallpaper: brutalist-terracotta-staircase-geometry-phone, crimson-velvet-skyline-dusk-phone.
- 2026-12-06: 2 more for the New Year mirror ball code wallpaper: copper-sunset-canyon-glow-4k, crimson-velvet-mirage-ridge-4k.
- 2026-12-06: 2 more for the hot chocolate mug code wallpaper: crimson-velvet-redrock-mesa-phone, cyberpunk-tokyo-neon-tower-phone.
- 2026-12-06: 2 more for the backlit dandelion code wallpaper: crimson-velvet-redrock-mesa-4k, crimson-velvet-skyline-dusk-4k.
- 2026-12-07: 2 more for the star trails over a snowy valley code wallpaper: minimalist-pine-forest-under-moonlight, minimal-nordic-slate-horizon-waves-4k.
- 2026-12-07: 2 more for the braided glacial river code wallpaper: ultrawide-crimson-dusk-ridge-21-9, ultrawide-nordic-midnight-peaks-21-9.
- 2026-12-08: 2 more for the Fair Isle knit code wallpaper: iridescent-sapphire-fluid-waves-phone, liquid-tangerine-gold-ribbons-phone.
- 2026-12-09: 2 more for the alpenglow cloud-sea code wallpaper: nordic-emerald-timberline-summit-4k, nordic-emerald-fjord-ridge-4k.
- 2026-12-07: 2 more for the frosty pine forest sunbeams code wallpaper: nordic-emerald-fjord-ridge-phone, twilight-lavender-peach-mist-horizon.
- 2026-12-07: 2 more for the golden-hour dunes code wallpaper: warm-amber-desert-dunes-sunset-4k, terracotta-solstice-minimal-dunes-4k.
- 2026-12-07: 51 more at once — the backlog owed for the ~100 new Gemini photos of 2026-12-06/07: all remaining non-quote pieces except 12 that keep the ultrawide (21:9) size pages, the green/purple/white colour pages and two tags alive until photo replacements exist. Quote wallpapers also stay (retiring them would empty Motivation themes).

## Queue (25) — slug | orientation | category | colour | measured contrast/saturation
- calm-slow-is-still-moving-archipelago-mist-quote-phone | portrait | motivation | #081838 | contrast 0.16 sat 0.96
- cosmic-violet-ringed-planet-horizon-4k | landscape | space | #281858 | contrast 0.32 sat 0.68
- crimson-velvet-redrock-mesa-21-9 | landscape | minimal | #880808 | contrast 0.33 sat 0.82
- discipline-do-it-tired-gold-contours-quote-phone | portrait | motivation | #080808 | contrast 0.16 sat 0.44
- discipline-keep-the-promise-timberline-quote-phone | portrait | motivation | #080808 | contrast 0.23 sat 0.31
- discipline-want-most-over-want-now-copper-canyon-quote-4k | landscape | motivation | #180808 | contrast 0.24 sat 0.94
- dual-sphere-minimal-gradient-background | portrait | minimal | #6858c8 | contrast 0.44 sat 0.63
- gym-strong-is-built-one-rep-crimson-mesa-quote-4k | landscape | motivation | #480808 | contrast 0.12 sat 0.87
- gym-sweat-now-thank-yourself-crimson-orbit-quote-phone | portrait | motivation | #080808 | contrast 0.06 sat 0.48
- mediterranean-white-archway-cobalt-sky | portrait | architecture | #e8e8e8 | contrast 0.66 sat 0.46
- morning-today-is-a-clean-page-amber-horizon-quote-phone | portrait | motivation | #480808 | contrast 0.14 sat 0.98
- nordic-emerald-pine-forest-morning-mist | landscape | minimal | #487868 | contrast 0.56 sat 0.4
- nordic-emerald-tundra-horizon-21-9 | landscape | minimal | #087848 | contrast 0.44 sat 0.93
- royal-amethyst-facet-shards-4k | landscape | abstract | #380888 | contrast 0.3 sat 0.94
- solar-amber-void-portal-21-9 | landscape | dark | #780808 | contrast 0.33 sat 0.97
- stoic-difficulties-strengthen-the-mind-aurora-quote-phone | portrait | motivation | #081808 | contrast 0.22 sat 0.94
- stoic-you-have-power-over-your-mind-aurora-fjord-quote-phone | portrait | motivation | #081818 | contrast 0.1 sat 0.93
- study-one-task-one-hour-concrete-stairwell-quote-phone | portrait | motivation | #282828 | contrast 0.29 sat 0.13
- study-open-the-book-terracotta-stairs-quote-phone | portrait | motivation | #582818 | contrast 0.25 sat 0.69
- sunset-coral-indigo-mesh-spheres | portrait | abstract | #281848 | contrast 0.38 sat 0.54
- ultrawide-amber-nebula-horizon-21-9 | landscape | space | #180828 | contrast 0.17 sat 0.66
- ultrawide-cobalt-silk-waves-21-9 | landscape | abstract | #081838 | contrast 0.18 sat 0.85
- ultrawide-emerald-fjord-dawn-21-9 | landscape | minimal | #081818 | contrast 0.22 sat 0.75
- work-ship-it-then-make-it-better-timberline-quote-4k | landscape | motivation | #081808 | contrast 0.23 sat 0.83
- work-what-you-do-daily-matters-eclipse-quote-phone | portrait | motivation | #080808 | contrast 0.28 sat 0.72
