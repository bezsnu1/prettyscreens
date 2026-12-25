# Migracja i Synchronizacja Tapet z Cloudflare R2 (`prettyscreens.com`)

Przewodnik krok po kroku jak przenieść tysiące tapet 4K/5K/8K poza repozytorium GitHub do **Cloudflare R2** (10 GB darmowej przestrzeni, **\$0 opłat za transfer/egress**), radykalnie przyspieszyć buildy Cloudflare Pages / Workers i spiąć surowy zapas z **Google Drive** (Nano Banana 3) w jeden bezobsługowy pipeline.

> **BEZPIECZEŃSTWO (PUBLICZNE REPO):** Nigdy nie wpisuj żadnych kluczy R2 ani tokenów API do kodu ani nie commituj pliku `.env`. Cała konfiguracja odbywa się wyłącznie przez lokalny `.env` (dodany w `.gitignore`) oraz sekrety GitHub Actions.

---

## 1. Dlaczego Cloudflare R2 zamiast plików w GitHubie?

| Kryterium | Obrazy w repo GitHub | Cloudflare R2 + `media-manifest.json` |
|---|---|---|
| Rozmiar repo przy 2 000 tapet (wszystkie warianty) | ~12–20 GB (blokada limitów GitHuba!) | **< 25 MB** (tylko kod Astro + lekkie JSON-y) |
| Czas `git clone` i deployu Cloudflare Pages / Workers | 5–15 min lub timeout | **~15–90 sekund** (zero binarnych plików w bundlu) |
| Koszt transferu (egress) przy 500 tys. pobrań/mies. | Limity CDN/repo | **\$0 / mies.** (R2 ma darmowy egress!) |
| Koszt przechowywania do 10 GB | Limit repo ~1–5 GB | **\$0 / mies.** (pierwsze 10 GB free, potem \$0,015/GB/mies.) |
| Prywatność zapasu na przyszłe miesiące | Jawne w historii publicznego repo | Całkowicie ukryte w osobnym prywatnym buckecie Vault |

`prettyscreens.com` ma już wbudowane wsparcie dla R2:
- [`src/site.config.mjs`](src/site.config.mjs) ustawia `imageBase: 'https://img.prettyscreens.com'` (nadpisywalne przez `PUBLIC_IMAGE_BASE`).
- [`.gitignore`](.gitignore) blokuje `/public/wallpapers/` przed przypadkowym commitem do Gita.
- [`scripts/build-media-manifest.mjs`](scripts/build-media-manifest.mjs) zapisuje wyłącznie tekstowy spis plików i ich rozmiarów w `src/data/media-manifest.json`, dzięki czemu `astro build` i `scripts/check-content.mjs` budują stronę bez lokalnej kopii obrazów!

---

## 2. Konfiguracja dwóch bucketów w panelu Cloudflare R2 (10 minut)

### Krok 2.1 — Utwórz 2 odizolowane buckety
W panelu Cloudflare → **R2 Object Storage → Create bucket**:
1. **`prettyscreens-img`** (bucket publiczny / produkcyjny — `--target live`):
   - Podłącz **Custom Domain**: `img.prettyscreens.com` (Cloudflare automatycznie doda rekord DNS i certyfikat SSL).
   - Ustaw regułę **CORS** (wymagana przez [`src/scripts/download-helper.ts`](src/scripts/download-helper.ts) do pobierania plików cross-origin):
     ```json
     [
       {
         "AllowedOrigins": ["https://prettyscreens.com", "https://www.prettyscreens.com", "http://localhost:4321"],
         "AllowedMethods": ["GET", "HEAD"],
         "AllowedHeaders": ["*"],
         "ExposeHeaders": ["Content-Length", "Content-Type", "ETag"],
         "MaxAgeSeconds": 86400
       }
     ]
     ```
2. **`prettyscreens-vault-private`** (bucket prywatny / magazyn zapasu — `--target vault`):
   - **NIE włączaj** R2.dev Public URL ani Custom Domain! Bucket ma pozostać w 100% prywatny (tylko dostęp przez podpisany klucz S3 API).
   - Struktura prefiksów w Vaulcie:
     - `01-raw-gdrive/` — surowe zrzuty z Nano Banana 3
     - `02-packaged-4k-8k/` — paczki po `upscale_and_package.mjs`
     - `03-ready-queue/` — zatwierdzone paczki czekające na Drip-Feed
     - `04-published-archive/` — archiwum po publikacji
     - `state/manifest.jsonl` — globalny indeks deduplikacji (SHA-256 + dHash)

