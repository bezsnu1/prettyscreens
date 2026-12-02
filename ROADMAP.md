# Site Improvement Roadmap

This file guides ongoing improvements to the wallpaper site (`bezsnu1/tapety`).
The site is an Astro static site deployed to **Cloudflare Workers** (`wrangler.jsonc`) on every push to `main`.

## Working Rules for Automated Runs
- Follow every rule in `.agent/rules/project.md`.
- Do NOT work on tasks in `tasks/ANTIGRAVITY.md` — that list belongs to the Antigravity (Gemini) agent.
- Pick **1–2 unchecked tasks** in priority order: **Phase 10 → Phase 9 → older phases → `tasks/02-04`**. Skip tasks that need image generation or owner accounts/decisions.
- Keep all public site copy in natural **English**.
- Never delete existing wallpapers, change existing slugs, or hand-edit generated image metadata (`width`, `height`, `downloads`, `color`).
- Run `npm run build` (which also runs `scripts/check-content.mjs`) before committing.
- Check off completed tasks and log a brief summary under **Completed Log** below.

---

## Phase 1: UI, Visual Design & Mobile UX
- [x] Upgrade visual design system in `src/styles/global.css` (refined typography hierarchy, subtle surface elevation, polished focus states, smooth hover transitions, consistent spacing scale).
- [x] Improve homepage hero section (`src/pages/index.astro`) with a clear value proposition, quick orientation/category entry points, and better visual balance above the fold.
- [x] Enhance `WallpaperCard.astro` with subtle resolution badge (e.g. `4K` / `2K` / `HD`), orientation indicator, and accessible keyboard focus styling.
- [x] Improve mobile navigation and header layout (`src/layouts/Base.astro`) so nav links, search trigger, and logo stay clean on small screens.
- [x] Add a fullscreen lightbox preview and interactive device preview toggle (Desktop / Phone frame preview) on `src/pages/wallpaper/[slug].astro`.

## Phase 2: Discovery, Search & Interactive Features
- [x] Add fast client-side search (by title, description, category, and tags) powered by a static JSON index generated at build time.
- [x] Add interactive client-side filters on the homepage and category pages: filter by orientation (`landscape`, `portrait`, `square`) and resolution tier (`4K`, `2K`, `HD`).
- [x] Add a "Copy color hex" button next to the dominant color swatch on wallpaper detail pages, plus a "More in this color family" or tag-based browse enhancement.
- [x] Add pagination or progressive "Load more" support to `Grid.astro` so the site stays fast as the catalog grows beyond 50+ wallpapers.
- [x] Add a "Recently added" / "Sort by" control (Newest, Highest resolution) on listing pages.

## Phase 3: Technical SEO & AdSense Readiness
- [x] Add `BreadcrumbList` JSON-LD structured data to wallpaper, category, and tag pages, and `WebSite` + `SearchAction` JSON-LD to the homepage.
- [x] Create dedicated, helpful SEO intro copy (2–3 natural English sentences) for each category page (`src/pages/category/[category].astro`) to avoid thin category pages.
- [x] Improve `src/pages/category/index.astro` and `src/pages/tag/index.astro` with wallpaper counts, representative thumbnail previews, and cleaner layout.
- [x] Audit and strengthen `about.astro`, `privacy.astro`, `terms.astro`, and `contact.astro` for clarity, trust signals, and AdSense policy readiness (clear licensing, AI/original content disclosure, cookie/ad notice).
- [x] Add dynamic Open Graph / Twitter default fallback image for non-wallpaper pages (`index`, `category`, `tag`, `about`).

## Phase 4: Performance, Accessibility & Quality Assurance
- [x] Audit Core Web Vitals and HTML/CSS efficiency: verify `loading="lazy"` on below-the-fold images, `decoding="async"`, explicit `width`/`height` on all `<img>` tags to prevent CLS, and minimal client JS.
- [x] Run an accessibility pass: semantic landmarks, skip-to-content link, ARIA labels on interactive controls, color contrast checks, and keyboard navigation.
- [x] Polish `404.astro` with a helpful search/category shortcut and a grid of featured wallpapers so lost visitors stay on the site.
- [x] Extend `scripts/check-content.mjs` to catch common SEO issues (duplicate titles, missing/too-short descriptions, broken relative asset paths, invalid hex colors).

