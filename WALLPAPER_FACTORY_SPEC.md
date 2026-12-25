# PrettyScreens Wallpaper Factory — Specyfikacja Skalowania (1 000+ Tapet)

Kompletny przewodnik architektoniczny i operacyjny dla systemu **Fabryki 1 000+ Tapet** pod `prettyscreens.com`, opartego na **Nano Banana 3** (Gemini Image Generation), w 100% kompatybilnego z istniejącym katalogiem Astro, Cloudflare R2 (`https://img.prettyscreens.com`), kolejką `inbox-tapety/` oraz bramkami jakości [`scripts/qa-wallpaper.mjs`](scripts/qa-wallpaper.mjs) i [`scripts/similar-check.mjs`](scripts/similar-check.mjs).

---

## 1. Audyt bazy wyjściowej i luki katalogu (`prettyscreens.com`)

Przed zaprojektowaniem matrycy różnorodności wykonano pełny audyt `src/content/wallpapers/` oraz `src/data/retired.json`:

| Metryka | Stan bazowy (`wip-sync`) | Wnioski dla Fabryki |
|---|---|---|
| Łącznie plików JSON | 1 179 (393 wycofanych) | **786 aktywnych tapet** w publicznej galerii |
| Desktop 4K `16:9` | 336 (42,7%) | Stabilna baza — wymaga podniesienia kategorii niszowych |
| Telefon `9:16` / `19.5:9` | 322 (41,0%) | Priorytet: czyste AMOLED `#000000` z wolną strefą zegara 25–30% |
| Dual Monitor `32:9` | 80 (10,2%) | Brak tapet w `abstract` (0), `sports` (1), `minimal` (2), `space` (6) |
| Ultrawide `21:9` | 48 (6,1%) | Krytyczny niedobór w `dark` (1), `abstract` (1), `space` (3), `minimal` (4) |
| **Triple Monitor `48:9`** | **0 (0,0%)** | **Największa luka SEO** — huby `/resolution/5760x1080/` i `/resolution/7680x1440/` (`minMatches: 4`) oraz `/tools/triple-monitor-splitter/` już działają i czekają na natywne panoramy! |
| Dominująca kategoria | `nature` = 323 (41,1%) | Wyhamować motywy zimowe (`snowy`: 101, `alpine`: 38, `frozen`: 32, `fjord`: 26) |
| Najbardziej niedoreprezentowane kategorie | `sports` (24), `cars` (37), `abstract` (41), `space` (55) | Najwyższy priorytet generacji w pierwszych falach |
| Niedoreprezentowane rodziny kolorów (`family`) | `pink` (25), `purple` (37), `gray` (72), `green` (74), `red` (79) | Wbudowane w dobór palet w `wallpaper_taxonomy.json` |

### Struktura modułu `scripts/wallpaper-factory/`

