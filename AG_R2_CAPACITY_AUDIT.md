# Audyt Budżetu Zasobów Obrazowych i Pojemności Cloudflare R2 (`prettyscreens.com`)

**Źródło danych:** `src/data/media-manifest.json` + `src/content/wallpapers/*.json` + `src/data/retired.json`  
**Wygenerowano przez:** `scripts/wallpaper-factory/asset_budget_audit.mjs` (`npm run audit:r2`)  
**Status limitu Cloudflare R2 Free Tier (10 GB / $0 egress):** **2.63 GB / 10.00 GB (26.3%)** — wolne **7.37 GB**

---

## 1. Podsumowanie wykonawcze (Executive Summary)

| Metryka | Wartość | Udział / Uwagi |
| --- | ---: | --- |
| **Aktywne tapety** | **786** | 7,784 plików w R2 |
| **Rozmiar aktywnych tapet** | **2008.16 MB** (2.11 GB) | Średnio **2.55 MB** / tapetę (mediana 2.35 MB, P90 4.30 MB, maks. 7.90 MB) |
| **Wycofane tapety (`retired.json`)** | **393** (497.77 MB) | **19.9%** całego bucketu R2 (408.64 MB to same ciężkie JPG do pobrania!) |
| **Osierocone wpisy w manifeście** | **0** (0.00 MB) | Czysty manifest — brak martwych folderów |
| **Łączne zużycie Cloudflare R2** | **2505.93 MB** (2.63 GB) | **26.3%** darmowego progu 10 GB ($0.00 / mies., $0.00 egress) |
| **Empiryczna przewaga AVIF nad WebP** | **-38.8%** (`preview`) / **-26.7%** (`thumb`) | Zmierzono na 786 parach plików w bieżącym katalogu |

### Kluczowe wnioski
1. **Darmowy limit 10 GB R2 ma jeszcze duży zapas (7.37 GB wolne):** przy obecnym profilu (**2.55 MB/tapetę**) w darmowym pakiecie $0/mies. zmieści się jeszcze **3,537** aktywnych tapet (ok. **2,751** nowych tapet ponad obecne 786).
2. **Pliki JPG do pobrania zajmują 75.4% przestrzeni aktywnej (1513.43 MB):** same miniatury i podglądy AVIF są ultralekkie, podczas gdy wielorozdzielczościowe kopie JPEG (`3840×2160`, `2560×1440`, `1920×1080`, warianty telefonowe) dominują budżet.
3. **Natychmiastowy „Quick Win” bez żadnej straty dla użytkowników:** usunięcie ciężkich plików pobierania dla 393 wycofanych (`noindex`) tapet z `retired.json` (zostawiając lekkie `thumb`/`preview`) zwalnia od ręki **408.64 MB** w R2.
4. **AVIF bije WebP na żywym katalogu o 38.8% na podglądach (88.63 MB vs 144.86 MB) i 26.7% na miniaturach (17.62 MB vs 24.03 MB):** wygaszenie dublowanego `preview.webp` oszczędza kolejne **144.86 MB** (ok. 7.2% aktywnej wagi).

---

## 2. Rozkład przestrzeni według formatu ekranu (786 aktywnych tapet)

| Format | Liczba tapet | Pliki / tapetę | Łączny rozmiar | Średnio / tapetę | Udział |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop 4K UHD (16:9) | 336 | 9.2 | 860.28 MB | 2.56 MB | 42.8% |
| Phone Portrait (9:16 / QHD+) | 322 | 10.1 | 698.17 MB | 2.17 MB | 34.8% |
| Dual Monitor (32:9) | 80 | 11.9 | 299.80 MB | 3.75 MB | 14.9% |
| Ultrawide (21:9) | 48 | 10.2 | 149.90 MB | 3.12 MB | 7.5% |

---

## 3. Rozkład według roli pliku w R2 (786 aktywnych tapet)

