# Audyt Bezpieczeństwa, Dostępności (WCAG AA) i Wydajności — Wszystkie 12 Narzędzi Przeglądarkowych (`prettyscreens.com`)

**Branch:** `ag-custom-cropper-tool`  
**Zakres:** Fala 6 — Pełny audyt i hardening wszystkich 12 interaktywnych narzędzi client-side (Zero-Backend Canvas / Pixel Analysis)  
**Status końcowy:** **PASS** — `npm run check` (**0 błędów, 0 ostrzeżeń**), `npm test` (**226/226 PASS**), `npm run build` (**2 051 stron**), `npm run audit` (**0 błędów, Global CSS 36.2 KB bez zmian**).

---

## 1. Podsumowanie wykonawcze (Executive Summary)

Przeprowadzono pełny audyt statyczny i architektoniczny wszystkich **12 interaktywnych narzędzi** w `prettyscreens.com` w trzech wymiarach:

1. **Bezpieczeństwo (XSS, uploady, ObjectURL, DoS pamięci):**
   - **Krytyczne / Wysokie znaleziska naprawione:**
     - **11/11 narzędzi z uploadem lokalnym** akceptowało ogólne `accept="image/*"` i `file.type.startsWith('image/')` bez limitu rozmiaru i bez kontroli rozdzielczości po dekodowaniu — przepuszczało to pliki **`image/svg+xml`** (ryzyko aktywnego skryptu / parser quirks) oraz **bomby dekompresyjne (>80 MP / >16 384 px)** mogące zawiesić zakładkę (OOM).
     - **2 permanentne wycieki pamięci `URL.createObjectURL`** (`desktop-icon-organizer.astro`, `depth-effect-crop-checker.astro`), w których URL-e wgranych plików **nigdy** nie były zwalniane przez `URL.revokeObjectURL`; kolejne 2 narzędzia (`CalendarMakerApp.astro`, `dual-splitter.ts`) nie zwalniały obiektu przy `pagehide`, a 5 narzędzi akumulowało kolejne wgrane bloby aż do zamknięcia karty zamiast zwalniać poprzedni natychmiast przy podmianie.
     - **Niekompletna sanityzacja parametrów URL (`?slug=`, `?w=`, `?h=`, `?label=`, `?bg=`, `?preset=`) i `innerHTML`**: m.in. `custom-cropper.ts` escapował jedynie znak `"` w `s.label` oraz przyjmował niesprawdzony `?label=` / `?slug=`, a część narzędzi przekazywała nieoczyszczone `?bg=` / `?preset=`.
2. **Dostępność (WCAG 2.1 AA, klawiatura, Light Mode, mobile 360px):**
   - **Błędy kontrastu w Light Mode (`html[data-theme='light']`):**
     - W `desk-rgb-theme-matcher.astro` blok kodu `.dr-code` renderował jasnoszary tekst na jasnym tle (~1.7:1 — krytyczny błąd kontrastu), a pastelowe badge WCAG/mode miały kontrast 1.25–1.9:1.
     - W `multi-monitor-cropper.astro` i `monitor-resolution-finder.astro` pastelowe etykiety ostrości/Retina nie miały ciemniejszych tokenów dla motywu jasnego.
   - **Usunięty focus ring:** w `src/styles/tools.css` reguła `.split-picker-search:focus { outline: none; }` usuwała wskaźnik fokusu klawiatury bez pełnego zamiennika WCAG AA.
   - **Brak obsługi klawiatury na płótnie Canvas:** `#cc-canvas` (`multi-monitor-cropper`) oraz `#dep-canvas` (`depth-effect-crop-checker`) pozwalały przesuwać kadr wyłącznie myszą/dotykiem — dodano `tabindex="0"`, `aria-label` z instrukcją, widoczny `:focus-visible` oraz pełną nawigację strzałkami (Shift = większy skok), `+`/`-` (zoom) i `0` (reset).
   - **Błąd Astro scoped CSS w `multi-monitor-cropper.astro`:** elementy renderowane dynamicznie przez JS (`.cc-screen-row*`, `.cc-screen-dl-btn`, `.cc-input`, `.cc-select`, `.cc-rm-btn`) nie miały `:global(...)`, co łamało style wierszy ekranów i układ na wąskich ekranach.
   - **Ochrona przed poziomym overflow na 360px:** dodano `min-width: 0; max-width: 100%;` w gridach/kartach narzędzi (`desk-rgb-theme-matcher`, `multi-monitor-cropper`, `monitor-resolution-finder`, `tools.css` dla Vision Board).
