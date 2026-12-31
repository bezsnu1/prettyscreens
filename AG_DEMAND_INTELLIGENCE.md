# PrettyScreens.com — Raport Inteligencji Popytowej, Audyt Serwisu i Strategia Fabryki Tapet (2025–2026)

> **Data analizy:** 2026-12-25 | **Branch:** `ag-demand-research` (baza: `origin/wip-sync`)
> **Artefakty produkcyjne (Fale 1–8 / Finalny Blitz):** [`scripts/wallpaper-factory/bestseller_blueprints.json`](scripts/wallpaper-factory/bestseller_blueprints.json) (**5 000** w pełni unikalnych, zwalidowanych blueprintów v6.0.0: Phone 9:16/19.5:9, Desktop 4K 16:9, Ultrawide 21:9, Dual Monitor 32:9, Triple Monitor 48:9 — zero tabletów; **250** Multi-Device Setup Packs: 50 flagowych 5-formatowych + **200** komercyjnych 3–4 formatowych) + [`scripts/wallpaper-factory/pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) (v4.0.0: gotowy katalog sprzedażowy Lemon Squeezy / Ko-fi dla wszystkich **250 paczek**, `950` masterów i `500` Pinów Pinterest; [`AG_LAUNCH_MONETIZATION_KIT.md`](AG_LAUNCH_MONETIZATION_KIT.md)) + **12-miesięczny kalendarz Drip-Feed** ([`editorial_calendar_12m.json`](scripts/wallpaper-factory/editorial_calendar_12m.json) v2.0.0 i [`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md)) + **Social Growth & Sales Engine** ([`AG_SOCIAL_GROWTH_ENGINE.md`](AG_SOCIAL_GROWTH_ENGINE.md): 60 scenariuszy/hooków TikTok, YouTube Shorts, Reddit i Pinterest + copywriting stron sprzedażowych i 5-mailowa sekwencja powitalna) + **100 poradników SEO** z audytem `0` orphan pages ([`src/lib/seo-mesh.ts`](src/lib/seo-mesh.ts), [`scripts/audit-dist.mjs`](scripts/audit-dist.mjs)).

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

---

## 8. Fala 2 — Skalowanie do 500 blueprintów, 5 nowych poradników SEO i graf linkowania JSON-LD

W Fali 2 rozszerzono infrastrukturę popytową i SEO serwisu bez modyfikacji istniejących 786 tapet i bez publikowania kolejki `inbox-tapety/`:

### 8.1. Rozbudowa `bestseller_blueprints.json` (`200 → 500` w pełni unikalnych blueprintów, schema `2.0.0`)

Całość przeszła restrykcyjną automatyczną walidację (0 duplikatów slugów/tytułów/opisów/promptów, 0 kolizji z istniejącymi `1 179` plikami JSON katalogu, 0 naruszeń `PHOTO_CLAIM`, 0 ostrzeżeń podobieństwa Jaccarda > `0,72` na wszystkich `124 750` parach opisów, 100% zgodności z limitami długości 30–60 znaków tytułu i 120–160 znaków opisu).

| Wymiar | Fala 1 (`200`) | Fala 2 — stan łączny (`500`) | Udział / uwaga |
| :--- | :---: | :---: | :--- |
| **Phone `9:16` / `19.5:9` (`1440×3120`)** | 60 | **150** | 30,0% (czysta góra 30–34% pod zegar; **56** sztuk z `ios_depth_effect_ready: true`) |
| **Desktop 4K `16:9` (`3840×2160`)** | 50 | **125** | 25,0% (spokojna lewa kolumna 25–30% pod ikony + czysty dół 8% pod pasek) |
| **Ultrawide `21:9` (`3840×1600`)** | 35 | **90** | 18,0% (natywne 2.4:1 bez rozciągania, silny blok QD-OLED true black) |
| **Dual Monitor `32:9` (`5120×1440`)** | 35 | **90** | 18,0% (twarda strefa bezela `44%–56%`, zero przecinanych bohaterów) |
| **Triple Monitor `48:9` (`7680×1440`)** | 20 | **45** | 9,0% (twarde strefy bezeli `29%–37%` i `63%–71%`, bohater w ekranie `38%–62%`) |
| **Tablety / iPad / Square** | 0 | **0** | Wykluczone zgodnie z priorytetem |
| **True-Black AMOLED/OLED (`>=55–86% #000000`)** | 60 | **151** | 30,2% całej puli z flagą `--amoled` dla `qa-wallpaper.mjs` |
| **Multi-Device Setup Packs (łącznie)** | 12 (60 szt.) | **32 (130 szt.)** | 12 flagowych 5-formatowych (`60`) + **20 komercyjnych 3–4 formatowych (`70`)** |
| **Tapety Standalone** | 140 | **370** | 74,0% pod SEO, Pinterest RSS i darmowy ruch organiczny |

**Rozkład po kategoriach (500 szt.):** `nature` (137), `architecture` (82), `minimal` (76), `abstract` (66), `dark` (50), `space` (47), `cars` (33), `sports` (9).
**Rozkład po rodzinach kolorów (500 szt.):** `blue` (111), `black` (75), `orange` (73), `green` (60), `gray` (58), `purple` (42), `red` (35), `white` (23), `pink` (23) — skutecznie przełamuje historyczny niedobór `purple`, `pink`, `red` i `green` oraz obniża udział zimy.

#### 20 nowych komercyjnych Multi-Device Setup Packs (Lemon Squeezy / Ko-fi, `pack-13`..`pack-32`, 70 blueprintów)

Każdy pakiet zawiera natywne, ręcznie zakomponowane warianty dla swoich formatów + plik palety HEX dla LED-ów biurka (Govee/Hue/WLED) + zblurowany companion pod Home Screen (dla pakietów z telefonem) + pre-split bezramkowy (dla 32:9 / 48:9):

| # | Pack ID | Nazwa pakietu | Kategoria / Kolor | Formaty | AMOLED | Cena docelowa |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: |
| 13 | `pack-13-amoled-emerald-prism` | Obsidian Emerald Prism — 4-Screen OLED Pack | `dark` / `green` | 4 (`9:16, 16:9, 21:9, 32:9`) | Tak | `$9–$12` |
| 14 | `pack-14-dracula-plum-archipelago` | Dracula Plum Archipelago — 4-Screen Dev Pack | `nature` / `purple` | 4 (`9:16, 16:9, 21:9, 32:9`) | Nie | `$9–$12` |
| 15 | `pack-15-japandi-hinoki-stone-shadow` | Japandi Hinoki & Limestone — 4-Screen Light Pack | `minimal` / `white` | 4 (`9:16, 16:9, 21:9, 32:9`) | Nie | `$9–$12` |
| 16 | `pack-16-obsidian-crimson-lacquer` | Obsidian Crimson Lacquer — 4-Screen OLED Pack | `dark` / `red` | 4 (`9:16, 16:9, 21:9, 32:9`) | Tak | `$9–$12` |
| 17 | `pack-17-liquid-glass-rose-quartz` | Liquid Glass Rose Quartz — 4-Screen Aesthetic Pack | `abstract` / `pink` | 4 (`9:16, 16:9, 21:9, 32:9`) | Nie | `$9–$12` |
| 18 | `pack-18-kanagawa-indigo-woodblock-mist` | Prussian Indigo Woodblock — 4-Screen Japan Pack | `nature` / `blue` | 4 (`9:16, 16:9, 21:9, 32:9`) | Nie | `$9–$12` |
| 19 | `pack-19-dark-academia-rainy-conservatory` | Rainy Botanical Study — 4-Screen Dark Academia Pack | `architecture` / `green` | 4 (`9:16, 16:9, 21:9, 32:9`) | Nie | `$9–$12` |
| 20 | `pack-20-swiss-bauhaus-cobalt-charcoal` | Swiss Bauhaus Cobalt & Slate — 4-Screen Design Pack | `minimal` / `blue` | 4 (`9:16, 16:9, 21:9, 32:9`) | Nie | `$9–$12` |
| 21 | `pack-21-amoled-sapphire-jellyfish-drift` | Abyssal Sapphire Medusae — 4-Screen OLED Pack | `dark` / `blue` | 4 (`9:16, 16:9, 21:9, 32:9`) | Tak | `$9–$12` |
| 22 | `pack-22-alpine-silver-flat-six-dusk` | Alpine Silver Grand Tourer — 4-Screen Auto Pack | `cars` / `gray` | 4 (`9:16, 16:9, 21:9, 32:9`) | Nie | `$9–$12` |
| 23 | `pack-23-solarized-petrol-dune-ridge` | Solarized Petrol Dunes — 3-Screen Dev Pack | `nature` / `blue` | 3 (`9:16, 16:9, 32:9`) | Nie | `$9` |
| 24 | `pack-24-amoled-matte-titanium-louvers` | Stealth Titanium Louvers — 3-Screen OLED Pack | `minimal` / `black` | 3 (`9:16, 16:9, 32:9`) | Tak | `$9` |
| 25 | `pack-25-gouache-rainy-coastal-tram` | Gouache Coastal Dusk Tram — 3-Screen Cozy Pack | `architecture` / `blue` | 3 (`9:16, 16:9, 32:9`) | Nie | `$9` |
| 26 | `pack-26-terracotta-olive-courtyard-sun` | Terracotta & Olive Courtyard — 3-Screen Warm Pack | `architecture` / `orange` | 3 (`9:16, 16:9, 32:9`) | Nie | `$9` |
| 27 | `pack-27-amoled-ruby-nebula-filament` | Crimson Veil Deep Space — 3-Screen OLED Pack | `space` / `red` | 3 (`9:16, 16:9, 32:9`) | Tak | `$9` |
| 28 | `pack-28-sim-racing-wet-alpine-circuit` | Midnight Alpine Circuit — 3-Format Sim-Racing Pack | `cars` / `gray` | 3 (`16:9, 32:9, 48:9`) | Nie | `$9–$12` |
| 29 | `pack-29-amoled-obsidian-eclipse-horizon` | Obsidian Silver Eclipse — 3-Format OLED Battlestation | `space` / `black` | 3 (`16:9, 32:9, 48:9`) | Tak | `$9–$12` |
| 30 | `pack-30-cyber-brutalist-rain-monolith` | Neo-Brutalist Rain Citadel — 3-Format Sci-Fi Pack | `architecture` / `gray` | 3 (`16:9, 32:9, 48:9`) | Nie | `$9–$12` |
| 31 | `pack-31-nordic-basalt-fjord-triptych` | Faroe Emerald Basalt — 3-Format Nature Pack | `nature` / `green` | 3 (`16:9, 32:9, 48:9`) | Nie | `$9` |
| 32 | `pack-32-obsidian-bronze-topography` | Obsidian Bronze Topography — 3-Format OLED Desk Pack | `minimal` / `black` | 3 (`16:9, 32:9, 48:9`) | Tak | `$9–$12` |