## Phase 5: Content & Wallpaper Catalog Growth
- [x] Audit existing wallpaper metadata (`src/content/wallpapers/*.json`) for title/description length, long-tail SEO phrasing, and tag consistency (without changing slugs or generated fields).
- [x] Establish a repeatable workflow/guidelines for adding new high-resolution original/AI wallpapers targeting high-intent long-tail queries (e.g., dark minimal, OLED mobile, ultrawide nature, abstract gradients) processed via `scripts/lib.mjs`.

## Phase 6: Engagement, Device Landing Pages & Syndication
- [x] Add dedicated SEO landing pages for Desktop (`/desktop/`) and Phone (`/phone/`) wallpapers with `BreadcrumbList` JSON-LD and interactive filters.
- [x] Add client-side Saved Wallpapers (`/saved/`) backed by `localStorage` with a Save/Bookmark toggle on wallpaper pages and a live badge count in the header.
- [x] Add an RSS 2.0 feed (`/rss.xml`) with `<link rel="alternate">` discovery in `Base.astro` and footer link.
- [x] Grow the wallpaper catalog across multiple categories (`nature`, `dark`, `abstract`, `space`, `minimal`, `architecture`) with fresh desktop and phone originals via `scripts/lib.mjs`.
- [ ] Generate the remaining 16 requested AI wallpapers once the image-generation quota resets (~5h window).

## Phase 7: UX Polish, Smart Filtering & Session Depth
- [x] Make `Grid.astro` filter bar context-aware (hide empty orientation/resolution options, add live result counter and A–Z sort).
- [x] Add inline hero search bar and desktop/phone catalog breakdown on the homepage (`src/pages/index.astro`).
- [x] Upgrade `/search/` with quick suggestion chips, device orientation filters, and desktop/phone keyword aliases.
- [x] Add Share button (Web Share API + clipboard fallback), smart "Best fit" screen-resolution badge on download buttons, and Previous/Next wallpaper navigation (with ArrowLeft/ArrowRight keyboard shortcuts) on `src/pages/wallpaper/[slug].astro`.
- [x] Upgrade global footer with structured Explore links and add an accessible Back-to-top button in `src/layouts/Base.astro`.

## Phase 8: Editorial Gallery Redesign ("Unslop") & Pro Desktop/Mobile GUI
- [x] Replace generic AI-slop dark-purple palette and SaaS hero box with a museum-grade monochrome Gallery Dark + Editorial Light theme switcher (`Plus Jakarta Sans` + `JetBrains Mono`) and minimal SVG brand mark.
- [x] Build a photo-first Spotlight Hero on `src/pages/index.astro` with live featured wallpaper backdrop, integrated search, "Surprise me" random jump, and horizontal scrollable Collection Rail.
- [x] Add a native-style Mobile Bottom Tab Bar (`<= 820px`) with safe-area padding and 2-column mobile masonry grid.
- [x] Add one-tap Quick-Save bookmark buttons directly on every `WallpaperCard` and a Desktop Grid Density switcher (`Compact` / `Balanced` / `Large`) in `Grid.astro`.
- [x] Upgrade wallpaper detail pages into a Wallpaper Studio: live client-side exact-screen resolution cropper (`Crop for my screen`), auto-extracted 5-color copyable palette, Dynamic Island + live clock mockups, and `F`/`S` keyboard shortcuts.

