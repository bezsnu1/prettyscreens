# PrettyScreens.com — Launch & Monetization Kit (150 Multi-Device Setup Packs)

> **Data wygenerowania:** 2026-12-25 | **Branch:** `ag-demand-research`  
> **Skrypt bundlera:** [`scripts/wallpaper-factory/generate-pack-bundles.mjs`](scripts/wallpaper-factory/generate-pack-bundles.mjs) (testy: [`test/pack-bundler.test.mjs`](test/pack-bundler.test.mjs))  
> **Katalog sprzedażowy JSON (150 paczek, 570 masterów, 1 830 plików ZIP, 300 Pinów Pinterest):** [`scripts/wallpaper-factory/pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) (v3.0.0)  
> **12-miesięczny kalendarz dropów:** [`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md) + [`scripts/wallpaper-factory/editorial_calendar_12m.json`](scripts/wallpaper-factory/editorial_calendar_12m.json)  
> **Powiązany raport popytowy:** [`AG_DEMAND_INTELLIGENCE.md`](AG_DEMAND_INTELLIGENCE.md) | **Konfiguracja serwisu:** [`src/site.config.mjs`](src/site.config.mjs)

---

## 1. Architektura przychodu: od darmowego ruchu SEO/Pinterest do płatnych Setup Packs

`prettyscreens.com` ma kompletną infrastrukturę pod wielokanałową monetyzację (**107 poradników SEO**, **0 orphan pages**, **13 darmowych narzędzi przeglądarkowych zero-upload**, **3 000 zwalidowanych blueprintów**, **150 spójnych pakietów Multi-Device**, **12-miesięczny kalendarz Drip-Feed**), przy wyłączonych obecnie przełącznikach w [`src/site.config.mjs`](src/site.config.mjs) (`premiumEnabled: false`, `supportUrl: ''`, `affiliateTag: ''`, `adsenseClient: ''`).

