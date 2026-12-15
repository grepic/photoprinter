# SnapPrint Pro: co je hotové (větev claude/snapprint-dokonceni)

Podrobný rozbor původního stavu je v `ROZBOR.md`. Tady je, co se změnilo.

## Hotové v kódu
- **Hraní s fotkou (15. 12.):** formáty Story 9:16 a Post 4:5, 9 hravých rámečků
  (instantní fotka, film, kamera REC, story, neon, třpytky, komiks, washi páska, zlatý)
  a koláže ze 2 až 4 fotek v 6 rozloženích, s mezerami, barvou pozadí a zaoblenými rohy.
  Všechno se stejně vykreslí v náhledu i v tisku. Prompt na nový design je v
  `docs/DESIGN-PROMPT.md`.
- **Start a účet (podle tvého zadání):** appka se otevře rovnou do fotoaparátu, při
  prvním spuštění ukáže krátkého průvodce (4 kroky, jde znovu otevřít). Fotit, vybrat
  fotku a upravovat jde bez účtu. Registrace nebo přihlášení přijde až u objednávky
  (kvůli platbě a adrese), rozpracované fotky a návrhy se přenesou do účtu. V účtu je
  „Na cestě“ se stavem objednávek, „Už odeslané“ a uložené návrhy. Hosté, kteří 45 dní
  nic neudělali, se sami smažou.
- **Celý tok objednávky:** fotka se opravdu nahraje na server, editor (filtry, rámečky,
  nálepky, text, ořez, otočení) se uloží a server ho vykreslí stejně v jakékoli velikosti
  tisku (300 dpi). Před platbou je náhled přímo ze serveru.
- **Adresy, cena, platba:** obrazovka adres, cena se počítá jen na serveru (zboží, poštovné
  z Printify, daň). Stripe bez dvojí platby při opakovaném ťuknutí. Bez klíčů Stripe běží
  testovací platby, v produkci jsou zakázané.
- **Printify doopravdy:** worker připraví tisková data, nahraje je a založí objednávku
  v Printify. Opakovaný pokus nezaloží druhou objednávku. Objednávky v Printify čekají
  „On hold“, dokud je neschválíš (lze přepnout). Stav a sledovací číslo se stahují
  přes webhook i pravidelnou kontrolu.
- **Kalendář:** 13 stran (obálka + 12 měsíců) a PDF náhled.
- **Admin:** přihlášení jen pro admina, tržby, seznam objednávek, opakování chybné objednávky.
- **Bezpečnost:** validace všech vstupů, omezení počtu požadavků, soubory přes podepsané
  odkazy, rotace přihlašovacích tokenů, kontrola nastavení před spuštěním.
- **Docker:** jeden obraz pro API a worker, databáze se při startu sama připraví.
- **Testy:** jednotkové testy (vykreslování, Printify, úložiště, ceny, stavy, nastavení)
  a test celé objednávky od registrace po doručení.

## Ověřeno (14. 12. 2026)
- Knihovny nainstalované, všechno se zkompiluje (server, worker, admin, appka).
- Testy: 29 + 9 jednotkových a 8 testů na databázi (celá objednávka, host → účet, koláže a rámečky), všechny prošly.
- Průchod ukázkou: průvodce, fotoaparát (v prohlížeči bez kamery nabídne knihovnu),
  úprava bez účtu, výběr produktu, výzva k účtu u pokladny, registrace, zpět v pokladně.
- Spuštěno naživo s místní databází: objednávka prošla od fotky po „doručeno“
  přes worker a simulovanou tiskárnu. Tisková data vyšla 300 dpi.
- Appka je převedená na Expo SDK 58 (React Native 0.88), jde sestavit pro web i Android.
- Ukázka appky v prohlížeči bez serveru: `EXPO_PUBLIC_DEMO=1 npx expo export --platform web`
  v `apps/mobile` (data jsou v `demo/fixtures.json`, nic se nikam neposílá).

## Ještě neověřené
- Appka na skutečném telefonu v Expo Go (spustí se `npm run mobile` na tvém počítači).
- Skutečné Stripe a Printify (chybí klíče, viz níže).

## Co potřebuje tebe (až budeš chtít jít naostro)
- Testovací klíče Stripe, později ostré.
- Printify: API token, vybrat produkty a prodejní ceny (`printify-products.json`).
- Úložiště přes HTTPS (S3 nebo Cloudflare R2), kde si Printify stáhne tisková data.
- Hosting a doménu pro server, účet Expo pro sestavení appky.
- Jednu zkušební objednávku zkontrolovat v Printify, hlavně kalendář.

## Chybí
- E-maily (potvrzení objednávky, odesláno).
- Vrácení peněz se dělá ve Stripe, appka ho jen převezme.
