# Antigravity (Gemini) — Task List

This file is the to-do list for the **Antigravity agent (Gemini)**.
The Claude scheduled task works on `ROADMAP.md` and `tasks/01–04*.md` and does **not** touch this file,
so the two agents don't collide.

> Owner's note (PL): wpisz w Antigravity `/next-task`, a agent sam weźmie kolejne zadanie z tej listy.

---

## Rules for every run (read first)

1. **`git pull origin main` before you start.** Claude pushes to `main` every ~2h, so always start from the latest code.
2. Follow `.agent/rules/project.md` (English site copy, title/description lengths, never change slugs, never hand-edit `width`/`height`/`downloads`/`color`).
3. Take **the first unchecked task** (top to bottom), or 2 small ones. Do not skip ahead unless a task is marked *needs owner*.
4. Do **not** work on items in `ROADMAP.md` or `tasks/01-04*.md` — those belong to Claude.
5. `npm run build` must pass before committing. Where a task involves UI, also check it in the browser at **1440px** and **390px** widths, in both **dark and light** themes.
6. Commit with a short English message, push to `main`, then tick the box `[x]` here and add one line to the **Done log** at the bottom.
7. If a task turns out to be already done, tick it, write "already present" in the log, and move on.
8. Talk to the owner in Polish; write the site in English.

### Model routing — use all Antigravity quotas (owner request 2026-12-02)
Antigravity gives separate limits for **Gemini, Claude and GPT** models. Use all three, not only Gemini:
- **Gemini** — image generation 🖼 (A*, H6) — always generate images with **Gemini Nano Banana** (owner request), browser QA 🌐 (D*, G1/G3/G5), anything multimodal.
- **Claude** (in Antigravity) — larger code tasks and refactors (E*, H generators, Studio code), tricky bugs.
- **GPT** — text work: wallpaper `story`/descriptions, collection intros, guides, title/meta audits, test writing.
- **Use the full Nano Banana image quota every session** (owner request): keep generating wallpapers until the limit is hit, then switch to non-image tasks. Quality bar: super high quality, highest resolution, never generic stock-looking images — each wallpaper needs a distinct idea, composition and palette.
- When one model's quota runs out, switch to another and continue the same task instead of stopping. Note the model used in the Done log line, e.g. `· (GPT)`.

Legend: **P0** = do first · **P1** = important · **P2** = nice to have · 🖼 = needs image generation · 🌐 = needs the browser

### ⚠ Priority order (updated 2026-12-03 — owner: "Banana generates wallpapers every time the limit resets")
**Step 0 of EVERY run: Nano Banana first.** Whenever the Nano Banana image quota is available (it resets about every 5 hours), spend all of it on new wallpapers before anything else, then continue with the list below. Only subscription quota — never paid APIs or OpenBot credits. Topics for these batches, in order:
- Seasonal first: **A1, A2, A9** (tags `winter` / `christmas` / `new-year`; `/christmas/` and `/new-year/` go live once each tag has 6 wallpapers).
- Then the remaining A items and gaps from `npm run stats`; keep desktop and phone balanced (generate a matching phone version for strong desktop images).
- Quality bar: photographic, highest resolution, each image a distinct idea/composition/palette; upscale with the local Real-ESRGAN script when below 4K; reject anything with text, clocks, logos, watermarks or artefacts.
When the quota is used up (or still resetting), work top to bottom:
1. **Section H** (Create Studio generators + premium art) and **Section G** (monetization & traffic) below.
2. **Section D** (browser QA, incl. D6 ad layout dry run) and **Section E** (code quality).

---

