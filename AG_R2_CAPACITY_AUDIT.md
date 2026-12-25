# Audyt Budżetu Zasobów Obrazowych i Pojemności Cloudflare R2 (`prettyscreens.com`)

**Źródło danych:** `src/data/media-manifest.json` + `src/content/wallpapers/*.json` + `src/data/retired.json`  
**Wygenerowano przez:** `scripts/wallpaper-factory/asset_budget_audit.mjs` (`npm run audit:r2`)  
**Status limitu Cloudflare R2 Free Tier (10 GB / $0 egress):** **2.66 GB / 10.00 GB (26.6%)** — wolne **7.34 GB**

---

## 1. Podsumowanie wykonawcze (Executive Summary)

| Metryka | Wartość | Udział / Uwagi |
| --- | ---: | --- |
| **Aktywne tapety** | **794** | 7,871 plików w R2 |
| **Rozmiar aktywnych tapet** | **2037.27 MB** (2.14 GB) | Średnio **2.57 MB** / tapetę (mediana 2.36 MB, P90 4.31 MB, maks. 7.90 MB) |
| **Wycofane tapety (`retired.json`)** | **393** (497.77 MB) | **19.6%** całego bucketu R2 (408.64 MB to same ciężkie JPG do pobrania!) |
| **Osierocone wpisy w manifeście** | **0** (0.00 MB) | Czysty manifest — brak martwych folderów |
| **Łączne zużycie Cloudflare R2** | **2535.04 MB** (2.66 GB) | **26.6%** darmowego progu 10 GB ($0.00 / mies., $0.00 egress) |
| **Empiryczna przewaga AVIF nad WebP** | **-38.8%** (`preview`) / **-26.7%** (`thumb`) | Zmierzono na 794 parach plików w bieżącym katalogu |

### Kluczowe wnioski
1. **Darmowy limit 10 GB R2 ma jeszcze duży zapas (7.34 GB wolne):** przy obecnym profilu (**2.57 MB/tapetę**) w darmowym pakiecie $0/mies. zmieści się jeszcze **3,522** aktywnych tapet (ok. **2,728** nowych tapet ponad obecne 794).
2. **Pliki JPG do pobrania zajmują 75.5% przestrzeni aktywnej (1538.37 MB):** same miniatury i podglądy AVIF są ultralekkie, podczas gdy wielorozdzielczościowe kopie JPEG (`3840×2160`, `2560×1440`, `1920×1080`, warianty telefonowe) dominują budżet.
3. **Natychmiastowy „Quick Win” bez żadnej straty dla użytkowników:** usunięcie ciężkich plików pobierania dla 393 wycofanych (`noindex`) tapet z `retired.json` (zostawiając lekkie `thumb`/`preview`) zwalnia od ręki **408.64 MB** w R2.
4. **AVIF bije WebP na żywym katalogu o 38.8% na podglądach (89.31 MB vs 145.97 MB) i 26.7% na miniaturach (17.74 MB vs 24.20 MB):** wygaszenie dublowanego `preview.webp` oszczędza kolejne **145.97 MB** (ok. 7.2% aktywnej wagi).

---

## 2. Rozkład przestrzeni według formatu ekranu (794 aktywnych tapet)

| Format | Liczba tapet | Pliki / tapetę | Łączny rozmiar | Średnio / tapetę | Udział |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop 4K UHD (16:9) | 337 | 9.2 | 864.54 MB | 2.57 MB | 42.4% |
| Phone Portrait (9:16 / QHD+) | 324 | 10.2 | 702.75 MB | 2.17 MB | 34.5% |
| Dual Monitor (32:9) | 83 | 11.9 | 313.64 MB | 3.78 MB | 15.4% |
| Ultrawide (21:9) | 49 | 10.2 | 152.95 MB | 3.12 MB | 7.5% |
| Triple Monitor (48:9) | 1 | 9 | 3.40 MB | 3.40 MB | 0.2% |

---

## 3. Rozkład według roli pliku w R2 (794 aktywnych tapet)

| Rola pliku | Liczba plików | Łączny rozmiar | Średni rozmiar pliku | Udział |
| --- | ---: | ---: | ---: | ---: |
| `download:3840x2160` | 337 | 378.52 MB | 1150.2 KB | 18.6% |
| `download:2560x1440` | 469 | 254.29 MB | 555.2 KB | 12.5% |
| `download:1920x1080` | 470 | 154.11 MB | 335.8 KB | 7.6% |
| `download:1440x2560` | 313 | 153.65 MB | 502.7 KB | 7.5% |
| `preview.webp` | 794 | 145.97 MB | 188.3 KB | 7.2% |
| `download:1290x2796` | 301 | 145.23 MB | 494.1 KB | 7.1% |
| `pin.jpg` | 794 | 112.71 MB | 145.4 KB | 5.5% |
| `download:original` | 135 | 99.96 MB | 758.2 KB | 4.9% |
| `download:1080x1920` | 324 | 98.05 MB | 309.9 KB | 4.8% |
| `preview.avif` | 794 | 89.31 MB | 115.2 KB | 4.4% |
| `download:5120x1440` | 80 | 85.57 MB | 1095.2 KB | 4.2% |
| `download:3440x1440` | 110 | 75.69 MB | 704.6 KB | 3.7% |
| `detail-2400.avif` | 470 | 62.78 MB | 136.8 KB | 3.1% |
| `download:3840x1080` | 81 | 46.85 MB | 592.3 KB | 2.3% |
| `download:2560x1080` | 110 | 44.89 MB | 417.9 KB | 2.2% |
| `hero-1200.avif` | 326 | 26.60 MB | 83.5 KB | 1.3% |
| `thumb.webp` | 794 | 24.20 MB | 31.2 KB | 1.2% |
| `thumb.avif` | 794 | 17.74 MB | 22.9 KB | 0.9% |
| `hero-900.avif` | 337 | 17.47 MB | 53.1 KB | 0.9% |
| `download:5760x1080` | 1 | 1.58 MB | 1614.3 KB | 0.1% |
| `hero-1200.webp` | 18 | 1.20 MB | 68.5 KB | 0.1% |
| `hero-900.webp` | 19 | 0.91 MB | 49.3 KB | 0.0% |

