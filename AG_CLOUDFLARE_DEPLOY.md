# PrettyScreens — Cloudflare Workers Deploy & Verification Kit

> **Architektura produkcyjna:** Astro Static (`./dist`, shardowane sitemapy `entryLimit: 1000`) serwowane przez **Cloudflare Workers Static Assets** (`wrangler.jsonc`) + anonimowy licznik `/api/hit` w **Cloudflare D1** (`worker/index.js`) + opcjonalny magazyn obrazów **Cloudflare R2** (`img.prettyscreens.com`, `$0` egress).  
> **Wyzwalacz deployu:** każdy push / merge do gałęzi `main` uruchamia automatyczny build i wdrożenie w Cloudflare Workers.  
> **Bezpieczeństwo publicznego repo:** zero sekretów, tokenów i plików `.env` w repozytorium — wszystkie klucze R2/IndexNow/API trzymaj wyłącznie lokalnie lub w sekretach Cloudflare Dashboard.

---

## 1. Checklista przed wdrożeniem (Pre-Deploy Gate)

Przed scaleniem PR `ag-prettyscreens-master` → `main` wszystkie 4 bramki muszą przejść z kodem `0`:

```bash
npm run check     # astro check: 0 błędów, 0 ostrzeżeń
npm run build     # scripts/check-content.mjs + astro build (pełna generacja dist/ i shardowanych sitemap)
npm test          # testy jednostkowe i CWV (test/*.test.mjs + tests/cwv-budget.test.mjs: mock HTTP deploy, bundler 150 paczek, hardening 13 narzędzi, Pinterest CSV, IndexNow, R2 audit)
npm run audit     # 0 broken links, 0 indexable orphans, 107/107 guides, 0 JSON-LD/security issues, budżety CSS
```

Lub jedną komendą: `npm run verify`.

---

## 2. Procedura wdrożenia na produkcję (`main` → Cloudflare Workers)

### Opcja A — 1 klik na GitHubie (zalecana)
1. Sprawdź, czy na `origin/main` nie pojawił się nowy automatyczny Drip-Feed:
   ```bash
   git fetch origin && git log --oneline origin/ag-prettyscreens-master..origin/main
   ```
2. Otwórz PR **`ag-prettyscreens-master` → `main`** i kliknij **Merge pull request**.
3. Poczekaj ~2 minuty, aż Cloudflare Workers Builds zakończy wdrożenie nowej wersji z `wrangler.jsonc`.

### Opcja B — Lokalny merge + opcjonalny ręczny deploy przez Wrangler
```bash
git fetch origin
git checkout main && git pull --ff-only origin main
git merge --no-ff origin/ag-prettyscreens-master -m "Merge PrettyScreens Final Golden Release"
npm run verify
git push origin main
```
*(Jeśli korzystasz z ręcznego CLI: `npx wrangler deploy` — wymaga lokalnego `wrangler login`, nigdy nie zapisuj `CLOUDFLARE_API_TOKEN` w repo!)*

---

## 3. Automatyczna weryfikacja po wdrożeniu (`verify-cloudflare-deploy.mjs`) & IndexNow

Natychmiast po deployu uruchom zero-dependency weryfikator produkcyjny (w 100% **read-only**, nie zaśmieca bazy D1 — testuje `/api/hit` bezpiecznymi żądaniami `GET -> 405` oraz obcym `Origin -> 403`):

```bash
# Weryfikacja produkcji (czytelny raport w terminalu)
npm run verify:deploy -- --url https://prettyscreens.com

# Wersja JSON pod CI / GitHub Actions / alerty
npm run verify:deploy -- --url https://prettyscreens.com --json

# Lokalny test statycznego builda (bez Workera /api/hit)
npx astro preview --host 127.0.0.1 --port 4321
npm run verify:deploy -- --url http://127.0.0.1:4321 --skip-api

# Opcjonalny ping IndexNow dla nowych URL-i (domyślnie bezpieczny --dry-run)
npm run indexnow -- --source=recent --days=7 --json
# Wysyłka produkcyjna (wymaga lokalnego INDEXNOW_KEY w .env oraz pliku <key>.txt w public/):
npm run indexnow -- --source=sitemap --live
```