| Rola pliku | Liczba plików | Łączny rozmiar | Średni rozmiar pliku | Udział |
| --- | ---: | ---: | ---: | ---: |
| `download:3840x2160` | 336 | 376.46 MB | 1147.3 KB | 18.7% |
| `download:2560x1440` | 464 | 251.21 MB | 554.4 KB | 12.5% |
| `download:1440x2560` | 311 | 152.76 MB | 503.0 KB | 7.6% |
| `download:1920x1080` | 464 | 151.80 MB | 335.0 KB | 7.6% |
| `preview.webp` | 786 | 144.86 MB | 188.7 KB | 7.2% |
| `download:1290x2796` | 299 | 144.47 MB | 494.8 KB | 7.2% |
| `pin.jpg` | 786 | 111.55 MB | 145.3 KB | 5.6% |
| `download:original` | 132 | 98.06 MB | 760.7 KB | 4.9% |
| `download:1080x1920` | 322 | 97.50 MB | 310.1 KB | 4.9% |
| `preview.avif` | 786 | 88.63 MB | 115.5 KB | 4.4% |
| `download:5120x1440` | 77 | 81.47 MB | 1083.4 KB | 4.1% |
| `download:3440x1440` | 106 | 72.77 MB | 702.9 KB | 3.6% |
| `detail-2400.avif` | 464 | 62.07 MB | 137.0 KB | 3.1% |
| `download:3840x1080` | 77 | 43.76 MB | 582.0 KB | 2.2% |
| `download:2560x1080` | 106 | 43.17 MB | 417.0 KB | 2.1% |
| `hero-1200.avif` | 324 | 26.46 MB | 83.6 KB | 1.3% |
| `thumb.webp` | 786 | 24.03 MB | 31.3 KB | 1.2% |
| `thumb.avif` | 786 | 17.62 MB | 23.0 KB | 0.9% |
| `hero-900.avif` | 335 | 17.39 MB | 53.1 KB | 0.9% |
| `hero-1200.webp` | 18 | 1.20 MB | 68.5 KB | 0.1% |
| `hero-900.webp` | 19 | 0.91 MB | 49.3 KB | 0.0% |

---

## 4. Scenariusze optymalizacji WebP/AVIF i maksymalna pojemność 10 GB Free Tier

| Scenariusz | Średnio / tapetę | Oszczędność teraz | Nowy rozmiar R2 | Maks. aktywnych tapet w 10 GB ($0/mies.) |
| --- | ---: | ---: | ---: | ---: |
| Stan obecny (JPG downloads + WebP/AVIF UI + 393 retired) | 2.55 MB | — | 2.63 GB | **3,537** |
| Quick Win 1: Usunięcie ciężkich JPG dla 393 retired (zostają same miniatury) | 2.55 MB | -408.64 MB | 2.20 GB | **3,697** |
| Optymalizacja 2: Prune retired + drop preview.webp + WebP dla wariantów wtórnych (JPG dla 4K/Original) | 2.01 MB | -836.60 MB | 1.75 GB | **4,699** |
| Optymalizacja 3: Prune retired + wszystkie pobierane pliki WebP Q90 + AVIF UI | 1.79 MB | -1007.54 MB | 1.57 GB | **5,269** |
| Optymalizacja 4 (Skala 5k+): Master AVIF + 1 uniwersalny plik JPG / dynamiczny resize | 1.34 MB | -1366.64 MB | 1.19 GB | **7,071** |

---

## 5. Prognoza zużycia i kosztu Cloudflare R2 ($0.015 / GB-mies., $0.00 egress)

| Skala katalogu | Stan obecny (GB / koszt) | Hybryda WebP wtórne (GB / koszt) | Pełny WebP Q90 (GB / koszt) | Master AVIF + 1 JPG (GB / koszt) |
| ---: | ---: | ---: | ---: | ---: |
| **786 tapet** | 2.63 GB ($0.00) | 1.75 GB ($0.00) | 1.57 GB ($0.00) | 1.19 GB ($0.00) |
| **1,500 tapet** | 4.54 GB ($0.00) | 3.26 GB ($0.00) | 2.91 GB ($0.00) | 2.19 GB ($0.00) |
| **2,500 tapet** | 7.22 GB ($0.00) | 5.36 GB ($0.00) | 4.79 GB ($0.00) | 3.60 GB ($0.00) |
| **5,000 tapet** | 13.92 GB ($0.06) | 10.63 GB ($0.01) | 9.49 GB ($0.00) | 7.10 GB ($0.00) |
| **10,000 tapet** | 27.31 GB ($0.26) | 21.17 GB ($0.17) | 18.89 GB ($0.13) | 14.10 GB ($0.06) |

> **Uwaga operacyjna Cloudflare R2:** Darmowy tier obejmuje dodatkowo **1 000 000 operacji zapisu (Class A)** i **10 000 000 odczytów (Class B)** miesięcznie oraz **$0.00 za transfer wychodzący (egress)** przez custom domain `img.prettyscreens.com` (z agresywnym `Cache-Control: public, max-age=31536000, immutable` odczyty trafiają niemal w całości w darmowy Cloudflare Edge Cache).

