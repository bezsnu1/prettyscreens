# PLAN – PrettyScreens

Żywy plan pracy nad jakością strony. Po przerwie zacznij od tego pliku.
Jednocześnie zmienia go tylko jeden wątek. Repozytorium jest publiczne, więc nie wpisuj tu haseł ani prywatnych danych.

Ostatnia aktualizacja: 2027-01-02, gałąź `rozwoj` w wersji `d4442c47`. Numery linii w zadaniach pochodzą z `ca1bab2` i po naprawach mogą się przesunąć.

## Etapy

- [x] 1. Poznanie strony
- [x] 2. Audyt: A kod i bezpieczeństwo, B obliczenia i źródła, C telefon i dostępność, D SEO i treść
- [ ] 3. Naprawy od P0 w dół (w toku)
- [ ] 4. Rozwój, gdy nie ma P0 i P1

## Gałęzie i publikacja

- Domyślna gałąź to `rozwoj`. W dniu sprawdzenia `main` i `rozwoj` wskazywały ten sam commit. Naprawy są na razie tylko w `rozwoj`, niczego nie opublikowano.
- Każda zmiana w `main` trafia na żywą stronę przez Cloudflare Workers (opis w `.agent/rules/project.md`).
- Jeden PR to jedno zadanie, zawsze do `rozwoj`. Do `main` tylko PR z `rozwoj`, najwyżej raz dziennie, po wszystkich testach i niezależnej kontroli.
- Bez force push i bez bezpośredniego wysyłania do `main`. Starsze pliki (`.agent/rules/project.md`, `tasks/ANTIGRAVITY.md`) mówią inaczej. Obowiązuje ten plan.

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

Litera w numerze to audyt: A kod, B obliczenia, C telefon i dostępność, D SEO. Numery P-01 do P-04 pochodzą z etapu 1, a N to zadania znalezione podczas napraw. Dwa numery przy jednym zadaniu oznaczają połączone powtórki.
Audyt C nie miał numerów, więc dostał je tutaj w kolejności z raportu. Pełne raporty leżą w plikach projektu, w folderach `audyt/` i `audyt-c/`.
Zadania odtworzono na lokalnym buildzie, z obrazami testowymi.

Każda naprawa kodu dostaje test. Zaznacz `[x]` i dopisz numer PR dopiero po scaleniu.

### W toku

- [ ] **N-04 (P2). Screen Size Finder kieruje do tapet innego urządzenia.** PR #24, w kontroli.
  - Pliki: `src/lib/tools-math.ts` (`screenAdvice`).
  - Odtworzenie: ekran Pixela 9–11 lub Galaxy S22/S23 Ultra daje link „Browse iPhone Pro Max Wallpapers”. Kontrola PR #19 potwierdziła P2.
  - Naprawa: link do stron Pixela i Galaxy Ultra. Reszta to N-08 i N-09.
- [ ] **A4 (P2). Worker nie startuje lokalnie w aktualnym Wranglerze.** W toku.
  - Pliki: `worker/index.js:11`, `test/hit-worker.test.mjs:3`, `package.json`, `package-lock.json`.
  - Odtworzenie: `wrangler dev` 4.177.0. Wynik: „Incorrect type for map entry 'UPSERT_HIT_SQL'”. Ostatnia publikacja się udała, więc to nie dowód awarii na żywo.
  - Naprawa: przenieść SQL do osobnego pliku, przypiąć Wranglera, dodać test startu.

### Zrobione

- [x] **B-01 (P1). Wyszukiwarka monitora prowadziła do nieistniejących stron.** PR #11, scalony do `rozwoj` 2027-01-02.
- [x] **B-03 (P1). Dwa różne pasy Depth Effect.** PR #14. Zostało N-01.
- [x] **B-04 (P1). Zły rozmiar iPhone 17.** PR #14.
- [x] **B-02 (P1). Zmyślony procent oszczędności baterii.** PR #15, za zgodą właściciela.
- [x] **P-01 (P1). Testy nie uruchamiały się dla PR do `rozwoj`.** PR #16.
- [x] **A1 (P1). Przycisk „+” na `/saved/` usuwał tapetę.** PR #17. Zostało N-02.
- [x] **A2 (P1). Kreator zmniejszał tekst do kropki przy 8 lub więcej liniach.** PR #18. Zostało N-03.
- [x] **B-05 (P2). Screen Size Finder podawał zły rozmiar niektórych ekranów.** PR #19, za zgodą właściciela. Zostały N-04, N-08 i N-09.
- [x] **A3 (P1). „Cofnij” w kreatorze gubiło zdjęcie użytkownika.** PR #21.
- [x] **A5 + A6 (P2). Duże kopie zapisanych tapet nie wracały w całości.** PR #22. Zostało N-05.
- [x] **C-01 (P2). Strona tapety przesuwała się w bok po otwarciu „Colors & Dim”.** PR #23. Zostały N-06 i N-07.

