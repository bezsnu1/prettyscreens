# PrettyScreens — Cloudflare Workers Deploy & Verification Kit

> **Architektura produkcyjna:** Astro Static (`./dist`) serwowane przez **Cloudflare Workers Static Assets** (`wrangler.jsonc`) + anonimowy licznik `/api/hit` w **Cloudflare D1** (`worker/index.js`) + opcjonalny magazyn obrazów **Cloudflare R2** (`img.prettyscreens.com`, `$0` egress).  
> **Wyzwalacz deployu:** każdy push / merge do gałęzi `main` uruchamia automatyczny build i wdrożenie w Cloudflare Workers.  
> **Bezpieczeństwo publicznego repo:** zero sekretów, tokenów i plików `.env` w repozytorium — wszystkie klucze R2/API trzymaj wyłącznie lokalnie lub w sekretach Cloudflare Dashboard.

---

## 1. Checklista przed wdrożeniem (Pre-Deploy Gate)

Przed scaleniem PR `ag-prettyscreens-master` → `main` wszystkie 4 bramki muszą przejść z kodem `0`:

```bash
npm run check     # astro check: 0 błędów, 0 ostrzeżeń
npm test          # testy jednostkowe (w tym mock HTTP verify-cloudflare-deploy, bundler 100 paczek, hardening 12 narzędzi, Pinterest CSV)
npm run build     # scripts/check-content.mjs + astro build (pełna generacja dist/)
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
git merge --no-ff origin/ag-prettyscreens-master -m "Merge PrettyScreens Ultimate Golden Release"
npm run verify
git push origin main
```
*(Jeśli korzystasz z ręcznego CLI: `npx wrangler deploy` — wymaga lokalnego `wrangler login`, nigdy nie zapisuj `CLOUDFLARE_API_TOKEN` w repo!)*

---

## 3. Automatyczna weryfikacja po wdrożeniu (`verify-cloudflare-deploy.mjs`)

Natychmiast po deployu uruchom zero-dependency weryfikator produkcyjny (w 100% **read-only**, nie zaśmieca bazy D1 — testuje `/api/hit` bezpiecznymi żądaniami `GET -> 405` oraz obcym `Origin -> 403`):

```bash
# Weryfikacja produkcji (czytelny raport w terminalu)
npm run verify:deploy -- --url https://prettyscreens.com

# Wersja JSON pod CI / GitHub Actions / alerty
npm run verify:deploy -- --url https://prettyscreens.com --json

# Lokalny test statycznego builda (bez Workera /api/hit)
npx astro preview --host 127.0.0.1 --port 4321
npm run verify:deploy -- --url http://127.0.0.1:4321 --skip-api
```

