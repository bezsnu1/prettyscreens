# Podsumowanie Fali 3 — Custom Multi-Monitor Wallpaper Studio & Exact Bezel Cropper (`ag-custom-cropper-tool`)

Branch bazowy: `origin/wip-sync` → nowy branch **`ag-custom-cropper-tool`** (bez pusha na `main` ani `wip-sync`, zero sekretów, bez wywołań generatora obrazów).

---

## 1. Nowe narzędzie 100% client-side HTML5 Canvas

- **URL:** `/tools/multi-monitor-cropper/`
- **Pliki:**
  - [`src/lib/custom-cropper-math.ts`](src/lib/custom-cropper-math.ts) — czysty, bezależnościowy silnik matematyki kadrowania i kompensacji ramek (0 importów DOM/Astro).
  - [`src/scripts/custom-cropper.ts`](src/scripts/custom-cropper.ts) — interaktywny silnik Canvas (panowanie przeciąganiem wskaźnika, zoom kółkiem myszy `100%–300%`, drag & drop lokalnych obrazów, leniwe wyszukiwanie po całym katalogu 786 tapet przez `/search-index.json`, eksport PNG/WebP/ZIP/Span).
  - [`src/pages/tools/multi-monitor-cropper.astro`](src/pages/tools/multi-monitor-cropper.astro) — dedykowana strona SEO z pełnym JSON-LD (`BreadcrumbList`, `WebApplication`, `HowTo`, `FAQPage`) oraz izolowanym CSS (zero wzrostu `Global CSS`).
  - [`src/content/tool-copy/tools-multi-monitor-cropper.md`](src/content/tool-copy/tools-multi-monitor-cropper.md) — instrukcja krok po kroku, tabela referencyjna rozmiarów/bezeli i sekcja FAQ.
  - Podpięcie nawigacji: [`src/lib/tool-list.ts`](src/lib/tool-list.ts) (grupa `desk` + `MENU_TOOLS`) oraz [`src/components/ToolsSwitcher.astro`](src/components/ToolsSwitcher.astro).

### Kluczowe możliwości studia
1. **Dowolne źródło obrazu:** 16 wyselekcjonowanych szybkich tapet (`32:9`, `21:9`, `4K`, `Phone`) + wyszukiwarka na żywo po **wszystkich 786 aktywnych tapetach** (z filtrem formatu) + lokalny upload/drag-and-drop (`PNG`, `JPG`, `WebP`, `AVIF`) — nic nie opuszcza przeglądarki.
2. **7 gotowych presetów + kreator 1–4 własnych ekranów:**
   - *Dual 27" 1440p + Vertical 1080p* (`2560×1440` + `2560×1440` + `1080×1920`)
   - *iPhone 16 Pro Max + Desktop 2560×1440* (`1320×2868` + `2560×1440`)
   - *Triple 48:9* (`3× 2560×1440 = 7680×1440`)
   - *Ultrawide 21:9* (`3440×1440`)
   - *Dual 32:9* (`5120×1440`)
   - *4K Main + Vertical 1080p* (`3840×2160` + `1080×1920`)
   - *MacBook Pro 14" + External 27" 4K* (`3024×1964` + `3840×2160`)
   - Ręczne dodawanie monitora lub telefonu (`+ Add Monitor` / `+ Add Phone`), edycja pikseli `W × H`, przesunięcia pionowego `Offset Y` oraz indywidualnej ramki `Bezel →` (`0–300 px`) + kalkulator fizyczny `mm + cale → px` (`bezelMmToPixels`).
3. **Podgląd stref UI na żywo (tylko podgląd, nie wypalane na eksporcie):**
   - Strefa zegara Lock Screen + Dynamic Island (górne 30% dla telefonów/pionowych ekranów),
   - Pasek zadań Windows 11 albo macOS Menu Bar + Dock,
   - Lewy pas ikon pulpitu,
   - Bursztynowe prowadnice wycinanego bezela oraz live wskaźnik ostrości (`Native 1:1 Sharp` / `Crisp` / `Upscaled`).
4. **Eksport co do piksela (`PNG` bezstratny lub `WebP` 75–100%):**
   - Pobieranie każdego ekranu osobno,
   - Pobieranie paczki `.ZIP` ze wszystkimi ekranami + plikiem `HOW-TO-SET.txt` (bezależnościowy enkoder `buildZipArchive`),
   - Pobieranie jednego szerokiego pliku **Single Wide Span** z wyciętym bezelem (pod tryb Span Windows 11 lub monitory 32:9).

---

## 2. Dwa nowe poradniki SEO dla mieszanych monitorów

Oba poradniki wpisane do kolekcji `src/content/guides/` i zarejestrowane z deterministycznymi datami w [`src/data/guide-dates.json`](src/data/guide-dates.json):

1. **`/guides/mixed-horizontal-vertical-monitor-wallpaper-windows-11/`** ([`mixed-horizontal-vertical-monitor-wallpaper-windows-11.md`](src/content/guides/mixed-horizontal-vertical-monitor-wallpaper-windows-11.md), `order: 90`, `llmsOrder: 42`):
   - Rozwiązuje zniekształcenia trybu Span w Windows 11 przy łączeniu ekranu poziomego (`1440p`/`4K`) z pionowym (`1080×1920`), pokazuje przeliczanie bezela z mm na piksele, wyrównanie diagramu Display Settings i przypisywanie wycinków *Set for monitor 1/2/3* w trybie Fill.
2. **`/guides/mixed-resolution-bezel-wallpaper-setup-macos/`** ([`mixed-resolution-bezel-wallpaper-setup-macos.md`](src/content/guides/mixed-resolution-bezel-wallpaper-setup-macos.md), `order: 91`, `llmsOrder: 43`):
   - Rozwiązuje mieszane stanowiska na macOS Sonoma/Sequoia (natywne fizyczne piksele Retina HiDPI np. `3024×1964` + zewnętrzny `4K` / pionowy ekran), unikanie kolizji z Menu Bar/Dock, wyłączenie *Show on all Spaces* i dopasowanie linii horyzontu w *Displays → Arrange*.

---

## 3. Testy jednostkowe i weryfikacja końcowa

- **Nowy zestaw testów:** [`test/custom-cropper-math.test.mjs`](test/custom-cropper-math.test.mjs) — **9 testów jednostkowych** weryfikujących presety, granice clamping, konwersję fizycznego bezela `mm → px`, niezmiennik wyrównania horyzontu przy kompensacji bezela (`compensateBezel: true` vs `false`), mieszany układ *Dual 1440p + Vertical 1080p* (`center` / `bottom`), *iPhone 16 Pro Max + 2560×1440* (pan, drag delta, lustro `flipH`), *Triple 48:9* + ocenę ostrości, nakładki UI oraz nazwy plików eksportowych.
- **Zaktualizowany test nawigacji:** [`test/adsense-readiness.test.mjs`](test/adsense-readiness.test.mjs) (10 narzędzi w `ToolsSwitcher.astro` + weryfikacja użycia na stronie `multi-monitor-cropper.astro`).
- **Wyniki pełnego pipeline'u weryfikacji:**
  - `npm run check` (`astro check`): **0 błędów**
  - `npm test`: **199/199 testów PASS, 0 FAIL**
  - `npm run build` (`check-content.mjs` + `astro build`): **2 046 stron zbudowanych poprawnie**
  - `npm run audit`: **0 broken links, 0 błędów obrazów, 0 błędów JSON-LD i bezpieczeństwa** (Global CSS bez zmian: `36.2 KB`)
  - Skan sekretów: **0 trafień**