### P0

Brak.

### P1

Wszystkie naprawione.

### P2: kod i narzędzia

- [ ] **P-02. Stare instrukcje są sprzeczne z obecnymi zasadami.**
  - Pliki: `README.md`, `.agent/rules/project.md`, nowy `CLAUDE.md`.
  - Dowód: README opisuje `agent-worker.yml` i „Auto wallpapers”, których nie ma, a zasady każą wysyłać zmiany do `main`.
- [ ] **A7. Powrót z tapety do wyszukiwarki gubi doładowane wyniki.**
  - Pliki: `src/scripts/search.ts:897-908`.
  - Odtworzenie: `/search/?q=blue`, dwa razy „Show more”, otwórz kartę, „Wstecz”. Wynik: 48 kart zamiast 144.
- [ ] **A8. Zapisana, ale wycofana tapeta nie pokazuje się na `/saved/`.**
  - Pliki: `src/scripts/saved.ts`, `src/scripts/site-chrome.ts`.
  - Odtworzenie: zapisz `/wallpaper/amethyst-velvet-nebula-ribbons-4k/` i wejdź na `/saved/`. Wynik: licznik 1, pusta lista.
- [ ] **A9. Strona offline obiecuje kreator i zapisane, a one nie działają.**
  - Pliki: `public/sw.js`, `src/pages/offline.astro:14`, `scripts/stamp-sw-version.mjs`.
  - Odtworzenie: otwórz `/`, poczekaj na service worker, odłącz sieć, otwórz `/saved/`. Wynik: wieczne „Loading…”.
- [ ] **A10. No-Crop Resizer nie działa po „Wstecz”.**
  - Pliki: `src/scripts/wallpaper-resizer.ts:1877-1890`.
  - Odtworzenie: wgraj zdjęcie, przejdź dalej, „Wstecz”. Wynik: czarny podgląd. Naprawa: nie sprzątać przy `event.persisted`.
- [ ] **A11. Resizer odrzuca poprawne JPG z ponad 256 KB metadanych.** Razem z A10.
  - Pliki: `src/scripts/wallpaper-resizer.ts:1035,1113`, `src/lib/wallpaper-resizer-math.ts:746`.
  - Odtworzenie: JPG 4000×3000 z pięcioma blokami APP13 po 65 KB. Wynik: „We couldn't read this photo”.
- [ ] **A12. Link do układu monitorów pokazuje odbiorcy inne ustawienia.**
  - Pliki: `src/lib/tools-math.ts:1089-1095`.
  - Odtworzenie: preset `dual-1440p-1080p`, ramka 0, PPI wyłączone, skopiuj link. Wynik: odbiorca ma ramkę 44 i włączone PPI.
- [ ] **A13. Przeciągany monitor w „Arrange Screens” ucieka od kursora.**
  - Pliki: `src/scripts/dual-splitter.ts:913`.
  - Odtworzenie: przeciągnij prawy monitor o 240 px i porusz kursorem 40 razy o 0,5 px. Wynik: pozycja rośnie z 1141 do 2088.
- [ ] **A14a. Kalendarz ucina ostatni tydzień na iPadzie.**
  - Pliki: `src/components/CalendarMakerApp.astro:306-307`.
  - Odtworzenie: 768×1024, DPR 2, `/calendar/#m=2027-05&ws=1`, pobierz. Brakuje „31”.
- [ ] **A14b. Vision Board zapisuje kolorowe pola zamiast zdjęć i zgłasza sukces.**
  - Pliki: `src/scripts/vision-board.ts:277,620`.
  - Odtworzenie: zablokuj duże obrazy po wczytaniu miniatur i pobierz. Naprawa: przerwać z komunikatem.
- [ ] **A15a. Kreator rozłącza litery arabskie i złożone emoji.** Po N-03.
  - Pliki: `src/scripts/maker-renderer.ts:219`.
  - Odtworzenie: `/create/#bg=black&s=1920x1080&f=caps&t=صباح الخير`. Naprawa: rysować tekst w całości z `ctx.letterSpacing`.
- [ ] **A15b. Tekst na trzech monitorach przechodzi przez łączenie ekranów.** Po N-03.
  - Pliki: `src/scripts/maker-renderer.ts:306`, `src/lib/studio.mjs:19,24`.
  - Odtworzenie: kreator, 5760×1080, domyślny tekst. Wynik: x=668–2214, a łączenie jest na 1920.
