# Výplatapp offline

`Vyplatapp.html` je samostatný soubor s písmem, styly, skripty a daty. Funguje bez internetu a přihlášení. Původní `index.html` a cloudová data se nemění.

## Ukládání

V Nastavení je číslovaný návod: stáhnout HTML, otevřít stažený soubor, zapnout ukládání do něj (v podporovaných prohlížečích) a pracovat se zálohami. Dokud je aplikace otevřená z webu nebo náhledu, tlačítko zapnutí zápisu je neaktivní; zpřístupní se až po otevření místního HTML. Každý ruční krok má vlastní tlačítko a krátké vysvětlení. Na ostatních obrazovkách se ovládání ukládání nezobrazuje.

Ve Firefoxu, Safari i Chrome se změny automaticky ukládají v prohlížeči. Stav uložení v Nastavení rozlišuje **Uloženo v prohlížeči** a **Uloženo na disk**. Dostupnost místního úložiště se ověřuje i při prvním spuštění.

**Stáhnout HTML** uloží aplikaci včetně aktuálních dat do nového souboru. Pro přenos na jiné zařízení nebo do jiného prohlížeče otevři staženou kopii. Místní úložiště se mezi prohlížeči nesdílí. Vymazání dat prohlížeče, soukromý režim nebo přesunutí souboru mohou místní zálohu odstranit či znepřístupnit. Chování místního úložiště pro `file://` se může lišit podle prohlížeče; přenosná záloha je uložené HTML.

Chrome a Edge s podporou File System Access API nabízejí také **Zapnout ukládání do HTML**. Vyber tentýž soubor a povol zápis. Změny se zapisují po přibližně 450 ms, zelený stav se zobrazí až po dokončení zápisu. Po novém otevření soubor znovu připoj. Firefox a Safari toto tlačítko nezobrazují, protože nepodporují přímé přepisování uživatelem vybraného souboru.

Při nedostupném úložišti aplikace upozorní a nabídne stažení HTML. Stažení samo nikdy nepotvrdí dokončený zápis na disk, protože aplikace nemůže ověřit, zda uživatel soubor uložil.

## Upozornění na neuložené změny

Při otevření bez zapnutého zápisu do HTML se zobrazí upozornění pro Mirušku. V Chrome/Edge nabízí zapnutí ukládání (z místního souboru), z webového náhledu odkaz na návod. Firefox/Safari nabídnou stažení HTML. Upozornění je možné odložit na deset minut. Další kontrola probíhá každých 30 sekund a při změně stavu; nová chyba zápisu se ukáže ihned. Po připojení souboru upozornění zmizí. Při zavírání s neuloženými změnami aplikace požádá prohlížeč o potvrzení; prohlížeč jeho zobrazení nemusí vždy povolit.

Stažení HTML upozornění odloží, ale nepotvrdí dokončený zápis. Export do Excelu stav uložení aplikace nemění.

## Import starších dat a Excel

Export JSON je odstraněný. Záloha aplikace a dat se vytváří přes Stáhnout HTML. Import dřívějších JSON záloh zůstává dostupný pod Načíst starší zálohu.

JSON přijímá původní formát verze 1 i nový formát verze 2. Import ověří celý soubor a sloučí záznamy podle ID a času změny. Opakování importu nevytvoří duplicity; starší záloha nepřepíše novější záznamy. Při různých ID pro stejné datum vyhrává nejnovější aktivní značka volna.

HTML a JSON obsahují data v otevřené podobě. Do GitHubu patří prázdná šablona, nikoliv soubor s objednávkami.

Excel vzniká přímo v aplikaci jako XLSX se třemi listy **Objednávky**, **Dny**, **Měsíce**, daty, formáty a součtovým vzorcem. Nepotřebuje externí knihovnu.

## Ochrana dat

Vlastní klíč `vyplatapp.offline.<documentId>` nezasahuje do původních klíčů `vp.*`. Novější místní záloha se při otevření obnoví. Zápisy do HTML probíhají postupně a změněný soubor se bez upozornění nepřepíše. Při souběžné práci používej jednu kartu na jeden soubor. Chyba disku či oprávnění nesmaže místní data.

Smazání offline dat vyžaduje potvrzení a může se propsat do připojeného HTML. Předem si stáhni kopii HTML.

## Zachované funkce

Denní a měsíční přehled, provizní pásma, výplata, tempo, grafy, práce z domu, objednávky, úpravy, vrácení smazání, vyhledávání, výběr období, kalendář dovolené a volna, nastavení, připomínky, pauza se zvukem a exporty. Výpočetní kód zůstal shodný s původní aplikací. Manrope je vložené s licencí SIL OFL 1.1.

Připomínky a pauza potřebují otevřenou aplikaci. Uspání zařízení může upozornění zpozdit. Oznámení, vibrace a udržení rozsvíceného displeje závisejí na podpoře zařízení. V offline kopii je opravena rekurze při spuštění alarmu.

## Ověření

Z kořene repozitáře:

```sh
node tests/calculations.cjs
node tests/offline.cjs
node tests/offline-browser.cjs
node tests/cross-browser.cjs
```

Pro prohlížečové testy je potřeba Playwright s Chromium/Firefox/WebKit. Jde pouze o testovací nástroje; offline HTML je nepotřebuje. Cestu k již nainstalovanému Playwright lze zadat přes `PLAYWRIGHT_MODULE`, Chrome přes `CHROME_PATH` a testované prohlížeče přes `BROWSERS=chromium,firefox,webkit`.

Ověřeno 2. 12. 2026 v Chrome 160 Dev, Firefoxu 153 a WebKitu 26.5 (jádro Safari, nikoliv samostatná aplikace Safari):

- otevření přes `file://`, objednávky, úpravy, smazání a vrácení, kalendář a nastavení;
- automatické místní ukládání a obnovení po načtení stránky;
- stažení HTML s daty a jeho otevření v novém čistém profilu;
- import starších JSON záloh (export JSON byl odstraněn), export XLSX, pauza a mobilní šířka 390 px;
- upozornění při otevření, odložení, opětovné připomenutí a zmizení po zapnutí zápisu;
- nedostupné úložiště, skrytí nepodporovaných funkcí a odstranění nadbytečných instrukcí;
- nulové externí síťové požadavky a žádné chyby JavaScriptu.

Samostatný test v Chrome ověřuje skutečné `FileSystemFileHandle.createWritable` v OPFS, souběžné změny, chybu disku, odmítnutí oprávnění, konflikt souboru i druhé karty, validaci importu a ochranu před vložením skriptu. Nativní dialog nahrazuje testovací výběr souboru; systémové potvrzení provede uživatel.

Playwright WebKit má chybu emulace offline režimu, která blokuje i prázdné místní HTML. Test WebKitu proto místo tohoto přepínače blokuje veškeré HTTP(S) požadavky. Žádné produkční databáze se testy nedotýkají.
