# Site Improvement Roadmap

This file guides ongoing improvements to the wallpaper site (`bezsnu1/tapety`).
The site is an Astro static site deployed to **Cloudflare Workers** (`wrangler.jsonc`) on every push to `main`.

## Working Rules for Automated Runs
- Follow every rule in `.agent/rules/project.md`.
- Do NOT work on tasks in `tasks/ANTIGRAVITY.md` — that list belongs to the Antigravity (Gemini) agent.
- Pick **1–2 unchecked tasks** from the earliest incomplete phase.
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
