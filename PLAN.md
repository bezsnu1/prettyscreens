# PLAN – PrettyScreens

Żywy plan pracy nad jakością strony. Po przerwie zacznij od tego pliku.
Jednocześnie zmienia go tylko jeden wątek. Repozytorium jest publiczne, więc nie wpisuj tu haseł ani prywatnych danych.

Ostatnia aktualizacja: 2027-01-02, gałąź `rozwoj` w wersji `d102465b`. Numery linii w zadaniach pochodzą z `ca1bab2` i po naprawach mogą się przesunąć.

## Etapy

- [x] 1. Poznanie strony
- [x] 2. Audyt: A kod i bezpieczeństwo, B obliczenia i źródła, C telefon i dostępność, D SEO i treść, E cytaty, kolekcje i tematy, F cała strona, G szybkość
- [ ] 3. Naprawy od P0 w dół (w toku)
- [ ] 4. Rozwój, gdy nie ma P0 i P1

## Gałęzie i publikacja

- Domyślna gałąź to `rozwoj`. W dniu sprawdzenia `main` i `rozwoj` wskazywały ten sam commit. Naprawy są na razie tylko w `rozwoj`, niczego nie opublikowano.
- Każda zmiana w `main` trafia na żywą stronę przez Cloudflare Workers (opis w `.agent/rules/project.md`).
- Jeden PR to jedno zadanie, zawsze do `rozwoj`. Wyjątek: 4–8 drobnych poprawek można połączyć. Do `main` tylko PR z `rozwoj`, najwyżej raz dziennie, po wszystkich testach i niezależnej kontroli.
- Bez force push i bez bezpośredniego wysyłania do `main`. Starsze pliki (`.agent/rules/project.md`, `tasks/ANTIGRAVITY.md`) mówią inaczej. Obowiązuje ten plan.

## Zasady stałe, aż właściciel napisze STOP

Tryb oszczędny, podany 2027-01-02 o 17:56. Zastępuje wcześniejsze zasady o modelach, tempie, wątkach, subagentach i recenzjach. Zasady publikacji i lista rzeczy za zgodą bez zmian. Cel: najmniej tokenów bez utraty jakości.

- **Kolejność:** otwarte PR-y, błędy P0–P2, szybkość, wygoda, SEO i treść, potem pomysły o największym pożytku. Gdy nie ma P0–P2 ani pomysłu wartego kosztu, zatrzymać się i krótko napisać propozycje. Nie szukać pracy na siłę.
- **Modele, ustawiane jawnie:** Opus 5.6 Low do dobrze opisanych poprawek i zwykłego kodu. Opus 5.6 Medium do audytów, recenzji, trudnych błędów, nowych funkcji, kodu wspólnego, wzorów i pieniędzy. Sonnet 5.6 Medium do tekstów, linków, prostych zmian i czytania, a po jednej pomyłce zadanie przejmuje Opus. Bez High, xhigh i max. Gdy Medium zawiedzie 2 razy, opisać problem i zapytać właściciela.
- **Wątki:** najwyżej 2 naraz, trzeci tylko do pilnego P0. Domyślnie bez subagentów, a gdy pracę naprawdę da się podzielić, 2–4 z różnym zakresem i krótkim wynikiem. Powiązane zadania po kolei w jednym wątku, nowy temat w świeżym wątku.
- **Oszczędzanie:** najpierw przeczytać ten plik i nie sprawdzać ponownie tego, co się nie zmieniło. Szukać fragmentów zamiast czytać całe pliki. Z testów pokazywać tylko błędy i podsumowanie. W trakcie testy związane ze zmianą, pełny zestaw raz przed scaleniem. Linki, liczby, rozmiary i duplikaty sprawdzać skryptem. Krótkie opisy PR-ów.
- **Kontrola:** zawsze inny wątek lub świeży subagent niż autor, bez podpowiadania wyniku.
  - Drobne zmiany: 4–8 w jednym PR, jedna recenzja na Opus Medium.
  - Zwykłe: jedna recenzja na Opus Medium. Czyta zmianę i to, na co wpływa, i sprawdza działanie.
  - Wzory, pieniądze, bezpieczeństwo, prywatność, kod wspólny: dwie niezależne recenzje na Opus Medium, liczby od zera i ze źródłem.
  - Po poprawkach tylko poprawione miejsca, najwyżej 2 rundy. Scalać bez błędów P0–P2.
- **Inne:** każda zmiana ma powód i test, jeśli się da. Testów nie osłabiać. Ten sam plik zmienia jeden agent naraz. Częsty commit i push. Nie wysyłać wielu zapytań naraz do obcych stron i nie obchodzić blokad. Zmian wzorów nie publikować do `main` bez zgody.
- **Raz dziennie** krótki raport: co zrobiono, co jest szybsze, 3 najlepsze pomysły i co czeka na decyzję.

## Dla kogo jest strona

Anglojęzyczna, darmowa galeria tapet dla osób, które chcą ostrej tapety dokładnie pod swój ekran: telefon, komputer 4K, ekran AMOLED, ultrawide albo kilka monitorów.
Druga część to narzędzia działające w przeglądarce: kreator tapet, dzielenie obrazu na monitory, zmiana rozmiaru bez kadrowania, sprawdzanie druku, PPI i czerni AMOLED. Nie ma kont ani znaków wodnych.
W katalogu jest 1187 tapet: 794 aktywne i 393 wycofane. Strona podaje „756”, bo nie liczy 38 tapet motywacyjnych. Poradników jest 102.

## Jak działa kod

