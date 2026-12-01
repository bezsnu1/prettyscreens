# 01 — SEO & AdSense Readiness (P0)

## Audit Findings
- **109 / 130 tag pages (84%) contain only 1 wallpaper.** Search engines view 1-item tag pages as thin content, which dilutes crawl budget and can cause AdSense rejections ("Low value content").
- **`src/site.config.mjs` still uses `contactEmail: 'contact@example.com'`** and the default `workers.dev` subdomain.
- **No `ads.txt` file** yet in `public/` (needed once AdSense publisher ID is issued).

---

## Actionable Tasks

- [ ] **Prevent indexing of thin tag pages (`src/pages/tag/[tag].astro` & `src/layouts/Base.astro`)**
  - Add an optional `noindex?: boolean` prop to `Base.astro` that emits `<meta name="robots" content="noindex, follow" />`.
  - Pass `noindex={items.length < 3}` on `/tag/[tag]/` pages and exclude thin tags from sitemap (`astro.config.mjs` sitemap `filter`) until they reach at least 3 wallpapers.
- [ ] **Consolidate tag vocabulary across `src/content/wallpapers/*.json`**
  - Standardize recurring long-tail tags (`amoled`, `dark`, `minimal`, `nature`, `space`, `architecture`, `4k`, `phone`, `desktop`, `forest`, `mountains`, `ocean`, `neon`, `abstract`, `oled`) so every primary tag hub has 4–10+ wallpapers instead of one-off synonyms.
- [ ] **Update `src/site.config.mjs` with real brand contact & domain**
  - Replace `contact@example.com` with a real monitored email address.
  - Switch `SITE.url` to the custom production domain when ready.
- [ ] **Add `public/ads.txt` template / setup**
  - Prepare `public/ads.txt` for Google AdSense publisher verification once approved.
- [ ] **Register in Google Search Console & Bing Webmaster Tools**
  - Submit `/sitemap-index.xml` and `/rss.xml`, verify canonical URLs, and monitor Core Web Vitals field data.
- [ ] **Extend `scripts/check-content.mjs` with SEO guardrails**
  - Warn when `contactEmail` contains `example.com`.
  - Report singleton tag count on every build so tag sprawl stays visible.
