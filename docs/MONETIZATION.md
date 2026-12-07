# Co musisz zrobić, żeby strona zarabiała

Krótka lista rzeczy, których agenci nie zrobią za Ciebie, bo wymagają Twoich kont, płatności albo decyzji. Rób po kolei. Po każdej zmianie w `src/site.config.mjs` wystarczy push na `main`; Cloudflare sam przebuduje stronę.

## 1. Domena
1. Kup domenę. Najprościej w Cloudflare: **Domain Registration → Register Domains** (cena bez marży, `.com` ok. 10–11 USD/rok). Domen `.pl` Cloudflare nie sprzedaje – kup je u polskiego rejestratora.
2. Jeśli kupiłeś gdzie indziej: w Cloudflare **Add a domain**, a potem u rejestratora zmień serwery DNS (nameservery) na te, które pokaże Cloudflare.

## 2. Podłącz domenę do strony
1. Cloudflare → **Workers & Pages** → projekt **tapety** → **Settings → Domains & Routes → Add → Custom domain**.
2. Wpisz domenę (np. `twojadomena.com`) i zatwierdź. Certyfikat HTTPS powstanie sam w kilka minut.

## 3. Ustaw adres i e-mail strony
W `src/site.config.mjs`:
- `url: 'https://twojadomena.com'` – od tego zależą sitemap, `robots.txt`, linki kanoniczne i podglądy w social media.
- `contactEmail: 'kontakt@twojadomena.com'` – pokazuje się na stronach Contact i Privacy.

Darmowa skrzynka: Cloudflare → Twoja domena → **Email → Email Routing** → przekieruj `kontakt@twojadomena.com` na swojego Gmaila.

## 4. Google Search Console i Bing
1. [Google Search Console](https://search.google.com/search-console) → **Dodaj usługę → Domena** → skopiuj rekord TXT → dodaj go w Cloudflare **DNS → Records**.
2. Po weryfikacji: **Mapy witryny** → wpisz `sitemap-index.xml` → Prześlij.
3. [Bing Webmaster Tools](https://www.bing.com/webmasters) → **Import z Google Search Console** (jedno kliknięcie).

## 5. Statystyki odwiedzin (darmowe, bez cookies)
Cloudflare → **Analytics & Logs → Web Analytics → Add a site** → skopiuj token → wpisz w `cfAnalyticsToken`.

## 6. AdSense
1. Zgłoś stronę dopiero, gdy działa na własnej domenie i ma trochę ruchu. AdSense przyjmuje tylko domenę, którą posiadasz, a nie adres `workers.dev`.
2. [AdSense](https://adsense.google.com) → dodaj witrynę → dostaniesz identyfikator `ca-pub-…`.
3. Wpisz go w `adsenseClient` w `src/site.config.mjs`.
4. Utwórz plik `public/ads.txt` z linią, którą pokaże AdSense, np.
   `google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0` (zamień numer na swój).
5. Strony Privacy, Terms, About i Contact są już gotowe.

## 7. Zgoda na cookies (UE i Wielka Brytania)
Przy reklamach dla odwiedzających z UE/UK Google wymaga certyfikowanego komunikatu o zgodzie. Najprościej użyć wbudowanego w AdSense: **Prywatność i wiadomości → Przepisy europejskie → Utwórz wiadomość** i opublikuj. Szczegóły: `docs/CONSENT_CMP.md`.

## 8. Dodatkowe źródła przychodu (opcjonalnie)
W `src/site.config.mjs`, puste = ukryte:
- `supportUrl` – Ko-fi / Buy Me a Coffee,
- `newsletterUrl` – zapis na newsletter,
- `affiliateTag` – Amazon Associates,
- `premiumEnabled` – płatne paczki tapet przez Lemon Squeezy (instrukcja: `docs/PREMIUM.md`).

Opis przełączników jest też w `README.md` (sekcja „Monetyzacja – przełączniki”).

## 9. Pinterest – darmowy ruch bez ręcznego wrzucania
Strona ma gotowy kanał `/pinterest.xml` (pionowe obrazy 1000×1500 najnowszych tapet). Pinterest może sam robić z niego Piny, do 200 dziennie.
1. Załóż darmowe **konto firmowe** na Pinterest.
2. W ustawieniach konta zweryfikuj („claim”) swoją stronę. Linki w kanale muszą prowadzić do zweryfikowanej domeny, więc zrób to po punktach 1–3 (własna domena).
3. W ustawieniach włącz automatyczne publikowanie z RSS, wklej `https://TWOJA-DOMENA/pinterest.xml` i wybierz publiczną tablicę.
4. Pierwsze Piny pojawiają się zwykle w ciągu 24–48 godzin.

Pomoc Pinterest: https://help.pinterest.com/en-gb/node/1616
