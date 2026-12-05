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

## Queue (130, worst first is not required — pick by orientation/colour as above)
