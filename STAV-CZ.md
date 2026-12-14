# SnapPrint Pro: co je hotové (větev claude/snapprint-dokonceni)

Podrobný rozbor původního stavu je v `ROZBOR.md`. Tady je, co se změnilo.

## Hotové v kódu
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

## Ještě neověřené
Nic z toho zatím nebylo zkompilováno ani spuštěno, protože instalace knihoven čeká
na tvoje ano. Po instalaci: kompilace, testy, opravy chyb, náhled appky.
Appka je napsaná pro novější Expo, takže po instalaci ji převedu na aktuální verzi Expo,
aby šla otevřít v Expo Go.

## Co potřebuje tebe (až budeš chtít jít naostro)
- Testovací klíče Stripe, později ostré.
- Printify: API token, vybrat produkty a prodejní ceny (`printify-products.json`).
- Úložiště přes HTTPS (S3 nebo Cloudflare R2), kde si Printify stáhne tisková data.
- Hosting a doménu pro server, účet Expo pro sestavení appky.
- Jednu zkušební objednávku zkontrolovat v Printify, hlavně kalendář.

## Chybí
- E-maily (potvrzení objednávky, odesláno).
- Vrácení peněz se dělá ve Stripe, appka ho jen převezme.