| Filar | Platforma / Przełącznik | Kiedy włączyć | Szacowany model przychodu |
| :--- | :--- | :--- | :--- |
| **1. Multi-Device Setup Packs (Główny)** | **Lemon Squeezy** (`premiumEnabled: true` + `buyUrl`) | **Tydzień 1** (od pierwszych paczek Wave 1 / Stycznia) | `$4–$9` za paczkę + upsell `$15` (3-Pack) / `$49` (30 Flagship) / `$99` (150-Pack Studio Vault); VAT/podatki rozlicza Lemon Squeezy jako Merchant of Record |
| **2. Impulse Shop & Napiwki** | **Ko-fi Shop** (`supportUrl: 'https://ko-fi.com/...'`) | **Tydzień 1** (równolegle z Lemon Squeezy) | PWYW `$3+` / `$4+` / `$6+` dla paczek 3–5 formatowych + przycisk „Support” po pobraniu darmowej tapety |
| **3. Affiliate w 107 poradnikach** | **Amazon Associates** (`affiliateTag`) | **Tydzień 2** | Blok `RecommendedGear` (ramiona 49", kable DP 2.1 / HDMI 2.1, lightbary, kalibratory OLED, podstawki MagSafe) działa już automatycznie w poradnikach |
| **4. Reklamy display (lekki format)** | **Google AdSense** (`adsenseClient`) | **Gdy ruch > 10k sesji/mies.** | Zgody CMP gotowe w [`docs/CONSENT_CMP.md`](docs/CONSENT_CMP.md); nie włączać wcześniej, żeby nie obniżać konwersji pierwszych paczek |

---

## 2. Jak korzystać z automatycznego bundlera (`generate-pack-bundles.mjs`)

Skrypt [`scripts/wallpaper-factory/generate-pack-bundles.mjs`](scripts/wallpaper-factory/generate-pack-bundles.mjs) przekształca wszystkie **150 Setup Packs** z [`bestseller_blueprints.json`](scripts/wallpaper-factory/bestseller_blueprints.json) (v5.0.0) w gotowy katalog sprzedażowy bez ręcznego pisania opisów, licencji czy palet:

```bash
# 1. Walidacja w pamięci bez zapisu plików (szybki podgląd metryk)
node scripts/wallpaper-factory/generate-pack-bundles.mjs --dry-run

# 2. Wygenerowanie/odświeżenie katalogu sprzedażowego JSON w repozytorium
node scripts/wallpaper-factory/generate-pack-bundles.mjs

# 3. Wygenerowanie lokalnych folderów produkcyjnych (POZA repozytorium!) gotowych do wrzucenia wyrenderowanych PNG i spakowania w ZIP
node scripts/wallpaper-factory/generate-pack-bundles.mjs --emit-dir /sciezka/poza-repo/staging-packs
```

Dla każdej ze **150 paczek** tryb `--emit-dir` tworzy kompletną strukturę ZIP (oryginały PNG trzymaj zawsze poza publicznym repozytorium!):
- `00-Palette-and-License/LICENSE-PERSONAL.txt` — spersonalizowana licencja użytku osobistego z SKU paczki,
- `00-Palette-and-License/README-SETUP.txt` — instrukcja ustawienia dla iOS/Android, Windows 11, macOS Spaces oraz Dual/Triple Bezel Splits,
- `00-Palette-and-License/DESK-SYNC-HEX.txt` i `palette.json` — dokładne kody HEX + RGB dla Govee, Philips Hue, WLED, Windows Accent i motywów IDE,
- `_storefront-copy/LEMON-SQUEEZY-LISTING.md` & `KOFI-LISTING.md` — gotowe opisy produktowe Markdown,
- `_storefront-copy/PINTEREST-PINS.json` — 2 unikalne Piny (`1000×1500` 2:3) z tytułami, opisami SEO, alt textem, docelową tablicą i hashtagami,
- `_storefront-copy/MANIFEST.json` — dokładna lista plików PNG do weryfikacji przed kompresją ZIP.

---

## 3. Strategia cenowa (`$3–$9`) i drabinka upsell (AOV Booster)

### 3.1. Cennik pojedynczych paczek (150 paczek)

| Poziom paczki | Liczba paczek | Formaty w paczce | Cena Launch (Lemon Squeezy) | Cena Regular (Lemon Squeezy) | Ko-fi PWYW (min.) |
| :--- | :---: | :--- | :---: | :---: | :---: |
| **3-Format Focused Setup Pack** | **60** | 3 natywne formaty (`9:16 + 16:9 + 32:9` lub `16:9 + 32:9 + 48:9`) + bonusy | **`$4`** | **`$5`** | **`$3+`** |
| **4-Format Multi-Device Pack** | **60** | 4 natywne formaty (`9:16 + 16:9 + 21:9 + 32:9`) + bonusy | **`$5`** | **`$7`** | **`$4+`** |
| **5-Format Flagship Complete Pack** | **30** | Wszystkie 5 formatów (`9:16` → `48:9` `7680×1440`) + wszystkie splity | **`$7`** | **`$9`** | **`$6+`** |

- **Średnia cena Launch:** `$5,00` | **Średnia cena Regular:** `$6,60` | **Łączna wartość katalogu detalicznego (150 szt.):** **`$990`**.
- **Kod rabatowy startowy:** `SETUP20` (`-20%` w pierwszych 14 dniach po starcie lub dla gości z darmowych narzędzi).

### 3.2. Pakiety zbiorcze i Order Bump (Lemon Squeezy)

| Pakiet zbiorczy | Cena | Wartość detaliczna | Oszczędność | Rola w lejku |
| :--- | :---: | :---: | :---: | :--- |
| **Curated 3-Pack Bundle (Pick Any 3)** | **`$15`** | `$21` | `-29%` | Domyślny wariant #2 w karcie produktu (1 dzień + 1 noc OLED + 1 weekend) |
| **Complete 30-Pack Flagship Collection (150 masterów)** | **`$49`** | `$270` | `-82%` | Order Bump / Upsell po zakupie pojedynczej paczki (wszystkie 30 flagowych paczek 5-formatowych) |
| **PrettyScreens Complete 150-Pack Studio Vault (570 masterów)** | **`$99`** | `$990` | `-90%` | Kotwica cenowa („lifetime studio archive”) pod Black Friday / Q4 oraz kolekcjonerów |

---

## 4. Checklista uruchomienia: Lemon Squeezy + Ko-fi + `prettyscreens.com`

### Krok 1 — Lemon Squeezy (Merchant of Record — zero ręcznego rozliczania VAT UE/US)
1. Załóż konto na `lemonsqueezy.com`, utwórz sklep **PrettyScreens Studio** i dokończ weryfikację wypłat.
2. Włącz **Tax-inclusive pricing** (automatyczne rozliczenia VAT/Sales Tax po stronie MoR).
3. Dla każdej paczki wklej `product_name`, `markdown_description` i `tags` z `pack_catalog_ready.json` (lub `_storefront-copy/LEMON-SQUEEZY-LISTING.md`), dodaj wariant 3-Pack (`$15`), wgraj lokalnie spakowany ZIP (poza repozytorium!) i ustaw Order Bump na **Complete 30-Pack Flagship Collection (`$49`)**.
4. W repozytorium `prettyscreens` (zgodnie z [`docs/PREMIUM.md`](docs/PREMIUM.md)) wygeneruj podglądy ze znakiem wodnym (`npm run premium:preview`), zapisz `src/content/premium/<slug>.json` z `buyUrl`, włącz `premiumEnabled: true` w [`src/site.config.mjs`](src/site.config.mjs) i wypchnij po zielonym buildzie.

### Krok 2 — Ko-fi Shop & przycisk wsparcia
1. Utwórz `ko-fi.com/prettyscreens`, połącz Stripe/PayPal i dodaj paczki PWYW (`$3+` / `$4+` / `$6+`) z opisów `storefront.kofi.markdown_description`.
2. Ustaw `supportUrl: 'https://ko-fi.com/prettyscreens'` w [`src/site.config.mjs`](src/site.config.mjs).

### Krok 3 — Lejek Free Lead Magnet → Tool → Paid Pack
Dla każdej ze **150 paczek** `pack_catalog_ready.json` wskazuje dokładny darmowy lead magnet (`funnel.free_lead_magnet_slug`) oraz narzędzie-mostek (`funnel.primary_tool_url`). Pełny 12-miesięczny plan publikacji (3–4 paczki w każdy piątek, 12–13 paczek/miesiąc) znajduje się w [`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md).

---

## 5. Licencja Użytku Osobistego (`LICENSE-PERSONAL.txt`)

Każdy ZIP zawiera jednolity plik `LICENSE-PERSONAL.txt` (PrettyScreens Personal Multi-Device License v1.0): nieograniczone użycie osobiste na wszystkich własnych telefonach, laptopach i stanowiskach wielomonitorowych; zakaz odsprzedaży, redystrybucji plików, druku komercyjnego, NFT i użycia w zbiorach treningowych AI.

---

## 6. Strategia dystrybucji Pinterest (300 gotowych Pinów) i Reddit

- **Pinterest:** `pack_catalog_ready.json` zawiera **300 w pełni unikalnych Pinów** (2 kąty komunikacyjne × 150 paczek: `setup-pack-hero` → darmowy lead magnet oraz `amoled-lock-screen` / `dual-bezel-safe` / `triple-bezel-safe` / `desk-palette` → darmowe narzędzie). W rytmie rocznym ([`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md)) daje to `24–26` Pinów paczkowych miesięcznie + stały dopływ Pinów z 13 kanałów RSS.
- **Reddit:** zasada 90% darmowej wartości / 10% miękkiej wzmianki (wyłącznie tam, gdzie regulamin subreddita zezwala na link w komentarzu; na `r/Amoledbackgrounds` publikuj wyłącznie materiały własne/fotograficzne/proceduralne zweryfikowane przez `/tools/amoled-black-checker/`).

