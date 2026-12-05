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

## Queue (126) — slug | orientation | category | colour | measured contrast/saturation
- amethyst-saturn-rings-starfield-4k | landscape | space | #180838 | contrast 0.43 sat 0.77
- aurora-emerald-curtains-night-phone | portrait | minimal | #083828 | contrast 0.45 sat 0.81
- bauhaus-terracotta-arches-minimal-geometry | landscape | architecture | #e8d8c8 | contrast 0.78 sat 0.26
- brutalist-monolith-shadow-pillars-4k | landscape | architecture | #282828 | contrast 0.41 sat 0.07
- brutalist-sunlit-concrete-colonnade-4k | landscape | architecture | #e8e8d8 | contrast 0.24 sat 0.1
- brutalist-terracotta-staircase-geometry-phone | portrait | architecture | #e88858 | contrast 0.44 sat 0.62
- calm-foggy-hills-pastel-dawn-focus | landscape | minimal | #e8e8d8 | contrast 0.67 sat 0.11
- calm-slow-is-still-moving-archipelago-mist-quote-phone | portrait | motivation | #081838 | contrast 0.16 sat 0.96
- cobalt-midnight-3d-metallic-spheres-4k | landscape | abstract | #081828 | contrast 0.42 sat 0.81
- copper-sunset-canyon-glow-4k | landscape | minimal | #381808 | contrast 0.58 sat 0.84
- cosmic-violet-ringed-planet-horizon-4k | landscape | space | #281858 | contrast 0.32 sat 0.68
- crimson-solar-eclipse-nebula-4k | landscape | space | #180818 | contrast 0.37 sat 0.78
- crimson-velvet-canyon-echo-4k | landscape | minimal | #780808 | contrast 0.32 sat 0.86
- crimson-velvet-canyon-echo-phone | portrait | minimal | #780808 | contrast 0.22 sat 0.9
- crimson-velvet-erg-dunes-4k | landscape | minimal | #780808 | contrast 0.22 sat 0.89
- crimson-velvet-glass-atrium-4k | landscape | architecture | #080808 | contrast 0.21 sat 0.51
- crimson-velvet-glass-atrium-phone | portrait | architecture | #080808 | contrast 0.21 sat 0.54
- crimson-velvet-metro-tower-4k | landscape | architecture | #080808 | contrast 0.26 sat 0.59
- crimson-velvet-metro-tower-phone | portrait | architecture | #080808 | contrast 0.12 sat 0.55
- crimson-velvet-mirage-ridge-4k | landscape | minimal | #080808 | contrast 0.26 sat 0.83
- crimson-velvet-mirage-ridge-phone | portrait | minimal | #080808 | contrast 0.22 sat 0.78
- crimson-velvet-monolith-plaza-4k | landscape | architecture | #080808 | contrast 0.21 sat 0.59
- crimson-velvet-redrock-mesa-21-9 | landscape | minimal | #880808 | contrast 0.33 sat 0.82
- crimson-velvet-redrock-mesa-4k | landscape | minimal | #080808 | contrast 0.22 sat 0.88
- crimson-velvet-redrock-mesa-phone | portrait | minimal | #080808 | contrast 0.34 sat 0.81
- crimson-velvet-skyline-dusk-4k | landscape | architecture | #080808 | contrast 0.33 sat 0.59
- crimson-velvet-skyline-dusk-phone | portrait | architecture | #080808 | contrast 0.31 sat 0.55
- cyberpunk-tokyo-neon-tower-phone | portrait | dark | #080818 | contrast 0.17 sat 0.69
- deep-ocean-cobalt-wave-layers-4k | landscape | minimal | #184878 | contrast 0.29 sat 0.78
- discipline-do-it-tired-gold-contours-quote-phone | portrait | motivation | #080808 | contrast 0.16 sat 0.44
- discipline-keep-the-promise-timberline-quote-phone | portrait | motivation | #080808 | contrast 0.23 sat 0.31
- discipline-want-most-over-want-now-copper-canyon-quote-4k | landscape | motivation | #180808 | contrast 0.24 sat 0.94
- dual-sphere-minimal-gradient-background | portrait | minimal | #6858c8 | contrast 0.44 sat 0.63
- ember-gold-horizon-pulse-4k | landscape | abstract | #482808 | contrast 0.58 sat 0.8
- emerald-moss-velvet-waves-4k | landscape | abstract | #083828 | contrast 0.47 sat 0.74
- emerald-nebula-ringed-moon-4k | landscape | space | #082818 | contrast 0.6 sat 0.86
- emerald-rose-cosmic-nebula-starfield-4k | landscape | space | #080818 | contrast 0.22 sat 0.64
- emerald-teal-aurora-fjord-reflections-phone | portrait | space | #082828 | contrast 0.2 sat 0.82
- forest-sage-minimal-layers-4k | landscape | minimal | #182818 | contrast 0.45 sat 0.55
- golden-horizon-eclipse-cosmos-phone | portrait | space | #180808 | contrast 0.58 sat 0.58
- gym-strong-is-built-one-rep-crimson-mesa-quote-4k | landscape | motivation | #480808 | contrast 0.12 sat 0.87
- gym-sweat-now-thank-yourself-crimson-orbit-quote-phone | portrait | motivation | #080808 | contrast 0.06 sat 0.48
- indigo-cyan-wave-interference-ribbons | landscape | abstract | #080818 | contrast 0.09 sat 0.67
- iridescent-sapphire-fluid-waves-phone | portrait | abstract | #184898 | contrast 0.27 sat 0.77
- ivory-plaster-gallery-curves-4k | landscape | minimal | #e8e8d8 | contrast 0.12 sat 0.08
- jade-frosted-glass-horizon-4k | landscape | abstract | #084838 | contrast 0.5 sat 0.74
- liquid-gold-metallic-rings-oled-phone | portrait | dark | #080808 | contrast 0.37 sat 0.15
- liquid-tangerine-gold-ribbons-phone | portrait | abstract | #682808 | contrast 0.54 sat 0.84
- matte-obsidian-topographic-gold-contours-phone | portrait | dark | #080808 | contrast 0.35 sat 0.34
- mediterranean-white-archway-cobalt-sky | portrait | architecture | #e8e8e8 | contrast 0.66 sat 0.46
- minimal-alabaster-stone-arches-light-4k | landscape | minimal | #e8e8d8 | contrast 0.13 sat 0.05
- minimal-charcoal-monolith-arch-dark-4k | landscape | minimal | #080818 | contrast 0.11 sat 0.27
- minimal-concrete-stairwell-light-phone | portrait | architecture | #484848 | contrast 0.56 sat 0.09
- minimal-nordic-slate-horizon-waves-4k | landscape | minimal | #181828 | contrast 0.13 sat 0.38
- minimal-obsidian-eclipse-arch-4k | landscape | minimal | #080808 | contrast 0.12 sat 0.32
- minimal-pearl-morning-mist-light-4k | landscape | minimal | #e8e8e8 | contrast 0.09 sat 0.03
- minimal-porcelain-cloud-silk-light-4k | landscape | minimal | #f8f8f8 | contrast 0.07 sat 0.03
- minimal-sage-mist-layered-hills-4k | landscape | minimal | #b8c8b8 | contrast 0.25 sat 0.07
- minimal-warm-linen-sand-curves-4k | landscape | minimal | #e8d8c8 | contrast 0.2 sat 0.21
- minimalist-desert-canyon-twilight-layers | portrait | minimal | #280818 | contrast 0.3 sat 0.5
- minimalist-ivory-silk-ribbons-light-4k | landscape | minimal | #e8e8d8 | contrast 0.09 sat 0.05
- minimalist-pine-forest-under-moonlight | landscape | minimal | #081818 | contrast 0.16 sat 0.43
- minimalist-purple-mountain-sunset-background | landscape | minimal | #180828 | contrast 0.36 sat 0.61
- misty-nordic-ocean-horizon-twilight-4k | landscape | minimal | #385868 | contrast 0.46 sat 0.48
- molten-amber-desert-waves-4k | landscape | minimal | #582808 | contrast 0.42 sat 0.83
- morning-today-is-a-clean-page-amber-horizon-quote-phone | portrait | motivation | #480808 | contrast 0.14 sat 0.98
- nordic-aurora-ribbons-over-snow-ridge | landscape | minimal | #081828 | contrast 0.47 sat 0.81
- nordic-emerald-basalt-valley-4k | landscape | minimal | #087848 | contrast 0.49 sat 0.94
- nordic-emerald-bauhaus-balance-4k | landscape | minimal | #084828 | contrast 0.39 sat 0.97
- nordic-emerald-bauhaus-balance-phone | portrait | minimal | #084828 | contrast 0.41 sat 0.97
- nordic-emerald-fjord-ridge-4k | landscape | minimal | #080808 | contrast 0.44 sat 0.84
- nordic-emerald-fjord-ridge-phone | portrait | minimal | #085838 | contrast 0.51 sat 0.92
- nordic-emerald-nordic-frame-4k | landscape | minimal | #087848 | contrast 0.36 sat 0.9
- nordic-emerald-nordic-frame-phone | portrait | minimal | #087848 | contrast 0.52 sat 0.93
- nordic-emerald-pine-forest-morning-mist | landscape | minimal | #487868 | contrast 0.56 sat 0.4
- nordic-emerald-quiet-contour-4k | landscape | minimal | #087848 | contrast 0.37 sat 0.92
- nordic-emerald-timberline-summit-4k | landscape | minimal | #080808 | contrast 0.44 sat 0.84
- nordic-emerald-tundra-horizon-21-9 | landscape | minimal | #087848 | contrast 0.44 sat 0.93
- nordic-emerald-tundra-horizon-4k | landscape | minimal | #087848 | contrast 0.44 sat 0.93
- nordic-frosted-glass-facade-4k | landscape | architecture | #d8e8e8 | contrast 0.29 sat 0.11
- nordic-limestone-arches-daylight-4k | landscape | minimal | #e8e8d8 | contrast 0.12 sat 0.08
- nordic-pine-canopy-emerald-mist-4k | landscape | minimal | #082818 | contrast 0.57 sat 0.72
- obsidian-glass-atrium-geometry-4k | landscape | architecture | #283848 | contrast 0.42 sat 0.51
- obsidian-violet-facet-shards-4k | landscape | abstract | #080808 | contrast 0.42 sat 0.43
- obsidian-violet-kinetic-spiral-21-9 | landscape | abstract | #080808 | contrast 0.15 sat 0.14
- obsidian-violet-kinetic-spiral-4k | landscape | abstract | #080808 | contrast 0.52 sat 0.42
- obsidian-violet-kinetic-spiral-phone | portrait | abstract | #080808 | contrast 0.15 sat 0.11
- obsidian-violet-silk-flow-21-9 | landscape | abstract | #080808 | contrast 0.01 sat 0.06
- obsidian-violet-velvet-orbs-4k | landscape | abstract | #080808 | contrast 0.45 sat 0.31
- obsidian-violet-velvet-orbs-phone | portrait | abstract | #080808 | contrast 0.18 sat 0.19
- pale-birch-mist-ceramic-horizons-4k | landscape | minimal | #e8e8e8 | contrast 0.11 sat 0.03
- ringed-sapphire-exoplanet-orbit-4k | landscape | space | #080828 | contrast 0.43 sat 0.78
- royal-amethyst-chroma-bloom-4k | landscape | abstract | #480898 | contrast 0.45 sat 0.87
- royal-amethyst-chroma-bloom-phone | portrait | abstract | #480898 | contrast 0.46 sat 0.85
- royal-amethyst-facet-shards-4k | landscape | abstract | #380888 | contrast 0.3 sat 0.94
- royal-amethyst-facet-shards-phone | portrait | abstract | #480898 | contrast 0.41 sat 0.82
- royal-amethyst-silk-flow-4k | landscape | abstract | #180858 | contrast 0.49 sat 0.85
- royal-amethyst-silk-flow-phone | portrait | abstract | #480898 | contrast 0.36 sat 0.83
- sapphire-abyss-3d-orbs-horizon-4k | landscape | space | #081838 | contrast 0.37 sat 0.85
- scandinavian-chalk-ceramic-curves-4k | landscape | minimal | #e8e8e8 | contrast 0.11 sat 0.05
- solar-amber-obsidian-wave-4k | landscape | dark | #982808 | contrast 0.33 sat 0.95
- solar-amber-prism-pulse-4k | landscape | dark | #982808 | contrast 0.38 sat 0.95
- solar-amber-prism-pulse-phone | portrait | dark | #982808 | contrast 0.24 sat 0.99
- solar-amber-void-portal-21-9 | landscape | dark | #780808 | contrast 0.33 sat 0.97
- solar-amber-void-portal-4k | landscape | dark | #780808 | contrast 0.34 sat 0.97
- solar-amber-zero-horizon-4k | landscape | dark | #982808 | contrast 0.32 sat 0.95
- solar-amber-zero-horizon-phone | portrait | dark | #881808 | contrast 0.28 sat 0.99
- stoic-difficulties-strengthen-the-mind-aurora-quote-phone | portrait | motivation | #081808 | contrast 0.22 sat 0.94
- stoic-you-have-power-over-your-mind-aurora-fjord-quote-phone | portrait | motivation | #081818 | contrast 0.1 sat 0.93
- study-one-task-one-hour-concrete-stairwell-quote-phone | portrait | motivation | #282828 | contrast 0.29 sat 0.13
- study-open-the-book-terracotta-stairs-quote-phone | portrait | motivation | #582818 | contrast 0.25 sat 0.69
- sunlit-sandstone-colonnade-minimal-4k | landscape | architecture | #d8c8b8 | contrast 0.29 sat 0.13
- sunset-coral-indigo-mesh-spheres | portrait | abstract | #281848 | contrast 0.38 sat 0.54
- terracotta-solstice-minimal-dunes-4k | landscape | minimal | #481808 | contrast 0.6 sat 0.91
- twilight-lavender-peach-mist-horizon | portrait | minimal | #182858 | contrast 0.69 sat 0.43
- ultraviolet-orchid-silk-waves-phone | portrait | abstract | #381878 | contrast 0.38 sat 0.76
- ultrawide-amber-nebula-horizon-21-9 | landscape | space | #180828 | contrast 0.17 sat 0.66
- ultrawide-cobalt-silk-waves-21-9 | landscape | abstract | #081838 | contrast 0.18 sat 0.85
- ultrawide-crimson-dusk-ridge-21-9 | landscape | minimal | #180818 | contrast 0.09 sat 0.71
- ultrawide-emerald-fjord-dawn-21-9 | landscape | minimal | #081818 | contrast 0.22 sat 0.75
- ultrawide-nordic-midnight-peaks-21-9 | landscape | minimal | #081828 | contrast 0.12 sat 0.65
- warm-amber-desert-dunes-sunset-4k | landscape | minimal | #d87848 | contrast 0.45 sat 0.66
- warm-travertine-minimal-portal-4k | landscape | minimal | #c8b8a8 | contrast 0.16 sat 0.14
- winter-alpine-peaks-blue-hour-mist | landscape | minimal | #081828 | contrast 0.3 sat 0.68
- work-ship-it-then-make-it-better-timberline-quote-4k | landscape | motivation | #081808 | contrast 0.23 sat 0.83
- work-what-you-do-daily-matters-eclipse-quote-phone | portrait | motivation | #080808 | contrast 0.28 sat 0.72