---

## 6. Detekcja ciężkich outlierów (kandydaci do rekompresji)

- Tapety aktywne powyżej **5.0 MB** (łącznie wszystkie warianty): **39**
- Pliki `preview.webp` powyżej **350 KB**: **112**
- Pliki `thumb.webp` powyżej **90 KB**: **29**
- Pliki `pin.jpg` powyżej **200 KB**: **14**

### Top 15 najcięższych aktywnych tapet (łącznie w R2)

| # | Slug | Format | Rozdzielczość | Pliki | Pobierane JPG | Razem w R2 |
| -: | --- | --- | --- | ---: | ---: | ---: |
| 1 | `minimal-japanese-cedar-eaves-rain-garden-dual-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 7.31 MB | **7.90 MB** |
| 2 | `velvet-moss-glade-bamboo-stone-basin-mist-dual-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 6.93 MB | **7.65 MB** |
| 3 | `emerald-moss-river-stones-mist-stream-dual-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 6.83 MB | **7.48 MB** |
| 4 | `kyoto-raked-gravel-twin-moss-stones-dual-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 6.84 MB | **7.36 MB** |
| 5 | `sedona-red-canyon-switchbacks-carbon-hypercar-aerial-ultrawide-21x9` | Ultrawide (21:9) | 3840×1600 | 11 | 6.38 MB | **7.28 MB** |
| 6 | `dual-engadin-stone-viaduct-crimson-mountain-train-dawn-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 6.63 MB | **7.18 MB** |
| 7 | `dual-monitor-california-malibu-surfing-sunset-wave-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 6.59 MB | **7.12 MB** |
| 8 | `aerial-snowy-spruce-forest-winding-road-4k` | Desktop 4K UHD (16:9) | 3840×2160 | 9 | 5.55 MB | **7.12 MB** |
| 9 | `utah-red-canyon-desert-highway-white-hypercar-ultrawide-21x9` | Ultrawide (21:9) | 3840×1600 | 11 | 6.18 MB | **7.09 MB** |
| 10 | `dual-monitor-zakynthos-navagio-limestone-cove-dawn-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 6.19 MB | **6.73 MB** |
| 11 | `emerald-highland-glens-sunlit-loch-bend-mist-dual-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 5.84 MB | **6.34 MB** |
| 12 | `looking-up-snowy-pines-pastel-winter-dawn-phone` | Phone Portrait (9:16 / QHD+) | 1561×2796 | 10 | 3.73 MB | **6.34 MB** |
| 13 | `dual-st-moritz-snowy-valley-black-chalet-twilight-32x9` | Dual Monitor (32:9) | 5120×1440 | 12 | 5.78 MB | **6.30 MB** |
| 14 | `misty-alpine-cedar-pass-silver-hypercar-ultrawide-21x9` | Ultrawide (21:9) | 3840×1600 | 11 | 5.43 MB | **6.18 MB** |
| 15 | `atlantic-cliff-switchbacks-emerald-hypercar-aerial-ultrawide-21x9` | Ultrawide (21:9) | 3840×1600 | 11 | 5.37 MB | **6.14 MB** |

---

## 7. Rekomendowany plan wdrożenia (bez psucia SEO ani linków)

1. **Natychmiast (0 ryzyka):** Oczyścić na R2 niepotrzebne ciężkie pliki `*-original.jpg` / `*-3840x2160.jpg` / `pin.jpg` z 393 stron `retired.json` (oszczędność **408.64 MB**), pozostawiając `thumb` + `preview` pod istniejące noindex URL.
2. **Przy zbliżaniu się do 2 500–3 000 tapet:** Przejść na **WebP Q88** dla wariantów wtórnych (`2560×1440`, `1920×1080`, warianty telefonowe) oraz zrezygnować z dublowania `preview.webp` (AVIF obsługuje już >96% przeglądarek, oszczędność łączna podnosi darmowy limit R2 do **4,699+ tapet**).
3. **Przy skali 5 000–10 000 tapet:** Nawet w pełnej jakości bez redukcji formatu koszt nadwyżki w R2 wynosi zaledwie **$0.26/mies. przy 10 000 tapet** (dla $0.015/GB-mies.), a w trybie Master AVIF + 1 JPG w darmowym progu **$0.00/mies.** mieści się aż **7,071 aktywnych tapet** (przy 10 000 tapet koszt to zaledwie **$0.06/mies.**).
