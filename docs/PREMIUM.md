# Tapety premium (Lemon Squeezy) — instrukcja dla właściciela

Na stronie są tylko **podglądy ze znakiem wodnym**. Oryginały trzymasz poza repo i wgrywasz do Lemon Squeezy, który sprzedaje, rozlicza VAT (merchant of record) i od razu wysyła plik kupującemu.

## Jednorazowo
1. Załóż konto na https://lemonsqueezy.com i utwórz sklep (Store). Uzupełnij dane do wypłat i weryfikację.
2. Gdy pierwszy produkt będzie gotowy, w `src/site.config.mjs` ustaw `premiumEnabled: true` — pojawi się link „Premium” w menu i strona `/premium/` zacznie być indeksowana.

## Każda nowa tapeta premium
1. Oryginał zapisz w `C:\Users\opalu\OpenBot\Shared\tapety-premium\` (NIE w repo).
2. Zrób podgląd: `npm run premium:preview -- "C:\Users\opalu\OpenBot\Shared\tapety-premium\plik.png" nazwa-tapety "ścieżka-do-wersji-na-telefon.png"` (trzeci argument jest opcjonalny)
   – skrypt zapisze `public/premium/nazwa-tapety/preview.webp` i `thumb.webp` (ze znakiem wodnym) i wypisze JSON.
3. W Lemon Squeezy: **Products → New product**, nazwa, cena, w **Files** wgraj oryginał. Zapisz i skopiuj **link do checkoutu** (Share → Checkout link).
4. Zapisz wypisany JSON jako `src/content/premium/nazwa-tapety.json`, uzupełnij `title`, `description`, `price` i wklej link do `buyUrl`.
5. `npm run build`, commit, push. Agenci mogą zrobić kroki 2 i 4 za Ciebie — wystarczy, że podasz im link z kroku 3.

Wskazówka: ceny 3–6 $ za pojedynczą tapetę lub 9–15 $ za pakiet 5–10 sztuk to typowy zakres.