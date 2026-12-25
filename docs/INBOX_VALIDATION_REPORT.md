# Raport walidacji kolejki `inbox-tapety/` i tapet wstrzymanych

Data audytu: **2026-12-25** · Branch: `ag-triple-monitor-seo` (baza: `origin/main` `a3a8bfa` po Drip-Feed #18)  
Status publikacji: **TYLKO AUDYT — żadna tapeta z kolejki ani puli wstrzymanej nie została opublikowana.**

---

## 1. Status katalogów kolejki (`inbox-tapety/` oraz `inbox/`)

| Katalog | Stan w publicznym repozytorium | Liczba plików | Wnioski |
| :--- | :--- | :---: | :--- |
| `inbox-tapety/` | **Brak w repozytorium Git** (folder lokalny właściciela poza publicznym repo) | 0 w repo | Prawidłowa praktyka bezpieczeństwa/storage — ciężkie pliki źródłowe nie trafiają do publicznego repozytorium. |
| `inbox/` | Obecny (tylko `.gitkeep`) | 0 obrazów | Brak oczekujących surowych grafik w repozytorium. |
| `src/content/premium/` | **Wstrzymane tapety premium** (`SITE.premiumEnabled: false`, `noindex`) | 18 zestawów | Gotowe metadane i podglądy ze znakiem wodnym; brakuje wyłącznie linków `buyUrl` z Lemon Squeezy. |
| `src/data/retired.json` | **Wycofane / wstrzymane z katalogu** (`noindex`, bez 404) | 393 tapet | Stare rendery proceduralne i słabsze generacje; URL-e zachowane dla ochrony SEO. |

### Jak zwalidować lokalny katalog `inbox-tapety/` bez wgrywania plików do repo

Skrypt QA (`scripts/qa-wallpaper.mjs`) wspiera teraz także formaty Triple Monitor `48:9` (`5760×1080`, `7680×1440`, `11520×2160`). Aby lokalnie przeskanować cały folder `inbox-tapety/` pod kątem ostrości 1:1, proporcji, strefy zegara (telefon), ramek/letterboxu i duplikatów względem katalogu, uruchom:

```bash
npm run qa:wallpaper -- "<sciezka-do-inbox-tapety>" --recursive --check-similar --json
```

Dla grafik czysto czarnych (AMOLED/OLED) dodaj flagę `--amoled`. Skrypt zwraca kod wyjścia `0` dla `PASS`/`WARN` oraz `1`, jeśli dowolny plik uzyska `FAIL`.

---

## 2. Audyt wstrzymanych tapet Premium (`src/content/premium/`, 18 zestawów)

Wszystkie 18 wpisów pozostaje wstrzymanych (`SITE.premiumEnabled: false`, wszystkie strony `/premium/*` mają `noindex`).

### Rozkład serii i parametrów technicznych

| Seria | Liczba | Rozdzielczość desktop | Proporcje | Wersja telefon | Cena | Podglądy (R2/public) | `buyUrl` (Lemon Squeezy) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Light on Water** (2026-12-05) | 6 | `3840×2160` | `16:9` (1.78) | 6/6 (`phonePreview`) | `$4` | 6/6 OK | **0/6 (brak)** |
| **Distant Worlds** (2026-12-07) | 6 | `3840×2160` | `16:9` (1.78) | 6/6 (`phonePreview`) | `$4` | 6/6 OK | **0/6 (brak)** |
| **Obsidian Minimal** (2026-12-12) | 6 | `3840×2160` | `16:9` (1.78) | 6/6 (`phonePreview`) | `$4` | 6/6 OK | **0/6 (brak)** |
| **Łącznie** | **18** | **18× True 4K** | **100% 16:9** | **18/18** | **`$4`** | **18/18 OK** | **0/18 (bloker)** |

### Pełna tabela walidacji metadanych (po poprawkach SEO z zadania #1)

| Slug | Seria | Dł. tytułu (JSON → `<title>`) | Dł. opisu | Rozdzielczość | Status gotowości |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `amber-alpine-lake-ripples` | Light on Water | 25 → 45 znaków | 154 | `3840×2160` + phone | Brak `buyUrl` |
| `cobalt-ocean-swell-sunbeams` | Light on Water | 27 → 47 znaków | 150 | `3840×2160` + phone | Brak `buyUrl` |
| `crimson-lantern-rain-puddle` | Light on Water | 25 → 45 znaków | 155 | `3840×2160` + phone | Brak `buyUrl` |
| `emerald-tidal-pool-refraction` | Light on Water | 29 → 49 znaków | 149 | `3840×2160` + phone | Brak `buyUrl` |
| `glacial-meltwater-blue-ice` | Light on Water | 27 → 47 znaków | 152 | `3840×2160` + phone | Brak `buyUrl` |
| `golden-sea-cave-caustics` | Light on Water | 24 → 44 znaki | 156 | `3840×2160` + phone | Brak `buyUrl` |
| `aurora-ice-canyon-blue-gas-giant` | Distant Worlds | 31 → 51 znaków | 138 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `lava-rivers-red-giant-volcanic-world` | Distant Worlds | 34 → 54 znaki | 147 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `nebula-mirror-lake-glowing-crystals` | Distant Worlds | 40 → 60 znaków | 148 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `ringed-giant-over-icy-moon` | Distant Worlds | 29 → 49 znaków | 147 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `spiral-galaxy-alien-desert-spires` | Distant Worlds | 38 → 58 znaków | 148 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `twin-suns-alien-ocean-ice-islands` | Distant Worlds | 29 → 49 znaków | 155 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `brushed-obsidian-titanium-waves` | Obsidian Minimal | 31 → 51 znaków | 154 | `3840×2160` + phone | Brak `buyUrl` |
| `graphite-monolith-mist-slice` | Obsidian Minimal | 34 → 54 znaki | 153 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `matte-black-ceramic-fluted-vessel` | Obsidian Minimal | 33 → 53 znaki | 151 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `obsidian-ripple-gold-reflection` | Obsidian Minimal | 33 → 53 znaki | 150 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `smoked-glass-monolith-amber-beam` | Obsidian Minimal | 34 → 54 znaki | 152 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |
| `volcanic-black-sand-silver-ridge` | Obsidian Minimal | 32 → 52 znaki | 150 *(popr.)* | `3840×2160` + phone | Brak `buyUrl` |

**Kluczowe obserwacje Premium:**
1. W ramach zadania #1 skrócono 11 przekroczonych opisów (`169–189` znaków → `138–155` znaków), więc po włączeniu `SITE.premiumEnabled: true` wszystkie 18 stron spełnią rygorystyczne limity SEO (`<title>` 44–60 znaków, `<meta description>` 138–156 znaków, poprawny `Product` JSON-LD).
2. **Brak wariantów ultrawide (`21:9`/`32:9`) i Triple Monitor (`48:9`)** w obecnych 18 produktach premium — to największa luka przychodowa (patrz `AG_STRATEGY_SUMMARY.md`).

---

## 3. Audyt tapet wycofanych (`src/data/retired.json`, 393 tapety) oraz katalogu aktywnego (794 tapety)

### Rozkład proporcji i rozdzielczości

| Proporcje | Aktywne (794: 756 browse + 38 motivation) | Wycofane / `noindex` (393) | Główne rozdzielczości aktywne |
| :--- | :---: | :---: | :--- |
| **Desktop `16:9`** | **337** | 191 | `3840×2160` (310), `3870×2160` (27) |
| **Telefon (pionowe)** | **324** | 156 | `1561×2796` (154), `1440×3120` (106), `1573×2796` (30), `1440×2560` (23), `1295×2796` (11) |
| **Dual Monitor `32:9`** | **83** | 24 | `5120×1440` (83) |
| **Ultrawide `21:9`** | **49** | 22 | `3840×1600` (49) |
| **Triple Monitor `48:9`** | **1** | 0 | `5760×1080` (1), `7680×1440` (**0**), `11520×2160` (**0**) |

### Audyt jakości metadanych (`check-content.mjs`)

| Kontrola | Aktywne (794) | Wycofane (393) | Komentarz |
| :--- | :---: | :---: | :--- |
| Brak pola `story` | **0** | **0** | 100% pokrycia opisów redakcyjnych. |
| Tytuł `< 30` lub `> 60` znaków | **0** | 1 (`28` zn.) | `koi-pond-lotus-lily-pads-rippled-water-phone` (`noindex`, bez wpływu na SEO). |
| Opis `< 120` lub `> 160` znaków | **0** | **0** | Po naprawie 2 opisów w zadaniu #1 — **0 błędów w całym katalogu 1 187 tapet**. |
| Brak tagów lub `< 5` tagów | **0** | **0** | Wszystkie tapety mają min. 5 tagów. |
| Nadmiarowe tagi (`9–12` tagów) | **0** | 46 | Wyłącznie na wycofanych stronach `noindex` (ostrzeżenia bez wpływu na indeks). |
| Zbliżone opisy par phone/desktop (`> 85%`) | **0** | 6 par | Wyłącznie wycofane starsze serie (`emerald-void`, `midnight-cobalt`, `obsidian-violet`, `solar-amber`). |
| Niska rozdzielczość (`< 3840px` desktop / `< 2160px` phone) | **0** | **0** | Brak plików zaniżonej rozdzielczości. |
| Paleta `< 3` kolorów | 1 | 0 | `amoled-cratered-lunar-limb-earthshine-void-dual-32x9` ma `['#080808', '#000000']` — celowe (czysty AMOLED). |

### Rozkład kategorii aktywnych i wąskie gardła pod rozdzielczości

- **Kategorie aktywne (browse 756):** `nature` (325), `minimal` (94), `architecture` (92), `dark` (86), `space` (55), `abstract` (41), `cars` (37), `sports` (26).
- **Wąskie gardła `32:9` (83):** `sports` (2), `minimal` (2), `space` (6), `cars` (9).
- **Wąskie gardła `21:9` (49):** `abstract` (1), `dark` (1), `space` (3), `sports` (4), `minimal` (4).
- **Progi podstron `/resolution/*` dla `48:9` (`minMatches: 4`):**
  - `/resolution/5760x1080/` — ma `1/4` (wstrzymana przed thin-contentem; **brakuje 3 tapet** ≥ `5760×1080` w 48:9).
  - `/resolution/7680x1440/` — ma `0/4` (**brakuje 4 tapet** ≥ `7680×1440` w 48:9).
  - `/resolution/11520x2160/` — ma `0/4` (**brakuje 4 tapet** ≥ `11520×2160` w 48:9).
  - *Uwaga techniczna:* każda pojedyncza tapeta `7680×1440` (`48:9`) automatycznie generuje downloady zarówno `7680×1440`, jak i `5760×1080` — więc **4 tapety `7680×1440` odblokują naraz obie podstrony** `/resolution/7680x1440/` i `/resolution/5760x1080/`!
- **Kolejka wycofywania (`docs/RETIRE_QUEUE.md`):** główna kolejka wynosi `0`. Aktywne pozostaje 12 pozycji z „Section B” chroniących kolory `pink`/`purple`, kolekcję `cyberpunk-neon-nights` oraz wybrane pary `/matching/` — do podmiany w kolejnych paczkach.

---

## 4. Rekomendowana kolejność publikacji (Drip-Feed #19–#21 + Premium)

Poniższa kolejność maksymalizuje efekty SEO nowych podstron `48:9` bez tworzenia thin-contentu i domyka największe luki tematyczne:

### Faza 1 — Drip-Feed #19 (Priorytet: odblokowanie podstron `48:9`, 8 tapet)
1. **4× Triple Monitor `7680×1440` (`48:9`)** — natychmiastowe odblokowanie `/resolution/5760x1080/` (5 tapet) i `/resolution/7680x1440/` (4 tapety) oraz wypełnienie natywnego filtra `48:9 Triple` w Splitterze i `/devices/triple-monitor/`:
   - `cars` / sim-racing (np. nocny zakręt górski lub kokpit/tor w deszczu pod nowy poradnik `sim-racing-triple-monitor-wallpaper-setup.md`),
   - `space` / `dark` AMOLED (mgławica lub horyzont gazowego olbrzyma),
   - `architecture` (nocna panorama metropolii z odbiciem w wodzie),
   - `nature` (mglisty łańcuch alpejski lub fiord z długą linią horyzontu).
2. **2× Ultrawide `21:9` (`3840×1600`)** — uzupełnienie luk: 1× `dark` (AMOLED) + 1× `abstract` (obecnie mają po 1 tapecie w `21:9`).
3. **2× Telefon (`1440×3120`)** — najlepiej jako pary `/matching/` do powyższych scen lub z naciskiem na kolory `pink`/`purple` (z myślą o podmianie Section B).

### Faza 2 — Drip-Feed #20 (Priorytet: `11520×2160` + słabsze kategorie, 8 tapet)
1. **2× Triple Monitor `11520×2160` lub `7680×1440` (`48:9`)** — budowa puli w kierunku `/resolution/11520x2160/` (kategorie `minimal` i `sports`/`motorsport`).
2. **2× Dual Monitor `32:9` (`5120×1440`)** — kategorie `sports` i `minimal` (obecnie po 2 tapety w `32:9`).
3. **2× True 4K `16:9` (`3840×2160`)** — kategorie `sports` i `cars` (dwie najmniejsze kategorie całego katalogu: 26 i 37 pozycji).
4. **2× Telefon (`1440×3120`)** — `dark`/AMOLED + `minimal` z czystą strefą górną pod zegar (`clockZone` PASS).

### Faza 3 — Publikacja wstrzymanej puli Premium + Drip-Feed #21
1. **Odblokowanie 18 istniejących tapet Premium (`src/content/premium/*.json`)**:
   - Wgrać 18 zestawów (oryginał 4K + telefon) do Lemon Squeezy jako pojedyncze produkty (`$4`) + **3 paczki tematyczne po 6 sztuk** (*Light on Water Pack*, *Distant Worlds Pack*, *Obsidian Minimal Pack* po `$12–$15`).
   - Uzupełnić `buyUrl` w 18 plikach JSON i dopiero wtedy przełączyć `SITE.premiumEnabled: true`.
2. **Drip-Feed #21 (8 tapet)** — dokończenie podmiany 12 pozycji Section B (`pink`/`purple`, `cyberpunk-neon-nights`) oraz kolejne 2 tapety `11520×2160` (`48:9`) odblokowujące `/resolution/11520x2160/`.
