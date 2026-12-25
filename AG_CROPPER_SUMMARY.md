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

---

# Podsumowanie Fali 4 — Wallpaper-to-Desk RGB & OS Theme Matcher (`ag-custom-cropper-tool`)

Kontynuacja na branchu **`ag-custom-cropper-tool`** (100% client-side HTML5 Canvas, zero backendu, zero sekretów, bez wywołań generatora obrazów).

---

## 1. Nowe narzędzie 100% client-side: Wallpaper-to-Desk RGB & OS Theme Matcher

- **URL:** `/tools/desk-rgb-theme-matcher/`
- **Pliki:**
  - [`src/lib/desk-rgb-math.ts`](src/lib/desk-rgb-math.ts) — czysty, bezależnościowy silnik color science (0 importów DOM/Astro): ekstrakcja 5 dominujących barw HEX + koloru akcentu, konwersje `HEX ↔ RGB ↔ HSL`, obliczanie współrzędnych chromatycznych CIE 1931 `xy` D65 pod Philips Hue (`rgbToPhilipsHueXy`), pełny kalkulator kontrastu WCAG 2.1 (`wcagContrastRatio`, `pickAccessibleInk`, `tuneOsAccentRgb`), mapowanie natywnego akcentu macOS (`matchMacOsSystemAccent`), generowanie paczki kodów LED/OS/IDE (`buildDeskThemeBundle`, `analyzeRgbaForDeskTheme`) oraz ranking najlepiej dopasowanych tapet pionowych na telefon (`rankMatchingPhoneWallpapers`).
  - [`src/scripts/desk-rgb-matcher.ts`](src/scripts/desk-rgb-matcher.ts) — interaktywny silnik przeglądarkowy: wizualizator biurka na żywo na HTML5 Canvas (poświata LED na ścianie za monitorem, podświetlenie klawiatury/myszy, pasek zadań w dobranym kolorze akcentu, podgląd topowej dopasowanej tapety na telefon na podstawce), pobieranie karty nastroju `1200×675` PNG, leniwa wyszukiwarka po całym katalogu 786 tapet (`/search-index.json`), drag & drop lokalnych obrazów, obsługa głębokich linków `?slug=` i kopiowanie 1-klikowe.
  - [`src/pages/tools/desk-rgb-theme-matcher.astro`](src/pages/tools/desk-rgb-theme-matcher.astro) — strona SEO z pełnym JSON-LD (`BreadcrumbList`, `WebApplication`, `HowTo`, `FAQPage`), pulą 90 zróżnicowanych tapet telefonowych do natychmiastowego rankingu offline oraz izolowanym CSS (zero wzrostu `Global CSS`).
  - [`src/content/tool-copy/tools-desk-rgb-theme-matcher.md`](src/content/tool-copy/tools-desk-rgb-theme-matcher.md) — instrukcja konfiguracji biurka krok po kroku, tabela referencyjna platform i 5 pytań FAQ.

### Kluczowe możliwości narzędzia
1. **5 dominujących barw HEX + automatyczny akcent:** klikalne próbki z rolą (`Shadow / OLED Base`, `Ambient / Wall Wash`, `Midtone`, `Primary Accent`, `Highlight`), procentowym udziałem w kadrze oraz 1-klikowym kopiowaniem `HEX`, `RGB` i `HSL`.
2. **Windows 11 / macOS Accent z gwarancją kontrastu WCAG 2.1:**
   - automatyczna rekomendacja trybu **Dark / Light OS Mode**,
   - dostrojenie jasności akcentu pod co najmniej **WCAG 2.1 AA (`≥ 4.5:1`)** na docelowym interfejsie + automatyczny dobór koloru tekstu przycisku (`#FFFFFF` lub `#0A0A0C`) z widocznym współczynnikiem kontrastu,
   - dopasowanie najbliższego natywnego koloru systemowego **macOS** (`Blue`, `Purple`, `Pink`, `Red`, `Orange`, `Yellow`, `Green`, `Graphite`).
3. **1-klikowe kody pod ekosystemy RGB LED + 3 tryby nastroju (`Balanced Bias`, `Vibrant Gaming`, `Warm Cinema`):**
   - **Govee** (`R, G, B` + `HEX` + sugerowana jasność `%`),
   - **Philips Hue** (współrzędne `CIE 1931 xy` + `HEX` + `RGB`),
   - **WLED** (gotowy payload JSON pod `POST /json/state` z 3 kolorami segmentu i `bri`),
   - **Razer Chroma / OpenRGB** (Keycap Accent `HEX`/`RGB` + Desk Pad Glow `HEX`/`RGB`).
