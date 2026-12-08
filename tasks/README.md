# Site Audit & Task Hub (`bezsnu1/prettyscreens`)

**Audit Date:** 2026-11-30  
**Stack:** Astro 7 static site deployed on **Cloudflare Workers** (`wrangler.jsonc`)  
**Built Output:** 171 static pages · `9.49 MB` total `dist/` (`5.37 MB` in `public/wallpapers/`)

---

## 1. Current Health Snapshot

| Area | Status | Key Metric / Finding |
|---|---|---|
| **Visual Design & UX** | Strong | Editorial Dark + Light themes, warm accent, interactive Spotlight Hero, Visual Collections strip, Mobile Bottom Tab Bar, Desktop density toggle, Wallpaper Studio. |
| **Security** | Strong | HSTS, CSP (AdSense + Google Fonts + `blob:` compatible), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, XSS-escaped JSON-LD, sanitized hex colors. |
| **Performance** | Good | Non-blocking Google Fonts, LCP image preload, `content-visibility: auto`, tiered `Cache-Control`, `0` missing `alt`/`width`/`height`. Small dead-CSS cleanup available (`31.2 KB` raw CSS). |
| **SEO & Thin Content** | Needs Action | **109 of 130 tag pages (84%) have only 1 wallpaper** — high thin-content / crawl-budget risk. |
| **Catalog & Resolution** | Needs Action | **23 wallpapers total**, but **20 of 23 (87%) are `<HD` (`1408×768` / `768×1408`)**; only 2 are true 4K and 1 is 2K. |
| **AdSense Readiness** | Blocked on Config | Policy pages (`about`, `privacy`, `terms`, `contact`) are strong, but `contactEmail` is still `contact@example.com`, domain is `workers.dev`, and catalog needs ~60–100+ wallpapers. |

---

## 2. Prioritized Task Folders

Work through these in priority order:

1. **[01-seo-and-adsense.md](./01-seo-and-adsense.md)** *(Priority: P0 — Do First)*  
   Fix thin tag pages (`noindex` on `<3` items), consolidate tags, replace `contact@example.com`, prepare custom domain, `ads.txt`, and Google Search Console.
2. **[02-content-and-4k-pipeline.md](./02-content-and-4k-pipeline.md)** *(Priority: P0 — Core Growth)*  
   Upgrade resolution pipeline (true 4K / 2K / Phone QHD), grow catalog from 23 → 100+ wallpapers across balanced categories, and plan Cloudflare R2 asset offloading.
3. **[03-features-and-ux.md](./03-features-and-ux.md)** *(Priority: P1 — Modern UX Without Bloat)*  
   Multi-device aspect-ratio cropper, Phone Home-Screen icon preview toggle, Curated Mood Collections, PWA `manifest.webmanifest`, and Recently Viewed strip.
4. **[04-performance-and-cleanup.md](./04-performance-and-cleanup.md)** *(Priority: P2 — Speed & Maintainability)*  
   Prune unused CSS (`collection-rail` / `rail-pill`), add automated HTML/link audit npm script, optimize thumbnail budgets, and add AVIF support if beneficial.

---

## Antigravity (Gemini) tasks

A separate list for the Antigravity agent lives in **[ANTIGRAVITY.md](./ANTIGRAVITY.md)** (run `/next-task` in Antigravity). Claude does not work on that list.