---

## 7. Fale wdrożeniowe katalogu (`by_launch_wave`: 38 / 38 / 38 / 36) i cykl roczny

W katalogu [`pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) paczki podzielono na **4 fale produkcyjne** (`38 / 38 / 38 / 36`, przy czym **wszystkie 30 paczek flagowych 5-formatowych** ma priorytet Fali 1 pod natychmiastowy start *30-Pack Flagship Collection `$49`*), a szczegółowe rozłożenie na **12 miesięcy × 48 tygodni** (z dopasowaniem do premier Galaxy S Ultra, WWDC, iPhone Pro i Black Friday 49" G9) zawiera [`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md).

---

## 8. Pełny katalog wszystkich 150 paczek gotowych do sprzedaży (`pack_catalog_ready.json`)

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
| `PS-PACK-18` | W1 | Prussian Indigo Woodblock — 4-Screen Japan Pack | 4 | Nie | `#4E7599` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-19` | W1 | Rainy Botanical Study — 4-Screen Dark Academia Pack | 4 | Nie | `#C78E44` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-20` | W1 | Swiss Bauhaus Cobalt & Slate — 4-Screen Design Pack | 4 | Nie | `#234FA8` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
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
| `PS-PACK-43` | W2 | Velvet Burgundy Peony — 3-Screen OLED Pack | 3 | Tak | `#B5334C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-44` | W2 | One Dark Basalt Stacks — 3-Screen Dev Pack | 3 | Nie | `#61AFEF` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-45` | W2 | Blush Travertine Dusk — 3-Screen Light Pack | 3 | Nie | `#BF8F9B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-46` | W2 | Gouache Cypress Dawn — 3-Screen Cozy Pack | 3 | Nie | `#98A88C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-47` | W2 | Stealth Carbon & Copper — 3-Screen OLED Pack | 3 | Tak | `#B86E42` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-48` | W2 | Cassini Saturn Void — 3-Format OLED Rig Pack | 3 | Tak | `#C2AC88` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-49` | W2 | Stratosphere Dawn Horizon — 3-Format Flight Pack | 3 | Nie | `#7596B8` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-50` | W2 | Harbor Circuit Dusk — 3-Format Sim-Racing Pack | 3 | Nie | `#D4944A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-51` | W2 | Gruvbox Material Cedar — 3-Format Dev Pack | 3 | Nie | `#D8A657` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-52` | W2 | Obsidian Cobalt Bathymetry — 3-Format OLED Pack | 3 | Tak | `#5690D4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-53` | W1 | Ayu Mirage Slate Harbor — Complete Setup Pack | 5 | Nie | `#FFCC66` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-54` | W1 | Flexoki Ink & Parchment — Complete Setup Pack | 5 | Nie | `#CECDC3` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-55` | W1 | Oxocarbon Obsidian Cyan — Complete Setup Pack | 5 | Tak | `#33B1FF` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-56` | W1 | Vesuvius Basalt Obsidian — Complete Setup Pack | 5 | Tak | `#B86A3A` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-57` | W1 | Murano Emerald Glass OLED — Complete Setup Pack | 5 | Tak | `#2B9475` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-58` | W1 | Korean Hanok Rain Courtyard — Complete Setup Pack | 5 | Nie | `#C99156` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-59` | W1 | Art Deco Obsidian Brass — Complete Setup Pack | 5 | Tak | `#C7A258` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-60` | W1 | Orbital Elevator Dawn Limb — Complete Setup Pack | 5 | Tak | `#7AB4E0` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-61` | W2 | Zenburn Earth Olive Terrace — 4-Screen Dev Pack | 4 | Nie | `#7F9F7F` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-62` | W2 | Moonfly Midnight Sapphire — 4-Screen OLED Pack | 4 | Tak | `#80A0FF` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-63` | W2 | Shaker Smoked Oak & Linen — 4-Screen Light Pack | 4 | Nie | `#A69580` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-64` | W2 | Cycladic Limestone Shadow — 4-Screen Light Pack | 4 | Nie | `#526B87` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-65` | W2 | Atacama Radio Array Dusk — 4-Screen Space Pack | 4 | Nie | `#B87A62` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-66` | W2 | Minimal Zellige Shadow — 4-Screen Warm Pack | 4 | Nie | `#A86244` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-67` | W3 | Icelandic Mossy Lava Fog — 4-Screen Nature Pack | 4 | Nie | `#637551` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-68` | W3 | Swiss Timber Meadow Mist — 4-Screen Cozy Pack | 4 | Nie | `#6B5642` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-69` | W3 | Celadon Crackle Ceramic — 4-Screen Minimal Pack | 4 | Nie | `#85A697` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-70` | W3 | Titanium Horology Macro — 4-Screen OLED Pack | 4 | Tak | `#9AA3B0` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-71` | W3 | Brass Maritime Astrolabe — 4-Screen OLED Pack | 4 | Tak | `#BA924A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-72` | W3 | Herbarium Ginkgo Parchment — 4-Screen Light Pack | 4 | Nie | `#C4A05A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-73` | W3 | Midnight Vinyl & Tube Glow — 4-Screen OLED Pack | 4 | Tak | `#CC7832` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-74` | W3 | Santa Fe Adobe Twilight — 4-Screen Warm Pack | 4 | Nie | `#D99E89` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-75` | W3 | Abyssal Siphonophore OLED — 4-Screen Dark Pack | 4 | Tak | `#32A8B8` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-76` | W3 | Nordic Cedar Sauna Mist — 4-Screen Cozy Pack | 4 | Nie | `#B88D6B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-77` | W3 | Bauhaus Ochre & Charcoal — 4-Screen Design Pack | 4 | Nie | `#C48A3A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-78` | W3 | Fluted Frosted Mint Glass — 4-Screen Pack | 4 | Nie | `#7FB8A3` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-79` | W3 | Smoked Cobalt Prism — 4-Screen OLED Pack | 4 | Tak | `#4B82E0` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-80` | W3 | Kyoto Stone Lantern Moss — 4-Screen Japan Pack | 4 | Nie | `#E0B577` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-81` | W3 | Pastel Apricot Dune — 3-Screen Light Pack | 3 | Nie | `#D9A582` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-82` | W3 | Rainy Elevated Viaduct — 3-Screen Noir Pack | 3 | Nie | `#D99E5B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-83` | W3 | Brutalist Concrete Atrium — 3-Screen Arch Pack | 3 | Nie | `#B4B7BD` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-84` | W3 | Abyssal Glass Sponge — 3-Screen OLED Pack | 3 | Tak | `#4FAEC4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-85` | W3 | Saddle Leather & Slate — 3-Screen Desk Pack | 3 | Nie | `#A8663B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-86` | W3 | Matte Porcelain Wave — 3-Screen Light Pack | 3 | Nie | `#C4C1B8` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-87` | W3 | Copper Verdigris Wall — 3-Screen Tactile Pack | 3 | Nie | `#4D8278` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-88` | W3 | Rangefinder Brass & Leather — 3-Screen Retro | 3 | Nie | `#B59457` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-89` | W3 | Bookbindery Linen — 3-Screen Academia Pack | 3 | Nie | `#A68352` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-90` | W3 | Obsidian Solar Prominence — 3-Screen OLED | 3 | Tak | `#DB6B1F` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-91` | W3 | Wet Ardennes Forest Curve — 3-Format Sim Pack | 3 | Nie | `#C74838` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-92` | W3 | High Cloud Sea Sunset — 3-Format Flight Pack | 3 | Nie | `#D98E62` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-93` | W3 | Aero Wind Tunnel Carbon — 3-Format OLED Pack | 3 | Tak | `#6B859E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-94` | W3 | Mare Tranquillitatis — 3-Format OLED Pack | 3 | Tak | `#969BA4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-95` | W3 | Pixel Art Alpine Funicular — 3-Format Rig Pack | 3 | Nie | `#D6895E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-96` | W3 | Shin-Hanga Autumn Bridge — 3-Format Japan Pack | 3 | Nie | `#A6462E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-97` | W3 | Gouache Tuscan Hilltop — 3-Format Cozy Pack | 3 | Nie | `#BA8B57` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-98` | W3 | Pressed Eucalyptus Slate — 3-Format Minimal | 3 | Nie | `#5F7873` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-99` | W3 | Harbor Crane Blue Hour — 3-Format Noir Pack | 3 | Nie | `#4B6584` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-100` | W3 | Obsidian Titanium Isobars — 3-Format OLED | 3 | Tak | `#879099` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-101` | W1 | Poimandres Teal Obsidian — Complete Setup Pack | 5 | Tak | `#5DE4C7` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-102` | W1 | Vesper Espresso Amber — Complete Setup Pack | 5 | Tak | `#FFC799` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-103` | W1 | Nightfox Dusk Harbor — Complete Setup Pack | 5 | Nie | `#719CD6` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-104` | W1 | Horizon Coral Obsidian — Complete Setup Pack | 5 | Tak | `#E95678` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-105` | W1 | Palenight Indigo Courtyard — Complete Setup Pack | 5 | Nie | `#C792EA` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-106` | W1 | Carrara Marble & Bronze — Complete Setup Pack | 5 | Nie | `#8B6D4B` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-107` | W1 | Murano Ruby Fluted OLED — Complete Setup Pack | 5 | Tak | `#A61C34` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-108` | W1 | Kyoto Shoji Bamboo Dawn — Complete Setup Pack | 5 | Nie | `#A9B59E` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-109` | W1 | Carina Emerald Pillar OLED — Complete Setup Pack | 5 | Tak | `#2B8C74` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-110` | W1 | Bauhaus Vermilion Linen — Complete Setup Pack | 5 | Nie | `#C8422B` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-111` | W3 | Kanagawa Lotus Parchment — 4-Screen Dev Pack | 4 | Nie | `#4D699B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-112` | W3 | Nordic Birch Slat Calm — 4-Screen Light Pack | 4 | Nie | `#CCB99A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-113` | W3 | Obsidian Malachite Vein — 4-Screen OLED Pack | 4 | Tak | `#268766` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-114` | W3 | Obsidian Rose-Gold Arc — 4-Screen OLED Pack | 4 | Tak | `#C88D88` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-115` | W4 | Liquid Glass Lavender Wave — 4-Screen Pack | 4 | Nie | `#B39DDB` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-116` | W4 | Liquid Glass Terracotta — 4-Screen Pack | 4 | Nie | `#D28B6A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-117` | W4 | Lisbon Limestone Shadow — 4-Screen Light Pack | 4 | Nie | `#3B6491` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-118` | W4 | Dolomites Autumn Meadow — 4-Screen Nature Pack | 4 | Nie | `#D9A75A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-119` | W4 | Highland Heather Mist — 4-Screen Nature Pack | 4 | Nie | `#7A6388` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-120` | W4 | Abyssal Comb Jelly OLED — 4-Screen Dark Pack | 4 | Tak | `#2E95D3` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-121` | W4 | Analog Walnut Tape Deck — 4-Screen Retro Pack | 4 | Nie | `#D69A52` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-122` | W4 | Herbarium Maidenhair Vellum — 4-Screen Light Pack | 4 | Nie | `#5E7255` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-123` | W4 | Shin-Hanga Indigo Marsh — 4-Screen Japan Pack | 4 | Nie | `#54739A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-124` | W4 | Pixel Art Rainy Greenhouse — 4-Screen Pack | 4 | Nie | `#82B384` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-125` | W4 | Brass Observatory Study — 4-Screen Academia Pack | 4 | Nie | `#C58E49` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-126` | W4 | Rosé Pine Dawn Sandstone — 4-Screen Dev Pack | 4 | Nie | `#D7827E` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-127` | W4 | Obsidian Citrine Fluted — 4-Screen OLED Pack | 4 | Tak | `#D4921E` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-128` | W4 | Oaxaca Limewash Arch — 4-Screen Warm Pack | 4 | Nie | `#B85A42` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-129` | W4 | Gouache Citrus Terrace — 4-Screen Cozy Pack | 4 | Nie | `#5E8255` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-130` | W4 | Forged Titanium Grid — 4-Screen OLED Pack | 4 | Tak | `#5E6670` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-131` | W4 | Everforest Sage Valley — 3-Screen Dev Pack | 3 | Nie | `#93B259` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-132` | W4 | Crimson Calla Noir — 3-Screen OLED Pack | 3 | Tak | `#A82235` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-133` | W4 | Smoked Plum Fluted Glass — 3-Screen Pack | 3 | Nie | `#9E7BB0` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-134` | W4 | Honed Terrazzo & Brass — 3-Screen Light Pack | 3 | Nie | `#B8965A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-135` | W4 | Europa Orbital Limb — 3-Screen OLED Pack | 3 | Tak | `#7CA6CC` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-136` | W4 | Modular Patch Matrix — 3-Screen Retro Pack | 3 | Nie | `#C9563C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-137` | W4 | Kyoto Wet Slate Eaves — 3-Screen Japan Pack | 3 | Nie | `#D9A76A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-138` | W4 | Sage Paper Topography — 3-Screen Light Pack | 3 | Nie | `#7A9677` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-139` | W4 | Obsidian Orchid Silk — 3-Screen OLED Pack | 3 | Tak | `#B8558F` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-140` | W4 | Midnight Tunnel GT — 3-Screen Auto Pack | 3 | Nie | `#C97B32` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-141` | W4 | Twilight Esses Circuit — 3-Format Sim Pack | 3 | Nie | `#BF4E47` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-142` | W4 | Austral Ridge Flight Deck — 3-Format Flight | 3 | Nie | `#6E95BA` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-143` | W4 | Orbital Ring Station — 3-Format OLED Pack | 3 | Tak | `#E0B472` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-144` | W4 | Emerald Trench Isobars — 3-Format OLED Pack | 3 | Tak | `#2E9970` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-145` | W4 | Tokyo Night Storm Docks — 3-Format Dev Pack | 3 | Nie | `#7AA2F7` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-146` | W4 | Gruvbox Redrock Overlook — 3-Format Dev Pack | 3 | Nie | `#D65D0E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-147` | W4 | Pixel Art Twilight Ferry — 3-Format Rig Pack | 3 | Nie | `#D98C6C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-148` | W4 | Shin-Hanga Bamboo River — 3-Format Japan Pack | 3 | Nie | `#698C78` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-149` | W4 | Gouache Coastal Headland — 3-Format Cozy Pack | 3 | Nie | `#4A738C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-150` | W4 | Terracotta Court Colonnade — 3-Format Sports | 3 | Nie | `#C25E3F` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |

---

## 9. Checklista techniczna przed uruchomieniem sprzedaży

- [ ] Zweryfikować `node scripts/wallpaper-factory/generate-pack-bundles.mjs --dry-run` (`150` paczek, `570` masterów, `300` Pinów, zakres `$3–$9`).
- [ ] Zweryfikować `node scripts/wallpaper-factory/generate-editorial-calendar.mjs --dry-run` (`3 000` blueprintów, `150` paczek, `100` poradników, `12` miesięcy × `250` szt.).
- [ ] Wyrenderować lokalnie paczki ze Stycznia (`editorial_calendar_12m.json`), przepuścić przez [`scripts/qa-wallpaper.mjs`](scripts/qa-wallpaper.mjs) i złożyć ZIP-y za pomocą `--emit-dir <folder-poza-repo>`.
- [ ] Wgrać ZIP-y do Lemon Squeezy / Ko-fi (nigdy nie commitować oryginałów do publicznego repo!).
- [ ] Utworzyć wpisy w `src/content/premium/*.json` z aktywnym `buyUrl`, włączyć `premiumEnabled: true` + `supportUrl` w [`src/site.config.mjs`](src/site.config.mjs) i uruchomić `npm run check && npm test && npm run build && npm run audit`.
