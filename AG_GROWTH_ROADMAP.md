# PrettyScreens — Audyt Wad/Zalety funkcji „WOW” i Growth Roadmapa

Data: **2026-12-25** · Branch: `ag-mockup-preview-and-packs` (oparty na `ag-triple-monitor-seo` + `origin/main` Drip-Feed #18 `a3a8bfa`)

---

## 1. Przegląd wdrożonych funkcji „WOW”

| Funkcja | Lokalizacja w kodzie | Cel biznesowy |
| :--- | :--- | :--- |
| **Live Interactive Mockup Preview** | `DevicePreview.astro`, `Palette.astro`, `wallpaper-preview.ts`, `wallpaper-page.ts`, `wallpaper.css` | Podniesienie czasu na stronie (dwell time), spadek pogo-stickingu, natychmiastowy podgląd na sprzęcie użytkownika (*Original / iPhone Lock & Icons z widgetami / Desktop macOS & Windows 11 / Dual 32:9 / Triple 48:9*). |
| **AMOLED True Black % Battery Saver Score** | `scripts/compute-amoled-scores.mjs`, `src/data/amoled-scores.json`, `src/lib/amoled-score.ts`, `WallpaperCard.astro`, `[slug].astro`, `amoled.astro` | Twardy, mierzalny wyróżnik SEO i zaufania (zbadano 457 ciemnych tapet piksel po pikselu: **88 tapet ≥ 20% True Black**, w tym **37 Ultra Saver ≥ 70%** i **58 True AMOLED ≥ 45%** przy progu `#000000` / luminancja < 3%). |
| **Desk LED / Color HEX Match Filter** | `src/lib/color-match.ts`, `Grid.astro`, `grid.ts`, `search.astro`, `search.ts`, `search-index.json.ts` | Przechwycenie niszy „desk setup / Govee / Philips Hue / Nanoleaf / RGB LED” dzięki percepcyjnemu dopasowaniu **CIELAB $\Delta E$** (po kolorze głównym + całej 5-kolorowej palecie) z udostępnialnymi linkami `?hex=00e5ff`. |
| **Complete Setup Packs Showcase & Monetization UI** | `src/lib/setup-packs.ts`, `src/pages/packs.astro`, `src/site.config.mjs` (`packsEnabled`, `packsStoreUrl`) | Spójna prezentacja 6 gotowych zestawów Multi-Device (*4K Desktop + Dual 32:9 / Triple 48:9 + Phone Lock Screen + kopiowalna paleta HEX*) gotowa pod Lemon Squeezy i Ko-fi bez reklam display na stronie konwersji. |
| **Generator pionowych pinów 2:3 na Pinterest** | `scripts/generate-pinterest-pins.mjs` (`npm run pins:generate`) | Masowe tworzenie estetycznych pinów `1000×1500` px (mockup iPhone Lock Screen lub 1/2/3 monitorów z ramkami + zbliżenie 100% + paleta HEX + odznaka OLED) w kilka sekund bez płatnych narzędzi typu Canva/Figma. |

---

## 2. Szczegółowy audyt wad i zalet (Zalety vs Wady / Ryzyka)

### A. Live Interactive Mockup Preview na każdej stronie tapety
- **Zalety:**
  - **Natychmiastowy efekt „WOW” bez ciężkiego JS/Canvas:** wszystkie ramki urządzeń (iPhone Dynamic Island + zegar/data/widgety, macOS menu bar + dock, Windows 11 pasek zadań, Dual 32:9 z fizyczną ramką pośrodku, Triple 48:9 z dwiema ramkami na 33.3% i 66.6%) działają w czystym CSS + kilkanaście linii JS. Zero obciążenia LCP i INP.
  - **Bezpieczeństwo SEO:** nakładki z zegarem/widgetami mają `aria-hidden="true" data-nosnippet`, więc Google nie zaindeksuje fałszywych tekstów typu „09:41 / 21°” w snippetach SERP.
  - **Wyższy dwell time i mniejszy bounce rate:** użytkownik testuje tapetę na swoim OS (macOS vs Windows) i układzie monitorów jeszcze przed kliknięciem Download.
- **Wady i ograniczenia:**
  - **Budżet `wallpaper.css`:** plik `_slug_.css` jest blisko limitu `25.0 KB` — każda kolejna rozbudowa mockupów będzie wymagała refaktoru lub przeniesienia stylów niszowych pod dedykowany arkusz.
  - **Uproszczone proporcje podglądu panoram na mobile:** na wąskim ekranie telefonu podgląd `Triple 48:9` jest bardzo niski wizualnie (proporcja 5.33:1) — warto w kolejnej iteracji dodać przycisk „Obróć / Powiększ w lightboxie” również dla trybu 48:9.
  - **Brak podglądu Depth Effect (nachodzenia szczytu na zegar) bezpośrednio na stronie tapety** — pozostaje w dedykowanym narzędziu `/tools/depth-effect-crop-checker/` (dobre rozdzielenie, ale można dodać link kontekstowy dla tapet pionowych).

### B. „AMOLED True Black % Battery Saver Score”
- **Zalety:**
  - **Prawdziwy pomiar pikselowy, nie marketing:** `scripts/compute-amoled-scores.mjs` analizuje realne piksele (`#000000` oraz luminancja BT.709 < 3%) i zapisuje wyniki w lekkim pliku `src/data/amoled-scores.json` (`8.7 KB`), bez modyfikacji wygenerowanych pól JSON tapet.
  - **Zero opóźnienia (SSR) + fallback na żywo:** karty i strony tapet wyświetlają wynik od razu w HTML (0 CLS, 0 czekania na canvas), a nowe tapety przed ponownym odpaleniem `npm run compute:amoled` automatycznie wyliczają wynik lokalnie w przeglądarce tym samym wzorem `< 3%`.
  - **Wysoka klikalność w galeriach:** szmaragdowa odznaka `91% OLED` przy miniaturze od razu wyróżnia prawdziwe tapety OLED od zwykłych ciemnoszarych grafik.
- **Wady i ograniczenia:**
  - **Konieczność okresowego uruchamiania `npm run compute:amoled`:** po każdej nowej paczce Drip-Feed warto uruchomić skrypt (trwa ~8 s), aby nowe tapety AMOLED miały odznakę już w SSR na kartach galerii (bez tego wynik pojawi się tylko po otwarciu podstrony tapety przez fallback JS).
  - **Szacunkowy charakter „OLED battery saved” (`tb × 0.6`):** realna oszczędność baterii zależy od jasności ekranu (przy 100% jasności OLED oszczędza ~55–63%, przy 30% jasności bliżej ~20–30%). Warto konsekwentnie utrzymywać znak przybliżenia `~` w UI (już wdrożone).
  - **Pomiar z miniatury WebP przy braku lokalnych oryginałów:** kompresja stratna WebP potrafi lekko zaniżyć dokładne `#000000` (np. do `#010101`), dlatego próg `< 3%` luminancji jest kluczowy — eliminuje artefakty kompresji i daje stabilny wynik.

### C. Filtr „Desk LED / Color HEX Match” (CIELAB $\Delta E$)
- **Zalety:**
  - **Percepcyjna dokładność (CIELAB $\Delta E$):** w przeciwieństwie do naiwnego porównania RGB, przestrzeń Lab odzwierciedla widzenie ludzkiego oka — wybór `#00E5FF` (Cyber Cyan) trafia w ciemne tapety z turkusowymi/cyjanowymi akcentami w całej 5-kolorowej palecie, a nie tylko jednolicie jasnoniebieskie tła.
  - **Sortowanie po najlepszym dopasowaniu + shareable URL (`?hex=00e5ff`):** idealne pod posty na Reddicie (`r/battlestations`, `r/desksetup`) i Pinterest (*„Tapety pod ciepłe ledy 2700K”*).
  - **Działanie w 100% lokalnie (0 kosztów serwera, 0 ms opóźnienia API).**
- **Wady i ograniczenia:**
  - **Minimalny wzrost wagi `/cards-all/` i `search-index.json`:** każda karta w trybie filtrowania przenosi atrybut `data-hexes` (ok. 30 bajtów przed kompresją), a `search-index.json` ma opcjonalną tablicę `palette`. Wymaga monitorowania budżetu `/cards-all/` (`≤ 150 KB` brotli) przy wzroście katalogu powyżej 1 500 tapet.
  - **Stały próg $\Delta E \le 36$:** dla bardzo rzadkich, nasyconych kolorów (np. jaskrawa limonka `#CCFF00`) w wąskich kategoriach wynik może zwrócić niewiele tapet. W kolejnej iteracji można dodać suwak „Tolerancja koloru (Ścisłe / Szersze)” lub automatyczne sugerowanie najbliższych 6 dopasowań przy 0 wynikach.
  - **Widoczność wewnątrz panelu „Filters”:** filtr jest elegancki i nie zaśmieca hero, ale na stronie głównej wymaga 1 kliknięcia w „Filters” — warto dodać dedykowany chip/skrót „Match Desk LED” na stronie `/color/` i w poradnikach RGB.

### D. Complete Setup Packs Showcase & Monetization UI (`/packs/`)
- **Zalety:**
  - **Wyższa średnia wartość zamówienia (AOV):** zamiast sprzedawać pojedyncze tapety po `$4`, strona `/packs/` naturalnie sprzedaje wizję kompletnego ekosystemu (*4K Desktop + Dual 32:9 / Triple 48:9 + iPhone Lock Screen + kod HEX do LED-ów*) w przedziale `$9–$29`.
  - **Zero reklam display (`noAds`) i zero ciężkich skryptów sklepu:** konwersja nie jest rozpraszana banerami za `$0.02`, a checkout Lemon Squeezy działa jako natywny link `<a>` (`0 KB` dodatkowego JS).
  - **Sterowanie z jednego miejsca (`src/site.config.mjs`):** flagi `packsEnabled`, `packsStoreUrl`, `premiumEnabled` i `supportUrl` pozwalają włączać/wyłączać ekspozycję i monetyzację jednym commitem bez przebudowy szablonów.
  - **Darmowa wartość od dnia 1:** nawet zanim podepniesz Lemon Squeezy (`buyUrl: ''`), wszystkie 6 zestawów jest w 100% użytecznych (darmowe linki do 3 ekranów + kopiowalne palety HEX + link „Match LED in gallery”), więc strona już buduje SEO i backlinki.
- **Wady i ograniczenia:**
  - **Na razie 1 natywny zestaw `48:9` (reszta `32:9`):** do czasu publikacji Drip-Feed #19 (4× `7680×1440`) tylko paczka *Desert Sunset* ma natywną panoramę `48:9`.
  - **Brak 1-klikowego „Download Free ZIP (3 screens)” po stronie klienta:** obecnie darmowy użytkownik otwiera 3 osobne strony tapet (co z drugiej strony zwiększa liczbę odsłon/sesję i szanse na zapis w zakładkach, a 1-klikowy ZIP zostaje silnym wyróżnikiem płatnych pakietów Lemon Squeezy!).

### E. Generator pionowych Pinów 2:3 (`scripts/generate-pinterest-pins.mjs`)
- **Zalety:**
  - **Jakość studyjna bez headless Chrome:** `sharp` + precyzyjny SVG generują piny `1000×1500` px (65–180 KB) w ~1–2 sekundy na tapetę, z automatycznym łamaniem tytułów, kontrastowym CTA i dopasowaniem ramki (iPhone / 16:9 / 32:9 / 48:9 + zbliżenie 100%).
  - **Elementy o najwyższym wskaźniku „Save” na Pinterest:** na Pinterest najwięcej zapisów generują piny łączące *mockup na urządzeniu + widoczną paletę HEX + jasną etykietę rozdzielczości* (`48:9`, `91% OLED`, `4K`).
  - **Działa zarówno z lokalnym dyskiem, jak i bezpośrednio z R2 (`--remote`).**
- **Wady i ograniczenia:**
  - **Zależność od fontów systemowych (Linux/Windows):** w kontenerze Linux używany jest `Liberation Sans / DejaVu Sans` (wygląda bardzo czysto), ale dla 100% identycznego brandingu na każdym systemie warto w przyszłości podpiąć lokalny font TTF (`Inter`) przez `fontconfig` lub `@font-face` / `resvg`.
  - **Obecny kanał `/pinterest.xml` wskazuje na stary `pin.jpg` (prosty pasek):** aby nowe piny mockupowe weszły automatycznie do kanałów RSS Pinterest, właściciel musi wygenerować paczkę nowych pinów lokalnie (np. dla top 50–100 tapet) i wgrać je na Cloudflare R2 (nadpisując `pin.jpg` lub dodając `pin-mockup.jpg` i przełączając ścieżkę w `pinterest-feeds.ts`).

---

## 3. Macierz wpływu na kluczowe metryki (KPI)

| Funkcja | Czas na stronie | Ruch Pinterest | SEO Long-Tail | Konwersja Packów / Ko-fi | Ryzyko wydajności |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Live Mockup Preview (iOS / macOS / Win / 32:9 / 48:9)** | **+++** | + | + | **++** | Niskie (czysty CSS) |
| **AMOLED True Black % Score** | **++** | **++** | **+++** (`true black %`, `battery saver`) | **++** | Zerowe (SSR `8.7 KB`) |
| **Desk LED / Color HEX Match** | **+++** | **++** | **++** (`desk setup color match`) | **++** | Niskie (klient Lab $\Delta E$) |
| **Complete Setup Packs (`/packs/`)** | **++** | **+++** | **++** (`matching setup packs`) | **+++** | Zerowe (scoped CSS, `noAds`) |
| **Pinterest 2:3 Pin Generator** | + | **+++** | + (linki + brand search) | **++** | Zerowe (skrypt offline) |

---

## 4. Growth Roadmapa — plan kolejnych kroków (30 / 60 / 90 dni)

### Tydzień 1–2 (Natychmiastowy efekt przy zerowym koszcie)
1. **Wygeneruj pierwsze 30–50 pinów mockupowych** dla topowych tapet (wszystkie 6 zestawów z `/packs/`, najmocniejsze `AMOLED Ultra Saver ≥ 80%`, `32:9` oraz `48:9`):
   ```bash
   npm run pins:generate -- --limit 40 --remote --out ./pinterest-batch-1
   ```
   Wrzuć po 5–10 pinów dziennie na dedykowane tablice Pinterest (*48:9 Triple Monitor Setups*, *True Black AMOLED Battery Saver*, *Desk Setup Color Palettes*) z linkami do `/packs/`, `/amoled/` i konkretnych stron tapet.
2. **Drip-Feed #19 (4× natywne `7680×1440` `48:9`):** natychmiast odblokuje `/resolution/5760x1080/` i `/resolution/7680x1440/` oraz pozwoli dodać kolejne 2–3 paczki `48:9` do `src/lib/setup-packs.ts` (np. *Sim-Racing Night Pass 48:9*, *AMOLED Deep Space 48:9*). Po publikacji uruchom `npm run compute:amoled`.
3. **Włącz Ko-fi (`SITE.supportUrl`):** natychmiast pojawi się na `/packs/`, w stopce i pod pobieraniem na stronach tapet.

### Dni 15–45 (Start sprzedaży pakietów na Lemon Squeezy)
4. **Spakuj 3 pierwsze płatne paczki na Lemon Squeezy:**
   - **AMOLED Ultra Saver Bundle** (10 topowych tapet ≥ 80% True Black + wersje 4K & Phone, bezstratne PNG) — **`$12`**,
   - **Triple Monitor 48:9 Flagship Pack** (6–8 natywnych `7680×1440` / `11520×2160` + warianty z gotowymi wycięciami L/C/R z kompensacją ramek) — **`$19–$24`**,
   - **Complete All-Access Studio Bundle** (wszystkie zestawy z `/packs/` + 18 pozycji z `/premium/`) — **`$39`**.
5. **Wpisz linki checkout** w `SETUP_PACKS[].buyUrl`, `SITE.packsStoreUrl` oraz `src/content/premium/*.json` i przełącz `SITE.premiumEnabled: true`.

### Dni 45–90 (Skalowanie ruchu i retencji)
6. **Generator pinów dla całych Setup Packów (Multi-Device Pin):** rozszerz `scripts/generate-pinterest-pins.mjs` o tryb `--style pack` renderujący na jednym pinie `1000×1500` wszystkie 3 ekrany z `/packs/` + 5-kolorową paletę HEX (ogromny potencjał wirusowy na Pinterest i `r/battlestations`).
7. **Automatyczna aktualizacja `pin.jpg` w pipeline publikacji:** zintegruj `generate-pinterest-pins.mjs` ze skryptem `scripts/process-image.mjs`, aby każda nowa tapeta z Drip-Feed od razu dostawała estetyczny pin mockupowy na R2 dla kanałów RSS `/pinterest-*.xml`.
8. **Dedykowane strony lądowania pod presety Desk LED:** jeśli z Google Search Console / Cloudflare Web Analytics zobaczysz ruch na `?hex=`, rozważ statyczne podstrony lub sekcję na `/color/` typu *„Warm 2700K Desk Wallpapers”*, *„Cyber Cyan RGB Desk Wallpapers”*.
9. **Weryfikacja i merge do `main`:**
   ```bash
   git fetch origin
   git log --oneline origin/ag-mockup-preview-and-packs..origin/main
   # Jeśli na main wpadły nowe paczki Drip-Feed, włącz je bezpiecznie przed mergem:
   git checkout ag-mockup-preview-and-packs
   git merge origin/main
   npm run check && npm test && npm run build && npm run audit
   ```
   Następnie zmerguj przez Pull Request do `main` (Cloudflare Workers automatycznie opublikuje produkcję).
