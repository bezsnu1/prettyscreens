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
- 2026-12-08: 2 more for the koi pond code wallpaper: dual-sphere-minimal-gradient-background, sunset-coral-indigo-mesh-spheres.
- 2026-12-07: 2 more for the golden-hour dunes code wallpaper: warm-amber-desert-dunes-sunset-4k, terracotta-solstice-minimal-dunes-4k.
- 2026-12-07: 51 more at once — the backlog owed for the ~100 new Gemini photos of 2026-12-06/07: all remaining non-quote pieces except 12 that keep the ultrawide (21:9) size pages, the green/purple/white colour pages and two tags alive until photo replacements exist. Quote wallpapers also stay (retiring them would empty Motivation themes).
- 2026-12-07: 13 flat-background quote wallpapers, each re-made over a sharp photo (`scripts/motivation-wallpapers.mjs`, new slugs ending in the photo's subject).
- 2026-12-08: 2 more for the winter campfire code wallpaper: mediterranean-white-archway-cobalt-sky, cosmic-violet-ringed-planet-horizon-4k.
- 2026-12-08: 2 more for the lighthouse beam code wallpaper: ultrawide-amber-nebula-horizon-21-9, ultrawide-cobalt-silk-waves-21-9.
- 2026-12-11: final 6 queued flat pieces retired alongside 8 new sharp 4K/21:9/AMOLED photographs (emerald fjord 21:9, red sandstone canyon 21:9, Arctic tundra aurora 21:9, amethyst alpine peaks 4K, emerald spruce forest 4K, golden fireworks fjord pair, AMOLED frosted pine twig): crimson-velvet-redrock-mesa-21-9, nordic-emerald-pine-forest-morning-mist, nordic-emerald-tundra-horizon-21-9, royal-amethyst-facet-shards-4k, solar-amber-void-portal-21-9, ultrawide-emerald-fjord-dawn-21-9.
- 2026-12-12: 60 lowest-quality active wallpapers retired per QA sharpness audit (`wycofanie-najgorszych-2026-12-12.md`, Section A: 42 flat/procedural code renders + 18 soft/plastic AI 3D renders and empty gradients). Section B (12 items protecting `pink`/`purple`, `cyberpunk-neon-nights`, active `/matching/` pairs, or hardcoded `src/` refs) remains active pending 4K photographic replacements. All 28 `/motivation/` wallpapers and all 29 active pairs stay intact.
- 2026-12-16: 5 procedural holiday/New Year code renders retired per QA audit (`raporty-qa/2026-12-16-1155.md`): christmas-peppermint-candies-red-sugar-shards-green-felt-phone, new-year-twelve-grapes-midnight-gold-confetti-velvet-phone, christmas-roasted-chestnuts-burlap-cranberries-rosemary-phone, christmas-clove-orange-pomander-green-ribbon-cinnamon-linen-phone, christmas-wax-sealed-letter-brass-key-fir-sprig-walnut-phone.

## Queue (0) — all old flat code art retired
