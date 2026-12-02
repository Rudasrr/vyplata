# Výplatapp offline

`Vyplatapp.html` je samostatná offline verze. Obsahuje písmo Manrope, styly, skripty i data. Nemá přihlášení, síťové požadavky ani externí knihovny. Původní `index.html`, cloudové připojení a produkční data se nemění.

## První spuštění

1. Stáhni `Vyplatapp.html` a otevři ho v Chrome nebo Edge.
2. Klikni na **Připojit HTML pro ukládání**, vyber tentýž soubor a povol zápis.
3. Změny objednávek, pracovního fondu, nastavení, připomínek a pauzy se automaticky zapisují přibližně po 450 ms. Zelené **Uloženo na disk** se zobrazí až po uzavření úspěšného zápisu.
4. Po každém novém otevření HTML znovu připoj. Aplikace úmyslně neuchovává oprávnění k souborům mezi relacemi.

Přímý zápis vyžaduje podporu File System Access API a oprávnění prohlížeče. Safari, Firefox a mobilní prohlížeče mohou vyžadovat ruční **Stáhnout HTML**. Staženou kopii je potřeba uložit a příště otevřít; samotný pokus o stažení nikdy nerozsvítí zelený indikátor uložení.

## Přenos stávajících dat

V původní aplikaci se přihlas, dokonči synchronizaci a v Nastavení exportuj JSON. V offline souboru ho importuj a připoj HTML pro zápis. Produkční data se nestahují ani nezveřejňují automaticky.

Import přijímá původní JSON verze 1 i nový formát verze 2. Před sloučením ověří celý soubor. Objednávky a značky kalendáře slučuje podle ID a času změny; opakovaný import nevytváří duplicity. Při různých ID pro stejné datum vyhrává nejnovější aktivní značka. Nastavení přebírá jen z novějšího exportu nebo pokud místní nastavení ještě nemá čas změny. Import neslouží k přepsání novějších údajů starší zálohou.

JSON obsahuje i smazané záznamy, aby se při opakovaném importu neobnovily. Nový export zahrnuje také pauzu, stav připomínek a metadata; při sloučení se běžící pauza nepřepisuje.

## Zálohy a ochrana zápisu

- Jedna úplná záloha v `localStorage` používá vlastní klíč `vyplatapp.offline.<documentId>`. Původních klíčů `vp.*` se aplikace nedotýká. Novější zálohu automaticky obnoví a upozorní na nutnost zápisu do HTML.
- Při nedostupné nebo zaplněné místní paměti aplikace pokračuje, ale ukáže varování. Data si ulož do HTML nebo JSON. Místní záloha není náhradou souboru a neputuje na jiné zařízení.
- Zápisy se provádějí postupně. Změna během probíhajícího zápisu vyvolá následný zápis aktuálního stavu. Používá se výhradní režim zápisu a kontrola obsahu před přepsáním.
- Soubor změněný jinou kartou/aplikací nebo jiná offline kopie se automaticky nepřepíše. Ulož si vlastní kopii HTML, otevři novější soubor a případně slouč JSON. Při souběžné práci používej jednu kartu na jeden soubor.
- Chyba oprávnění nebo zápisu neodstraní místní data. Indikátor ukáže chybu a soubor je nutné znovu připojit.
- Při čekajícím zápisu může prohlížeč zobrazit varování při zavírání. Počkej na zelený stav; zavření nebo ukončení systému nemůže aplikace vždy odložit.
- **Smazat data této offline kopie** vyžaduje potvrzení a následně se propíše i do připojeného HTML. Předem exportuj JSON. Původní aplikaci to neovlivní.

HTML i JSON obsahují data v otevřené podobě. Sdílej pouze prázdnou šablonu nebo kopii, jejíž údaje chceš předat. Do GitHubu patří prázdná šablona, nikoliv soubor s objednávkami.

## Zachované funkce

Denní a měsíční přehled, tři provizní pásma, výplata, tempo, grafy, práce z domu, objednávky včetně úprav a vrácení smazání, vyhledávání a výběr období, kalendář dovolené a volna, nastavení, připomínky, pauza se zvukem a exporty.

Excel se vytváří přímo v aplikaci jako standardní XLSX se třemi listy **Objednávky**, **Dny**, **Měsíce**, daty, formáty a součtovým vzorcem. Nevyžaduje SheetJS ani připojení. Písmo Manrope je vloženo včetně licence SIL OFL 1.1.

Připomínky a pauza potřebují otevřenou aplikaci. Uspání zařízení či omezení časovačů prohlížečem může upozornění zpozdit; po návratu se čas dopočítá. Oznámení, vibrace a udržení rozsvíceného displeje závisejí na podpoře zařízení.

V offline verzi je také opravena rekurze při spuštění alarmu po vypršení pauzy.

## Ověření

Z kořene repozitáře:

```sh
node tests/calculations.cjs
node tests/offline.cjs
```

Pro prohlížečové testy je potřeba Node.js, Playwright a Chromium. Jsou to pouze testovací nástroje; offline HTML je nepotřebuje. Je možné použít již nainstalovaný Playwright přes `PLAYWRIGHT_MODULE` a Chrome přes `CHROME_PATH`.

```sh
node tests/offline-browser.cjs
```

Ověřeno v Chrome Dev 2. 12. 2026:

- původní regresní testy a shoda výpočetního kódu;
- přidání, úprava, smazání a vrácení objednávky, kalendář, validace nastavení, pauza a spuštění/zastavení alarmu;
- skutečné `FileSystemFileHandle.createWritable`, automatický zápis i změny během zápisu, chyby a konflikty souboru a druhé karty;
- znovuotevření uloženého HTML v novém prohlížečovém kontextu bez místní zálohy;
- starý i nový JSON, opakovaný import, odmítnutí neplatných dat bez částečného importu, text obsahující uzavírací tag skriptu;
- skutečné stažení HTML, JSON a XLSX, obnovení novější místní zálohy, nedostupné úložiště i nepodporované API;
- mobilní rozměr 390 px bez vodorovného přetékání a nulové externí síťové požadavky;
- nezměněné původní lokální klíče a nezměněný `index.html`.

Prohlížečový test nahrazuje nativní dialog výběru souboru a pro skutečné zápisy používá File System API v izolovaném úložišti OPFS v lokálním testovacím originu. Uložené HTML pak otevírá přímo přes `file://`. Nativní systémový dialog a potvrzení oprávnění musí provést uživatel při prvním spuštění. Testy nikdy nevolají produkční databázi.
