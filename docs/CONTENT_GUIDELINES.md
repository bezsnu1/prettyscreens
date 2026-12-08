# Content & Wallpaper Catalog Guidelines

This guide defines quality, licensing, and SEO standards for growing the PrettyScreens wallpaper catalog (`bezsnu1/prettyscreens`).

## 1. Licensing & Safety (Mandatory)
- Only publish images that are:
  1. Original creations by the site owner,
  2. Generated with AI under commercial-safe terms, or
  3. Explicitly licensed for commercial use (e.g., CC0 / public domain).
- Never copy or scrape images from other wallpaper sites, stock agencies, or copyrighted media.
- Never delete existing wallpapers or rename existing slugs in `src/content/wallpapers/`.

## 2. Resolution & Framing Standards
- **Desktop (16:9 / ultrawide)**: minimum `3840×2160` (4K) preferred; never below `1920×1080`.
- **Phone (9:16 / 9:19.5)**: minimum `1440×2560` (QHD) preferred; never below `1080×1920`.
- Avoid visible AI artifacts, text gibberish, watermarks, or compressed JPEG banding.
- Always process new images through `scripts/lib.mjs` (`npm run auto` or `npm run process`) so thumbnails, WebP previews, download tiers, dimensions, and dominant colors are generated automatically.

## 3. High-Intent Long-Tail Niches to Target
Focus on specific, lower-competition search queries rather than generic terms:
- **Dark & OLED Mobile**: e.g., dark minimalist AMOLED forest, matte black geometric waves, deep navy lunar gradient.
- **Calm Minimalist Desktop**: e.g., soft pastel horizon gradients, misty Nordic mountains, clean Bauhaus shapes, low-contrast studio lighting.
- **Atmospheric Nature**: e.g., twilight alpine lakes, foggy pine valleys, golden hour desert dunes, bioluminescent night skies.
- **Abstract & 3D**: e.g., frosted glass spheres, iridescent liquid silk, brushed titanium curves, subtle topographic lines.

## 4. Metadata & SEO Checklist
- **Title**: 30–60 characters, Title Case, natural English, no word `"wallpaper"`.
- **Description**: 120–160 characters, describes visible subject + mood + desktop/phone suitability, no keyword stuffing.
- **Story (`story`)**: 60–120 words, natural English editorial paragraph explaining what is visible, the mood, ideal desktop/phone setup, and suggested UI accent or widget colors.
- **Category**: single lowercase word; reuse existing categories (`minimal`, `nature`, `dark`, `abstract`, `space`, `architecture`) whenever possible.
- **Tags**: 5–8 lowercase English tags, 1–3 words each.
- **Validation**: `npm run build` (which runs `scripts/check-content.mjs`) must pass with zero errors before committing.
