# 02 — Content Growth & True 4K Pipeline (P0)

## Audit Findings
- **Catalog size:** 23 wallpapers (`nature: 5`, `minimal: 5`, `dark: 4`, `abstract: 4`, `space: 3`, `architecture: 2`; `16` desktop / `7` phone).
- **Resolution gap:** **20 of 23 wallpapers (87%) are `<HD` (`1408×768` or `768×1408`)** because `gemini-3.1-flash-image` outputs ~1K images. Only 2 wallpapers qualify for `4K` and 1 for `2K`.
- **Storage trajectory:** `public/wallpapers/` is `5.37 MB` for 23 items. Scaling to 100+ true 4K wallpapers will reach ~250–400 MB, which will slow down git clones and approach Cloudflare Workers static asset limits.

---

## Actionable Tasks

- [x] **Add an upscaling workflow before `scripts/lib.mjs`** — done 2026-12-02: `npm run upscale` (`scripts/upscale-lowres.mjs`, Real-ESRGAN x4plus → processImage, same slugs); all 240 wallpapers now have a long side ≥ 2560 px and `check-content` warns about any new low-res one.
  - Integrate a clean 2x/4x upscaler (e.g., local Real-ESRGAN / Upscayl CLI or cloud upscaler) into `scripts/` so AI-generated `1408×768` / `768×1408` images are cleanly upscaled to `3840×2160` (desktop 4K) and `1440×2796` (phone QHD / iPhone) before `processImage()` runs.
  - Re-process existing 20 AI wallpapers (keeping exact same slugs!) so all 23 wallpapers offer full `4K / 2K QHD / Full HD` or `Phone QHD / iPhone / Phone FHD` download tiers and badges.
- [x] **Grow catalog to 60–100+ high-intent wallpapers** — done: 240 wallpapers (2026-12-02).
  - Prioritize underrepresented categories first: `architecture` (currently 2), `space` (currently 3), and vertical `phone` wallpapers (currently 7 vs 16 desktop).
  - Target high-search-intent long-tail niches:
    - *AMOLED / OLED pitch-black phone wallpapers*
    - *Dark minimalist desktop setups*
    - *Ultrawide moody nature (Nordic, Japan, Alps, deserts)*
    - *Warm architectural concrete / terracotta minimalism*
    - *Deep space & astronomy*
- [ ] **Migrate wallpaper binaries to Cloudflare R2 at ~60–80 wallpapers**
  - Create an R2 bucket with custom domain (e.g., `img.yourdomain.com`) and CORS enabled for canvas cropping.
  - Set `PUBLIC_IMAGE_BASE=https://img.yourdomain.com` and add a simple `scripts/upload-r2.mjs` helper so git stays lightweight.