## Phase 9: Monetization & Organic Traffic (TOP PRIORITY — owner wants revenue soon)
Goal: more search/Pinterest visitors × more pages per visit × well-placed (policy-safe) ads. Do these before older P2 items in `tasks/02-04`. The catalog (240 wallpapers) is large enough — prefer site work over adding wallpapers.
- [x] **9.1 Missing ad placements** — `tasks/ANTIGRAVITY.md` F1 is ticked but `Grid.astro` has no in-feed slot and the wallpaper page has no `below-download` slot. Add an in-feed `<Ad placement="in-feed" />` after every 12th card (also for "Load more" pages, max 1 per 12 cards) and one `below-download` slot under the download panel (never between a heading and its content, never pushing download buttons below the fold on mobile). Reserve min-height for every placement in CSS (no CLS). Must render nothing while `adsenseClient` is empty.
- [ ] **9.2 Resolution landing pages** — `/resolution/` hub + `/resolution/[WxH]/` for high-intent sizes (1920x1080, 2560x1440, 3840x2160, 3440x1440, 2560x1080, 1366x768, 1170x2532, 1179x2556, 1290x2796, 1080x2400, 1440x3200, 2048x2732). Show wallpapers whose aspect ratio fits (±8%) and whose source is ≥ that size (or the best available), with intro copy, `BreadcrumbList` JSON-LD, links to the cropper. Only generate pages with ≥ 6 matches; add them to the sitemap and footer/hub links.
- [ ] **9.3 Seasonal landing pages** — `/christmas/`, `/winter/`, `/new-year/` (and later `/spring/`, `/halloween/`) driven by tags; 150–250 words of helpful intro copy, grids, internal links from homepage hero while in season (date-based, client-side so it switches without redeploy). Coordinate: Tapety Gemini generates winter/holiday wallpapers (ANTIGRAVITY A1/A2/A9) — use tags `winter`, `christmas`, `new-year`.
- [ ] **9.4 More search-targeted guides** — add 6 guides (500–900 words, numbered steps, matching wallpaper grid, BreadcrumbList): Samsung One UI lock & home screen, iPad, Chromebook, Linux (GNOME/KDE), Steam Deck, "Wallpaper looks blurry or stretched — how to fix". Link from `/guides/` and relevant device pages.
- [ ] **9.5 Pinterest pin images** — at build time (sharp, in `scripts/`) generate a 1000×1500 pin image per wallpaper (image + subtle site name strip, no fake text claims), use it for the existing "Save to Pinterest" link `media=` param. Keep output small (WebP/JPEG ≤ 200 KB). If build time grows > 2 min, generate them in the wallpaper pipeline instead.
- [ ] **9.6 Responsive `srcset` thumbnails** (moved up from `tasks/04`) — faster LCP on mobile = better rankings and ad viewability.
- [ ] **9.7 Monetization config switches (no owner data needed)** — add optional settings in `src/site.config.mjs`, each empty = hidden: `supportUrl` (Ko-fi/Buy Me a Coffee button on wallpaper pages after download + footer), `newsletterUrl` (simple signup link), `affiliateTag` (Amazon tag for a future "Recommended monitors/phone accessories" block in guides — render nothing while empty). Document them in README.
- [ ] **9.8 Owner checklist page in docs** — `docs/MONETIZATION.md` in Polish: step-by-step what the owner must do (buy domain, connect in Cloudflare, set `SITE.url`, real contact email, Google Search Console + Bing, Cloudflare Web Analytics token, apply to AdSense, `ads.txt`, consent message). Keep it short and accurate.
- [ ] **9.9 Lighthouse CI** (moved up from `tasks/04`) — mobile + desktop budgets in GitHub Actions; fail on LCP > 2.5s or CLS > 0.1 regressions.

