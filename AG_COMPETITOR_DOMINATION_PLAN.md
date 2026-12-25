# Głęboka Analiza Konkurencji & Plan Dominacji SEO i Monetyzacji 2026–2027 (`prettyscreens.com`)

**Data audytu:** 25 grudnia 2026  
**Branch:** `ag-custom-cropper-tool`  
**Punkt startowy (zweryfikowany na repozytorium):** **786** aktywnych tapet (+ 393 wycofanych `noindex` w `retired.json`, łącznie 1 179 plików), **2 052** zbudowanych stron HTML, **1 097** zindeksowanych URL w zshardowanym `sitemap-index.xml` (`entryLimit: 1000`), **89** poradników sprzętowych/OS, **47** par Desktop+Phone, **34** aktywne kolekcje, **13** interaktywnych narzędzi przeglądarkowych (`Global CSS: 36.2 KB`, max JS `43.4 KB`, `0` zewnętrznych fontów, Lighthouse Mobile `98–99`), Cloudflare Workers + R2 (`2.63 GB / 10.00 GB` Free Tier, `$0` egress), eksporter **867 Pinów Pinterest CSV** + **IndexNow CLI**.

---

> **KRYTYCZNY ALERT RYNKOWY 2026–2027 (CHECKOUT / MoR):**  
> **Lemon Squeezy zamknęło rejestrację nowych sprzedawców 16 listopada 2026 r. i definitywnie kończy przetwarzanie płatności 31 marca 2027 r.** (po przejęciu przez Stripe). Ponieważ w `src/site.config.mjs` flaga `premiumEnabled` nadal wynosi `false`, a wszystkie 18 plików w `src/content/premium/*.json` ma puste `buyUrl`, **nie należy już uruchamiać sprzedaży na Lemon Squeezy**. W Sekcji 2 i Sekcji 4 zamieszczono zarówno dokładną ekonomię opłat Lemon Squeezy (punkt odniesienia), jak i gotowe zamienniki Merchant of Record na 2027 rok działające w Polsce/UE (**Polar.sh**, **Creem.io**, **Payhip**, **Paddle**, **Stripe Managed Payments**), które wpinają się w to samo pole `buyUrl` bez przebudowy kodu.

---

## 1. Teardown Agregatorów Tapet: Wallhaven, WallpaperCave, WallpaperFlare (Subagent #1)

### 1.1 Kondycja rynkowa Q4 2026 (Semrush / Similarweb)

Wszystkie trzy historyczne agregatory tracą impet organiczny w Q4 2026, otwierając lukę dla ultraszybkich, kuratorowanych serwisów narzędziowych z czystym UX:

| Wymiar | **Wallhaven** (`wallhaven.cc`) | **WallpaperCave** (`wallpapercave.com`) | **WallpaperFlare** (`wallpaperflare.com`) | **PrettyScreens** (`prettyscreens.com`) |
| --- | --- | --- | --- | --- |
| **Ruch i trend (X–XI 2026)** | ~3.0M wizyt/mies.; spadek rankingu `7 419 → 8 023` | **9.06M** wizyt (**-10.36% m/m**), organic **-2.63% m/m** | **3.66M** wizyt (**-15.46% m/m**), backlinki **-8.32%**, spadek rankingu `11 517 → 16 834` | 786 aktywnych tapet, 89 poradników, 13 narzędzi, gotowy pipeline do 5 000+ |
| **Główny kanał ruchu** | **63.16% Direct** (zakładki power-userów + API); słabe SEO | **Organic Search #1** (albumy UGC), **71.5% Desktop / 28.5% Mobile** | **51.6% Organic** (ekstremalnie podatny na Spam/HCU) | Huby sprzętowe + narzędzia link-magnet + Pinterest + poradniki E-E-A-T |
| **Struktura URL** | `/w/<6-znakowy-ID>`, `/tag/<liczba>`, `/search?q=...` (zero słów kluczowych w URL!) | `/<temat>-wallpapers` (masowa kanibalizacja albumów UGC), `/w/wp<id>` (puste wrappery) | `/<keyword-stuffed>-wallpaper-<id>` + **90+ indeksowanych `/download/<WxH>` na 1 obraz** + indeksowane `/search?wallpaper=...` | Czyste kanoniczne `/wallpaper/<slug>/`, `/4k/<topic>/`, `/phone/<topic>/`, `/resolution/<WxH>/`, `/devices/<slug>/`, `noindex` na `/search/`, retired i cienkich tagach |
| **Filtry i jakość plików** | Mocne filtry (`atleast`, `ratios`, 29 kolorów), ale zero weryfikacji OLED/bezel i dominacja anime | Brak ścisłych filtrów rozdzielczości; albumy „4K” pełne plików 1280×800 i 998×998 | **Aktywnie mylące:** `/search?wallpaper=4k` zwraca 2560×1440; ślepy crop serwerowy 3:2 → 5760×1080 tnie obiekty; na stronie głównej literalny tag `watermarked` i zepsute tłumaczenia z rosyjskiego | Twardy predykat `isTrue4kWallpaper` (`w ≥ 3840 && h ≥ 2160`), 100% zoom QA, jawna proweniencja, izolacja `/motivation/` i `manga-ink` |
| **CWV, reklamy i zaufanie** | Mało reklam, ale **zero AVIF/WebP** (surowe JPG/PNG), wyzwania Cloudflare, limit API 45 req/min | **37 trackerów reklamowych**, ciężki CLS niszczący mobile (tylko 28.5% mobile!), ostrzeżenia **Malwarebytes** przed fałszywymi przyciskami Download | **Popundery click-hijacking**, fałszywe CAPTCHA z powiadomieniami scareware, legacy JPEG na `c0–c4`, 90 linków w DOM na karcie | **Global CSS 36.2 KB**, max JS `43.4 KB`, `0` zewnętrznych fontów, `preview.avif` **-38.8%** vs WebP, Lighthouse **98–99 Mobile**, brak pop-upów i timerów |

> **Wschodzący konkurent na radarze:** **`4kwallpapers.com`** (**12.78M wizyt**, rank `3 999`, `8.8` odsłon/wizytę) przejmuje ogólny ruch „4K wallpaper” dzięki czystszemu UI. Wniosek strategiczny: `prettyscreens.com` **nie wygrywa masowym wolumenem anime/celebrytów (ryzyko DMCA)**, tylko **czystym kuratorstwem bez obcego IP + precyzją sprzętową (OLED / 32:9 / 48:9 / 5K2K / HiDPI) + 13 narzędziami przeglądarkowymi + szybkością 98–99 Lighthouse**.