---

## 4. Scenariusze optymalizacji WebP/AVIF i maksymalna pojemność 10 GB Free Tier

| Scenariusz | Średnio / tapetę | Oszczędność teraz | Nowy rozmiar R2 | Maks. aktywnych tapet w 10 GB ($0/mies.) |
| --- | ---: | ---: | ---: | ---: |
| Stan obecny (JPG downloads + WebP/AVIF UI + 393 retired) | 2.57 MB | — | 2.66 GB | **3,522** |
| Quick Win 1: Usunięcie ciężkich JPG dla 393 retired (zostają same miniatury) | 2.57 MB | -408.64 MB | 2.23 GB | **3,682** |
| Optymalizacja 2: Prune retired + drop preview.webp + WebP dla wariantów wtórnych (JPG dla 4K/Original) | 2.02 MB | -842.18 MB | 1.78 GB | **4,677** |
| Optymalizacja 3: Prune retired + wszystkie pobierane pliki WebP Q90 + AVIF UI | 1.80 MB | -1016.12 MB | 1.59 GB | **5,246** |
| Optymalizacja 4 (Skala 5k+): Master AVIF + 1 uniwersalny plik JPG / dynamiczny resize | 1.34 MB | -1380.88 MB | 1.21 GB | **7,043** |

---

## 5. Prognoza zużycia i kosztu Cloudflare R2 ($0.015 / GB-mies., $0.00 egress)

| Skala katalogu | Stan obecny (GB / koszt) | Hybryda WebP wtórne (GB / koszt) | Pełny WebP Q90 (GB / koszt) | Master AVIF + 1 JPG (GB / koszt) |
| ---: | ---: | ---: | ---: | ---: |
| **794 tapet** | 2.66 GB ($0.00) | 1.78 GB ($0.00) | 1.59 GB ($0.00) | 1.21 GB ($0.00) |
| **1,500 tapet** | 4.56 GB ($0.00) | 3.27 GB ($0.00) | 2.93 GB ($0.00) | 2.20 GB ($0.00) |
| **2,500 tapet** | 7.25 GB ($0.00) | 5.39 GB ($0.00) | 4.81 GB ($0.00) | 3.61 GB ($0.00) |
| **5,000 tapet** | 13.97 GB ($0.06) | 10.68 GB ($0.01) | 9.53 GB ($0.00) | 7.13 GB ($0.00) |
| **10,000 tapet** | 27.43 GB ($0.26) | 21.27 GB ($0.17) | 18.98 GB ($0.13) | 14.16 GB ($0.06) |

> **Uwaga operacyjna Cloudflare R2:** Darmowy tier obejmuje dodatkowo **1 000 000 operacji zapisu (Class A)** i **10 000 000 odczytów (Class B)** miesięcznie oraz **$0.00 za transfer wychodzący (egress)** przez custom domain `img.prettyscreens.com` (z agresywnym `Cache-Control: public, max-age=31536000, immutable` odczyty trafiają niemal w całości w darmowy Cloudflare Edge Cache).

---

## 6. Detekcja ciężkich outlierów (kandydaci do rekompresji)

- Tapety aktywne powyżej **5.0 MB** (łącznie wszystkie warianty): **40**
- Pliki `preview.webp` powyżej **350 KB**: **113**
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
2. **Przy zbliżaniu się do 2 500–3 000 tapet:** Przejść na **WebP Q88** dla wariantów wtórnych (`2560×1440`, `1920×1080`, warianty telefonowe) oraz zrezygnować z dublowania `preview.webp` (AVIF obsługuje już >96% przeglądarek, oszczędność łączna podnosi darmowy limit R2 do **4,677+ tapet**).
3. **Przy skali 5 000–10 000 tapet:** Nawet w pełnej jakości bez redukcji formatu koszt nadwyżki w R2 wynosi zaledwie **$0.26/mies. przy 10 000 tapet** (dla $0.015/GB-mies.), a w trybie Master AVIF + 1 JPG w darmowym progu **$0.00/mies.** mieści się aż **7,043 aktywnych tapet** (przy 10 000 tapet koszt to zaledwie **$0.06/mies.**).