3. **Wydajność (rozmiar JS, główny wątek, Canvas VRAM):**
   - Wprowadzono lekki współdzielony moduł [`src/lib/tool-hardening.ts`](src/lib/tool-hardening.ts) — w buildzie produkcyjnym waży zaledwie **3.0 KB raw / 1.5 KB gzip** i jest współdzielony między narzędziami.
   - **rAF coalescing (`createRafScheduler`)** na zdarzeniach `pointermove` / `wheel` / `input` w narzędziach z ciężkim przerysowywaniem Canvas (eliminacja synchronicznych redrawów 120–240 Hz).
   - **Eliminacja DOM thrashingu podczas przeciągania** w `custom-cropper.ts` (cache sygnatury `lastDlSignature` zapobiega przebudowie `innerHTML` przycisków pobierania w każdej klatce drag/pan).
   - **`requestIdleCallback` + `yieldToMain()`** dla ciężkich analiz pikseli (`amoled-checker.ts` do 16.7 MP, ekstrakcja palet i eksporty 4K/PNG/WebP), aby UI i przycisk statusu nie zamarzały.
   - **Natychmiastowe zwalnianie buforów offscreen Canvas (`releaseCanvas`)** po każdym eksporcie i analizie pikseli (`width = 0; height = 0`), redukując szczytowe zużycie VRAM/RAM na urządzeniach mobilnych.

---

## 2. Wspólny moduł bezpieczeństwa i wydajności: `src/lib/tool-hardening.ts`

Centralny, zero-dependency moduł TypeScript (**3.0 KB raw / 1.5 KB gzip** w `dist/_astro/tool-hardening.*.js`) eksportujący:

| Grupa | Eksportowane symbole | Zabezpieczenie / Rola |
| --- | --- | --- |
| **Limity uploadu** | `MAX_LOCAL_IMAGE_BYTES` (`25 MB`), `MAX_IMAGE_EDGE_PX` (`16384`), `MAX_IMAGE_TOTAL_PIXELS` (`80 MP`), `ALLOWED_IMAGE_MIME_TYPES`, `SAFE_IMAGE_ACCEPT` | Ścisła biała lista rastrów (`png`, `jpeg`, `jpg`, `webp`, `avif`, `gif`); bezwarunkowa blokada `image/svg+xml` (`.svg`/`.svgz`) oraz bomb dekompresyjnych. |
| **Walidacja plików** | `validateLocalImageFile(file)`, `validateDecodedImageDimensions(w, h)` | Odrzuca puste pliki, >25 MB, SVG, nieobsługiwane MIME/rozszerzenia oraz zdekodowane obrazy >16 384 px lub >80 MP z czytelnym komunikatem dla użytkownika. |
| **Sanityzacja XSS / URL** | `escapeHtml`, `sanitizeSlugParam`, `sanitizeLabelParam`, `sanitizePixelDimParam`, `sanitizeSafeUrl`, `sanitizeDownloadFilename` | Pełne escapowanie 5 znaków HTML (`& < > " '`), ścisła walidacja `?slug=`/`?bg=`/`?preset=` (`^[a-z0-9][a-z0-9-]{0,119}$`), `?w=`/`?h=` (clamp + NaN-safe), blokada `javascript:` / `data:` / `vbscript:` / `//host`, czyszczenie nazw pobieranych plików. |
| **Zarządzanie pamięcią** | `createObjectUrlManager()`, `triggerSafeBlobDownload(blob, filename)`, `releaseCanvas(canvas)` | Automatyczne `URL.revokeObjectURL` przy podmianie slotu i zdarzeniu `pagehide`; bezpieczne pobieranie bloba z opóźnionym `revokeObjectURL` (1500 ms); zerowanie buforów offscreen Canvas. |
| **Płynność głównego wątku** | `createRafScheduler(fn)`, `yieldToMain()` | Koalescencja klatek `requestAnimationFrame` z bezpiecznym `.cancel()` na `pagehide`; oddawanie sterowania przeglądarce przed ciężkim `toBlob` / `getImageData`. |