## Phase 10: De-slop redesign, TikTok feed, Premium (owner request 2026-12-02 — work order: 10.x before remaining 9.x)
Owner feedback: "the site looks like it was made by AI slop". Direction: **quiet, photo-first gallery** — the wallpapers are the design. Think a well-edited photography magazine / museum print shop, not a SaaS dashboard.
- [x] **10.1 Design audit & tokens reset** — write `docs/DESIGN.md` (short): one neutral palette (near-black / off-white, one restrained accent used only for the primary action), one type family for UI + optional serif for big headings (self-hosted, see 10.6), 4px spacing scale, max 2 radii (6px controls, 12px media), no glows/gradients on buttons, no emoji in UI, no monospace "tech labels" for normal metadata. Apply tokens in `global.css`.
- [x] **10.2 Remove gimmicks / reduce noise** — delete or hide behind a single "More" menu: streak counter, Mood Roulette, NEW badge on every card (keep only ≤ 7 days AND max 1 per row visually — or remove), orientation icons on cards (show on hover only), "Auto-load" toggle, keyboard-hint lines, density switcher on mobile. Cards = image only, title on hover/focus. Max ~5 visible controls in any toolbar. Never remove SEO text, structured data, or accessibility features.
- [x] **10.3 Homepage rework** — full-bleed hero image (today's best 4K wallpaper) with one line of copy + search; under it a clean masonry grid immediately (no "Today's pick" bar, no pill rows above the grid — move category shortcuts to a single quiet row of text links). Check 390px and 1440px.
- [x] **10.4 Wallpaper page rework** — image dominant (≥ 70% width on desktop), one primary "Download" button with a size dropdown, secondary actions (save, share, crop, palette) as small icon buttons with labels; Studio extras (styled JPG, mockups) collapsed under "Customize". Keep all existing features working.
- [x] **10.5 TikTok-style vertical feed** — rebuild `/discover/` as a full-screen vertical feed: CSS `scroll-snap-type: y mandatory`, one wallpaper per screen (portrait images `object-fit: cover` on phones, letterboxed on desktop with blurred backdrop), right-side action rail (Save ♥, Download, Share, Similar), title + category at bottom, no tutorial modal (a 2-second fading "Swipe up" hint once). Infinite: load next 10 from `/discover-feed.json` when 3 from the end; keep at most ~15 slides in DOM (recycle). Preload only next image. Deep-link `/discover/?w=slug` and update URL via `history.replaceState`. Native-feeling "For you" ordering: mix saved-tag affinity from `localStorage` with fresh/random. Ad slide (when `adsenseClient` set) every 8th slide, clearly labelled. Keyboard ↑/↓/J/K, `prefers-reduced-motion` respected. Link it from the bottom tab bar as the main "Feed" tab.
- [ ] **10.6 Speed** — self-host fonts (woff2 subset, `font-display: swap`, preload one), remove Google Fonts requests and CSP entries; responsive `srcset`/`sizes` for cards (= 9.6); AVIF/WebP thumbnails; check JS per page (< 50 KB on listing pages, move big inline scripts to bundled modules). Measure before/after with Lighthouse and note numbers in the log.
- [x] **10.7 Security pass** — review `public/_headers` CSP after font change (drop `fonts.googleapis.com`/`gstatic`), add `Cross-Origin-Resource-Policy`, ensure no `unsafe-eval`, try to remove `unsafe-inline` for scripts via hashes if feasible (else document why not); `npm audit --omit=dev`; Dependabot config for npm + GitHub Actions; pin Actions to major versions; make sure no secrets in repo (`git grep` for keys).
- [x] **10.8 Premium wallpapers (paywall) — infrastructure** (owner chose **Lemon Squeezy** — merchant of record, hosts the files; `buyUrl` = Lemon Squeezy checkout link, optional overlay via their `lemon.js` only on `/premium/` pages, add its domains to CSP there; until the owner pastes product links keep `premiumEnabled: false`): `src/content/premium/*.json` collection (title, description, preview image, price, `buyUrl`), `/premium/` gallery + `/premium/[slug]/` pages with **watermarked low-res previews only** (originals NEVER in `public/` or the git repo — they live with the payment platform), "Get it" button linking to `buyUrl`. `SITE.premiumEnabled` flag (false = pages not built, no links). JSON-LD `Product` + `Offer`. Explain in `docs/PREMIUM.md` (Polish) how the owner uploads packs.
- [ ] **10.9 Create Studio upgrades** (coordinate: Tapety Gemini owns ANTIGRAVITY section H for new generators) — Claude part: shareable state in URL hash (`/create/#…`), "Remix this" button on every wallpaper page that opens Studio with its palette, export matching desktop + phone pair in one click (zip-free: two downloads), save designs to `localStorage` "My designs" list.

---

## Completed Log
- **2026-11-30**: Upgraded the visual design system (`src/styles/global.css`), rebuilt the homepage hero (`src/pages/index.astro`) with catalog stats and quick category/tag navigation, and enhanced `WallpaperCard.astro` with `4K`/`2K`/`HD` resolution badges, orientation icons, metadata overlay, and accessible keyboard focus states (`src/lib/utils.ts`).
- **2026-11-30**: Completed Phase 1 — added responsive mobile navigation drawer, active link highlights, and skip-to-content link in `src/layouts/Base.astro`; added Desktop/Phone device preview frames, fullscreen lightbox, copy-hex color button, and `BreadcrumbList` JSON-LD on `src/pages/wallpaper/[slug].astro`.
- **2026-11-30**: Completed Phase 2 — added static `/search-index.json` endpoint, `/search/` page, header Search trigger with `/` keyboard shortcut, interactive orientation/resolution filters, Newest/Resolution sort, progressive Load More in `src/components/Grid.astro`, `WebSite` + `SearchAction` JSON-LD on homepage, and category SEO intros + `BreadcrumbList` JSON-LD on `src/pages/category/[category].astro`.
- **2026-11-30**: Completed Phases 3, 4, and 5 — generated default social card (`public/og-default.png`) wired into `Base.astro`; added `BreadcrumbList` JSON-LD and filters on tag pages; upgraded `category/index.astro` with cover cards and `tag/index.astro` with live tag filtering; strengthened `about`, `privacy`, `terms`, and `contact` pages for AdSense readiness; polished `404.astro` with search/category shortcuts and featured grid; audited all `<img>` tags for CLS/lazy loading; extended `scripts/check-content.mjs` with SEO, hex color, and asset path checks; audited all wallpaper JSONs; and added `docs/CONTENT_GUIDELINES.md`.
- **2026-11-30**: Added Phase 6 growth features — `/desktop/` and `/phone/` SEO landing pages, client-side Saved Wallpapers (`/saved/`) with Save toggle and live header counter, and RSS 2.0 feed (`/rss.xml`).
- **2026-11-30**: Generated and published 6 original AI wallpapers across `dark`, `nature`, `abstract`, and `space` (4 desktop + 2 phone) processed via `scripts/lib.mjs`, bringing the catalog to 9 wallpapers across 5 categories.
- **2026-11-30**: Generated and published 14 more original AI wallpapers across `nature`, `dark`, `abstract`, `space`, `minimal`, and `architecture` (10 desktop + 4 phone), bringing the catalog to 23 wallpapers across 6 categories (hit `gemini-3.1-flash-image` 5h quota after 20 total generations).
- **2026-11-30**: Completed Phase 7 UX & discovery polish — context-aware `Grid.astro` filters with live counts and A–Z sort, homepage hero inline search bar, `/search/` suggestion chips and device filter, wallpaper Share button, smart "Best fit" download badge, Prev/Next wallpaper navigation with arrow keys, structured Explore footer links, and Back-to-top button.
- **2026-11-30**: Completed Phase 8 full editorial gallery redesign ("unslop") — Gallery Dark & Editorial Light themes with zero-flash toggle, `Plus Jakarta Sans` + `JetBrains Mono` typography, photo-first Spotlight Hero with "Surprise me" and scrollable Collection Rail, native-style Mobile Bottom Tab Bar + 2-column mobile masonry, Desktop grid density switcher, one-tap card quick-save, client-side exact-screen cropper, and live 5-color palette extractor.
- **2026-12-02**: Phase 9.1 — added client-placed in-feed ad tiles in `Grid.astro` (one per 12 visible cards, never last, stable across Load more, re-placed on filter/sort), `below-download` slot on wallpaper pages, `Advertisement` label, `deferPush`/`layoutKey` options in `Ad.astro`. Verified with a fake publisher id locally (not committed).
- **2026-12-02**: Phase 10 — quiet-gallery redesign (neutral tokens, self-hosted Inter + Instrument Serif, docs/DESIGN.md), removed gimmicks (streak, scroll bar, NEW badges, Mood Roulette, PWA banner, auto-load, card icons), full-bleed homepage hero with text tabs, /discover/ rebuilt as a full-screen vertical feed (scroll-snap, action rail, lazy images, deep links, orientation-aware For you, ad slide every 8), premium store via Lemon Squeezy (/premium/, watermark script, off by flag), CSP without Google Fonts, Dependabot, wallpaper page tools collapsed under Customize. Remaining in 10.4 (bigger wallpaper-page restructure), 10.6 (srcset), 10.9 already existed (share hash, saved designs, remix, desktop+phone pair).
- **2026-12-02**: 10.4 Wallpaper page rework — image column now ~74% on desktop (sidebar 280–340px), one primary Download button with a size dropdown (original files + client-side crop presets in one list, best fit preselected, noscript fallback), Save/Share/Pin/Palette/Remix as small labelled icon buttons, Zoom/Fullscreen as hover overlay on the image, device mockups + palette + dim/blur + header backdrop collapsed under Customize, phone order image → title/Download → Customize → story, removed keyboard-hint lines and duplicated best-fit script, all copy buttons now work.
- **2026-12-02**: 10.6 (part 1/3) — wallpaper cards now ship responsive `srcset`/`sizes` (AVIF + WebP): 600w thumb on normal screens, the existing 1600w preview on retina (checked: DPR1 1440px → thumb.avif, DPR2 → preview.avif), so cards look sharp on high-DPI screens without new files. Fonts were already self-hosted earlier. Still open: JS-per-page budget review and Lighthouse before/after numbers.
- **2026-12-02**: 10.6 (part 2/3) — JS per page measured: listing pages were ~28–32 KB (under the 50 KB budget). Moved the 16.5 KB global Base.astro script (toast, saved/bookmarks, quick preview, theme, shortcuts) from inline to a bundled, cached module (8.9 KB minified), so every page now ships ~12 KB inline instead of ~28 KB; checked save, toast, quick preview and theme toggle in the browser. Still open: Lighthouse before/after numbers.
