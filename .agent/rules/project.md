---
trigger: always_on
---
# Wallpaper site – project rules

## Stack
- Astro static site, deployed by Cloudflare Workers (`wrangler.jsonc`) on every push to `main`.
- Each wallpaper = `src/content/wallpapers/<slug>.json` + images in `public/wallpapers/<slug>/`.
- Images are generated ONLY by `scripts/lib.mjs` (`npm run process`, `npm run auto`). Never hand-edit width/height/downloads/color fields.
- Site settings: `src/site.config.mjs`. Styles: `src/styles/global.css`.

## Language & SEO
- All public site content (titles, descriptions, tags, categories, slugs, page copy) is in natural **English**. I may talk to you in Polish – answer me in Polish, but write the site in English.
- Titles 30-60 chars, Title Case, no word "wallpaper". Descriptions 120-160 chars, describe what is visible + mood + use (desktop/phone). No keyword stuffing.
- Categories: one lowercase word or short phrase; reuse existing ones whenever possible.
- Tags: 5-8, lowercase English, 1-3 words each.
- Target long-tail queries (e.g. "dark minimalist forest wallpaper 4k"), not generic ones.

## Safety
- Only publish images the owner created, generated with AI, or that are licensed for commercial use (e.g. CC0). If unsure about an image's source, ask.
- Never delete existing wallpapers or change existing slugs (breaks URLs and SEO) without asking.
- Never commit `.env` or any API key.

## Before every commit
- `npm run build` must pass (it also runs `scripts/check-content.mjs`).
- Commit messages in English, short and descriptive. Push to `main` only after a successful build.