4. **Gotowe snippety dla programistów:**
   - zmienne **CSS `:root`** (`--desk-bg`, `--desk-surface`, `--desk-text`, `--desk-accent`, `--desk-accent-ink`, `--desk-led-ambient`, `--desk-led-key`, `--desk-highlight`),
   - gotowy blok **VS Code `workbench.colorCustomizations`** do wklejenia w `settings.json`.
5. **Dopasowanie tapety na telefon z galerii:** ranking top 4 pionowych tapet z katalogu PrettyScreens według ważonej odległości RGB (45% Accent, 35% Ambient, 20% Shadow) oraz spójności trybu ciemnego/AMOLED.

---

## 2. Integracja z nawigacją i Custom Multi-Monitor Studio

- **Nawigacja:** dodano narzędzie do [`src/lib/tool-list.ts`](src/lib/tool-list.ts) (grupa `desk` + `MENU_TOOLS`), [`src/components/ToolsSwitcher.astro`](src/components/ToolsSwitcher.astro) (11 narzędzi) oraz linki krzyżowe w [`src/pages/tools/wallpaper-color-palette.astro`](src/pages/tools/wallpaper-color-palette.astro).
- **Dwukierunkowy mostek z Custom Multi-Monitor Studio (`/tools/multi-monitor-cropper/`):**
  - przycisk **„Match Desk RGB & Theme →”** w [`src/pages/tools/multi-monitor-cropper.astro`](src/pages/tools/multi-monitor-cropper.astro) i [`src/scripts/custom-cropper.ts`](src/scripts/custom-cropper.ts) przekazuje aktywny `?slug=<wallpaper>` wprost do Desk RGB Matcher,
  - przyciski **„Open in Multi-Monitor Studio →”** i **„Crop Pair →”** na `/tools/desk-rgb-theme-matcher/` otwierają wybraną tapetę wprost w Multi-Monitor Studio dzięki nowej obsłudze `?slug=` przy starcie `custom-cropper.ts`.

---

## 3. Testy jednostkowe i końcowa weryfikacja Fali 4

- **Nowy zestaw testów:** [`test/desk-rgb-math.test.mjs`](test/desk-rgb-math.test.mjs) — **10 testów jednostkowych** pokrywających round-trip `HEX ↔ RGB ↔ HSL`, dokładne współczynniki i klasy kontrastu WCAG 2.1 (`AAA`/`AA`/`Fail`), strojenie akcentu OS do WCAG AA `≥ 4.5:1`, konwersję Philips Hue CIE 1931 `xy` + fallback D65 dla `#000000`, mapowanie 8 akcentów macOS, pełną ekstrakcję z syntetycznych buforów RGBA (ciemnych i jasnych), poprawność JSON WLED i VS Code, 3 tryby LED, ranking tapet na telefon oraz integrację nawigacji.
- **Zaktualizowany test nawigacji:** [`test/adsense-readiness.test.mjs`](test/adsense-readiness.test.mjs) (11 linków w `ToolsSwitcher.astro` + weryfikacja użycia na `desk-rgb-theme-matcher.astro`).
- **Wyniki pełnego pipeline'u weryfikacji:**
  - `npm run check` (`astro check`): **0 błędów**
  - `npm test`: **209/209 testów PASS, 0 FAIL**
  - `npm run build` (`check-content.mjs` + `astro build`): **2 047 stron zbudowanych poprawnie**
  - `npm run audit`: **0 broken links, 0 błędów obrazów, 0 błędów JSON-LD i bezpieczeństwa** (Global CSS bez zmian: `36.2 KB`)
  - Skan sekretów: **0 trafień**

---

# Podsumowanie Fali 5 — Monitor PPI & Resolution Finder + Day/Night Pair Builder + 3 Poradniki SEO (`ag-custom-cropper-tool`)

Kontynuacja na branchu **`ag-custom-cropper-tool`** (100% client-side, zero sekretów, bez wywołań generatora obrazów).

---

## 1. Nowe narzędzie 100% client-side: Monitor PPI & Ideal Wallpaper Resolution Finder + Day/Night Pair Builder