---

## 3. Macierz audytu wszystkich 12 narzędzi

| # | Narzędzie / Ścieżka | Pliki źródłowe | Bundle JS (raw / gzip) | Bezpieczeństwo (URL / Upload / ObjectURL) | WCAG AA (Klawiatura / Kontrast / 360px) | Wydajność (rAF / Idle / Canvas VRAM) | Status |
| - | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Wallpaper Maker** (`/create/`) | `Maker.astro`, `maker.ts` | 43.4 KB / 15.0 KB | Ścisły `accept`, `validateLocalImageFile`, `validateDecodedImageDimensions` w `loadLocalFile` | Focus-visible, czytelne etykiety kontrolek i podglądu | Zwalnianie canvasów eksportu, kontrolowane rozmiary | **HARDENED** |
| 2 | **Custom Multi-Monitor Studio** (`/tools/multi-monitor-cropper/`) | `multi-monitor-cropper.astro`, `custom-cropper.ts` | 26.6 KB / 9.3 KB | Pełne `escapeHtml` + `sanitizeSlugParam` / `sanitizeLabelParam` / `sanitizePixelDimParam` / `sanitizeSafeUrl`; walidacja plików/pikseli; `createObjectUrlManager`; `triggerSafeBlobDownload` | Naprawione `:global(...)` dla dynamicznych wierszy; Light Mode WCAG AA dla sharpness badge; `tabindex="0"` + strzałki/`+`/`-`/`0` + `:focus-visible` na `#cc-canvas`; `min-width: 0` 360px | `createRafScheduler` (drag/wheel/suwaki), `lastDlSignature` cache (zero DOM thrashingu 60fps), `yieldToMain`, `releaseCanvas` | **HARDENED** |
| 3 | **Desk RGB & OS Theme Matcher** (`/tools/desk-rgb-theme-matcher/`) | `desk-rgb-theme-matcher.astro`, `desk-rgb-matcher.ts` | 20.4 KB / 7.2 KB | `sanitizeSlugParam`, `sanitizeSafeUrl`, `sanitizeDownloadFilename`, walidacja uploadu/pikseli, `createObjectUrlManager`, `triggerSafeBlobDownload` | Naprawiony krytyczny kontrast `.dr-code` w Light Mode (`#0d1117` + `#e2e8f0`) oraz tokeny Light Mode dla `.dr-mode-pill` i `.dr-wcag-pill`; `min-width: 0` dla 360px | `yieldToMain` przed analizą i eksportem karty 1200×675, `releaseCanvas` na obu offscreen canvasach | **HARDENED** |
| 4 | **Monitor PPI & Resolution Finder** (`/tools/monitor-resolution-finder/`) | `monitor-resolution-finder.astro`, `monitor-resolution-finder.ts` | 22.8 KB / 8.6 KB | `sanitizeSlugParam` na `?preset=`, `sanitizeSafeUrl`, wspólny `escapeHtml` (brak uploadu plików) | Light Mode WCAG AA dla badge Retina (`#047857`, `#0369a1`, `#9a3412`), `var(--brand-link)` w `.mrf-pair-score`, `min-width: 0` 360px | `createRafScheduler` dla suwaka porównania Day/Night i dystansu oglądania | **HARDENED** |
| 5 | **Multi-Monitor Splitter** (`/tools/dual-monitor-splitter/`) | `DualSplitterApp.astro`, `dual-splitter.ts` | 30.7 KB / 10.4 KB | Ścisły `accept`, `validateLocalImageFile`, `validateDecodedImageDimensions`, czyszczenie `URL.revokeObjectURL` na błędzie, podmianie i `pagehide` | Naprawiony focus ring `.split-picker-search:focus-visible` w `tools.css`, poprawne `aria-label` | Bezpieczne zwalnianie obiektów przy zmianie tapet i eksporcie | **HARDENED** |
| 6 | **Lock Screen Preview** (`/tools/lock-screen-preview/`) | `lock-screen-preview.astro`, `lock-screen-preview.ts` | 12.2 KB / 4.5 KB | Ścisły `accept`, `sanitizeSlugParam` na `?bg=`, walidacja plików/pikseli, `createObjectUrlManager` | Czytelne etykiety i przełączniki OS, kontrastowy układ mobilny | `cancelAnimationFrame` na `pagehide`, lekkie renderowanie zegara | **HARDENED** |
| 7 | **Wallpaper Color Palette** (`/tools/wallpaper-color-palette/`) | `wallpaper-color-palette.astro`, `color-palette.ts` | 7.8 KB / 3.1 KB | Ścisły `accept`, `sanitizeSlugParam` na `?bg=`, walidacja plików/pikseli, `createObjectUrlManager`, `triggerSafeBlobDownload` | WCAG AA chipy palet i przycisk kopiowania z komunikacją statusu | `yieldToMain` przed k-means/ekstrakcją i eksportem PNG, `releaseCanvas` | **HARDENED** |
| 8 | **Calendar 2027 Maker** (`/calendar/`) | `CalendarMakerApp.astro` | 8.6 KB / 3.8 KB | Ścisły `accept`, `sanitizeSlugParam` na `?bg=`, walidacja plików/pikseli w `load()`, dodany `pagehide` z `URL.revokeObjectURL(customPhotoUrl)` | Poprawne `aria-label` pól formularza i układu kalendarza | Lekki skrypt (3.8 KB gzip), natychmiastowe sprzątanie blobów | **HARDENED** |
| 9 | **Vision Board 2027** (`/tools/vision-board-2027/`) | `vision-board-2027.astro`, `vision-board.ts` | 10.9 KB / 4.4 KB | Ścisły `accept`, walidacja każdego wgranego pliku przez `validateLocalImageFile`, per-slot `urlManager.replace(file, 'slot-' + idx)` + czyszczenie `imageCache` | Dodany `.vb-canvas:focus-visible` oraz `min-width: 0; max-width: 100%` w `tools.css` dla 360px | `yieldToMain` przed eksportem PNG wysokiej rozdzielczości | **HARDENED** |
| 10 | **AMOLED Black Checker** (`/tools/amoled-black-checker/`) | `amoled-black-checker.astro`, `amoled-checker.ts` | 7.2 KB / 3.0 KB | Ścisły `accept`, walidacja plików/pikseli, `createObjectUrlManager`, `triggerSafeBlobDownload` | Czytelny odczyt procentu `#000000` i etykiet dla obu motywów | `requestIdleCallback` dla pełnorozdzielczego pomiaru (`measureFullSize` do 16.7 MP), `yieldToMain`, `releaseCanvas` | **HARDENED** |
| 11 | **Desktop Icon Organizer** (`/tools/desktop-icon-organizer/`) | `desktop-icon-organizer.astro` | 6.0 KB / 2.6 KB | **Naprawiony krytyczny wyciek ObjectURL** (wcześniej brak `revokeObjectURL`); ścisły `accept`, walidacja plików/pikseli, `createObjectUrlManager`, `triggerSafeBlobDownload` | Pełne etykiety i kontrastowe kontrolki półek ikon | `createRafScheduler`, `yieldToMain`, `releaseCanvas` | **HARDENED** |
| 12 | **Depth Effect Crop Checker** (`/tools/depth-effect-crop-checker/`) | `depth-effect-crop-checker.astro` | 5.7 KB / 2.4 KB | **Naprawiony krytyczny wyciek ObjectURL** (wcześniej brak `revokeObjectURL`); ścisły `accept`, walidacja plików/pikseli, `createObjectUrlManager`, `triggerSafeBlobDownload` | Dodane `tabindex="0"` + strzałki/`+`/`-`/`0` + focus ring na `#dep-canvas`, instrukcja klawiaturowa | `createRafScheduler` dla `pointermove` i suwaków, `yieldToMain`, `releaseCanvas` | **HARDENED** |

