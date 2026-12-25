# PrettyScreens Golden Release — Przewodnik 1-Klikowego Wdrożenia (`ag-prettyscreens-master`)

> **Branch:** `ag-prettyscreens-master` (Final Golden Release · Fala 4) · **Baza:** `origin/main` (zawiera Drip-Feed #18 `a3a8bfa`)  
> **Status bramki CI:** `astro check` **0 błędów, 0 ostrzeżeń** (260 plików) · `npm test` **247/247 PASS** · `astro build` **2 087 stron** (**107/107 poradników SEO**, **12 narzędzi** w `ToolsSwitcher`) · `npm run audit` **0 błędów** (**0 martwych linków**, **0 indexable orphans**, **107/107 poradników** z `>=2` narzędziami, `>=2` kategoriami i `>=2` linkami przychodzącymi, 0 opisów >160 zn., 0 błędów JSON-LD/bezpieczeństwa; Global CSS `37.0 KB ≤ 38 KB`, Wallpaper CSS `24.1 KB ≤ 25 KB`).

---

## 1. Co zawiera Final Golden Release PR (7 w pełni zintegrowanych modułów)

| Moduł / Gałąź | Kluczowe funkcje w `ag-prettyscreens-master` |
| :--- | :--- |
| **1. Triple Monitor `48:9` & Guardraile SEO** (`ag-triple-monitor-seo`) | Poprawka `/license/` (`155` zn. ≤ 160) + twarde reguły SEO w `scripts/audit-dist.mjs`; pełne wsparcie `48:9` (`5760×1080`, `7680×1440`, `11520×2160`) w Splitterze, Makerze, Screen Size Finderze, `/search/`, hubie `/devices/triple-monitor/`, 2 poradnikach `48:9` i `docs/INBOX_VALIDATION_REPORT.md`. |
| **2. Live Mockups, AMOLED %, LED HEX & `/packs/`** (`ag-mockup-preview-and-packs`) | **Live Interactive Mockup Preview** (*Original / iPhone Lock+Icons z widgetami / Desktop macOS & Windows 11 / Dual 32:9 / Triple 48:9*); **AMOLED True Black % Score** (zmierzone 457 tapet → 88 ≥20%, 58 True AMOLED ≥45%, 37 Ultra Saver ≥70% w `src/data/amoled-scores.json`); **Desk LED / HEX Filter** (CIELAB ΔE w galeriach i `/search/?hex=`); **Complete Setup Packs (`/packs/`)** (6 aktywnych zestawów + palety HEX, flagi w `src/site.config.mjs`); generator pinów 2:3 (`npm run pins:generate`). |
| **3. Custom Multi-Monitor Studio & Bezel Cropper** (`ag-custom-cropper-tool`) | Klienckie `/tools/multi-monitor-cropper/` (100% Canvas, 0 uploadów, 7 presetów, kreator 1–4 ekranów, kalkulator bezela `mm → px`, nakładki UI, eksport PNG/WebP/ZIP/Span, obsługa parametrów `?slug=` i `?w=&h=`) + 2 poradniki o mieszanych monitorach (Win 11 & macOS) + 9 testów `custom-cropper-math.test.mjs`. |
| **4. Desk RGB LED & OS Theme Matcher** (`ag-custom-cropper-tool`) | Klienckie `/tools/desk-rgb-theme-matcher/` (WCAG 2.1 AA/AAA dla Windows 11/macOS Accent, 1-klikowe kody Govee RGB, Philips Hue CIE `xy`, WLED `/json/state`, Razer Chroma/OpenRGB, CSS `:root`, VS Code JSON, ranking dopasowanych tapet na telefon, dwukierunkowy mostek `?slug=` z Multi-Monitor Studio) + 10 testów `desk-rgb-math.test.mjs`. |
| **5. Monitor PPI Finder & Day/Night OLED Pair Builder** (`ag-custom-cropper-tool`) | Klienckie `/tools/monitor-resolution-finder/` (kalkulator PPI, pixel pitch, dystans Retina 1-arcmin, translator skalowania Windows DPI / macOS Retina, porównywarka PPI dwóch monitorów, deep-link `?w=&h=` do Multi-Monitor Studio, interaktywna kurtyna **Day/Night OLED Pair Builder** + instrukcje auto-przełączania Win 11/macOS/iOS/Android), **12 narzędzi** w `ToolsSwitcher.astro` i menu mobilnym + **3 sprzętowe poradniki SEO** (27" 1440p vs 4K, OLED monitor burn-in, dual monitors different resolutions) + testy `monitor-ppi-math.test.mjs`. |
| **6. 1 000 Blueprintów, 52 Setup Packi, 107 Poradników & Audyt 0-Orphan** (`ag-demand-research` Fala 1–4) | **1 000 unikalnych blueprintów** (`schema_version: 3.0.0`, 300 phone / 250 4K / 180 21:9 / 180 32:9 / 90 48:9) i **52 Setup Packi** (12 flagowych 5-formatowych + 40 komercyjnych 3–4-formatowych) w `bestseller_blueprints.json`, **+6 nowych poradników Fali 4** (łącznie **107/107 poradników SEO** z unikalną kolejnością `order` / `llmsOrder`), automatyczny **audyt grafu linków 0-orphan** w `scripts/audit-dist.mjs` (0 indexable orphans na 2 087 stronach) oraz pełny graf linków i JSON-LD `@id` (`src/lib/seo-mesh.ts` spinający wszystkie 12 narzędzi, huby, `/packs/` i poradniki). |
| **7. Fabryka Tapet 4K/5K/8K & Cloudflare R2 Sync** (`ag-wallpaper-factory`) | Taksonomia **1 050 konceptów** (`wallpaper_taxonomy.json`), `qa_check.mjs`, `stitch_panorama.mjs`, upscaler `upscale_and_package.mjs` (Real-ESRGAN + Sharp fallback), importer `prepare_drip_batch.mjs`, bezależnościowy sync **Cloudflare R2 S3** (`r2_sync.mjs`, `.env.example`, `CLOUDFLARE_R2_MIGRATION.md`), 12 kalibracyjnych pilotów WebP w `ag-pilot-wallpapers/` (nieopublikowane) + skróty `npm run factory:*`. |

*Bezpieczeństwo: 0 sekretów/kluczy/ścieżek lokalnych w repo, `inbox-tapety/` i `ag-pilot-wallpapers/` nie zostały opublikowane, `SITE.premiumEnabled` i `SITE.packsStoreUrl` czekają na Twoje linki sklepu.*

---

## 2. Wdrożenie 1-klikowe na produkcję (`main` → Cloudflare Workers)

### Opcja A — 1 klik na GitHubie (zalecana)
1. Sprawdź krótko, czy na `origin/main` nie wpadł nowy Drip-Feed: `git fetch origin && git log --oneline origin/ag-prettyscreens-master..origin/main`.
2. Otwórz PR **`ag-prettyscreens-master` → `main`**: https://github.com/bezsnu1/prettyscreens/pull/new/ag-prettyscreens-master i kliknij **Merge pull request** — Cloudflare Workers automatycznie zbuduje i wdroży produkcję w ~2 min.

### Opcja B — Lokalny merge CLI
```bash
git fetch origin
git checkout main && git pull --ff-only origin main
git merge --no-ff origin/ag-prettyscreens-master -m "Merge PrettyScreens Golden Release (107 guides, 0 orphans, 12 tools, 48:9, mockups, 1000 blueprints, factory)"
npm run verify
git push origin main
```

**Szybka checklista live (2 min po deployu):**
`/tools/monitor-resolution-finder/` (kalkulator PPI + suwak Day/Night + przycisk `?w=&h=` do Croppera) · `/tools/desk-rgb-theme-matcher/` ↔ `/tools/multi-monitor-cropper/` (`?slug=`) · `/tools/triple-monitor-splitter/` · `/devices/triple-monitor/` · `/packs/` · `/guides/` (107 poradników) · `/license/` · Live Mockups + AMOLED % na `/wallpaper/amoled-moonlit-black-desert-dunes/` · filtr `Filters → Desk LED` na `/` i `/search/?hex=00e5ff`.

---

## 3. Pierwszy tydzień po wdrożeniu (Szybkie uruchomienie przychodów i ruchu)

| Krok | Komenda / Plik | Efekt |
| :--- | :--- | :--- |
| **1. Cloudflare R2** | `cp .env.example .env` (tylko lokalnie!) → `npm run factory:r2 -- check --target live` | Darmowe 10 GB R2 i `$0` egressu (`CLOUDFLARE_R2_MIGRATION.md`). |
| **2. Monetyzacja** | `src/site.config.mjs` (`supportUrl`, `packsStoreUrl`, `premiumEnabled: true`) + `buyUrl` w `src/lib/setup-packs.ts` | Start sprzedaży pakietów `$9–$29` na `/packs/` bez reklam display (`0 KB` JS sklepu). |
| **3. Piny Pinterest 2:3** | `npm run pins:generate -- --limit 40 --remote --out ./pinterest-batch-1` | 40 pionowych pinów `1000×1500` px z mockupem, paletą HEX i odznaką OLED. |
| **4. Fala 1 Fabryki (Drip #19)** | `npm run factory:upscale` → `factory:qa` → `factory:drip` → `npm run process` → `npm run compute:amoled` → `factory:r2 -- push --target live --update-manifest` | Pierwsze 4+ natywne panoramy `7680×1440` odblokują indeksację `/resolution/5760x1080/` i `/resolution/7680x1440/`. |
| **5. Google Search Console** | Odśwież `sitemap-index.xml` i poproś o indeksację `/tools/monitor-resolution-finder/`, `/tools/desk-rgb-theme-matcher/`, `/tools/multi-monitor-cropper/`, `/packs/`, `/devices/triple-monitor/` oraz najnowszych poradników Fali 4 | Szybsze wejście 3 nowych narzędzi i 107 poradników long-tail (0 orphans) do SERP. |

**Dokumentacja w repo:** `AG_DEMAND_INTELLIGENCE.md` · `AG_CROPPER_SUMMARY.md` · `AG_STRATEGY_SUMMARY.md` · `AG_GROWTH_ROADMAP.md` · `WALLPAPER_FACTORY_SPEC.md` · `CLOUDFLARE_R2_MIGRATION.md` · `docs/INBOX_VALIDATION_REPORT.md`.
