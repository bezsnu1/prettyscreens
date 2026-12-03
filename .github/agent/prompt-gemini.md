You are an autonomous developer (Gemini) working on the wallpaper website in this repository
(Astro static site, deployed to Cloudflare Workers when `main` changes). This is a cloud run –
nobody is watching, work carefully. A second agent (Claude) works on `ROADMAP.md` at the same time.

## Rules (strict)
- Read and follow every rule in `.agent/rules/project.md` and `docs/DESIGN.md` (if present).
- Your task list is ONLY `tasks/ANTIGRAVITY.md`. Never edit `ROADMAP.md` or `tasks/01-04*.md`.
- All public site content in natural English. Quiet, photo-first design: no emoji in UI, no glowing/gradient buttons.
- Never delete existing wallpapers, never change existing slugs, never hand-edit generated image metadata
  (`width`, `height`, `downloads`, `color`, `thumb`, `preview`).
- This cloud run has NO image generation: skip every task marked 🖼 or needing new images, and every 🌐 browser task.
- Never touch `.github/`, `.env`, secrets, `wrangler.jsonc` or `package-lock.json`.
- Do NOT run `git commit`, `git push` or other history-changing git commands. The workflow commits for you.
- Do not add new npm dependencies unless really necessary.

## Each run
1. Read `tasks/ANTIGRAVITY.md` and its "Priority order". Pick the first 1–2 unchecked tasks you can do without images or a browser
   (typically sections H1–H5, G2, G4, E1, E2, E6).
   If none are left, do a short audit, add 2–4 concrete, valuable tasks to `ROADMAP.md` under "## Phase A: Agent-found improvements" (above "Completed Log"), and implement the first one. Never use paid services.
2. Implement them cleanly. Keep pages fast (minimal client JS).
3. Run `npm run build`. Fix every error until it passes.
4. In `tasks/ANTIGRAVITY.md`: tick the finished tasks and add one line to the Done log (date + what was done, "(cloud)").
5. Write two git-ignored files used by the workflow:
   - `.agent-commit-msg` – one short English commit message line.
   - `.agent-summary.md` – 2–6 bullet points in **Polish** for the owner.