# PrettyScreens.com — Raport Inteligencji Popytowej, Audyt Serwisu i Strategia Fabryki Tapet (2025–2026)

> **Data analizy:** 2026-12-25 | **Branch:** `ag-demand-research` (baza: `origin/wip-sync`)  
> **Artefakt produkcyjny:** [`scripts/wallpaper-factory/bestseller_blueprints.json`](scripts/wallpaper-factory/bestseller_blueprints.json) (200 zwalidowanych blueprintów: Phone 9:16/19.5:9, Desktop 4K 16:9, Ultrawide 21:9, Dual Monitor 32:9, Triple Monitor 48:9 — zero tabletów).

---

## 1. Streszczenie wykonawcze (Executive Summary)

`prettyscreens.com` ma obecnie **wyjątkowo mocne fundamenty inżynieryjne i SEO** (statyczny Astro + Cloudflare R2 z AVIF/WebP, zautomatyzowana bramka jakości [`scripts/qa-wallpaper.mjs`](scripts/qa-wallpaper.mjs), 84 poradniki z FAQ, 13 narzędzi przeglądarkowych zero-upload, 38 kolekcji i kanały RSS dla Pinteresta), ale **podaż tapet i monetyzacja odstają od realnego popytu rynkowego 2025–2026**.

Kluczowe fakty z audytu kodu i katalogu (stan na `origin/wip-sync`):
- **Dokładny stan katalogu:** `1 179` plików JSON w `src/content/wallpapers/`, z czego **`393` wycofano** w [`src/data/retired.json`](src/data/retired.json) — serwis wyświetla dokładnie **`786` aktywnych tapet** (`748` głównych w galerii browse + `38` motywacyjnych).
- **Zero (0) tapet Triple Monitor 48:9 (`7680×1440` / `5760×1080`)** — mimo że istnieją już gotowe strony [`src/lib/resolutions.ts`](src/lib/resolutions.ts) (`/resolution/7680x1440/` i `/resolution/5760x1080/`), narzędzie [`/tools/triple-monitor-splitter/`](src/pages/tools/triple-monitor-splitter.astro) oraz poradnik `triple-monitor-wallpaper-setup-guide.md`. Obie strony rozdzielczości nie budują się dziś w ogóle (próg `minMatches: 4`), blokując darmowy ruch o niemal zerowej konkurencji.
- **Krytyczne luki formatowo-tematyczne:** `0` tapet 21:9 OLED/AMOLED, `0` tapet 32:9 w kategorii `abstract`, tylko `2` w 32:9 `minimal`, `0` tapet z tagami `liquid-glass` i `depth-effect` (największy trend iOS 26 w latach 2025–2026), `0` tapet w paletach deweloperskich (`nord`, `gruvbox`, `catppuccin`, `tokyo-night`, `everforest`), `0` map topograficznych/Bauhaus/cutting-mat, `0` tapet gouache/lo-fi/pixel-art.
- **Przesycenie sezonem zimowym:** aż **`35,3%` katalogu głównego** (`264 / 748` tapet) ma motywy zimowe/śnieżne/świąteczne (podczas gdy `spring` = 12, `summer` = 14, `autumn` = 21). Na telefonach zima stanowi ponad 40% zasobów.
- **Niedobór kolorów o najwyższym CTR na Pintereście:** `purple` ma tylko `17` aktywnych tapet (`2,2%`), `pink` — `22` (`2,8%`), `red` — `31` (`3,9%`), `green` — `42` (`5,3%`), przy dominacji `blue` (`210`) i `orange` (`163`).
- **Monetyzacja = 0 aktywnych kanałów:** w [`src/site.config.mjs`](src/site.config.mjs) wyłączone są `adsenseClient`, `premiumEnabled: false`, `supportUrl`, `newsletterUrl` i `affiliateTag`. W `src/content/premium/` czeka 18 gotowych pozycji (3 serie po 6 sztuk za `$4`/szt.), wszystkie z pustym `buyUrl`.

**Rozwiązanie dostarczone w tym raporcie:**
1. Strategia pozycjonowania **„Zero AI Slop · Curated Studio-Grade Wallpapers”** dopasowana do oczekiwań społeczności Reddit, Pinterest i nabywców paczek Gumroad/Etsy.
2. **200 zwalidowanych blueprintów bestsellerów** w [`scripts/wallpaper-factory/bestseller_blueprints.json`](scripts/wallpaper-factory/bestseller_blueprints.json) — w tym **12 spójnych 5-formatowych pakietów „Complete Setup Packs” (60 tapet)** i **140 unikalnych tapet standalone**, zaprojektowanych dokładnie pod progi [`scripts/qa-wallpaper.mjs`](scripts/qa-wallpaper.mjs) i reguły [`scripts/check-content.mjs`](scripts/check-content.mjs).
3. Konkretna mapa rozwoju UX (Live Mockup Preview iOS 26 Liquid Glass / Depth Effect + Dual/Triple bezel preview) i plan szybkiego uruchomienia monetyzacji (Complete Setup Packs + Affiliate w poradnikach sprzętowych + AdSense + Pinterest RSS).

---

## 2. Głęboki research popytu w internecie (2025–2026)

### 2.1. Gdzie i czego naprawdę szukają użytkownicy? (Mapa kanałów)

