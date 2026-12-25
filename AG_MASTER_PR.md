# PrettyScreens Final Golden Release — Przewodnik 1-Klikowego Wdrożenia (`ag-prettyscreens-master`)

> **Branch:** `ag-prettyscreens-master` (Final Golden Release · Fale 1–9 + 3-Subagent Final Blitz Audit + 3 000 Blueprintów + 12M Kalendarz + Cloudflare Deploy Kit + IndexNow) · **Baza:** `origin/main` (zawiera Drip-Feed #18 `a3a8bfa`)  
> **Status bramki CI:** `astro check` **0 błędów, 0 ostrzeżeń** (279 plików) · `npm test` **295/295 PASS** (w tym CWV & Sitemap Sharding budgets) · `astro build` **2 088 stron** (**107/107 poradników SEO**, **13 zahartowanych narzędzi** w `ToolsSwitcher`, sharded `sitemap-0.xml` + `sitemap-1.xml` + `sitemap-images.xml` 794 aktywnych tapet) · `npm run audit` **0 błędów** (**0 martwych linków**, **0 indexable orphans**, **0/575** zerwanych referencji JSON-LD `#collection`, **107/107 poradników** z `>=2` narzędziami, `>=2` kategoriami i `>=2` linkami przychodzącymi, 0 opisów >160 zn., 0 błędów JSON-LD/bezpieczeństwa, 0 prywatnych ścieżek; Global CSS `37.0 KB ≤ 38 KB`, Wallpaper CSS `24.1 KB ≤ 25 KB`, max JS `43.5 KB ≤ 48 KB`, max HTML `263.4 KB ≤ 275 KB`).

---

## 1. Co zawiera Final Golden Release PR (11 w pełni zintegrowanych modułów)

| Moduł / Gałąź | Kluczowe funkcje w `ag-prettyscreens-master` |
| :--- | :--- |
| **1. Triple Monitor `48:9` & Guardraile SEO** (`ag-triple-monitor-seo`) | Poprawka `/license/` (`155` zn. ≤ 160) + twarde reguły SEO w `scripts/audit-dist.mjs`; pełne wsparcie `48:9` (`5760×1080`, `7680×1440`, `11520×2160`) w Splitterze, Makerze, Screen Size Finderze, `/search/`, hubie `/devices/triple-monitor/`, 2 poradnikach `48:9` i `docs/INBOX_VALIDATION_REPORT.md`. |
| **2. Live Mockups, AMOLED %, LED HEX & `/packs/`** (`ag-mockup-preview-and-packs`) | **Live Interactive Mockup Preview** (*Original / iPhone Lock+Icons z widgetami / Desktop macOS & Windows 11 / Dual 32:9 / Triple 48:9*); **AMOLED True Black % Score** (zmierzone 457 tapet → 88 ≥20%, 58 True AMOLED ≥45%, 37 Ultra Saver ≥70% w `src/data/amoled-scores.json`); **Desk LED / HEX Filter** (CIELAB ΔE w galeriach i `/search/?hex=`); **Complete Setup Packs (`/packs/`)** (6 aktywnych zestawów + palety HEX, flagi w `src/site.config.mjs`); generator pinów 2:3 (`npm run pins:generate`). |
| **3. Custom Multi-Monitor Studio & Bezel Cropper** (`ag-custom-cropper-tool`) | Klienckie `/tools/multi-monitor-cropper/` (100% Canvas, 0 uploadów, 7 presetów, kreator 1–4 ekranów, kalkulator bezela `mm → px`, nakładki UI, eksport PNG/WebP/ZIP/Span, parametry `?slug=` i `?w=&h=`) + 2 poradniki o mieszanych monitorach (Win 11 & macOS) + testy `custom-cropper-math.test.mjs`. |
| **4. Desk RGB Matcher + Ambient Room Lighting Simulator & Pinterest Bulk CSV** (`ag-custom-cropper-tool` Fale 2 & 7) | Klienckie `/tools/desk-rgb-theme-matcher/` (WCAG 2.1 AA/AAA, Govee RGB, Philips Hue CIE `xy`, WLED `/json/state`, Razer Chroma/OpenRGB, CSS `:root`, VS Code JSON, **Ambient Room Lighting Simulator**, dwukierunkowy mostek `?slug=` z Multi-Monitor Studio) + **Pinterest Bulk CSV Exporter** (`npm run pinterest:csv`, 794 aktywne tapety + 47 par + 34 kolekcje = 875 pinów RFC 4180 w 3 formatach) + testy `export-pinterest-csv.test.mjs`. |
| **5. Monitor PPI Finder & Day/Night OLED Pair Builder** (`ag-custom-cropper-tool`) | Klienckie `/tools/monitor-resolution-finder/` (kalkulator PPI, pixel pitch, dystans Retina 1-arcmin, skalowanie Windows DPI / macOS Retina, porównywarka PPI dwóch monitorów, deep-link `?w=&h=` do Multi-Monitor Studio, interaktywna kurtyna **Day/Night OLED Pair Builder** + instrukcje auto-przełączania Win 11/macOS/iOS/Android) + **3 sprzętowe poradniki SEO** + testy `monitor-ppi-math.test.mjs`. |
| **6. Print & Poster DPI Checker & R2 Capacity Audit** (`ag-custom-cropper-tool` Fala 8) | Nowe klienckie `/tools/print-dpi-checker/` (kalkulator 300/150 DPI dla A4/A3/A2/A1, 8×10″–24×36″ i panoram 12×36″, porównanie Borderless Cover vs White Mat Fit, podgląd ramy na żywo, `WebApplication` JSON-LD `#app` + pełny graf `seo-mesh.ts`, **13 narzędzi** w `ToolsSwitcher.astro` i menu mobilnym) + **R2 Asset Budget Auditor** (`npm run audit:r2`, `scripts/wallpaper-factory/asset_budget_audit.mjs`, **`AG_R2_CAPACITY_AUDIT.md`**: 794 aktywne + 393 wycofane = `2.66 GB / 10.00 GB` Free Tier) + testy `print-dpi-math.test.mjs` & `r2-asset-budget-audit.test.mjs`. |
| **7. IndexNow, Sharded Sitemaps, CWV Budgets & Edge Cache** (`ag-custom-cropper-tool` Fala 9) | Automatyczny **IndexNow Submitter** (`scripts/submit-indexnow.mjs`, `npm run indexnow`, obsługa `--dry-run`, `--all`, `--since-days`, `--urls`, batching + testy `submit-indexnow.test.mjs`), **Sharded Sitemaps** (`entryLimit: 1000` w `astro.config.mjs` gotowe na 5 000+ tapet), twarde testy budżetów **Core Web Vitals** (`tests/cwv-budget.test.mjs`: Global CSS ≤38 KB, JS ≤48 KB, HTML ≤275 KB, 0 fontów zewnętrznych) oraz zoptymalizowane `public/_headers` z `CDN-Cache-Control` na statycznych mediach (`/*.webp`, `/*.avif`, `/og/*`, ikony). |
| **8. Hardening Wszystkich 13 Narzędzi (Security · WCAG AA · Canvas)** (`ag-custom-cropper-tool` Fale 6, 8 & Final Blitz) | Współdzielony zero-dependency moduł `src/lib/tool-hardening.ts` (3.0 KB raw / 1.5 KB gzip): ścisła biała lista rastrów (blokada SVG/XSS i bomb >25 MB / >80 MP / >16 384 px we wszystkich 12 skryptach uploadu włącznie z `vision-board.ts`), pełne `escapeHtml` i 4-argumentowa sanityzacja parametrów URL (`print-dpi-checker.ts`), zero wycieków `URL.revokeObjectURL`, WCAG 2.4.7 AA `:focus-visible` w `Maker.astro`, kontrast Light Mode i brak poziomego overflow na 360px, sterowanie klawiaturą na Canvas, `createRafScheduler` + `yieldToMain` + `releaseCanvas`, raport `AG_TOOLS_HARDENING_AUDIT.md` + rozszerzone testy regresji `tool-hardening.test.mjs`. |
| **9. 3 000 Blueprintów, 150 Setup Packs, 12M Kalendarz & 107 Poradników (0-Orphan)** (`ag-demand-research` Fale 1–7) | **3 000 unikalnych blueprintów** (`bestseller_blueprints.json`), **150 Multi-Device Setup Packs** w `pack_catalog_ready.json` (**570 masterów, 1 830 plików ZIP, 300 Pinów Pinterest, wartość katalogu `$990`**), **12-miesięczny kalendarz Drip-Feed** (`editorial_calendar_12m.json`, `generate-editorial-calendar.mjs`, **`AG_12M_DROP_CALENDAR.md`**: 250/mies., 48 tygodni, zmapowane wszystkie **107/107** poradników SEO), automatyczny **audyt 0-orphan** w `scripts/audit-dist.mjs`, spójny graf JSON-LD `@id` (`0/575` zerwanych `#collection` na `phone/`, `matching/`, `4k/`, `devices/` oraz `#app` na `vision-board-2027` i `create`), bundler `npm run factory:packs`, **`AG_LAUNCH_MONETIZATION_KIT.md`** + testy `pack-bundler.test.mjs` & `editorial-calendar.test.mjs`. |
| **10. Fabryka Tapet 4K/5K/8K & Cloudflare R2 Sync** (`ag-wallpaper-factory`) | Taksonomia **1 050 konceptów** (`wallpaper_taxonomy.json`), `qa_check.mjs`, `stitch_panorama.mjs`, upscaler `upscale_and_package.mjs` (Real-ESRGAN + Sharp fallback), importer `prepare_drip_batch.mjs`, bezależnościowy sync **Cloudflare R2 S3** (`r2_sync.mjs` z ochroną przed path traversal, `.env.example`, `CLOUDFLARE_R2_MIGRATION.md`), 12 kalibracyjnych pilotów WebP w `ag-pilot-wallpapers/` (nieopublikowane) + skróty `npm run factory:*`. |
| **11. Cloudflare Workers Deploy & Verification Kit** (`ag-prettyscreens-master`) | Zero-dependency skrypt post-deploy `scripts/verify-cloudflare-deploy.mjs` (`npm run verify:deploy` — 37 asercji: 15 tras HTML, canonical/meta/JSON-LD, 8 nagłówków bezpieczeństwa, 5 endpointów crawl/SEO, ekstrakcja `srcset` z szerokościami i immutable WebP/AVIF/`/_astro/*`, twarde 404, read-only guardraile Workera `/api/hit`), testy na mocku HTTP (`test/verify-cloudflare-deploy.test.mjs`), utwardzone `public/_headers` (`Origin-Agent-Cluster: ?1`, `CDN-Cache-Control`, `/*.webp`, `/*.avif`, `/premium/*`, `/pinterest-*.xml`) i podręcznik **`AG_CLOUDFLARE_DEPLOY.md`**. |

*Bezpieczeństwo i higiena repo (zweryfikowane przez 3 równoległych subagentów audytowych): **0 sekretów/kluczy/prywatnych ścieżek lokalnych** w całym repo (wyczyszczono historyczne ścieżki Windows z `docs/PREMIUM.md`, `ROADMAP.md` i `tasks/ANTIGRAVITY.md`), `inbox-tapety/` i `ag-pilot-wallpapers/` nie zostały opublikowane, przełączniki `SITE.premiumEnabled`, `SITE.supportUrl` i `SITE.packsStoreUrl` czekają na Twoje linki sklepu.*

---

## 2. Wdrożenie 1-klikowe na produkcję (`main` → Cloudflare Workers)

### Opcja A — 1 klik na GitHubie (zalecana)
1. Sprawdź krótko, czy na `origin/main` nie wpadł nowy Drip-Feed: `git fetch origin && git log --oneline origin/ag-prettyscreens-master..origin/main`.
2. Otwórz PR **`ag-prettyscreens-master` → `main`**: https://github.com/bezsnu1/prettyscreens/pull/new/ag-prettyscreens-master i kliknij **Merge pull request** — Cloudflare Workers automatycznie zbuduje i wdroży produkcję w ~2 min.
3. Natychmiast po deployu zweryfikuj produkcję jedną komendą:
   ```bash
   npm run verify:deploy -- --url https://prettyscreens.com
   ```

### Opcja B — Lokalny merge CLI
```bash
git fetch origin
git checkout main && git pull --ff-only origin main
git merge --no-ff origin/ag-prettyscreens-master -m "Merge PrettyScreens Final Golden Release (Waves 1-9, 3000 blueprints, 150 packs, 107 guides, 13 hardened tools, IndexNow, CWV budgets, CF deploy kit)"
npm run check && npm run build && npm test && npm run audit
git push origin main
npm run verify:deploy -- --url https://prettyscreens.com
```

**Szybka checklista live (2 min po deployu):**
`/tools/print-dpi-checker/` (A3/A2/24×36″ + White Mat Fit) · `/tools/desk-rgb-theme-matcher/` (Ambient Room Lighting Simulator + mostek `?slug=`) · `/tools/monitor-resolution-finder/` (PPI + suwak Day/Night + `?w=&h=`) · `/tools/multi-monitor-cropper/` · `/tools/triple-monitor-splitter/` · `/devices/triple-monitor/` · `/packs/` · `/guides/` (107 poradników) · `/license/` · `sitemap-index.xml` (sharded `sitemap-0.xml` + `sitemap-1.xml`) · Live Mockups + AMOLED % na `/wallpaper/amoled-moonlit-black-desert-dunes/`.

---

## 3. Pierwszy tydzień po wdrożeniu (Szybkie uruchomienie przychodów i ruchu)

| Krok | Komenda / Plik | Efekt |
| :--- | :--- | :--- |
| **1. Post-deploy smoke test** | `npm run verify:deploy -- --url https://prettyscreens.com` | Potwierdzenie 200 OK na 15 trasach, HSTS/CSP/`Origin-Agent-Cluster`, immutable WebP/AVIF (`CDN-Cache-Control`) i guardraili D1 `/api/hit` (`AG_CLOUDFLARE_DEPLOY.md`). |
| **2. Natychmiastowa indeksacja IndexNow** | Dodaj `INDEXNOW_KEY` do lokalnego `.env` + umieść plik weryfikacyjny `public/<KEY>.txt` → `npm run indexnow -- --dry-run` → `npm run indexnow -- --since-days 7` | Błyskawiczne zgłoszenie nowych narzędzi, poradników i dropów do Bing/Yandex/Seznam/Naver zaraz po deployu. |
| **3. Cloudflare R2 & budżet** | `cp .env.example .env` (tylko lokalnie!) → `npm run factory:r2 -- check --target live` + `npm run audit:r2` | Darmowe 10 GB R2 (`2.66 GB` zużyte dziś) i `$0` egressu (`CLOUDFLARE_R2_MIGRATION.md`, `AG_R2_CAPACITY_AUDIT.md`). |
| **4. Bundler 150 paczek** | `npm run factory:packs -- --emit-dir ../staging-packs` (poza repo!) | Gotowe foldery ZIP dla 150 Setup Packs (570 masterów, 1 830 plików ZIP, opisy Lemon Squeezy / Ko-fi, 300 Pinów Pinterest — `AG_LAUNCH_MONETIZATION_KIT.md`). |
| **5. Monetyzacja** | `src/site.config.mjs` (`supportUrl`, `packsStoreUrl`, `premiumEnabled: true`) + `buyUrl` w `src/lib/setup-packs.ts` | Start sprzedaży pakietów `$4–$9` + upselle `$15/$29/$49` bez reklam display (`0 KB` JS sklepu). |
| **6. Pinterest Bulk CSV & Piny** | `npm run pinterest:csv -- --format=pinterest --schedule-start=2027-01-01 --pins-per-day=6` + `npm run pins:generate -- --limit 40 --remote --out ./pinterest-batch-1` | 875 gotowych wierszy CSV do masowego planowania + 40 pionowych pinów `1000×1500` px. |
| **7. Kalendarz 12M (Drip #19+)** | `AG_12M_DROP_CALENDAR.md` → `npm run factory:upscale` → `factory:qa` → `factory:drip` → `npm run process` → `npm run compute:amoled` → `factory:r2 -- push --target live --update-manifest` → `npm run indexnow -- --since-days 1` | 48-tygodniowy plan 250 tapet/mies. (pierwsze 4+ panoramy `7680×1440` odblokują `/resolution/5760x1080/` i `/resolution/7680x1440/`). |
| **8. Google Search Console** | Odśwież `sitemap-index.xml` i poproś o indeksację `/tools/print-dpi-checker/`, `/tools/monitor-resolution-finder/`, `/tools/desk-rgb-theme-matcher/`, `/tools/multi-monitor-cropper/`, `/packs/`, `/devices/triple-monitor/` | Szybsze wejście 13 narzędzi i 107 poradników long-tail (0 orphans) do SERP. |

**Dokumentacja w repo:** `AG_12M_DROP_CALENDAR.md` · `AG_R2_CAPACITY_AUDIT.md` · `AG_CLOUDFLARE_DEPLOY.md` · `AG_LAUNCH_MONETIZATION_KIT.md` · `AG_TOOLS_HARDENING_AUDIT.md` · `AG_DEMAND_INTELLIGENCE.md` · `AG_CROPPER_SUMMARY.md` · `AG_STRATEGY_SUMMARY.md` · `AG_GROWTH_ROADMAP.md` · `WALLPAPER_FACTORY_SPEC.md` · `CLOUDFLARE_R2_MIGRATION.md` · `docs/INBOX_VALIDATION_REPORT.md`.
