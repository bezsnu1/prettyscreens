# Strona z tapetami – projekt startowy

Strona po angielsku (Astro) → GitHub → Cloudflare Pages. Nowe tapety dodaje automat w chmurze (GitHub Actions + Gemini), więc **komputer może być wyłączony**.

## Jak to działa

```
Ty (telefon / przeglądarka)          GitHub (chmura, 24/7)                  Cloudflare
wrzucasz obrazki do inbox/  ──►  Action: Gemini pisze tytuł, opis,   ──►  automatycznie
                                  kategorię, tagi; skrypt robi        push  publikuje stronę
                                  rozmiary 4K/2K/FHD + WebP, commit
```

Antigravity służy do **rozwijania strony** (nowe funkcje, wygląd, SEO). Do codziennego dodawania tapet nie jest potrzebny.

---

## Pierwsze uruchomienie (raz, ok. 20 minut)

### 1. GitHub
1. Załóż na GitHubie **puste** repo, np. `tapety` (bez README).
2. W Antigravity otwórz ten folder i napisz do agenta:
   > Podłącz ten projekt do https://github.com/MOJ_LOGIN/tapety i wypchnij na branch main.

### 2. Klucz Gemini (darmowy)
1. Wejdź na https://aistudio.google.com/apikey → **Create API key**.
2. Na GitHubie w repo: **Settings → Secrets and variables → Actions → New repository secret**
   - Name: `GEMINI_API_KEY`
   - Secret: wklej klucz
3. (Opcjonalnie, do pracy lokalnej) skopiuj `.env.example` do `.env` i wpisz tam klucz. Pliku `.env` nigdy nie commituj.

### 3. Cloudflare Pages
1. Panel Cloudflare → **Workers & Pages → Create → Pages → Connect to Git** → wybierz repo `tapety`.
2. Framework preset: **Astro**, Build command: `npm run build`, Build output: `dist`.
3. Po pierwszym deployu wpisz swój adres w `src/site.config.mjs` (`url`), a własną domenę dodaj w *Custom domains*.

### 4. Ustawienia strony
W `src/site.config.mjs` zmień nazwę strony, opis i e-mail kontaktowy.

---

## Codzienna praca

### A) Automatycznie, bez komputera
- Wrzuć obrazki do folderu `inbox/` w repo przez stronę GitHub (**Add file → Upload files**) albo z aplikacji GitHub na telefonie.
- Automat ruszy od razu po wrzuceniu, a do tego codziennie o 10:17 (czasu polskiego zimą), już po resecie dziennego limitu Gemini. W jednym przebiegu przetwarza do 20 obrazków.
- Ręczne uruchomienie: zakładka **Actions → Auto wallpapers → Run workflow**.
- Wynik zobaczysz w zakładce Actions. Po kilku minutach Cloudflare publikuje nowe tapety.

### B) W Antigravity
Wrzuć obrazki do `inbox/` i wpisz w czacie agenta **`/add-wallpapers`**.

Inne komendy:
| Komenda | Co robi |
|---|---|
| `/add-wallpapers` | przetwarza `inbox/`, build, commit, push |
| `/seo-audit` | proponuje poprawki tytułów, opisów i kategorii (czeka na Twoją zgodę) |
| `/check-site` | agent ogląda stronę w przeglądarce (desktop + telefon) |
| `/new-category-intro` | dopisuje teksty SEO do stron kategorii |

Zasady, których agent zawsze przestrzega, są w `.agent/rules/project.md`.

---

## Agent AI w chmurze (praca przy wyłączonym komputerze)

`.github/workflows/agent-worker.yml` co 3 godziny uruchamia agenta, który realizuje kolejne zadania z `ROADMAP.md`.
- **Modele:** najpierw Claude (Sonnet, jeśli dodasz token), potem Gemini (pro → flash), potem GPT (Codex). Gdy limit się wyczerpie, przechodzi do następnego. Darmowy klucz Gemini daje tylko ok. 20 zapytań dziennie na model, więc do programowania zwykle nie wystarcza. Gdy wszystkie limity są wyczerpane, kończy przebieg, a następny, po resecie limitów, rusza sam.
- **Gdzie trafiają zmiany:** domyślnie wszystkie zbierają się w **jednym Pull Requeście** („AI agent: site improvements”). Przeglądasz go i klikasz **Merge**, także z telefonu. Żeby publikować od razu na stronę, dodaj zmienną `AGENT_MODE` = `main` (Settings → Secrets and variables → Actions → Variables).
- **Własne zadanie:** Actions → AI agent worker → Run workflow → wpisz zadanie (można po polsku).
- **Klucze (Settings → Secrets → Actions):** `GEMINI_API_KEY` (wymagany, darmowy); opcjonalnie `CLAUDE_CODE_OAUTH_TOKEN` (plan Claude Pro/Max, token z komendy `claude setup-token`) albo `ANTHROPIC_API_KEY`, oraz `OPENAI_API_KEY`.
- Strona nigdy nie zostanie opublikowana, jeśli build nie przejdzie.
- Instrukcje dla agenta: `.github/agent/prompt.md`.

## AdSense
Gdy dostaniesz akceptację, wpisz `adsenseClient: 'ca-pub-…'` w `src/site.config.mjs`. Reklamy pojawią się same. Dodaj też plik `public/ads.txt` z linią podaną przez Google.
Strony Privacy Policy, Terms, About i Contact, wymagane przez AdSense, już są.

## Monetyzacja – przełączniki
Wszystkie są w `src/site.config.mjs`. Puste = nic się nie pokazuje. Po wpisaniu wartości i pushu strona przebuduje się sama.
- `supportUrl` – link do Ko-fi albo Buy Me a Coffee, np. `'https://ko-fi.com/twojanazwa'`. Pokazuje „Support the site” w panelu po pobraniu tapety i „Support us” w stopce.
- `newsletterUrl` – link do strony zapisu na newsletter (np. Buttondown, Substack, MailerLite). Pokazuje „Newsletter” w stopce.
- `affiliateTag` – Twój tag z Amazon Associates, np. `'twojtag-20'`. Pokazuje blok „Recommended gear” z linkami do wyszukiwań Amazon (monitory, uchwyty itp.) w poradnikach o monitorach, dwóch monitorach i AMOLED, z wymaganą informacją o programie partnerskim.

## Gdy tapet będzie dużo (> ~300 MB)
Przenieś obrazki do Cloudflare R2 (10 GB za darmo, transfer bez opłat). Poproś agenta:
> Przenieś przechowywanie obrazków z public/wallpapers do Cloudflare R2. Upload w GitHub Action, URL-e przez PUBLIC_IMAGE_BASE.

## Ważne
- Publikuj tylko obrazki własne, wygenerowane przez AI albo z licencją komercyjną (np. CC0). Kopiowanie z innych stron grozi blokadą AdSense i zgłoszeniami DMCA.
- Nie zmieniaj slugów (nazw plików JSON) już opublikowanych tapet, bo zepsujesz linki z Google.

## Komendy lokalne
```bash
npm install         # raz
npm run dev         # podgląd na http://localhost:4321
npm run auto        # przetwórz inbox/ z Gemini (wymaga .env)
npm run build       # sprawdzenie + build
npm run upscale -- <ścieżka do realesrgan-ncnn-vulkan.exe> [slug ...]
                    # AI-powiększenie tapet o dłuższym boku < 2560 px do 4K / 1440×2796
                    # (potrzebna karta graficzna z Vulkan; build ostrzega o takich tapetach)
```