- **URL:** `/tools/monitor-resolution-finder/`
- **Pliki:**
  - [`src/lib/monitor-ppi-math.ts`](src/lib/monitor-ppi-math.ts) — czysty, bezależnościowy silnik optyczny i parowania (0 importów DOM/Astro): 12 presetów ekranów (`24" 1080p`, `27" 1440p`, `27" 4K`, `27" 5K Retina`, `32" 4K OLED`, `34" Ultrawide 21:9`, `49" Odyssey G9 32:9`, `MacBook Pro 14"/16"`, `iPhone Pro Max`, `Pixel Pro XL`, `Galaxy Ultra`), dokładne wyliczanie **PPI**, **pixel pitch (mm)**, wymiarów fizycznych panelu (`cm` / `"`), progu ostrości **Retina (`3438 / PPI`)**, tłumaczenia skalowania OS **HiDPI / DPI (`100%–300%`)** na minimalną i zalecaną rozdzielczość tapety bez rozmycia, porównywarka niezgodności PPI dwóch monitorów (`compareDualMonitorPpi`) oraz silnik par **Day / Night OLED** (`buildDayNightPairs`, `buildAutoSwitchGuideText`).
  - [`src/scripts/monitor-resolution-finder.ts`](src/scripts/monitor-resolution-finder.ts) — interaktywny kalkulator PPI + lokalne wykrywanie bieżącego ekranu (`Detect My Screen`), porównywarka PPI drugiego monitora, 1-klikowe przejście do dopasowanego hubu rozdzielczości `/resolution/.../` oraz głęboki link do Multi-Monitor Studio (`?w=...&h=...&label=...&kind=...`), a także interaktywny **Day / Night Pair Builder** z suwakiem kurtyny na żywo na HTML5 Canvas (`Day 100%` ↔ `50/50` ↔ `Night OLED 100%`) i instrukcjami automatycznego przełączania (Windows 11 Auto Dark Mode / macOS Shortcuts / iPhone & Android Routines).
  - [`src/pages/tools/monitor-resolution-finder.astro`](src/pages/tools/monitor-resolution-finder.astro) — strona SEO z pełnym JSON-LD (`BreadcrumbList`, `WebApplication`, `HowTo`, `FAQPage`), zbalansowaną pulą jasnych i ciemnych tapet (16:9, 21:9, 32:9, Phone) oraz izolowanym CSS (zero wzrostu `Global CSS`).
  - [`src/content/tool-copy/tools-monitor-resolution-finder.md`](src/content/tool-copy/tools-monitor-resolution-finder.md) — tabela referencyjna PPI i odległości Retina dla popularnych ekranów oraz 5 pytań FAQ.

### Integracja i głębokie linki `?w=&h=`
- [`src/scripts/custom-cropper.ts`](src/scripts/custom-cropper.ts) — dodano obsługę parametrów URL `?w=<px>&h=<px>&label=<name>&kind=<desktop|phone>` (obok `?slug=`), dzięki czemu kliknięcie **„Open in Multi-Monitor Studio →”** lub **„Crop Day / Night →”** otwiera studio skonfigurowane co do piksela pod wybrany ekran i tapetę.
- Nawigacja i linkowanie wewnętrzne: [`src/lib/tool-list.ts`](src/lib/tool-list.ts), [`src/components/ToolsSwitcher.astro`](src/components/ToolsSwitcher.astro) (12 narzędzi) oraz [`src/pages/tools/screen-resolution.astro`](src/pages/tools/screen-resolution.astro).

---

## 2. Trzy nowe sprzętowe poradniki SEO z pełnym JSON-LD

Wszystkie 3 poradniki generują automatycznie JSON-LD `BreadcrumbList`, `Article` oraz `FAQPage` przez [`src/pages/guides/[slug].astro`](src/pages/guides/%5Bslug%5D.astro) i mają deterministyczne daty w [`src/data/guide-dates.json`](src/data/guide-dates.json):

1. **`/guides/best-wallpaper-resolution-27-inch-1440p-vs-4k-monitors/`** ([`best-wallpaper-resolution-27-inch-1440p-vs-4k-monitors.md`](src/content/guides/best-wallpaper-resolution-27-inch-1440p-vs-4k-monitors.md), `order: 92`, `llmsOrder: 44`) — porównanie `108.8 PPI` vs `163.2 PPI`, odległość Retina (`31.6"` vs `21.1"`), pułapka skalowania Windows `150%` i macOS `5K` framebuffer.
2. **`/guides/prevent-oled-monitor-burn-in-dark-wallpapers/`** ([`prevent-oled-monitor-burn-in-dark-wallpapers.md`](src/content/guides/prevent-oled-monitor-burn-in-dark-wallpapers.md), `order: 93`, `llmsOrder: 45`) — ochrona desktopowych monitorów QD-OLED i WOLED (APL, realna czerń `#000000`, harmonogramy Day/Night, ukrywanie paska zadań i ikon, limity SDR w HDR).
3. **`/guides/matching-dual-monitor-wallpapers-different-resolutions/`** ([`matching-dual-monitor-wallpapers-different-resolutions.md`](src/content/guides/matching-dual-monitor-wallpapers-different-resolutions.md), `order: 94`, `llmsOrder: 46`) — rozwiązywanie skoku gęstości PPI (`4K + 1440p` = `1.5×`, `34" Ultrawide + 27" 1440p` = `1.01×`, laptop Retina + monitor zewnętrzny) metodą wycinków z Multi-Monitor Studio i par komplementarnych z Desk RGB Matcher.

---