- [ ] **N-03. Kreator ucina duży tekst, który ma 7 lub mniej linii.** Priorytet potwierdzony w kontroli PR #18.
  - Pliki: `src/scripts/maker-renderer.ts`.
  - Odtworzenie: `/create/`, 1920×1080, czarne tło, cytat 160 znaków, autor „Seneca”, kliknij XL, pobierz. Wynik: góra tekstu jest ucięta. Tak samo 7 linii przy rozmiarze 160%.
  - Zakres, zmierzony na 1920×1080 i 2560×1440 (Serif i Italic): 7 linii z autorem od 136%, 7 linii bez autora przy 160%, 6 linii z autorem od 148%. Na 1290×2796 siedem linii przy 160% się mieści. Inne rozmiary nie są zmierzone do końca.
  - Naprawa: limit wysokości z PR #18 stosować też przy 7 lub mniej liniach, ale tylko gdy tekst się nie mieści. Przy rozmiarze M wynik ma zostać bez zmian.

### P2: telefon i szybkość

- [ ] **C-02. Kreator cytatów przeskakuje podczas ładowania.**
  - Pliki: `src/scripts/studio-ui.mjs:26-32`, `src/pages/motivation/create.astro:55-60`, `lighthouserc.mobile.json`, `lighthouserc.desktop.json`.
  - Odtworzenie: zmierz CLS na `/motivation/create/`. Wynik: 0,183 na komputerze, 0,200 na wolnym telefonie, próg 0,1.
  - Naprawa: klasa i miejsce na przyciski już w HTML, adres dodać do pomiarów Lighthouse.
- [ ] **C-03. Desk RGB Matcher przeskakuje przy 412 px.**
  - Pliki: `src/pages/tools/desk-rgb-theme-matcher.astro:201,621-629`.
  - Odtworzenie: 412 px, wolne łącze i procesor. Wynik: CLS 0,163. Naprawa: miejsce na etykietę także na telefonie.

### P2: liczby i treść

- [ ] **N-01. Dwa narzędzia rysują zegar iPhone'a w innych miejscach.** Czeka na właściciela (wzór).
  - Pliki: `src/pages/tools/depth-effect-crop-checker.astro:303-305`, `src/scripts/lock-screen-preview.ts:227-230`, a po zmianie pasa także treści i test z PR #14.
  - Odtworzenie: porównaj `/tools/depth-effect-crop-checker/` i `/tools/lock-screen-preview/`. Zielony pas zaczyna się na 21% wysokości, tuż pod cyframi, a w podglądzie ekranu blokady cyfry kończą się dopiero na 25,8%.
  - Naprawa: jedna pozycja zegara w obu narzędziach, potwierdzona na prawdziwym iPhonie.
- [ ] **B-06. Rada mniejsza niż ekran użytkownika.**
  - Pliki: `src/lib/monitor-ppi-math.ts`, `src/lib/seo-hubs.ts:310,1818`, `src/content/tool-copy/tools-monitor-resolution-finder.md:83`.
  - Odtworzenie: w wyszukiwarce monitora 7680×2160 daje radę 5120×1440, a 5120×2160 radę 3840×1600. Tekst o MacBooku Pro 16 obiecuje brak powiększania, a jest 3%.
  - Uwaga: sam wzór PPI jest dobry. Jeśli naprawa zmieniłaby wzór, a nie dobór pliku, potrzebna jest zgoda.
- [ ] **B-07. Druk 4K: tekst obiecuje więcej niż kalkulator.**
  - Pliki: `src/pages/tools/print-dpi-checker.astro:286`, `src/content/tool-copy/tools-print-dpi-checker.md:9,51-79`.
  - Dowód: tekst mówi 300 DPI do A4, kalkulator w domyślnym trybie pokazuje 261. A2 ma 131 zamiast 150. Zmienić tekst, nie wzór.