### Co sprawdza `scripts/verify-cloudflare-deploy.mjs` (35+ asercji)
1. **14 kluczowych tras HTML (`200 OK`, `text/html`):** `/`, `/4k/`, `/amoled/`, `/ultrawide/`, `/devices/triple-monitor/`, `/packs/`, `/guides/`, `/license/`, `/tools/` oraz 5 flagowych narzędzi (`/tools/multi-monitor-cropper/`, `/tools/desk-rgb-theme-matcher/`, `/tools/monitor-resolution-finder/`, `/tools/triple-monitor-splitter/`, `/tools/amoled-black-checker/`). Dla każdej trasy waliduje `<link rel="canonical">`, `<meta name="description">` (`≤ 160` znaków) oraz poprawność parsowania wszystkich bloków JSON-LD.
2. **8 nagłówków bezpieczeństwa na `/`:** HSTS (`>= 1 rok` + `preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `Origin-Agent-Cluster: ?1` oraz `Content-Security-Policy` (`object-src 'none'`, `frame-ancestors 'none'`).
3. **5 endpointów SEO / Crawl / Search:** `/robots.txt`, `/sitemap-index.xml`, `/ads.txt`, `/llms.txt`, `/search-index.json`.
4. **Immutable Cache (`max-age=31536000, immutable`):** automatycznie wykrywa ze strony głównej realne zasoby `/_astro/*.css`, `*.webp` oraz `*.avif` i sprawdza nagłówki `Cache-Control` oraz `Cross-Origin-Resource-Policy: cross-origin` (dla zasobów na tym samym originie).
5. **Brzegowa obsługa `404`:** nieistniejący URL musi zwrócić twarde `HTTP 404` (ochrona przed soft-404 w Google).
6. **Guardraile Cloudflare Workera (`/api/hit`):** `GET /api/hit` → `405` + `Allow: POST` + `no-store`; `POST /api/hit` z obcego `Origin` → `403` + `no-store`; nieznane `/api/*` → `404` + `no-store`.
7. **Walidacja lokalnego `public/_headers`:** sprawdza obecność wszystkich wymaganych dyrektyw bezpieczeństwa i `immutable`.

---

## 4. Macierz nagłówków bezpieczeństwa i cache (`public/_headers`)

| Wzorzec ścieżki | `Cache-Control` | Nagłówki bezpieczeństwa / izolacji | Cel |
| :--- | :--- | :--- | :--- |
| `/*` (HTML i domyślne) | `public, max-age=300, s-maxage=3600, stale-while-revalidate=86400` | HSTS 2 lata + `preload`, `nosniff`, `DENY`, `COOP: same-origin`, `CORP: same-origin`, `Origin-Agent-Cluster: ?1`, `Permissions-Policy`, pełne CSP (zgodne z AdSense/CMP & Cloudflare Web Analytics) | Szybki edge cache z natychmiastowym odświeżaniem po deployu + ocena A+ bezpieczeństwa |
| `/wallpapers/*`, `/*.webp`, `/*.avif`, `/premium/*` | `public, max-age=31536000, immutable` | `Cross-Origin-Resource-Policy: cross-origin` | Roczny cache bez rewalidacji dla WebP/AVIF i bezpieczne osadzanie w Pinterest/OG/R2 |
| `/_astro/*`, `/fonts/*` | `public, max-age=31536000, immutable` | Dziedziczone z `/*` | Content-hashed CSS/JS i lokalne fonty z 0 zapytań walidujących |
| `/robots.txt`, `/ads.txt`, `/llms.txt`, `/sitemap-*.xml`, `/rss.xml`, `/pinterest-*.xml` | `public, max-age=3600, stale-while-revalidate=86400` | Dziedziczone z `/*` | Świeże mapy stron i kanały Pinterest/RSS bez obciążania Workera |
| `/search-index.json` | `public, max-age=300, s-maxage=600, stale-while-revalidate=3600` | Dziedziczone z `/*` | Szybka aktualizacja indeksu wyszukiwania po nowych publikacjach Drip-Feed |
| `/sw.js` | `no-cache, no-store, must-revalidate` | Dziedziczone z `/*` | Natychmiastowa aktualizacja Service Workera |
| `/home-more/*`, `/cards-all/*` | Dziedziczone | `X-Robots-Tag: noindex` | Blokada indeksacji pomocniczych fragmentów paginacji |

---

## 5. Cloudflare D1, R2 i Rollback awaryjny

- **D1 (`prettyscreens-stats`):** konfiguracja w `wrangler.jsonc` (`run_worker_first: ["/api/*"]`) gwarantuje, że statyczne strony HTML/WebP/AVIF omijają wywołanie Workera (zero kosztów requestów za ruch statyczny!).
- **R2 (`img.prettyscreens.com`):** szczegóły migracji i komend `npm run factory:r2` w [`CLOUDFLARE_R2_MIGRATION.md`](CLOUDFLARE_R2_MIGRATION.md).
- **Szybki Rollback (< 30 s):**
  1. **Cloudflare Dashboard:** *Workers & Pages → `prettyscreens` → Deployments → (poprzedni zielony deploy) → Rollback to this deployment*.
  2. **Git rollback:** `git revert -m 1 <merge-commit-sha> && git push origin main`.
- **Pinterest Bulk CSV (po deployu):** wygeneruj gotowe pliki CSV z linkami produkcyjnymi przez `npm run pinterest:csv` (zob. [`AG_CROPPER_SUMMARY.md`](AG_CROPPER_SUMMARY.md)).
