# PrettyScreens Master Release — Przewodnik Merge'a i Uruchomienia (`ag-prettyscreens-master`)

> **Branch:** `ag-prettyscreens-master` · **Baza:** `origin/main` (zawiera Drip-Feed #18 `a3a8bfa`)  
> **Status bramki CI:** `astro check` **0 błędów** (246 plików) · `npm test` **212/212 PASS** · `astro build` **2 063 strony** · `npm run audit` **0 błędów** (0 martwych linków, 0 opisów >160 zn., 0 błędów JSON-LD/bezpieczeństwa; Global CSS `37.0 KB ≤ 38 KB`, Wallpaper CSS `24.1 KB ≤ 25 KB`).

---

## 1. Co scala ten PR (4 zintegrowane filary)

| Filar / Źródło | Kluczowe wdrożenia w `ag-prettyscreens-master` |
| :--- | :--- |
| **1. Triple Monitor `48:9` & Audyt SEO** (`ag-triple-monitor-seo`) | Poprawka P3 `/license/` (`155` zn. ≤ 160) + twarde guardraile SEO w `scripts/audit-dist.mjs`; pełne wsparcie `48:9` (`5760×1080`, `7680×1440`, `11520×2160`) w Splitterze, Makerze, Screen Size Finderze, `/search/`, hubie `/devices/triple-monitor/`, 2 nowych poradnikach (86 łącznie) i `docs/INBOX_VALIDATION_REPORT.md`. |
| **2. Funkcje „WOW” & Monetyzacja UI** (`ag-mockup-preview-and-packs`) | **Live Interactive Mockup Preview** (*Original / iPhone Lock+Icons z widgetami / Desktop macOS & Windows 11 / Dual 32:9 / Triple 48:9*); **AMOLED True Black % Score** (zmierzone 457 tapet → 88 ≥20%, 58 True AMOLED ≥45%, 37 Ultra Saver ≥70% w `src/data/amoled-scores.json`); **Desk LED / HEX Match Filter** (percepcyjne CIELAB ΔE w galeriach i `/search/?hex=`); **Complete Setup Packs (`/packs/`)** (6 aktywnych zestawów 3-ekranowych + palety HEX, sterowane `src/site.config.mjs`); generator pinów 2:3 (`npm run pins:generate`). |
| **3. Fabryka Tapet 4K/5K/8K & R2 Sync** (`ag-wallpaper-factory`) | Taksonomia **1 050 konceptów** (`wallpaper_taxonomy.json`), walidator jakości `qa_check.mjs`, zszywacz panoram `stitch_panorama.mjs`, upscaler `upscale_and_package.mjs` (Real-ESRGAN + fallback Sharp), importer `prepare_drip_batch.mjs`, bezależnościowy sync **Cloudflare R2 S3** (`r2_sync.mjs`, `.env.example`, `CLOUDFLARE_R2_MIGRATION.md`), 12 kalibracyjnych pilotów WebP w `ag-pilot-wallpapers/` (12/12 PASS `--pilot --strict`, nieopublikowane na stronę) + 15 testów jednostkowych i skróty `npm run factory:*`. |
| **4. Inteligencja Popytowa & Blueprinty** (`ag-demand-research`) | Raport rynkowy 2025–2026 (`AG_DEMAND_INTELLIGENCE.md`) + **200 zwalidowanych blueprintów bestsellerów** (`scripts/wallpaper-factory/bestseller_blueprints.json`, w tym 12 pięcioformatowych Setup Packów i 20 natywnych panoram `48:9`). |

*Bezpieczeństwo: zero sekretów/kluczy w repo, `inbox-tapety/` i `ag-pilot-wallpapers/` nie zostały opublikowane do publicznej galerii, `SITE.premiumEnabled` i `SITE.packsStoreUrl` są bezpiecznie puste do czasu podpięcia sklepu.*

---

## 2. Jak bezpiecznie zmergować do `main` (3 minuty)

1. **Sprawdź, czy na `origin/main` nie pojawił się nowszy commit (np. Drip-Feed #19):**
   ```bash
   git fetch origin
   git log --oneline origin/ag-prettyscreens-master..origin/main
   ```
   *(Jeśli coś się pojawiło, scal najpierw `git checkout ag-prettyscreens-master && git merge origin/main` i zachowaj wszystkie nowe pliki tapet oraz wpisy `media-manifest.json`.)*
2. **Otwórz Pull Request na GitHubie:** `ag-prettyscreens-master` → `main` (`https://github.com/bezsnu1/prettyscreens/pull/new/ag-prettyscreens-master`) lub zmerguj lokalnie:
   ```bash
   git checkout main && git pull --ff-only origin main
   git merge --no-ff ag-prettyscreens-master -m "Merge unified PrettyScreens master release (48:9, mockups, AMOLED %, HEX filter, packs, factory)"
   npm run verify
   git push origin main
   ```
3. **Cloudflare Workers automatycznie wdroży produkcję z `main`.** Po 2 minutach kliknij testowo:
   - `/packs/` · `/devices/triple-monitor/` · `/tools/triple-monitor-splitter/` · `/license/`
   - dowolną tapetę AMOLED (np. `/wallpaper/amoled-moonlit-black-desert-dunes/`) → sprawdź zakładki *iPhone / Desktop (macOS↔Win) / Dual 32:9 / Triple 48:9* oraz kartę *AMOLED True Black %*
   - filtr *Filters → Desk LED* na `/` i `/search/?hex=00e5ff`.

---

## 3. Lista uruchomieniowa po wdrożeniu (Dzień 1 → Tydzień 1)

| Krok | Komenda / Plik | Efekt biznesowy |
| :--- | :--- | :--- |
| **1. Sprawdź Cloudflare R2** | `cp .env.example .env` (uzupełnij lokalnie!) → `npm run factory:r2 -- check --target live` | Gotowy upload na darmowe 10 GB R2 (`$0` egress) bez obciążania GitHuba (`CLOUDFLARE_R2_MIGRATION.md`). |
| **2. Włącz Ko-fi i Lemon Squeezy** | Edytuj `src/site.config.mjs` (`supportUrl`, `packsStoreUrl`, `premiumEnabled: true`) oraz `buyUrl` w `src/lib/setup-packs.ts` | Natychmiastowy start sprzedaży pakietów `$9–$29` bez reklam display na `/packs/` (`0 KB` JS sklepu). |
| **3. Wygeneruj pierwszą partię Pinów 2:3** | `npm run pins:generate -- --limit 40 --remote --out ./pinterest-batch-1` | 40 gotowych pionowych pinów `1000×1500` px z mockupem, paletą HEX i odznaką OLED do wrzucenia na Pinterest. |
| **4. Odblokuj huby `48:9` (Drip-Feed #19)** | Użyj `npm run factory:upscale`, `npm run factory:qa`, `npm run factory:drip` (wg `WALLPAPER_FACTORY_SPEC.md` i `bestseller_blueprints.json`) → po publikacji odpal `npm run compute:amoled` | Pierwsze 4+ natywne panoramy `7680×1440` odblokują indeksację `/resolution/5760x1080/` i `/resolution/7680x1440/`. |
| **5. Google Search Console** | Prześlij ponownie `sitemap-index.xml` i poproś o indeksację `/packs/`, `/devices/triple-monitor/` oraz 2 nowych poradników `48:9` | Szybsze wejście nowych stron long-tail do wyników Google. |

**Mapa pełnej dokumentacji w repo:** `AG_DEMAND_INTELLIGENCE.md` (popyt i 200 blueprintów) · `AG_STRATEGY_SUMMARY.md` (monetyzacja Lemon Squeezy vs Ko-fi vs AdSense) · `AG_GROWTH_ROADMAP.md` (audyt wad/zalet i roadmapa 30/60/90 dni) · `WALLPAPER_FACTORY_SPEC.md` (pipeline 4K/5K/8K) · `CLOUDFLARE_R2_MIGRATION.md` (R2 live + prywatny Vault) · `docs/INBOX_VALIDATION_REPORT.md` (kolejka tapet).