### 8.2. 5 nowych głębokich poradników SEO (`84 → 89` poradników)

Wszystkie 5 poradników dodano w `src/content/guides/` wraz z wpisami w [`src/data/guide-dates.json`](src/data/guide-dates.json), blokami `quickAnswer`, tabelami porównawczymi, sekcjami FAQ (`FAQPage` JSON-LD), siatkami istniejących tapet (`picks`), sprzętem (`gear`) oraz wpisami do `llms.txt` (`llmsOrder: 42–46`):

1. [`best-true-black-amoled-wallpapers-battery-life.md`](src/content/guides/best-true-black-amoled-wallpapers-battery-life.md) (`Phone`) — jak odróżnić prawdziwe `#000000` (55–90%) od podniesionej szarości `#121212`, tabela wpływu na baterię i AOD oraz workflow z `/tools/amoled-black-checker/` i `/tools/lock-screen-preview/`.
2. [`dual-vs-triple-monitor-wallpaper-setup-guide.md`](src/content/guides/dual-vs-triple-monitor-wallpaper-setup-guide.md) (`Desktop`) — porównanie 32:9 vs 48:9 vs PLP, strefy bezeli (`44%–56%` vs `33,3%/66,7%`), utrata ostrości przy rozciąganiu 4K 16:9 oraz ścieżki do wszystkich splitterów.
3. [`minimalist-desk-setup-wallpaper-matching.md`](src/content/guides/minimalist-desk-setup-wallpaper-matching.md) (`Desktop`) — dopasowanie tapet do materiałów biurka (orzech, Japandi, stealth OLED, beton) oraz 6 palet deweloperskich (Nord, Gruvbox, Catppuccin Mocha, Tokyo Night, Everforest, Dracula) z ekstrakcją HEX dla LED-ów w `/tools/wallpaper-color-palette/`.
4. [`ios-26-liquid-glass-spatial-lock-screen-wallpapers.md`](src/content/guides/ios-26-liquid-glass-spatial-lock-screen-wallpapers.md) (`Phone`) — mapa stref pionowych dla półprzezroczystego zegara Liquid Glass (czyste górne 34%) i Spatial 3D / Depth Effect (`30%–36%`) z pre-testem w `/tools/lock-screen-preview/` i `/tools/depth-effect-crop-checker/`.
5. [`how-to-spot-true-4k-avoid-ai-slop-wallpapers.md`](src/content/guides/how-to-spot-true-4k-avoid-ai-slop-wallpapers.md) (`Tips`) — 6-punktowy audyt jakości (test 100% zoomu, mikro-tekstura zamiast woskowego AI, kontrola neonów, negatywna przestrzeń UI, brak bandingu 8-bit i fałszywej czerni) spięty bezpośrednio z narzędziami walidacyjnymi serwisu.

### 8.3. Zoptymalizowana architektura linkowania wewnętrznego i semantyczny graf JSON-LD

Stworzono centralny, przetestowany jednostkowo moduł [`src/lib/seo-mesh.ts`](src/lib/seo-mesh.ts) (z testami w [`test/seo-mesh.test.mjs`](test/seo-mesh.test.mjs)), który łączy **poradniki ↔ narzędzia przeglądarkowe ↔ kategorie galerii ↔ huby flagowe** w jeden spójny graf HTML + Schema.org:

- **Spójne identyfikatory encji (`@id`):**
  - Strona główna [`src/pages/index.astro`](src/pages/index.astro): jawny `@id: "https://prettyscreens.com/#website"` oraz `#organization`.
  - Narzędzia ([`SplitterToolPage.astro`](src/components/SplitterToolPage.astro), [`amoled-black-checker.astro`](src/pages/tools/amoled-black-checker.astro), [`lock-screen-preview.astro`](src/pages/tools/lock-screen-preview.astro), [`depth-effect-crop-checker.astro`](src/pages/tools/depth-effect-crop-checker.astro), [`wallpaper-color-palette.astro`](src/pages/tools/wallpaper-color-palette.astro), [`desktop-icon-organizer.astro`](src/pages/tools/desktop-icon-organizer.astro), [`screen-resolution.astro`](src/pages/tools/screen-resolution.astro)): ujednolicony `WebApplication` z `@id: "...#app"`, `publisher`, `isPartOf: #website`, `browserRequirements`, `featureList` oraz `isRelatedTo` (wskazującym dopasowane poradniki i kategorie).
  - Poradniki ([`src/pages/guides/[slug].astro`](src/pages/guides/[slug].astro)): wszystkie **89** poradników zyskały automatyczną sekcję *„Related tools, galleries & setup guides”* dopasowaną tematycznie (bez samolinkowania) oraz wzbogacony JSON-LD `Article` o `@id`, `articleSection`, `isPartOf: #website` i tablicę `mentions` łączącą artykuł z encjami `WebApplication` (`#app`) i `CollectionPage` (`#collection`).
  - Kategorie ([`src/pages/category/[category].astro`](src/pages/category/[category].astro)) i huby flagowe ([`amoled.astro`](src/pages/amoled.astro), [`dark.astro`](src/pages/dark.astro), [`minimal.astro`](src/pages/minimal.astro), [`ultrawide.astro`](src/pages/ultrawide.astro), [`4k/index.astro`](src/pages/4k/index.astro), [`iphone.astro`](src/pages/iphone.astro), [`tools/index.astro`](src/pages/tools/index.astro)): dodano brakujące wcześniej kontekstowe sekcje narzędzi i poradników oraz pełny `CollectionPage` JSON-LD (`@id: "...#collection"`, `inLanguage: "en"`, `isPartOf`, `publisher`, `relatedLink`).
  - Usunięto również duplikat linku `/guides/dual-monitor/` w [`src/lib/splitter-pages.ts`](src/lib/splitter-pages.ts) i rozbudowano linki powiązane wszystkich 5 stron splitterów o nowe poradniki oraz kategorie panoramiczne.

---

## 9. Fala 3 — Skalowanie do 1 000 blueprintów, 40 komercyjnych Setup Packs i 5 kolejnych poradników SEO

W ramach **Fali 3** (`schema_version: "3.0.0"`) rozbudowano fabrykę bestsellerów do pełnych **1 000 unikalnych, zdeduplikowanych blueprintów** (bez tabletów), **52 spójnych Multi-Device Setup Packs** (12 flagowych 5-formatowych + **40 komercyjnych 3–4 formatowych** pod Lemon Squeezy / Ko-fi) oraz dopisano **5 kolejnych głębokich poradników SEO** (`89 → 94`), wpiętych w semantyczny graf [`src/lib/seo-mesh.ts`](src/lib/seo-mesh.ts).

### 9.1. Struktura 1 000 zwalidowanych blueprintów (`bestseller_blueprints.json` v3.0.0)

| Format docelowy | Natywna rozdzielczość | Liczba blueprintów (v3.0.0) | Udział | Kontrakt kompozycyjny (Anti-AI-Slop) |
| :--- | :--- | :---: | :---: | :--- |
| **Phone 9:16 / 19.5:9** | `1440×3120` | **300** | `30,0%` | Czyste górne 34% pod zegar iOS 26/27 Liquid Glass & Android (`97` gotowych pod **Depth Effect** na `30%–36%` wysokości) |
| **Desktop 4K 16:9** | `3840×2160` | **250** | `25,0%` | Spokojny lewy pas `25%–30%` pod kolumny ikon, miękki dolny pasek `8%` pod taskbar/Dock |
| **Ultrawide 21:9** | `3840×1600` | **180** | `18,0%` | Panoramiczny kadr natywny pod zakrzywione 34"–38" QD-OLED/IPS, spokojne lewe `22%–26%` |
| **Dual Monitor 32:9** | `5120×1440` | **180** | `18,0%` | **Ścisła strefa bezel-free `44%–56%`** — dwa niezależne punkty ciężkości (`~25%` i `~75%`) albo osiowa kolumna dokładnie na szwie |
| **Triple Monitor 48:9** | `7680×1440` | **90** | `9,0%` | **Ścisłe strefy bezel-free `29%–37%` i `63%–71%`** — główny motyw w ekranie centralnym (`38%–62%`), spokojne skrzydła boczne |
| **RAZEM** | **5 formatów (0 tabletów)** | **1 000** | **100%** | **`304` True-Black AMOLED (`>=55%` `#000000`) · `200` w 52 Setup Packs + `800` standalone** |

**Rozkład kategorii (1 000 blueprintów):** `nature` (305), `architecture` (177), `minimal` (145), `abstract` (130), `dark` (93), `space` (83), `cars` (53), `sports` (14).
**Rozkład rodzin kolorów (domknięcie luk CTR Pinteresta):** `blue` (221), `orange` (155), `black` (127), `gray` (125), `green` (118), `purple` (82), `red` (76), `white` (54), `pink` (42).
**Rozkład priorytetów:** `P0` = **619**, `P1` = **379**, `P2` = **2** (fale generowania: Wave 1 = `100`, Wave 2 = `342`, Wave 3 = `558`).

**Wielowarstwowa weryfikacja deduplikacji i schematu (0 błędów, 0 ostrzeżeń):**
- `0` duplikatów `slug`, `0` duplikatów `title`, `0` duplikatów `description`, `0` duplikatów `prompt`, `0` duplikatów `pack_id`.
- `0` kolizji slugów i tytułów ze wszystkimi `1 179` istniejącymi plikami JSON w `src/content/wallpapers/`.
- `0` nakładających się motywów w obrębie tego samego formatu (kontrola Jaccard dla tokenów tytułów `< 0,75`, opisów `<= 0,72` i promptów `<= 0,80`).
- `100%` zgodności z [`scripts/check-content.mjs`](scripts/check-content.mjs): tytuły `30–60` znaków bez słowa „wallpaper”, opisy `120–160` znaków bez wyzwalania `PHOTO_CLAIM`, `5–8` znormalizowanych tagów lowercase, wszystkie blueprinty `is_amoled: true` z celem `>= 55%` prawdziwej czerni `#000000`, oraz pełna kontrola w testach jednostkowych [`test/seo-mesh.test.mjs`](test/seo-mesh.test.mjs).

### 9.2. 20 nowych komercyjnych Setup Packs z Fali 3 (`pack-33` – `pack-52`, łącznie 40 komercyjnych + 12 flagowych = 52 pakiety)

Każdy z **40 komercyjnych pakietów 3–4 formatowych** (`pack-13`..`pack-52`) zawiera 3–4 natywne formaty, zblurowany wariant Home Screen (tam gdzie jest telefon), gotowe pliki po podziale z kompensacją ramek (dla 32:9 / 48:9) oraz paletę HEX do synchronizacji Govee / Philips Hue / WLED / Windows Accent — gotowe do publikacji na Lemon Squeezy i Ko-fi (`$9–$12`):