## 3. Testy jednostkowe i końcowa weryfikacja Fali 5

- **Nowy zestaw testów:** [`test/monitor-ppi-math.test.mjs`](test/monitor-ppi-math.test.mjs) — **8 testów jednostkowych** weryfikujących presety ekranów, obliczenia PPI / pixel pitch / Retina distance, clamping i niezmienniki HiDPI, klasyfikację proporcji (`9:19.5` vs `9:20`, `21:9`, `32:9`, `48:9`), porównywarkę PPI dwóch monitorów, silnik par Day/Night OLED, instrukcje auto-switch oraz integrację `?w=&h=` i 3 poradników.
- **Zaktualizowany test nawigacji:** [`test/adsense-readiness.test.mjs`](test/adsense-readiness.test.mjs) (12 linków w `ToolsSwitcher.astro` + weryfikacja użycia na `monitor-resolution-finder.astro`).
- **Wyniki pełnego pipeline'u weryfikacji:**
  - `npm run check` (`astro check`): **0 błędów**
  - `npm test`: **217/217 testów PASS, 0 FAIL**
  - `npm run build` (`check-content.mjs` + `astro build`): **2 051 stron zbudowanych poprawnie**
  - `npm run audit`: **0 broken links, 0 błędów obrazów, 0 błędów JSON-LD i bezpieczeństwa** (Global CSS bez zmian: `36.2 KB`)
  - Skan sekretów: **0 trafień**

---

# Podsumowanie Fali 6 — Audyt Bezpieczeństwa, WCAG AA i Wydajności 12 Narzędzi (`ag-custom-cropper-tool`)

Pełny raport audytu i hardeningu wszystkich 12 narzędzi przeglądarkowych zapisano w [`AG_TOOLS_HARDENING_AUDIT.md`](AG_TOOLS_HARDENING_AUDIT.md) (moduł [`src/lib/tool-hardening.ts`](src/lib/tool-hardening.ts) `3.0 KB` raw / `1.5 KB` gzip + 9 testów regresji w [`test/tool-hardening.test.mjs`](test/tool-hardening.test.mjs), `226/226 PASS`).

---

# Podsumowanie Fali 7 — Pinterest Bulk-Upload CSV Exporter + Live Ambient Room Lighting Simulator (`ag-custom-cropper-tool`)

Kontynuacja na branchu **`ag-custom-cropper-tool`** (zero sekretów, bez wywołań generatora obrazów, bez ciężkich plików w publicznym repo).

---

## 1. Eksporter Pinterest Bulk-Upload & Tailwind CSV (`scripts/export-pinterest-csv.mjs`)

- **Plik:** [`scripts/export-pinterest-csv.mjs`](scripts/export-pinterest-csv.mjs) + komenda npm `npm run pinterest:csv` w [`package.json`](package.json) (folder wyjściowy `exports/` dodany do [`.gitignore`](.gitignore), aby wygenerowane paczki CSV nie zaśmiecały publicznego repo).
- **Zakres eksportu (867 gotowych Pinów out-of-the-box + automatyczne wykrywanie dedykowanych paczek Setup Packs):**
  - **786 aktywnych tapet** (`src/content/wallpapers/*.json` z automatycznym wykluczeniem `src/data/retired.json`),
  - **47 aktywnych par Desktop 4K + Phone Lock Screen** (`src/data/pairs.json`),
  - **34 aktywne kolekcje tematyczne / Setup Packs** (`src/lib/collections.ts`),
  - **Automatyczne wykrywanie przyszłych Setup Packs** (`src/data/setup-packs.json`, `src/content/setup-packs/*.json`, `src/content/packs/*.json` lub `--packs-file` / `--packs-dir` — gotowe pod 52/100+ dedykowanych paczek bez zmian w kodzie).
- **Zgodność z limitami i formatami Pinterest / Tailwind:**
  - **3 formaty wyjściowe (`--format`):**
    - `bulk` (domyślny): `Title, Description, Board Name, Destination URL, Media URL, Pin Path, Alt Text, Keywords, Publish Date, Item Type`,
    - `pinterest`: dokładny 8-kolumnowy nagłówek **Pinterest Business Bulk Create** (`Title, Media URL, Pinterest board, Thumbnail, Description, Link, Publish date, Keywords`),
    - `tailwind`: nagłówek **Tailwind Bulk CSV** (`Title, Description, Board Name, Destination URL, Image URL, Alt Text, Keywords, Schedule Date`).
  - **Twarde limity znaków i jakość SEO:** `Title ≤ 100` (maks. `94/100` na żywym katalogu), `Description ≤ 500` (maks. `405/500`), `Alt Text ≤ 500` (maks. `309/500`), `100%` pokrycia natywnymi pionowymi obrazami `1000×1500 pin.jpg` z `media-manifest.json` (`867/867`).
  - **17 tablic tematycznych z pełną izolacją:** cytaty `/motivation/` trafiają wyłącznie na `Motivation & Quote Wallpapers`, a monochromatyczne ilustracje manga-ink wyłącznie na `Monochrome Manga & Ink Wallpapers`.
  - **Harmonogram na wiele miesięcy:** przeplot round-robin między tablicami (`interleaveByBoard`) + harmonogramowanie UTC (`--schedule-start=2027-01-01 --pins-per-day=5` → prawie 6 miesięcy ciągłego ruchu do `2027-06-23`), opcjonalne parametry UTM (`--utm-source` / `--utm-medium` / `--utm-campaign`), ucieczka RFC 4180 + ochrona przed **CSV Formula Injection** (`=`, `+`, `-`, `@`) i opcjonalny BOM UTF-8 (`--bom`).