## H. Create Studio & Premium art (P0, owner request 2026-12-02)
Claude is redesigning the site (ROADMAP Phase 10: quieter, photo-first, no gimmicks). Match that style: no emoji, no glowing buttons, no extra pill rows. Claude owns `/create/` URL-state / remix / export (ROADMAP 10.9) — you add **scene generators** inside the existing Studio code.
- [x] **H1 · Generator: gradient mesh / grain** — smooth multi-point mesh gradients with optional film grain and blur, seeded (same seed = same image), palettes from the existing palette system. Exports at the chosen resolution.
- [x] **H2 · Generator: waves & dunes** — layered sine/noise silhouettes (ocean waves, sand dunes, rolling hills) with depth fog.
- [x] **H3 · Generator: geometric / Bauhaus** — seeded compositions of circles, arcs, bars and grids in a restrained palette.
- [x] **H4 · Generator: night sky** — star field, moon phase, optional aurora band and horizon silhouette (mountains, forest, city).
- [x] **H5 · "Randomize" & "From my photo"** — one "Shuffle" button (new seed within the current generator) and an option to upload a photo and extract its palette for any generator. Everything client-side, nothing uploaded.
- [ ] **H6 · Premium art batch (owner approved — platform: Lemon Squeezy)** — generate 12 "super epic" showpiece wallpapers in the highest resolution your model offers (cinematic fantasy landscapes, cosmic vistas, hyper-detailed macro, etc.; still original, no text/logos/people). Save originals ONLY to `C:\Users\opalu\OpenBot\Shared\tapety-premium\` (outside the repo — never commit originals or put them in `public/`). For the site, generate watermarked previews ≤ 1280 px via a script and let Claude's `/premium/` pages use them.

## G. Monetization & traffic (P0) — Antigravity
- [x] **G1 · Ad viewability & UX check** 🌐 — after Claude ships ROADMAP 9.1 (in-feed + below-download ad slots), run the D6 dry run on homepage, a category page, a wallpaper page and `/search/` at 390px and 1440px. Fix any layout shift, overlap or ad placed between a heading and its content. Do not commit the fake `adsenseClient`.
- [x] **G2 · Collections that people search for** — add 6 curated collections (via the existing `/collections/` system) aimed at real searches: "aesthetic phone wallpapers", "cozy winter desktop", "minimal work desktop", "dark mode lock screens", "dual-monitor panoramas", "calm nature for focus". Each with a 120–200-word unique intro and ≥ 8 fitting existing wallpapers.
- [x] **G3 · Pinterest test** 🌐 — open 3 wallpaper pages, use "Save to Pinterest" link, and verify the image, description and URL are correct (do not actually publish a pin). Fix the link builder if anything is wrong.
- [x] **G4 · Stories for new wallpapers** — make sure every wallpaper added since B1 has a unique `story` paragraph (60–120 words); add missing ones without touching generated fields.
- [x] **G5 · Homepage conversion pass** 🌐 — on mobile, the first screen must show: search, a clear value line, and real wallpapers. Shorten anything that pushes wallpapers below the fold. Screenshot before/after in the commit message description.

## A. Wallpaper catalog growth 🖼 (P1 now — only seasonal A1/A2/A9 are P0)

Generate original images with your image model, save them to `inbox/`, then run the `/add-wallpapers` workflow (it uses `scripts/lib.mjs` — never write image JSON by hand).
Generate at the **highest resolution your model offers** (aim for ≥ 2560 px on the long edge). Every image must be original and contain no text, logos, watermarks, real brands or recognisable people.

- [ ] **A1 · Winter & snow (8, P0, seasonal: December)** — snowy pine forest at blue hour, frozen lake, minimal snowfall over mountains, cozy cabin lights in snow, aurora over snowfield, frosted glass macro. Mix: 5 desktop, 3 phone.
- [ ] **A2 · Holiday season (6, P0, seasonal)** — tasteful, non-kitsch: warm bokeh lights, minimal ornaments on dark background, candle glow, snowy night village. 3 desktop, 3 phone. Use the existing `minimal`/`dark`/`nature` categories where they fit.
- [ ] **A3 · AMOLED / pure-black phone (8, P0)** — true `#000000` backgrounds with a small bright subject: a single neon line, a crescent moon, a glowing jellyfish, a thin geometric shape. All phone (portrait). Category `dark`.
- [ ] **A4 · Architecture (6, P0)** — category has only 2. Brutalist concrete, terracotta arches, minimalist white stairs, Japanese wooden temple detail, glass skyscraper reflections, desert modernist house.
- [ ] **A5 · Space (6, P0)** — category has only 3. Nebula close-up, ringed planet over a moon horizon, deep star field, solar eclipse, astronaut-free spacecraft silhouette, galaxy spiral.
- [ ] **A6 · Matching desktop + phone pairs (6 pairs = 12, P1)** — pick 6 of the most attractive existing desktop wallpapers and generate a *new* portrait image in the same style/palette (do not edit or replace the originals). Mention "matching set" in the description.
- [ ] **A7 · Productivity / focus desktops (6, P1)** — very calm images with an empty area on the left or centre so desktop icons stay readable: soft gradients, foggy hills, paper texture, muted dunes.
- [ ] **A8 · Ultrawide 21:9 (5, P1)** — panoramic landscapes (fjord, desert, mountain ridge, city skyline at dusk, ocean horizon) generated at a ~21:9 ratio.
- [ ] **A9 · New Year 2027 (4, P1)** — fireworks over a calm lake, golden sparkle bokeh, minimal midnight clock-free abstract. Publish before 28 December.
- [ ] **A10 · Nature long-tail (8, P2)** — Nordic fjord, Japanese bamboo forest, Iceland black sand beach, lavender field at sunset, misty rainforest, autumn maple, desert canyon, alpine lake.
- [ ] **A11 · Abstract (6, P2)** — liquid chrome, soft 3D shapes, paper-cut layers, grain gradient, glass refraction, flowing silk.