- [`build_taxonomy.mjs`](scripts/wallpaper-factory/build_taxonomy.mjs) — deterministyczny generator matrycy różnorodności (odtwarzalny, łatwy do rozbudowy do 5 000+ konceptów przez dopisanie kolejnych obiektów/wariantów).
- [`wallpaper_taxonomy.json`](scripts/wallpaper-factory/wallpaper_taxonomy.json) — **1 050 unikalnych, niepowtarzalnych konceptów** (`14` kategorii makro, `18` stylów oświetlenia, `19` palet kolorystycznych, `345` konceptów AMOLED), rozbitych na dokładnie **5 formatów** (`phone_9_16`: 266, `desktop_16_9`: 238, `ultrawide_21_9`: 196, `dual_32_9`: 196, `triple_48_9`: 154) — **zero tabletów (`4:3`, `3:2`, `1:1`)**. Każda kategoria makro mapuje się 1:1 na jedną z 8 aktywnych wizualnych kategorii strony (`dark`, `architecture`, `minimal`, `abstract`, `space`, `cars`, `sports`, `nature`), aby nie tworzyć cienkich stron kategorii (`< 5` szt.).
- [`qa_check.mjs`](scripts/wallpaper-factory/qa_check.mjs) — automatyczny walidator sprawdzający:
  1. Wymiary i dokładne proporcje 5 formatów (twardy `FAIL` dla tabletów/kwadratów i błędnego aspect ratio).
  2. Brak ramek, pasów letterbox/pillarbox oraz cienkich sztucznych obwódek (`2–8 px`).
  3. Ostrość natywną 100% (`5×5` Laplacian RMS `topLap` + współczynnik mikro-kontrastu `HF = lap1/lap2` wykrywający rozmyty bicubic upscale i woskowy AI slop).
  4. Głębię tonalną i czystość barw (blokada przesyconego neon HDR slopu i clippingu kanałów RGB).
  5. Reguły kompozycji per format:
     - `phone_9_16`: czysta górna strefa **25–30%** pod zegar Lock Screen (`edgeGrad <= 9.0`, `edges <= 22%`).
     - `desktop_16_9` i `ultrawide_21_9`: spokojny lewy pas **25%** pod ikony pulpitu.
     - `dual_32_9`: ochrona środkowego szwu bezel **`x = 46%..54%`** (nie przecina głównego obiektu).
     - `triple_48_9`: ochrona obu szwów bezel **`x = 30.5%..36%`** i **`x = 64%..69.5%`**.
  6. Pomiar prawdziwej czerni AMOLED: jednocześnie **dokładne `#000000` (`RGB === 0`)** oraz próg wygaszenia pikseli OLED (`RGB <= 10`, zgodny z `qa-wallpaper.mjs`).
  7. Deduplikację przez dopisywany strumieniowo [`manifest.jsonl`](scripts/wallpaper-factory/manifest.jsonl) (SHA-256 + `concept_id` + 128-bit H+V dHash z lustrem poziomym + kalibracja dark-AMOLED) oraz opcjonalnie `--check-catalog` przeciwko całemu katalogowi live.
- [`stitch_panorama.mjs`](scripts/wallpaper-factory/stitch_panorama.mjs) — bezszwowy zszywacz panoram (`21:9`, `32:9`, `48:9`) z automatycznym dopasowaniem zakładki (`overlap`), korekcją dryfu ekspozycji wiersz-po-wierszu i płynnym crossfade cosinusowym $C^1$.
- [`upscale_and_package.mjs`](scripts/wallpaper-factory/upscale_and_package.mjs) — **Fala 2:** pipeline upscalingu surowych obrazów z Google Drive / Nano Banana 3 do prawdziwego 4K/5K/8K (integracja `realesrgan-ncnn-vulkan` + progresywny fallback `sharp`/Lanczos3 z adaptacyjnym wyostrzaniem), automatyczne pakowanie WebP + AVIF + responsywnych miniatur (`thumb`, `preview`, `detail-2400`, `hero-900/1200`), kontrola proporcji / zszywanie kafelków `21:9`/`32:9`/`48:9`, ekstrakcja 5 kolorów HEX i ocena AMOLED `#000000` (klasa `S`/`A`/`B`/`C`).
- [`prepare_drip_batch.mjs`](scripts/wallpaper-factory/prepare_drip_batch.mjs) — **Fala 2:** automatyczny importer Drip-Feed wybierający N najlepszych zatwierdzonych tapet z `manifest.jsonl` z mikserem różnorodności (formaty + kategorie + rodziny kolorów), pełną ochroną przed duplikatami (katalog live, `retired.json`, `queued-ledger.jsonl`, dHash) i generacją kompletnych metadanych SEO 1:1 z `prettyscreens` (`title`, `description`, `story`, `alt`, `card_alt`, `page_title`, `figcaption`, `astro-drafts/*.json`).
- [`r2_sync.mjs`](scripts/wallpaper-factory/r2_sync.mjs) + [`CLOUDFLARE_R2_MIGRATION.md`](CLOUDFLARE_R2_MIGRATION.md) — **Fala 2:** bezależnościowy toolkit S3-compatible sync dla Cloudflare R2 (natywny AWS SigV4 w `node:crypto`, darmowe 10 GB, \$0 egress), obsługujący osobne profile `--target live` (`immutable` cache) i `--target vault` (`private, no-store`) wyłącznie przez zmienne `.env`, z automatyczną aktualizacją `src/data/media-manifest.json` i audytem wolnego miejsca.
- [`test/wallpaper-factory.test.mjs`](test/wallpaper-factory.test.mjs) — **Fala 2:** pełny zestaw testów jednostkowych (uruchamiany w `npm test`) weryfikujący taksonomię, QA, upscaler (Real-ESRGAN mock + Sharp fallback + 32:9 stitching), Drip-Feed SEO/dedup oraz lokalny mock serwera S3 dla `r2_sync.mjs`.