---

## 2. Live Ambient Room Lighting Simulator w Desk RGB & Theme Matcher

- **URL:** `/tools/desk-rgb-theme-matcher/`
- **Pliki:** [`src/lib/desk-rgb-math.ts`](src/lib/desk-rgb-math.ts), [`src/pages/tools/desk-rgb-theme-matcher.astro`](src/pages/tools/desk-rgb-theme-matcher.astro), [`src/scripts/desk-rgb-matcher.ts`](src/scripts/desk-rgb-matcher.ts)
- **Kluczowe funkcje symulatora (100% client-side HTML5 Canvas + rAF coalescing):**
  - **3 realistyczne scenariusze oświetlenia pokoju:**
    1. **Dark Room + Bias LED** — ciemna ściana z pełną poświatą LED za monitorem i odbiciem na krawędzi biurka,
    2. **Dim Evening** — półmrok wieczornego stanowiska z miękkim ciepłym światłem otoczenia i zbalansowanym bias LED,
    3. **Bright Daylight Office** — jasne, nasłonecznione biuro z wiązką światła dziennego, realistycznym refleksyjnym odblaskiem okna na ekranie monitora/telefonu (silniejszym dla ciemnych/AMOLED tapet) oraz wygaszoną widocznością pasków LED.
  - **Przełącznik `Bias LED: On / Off`:** pozwala jednym kliknięciem porównać ciemny pokój z włączonym vs wyłączonym podświetleniem za monitorem (symulacja kontrastu i zmęczenia oczu).
  - **Live odczyt komfortu wzrokowego (`evaluateAmbientLighting`):** wylicza na podstawie ważonej luminancji tapety rekomendowaną jasność monitora (`%`), jasność tylnego paska Bias LED (`%`), ocenę komfortu (`Night Eye-Comfort` / `Daylight Optimal` / `Glare Alert` / `Eye-Strain Risk`) oraz konkretną wskazówkę ergonomiczno-sprzętową.
  - **WCAG AA i wydajność:** pełne nadpisania kontrastu dla `html[data-theme='light']`, przełączniki `aria-pressed`, `aria-live="polite"`, `createRafScheduler` + `cancel()` na `pagehide`, **0.0 KB wzrostu `Global CSS`** (`36.2 KB` bez zmian) i zaledwie `+0.8 KB gzip` w skrypcie strony (`desk-rgb-theme-matcher`: `23.8 KB` raw / `8.0 KB` gzip).

---

## 3. Testy jednostkowe i końcowa weryfikacja Fali 7

- **Nowe testy (+9 testów jednostkowych):**
  - [`test/export-pinterest-csv.test.mjs`](test/export-pinterest-csv.test.mjs) — **7 testów**: ochrona CSV Formula Injection & RFC 4180, cięcie limitów na granicy słów, izolacja tablic `motivation`/`manga-ink`, pełny eksport 786 aktywnych tapet + 47 par + 34 kolekcji bez wycieku `retired.json`, przeplot round-robin i harmonogram UTC, auto-wykrywanie dedykowanych Setup Packs JSON + UTM, oraz test end-to-end CLI i parsera CSV dla wszystkich 3 formatów (`bulk`, `pinterest`, `tailwind`).
  - [`test/desk-rgb-math.test.mjs`](test/desk-rgb-math.test.mjs) — **+2 testy**: fizyka oświetlenia i odblasków dziennych `evaluateAmbientLighting` (Dark + Bias ON/OFF, Dim Evening, Bright Daylight Office dla ciemnych vs jasnych tapet) oraz obecność kontrolek UI i kontrastów Light Mode.