## B. SEO & helpful content (P0–P1)

- [x] **B1 · "About this wallpaper" text (P0)** — add an optional `story` field (string, 60–120 words) to the wallpaper schema in `src/content.config.ts`, render it on `src/pages/wallpaper/[slug].astro` under the description, and write a unique, natural English paragraph for every existing wallpaper (what it shows, mood, best device/setup use, colour suggestions for themes/widgets). Update `docs/CONTENT_GUIDELINES.md` and the `/add-wallpapers` workflow so new wallpapers get one too. This fights "thin content".
- [x] **B2 · How-to guides (P0)** — create `/guides/` with 4 pages: *How to change the wallpaper on iPhone*, *…on Android*, *…on Windows 11*, *…on macOS*. 400–700 words each, numbered steps, a "Pick a wallpaper for your device" grid of 6 matching wallpapers at the bottom, `HowTo`-style headings, `BreadcrumbList` JSON-LD. Link the guides from the footer and from each wallpaper page ("How to set this as your wallpaper").
- [x] **B3 · Screen resolution guide (P1)** — `/guides/screen-resolutions/`: a table of common resolutions (HD, Full HD, QHD, 4K, 5K, ultrawide, popular iPhone/Android/iPad sizes), a small script that shows "Your screen: 2560×1440 @2x", and links to matching wallpapers.
- [x] **B4 · Image structured data (P1)** — verify every wallpaper page has `ImageObject` JSON-LD with `contentUrl`, `thumbnailUrl`, `width`, `height`, `license` (link to `/terms/`), `acquireLicensePage`, `creditText` and `creator`. Add what's missing. Validate one page with the Rich Results Test 🌐.
- [x] **B5 · Image sitemap (P1)** — add `<image:image>` entries (full image + title) for wallpaper pages, either via the `serialize` option of `@astrojs/sitemap` or a separate `src/pages/sitemap-images.xml.ts`. Reference it in `robots.txt`.
- [x] **B6 · Smarter "Similar wallpapers" (P1)** — on wallpaper pages, score other wallpapers by shared tags (×2), same category (×1), same orientation (×1) and close colour (×1); show the top 6. Exclude the current one. Keep it build-time (no client JS).
- [x] **B7 · IndexNow on deploy (P1)** — add a GitHub Action that, on push to `main` touching `src/content/wallpapers/**`, pings `https://api.indexnow.org/indexnow` with the new wallpaper URLs. Put the key file in `public/` (the key is not secret by design). Bing/Yandex then index new wallpapers within hours.
- [x] **B8 · Pinterest-friendly pages (P1)** — Pinterest is a major traffic source for wallpapers. Add `og:image:width/height`, `og:image:alt`, `article:published_time` on wallpaper pages, and a "Save to Pinterest" share option (plain link to `pinterest.com/pin/create/button/?url=…&media=…&description=…`, no Pinterest JS). Portrait wallpapers should use the portrait image as `og:image`.
- [x] **B9 · Colour hub pages (P2)** — `/color/[family]/` (black, white, blue, green, red, orange, purple, pink, gray…) computed from the `color` field. Generate a page **only** for families with ≥ 4 wallpapers; others get no page and no link. Add an intro sentence per colour and link the families from the wallpaper page swatch.
- [x] **B10 · Device-model landing copy (P2)** — on `/phone/` and `/desktop/`, add a short helpful section (150–250 words) with tips: aspect ratios, OLED battery benefit of dark wallpapers, multi-monitor tips, plus links to the guides from B2.
- [x] **B11 · Title & meta audit (P2)** 🌐 — crawl the built `dist/` and list pages whose `<title>` is > 60 chars, whose meta description is missing / duplicated / > 160 chars, or with more than one `<h1>`. Fix them in the templates.

## C. Features & UX (P1–P2) — not covered by `tasks/03`