### Krok 2.2 — Utwórz osobne tokeny API (zasada najmniejszych uprawnień)
W Cloudflare → **R2 → Manage R2 API Tokens → Create API token**:
1. Token **`prettyscreens-live-sync`**: uprawnienie *Object Read & Write*, ograniczone **wyłącznie** do bucketa `prettyscreens-img`.
2. Token **`prettyscreens-vault-sync`**: uprawnienie *Object Read & Write*, ograniczone **wyłącznie** do bucketa `prettyscreens-vault-private`.

### Krok 2.3 — Zapisz zmienne w lokalnym `.env` (nigdy w repo!)
Skopiuj `.env.example` do `.env` i uzupełnij wartościami z Cloudflare:

```bash
cp .env.example .env
```

Wymagane zmienne w `.env`:
- `R2_ACCOUNT_ID` — 32-znakowe ID konta Cloudflare (widoczne w URL dashboardu i prawym panelu R2).
- `R2_BUCKET_LIVE=prettyscreens-img`
- `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` — token do `prettyscreens-img`.
- `R2_BUCKET_VAULT=prettyscreens-vault-private`
- `R2_VAULT_ACCESS_KEY_ID` / `R2_VAULT_SECRET_ACCESS_KEY` — osobny token do `prettyscreens-vault-private`.
- `R2_PUBLIC_BASE_URL=https://img.prettyscreens.com`

---

## 3. Użycie skryptu `scripts/wallpaper-factory/r2_sync.mjs`

Skrypt [`r2_sync.mjs`](scripts/wallpaper-factory/r2_sync.mjs) jest w **100% bez zewnętrznych zależności npm** (natywny podpis AWS Signature V4 w `node:crypto` + `fetch` z Node 22). Obsługuje inteligentny diff po `(rozmiar + MD5 ETag)` — pomija niezmienione pliki, automatycznie ustawia `Cache-Control: public, max-age=31536000, immutable` dla bucketu `live` oraz blokuje przypadkowe wysłanie `.env`, `.git/` i kluczy prywatnych.

### 3.1 Test połączenia i uprawnień (bez przesyłania danych)
```bash
node scripts/wallpaper-factory/r2_sync.mjs check --target live
node scripts/wallpaper-factory/r2_sync.mjs check --target vault
```

### 3.2 Migracja / synchronizacja paczki tapet na publiczny R2 (`live`)
```bash
# 1. Zawsze najpierw podgląd diffu (--dry-run):
node scripts/wallpaper-factory/r2_sync.mjs push public/wallpapers \
  --prefix wallpapers/ \
  --target live \
  --dry-run

# 2. Właściwy upload + automatyczna aktualizacja src/data/media-manifest.json:
node scripts/wallpaper-factory/r2_sync.mjs push public/wallpapers \
  --prefix wallpapers/ \
  --target live \
  --concurrency 6 \
  --update-manifest
```

### 3.3 Audyt wykorzystania darmowych 10 GB i spójności z `media-manifest.json`
```bash
node scripts/wallpaper-factory/r2_sync.mjs status --prefix wallpapers/ --target live
node scripts/wallpaper-factory/r2_sync.mjs status --target vault
```
Komenda `status` wylicza dokładne zużycie darmowego limitu **10 GB**, liczbę obiektów oraz raportuje ewentualne brakujące pliki między `src/data/media-manifest.json` a bucketem R2.

### 3.4 Praca z prywatnym magazynem (`vault`)
```bash
# Wyślij spakowane mastery 4K/5K/8K do prywatnego Vaultu:
node scripts/wallpaper-factory/r2_sync.mjs push ./factory-packaged \
  --prefix 02-packaged-4k-8k/ \
  --target vault

# Pobierz globalny manifest.jsonl przed kolejną sesją QA / Drip-Feed:
node scripts/wallpaper-factory/r2_sync.mjs pull state/ ./vault-state/ --target vault

# Pobierz kolejną paczkę gotowych tapet do recenzji:
node scripts/wallpaper-factory/r2_sync.mjs pull 03-ready-queue/batch-018/ ../prettyscreens-team/do-akceptacji/ --target vault
```

---

## 4. Integracja Google Drive → Upscaler 4K/5K/8K → R2 Vault → Drip-Feed → Live

Pełny przepływ bez obciążania publicznego repozytorium:

```text
[Nano Banana 3] ──► [Google Drive (folder surowy GDRIVE_RAW_DIR)]
                         │  (Google Drive Desktop / rclone sync)
                         ▼
         [upscale_and_package.mjs] (Real-ESRGAN lub Sharp Lanczos3 fallback)
                         │  -> 4K/5K/8K WebP + AVIF + 21:9/32:9/48:9 + 5 HEX + AMOLED #000%
                         ▼
         [qa_check.mjs --strict --record] ──► manifest.jsonl
                         │
                         ▼
         [r2_sync.mjs push --target vault] (prywatny zapas, 0 MB w GitHubie!)
                         │
                         ▼
         [prepare_drip_batch.mjs --count 8] (mikser różnorodności + SEO + dedup)
                         │
                         ▼
         [npm run process] ──► [r2_sync.mjs push --target live --update-manifest]
                         │
                         ▼
         [npm run verify] ──► git push (tylko lekkie JSON-y + media-manifest.json!)
```

### Przykład komend dla pełnej fali (np. 20 surowych tapet z Google Drive)
```bash
# 1. Zsynchronizuj surowe obrazy z Google Drive (opcjonalnie rclone lub lokalny katalog Google Drive Desktop)
#    np. rclone copy gdrive:PrettyScreens-Raw/ ./tmp-gdrive-raw/

# 2. Upscaling do prawdziwego 4K/5K/8K + ekstrakcja palety HEX i AMOLED score + wpis do manifest.jsonl
node scripts/wallpaper-factory/upscale_and_package.mjs ./tmp-gdrive-raw \
  --out ./tmp-packaged \
  --include-5k \
  --record-manifest scripts/wallpaper-factory/manifest.jsonl

# 3. Twarda walidacja QA (w trybie produkcyjnym bez --pilot: wymaga pełnych wymiarów 4K/UW/32:9/48:9)
node scripts/wallpaper-factory/qa_check.mjs ./tmp-packaged \
  --manifest scripts/wallpaper-factory/manifest.jsonl \
  --check-catalog \
  --strict

# 4. Wyślij paczki i manifest do prywatnego Cloudflare R2 Vaultu
node scripts/wallpaper-factory/r2_sync.mjs push ./tmp-packaged --prefix 02-packaged-4k-8k/ --target vault

# 5. Przygotuj zbalansowaną paczkę Drip-Feed (8 tapet z gotowym SEO, alt-ami i draftami Astro)
node scripts/wallpaper-factory/prepare_drip_batch.mjs \
  --count 8 \
  --source-dir ./tmp-packaged \
  --out-dir ../prettyscreens-team/inbox-tapety/drip-next \
  --state-file ../prettyscreens-team/vault-state/queued-ledger.jsonl \
  --mark-queued
```

---

## 5. Przyspieszenie buildów Cloudflare Pages / Workers

Po przeniesieniu obrazów do R2:
1. **Usuń lokalne kopie z Gita (jeśli kiedykolwiek były śledzone):**
   `public/wallpapers/` jest już w `.gitignore`, więc repo przechowuje zero obrazów galerii live.
2. **W Cloudflare Pages / Workers ustaw zmienne środowiskowe (Build & Runtime):**
   - `PUBLIC_IMAGE_BASE=https://img.prettyscreens.com` (już domyślne w `src/site.config.mjs`).
   - Build command: `npm run build` (odpala `check-content.mjs` przeciwko `src/data/media-manifest.json` + `astro build`).
3. **Cache Rules w Cloudflare dla `img.prettyscreens.com`:**
   Ponieważ `r2_sync.mjs` wysyła pliki graficzne z nagłówkiem `Cache-Control: public, max-age=31536000, immutable`, krawędź Cloudflare (Edge CDN) serwuje miniatury i pliki 4K z cache bez uderzania w R2 Class B operations przy powtórnych odsłonach!
4. **Higiena limitu 10 GB Free Tier:**
   - Przeciętny komplet wariantów jednej tapety 4K (`thumb.webp/avif`, `preview.webp/avif`, `detail-2400.avif`, pobrania `4K/2K/FHD`) zajmuje ~3,5–5,5 MB.
   - Darmowe **10 GB** mieści ok. **1 800–2 500 w pełni opublikowanych tapet live**.
   - Powyżej 10 GB każdy kolejny 1 GB kosztuje zaledwie **\$0,015/mies.** (np. 50 GB = ~\$0,60/mies. przy **\$0** za dowolny ruch i liczbę pobrań!).