---

## 2. Przechowywanie prywatnego zapasu bez obciążania publicznego repo

> **Złota zasada bezpieczeństwa i wydajności:** Repo `bezsnu1/prettyscreens` jest **PUBLICZNE**. Nigdy nie commituj do niego setek masterów, kluczy API (`.env`), ani nieopublikowanego zapasu tapet. W repo żyją wyłącznie kod Astro, pliki `src/content/wallpapers/*.json`, indeks `src/data/media-manifest.json` oraz lekkie skrypty.

### Architektura 3-warstwowa („Private Vault → Local Staging → Public R2 + Astro”)

```text
[Warstwa 1: PRIVATE VAULT]          [Warstwa 2: LOCAL STAGING]            [Warstwa 3: PUBLIC LIVE]
Cloudflare R2 (prywatny bucket)     ../prettyscreens-team/                Public R2 (img.prettyscreens.com)
+ opcjonalnie Google Drive /        ├── do-akceptacji/  (recenzja)        + Public GitHub (bezsnu1/prettyscreens)
  prywatny GitHub Vault             ├── inbox-tapety/   (paczka 8-12)     ├── src/content/wallpapers/<slug>.json
├── 01-raw-generated/               ├── odrzucone/      (blokada dHash)   └── src/data/media-manifest.json
├── 02-masters-4k-8k/               └── r2-thumbs/      (cache miniat.)
├── 03-ready-queue/
├── 04-published-archive/
└── state/manifest.jsonl
```

### Porównanie miejsc na prywatny zapas (1 000–5 000 tapet ≈ 8–40 GB)

| Rozwiązanie | Rola w architekturze | Koszt przy 2 000 tapet (~15 GB) | Plusy i zasady |
|---|---|---|---|
| **Cloudflare R2 (osobny prywatny bucket `prettyscreens-vault-private`)** | **Główny magazyn produkcyjny (Rekomendowany)** | ~\$0,08 / mies. (pierwsze 10 GB darmowe, **\$0 za transfer/egress**) | Kompatybilny z `rclone` i S3 API, zero publicznej domeny, natychmiastowy transfer z/do tego samego konta Cloudflare co `img.prettyscreens.com`. |
| **Google Drive (prywatny folder + `rclone`)** | **Przegląd wizualny z telefonu/tabletu + cold backup** | W cenie planu Google One (100 GB / 2 TB) | Najwygodniejsze szybkie przeglądanie miniaturek z telefonu i oznaczanie faworytów przed wrzutką do kolejki. |
| **Prywatne repozytoria-vaulty GitHub (`prettyscreens-vault-01`, `-02`...)** | **Opcjonalny wersjonowany backup metadanych + lekkich podglądów WebP** | \$0 (konto prywatne) | **Limit higieny:** max 500 lekkich WebP (~80–150 MB) na jedno repo-vault; nigdy nie wrzucaj 15 MB PNG/TIFF 8K do Gita ani nie przekraczaj 1 GB/repo. |

### Konfiguracja `rclone` dla prywatnego R2 Vaultu (bez sekretów w repo)

1. W panelu Cloudflare R2 utwórz **dwa osobne tokeny API** (zasada najmniejszych uprawnień):
   - `r2-vault-rw`: dostęp wyłącznie do prywatnego bucketa `prettyscreens-vault-private` (brak publicznego dostępu R2.dev ani Custom Domain!).
   - `r2-live-upload`: dostęp wyłącznie do publicznego bucketa `prettyscreens-img` (`img.prettyscreens.com`).
2. Skonfiguruj profile `rclone` lokalnie (`~/.config/rclone/rclone.conf` — **nigdy** wewnątrz repozytorium!):
   - `r2vault:prettyscreens-vault-private`
   - `r2live:prettyscreens-img`
   - (opcjonalnie) `gdrive:PrettyScreens-Vault`