| Kanał / Społeczność | Dominujące formaty | Motywy z Top 1% pobrań / zapisów / sprzedaży | Główne punkty bólu użytkowników |
| :--- | :--- | :--- | :--- |
| **Reddit `r/iOSsetups` & `r/iphonewallpapers`** | 9:19.5 / 9:16 (`1290×2796`, `1320×2868`, `1440×3120`) | **iOS 26 Liquid Glass** (półprzezroczysty zegar i ikony), **3D Spatial Wallpapers**, **Depth Effect** (wyraźny szczyt/obiekt zachodzący na powiększony zegar na 30–36% wysokości), minimalistyczne szkło i natura o czystym górnym niebie. | Przeładowana góra zasłaniająca zegar; iOS „Extend Wallpaper” rozmywający zły aspect ratio; wysyp tandetnych obrazków AI z plastikowym połyskiem. |
| **Reddit `r/Amoledbackgrounds`** | Phone QHD+ (`1440×3120`), 4K OLED (`3840×2160`) | **Prawdziwa czerń `#000000` (55%–90%+ pikseli)** sprawdzana automatycznym botem; bioluminescencja (meduzy, koralowce), minimalizm kosmiczny (zaćmienia, kratery księżyca, planety z pierścieniami), kintsugi, czarne makro botaniczne/techniczne. | Zakaz AI (`No AI allowed`) wynika z zalewu obrazków z „podniesioną” ciemnoszarą czernią (`#151515` zamiast `#000000`) i kiczowatego świecącego neonu. |
| **Reddit `r/WidescreenWallpaper`, `r/ultrawidewallpapers`, `r/multiwall`** | 21:9 (`3440×1440`, `3840×1600`), 32:9 (`5120×1440`, **nowy hit: `7680×2160` 57" Neo G9**), 48:9 (`5760×1080`, `7680×1440`) | Ciemne panoramy OLED (eksplozja monitorów **QD-OLED 34" 21:9** i **49" OLED G9 32:9** w 2025–2026), minimalizm architektoniczny, hard sci-fi, nocne auta/JDM w deszczu, japońskie pejzaże, sim-racing 48:9. | **Reddit kompresuje dziś obrazy do agresywnego WebP** — użytkownicy desperacko szukają bezstratnych/wysokojakościowych plików natywnych; brak kadrów **bezel-safe** (ramka tnąca główny obiekt w połowie ekranu 32:9); brak natywnych tapet 48:9. |
| **Reddit `r/unixporn`, `r/macsetups`, `r/battlestations`** | 16:9 4K, 21:9, 32:9, 16:10 (MacBook) | **Spójne palety kolorystyczne** pod motyw systemu/terminala: **Gruvbox Material**, **Nord**, **Catppuccin Mocha**, **Everforest**, **Tokyo Night**; mapy topograficzne (pasujące do mat biurkowych), ciemny orzech/acoustic slats, brutalizm, minimalistyczne retro-tech. | Zbyt krzykliwe tapety męczące oczy przy 8–10h pracy; brak spokojnej lewej strefy pod ikony i okna; rozbieżność kolorystyczna między tapetą a motywem OS/LED-ami biurka. |
| **Pinterest & Lemon8 (Mobile + Aesthetic Desktop)** | 9:16 / 2:3 Piny, 16:9 Laptop | **Quiet Luxury / ciepłe neutrale** (trawertyn, len, tynk, beż), **Dark Academia & Cozy** (deszczowa biblioteka, kawiarnia, jesienna chata), **Japonia / Kyoto / Sakura / Fuji**, **kolorowe estetyki nastrojowe** (ciemny fiolet/lawenda, głęboki burgund/wino, szałwia/szmaragd, pudrowy róż), **malarstwo gouache / woodblock / lo-fi**, czarne koty minimal. | Płytki content, niskie rozdzielczości (rozmazane screenshoty z Pinteresta), znaki wodne i agresywne reklamy na stronach docelowych. |
| **Gumroad / Etsy / Patreon (Płatne paczki `$6–$15`)** | Multi-Device Bundles (Phone + Desktop + Ultrawide) | Bestsellery 2025–2026: **Fluted / Ribbed / Smoked Glass** (np. Digisentials *Glowtones*, *Smoked Glass*, *Glastic*), **Minimalist Blur / Matte Silk Waves / Sand Dunes** (Shevon Salmon *Float*, *Waves*, *Spline*, *Freeform*), **Tactile & Retro Hardware** (*Cutting Mat*, *Macintosh Duo*, *Walkman Cassette*, *Bauhaus Minimal*), **Cozy / Ghibli-vibe Dual & Super-Ultrawide Packs** (*Wildwood Glow*, *Whisker Woods*, *Dark Classic Burgundy*). | Kupujący nie chcą płacić `$4` za jedną tapetę; płacą chętnie `$9–$15` za **kompletny spójny zestaw** (wszystkie ekrany na biurku + telefon + zblurowany Home Screen + warianty kolorystyczne). |
| **Wallhaven & Steam Wallpaper Engine** | 4K 16:9, 21:9, 32:9 | Ciemny kontrastowy OLED, nastrojowa Japonia i deszczowe miasta, hard sci-fi / kosmos, minimalistyczne pejzaże górskie i oceaniczne, klasyczna motoryzacja (Porsche/JDM bez kiczu), klimatyczny pixel-art i ilustracje w stylu makoto/ghibli (bez naruszania IP!). | Trudność ze znalezieniem komercyjnie bezpiecznych, nienaruszających praw autorskich alternatyw dla anime/gier — stąd ogromna wartość oryginalnych, autorskich klimatów (painterly gouache, modern shin-hanga woodblock, crisp 16-bit pixel art). |

### 2.2. Anatomia „AI Slop” vs. Top 1% Pobrań

Analiza wątków na `r/wallpapers`, `r/iOSsetups`, `r/Amoledbackgrounds` i recenzji paczek pokazuje jednoznacznie: **użytkownicy nie nienawidzą technologii samej w sobie — nienawidzą rozpoznawalnej, leniwej estetyki „AI slop”**. Jeśli obraz ma dyscyplinę kompozycyjną, prawdziwą fizykę materiału i służy ekranowi (UI-first), jest chętnie pobierany i zapisywany.

#### 8 grzechów głównych „AI Slop” (natychmiastowe odrzucenie przez użytkownika)
1. **Plastikowy/woskowy połysk („wet plastic / soapy CGI”):** nienaturalnie gładkie powierzchnie bez mikro-tekstury (woda jak rtęć z taniego 3D, skały jak glina, rośliny jak silikon).
2. **Przekontrastowany HDR i radioaktywny neon (RGB clipping):** przesycone cyjanowo-magentowe „cyberpunki” i pomarańczowo-niebieskie zachody słońca wypalające oczy w nocy i niszczące matryce OLED.
3. **Przeładowany środek i góra kadru:** obiekt zajmuje 100% ekranu — na telefonie zasłania zegar i widgety, na desktopie sprawia, że białe podpisy ikon są nieczytelne.
4. **„Udawany” AMOLED (`#121418` zamiast `#000000`):** mgiełka, winieta albo szum podnoszą poziom czerni ponad próg wygaszenia pikseli OLED.
5. **Przecinanie głównego motywu ramką monitora (bezel split):** w 32:9 szczyt góry, maska samochodu lub planeta ląduje dokładnie na 50% szerokości (na łączeniu dwóch monitorów).
6. **Fałszywe 4K (miękki upscale 1080p→4K):** obrazek wygląda dobrze w miniaturze 600px, ale przy 100% zoomie na monitorze 27"/32" rozpada się na woskowe plamy.
7. **Artefakty i „bełkot AI”:** zniekształcone szyldy japońskie/angielskie, zdeformowane tablice rejestracyjne, krzywe linie architektury, niemożliwa geometria szyb i felg, losowe „magiczne iskierki”.
8. **Klonowanie tych samych schematów:** 50. identyczny świecący portal, 100. identyczna cyber-dziewczyna z kataną, 200. identyczna zimowa chatka.

#### 8 cech tapet z Top 1% pobrań (Standard PrettyScreens 2.0)
1. **Funkcjonalna przestrzeń negatywna (UI-First Framing):**
   - **Phone 9:16 / 19.5:9:** górne **34%** spokojne, o niskim gradiencie (`qa-wallpaper.mjs` `clockZone.grad < 9.5`, `edgePct < 25%`); dla trybu **iOS 26 Depth Effect** wyraźny kontur obiektu kończy się między **30% a 36%** wysokości.
   - **Desktop 16:9 / 21:9:** lewe **25%–30%** spokojne pod kolumnę ikon (`leftStrip.grad < 10.0`), główny akcent przesunięty w prawo/dolne dwie trzecie.
   - **Dual 32:9:** bezwzględnie **czysta strefa bezela `44%–56%`** (woda, mgła, niebo, cień albo celowy pion architektoniczny/siatka), dwa zbalansowane punkty ciężkości ok. `24–26%` i `74–76%`.
   - **Triple 48:9:** **czyste strefy bezeli `29%–37%` i `63%–71%`**, główny bohater w środkowym monitorze (`38%–62%`), a monitory boczne jako spokojne, nieodciągające uwagi skrzydła.
2. **Namacalna fizyczna mikro-tekstura (Anti-Wax):** porowaty trawertyn, włókno surowego lnu, szczotkowany anodyzowany tytan, ziarno filmu 35mm, ręcznie cięty papier bawełniany, faktura suchego pędzla gouache, precyzyjna siatka pikseli 16-bit (`hfRatio >= 0.49`, `topLap >= 9.0`).
3. **Zdyscyplinowana, spójna paleta barw (3–5 tonów):** zamiast „tęczowego HDR” — palety z realnego designu i systemów UI (Nord, Gruvbox, Catppuccin, Everforest, Tokyo Night, Quiet Luxury travertine, deep burgundy, smoked amethyst).
4. **Prawdziwa czerń OLED (`>=55%–82%` pikseli `RGB <= 10`)** na dedykowanych tapetach AMOLED/OLED — chroni matrycę przed wypalaniem i oszczędza baterię.
5. **Spójność Multi-Device (nie leniwy crop!):** ta sama scena i paleta skomponowana osobno dla 9:16, 16:9, 21:9, 32:9 i 48:9.
6. **Brak tekstu, logo i znaków towarowych:** zero śmieciowego napisu, zero ryzyka naruszenia IP (ponadczasowe sylwetki zamiast konkretnych emblematów marek czy postaci z filmów).
7. **Zgodność z trybem dziennym i nocnym:** niski kontrast męczący oczy (low-glare matte) dla tapet do pracy oraz czyste light-mode (trawertyn, len, perłowe szkło) dla jasnych stanowisk Apple/minimal.
8. **Natywna rozdzielczość w 1:1 bez artefaktów kompresji:** `1440×3120`, `3840×2160`, `3840×1600`, `5120×1440`, `7680×1440`.

---

## 3. Audyt obecnego katalogu `prettyscreens.com` i Gap Analysis

### 3.1. Rzeczywisty przekrój katalogu (786 aktywnych tapet)

*Uwaga metodologiczna: w folderze `src/content/wallpapers/` znajduje się `1 179` plików JSON, ale `393` z nich jest wycofanych w [`src/data/retired.json`](src/data/retired.json) (`noindex`, ukryte z galerii). Poniższy audyt dotyczy wyłącznie **`786` aktywnych tapet** (`748` głównych browse + `38` motywacyjnych).*

#### Macierz Kategoria × Format (786 aktywnych tapet)

| Kategoria | Razem | Phone (9:16 / 19.5:9) | Desktop (16:9) | Ultrawide (21:9) | Dual (32:9) | Triple (48:9) | Ocena pokrycia |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `nature` | **323** (41,1%) | 141 | 137 | 17 | 28 | **0** | Nadreprezentowana (zdominowana przez zimę!) |
| `minimal` | **93** (11,8%) | 34 | 53 | **4** | **2** | **0** | Silna w 16:9, głód w 21:9 / 32:9 / 48:9 |
| `architecture` | **89** (11,3%) | 26 | 32 | 10 | 21 | **0** | Dobra baza, brak 48:9 i cozy/academia |
| `dark` | **86** (10,9%) | 45 | 27 | **1** | 13 | **0** | **Krytyczna luka w 21:9 (1!) i 48:9 (0!)** |
| `space` | **55** (7,0%) | 21 | 25 | **3** | **6** | **0** | Bardzo wysoki popyt, zbyt mała podaż w UW/Dual/Triple |
| `abstract` | **41** (5,2%) | 15 | 25 | **1** | **0** | **0** | **Krytyczna luka: 0 w 32:9, 1 w 21:9, 0 w 48:9!** |
| `motivation` | **38** (4,8%) | 23 | 15 | 0 | 0 | 0 | Osobny pion (izolowany od galerii głównej) |
| `cars` | **37** (4,7%) | **9** | **11** | 8 | 9 | **0** | Zbyt mała skala; brak JDM/rally/motocykli/48:9 |
| `sports` | **24** (3,1%) | **8** | **11** | **4** | **1** | **0** | Minimalistyczny editorial sports ma duży potencjał na Pintereście |
| **RAZEM** | **786** | **322** | **336** | **48** | **80** | **0** | **Brak 48:9 blokuje 2 gotowe huby SEO!** |

#### Rozkład rodzin kolorystycznych (786 aktywnych tapet)

| Rodzina koloru | Aktywne tapety | Udział % | Popyt rynkowy (Pinterest / Reddit / Setupy) | Priorytet uzupełnienia |
| :--- | :---: | :---: | :--- | :--- |
| `blue` | 210 | 26,7% | Bardzo wysoki (evergreen) | Utrzymać (celować w Nord, Tokyo Night, Liquid Glass) |
| `orange` | 163 | 20,7% | Wysoki (ciepłe drewno / jesień / złoto) | Utrzymać (przekierować na Gruvbox, terakotę, orzech) |
| `black` | 162 | 20,6% | Ekstremalnie wysoki (AMOLED + OLED monitory) | **Rozbudować w 21:9, 32:9, 48:9** |
| `white` | 77 | 9,8% | Wysoki (Quiet Luxury, Apple light mode) | Umiarkowany wzrost (trawertyn, len, perła) |
| `gray` | 62 | 7,9% | Wysoki (brutalizm, tytan, minimal desk) | Umiarkowany wzrost (retro-tech, cutting mat) |
| `green` | **42** | **5,3%** | **Bardzo wysoki** (sage, Everforest, szmaragd, las) | **WYSOKI PRIORYTET (+21 blueprintów)** |
| `red` | **31** | **3,9%** | **Wysoki** (burgund/wino, japoński klon, rubin) | **WYSOKI PRIORYTET (+14 blueprintów)** |
| `pink` | **22** | **2,8%** | **Bardzo wysoki na Pintereście** (sakura, dusty rose, pastel) | **KRYTYCZNY PRIORYTET (+8 blueprintów)** |
| `purple` | **17** | **2,2%** | **Bardzo wysoki** (Catppuccin, ametyst, dark purple OLED) | **KRYTYCZNY PRIORYTET (+22 blueprinty, +129%!)** |

### 3.2. Analiza luk popytowych (Top 10 Gap Analysis)

| # | Luka popytowa (Nisza / Format) | Stan obecny na `prettyscreens.com` | Potencjał ruchu i konwersji | Jak ją domykają nasze 200 blueprintów |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Triple Monitor 48:9 (`7680×1440` / `5760×1080`)** | **0 tapet** (2 huby `/resolution/` martwe mimo gotowego kodu i splittera!) | **P0** — bardzo niska konkurencja w Google, wysoka intencja, użytkownicy z drogim sprzętem (wysoki RPM reklam + chęć zakupu paczek). | **+20 natywnych tapet `7680×1440`** (12 w Setup Packs + 8 standalone, wszystkie bezel-safe). Od razu ożywia oba huby rozdzielczości! |
| **2** | **Ultrawide 21:9 QD-OLED / Abstract / Dark** | **0** 21:9 OLED, **1** abstract, **1** dark (tylko 48 tapet 21:9 łącznie) | **P0** — monitory 34" QD-OLED to najdynamiczniejszy segment gaming+WFH 2025–2026. | **+35 natywnych tapet `3840×1600`** (w tym 10 true-black OLED, fluted glass, Japan, motorsport, space). |
| **3** | **iOS 26 Liquid Glass, Fluted/Smoked Glass & Depth Effect** | Tag `liquid-glass`: **0**, `depth-effect`: **0**, `fluted glass`: **3**, `smoked glass`: **0** | **P0** — najgorętszy trend wyszukiwań iPhone 2025–2026 + kategoria #1 w płatnych paczkach Gumroad. | **+22 blueprinty Liquid/Fluted/Frosted Glass** + **24 telefony zoptymalizowane pod Depth Effect / Spatial 3D**. |
| **4** | **Palety deweloperskie i Desk Setup (Nord, Gruvbox, Catppuccin, Tokyo Night, Everforest)** | **0 tapet** (tagi nie istnieją w katalogu!) | **P0** — viralowa dystrybucja na `r/unixporn`, `r/macsetups`, `r/battlestations`, YouTube desk tours. | **+31 blueprintów** (5 pełnych 5-formatowych Setup Packów + 8 dedykowanych 4K desktopów). |
| **5** | **Dual Monitor 32:9 Abstract, Minimal, Purple/Pink & OLED** | **0** abstract, **2** minimal, **1** purple/pink, **0** Dual-4K `7680×2160` | **P0** — 49" Odyssey OLED G9 i setupy 2×27" QHD to jeden z najlepiej monetyzujących się segmentów. | **+35 natywnych tapet `5120×1440`** z twardym rygorem strefy bezela `44%–56%` (w tym OLED, abstract, purple/pink, twin-window cozy). |
| **6** | **Topografia, Swiss Bauhaus, Cutting Mat & Retro Analog Tech** | `topographic`: **0**, `bauhaus`: **0**, `35mm`/`retro`/`cassette`/`macintosh`: **0** | **P0/P1** — sprawdzone bestsellery Gumroad (*Cutting Mat*, *Macintosh Duo*, *Walkman Cassette*) + dopasowanie do mat biurkowych. | **+21 blueprintów** (topografia na OLED i papierze bawełnianym, Bauhaus orzech+mosiądz, cutting mat, Dieter Rams, 1984 workstation, rangefinder, kaseta, oscyloskop). |
| **7** | **Evergreen zamiast zimy (Sezonowa dywersyfikacja)** | **264 tapet zimowo-świątecznych (35,3%!)** vs `spring`: 12, `summer`: 14, `autumn`: 21 | **P0** — bez dywersyfikacji ruch organiczny i Pinterest zaliczą spadek po lutym. | **>98% z 200 blueprintów to evergreen / jesień / wiosna / lato**, zero choinek i świątecznego kiczu. |
| **8** | **Japonia / Kyoto / Fuji / Sakura + Artystyczne Gouache / Woodblock / Pixel Art** | `fuji`: **0**, `sakura`: **0**, `torii`: **0**, `lofi`: **0**, `pixel-art`: **0** | **P0** — żelazny Top-5 na Pintereście, Wallhaven i `r/wallpapers`, w 100% wolny od ryzyk praw autorskich IP. | **+24 blueprinty** (Fuji Depth Effect, Kyoto w deszczu, torii, sakura, ręczne gouache, shin-hanga woodblock, precyzyjny 16-bit pixel art). |
| **9** | **Spójne pakiety 5-formatowe („Complete Setup Packs”)** | `pairs.json`: 47 aktywnych par (11 wycofanych!), tylko 16:9+Phone, **0 zestawów 3–5 formatowych** | **P0** — kluczowy produkt pod monetyzację Lemon Squeezy (`$9–$15`) i wyróżnik na tle Wallhaven/Unsplash. | **12 kompletnych 5-formatowych Setup Packów (60 tapet)** gotowych jako lead magnet + płatne paczki ZIP. |
| **10** | **Wildlife / Zwierzęta / Marine Macro & Czysty Cyber-Noir / Gothic** | `cat`: **0**, `whale`: **1**, `wolf`: **2**, `owl`: **2**, `cyberpunk`: **1**, `sci-fi`: **1**, `gothic`: **1** | **P1** — bardzo wysoki CTR miniatur (meduzy OLED, czarny kot minimal, wieloryb Depth Effect, brutalistyczny sci-fi bez kiczowatego neonu). | **+22 blueprinty** (meduzy/koralowce OLED, czarny kot, wieloryb, wilk, sowa, koi, neo-brutalist cyber-noir, gotycka cytadela). |

---

## 4. Audyt serwisu `prettyscreens.com`: Mocne strony, Słabości i Szanse

### 4.1. Mocne strony (Prawdziwe przewagi konkurencyjne — zachować i eksponować!)
1. **Architektura szybkości i kosztów (`Astro 7` + `Cloudflare Workers` + `R2`):**
   - Statyczny HTML, wielowariantowe obrazy AVIF/WebP (`thumb`, `preview`, `detail-2400.avif`, `hero-900/1200.avif`), zero kosztów egress na R2 (`img.prettyscreens.com`). To ogromna przewaga w Core Web Vitals nad ciężkimi, zalanymi reklamami konkurentami (WallpaperCave, AlphaCoders).
2. **Bramka jakości anty-slop ([`scripts/qa-wallpaper.mjs`](scripts/qa-wallpaper.mjs) + [`scripts/similar-check.mjs`](scripts/similar-check.mjs)):**
   - Rzadko spotykany w branży zautomatyzowany audyt ostrości na 100% zoomie (`Laplacian` + `hfRatio`), czystości strefy zegara (`clockZone`), czystości lewej kolumny ikon (`leftStrip`), prawdziwej czerni AMOLED (`RGB <= 10`) oraz wykrywania neon-slopu i plastikowego HDR.
3. **Etyczna transparentność i zaufanie marki:**
   - Jawne oznaczenie pochodzenia prac (`/license/#provenance`), reguła `PHOTO_CLAIM` w [`scripts/check-content.mjs`](scripts/check-content.mjs) zakazująca kłamania, że grafika to prawdziwe zdjęcie, oraz konsekwentne wycofanie wszystkich 393 starych płaskich/woskowych prac bez psucia linków (brak 404).
4. **Potężna fosa SEO + Utility (84 poradniki + 13 narzędzi):**
   - 84 poradniki (wszystkie z FAQ, 73 z dynamicznymi siatkami tapet) + 13 darmowych narzędzi przeglądarkowych bez uploadu plików (Dual/Triple/Vertical+Horizontal/Mac/Stacked Monitor Splitters, AMOLED Black Checker, Depth Effect Crop Checker, Lock Screen Previewer, Desktop Icon Organizer, Color Palette / RGB Match, Calendar Maker, 2027 Vision Board, Screen Size Finder).
5. **Gotowy silnik Pinterest RSS + QR Handoff:**
   - Tematyczne kanały `/pinterest.xml` i `/pinterest-[feed].xml` z pionowymi pinami `1000×1500` ([`src/lib/pinterest-feeds.ts`](src/lib/pinterest-feeds.ts)) oraz generowany w czasie buildu kod QR na stronie tapet mobilnych ([`DownloadPanel.astro`](src/components/wallpaper/DownloadPanel.astro)).
6. **Spokojny, galeryjny UX (`docs/DESIGN.md`):**
   - Estetyka „quiet gallery” (Inter + Instrument Serif, brak krzykliwych banerów i klikbajtowych pop-upów) świetnie pasuje do grupy docelowej `r/macsetups` i nabywców płatnych paczek.

### 4.2. Słabości i dług techniczno-produktowy (Do pilnej naprawy)

1. **Zerowa aktywna monetyzacja mimo gotowej infrastruktury:**
   - W [`src/site.config.mjs`](src/site.config.mjs): `adsenseClient: ''`, `premiumEnabled: false`, `supportUrl: ''`, `newsletterUrl: ''`, `affiliateTag: ''`.
   - W `src/content/premium/` leży 18 gotowych pozycji w 3 seriach (`Light on Water`, `Distant Worlds`, `Obsidian Minimal`), ale każda jest wyceniona jako **pojedyncza tapeta za `$4`** i ma pusty `buyUrl`. Model `$4 za 1 obrazek` ma słabą konwersję wobec paczek `$9–$15 za 5–12 tapet`.
   - Tylko **3 z 84 poradników** mają wypełnioną sekcję `gear:` pod linki afiliacyjne (a istnieje 35 poradników desktopowych i 23 telefonowe — idealne pod monitory OLED, lightbary BenQ, ramiona VESA, maty biurkowe).
2. **Nieoptymalny Live Mockup Preview na stronie tapety ([`Palette.astro`](src/components/wallpaper/Palette.astro) & [`DevicePreview.astro`](src/components/wallpaper/DevicePreview.astro)):**
   - Pasek podglądu pokazuje `Original | Desktop | Phone | iPad | 21:9` — **brak zakładek `32:9 Dual` i `48:9 Triple`**, podczas gdy zakładka `iPad` marnuje miejsce (poza strategicznym fokusem bez tabletów).
   - Tryb `dual` ma tylko jedną cienką kreskę `.device-dual-split`, brak symulacji realnych ramek bezeli (4–12mm) ani trybu **3 monitorów (2 bezele)**.
   - Tryb `Phone` nie symuluje **iOS 26 Liquid Glass** ani **Depth Effect**, a świetne narzędzie [`/tools/lock-screen-preview/`](src/pages/tools/lock-screen-preview.astro) (z pomiarem kontrastu zegara i eksportem zblurowanego Home Screen) nie jest nawet podlinkowane przyciskiem z [`DownloadPanel.astro`](src/components/wallpaper/DownloadPanel.astro) (w przeciwieństwie do splittera i kalendarza!).
3. **Fragmentacja tagów i marnowanie crawl budgetu:**
   - Aż **`360 / 626` unikalnych tagów (`57,5%`)** ma mniej niż 3 tapety (oznaczane `noindex`), a równolegle istnieją rozbite duplikaty, np. `dark-academia` (1) vs `dark academia` (10), `fluted-glass` (0) vs `fluted glass` (3), `21-9` (1) vs `ultrawide` (68).
4. **Nieaktualny stan `pairs.json`, `HERO_DESKTOP` i `stats.mjs`:**
   - `11 / 58` wpisów w [`src/data/pairs.json`](src/data/pairs.json) wskazuje na wycofane tapety (zostaje 47 aktywnych par; 0 obejmuje 32:9 lub 48:9).
   - W [`src/pages/index.astro`](src/pages/index.astro) `HERO_DESKTOP` ma wpisany na sztywno **tylko 1 obrazek** (`dolomites-alpine-spire-twilight-mist-4k`), więc hero na komputerach nigdy się nie rotuje.
   - [`scripts/stats.mjs`](scripts/stats.mjs) wypisuje `Coverage gaps: Balanced catalog!`, ukrywając realne luki (0 sztuk 48:9, 0 OLED 21:9, 35% zimy, 2,2% fioletu).
5. **Niestandardowe proporcje części starych telefonów oraz brak natywnego `7680×2160`:**
   - Wśród 299 aktywnych tapet telefonicznych `195` ma wymiary `1561×2796` / `1573×2796` / `1295×2796` zamiast docelowego `1440×3120` (`PHONE-QHD+` w `qa-wallpaper.mjs`).
   - Strona [`/devices/odyssey-g9/`](src/pages/devices/odyssey-g9.astro) wprost przyznaje, że na 57-calowym Odyssey Neo G9 (`7680×2160`) obecne pliki `5120×1440` są powiększane 1,5× — brakuje dedykowanego mastera Dual-4K w wersji Pro/Premium.

---

## 5. Największe szanse wzrostu ruchu, produktu i monetyzacji

### 5.1. Funkcje produktowe o najwyższym ROI (Differentiation Moat)

#### A. Live Mockup Preview 2.0 bezpośrednio na `/wallpaper/[slug]/`
Rozbudowa istniejących komponentów [`DevicePreview.astro`](src/components/wallpaper/DevicePreview.astro), [`Palette.astro`](src/components/wallpaper/Palette.astro) i [`wallpaper-page.ts`](src/scripts/wallpaper-page.ts):
1. **Nowe zakładki podglądu (bez tabletów):** `Original | Phone (iOS 26 / Android) | Desktop 16:9 | 21:9 | 32:9 Dual | 48:9 Triple` (usunięcie zakładki `iPad` z głównego paska).
2. **iOS 26 Lock Screen Simulator w trybie Phone:**
   - Przełącznik stylu zegara: **iOS 26 Liquid Glass** (półprzezroczysty efekt szkła z subtelnym rozmyciem tła + duży rozciągnięty zegar) vs **Classic Solid** vs **Android Pixel Clock** + podgląd **Home Screen (ikony + dock)**.
   - Automatyczny badge czytelności zegara w górnych 34% (`Clock Contrast: AAA / Good`) oraz przycisk **„Download Matching Blurred Home Screen”** (1 klik: pobiera przyciemnioną i lekko zblurowaną wersję pod ikony — jedna z najczęściej wyszukiwanych potrzeb w `r/iOSsetups`!).
   - Szybki link z [`DownloadPanel.astro`](src/components/wallpaper/DownloadPanel.astro) → `/tools/lock-screen-preview/?bg=<slug>` (tak jak już działa `Split 2–3 screens` i `Add Calendar`).
3. **Realistyczny Multi-Monitor Bezel Mockup (Dual 32:9 & Triple 48:9):**
   - Symulacja **2 lub 3 osobnych monitorów w realistycznej ramce** z suwakiem grubości bezela (`0mm Curved G9` / `5mm Thin Bezel` / `14mm Standard Dual/Triple`) oraz opcjonalną symulacją **Windows 11 Taskbar / macOS Dock + lewej kolumny ikon**.
   - Dla każdego odwiedzającego z 2–3 monitorami to natychmiastowy efekt „wow” i dowód, że tapeta została skomponowana bezel-safe.

#### B. „Complete Setup Packs” (Ewolucja `/matching/` i `/premium/`)
Zamiast sprzedawać 1 obrazek za `$4`, zamień najmocniejsze motywy w **kompletne pakiety stanowiskowe**:
- **Darmowy poziom (Lead Magnet na stronie):** wszystkie 5 natywnych tapet dostępne osobno na stronach `/wallpaper/<slug>/` + nowa sekcja `/setup-packs/` (lub rozszerzenie `/matching/` z 2-elementowych par na pełne zestawy 5-ekranowe).
- **Płatny poziom „Complete Setup Pack” (`$9–$12` w Lemon Squeezy) oraz „All-Access Pass” (`$29–$39` jednorazowo):**
  - **1-klik paczka ZIP** z bezstratnymi plikami PNG (zero kompresji JPEG) dla wszystkich 5 formatów (Phone `1440×3120`, 4K `3840×2160`, 21:9 `3840×1600`, Dual `5120×1440` + bonus **57" Dual-4K `7680×2160`**, Triple `7680×1440`).
  - **Zblurowana i przyciemniona tapeta Home Screen** (gotowa para z Lock Screenem).
  - **Pre-splitowane pliki Dual (Left/Right) i Triple (Left/Center/Right)** z kompensacją bezela (oszczędność czasu dla użytkowników macOS i Windows).
  - **Karta palety biurkowej (`setup-colors.json` + TXT):** gotowe kody HEX/RGB do synchronizacji taśm LED (Govee, Philips Hue, WLED), Windows Accent Color i klawiatury RGB.
- **Szybki ruch na obecnych 18 tapetach premium:** przepakuj istniejące 3 serie (`Light on Water` ×6, `Distant Worlds` ×6, `Obsidian Minimal` ×6) w **3 pakiety po 6 sztuk za `$9` każdy** + **Bundle wszystkich 18 za `$19`**, podepnij linki Lemon Squeezy i ustaw `premiumEnabled: true` w [`src/site.config.mjs`](src/site.config.mjs).

### 5.2. Wielokanałowy plan wzrostu ruchu i monetyzacji (Priorytety 90 dni)

| Filary wzrostu | Konkretne działania | Oczekiwany efekt |
| :--- | :--- | :--- |
| **1. SEO Programmatic Unlock** | Wygeneruj min. 10–20 tapet `48:9` (odblokuje `/resolution/7680x1440/` i `/resolution/5760x1080/`); dodaj hub `/resolution/7680x2160/` (57" Neo G9); dodaj nowe kolekcje w [`src/lib/collections.ts`](src/lib/collections.ts): `ios-26-liquid-glass`, `ios-depth-effect-lock-screens`, `developer-desk-palettes`, `triple-monitor-48x9`, `topographic-minimal-oled`; skonsoliduj zduplikowane tagi (`dark academia`→`dark-academia` itd.). | Natychmiastowy wzrost ruchu z zapytań long-tail o niemal zerowej konkurencji (48:9, 7680×1440, 3440×1440 OLED, Gruvbox/Catppuccin/Nord 4K, iOS 26 Liquid Glass). |
| **2. Pinterest Autopilot Engine** | Rozbuduj [`src/lib/pinterest-feeds.ts`](src/lib/pinterest-feeds.ts) o wyspecjalizowane tablice RSS (1000×1500): *iOS 26 Lock Screen & Depth Effect*, *Fluted & Liquid Glass*, *Dark Academia & Cozy Desk*, *Kyoto & Japan Aesthetic*, *Purple & Burgundy Minimal*, *Ultrawide & Dual-Monitor Setups*. | Pinterest to stabilny, darmowy lejek top-of-funnel (szczególnie dla telefonów, Quiet Luxury, fioletu, różu, burgundu, Japonii i Dark Academia). |
| **3. Reddit & YouTube Desk Setup Playbook** | Nie spamuj generycznych grafik na `r/wallpapers`! Publikuj w `r/WidescreenWallpaper` i `r/multiwall` **bezstratne paczki 32:9 / 48:9** z linkiem do natywnego JPG/PNG (rozwiązując problem kompresji WebP Reddita) oraz promuj darmowe narzędzia (`Multi-Monitor Splitter`, `AMOLED Black Checker`, `Lock Screen Previewer`). Wysyłaj darmowe Complete Setup Packs twórcom setupów na YouTube/TikTok (1 film = tysiące odwiedzin). | Wysokiej jakości linki zwrotne (backlinks), ruch bezpośredni i sprzedaż paczek Pro. |
| **4. Monetyzacja warstwowa (4 strumienie)** | (1) **Lemon Squeezy Complete Setup Packs (`$9–$15`) + All-Access (`$29–$39`)** — natychmiast, bez czekania na próg ruchu; (2) **Amazon Associates (`affiliateTag`)** w 25+ poradnikach sprzętowych (monitory 4K/21:9/32:9 OLED, BenQ ScreenBar, ramiona monitorowe, maty biurkowe); (3) **AdSense (`adsenseClient` + `ads.txt`)** po ustabilizowaniu ruchu organicznego; (4) **Newsletter („Sunday 4K & OLED Drop”)** w stopce i panelu po pobraniu (`DownloadPanel.astro`). | Dywersyfikacja przychodów: paczki i afiliacja zarabiają już przy małym, bardzo jakościowym ruchu (setupowcy z monitorami za `$1000+`), a AdSense skaluje się z wolumenem Pinteresta i Google. |

---

## 6. Architektura 200 Blueprintów Bestsellerów i Priorytety Generowania

Plik [`scripts/wallpaper-factory/bestseller_blueprints.json`](scripts/wallpaper-factory/bestseller_blueprints.json) zawiera **200 gotowych, ręcznie zaprojektowanych, wzajemnie rozłącznych blueprintów** zwalidowanych automatycznie przeciwko istniejącym `1 179` plikom katalogu (0 duplikatów, 0 kolizji slugów/tytułów, 0 ostrzeżeń `check-content.mjs`, 100% zgodności z `STANDARD_FORMATS` z `scripts/qa-wallpaper.mjs`).

### 6.1. Przekrój ilościowy 200 blueprintów

| Wymiar | Rozkład w `bestseller_blueprints.json` |
| :--- | :--- |
| **Formaty (zero tabletów)** | **Phone 9:16/19.5:9 (`1440×3120`):** `60` (30%) · **Desktop 4K 16:9 (`3840×2160`):** `50` (25%) · **Ultrawide 21:9 (`3840×1600`):** `35` (17,5%) · **Dual 32:9 (`5120×1440`):** `35` (17,5%) · **Triple 48:9 (`7680×1440`):** `20` (10%) |
| **Spójne pakiety Multi-Device** | **12 kompletnych 5-formatowych Setup Packów = `60` tapet** (`BP-001`..`BP-060`) + **`140` tapet standalone** (`BP-061`..`BP-200`) |
| **Kategorie (istniejące 8 browse)** | `nature`: 48 · `architecture`: 31 · `minimal`: 30 · `abstract`: 26 · `space`: 22 · `dark`: 21 · `cars`: 16 · `sports`: 6 |
| **Rodziny kolorów** | `black`: 42 · `blue`: 41 · `orange`: 25 · `purple`: **22** (+129% w katalogu!) · `green`: **21** (+50%) · `gray`: 19 · `red`: **14** (+45%) · `pink`: **8** (+36%) · `white`: 8 |
| **Specjalizacje techniczne** | **True-Black AMOLED/OLED (`>=55%–84% #000000`):** `53` tapety we wszystkich 5 formatach · **iOS 26 Depth Effect / Spatial 3D Ready:** `24` tapety mobilne |

### 6.2. 12 Flagowych „Complete Setup Packs” (każdy w 5 natywnych formatach!)

| # | Pack ID | Motyw i nisza popytowa | Kategoria / Kolor | AMOLED | Rola strategiczna |
| :---: | :--- | :--- | :--- | :---: | :--- |
| 1 | `pack-01-obsidian-fluted-amber` | Żłobkowane dymione szkło + ciepły bursztyn na `#000000` | `dark` / `black` | Tak (68%) | Flagowy produkt Gumroad/Lemon Squeezy (`$12`) |
| 2 | `pack-02-kyoto-rain-cedar-dusk` | Deszczowy cedrowy pawilon Kyoto o zmierzchu (shoji) | `architecture` / `blue` | Nie | Evergreen hit na Pinterest + Reddit |
| 3 | `pack-03-nord-fjord-mist-minimal` | Paleta **Nord** (`#2E3440`, `#88C0D0`) — arktyczne fiordy we mgle | `nature` / `blue` | Nie | Viral dla `r/unixporn` i `r/macsetups` |
| 4 | `pack-04-gruvbox-autumn-larch-ridge` | Paleta **Gruvbox Material** — jesienne modrzewie i granit | `nature` / `orange` | Nie | Idealne pod biurka z orzecha + Linux/Vim |
| 5 | `pack-05-catppuccin-lavender-eclipse` | Paleta **Catppuccin Mocha** — lawendowe zaćmienie nad szczytami | `space` / `purple` | Nie | Domyka lukę fioletu + społeczność Catppuccin |
| 6 | `pack-06-obsidian-contour-topography` | Matowy obsydian + linie topograficzne szczotkowanego złota | `minimal` / `black` | Tak (78%) | Dopasowanie do mat biurkowych i OLED |
| 7 | `pack-07-tokyo-night-wet-expressway` | Paleta **Tokyo Night** — mokra autostrada i 90s coupe JDM | `cars` / `purple` | Nie | Cross-over JDM + deweloperzy + gaming |
| 8 | `pack-08-everforest-moss-cedar-grove` | Paleta **Everforest Dark** — szałwiowy las cedrowy we mgle | `nature` / `green` | Nie | Domyka lukę zieleni + zero zmęczenia wzroku |
| 9 | `pack-09-liquid-glass-cobalt-prism` | **iOS 26 Liquid Glass** — optyczne szkło kobaltowo-perłowe | `abstract` / `blue` | Nie | Bezpośrednio przejmuje ruch z trendu iOS 26 |
| 10 | `pack-10-warm-travertine-sunbeam-monolith` | Quiet Luxury light-mode — rzymski trawertyn i cienie poranka | `architecture` / `white` | Nie | Magnes na Pinterest („clean aesthetic”) |
| 11 | `pack-11-deep-orbital-ringed-horizon` | Hard sci-fi (Cassini/Interstellar) — gazowy olbrzym z pierścieniami | `space` / `black` | Tak (72%) | Top-1% dla Odyssey G9 OLED i `r/WidescreenWallpaper` |
| 12 | `pack-12-burgundy-velvet-dune-twilight` | Głębokie wino/burgund — minimalistyczne wydmy o zmierzchu | `minimal` / `red` | Nie | Domyka lukę burgundu/czerwieni + bestseller Etsy |

### 6.3. Harmonogram generowania w fabryce tapet (3 fale priorytetowe)

#### Fala 1 — **P0: Odblokowanie martwych hubów i najwyższy ROI (`100` blueprintów, `wave: 1`)**
- **Cel:** Natychmiastowe domknięcie zerowych kategorii i uruchomienie monetyzacji.
- **Zakres:** **9** flagowych 5-formatowych Setup Packów (`pack-01`..`pack-07`, `pack-09`, `pack-11` = `45` tapet) + `55` tapet standalone — łącznie dokładnie **`27` Phone, `25` Desktop 4K, `16` Ultrawide 21:9, `18` Dual 32:9 oraz `14` Triple 48:9**.
- **KPI po Fali 1:**
  - `/resolution/7680x1440/` i `/resolution/5760x1080/` przechodzą z **0 → 14 tapet** (automatycznie wchodzą do indeksu Google i sitemapy!).
  - 21:9 OLED, 32:9 Abstract oraz `purple` skokowo rosną w pierwszym rzucie.
  - Pierwsze 3–5 Complete Setup Packs gotowe do wystawienia na Lemon Squeezy (`$9–$12`).

#### Fala 2 — **P1: Ekspansja Pinterest, Setupów i Nisz Evergreen (`83` blueprinty, `wave: 2`)**
- **Cel:** Budowa głębi tematycznej pod Pinterest RSS i długi ogon Google SEO (zbicie udziału zimy z 35% poniżej 26%).
- **Zakres:** Pozostałe **3** Setup Packi (`pack-08` Everforest, `pack-10` Travertine, `pack-12` Burgundy = `15` tapet) + `68` tapet standalone (`28` Phone, `19` Desktop 4K, `17` Ultrawide 21:9, `13` Dual 32:9, `6` Triple 48:9 — łącznie `20` tapet Triple Monitor po Fali 2), obejmujące Retro Analog Tech, Wildlife/Marine, JDM/Rally/Motorsport oraz Kyoto/Gouache/Woodblock/Pixel Art.
- **KPI po Fali 2:**
  - Każda z 5 nowych kolekcji tematycznych (Liquid Glass, Depth Effect, Dev Palettes, Topographic/Bauhaus, Triple 48:9) ma po **15–30+ unikalnych pozycji**.
  - Wszystkie 9 rodzin kolorów mają zrównoważone pokrycie na telefonach i desktopach.

#### Fala 3 — **P2: Domknięcie ogona i warianty specjalistyczne (`17` blueprintów, `wave: 3`)**
- **Cel:** Uzupełnienie unikalnych nisz o niskiej konkurencji (`5` Phone, `6` Desktop 4K, `2` Ultrawide 21:9, `4` Dual 32:9): editorial sports, oscyloskop, cafe racer, retro-futurist monorail, lunar terminator 32:9 oraz podbicie głębokości tagów.

### 6.4. Pipeline produkcyjny (Zero-Slop Factory Workflow)

Każdy blueprint z [`scripts/wallpaper-factory/bestseller_blueprints.json`](scripts/wallpaper-factory/bestseller_blueprints.json) powinien przechodzić przez deterministyczny 5-krokowy rurociąg:

1. **Generacja natywna w docelowych proporcjach + czysty upscale (jeśli model generuje <4K):**
   - Użyj dokładnego pola `prompt` + `negative_prompt` z blueprintu. Dla 32:9 i 48:9 generuj w natywnej panoramie lub kontrolowanym outpaintingu z zachowaniem twardych stref bezela z `composition_rules`.
   - Dla pozycji z `is_amoled: true` wykonaj końcowy black-point clamp (piksele tła o luminancji `< 8` ściągnij czysto do `#000000`, bez niszczenia płynnych przejść obiektu głównego).
2. **Automatyczna bramka jakości (Zero-Slop Gate):**
   ```bash
   # Standardowa tapeta:
   npm run qa:wallpaper -- ./staging/<slug>.png --check-similar --expect-color <target_color_family>
   # Tapeta AMOLED/OLED (wymaga >=40% FAIL / >=55% cel prawdziwej czerni):
   npm run qa:wallpaper -- ./staging/<slug>.png --amoled --check-similar --expect-color <target_color_family>
   ```
   - Każda sztuka z wynikiem `FAIL` lub wyraźnym `WARN` w `sharpness` (`hfRatio < 0.47`), `clockZone`, `leftStrip` albo `neonSlop` wraca do regeneracji przed publikacją.
3. **Przetworzenie i warianty pobierania przez [`scripts/lib.mjs`](scripts/lib.mjs):**
   - Nigdy nie edytuj ręcznie `width`, `height`, `downloads`, `color` ani `palette` — generuj je wyłącznie przez `npm run process` / `npm run auto`, używając zwalidowanych pól `title`, `description`, `category`, `tags` i `slug` prosto z blueprintu (dopisz 60–120 słów redakcyjnego `story` bez słów z `PHOTO_CLAIM`).
4. **Synchronizacja R2, manifestu i par/pakietów:**
   - Upload plików binarnych do Cloudflare R2 + `npm run manifest:update`.
   - Dla każdego z 12 Setup Packów dopisz linki do `src/data/pairs.json` (i docelowo nowego `src/data/setup-packs.json`), a przy wycofywaniu resztek słabszych kadrów pilnuj, by nigdy nie zostawiać martwych referencji w `pairs.json`.
5. **Walidacja przed każdym pushem:**
   ```bash
   npm run verify   # stamp-added + astro check + testy + check-content + astro build + audit-dist
   ```

---

## 7. Rekomendowana lista szybkich działań (Quick Wins — Tydzień 1)

1. **Uruchom Falę 1 fabryki (zacznij od 20 tapet `48:9` i 5 pierwszych Setup Packów):** odblokujesz natychmiast 2 martwe huby `/resolution/7680x1440/` i `/resolution/5760x1080/` oraz stworzysz pierwszy gotowy produkt premium.
2. **Wyczyść 11 wycofanych par w [`src/data/pairs.json`](src/data/pairs.json) i dodaj 6–8 rotujących tapet 4K do `HERO_DESKTOP` w [`src/pages/index.astro`](src/pages/index.astro).**
3. **Przepakuj 18 gotowych tapet z `src/content/premium/` w 3 paczki po 6 sztuk (`$9`) + pakiet zbiorczy (`$19`), podepnij Lemon Squeezy i włącz `premiumEnabled: true`.**
4. **Zaktualizuj Live Mockup Preview ([`Palette.astro`](src/components/wallpaper/Palette.astro) + [`DevicePreview.astro`](src/components/wallpaper/DevicePreview.astro)):** zamień `iPad` na `32:9 Dual` i `48:9 Triple` z ramkami bezeli, dodaj przełącznik iOS 26 Liquid Glass i przycisk do `/tools/lock-screen-preview/?bg=<slug>` w [`DownloadPanel.astro`](src/components/wallpaper/DownloadPanel.astro).
5. **Włącz `affiliateTag` + sekcję `gear:` w top 25 poradnikach sprzętowych** (4K, Odyssey G9, Dual/Triple Monitor, iPhone Pro Max, OLED Burn-In) oraz dodaj formularz newslettera (`newsletterUrl`) w stopce i panelu po pobraniu.
