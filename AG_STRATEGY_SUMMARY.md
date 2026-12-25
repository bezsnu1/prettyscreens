# PrettyScreens — Strategia Monetyzacji, Podsumowanie 48:9 SEO i Instrukcja Merge'a do `main`

Data: **2026-12-25** · Branch roboczy: `ag-triple-monitor-seo` (utworzony z `origin/wip-sync` z uwzględnieniem Drip-Feed #18 `a3a8bfa` z `origin/main`)

---

## 1. Podsumowanie wdrożonych zmian technicznych

1. **Audyt SEO (> 2 060 stron) i zabezpieczenia CI (`scripts/audit-dist.mjs`):**
   - Zweryfikowano poprawkę P3 na `/license/` (meta opis ma **155 znaków** ≤ 160, tytuł 53 znaki).
   - Skrócono 11 przekroczonych opisów w wstrzymanych wpisach `src/content/premium/*.json` (`169–189` → `138–155` zn.) oraz 2 wycofane wpisy w `src/content/wallpapers/*.json` (`161`/`164` → `149`/`144` zn.) bez edycji pól generowanych.
   - Rozszerzono `scripts/audit-dist.mjs` o trwałe reguły blokujące build/audyt: zdekodowany `<title>` > 60 zn., brakujący lub > 160-znakowy `<meta description>`, duplikaty tytułów/opisów wśród stron indeksowanych, niezgodne `canonical`, niepełne `ImageObject` JSON-LD na `/wallpaper/*`, wycieki `noindex`/301 do `sitemap-*.xml` oraz linki wewnętrzne trafiające w reguły 301 z `public/_redirects`.
2. **Pełne wsparcie Triple Monitor `48:9` (`5760×1080`, `7680×1440`, `11520×2160`):**
   - **Narzędzia:** Splitter (`/tools/triple-monitor-splitter/` + `/tools/dual-monitor-splitter/`) z presetami `Triple 1080p`, `Triple 1440p`, `Triple 4K (3× 3840×2160)`, `PLP Triple (1080×1920 + 2560×1440 + 1080×1920)`, kategorią pickera `48:9 Triple` i eksportem span do `11520px`; Wallpaper Maker z presetami `5760×1080` / `7680×1440` i limitem custom width do `7680px`; Screen Size Finder (`/tools/screen-resolution/`) z detekcją `48:9` i tabelą `5760×1080` / `7680×1440` / `11520×2160`; `DownloadPanel.astro` z routingiem do Triple Splittera i opcją `11520×2160`.
   - **Wyszukiwarka, filtry i huby SEO:** nowy filtr `Triple 48:9` w `/search/` + aliasy (`5760x1080`, `7680x1440`, `11520x2160`, `nvidia surround`, `amd eyefinity`, `triple monitor`), nowy hub `/devices/triple-monitor/` (natywne `48:9` przypięte na górze + szerokie panoramy gotowe do podziału na 3 ekrany), konfiguracja `/resolution/11520x2160/` obok `5760x1080` i `7680x1440` z progiem `minMatches: 4` chroniącym przed thin-contentem, przekierowania tagów (`triple-monitor`, `48x9`, `48-9` → `/devices/triple-monitor/`), aktualizacja `similar.ts`, `/ultrawide/`, `/devices/`, `/resolution/`, `/tools/` i `/llms.txt`.
   - **Poradniki SEO (84 → 86):** dodano `triple-monitor-48x9-resolutions.md` oraz `sim-racing-triple-monitor-wallpaper-setup.md` + zaktualizowano `triple-monitor-wallpaper-setup-guide.md`, `aspect-ratios.md` i `screen-resolutions.md`.
3. **Raport walidacji kolejki i wstrzymanych tapet:** pełne zestawienie w [`docs/INBOX_VALIDATION_REPORT.md`](docs/INBOX_VALIDATION_REPORT.md) (żadna wstrzymana tapeta nie została opublikowana).

---

## 2. Porównanie kanałów monetyzacji: Lemon Squeezy vs Ko-fi vs Google AdSense

| Kryterium | **Lemon Squeezy** (pakiety premium) | **Ko-fi** (napiwki / wsparcie) | **Google AdSense** (reklamy display) |
| :--- | :--- | :--- | :--- |
| **Model przychodu** | Jednorazowa sprzedaż pakietów i zestawów (`$4–$49`) | Dobrowolne napiwki (`$3–$10`) + opcjonalny mały sklep | Płatność za wyświetlenia/kliki (RPM `$1.5–$5` w niszy tapet/tech) |
| **Prowizje i podatki (UE/PL)** | **5% + $0.50** za transakcję; działa jako **Merchant of Record** (sam nalicza i odprowadza VAT UE/UK/US, faktury i zgodność podatkowa po ich stronie) | **0%** od napiwków (tylko prowizja Stripe/PayPal ~2.9% + $0.30); **NIE jest MoR** — przy sprzedaży produktów cyfrowych VAT/rozliczenie spada na sprzedawcę | Udział wydawcy ~68% (brak prowizji płatniczej); rozliczenie przychodu reklamowego B2B/B2C z Google Ireland |
| **Minimalny ruch do startu** | **Bardzo niski** (pierwsze sprzedaże możliwe przy 500–2 000 wizyt/mies. z niszowych zapytań `48:9`, `32:9`, `AMOLED`) | **Dowolny** (działa od dnia 1, ale konwersja typowo `0.1%–0.3%` — dodatek, nie filar) | **Średni/wysoki** (sensowne kwoty od `20 000–50 000+` odsłon/mies.; akceptacja wymaga własnej domeny i dojrzałego ruchu) |
| **Wpływ na szybkość (CWV / Lighthouse)** | **Zerowy (0 KB JS)**, jeśli checkout działa jako zwykły link zewnętrzny `<a href="...">` bez globalnego skryptu `lemon.js` | **Zerowy (0 KB JS)** — pojedynczy link tekstowy w stopce i pod panelem pobierania (`SITE.supportUrl`) | **Umiarkowany do wysokiego** (`adsbygoogle.js` + CMP Google + sieci RTB: ryzyko spadku INP/LCP o 5–15 pkt bez ścisłych limitów slotów) |
| **Wpływ na UX i zaufanie** | **Pozytywny** — darmowy katalog zostaje w 100% czysty, a płatne zestawy dają realną wartość dodaną | **Neutralny / pozytywny** — nieinwazyjne podziękowanie po darmowym pobraniu | **Obciąża UX** — nadmiar reklam na stronie z tapetami natychmiast podnosi współczynnik odrzuceń |
| **Gotowość w kodzie PrettyScreens** | **95% gotowe** (`src/pages/premium/*`, `Product` JSON-LD, 18 gotowych kart z poprawnym SEO, brakuje tylko `buyUrl` i `premiumEnabled: true`) | **100% gotowe** (wystarczy wpisać URL w `SITE.supportUrl` w `src/site.config.mjs`) | **95% gotowe** (`Ad.astro` z rezerwacją CLS, `deferPush`, `docs/CONSENT_CMP.md`, CSP pod Funding Choices; brakuje `adsenseClient`, slotów i `public/ads.txt`) |
| **Rekomendowana rola** | **Główny filar marżowy (Faza 1+)** | **Szybki dodatek wspierający (Faza 1)** | **Skalowalna baza pasywna dopiero po wzroście ruchu (Faza 2/3)** |

### Werdykt strategiczny
Nie stawiaj na jeden kanał „albo-albo” — **połącz je sekwencyjnie**:
1. **Najpierw Ko-fi + Lemon Squeezy (0 ms narzutu na szybkość strony):** użytkownicy monitorów `32:9` (Odyssey G9) i `48:9` (Triple 1440p / Triple 4K / sim-racing) mają sprzęt za `$1 500–$4 000` i realnie płacą `$12–$29` za dopracowane, ostre 1:1 paczki bez artefaktów kompresji — jedna sprzedaż pakietu `48:9` za `$19` daje równowartość ok. **5 000–10 000 odsłon AdSense**.
2. **AdSense dopiero jako drugi silnik (po osiągnięciu ~10–15 tys. odsłon/mies.):** włączony wyłącznie w kontrolowanych, bezkolizyjnych slotach z `min-height` (bez Auto Ads rozwalających layout siatki i nigdy na stronach `/premium/*` ani w edytorach).

---

## 3. Plan produktowy: pakiety 4K, Ultrawide (`21:9`/`32:9`) i Triple Monitor (`48:9`)

### Drabina cenowa (Lemon Squeezy — Merchant of Record)

| Produkt / Pakiet | Zawartość paczki | Sugerowana cena | Priorytet wdrożenia |
| :--- | :--- | :---: | :--- |
| **Single Showpiece (4K + Phone)** | 1× bezstratny oryginał `3840×2160` + 1× dopasowany telefon (obecne 18 pozycji w `src/content/premium/`) | **`$4`** | **Natychmiast (Faza 1)** — 18 pozycji już zwalidowanych |
| **Seria 4K Collection Pack (6 sztuk)** | 3 gotowe paczki tematyczne po 6 zestawów (12 plików każda): *Light on Water*, *Distant Worlds*, *Obsidian Minimal* | **`$12–$15`** *(oszczędność ~40% vs pojedyncze)* | **Natychmiast (Faza 1)** — dużo wyższa konwersja koszyka niż pojedyncze `$4` |
| **Ultrawide & Dual-Monitor Pro Pack (`21:9` + `32:9`)** | 12 ekskluzywnych panoram w pełnej ostrości `5120×1440` (`32:9`) + kadry `3840×1600` (`21:9`) + warianty AMOLED | **`$15–$19`** | **Faza 2** — bezpośredni dosprzedaż z `/devices/dual-monitor/`, `/devices/odyssey-g9/` i `/ultrawide/` |
| **Triple Monitor `48:9` Flagship Pack** | 8–10 natywnych panoram `7680×1440` + `11520×2160` (`48:9`) + gotowe warianty podzielone na 3 pliki (L/C/R z kompensacją ramek `0px` i `48px` dla 3× 27″ 1440p oraz sim-racingu) | **`$19–$29`** | **Faza 2 (najwyższa marża)** — niszowy rynek z niemal zerową konkurencją jakościową |
| **Complete Studio Bundle (All-Access)** | Wszystkie paczki 4K + Ultrawide + `48:9` w jednym ZIP / dostępie | **`$39–$49`** | **Faza 3** — upsell w koszyku Lemon Squeezy |

### Zasady bezpieczeństwa i architektury dla Premium
- **Repozytorium i Cloudflare R2 przechowują wyłącznie podglądy ze znakiem wodnym** (`preview.webp`, `thumb.webp`).
- **Czyste pliki oryginalne trafiają wyłącznie do Lemon Squeezy** (pliki produktowe dostarczane po opłaceniu zamówienia).
- **Zero globalnego JS sklepu:** przyciski `Buy & download` w `src/pages/premium/[slug].astro` pozostają zwykłymi linkami `<a>` na checkout Lemon Squeezy (`0 KB` dodatkowego JS, brak blokowania wątku głównego).

---

## 4. Placementy monetyzacyjne bez zabijania szybkości strony (CWV / Lighthouse)

PrettyScreens ma już zbudowany czysty system slotów (`src/components/Ad.astro` + `src/styles/partials/components.css`). Poniżej konkretna mapa rozmieszczenia chroniąca **LCP < 1.8s**, **CLS < 0.02** i **INP < 100ms**:

### A. Mapa placementów AdSense (po włączeniu w Fazie 2/3)

| Typ strony | Dozwolone sloty | Zakazane strefy (Zero Ads) | Mechanizm ochrony szybkości i CLS |
| :--- | :--- | :--- | :--- |
| **Strona tapety** (`/wallpaper/<slug>/`) | 1× `below-download` (pod przyciskami pobierania) + 1× `sidebar` (tylko desktop, wyłączone dla `retired`) | **Nigdy nad obrazem głównym (`fetchpriority="high"`)** ani między obrazem a przyciskiem Download | `.ad-below-download` i `.ad-sidebar` rezerwują `min-height: 250px` w CSS; zero przesunięć layoutu. |
| **Siatki galerii i huby** (`/`, `/4k/`, `/ultrawide/`, `/devices/*`, `/category/*`, `/resolution/*`, `/color/*`) | 1× `in-feed` w siatce (co ~12 kart, wstawiane leniwie przez `Grid.astro` z `deferPush`) + 1× `top-banner` **pod główną siatką `<Grid />`** (już wdrożone w kodzie) | **Nigdy nad H1 ani nad pierwszym wierszem miniatur** (chroni LCP na mobile i desktop) | `deferPush` opóźnia `adsbygoogle.push({})` do momentu wstawienia kafelka w DOM; `.grid-ad { min-height: 250px }`, `.ad-top-banner { min-height: 90px }`. |
| **Poradniki SEO** (`/guides/<slug>/`, 86 stron) | 1× śródtekstowy / pod artykułem + ewentualnie kontekstowy `RecommendedGear.astro` (`affiliateTag`, zero zewnętrznych skryptów) | Brak agresywnych Anchor/Vignette Auto Ads zasłaniających kod/tabele rozdzielczości | Statyczny HTML; ewentualne reklamy dopiero poniżej pierwszego ekranu (`below the fold`). |
| **Narzędzia interaktywne** (`/create/`, `/tools/*`, `/calendar/`) | **0 reklam AdSense w obszarze roboczym canvas!** Zamiast nich: lekki tekstowy link Ko-fi lub karta cross-sell do pakietu `48:9` / `32:9` pod kartą eksportu | Brak reklam przeszkadzających w drag-and-drop monitorów i psujących INP | Narzędzia pozostają błyskawiczne (`60 fps` na `<canvas>`) i generują darmowe linki zwrotne (backlinks). |
| **Strony wykluczone (Polityka & Konwersja)** | **0 reklam:** `/premium/*`, `/search/`, `/saved/`, `/404`, `/privacy/`, `/terms/`, `/license/`, `/contact/` | 100% zakaz reklam na `/premium/*` (nie odciągaj kupującego pakiet za `$19` reklamą za `$0.02`!) | Zgodność z polityką Google AdSense („valuable inventory”) i maksymalna konwersja sprzedaży. |

### B. Techniczne zasady higieny wydajności przy AdSense
1. **Wyłącz Auto Ads „Vignette” i „Top Anchor”** w panelu AdSense — używaj wyłącznie jawnych slotów z `SITE.adSlots` (`topBanner`, `inFeed`, `belowDownload`, `sidebar`, `inFeedLayoutKey`).
2. **EU/UK Consent Management (CMP):** użyj darmowego, wbudowanego **Google Funding Choices** (`docs/CONSENT_CMP.md`). Nagłówki CSP w `public/_headers` już dopuszczają `https://fundingchoicesmessages.google.com`, a dopóki `adsenseClient` jest puste, na stronę nie trafia żaden skrypt ani cookie.
3. **Zero dodatkowego CSS ponad budżet:** obecny globalny arkusz pozostaje w limicie `≤ 38 KB` (aktualnie ~36.2 KB), a `scripts/audit-dist.mjs` automatycznie pilnuje budżetów CSS i `dist/`.

### C. Subtelne placementy dla Ko-fi i Lemon Squeezy (0 KB JS)
- **Ko-fi (`SITE.supportUrl`):** już podpięty w 2 naturalnych miejscach o najwyższej wdzięczności użytkownika:
  1. pod panelem pobierania w `src/components/wallpaper/DownloadPanel.astro` (*„Enjoying free wallpapers? Support the site”*),
  2. w stopce w `src/layouts/Base.astro` (*„Support us”*).
- **Lemon Squeezy (`SITE.premiumEnabled: true`):**
  1. Link `Premium` w głównej nawigacji (`Base.astro`) i na stronie głównej (`index.astro`),
  2. Dedykowane karty kontekstowe (HTML+CSS, zero JS) na `/devices/triple-monitor/`, `/devices/dual-monitor/` i w poradnikach `48:9` kierujące do odpowiedniego pakietu (np. *„Want native 7680×1440 & 11520×2160 48:9 packs? Browse Premium →”*).

---

## 5. Harmonogram wdrożenia monetyzacji (3 fazy)

### Faza 1 — Szybki start bez utraty wydajności (Tydzień 1–2)
- [ ] Założyć stronę Ko-fi i wpisać URL w `SITE.supportUrl` (`src/site.config.mjs`).
- [ ] Skonfigurować sklep Lemon Squeezy (weryfikacja wypłat + dane podatkowe MoR).
- [ ] Wgrać 18 gotowych oryginałów (4K + Phone) do Lemon Squeezy jako 18 pojedynczych produktów (`$4`) + 3 paczki serii po 6 sztuk (`$12–$15`).
- [ ] Wkleić linki checkout do `buyUrl` w `src/content/premium/*.json` i ustawić `SITE.premiumEnabled: true`.
- [ ] Włączyć Pinterest RSS (`/pinterest.xml` + `/pinterest-dual-ultrawide.xml`) na zweryfikowanej domenie dla darmowego ruchu organicznego.

### Faza 2 — Wysokomarżowe pakiety `48:9` i `32:9` (Miesiąc 1)
- [ ] Opublikować Drip-Feed #19 (4× natywne `7680×1440` `48:9`, odblokowujące `/resolution/5760x1080/` i `/resolution/7680x1440/` — szczegóły w `docs/INBOX_VALIDATION_REPORT.md`).
- [ ] Wypuścić **Triple Monitor 48:9 Flagship Pack** (`$19–$29`) oraz **Ultrawide/Dual 32:9 Pack** (`$15–$19`) na Lemon Squeezy i dodać do `/premium/`.
- [ ] Opcjonalnie podpiąć `SITE.affiliateTag` (Amazon Associates) w `RecommendedGear.astro` pod poradnikami monitorowymi (`32:9`, `48:9`, ramiona VESA, kable DisplayPort 1.4/2.1).

### Faza 3 — Google AdSense jako stabilny przychód pasywny (po ~10–15 tys. odsłon/mies.)
- [ ] Zgłosić domenę `prettyscreens.com` do Google AdSense i dodać `public/ads.txt`.
- [ ] Opublikować komunikat RODO/UK w Google Funding Choices (`docs/CONSENT_CMP.md`).
- [ ] Wpisać `adsenseClient` oraz 4 jawne ID slotów (`topBanner`, `inFeed` + `inFeedLayoutKey`, `belowDownload`, `sidebar`) w `src/site.config.mjs`, z wyłączonymi Auto Ads Vignette/Top Anchor.
- [ ] Po wdrożeniu zmierzyć Lighthouse Mobile/Desktop (cel: Performance ≥ 92, CLS < 0.05) oraz RPM per typ strony.

---

## 6. Instrukcja bezpiecznego merge'a `ag-triple-monitor-seo` do `main`

Ponieważ na `main` mogą w międzyczasie wpadać automatyczne lub ręczne commity z kolejnymi paczkami Drip-Feed (np. #19), wykonaj poniższą sekwencję, aby niczego nie nadpisać ani nie zgubić:

### Krok 1 — Pobierz najnowszy stan zdalny i sprawdź nowe commity na `main`
```bash
git fetch origin
git log --oneline origin/ag-triple-monitor-seo..origin/main
```
Jeśli powyższe polecenie **nic nie wypisuje**, `ag-triple-monitor-seo` zawiera już całą historię `origin/main` (możesz przejść prosto do Kroku 3).

### Krok 2 — Jeśli na `origin/main` pojawiły się nowe paczki Drip-Feed, bezpiecznie je włącz do brancha
```bash
git checkout ag-triple-monitor-seo
git merge origin/main
```
*(Rozwiąż ewentualne konflikty np. w `src/data/media-manifest.json` lub `src/data/guide-dates.json`, zachowując WSZYSTKIE wpisy z obu stron — nigdy nie usuwaj istniejących slugów tapet!)*

### Krok 3 — Pełna weryfikacja przed wdrożeniem produkcyjnym
```bash
npm ci
npm run check
npm test
npm run build
npm run audit
```
Wszystkie 4 komendy muszą zakończyć się kodem `0` (0 błędów TypeScript/Astro, 100% przechodzących testów, 0 błędów `check-content.mjs`, 0 błędów `audit-dist.mjs`).

### Krok 4 — Merge do `main` (preferowany Pull Request na GitHubie lub lokalny merge)
**Opcja A (zalecana — przez GitHub Pull Request):**
1. Otwórz PR `ag-triple-monitor-seo` → `main` na GitHubie.
2. Przejrzyj diff (upewnij się, że nie ma żadnych plików `.env`, kluczy ani prywatnych ścieżek).
3. Kliknij **Merge pull request** (regular merge lub squash) — Cloudflare Workers automatycznie zbuduje i wdroży produkcję z `main`.

**Opcja B (lokalny merge z terminala):**
```bash
git checkout main
git pull --ff-only origin main
git merge --no-ff ag-triple-monitor-seo -m "Merge Triple Monitor 48:9 support, SEO audit guardrails, and monetization plan"
git push origin main
```

### Krok 5 — Weryfikacja po wdrożeniu (5 minut)
1. Sprawdź status deploymentu w panelu Cloudflare Workers & Pages.
2. Zweryfikuj live URL-e:
   - `https://prettyscreens.com/devices/triple-monitor/`
   - `https://prettyscreens.com/tools/triple-monitor-splitter/`
   - `https://prettyscreens.com/guides/triple-monitor-48x9-resolutions/`
   - `https://prettyscreens.com/guides/sim-racing-triple-monitor-wallpaper-setup/`
   - `https://prettyscreens.com/license/` (meta opis 155 zn.)
   - `https://prettyscreens.com/tag/triple-monitor/` (przekierowanie 301 → `/devices/triple-monitor/`)
3. W **Google Search Console** sprawdź `sitemap-index.xml` i poproś o indeksację nowych podstron `48:9` (`/devices/triple-monitor/`, 2 nowe poradniki).
4. Opcjonalnie zsynchronizuj `wip-sync` z `main` po udanym deployu (jeśli nadal używasz `wip-sync`).
