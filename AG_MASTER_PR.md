# PrettyScreens Ultimate Golden Release — Przewodnik 1-Klikowego Wdrożenia (`ag-prettyscreens-master`)

> **Branch:** `ag-prettyscreens-master` (Ultimate Golden Release · Fale 1–7 + Cloudflare Deploy Kit) · **Baza:** `origin/main` (zawiera Drip-Feed #18 `a3a8bfa`)  
> **Status bramki CI:** `astro check` **0 błędów, 0 ostrzeżeń** (268 plików) · `npm test` **276/276 PASS** · `astro build` **2 087 stron** (**107/107 poradników SEO**, **12 zahartowanych narzędzi** w `ToolsSwitcher`) · `npm run audit` **0 błędów** (**0 martwych linków**, **0 indexable orphans**, **107/107 poradników** z `>=2` narzędziami, `>=2` kategoriami i `>=2` linkami przychodzącymi, 0 opisów >160 zn., 0 błędów JSON-LD/bezpieczeństwa; Global CSS `37.0 KB ≤ 38 KB`, Wallpaper CSS `24.1 KB ≤ 25 KB`).

---

## 1. Co zawiera Ultimate Golden Release PR (9 w pełni zintegrowanych modułów)

| Moduł / Gałąź | Kluczowe funkcje w `ag-prettyscreens-master` |
| :--- | :--- |
| **1. Triple Monitor `48:9` & Guardraile SEO** (`ag-triple-monitor-seo`) | Poprawka `/license/` (`155` zn. ≤ 160) + twarde reguły SEO w `scripts/audit-dist.mjs`; pełne wsparcie `48:9` (`5760×1080`, `7680×1440`, `11520×2160`) w Splitterze, Makerze, Screen Size Finderze, `/search/`, hubie `/devices/triple-monitor/`, 2 poradnikach `48:9` i `docs/INBOX_VALIDATION_REPORT.md`. |
| **2. Live Mockups, AMOLED %, LED HEX & `/packs/`** (`ag-mockup-preview-and-packs`) | **Live Interactive Mockup Preview** (*Original / iPhone Lock+Icons z widgetami / Desktop macOS & Windows 11 / Dual 32:9 / Triple 48:9*); **AMOLED True Black % Score** (zmierzone 457 tapet → 88 ≥20%, 58 True AMOLED ≥45%, 37 Ultra Saver ≥70% w `src/data/amoled-scores.json`); **Desk LED / HEX Filter** (CIELAB ΔE w galeriach i `/search/?hex=`); **Complete Setup Packs (`/packs/`)** (6 aktywnych zestawów + palety HEX, flagi w `src/site.config.mjs`); generator pinów 2:3 (`npm run pins:generate`). |
| **3. Custom Multi-Monitor Studio & Bezel Cropper** (`ag-custom-cropper-tool`) | Klienckie `/tools/multi-monitor-cropper/` (100% Canvas, 0 uploadów, 7 presetów, kreator 1–4 ekranów, kalkulator bezela `mm → px`, nakładki UI, eksport PNG/WebP/ZIP/Span, parametry `?slug=` i `?w=&h=`) + 2 poradniki o mieszanych monitorach (Win 11 & macOS) + testy `custom-cropper-math.test.mjs`. |
| **4. Desk RGB Matcher + Ambient Room Lighting Simulator & Pinterest Bulk CSV** (`ag-custom-cropper-tool` Fale 2 & 7) | Klienckie `/tools/desk-rgb-theme-matcher/` (WCAG 2.1 AA/AAA, Govee RGB, Philips Hue CIE `xy`, WLED `/json/state`, Razer Chroma/OpenRGB, CSS `:root`, VS Code JSON, **Ambient Room Lighting Simulator** dla ściany i biurka, dwukierunkowy mostek `?slug=` z Multi-Monitor Studio) + **Pinterest Bulk CSV Exporter** (`npm run pinterest:csv`, eksportuje wszystkie 794 aktywne tapety + 47 par + 34 kolekcje = 875 pinów RFC 4180 w 3 formatach) + testy `export-pinterest-csv.test.mjs`. |
| **5. Monitor PPI Finder & Day/Night OLED Pair Builder** (`ag-custom-cropper-tool`) | Klienckie `/tools/monitor-resolution-finder/` (kalkulator PPI, pixel pitch, dystans Retina 1-arcmin, translator skalowania Windows DPI / macOS Retina, porównywarka PPI dwóch monitorów, deep-link `?w=&h=` do Multi-Monitor Studio, interaktywna kurtyna **Day/Night OLED Pair Builder** + instrukcje auto-przełączania Win 11/macOS/iOS/Android), **12 narzędzi** w `ToolsSwitcher.astro` i menu mobilnym + **3 sprzętowe poradniki SEO** + testy `monitor-ppi-math.test.mjs`. |
| **6. Hardening Wszystkich 12 Narzędzi (Security · WCAG AA · Canvas)** (`ag-custom-cropper-tool` Fala 6) | Współdzielony zero-dependency moduł `src/lib/tool-hardening.ts` (3.0 KB raw / 1.5 KB gzip): ścisła biała lista rastrów (blokada SVG/XSS i bomb >25 MB / >80 MP / >16 384 px), pełne `escapeHtml` i sanityzacja parametrów URL, zero wycieków `URL.revokeObjectURL`, kontrast Light Mode WCAG AA, sterowanie klawiaturą na Canvas, `createRafScheduler` + `yieldToMain` + `releaseCanvas`, raport `AG_TOOLS_HARDENING_AUDIT.md` + testy `tool-hardening.test.mjs`. |
| **7. 2 000 Blueprintów, 100 Setup Packs v2.0.0, 107 Poradników & 0-Orphan** (`ag-demand-research` Fale 1–6) | **2 000 unikalnych blueprintów** (`bestseller_blueprints.json`), **100 Multi-Device Setup Packs** w `pack_catalog_ready.json` v2.0.0 (**380 masterów, 1 220 plików ZIP, 200 Pinów Pinterest, wartość katalogu `$660`**), **107/107 poradników SEO** + automatyczny **audyt 0-orphan** w `scripts/audit-dist.mjs`, graf JSON-LD `@id` (`src/lib/seo-mesh.ts`), bundler `npm run factory:packs`, **`AG_LAUNCH_MONETIZATION_KIT.md`** + testy `pack-bundler.test.mjs`. |
| **8. Fabryka Tapet 4K/5K/8K & Cloudflare R2 Sync** (`ag-wallpaper-factory`) | Taksonomia **1 050 konceptów** (`wallpaper_taxonomy.json`), `qa_check.mjs`, `stitch_panorama.mjs`, upscaler `upscale_and_package.mjs` (Real-ESRGAN + Sharp fallback), importer `prepare_drip_batch.mjs`, bezależnościowy sync **Cloudflare R2 S3** (`r2_sync.mjs`, `.env.example`, `CLOUDFLARE_R2_MIGRATION.md`), 12 kalibracyjnych pilotów WebP w `ag-pilot-wallpapers/` (nieopublikowane) + skróty `npm run factory:*`. |
| **9. Cloudflare Workers Deploy & Verification Kit** (`ag-prettyscreens-master`) | Zero-dependency skrypt post-deploy `scripts/verify-cloudflare-deploy.mjs` (`npm run verify:deploy` — 35+ asercji: 14 tras HTML + canonical/meta/JSON-LD, 8 nagłówków bezpieczeństwa, 5 endpointów crawl/SEO, immutable WebP/AVIF/`/_astro/*`, twarde 404, read-only guardraile Workera `/api/hit`), testy na mocku HTTP (`test/verify-cloudflare-deploy.test.mjs`), utwardzone `public/_headers` (`Origin-Agent-Cluster: ?1`, `/*.webp`, `/*.avif`, `/premium/*`, `/pinterest-*.xml`) i podręcznik **`AG_CLOUDFLARE_DEPLOY.md`**. |

*Bezpieczeństwo: 0 sekretów/kluczy/ścieżek lokalnych w repo, `inbox-tapety/` i `ag-pilot-wallpapers/` nie zostały opublikowane, przełączniki `SITE.premiumEnabled`, `SITE.supportUrl` i `SITE.packsStoreUrl` czekają na Twoje linki sklepu.*

---

## 2. Wdrożenie 1-klikowe na produkcję (`main` → Cloudflare Workers)

### Opcja A — 1 klik na GitHubie (zalecana)
1. Sprawdź krótko, czy na `origin/main` nie wpadł nowy Drip-Feed: `git fetch origin && git log --oneline origin/ag-prettyscreens-master..origin/main`.
2. Otwórz PR **`ag-prettyscreens-master` → `main`**: https://github.com/bezsnu1/prettyscreens/pull/new/ag-prettyscreens-master i kliknij **Merge pull request** — Cloudflare Workers automatycznie zbuduje i wdroży produkcję w ~2 min.
3. Natychmiast po deployu zweryfikuj live jedną komendą:
   ```bash
   npm run verify:deploy -- --url https://prettyscreens.com
   ```

### Opcja B — Lokalny merge CLI
```bash
git fetch origin
git checkout main && git pull --ff-only origin main
git merge --no-ff origin/ag-prettyscreens-master -m "Merge PrettyScreens Ultimate Golden Release (2000 blueprints, 100 packs, 107 guides, 0 orphans, 12 hardened tools, CF deploy kit)"
npm run verify
git push origin main
npm run verify:deploy -- --url https://prettyscreens.com
```

**Szybka checklista live (2 min po deployu):**
`/tools/desk-rgb-theme-matcher/` (Ambient Room Lighting Simulator + mostek `?slug=`) · `/tools/monitor-resolution-finder/` (PPI + suwak Day/Night + `?w=&h=`) · `/tools/multi-monitor-cropper/` (Light Mode + strzałki na Canvas) · `/tools/triple-monitor-splitter/` · `/devices/triple-monitor/` · `/packs/` · `/guides/` (107 poradników) · `/license/` · Live Mockups + AMOLED % na `/wallpaper/amoled-moonlit-black-desert-dunes/`.

---

## 3. Pierwszy tydzień po wdrożeniu (Szybkie uruchomienie przychodów i ruchu)

| Krok | Komenda / Plik | Efekt |
| :--- | :--- | :--- |
| **1. Post-deploy smoke test** | `npm run verify:deploy -- --url https://prettyscreens.com` | Potwierdzenie 200 OK, HSTS/CSP/`Origin-Agent-Cluster`, immutable WebP/AVIF i guardraili D1 `/api/hit` (`AG_CLOUDFLARE_DEPLOY.md`). |
| **2. Cloudflare R2** | `cp .env.example .env` (tylko lokalnie!) → `npm run factory:r2 -- check --target live` | Darmowe 10 GB R2 i `$0` egressu (`CLOUDFLARE_R2_MIGRATION.md`). |
| **3. Bundler 100 paczek** | `npm run factory:packs -- --emit-dir ../staging-packs` (poza repo!) | Gotowe foldery ZIP dla 100 Setup Packs (380 masterów, 1 220 plików ZIP, opisy Lemon Squeezy / Ko-fi, 200 Pinów Pinterest — `AG_LAUNCH_MONETIZATION_KIT.md`). |
| **4. Monetyzacja** | `src/site.config.mjs` (`supportUrl`, `packsStoreUrl`, `premiumEnabled: true`) + `buyUrl` w `src/lib/setup-packs.ts` | Start sprzedaży pakietów `$4–$9` + upselle `$15/$29/$49` bez reklam display (`0 KB` JS sklepu). |
| **5. Pinterest Bulk CSV & Piny** | `npm run pinterest:csv -- --format=pinterest --schedule-start=2027-01-01 --pins-per-day=6` + `npm run pins:generate -- --limit 40 --remote --out ./pinterest-batch-1` | 875 gotowych wierszy CSV do masowego planowania + 40 pionowych pinów `1000×1500` px. |
| **6. Fala 1 Fabryki (Drip #19)** | `npm run factory:upscale` → `factory:qa` → `factory:drip` → `npm run process` → `npm run compute:amoled` → `factory:r2 -- push --target live --update-manifest` | Pierwsze 4+ natywne panoramy `7680×1440` odblokują indeksację `/resolution/5760x1080/` i `/resolution/7680x1440/`. |
| **7. Google Search Console** | Odśwież `sitemap-index.xml` i poproś o indeksację nowych narzędzi (`/tools/monitor-resolution-finder/`, `/tools/desk-rgb-theme-matcher/`, `/tools/multi-monitor-cropper/`), `/packs/`, `/devices/triple-monitor/` i poradników | Szybsze wejście 12 narzędzi i 107 poradników long-tail (0 orphans) do SERP. |

**Dokumentacja w repo:** `AG_CLOUDFLARE_DEPLOY.md` · `AG_LAUNCH_MONETIZATION_KIT.md` · `AG_TOOLS_HARDENING_AUDIT.md` · `AG_DEMAND_INTELLIGENCE.md` · `AG_CROPPER_SUMMARY.md` · `AG_STRATEGY_SUMMARY.md` · `AG_GROWTH_ROADMAP.md` · `WALLPAPER_FACTORY_SPEC.md` · `CLOUDFLARE_R2_MIGRATION.md` · `docs/INBOX_VALIDATION_REPORT.md`.
