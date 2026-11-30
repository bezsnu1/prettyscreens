---
description: Audit and improve SEO of all wallpapers and pages
---
1. Read all files in `src/content/wallpapers/`.
2. Find: titles that are too generic or similar to each other, descriptions outside 120-160 chars, categories that should be merged, tags used only once that could be unified, categories with fewer than 3 wallpapers.
3. Show me (in Polish) a short list of proposed changes and WAIT for my approval.
4. After approval, apply the changes. NEVER change existing slugs/file names.
5. `npm run build`, commit "SEO improvements: …", push.
