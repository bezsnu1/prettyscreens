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


