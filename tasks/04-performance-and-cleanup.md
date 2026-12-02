# 04 — Performance, Security & Maintenance (P2)

## Audit Findings
- `dist/_astro/Base.*.css` is `31.2 KB` raw (~6 KB brotli). It still contains unused `.collection-rail` / `.rail-pill` classes left over from an earlier homepage iteration.
- `scripts/check-content.mjs` validates wallpaper JSONs, but there is no automated post-build HTML/link/accessibility check wired into `package.json`.
- `public/_headers` has solid security headers, and `CSP` can be audited again once AdSense + custom domain + R2 are active.

---

## Actionable Tasks

- [x] **Prune unused CSS rules in `src/styles/global.css`**
  - Remove legacy `.collection-rail`, `.rail-pill`, `.rail-pill-ghost` rules and verify no other orphaned selectors remain.
- [x] **Add automated post-build audit script (`scripts/audit-dist.mjs`)**
  - Add `npm run audit` to `package.json` to automatically verify on `dist/`:
    - Zero broken internal links
    - Zero `<img>` missing `alt`, `width`, or `height`
    - Presence of `dist/_headers`, `dist/sitemap-index.xml`, `dist/rss.xml`, `dist/search-index.json`
    - CSS/JS bundle size budget check
- [x] **Responsive `<picture>` / `srcset` for thumbnails & previews** (done 2026-12-02 in ROADMAP 10.6/9.6: card srcset/sizes, AVIF hero variants)
  - Evaluate generating a smaller `360px` mobile thumbnail alongside `600px` `thumb.webp` in `scripts/lib.mjs` (especially helpful for 2-column mobile masonry on 4G connections).
- [ ] **Re-verify CSP with live AdSense & R2**
  - Once `ADSENSE_CLIENT` and `PUBLIC_IMAGE_BASE` (R2) are configured, test in Chrome DevTools Console to confirm zero CSP violations and tighten `img-src` / `script-src` accordingly.
- [x] **Run Lighthouse CI check on desktop & mobile** (done 2026-12-02 in ROADMAP 9.9: .github/workflows/lighthouse.yml)
  - Target 95–100 across Performance, Accessibility, Best Practices, and SEO on homepage, category page, and wallpaper detail page.