> **Współdzielony chunk bazowy:** `dist/_astro/tool-hardening.*.js` — **3.0 KB raw / 1.5 KB gzip** (wczytywany przez narzędzia, zero wpływu na strony galerii tapet).  
> **Global CSS:** **36.2 KB** — **0.0 KB wzrostu** (wszystkie poprawki CSS zamknięto w lokalnych stylach stron i `src/styles/tools.css`).

---

## 4. Zestaw testów regresji bezpieczeństwa, pamięci i WCAG AA (`test/tool-hardening.test.mjs`)

Dodano 9 nowych testów jednostkowych i statycznych strażników regresji w [`test/tool-hardening.test.mjs`](test/tool-hardening.test.mjs):

1. `escapeHtml neutralizes all 5 HTML & attribute injection characters` — weryfikacja escapowania `& < > " '` przeciwko wektorom `<script>`, `onerror=`, wstrzykiwaniu atrybutów.
2. `sanitizeSlugParam blocks XSS, traversal, protocols, and oversized ?slug= / ?bg= / ?preset= inputs` — testy na payloadach `<img src=x onerror=alert(1)>`, `../../etc/passwd`, `javascript:alert(1)`, ciągach >120 znaków.
3. `sanitizeLabelParam and sanitizePixelDimParam block XSS & NaN/overflow payloads on ?w=, ?h=, ?label=` — blokada tagów/znaków kontrolnych, clamping pikseli (`320..16384`), obsługa `NaN`/`Infinity`/wartości ujemnych.
4. `sanitizeSafeUrl allows safe http/https/relative/blob URLs and blocks javascript:/data:/protocol-relative URLs` — blokada `javascript:`, `data:text/html`, `vbscript:`, `//evil.example`.
5. `sanitizeDownloadFilename strips path traversal and unsafe characters` — sanityzacja nazw eksportowanych plików PNG/WebP/JSON.
6. `validateLocalImageFile enforces strict raster MIME allowlist, blocks SVG, and caps size at 25 MB` — blokada `image/svg+xml`, `.svg`, `.svgz`, plików pustych (0 B), plików >25 MB i plików z oszukanym rozszerzeniem.
7. `validateDecodedImageDimensions allows 4K/5K/8K panoramas and blocks decompression bombs` — przepuszcza 4K (`3840×2160`), 8K (`7680×4320`), Triple 48:9 (`11520×2160`), odrzuca bomby `>16384 px` lub `>80 MP`.
8. `createObjectUrlManager immediately revokes replaced upload URLs with zero memory leaks` — symulacja wielokrotnych uploadów + `pagehide` z weryfikacją zerowej liczby aktywnych (niezwolnionych) `blob:` URL-i.
9. `All 12 interactive tools enforce raster upload guards, ObjectURL cleanup, and WCAG AA focus/contrast rules` — statyczny strażnik regresji skanujący wszystkie 12 narzędzi i `src/styles/tools.css` pod kątem braku `accept="image/*"`, obecności walidatorów, braku `outline: none` bez `:focus-visible` oraz obecności reguł kontrastu Light Mode.

---

## 5. Wyniki końcowej weryfikacji (Build, Testy, Audyt, Bezpieczeństwo)

Wszystkie kroki uruchomione po finalnych poprawkach (zakończone kodem `0`):

| Komenda | Wynik | Szczegóły |
| --- | --- | --- |
| `npm run check` | **PASS** | `Result (246 files): 0 errors, 0 warnings, 5 hints` |
| `npm test` | **PASS** | **226 / 226 testów PASS**, 0 FAIL (wzrost z 217 → +9 nowych testów hardeningu) |
| `npm run build` | **PASS** | **2 051 stron HTML** zbudowanych w `1m 45s` (`check-content` + Astro build) |
| `npm run audit` | **PASS** | `0 broken links, 0 img issues, 0 unsafe external links, 0 JSON-LD/security issues` |
| **Budżety wagowe** | **PASS** | **Global CSS: 36.2 KB** (bez zmian), `heaviest JS: 43.4 KB` (`Maker`), `Total CSS: 188.0 KB` |
| **Skan sekretów** | **PASS** | **0 kluczy API / tokenów / plików `.env`** w zmodyfikowanych i nowych plikach |