| Pack ID | Nazwa pakietu | Formaty | Kategoria / Kolor | AMOLED | Cena docelowa |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `pack-33-amoled-obsidian-gold-kintsugi` | Obsidian Gold Kintsugi — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | dark / orange | Tak | `$9–$12` |
| `pack-34-rose-pine-moon-cedar-fjord` | Rosé Pine Moon Cove — 4-Screen Dev Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / purple | Nie | `$9–$12` |
| `pack-35-catppuccin-latte-linen-arch` | Catppuccin Latte Plaster — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / white | Nie | `$9–$12` |
| `pack-36-amoled-violet-crystal-prism` | Obsidian Amethyst Prism — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / purple | Tak | `$9–$12` |
| `pack-37-liquid-glass-glacier-teal` | Liquid Glass Glacier Jade — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / green | Nie | `$9–$12` |
| `pack-38-monokai-pro-walnut-brutalist` | Monokai Walnut Brutalist — 4-Screen Desk Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / orange | Nie | `$9–$12` |
| `pack-39-shin-hanga-vermilion-harbor-fog` | Shin-Hanga Vermilion Harbor — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / red | Nie | `$9–$12` |
| `pack-40-pixel-art-midnight-train-viaduct` | Pixel Art Coastal Viaduct — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / blue | Nie | `$9–$12` |
| `pack-41-amoled-bioluminescent-nautilus` | Abyssal Iridescent Nautilus — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | dark / blue | Tak | `$9–$12` |
| `pack-42-retro-dieter-rams-anodized-dial` | Braun Anodized Studio — 4-Screen Retro Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / gray | Nie | `$9–$12` |
| `pack-43-amoled-velvet-peony-chiaroscuro` | Velvet Burgundy Peony — 3-Screen OLED Pack | 3 (9:16, 16:9, 32:9) | nature / red | Tak | `$9` |
| `pack-44-one-dark-slate-sea-stacks` | One Dark Basalt Stacks — 3-Screen Dev Pack | 3 (9:16, 16:9, 32:9) | nature / gray | Nie | `$9` |
| `pack-45-blush-travertine-desert-dusk` | Blush Travertine Dusk — 3-Screen Light Pack | 3 (9:16, 16:9, 32:9) | architecture / pink | Nie | `$9` |
| `pack-46-gouache-provence-cypress-dawn` | Gouache Cypress Dawn — 3-Screen Cozy Pack | 3 (9:16, 16:9, 32:9) | nature / green | Nie | `$9` |
| `pack-47-amoled-forged-carbon-copper` | Stealth Carbon & Copper — 3-Screen OLED Pack | 3 (9:16, 16:9, 32:9) | dark / black | Tak | `$9` |
| `pack-48-amoled-saturn-cassini-void` | Cassini Saturn Void — 3-Format OLED Rig Pack | 3 (16:9, 32:9, 48:9) | space / black | Tak | `$9–$12` |
| `pack-49-flight-sim-stratosphere-dawn` | Stratosphere Dawn Horizon — 3-Format Flight Pack | 3 (16:9, 32:9, 48:9) | nature / blue | Nie | `$9–$12` |
| `pack-50-sim-racing-monaco-harbor-dusk` | Harbor Circuit Dusk — 3-Format Sim-Racing Pack | 3 (16:9, 32:9, 48:9) | cars / gray | Nie | `$9–$12` |
| `pack-51-gruvbox-material-cedar-valley` | Gruvbox Material Cedar — 3-Format Dev Pack | 3 (16:9, 32:9, 48:9) | nature / orange | Nie | `$9` |
| `pack-52-amoled-cobalt-topographic-trench` | Obsidian Cobalt Bathymetry — 3-Format OLED Pack | 3 (16:9, 32:9, 48:9) | minimal / blue | Tak | `$9–$12` |

### 9.3. 5 kolejnych głębokich poradników SEO (`89 → 94`) i rozbudowa `seo-mesh.ts`

Wszystkie 5 nowych poradników napisano w naturalnym angielskim, zarejestrowano w [`src/data/guide-dates.json`](src/data/guide-dates.json) i wpięto obustronnie w [`src/lib/seo-mesh.ts`](src/lib/seo-mesh.ts) (kategorie, narzędzia, huby, poradniki pokrewne oraz JSON-LD `Article` + `WebApplication` + `CollectionPage`):

1. [`calibrate-oled-wallpapers-true-black-zero-burn-in.md`](src/content/guides/calibrate-oled-wallpapers-true-black-zero-burn-in.md) — diagnostyka podniesionej czerni na monitorach QD-OLED/WOLED (Limited RGB `16–235` vs Full `0–255`, Windows 11 SDR-in-HDR sRGB gamma lift, Black Stabilizer), protokół 5 nawyków zero burn-in i weryfikacja `#000000` w `/tools/amoled-black-checker/`.
2. [`5120x1440-super-ultrawide-setup-scaling-guide.md`](src/content/guides/5120x1440-super-ultrawide-setup-scaling-guide.md) — konfiguracja natywnych tapet `5120×1440` dla monitorów 49" 32:9 i zestawów 2×27" QHD: skalowanie DPI (`100%` vs `125%`), DisplayPort 1.4 DSC + `4:4:4`, geometria krzywizny `1000R` vs `1800R` oraz podział bezel-safe w `/tools/dual-monitor-splitter/`.
3. [`best-minimalist-wallpaper-color-palettes-eye-strain-focus.md`](src/content/guides/best-minimalist-wallpaper-color-palettes-eye-strain-focus.md) — 8 przetestowanych ergonomicznych palet HEX (Alabaster, Eucalyptus Sage, Everforest, Gruvbox, Nord, Catppuccin Mocha, Rosé Pine, OLED Charcoal), zjawisko halacji przy astygmatyzmie na czystym `#000000` i dwutrybowa rutyna dzień/wieczór z `/tools/wallpaper-color-palette/`.
4. [`iphone-android-lock-screen-depth-effect-framing-guide.md`](src/content/guides/iphone-android-lock-screen-depth-effect-framing-guide.md) — międzyplatformowa geometria strefy `30%–36%` dla iPhone Depth Effect / Spatial 3D oraz Androida (Samsung One UI, Xiaomi HyperOS, OxygenOS, Pixel), 6 najczęstszych przyczyn awarii segmentacji oraz walidacja w `/tools/depth-effect-crop-checker/` i `/tools/lock-screen-preview/`.
5. [`webp-vs-avif-vs-png-4k-wallpapers.md`](src/content/guides/webp-vs-avif-vs-png-4k-wallpapers.md) — techniczny benchmark formatów przy `3840×2160`: podpróbkowanie chrominancji (`4:4:4` vs `4:2:0`), banding gradientów 8-bit vs 10-bit, wierność `#000000` OLED i obejście 85% transkodera JPEG Windows 11 (`TranscodedWallpaper`).

---

## 10. Fala 4 — Równe 100 poradników SEO + pełny audyt linkowania wewnętrznego (0 orphan pages)

W **Fali 4** domknięto bazę wiedzy serwisu do równych **100 autorytatywnych poradników SEO** (`94 → 100`) oraz wbudowano na stałe audyt grafu linkowania wewnętrznego w [`scripts/audit-dist.mjs`](scripts/audit-dist.mjs) i [`test/seo-mesh.test.mjs`](test/seo-mesh.test.mjs).

### 10.1. 6 nowych poradników SEO z Fali 4 (`94 → 100`)

Wszystkie 6 poradników zarejestrowano w [`src/data/guide-dates.json`](src/data/guide-dates.json) (`100` wpisów 1:1 z `src/content/guides/*.md`) i wpięto obustronnie w [`src/lib/seo-mesh.ts`](src/lib/seo-mesh.ts) oraz [`src/lib/splitter-pages.ts`](src/lib/splitter-pages.ts):

1. [`iphone-16-17-pro-lock-screen-depth-effect-guide.md`](src/content/guides/iphone-16-17-pro-lock-screen-depth-effect-guide.md) — dokładna mapa pikselowa 6,3" `1206×2622`, strefa Dynamic Island (`0–215 px`), linia Depth Effect `30%–36%` (`y = 786–944 px`) i zachowanie ProMotion 1 Hz Always-On Display.
2. [`3440x1440-vs-3840x1600-ultrawide-wallpaper-comparison.md`](src/content/guides/3440x1440-vs-3840x1600-ultrawide-wallpaper-comparison.md) — techniczne porównanie 34" `3440×1440` (`2.389:1`) vs 38" `3840×1600` (`2.400:1`, `110 PPI`), matematyka jednokierunkowego downscalingu (`0,46%` różnicy proporcji) oraz kompozycja dla QD-OLED vs IPS.
3. [`best-minimalist-dark-wallpapers-coding-focus.md`](src/content/guides/best-minimalist-dark-wallpapers-coding-focus.md) — dopasowanie ciemnych minimalistycznych tapet do motywów VS Code / Neovim / terminali półprzezroczystych (Tokyo Night, Catppuccin Mocha, Gruvbox, Nord, Everforest, Kanagawa, Dracula, One Dark Pro).
4. [`match-dual-vertical-horizontal-monitor-wallpapers.md`](src/content/guides/match-dual-vertical-horizontal-monitor-wallpapers.md) — geometria L-kształtnych stanowisk poziom + pion (`27" 1440p + 24" 1080p` / `27" 1440p`), dlaczego Windows `Span` zawodzi, wyrównanie PPI w `/tools/vertical-horizontal-wallpaper-splitter/` vs parowanie paletowe.
5. [`best-true-black-amoled-wallpapers-battery-life.md`](src/content/guides/best-true-black-amoled-wallpapers-battery-life.md) *(scalony z analizą `#000000` vs `#121212` w `DEC-05`)* — fizyka poboru mocy AMOLED (`#000000` vs `#121212` vs `#282A36` vs `#FFFFFF`), krzywa gamma sRGB (`<1%` emisji liniowej dla `#121212`), próg bazowy backplane TFT/DDIC i realna przewaga `#000000` przy 1 Hz AOD i w ciemnym pokoju.
6. [`4k-wallpaper-compression-avoiding-gradient-banding-hdr.md`](src/content/guides/4k-wallpaper-compression-avoiding-gradient-banding-hdr.md) — eliminacja schodkowego bandingu w niebie 4K na monitorach HDR10/OLED i telewizorach 4K: 8-bit vs 10-bit `RGB 4:4:4 Full`, rola mikroziarna ditheringu i bezstratny eksport PNG.

