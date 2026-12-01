---
description: Take the next task from tasks/ANTIGRAVITY.md, do it, build, push
---
1. Run `git pull origin main` (Claude also pushes to main, always start from the latest code).
2. Open `tasks/ANTIGRAVITY.md`, read the "Rules for every run" section, and take the first unchecked task (or two small ones). Skip tasks marked "needs owner".
3. Do the task. Tasks marked 🖼 use image generation + the `/add-wallpapers` workflow. Tasks marked 🌐 or touching UI must be checked in the browser at 1440px and 390px, dark and light theme.
4. Run `npm run build`. If it fails, fix it before going on.
5. Tick the task `[x]` in `tasks/ANTIGRAVITY.md` and add one line to its "Done log".
6. Commit with a short English message and push to `main`.
7. Tell me in Polish what you did and which task is next.