- [x] **C1 · Wallpaper of the day (P1)** — on the homepage, pick a wallpaper client-side based on today's date (deterministic: `dayIndex % count`) so it changes daily even without a new deploy. Show it as a small "Today's pick" card near the hero with a direct download link.
- [x] **C2 · Post-download "More like this" panel (P1)** — after a download button is clicked, show a small non-blocking panel (inline, under the buttons) with 4 similar wallpapers and a "Save" hint. Increases pages per visit. No pop-ups, no blocking the download.
- [x] **C3 · Sticky mobile download bar (P1)** — on wallpaper pages at ≤ 820px, when the main download buttons scroll out of view, show a slim sticky bar above the bottom tab bar with the best-fit download button. Use `IntersectionObserver`; respect safe-area insets.
- [x] **C4 · Cross-page view transitions (P2)** — enable native CSS cross-document view transitions (`@view-transition { navigation: auto; }`) and give the card image → detail image a shared `view-transition-name` for a smooth zoom. No JS router. Disable under `prefers-reduced-motion`.
- [x] **C5 · Keyboard shortcut help (P2)** — pressing `?` opens a small accessible dialog listing all shortcuts already in the site (`/` search, `F`, `S`, arrows, …). Close with `Esc`. Add a tiny "Keyboard shortcuts" link in the footer.
- [x] **C6 · Colour filter in Grid (P2)** — add colour-family chips to the existing filter bar in `src/components/Grid.astro` (only families present in the current list). Works together with orientation/resolution filters and the result counter.
- [x] **C7 · Better empty states (P2)** — `/saved/` with nothing saved, search with no results, and filters with 0 results should each show a friendly message plus 6 suggested wallpapers and a "Clear filters" button where relevant.
- [x] **C8 · "New" badge (P2)** — show a small `New` badge on cards for wallpapers added in the last 7 days (use the existing date field; compute client-side so the badge disappears without a redeploy).
- [x] **C9 · Reduced motion & data saver (P2)** — audit all animations/transitions and the Spotlight Hero; respect `prefers-reduced-motion` and skip autoplaying/rotating effects when `navigator.connection.saveData` is true.

## D. Browser QA 🌐 (P1 — Antigravity's browser is ideal for this)

For each task: run `npm run build && npm run preview`, test, **fix what you find**, and list the fixes in the Done log.

- [x] **D1 · Responsive sweep** — every page type at 320, 390, 768, 1024, 1440 and 1920 px: no horizontal scroll, no overlapping elements, tap targets ≥ 44px, bottom tab bar never hides content.
- [x] **D2 · Light theme pass** — the light theme gets less attention than dark. Check contrast (WCAG AA) of text, badges, chips, buttons, focus rings and the footer in light mode on every page type.
- [x] **D3 · Interactive features test** — test and fix: search + `/` shortcut, all Grid filters/sort/density/load more, Save/unsave + header counter, Share, copy hex, palette, cropper (desktop and phone wallpapers), lightbox, device preview, prev/next + arrow keys, theme toggle persistence, back-to-top, Surprise me.
- [x] **D4 · Keyboard-only & screen reader pass** — navigate the homepage and a wallpaper page with Tab only: visible focus everywhere, logical order, dialogs trap focus and return it on close, all icon buttons have labels.
- [x] **D5 · Live site check** — on `https://tapety.stenoblockt4.workers.dev`: check `robots.txt`, `sitemap-index.xml`, `rss.xml`, `search-index.json`, a 404 URL (must return the custom page with status 404), response headers from `public/_headers`, and the browser console for errors/CSP violations on 5 pages.
- [x] **D6 · Ad layout dry run** — temporarily set a fake `adsenseClient` locally (do **not** commit it) and check that ad slots reserve space (no layout shift), don't push download buttons below the fold on mobile, and never sit between a heading and its content. Write findings into F1.

## E. Code quality (P2)

- [x] **E1 · Split the wallpaper page** — `src/pages/wallpaper/[slug].astro` is ~630 lines. Extract components (`DevicePreview`, `DownloadPanel`, `Palette`, `Cropper`, `PrevNext`, `SimilarGrid`) into `src/components/wallpaper/` without changing behaviour or HTML output order. Verify with D3 afterwards.
- [x] **E2 · Move inline scripts to modules** — move larger `<script>` blocks from pages/layout into `src/scripts/*.ts` (Astro bundles and dedupes them). Keep the tiny theme no-flash script inline in `<head>`.
- [x] **E3 · Type checking** — add `@astrojs/check` + `typescript` dev deps and an `npm run check` script; fix reported errors. Do **not** add it to `npm run build` until it's clean.
- [x] **E4 · Unit tests for helpers** — add `node --test` tests for `src/lib/utils.ts` (resolution tier, orientation, colour helpers, slug/escape helpers) and an `npm test` script.
- [x] **E5 · CI build check** — add `.github/workflows/build-check.yml` running `npm ci && npm run build` (plus `npm test` once E4 is done) on every push to `main`, so a broken push is visible in the Actions tab.
- [x] **E6 · Split `global.css`** — 2200+ lines. Split into logical partials (`tokens`, `base`, `layout`, `components`, `wallpaper`, `utilities`) imported from one entry file. Output must look identical — compare screenshots before/after.

## F. Monetization prep (P1)