| Miejsce | Rola |
|---|---|
| `src/content/wallpapers/*.json` | dane tapet, jeden plik na tapetę |
| `src/content/guides/*.md` | poradniki |
| `src/data/` | tapety wycofane, pary, spis obrazów, wyniki AMOLED |
| `src/pages/` | podstrony Astro, budowane statycznie |
| `src/lib/` | logika i obliczenia, `src/scripts/` to kod w przeglądarce |
| `src/site.config.mjs` | nazwa, domena, reklamy, przełączniki funkcji |
| `public/_headers`, `public/_redirects` | nagłówki bezpieczeństwa, pamięć podręczna, przekierowania |
| `worker/index.js` | podaje pliki i zlicza anonimowo pobrania i zapisy (`/api/hit`, baza D1) |
| `test/`, `tests/` | testy, część z nich czyta gotowy `dist/` |

Duże obrazy leżą poza repozytorium, pod `img.prettyscreens.com` (Cloudflare R2).

Kolejność sprawdzania: `npm ci`, `npm run check`, `npm run build`, `npm test`, `npm run audit`.
Build musi być przed testami. `npm run verify` robi to samo, ale najpierw zmienia daty dodania tapet (`scripts/stamp-added.mjs`).

## Stan sprawdzony 2027-01-02

- Kontrola typów: 0 błędów. Build: 2084 strony w około 80 s.
- Testy: 562 z 562 przeszły. Audyt `dist/`: 0 zepsutych linków, 0 stron-sierot, 0 błędów danych strukturalnych.
- 32 podstrony otwarte w szerokości 390 i 1440 px: wszystkie z kodem 200, po jednym `h1`, bez przewijania w bok i bez błędów JavaScript.
- 17 stron narzędziowych użytych w obu szerokościach: każde pobieranie dało plik. Wymiary sprawdzone dla pojedynczych obrazów i dla części paczek ZIP.
- Działają też: wyszukiwarka, pusty wynik, zapisywanie tapet, jasny i ciemny motyw, strona 404, sprawdzanie druku i PPI.

Czego nie sprawdzono: żywej strony i prawdziwych obrazów, bo środowisko pracy blokuje `prettyscreens.com` i `img.prettyscreens.com`. Narzędzia działały na obrazie testowym. Nie użyto prawdziwego telefonu ani Safari.

### Co i kiedy sprawdzono

| Data | Zakres | Wynik |
|---|---|---|
| 2027-01-02 | 32 podstrony i 17 narzędzi, 390 i 1440 px | punkty wyżej |
| 2027-01-02 | kod i bezpieczeństwo | audyt A, 31 zadań |
| 2027-01-02 | obliczenia, liczby, źródła | audyt B, 24 zadania |
| 2027-01-02 | telefon, dostępność, szybkość | audyt C, 10 zadań |
| 2027-01-02 | SEO i treść | audyt D, 12 zadań |
| 2027-01-02 | 38 tapet z cytatami, kolekcje, tematy, pory roku | audyt E, 11 zadań, oceniane z opisów, bo obrazy są zablokowane |
| 2027-01-02 | kod, część 2: zapis, splitter, Discover, skrypty | audyt A, zadania A32–A84 |
| 2027-01-02 | 102 poradniki, każdy w całości | audyt B, zadania B-25–B-36 |
| 2027-01-02 | szybkość na wolnym telefonie i komputerze | audyt G, 21 zadań |

Audyt F, cała strona podstrona po podstronie, 2027-01-02, wersja `80fb283`, 390 i 1440 px:

| Zakres | Co sprawdzono |
|---|---|
| F01 | strona tapety: telefon, 4K, ultrawide, wycofana |
| F02 | `/search/`, pole na stronie głównej, paleta Ctrl+K |
| F03 | `/saved/`, foldery, import i eksport, porównanie |
| F04 | `/discover/`, `/packs/`, `/matching/` |
| F05, F06 | pięć splitterów, Multi-Monitor Cropper |
| F07, F08 | No-Crop Resizer, `/create/` |
| F09 | `/motivation/`: kreator, cele, Year Progress |
| F10 | `/calendar/` (12 miesięcy przeliczonych od zera, daty dobre), Vision Board |
| F11, F12 | Desk RGB, Color Palette, AMOLED, druk, Screen Size Finder, wyszukiwarka PPI |
| F13 | Depth Effect, Lock Screen Preview, Desktop Icon Organizer, `/tools/` |
| F14 | strona główna, menu, siatka, filtry |
| F15 | 679 stron kategorii, kolorów, tagów, rozmiarów i urządzeń, skryptem |
| F16, F17 | 102 poradniki i wszystkie opisy narzędzi |
| F18 | worker, nagłówki, przekierowania, wstrzykiwanie kodu (nic nie znaleziono), prywatność |
| F19 | testy, RSS, sitemapy, feedy |
| F20 | konkurencja i pomysły |

Audytów nie powtarzać, dopóki dana część się nie zmieni. Nadal nie sprawdzono prawdziwego telefonu, Safari, żywej strony i prawdziwych obrazów.

## Co jest dobre i czego nie ruszać

