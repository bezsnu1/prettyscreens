# PrettyScreens Golden Release — Przewodnik 1-Klikowego Wdrożenia (`ag-prettyscreens-master`)

> **Branch:** `ag-prettyscreens-master` (Final Golden Release · Fale 1–6) · **Baza:** `origin/main` (zawiera Drip-Feed #18 `a3a8bfa`)  
> **Status bramki CI:** `astro check` **0 błędów, 0 ostrzeżeń** (264 pliki) · `npm test` **261/261 PASS** · `astro build` **2 087 stron** (**107/107 poradników SEO**, **12 zahartowanych narzędzi** w `ToolsSwitcher`) · `npm run audit` **0 błędów** (**0 martwych linków**, **0 indexable orphans**, **107/107 poradników** z `>=2` narzędziami, `>=2` kategoriami i `>=2` linkami przychodzącymi, 0 opisów >160 zn., 0 błędów JSON-LD/bezpieczeństwa; Global CSS `37.0 KB ≤ 38 KB`, Wallpaper CSS `24.1 KB ≤ 25 KB`).

---

## 1. Co zawiera Final Golden Release PR (8 w pełni zintegrowanych modułów)

| Moduł / Gałąź | Kluczowe funkcje w `ag-prettyscreens-master` |
| :--- | :--- |
| **1. Triple Monitor `48:9` & Guardraile SEO** (`ag-triple-monitor-seo`) | Poprawka `/license/` (`155` zn. ≤ 160) + twarde reguły SEO w `scripts/audit-dist.mjs`; pełne wsparcie `48:9` (`5760×1080`, `7680×1440`, `11520×2160`) w Splitterze, Makerze, Screen Size Finderze, `/search/`, hubie `/devices/triple-monitor/`, 2 poradnikach `48:9` i `docs/INBOX_VALIDATION_REPORT.md`. |
| **2. Live Mockups, AMOLED %, LED HEX & `/packs/`** (`ag-mockup-preview-and-packs`) | **Live Interactive Mockup Preview** (*Original / iPhone Lock+Icons z widgetami / Desktop macOS & Windows 11 / Dual 32:9 / Triple 48:9*); **AMOLED True Black % Score** (zmierzone 457 tapet → 88 ≥20%, 58 True AMOLED ≥45%, 37 Ultra Saver ≥70% w `src/data/amoled-scores.json`); **Desk LED / HEX Filter** (CIELAB ΔE w galeriach i `/search/?hex=`); **Complete Setup Packs (`/packs/`)** (6 aktywnych zestawów + palety HEX, flagi w `src/site.config.mjs`); generator pinów 2:3 (`npm run pins:generate`). |
| **3. Custom Multi-Monitor Studio & Bezel Cropper** (`ag-custom-cropper-tool`) | Klienckie `/tools/multi-monitor-cropper/` (100% Canvas, 0 uploadów, 7 presetów, kreator 1–4 ekranów, kalkulator bezela `mm → px`, nakładki UI, eksport PNG/WebP/ZIP/Span, parametry `?slug=` i `?w=&h=`) + 2 poradniki o mieszanych monitorach (Win 11 & macOS) + testy `custom-cropper-math.test.mjs`. |
| **4. Desk RGB LED & OS Theme Matcher** (`ag-custom-cropper-tool`) | Klienckie `/tools/desk-rgb-theme-matcher/` (WCAG 2.1 AA/AAA dla Windows 11/macOS Accent, 1-klikowe kody Govee RGB, Philips Hue CIE `xy`, WLED `/json/state`, Razer Chroma/OpenRGB, CSS `:root`, VS Code JSON, ranking dopasowanych tapet na telefon, dwukierunkowy mostek `?slug=` z Multi-Monitor Studio) + testy `desk-rgb-math.test.mjs`. |
| **5. Monitor PPI Finder & Day/Night OLED Pair Builder** (`ag-custom-cropper-tool`) | Klienckie `/tools/monitor-resolution-finder/` (kalkulator PPI, pixel pitch, dystans Retina 1-arcmin, translator skalowania Windows DPI / macOS Retina, porównywarka PPI dwóch monitorów, deep-link `?w=&h=` do Multi-Monitor Studio, interaktywna kurtyna **Day/Night OLED Pair Builder** + instrukcje auto-przełączania Win 11/macOS/iOS/Android), **12 narzędzi** w `ToolsSwitcher.astro` i menu mobilnym + **3 sprzętowe poradniki SEO** + testy `monitor-ppi-math.test.mjs`. |
| **6. Hardening Wszystkich 12 Narzędzi (Security · WCAG AA · Canvas)** (`ag-custom-cropper-tool` Fala 6) | Współdzielony zero-dependency moduł `src/lib/tool-hardening.ts` (3.0 KB raw / 1.5 KB gzip): ścisła biała lista rastrów (blokada SVG/XSS i bomb >25 MB / >80 MP / >16 384 px), pełne `escapeHtml` i sanityzacja `?slug=`/`?w=`/`?h=`/`?bg=`/`?preset=`, zero wycieków `URL.revokeObjectURL` (`createObjectUrlManager` + `pagehide`), kontrast Light Mode WCAG AA, sterowanie klawiaturą na Canvas, `createRafScheduler` + `yieldToMain` + `releaseCanvas`, raport `AG_TOOLS_HARDENING_AUDIT.md` + 9 testów `test/tool-hardening.test.mjs`. |
| **7. 1 000 Blueprintów, 107 Poradników, 0-Orphan & Bundler 52 Setup Packs** (`ag-demand-research` Fale 1–5) | **1 000 unikalnych blueprintów** (`bestseller_blueprints.json`), **107/107 poradników SEO** + automatyczny **audyt 0-orphan** w `scripts/audit-dist.mjs`, graf JSON-LD `@id` (`src/lib/seo-mesh.ts`), **Automated Setup Pack Bundler** (`scripts/wallpaper-factory/generate-pack-bundles.mjs`), gotowy katalog sprzedażowy **52 Setup Packs** (`pack_catalog_ready.json`: 200 masterów, 642 pliki ZIP, 104 Piny Pinterest, opisy Lemon Squeezy & Ko-fi, wartość detaliczna `$348`), **`AG_LAUNCH_MONETIZATION_KIT.md`** + testy `test/pack-bundler.test.mjs`. |
| **8. Fabryka Tapet 4K/5K/8K & Cloudflare R2 Sync** (`ag-wallpaper-factory`) | Taksonomia **1 050 konceptów** (`wallpaper_taxonomy.json`), `qa_check.mjs`, `stitch_panorama.mjs`, upscaler `upscale_and_package.mjs` (Real-ESRGAN + Sharp fallback), importer `prepare_drip_batch.mjs`, bezależnościowy sync **Cloudflare R2 S3** (`r2_sync.mjs`, `.env.example`, `CLOUDFLARE_R2_MIGRATION.md`), 12 kalibracyjnych pilotów WebP w `ag-pilot-wallpapers/` (nieopublikowane) + skróty `npm run factory:*`. |

*Bezpieczeństwo: 0 sekretów/kluczy/ścieżek lokalnych w repo, `inbox-tapety/` i `ag-pilot-wallpapers/` nie zostały opublikowane, przełączniki `SITE.premiumEnabled`, `SITE.supportUrl` i `SITE.packsStoreUrl` czekają na Twoje linki sklepu.*

---

## 2. Wdrożenie 1-klikowe na produkcję (`main` → Cloudflare Workers)

### Opcja A — 1 klik na GitHubie (zalecana)
1. Sprawdź krótko, czy na `origin/main` nie wpadł nowy Drip-Feed: `git fetch origin && git log --oneline origin/ag-prettyscreens-master..origin/main`.
2. Otwórz PR **`ag-prettyscreens-master` → `main`**: https://github.com/bezsnu1/prettyscreens/pull/new/ag-prettyscreens-master i kliknij **Merge pull request** — Cloudflare Workers automatycznie zbuduje i wdroży produkcję w ~2 min.

### Opcja B — Lokalny merge CLI
```bash
git fetch origin
git checkout main && git pull --ff-only origin main
git merge --no-ff origin/ag-prettyscreens-master -m "Merge PrettyScreens Golden Release (107 guides, 0 orphans, 12 hardened tools, 52-pack bundler, 48:9, mockups, factory)"
npm run verify
git push origin main
```

**Szybka checklista live (2 min po deployu):**
`/tools/monitor-resolution-finder/` (PPI + suwak Day/Night + `?w=&h=` do Croppera) · `/tools/desk-rgb-theme-matcher/` ↔ `/tools/multi-monitor-cropper/` (`?slug=`, Light Mode + strzałki na Canvas) · `/tools/triple-monitor-splitter/` · `/devices/triple-monitor/` · `/packs/` · `/guides/` (107 poradników) · `/license/` · Live Mockups + AMOLED % na `/wallpaper/amoled-moonlit-black-desert-dunes/` · filtr `Filters → Desk LED` na `/` i `/search/?hex=00e5ff`.

---

## 3. Pierwszy tydzień po wdrożeniu (Szybkie uruchomienie przychodów i ruchu)

| Krok | Komenda / Plik | Efekt |
| :--- | :--- | :--- |
| **1. Cloudflare R2** | `cp .env.example .env` (tylko lokalnie!) → `npm run factory:r2 -- check --target live` | Darmowe 10 GB R2 i `$0` egressu (`CLOUDFLARE_R2_MIGRATION.md`). |
| **2. Bundler 52 paczek** | `node scripts/wallpaper-factory/generate-pack-bundles.mjs --emit-dir ../staging-packs` (poza repo!) | Gotowe foldery ZIP z `LICENSE-PERSONAL.txt`, `README-SETUP.txt`, `DESK-SYNC-HEX.txt`, opisami Lemon Squeezy / Ko-fi i 104 Pinami Pinterest (`AG_LAUNCH_MONETIZATION_KIT.md`). |
| **3. Monetyzacja** | `src/site.config.mjs` (`supportUrl`, `packsStoreUrl`, `premiumEnabled: true`) + `buyUrl` w `src/lib/setup-packs.ts` | Start sprzedaży pakietów `$4–$9` + upselle `$15/$29/$49` bez reklam display (`0 KB` JS sklepu). |
| **4. Piny Pinterest 2:3** | `npm run pins:generate -- --limit 40 --remote --out ./pinterest-batch-1` | 40 pionowych pinów `1000×1500` px z mockupem, paletą HEX i odznaką OLED. |
| **5. Fala 1 Fabryki (Drip #19)** | `npm run factory:upscale` → `factory:qa` → `factory:drip` → `npm run process` → `npm run compute:amoled` → `factory:r2 -- push --target live --update-manifest` | Pierwsze 4+ natywne panoramy `7680×1440` odblokują indeksację `/resolution/5760x1080/` i `/resolution/7680x1440/`. |
| **6. Google Search Console** | Odśwież `sitemap-index.xml` i poproś o indeksację `/tools/monitor-resolution-finder/`, `/tools/desk-rgb-theme-matcher/`, `/tools/multi-monitor-cropper/`, `/packs/`, `/devices/triple-monitor/` oraz nowych poradników | Szybsze wejście 3 nowych narzędzi i 107 poradników long-tail (0 orphans) do SERP. |

**Dokumentacja w repo:** `AG_LAUNCH_MONETIZATION_KIT.md` · `AG_TOOLS_HARDENING_AUDIT.md` · `AG_DEMAND_INTELLIGENCE.md` · `AG_CROPPER_SUMMARY.md` · `AG_STRATEGY_SUMMARY.md` · `AG_GROWTH_ROADMAP.md` · `WALLPAPER_FACTORY_SPEC.md` · `CLOUDFLARE_R2_MIGRATION.md` · `docs/INBOX_VALIDATION_REPORT.md`.