3. Trzymaj centralny [`manifest.jsonl`](scripts/wallpaper-factory/manifest.jsonl) w `r2vault:prettyscreens-vault-private/state/manifest.jsonl` — każda nowa partia produkcyjna najpierw pobiera aktualny manifest, uruchamia `qa_check.mjs --record`, a po przejściu QA wysyła zaktualizowany `manifest.jsonl` z powrotem do Vaultu. Dzięki temu nawet 5 różnych maszyn/agentów nigdy nie wygeneruje duplikatu!

---

## 3. Utrzymanie natywnej jakości 4K / 5K / 8K bez artefaktów

Nasza kalibracja pilotażowa potwierdziła dwie krytyczne własności techniczne:
1. Zwykłe powiększanie bicubic/Lanczos z 1K do 4K **natychmiast obniża współczynnik mikro-kontrastu `HF ratio` z ~`0.55` do ~`0.34`** i zostaje słusznie zablokowane przez bramkę `qa-wallpaper.mjs` (`hfRatioFail: 0.43`).
2. Bezszwowy **Overlap-Outpainting** z użyciem [`stitch_panorama.mjs`](scripts/wallpaper-factory/stitch_panorama.mjs) osiąga sub-pikselowe dopasowanie (`meanRgbErr: 0.86–2.98` na 255) i pozwala budować prawdziwe natywne panoramy `21:9`, `32:9` i `48:9` bez utraty rozdzielczości pionowej.

### Docelowa macierz rozdzielczości (Oversampling → Master → Delivery)

| Format (`taxonomy`) | Proporcje | Kafelki Nano Banana 3 | Master AI-SR (Oversampling) | Plik docelowy do `inbox-tapety/` | Presety generowane przez `scripts/lib.mjs` |
|---|---|---|---|---|---|
| `phone_9_16` | `9:16` / `19.5:9` | 1× pion (`9:16`, natywne 2K/4K) | `2160×3840` (lub `2160×4680`) | **`1440×2560`** lub **`1440×3120`** | Phone QHD, iPhone `1290×2796`, Phone FHD |
| `desktop_16_9` | `16:9` | 1× poziom (`16:9`, natywne 2K/4K) | **5K `5120×2880`** | **`3840×2160` (True 4K)** | 4K `3840×2160`, 2K QHD, Full HD |
| `ultrawide_21_9` | `21:9` (`2.40:1`) | 1× bazowy + 1× outpaint 35% (`stitch_panorama.mjs`) | **5K UW `5120×2133`** | **`3840×1600` (UW 4K)** | Original `3840×1600`, UW `3440×1440`, UW 1080p, 2K, FHD |
| `dual_32_9` | `32:9` (`3.556:1`) | 2× poziom `16:9` z zakładką 31% (`stitch_panorama.mjs`) | **8K Dual `7680×2160`** | **`5120×1440` (Dual 1440p)** | Dual 1440p, Dual 1080p, UW, 2K, FHD |
| `triple_48_9` | `48:9` (`5.333:1`) | 3× poziom `16:9` (środek → outpaint lewo + prawo) | **11.5K `11520×2160`** | **`7680×1440` (Triple 1440p)** | Triple 1440p, Triple 1080p, Dual, UW, 2K, FHD |

### 4-etapowy potok masteringu 4K / 5K / 8K

1. **Generacja natywna w najwyższym trybie API (Nano Banana 3 2K/4K):**
   - Przy generowaniu wsadowym przez Gemini API / Vertex AI wybieraj najwyższą dostępną natywną rozdzielczość (`2K` lub `4K`), co minimalizuje konieczny współczynnik powiększania (1.0×–2.0× zamiast 3.0×–4.0×).
   - Dla `21:9`, `32:9` i `48:9` generuj kafelki w **pojedynczym obrazie seed** (tylko canvas z zakładką `31%` — bez dołączania drugiego pełnego obrazka referencyjnego, co jak wykazał nasz pilotaż na `p10` i `p12` całkowicie eliminuje halucynację duplikatu i smugi gradientu na niebie!).
   - Dla **`48:9` Triple Monitor**: wygeneruj najpierw **panel środkowy** (główny obiekt na `x = 18%..82%`, otwarte spokojne krawędzie na lewych i prawych `22%`), a następnie osobno outpaintuj **skrzydło lewe** (zakładka `31%` po prawej stronie seeda) i **skrzydło prawe** (zakładka `31%` po lewej stronie seeda), po czym zszyj `Lewy + Środkowy` oraz wynik `+ Prawy` skryptem `stitch_panorama.mjs --ratio 48:9`.