- **Wyniki pełnego pipeline'u weryfikacji:**
  - `npm run check` (`astro check`): **0 błędów, 0 ostrzeżeń** (248 plików)
  - `npm test`: **235 / 235 testów PASS, 0 FAIL**
  - `npm run build` (`check-content.mjs` + `astro build`): **2 051 stron HTML zbudowanych poprawnie**
  - `npm run audit`: **0 broken links, 0 błędów obrazów, 0 błędów JSON-LD i bezpieczeństwa** (Global CSS bez zmian: **`36.2 KB`**, najcięższy JS: **`43.4 KB`**)
  - Skan sekretów: **0 trafień**

---

# Podsumowanie Fali 8 — Print & Poster DPI Checker + Audyt Budżetu Zasobów Cloudflare R2 (`ag-custom-cropper-tool`)

Kontynuacja na branchu **`ag-custom-cropper-tool`** (zero sekretów, bez wywołań generatora obrazów, 100% client-side narzędzie + deterministyczny audyt R2).

---

## 1. Nowe lekkie narzędzie klienckie: Print & Poster DPI Checker (`/tools/print-dpi-checker/`)

- **URL:** `/tools/print-dpi-checker/` (13. narzędzie w nawigacji [`src/lib/tool-list.ts`](src/lib/tool-list.ts) i [`src/components/ToolsSwitcher.astro`](src/components/ToolsSwitcher.astro))
- **Pliki:**
  - [`src/lib/print-dpi-math.ts`](src/lib/print-dpi-math.ts) — czysty silnik matematyki druku i optyki (0 importów DOM/Astro): 11 standardowych formatów (`5×7″`, `8×10″`, `A4`, `A3`, `12×18″`, `16×20″`, `A2`, `18×24″`, `24×36″`, `A1`, `12×36″ Panorama`), kalkulator własnych ramek (`in` / `cm`), tryb **Borderless Fill** (z wyliczeniem % uciętych krawędzi) vs **White Mat Fit** (`0%` straty kadru), optyczna minimalna odległość oglądania (`3438 / DPI`), wymagane piksele i współczynnik upscalingu dla **300 DPI** (galeria) i **150 DPI** (plakat ścienny).
  - [`src/scripts/print-dpi-checker.ts`](src/scripts/print-dpi-checker.ts) — lekki silnik Canvas (**18.4 KB raw / 7.0 KB gzip**) z podglądem oprawionego plakatu na żywo, 8 szybkimi presetami (`4K`, `5K`, `8K`, `32:9`, `48:9`, `21:9`, `Phone QHD+`, `1080p`), wyszukiwarką po wszystkich 786 tapetach (`/search-index.json`), lokalnym uploadem i drag-and-drop w pełni zabezpieczonym przez [`src/lib/tool-hardening.ts`](src/lib/tool-hardening.ts) (`validateLocalImageFile`, `validateDecodedImageDimensions`, `createObjectUrlManager`, `createRafScheduler`, `pagehide`).
  - [`src/pages/tools/print-dpi-checker.astro`](src/pages/tools/print-dpi-checker.astro) + [`src/content/tool-copy/tools-print-dpi-checker.md`](src/content/tool-copy/tools-print-dpi-checker.md) — pełny JSON-LD (`BreadcrumbList`, `WebApplication`, `HowTo`, `FAQPage`), bezpośrednie linki do **Custom Multi-Monitor Studio** (`?slug=` / `?w=&h=`), hubów **True 4K** (`/4k/`, `/resolution/3840x2160/`) i panoram (`/resolution/5120x1440/`, `/collections/dual-monitor-panoramas/`, `/ultrawide/`), pełne nadpisania WCAG AA dla Light Mode i **0.0 KB wzrostu `Global CSS`**.

---

## 2. Audyt budżetu zasobów i pojemności Cloudflare R2 (`scripts/wallpaper-factory/asset_budget_audit.mjs`)

- **Pliki:** [`scripts/wallpaper-factory/asset_budget_audit.mjs`](scripts/wallpaper-factory/asset_budget_audit.mjs), komenda `npm run audit:r2` w [`package.json`](package.json) oraz wygenerowany raport [`AG_R2_CAPACITY_AUDIT.md`](AG_R2_CAPACITY_AUDIT.md).
- **Najważniejsze ustalenia na żywym katalogu (786 aktywnych + 393 wycofanych = 1 179 slugów z `media-manifest.json`):**
  - **Łączne zużycie R2:** **`2.63 GB` / `10.00 GB` darmowego Free Tier (`26.3%`, `$0.00/mies.`, `$0.00` egress)** — aktywne 786 tapet zajmują **`2 008.16 MB`** (śr. `2.55 MB`/tapetę), a 393 wycofane z `retired.json` aż **`497.77 MB`** (`19.9%` całego bucketu!).
  - **Empiryczna przewaga AVIF nad WebP:** na wszystkich 786 parach w katalogu `preview.avif` jest o **-38.8% mniejszy** niż `preview.webp` (`88.63 MB` vs `144.86 MB`), a `thumb.avif` o **-26.7% mniejszy** niż `thumb.webp` (`17.62 MB` vs `24.03 MB`).
  - **Pojemność darmowego limitu 10 GB R2 (`$0/mies.`):**
    - Stan obecny: **3 537 aktywnych tapet**,
    - Quick Win (usunięcie ciężkich JPG z 393 `retired.json`, `-408.64 MB`): **3 697 tapet**,
    - Hybryda (prune retired + drop `preview.webp` + WebP Q88 dla wtórnych rozmiarów, `-836.60 MB`): **4 699 tapet**,
    - Pełny WebP Q90 dla pobrań + AVIF UI (`-1 007.54 MB`): **5 269 tapet**,
    - Master AVIF + 1 uniwersalny JPG (`-1 366.64 MB`): **7 071 tapet** w `$0.00/mies.` (a przy 10 000 tapet zaledwie **`$0.06/mies.`**!).