- Narzędzia przetwarzają zdjęcia w przeglądarce. Nie dodawaj wysyłania zdjęć na serwer.
- Licznik `/api/hit` nie zapisuje IP ani ciasteczek i przyjmuje tylko znane tapety. Zachowaj to.
- Testy i `scripts/audit-dist.mjs` pilnują linków, SEO i wagi stron. Nie osłabiaj ich progów.
- Styl „spokojnej galerii” z `docs/DESIGN.md`.
- Adresy tapet i przekierowania. Nie zmieniaj slugów i nie usuwaj tapet, także wycofanych.
- Pola `width`, `height`, `downloads`, `color` tworzy skrypt. Nie edytuj ich ręcznie.
- Wzory PPI, DPI druku, kontrastu i kalendarza. Audyt B przeliczył je drugim sposobem i są dobre.
- Sitemapa, tytuły, opisy i dane strukturalne. Audyt D nie znalazł w nich błędów technicznych.
- Kod reklam pomija testy i localhost (`src/layouts/Base.astro`). Zostaw tę ochronę.

## Zadania

P0: strona nie działa lub szkodzi. P1: poważny błąd albo zła rada. P2: zauważalny problem. P3: drobiazg.

Litera w numerze to audyt: A kod, B obliczenia i poradniki, C telefon i dostępność, D SEO, E cytaty, kolekcje i tematy, F cała strona, G szybkość. P pochodzi z etapu 1, a N to zadania znalezione podczas napraw. Znak „=” łączy ten sam błąd z różnych audytów, a „+” zadania robione razem.
Kroki, dowody i propozycje naprawy są w raportach w plikach projektu: `audyt/`, `audyt/audyt-F-szczegoly/` i `audyt-c/`. Numery linii mogły się przesunąć.

Zadania są podzielone na grupy według wspólnych plików. Jedną grupę robi jeden wątek, po kolei.

### W toku

- [ ] **F08-1 = A44, F09-1 = A43 (P1).** Kreator zmienia rozmiar po odświeżeniu, a „Copy link” w kreatorze cytatów gubi wpisane słowa. `src/scripts/maker.ts`, `src/lib/maker-state.ts`.
- [ ] **F04-1, F04-2 = A36 (P1).** Discover: na telefonie w poziomie nie da się dotknąć przycisków, a „Best for your screen” podaje za mały plik. Poprawka gotowa, PR po #42. `src/styles/discover.css`, `src/scripts/discover.ts`.
- [ ] **A35 = F01-3 (P2).** Telefony o gęstości ponad 3 dostają za mały plik. Poprawka gotowa razem z Discover. `src/scripts/wallpaper-page.ts`.
- [ ] **A14b (P2).** Vision Board zapisuje kolorowe pola zamiast zdjęć. PR #40. `src/scripts/vision-board.ts`.
- [ ] **A33 (P2).** Folder z długą nazwą gubi tapety. PR #42. `src/scripts/saved.ts`, `src/lib/saved-utils.ts`.
- [ ] **Szybsza wyszukiwarka (P2).** Pierwsze obrazy najpierw i miejsce po „Wstecz”. PR #43. `src/scripts/search.ts`.
- [ ] **B-25 + B-26 + B-08 + B-24 (P2).** Rady o PPI i ramce. Gotowe na gałęzi `claude/monitor-ppi-bezel-b25-b26-b08`. Poradniki o monitorach.
- [ ] **B-30 + B-31 + B-32 = F17-05 (P2).** Obietnica PNG, pasy w gradiencie, podglądy, których nie ma. Gotowe na gałęzi `claude/guide-fixes-b30-b31-b32`, przed PR pełne testy. Poradniki.
- [ ] **C-03 + A30 (P2).** Lżejsze podglądy w pięciu narzędziach, Desk RGB nie skacze, druk nie ocenia miniatury. Łatka gotowa, bez PR.
- [ ] **G-01 (P2).** 2027 Goals skacze i pobiera 1,4 MB. Łatka gotowa, bez PR. `src/pages/motivation/2027-goals.astro`, `src/components/CalendarMakerApp.astro`.
- [ ] **G-05 (P2).** Kreator cytatów przycina przy pisaniu. Łatka jest, sprawdzić stan. `src/lib/studio-paint.mjs`.

### Zrobione

Wszystkie scalone do `rozwoj` 2027-01-02, na żywo nic nie opublikowano.

