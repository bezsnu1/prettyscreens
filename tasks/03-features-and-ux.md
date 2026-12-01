# 03 — Modern Features & UX Without Bloat (P1)

## Goal
Keep the site fast, visual, and genuinely useful on both desktop and mobile—richer than sterile minimalism, with zero unnecessary bloat.

---

## Actionable Tasks

- [x] **Multi-Device Aspect Ratio Selector in Screen Cropper (`src/pages/wallpaper/[slug].astro`)**
  - Extend the existing `Crop for my screen` tool with a compact preset dropdown:
    - *My Screen (auto-detected)*
    - *Desktop 16:9 (`3840×2160` / `2560×1440`)*
    - *Ultrawide 21:9 (`3440×1440`)*
    - *iPhone / Modern Phone (`1290×2796`)*
    - *Tablet / iPad (`2048×2732`)*
  - Lets desktop users crop a wallpaper for their phone (or vice versa) directly in the browser.
- [x] **Phone Preview: Lock Screen vs Home Screen Icons Toggle**
  - Inside Phone mockup mode on `wallpaper/[slug].astro`, add a small toggle to switch between **Lock Screen (clock + Dynamic Island)** and **Home Screen (translucent app icon grid + dock)** so users can test icon readability before downloading.
- [x] **Curated Mood & Aesthetic Collections (`/collections/`)**
  - Create editorial collection pages (e.g., *AMOLED Pitch Black*, *Calm & Minimal*, *Nordic Twilight*, *Warm Golden Hour*, *Sci-Fi & Cosmos*) that group wallpapers by vibe across categories—great for repeat visits and long-tail SEO.
- [x] **PWA Install Support (`public/manifest.webmanifest`)**
  - Add a lightweight Web App Manifest + app icons so mobile users can add Wallpaper Haven to their home screen as a clean standalone gallery app (pairs naturally with the Mobile Bottom Tab Bar).
- [x] **Recently Viewed Strip (Private `localStorage`)**
  - Track the last 6 visited wallpapers in `localStorage` and display a compact *"Recently viewed"* strip on `/saved/` or `/search/` so returning visitors never lose a wallpaper they liked.
- [x] **Toast Notifications for Quick Actions**
  - Add a tiny, non-intrusive toast pill (bottom-center on desktop, above tab bar on mobile) when saving/unsaving a wallpaper, copying a `#hex` color, or sharing a link.
