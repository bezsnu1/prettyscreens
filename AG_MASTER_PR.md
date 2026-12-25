# PrettyScreens Master Release — Przewodnik Merge'a i Uruchomienia (`ag-prettyscreens-master`)

> **Branch:** `ag-prettyscreens-master` · **Baza:** `origin/main` (zawiera Drip-Feed #18 `a3a8bfa`)  
> **Status bramki CI:** `astro check` **0 błędów** (252 pliki) · `npm test` **228/228 PASS** · `astro build` **2 071 stron** (93 poradniki SEO) · `npm run audit` **0 błędów** (0 martwych linków, 0 opisów >160 zn., 0 błędów JSON-LD/bezpieczeństwa; Global CSS `37.0 KB ≤ 38 KB`, Wallpaper CSS `24.1 KB ≤ 25 KB`).

---

## 1. Co scala ten PR (5 zintegrowanych filarów)

| Filar / Źródło | Kluczowe wdrożenia w `ag-prettyscreens-master` |
| :--- | :--- |
| **1. Triple Monitor `48:9` & Guardraile SEO** (`ag-triple-monitor-seo`) | Poprawka `/license/` (`155` zn. ≤ 160) + twarde reguły SEO w `scripts/audit-dist.mjs`; pełne wsparcie `48:9` (`5760×1080`, `7680×1440`, `11520×2160`) w Splitterze, Makerze, Screen Size Finderze, `/search/`, hubie `/devices/triple-monitor/`, 2 poradnikach `48:9` i `docs/INBOX_VALIDATION_REPORT.md`. |
| **2. Funkcje „WOW” & Monetyzacja UI** (`ag-mockup-preview-and-packs`) | **Live Interactive Mockup Preview** (*Original / iPhone Lock+Icons z widgetami / Desktop macOS & Windows 11 / Dual 32:9 / Triple 48:9*); **AMOLED True Black % Score** (zmierzone 457 tapet → 88 ≥20%, 58 True AMOLED ≥45%, 37 Ultra Saver ≥70% w `src/data/amoled-scores.json`); **Desk LED / HEX Match Filter** (CIELAB ΔE w galeriach i `/search/?hex=`); **Complete Setup Packs (`/packs/`)** (6 aktywnych zestawów 3-ekranowych + palety HEX, sterowane `src/site.config.mjs`); generator pinów 2:3 (`npm run pins:generate`). |
| **3. Custom Multi-Monitor Studio & Bezel Cropper** (`ag-custom-cropper-tool`) | Klienckie narzędzie `/tools/multi-monitor-cropper/` (100% HTML5 Canvas, 0 uploadów, 7 presetów w tym mieszany *Dual 1440p + Vertical 1080p*, *iPhone + Desktop*, *Triple 48:9*, kreator 1–4 ekranów, kalkulator bezela `mm → px`, nakładki UI, eksport PNG/WebP/ZIP/Span) + 2 poradniki o mieszanych monitorach (Win 11 & macOS) + 9 testów `custom-cropper-math.test.mjs`. |
| **4. 500 Blueprintów, 5 Poradników SEO & Graf JSON-LD** (`ag-demand-research`) | **500 unikalnych blueprintów** w `bestseller_blueprints.json` (w tym **32 Setup Packi**: 12 flagowych 5-formatowych + 20 komercyjnych 3–4-formatowych), **5 nowych poradników SEO** (AMOLED battery, Dual vs Triple, Minimalist Desk, iOS 26 Liquid Glass, True 4K vs AI Slop — łącznie **93 poradniki**) oraz zunifikowany graf powiązań i JSON-LD `@id` (`src/lib/seo-mesh.ts`) spinający wszystkie narzędzia, huby, `/packs/` i poradniki. |
| **5. Fabryka Tapet 4K/5K/8K & Cloudflare R2 Sync** (`ag-wallpaper-factory`) | Taksonomia **1 050 konceptów** (`wallpaper_taxonomy.json`), `qa_check.mjs`, `stitch_panorama.mjs`, upscaler `upscale_and_package.mjs` (Real-ESRGAN + Sharp fallback), importer `prepare_drip_batch.mjs`, bezależnościowy sync **Cloudflare R2 S3** (`r2_sync.mjs`, `.env.example`, `CLOUDFLARE_R2_MIGRATION.md`), 12 kalibracyjnych pilotów WebP w `ag-pilot-wallpapers/` (nieopublikowane na stronę) + skróty `npm run factory:*`. |

*Bezpieczeństwo: zero sekretów/kluczy w repo, `inbox-tapety/` i `ag-pilot-wallpapers/` nie zostały opublikowane, `SITE.premiumEnabled` i `SITE.packsStoreUrl` czekają gotowe na podpięcie sklepu.*

---

## 2. Jak bezpiecznie zmergować do `main` (3 minuty)

1. **Sprawdź, czy na `origin/main` nie pojawił się nowszy commit (np. Drip-Feed #19):**
   ```bash
   git fetch origin
   git log --oneline origin/ag-prettyscreens-master..origin/main
   ```
   *(Jeśli coś się pojawiło, scal najpierw `git checkout ag-prettyscreens-master && git merge origin/main` i zachowaj wszystkie nowe tapety oraz `media-manifest.json`.)*
2. **Otwórz Pull Request na GitHubie:** `ag-prettyscreens-master` → `main` (`https://github.com/bezsnu1/prettyscreens/pull/new/ag-prettyscreens-master`) lub zmerguj lokalnie:
   ```bash
   git checkout main && git pull --ff-only origin main
   git merge --no-ff ag-prettyscreens-master -m "Merge unified PrettyScreens master release (48:9, mockups, bezel cropper, SEO mesh, packs, factory)"
   npm run verify
   git push origin main
   ```
3. **Cloudflare Workers automatycznie wdroży produkcję z `main`.** Po 2 minutach zweryfikuj live:
   - `/tools/multi-monitor-cropper/` · `/tools/triple-monitor-splitter/` · `/devices/triple-monitor/` · `/packs/` · `/license/`
   - dowolną tapetę AMOLED (np. `/wallpaper/amoled-moonlit-black-desert-dunes/`) → zakładki *iPhone / Desktop (macOS↔Win) / Dual 32:9 / Triple 48:9* + odznaka *AMOLED True Black %*
   - filtr *Filters → Desk LED* na `/` i `/search/?hex=00e5ff` oraz nowe poradniki (`/guides/`).

---

## 3. Plan uruchomienia po wdrożeniu (Dzień 1 → Tydzień 1)

| Krok | Komenda / Plik | Efekt biznesowy |
| :--- | :--- | :--- |
| **1. Podłącz Cloudflare R2** | `cp .env.example .env` (tylko lokalnie!) → `npm run factory:r2 -- check --target live` | Darmowe 10 GB R2 i `$0` egressu bez ciężkich plików w GitHubie (`CLOUDFLARE_R2_MIGRATION.md`). |
| **2. Włącz Ko-fi i Lemon Squeezy** | Edytuj `src/site.config.mjs` (`supportUrl`, `packsStoreUrl`, `premiumEnabled: true`) oraz `buyUrl` w `src/lib/setup-packs.ts` | Start sprzedaży pakietów `$9–$29` na `/packs/` bez reklam display (`0 KB` JS sklepu). |
| **3. Wygeneruj pierwszą partię Pinów 2:3** | `npm run pins:generate -- --limit 40 --remote --out ./pinterest-batch-1` | 40 pionowych pinów `1000×1500` px z mockupem, paletą HEX i odznaką OLED gotowych na Pinterest. |
| **4. Uruchom Falę 1 Fabryki (Drip-Feed #19)** | `npm run factory:upscale` → `factory:qa` → `factory:drip` (wg `bestseller_blueprints.json`) → `npm run process` → `npm run compute:amoled` → `factory:r2 -- push --target live --update-manifest` | Pierwsze 4+ natywne panoramy `7680×1440` odblokują indeksację `/resolution/5760x1080/` i `/resolution/7680x1440/`. |
| **5. Google Search Console** | Prześlij ponownie `sitemap-index.xml` i poproś o indeksację `/tools/multi-monitor-cropper/`, `/packs/`, `/devices/triple-monitor/` i 9 nowych poradników | Szybsza indeksacja nowych hubów, narzędzi i long-tailowych poradników. |

**Mapa dokumentacji strategicznej:** `AG_DEMAND_INTELLIGENCE.md` (popyt i 500 blueprintów) · `AG_CROPPER_SUMMARY.md` (Bezel Cropper Studio) · `AG_STRATEGY_SUMMARY.md` (monetyzacja Lemon Squeezy / Ko-fi / AdSense) · `AG_GROWTH_ROADMAP.md` (audyt wad/zalet i roadmapa 30/60/90 dni) · `WALLPAPER_FACTORY_SPEC.md` (pipeline 4K/5K/8K) · `CLOUDFLARE_R2_MIGRATION.md` (R2 live + prywatny Vault) · `docs/INBOX_VALIDATION_REPORT.md` (kolejka tapet).
