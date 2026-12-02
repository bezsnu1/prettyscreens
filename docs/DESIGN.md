# Design rules — "quiet gallery"

The wallpapers are the design. Everything else should feel calm, editorial and get out of the way.

- **Palette:** near-black / off-white neutrals only (tokens at the end of `src/styles/global.css`, "Design reset 2026-12"). The primary action is the only filled control (`var(--brand)` = text colour). No orange, no gradients on buttons, no glows.
- **Type:** Inter (UI, self-hosted via `@fontsource-variable/inter`) and Instrument Serif for big `h1` headings. No monospace for normal labels — only for real code and keyboard keys.
- **Shape:** radius 6px for controls, 10–12px for images. No pill-shaped button rows.
- **Cards:** image only. Badges, title and actions appear on hover/focus (always visible save button on touch).
- **Controls:** at most ~5 visible controls in any toolbar. Prefer quiet text tabs (`.text-tabs`) and text links (`.text-links`) over rows of chips. Advanced tools go into a `<details>` ("Customize").
- **No gimmicks:** no streak counters, progress bars, emoji in UI, "NEW" stickers on everything, roulette buttons, install banners, tutorial modals.
- **Motion:** subtle opacity transitions only; respect `prefers-reduced-motion`.
- **Check every visual change** at 390px and 1440px, dark and light theme.