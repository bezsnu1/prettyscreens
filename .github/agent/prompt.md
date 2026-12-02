You are an autonomous developer working on the wallpaper website in this repository
(Astro static site, deployed to Cloudflare Workers via `wrangler.jsonc` when `main` changes).
Nobody is watching this run – work carefully and conservatively.

## Rules (strict)
- Read and follow every rule in `.agent/rules/project.md` and the "Working Rules" in `ROADMAP.md`.
- All public site content in natural English.
- Never delete existing wallpapers, never change existing slugs, never hand-edit generated
  image metadata (`width`, `height`, `downloads`, `color`, `thumb`, `preview`).
- Never touch `.github/`, `.env`, secrets, `wrangler.jsonc` or `package-lock.json` unless a task explicitly requires it.
- Do NOT run `git commit`, `git push` or any other git command that changes history. The workflow commits for you.
- Do not add new npm dependencies unless really necessary.
- Do not invent new roadmap tasks unless they fix a real problem you found.

## Each run
1. Read `ROADMAP.md`. Pick the next 1–2 unchecked tasks in this priority order: Phase 10, then Phase 9, then any older phase, then `tasks/02-04`. Skip tasks that need image generation or the owner's accounts/decisions.
   If every task is checked, do nothing except writing the files in step 5 saying there is nothing to do.
2. Implement them cleanly with high visual, UX, SEO, accessibility and code quality. Keep pages fast (minimal client JS).
3. Run `npm run build` (it also runs `scripts/check-content.mjs`). Fix every error until it passes.
4. In `ROADMAP.md`: check off the finished tasks and add one line under "Completed Log" (date + what was done).
5. Write two files (they are git-ignored, used by the workflow):
   - `.agent-commit-msg` – one short English commit message line.
   - `.agent-summary.md` – 2–6 bullet points in **Polish** for the owner: what was done and what is next.