2. **AI Super-Resolution + Oversampling Downscale (sekret ostrości 100%):**
   - Jeśli surowy kafel lub zszyta panorama ma mniej pikseli niż docelowy master (np. `2268×638` → `5120×1440`), powiększ ją najpierw o `4×` modelem bez halucynacji faktur (np. `realesrgan-ncnn-vulkan -n realesrgan-x4plus`, dokładnie jak w [`scripts/upscale-lowres.mjs`](scripts/upscale-lowres.mjs), albo `4x-UltraSharp` / `4x_NMKD-Siax_200k` dla realistycznej fotografii/architektury).
   - Następnie **zmniejsz w dół (Lanczos3)** z oversamplingu (np. `9072×2552` → `5120×1440` lub `5376×3024` → `3840×2160`) z minimalnym wyostrzeniem `sharp().sharpen({ sigma: 0.6, m1: 0.4, m2: 0.8 })`. Downscale z 1.5×–2× wyższej rozdzielczości usuwa charakterystyczne „szumy AI” i naturalnie utrzymuje `HF ratio` w przedziale `0.50–0.65`!
3. **Kalibracja czarnej podłogi AMOLED (`#000000`):**
   - Dla każdej tapety z `is_amoled: true` wykonaj miękkie docięcie szumu cieni: piksele o `R <= 5 && G <= 5 && B <= 5` zeruj do dokładnie `(0, 0, 0)` (z płynnym przejściem w zakresie `6..12`), a master zapisuj jako **bezstratny PNG lub WebP lossless/q92** (JPG przed finalnym `lib.mjs` potrafi podnieść czerń o ±2 poziomy blokami 8×8).
4. **Dwustopniowa bramka QA:**
   - Bramka Fabryki (w trybie produkcyjnym — **bez** flagi `--pilot`):
     ```bash
     node scripts/wallpaper-factory/qa_check.mjs /sciezka/do/paczki \
       --manifest /sciezka/do/vault/manifest.jsonl \
       --check-catalog \
       --strict \
       --record
     ```
   - Bramka strony (identyczna z CI):
     ```bash
     npm run qa:wallpaper -- /sciezka/do/paczki --check-similar
     ```

---

## 4. Karmienie kolejki `inbox-tapety/` małymi partiami (Drip-Feed)

Nigdy nie publikuj 100 tapet jednego dnia — nagłe zrzuty psują różnorodność strony głównej, tworzą powtarzalne serie na Pintereście i marnują sygnał świeżości Google (obecny system Drip-Feed publikuje **8–10 tapet w jednej paczce** co 4–5 godzin lub 1–2 paczki dziennie).

### Przepis na idealną paczkę Drip-Feed (8 tapet / paczka)

| Składnik paczki | Szt. | Reguła dywersyfikacji |
|---|---|---|
| Telefon AMOLED `9:16` / `19.5:9` | 2 | Min. 1× true-black `#000000` (`>=55%`), 2 różne kategorie makro |
| Desktop 4K `16:9` | 2 | Priorytet: `abstract`, `architecture`, `cars`, `sports`, `minimal` |
| Ultrawide `21:9` (`3840×1600`) | 2 | Łatanie luki 48 tapet — w szczególności `dark`, `space`, `abstract`, `sports` |
| Dual Monitor `32:9` (`5120×1440`) | 1 | Obowiązkowy `Bezel50 ratio < 0.8` (czysta linia środka) |
| **Triple Monitor `48:9` (`7680×1440`)** | **1** | **Już po 4 paczkach (4 tapety) odblokowuje indeksację hubów `5760×1080` i `7680×1440`!** |

Dodatkowe limity w każdej paczce 8 tapet:
- Maksymalnie **2 tapety** z tej samej `site_category`.
- Minimum **5 różnych rodzin kolorów** (`family`).
- Maksymalnie **1 tapeta** z motywem zimowym/śnieżnym na 5 kolejnych paczek (tj. `<= 2,5%`).

