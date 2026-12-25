# PrettyScreens.com — Launch & Monetization Kit (100 Multi-Device Setup Packs)

> **Data wygenerowania:** 2026-12-25 | **Branch:** `ag-demand-research`  
> **Skrypt bundlera:** [`scripts/wallpaper-factory/generate-pack-bundles.mjs`](scripts/wallpaper-factory/generate-pack-bundles.mjs) (z testami [`test/pack-bundler.test.mjs`](test/pack-bundler.test.mjs))  
> **Katalog sprzedażowy JSON (100 paczek, 380 masterów, 1 220 plików ZIP, 200 Pinów Pinterest):** [`scripts/wallpaper-factory/pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) (v2.0.0)  
> **Powiązany raport popytowy:** [`AG_DEMAND_INTELLIGENCE.md`](AG_DEMAND_INTELLIGENCE.md) | **Konfiguracja serwisu:** [`src/site.config.mjs`](src/site.config.mjs)

---

## 1. Architektura przychodu: od darmowego ruchu SEO/Pinterest do płatnych Setup Packs

`prettyscreens.com` ma dziś kompletną infrastrukturę pod monetyzację wielokanałową (**100 poradników SEO**, **0 orphan pages**, **13 darmowych narzędzi przeglądarkowych zero-upload**, **2 000 zwalidowanych blueprintów**, **100 spójnych pakietów Multi-Device**), ale w [`src/site.config.mjs`](src/site.config.mjs) przełączniki przychodowe są obecnie wyłączone (`premiumEnabled: false`, `supportUrl: ''`, `affiliateTag: ''`, `adsenseClient: ''`).

Najwyższą marżę i najszybszy zwrot daje kolejność uruchomienia **4 filarów**:

| Filar | Platforma / Przełącznik | Kiedy włączyć | Szacowany model przychodu |
| :--- | :--- | :--- | :--- |
| **1. Multi-Device Setup Packs (Główny)** | **Lemon Squeezy** (`premiumEnabled: true` + `buyUrl`) | **Tydzień 1** (od pierwszych 25 paczek Wave 1) | `$4–$9` za paczkę + upsell `$15` (3-Pack) / `$39` (20 Flagship) / `$79` (100-Pack Studio Vault); VAT/podatki rozlicza Lemon Squeezy jako Merchant of Record |
| **2. Impulse Shop & Napiwki** | **Ko-fi Shop** (`supportUrl: 'https://ko-fi.com/...'`) | **Tydzień 1** (równolegle z Lemon Squeezy) | PWYW `$3+` / `$4+` / `$6+` dla paczek 3–5 formatowych + przycisk „Support” po pobraniu darmowej tapety |
| **3. Affiliate w 100 poradnikach** | **Amazon Associates** (`affiliateTag`) | **Tydzień 2** | Blok `RecommendedGear` (ramiona do monitorów 49", kable DP 2.1 / HDMI 2.1, lightbary, kalibratory OLED, podstawki MagSafe) działa już automatycznie w poradnikach |
| **4. Reklamy display (lekki format)** | **Google AdSense** (`adsenseClient`) | **Gdy ruch > 10k sesji/mies.** | Konfiguracja zgód CMP gotowa w [`docs/CONSENT_CMP.md`](docs/CONSENT_CMP.md); nie włączać wcześniej, żeby nie psuć konwersji pierwszych paczek |

---

## 2. Jak korzystać z automatycznego bundlera (`generate-pack-bundles.mjs`)

Skrypt [`scripts/wallpaper-factory/generate-pack-bundles.mjs`](scripts/wallpaper-factory/generate-pack-bundles.mjs) przekształca wszystkie **100 Setup Packs** z [`bestseller_blueprints.json`](scripts/wallpaper-factory/bestseller_blueprints.json) (v4.0.0) w gotowy katalog sprzedażowy bez ręcznego pisania opisów, licencji czy palet:

```bash
# 1. Walidacja w pamięci bez zapisu plików (szybki podgląd metryk)
node scripts/wallpaper-factory/generate-pack-bundles.mjs --dry-run

# 2. Wygenerowanie/odświeżenie katalogu sprzedażowego JSON w repozytorium
node scripts/wallpaper-factory/generate-pack-bundles.mjs

# 3. Wygenerowanie lokalnych folderów produkcyjnych (POZA repozytorium!) gotowych do wrzucenia wyrenderowanych PNG i spakowania w ZIP
node scripts/wallpaper-factory/generate-pack-bundles.mjs --emit-dir /sciezka/poza-repo/staging-packs
```

Dla każdej ze **100 paczek** tryb `--emit-dir` tworzy kompletną strukturę gotową do archiwizacji w ZIP (bez umieszczania oryginałów w publicznym repozytorium!):
- `00-Palette-and-License/LICENSE-PERSONAL.txt` — spersonalizowana licencja użytku osobistego z SKU paczki,
- `00-Palette-and-License/README-SETUP.txt` — instrukcja ustawienia dla iOS/Android, Windows 11 (obejście 85% kompresji JPEG), macOS Spaces oraz Dual/Triple Bezel Splits,
- `00-Palette-and-License/DESK-SYNC-HEX.txt` i `palette.json` — dokładne kody HEX + RGB dla Govee, Philips Hue, WLED, Windows Accent i motywów IDE,
- `_storefront-copy/LEMON-SQUEEZY-LISTING.md` — gotowy opis produktowy Markdown do wklejenia w Lemon Squeezy,
- `_storefront-copy/KOFI-LISTING.md` — gotowy opis do Ko-fi Shop,
- `_storefront-copy/PINTEREST-PINS.json` — 2 gotowe, unikalne Piny (`1000×1500` 2:3) z tytułami, opisami SEO, alt textem, docelową tablicą i hashtagami,
- `_storefront-copy/MANIFEST.json` — dokładna lista plików PNG do weryfikacji przed kompresją ZIP.

---

## 3. Strategia cenowa (`$3–$9`) i drabinka upsell (AOV Booster)

Każda pojedyncza paczka mieści się w psychologicznym progu impulsu **`$3–$9`** (poniżej bariery `$10`, gdzie współczynnik konwersji na rynkach US/EU/UK jest najwyższy), a marżę podnoszą **3 pakiety zbiorcze (upsell tiers)**:

### 3.1. Cennik pojedynczych paczek (100 paczek)

| Poziom paczki | Liczba paczek | Formaty w paczce | Cena Launch (Lemon Squeezy) | Cena Regular (Lemon Squeezy) | Ko-fi PWYW (min.) |
| :--- | :---: | :--- | :---: | :---: | :---: |
| **3-Format Focused Setup Pack** | **40** | 3 natywne formaty (`9:16 + 16:9 + 32:9` lub `16:9 + 32:9 + 48:9`) + bonusy | **`$4`** | **`$5`** | **`$3+`** |
| **4-Format Multi-Device Pack** | **40** | 4 natywne formaty (`9:16 + 16:9 + 21:9 + 32:9`) + bonusy | **`$5`** | **`$7`** | **`$4+`** |
| **5-Format Flagship Complete Pack** | **20** | Wszystkie 5 formatów (`9:16` → `48:9` `7680×1440`) + wszystkie splity | **`$7`** | **`$9`** | **`$6+`** |

- **Średnia cena Launch:** `$5,00` | **Średnia cena Regular:** `$6,60` | **Łączna wartość katalogu detalicznego (100 szt.):** **`$660`**.
- **Kod rabatowy startowy:** `SETUP20` (`-20%` w pierwszych 14 dniach po starcie lub dla subskrybentów newslettera / gości z narzędzi).

### 3.2. Pakiety zbiorcze i Order Bump (Lemon Squeezy)

| Pakiet zbiorczy | Cena | Wartość detaliczna | Oszczędność | Rola w lejku |
| :--- | :---: | :---: | :---: | :--- |
| **Curated 3-Pack Bundle (Pick Any 3)** | **`$15`** | `$21` | `-29%` | Domyślny wariant #2 w karcie produktu (idealny: 1 dzień + 1 noc OLED + 1 weekend) |
| **Complete 20-Pack Flagship Collection (100 masterów)** | **`$39`** | `$180` | `-78%` | Upsell po zakupie pojedynczej paczki (wszystkie 20 flagowych paczek 5-formatowych) |
| **PrettyScreens Complete 100-Pack Studio Vault (380 masterów)** | **`$79`** | `$660` | `-88%` | Kotwica cenowa („lifetime studio archive”) podnosząca postrzeganą wartość pojedynczych paczek `$4–$9` |

---

## 4. Checklista uruchomienia: Lemon Squeezy + Ko-fi + `prettyscreens.com`

### Krok 1 — Lemon Squeezy (Merchant of Record — zero ręcznego rozliczania VAT UE/US)
1. Załóż konto na `lemonsqueezy.com`, utwórz sklep **PrettyScreens Studio** i dokończ weryfikację wypłat (Stripe / przelew).
2. Włącz **Tax-inclusive pricing** (lub pozostaw automatyczny VAT po stronie MoR — Lemon Squeezy wystawia faktury globalnie).
3. Dla pierwszej paczki (np. `PS-PACK-01` — *Obsidian Fluted Amber*):
   - **Products → New Product** → wklej `product_name`, `markdown_description` i `tags` z `pack_catalog_ready.json` (lub `_storefront-copy/LEMON-SQUEEZY-LISTING.md`),
   - Dodaj 2 warianty: *Single Pack (`$7` launch / `$9` regular)* oraz *3-Pack Bundle (`$15`)*,
   - W sekcji **Files** wgraj lokalnie spakowany plik `prettyscreens-pack-01-obsidian-fluted-amber.zip` (oryginały trzymaj wyłącznie poza repozytorium!),
   - Ustaw **Order Bump**: *Complete 20-Pack Flagship Collection (`$39`)*,
   - Skopiuj **Share → Checkout link**.
4. W repozytorium `prettyscreens` (zgodnie z [`docs/PREMIUM.md`](docs/PREMIUM.md)):
   - Wygeneruj podglądy ze znakiem wodnym: `npm run premium:preview -- "<sciezka-do-png>" <slug> "<sciezka-phone-png>"`,
   - Zapisz wpis w `src/content/premium/<slug>.json` z wklejonym `buyUrl`,
   - W [`src/site.config.mjs`](src/site.config.mjs) przełącz `premiumEnabled: true`, odpal `npm run build && npm run audit` i wypchnij na `main`.

### Krok 2 — Ko-fi Shop & przycisk wsparcia
1. Utwórz profil `ko-fi.com/prettyscreens`, połącz Stripe/PayPal (0% prowizji platformy na podstawowych napiwkach, niski próg wejścia dla klientów spoza ekosystemu Lemon Squeezy).
2. Dodaj produkty z ceną **Pay What You Want** (`$3+` dla 3-formatowych, `$4+` dla 4-formatowych, `$6+` dla 5-formatowych), wklejając opisy z pola `storefront.kofi.markdown_description`.
3. W [`src/site.config.mjs`](src/site.config.mjs) wpisz `supportUrl: 'https://ko-fi.com/prettyscreens'` — strona automatycznie wyświetli dyskretny przycisk wsparcia po pobraniu darmowej tapety oraz link w stopce.

### Krok 3 — Lejek Free Lead Magnet → Tool → Paid Pack
Dla każdej ze **100 paczek** `pack_catalog_ready.json` wskazuje dokładny **darmowy lead magnet** (`funnel.free_lead_magnet_slug` — 1 format opublikowany za darmo w galerii `prettyscreens.com/wallpaper/<slug>/`):
1. Użytkownik trafia z **Google SEO (100 poradników)**, **Pinteresta (200 dedykowanych Pinów + RSS)** lub **Reddita** na darmową tapetę lub narzędzie (np. `/tools/amoled-black-checker/` albo `/tools/dual-monitor-splitter/`).
2. Pobiera bezpłatnie pojedynczy format (np. telefon `1440×3120` lub 4K `3840×2160`) — przekonuje się do 100% ostrości i braku AI-slopu.
3. Pod przyciskiem pobierania i w opisie widzi propozycję: **„Match all your screens — get the complete 3–5 format lossless PNG pack + pre-blurred Home Screen + pre-split bezel files + desk RGB HEX codes (`$4–$9`)”**.

---

## 5. Licencja Użytku Osobistego (`LICENSE-PERSONAL.txt`)

Każdy ZIP zawiera jednolity, zrozumiały plik `LICENSE-PERSONAL.txt` (w języku angielskim, zgodny z jurysdykcją sprzedaży międzynarodowej):

```text
PrettyScreens Personal Multi-Device License (v1.0)
Publisher: PrettyScreens (https://prettyscreens.com)

1. PERMITTED USES (PERSONAL MULTI-DEVICE)
   1. Install on unlimited personal devices you personally own (smartphones, laptops,
      4K desktops, ultrawide, dual-monitor, and triple-monitor setups).
   2. Crop, split, or apply local blur/tint adjustments for personal Lock Screen,
      Home Screen, Always-On Display, or multi-monitor alignment.
   3. Feature passively on your own screens inside non-commercial desk-setup photos,
      YouTube/TikTok workspace tours, or Reddit battlestation posts (crediting
      prettyscreens.com is appreciated).

2. PROHIBITED USES
   1. Reselling, sublicensing, or redistributing the original or modified wallpaper
      files (paid or free) on Gumroad, Etsy, Telegram, Discord packs, wallpaper apps,
      or public repositories.
   2. Using the artwork for commercial merchandise, physical prints for sale, client
      branding, book/album covers, or SaaS/app bundled assets without a separate
      written commercial license.
   3. Minting as NFTs or packaging into third-party AI training or stock-asset datasets.
```

---

## 6. Strategia dystrybucji Pinterest (200 gotowych Pinów) i Reddit

### Pinterest (główny generator darmowego ruchu evergreen)
- `pack_catalog_ready.json` zawiera **200 w pełni unikalnych Pinów** (po **2 kąty komunikacyjne** dla każdej ze 100 paczek — zero duplikatów tytułów!):
  - **Pin 1 (`setup-pack-hero`):** mockup całego stanowiska (telefon + monitor 4K/32:9 + akcent HEX) kierujący na darmowy lead magnet `prettyscreens.com/wallpaper/<slug>/`.
  - **Pin 2 (`amoled-lock-screen` / `dual-bezel-safe` / `triple-bezel-safe` / `desk-palette`):** zbliżenie funkcjonalne (czysta strefa zegara / szew 32:9 / paleta HEX) kierujące na dopasowane darmowe narzędzie (`funnel.primary_tool_url`).
- **Tempo publikacji:** `3–4` Piny dziennie (harmonogram na ~60 dni bez powtórek), równolegle z automatycznymi kanałami RSS (`/pinterest-amoled.xml`, `/pinterest-dual-ultrawide.xml`, `/pinterest-quiet-luxury.xml`, `/pinterest-minimal.xml`).
- **6 dedykowanych tablic (Boards):**
  1. *AMOLED True Black Wallpapers (Phone & OLED Desktop)*
  2. *Triple & Dual Monitor Battlestation Wallpapers (32:9 & 48:9)*
  3. *Dual Monitor & Ultrawide Desk Setup Wallpapers*
  4. *iPhone Lock Screen & Depth Effect Wallpapers*
  5. *Minimalist Architecture & Quiet Luxury Desk Setups*
  6. *Calm Nature & Evergreen 4K Wallpapers*

### Reddit (zasada 90% darmowej wartości / 10% miękkiej wzmianki)
- Na `r/WidescreenWallpaper`, `r/ultrawidewallpapers`, `r/iOSsetups`, `r/unixporn`, `r/battlestations`: publikuj darmowy pojedynczy format w pełnej jakości + w komentarzu podaj link do bezstratnego pobrania bez kompresji WebP Reddita na `prettyscreens.com` (oraz opcjonalnie wzmiankę o pełnym pakiecie Multi-Device na Ko-fi/Lemon Squeezy tylko tam, gdzie regulamin subreddita zezwala na link w komentarzu).
- **UWAGA:** Na `r/Amoledbackgrounds` obowiązuje ścisły zakaz AI i wymóg >=55% `#000000` — publikuj tam wyłącznie materiały własne/fotograficzne/proceduralne zweryfikowane przez `/tools/amoled-black-checker/`.

---

## 7. 4-tygodniowy plan wdrożenia (Launch Waves 1–4 × 25 paczek)

| Tydzień | Fala | Liczba paczek | Zakres SKU | Fokus tematyczny | Cel operacyjny |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Tydzień 1** | **Wave 1** | **25** | `PS-PACK-01`–`17`, `53`–`60` | Wszystkie **20 flagowych paczek 5-formatowych** + 5 hitów 4-formatowych (Dracula, Japandi, OLED) | Otwarcie Lemon Squeezy + Ko-fi (`premiumEnabled: true`, `supportUrl`), pierwsze 50 Pinów Pinterest, uruchomienie **20-Pack Flagship Collection (`$39`)** |
| **Tydzień 2** | **Wave 2** | **25** | `PS-PACK-18`–`42` | Woodblock, Dark Academia, Swiss Bauhaus, Sim-Racing 48:9, Kintsugi, Rosé Pine, Monokai, Braun Retro | Włączenie `affiliateTag` w 100 poradnikach sprzętowych, kolejne 50 Pinów, test order bump `3-Pack ($15)` |
| **Tydzień 3** | **Wave 3** | **25** | `PS-PACK-43`–`52`, `61`–`75` | OLED Velour/Carbon/Saturn, Zenburn, Moonfly, Shaker/Cycladic Light, Horology/Astrolabe/Vinyl OLED | Kampania pod monitory 32:9/48:9 i OLED (linkowanie z `/tools/amoled-black-checker/`, `/tools/dual-monitor-splitter/` i `/tools/triple-monitor-splitter/`) |
| **Tydzień 4** | **Wave 4** | **25** | `PS-PACK-76`–`100` | Nordic Sauna, Bauhaus Ochre, Kyoto Moss, Brutalist Atrium, Saddle Leather, Spa Sim-Racing 48:9, Obsidian Isobars | Otwarcie kotwicy **100-Pack Studio Vault (`$79`)**, przegląd CTR i bestsellerów, skalowanie generowania Fali 6 |

---

## 8. Pełny katalog wszystkich 100 paczek gotowych do sprzedaży (`pack_catalog_ready.json`)

| SKU | Fala | Nazwa paczki | Formaty | AMOLED | Akcent HEX | Cena Launch / Regular (Ko-fi) | Narzędzie-mostek |
| :--- | :---: | :--- | :---: | :---: | :---: | :--- | :--- |
| `PS-PACK-01` | W1 | Obsidian Fluted Amber — Complete Setup Pack | 5 | Tak | `#E8A85A` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-02` | W1 | Kyoto Rain Cedar Dusk — Complete Setup Pack | 5 | Nie | `#C78A4A` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-03` | W1 | Nord Polar Fjord Mist — Complete Setup Pack | 5 | Nie | `#88C0D0` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-04` | W1 | Gruvbox Autumn Larch Ridge — Complete Setup Pack | 5 | Nie | `#D79921` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-05` | W1 | Catppuccin Lavender Eclipse — Complete Setup Pack | 5 | Nie | `#CBA6F7` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-06` | W1 | Obsidian Gold Topography — Complete Setup Pack | 5 | Tak | `#D4A857` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-07` | W1 | Tokyo Night Wet Expressway — Complete Setup Pack | 5 | Nie | `#7AA2F7` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-08` | W1 | Everforest Moss Cedar Grove — Complete Setup Pack | 5 | Nie | `#A7C080` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-09` | W1 | Liquid Glass Cobalt Prism — Complete Setup Pack | 5 | Nie | `#4E82C4` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-10` | W1 | Travertine Sunbeam Monolith — Complete Setup Pack | 5 | Nie | `#E5DAC8` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-11` | W1 | Deep Orbital Ringed Horizon — Complete Setup Pack | 5 | Tak | `#C9A87C` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-12` | W1 | Burgundy Velvet Dune — Complete Setup Pack | 5 | Nie | `#7D2234` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-13` | W1 | Obsidian Emerald Prism — 4-Screen OLED Pack | 4 | Tak | `#45A37B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-14` | W1 | Dracula Plum Archipelago — 4-Screen Dev Pack | 4 | Nie | `#BD93F9` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-15` | W1 | Japandi Hinoki & Limestone — 4-Screen Light Pack | 4 | Nie | `#E4DACB` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-16` | W1 | Obsidian Crimson Lacquer — 4-Screen OLED Pack | 4 | Tak | `#B02833` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-17` | W1 | Liquid Glass Rose Quartz — 4-Screen Aesthetic Pack | 4 | Nie | `#E6B8C2` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-18` | W2 | Prussian Indigo Woodblock — 4-Screen Japan Pack | 4 | Nie | `#4E7599` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-19` | W2 | Rainy Botanical Study — 4-Screen Dark Academia Pack | 4 | Nie | `#C78E44` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-20` | W2 | Swiss Bauhaus Cobalt & Slate — 4-Screen Design Pack | 4 | Nie | `#234FA8` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-21` | W2 | Abyssal Sapphire Medusae — 4-Screen OLED Pack | 4 | Tak | `#4EA8DE` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-22` | W2 | Alpine Silver Grand Tourer — 4-Screen Auto Pack | 4 | Nie | `#C8CDD4` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-23` | W2 | Solarized Petrol Dunes — 3-Screen Dev Pack | 3 | Nie | `#B58900` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-24` | W2 | Stealth Titanium Louvers — 3-Screen OLED Pack | 3 | Tak | `#D6B68C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-25` | W2 | Gouache Coastal Dusk Tram — 3-Screen Cozy Pack | 3 | Nie | `#E0A15A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-26` | W2 | Terracotta & Olive Courtyard — 3-Screen Warm Pack | 3 | Nie | `#C4775A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-27` | W2 | Crimson Veil Deep Space — 3-Screen OLED Pack | 3 | Tak | `#BF444B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-28` | W2 | Midnight Alpine Circuit — 3-Format Sim-Racing Pack | 3 | Nie | `#BA3434` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-29` | W2 | Obsidian Silver Eclipse — 3-Format OLED Battlestation | 3 | Tak | `#B3BFD1` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-30` | W2 | Neo-Brutalist Rain Citadel — 3-Format Sci-Fi Pack | 3 | Nie | `#C97F3B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-31` | W2 | Faroe Emerald Basalt — 3-Format Nature Pack | 3 | Nie | `#4E6E61` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-32` | W2 | Obsidian Bronze Topography — 3-Format OLED Desk Pack | 3 | Tak | `#A66A3C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-33` | W2 | Obsidian Gold Kintsugi — 4-Screen OLED Pack | 4 | Tak | `#C99E4E` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-34` | W2 | Rosé Pine Moon Cove — 4-Screen Dev Pack | 4 | Nie | `#C4A7E7` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-35` | W2 | Catppuccin Latte Plaster — 4-Screen Light Pack | 4 | Nie | `#8C8FA1` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-36` | W2 | Obsidian Amethyst Prism — 4-Screen OLED Pack | 4 | Tak | `#9666C9` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-37` | W2 | Liquid Glass Glacier Jade — 4-Screen Pack | 4 | Nie | `#6FA695` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-38` | W2 | Monokai Walnut Brutalist — 4-Screen Desk Pack | 4 | Nie | `#A87948` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-39` | W2 | Shin-Hanga Vermilion Harbor — 4-Screen Pack | 4 | Nie | `#B84435` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-40` | W2 | Pixel Art Coastal Viaduct — 4-Screen Pack | 4 | Nie | `#E0A458` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-41` | W2 | Abyssal Iridescent Nautilus — 4-Screen OLED | 4 | Tak | `#569EC9` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-42` | W2 | Braun Anodized Studio — 4-Screen Retro Pack | 4 | Nie | `#D44D36` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-43` | W3 | Velvet Burgundy Peony — 3-Screen OLED Pack | 3 | Tak | `#B5334C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-44` | W3 | One Dark Basalt Stacks — 3-Screen Dev Pack | 3 | Nie | `#61AFEF` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-45` | W3 | Blush Travertine Dusk — 3-Screen Light Pack | 3 | Nie | `#BF8F9B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-46` | W3 | Gouache Cypress Dawn — 3-Screen Cozy Pack | 3 | Nie | `#98A88C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-47` | W3 | Stealth Carbon & Copper — 3-Screen OLED Pack | 3 | Tak | `#B86E42` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-48` | W3 | Cassini Saturn Void — 3-Format OLED Rig Pack | 3 | Tak | `#C2AC88` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-49` | W3 | Stratosphere Dawn Horizon — 3-Format Flight Pack | 3 | Nie | `#7596B8` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-50` | W3 | Harbor Circuit Dusk — 3-Format Sim-Racing Pack | 3 | Nie | `#D4944A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-51` | W3 | Gruvbox Material Cedar — 3-Format Dev Pack | 3 | Nie | `#D8A657` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-52` | W3 | Obsidian Cobalt Bathymetry — 3-Format OLED Pack | 3 | Tak | `#5690D4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-53` | W1 | Ayu Mirage Slate Harbor — Complete Setup Pack | 5 | Nie | `#FFCC66` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-54` | W1 | Flexoki Ink & Parchment — Complete Setup Pack | 5 | Nie | `#CECDC3` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-55` | W1 | Oxocarbon Obsidian Cyan — Complete Setup Pack | 5 | Tak | `#33B1FF` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-56` | W1 | Vesuvius Basalt Obsidian — Complete Setup Pack | 5 | Tak | `#B86A3A` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-57` | W1 | Murano Emerald Glass OLED — Complete Setup Pack | 5 | Tak | `#2B9475` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-58` | W1 | Korean Hanok Rain Courtyard — Complete Setup Pack | 5 | Nie | `#C99156` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-59` | W1 | Art Deco Obsidian Brass — Complete Setup Pack | 5 | Tak | `#C7A258` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-60` | W1 | Orbital Elevator Dawn Limb — Complete Setup Pack | 5 | Tak | `#7AB4E0` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-61` | W3 | Zenburn Earth Olive Terrace — 4-Screen Dev Pack | 4 | Nie | `#7F9F7F` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-62` | W3 | Moonfly Midnight Sapphire — 4-Screen OLED Pack | 4 | Tak | `#80A0FF` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-63` | W3 | Shaker Smoked Oak & Linen — 4-Screen Light Pack | 4 | Nie | `#A69580` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-64` | W3 | Cycladic Limestone Shadow — 4-Screen Light Pack | 4 | Nie | `#526B87` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-65` | W3 | Atacama Radio Array Dusk — 4-Screen Space Pack | 4 | Nie | `#B87A62` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-66` | W3 | Minimal Zellige Shadow — 4-Screen Warm Pack | 4 | Nie | `#A86244` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-67` | W3 | Icelandic Mossy Lava Fog — 4-Screen Nature Pack | 4 | Nie | `#637551` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-68` | W3 | Swiss Timber Meadow Mist — 4-Screen Cozy Pack | 4 | Nie | `#6B5642` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-69` | W3 | Celadon Crackle Ceramic — 4-Screen Minimal Pack | 4 | Nie | `#85A697` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-70` | W3 | Titanium Horology Macro — 4-Screen OLED Pack | 4 | Tak | `#9AA3B0` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-71` | W3 | Brass Maritime Astrolabe — 4-Screen OLED Pack | 4 | Tak | `#BA924A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-72` | W3 | Herbarium Ginkgo Parchment — 4-Screen Light Pack | 4 | Nie | `#C4A05A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-73` | W3 | Midnight Vinyl & Tube Glow — 4-Screen OLED Pack | 4 | Tak | `#CC7832` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-74` | W3 | Santa Fe Adobe Twilight — 4-Screen Warm Pack | 4 | Nie | `#D99E89` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-75` | W3 | Abyssal Siphonophore OLED — 4-Screen Dark Pack | 4 | Tak | `#32A8B8` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-76` | W4 | Nordic Cedar Sauna Mist — 4-Screen Cozy Pack | 4 | Nie | `#B88D6B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-77` | W4 | Bauhaus Ochre & Charcoal — 4-Screen Design Pack | 4 | Nie | `#C48A3A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-78` | W4 | Fluted Frosted Mint Glass — 4-Screen Pack | 4 | Nie | `#7FB8A3` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-79` | W4 | Smoked Cobalt Prism — 4-Screen OLED Pack | 4 | Tak | `#4B82E0` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-80` | W4 | Kyoto Stone Lantern Moss — 4-Screen Japan Pack | 4 | Nie | `#E0B577` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-81` | W4 | Pastel Apricot Dune — 3-Screen Light Pack | 3 | Nie | `#D9A582` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-82` | W4 | Rainy Elevated Viaduct — 3-Screen Noir Pack | 3 | Nie | `#D99E5B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-83` | W4 | Brutalist Concrete Atrium — 3-Screen Arch Pack | 3 | Nie | `#B4B7BD` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-84` | W4 | Abyssal Glass Sponge — 3-Screen OLED Pack | 3 | Tak | `#4FAEC4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-85` | W4 | Saddle Leather & Slate — 3-Screen Desk Pack | 3 | Nie | `#A8663B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-86` | W4 | Matte Porcelain Wave — 3-Screen Light Pack | 3 | Nie | `#C4C1B8` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-87` | W4 | Copper Verdigris Wall — 3-Screen Tactile Pack | 3 | Nie | `#4D8278` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-88` | W4 | Rangefinder Brass & Leather — 3-Screen Retro | 3 | Nie | `#B59457` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-89` | W4 | Bookbindery Linen — 3-Screen Academia Pack | 3 | Nie | `#A68352` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-90` | W4 | Obsidian Solar Prominence — 3-Screen OLED | 3 | Tak | `#DB6B1F` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-91` | W4 | Wet Ardennes Forest Curve — 3-Format Sim Pack | 3 | Nie | `#C74838` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-92` | W4 | High Cloud Sea Sunset — 3-Format Flight Pack | 3 | Nie | `#D98E62` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-93` | W4 | Aero Wind Tunnel Carbon — 3-Format OLED Pack | 3 | Tak | `#6B859E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-94` | W4 | Mare Tranquillitatis — 3-Format OLED Pack | 3 | Tak | `#969BA4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-95` | W4 | Pixel Art Alpine Funicular — 3-Format Rig Pack | 3 | Nie | `#D6895E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-96` | W4 | Shin-Hanga Autumn Bridge — 3-Format Japan Pack | 3 | Nie | `#A6462E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-97` | W4 | Gouache Tuscan Hilltop — 3-Format Cozy Pack | 3 | Nie | `#BA8B57` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-98` | W4 | Pressed Eucalyptus Slate — 3-Format Minimal | 3 | Nie | `#5F7873` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-99` | W4 | Harbor Crane Blue Hour — 3-Format Noir Pack | 3 | Nie | `#4B6584` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-100` | W4 | Obsidian Titanium Isobars — 3-Format OLED | 3 | Tak | `#879099` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |

---

## 9. Checklista techniczna przed uruchomieniem sprzedaży

- [ ] Zweryfikować `node scripts/wallpaper-factory/generate-pack-bundles.mjs --dry-run` (`100` paczek, `380` masterów, `200` Pinów, zakres `$3–$9`).
- [ ] Wyrenderować lokalnie paczki z Fali 1 (`PS-PACK-01`–`17` oraz `PS-PACK-53`–`60` — komplet 20 flagowych + 5 komercyjnych), przepuścić przez [`scripts/qa-wallpaper.mjs`](scripts/qa-wallpaper.mjs) (w tym `--amoled` dla paczek AMOLED) i złożyć ZIP-y za pomocą `--emit-dir <folder-poza-repo>`.
- [ ] Wgrać ZIP-y do Lemon Squeezy / Ko-fi (nigdy nie commitować oryginałów do publicznego repo!).
- [ ] Utworzyć wpisy z podglądami ze znakiem wodnym w `src/content/premium/*.json` z aktywnym `buyUrl` i przełączyć `premiumEnabled: true` + `supportUrl` w [`src/site.config.mjs`](src/site.config.mjs).
- [ ] Uruchomić `npm run check && npm test && npm run build && npm run audit` (0 błędów) i wypchnąć na `main`.
