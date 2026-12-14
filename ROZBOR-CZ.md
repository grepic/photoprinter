# Rozbor 5 projektů: co chybí a jak je dokončit (14. 12. 2026)

Prošel jsem kód, dokumentaci, historii commitů a původní zadání (z tvých dřívějších sessions s Claude Code). Nic jsem zatím neměnil ani neinstaloval, rozbor je jen čtení kódu. Podrobné rozbory s odkazy na konkrétní řádky jsou v angličtině vedle tohoto souboru (`printify.md`, `snapprint.md`, `tower-defense.md`, `vaultx.md`, `ai-trader.md`).

**Celkově:** u všech pěti projektů dokumentace tvrdí „hotovo / production ready“, ale ani jeden zatím nefunguje od začátku do konce. Kostra a velká část logiky existuje, chybí propojení, opravy chyb a skutečné napojení na služby.

---
## 2. SnapPrint Pro (repo `photoprinter`)

**Původní zadání (21. 12. 2025):** anglický „PRO Prompt – No Firebase, Own Server“: mobilní appka na tisk fotek (editor s filtry, overlaye, nálepky, text, ořez, kalendáře), vlastní server, Stripe platby, objednávky přes Printify, sledování objednávky, admin.

**Co funguje:** databázové schéma, základ přihlášení, výpočet ceny na serveru, vytvoření platby Stripe, úložiště souborů, platební obrazovka.

**Co je rozbité (hlavní):**
1. Server se vůbec nezkompiluje (chybí knihovny, špatná verze Stripe API).
2. Docker se nespustí (sdílený balíček, krátký JWT klíč, chybí migrace databáze, takže nevzniknou tabulky).
3. Appka fotku nikdy nenahraje na server, posílá jen cestu v telefonu.
4. Chybí obrazovka pro adresu, takže nový uživatel nemůže dokončit objednávku.
5. Záložka Filtry spadne a filtry se nezobrazují. Overlaye, nálepky, text, ořez a kalendář v appce chybí.
6. Odeslání do Printify je jen simulované, objednávky visí navždy v „Zpracovává se“.
7. Printify kód má chybné poštovné (0 $), natvrdo tiskárnu 99, nikdy nepošle objednávku do výroby.
8. Bezpečnost: chybí validace vstupů, admin nemá přihlášení, celé úložiště fotek je veřejné.
9. Testy nejdou spustit, ikony appky jsou jen textové zástupné soubory.

**Plán:** A) zprovoznit build a lokální běh (bez klíčů); B) skutečný tok objednávky: nahrání fotky, adresa, validace, Stripe bez duplicit, skutečné vykreslení; C) skutečné Printify: import katalogu, objednávka, sledování stavu; D) kalendář; E) zbytek funkcí, admin, nasazení. Odhad celkem 3–5 týdnů práce jednoho vývojáře; A a B zvládnu tady bez tvých klíčů (Stripe v testovacím režimu potřebuju od tebe).

**Důležité ověřit:** jestli Printify vůbec nabízí klasický fotografický tisk 10×15. Pokud ne, je potřeba jiný poskytovatel tisku fotek nebo jen produkty typu plakát, plátno, hrnek, kalendář.


## Co potřebuju od tebe

**Hned, abych mohl začít opravovat:** souhlas s instalací knihoven, které projekty uvádějí (npm/pnpm balíčky pro SnapPrint a VaultX, pip balíčky z requirements pro Printify a AI Trader, .NET SDK pro tower defense). Bez nich nejde nic zkompilovat ani otestovat.

**Později, postupně (nic z toho nezakládám ani nekupuju bez tebe):**
- **Printify:** API token a rozhodnutí, na co je „My new store“ napojený; které produkty a velikosti a jaká marže.
- **SnapPrint:** testovací klíče Stripe, kde poběží server (hosting, doména), účet Expo.
- **Tower defense:** Unity s modulem pro Android u tebe a telefon na testování; styl grafiky.
- **VaultX:** rozhodnutí, jestli zůstane jen demo bez skutečných peněz.
- **AI Trader:** klíč k AI, papírové klíče Alpaca, zdroj zpráv.

## Doporučené pořadí

1. Printify obchod (nejblíž k reálnému použití, máš živý obchod).
2. SnapPrint Pro (používá stejné Printify napojení).
3. AI Trader: hlavně bezpečnostní opravy, než ho kdokoli pustí.
4. Tower defense: webová verze ke hraní + oprava CI.
5. VaultX jako sandbox demo.

Každý projekt dělám v samostatné větvi, do main sloučím až na tvé ano.

Podrobný rozbor (anglicky, s odkazy na řádky kódu): ROZBOR.md