### Procedura operacyjna Fali 2 (Google Drive → Upscaler 4K/5K/8K → R2 Vault → Drip-Feed → Live)

Pełna instrukcja konfiguracji bucketów Cloudflare R2 i zmiennych `.env` znajduje się w [`CLOUDFLARE_R2_MIGRATION.md`](CLOUDFLARE_R2_MIGRATION.md).

```bash
# 0. Sprawdź konfigurację .env i połączenie z obydwoma bucketami Cloudflare R2 (live + prywatny vault)
node scripts/wallpaper-factory/r2_sync.mjs check --target live
node scripts/wallpaper-factory/r2_sync.mjs check --target vault

# 1. Przeskaluj surowe zrzuty z Google Drive (Nano Banana 3) do prawdziwego 4K/5K/8K
#    (automatycznie używa Real-ESRGAN z REALESRGAN_BIN, z czystym fallbackiem Sharp Lanczos3)
node scripts/wallpaper-factory/upscale_and_package.mjs "$GDRIVE_RAW_DIR" \
  --out ./tmp-packaged \
  --include-5k \
  --record-manifest scripts/wallpaper-factory/manifest.jsonl

# 2. Wyślij paczki masterów 4K/5K/8K i manifest.jsonl do prywatnego Cloudflare R2 Vaultu (0 MB w GitHubie)
node scripts/wallpaper-factory/r2_sync.mjs push ./tmp-packaged --prefix 02-packaged-4k-8k/ --target vault

# 3. Wybierz automatycznie zbalansowaną paczkę Drip-Feed (8 tapet) z kompletnym SEO, alt-ami i ochroną duplikatów
node scripts/wallpaper-factory/prepare_drip_batch.mjs \
  --count 8 \
  --source-dir ./tmp-packaged \
  --out-dir ../prettyscreens-team/inbox-tapety/drip-pack-018 \
  --state-file ../prettyscreens-team/vault-state/queued-ledger.jsonl \
  --mark-queued

# 4. Zweryfikuj wybraną paczkę pełną bramką QA (bez --pilot: wymusza pełne wymiary 4K/UW/32:9/48:9!)
node scripts/wallpaper-factory/qa_check.mjs ../prettyscreens-team/inbox-tapety/drip-pack-018/images \
  --manifest scripts/wallpaper-factory/manifest.jsonl \
  --check-catalog \
  --strict

# 5. Przetwórz zaakceptowane obrazy przez istniejący pipeline PrettyScreens (public/wallpapers/<slug>/ + JSON)
npm run process -- ../prettyscreens-team/inbox-tapety/drip-pack-018/images/<slug>.webp <slug>

# 6. Wyślij wygenerowane pliki na publiczny Cloudflare R2 (immutable CDN cache) i zaktualizuj media-manifest.json
node scripts/wallpaper-factory/r2_sync.mjs push public/wallpapers \
  --prefix wallpapers/ \
  --target live \
  --update-manifest

# 7. Audyt limitu 10 GB R2 + pełna weryfikacja Astro (testy, check-content, build, audit-dist)
node scripts/wallpaper-factory/r2_sync.mjs status --prefix wallpapers/ --target live
npm run verify

# 8. Wypchnij do publicznego repo WYŁĄCZNIE lekkie pliki tekstowe (JSON-y + media-manifest.json)
git add src/content/wallpapers/ src/data/media-manifest.json
git commit -m "Publish Drip-Feed pack #18 (8 wallpapers: 2x Phone, 2x 4K, 2x 21:9, 1x 32:9, 1x 48:9)"
git push origin main
```

---

## 5. Raport kalibracyjny — 12 flagowych tapet pilotażowych (`ag-pilot-wallpapers/`)

Wszystkie 12 tapet pilotażowych zostało wygenerowanych przez Nano Banana 3, ręcznie obejrzanych (z powtórną generacją/korektą 3 paneli panoramicznych do osiągnięcia niewidocznego szwu), zoptymalizowanych do WebP (**łącznie 1,17 MB** dla 12 plików — bezpieczne dla repo) i zweryfikowanych skryptem [`qa_check.mjs`](scripts/wallpaper-factory/qa_check.mjs) w trybie `--strict` (**12/12 PASS, 0 WARN, 0 FAIL**). Nie zostały dodane do publicznej galerii live.