---

## 3. Testy jednostkowe i końcowa weryfikacja Fali 8

- **Nowe i zaktualizowane testy (+7 nowych testów):**
  - [`test/print-dpi-math.test.mjs`](test/print-dpi-math.test.mjs) (4 testy): dokładność DPI 300/150 dla 4K vs 8K na `A3`/`24×36″`, `cover` crop-loss vs `fit`, auto-orientacja portretu, `in ↔ cm`, integracja linków.
  - [`test/r2-asset-budget-audit.test.mjs`](test/r2-asset-budget-audit.test.mjs) (3 testy): klasyfikacja wszystkich wariantów plików/formatów, kalkulator kosztów R2 (`$0` do 10 GB, `$0.015/GB`), pełny audyt 786 aktywnych + 393 retired z bilansem bajtów i weryfikacją `AG_R2_CAPACITY_AUDIT.md`.
  - Zaktualizowano strażniki regresji w [`test/adsense-readiness.test.mjs`](test/adsense-readiness.test.mjs) (13 narzędzi w `ToolsSwitcher`) oraz [`test/tool-hardening.test.mjs`](test/tool-hardening.test.mjs) (13 narzędzi objętych strażnikami uploadu/ObjectURL/WCAG AA).
- **Wyniki pełnego pipeline'u weryfikacji:**
  - `npm run check` (`astro check`): **0 błędów, 0 ostrzeżeń** (254 pliki)
  - `npm test`: **242 / 242 testów PASS, 0 FAIL**
  - `npm run build` (`check-content.mjs` + `astro build`): **2 052 stron HTML zbudowanych poprawnie**
  - `npm run audit`: **0 broken links, 0 błędów obrazów, 0 błędów JSON-LD i bezpieczeństwa** (Global CSS bez zmian: **`36.2 KB`**, najcięższy JS: **`43.4 KB`**)
  - Skan sekretów: **0 trafień**

---

# Podsumowanie Fali 9 — Sitemap Sharding, IndexNow Submitter, CWV Budget Guard (5 000+ Tapet) i Cloudflare Edge Cache (`ag-custom-cropper-tool`)

Kontynuacja na branchu **`ag-custom-cropper-tool`** (repo publiczne — zero sekretów, klucz IndexNow wyłącznie z `.env`, bez wywołań generatora obrazów).

---

## 1. Sitemap Sharding pod skalę 5 000+ tapet (`astro.config.mjs`)

- W [`astro.config.mjs`](astro.config.mjs) ustawiono `entryLimit: 1000` w integracji `@astrojs/sitemap`:
  - Już przy obecnych 1 097 zindeksowanych stronach `dist/sitemap-index.xml` dzieli się czysto na **2 shardy**: `dist/sitemap-0.xml` (`1 000` URL, `93 KB`) + `dist/sitemap-1.xml` (`97` URL, `11 KB`), przy zachowaniu wykluczenia `retired.json` oraz stron pomocniczych (`/saved/`, `/search/`, `/offline/`, `/home-more/`, `/cards-all/`).
  - Przy wzroście katalogu do **5 000+ tapet** mapa dzieli się automatycznie na 6 lekkich shardów `≤ 1 000 URL` (~95 KB/plik), bez mega-XML blokujących crawl budget.

---

## 2. Bezpieczny eksporter / submitter IndexNow (`scripts/submit-indexnow.mjs`)

