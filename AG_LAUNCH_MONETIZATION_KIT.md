# PrettyScreens.com — Launch & Monetization Kit (250 Multi-Device Setup Packs)

> **Data wygenerowania:** 2026-12-25 | **Branch:** `ag-demand-research`  
> **Skrypt bundlera:** [`scripts/wallpaper-factory/generate-pack-bundles.mjs`](scripts/wallpaper-factory/generate-pack-bundles.mjs) (testy: [`test/pack-bundler.test.mjs`](test/pack-bundler.test.mjs))  
> **Katalog sprzedażowy JSON (250 paczek, 950 masterów, 3 050 plików ZIP, 500 Pinów Pinterest):** [`scripts/wallpaper-factory/pack_catalog_ready.json`](scripts/wallpaper-factory/pack_catalog_ready.json) (v4.0.0)  
> **12-miesięczny kalendarz dropów:** [`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md) + [`scripts/wallpaper-factory/editorial_calendar_12m.json`](scripts/wallpaper-factory/editorial_calendar_12m.json)  
> **Social Viral & Copywriting Kit:** [`AG_SOCIAL_GROWTH_ENGINE.md`](AG_SOCIAL_GROWTH_ENGINE.md) | **Raport popytowy:** [`AG_DEMAND_INTELLIGENCE.md`](AG_DEMAND_INTELLIGENCE.md)

---

## 1. Architektura przychodu: od darmowego ruchu SEO/Pinterest/Social do płatnych Setup Packs

`prettyscreens.com` posiada pełną architekturę monetyzacji (**100 poradników SEO**, **0 orphan pages**, **13 darmowych narzędzi zero-upload**, **5 000 zwalidowanych blueprintów**, **250 spójnych pakietów Multi-Device**, **12-miesięczny kalendarz Drip-Feed** oraz **60 scenariuszy Social Growth**), przy wyłączonych obecnie przełącznikach w [`src/site.config.mjs`](src/site.config.mjs) (`premiumEnabled: false`, `supportUrl: ''`, `affiliateTag: ''`, `adsenseClient: ''`).

| Filar | Platforma / Przełącznik | Kiedy włączyć | Szacowany model przychodu |
| :--- | :--- | :--- | :--- |
| **1. Multi-Device Setup Packs (Główny)** | **Lemon Squeezy** (`premiumEnabled: true` + `buyUrl`) | **Tydzień 1** | `$4–$9` za paczkę + upsell `$15` (3-Pack) / `$69` (50 Flagship) / `$149` (250-Pack Studio Vault); VAT rozlicza MoR Lemon Squeezy |
| **2. Impulse Shop & Napiwki** | **Ko-fi Shop** (`supportUrl`) | **Tydzień 1** | PWYW `$3+` / `$4+` / `$6+` dla paczek 3–5 formatowych + przycisk „Support” po darmowym pobraniu |
| **3. Affiliate w 100 poradnikach** | **Amazon Associates** (`affiliateTag`) | **Tydzień 2** | Blok `RecommendedGear` w 100 poradnikach (ramiona 49", DP 2.1, lightbary, OLED, MagSafe) |
| **4. Reklamy display (lekki format)** | **Google AdSense** (`adsenseClient`) | **Gdy ruch > 10k sesji/mies.** | Zgody CMP gotowe w [`docs/CONSENT_CMP.md`](docs/CONSENT_CMP.md) |

---

## 2. Jak korzystać z automatycznego bundlera (`generate-pack-bundles.mjs`)

```bash
node scripts/wallpaper-factory/generate-pack-bundles.mjs --dry-run
node scripts/wallpaper-factory/generate-pack-bundles.mjs
node scripts/wallpaper-factory/generate-pack-bundles.mjs --emit-dir /sciezka/poza-repo/staging-packs
```

Dla każdej z **250 paczek** tryb `--emit-dir` buduje kompletną strukturę ZIP (oryginały PNG trzymaj zawsze poza publicznym repozytorium!): `LICENSE-PERSONAL.txt`, `README-SETUP.txt`, `DESK-SYNC-HEX.txt`, `palette.json`, `LEMON-SQUEEZY-LISTING.md`, `KOFI-LISTING.md`, `PINTEREST-PINS.json` i `MANIFEST.json`.

---

## 3. Strategia cenowa (`$3–$9`) i drabinka upsell (AOV Booster)

### 3.1. Cennik pojedynczych paczek (250 paczek)

| Poziom paczki | Liczba paczek | Formaty w paczce | Cena Launch (Lemon Squeezy) | Cena Regular (Lemon Squeezy) | Ko-fi PWYW (min.) |
| :--- | :---: | :--- | :---: | :---: | :---: |
| **3-Format Focused Setup Pack** | **100** | 3 natywne formaty (`9:16 + 16:9 + 32:9` lub `16:9 + 32:9 + 48:9`) + bonusy | **`$4`** | **`$5`** | **`$3+`** |
| **4-Format Multi-Device Pack** | **100** | 4 natywne formaty (`9:16 + 16:9 + 21:9 + 32:9`) + bonusy | **`$5`** | **`$7`** | **`$4+`** |
| **5-Format Flagship Complete Pack** | **50** | Wszystkie 5 formatów (`9:16` → `48:9` `7680×1440`) + wszystkie splity | **`$7`** | **`$9`** | **`$6+`** |

- **Średnia cena Launch:** `$5,00` | **Średnia cena Regular:** `$6,60` | **Łączna wartość katalogu detalicznego (250 szt.):** **`$1 650`**.
- **Kod rabatowy startowy:** `SETUP20` (`-20%`). Gotowy copywriting stron sprzedażowych i 5-mailowa sekwencja powitalna znajdują się w [`AG_SOCIAL_GROWTH_ENGINE.md`](AG_SOCIAL_GROWTH_ENGINE.md).

### 3.2. Pakiety zbiorcze i Order Bump (Lemon Squeezy)

| Pakiet zbiorczy | Cena | Wartość detaliczna | Oszczędność | Rola w lejku |
| :--- | :---: | :---: | :---: | :--- |
| **Curated 3-Pack Bundle (Pick Any 3)** | **`$15`** | `$21` | `-29%` | Domyślny wariant #2 w karcie produktu (1 dzień + 1 noc OLED + 1 weekend) |
| **Complete 50-Pack Flagship Collection (250 masterów)** | **`$69`** | `$450` | `-85%` | Order Bump / Upsell po zakupie pojedynczej paczki (wszystkie 50 flagowych paczek 5-formatowych) |
| **PrettyScreens Complete 250-Pack Studio Vault (950 masterów)** | **`$149`** | `$1 650` | `-91%` | Kotwica cenowa („lifetime studio archive”) pod Black Friday / Q4 oraz kolekcjonerów |

---

## 4. Dystrybucja Pinterest (500 Pinów), Social (60 Hooków) i fale wdrożeniowe

- **Pinterest:** `pack_catalog_ready.json` zawiera **500 w pełni unikalnych Pinów** (2 kąty komunikacyjne × 250 paczek, 0 duplikatów tytułów), zharmonizowanych z [`AG_12M_DROP_CALENDAR.md`](AG_12M_DROP_CALENDAR.md) (`40–42` Piny paczkowe miesięcznie + 13 kanałów RSS).
- **Fale wdrożeniowe (`by_launch_wave`):** `63 / 63 / 63 / 61` (wszystkie **50 flagowych paczek 5-formatowych** w Fali 1 pod start *50-Pack Flagship Collection `$69`*).
- **TikTok / YouTube Shorts / Reddit / Email:** gotowe szablony w [`AG_SOCIAL_GROWTH_ENGINE.md`](AG_SOCIAL_GROWTH_ENGINE.md).

---

## 5. Pełny katalog wszystkich 250 paczek gotowych do sprzedaży (`pack_catalog_ready.json`)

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
| `PS-PACK-21` | W1 | Abyssal Sapphire Medusae — 4-Screen OLED Pack | 4 | Tak | `#4EA8DE` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-22` | W1 | Alpine Silver Grand Tourer — 4-Screen Auto Pack | 4 | Nie | `#C8CDD4` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-23` | W1 | Solarized Petrol Dunes — 3-Screen Dev Pack | 3 | Nie | `#B58900` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-24` | W1 | Stealth Titanium Louvers — 3-Screen OLED Pack | 3 | Tak | `#D6B68C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-25` | W1 | Gouache Coastal Dusk Tram — 3-Screen Cozy Pack | 3 | Nie | `#E0A15A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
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
| `PS-PACK-67` | W2 | Icelandic Mossy Lava Fog — 4-Screen Nature Pack | 4 | Nie | `#637551` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-68` | W2 | Swiss Timber Meadow Mist — 4-Screen Cozy Pack | 4 | Nie | `#6B5642` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-69` | W2 | Celadon Crackle Ceramic — 4-Screen Minimal Pack | 4 | Nie | `#85A697` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-70` | W2 | Titanium Horology Macro — 4-Screen OLED Pack | 4 | Tak | `#9AA3B0` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-71` | W2 | Brass Maritime Astrolabe — 4-Screen OLED Pack | 4 | Tak | `#BA924A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-72` | W2 | Herbarium Ginkgo Parchment — 4-Screen Light Pack | 4 | Nie | `#C4A05A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-73` | W2 | Midnight Vinyl & Tube Glow — 4-Screen OLED Pack | 4 | Tak | `#CC7832` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-74` | W2 | Santa Fe Adobe Twilight — 4-Screen Warm Pack | 4 | Nie | `#D99E89` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-75` | W2 | Abyssal Siphonophore OLED — 4-Screen Dark Pack | 4 | Tak | `#32A8B8` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-76` | W2 | Nordic Cedar Sauna Mist — 4-Screen Cozy Pack | 4 | Nie | `#B88D6B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-77` | W2 | Bauhaus Ochre & Charcoal — 4-Screen Design Pack | 4 | Nie | `#C48A3A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-78` | W2 | Fluted Frosted Mint Glass — 4-Screen Pack | 4 | Nie | `#7FB8A3` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-79` | W2 | Smoked Cobalt Prism — 4-Screen OLED Pack | 4 | Tak | `#4B82E0` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-80` | W2 | Kyoto Stone Lantern Moss — 4-Screen Japan Pack | 4 | Nie | `#E0B577` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-81` | W2 | Pastel Apricot Dune — 3-Screen Light Pack | 3 | Nie | `#D9A582` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-82` | W2 | Rainy Elevated Viaduct — 3-Screen Noir Pack | 3 | Nie | `#D99E5B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-83` | W2 | Brutalist Concrete Atrium — 3-Screen Arch Pack | 3 | Nie | `#B4B7BD` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-84` | W2 | Abyssal Glass Sponge — 3-Screen OLED Pack | 3 | Tak | `#4FAEC4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-85` | W2 | Saddle Leather & Slate — 3-Screen Desk Pack | 3 | Nie | `#A8663B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-86` | W2 | Matte Porcelain Wave — 3-Screen Light Pack | 3 | Nie | `#C4C1B8` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-87` | W2 | Copper Verdigris Wall — 3-Screen Tactile Pack | 3 | Nie | `#4D8278` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-88` | W2 | Rangefinder Brass & Leather — 3-Screen Retro | 3 | Nie | `#B59457` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-89` | W2 | Bookbindery Linen — 3-Screen Academia Pack | 3 | Nie | `#A68352` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-90` | W2 | Obsidian Solar Prominence — 3-Screen OLED | 3 | Tak | `#DB6B1F` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-91` | W2 | Wet Ardennes Forest Curve — 3-Format Sim Pack | 3 | Nie | `#C74838` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-92` | W2 | High Cloud Sea Sunset — 3-Format Flight Pack | 3 | Nie | `#D98E62` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-93` | W2 | Aero Wind Tunnel Carbon — 3-Format OLED Pack | 3 | Tak | `#6B859E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-94` | W2 | Mare Tranquillitatis — 3-Format OLED Pack | 3 | Tak | `#969BA4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-95` | W2 | Pixel Art Alpine Funicular — 3-Format Rig Pack | 3 | Nie | `#D6895E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-96` | W2 | Shin-Hanga Autumn Bridge — 3-Format Japan Pack | 3 | Nie | `#A6462E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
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
| `PS-PACK-115` | W3 | Liquid Glass Lavender Wave — 4-Screen Pack | 4 | Nie | `#B39DDB` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-116` | W3 | Liquid Glass Terracotta — 4-Screen Pack | 4 | Nie | `#D28B6A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-117` | W3 | Lisbon Limestone Shadow — 4-Screen Light Pack | 4 | Nie | `#3B6491` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-118` | W3 | Dolomites Autumn Meadow — 4-Screen Nature Pack | 4 | Nie | `#D9A75A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-119` | W3 | Highland Heather Mist — 4-Screen Nature Pack | 4 | Nie | `#7A6388` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-120` | W3 | Abyssal Comb Jelly OLED — 4-Screen Dark Pack | 4 | Tak | `#2E95D3` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-121` | W3 | Analog Walnut Tape Deck — 4-Screen Retro Pack | 4 | Nie | `#D69A52` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-122` | W3 | Herbarium Maidenhair Vellum — 4-Screen Light Pack | 4 | Nie | `#5E7255` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-123` | W3 | Shin-Hanga Indigo Marsh — 4-Screen Japan Pack | 4 | Nie | `#54739A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-124` | W3 | Pixel Art Rainy Greenhouse — 4-Screen Pack | 4 | Nie | `#82B384` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-125` | W3 | Brass Observatory Study — 4-Screen Academia Pack | 4 | Nie | `#C58E49` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-126` | W3 | Rosé Pine Dawn Sandstone — 4-Screen Dev Pack | 4 | Nie | `#D7827E` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-127` | W3 | Obsidian Citrine Fluted — 4-Screen OLED Pack | 4 | Tak | `#D4921E` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-128` | W3 | Oaxaca Limewash Arch — 4-Screen Warm Pack | 4 | Nie | `#B85A42` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-129` | W3 | Gouache Citrus Terrace — 4-Screen Cozy Pack | 4 | Nie | `#5E8255` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-130` | W3 | Forged Titanium Grid — 4-Screen OLED Pack | 4 | Tak | `#5E6670` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-131` | W3 | Everforest Sage Valley — 3-Screen Dev Pack | 3 | Nie | `#93B259` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-132` | W3 | Crimson Calla Noir — 3-Screen OLED Pack | 3 | Tak | `#A82235` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-133` | W3 | Smoked Plum Fluted Glass — 3-Screen Pack | 3 | Nie | `#9E7BB0` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-134` | W3 | Honed Terrazzo & Brass — 3-Screen Light Pack | 3 | Nie | `#B8965A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-135` | W3 | Europa Orbital Limb — 3-Screen OLED Pack | 3 | Tak | `#7CA6CC` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-136` | W3 | Modular Patch Matrix — 3-Screen Retro Pack | 3 | Nie | `#C9563C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-137` | W3 | Kyoto Wet Slate Eaves — 3-Screen Japan Pack | 3 | Nie | `#D9A76A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-138` | W3 | Sage Paper Topography — 3-Screen Light Pack | 3 | Nie | `#7A9677` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-139` | W3 | Obsidian Orchid Silk — 3-Screen OLED Pack | 3 | Tak | `#B8558F` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-140` | W3 | Midnight Tunnel GT — 3-Screen Auto Pack | 3 | Nie | `#C97B32` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-141` | W3 | Twilight Esses Circuit — 3-Format Sim Pack | 3 | Nie | `#BF4E47` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-142` | W3 | Austral Ridge Flight Deck — 3-Format Flight | 3 | Nie | `#6E95BA` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-143` | W3 | Orbital Ring Station — 3-Format OLED Pack | 3 | Tak | `#E0B472` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-144` | W3 | Emerald Trench Isobars — 3-Format OLED Pack | 3 | Tak | `#2E9970` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-145` | W3 | Tokyo Night Storm Docks — 3-Format Dev Pack | 3 | Nie | `#7AA2F7` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-146` | W3 | Gruvbox Redrock Overlook — 3-Format Dev Pack | 3 | Nie | `#D65D0E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-147` | W3 | Pixel Art Twilight Ferry — 3-Format Rig Pack | 3 | Nie | `#D98C6C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-148` | W3 | Shin-Hanga Bamboo River — 3-Format Japan Pack | 3 | Nie | `#698C78` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-149` | W3 | Gouache Coastal Headland — 3-Format Cozy Pack | 3 | Nie | `#4A738C` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-150` | W3 | Terracotta Court Colonnade — 3-Format Sports | 3 | Nie | `#C25E3F` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-151` | W1 | Cyberdream Blade Grid — Complete Pack | 5 | Tak | `#5EF1FF` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-152` | W1 | Mellifluous Ridge Mist — Complete Pack | 5 | Nie | `#C0AF8B` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-153` | W1 | Alabaster Light Atrium — Complete Pack | 5 | Nie | `#325CC0` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-154` | W1 | Modus Vivendi Ribs — Complete Pack | 5 | Tak | `#79A8FF` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-155` | W1 | PaperColor Washi Coast — Complete Pack | 5 | Nie | `#0087AF` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-156` | W1 | Smoked Amber Quartz — Complete Pack | 5 | Tak | `#C78432` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-157` | W1 | Kyoto Moss Bell — Complete Pack | 5 | Nie | `#587059` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-158` | W1 | Marrakech Tadelakt — Complete Pack | 5 | Nie | `#B86C42` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-159` | W1 | Patinated Bronze Ribs — Complete Pack | 5 | Tak | `#A37A4B` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-160` | W1 | Adriatic Limestone — Complete Pack | 5 | Nie | `#336B87` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-161` | W1 | Obsidian Nephrite — Complete Pack | 5 | Tak | `#3AA681` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-162` | W1 | Abyssal Sea-Fan Reef — Complete Pack | 5 | Tak | `#37A9CC` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-163` | W1 | Volcanic Calcite Seam — Complete Pack | 5 | Tak | `#D1B684` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-164` | W1 | Espresso Walnut Arch — Complete Pack | 5 | Nie | `#B08C70` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-165` | W1 | Cobalt Observatory — Complete Pack | 5 | Nie | `#3C5B96` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-166` | W1 | Bauhaus Saffron Cut — Complete Pack | 5 | Nie | `#D49828` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-167` | W1 | Lagrange Halo Ring — Complete Pack | 5 | Nie | `#C79C63` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-168` | W1 | Goryeo Celadon Mist — Complete Pack | 5 | Nie | `#8FA89B` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-169` | W1 | Velvet Garnet Fold — Complete Pack | 5 | Tak | `#A82947` | `$7 / $9` (Ko-fi `$6+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-170` | W1 | Rainy Harbor Tramway — Complete Pack | 5 | Nie | `#D4924A` | `$7 / $9` (Ko-fi `$6+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-171` | W3 | Nordic Soapstone — 4-Screen Light Pack | 4 | Nie | `#9FA5A0` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-172` | W3 | Obsidian Fluorite — 4-Screen OLED Pack | 4 | Tak | `#2DA6A2` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-173` | W3 | Fluted Chartreuse — 4-Screen Glass Pack | 4 | Nie | `#9BA863` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-174` | W3 | Herbarium Maple Leaf — 4-Screen Pack | 4 | Nie | `#A84232` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-175` | W3 | Shin-Hanga Cedar Ferry — 4-Screen Pack | 4 | Nie | `#6B8BA4` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-176` | W3 | Gouache Olive Terrace — 4-Screen Pack | 4 | Nie | `#2E5E8A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-177` | W3 | Pixel Art Rainy Bakery — 4-Screen Pack | 4 | Nie | `#D98C3F` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-178` | W3 | Maproom Brass Globe — 4-Screen Pack | 4 | Nie | `#B5894A` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-179` | W3 | Analog Vinyl Platter — 4-Screen Pack | 4 | Nie | `#E6522E` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-180` | W3 | Solar Coronagraph — 4-Screen OLED Pack | 4 | Tak | `#D97B29` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-181` | W3 | Solarized Light Mesa — 4-Screen Pack | 4 | Nie | `#2AA198` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-182` | W3 | Obsidian Pyrite Cube — 4-Screen OLED | 4 | Tak | `#B89B54` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-183` | W3 | Fluted Honey Glass — 4-Screen Pack | 4 | Nie | `#D49E48` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-184` | W3 | Abyssal Lanternfish — 4-Screen OLED | 4 | Tak | `#3388DB` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-185` | W3 | Raw Cork & Clay — 4-Screen Warm Pack | 4 | Nie | `#A87654` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-186` | W3 | Obsidian Indigo Topo — 4-Screen OLED | 4 | Tak | `#4A72E8` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-187` | W3 | Herbarium Olive Sprig — 4-Screen Pack | 4 | Nie | `#8F9978` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-188` | W3 | Smoked Vermilion Lens — 4-Screen OLED | 4 | Tak | `#D9432B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-189` | W3 | Faroe Sea Cliff Mist — 4-Screen Pack | 4 | Nie | `#4E6E58` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-190` | W4 | Forged Carbon Weave — 4-Screen OLED | 4 | Tak | `#7A828E` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-191` | W4 | Shin-Hanga Rain Eaves — 4-Screen Pack | 4 | Nie | `#5E7C94` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-192` | W4 | Gouache Headland Light — 4-Screen Pack | 4 | Nie | `#C9B38C` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-193` | W4 | Pixel Art Desert Sign — 4-Screen Pack | 4 | Nie | `#E89B74` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-194` | W4 | Obsidian Fire Opal — 4-Screen OLED | 4 | Tak | `#D96688` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-195` | W4 | Luthier Maple Bench — 4-Screen Pack | 4 | Nie | `#C48A4D` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-196` | W4 | Analog Amber Dial — 4-Screen Retro | 4 | Nie | `#D97B2B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-197` | W4 | Namib Clay Pan Dusk — 4-Screen Pack | 4 | Nie | `#C96E44` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-198` | W4 | Obsidian Lotus Chiaro — 4-Screen OLED | 4 | Tak | `#D689A3` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-199` | W4 | Dracula Basalt Vault — 4-Screen Pack | 4 | Nie | `#BD93F9` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-200` | W4 | Titan Amber Crescent — 4-Screen OLED | 4 | Tak | `#D9933B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-201` | W4 | Catppuccin Frappé Quay — 4-Screen Pack | 4 | Nie | `#8CAAEE` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-202` | W4 | Obsidian Cobalt Silk — 4-Screen OLED | 4 | Tak | `#3B73E0` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-203` | W4 | Liquid Glass Apricot — 4-Screen Pack | 4 | Nie | `#E6A885` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-204` | W4 | Korean Seowon Courtyard — 4-Screen Pack | 4 | Nie | `#6D7D6E` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-205` | W4 | Obsidian Verdigris Rib — 4-Screen OLED | 4 | Tak | `#549E89` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-206` | W4 | Nordic Chalk Topo — 4-Screen Light Pack | 4 | Nie | `#A8A49B` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-207` | W4 | Cobalt Exoplanet Ring — 4-Screen OLED | 4 | Tak | `#4D94E6` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-208` | W4 | Analog Twin-Lens Macro — 4-Screen Pack | 4 | Nie | `#B8BEC4` | `$5 / $7` (Ko-fi `$4+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-209` | W4 | Madeira Laurel Mist — 4-Screen Pack | 4 | Nie | `#567855` | `$5 / $7` (Ko-fi `$4+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-210` | W4 | Smoked Topaz Prism — 4-Screen OLED | 4 | Tak | `#D9A832` | `$5 / $7` (Ko-fi `$4+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-211` | W4 | Kanagawa Dragon Fog — 3-Screen Dev Pack | 3 | Nie | `#8A9A7B` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-212` | W4 | Abyssal Moon Jelly — 3-Screen OLED Pack | 3 | Tak | `#A878DE` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-213` | W4 | Bauhaus Clay & Ink — 3-Screen Pack | 3 | Nie | `#C45B3E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-214` | W4 | Kyoto Raked Gravel — 3-Screen Zen Pack | 3 | Nie | `#8F918A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-215` | W4 | Obsidian Scarlet Leaf — 3-Screen OLED | 3 | Tak | `#CC2B38` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-216` | W4 | Liquid Glass Celadon — 3-Screen Pack | 3 | Nie | `#84B59F` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-217` | W4 | Gouache Ochre Mill — 3-Screen Cozy Pack | 3 | Nie | `#BD8A64` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-218` | W4 | Pixel Art Sea Dome — 3-Screen Pack | 3 | Nie | `#D9A76A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-219` | W4 | Obsidian Brushed Brass — 3-Screen OLED | 3 | Tak | `#B89452` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-220` | W4 | Nord Light Sea Bluff — 3-Screen Pack | 3 | Nie | `#5E81AC` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-221` | W4 | Herbarium Slate Ginkgo — 3-Screen Pack | 3 | Nie | `#C9A449` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-222` | W4 | Obsidian Chrysocolla — 3-Screen OLED | 3 | Tak | `#2EA89E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-223` | W4 | Shin-Hanga Pagoda Mist — 3-Screen Pack | 3 | Nie | `#7A648A` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-224` | W4 | Dark Academia Walnut — 3-Screen Pack | 3 | Nie | `#BA8F5E` | `$4 / $5` (Ko-fi `$3+`) | `/tools/depth-effect-crop-checker/` |
| `PS-PACK-225` | W4 | Obsidian Mercury Arc — 3-Screen OLED | 3 | Tak | `#929AA6` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-226` | W4 | British Racing GT Dusk — 3-Screen Auto | 3 | Nie | `#4B6652` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-227` | W4 | Algarve Clay Steps — 3-Screen Warm Pack | 3 | Nie | `#C46C46` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-228` | W4 | Sapphire Lunar Rim — 3-Screen OLED Pack | 3 | Tak | `#4D8CE0` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-229` | W4 | Fluted Mauve Glass — 3-Screen Pack | 3 | Nie | `#B88498` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-230` | W4 | Basalt Ikebana Stem — 3-Screen Minimal | 3 | Nie | `#8F8A80` | `$4 / $5` (Ko-fi `$3+`) | `/tools/dual-monitor-splitter/` |
| `PS-PACK-231` | W4 | Autodromo Dawn Curve — 3-Format Sim | 3 | Nie | `#D99B58` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-232` | W4 | Midnight Touge Rain — 3-Format Sim | 3 | Nie | `#CC8844` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-233` | W4 | Canyon Rim Flight — 3-Format Flight | 3 | Nie | `#B85D42` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-234` | W4 | Aegean Sea Flight — 3-Format Flight | 3 | Nie | `#5C9BC4` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-235` | W4 | Mars Caldera Bridge — 3-Format Sci-Fi | 3 | Nie | `#C96A48` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-236` | W4 | Jovian Deck Vista — 3-Format Sci-Fi | 3 | Nie | `#CCA476` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-237` | W4 | Obsidian Gold Trench — 3-Format OLED | 3 | Tak | `#C99B38` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-238` | W4 | Obsidian Ruby Ridge — 3-Format OLED | 3 | Tak | `#CF3650` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-239` | W4 | Kuiper Silver Comet — 3-Format OLED | 3 | Tak | `#AEB8CC` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-240` | W4 | Carbon Aero Tunnel — 3-Format OLED | 3 | Tak | `#8A94A3` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-241` | W4 | Obsidian Tanzanite — 3-Format OLED | 3 | Tak | `#6B5CE0` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-242` | W4 | Hadal Squid Biolume — 3-Format OLED | 3 | Tak | `#9B5ED6` | `$4 / $5` (Ko-fi `$3+`) | `/tools/amoled-black-checker/` |
| `PS-PACK-243` | W4 | Catppuccin Mocha Tarn — 3-Format Dev | 3 | Nie | `#CBA6F7` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-244` | W4 | Nord Slate Pier — 3-Format Dev Pack | 3 | Nie | `#88C0D0` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-245` | W4 | Everforest Moss Gorge — 3-Format Dev | 3 | Nie | `#A7C080` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-246` | W4 | Shin-Hanga Reed Bay — 3-Format Japan | 3 | Nie | `#567999` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-247` | W4 | Gouache Moor Viaduct — 3-Format Cozy | 3 | Nie | `#D4A874` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-248` | W4 | Pixel Art Bay Rail — 3-Format Rig | 3 | Nie | `#DE9468` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-249` | W4 | Coastal Links Dunes — 3-Format Sport | 3 | Nie | `#82A174` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |
| `PS-PACK-250` | W4 | Cobalt Lap Pool Dawn — 3-Format Sport | 3 | Nie | `#4DA3D9` | `$4 / $5` (Ko-fi `$3+`) | `/tools/triple-monitor-splitter/` |

---

## 6. Checklista techniczna przed uruchomieniem sprzedaży

- [ ] Zweryfikować `node scripts/wallpaper-factory/generate-pack-bundles.mjs --dry-run` (`250` paczek, `950` masterów, `500` Pinów, zakres `$3–$9`).
- [ ] Zweryfikować `node scripts/wallpaper-factory/generate-editorial-calendar.mjs --dry-run` (`5 000` blueprintów, `250` paczek, `100` poradników, `12` miesięcy × `416–417` szt.).
- [ ] Wyrenderować lokalnie paczki ze Stycznia (`editorial_calendar_12m.json`), przepuścić przez [`scripts/qa-wallpaper.mjs`](scripts/qa-wallpaper.mjs) i złożyć ZIP-y przez `--emit-dir <folder-poza-repo>`.
- [ ] Wgrać ZIP-y do Lemon Squeezy / Ko-fi (nigdy nie commitować oryginałów do publicznego repo!), wkleić copy z [`AG_SOCIAL_GROWTH_ENGINE.md`](AG_SOCIAL_GROWTH_ENGINE.md) i skonfigurować 5-mailową sekwencję powitalną.
- [ ] Włączyć `premiumEnabled: true` + `supportUrl` w [`src/site.config.mjs`](src/site.config.mjs), uruchomić `npm run check && npm test && npm run build && npm run audit` i wypchnąć na `main`.