### 10.2. Wyniki audytu linkowania wewnętrznego i trwałe bramki CI

Audyt całego zbudowanego drzewa `dist/` wykrył przed poprawkami dwa subtelne braki, które w Fali 4 wyeliminowano u źródła:
- **Domknięcie luki kategorii na poradnikach OLED:** gałąź OLED w [`getGuideCrossLinks`](src/lib/seo-mesh.ts) linkowała wcześniej tylko do 1 kategorii (`/dark/`) + 3 hubów — po dodaniu `/category/space/` **wszystkie `100/100` poradników** linkują w `<main>` do **>= 2 narzędzi** (faktycznie `>= 3`) i **>= 2 kategorii galerii** (kanonicznych `/dark/`, `/minimal/`, `/category/*/`).
- **Wzmocnienie 5 słabo linkowanych poradników („semi-orphans”):** strony `4k-tv-ambient-wallpaper-setup-guide`, `browser-new-tab-wallpaper`, `carplay-android-auto-wallpaper`, `chromebook` oraz `xbox-custom-background` miały wcześniej tylko 1 link przychodzący z indeksu `/guides/`. Po wpięciu naturalnych linków kontekstowych z nowych poradników Fali 4 **każdy ze 100 poradników ma `>= 2` linki przychodzące**, a w całym indeksowalnym serwisie jest **dokładnie `0` orphan pages**.
- **Stała straż w [`scripts/audit-dist.mjs`](scripts/audit-dist.mjs) i [`test/seo-mesh.test.mjs`](test/seo-mesh.test.mjs):** każdy przyszły build automatycznie blokuje indeksowalne strony-sieroty, poradniki z `< 2` linkami przychodzącymi lub `< 2` linkami do narzędzi / kategorii oraz weryfikuje wszystkie **2 000** blueprintów i **100** Setup Packs.

---

## 11. Fale 5 i 6 — Automatyczny Bundler Monetyzacji + Skalowanie do 2 000 unikalnych blueprintów i 100 Multi-Device Setup Packs