- [ ] **B-08. Ramka monitora przy MacBooku.**
  - Pliki (poradniki): `macos-dual-monitor-span-wallpaper-fix.md:124`, `dual-monitor.md:20,177`, `match-dual-vertical-horizontal-monitor-wallpapers.md:27,131`, `5120x1440-super-ultrawide-setup-scaling-guide.md:123`.
  - Dowód: poradnik daje 90 px, a według narzędzia ma być 140 (MacBook Pro 14) lub 124 (Air 13,6"). „Bezel calculator” jest w Multi-Monitor Cropper, nie w splitterze.
- [ ] **B-09. Błędne procenty i wymiary w poradnikach.** Po B-08, wspólne pliki.
  - Pliki (poradniki): `dual-vs-triple-monitor-wallpaper-setup-guide.md:21,129`, `5120x1440-super-ultrawide-setup-scaling-guide.md:21,103`, `best-wallpaper-resolution-27-inch-1440p-vs-4k-monitors.md:103`, `match-dual-vertical-horizontal-monitor-wallpapers.md:63-64`, `triple-monitor-48x9-resolutions.md:95`.
  - Dowód: „by 200%” ma być o 100%, „by 150%” o 50%, „133%” o 33%, „12.5%” 11,1%, „11.6 inches” około 5,1. 240 Hz przez HDMI 2.0 jest niemożliwe.
- [ ] **B-10 + D-02. Obietnice plików i rozmiarów „native”, których nie ma.**
  - Pliki: `src/pages/devices/iphone-pro-max.astro:48,64`, `src/pages/android.astro:40,52`, `src/pages/ultrawide.astro:16`, `src/pages/llms.txt.ts:72`, `src/lib/seo-hubs.ts:1009,1192,1363,1503,1883,1898,1926,2012,2029`, poradnik `vertical-portrait-monitor-wallpapers.md:3,14`.
  - Dowód: gotowych plików 1320×2868, 1440×3200 i 2160×3840 jest 0, 1440×3120 mają 83 z 324 pionowych tapet, a panorama 48:9 jest jedna.
  - iPad (`seo-hubs.ts:1926`): tekst obiecuje ostrość w obu kierunkach, a pionowo plik 4K jest powiększany 1,27× na ekranie 13". Pixel (`:1883`): 1440×3120 to rozmiar pliku, a ekrany mają 1280×2856 i 1344×2992.
  - Naprawa: „cropped to … in your browser” i liczby z danych.
- [ ] **D-01. Opisy obiecują więcej tapet 4K, niż jest.** Razem z B-10 + D-02.
  - Pliki: `src/pages/ipad.astro:40`, `src/pages/mac.astro:42,54`, `src/lib/seo-hubs.ts:1803,1842,1924`, `test/ps10-hubs.test.mjs:297`.
  - Odtworzenie: opis `/ipad/` mówi o 756 tapetach 4K, a `/4k/` ma 322. Test zawiera stary tekst, więc zmienić go razem z opisem.
- [ ] **B-11. Kalendarz i narzędzia roku: zła treść i limit rozmiaru.** Po A14a.
  - Pliki: `src/data/calendar-2027-months.json:56,145,180,272`, `src/components/CalendarMakerApp.astro`, `src/pages/motivation/year-progress.astro:120`, `src/pages/motivation/2027-goals.astro:153`, `src/lib/tool-list.ts:52`, `src/lib/tool-dock.ts:162`, `src/pages/llms.txt.ts:90`.
  - Odtworzenie: „This screen” na 5120×1440 zapisuje 3840×1080. Maj 2027 ma 6 wierszy, tekst mówi 5. Tekst obiecuje „2026 or 2027”, a jest tylko 2027.
  - JSON (linie 56, 180, 272) obiecuje miesiąc po lewej, a program na komputerze rysuje go po prawej. Strony `2027-goals` i `year-progress` piszą „On the left, away from the icons”, a Windows ma ikony właśnie po lewej.
- [ ] **B-12 + D-04. Dwa znaczenia „True Black” i kolekcje „Pure Black” bez czystej czerni.**
  - Pliki: `src/pages/amoled.astro:81`, `src/pages/wallpaper/[slug].astro`, `src/lib/collections.ts`, dane z `src/data/amoled-scores.json`.
  - Dowód: `amoled-silver-rim-ocean-swell-phone` ma 59% na stronie, a 0% czystej czerni. W `pure-black-amoled-essentials` 18 z 89 tapet ma poniżej 10%, a 18 nie ma pomiaru. W `dual-monitor-oled-dark` („pure #000000”) z 16 tapet 3 mają poniżej 10%, a 5 nie ma pomiaru.
  - Naprawa: pokazać „dark” i „pure #000000” osobno, a obie kolekcje wybierać po pomiarze. `pure-black-amoled-essentials` zmaleje do około 50 tapet. Adresy zostają.
- [ ] **B-13 + D-07. Twierdzenia bez źródła.**
  - Pliki: `src/pages/motivation/2027-goals.astro:147`, `src/lib/collections.ts` (`calm-nature-for-focus` oraz linia 1482), poradniki `best-minimalist-wallpaper-color-palettes-eye-strain-focus.md:3,15,23,25,133,135` i `calibrate-oled-wallpapers-true-black-zero-burn-in.md:23`.
  - Dowód: „scientifically calm”, „Studies on visual rest…” i „removes that risk” nie mają źródła. „Photography” przeczy `/about/`.
  - Naprawa: usunąć lub złagodzić. Nie dopisywać wymyślonych źródeł.
- [ ] **B-14. Błędne lub stare porady techniczne.** Po B-09, wspólne pliki.
  - Pliki (poradniki): `powerpoint-google-slides-background.md:64`, `webp-vs-avif-vs-png-4k-wallpapers.md:91,98,105`, `wallpaper-file-formats.md:16,32`, `iphone-android-lock-screen-depth-effect-framing-guide.md:110`, `match-dual-vertical-horizontal-monitor-wallpapers.md:18,98`.
  - Dowód: „lower its transparency” zasłoni zdjęcie, AVIF działa [od Androida 12](https://developer.android.com/media/platform/supported-formats), nie 14, a cropper nie dopasowuje PPI.
  - Dwa poradniki przeczą sobie w sprawie WebP w Windows (`webp-vs-avif…:91,98` i `wallpaper-file-formats.md:16,32`). W `framing-guide.md:110` szeroki obraz na telefonie traci boki, więc szczyt nie przesuwa się w górę.
- [ ] **B-15. Opis narzędzia inny niż działanie.** Po C-03.
  - Pliki: `src/pages/tools/desk-rgb-theme-matcher.astro:53`, `src/content/tool-copy/tools-multi-monitor-cropper.md:13`.
  - Dowód: „every portrait wallpaper is scored”, a kod bierze 90. Cropper nie ma układu iPhone + 2560×1440.
- [ ] **D-03. Kolekcja nordycka pokazuje Saharę i rafę koralową.**
  - Pliki: `src/lib/collections.ts` (`nordic-nature`, `nordic-minimalist-calm`).
  - Odtworzenie: otwórz `/collections/nordic-nature/`. Tylko 96 z 377 tapet ma północny temat.
  - Naprawa: zawęzić reguły, adresy zostają.
- [ ] **D-05. Dziewięć stron telefonu ma te same pierwsze 24 tapety.** Wpływ na Google to przypuszczenie. Po D-06 i B-10.
  - Pliki: `src/pages/phone/`, `src/pages/iphone.astro`, `src/pages/android.astro`, `src/pages/resolution/`, `src/pages/4k/`, `src/pages/devices/`, `src/pages/ultrawide.astro`, `src/pages/category/`, `src/lib/ps10-desktop-peers.ts`.
  - Odtworzenie: porównaj początek `/phone/`, `/iphone/`, `/android/` i `/resolution/` 1170x2532, 1179x2556, 1290x2796, 1320x2868, 1440x3120, 1440x3200.
  - Mniejsze grupy z tym samym problemem: `/4k/` = 1920x1080 = 1366x768; `/devices/ultrawide-34-inch/` = 2560x1080 = 3440x1440; `/ultrawide/` = kolekcja `dual-monitor-panoramas`; `/category/sports/` = kolekcja `moody-sports-photography-4k`.
  - Naprawa: inna, uzasadniona kolejność na stronach, bez zmiany adresów i bez ruszania `src/lib/collections.ts` (wspólny z D-03). Test: w parze stron najwyżej połowa wspólnych tapet w pierwszych 24.
- [ ] **D-06. Instrukcja opisuje przycisk, którego nie ma.**
  - Pliki: `src/pages/phone/index.astro:24`, `src/pages/desktop.astro:44`.
  - Dowód: tekst mówi „Crop to fit”, a na stronie tapety jest „More sizes” i „Fit my screen exactly”.

### P3: kod i narzędzia

- [ ] **P-04. Zależności.** `package.json`, `package-lock.json`, `.github/workflows/`. PR #8 i #9 są już skierowane do `rozwoj`: sprawdzić i scalić. PR #2 (TypeScript 7), też do `rozwoj`, ma nieudane testy, nie brać. Po A4.
- [ ] **P-03 + A20. `npm audit`: 5 podatności (2 wysokie).** `package-lock.json`. Łańcuch `astro` → `svgo` → `css-select` → `domutils`, PR #8 ich nie usuwa. Audyt A ocenił ryzyko dla odwiedzających jako niskie, więc zeszło z P2. Czekać na Astro, nie używać `--force`.
- [ ] **A16.** Kreator motywacyjny zostaje na „Preparing…”, gdy zmienisz tekst w trakcie eksportu (odtworzone z opóźnieniem 600 ms). `src/scripts/maker.ts:1263,1312,1508`.
- [ ] **A17.** Podgląd ekranu blokady podmienia wgrane zdjęcie, gdy katalog wczyta się 2,5 s później. `src/scripts/lock-screen-preview.ts:781-799`.
- [ ] **A18.** `/api/hit` przyjmuje dowolny `variant`, a każdy nowy tworzy wiersz w bazie. Naprawa: lista dozwolonych. `worker/index.js`. Po A4.
- [ ] **A19.** Odpowiedź 404 dla `/_astro/*` ma pamięć podręczną na rok (`curl -I /_astro/missing.js` w lokalnym Wranglerze). `public/_headers`.
- [ ] **A21.** Ręczny IndexNow pomija `/tools/wallpaper-resizer/`. `.github/workflows/indexnow.yml` (`coreToolUrls`).
- [ ] **A22.** `/saved/` nie odświeża się po „Wstecz” ani po zmianie w drugiej karcie. `src/scripts/saved.ts`.
- [ ] **N-02.** `/saved/`: po użyciu przycisku na karcie lista rysuje się od nowa i fokus klawiatury wraca na początek strony. Przywrócić go na tę samą lub następną kartę. `src/scripts/saved.ts`.
- [ ] **N-05.** Dodanie 101. tapety do folderu po cichu usuwa z niego najstarszą, a strona pisze „Added”. Sama tapeta zostaje na liście zapisanych. Naprawa: komunikat o pełnym folderze zamiast usuwania. `src/scripts/saved.ts`, limit w `src/lib/saved-utils.ts` (`MAX_FOLDER_ITEMS`).
- [ ] **A23.** Link do zapisanych z `%2C` zamiast przecinków nie działa. `src/scripts/saved.ts:109`.
- [ ] **A24.** `/discover/?from=…` na stałe zmienia profil gustu. `src/scripts/discover.ts:1479-1480`.
- [ ] **A25.** Galeria wraca do starego miejsca, choć użytkownik przewinął na górę. `src/scripts/grid.ts:912-916`.
- [ ] **A26.** „Next” w szybkim podglądzie zapętla się, gdy tapeta jest na stronie dwa razy. `src/scripts/site-chrome.ts:705-714`.
- [ ] **A27.** Kalendarz: po „Wstecz” ginie wgrane zdjęcie, a komunikat błędu nie znika. `src/components/CalendarMakerApp.astro:383-384,521-524`.
- [ ] **A28.** Kreator: link gubi przyciemnienie 25% bez tekstu, link wklejony na otwartej stronie nic nie robi, a pusta szerokość daje 480. `src/scripts/maker.ts:1583`.
- [ ] **A29.** Resizer: zły link `#bg=` zostawia „Loading wallpaper…”, a WebP z obrotem EXIF jest rozciągany. `src/scripts/wallpaper-resizer.ts:1003-1009`, `src/lib/wallpaper-resizer-math.ts:832`.
- [ ] **A30.** Sprawdzanie druku po cichu ocenia miniaturę 640×360, gdy duży obraz się nie wczyta. `src/scripts/print-dpi-checker.ts:484`.
- [ ] **A31.** Cztery drobiazgi: „Copied!” zostaje po dwóch kliknięciach (`src/scripts/screen-resolution.ts:66`), suwak na 0 pokazuje 50% (`src/scripts/monitor-resolution-finder.ts:540`), cropper dodaje ukrytą ramkę (`src/scripts/custom-cropper.ts:970,987`), Vision Board liczy 8 zdjęć na 6 polach (`src/scripts/vision-board.ts:417,434`).

### P3: telefon i dostępność

- [ ] **N-06.** „Colors & Dim” na komputerze: przy oknie 1024–1080 px wartość „Dim” nachodzi na napis „Frost blur” (do 29 px), a przy 901 px wartość rozmycia wystaje 6 px za panel. Naprawa: przenieść `min-width:auto` do głównej reguły `.wp-slider-field`. `src/styles/wallpaper.css`.
- [ ] **N-07.** Suwak „Dim” przy oknie 1440 px skraca się z 277 do 137 px podczas pierwszego przeciągania, bo pojawiają się przyciski pobierania i resetu, więc wartość ucieka spod kursora. Naprawa: osobny wiersz dla przycisków. `src/styles/wallpaper.css`, `src/components/wallpaper/DownloadPanel.astro`. Razem z N-06.
- [ ] **C-04.** Year Progress przeskakuje na komputerze 1440 px: CLS 0,092. Zarezerwować wysokość podglądu. `src/pages/motivation/year-progress.astro:107`.
- [ ] **C-05.** Kreator cytatów, 390 px: napisy „Download PNG” i „Preview” nie są na środku przycisków. `src/pages/motivation/create.astro` i jego style.
- [ ] **C-06.** Linki w zdaniu na dole `/tag/` mają kontrast z tekstem 1,87:1 i brak podkreślenia, potrzeba 3:1. `src/pages/tag/index.astro:82`.
- [ ] **C-07.** Procent na próbce koloru `#9F5839` ma kontrast 4,43:1, potrzeba 4,5:1. `src/pages/tools/desk-rgb-theme-matcher.astro:751`.
- [ ] **C-08.** Za małe cele dotyku, minimum 24 px: suwak `#dep-zoom` (16 px, `src/pages/tools/depth-effect-crop-checker.astro`) i pole `#vb-safe-zone` (13 px, `src/pages/tools/vision-board-2027.astro`).
- [ ] **C-09.** Nazwa dla czytnika ekranu różni się od widocznego napisu (zgłasza axe): karty „More like this” (`src/components/wallpaper/SimilarStrip.astro`), `#dr-oled-led-pill` (`src/pages/tools/desk-rgb-theme-matcher.astro`), miniatury w splitterach, `/packs/`, Monitor PPI Finder, Color Palette.
- [ ] **C-10.** `/create/` przy tekście 200% i 390 px wystaje o 166 px, a „Download wallpaper” jest ucięty. `src/components/Maker.astro:679-680`.

### P3: liczby, SEO i treść

- [ ] **N-08.** Screen Size Finder: telefony z Androidem, których nie zna z rozmiaru, np. 1220×2712, nadal dostają link do tapet iPhone'a. Priorytet wstępny, ustala go kontrola PR #24. `src/lib/tools-math.ts` (`screenAdvice`). Po N-04.
- [ ] **N-09.** Screen Size Finder: iPad Pro 13 (2064×2752) dostaje radę z obrazami 2048×2732, czyli o 16–20 px za małymi, a poziomy 2752×2064 jest zaokrąglany do 2732×2048. `src/lib/tools-math.ts`. Po N-04.
- [ ] **B-16.** Ten sam MacBook 14 ma trzy proporcje: 1.54:1, 16:10 i 3:2. Zrobić jedną funkcję. `src/lib/monitor-ppi-math.ts`, `src/lib/tools-math.ts`, `src/lib/print-dpi-math.ts`.
- [ ] **B-17.** Year Progress 31 grudnia pokazuje „100% gone · 1 days left”, ma być 99% i „1 day left”. `src/pages/motivation/year-progress.astro`.
- [ ] **B-18.** Druk: 600×300 cm liczy się jako 508×300 bez informacji o limicie. `src/lib/print-dpi-math.ts`, `src/scripts/print-dpi-checker.ts`.
- [ ] **B-19.** Progi AMOLED w poradnikach (≥55%, RGB ≤10) różnią się od narzędzia (≥45%, RGB ≤16). Poradniki AMOLED, wyszukać po progach. Po B-12 + D-04.
- [ ] **B-20.** „~78 MP / 8K+” w opisie druku, a 8K to 33,2 MP. `src/content/tool-copy/tools-print-dpi-checker.md:11`. Razem z B-07.
- [ ] **B-21.** Cztery różne zakresy ramki w jednym poradniku. `sim-racing-triple-monitor-wallpaper-setup.md`.
- [ ] **B-22.** „500+ PPI”, a Galaxy S25/S26 Ultra ma 498. `samsung-galaxy-ultra-lock-screen-wallpaper.md:71`.
- [ ] **B-23.** Zakres iPhone'ów pomija 16e i 17e (1170×2532). `screen-resolutions.md:12`.
- [ ] **B-24.** 15–30 mm to przy 109 PPI 64–129 px, tekst podaje 40–90. `src/lib/splitter-pages.ts:285`.
- [ ] **D-08.** Stare nazwy w tytułach: iPad M4 bez M5, macOS Sonoma i Sequoia, brak iPhone 18 Pro Max. `src/lib/seo-hubs.ts:1917-1943`, `src/lib/seo-mesh.ts:207`, `src/pages/devices/iphone-pro-max.astro`, poradniki `macos.md:2` i `macos-dual-monitor-span-wallpaper-fix.md:2,4,9`. Po B-08 i B-10.
- [ ] **D-09.** Kolekcje `aerial-landscapes` i `macro-textures` mają po 2 zdania i niejasne nagłówki. `src/lib/collections.ts`. Po D-03.
- [ ] **D-10.** 11 poradników ma tylko 3 strony linkujące, m.in. `ipad`, `google-pixel-wallpaper`, `xiaomi-hyperos-wallpaper`. Dodać po 1–2 naturalne linki. `src/lib/seo-hubs.ts` i pasujące strony urządzeń.
- [ ] **D-11.** Opis `/about/` podaje 794 tapety, reszta strony 756. Różnica to 38 motywacyjnych, wyjaśnić ją. `src/pages/about.astro`.
- [ ] **D-12.** Bez zmian w kodzie, tylko zasada: Google [wyłączył dodatki FAQ](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957), więc nie dopisywać nowych FAQ tylko dla Google. Obecne zostają.

### Do sprawdzenia, jeszcze nie błędy

- **Kod:** Safari i częste `history.replaceState` w galerii (`src/scripts/grid.ts`), service worker pokazujący błąd 5xx mimo dobrej kopii, dwa wgrania naraz w Vision Board, projekty z kreatora, których nie da się przywrócić z kopii (strona od PR #22 o tym mówi), ucięty JPG przyjmowany bez ostrzeżenia.
- **Telefon:** przybliżanie strony na iPhonie przy polach poniżej 16 px, fokus zasłonięty przez paski, blokowanie procesora 180–330 ms. Potrzebny prawdziwy iPhone i osobne pomiary.
- **Liczby:** jasność SDR w `oled-burn-in.md:30`, jakość JPEG 85% w Windows, zdanie o 1000 nitów w `4k-wallpaper-compression-avoiding-gradient-banding-hdr.md:18`, kolor Tokyo Night Storm, ramki w `sim-racing-triple-monitor-wallpaper-setup.md:17`, ekrany Galaxy Z Fold8 i iPad mini 8,5".
- **SEO:** sześć grup podobnych poradników i stron (głębia iPhone, trzy monitory, paski na gradientach, skalowanie, 5120×1440, AMOLED) oraz mało tekstu na `/discover/`. Nie łączyć bez danych z Search Console.

## Proponowana kolejność

Zadania w jednej fali mają różne pliki, więc można je robić równolegle, po 2–3 naraz. Znak „+” oznacza jedną wspólną pracę. Następną falę zaczynaj po scaleniu poprzedniej.

| Fala | Zadania |
|---|---|
| 0, w toku | N-04 (kontrola); A4 |
| 1 | N-03; A10 + A11; A7; C-02; D-06 |
| 2 | A12 po N-04; B-06; B-07 + B-20; B-08; A13 |
| 3 | B-10 + D-02 + D-01; A14a; B-09; C-03; A15a |
| 4 | B-11; B-12 + D-04; B-14; A8; A15b |
| 5 | B-13 + D-07; B-15; A9; A14b |
| 6 | D-03; D-05; P-02 |
| 7 | P3, po jednym zadaniu z każdej grupy plików |

N-01 wchodzi do najbliższej fali po zgodzie właściciela i sprawdzeniu na iPhonie.

Grupy, których nie wolno robić naraz:

| Wspólny plik | Zadania |
|---|---|
| `src/scripts/maker-renderer.ts` | N-03, A15a, A15b |
| `src/scripts/maker.ts` | A16, A28 |
| `src/scripts/wallpaper-resizer.ts` | A10, A11, A29 |
| `src/scripts/saved.ts` | A8, A22, A23, N-02, N-05 |
| `src/scripts/site-chrome.ts` | A8, A26 |
| `src/scripts/vision-board.ts` | A14b, A31 |
| `src/components/CalendarMakerApp.astro` | A14a, A27, B-11 |
| `src/lib/monitor-ppi-math.ts` | B-06, B-16 |
| `src/lib/tools-math.ts` | N-04, A12, N-08, N-09, B-16 |
| `src/styles/wallpaper.css` | N-06, N-07 |
| `src/lib/seo-hubs.ts` | B-06, B-10 + D-02, D-01, D-08, D-10 |
| `src/lib/collections.ts` | B-12 + D-04, B-13 + D-07, D-03, D-09 |
| `src/pages/llms.txt.ts` | N-01, B-10 + D-02, B-11 |
| `src/pages/tools/desk-rgb-theme-matcher.astro` | C-03, B-15, C-07, C-09 |
| `src/pages/tools/depth-effect-crop-checker.astro` | N-01, C-08 |
| `src/scripts/lock-screen-preview.ts` | N-01, A17 |
| `src/pages/motivation/year-progress.astro` | B-11, B-17, C-04 |
| `src/pages/motivation/2027-goals.astro` | B-11, B-13 + D-07 |
| `src/scripts/print-dpi-checker.ts` | A30, B-18 |
| `worker/index.js`, `package.json` | A4, A18, P-03 + A20, P-04 |

## Czeka na właściciela

### Decyzja, która wstrzymuje publikację

Zasada mówi, że `main` można publikować tylko bez otwartych błędów P0–P2, a N-01 ma P2.

- **N-01, pozycja zegara iPhone'a.** Teraz: dwa narzędzia rysują zegar w innych miejscach. Propozycja: jedna pozycja w obu. Potrzebny zrzut ekranu blokady z prawdziwego iPhone'a i zgoda na zmianę wzoru.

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
