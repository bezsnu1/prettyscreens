# PLAN – PrettyScreens

Żywy plan pracy nad jakością strony. Po przerwie zacznij od tego pliku.
Jednocześnie zmienia go tylko jeden wątek. Repozytorium jest publiczne, więc nie wpisuj tu haseł ani prywatnych danych.

Ostatnia aktualizacja: 2027-01-02, wersja kodu `ca1bab2`.

## Etapy

- [x] 1. Poznanie strony
- [ ] 2. Audyt: A kod i bezpieczeństwo, B obliczenia i źródła, C telefon i dostępność, D SEO i treść
- [ ] 3. Naprawy od P0 w dół
- [ ] 4. Rozwój, gdy nie ma P0 i P1

## Gałęzie i publikacja

- Domyślna gałąź to `rozwoj`. W dniu sprawdzenia `main` i `rozwoj` wskazywały ten sam commit.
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
- Kod reklam pomija testy i localhost (`src/layouts/Base.astro`). Zostaw tę ochronę.

## Zadania

P0: strona nie działa lub szkodzi. P1: poważny błąd. P2: zauważalny problem. P3: drobiazg.
Wyniki audytów A–D dopisujemy tutaj, każdy z dowodem i sposobem odtworzenia.

### P0

Brak znalezionych na etapie 1.

### P1

- [ ] **Testy nie uruchamiają się dla PR do `rozwoj`.** Dowód: `.github/workflows/ci.yml` i `lighthouse.yml` mają `branches: [main]` dla `push` i `pull_request`. Skutek: błąd może wejść do `rozwoj` bez ostrzeżenia. Naprawa: dodać `rozwoj`. Nie dodawać go do `indexnow.yml`.

### P2

- [ ] **Stare instrukcje są sprzeczne z obecnymi zasadami.** Dowód: README opisuje `agent-worker.yml` i „Auto wallpapers”, których nie ma w `.github/workflows/`, a `.agent/rules/project.md` każe wysyłać zmiany do `main`. Naprawa: poprawić te pliki i dodać krótki `CLAUDE.md`, którego brakuje.
- [ ] **`npm audit` zgłasza 5 podatności (2 wysokie, 3 umiarkowane).** Dowód: łańcuch `astro` → `svgo` → `css-select` → `domutils`. PR #8 ich nie usuwa, sprawdzono jego `package-lock.json`. Przypuszczenie: dotyczą głównie budowania, nie odwiedzających. Nie używać `npm audit fix --force`, bo cofa Astro do wersji 5. Ocenia audyt A.

### P3

- [ ] **Zależności.** PR #8 (Astro) i #9 (`setup-node`) mają zielone testy, ale są skierowane do `main`. Przenieść zmiany do `rozwoj` i sprawdzić. PR #2 (TypeScript 7) ma nieudane testy, więc na razie go nie brać.

## Czeka na właściciela

- **PR #7 „AI agent: site improvements”**: od 19 grudnia, 44 pliki, konflikty z `main`. Propozycja: zamknąć bez scalania.
- **Stare gałęzie** `ag-*`, `agent/work`, `claude/charming-bohr-umyi8x`, `polska-wersja`, `wip-sync`: usunąć czy zostawić. `polska-wersja` i `wip-sync` nie mają własnych commitów, pozostałe mają.
- **Inne narzędzia wysyłające zmiany**: 1 stycznia commity „Studio WWW” trafiały do `main`. Jeśli nadal pracują, powinny wysyłać do `rozwoj`, inaczej gałęzie się rozjadą.
- **Dostęp do sieci**: dopisać `prettyscreens.com` i `img.prettyscreens.com` do dozwolonych adresów środowiska. Bez tego nie sprawdzimy strony po publikacji.
- **Stałe zgody wymagane przed zmianą**: domena, reklamy, prywatność, wydatki, `noindex`, usuwanie i zmiana adresów, wygląd strony głównej, nowe tapety.

## Dziennik

- 2027-01-02: etap 1 zakończony, powstał ten plik. Kod bez zmian.