- [x] **P1:** B-01 (PR #11), B-03 i B-04 (#14), B-02 (#15, za zgodą), P-01 (#16), A1 (#17), A2 (#18), A3 (#21).
- [x] **P2:** B-05 (#19, za zgodą), A5 + A6 (#22), C-01 (#23), N-04 (#24), A4 (#25), N-03 (#27), A10 + A11 (#28), A12 (#29), N-01 (#30, za zgodą na `rozwoj`), A7 (#31), C-02 (#33), B-06 (#34), A13 (#35), B-07 + B-20 (#36), szybsze pierwsze zdjęcie w kreatorach (#37), A14a (#38), B-33 (#39), B-28 (= F17-01) + B-29 + D-06 i nazwy zakładek z B-36 (#41).

### P0

Brak.

### P1

Tylko zadania w toku.

### P2, według grup

**Grupa 1: wyszukiwarka.** `src/lib/search-match.mjs`, `src/scripts/search.ts`. Po PR #43.
- [ ] **F02-1.** „galaxy” pokazuje telefony zamiast kosmosu.
- [ ] **F02-2, A76 (P3).** `&`, `/`, `+` i emoji psują wynik: „black & gold” daje 1, „black and gold” 32.
- [ ] **F02-3 = A57.** Przycisk „Show … wallpapers” obiecuje wyniki, których nie ma.
- [ ] **F02-4, F02-5, F02-6.** „computer wallpaper” i rozmiar 1080x1920 dają 0, a „4k iphone wallpaper” proponuje tapety komputerowe.
- [ ] **A58 = F02-7.** „ultra hd” pokazuje ultrawide zamiast 4K.

**Grupa 2: splitter.** `src/scripts/dual-splitter.ts`, `src/lib/splitter-pool.ts`, `src/lib/splitter-pages.ts`.
- [ ] **A46, A47.** Galeria robi się pusta po zmianie układu albo po błędzie sieci.
- [ ] **A48 = F05-1.** Po przeciągnięciu monitora suwak ramki nic nie zmienia. Potem usunąć zdania o tym z trzech poradników o monitorach.
- [ ] **A49.** Monitor przeciągnięty na prawo nadal nazywa się „Left”.
- [ ] **F05-2.** Reset na stronie Mac zeruje przesunięcie zamiast je przywrócić.
- [ ] **G-06.** Karty zawsze pobierają podgląd 1600 px. Zmierzyć przed zmianą.

**Grupa 3: kolekcje, cytaty i tematy.** `src/lib/collections.ts`, `src/content/wallpapers/`, `src/lib/motivation-sources.ts`.
- [ ] **E-01 + E-02 + D-03.** Opisy i zbyt szerokie reguły kolekcji. Strony i adresy zostają, przed wyłączeniem tapety obejrzeć obraz lub zmieniać tylko pewne przypadki.
- [ ] **E-04 + E-07 + E-06.** „Original quote” przy cudzych powiedzeniach, bez dopisywania autora. E-06: włączyć kolekcje z dość pasującymi cytatami, które nie powtarzają stron, resztę zostawić ukrytą, nic nie usuwać.
- [ ] **E-05 + E-11.** Brak tagu `lake` przy szkockim loch, dwa błędne tagi `space`.
- [ ] **B-12 + D-04 + F15-5.** „True Black” i „Pure Black” bez czystej czerni, `/amoled/` pisze, że zmierzono wszystko. Po E-02 i A78. `src/pages/amoled.astro`, `src/pages/wallpaper/[slug].astro`, `src/lib/pinterest-feeds.ts`.
- [ ] **G-09.** Strony tapet na telefon mają za duże `sizes`. Zmierzyć. `src/pages/wallpaper/[slug].astro`.
- [ ] **B-13 + D-07.** Twierdzenia bez źródła, także zmęczenie oczu z B-36. Usunąć lub złagodzić. `src/pages/motivation/2027-goals.astro` i poradniki.

**Grupa 4: strona tapety.** `src/scripts/wallpaper-page.ts`, `src/scripts/site-chrome.ts`, `src/scripts/download-helper.ts`. Po A35.
- [ ] **F01-1.** Na wycofanych tapetach przyciski narzędzi otwierają inne zdjęcie.
- [ ] **A50 = F01-2.** Strzałka w widoku 100% przenosi na inną tapetę.
- [ ] **F01-4 = A74 (P3).** Rozmycie w pliku jest słabsze niż na podglądzie.
- [ ] **F01-5 = G-15.** „Next” pokazuje miniaturę innej tapety.
- [ ] **F01-6, A52.** Nieudane pobranie wyrzuca ze strony, a drugie pobranie przepada, gdy trwa pierwsze.
- [ ] **A51.** Po „Wstecz” serce jest nieaktualne, a „Surprise me” martwe. Najpierw odtworzyć.
- [ ] **G-08.** Cały indeks wyszukiwarki pobierany na starcie. Zmierzyć. `src/scripts/home.ts`.

**Grupa 5: rozmiar ekranu i monitory.** `src/lib/tools-math.ts`, `src/lib/monitor-ppi-math.ts`, `src/scripts/monitor-resolution-finder.ts`.
- [ ] **A37 + N-08 + N-09 + A73.** Telefon w poziomie nazwany ultrawide, nieznane Androidy dostają tapety iPhone'a, iPad Pro 13 i MacBook złe rady (ostatnie trzy P3).
- [ ] **A39, F12-3.** „Detect my screen” zgaduje niemożliwą przekątną i podaje 1082×2402 zamiast 1080×2400.
- [ ] **A40, A41.** Obrócony monitor dostaje link do tapet telefonu, G9 dostaje tapety 21:9.

**Grupa 6: Multi-Monitor Cropper.** `src/scripts/custom-cropper.ts`. Po łatce z C-03.
- [ ] **F06-1.** „Reset framing” usuwa ręcznie zbudowane biurko.
- [ ] **F06-2, F13-2.** Dwa palce rzucają obraz w róg, także w Depth Effect Checker. `src/pages/tools/depth-effect-crop-checker.astro`.
- [ ] **F06-3 = A66.** Plik `.webp` zawiera PNG, gdy przeglądarka nie zapisuje WebP. Także `src/scripts/maker.ts`.
- [ ] **F06-5.** Pionowy monitor z wyszukiwarki PPI otwiera się jako telefon.
- [ ] **A53.** Po zmianie rozmiaru pierwsze pobranie przepada.
- [ ] **B-15 + F17-03.** Opisy narzędzi obiecują układ i skalowanie, których nie ma. `src/content/tool-copy/`, `src/pages/tools/desk-rgb-theme-matcher.astro`.

**Grupa 7: zapisane.** `src/scripts/saved.ts`, `src/lib/saved-utils.ts`. Po PR #42.
- [ ] **A8 + A77 (P3).** Wycofane tapety nie pokazują się na `/saved/` i giną przy przywracaniu kopii. `src/scripts/site-chrome.ts`.
- [ ] **F03-1.** Folder usuwa się jednym dotknięciem.
- [ ] **F03-2, F03-3, F03-4.** Nie da się wyjąć tapety z folderu, „Share list” wysyła wszystko, zły link bez komunikatu.

**Grupa 8: Discover.** `src/scripts/discover.ts`, `src/lib/discover-engine.ts`. Po F04-1.
- [ ] **A55 = F04-3, A56 = F04-6.** Filtr usuwa obejrzane tapety, po błędzie znika „Retry”.
- [ ] **F04-4 = A75 (P3), F04-5, F04-7.** „Not interested” nie wszędzie działa, odświeżenie gubi miejsce, wklejony link nic nie robi.
- [ ] **G-14.** Zbędne tła i złe zdjęcie ładowane wstępnie. Zmierzyć.

**Grupa 9: kreator tapet i cytatów.** `src/scripts/maker.ts`, `src/components/Maker.astro`, `src/scripts/maker-renderer.ts`, `src/scripts/studio-maker.mjs`. Po F08-1.
- [ ] **F08-2.** „Fit my screen” ogranicza duże ekrany do 3840 px.
- [ ] **F08-3, F08-4.** Własny rozmiar pomijany, link otwiera inne zdjęcie po błędzie sieci.
- [ ] **F08-5, F08-6 = część A67.** Szybkie style usuwają własne zdjęcie, a 13. zapis kasuje najstarszy projekt.
- [ ] **A45 = F09-5.** „Start over” i „Undo” nie zmieniają układu cytatu.
- [ ] **G-16.** Tekst wpisany przed końcem ładowania ginie.
- [ ] **A15a.** Litery arabskie i złożone emoji są rozłączane.
- [ ] **A15b.** Tekst na trzech monitorach przechodzi przez łączenie. Po A15a. `src/lib/studio.mjs`.

**Grupa 10: kalendarz, cele i Year Progress.** `src/components/CalendarMakerApp.astro`, `src/pages/motivation/2027-goals.astro`, `src/pages/motivation/year-progress.astro`. Po G-01.
- [ ] **B-11 + F10-7 + F17-04.** Zła treść i limit rozmiaru „This screen”. `src/data/calendar-2027-months.json`, `src/lib/tool-list.ts`, `src/lib/tool-dock.ts`, `src/pages/llms.txt.ts`.
- [ ] **F10-2, F10-3, F10-5.** Kalendarz po cichu podmienia tapetę albo usuwa własne zdjęcie.
- [ ] **F10-4.** `/calendar/` zawsze otwiera styczeń.
- [ ] **F09-2, F09-3, F09-4.** Year Progress ucina grudzień na 32:9, długi cel znika, wchodzi ukryty czwarty cel.
- [ ] **G-02.** 13 stron kalendarza pobiera do 1,2 MB na podgląd.

**Grupa 11: Vision Board.** `src/scripts/vision-board.ts`. Po PR #40.
- [ ] **A34 = F10-1.** Shuffle i gotowe style usuwają własne zdjęcia bez pytania.
- [ ] **F10-6.** Na telefonie po wyborze zdjęcia nie widać reakcji.
- [ ] **G-04.** Eksport pobiera 5,9–13,5 MB. Zmierzyć.

**Grupa 12: Resizer.** `src/scripts/wallpaper-resizer.ts`, `src/lib/wallpaper-resizer-math.ts`. Po łatce z C-03.
- [ ] **A38 = F07-5.** Ekrany 5K, 6K i 7680×2160 dostają 1920×1080.
- [ ] **F07-1.** Odrzuca dobre zdjęcie ze złą końcówką nazwy.
- [ ] **F07-2, F07-3, F07-4.** Komunikat poza ekranem, upuszczanie i Ctrl+V nie działają.

**Grupa 13: kolory, AMOLED i druk.** `src/lib/desk-rgb-math.ts`, `src/scripts/desk-rgb-matcher.ts`, `src/scripts/color-palette.ts`, `src/scripts/amoled-checker.ts`, `src/scripts/print-dpi-checker.ts`, `src/lib/print-dpi-math.ts`. Po łatce z C-03.
- [ ] **F11-1, F11-2 = A59.** Desk RGB: „Warm” zamienia niebieski w zielony, „Vibrant” szary w czerwony. Wzór: dwie recenzje, na `main` za zgodą.
- [ ] **A60 = F11-5, F11-6 = część A81.** Skopiowany HSL nie działa w CSS, a fragment VS Code psuje `settings.json`.
- [ ] **F11-3, F11-4.** Jaśniejszy kolor nazwany „Shadow”, przezroczysty obraz jako sukces.
- [ ] **A62 = F12-1.** Karta AMOLED podaje szacunek jako dokładną liczbę.
- [ ] **A42 = F12-2.** Druk: własna ramka pomija wybór poziomo i pionowo.
- [ ] **F12-4, F12-5, F12-6, F17-02.** Wynik druku poza ekranem telefonu, tekst o czerni bez pomiaru, złe nazwy przycisków AMOLED.

**Grupa 14: ekran blokady i lista narzędzi.** `src/scripts/lock-screen-preview.ts`, `src/pages/tools/depth-effect-crop-checker.astro`, `src/pages/tools/index.astro`.
- [ ] **G-03.** Podgląd pobiera 769 KB, wystarczy 71 KB.
- [ ] **A61.** „Auto” często nic nie robi. `src/lib/lock-screen-math.ts`.
- [ ] **F13-1.** Błąd złego pliku pojawia się poza ekranem w trzech narzędziach.
- [ ] **F13-3.** Wyszukiwarka na `/tools/` nie znajduje „iphone”, „4k” ani „blur”.
- [ ] **F13-4, F13-5.** Style w Desktop Icon Organizer bez efektu, obrazu nie da się przesunąć klawiaturą. `src/pages/tools/desktop-icon-organizer.astro`.

**Grupa 15: strony zbiorcze i SEO.** `src/lib/seo-hubs.ts`, `src/pages/tag/`, `src/pages/ipad.astro`, `src/pages/mac.astro`.
- [ ] **E-03, D-01 + F15-2 + F15-3.** Zawyżone liczby „in 4K”. Zmienić też stary tekst w `test/ps10-hubs.test.mjs`.
- [ ] **B-10 + D-02 + B-27.** Obietnice plików „native” i wielu panoram 48:9. `src/pages/llms.txt.ts`, `src/pages/android.astro`, `src/pages/ultrawide.astro`, `src/pages/devices/iphone-pro-max.astro` i poradniki. Po B-11.
- [ ] **A63, F15-4.** Ciemne sceny na stronach „White”, czarne tła na „Light & bright”.
- [ ] **F15-1.** `/tag/` podaje większe liczby niż strony docelowe.
- [ ] **D-05.** Dziewięć stron telefonu ma te same pierwsze 24 tapety. Po B-10. `src/lib/ps10-desktop-peers.ts`.

**Grupa 16: galeria i kod wspólny.** `src/scripts/grid.ts`, `src/lib/utils.ts`, `public/sw.js`.
- [ ] **F14-3.** „Load more” przy błędzie sieci nic nie mówi.
- [ ] **F14-4.** Logo otwiera stronę główną daleko w dole. Obecny test to potwierdza, więc najpierw ustalić, czy to celowe. `src/lib/grid-state.ts`.
- [ ] **A9, G-13.** Strona offline obiecuje za dużo, a service worker pobiera stronę dwa razy. `src/pages/offline.astro`, `scripts/stamp-sw-version.mjs`.
- [ ] **G-07.** Za duże `sizes` kart na telefonie. Kod wspólny: dwie recenzje.
- [ ] **G-10, G-11, G-12.** Siatki na dole ładują się od razu, pierwszy obraz ma `lazy`, kolor LED liczy przy każdym ruchu. Zmierzyć.

**Grupa 17: poradniki.** `src/content/guides/`. Po B-25 i B-30.
- [ ] **B-09.** Błędne procenty i wymiary.
- [ ] **B-14.** Błędne lub stare porady techniczne.
- [ ] **B-34, B-35.** Nieprawdziwy powód zmiany tapety, „Auto-Swap” w tytule bez pokrycia.
- [ ] **F16-1, F16-2.** Białe tapety pod „true-black” w czterech poradnikach. Rada o zmianie tapety wieczorem: najpierw sprawdzić źródło.

**Grupa 18: dokumenty, testy i skrypty.**
- [ ] **P-02 + część A84.** Stare instrukcje sprzeczne z zasadami, usunąć nieużywany `scripts/agent-run.sh`. `README.md`, `.agent/rules/project.md`, nowy `CLAUDE.md`.
- [ ] **A64.** Piny do Pinteresta podają nieprawdę. Do naprawy nie publikować nowych pinów. `scripts/generate-pinterest-pins.mjs`, `scripts/export-pinterest-csv.mjs`.
- [ ] **F19-1.** 23 z 26 celowo wprowadzonych błędów nie wykrył żaden uruchomiony test. Dodawać testy razem z poprawką w tym samym pliku.

**Czekają na właściciela:** A32 = F18-1, A54, F14-1, F14-2, F14-5. Opis niżej.

### P3, po P2

Każdą linię robić razem z grupą P2, która zmienia te same pliki.

- [ ] **„Wstecz” w narzędziach:** F06-4 (P2), A71, F01-7, F03-7, F12-7, F13-7. Pola pokazują stare wartości albo zostaje „Loading…”. Jedna wspólna poprawka.
- [ ] **Wyszukiwarka:** F02-8 (Ctrl+K pod szybkim podglądem), A78 (adres indeksu nie zmienia się po zmianie danych, zrobić przed B-12, `src/lib/utils.ts`).
- [ ] **Strona tapety i galeria:** F01-8, A25 i F14-7 (`src/scripts/grid.ts`), A26 (`src/scripts/site-chrome.ts`), N-06 + N-07 (suwaki „Colors & Dim”, `src/styles/wallpaper.css`).
- [ ] **Zapisane:** A22 (brak odświeżenia), A23 (link z `%2C`), N-02 (fokus wraca na początek), N-05 (101. tapeta po cichu usuwa najstarszą z folderu), F03-5, F03-6, F03-8.
- [ ] **Discover:** A24 (`?from=` zmienia profil gustu), F04-8.
- [ ] **Kreatory:** A16, A28, A67, A68, F08-7, F08-8, F09-7, C-05 i C-10 (napisy i duży tekst), G-17.
- [ ] **Splitter i Cropper:** A70, A72, F05-3 do F05-8, F06-6 do F06-8.
- [ ] **Resizer:** A29 (wymiary WebP z EXIF brać z obrazu odczytanego przez przeglądarkę), A69, F07-6, F07-7, F07-8.
- [ ] **Kalendarz i motywacja:** A27, B-17, C-04 = G-18, F09-6, F10-8, F19-3 (RSS, `src/pages/motivation/rss.xml.ts`).
- [ ] **Vision Board i podgląd blokady:** N-10 (własny, mniejszy zegar, użyć `src/lib/lock-screen-clock.ts`), A17, C-08, A31, A80.
- [ ] **Monitory i ekran:** B-16 (trzy proporcje jednego MacBooka), A79, stary komunikat błędu w wyszukiwarce PPI, sprzeczne rozmiary MacBooka 14, `src/pages/tools/screen-resolution.astro:24`: zły wspólny rozmiar iPada Pro 11 i 13 (ma być 1668×2388 lub 1668×2420 i 2064×2752).
- [ ] **Druk i kolory:** B-18, C-07, A81, F11-7, F11-8, F12-8, G-19, G-20.
- [ ] **Poradniki:** B-19 (po B-12), B-21, B-22, B-23, B-36, D-08, D-10, F16-3, F16-4, F16-5, F17-07, F17-08. Windows: dodać radę o kopii rejestru w `color-banding-fix.md`, `best-4k-monitor-settings.md`, `webp-vs-avif-vs-png-4k-wallpapers.md` i `windows-dpi-scaling-sharp-wallpaper-guide.md`.
- [ ] **Opisy narzędzi:** F13-6 + F17-06 (złe nazwy przycisków), F13-8.
- [ ] **SEO i treść:** D-09 i E-10 (po E-02), D-11, E-08 + F15-7 (`src/lib/seasons.ts`), E-09 (`src/lib/theme-pages.ts`), A82, F15-6, C-06 (`src/pages/tag/index.astro`). D-12 to zasada: nie dopisywać FAQ tylko dla Google.
- [ ] **Dostępność:** C-09 (nazwy dla czytnika ekranu inne niż napisy).
- [ ] **Serwer, skrypty i zależności:** A18 (`worker/index.js`), A19 (`public/_headers`), A21 + A83 (IndexNow), A65 (kontrola powtórek, naprawić przed dodaniem tapet), reszta A84, F19-2, P-04 (PR #8 i #9, PR #2 nie brać).
- [ ] **P-03 + A20.** `npm audit`: wpis `overrides` dla `miniflare` z `ws` 8.23.4 usuwa 3 z 8 ostrzeżeń. Na resztę czekać na Astro, nie używać `--force`.
- [ ] **Szybkość:** G-21 (lista drobiazgów w audycie G).

### Do sprawdzenia, jeszcze nie błędy

- **Kod:** limit gęstości ekranu 3 w `src/components/Maker.astro`, `src/components/CalendarMakerApp.astro`, `2027-goals.astro` i `year-progress.astro` (Galaxy Ultra dostałby 1152×2496 zamiast 1440×3120), częste `history.replaceState` w Safari, service worker pokazujący błąd 5xx mimo dobrej kopii, dwa wgrania naraz w Vision Board, ucięty JPG bez ostrzeżenia, projekty z kreatora niemożliwe do przywrócenia z kopii.
- **Prywatność:** słowa z `/create/` są w adresie strony, na której ładuje się reklama. Sprawdzić na żywo, co trafia do Google.
- **Telefon:** przybliżanie strony na iPhonie przy polach poniżej 16 px, fokus zasłonięty przez paski, prawdziwe Safari.
- **Liczby i źródła:** lista niepotwierdzonych rzeczy na końcu audytu B, m.in. jasność SDR, JPEG 85% w Windows, kolor Tokyo Night Storm, ekrany Galaxy Z Fold8. CarPlay „Appearance → Always Dark” w iOS 27.
- **Treści:** „Earned, not given”, „Protect your peace” i „Done is better than perfect” (razem z E-04), lawenda w `src/lib/theme-pages.ts:559`.
- **SEO:** sześć grup podobnych poradników i mało tekstu na `/discover/`. Nie łączyć bez danych z Search Console.

### Pomysły na później

Oceny z audytu F (pożytek / ruch / łatwość, 1–5) to zdanie audytora, bez danych o wyszukiwaniach.

1. Inne zdjęcie na każdym monitorze w jednym pliku: 5/4/3.
2. Przyciemnienie tylko pod ikonami pulpitu: 4/3/4.
3. Plan lekcji jako tapeta: 4/4/3.
4. Tapeta „If found” z kontaktem na ekran blokady: 4/3/4.
5. Kod QR na tapecie: 3/4/4.
6. Para jasna i ciemna z jednego zdjęcia: 4/3/3.
7. Zmiana rozmiaru wielu zdjęć naraz: 4/3/3.
8. Czarny pasek pod notch w MacBooku: 3/3/4.

## Proponowana kolejność

1. Zadania w toku: PR #40, #42 i #43, potem oba P1 i gotowe gałęzie oraz łatki, w jak najmniejszej liczbie PR-ów.
2. Grupy 1–5. Nie mają wspólnych plików, więc dwie dowolne można robić równolegle.
3. Grupy 6–18 po spełnieniu warunku „Po …”. Przed startem sprawdzić, czy druga trwająca praca nie zmienia tych samych plików.
4. P3 razem z grupą, która i tak zmienia te pliki.

Uwaga na pliki wspólne dla kilku grup: `src/scripts/site-chrome.ts` (4, 7), `src/scripts/maker.ts` (6, 9), `src/pages/motivation/2027-goals.astro` (3, 10), `src/pages/llms.txt.ts` (10, 15), `src/pages/tools/depth-effect-crop-checker.astro` (6, 14), `src/lib/utils.ts` (16 i A78), poradniki (3, 15, 17).

## Czeka na właściciela

### Zgoda przed publikacją do `main`

- **N-01, pozycja zegara iPhone'a.** Zmiana jest w `rozwoj` (PR #30) za zgodą z 2027-01-02. To wzór, więc do publikacji na żywo potrzebna jest osobna zgoda.
- **F11-1, F11-2, kolory świateł w Desk RGB.** Tryb „Warm” zamienia niebieski w zielony, a „Vibrant” daje szarej tapecie czerwone światło. Propozycja: „Warm” tylko ociepla kolor, a szary zostaje szary. Domyślny tryb bez zmian.

### Prywatność i reklamy

- **A32, eksport danych.** Plik z kopią pomija cele 2027 i projekty cytatów, a przycisk usuwania kasuje je na zawsze. Propozycja: dopisać je do kopii.
- **A54, puste ekrany reklam w Discover.** Co 8 tapet pojawia się pusty czarny ekran „Advertisement”. Propozycja: nie pokazywać go, gdy nie ma reklamy. Ustawienia reklam bez zmian.
- **F18-2, licznik.** Polityka prywatności mówi o zliczaniu pobrań i zapisów tapet, a zliczane są też zapisy z narzędzi, bez zdjęć i tekstu. Propozycja: dopisać jedno zdanie.
- **F18-3, lista danych w przeglądarce.** Brakuje w niej ostatnich wyszukiwań, celów, projektów cytatów i motywu. Propozycja: dopisać je.

### Wygląd strony głównej i menu

- **F14-1.** Telefon z Androidem trzymany w bok widzi szerokie tapety na monitor. Propozycja: pokazywać tapety na telefon.
- **F14-2.** Na telefonie w bok filtry mają tylko 22 px miejsca na opcje. Propozycja: większe okno filtrów na niskich ekranach.
- **F14-5.** Przy większym tekście „2027 goals” zasłania nagłówek. Propozycja: zarezerwować na niego miejsce. Przy zwykłym tekście bez zmian.
- **F14-6 (P3).** Przy dużym tekście napisy w menu telefonu wychodzą z pól. Propozycja: szersze pola, gdy tekst jest duży.

### Ustawienia i dostęp

- **Ochrona gałęzi `main` w GitHubie.** Teraz jej nie ma, a Cloudflare buduje `main` osobno od testów. Propozycja: wymagać PR oraz zielonych `verify` i `lighthouse`.
- **Limit zapytań dla `/api/hit` w Cloudflare.** Uzupełnia A18. W repozytorium nie ma śladu limitu.
- **Dostęp do sieci.** Dodać `prettyscreens.com` i `img.prettyscreens.com` do dozwolonych adresów środowiska. Bez tego nie sprawdzimy strony po publikacji ani A4 i A19 na żywo.
- **Google Search Console.** Eksport „Skuteczność” z 3 miesięcy, strony i zapytania. Nie wgrywać go do tego publicznego repozytorium, tylko do plików projektu.

### Inne decyzje

- **Podobne poradniki i kolekcje.** Propozycja: nie łączyć i nie usuwać przed danymi z Search Console.
- **19 stron `/premium/`.** Są ukryte i mają `noindex`, ale podają cenę 4 USD i „Checkout opening soon”. Zostawić albo wyłączyć ich budowanie.
- **Wygląd kreatora cytatów.** Ma inne ramki i przyciski niż zwykły kreator. Propozycja: ujednolicić.
- **Pasek „Original / iPhone / Desktop…” na stronie tapety.** Na telefonie zawija się do dwóch wierszy. Propozycja: przewijać w bok.
- **PR #7 „AI agent: site improvements”.** Od 19 grudnia, 44 pliki, konflikty z `main`. Propozycja: zamknąć bez scalania.
- **Stare gałęzie** `ag-*`, `agent/work`, `claude/charming-bohr-umyi8x`, `polska-wersja`, `wip-sync`: usunąć czy zostawić. `polska-wersja` i `wip-sync` nie mają własnych commitów, pozostałe mają.
- **Inne narzędzia wysyłające zmiany.** 1 stycznia commity „Studio WWW” trafiały do `main`. Jeśli nadal pracują, powinny wysyłać do `rozwoj`, inaczej gałęzie się rozjadą.
- **Stałe zgody wymagane przed zmianą:** domena, reklamy, prywatność, wydatki, `noindex`, usuwanie i zmiana adresów, wygląd strony głównej, nowe tapety, wzory.

## Dziennik

- 2027-01-02: etap 1 zakończony, powstał ten plik. Kod bez zmian (PR #10).
- 2027-01-02: cztery audyty zakończone, zadania wpisane z kolejnością. Naprawy rozpoczęte od B-01 oraz B-03 i B-04.
- 2027-01-02: właściciel zgodził się na B-02 (usunąć procent oszczędności baterii) i B-05 (dodać siedem rozmiarów ekranów).
- 2027-01-02: B-01 naprawione (PR #11).
- 2027-01-02: naprawione B-03, B-04, B-02, P-01 i A1 (PR #14–#17). A2 i B-05 w kontroli. Doszły zadania N-01 do N-04.
- 2027-01-02: naprawione A2, B-05, A3, A5, A6 i C-01 (PR #18, #19, #21–#23). Nie ma już otwartych P1. Doszły zadania N-05 do N-09.
- 2027-01-02: naprawione N-04, A4, A10, A11, A7, N-03 i A12 (PR #24, #25, #27–#29, #31). Właściciel zgodził się na N-01 bez zrzutu z telefonu i podał nowe zasady stałe oraz tempo. Doszły audyt E (E-01 do E-11) i N-10.
- 2027-01-02: scalone PR #30, #33–#39 i #41. Doszły druga część audytów A i B oraz audyty F i G, powtórki połączono, a zadania skrócono do jednej linii w grupach plików. Właściciel włączył tryb oszczędny i oddał decyzję o E-06.
