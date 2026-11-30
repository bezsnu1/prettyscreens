---
description: Write SEO intro texts for category pages
---
1. List categories and their wallpaper counts.
2. For each category without an intro in `src/content/categories/<category>.md`, write a 80-150 word English intro (what the style is, who it suits, desktop/phone tips). Natural tone, no keyword stuffing.
3. If `src/content/categories/` support does not exist yet, add it: a `categories` collection in `src/content.config.ts` and render the intro under the H1 in `src/pages/category/[category].astro`.
4. `npm run build`, commit, push. Report in Polish.