### 1.2 Cztery luki SEO, w których `prettyscreens.com` bije agregatory w 2026–2027
1. **Sprzętowy long-tail i nowe monitory 2026–2027:** Agregatory nie potrafią rankować na zapytania typu *„27-inch 1440p vs 4K wallpaper scaling”*, *„prevent QD-OLED burn-in dark wallpaper”*, *„mixed horizontal + vertical monitor bezel crop”*. Warto dodać nowe huby i presety dla gorących rozdzielczości 2026–2027: **`5120×2160` (5K2K 21:9 OLED, np. LG 45GX950A)** oraz **`7680×2160` (Dual 4K 32:9, np. Samsung 57" Odyssey Neo G9)**.
2. **Narzędzia przeglądarkowe jako silnik naturalnych backlinków:** Żaden z 3 gigantów nie ma bezuploadowych narzędzi Canvas (Bezel Cropper, Govee/Hue/WLED/VS Code Desk RGB Matcher, Monitor PPI + Day/Night OLED, Print DPI Checker, AMOLED `#000000` Checker). Każde narzędzie ma schemat `WebApplication` + `HowTo` + `FAQPage` i generuje organiczne linki z Reddita, GitHuba i YouTube.
3. **Przewaga Mobile & OLED:** WallpaperCave ma zaledwie 28.5% ruchu z telefonów przez ciężki ad-tech, a WallpaperFlare odstrasza użytkowników mobilnych scareware'em. PrettyScreens dostarcza `hero-900.avif` + zegarowo bezpieczną górną strefę (`Lock Screen Preview` + `Depth Effect Checker` + 22 huby `/phone/*`).
4. **Gotowość AI-Search (GEO/AEO):** Pełny schemat `ImageObject` (z licencją), editorial `story` dla każdej tapety, jawna allowlista AI-botów w `robots.txt` oraz zaktualizowany `/llms.txt` (w ramach tej fali dopisano w `src/pages/llms.txt.ts` wszystkie 4 nowe flagowe narzędzia z Fal 3–8!).

---

## 2. Teardown Twórców Paczek Tapet: Oliur, Canoopsy, Nomad, Backdrops (Subagent #2)

### 2.1 Macierz cenowa i produktowa (2025–2026)

| Twórca / Aplikacja | Stack płatności | Pakiet wejściowy | Flagowa paczka | Bundle / All-Access | Model subskrypcyjny | Kluczowe wyróżniki wartości |
| --- | --- | --- | --- | --- | --- | --- |
| **Oliur / PlatSupply** (`platsupply.com`) | Shopify + Gumroad (wtórnie) | **$9 USD** (małe paczki) | **$16–$19 USD** (25–32 tapet 6K; *Acrylic Paint* wygenerowało **$40 000+**) | **$129 USD** promo / $349 reg (*All 28+ packs + wszystkie przyszłe*, jednorazowo) | Mac App **$5/mies. lub $39/rok** (zakup paczki odblokowuje ją w apce za darmo) | Zdjęcia lifestyle (monitor + telefon w dłoni), 6K desktop + mobile, Light/Dark, *„Buy 1 pack, get 2nd 50% off”*. |
| **Canoopsy** (`canoopsy.media`) | Shopify (CAD + waluty lokalne) | **$3–$5 CAD** (~$2.20–$3.65) | **$7–$9 CAD** (~$5.10–$6.60) za 8–16 tapet (*Day + Night*) | **$15–$17 CAD** (~$11–$12.50) za 35–38 tapet | Brak (100% one-time) + cross-sell **iOS Icon Packs ($9–$14 CAD)** | Spójne pary Day/Night, kolaboracje z innymi twórcami, cross-sell ikon iOS 26 Liquid Glass. |
| **Backdrops App** | App Store / Google Play IAP | **$1.99–$2.99** kolekcje | **Backdrops Pro: $4.99 jednorazowo** | Pro + Tip **$6.99 / $8.99** | Darmowa wersja z reklamami + Play Pass | **Zero subskrypcji** (4.7★ — użytkownicy chwalą jako przeciwieństwo MKBHD Panels). |
| **Nomad Goods** | Shopify (sklep hardware) | **$0** (darmowe) | **$0** (*Topo*, *Strata*, *Terrain*) | Monetyzuje fizyczne etui/paski **$40–$90+** | Alerty e-mail/SMS o nowych dropach | Budowanie marki + zerowy CAC z SEO/social + dopasowanie do fizycznych akcesoriów. |
| **Basic Apple Guy** | Squarespace + Tip Jar | **$0** (wszystko za darmo) | **CA$2.99** („**Model WinRAR**” — 1 klik za `.zip` całej serii) | Merch + zaufani sponsorzy | Brak (400k wizyt/mies., 100k RSS) | **6K Mac (`6016×3900`) + iPad + iPhone** w jednym czystym ZIP-ie — płaci się za wygodę i wsparcie. |
| **MKBHD Panels** *(zamknięte 31 XII 2025)* | Subskrypcja iOS/Android | 1080p za wieloma reklamami | — | — | **$12/mies. lub $50/rok** → **klapa i zwroty** | **Lekcja krytyczna:** statyczne tapety nie utrzymają subskrypcji $50/rok; agresywne reklamy i słabe AI niszczą zaufanie. |

### 2.2 Przebudowa `/premium/` w `prettyscreens.com` (z 18× `$4` → Drabina Paczek o wysokim AOV)

Obecne 18 plików w `src/content/premium/` (3 serie po 6: *Obsidian Minimal*, *Light on Water*, *Distant Worlds*) w cenie `$4`/szt. traci **~18–22%** na stałej opłacie MoR i słabo wyróżnia się na tle darmowego 4K w galerii. Rekomendowana struktura **4 SKU na start**:

1. **`$7–$10` Series 6-Pack** (*Obsidian Minimal*, *Light on Water*, *Distant Worlds*): wszystkie 6 projektów serii w **6K/8K desktop (`6016×3384` / `7680×4320`) + natywne 32:9 (`5120×1440`) + Lock Screen Phone + rozmyty Home Screen + zweryfikowane `#000000` AMOLED + gotowy zestaw JSON pod Govee / Philips Hue `xy` / WLED / Razer Chroma / VS Code** *(unikalna przewaga, której nie ma ani Oliur, ani Canoopsy!)*.
2. **`$12` Pro Setup / Print Bundle**: 12 masterów bezstratnych (w tym warianty **300 DPI Print-Master `7200×10800`** pod plakaty A2/24×36″ z osobistą licencją wydruku).
3. **`$24–$29` Complete Studio Vault** *(kotwica AOV — 35–50% kupujących wybiera bundel)*: wszystkie 3 serie (18 projektów / 54+ plików) + przyszłe dropy 2027 w cenie/ze zniżką.
4. **Opcjonalny „WinRAR Tip Pack” (`$3.99`)** na najpopularniejszych darmowych kolekcjach (np. `/collections/dual-monitor-panoramas/`): *„Pobierz całą darmową kolekcję jako 1 plik ZIP i wesprzyj PrettyScreens”* (zero paywalla!).

### 2.3 Anatomia konwertującej strony `/premium/[slug]/` + Mostki z 13 narzędzi
- **Upgrade karty produktu:** galeria 4–6 slajdów (mockup biurka + telefon w dłoni + contact sheet 6 kafelków + **nieznakowany wycinek 1:1 400×400 px jako dowód ostrości 6K/8K**), darmowy **1-wallpaper taste-test** (zapis na newsletter → automatyczny ZIP + kod -20% ważny 48h), przejrzysta licencja, kotwica do *Complete Vault* oraz **checkout overlay** z Apple Pay / Google Pay.
- **Bezkolizyjne mostki z narzędzi (po akcji lub przy suficie rozdzielczości — zero paywalli!):**
  - `Multi-Monitor Studio` (gdy szerokość > 3840 px) → *„Rozciąganie 4K na 5120 px+ traci ostrość — sprawdź natywne mastery 6K i 32:9”*,
  - `Desk RGB Matcher` (po skopiowaniu kodów LED/VS Code) → *„Każdy Studio Pack zawiera gotowe presety Govee/Hue/WLED/VS Code”*,
  - `Monitor PPI Finder` (dla ekranów 5K/6K/OLED) → pill *„True 6K/8K Studio Packs →”*,
  - `Print DPI Checker` (gdy 4K spada poniżej 150 DPI na A2/24×36″) → *„8K Print-Master Pack (300 DPI ready)”*,
  - `#post-dl-panel` w `DownloadPanel.astro` (po rozpoczęciu darmowego pobierania) → 1 dopasowana tematycznie karta serii.

---

## 3. Silnik Outreach YouTube & TikTok: 30 Typów Twórców + 5 Szablonów (Subagent #3)

### 3.1 Realia linkowania i pułapka atrybucji w `prettyscreens.com`
- **Linki w opisach YouTube / bio TikTok (`nofollow`)** budują skoki ruchu referral, wyszukiwania brandowe (`"prettyscreens"` w GSC) oraz wtórne agregacje na portalach technologicznych (*9to5Mac*, *Geeky Gadgets*, *XDA* — DR 65–85 **dofollow**).
- **Bezpośrednie linki `dofollow`** zdobywa się celując w twórców mających **własne strony**: blogi towarzyszące (*companion desk tour posts*), strony `/uses`, **repozytoria GitHub `dotfiles`**, newslettery Substack/Beehiiv oraz poradniki WLED na Hackster/Instructables.
- **Uwaga techniczna (Cloudflare Web Analytics):** włączony w `src/site.config.mjs` `cfAnalyticsToken` **obcina parametry `?utm_*`**. Zamiast brzydkich linków UTM, dawaj twórcom czyste, kanoniczne ścieżki typu **`prettyscreens.com/collections/<creator-slug>/`** — CF Web Analytics zlicza dokładne ścieżki stron, widzowie chętniej klikają, a każdy skopiowany link na blogu/forum buduje kanoniczny backlink!

### 3.2 Lista 30 typów twórców (YouTube & TikTok, 2026–2027)

> Poziomy: **Nano** (1k–10k) · **Micro** (10k–50k) · **Mid** (50k–250k) · **Macro** (250k+)

| # | Typ twórcy / Nisza | Platforma | Docelowy tier | Konkretna oferta z `prettyscreens.com` | Oczekiwany link / kanał ruchu |
| -: | --- | --- | --- | --- | --- |
| **A. Minimal Desk & Mac Setups** | | | | | |
| 1 | Minimalist MacBook & Studio Display Desk Tours | YouTube + Shorts | Micro–Mid | Dedykowany 10-pak „Warm Minimal 4K” + `/tools/mac-dual-monitor-wallpaper-splitter/` | Opis YT + blog towarzyszący / Notion (**dofollow**) |
| 2 | Cozy / Warm-Wood / Japandi Desk Aesthetics | TikTok + Shorts | Nano–Micro | Darmowy zestaw `/matching/` (Desktop + iPhone) na czystym URL bez logowania | Link w bio / Linktree + wyszukiwania brandowe |
| 3 | Budget / Dorm / IKEA Karlby Desk Makeovers | YouTube + TikTok | Nano–Micro | „Zero-Dollar Upgrade”: 4K + `/tools/desktop-icon-organizer/` + `/tools/wallpaper-color-palette/` | Opis YT, `r/desksetup`, przypięty komentarz |
| 4 | Viewer Setup Showcase („Setup Wars”) | YouTube | Mid–Macro | „Submitter Prep Toolkit” (`/tools/multi-monitor-cropper/` + `/tools/desk-rgb-theme-matcher/`) | Strona zasad zgłoszeń (**dofollow**) + powtarzalny shoutout |
| 5 | Hybrid Mac + PC / Stacked & Mixed Monitor Builders | YouTube | Micro–Mid | `/tools/vertical-horizontal-wallpaper-splitter/` + `/tools/stacked-monitor-wallpaper-splitter/` | Opis YT, strony `/uses` / Kit.co (**dofollow**) |
| 6 | Creator Studio Tour Bloggers (YouTube + własny blog) | YouTube + Blog | Micro–Mid | Paczka dopasowana do studia + `/tools/monitor-resolution-finder/` | **Wysokiej jakości contextual dofollow** na blogu |
| **B. Gaming / OLED / Ultrawide Battlestations** | | | | | |
| 7 | Recenzenci monitorów OLED / QD-OLED | YouTube | Micro–Macro | Testowa paczka true-black 4K/32:9 + `/tools/amoled-black-checker/` + `/tools/monitor-resolution-finder/` | Opis YT + pisemne recenzje / Patreon (**dofollow**) |
| 8 | Twórcy setupów 49″ 32:9 & 57″ Dual-4K (Odyssey G9) | YouTube + TikTok | Nano–Mid | `/devices/odyssey-g9/` + `/ultrawide/` + `/tools/multi-monitor-cropper/` | Opis YT, `r/ultrawidemasterrace`, Discord |
| 9 | Kanały testów wypalania OLED (Burn-In) | YouTube | Nano–Mid | `/tools/amoled-black-checker/` (konwersja ciemnej szarości w czyste `#000000`) + `/amoled/` | Opis YT, przypięty komentarz, poradniki OLED (**dofollow**) |
| 10 | Sim-Racing & Flight-Sim Triple-Monitor Rigs | YouTube + TikTok | Nano–Micro | `/tools/triple-monitor-splitter/` + bezel-gap trim + `/category/cars/` | Fora/blogi sim-racing (**dofollow**) + opis YT |
| 11 | Stealth / All-Black Battlestation Short-Form | TikTok + Shorts | Nano–Micro | 12-pak „Stealth OLED Dark” + wizualny hook przed/po w `AMOLED Black Checker` | Bio TikTok + viralowe pętle komentarzy „link?” |
| 12 | Recenzenci klawiatur mechanicznych, keycapów i RGB | YouTube + TikTok | Micro–Mid | `/tools/desk-rgb-theme-matcher/` (Razer Chroma / keycap HEX) + `/tools/wallpaper-color-palette/` | Opis YT, Geekhack, Discord `#setup-showcase` |
| **C. iPhone & Android Customization** | | | | | |
| 13 | YouTuberzy iOS Lock Screen & Depth Effect | YouTube + Shorts | Micro–Macro | `/tools/depth-effect-crop-checker/` + `/tools/lock-screen-preview/` (darmowa alternatywa dla apek $10/tydz.) | Przypięty komentarz + syndykacja do blogów Apple (**DR 70+ dofollow**) |
| 14 | TikTok „Steal My iPhone Setup” & Widżety | TikTok + Reels | Nano–Micro | 15-sekundowy hook: `Lock Screen Preview` (natychmiastowy rozmyty Home Screen) + darmowy pak | Beacons / Linktree + skoki ruchu mobile |
| 15 | Samsung Galaxy Ultra / One UI & Good Lock | YouTube + TikTok | Micro–Mid | `/devices/samsung-galaxy-ultra/` + `AMOLED Black Checker` + One UI Color Palette | Opis YT, portale Android (**dofollow**), Telegram |
| 16 | Nothing Phone / Pixel / Minimal Android Launchers | YouTube + TikTok | Nano–Micro | Minimal monochrome (`/minimal/`, `/dark/`, `/android/`) + `Lock Screen Preview` | `r/androidthemes`, listy zasobów GitHub/blog (**dofollow**) |
| 17 | Foldable (Z Fold / Pixel Fold) & iPad Pro Workspaces | YouTube + TikTok | Nano–Micro | Dedykowane huby `/foldable/` i `/ipad/` + `/create/` (bez rozciągania kwadratu) | Opis YT, szablony Notion iPad (**dofollow**) |
| 18 | Cross-Device „Matching Phone + Laptop + Tablet” | TikTok + Shorts | Nano–Micro | `/matching/` + `Multi-Monitor Studio` (tryb Phone + Desktop) + `Desk RGB Matcher` | Bio + przypięty komentarz, wysoka liczba stron/sesję |
| **D. Coding / Productivity / Architecture Aesthetics** | | | | | |
| 19 | Programiści „Day in the Life” & Coding Desks | YouTube + TikTok | Micro–Mid | `/tools/desk-rgb-theme-matcher/` (eksport **VS Code JSON + CSS `:root`**) + ciemne tapety | Strony `/uses`, Dev.to / Hashnode (**silny dofollow**) |
| 20 | Windows 11 Desktop Ricing (Windhawk / Rainmeter) | YouTube (tutoriale) | Micro–Mid | `Desk RGB Matcher` (WCAG Windows 11 Accent) + `Icon Organizer` + statyczne 4K (0% RAM) | Evergreen tutoriale YT + blogi poradnikowe (**dofollow**) |
| 21 | Linux Tiling WM & Dotfiles (Hyprland / NixOS) | YouTube + GitHub | Nano–Micro | `Desk RGB Matcher` (paleta HEX/CSS dla `waybar`/terminala) + ciemne 4K/ultrawide | **GitHub `dotfiles` README**, `r/unixporn`, blogi Linux |
| 22 | Notion, Digital Minimalism & Organizacja Pulpitu | YouTube + Newsletter | Micro–Mid | `/tools/desktop-icon-organizer/` + `/calendar/` + `/motivation/year-progress/` | Archiwa webowe Substack/Beehiiv (**dofollow**) + opisy YT |
| 23 | „2027 Reset” / Vision Board / Study-With-Me | TikTok + YouTube | Nano–Mid | **Hit Q4 2026 / Q1 2027:** `/tools/vision-board-2027/` + `/calendar/` + `/motivation/2027-goals/` | Sezonowe fale TikTok + blogi studenckie (**dofollow**) |
| 24 | Architektura, 3D / Blender & Industrial Design | YouTube + TikTok | Nano–Mid | `/category/architecture/` + `Monitor PPI Finder` (5K/6K) + `Print DPI Checker` | Blogi studiów projektowych, Behance/Substack (**dofollow**) |
| **E. Print / Wall Art & Smart Lighting (Govee / Hue / WLED)** | | | | | |
| 25 | Recenzenci oświetlenia Govee RGBIC | YouTube + TikTok | Micro–Mid | `/tools/desk-rgb-theme-matcher/` — gotowe wartości **Govee RGB + HEX** w 10 sekund | Opis YT + blogi smart-home (**dofollow**) |
| 26 | Twórcy Philips Hue Sync & Ambient Interior | YouTube + TikTok | Micro–Mid | `/tools/desk-rgb-theme-matcher/` — natywne współrzędne **CIE 1931 `xy`** bez Sync Boxa za $250 | Opis YT, blogi Hue, `r/Hue` (**dofollow**) |
| 27 | DIY WLED / ESP32 / Hyperion Ambilight Makers | YouTube + Hackster | Nano–Micro | `/tools/desk-rgb-theme-matcher/` — gotowy **payload JSON WLED `/json/state`** | **Wysokie DR dofollow z Hackster.io, Instructables, GitHub** |
| 28 | Budżetowy Home Office Wall Art & DIY Plakaty | TikTok + YouTube | Nano–Micro | `/tools/print-dpi-checker/` (kontrola A3/A2/24×36″ przed drukiem) + spójna tapeta | Blogi home-office makeover (**dofollow**) + Pinterest |
| 29 | Edukatorzy druku Fine-Art / POD / Fotografii | YouTube | Micro–Mid | `/tools/print-dpi-checker/` jako darmowy sprawdzacz 300 vs 150 DPI i crop-loss | Poradniki druku na blogach foto/POD (**wysoka relewancja dofollow**) |
| 30 | Kinowe „Night-Mode Desk Glow-Up” & ASMR | TikTok + Shorts | Nano–Micro | 15s przejście przed/po: tapeta + `Desk RGB Matcher` + `Ambient Room Lighting Simulator` | Bio TikTok, przypięty komentarz, wysoki współczynnik zapisów |

### 3.3 Pięć gotowych szablonów Cold Outreach (EN)

*(Zasada higieny: zawsze obejrzyj 60s filmu z ostatnich 14 dni, uzupełnij `[nawiasy]`, wysyłaj z ludzkiego imienia `contact@prettyscreens.com`, zero załączników w Touch #1, maks. 25–30 wysyłek/tydz., SPF/DKIM/DMARC obowiązkowe, maks. 1 follow-up po 4 dniach.)*

1. **Szablon 1 — Darmowa spersonalizowana paczka pod Desk Tour (YouTube Email)**
   - **Subject:** `Free custom 4K pack for your [walnut / matte-black Mac] desk?`
   - **Body:**
     > Hi [First Name],
     >
     > Loved your [specific detail from recent video, e.g., IKEA Karlby + Studio Display makeover — the warm tungsten key light behind the monitor looked super clean].
     >
     > I noticed people in the comments asking for your wallpaper. I run **PrettyScreens** (https://prettyscreens.com) — a free, zero-watermark, no-signup library of 786+ true 4K, AMOLED, and 32:9 wallpapers.
     >
     > If you'd like, I'd be happy to put together a **free 10-wallpaper custom pack matched to your [aesthetic] setup** — sized for both desktop and phone — hosted on a clean URL like `prettyscreens.com/collections/[handle]/` with credit back to your channel. Zero paywalls or sign-ups for your viewers, and zero cost to you.
     >
     > Worth sending over a quick 5-image preview for your next setup video?
     >
     > Best, [Your Name] — PrettyScreens

2. **Szablon 2 — Testowa paczka True-Black OLED & 32:9 (Recenzenci Monitorów — Email)**
   - **Subject:** `True-black OLED & 32:9 test pack for your [Monitor Model] reviews`
   - **Body:**
     > Hi [First Name],
     >
     > Your recent [Monitor Model] review was super helpful — especially [specific detail, e.g., your OLED burn-in & HiDPI text clarity breakdown].
     >
     > I built **PrettyScreens** (https://prettyscreens.com) with two free browser tools specifically for OLED and high-DPI monitor setups:
     > - **AMOLED Black Checker** (https://prettyscreens.com/tools/amoled-black-checker/) — measures exact `%` true `#000000` pixels and strips dark-gray halos.
     > - **Monitor PPI & Resolution Finder** (https://prettyscreens.com/tools/monitor-resolution-finder/) — computes PPI, Retina viewing distance, and blur-free HiDPI wallpaper size.
     >
     > If you'd ever like an **exclusive, watermark-free 12-pack of true-black 4K and 32:9 (5120×1440) wallpapers** for B-roll or for viewers asking what's on your test screens, I can set up a clean no-signup download link — completely free.
     >
     > Want me to send over a few samples?
     >
     > Cheers, [Your Name] — PrettyScreens

3. **Szablon 3 — iPhone Lock Screen & Depth Effect (TikTok / Shorts DM < 60 słów)**
   > Hey [Name]! Loved your recent [lock screen / iOS] video — [specific compliment]. I run PrettyScreens (free 4K wallpapers, zero watermarks or $10/wk app subscriptions). We just shipped a free browser **Depth Effect & Lock Screen Previewer** (`prettyscreens.com/tools/depth-effect-crop-checker/`). Want me to build a free 10-wallpaper pack on a clean link for your bio/pinned comment?

4. **Szablon 4 — Prezentacja interaktywnego narzędzia (Multi-Monitor Studio / Desk RGB Matcher — Email)**
   - **Subject:** `Free browser tool for [Govee/WLED/Hue OR mixed dual-monitor] setups (10s on camera)`
   - **Body:**
     > Hi [First Name],
     >
     > Big fan of your [recent desk/lighting/Windows 11 video] — [specific detail].
     >
     > Thought your audience might love a free, no-signup browser tool we just built on **PrettyScreens**:
     > - *[Choose ONE matching tool]* **Desk RGB & OS Theme Matcher** (`https://prettyscreens.com/tools/desk-rgb-theme-matcher/`): drop any wallpaper to copy **Govee RGB, Philips Hue `xy`, WLED JSON, Razer Chroma, WCAG Windows 11/macOS accent, and VS Code JSON** + preview dark bias-LED vs bright daylight glare.
     > - **Custom Multi-Monitor Studio** (`https://prettyscreens.com/tools/multi-monitor-cropper/`): pixel-exact cropping with **live bezel-gap compensation** for mixed horizontal + vertical, MacBook + 4K, or triple-screen desks.
     >
     > Runs 100% locally in the browser and makes a crisp 15-second on-camera demo. No strings attached — just thought it'd fit your next toolkit!
     >
     > Best, [Your Name] — PrettyScreens

5. **Szablon 5 — Uprzejmy Follow-Up (Dzień +4, ten sam wątek)**
   > Hi [First Name], just bumping this once in case it got buried. If you ever want to try `[Tool / 5-image sample]`, here's the direct no-signup link: `[exact prettyscreens.com URL]`. Either way, keep crushing the setup videos — won't bug you again! — [Your Name]

### 3.4 Kadencja tygodniowa (4.5 h/tydz.) i docelowe KPI
- **Poniedziałek (90 min):** 30 aktywnych twórców (upload ≤ 14 dni, rotacja 2 wertykali/tydz., tagowanie `has_dofollow_surface`).
- **Wtorek (60 min):** 15 maili (priorytet: blog towarzyszący / GitHub / newsletter).
- **Środa (60 min):** 10–15 DM / maili (TikTok/Shorts) + realizacja zamówionych paczek.
- **Czwartek (45 min):** merytoryczne komentarze (bez pitchu!) u 10 twórców z listy na kolejny tydzień.
- **Piątek (45 min):** follow-upy z wtorku (Dzień +4), przegląd linków i metryk GSC.
- **Docelowe KPI:** Bounce `< 1.5%`, pozytywne odpowiedzi **12–20% (Nano/Micro)** / **6–12% (Mid)**, placementy linków **4–8% YT/TikTok** oraz **1.5–3% dofollow na własnych domenach**, wzrost brand search `"prettyscreens"` **+15–25% m/m**.

---

## 4. Architektura RPM: Zero-CLS AdSense vs Paczki MoR vs Afiliacja Sprzętu (Subagent #4)

### 4.1 Zero-CLS AdSense Blueprint (mapowanie na `SITE.adSlots` i `Ad.astro`)

Audyt `src/components/Ad.astro`, `DownloadPanel.astro`, `Grid.astro` i `components.css` wykazał **3 konkretne ryzyka do naprawy PRZED włączeniem reklam**:
1. **Ryzyko CLS > 0.05:** obecnie `components.css` używa wyłącznie `min-height`, a `Ad.astro` przekazuje `data-full-width-responsive="true"` — po załadowaniu reklama `320×250` lub `300×600` rozpycha układ. **Rozwiązanie:** stały wrapper `.ad-frame` ze sztywnym `height` + `max-height` + `overflow: hidden` + `contain: layout style` (`728×90` desktop / `320×100` mobile dla `topBanner`; `300×250` dla `sidebar`; `280px` dla nowego `inArticle`).
2. **Ryzyko kary AdSense „Confirmed Click” (przypadkowe kliknięcia):** `<Ad placement="below-download" />` leży dziś `16px` pod przyciskami `.wp-actions` i tuż pod wysuwającym się `#post-dl-panel`. **Rozwiązanie:** przenieść `belowDownload` poza `.wp-sidebar-primary` do osobnego pasma poziomego **między `.wp` a `<SimilarGrid />`** z marginesem ≥ 48px od przycisków i zlikwidować nakładanie 2 reklam w jednym sticky sidebarze.
3. **Niezmonetyzowane strony o najwyższym RPM (89 poradników + 13 narzędzi) oraz brak `noAds` na stronach specjalnych:**
   - Dodać slot **`inArticle`** (`height: 280px`) do `src/pages/guides/[slug].astro` (po `<GuideQuickAnswer />` i przed `<HubFaq />`) oraz do stron narzędzi **wyłącznie poniżej Canvasa** (wewnątrz `<ToolSeoArticle />`).
   - Dodać `noAds` na `/premium/`, `/premium/[slug]/`, `/about/`, `/contact/`, `/privacy/`, `/terms/`, `/dmca/`, `/license/`, `/create/`, `/motivation/create/`.
   - **Wyłączyć Auto Ads vignettes i bottom anchors** (kolidują z `.mobile-tabbar` i `.sticky-mobile-dl`).

### 4.2 Drabina sieci reklamowych 2026–2027 (zweryfikowane progi XII 2026)

| Etap | Sieć | Aktualny próg wejścia (XII 2026) | Udział wydawcy | Prognozowany Page RPM (`prettyscreens.com`) | Strategia przejścia |
| --- | --- | --- | --- | --- | --- |
| **1. Start** | **Google AdSense** (manualne sloty Zero-CLS) | Brak (własna domena + CMP EEA/UK) | 68% / 80% | Tier-1: **$2.50–$5.00** (Poradniki $4–$9) · Global: **$1.80–$3.50** | Start przy 2–5k PV/mies., `ads.txt` + Funding Choices CMP już gotowe. |
| **2. Wzrost** | **Journey by Mediavine** | **5 000 sesji/mies. Tier-1** *(podniesiono z 1k dnia 17 XI 2026!)* + domena ≥ 4 mies. + Grow 30 dni | 70% | Blended: **$5.50–$11.00** (Poradniki $12–$20, Narzędzia $6–$12) | Zainstaluj skrypt **Grow** przy ~3k sesji Tier-1, by odliczać 30 dni z wyprzedzeniem. |
| **3. Przełom** | **Raptive** *(d. AdThrive)* | **25 000 PV/mies.** *(obniżone ze 100k)*, większość US/UK/CA/AU/NZ, 100% oryginalny content | 75% | 25–100k PV: **$11–$16** · 100k+ PV: **$14–$24** | **Priorytetowy cel przy 25–35k PV/mies.** (jeśli Tier-1 ≥ 65%) — podkreślić 89 poradników i 13 narzędzi! |
| **3b. Skala** | **Mediavine Official** | **$5 000/rok przychodu reklamowego** (~40–60k sesji/mies.) | 75% → 90% | Blended: **$10.00–$19.00** | Naturalna ścieżka z Journey lub plan B (alternatywnie **Publift Fuse / Carbon Ads** na narzędziach dev). |

*(Uwaga wdrożeniowa: przed wejściem w header-bidding Journey/Raptive/Mediavine należy zaktualizować CSP w `public/_headers` na trasach z reklamami.)*

### 4.3 Ekonomia Paczek Cyfrowych (Lemon Squeezy vs Zamienniki MoR 2027 dla Polski/UE)

| Cena paczki | Lemon Squeezy *(wyłączane 31 III 2027 — benchmark: 5%+$0.50, +1.5% int'l, +1.5% PP, 1% payout)* | **Polar.sh** *(MoR #1 pod pliki cyfrowe)* | **Creem.io** *(EU MoR: 3.9% + $0.40, 0% int'l)* | **Payhip Free** *(EU/UK/US/CA VAT, native upsells)* | Ekwiwalent odsłon AdSense ($3 RPM) |
| --- | --- | --- | --- | --- | --- |
| `$4` *(wycofać!)* | `$3.21` (80.3% marży — za wysoki koszt stały) | `~$3.24` | `~$3.44` | `~$3.38` | 1 070 PV |
| **`$7`** (Series 6-Pack) | `$6.00` (**85.7%**) | **`~$6.08`** | **`~$6.33`** | **`~$6.14`** | **2 000 PV** |
| **`$12`** (Pro Setup Bundle) | `$10.63` (**88.6%**) | **`~$10.75`** | **`~$11.13`** | **`~$10.75`** | **3 543 PV** |
| **`$29`** (Complete Vault) | `$26.39` (**91.0%**) | **`~$26.65`** | **`~$27.47`** | **`~$26.39`** | **8 797 PV** |

> **Przewaga krytyczna:** 50–72% użytkowników desktop/tech używa adblocka — paczki cyfrowe i afiliacja monetyzują **dokładnie ten segment**, dla którego Display RPM wynosi `$0.00`.

### 4.4 Matryca Afiliacji Sprzętu Desk Setup, OLED i Druku (zmapowana na strony `prettyscreens.com`)

Obecnie tylko **3 z 89 poradników** używają komponentu `RecommendedGear.astro`. Rozbudowa komponentu o multi-merchant linki + przeniesienie klauzuli FTC **nad listę linków** + `Amazon OneLink` odblokowuje wysoki AOV:

| Partner / Program | Prowizja | Cookie | Typowy AOV / Prowizja | Gdzie osadzić w `prettyscreens.com` |
| --- | ---: | ---: | --- | --- |
| **Govee Direct** (Impact/Awin) | **6–10%** | 30 dni | $95–$140 → **$7–$14** | Bezpośrednio pod wynikiem Govee RGB w **`/tools/desk-rgb-theme-matcher/`** |
| **Philips Hue** (Awin) | **4–7%** | 30 dni | $180–$350 → **$8–$22** | Pod kartą CIE `xy` w **`/tools/desk-rgb-theme-matcher/`** + poradnik 4K TV |
| **Samsung / LG / Dell OLED Direct** (Impact/CJ/Awin) | **~3%** | 30–90 dni | $800–$1 600 → **$22–$48** | **`/tools/monitor-resolution-finder/`**, `/devices/odyssey-g9/`, poradniki `prevent-oled-monitor-burn-in` i `27-inch-1440p-vs-4k` |
| **BenQ Direct** (CJ) | **do 5%** | 30 dni | $150–$800 → **$8–$40** | `ScreenBar Halo` w poradnikach eye-comfort i OLED |
| **Grovemade** (Awin) | **5%** | 30 dni | $160–$420 → **$8–$21** | Poradniki Mac 5K/6K i Desk RGB Matcher (półki/maty biurkowe) |
| **Displate** (Impact) & **Printful** (Direct) | **7.2–25%** / **10% (12m)** | 30 dni | $45–$150 → **$6–$25+** | Bezpośrednio pod macierzą 300/150 DPI w **`/tools/print-dpi-checker/`** |
| **Amazon Associates + OneLink** | **2.5–4%** | 24h | $40–$900 → **$2–$25** | Uniwersalny fallback (ramiona Ergotron, kable DP 2.1, ramy A3/A2, kolorymetry, ESP32 WLED) |

### 4.5 Model Blended RPM i Przychodów Miesięcznych (50k → 1.5M PV/mies.)

| Odsłony / mies. | Scenariusz | Display Ads (`RPM` / `$`) | Paczki Cyfrowe (`eRPM` / `$`) | Afiliacja Sprzętu (`eRPM` / `$`) | **Blended RPM** | **Przychód / mies.** | **Run-Rate / rok** |
| --- | --- | --- | --- | --- | ---: | ---: | ---: |
| **50 000 PV** | Konserwatywny | `$2.00` / `$100` | `$1.00` / `$50` | `$0.80` / `$40` | **$3.80** | **$190** | `$2 280` |
| *(~30k sesji)* | **Realistyczny** | `$6.00` / `$300` | `$3.30` / `$165` | `$2.80` / `$140` | **$12.10** | **$605** | **`$7 260`** |
| | Optymistyczny | `$12.00` / `$600` | `$7.80` / `$390` | `$6.50` / `$325` | **$26.30** | **$1 315** | `$15 780` |
| **150 000 PV** | Konserwatywny | `$5.50` / `$825` | `$1.00` / `$150` | `$0.80` / `$120` | **$7.30** | **$1 095** | `$13 140` |
| *(~90k sesji)* | **Realistyczny** | `$11.50` / `$1 725` | `$3.30` / `$495` | `$2.80` / `$420` | **$17.60** | **$2 640** | **`$31 680`** |
| | Optymistyczny | `$17.00` / `$2 550` | `$7.80` / `$1 170` | `$6.50` / `$975` | **$31.30** | **$4 695** | `$56 340` |
| **500 000 PV** | Konserwatywny | `$7.50` / `$3 750` | `$1.00` / `$500` | `$0.80` / `$400` | **$9.30** | **$4 650** | `$55 800` |
| *(~295k sesji)* | **Realistyczny** | `$14.00` / `$7 000` | `$3.30` / `$1 650` | `$2.80` / `$1 400` | **$20.10** | **$10 050** | **`$120 600`** |
| | Optymistyczny | `$21.00` / `$10 500` | `$7.80` / `$3 900` | `$6.50` / `$3 250` | **$35.30** | **$17 650** | `$211 800` |
| **1 500 000 PV** | Konserwatywny | `$9.00` / `$13 500` | `$1.00` / `$1 500` | `$0.80` / `$1 200` | **$10.80** | **$16 200** | `$194 400` |
| *(~880k sesji)* | **Realistyczny** | `$16.00` / `$24 000` | `$3.30` / `$4 950` | `$2.80` / `$4 200` | **$22.10** | **$33 150** | **`$397 800`** |
| | Optymistyczny | `$24.00` / `$36 000` | `$7.80` / `$11 700` | `$6.50` / `$9 750` | **$38.30** | **$57 450** | `$689 400` |

---

## 5. Kompletny 12-Miesięczny Plan Dominacji (Styczeń – Grudzień 2027)

### Faza I — Fundamenty Techniczne, Pinterest Autopilot i Pierwsza Monetyzacja (Miesiące 1–3)

| Miesiąc | Katalog & R2 (Cel tapet) | SEO, GEO & Narzędzia | Dystrybucja & Outreach | Monetyzacja & KPI |
| --- | --- | --- | --- | --- |
| **Miesiąc 1** *(Styczeń — New Year Desk Reset)* | **786 → 1 000** aktywnych tapet (drip-feed ~7/dzień z Fabryki; czyszczenie ciężkich JPG z 393 `retired.json` → **-408.6 MB** w R2). | Merge `ag-custom-cropper-tool` → `main`; włączenie automatycznego `npm run indexnow -- --submit --source=recent --days=2` po publikacjach; weryfikacja zshardowanych map (`sitemap-0/1.xml`) w GSC i Bing Webmaster. | Eksport **867 Pinów CSV** (`npm run pinterest:csv -- --format=pinterest --schedule-start=2027-01-01 --pins-per-day=5`) → harmonogram na 6 mies.; uruchomienie kampanii **Vision Board 2027** i **Desk Reset** (100 twórców / mies. z Wertykali A, C, D). | Konfiguracja **Polar.sh** lub **Creem.io / Payhip** (zamiast Lemon Squeezy); przebudowa 18 staged plików na 3 Series Packs (`$10`) + Vault (`$24`); uruchomienie `SITE.newsletterUrl` (lead magnet: 3 darmowe tapety 6K + kod -20%). |
| **Miesiąc 2** *(Luty — Zero-CLS & Afiliacja)* | **1 000 → 1 300** aktywnych tapet (priorytet: 32:9 Dual, 48:9 Triple, czyste `#000000` AMOLED). | Refaktor `Ad.astro` + `components.css` na sztywne `.ad-frame` (`CLS = 0.00`), relokacja `below-download` między `.wp` a `<SimilarGrid />`, dodanie slotu `inArticle` na 89 poradnikach i poniżej Canvasa w 13 narzędziach, dodanie `noAds` na `/premium/` i legal. | 100 kolejnych outreachów (priorytet: recenzenci OLED + twórcy WLED/Govee/Hue z blogami/Hackster); pierwsze 3–5 dedykowanych kolekcji `/collections/<creator>/`. | Włączenie **AdSense + Google CMP**; aktualizacja `RecommendedGear.astro` (disclosure FTC na górze + Amazon OneLink + Govee + BenQ + Displate/Printful) na top 15 poradnikach i 5 narzędziach; `SITE.premiumEnabled = true`. |
| **Miesiąc 3** *(Marzec — Nowe Huby 2027)* | **1 300 → 1 600** aktywnych tapet (budowa masy krytycznej pod `5120×2160` 5K2K i `7680×2160` Dual-4K). | Dodanie hubów sprzętowych **`5120×2160` (5K2K OLED)** i **`7680×2160` (57″ Neo G9)** + presetów w `Multi-Monitor Studio` i `Monitor PPI Finder`; dodanie 6 nowych poradników sprzętowych (m.in. *5K2K OLED Scaling*, *Govee AI Sync vs Bias LED*, *Best 300 DPI Poster Prints*). | 100 outreachów (recenzenci monitorów + kanały Windows 11 Windhawk / Linux Hyprland dotfiles); pierwsze 10+ linków dofollow; 12 krótkich rolek/Shorts *„1 Tapeta → Całe Biurko w 30s”*. | Instalacja skryptu **Mediavine Grow** przy ~3k sesji Tier-1; pierwszy kwartalny audyt `npm run audit:r2` + `tests/cwv-budget.test.mjs`; **Cel Q1:** 1 600 tapet, 20k–40k PV/mies., `$250–$600/mies.`. |

### Faza II — Skala Katalogu 3 000+, Journey/Raptive & Ekspansja Paczek (Miesiące 4–6)

| Miesiąc | Katalog & R2 (Cel tapet) | SEO, GEO & Produkt | Dystrybucja & Outreach | Monetyzacja & KPI |
| --- | --- | --- | --- | --- |
| **Miesiąc 4** *(Kwiecień — Wiosna & Print)* | **1 600 → 2 000** aktywnych tapet; publikacja 4. serii Premium (*Brutalist Stone & Sunlight*). | Przebudowa `/premium/[slug]/` (lifestyle mockupy + contact sheet + 1:1 400×400 macro crop + overlay checkout); wdrożenie mostków *Tool → Pack* w 4 flagowych narzędziach i `#post-dl-panel`. | Wertykal E: Print-on-Demand & Home Office DIY (promocja `/tools/print-dpi-checker/` + Displate/Printful); 2. paczka **Pinterest Bulk CSV** (kolejne 1 000 nowych Pinów). | **Wejście do Journey by Mediavine** (po przekroczeniu 5 000 sesji Tier-1); test przycisku *„WinRAR $3.99 1-Click Collection ZIP”* na 3 najpopularniejszych darmowych kolekcjach. |
| **Miesiąc 5** *(Maj — Próg 2 500 & R2 Optymalizacja)* | **2 000 → 2 500** tapet; uruchomienie **Optymalizacji 2 w R2** (WebP Q88 dla wariantów wtórnych + wygaszenie dublowanego `preview.webp` → wolny zapas pod **4 700+ tapet w $0/mies. R2**). | Audyt GSC: rozbudowa stron z pozycji #4–#15 (dodanie FAQ, tabel sprzętowych i linków wewnętrznych z narzędzi); uruchomienie **50+ nowych par Matching Desktop+Phone**. | Wspólna darmowa paczka ko-brandingowa z 2 średnimi kanałami Desk Setup (50k–150k subów) — zbieranie leadów na newsletter. | Aplikacja do **Raptive** natychmiast po przekroczeniu **25 000 PV/mies.** (przy ≥ 65% Tier-1; wcześniej aktualizacja CSP w `public/_headers`); **Cel:** skok Display RPM z `$3` na `$11–$14`. |
| **Miesiąc 6** *(Czerwiec — WWDC Spike)* | **2 500 → 3 000** aktywnych tapet; premiera paczki *macOS & iOS Dynamic Light/Dark Pack* w tygodniu WWDC. | Aktualizacja poradników macOS/iOS pod nową wersję systemu (first-mover SERP!); przegląd budżetów CWV (`Global CSS ≤ 38 KB`, `max HTML ≤ 275 KB`, 4 shardy `sitemap-0..3.xml`). | Kampania WWDC dla twórców Mac/iPhone (Wertykal A + C); publikacja Case Study na `r/webdev` / Hacker News o darmowych narzędziach Canvas bez backendu (potężne linki DR 70–90!). | Rewizja konwersji afiliacyjnej (wycięcie słabych merchantów, podbicie Govee/Samsung/LG/Printful); **Cel Q2:** 3 000 tapet, 80k–150k PV/mies., **`$1 500–$2 600/mies.`**. |

### Faza III — Dominacja Niszy i Przygotowanie pod Szczyt Q4 (Miesiące 7–9)

| Miesiąc | Katalog & R2 (Cel tapet) | SEO, GEO & Produkt | Dystrybucja & Outreach | Monetyzacja & KPI |
| --- | --- | --- | --- | --- |
| **Miesiąc 7** *(Lipiec — 3 500 tapet)* | **3 000 → 3 500** tapet (nowe wertykale: *Automotive Night/Overcast*, *Minimal Coding*, *Quad/Triple Sim-Racing*). | Budowa 10 nowych poradników komercyjnych o wysokim RPM (*Best 32″ 4K OLED Monitors for Desk Setups*, *Govee vs Philips Hue vs WLED Bias Lighting*, *Best Heavy-Duty Dual Monitor Arms*). | Systematyczny outreach 80–100 twórców/mies. + odnowienie relacji z top 10 najlepiej konwertującymi twórcami z Q1–Q2 (nowe sezonowe pakiety). | Wprowadzenie **6-paczki Studio Vault ($29–$39)** po dodaniu 5. i 6. serii Premium; newsletter osiąga 2 500–5 000 subskrybentów. |
| **Miesiąc 8** *(Sierpień — Back to School)* | **3 500 → 4 000** tapet + pakiety *Dorm & Study Focus* + *Minimal MacBook Air*. | Odświeżenie `Calendar Maker` pod rok **2028** (przewaga 4-miesięczna w SEO!), pełny audyt `scripts/audit-dist.mjs` i testy wydajności wyszukiwarki `/search-index.json` przy 4 000 tapet (ew. split indeksu po kategorii/chunking). | Fala Back-to-School na TikToku/Pinterest (Wertykal D: Study-With-Me, Notion, Desk Icon Organizer, Budget IKEA Makeovers); 3. duża paczka **Pinterest Bulk CSV**. | Optymalizacja RPM na Raptive / Mediavine Official (przekroczenie 150k–250k PV/mies. → pełne popytowe stawki `$14–$18+` RPM). |
| **Miesiąc 9** *(Wrzesień — iPhone Launch Spike #1 w roku!)* | **4 000 → 4 500** tapet — ekspresowy drop w 24h po premierze nowego iPhone Pro (tapety dobrane 1:1 do nowych kolorów obudów + Depth Effect + `#000000` AMOLED). | Dedykowane strony docelowe dla nowych modeli iPhone / Watch / OLED iPad + aktualizacja presetów w `Lock Screen Preview`, `Depth Effect Checker` i `Monitor PPI Finder`. | Intensywny outreach do twórców iPhone Customization (Wertykal C) w tygodniu premiery; wysyłka darmowej paczki dla 30 topowych kanałów Apple. | **Najwyższy miesięczny skok konwersji paczek iPhone + Vault**; **Cel Q3:** 4 500 tapet, 250k–400k PV/mies., **`$4 500–$8 000/mies.`**. |

### Faza IV — 5 000+ Tapet, Black Friday Vault & Skalowanie 2028 (Miesiące 10–12)

| Miesiąc | Katalog & R2 (Cel tapet) | SEO, GEO & Produkt | Dystrybucja & Outreach | Monetyzacja & KPI |
| --- | --- | --- | --- | --- |
| **Miesiąc 10** *(Październik — 5 000 Tapet)* | **4 500 → 5 000+** aktywnych tapet (6 shardów `sitemap-0..5.xml`, pełna weryfikacja `tests/cwv-budget.test.mjs`, R2 koszt przy 5 000 tapet: **$0.00–$0.01/mies.** przy optymalizacji WebP/AVIF!). | Audyt techniczny pod 10 000 tapet: sprawdzenie limitu plików `dist/` (`< 18 000` vs limit 20 000 Workers Assets — przy 5 000 tapet ~6 500 plików, zapas 3×), weryfikacja czasu buildu Astro. | Kampania *Autumn & Cozy Desk Setup* (Wertykal A + E); wtórna publikacja najlepszych kolekcji na Pinterest (nowe warianty Pinów sezonowych). | Rozbudowa sekcji „Black Friday Monitor & Desk Gear Deals” w top 15 poradnikach sprzętowych (pod najwyższy Q4 affiliate AOV!). |
| **Miesiąc 11** *(Listopad — Black Friday / Cyber Monday)* | **5 000 → 5 500** tapet + limitowana edycja *Complete 2027 Studio Vault* (8–10 serii Premium). | Pełne testy obciążeniowe i cache edge Cloudflare przed szczytem Q4 (`CDN-Cache-Control`, zero origin spikes). | Mailing BFCM do całej bazy newslettera (5 000–10 000+ osób): **Vault -40% / Buy 1 Pack Get 1 Free** + promocje na X/Pinterest/YouTube Shorts. | **Szczyt Q4 RPM (Raptive/Mediavine +30–50% w listopadzie!) + rekordowy miesiąc sprzedaży Vault i afiliacji monitorów OLED.** |
| **Miesiąc 12** *(Grudzień — 2028 Vision Board & Retrospektywa)* | **5 500 → 6 000** aktywnych tapet + kolekcje *Winter / Aurora / New Year*. | Premiera `/tools/vision-board-2028/` oraz `/calendar/` 2028 (przechwycenie fali styczniowej zanim konkurencja zareaguje); coroczny audyt CWV, R2 i jakości linków. | Outreach *„2028 Desk Reset”* do 100 twórców + podsumowanie roku z najlepszymi setupami społeczności `#PrettyScreens`. | **Cel Q4 / Koniec Roku 1:** **5 000–6 000+ aktywnych tapet**, **500k+ PV/mies.**, **Blended RPM `$18–$22`**, **`$8 000–$12 000+/mies.`** (run-rate `$100k+` rocznie przy koszcie infrastruktury Cloudflare **< `$5/mies.`**!). |

---

## 6. Szybkie poprawki wdrożone od razu w ramach Finalnego Blitzu

Podczas audytu 4 subagentów wykryto i **natychmiast naprawiono w kodzie** dwie luki o bezpośrednim wpływie na produkcję i widoczność w AI-Search:
1. **[`public/_headers`](public/_headers):** zawężono roczny `immutable` cache z ogólnego `/premium/*` (który buforowałby także strony HTML `/premium/` i `/premium/<slug>/` na rok!) wyłącznie do obrazów podglądu **`/premium/*/*.webp`** i **`/premium/*/*.avif`**.
2. **[`src/pages/llms.txt.ts`](src/pages/llms.txt.ts):** dopisano wszystkie 4 flagowe narzędzia z Fal 3–8 (`/tools/multi-monitor-cropper/`, `/tools/desk-rgb-theme-matcher/`, `/tools/monitor-resolution-finder/`, `/tools/print-dpi-checker/`) do pliku `/llms.txt` czytanego przez Perplexity, ChatGPT Search i Claude.