### Co sprawdza `scripts/verify-cloudflare-deploy.mjs` (37 asercji)
1. **15 kluczowych tras HTML (`200 OK`, `text/html`):** `/`, `/4k/`, `/amoled/`, `/ultrawide/`, `/devices/triple-monitor/`, `/packs/`, `/guides/`, `/license/`, `/tools/` oraz 6 flagowych narzędzi (`/tools/multi-monitor-cropper/`, `/tools/desk-rgb-theme-matcher/`, `/tools/monitor-resolution-finder/`, `/tools/print-dpi-checker/`, `/tools/triple-monitor-splitter/`, `/tools/amoled-black-checker/`). Dla każdej trasy waliduje `<link rel="canonical">`, `<meta name="description">` (`≤ 160` znaków) oraz poprawność parsowania wszystkich bloków JSON-LD.
2. **8 nagłówków bezpieczeństwa na `/`:** HSTS (`>= 1 rok` + `preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `Origin-Agent-Cluster: ?1` oraz `Content-Security-Policy` (`object-src 'none'`, `frame-ancestors 'none'`).
3. **5 endpointów SEO / Crawl / Search:** `/robots.txt`, `/sitemap-index.xml` (shardowane `sitemap-0.xml` + `sitemap-1.xml`), `/ads.txt`, `/llms.txt`, `/search-index.json`.
4. **Immutable Cache (`max-age=31536000, immutable`):** automatycznie wykrywa ze strony głównej realne zasoby `/_astro/*.css`, `*.webp` oraz `*.avif` (w tym wielowariantowe `srcset` z deskryptorami szerokości `900w`/`1200w`) i sprawdza `Cache-Control` oraz `Cross-Origin-Resource-Policy: cross-origin`.
5. **Brzegowa obsługa `404`:** nieistniejący URL musi zwrócić twarde `HTTP 404` (ochrona przed soft-404 w Google).
6. **Guardraile Cloudflare Workera (`/api/hit`):** `GET /api/hit` → `405` + `Allow: POST` + `no-store`; `POST /api/hit` z obcego `Origin` → `403` + `no-store`; nieznane `/api/*` → `404` + `no-store`.
7. **Walidacja lokalnego `public/_headers`:** sprawdza obecność wszystkich wymaganych dyrektyw bezpieczeństwa i `immutable`.

---

## 4. Macierz nagłówków bezpieczeństwa i cache (`public/_headers`)

| Wzorzec ścieżki | `Cache-Control` | `CDN-Cache-Control` | Nagłówki bezpieczeństwa / izolacji | Cel |
| :--- | :--- | :--- | :--- | :--- |
| `/*` (HTML i domyślne) | `public, max-age=300, s-maxage=3600, stale-while-revalidate=86400` | `public, max-age=3600, stale-while-revalidate=86400` | HSTS 2 lata + `preload`, `nosniff`, `DENY`, `COOP: same-origin`, `CORP: same-origin`, `Origin-Agent-Cluster: ?1`, `Permissions-Policy`, pełne CSP (AdSense/CMP & Cloudflare Web Analytics) | Szybki edge cache + ocena A+ bezpieczeństwa |
| `/wallpapers/*`, `/premium/*`, `/*.webp`, `/*.avif` | `public, max-age=31536000, immutable` | `public, max-age=31536000, immutable` | `Cross-Origin-Resource-Policy: cross-origin` | Roczny cache bez rewalidacji dla WebP/AVIF i bezpieczne osadzanie |
| `/_astro/*` | `public, max-age=31536000, immutable` | `public, max-age=31536000, immutable` | Dziedziczone z `/*` | Content-hashed CSS/JS z 0 zapytań walidujących |
| `/fonts/*` | `public, max-age=31536000, immutable` | `public, max-age=31536000, immutable` | `CORP: cross-origin`, `Access-Control-Allow-Origin: *` | Lokalne fonty self-hosted bez zewnętrznych CDN |
| `/favicon.*`, `/icon-*.png`, `/apple-touch-icon.png`, `/og-*.png`, `/og/*` | `public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400` | `public, max-age=2592000, stale-while-revalidate=86400` | `/og*`: `CORP: cross-origin` | 30-dniowy edge cache dla ikon i obrazów OG |
| `/manifest.webmanifest` | `public, max-age=86400, stale-while-revalidate=604800` | `public, max-age=86400, stale-while-revalidate=604800` | Dziedziczone z `/*` | Manifest PWA |
| `/search-index.json` | `public, max-age=300, s-maxage=3600, stale-while-revalidate=86400` | `public, max-age=3600, stale-while-revalidate=86400` | Dziedziczone z `/*` | Świeży indeks wyszukiwania po Drip-Feed |
| `/maker-sources.json`, `/discover-feed.json` | `public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800` | `public, max-age=86400, stale-while-revalidate=604800` | Dziedziczone z `/*` | Lekkie JSON-y dla Makera i Discover |
| `/robots.txt`, `/ads.txt`, `/llms.txt`, `/rss.xml`, `/motivation/rss.xml` | `public, max-age=3600, stale-while-revalidate=86400` | Dziedziczone (`3600`) | Dziedziczone z `/*` | Świeże pliki crawlowania i RSS |
| `/sitemap-index.xml`, `/sitemap-*.xml` | `public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400` | `public, max-age=3600, stale-while-revalidate=86400` | Dziedziczone z `/*` | Shardowane mapy stron (skala 5 000+ URL) |
| `/pinterest.xml`, `/pinterest-*.xml` | `public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400` | `public, max-age=3600, stale-while-revalidate=86400` | Dziedziczone z `/*` | Kanały Pinterest RSS |
| `/sw.js` | `no-cache, no-store, must-revalidate` | `no-store` | Dziedziczone z `/*` | Natychmiastowa aktualizacja Service Workera |
| `/home-more/*`, `/cards-all/*` | Dziedziczone | Dziedziczone | `X-Robots-Tag: noindex` | Blokada indeksacji fragmentów paginacji |

---

## 5. Cloudflare D1, R2 i Rollback awaryjny

- **D1 (`prettyscreens-stats`):** konfiguracja w `wrangler.jsonc` (`run_worker_first: ["/api/*"]`) gwarantuje, że statyczne strony HTML/WebP/AVIF omijają wywołanie Workera (zero kosztów requestów za ruch statyczny!).
- **R2 (`img.prettyscreens.com`):** szczegóły migracji i komend `npm run factory:r2` / `npm run audit:r2` w [`CLOUDFLARE_R2_MIGRATION.md`](CLOUDFLARE_R2_MIGRATION.md) oraz [`AG_R2_CAPACITY_AUDIT.md`](AG_R2_CAPACITY_AUDIT.md).
- **Szybki Rollback (< 30 s):**
  1. **Cloudflare Dashboard:** *Workers & Pages → `prettyscreens` → Deployments → (poprzedni zielony deploy) → Rollback to this deployment*.
  2. **Git rollback:** `git revert -m 1 <merge-commit-sha> && git push origin main`.
- **Pinterest Bulk CSV (po deployu):** wygeneruj gotowe pliki CSV z linkami produkcyjnymi przez `npm run pinterest:csv` (zob. [`AG_CROPPER_SUMMARY.md`](AG_CROPPER_SUMMARY.md)).