| ID | Plik (`ag-pilot-wallpapers/`) | Format | Wymiary | Rozmiar | Kategoria | Ostrość (`Lap` / `HF`) | Strefa UI / Bezel | AMOLED `#000` / `OLED` | QA |
|---|---|---|---|---:|---|---|---|---|---|
| P01 | `p01-amoled-obsidian-eclipse-ring-phone.webp` | `9:16` AMOLED | `756×1344` | 36 KB | `dark` | `30.65` / `0.544` | Clock30: `g0 / 0%` | **77,9%** / 85,4% | **PASS** |
| P02 | `p02-amoled-emerald-fern-fiddlehead-phone.webp` | `9:16` AMOLED | `756×1344` | 86 KB | `nature` | `36.22` / `0.528` | Clock30: `g0 / 0%` | **75,1%** / 78,7% | **PASS** |
| P03 | `p03-amoled-horology-escapement-macro-phone.webp` | `9:16` AMOLED | `756×1344` | 102 KB | `dark` | `54.98` / `0.551` | Clock30: `g0 / 0%` | **62,0%** / 69,3% | **PASS** |
| P04 | `p04-brutalist-travertine-pavilion-dawn-4k.webp` | `16:9` 4K | `1344×756` | 120 KB | `architecture` | `27.18` / `0.614` | Left25: `g2.94` | 0% / 0% | **PASS** |
| P05 | `p05-frosted-amethyst-glass-caustics-4k.webp` | `16:9` 4K | `1344×756` | 94 KB | `abstract` | `33.48` / `0.522` | Left25: `g0.49` | 0% / 0% | **PASS** |
| P06 | `p06-wind-tunnel-matte-coupe-studio-4k.webp` | `16:9` 4K | `1344×756` | 71 KB | `cars` | `29.00` / `0.572` | Left25: `g1.67` | 0% / 3,1% | **PASS** |
| P07 | `p07-ringed-gas-giant-terminator-21x9.webp` | `21:9` UW | `1814×756` | 28 KB | `space` | `17.39` / `0.525` | Left25: `g0.14` | 25,4% / 81,6% | **PASS** |
| P08 | `p08-red-clay-tennis-court-morning-21x9.webp` | `21:9` UW | `1814×756` | 301 KB | `sports` | `40.63` / `0.625` | Left25: `g3.94` | 0% / 0% | **PASS** |
| P09 | `p09-namib-terracotta-dunes-dusk-21x9.webp` | `21:9` UW | `1814×756` | 59 KB | `nature` | `9.97` / `0.608` | Left25: `g2.33` | 0% / 0% | **PASS** |
| P10 | `p10-bioluminescent-coastal-headlands-32x9.webp` | `32:9` Dual | `2268×638` | 88 KB | `nature` | `15.94` / `0.556` | Bezel50: `0.38×` | 0% / 0,4% | **PASS** |
| P11 | `p11-shoji-travertine-zen-pavilion-32x9.webp` | `32:9` Dual | `2265×637` | 52 KB | `minimal` | `24.54` / `0.481` | Bezel50: `0.06×` | 0% / 0% | **PASS** |
| P12 | `p12-rainy-kyoto-canal-lanterns-dusk-32x9.webp` | `32:9` Dual | `2268×638` | 158 KB | `architecture` | `32.01` / `0.641` | Bezel50: `0.44×` | 0% / 2,4% | **PASS** |

> **Uwaga przed promocją pilotów do live R2:** Pliki w `ag-pilot-wallpapers/` są zapisane w natywnej rozdzielczości kalibracyjnej Nano Banana 3 (bez sztucznego powiększania, aby pokazać realną czystość próbki i nie obciążać Gita). Przed wrzuceniem ich do produkcyjnego `inbox-tapety/` należy przepuścić je przez etap AI Super-Resolution + Oversampling Downscale (Sekcja 3) do docelowych wymiarów `1440×2560`, `3840×2160`, `3840×1600` i `5120×1440`, a następnie zatwierdzić bez flagi `--pilot`.
