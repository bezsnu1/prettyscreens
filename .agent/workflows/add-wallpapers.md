---
description: Process new images from inbox/ and publish them on the site
---
1. List image files in `inbox/`. If there are none, tell me and stop.
2. If `.env` contains `GEMINI_API_KEY`: run `npm run auto` and go to step 5.
3. Otherwise, for each image:
   a. Look at the image. Decide an English title, description, category (reuse existing ones from `src/content/wallpapers/*.json` when they fit) and 5-8 tags, following the project rules.
   b. Pick a slug (lowercase, hyphens, max 6 words).
   c. Run `node scripts/process-image.mjs inbox/<file> <slug>`.
   d. Edit the created `src/content/wallpapers/<slug>.json` and replace every "TODO" with your texts. Do not touch other fields.
   e. Delete the source file from `inbox/`.
4. Review all new JSON files together: no duplicate titles, consistent categories.
5. Run `npm run build`. If it fails, fix the problem and run again.
6. Commit: "Add N wallpapers: <titles>" and `git push`.
7. Report back in Polish: what was added (titles + URLs) and any warnings.