- **Pliki:** [`scripts/submit-indexnow.mjs`](scripts/submit-indexnow.mjs), komenda `npm run indexnow` w [`package.json`](package.json), placeholder `# INDEXNOW_KEY=` w [`.env.example`](.env.example) oraz 7 testów z lokalnym mock serwerem HTTP w [`test/submit-indexnow.test.mjs`](test/submit-indexnow.test.mjs).
- **Bezpieczeństwo i funkcjonalność:**
  - Domyślnie działa w bezpiecznym trybie **`--dry-run`** (zero żądań sieciowych, dopóki nie zostanie jawnie podany parametr `--submit` / `--live`).
  - Czyta `INDEXNOW_KEY` wyłącznie z `process.env.INDEXNOW_KEY` / `.env`, waliduje format (`8–128 [a-zA-Z0-9-]`), maskuje klucz w logach (`abcd****7890`) i ostrzega o brakującym pliku weryfikacyjnym `public/<key>.txt`.
  - Obsługuje 3 źródła URL: zshardowany `dist/sitemap-index.xml` (`--source=sitemap`, domyślnie), przyrostowe nowe tapety drip-feed (`--source=recent --days=7`) oraz jawne listy (`--urls` / `--url-file`), dzieląc paczki po maks. `10 000` URL na żądanie z retry/backoff dla HTTP `429` / `5xx`.

---

## 3. Twardy strażnik budżetów CWV (`tests/cwv-budget.test.mjs`)

- **Plik:** [`tests/cwv-budget.test.mjs`](tests/cwv-budget.test.mjs) (włączony w `npm test` w [`package.json`](package.json): `node --test test/*.test.mjs tests/*.test.mjs`).
- Pilnuje przy skalowaniu z 786 do 5 000+ tapet:
  - **Global CSS (`Base.*.css`):** twardy sufit `≤ 38.0 KB` (obecnie **`36.2 KB`**),
  - **Maksymalny chunk JS:** twardy sufit `≤ 48.0 KB` (obecnie **`43.4 KB`**),
  - **Maksymalny rozmiar strony HTML:** twardy sufit `≤ 275.0 KB` (obecnie **`251.6 KB`**, plus sufit Brotli `≤ 96 KB` dla fragmentów `/cards-all/` i `/home-more/`),
  - **0 render-blocking external fonts / external stylesheets:** zakaz Google Fonts / Typekit / zewnętrznych arkuszy CSS w `Base.astro` i zbudowanym `dist/`, wymóg `font-display:swap` i `rel="preconnect"` do R2,
  - **Prawidłowy zshardowany `sitemap-index.xml` i `sitemap-images.xml`:** ≥ 2 shardy (`≤ 1 000 URL`/shard), 0 duplikatów, 0 `retired.json`, 0 stron utility, 786 aktywnych tapet w `sitemap-images.xml`, limit plików `< 18 000` (poniżej limitu 20 000 Cloudflare Workers Assets).

---

## 4. Optymalizacja edge cache Cloudflare Pages + R2 (`public/_headers`)

- W [`public/_headers`](public/_headers) wdrożono (z zachowaniem 100% CSP i reguł `/ads.txt`):
  - Jawny `CDN-Cache-Control: public, max-age=3600, stale-while-revalidate=86400` dla HTML (`/*`) oraz `CDN-Cache-Control: public, max-age=31536000, immutable` dla `/_astro/*`, `/wallpapers/*`, `/premium/*` i `/fonts/*`,
  - Wildcard **`/sitemap-*.xml`** (zamiast sztywnego `/sitemap-0.xml` — teraz wszystkie shardy `sitemap-0..N.xml` i `sitemap-images.xml` mają pełny edge cache!),
  - Dedykowany edge cache dla wszystkich 14 kanałów RSS Pinteresta (`/pinterest.xml` i `/pinterest-*.xml`), `/favicon.ico`, `/search-index.json` (`s-maxage=3600`), `/maker-sources.json` i `/discover-feed.json`,
  - `CDN-Cache-Control: no-store` dla `/sw.js` oraz `Cross-Origin-Resource-Policy: cross-origin` + `Access-Control-Allow-Origin: *` dla preładowanych fontów `/fonts/*`.

---

## 5. Końcowa weryfikacja Fali 9

- `npm run check` (`astro check`): **0 błędów, 0 ostrzeżeń** (257 plików)
- `npm run build`: **2 052 stron HTML** + zshardowany `sitemap-index.xml` (`sitemap-0.xml` + `sitemap-1.xml`)
- `npm test`: **252 / 252 testów PASS, 0 FAIL, 0 SKIPPED** (+10 nowych testów: 7 w `test/submit-indexnow.test.mjs` + 3 w `tests/cwv-budget.test.mjs`)
- `npm run audit`: **0 broken links, 0 błędów obrazów, 0 błędów JSON-LD i bezpieczeństwa** (Global CSS **`36.2 KB`**, najcięższy JS **`43.4 KB`**, najcięższy HTML **`251.6 KB`**)
- `npm run indexnow`: bezpieczny `DRY-RUN` (`1 097 URL` z `sitemap-0.xml, sitemap-1.xml`, `0` odrzuconych, `0` wysłanych HTTP)
- Skan sekretów: **0 trafień**