- [x] **F1 · Ad placement plan** — extend `src/components/Ad.astro` with named placements (`top-banner`, `in-feed`, `below-download`, `sidebar`) that reserve a fixed min-height to avoid CLS. Add an in-feed slot after every 12th card in `Grid.astro` and one slot below the download buttons. Everything must still render nothing while `adsenseClient` is empty.
- [x] **F2 · Consent readiness** — AdSense in the EU/UK requires a Google-certified CMP. Add a short section to `docs/` explaining how to enable Google's built-in consent message in AdSense, update `privacy.astro` to mention it, and make sure the CSP in `public/_headers` allows the `fundingchoicesmessages.google.com` domain.
- [x] **F3 · Cloudflare Web Analytics (needs owner)** — prepare an optional, cookieless analytics snippet controlled by a `cfAnalyticsToken` setting in `src/site.config.mjs` (empty = disabled), plus the CSP entry. The owner will paste the token later.

---

## P. Polish review 🌐 (P0 — owner 2026-12-03: "the site must be truly polished")
Claude works through Phase 13 in `ROADMAP.md`. Your job is the **second pair of eyes** in a real browser. For each task: open the live site, test, fix what you find (small, safe fixes), push, and list every fix in the Done log. If a fix is big, add it as a task under "Phase A: Agent-found improvements" in `ROADMAP.md` instead.
- [x] **P1 · Real-phone feel** — use the browser's device emulation (iPhone 15, Pixel 8, Galaxy S23, iPad): scroll every page type, tap every button, check nothing is hidden behind the bottom tab bar or the notch, and downloads work.
- [x] **P2 · First impression test** — open the homepage as a first-time visitor on phone and desktop. Within 5 seconds: is it clear what the site is, does it look premium, do the first wallpapers look great? Write 5 concrete improvements and do the 2 best.
- [x] **P3 · Visual consistency** — compare all page types side by side (screenshots): same spacing, radius, button styles, heading sizes, icon sizes. Fix differences.
- [x] **P4 · Motivation section review** — when Phase 12 lands, check every motivational wallpaper at full size: typography, line breaks, text not under the clock or dock, quotes only from public-domain authors or original. Fix or report.
- [ ] **P5 · Weekly polish sweep (recurring, don't tick)** — once a week repeat P1–P3 on the live site and fix what has drifted.

## Done log
<!-- One line per task: date · task id · what changed -->
- 2026-11-30 · B1 · Added optional `story` field to schema, unique 70–100 word editorial stories to all 23 wallpapers, rendered "About this wallpaper" + guide link on wallpaper pages, updated `docs/CONTENT_GUIDELINES.md`.
- 2026-11-30 · B2, B3, B10 · Created `/guides/` hub + 4 OS guides (`iphone`, `android`, `windows-11`, `macos`) + `/guides/screen-resolutions/` with live screen detector, and added helpful device copy + guide links on `/desktop/` and `/phone/`.
- 2026-11-30 · B4, B5, B6, B8 · Completed `ImageObject` JSON-LD (`license`, `creator`), added `/sitemap-images.xml` referenced in `robots.txt` & `_headers`, upgraded Similar Wallpapers scoring (tags ×2, category, orientation, color, top 6), and added Pinterest OG tags + Pin link.
- 2026-11-30 · C1, C2, C3, C4, C5, C8 · Added deterministic Wallpaper of the Day, post-download "More like this" inline panel, sticky mobile download bar (`IntersectionObserver`), native CSS `@view-transition`, `?` Keyboard Shortcuts dialog, and client-side 7-day `NEW` badge.
- 2026-11-30 · E4, E5 · Added `node --test` helper suite (`test/utils.test.mjs`, `npm test`) and GitHub Actions CI workflow (`.github/workflows/build-check.yml`).
- 2026-11-30 · F1, F2, F3 · Added named CLS-reserving placements in `Ad.astro`, EU/UK Google CMP docs (`docs/CONSENT_CMP.md`) + `privacy.astro` + CSP allowlist, and optional `cfAnalyticsToken` Cloudflare Web Analytics snippet.
- 2026-11-30 · B7, B11, C7, C9 · Added IndexNow workflow + verification key file, fixed all 45 >60-char titles (90/90 pages now <=60 chars, 0 bad/duplicate metas, 1 H1/page), upgraded `/saved/` and `/search/` empty states with 6 suggested wallpapers, and added `saveData` support in Spotlight Hero.
- 2026-11-30 · B9, C6, D5 · Added `getColorFamily()` + `COLOR_META` in `src/lib/utils.ts`, `/color/[family]/` hub pages (only for >=4 wallpapers) linked from wallpaper swatch, dynamic Color filter pills in `Grid.astro`, and verified live production endpoints (200/404) & security headers on `tapety.stenoblockt4.workers.dev`.
- 2026-11-30 · E3 · Added `@astrojs/check`, `typescript`, strict `tsconfig.json`, and `npm run check` (wired into CI); fixed implicit `any` in `astro.config.mjs` (0 errors, 0 warnings across 44 files).
- 2026-12-02 · H1 · Added seeded multi-point Gradient Mesh generator (`mesh` layer + `gradient-mesh` starter template) with palette support, blur, film grain, 4K/QHD export, unit tests, and 390px mobile overflow fix in Studio.
- 2026-12-02 · H2 · Upgraded `waves` & `dunes` with multi-octave seeded sine/value-noise silhouettes and depth fog, added `hills` (Rolling Hills) layer + `ocean-waves`/`rolling-dunes` starter templates, enabled Mist slider for all three, and added unit tests.
- 2026-12-02 · H3 · Upgraded `bauhaus` generator to full seeded grid compositions of circles, quarter/half arcs, modernist bars, and hairline grid lines in a restrained palette, added `bauhaus-grid` starter template and unit tests.
- 2026-12-02 · H4 · Upgraded `crescent` into an 8-phase Moon Phase generator (waxing/quarter/gibbous/full/waning) with dedicated Phase slider, enhanced starfield magnitude sparkles, added `night-sky` starter template (stars, moon phase, aurora, horizon), and unit tests.
- 2026-12-02 · H5 · Added in-place `Shuffle` button (`shuffleProjectSeeds`), upgraded client-side `From my photo` chroma-aware palette extraction (`extractPaletteFromPixels`), removed Studio emoji & glowing button shadow per `docs/DESIGN.md`, and fixed mobile bottom-bar spacing.
- 2026-12-02 · G2 · Added 6 search-intent curated collections (`aesthetic-phone-wallpapers`, `cozy-winter-desktop`, `minimal-work-desktop`, `dark-mode-lock-screens`, `dual-monitor-panoramas`, `calm-nature-for-focus`), each with a unique 120–200-word intro and 14–107 matching wallpapers.
- 2026-12-02 · G3 · Tested Save to Pinterest links on 3 wallpapers (desktop, phone, ultrawide) and verified image preview on Pinterest; fixed `og:image:height` and preview `<img>` width/height distortion for portrait/<1600px wallpapers in `src/pages/wallpaper/[slug].astro`.
- 2026-12-02 · G5 · Compacted mobile homepage hero & gallery header at `<=720px` so headline, value line, search, and real wallpaper cards all appear above the fold (`390x844`: hero 608px->278px, first card top 839px->481px, visible above tabbar 0px->305px).
- 2026-12-02 · G1, D6 · Ran AdSense dry run (`PUBLIC_ADSENSE_CLIENT`, never committed) at 390px & 1440px on `/`, `/category/dark/`, `/wallpaper/...`, `/search/`: moved `<Ad placement="top-banner" />` below `<Grid />` on 15 listing pages so no ad sits between heading and content (category first card 776px->332px on mobile), set `.grid-ad { column-span: all }` on mobile (`<=640px`) + `.ad { max-width: 100%; overflow: hidden }`, and fixed 93px `.wp-pager` mobile horizontal overflow on wallpaper pages.
- 2026-12-02 · D1, D2, D3, D4 · Swept 9 page types at 320/390/768/1024/1440/1920px, audited WCAG AA contrast in light & dark themes, tested interactive controls, dialogs & keyboard focus return; fixed 42px 320px overflow on `.wp-stage`/`.preview-tabs` in `wallpaper.css` and fixed 1.19:1 unreadable white-on-off-white active controls in `studio.css` (`color: var(--brand-ink)`).
- 2026-12-02 · G4 · Wrote unique 60–75-word editorial `story` paragraphs for all 235 short/duplicate wallpaper entries (240/240 unique, 0 duplicates, zero generated fields modified).
- 2026-12-02 · E1 · Extracted `DevicePreview`, `DownloadPanel`, `Palette`, `Cropper`, `PrevNext`, and `SimilarGrid` components into `src/components/wallpaper/` from `src/pages/wallpaper/[slug].astro` preserving identical HTML output order and verified all wallpaper interactions.
- 2026-12-02 · E2 · Moved large inline `<script is:inline>` blocks from `src/pages/wallpaper/[slug].astro` and `src/layouts/Base.astro` into Astro-bundled modules `src/scripts/wallpaper-page.ts` and `src/scripts/site-chrome.ts` (keeping `<head>` theme no-flash script inline).
- 2026-12-02 · E6 · Split `src/styles/global.css` (2346 lines) into 8 ordered partials under `src/styles/partials/` (`tokens`, `base`, `layout`, `gallery`, `pages`, `components`, `utilities`, `quiet-gallery`); verified byte-for-byte identical compiled `Base.*.css` SHA256 and dark/light rendering.
- 2026-12-02 · E2+SEO · Finished extracting the remaining 5 large inline `<script is:inline>` blocks (`Grid.astro`, `index.astro`, `discover.astro`, `search.astro`, `saved.astro`) into typed bundled modules (`src/scripts/{shared,grid,home,discover,search,saved}.ts`) and brought all 240/240 wallpaper titles (30–60 chars) & descriptions (120–160 chars) to 100% SEO compliance.
- 2026-12-02 · A1 (7/8) · Generated 7 original winter wallpapers with Nano Banana (5 desktop 4K: snowy Nordic pine blue hour, frozen alpine lake ice cracks, minimal snowfall alpine ridges, cozy Nordic snow cabin glow, emerald aurora Arctic snowfield; 2 phone QHD: frosted winter glass macro, snowy silver birch mist) processed via `scripts/lib.mjs` with unique stories and Pinterest pins; 1 phone wallpaper left once image quota resets.
- 2026-12-03 · P1 · Audited 17 page types across Galaxy S23 (360×780), iPhone 15 (393×852), Pixel 8 (412×915), and iPad (820×1180); verified footer tabbar clearance, Save toggle, and 200 JPEG downloads; fixed 360px horizontal overflow on `/motivation/2027-goals/` (`.gl-row` `minmax(0,1fr)`), added safe-area-inset notch/side padding to `.site-header`/`.mobile-tabbar`/`.feed-shell`, and raised mobile touch targets to 44px on header search/theme buttons, `.wp-tool`, `.preview-tab`, `.text-tabs`, `.copy-hex-btn`, `.feed-tabs`/`.feed-act`, hero search, and `/motivation/create/` sliders.
- 2026-12-03 · P2 · First-impression audit on iPhone 15 (393×852) and Desktop (1440×900); 5 improvements found: (1) eliminate above-the-fold blank black card caused by `.card-img { opacity: 0 }` + lazy loading across CSS masonry columns, (2) strengthen mobile `.hero-scrim` over bright aurora sky and shorten hero search placeholder so it stops clipping mid-word on phones, (3) prioritize photographic phone wallpapers over procedural waves in top mobile featured slots, (4) reconcile deduped vs total count wording under gallery, (5) keep subtle hero photo credit tappable on mobile. Implemented #1 and #2.
- 2026-12-03 · P3 · Compared typography, radii, controls, and spacing across 12 page types; fixed Studio `.st-top-title h1` faux-bold (`Instrument Serif` 800 → `Inter` 600) & pill badge radius, unified `.search-page-form input`, `.density-toggle`, `.filter-select`, `#saved-search-input`, and `/motivation/` `.mot-themes a` (999px pills → `var(--radius-sm)` 6px + 44px height), and aligned all Motivation hub/builder `h1` sizes to `clamp(2rem, 4.5vw, 3.4rem)`.
- 2026-12-03 · P4 · Reviewed all 24 motivational wallpapers (16 phone, 8 desktop) with lock-screen clock (34%), dock (84%), and desktop icon-column safe-zone overlays plus quote attribution audit (6 public-domain: Lao Tzu, Seneca ×2, Emerson, Marcus Aurelius ×2; 18 unattributed/original, zero living authors or brands); fixed 5 phone wallpapers whose text overlapped the 34% clock/widget zone (`morning-today-is-a-clean-page`, `work-great-enthusiasm`, `discipline-keep-the-promise`, `morning-make-today-count`, `discipline-single-step`) and re-rendered them via `scripts/motivation-wallpapers.mjs` (made Windows-safe with `os.tmpdir()` & `FORCE_RENDER=1`).
- 2026-12-04 · P5 · Checked live site after `/christmas/` and `/new-year/` went live (283 wallpapers); fixed duplicate "Winter wallpapers" link in the "Keep browsing" section of `src/pages/[season].astro` by deduplicating `s.related` against other built seasons.
- 2026-12-04 · P5 · Verified live deployment of seasonal pages & 404/SEO endpoints at 1440px and 390px (0 overflow, all images 200); replaced empty `src=""` on hidden `#wh-qp-img` quick-preview modal in `src/layouts/Base.astro` with a 1×1 transparent GIF data URI to prevent invalid empty-`src` resolution across all pages.
- 2026-12-05 · P5 · Audited 20 live routes (including the 5 new guides, seasonal pages, and `golden-hour-saharan-desert-dunes`) at 390px and 1440px plus all 528 built HTML pages (0 overflow, SEO endpoints & 404 headers verified); shortened 4 over-long meta descriptions (>160 chars) on `/guides/`, `/collections/`, `/collections/calm-minimal/`, and `/collections/pure-black-amoled-essentials/` so 100% of indexed pages have titles <=60 chars and descriptions <=160 chars.
- 2026-12-05 · H6 (6/12, Light on Water pack) · Generated 6 photorealistic desktop (3840×2160) + phone (1440×3120) premium wallpaper pairs via `gemini.google.com` + Real-ESRGAN x4plus (originals saved outside the repo in `C:\Users\opalu\OpenBot\Shared\tapety-premium\light-on-water\`), verified 100% sharpness plus contrast ≥ 0.35 and saturation ≥ 0.20 on all 12 files, created watermarked previews (`npm run premium:preview`) and `src/content/premium/*.json` with empty `buyUrl` (`premiumEnabled` kept `false`), fixed `scripts/premium-preview.mjs` sibling-folder prefix check and empty-`buyUrl` handling in `src/content.config.ts` and `src/pages/premium/[slug].astro`.
- 2026-12-05 · P5 · Audited the redesigned header, `.fbar` filter bar, four-step Wallpaper Maker (`/create/`, `/motivation/create/`, `?bg=` deep-link), grouped `DownloadPanel`, `/tag/` index, and `/guides/windows-10/` at 1440px, 390px, and 320px in dark & light themes plus live SEO/404 endpoints (0 overflow, WCAG AA contrast clean); shortened over-long meta descriptions on `/create/` (198→145 chars) and 47 `/tag/[tag]/` pages (161–173→≤148 chars, restoring 100% SEO compliance across 380 indexed pages) and enlarged mobile `.fbar-btn` (44px) and `.fbar-dot` (36px) touch targets.
- 2026-12-05 · P5 · Audited the refreshed wallpaper detail page, Maker sticky mobile preview bar + single-row letter styles, `/guides/add-text-to-wallpaper/`, Motivation hub link, and 4 new procedural wallpapers across 320/390/768/840/1440px in dark & light themes plus live SEO/404 endpoints; fixed `.mk-style` button label overflow on 320–390px phones (`CAPITALS`→`CAPS` + compact narrow-screen sizing) and tablet `.mk-mini` bottom offset (`821–959px`), fixed 14px 320px horizontal overflow in `.mot-today` on `/motivation/`, and trimmed 3 over-long wallpaper meta descriptions (`166–179`→`143–148` chars, restoring 378/378 indexed SEO compliance).
- 2026-12-05 · P5 · Audited the updated Discover feed (mobile portrait-first SSR + `hero-900/1200.avif`), responsive AVIF phone wallpaper detail pages + `Add text` label, tag page retire-queue ranking, and core routes across 1440px, 390px, and 320px in dark & light themes plus live SEO/404 endpoints and 378/378 built indexed HTML SEO tags; fixed `.feed-tabs` "For you" two-line wrap at `<=380px` (`white-space: nowrap` + compact mobile spacing in `src/pages/discover.astro`) and fixed `public/sw.js` to consume `event.preloadResponse` on navigations, attach synchronous `event.waitUntil()` for `/search-index.json` revalidation, and bump `SHELL_CACHE` to `wh-shell-v6`.
- 2026-12-06 · P5 · Audited the row-wise CSS Grid masonry (`e506e47`), `home.css` extraction, device-specific wallpaper guide links, 7 new guides, and core routes across 320/390/640/1440px in dark & light themes plus live SEO/404 endpoints and all 378 indexed built HTML pages (0 overflow, 0 broken links); fixed a 5.6–12.1px solid background strip showing below images inside stretched `.grid[data-grid-container] .card` cells in `src/styles/partials/gallery.css` (`height: 100%` + `object-fit: cover`, Global CSS 37.6 KB) and trimmed 2 over-long meta descriptions (162→153–155 chars) on `/guides/foldable-phone-wallpapers/` and `winter-snow-drifts-glittering-ice-crystals-low-sun-phone` (378/378 indexed SEO compliance).
- 2026-12-06 · P5 · Diagnosed and fixed the Lighthouse CI desktop/mobile homepage CLS regression (`0.1316` desktop / `0.1761` mobile run) caused by row-wise CSS Grid painting mixed portrait/landscape cards in the top row before `grid.ts` applied `deviceDefault`; added pre-init orientation media queries in `src/styles/partials/gallery.css`, per-orientation initial visibility and matching `.fbar-count` text in `src/components/Grid.astro` (homepage CLS `0.0051` desktop / `0.0079` mobile, `/desktop/` & `/phone/` `0.0000`, Global CSS 37.9 KB).