W **Fali 5** zbudowano w pełni przetestowany bundler sprzedażowy [`scripts/wallpaper-factory/generate-pack-bundles.mjs`](scripts/wallpaper-factory/generate-pack-bundles.mjs) (z zestawem testów [`test/pack-bundler.test.mjs`](test/pack-bundler.test.mjs)) oraz poradnik startu sprzedaży [`AG_LAUNCH_MONETIZATION_KIT.md`](AG_LAUNCH_MONETIZATION_KIT.md). W **Fali 6** podwojono bazę produkcyjną z `1 000` do pełnych **`2 000` w pełni unikalnych blueprintów** (`schema_version: "4.0.0"`, `0` powtórek slugów/tytułów/opisów/promptów/motywów) oraz rozszerzono ofertę komercyjną z `52` do **`100` spójnych Multi-Device Setup Packs** (i odświeżono [`scripts/wallpaper-factory/pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) v2.0.0 dla wszystkich 100 paczek).

### 11.1. Rozkład końcowy 2 000 blueprintów (`bestseller_blueprints.json` v4.0.0)

| Format | Rozdzielczość master | Fala 1 | Fala 2 | Fala 3 | **Fala 6 (NOWE)** | **Razem (v4.0.0)** | Udział | Kluczowa zasada anty-slop |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Phone `9:16` / `19.5:9`** | `1440×3120` | 60 | 90 | 150 | **+300** | **600** | 30,0% | Czyste górne `34%` pod zegar iOS 26/27 / Android; **168** kadrów Depth Effect (`30%–36%`) |
| **Desktop 4K `16:9`** | `3840×2160` | 50 | 75 | 125 | **+250** | **500** | 25,0% | Spokojna lewa kolumna `25%–30%` pod ikony + czysty pasek dolny `8%` |
| **Ultrawide `21:9`** | `3840×1600` | 35 | 55 | 90 | **+180** | **360** | 18,0% | Natywny kadr `2.4:1` (bez obcinania góry/dołu), mocne pokrycie QD-OLED |
| **Dual Monitor `32:9`** | `5120×1440` | 35 | 55 | 90 | **+180** | **360** | 18,0% | Strefa bezela `44%–56%` wolna od obiektów focalnych, 2 równoważne akcenty (`25%`/`75%`) |
| **Triple Monitor `48:9`** | `7680×1440` | 20 | 25 | 45 | **+90** | **180** | 9,0% | Czyste łączenia bezeli `29%–37%` i `63%–71%`, główny bohater na ekranie centralnym (`38%–62%`) |
| **RAZEM (zero tabletów)** | — | **200** | **300** | **500** | **+1 000** | **2 000** | **100%** | **`0` błędów, `0` ostrzeżeń, `0` duplikatów i `0` kolizji z 1 179 plikami w katalogu** |

**Kluczowe metryki jakości i dywersyfikacji 2 000 blueprintów:**
- **Paczki vs Standalone:** **100** Multi-Device Setup Packs (**20** flagowych 5-formatowych = `100` blueprintów + **80** komercyjnych 3–4 formatowych = `280` blueprintów, łącznie **`380` blueprintów w paczkach**) + **`1 620` unikalnych blueprintów standalone** = **`2 000`**.
- **Prawdziwy AMOLED/OLED (`#000000` >= 55%):** **`610` blueprintów** (`30,5%` całej bazy) i **`33` pakiety OLED**, wszystkie ze zweryfikowanym kolorem bazowym `#000000`.
- **iOS 26/27 Depth Effect & Spatial 3D:** **`168` dedykowanych blueprintów** (`28%` całej bazy mobilnej `9:16`) z czystą sylwetką na `30%–36%` wysokości.
- **Rozkład kategorii:** `nature` (`548`), `architecture` (`389`), `minimal` (`310`), `abstract` (`281`), `dark` (`192`), `space` (`157`), `cars` (`95`), `sports` (`28`).
- **Rozkład rodzin kolorów (domknięcie deficytów z Gap Analysis):** `blue` (`391`), `orange` (`341`), `green` (`278`), `gray` (`233`), `black` (`185`), `purple` (`159`), `white` (`155`), `red` (`150`), `pink` (`108`) — wszystkie deficytowe kolory Pinterest (`purple`, `red`, `pink`, `green`, `white`) mają teraz `> 100` unikalnych blueprintów!
- **Priorytety wdrożeniowe:** `P0`: **1 231**, `P1`: **767**, `P2`: **2**; podział na fale generowania: Fala 1 (`100`), Fala 2 (`342`), Fala 3 (`558`), Fala 4/6 (`1 000`).
- **Rygor anty-duplikacji i zgodności:** `2 000/2 000` unikalnych slugów, tytułów (`30–49` znaków, zero słowa „wallpaper”), opisów (`132–160` znaków, zero `PHOTO_CLAIM`) i promptów (`45–85` słów); `0` ostrzeżeń Jaccard w obrębie każdego formatu; `0` kolizji krzyżowych wśród 820 nowych blueprintów standalone Fali 6; `0` wzmianek o tabletach.

### 11.2. 48 nowych Multi-Device Setup Packs z Fali 6 (`pack-53` – `pack-100`, łącznie 100 paczek)

Rozszerzenie obejmuje **8 nowych flagowych paczek 5-formatowych** (`pack-53`–`pack-60`, `40` blueprintów, cena `$7 / $9`) oraz **40 nowych komercyjnych paczek 3–4 formatowych** (`pack-61`–`pack-100`: `20×4-fmt` = `80` blueprintów po `$5 / $7` oraz `20×3-fmt` = `60` blueprintów po `$4 / $5`). Wszystkie 100 paczek jest w pełni spakowanych w [`scripts/wallpaper-factory/pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) (**`380` masterów**, **`1 220` plików ZIP**, **`200` unikalnych Pinów Pinterest**, wartość detaliczna katalogu **`$660`**):

| Pack ID | Nazwa pakietu | Formaty | Kategoria / Kolor | AMOLED | Launch / Regular |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `pack-53-ayu-mirage-warm-slate-harbor` | Ayu Mirage Slate Harbor — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | nature / blue | Nie | `$7 / $9` |
| `pack-54-flexoki-ink-parchment-peaks` | Flexoki Ink & Parchment — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | minimal / white | Nie | `$7 / $9` |
| `pack-55-oxocarbon-obsidian-cyan-grid` | Oxocarbon Obsidian Cyan — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | abstract / blue | Tak | `$7 / $9` |
| `pack-56-vesuvius-basalt-obsidian-oled` | Vesuvius Basalt Obsidian — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | dark / black | Tak | `$7 / $9` |
| `pack-57-murano-emerald-glass-curves-oled` | Murano Emerald Glass OLED — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | abstract / green | Tak | `$7 / $9` |
| `pack-58-korean-hanok-rain-cedar-courtyard` | Korean Hanok Rain Courtyard — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / blue | Nie | `$7 / $9` |
| `pack-59-art-deco-obsidian-brass-arch-oled` | Art Deco Obsidian Brass — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / orange | Tak | `$7 / $9` |
| `pack-60-orbital-space-elevator-dawn-limb` | Orbital Elevator Dawn Limb — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | space / blue | Tak | `$7 / $9` |
| `pack-61-zenburn-earth-olive-terrace` | Zenburn Earth Olive Terrace — 4-Screen Dev Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-62-moonfly-midnight-sapphire-oled` | Moonfly Midnight Sapphire — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | dark / blue | Tak | `$5 / $7` |
| `pack-63-shaker-smoked-oak-linen-light` | Shaker Smoked Oak & Linen — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / white | Nie | `$5 / $7` |
| `pack-64-cycladic-limestone-shadow-arch` | Cycladic Limestone Shadow — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / white | Nie | `$5 / $7` |
| `pack-65-atacama-radio-telescope-dusk` | Atacama Radio Array Dusk — 4-Screen Space Pack | 4 (9:16, 16:9, 21:9, 32:9) | space / purple | Nie | `$5 / $7` |
| `pack-66-moroccan-minimal-zellige-shadow` | Minimal Zellige Shadow — 4-Screen Warm Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / orange | Nie | `$5 / $7` |
| `pack-67-icelandic-mossy-lava-field-fog` | Icelandic Mossy Lava Fog — 4-Screen Nature Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-68-swiss-timber-alpine-chalet-mist` | Swiss Timber Meadow Mist — 4-Screen Cozy Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-69-celadon-glaze-crackle-ceramic` | Celadon Crackle Ceramic — 4-Screen Minimal Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / green | Nie | `$5 / $7` |
| `pack-70-titanium-watch-movement-oled` | Titanium Horology Macro — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | dark / gray | Tak | `$5 / $7` |
| `pack-71-brass-maritime-astrolabe-oled` | Brass Maritime Astrolabe — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | dark / orange | Tak | `$5 / $7` |
| `pack-72-pressed-herbarium-ginkgo-parchment` | Herbarium Ginkgo Parchment — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / orange | Nie | `$5 / $7` |
| `pack-73-midnight-jazz-vinyl-tube-oled` | Midnight Vinyl & Tube Glow — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | dark / orange | Tak | `$5 / $7` |
| `pack-74-santa-fe-adobe-clay-twilight` | Santa Fe Adobe Twilight — 4-Screen Warm Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / pink | Nie | `$5 / $7` |
| `pack-75-abyssal-siphonophore-bioluminescence-oled` | Abyssal Siphonophore OLED — 4-Screen Dark Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / blue | Tak | `$5 / $7` |
| `pack-76-nordic-cedar-sauna-slate-mist` | Nordic Cedar Sauna Mist — 4-Screen Cozy Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / orange | Nie | `$5 / $7` |
| `pack-77-bauhaus-ochre-charcoal-curves` | Bauhaus Ochre & Charcoal — 4-Screen Design Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / orange | Nie | `$5 / $7` |
| `pack-78-fluted-frosted-mint-glass` | Fluted Frosted Mint Glass — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / green | Nie | `$5 / $7` |
| `pack-79-amoled-smoked-cobalt-prism` | Smoked Cobalt Prism — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / blue | Tak | `$5 / $7` |
| `pack-80-kyoto-stone-lantern-moss-rain` | Kyoto Stone Lantern Moss — 4-Screen Japan Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-81-pastel-apricot-dune-horizon` | Pastel Apricot Dune — 3-Screen Light Pack | 3 (9:16, 16:9, 32:9) | nature / orange | Nie | `$4 / $5` |
| `pack-82-rainy-elevated-viaduct-fog` | Rainy Elevated Viaduct — 3-Screen Noir Pack | 3 (9:16, 16:9, 32:9) | architecture / gray | Nie | `$4 / $5` |
| `pack-83-brutalist-concrete-atrium-beam` | Brutalist Concrete Atrium — 3-Screen Arch Pack | 3 (9:16, 16:9, 32:9) | architecture / gray | Nie | `$4 / $5` |
| `pack-84-amoled-abyssal-glass-sponge-coral` | Abyssal Glass Sponge — 3-Screen OLED Pack | 3 (9:16, 16:9, 32:9) | nature / blue | Tak | `$4 / $5` |
| `pack-85-saddle-leather-matte-slate-desk` | Saddle Leather & Slate — 3-Screen Desk Pack | 3 (9:16, 16:9, 32:9) | minimal / orange | Nie | `$4 / $5` |
| `pack-86-matte-porcelain-wave-relief` | Matte Porcelain Wave — 3-Screen Light Pack | 3 (9:16, 16:9, 32:9) | abstract / white | Nie | `$4 / $5` |
| `pack-87-patinated-copper-verdigris-wall` | Copper Verdigris Wall — 3-Screen Tactile Pack | 3 (9:16, 16:9, 32:9) | abstract / green | Nie | `$4 / $5` |
| `pack-88-vintage-rangefinder-brass-leather` | Rangefinder Brass & Leather — 3-Screen Retro | 3 (9:16, 16:9, 32:9) | minimal / black | Nie | `$4 / $5` |
| `pack-89-dark-academia-bookbindery-linen` | Bookbindery Linen — 3-Screen Academia Pack | 3 (9:16, 16:9, 32:9) | minimal / red | Nie | `$4 / $5` |
| `pack-90-amoled-obsidian-solar-prominence` | Obsidian Solar Prominence — 3-Screen OLED | 3 (9:16, 16:9, 32:9) | space / orange | Tak | `$4 / $5` |
| `pack-91-sim-racing-wet-spa-forest-curve` | Wet Ardennes Forest Curve — 3-Format Sim Pack | 3 (16:9, 32:9, 48:9) | cars / green | Nie | `$4 / $5` |
| `pack-92-flight-sim-high-cloud-sea-sunset` | High Cloud Sea Sunset — 3-Format Flight Pack | 3 (16:9, 32:9, 48:9) | nature / orange | Nie | `$4 / $5` |
| `pack-93-amoled-stealth-aero-wind-tunnel` | Aero Wind Tunnel Carbon — 3-Format OLED Pack | 3 (16:9, 32:9, 48:9) | cars / black | Tak | `$4 / $5` |
| `pack-94-amoled-lunar-mare-tranquillitatis` | Mare Tranquillitatis — 3-Format OLED Pack | 3 (16:9, 32:9, 48:9) | space / gray | Tak | `$4 / $5` |
| `pack-95-pixel-art-alpine-funicular-dusk` | Pixel Art Alpine Funicular — 3-Format Rig Pack | 3 (16:9, 32:9, 48:9) | architecture / purple | Nie | `$4 / $5` |
| `pack-96-shin-hanga-autumn-wooden-bridge` | Shin-Hanga Autumn Bridge — 3-Format Japan Pack | 3 (16:9, 32:9, 48:9) | nature / red | Nie | `$4 / $5` |
| `pack-97-gouache-tuscan-cypress-hilltop` | Gouache Tuscan Hilltop — 3-Format Cozy Pack | 3 (16:9, 32:9, 48:9) | nature / orange | Nie | `$4 / $5` |
| `pack-98-botanical-pressed-eucalyptus-slate` | Pressed Eucalyptus Slate — 3-Format Minimal | 3 (16:9, 32:9, 48:9) | nature / green | Nie | `$4 / $5` |
| `pack-99-harbor-crane-misty-blue-hour` | Harbor Crane Blue Hour — 3-Format Noir Pack | 3 (16:9, 32:9, 48:9) | architecture / blue | Nie | `$4 / $5` |
| `pack-100-amoled-obsidian-titanium-isobars` | Obsidian Titanium Isobars — 3-Format OLED | 3 (16:9, 32:9, 48:9) | minimal / gray | Tak | `$4 / $5` |

---

## 12. Fala 7 — Skalowanie do 3 000 unikalnych blueprintów, 150 Setup Packs i 12-miesięcznego kalendarza Drip-Feed

W **Fali 7** rozbudowano bazę produkcyjną z `2 000` do pełnych **`3 000` w pełni unikalnych blueprintów** (`schema_version: "5.0.0"`, `0` duplikatów slugów/tytułów/opisów/promptów, `0` błędów i `0` ostrzeżeń walidatora), rozszerzono ofertę komercyjną ze `100` do **`150` Multi-Device Setup Packs** (odświeżając [`scripts/wallpaper-factory/pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) `v3.0.0` — `570` masterów, `1 830` plików ZIP, `300` unikalnych Pinów Pinterest, wartość detaliczna `$990`) oraz zbudowano deterministyczny **12-miesięczny kalendarz publikacji Drip-Feed & sezonowych dropów** ([`scripts/wallpaper-factory/generate-editorial-calendar.mjs`](scripts/wallpaper-factory/generate-editorial-calendar.mjs) → [`editorial_calendar_12m.json`](scripts/wallpaper-factory/editorial_calendar_12m.json) + [`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md)).

### 12.1. Rozkład końcowy 3 000 blueprintów (`bestseller_blueprints.json` v5.0.0)

| Format | Rozdzielczość master | Fale 1–3 | Fala 6 | **Fala 7 (NOWE)** | **Razem (v5.0.0)** | Udział | Kluczowa zasada anty-slop |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Phone `9:16` / `19.5:9`** | `1440×3120` | 300 | +300 | **+300** | **900** | 30,0% | Czyste górne `34%` pod zegar iOS 26/27 / Android; **240** kadrów Depth Effect (`30%–36%`) |
| **Desktop 4K `16:9`** | `3840×2160` | 250 | +250 | **+250** | **750** | 25,0% | Spokojna lewa kolumna `25%–30%` pod ikony + czysty pasek dolny `8%` |
| **Ultrawide `21:9`** | `3840×1600` | 180 | +180 | **+180** | **540** | 18,0% | Natywny kadr `2.4:1` (bez obcinania góry/dołu), mocne pokrycie QD-OLED |
| **Dual Monitor `32:9`** | `5120×1440` | 180 | +180 | **+180** | **540** | 18,0% | Strefa bezela `44%–56%` wolna od obiektów focalnych, 2 równoważne akcenty (`24%`/`75%`) |
| **Triple Monitor `48:9`** | `7680×1440` | 90 | +90 | **+90** | **270** | 9,0% | Czyste łączenia bezeli `29%–37%` i `63%–71%`, główny bohater na ekranie centralnym (`38%–62%`) |
| **RAZEM (zero tabletów)** | — | **1 000** | **+1 000** | **+1 000** | **3 000** | **100%** | **`0` błędów, `0` ostrzeżeń, `0` duplikatów, `0` zimowego bloatu w Fali 7** |

**Kluczowe metryki jakości 3 000 blueprintów:**
- **Paczki vs Standalone:** **150** Multi-Device Setup Packs (**30** flagowych 5-formatowych = `150` blueprintów + **120** komercyjnych 3–4 formatowych = `420` blueprintów, łącznie **`570` blueprintów w paczkach**) + **`2 430` unikalnych blueprintów standalone** = **`3 000`**.
- **Prawdziwy AMOLED/OLED (`#000000` >= 55%):** **`908` blueprintów** (`30,3%` całej bazy) i **`48` pakietów OLED**, wszystkie ze zweryfikowanym bazowym `#000000`.
- **iOS 26/27 Depth Effect & Spatial 3D:** **`240` dedykowanych blueprintów** (`26,7%` całej bazy mobilnej `9:16`) i **`40` paczek Depth-ready**.
- **Rozkład kategorii:** `nature` (`794`), `architecture` (`600`), `minimal` (`485`), `abstract` (`423`), `dark` (`291`), `space` (`228`), `cars` (`136`), `sports` (`43`).
- **Rozkład rodzin kolorów (pełne domknięcie deficytów Pinterest):** `blue` (`535`), `orange` (`492`), `green` (`446`), `gray` (`315`), `red` (`267`), `purple` (`265`), `white` (`249`), `black` (`236`), `pink` (`195`) — każda z 9 rodzin ma już `>= 195` unikalnych blueprintów!
- **Rygor tagów i czystości:** `150` spójnych tagów (liczba tagów singleton spadła z `12` do `8`), `0` błędów gramatycznych, `0` kolizji z `1 179` istniejącymi plikami katalogu, `0` wzmianek o tabletach i `0` zimowych/śnieżnych motywów w całym przyroście Fali 7.
- **12-miesięczny kalendarz publikacji:** pełny harmonogram 48 tygodni w [`editorial_calendar_12m.json`](scripts/wallpaper-factory/editorial_calendar_12m.json) i [`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md) (`250` blueprintów/miesiąc dokładnie × 12 miesięcy = `3 000`, `12–13` Setup Packs/miesiąc = `150`, `100/100` poradników SEO zmapowanych 1:1 bez sierot, weryfikowane automatycznie w [`test/editorial-calendar.test.mjs`](test/editorial-calendar.test.mjs)).

### 12.2. 50 nowych Multi-Device Setup Packs z Fali 7 (`pack-101` – `pack-150`, łącznie 150 paczek)

Rozszerzenie dodaje **10 nowych flagowych paczek 5-formatowych** (`pack-101`–`pack-110`, `50` blueprintów, cena `$7 / $9`) oraz **40 nowych komercyjnych paczek 3–4 formatowych** (`pack-111`–`pack-150`: `20×4-fmt` = `80` blueprintów po `$5 / $7` oraz `20×3-fmt` = `60` blueprintów po `$4 / $5`):

| Pack ID | Nazwa pakietu | Formaty | Kategoria / Kolor | AMOLED | Launch / Regular |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `pack-101-poimandres-teal-obsidian-grid` | Poimandres Teal Obsidian — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | dark / blue | Tak | `$7 / $9` |
| `pack-102-vesper-espresso-amber-monolith` | Vesper Espresso Amber — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | dark / orange | Tak | `$7 / $9` |
| `pack-103-nightfox-dusk-fjord-harbor` | Nightfox Dusk Harbor — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | nature / blue | Nie | `$7 / $9` |
| `pack-104-horizon-coral-obsidian-dune` | Horizon Coral Obsidian — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | nature / pink | Tak | `$7 / $9` |
| `pack-105-palenight-indigo-arch-courtyard` | Palenight Indigo Courtyard — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / purple | Nie | `$7 / $9` |
| `pack-106-carrara-marble-bronze-colonnade` | Carrara Marble & Bronze — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / white | Nie | `$7 / $9` |
| `pack-107-murano-ruby-smoked-fluted-oled` | Murano Ruby Fluted OLED — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | abstract / red | Tak | `$7 / $9` |
| `pack-108-kyoto-bamboo-paper-screen-dawn` | Kyoto Shoji Bamboo Dawn — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | minimal / green | Nie | `$7 / $9` |
| `pack-109-deep-nebula-emerald-pillar-oled` | Carina Emerald Pillar OLED — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | space / green | Tak | `$7 / $9` |
| `pack-110-bauhaus-vermilion-linen-geometry` | Bauhaus Vermilion Linen — Complete Setup Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | minimal / red | Nie | `$7 / $9` |
| `pack-111-kanagawa-lotus-parchment-bay` | Kanagawa Lotus Parchment — 4-Screen Dev Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / white | Nie | `$5 / $7` |
| `pack-112-nordic-birch-acoustic-slat-calm` | Nordic Birch Slat Calm — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / white | Nie | `$5 / $7` |
| `pack-113-amoled-malachite-vein-obsidian` | Obsidian Malachite Vein — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | dark / green | Tak | `$5 / $7` |
| `pack-114-amoled-rose-gold-astrolabe-arc` | Obsidian Rose-Gold Arc — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | dark / pink | Tak | `$5 / $7` |
| `pack-115-liquid-glass-lavender-refraction` | Liquid Glass Lavender Wave — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / purple | Nie | `$5 / $7` |
| `pack-116-liquid-glass-terracotta-prism` | Liquid Glass Terracotta — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / orange | Nie | `$5 / $7` |
| `pack-117-lisbon-azulejo-chalk-shadow` | Lisbon Limestone Shadow — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / blue | Nie | `$5 / $7` |
| `pack-118-dolomites-autumn-larch-meadow` | Dolomites Autumn Meadow — 4-Screen Nature Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / orange | Nie | `$5 / $7` |
| `pack-119-scottish-heather-moor-mist` | Highland Heather Mist — 4-Screen Nature Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / purple | Nie | `$5 / $7` |
| `pack-120-amoled-abyssal-comb-jelly-ribbon` | Abyssal Comb Jelly OLED — 4-Screen Dark Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / blue | Tak | `$5 / $7` |
| `pack-121-tokyo-retro-cassette-deck-walnut` | Analog Walnut Tape Deck — 4-Screen Retro Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / orange | Nie | `$5 / $7` |
| `pack-122-herbarium-pressed-fern-vellum` | Herbarium Maidenhair Vellum — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / green | Nie | `$5 / $7` |
| `pack-123-shin-hanga-indigo-crane-marsh` | Shin-Hanga Indigo Marsh — 4-Screen Japan Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / blue | Nie | `$5 / $7` |
| `pack-124-pixel-art-rooftop-greenhouse-rain` | Pixel Art Rainy Greenhouse — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / green | Nie | `$5 / $7` |
| `pack-125-dark-academia-observatory-brass` | Brass Observatory Study — 4-Screen Academia Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / orange | Nie | `$5 / $7` |
| `pack-126-rose-pine-dawn-sandstone-cove` | Rosé Pine Dawn Sandstone — 4-Screen Dev Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / pink | Nie | `$5 / $7` |
| `pack-127-amoled-obsidian-citrine-slit` | Obsidian Citrine Fluted — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / orange | Tak | `$5 / $7` |
| `pack-128-oaxaca-terracotta-limewash-arch` | Oaxaca Limewash Arch — 4-Screen Warm Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / red | Nie | `$5 / $7` |
| `pack-129-gouache-amalfi-lemon-terrace` | Gouache Citrus Terrace — 4-Screen Cozy Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-130-amoled-stealth-forged-titanium-grid` | Forged Titanium Grid — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | dark / gray | Tak | `$5 / $7` |
| `pack-131-everforest-light-sage-valley` | Everforest Sage Valley — 3-Screen Dev Pack | 3 (9:16, 16:9, 32:9) | nature / green | Nie | `$4 / $5` |
| `pack-132-amoled-crimson-calla-chiaroscuro` | Crimson Calla Noir — 3-Screen OLED Pack | 3 (9:16, 16:9, 32:9) | nature / red | Tak | `$4 / $5` |
| `pack-133-fluted-smoked-plum-glass-panel` | Smoked Plum Fluted Glass — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | abstract / purple | Nie | `$4 / $5` |
| `pack-134-raw-terrazzo-brass-inlay-minimal` | Honed Terrazzo & Brass — 3-Screen Light Pack | 3 (9:16, 16:9, 32:9) | minimal / white | Nie | `$4 / $5` |
| `pack-135-amoled-europa-ice-fracture-limb` | Europa Orbital Limb — 3-Screen OLED Pack | 3 (9:16, 16:9, 32:9) | space / blue | Tak | `$4 / $5` |
| `pack-136-retro-modular-synth-matte-aluminum` | Modular Patch Matrix — 3-Screen Retro Pack | 3 (9:16, 16:9, 32:9) | minimal / gray | Nie | `$4 / $5` |
| `pack-137-kyoto-wet-cobblestone-cedar-eave` | Kyoto Wet Slate Eaves — 3-Screen Japan Pack | 3 (9:16, 16:9, 32:9) | architecture / gray | Nie | `$4 / $5` |
| `pack-138-pastel-sage-layered-paper-topo` | Sage Paper Topography — 3-Screen Light Pack | 3 (9:16, 16:9, 32:9) | minimal / green | Nie | `$4 / $5` |
| `pack-139-amoled-obsidian-orchid-silk-arc` | Obsidian Orchid Silk — 3-Screen OLED Pack | 3 (9:16, 16:9, 32:9) | abstract / pink | Tak | `$4 / $5` |
| `pack-140-midnight-gt-rainy-tunnel-amber` | Midnight Tunnel GT — 3-Screen Auto Pack | 3 (9:16, 16:9, 32:9) | cars / orange | Nie | `$4 / $5` |
| `pack-141-sim-racing-suzuka-twilight-esses` | Twilight Esses Circuit — 3-Format Sim Pack | 3 (16:9, 32:9, 48:9) | cars / red | Nie | `$4 / $5` |
| `pack-142-flight-sim-patagonia-cloud-ridge` | Austral Ridge Flight Deck — 3-Format Flight | 3 (16:9, 32:9, 48:9) | nature / blue | Nie | `$4 / $5` |
| `pack-143-amoled-orbital-ring-station-void` | Orbital Ring Station — 3-Format OLED Pack | 3 (16:9, 32:9, 48:9) | space / black | Tak | `$4 / $5` |
| `pack-144-amoled-obsidian-emerald-bathymetry` | Emerald Trench Isobars — 3-Format OLED Pack | 3 (16:9, 32:9, 48:9) | minimal / green | Tak | `$4 / $5` |
| `pack-145-tokyo-night-storm-harbor-cranes` | Tokyo Night Storm Docks — 3-Format Dev Pack | 3 (16:9, 32:9, 48:9) | architecture / blue | Nie | `$4 / $5` |
| `pack-146-gruvbox-dark-canyon-overlook` | Gruvbox Redrock Overlook — 3-Format Dev Pack | 3 (16:9, 32:9, 48:9) | nature / orange | Nie | `$4 / $5` |
| `pack-147-pixel-art-harbor-ferry-twilight` | Pixel Art Twilight Ferry — 3-Format Rig Pack | 3 (16:9, 32:9, 48:9) | architecture / purple | Nie | `$4 / $5` |
| `pack-148-shin-hanga-misty-bamboo-river` | Shin-Hanga Bamboo River — 3-Format Japan Pack | 3 (16:9, 32:9, 48:9) | nature / green | Nie | `$4 / $5` |
| `pack-149-gouache-cornwall-chalk-headland` | Gouache Coastal Headland — 3-Format Cozy Pack | 3 (16:9, 32:9, 48:9) | nature / blue | Nie | `$4 / $5` |
| `pack-150-minimal-clay-tennis-stadium-dawn` | Terracotta Court Colonnade — 3-Format Sports | 3 (16:9, 32:9, 48:9) | sports / red | Nie | `$4 / $5` |

---

## 13. Finalny Blitz (Fala 8) — 5 000 unikalnych blueprintów, 250 Setup Packs i Social Viral Growth Engine

W **Finalnym Blitzu (Fala 8)** osiągnięto pełną skalę fabryki tapet: rozbudowano [`bestseller_blueprints.json`](scripts/wallpaper-factory/bestseller_blueprints.json) z `3 000` do **`5 000` w pełni unikalnych, wolnych od AI-slopu blueprintów** (`schema_version: "6.0.0"`, `0` błędów, `0` ostrzeżeń i `0` duplikatów zweryfikowanych dokładnym indeksem odwróconym Jaccarda), rozszerzono ofertę ze `150` do **`250` Multi-Device Setup Packs** (odświeżając [`pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) `v4.0.0` — `950` masterów, `3 050` plików ZIP, `500` unikalnych Pinów Pinterest, wartość katalogu `$1 650`), zsynchronizowano 12-miesięczny kalendarz [`editorial_calendar_12m.json`](scripts/wallpaper-factory/editorial_calendar_12m.json) (`v2.0.0`) oraz przygotowano kompletny silnik dystrybucji i konwersji [`AG_SOCIAL_GROWTH_ENGINE.md`](AG_SOCIAL_GROWTH_ENGINE.md).

### 13.1. Rozkład końcowy 5 000 blueprintów (`bestseller_blueprints.json` v6.0.0)

| Format | Rozdzielczość master | Fale 1–7 | **Finalny Blitz (NOWE)** | **Razem (v6.0.0)** | Udział | Kluczowa zasada anty-slop |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Phone `9:16` / `19.5:9`** | `1440×3120` | 900 | **+600** | **1 500** | 30,0% | Czyste górne `34%` pod zegar iOS 26/27 / Android; **386** kadrów Depth Effect (`30%–36%`) |
| **Desktop 4K `16:9`** | `3840×2160` | 750 | **+500** | **1 250** | 25,0% | Spokojna lewa kolumna `25%–30%` pod ikony + czysty pasek dolny `8%` |
| **Ultrawide `21:9`** | `3840×1600` | 540 | **+360** | **900** | 18,0% | Natywny kadr `2.4:1` + szerokie pokrycie QD-OLED |
| **Dual Monitor `32:9`** | `5120×1440` | 540 | **+360** | **900** | 18,0% | Strefa bezela `44%–56%` wolna od obiektów focalnych, 2 akcenty (`24%`/`75%`) |
| **Triple Monitor `48:9`** | `7680×1440` | 270 | **+180** | **450** | 9,0% | Czyste łączenia bezeli `29%–37%` i `63%–71%`, główny bohater na ekranie centralnym (`38%–62%`) |
| **RAZEM (zero tabletów)** | — | **3 000** | **+2 000** | **5 000** | **100%** | **`0` błędów, `0` ostrzeżeń, `0` duplikatów, `0` zimowego bloatu, `1` singleton na 150 tagów** |

**Kluczowe metryki 5 000 blueprintów:**
- **Paczki vs Standalone:** **250** Multi-Device Setup Packs (**50** flagowych 5-formatowych = `250` blueprintów + **200** komercyjnych 3–4 formatowych = `700` blueprintów, łącznie **`950` masterów w paczkach**) + **`4 050` unikalnych blueprintów standalone** = **`5 000`**.
- **Prawdziwy AMOLED/OLED (`#000000` >= 55%):** **`1 516` blueprintów** (`30,3%` bazy) i **`82` pakiety OLED**; **`386`** kadrów iOS Depth Effect i **`66`** paczek Depth-ready.
- **Rozkład kategorii:** `nature` (`1 227`), `architecture` (`1 012`), `minimal` (`938`), `abstract` (`703`), `dark` (`459`), `space` (`371`), `cars` (`216`), `sports` (`74`).
- **Rozkład kolorów:** `blue` (`884`), `orange` (`871`), `green` (`760`), `gray` (`475`), `red` (`459`), `purple` (`456`), `white` (`425`), `pink` (`347`), `black` (`323`) — każda z 9 rodzin ma teraz `>= 323` unikalnych blueprintów!
- **Social Viral & Conversion Engine:** pełne [`AG_SOCIAL_GROWTH_ENGINE.md`](AG_SOCIAL_GROWTH_ENGINE.md) z `60` gotowymi scenariuszami/hookami (`15` TikTok, `15` YouTube Shorts, `15` Reddit z twardą zgodnością `r/Amoledbackgrounds`, `15` Pinterest), kompletnym copywritingiem Lemon Squeezy / Ko-fi oraz 5-mailową sekwencją powitalną i upsellową dla kupujących.

### 13.2. 100 nowych Multi-Device Setup Packs z Finalnego Blitzu (`pack-151` – `pack-250`, łącznie 250 paczek)

Rozszerzenie dodaje **20 nowych flagowych paczek 5-formatowych** (`pack-151`–`pack-170`, `100` blueprintów po `$7 / $9`) oraz **80 nowych komercyjnych paczek 3–4 formatowych** (`pack-171`–`pack-250`: `40×4-fmt` po `$5 / $7` oraz `40×3-fmt` po `$4 / $5`):

| Pack ID | Nazwa pakietu | Formaty | Kategoria / Kolor | AMOLED | Launch / Regular |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `pack-151-cyberdream-obsidian-blade-grid` | Cyberdream Blade Grid — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | dark / blue | Tak | `$7 / $9` |
| `pack-152-mellifluous-walnut-ridge-mist` | Mellifluous Ridge Mist — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | nature / gray | Nie | `$7 / $9` |
| `pack-153-alabaster-light-skylight-atrium` | Alabaster Light Atrium — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / white | Nie | `$7 / $9` |
| `pack-154-modus-vivendi-obsidian-fins` | Modus Vivendi Ribs — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | dark / blue | Tak | `$7 / $9` |
| `pack-155-papercolor-washi-petrol-coast` | PaperColor Washi Coast — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | minimal / white | Nie | `$7 / $9` |
| `pack-156-smoked-amber-quartz-monolith` | Smoked Amber Quartz — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | abstract / orange | Tak | `$7 / $9` |
| `pack-157-kyoto-moss-bronze-belfry-rain` | Kyoto Moss Bell — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / green | Nie | `$7 / $9` |
| `pack-158-marrakech-tadelakt-ochre-basin` | Marrakech Tadelakt — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / orange | Nie | `$7 / $9` |
| `pack-159-patinated-bronze-ribbing-oled` | Patinated Bronze Ribs — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | minimal / orange | Tak | `$7 / $9` |
| `pack-160-adriatic-limestone-barrel-vault` | Adriatic Limestone — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / blue | Nie | `$7 / $9` |
| `pack-161-obsidian-nephrite-jade-wedge` | Obsidian Nephrite — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | abstract / green | Tak | `$7 / $9` |
| `pack-162-hadal-seafan-nautilus-reef` | Abyssal Sea-Fan Reef — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | dark / blue | Tak | `$7 / $9` |
| `pack-163-volcanic-calcite-mineral-seam` | Volcanic Calcite Seam — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | minimal / gray | Tak | `$7 / $9` |
| `pack-164-espresso-walnut-joinery-arch` | Espresso Walnut Arch — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / orange | Nie | `$7 / $9` |
| `pack-165-midnight-cobalt-dome-ridge` | Cobalt Observatory — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | space / blue | Nie | `$7 / $9` |
| `pack-166-bauhaus-graphite-saffron-cut` | Bauhaus Saffron Cut — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | abstract / orange | Nie | `$7 / $9` |
| `pack-167-lagrange-halo-beacon-dawn` | Lagrange Halo Ring — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | space / blue | Nie | `$7 / $9` |
| `pack-168-goryeo-celadon-mist-vessel` | Goryeo Celadon Mist — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | minimal / green | Nie | `$7 / $9` |
| `pack-169-velvet-garnet-silk-fold-oled` | Velvet Garnet Fold — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | abstract / red | Tak | `$7 / $9` |
| `pack-170-rainy-harbor-tramway-bluehour` | Rainy Harbor Tramway — Complete Pack | 5 (9:16, 16:9, 21:9, 32:9, 48:9) | architecture / blue | Nie | `$7 / $9` |
| `pack-171-nordic-soapstone-hearth-minimal` | Nordic Soapstone — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / gray | Nie | `$5 / $7` |
| `pack-172-amoled-fluorite-teal-crystal` | Obsidian Fluorite — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / green | Tak | `$5 / $7` |
| `pack-173-fluted-glass-chartreuse-mist` | Fluted Chartreuse — 4-Screen Glass Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / green | Nie | `$5 / $7` |
| `pack-174-herbarium-pressed-maple-cotton` | Herbarium Maple Leaf — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / red | Nie | `$5 / $7` |
| `pack-175-shinhanga-cedar-ferry-mist` | Shin-Hanga Cedar Ferry — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / blue | Nie | `$5 / $7` |
| `pack-176-gouache-santorini-olive-wall` | Gouache Olive Terrace — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / blue | Nie | `$5 / $7` |
| `pack-177-pixel-art-midnight-bakery-rain` | Pixel Art Rainy Bakery — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / orange | Nie | `$5 / $7` |
| `pack-178-academia-maproom-brass-globe` | Maproom Brass Globe — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / orange | Nie | `$5 / $7` |
| `pack-179-retro-turntable-brushed-slate` | Analog Vinyl Platter — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / gray | Nie | `$5 / $7` |
| `pack-180-amoled-helios-flare-coronagraph` | Solar Coronagraph — 4-Screen OLED Pack | 4 (9:16, 16:9, 21:9, 32:9) | space / orange | Tak | `$5 / $7` |
| `pack-181-solarized-light-sandstone-mesa` | Solarized Light Mesa — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / white | Nie | `$5 / $7` |
| `pack-182-amoled-pyrite-cubic-monolith` | Obsidian Pyrite Cube — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | minimal / orange | Tak | `$5 / $7` |
| `pack-183-fluted-glass-amber-honey-wave` | Fluted Honey Glass — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / orange | Nie | `$5 / $7` |
| `pack-184-amoled-abyssal-lanternfish-arc` | Abyssal Lanternfish — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | dark / blue | Tak | `$5 / $7` |
| `pack-185-cork-terracotta-acoustic-wall` | Raw Cork & Clay — 4-Screen Warm Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / orange | Nie | `$5 / $7` |
| `pack-186-amoled-obsidian-cobalt-topomap` | Obsidian Indigo Topo — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | minimal / blue | Tak | `$5 / $7` |
| `pack-187-herbarium-pressed-olive-linen` | Herbarium Olive Sprig — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-188-amoled-smoked-vermilion-prism` | Smoked Vermilion Lens — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | abstract / red | Tak | `$5 / $7` |
| `pack-189-faroe-basalt-cliff-emerald-sea` | Faroe Sea Cliff Mist — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-190-amoled-carbon-honeycomb-edge` | Forged Carbon Weave — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | dark / black | Tak | `$5 / $7` |
| `pack-191-shinhanga-rain-temple-eaves` | Shin-Hanga Rain Eaves — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / blue | Nie | `$5 / $7` |
| `pack-192-gouache-irish-stone-lighthouse` | Gouache Headland Light — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-193-pixel-art-desert-motel-twilight` | Pixel Art Desert Sign — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / purple | Nie | `$5 / $7` |
| `pack-194-amoled-rose-opal-iridescence` | Obsidian Fire Opal — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | abstract / pink | Tak | `$5 / $7` |
| `pack-195-academia-rainy-violin-luthier` | Luthier Maple Bench — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / orange | Nie | `$5 / $7` |
| `pack-196-retro-nixie-anodized-counter` | Analog Amber Dial — 4-Screen Retro | 4 (9:16, 16:9, 21:9, 32:9) | dark / orange | Nie | `$5 / $7` |
| `pack-197-namib-apricot-clay-pan-dusk` | Namib Clay Pan Dusk — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / orange | Nie | `$5 / $7` |
| `pack-198-amoled-midnight-lotus-petals` | Obsidian Lotus Chiaro — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | nature / pink | Tak | `$5 / $7` |
| `pack-199-dracula-soft-basalt-cathedral` | Dracula Basalt Vault — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / purple | Nie | `$5 / $7` |
| `pack-200-amoled-titan-methane-crescent` | Titan Amber Crescent — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | space / orange | Tak | `$5 / $7` |
| `pack-201-catppuccin-frappe-harbor-dusk` | Catppuccin Frappé Quay — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / blue | Nie | `$5 / $7` |
| `pack-202-amoled-obsidian-cobalt-silk` | Obsidian Cobalt Silk — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | abstract / blue | Tak | `$5 / $7` |
| `pack-203-liquid-glass-apricot-veil` | Liquid Glass Apricot — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | abstract / orange | Nie | `$5 / $7` |
| `pack-204-korean-seowon-pine-pavilion` | Korean Seowon Courtyard — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | architecture / green | Nie | `$5 / $7` |
| `pack-205-amoled-obsidian-verdigris-rib` | Obsidian Verdigris Rib — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | minimal / green | Tak | `$5 / $7` |
| `pack-206-nordic-linen-paper-topography` | Nordic Chalk Topo — 4-Screen Light Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / white | Nie | `$5 / $7` |
| `pack-207-amoled-ringed-cobalt-exoplanet` | Cobalt Exoplanet Ring — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | space / blue | Tak | `$5 / $7` |
| `pack-208-vintage-medium-format-tlr-brass` | Analog Twin-Lens Macro — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | minimal / black | Nie | `$5 / $7` |
| `pack-209-madeira-laurisilva-fern-mist` | Madeira Laurel Mist — 4-Screen Pack | 4 (9:16, 16:9, 21:9, 32:9) | nature / green | Nie | `$5 / $7` |
| `pack-210-amoled-smoked-citrine-arch` | Smoked Topaz Prism — 4-Screen OLED | 4 (9:16, 16:9, 21:9, 32:9) | abstract / orange | Tak | `$5 / $7` |
| `pack-211-kanagawa-dragon-bamboo-fog` | Kanagawa Dragon Fog — 3-Screen Dev Pack | 3 (9:16, 16:9, 32:9) | nature / green | Nie | `$4 / $5` |
| `pack-212-amoled-abyssal-moon-jelly-halo` | Abyssal Moon Jelly — 3-Screen OLED Pack | 3 (9:16, 16:9, 32:9) | dark / purple | Tak | `$4 / $5` |
| `pack-213-bauhaus-terracotta-chalk-arch` | Bauhaus Clay & Ink — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | abstract / red | Nie | `$4 / $5` |
| `pack-214-kyoto-raked-gravel-sand-garden` | Kyoto Raked Gravel — 3-Screen Zen Pack | 3 (9:16, 16:9, 32:9) | minimal / gray | Nie | `$4 / $5` |
| `pack-215-amoled-obsidian-scarlet-maple` | Obsidian Scarlet Leaf — 3-Screen OLED | 3 (9:16, 16:9, 32:9) | nature / red | Tak | `$4 / $5` |
| `pack-216-liquid-glass-celadon-ripple` | Liquid Glass Celadon — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | abstract / green | Nie | `$4 / $5` |
| `pack-217-gouache-provencal-stone-mill` | Gouache Ochre Mill — 3-Screen Cozy Pack | 3 (9:16, 16:9, 32:9) | architecture / orange | Nie | `$4 / $5` |
| `pack-218-pixel-art-coastal-observatory` | Pixel Art Sea Dome — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | space / blue | Nie | `$4 / $5` |
| `pack-219-amoled-forged-brass-monolith` | Obsidian Brushed Brass — 3-Screen OLED | 3 (9:16, 16:9, 32:9) | minimal / orange | Tak | `$4 / $5` |
| `pack-220-nord-light-quartz-dune-calm` | Nord Light Sea Bluff — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | nature / white | Nie | `$4 / $5` |
| `pack-221-herbarium-pressed-ginkgo-slate` | Herbarium Slate Ginkgo — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | nature / gray | Nie | `$4 / $5` |
| `pack-222-amoled-chrysocolla-mineral-arc` | Obsidian Chrysocolla — 3-Screen OLED | 3 (9:16, 16:9, 32:9) | abstract / green | Tak | `$4 / $5` |
| `pack-223-shinhanga-twilight-pagoda-mist` | Shin-Hanga Pagoda Mist — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | architecture / purple | Nie | `$4 / $5` |
| `pack-224-academia-antique-chess-walnut` | Dark Academia Walnut — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | minimal / orange | Nie | `$4 / $5` |
| `pack-225-amoled-obsidian-silver-ripple` | Obsidian Mercury Arc — 3-Screen OLED | 3 (9:16, 16:9, 32:9) | abstract / gray | Tak | `$4 / $5` |
| `pack-226-classic-green-gt-cypress-lane` | British Racing GT Dusk — 3-Screen Auto | 3 (9:16, 16:9, 32:9) | cars / green | Nie | `$4 / $5` |
| `pack-227-terracotta-clay-terrace-steps` | Algarve Clay Steps — 3-Screen Warm Pack | 3 (9:16, 16:9, 32:9) | architecture / orange | Nie | `$4 / $5` |
| `pack-228-amoled-deep-sapphire-eclipse` | Sapphire Lunar Rim — 3-Screen OLED Pack | 3 (9:16, 16:9, 32:9) | space / blue | Tak | `$4 / $5` |
| `pack-229-fluted-glass-dusty-mauve-glow` | Fluted Mauve Glass — 3-Screen Pack | 3 (9:16, 16:9, 32:9) | abstract / pink | Nie | `$4 / $5` |
| `pack-230-matte-basalt-ceramic-ikebana` | Basalt Ikebana Stem — 3-Screen Minimal | 3 (9:16, 16:9, 32:9) | minimal / black | Nie | `$4 / $5` |
| `pack-231-sim-racing-monza-dawn-parabolica` | Autodromo Dawn Curve — 3-Format Sim | 3 (16:9, 32:9, 48:9) | cars / orange | Nie | `$4 / $5` |
| `pack-232-sim-racing-wet-touge-night` | Midnight Touge Rain — 3-Format Sim | 3 (16:9, 32:9, 48:9) | cars / blue | Nie | `$4 / $5` |
| `pack-233-flight-sim-grand-canyon-dawn` | Canyon Rim Flight — 3-Format Flight | 3 (16:9, 32:9, 48:9) | nature / orange | Nie | `$4 / $5` |
| `pack-234-flight-sim-aegean-archipelago` | Aegean Sea Flight — 3-Format Flight | 3 (16:9, 32:9, 48:9) | nature / blue | Nie | `$4 / $5` |
| `pack-235-orbital-martian-caldera-bridge` | Mars Caldera Bridge — 3-Format Sci-Fi | 3 (16:9, 32:9, 48:9) | space / red | Nie | `$4 / $5` |
| `pack-236-orbital-jovian-cloud-observatory` | Jovian Deck Vista — 3-Format Sci-Fi | 3 (16:9, 32:9, 48:9) | space / orange | Nie | `$4 / $5` |
| `pack-237-amoled-obsidian-gold-bathymetry` | Obsidian Gold Trench — 3-Format OLED | 3 (16:9, 32:9, 48:9) | minimal / orange | Tak | `$4 / $5` |
| `pack-238-amoled-obsidian-ruby-topography` | Obsidian Ruby Ridge — 3-Format OLED | 3 (16:9, 32:9, 48:9) | minimal / red | Tak | `$4 / $5` |
| `pack-239-amoled-void-kuiper-comet-tail` | Kuiper Silver Comet — 3-Format OLED | 3 (16:9, 32:9, 48:9) | space / white | Tak | `$4 / $5` |
| `pack-240-amoled-stealth-splitter-tunnel` | Carbon Aero Tunnel — 3-Format OLED | 3 (16:9, 32:9, 48:9) | cars / black | Tak | `$4 / $5` |
| `pack-241-amoled-tanzanite-crystal-seam` | Obsidian Tanzanite — 3-Format OLED | 3 (16:9, 32:9, 48:9) | abstract / purple | Tak | `$4 / $5` |
| `pack-242-amoled-glass-squid-bioluminescence` | Hadal Squid Biolume — 3-Format OLED | 3 (16:9, 32:9, 48:9) | dark / purple | Tak | `$4 / $5` |
| `pack-243-catppuccin-mocha-alpine-lake` | Catppuccin Mocha Tarn — 3-Format Dev | 3 (16:9, 32:9, 48:9) | nature / purple | Nie | `$4 / $5` |
| `pack-244-nord-fjord-basalt-colonnade` | Nord Slate Pier — 3-Format Dev Pack | 3 (16:9, 32:9, 48:9) | architecture / blue | Nie | `$4 / $5` |
| `pack-245-everforest-dark-cedar-ravine` | Everforest Moss Gorge — 3-Format Dev | 3 (16:9, 32:9, 48:9) | nature / green | Nie | `$4 / $5` |
| `pack-246-shinhanga-moonlit-reed-bay` | Shin-Hanga Reed Bay — 3-Format Japan | 3 (16:9, 32:9, 48:9) | nature / blue | Nie | `$4 / $5` |
| `pack-247-gouache-highland-stone-viaduct` | Gouache Moor Viaduct — 3-Format Cozy | 3 (16:9, 32:9, 48:9) | architecture / green | Nie | `$4 / $5` |
| `pack-248-pixel-art-elevated-monorail-dusk` | Pixel Art Bay Rail — 3-Format Rig | 3 (16:9, 32:9, 48:9) | architecture / blue | Nie | `$4 / $5` |
| `pack-249-minimal-coastal-golf-dunes-dawn` | Coastal Links Dunes — 3-Format Sport | 3 (16:9, 32:9, 48:9) | sports / green | Nie | `$4 / $5` |
| `pack-250-minimal-olympic-lap-lanes-dawn` | Cobalt Lap Pool Dawn — 3-Format Sport | 3 (16:9, 32:9, 48:9) | sports / blue | Nie | `$4 / $5` |

