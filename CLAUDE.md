# renteriket: kjøreregler

Læringsspill om privatøkonomi. **Én `index.html`**: canvas 2D for byen, ekte DOM for minispillene. Ingen avhengigheter
i spillet, ingen eksterne ressurser, ingen byggesteg. Eneste kall ut er besøksmåleren. Playwright er bare for testene.

Feilene bak reglene står i README, «Testing». Der står også hva hver testfil beviser.

## Tall og finansmatte

- **Satser bor i `SATSER`, med årstall.** En tekst som nevner et tall, regner det ut fra `SATSER` eller `F`: skriv
  `pst0(SATSER.alminnelig)`, ikke «22 %». Ellers råtner teksten når satsene skifter i januar. I kunnskapskortene feller
  `test-matte.js` hvert siffer som ikke står på `LOV`-lista med en grunn.
- **Alt spillet sier om penger kommer fra `F`**, rene funksjoner uten tilstand. Ingen finansmatte i tegne- eller DOM-koden.
- **Rentekonvensjonene kan ikke byttes om:** `mndRente` (geometrisk) for avkastning, `mndFraNominell` (nominell/12) for
  lån. Nominell av real er `F.nominell` (Fisher), ikke `real + kpi`. `F.mndDrift` gir en månedlig forventning.
- **Kolonner med kroner skal kunne legges sammen.** Ta ikke med det samme beløpet to ganger, og vis ikke et
  skattefradrag som en pengelinje.
- **Er en modellparameter et anslag, skal spilleren se det på skjermen**, ikke bare i en kommentar.

## Oppdrag og minispill

- **Startstillingen er feil for hvert enkelt valg spilleren skal ta.** Et oppdrag skal ikke kunne løses ved å åpne det
  eller dra i én skyver.
- **Flaks avgjør aldri.** Vinnervilkåret er noe spilleren styrer. Sier oppdraget noe om et utfall, bruk medianen av mange
  baner. Sier det noe om en bane, mål banen i en sjekk.
- **Begrunner modellen en tommelfingerregel, må den gi den.** Sier teksten hvor regnestykket bunner ut, måler en sjekk
  bunnpunktet.
- Alt som slipper inn i et oppdrag, står bak `laastOpp()`.
- Snarveier i test-API-et `RR` gir samme sidevirkninger som å spille: XP, lagring og nivå.

## Livet i byen

- **Ett oppdrag, ett valg.** Et nytt oppdrag trenger en oppføring i `LIVET`. Begge svar skal være forståelige, «a» skal ikke alltid
  være feil, og utfallet er fast: ingen tilfeldighet i valgene.
- **Beløpet på skjermen er det som skjer.** `gjor()` gir `kr` og `liv`, og teksten regner tallene fra `SATSER` og `F`.
- `klok` i `LIVET` er `null` når valget er en ekte avveining. Minst halvparten skal være det, og ellers fordeles det klokeste jevnt
  på a og b. `ellers` er én setning om hvordan den andre veien hadde gått.
- Et nytt oppdrag trenger også replikker i `SCENEPRAT`, et repetisjonsspørsmål i `VG_SPOR` og et korthint i `VG_KORT`.
  I `VG_SPOR` skal de gale svarene aldri falle sammen med det riktige eller med hverandre.
- Et småoppdrag vises bare hos en figur som ikke har et åpent hovedoppdrag å gi.
- Ingen dager på rad, nedtelling, tilfeldige belønninger eller tap av fremgang som press til å komme tilbake.
- **Alt som kan kjøpes, er en `vare()`** og betales med `kjop()`: bare fra brukskontoen, og med `alternativ()` og `ALTTEKST()` på skjermen.
  Et kjøp endrer aldri svaret i et oppdrag.
- `arstid()` følger spillets dato, `hoytid()` den ekte kalenderen. Tegn aldri bare for én årstid: et kort skal synes i snø også.

## Byen

- Nye samleobjekter og rekvisitter må gjennom `sjekk-kort.js`: en rekvisitt kan legge seg oppå et kort.
- Skygger, lys og natt leses fra `lys()` og `nattMengde()`. Bruk `skygge()`-hjelperen. `apentNaa(b)` avgjør om et vindu lyser.
- Alt med `navn` i `PROPS` viser «mellomrom» i stripa, og må ha en oppføring i `PROPPRAT` (statuen og oppslagstavla har egne ruter i `handle()`). Lykter står på fortauet, aldri i kjørebanen.
- Figurene tegnes i kode av `lagArk()` etter `UTSEENDE`, tre bilder i tre retninger, og skaleres bare til hele skjermpiksler. En ny figur trenger også
  åpninger i `TULL`. Bare egne figurer: ingen kjente skikkelser fra andre spill.
- Husene tegnes av `lagHus()` etter `HUSTEGN`, og tingene av `lagTing()` etter `TING`. Et nytt hus trenger også tre linjer i `HUSTULL`,
  og en ny figur en stemme i `STEMME`. Figurene står minst 52 px fra nærmeste dør, ellers kjemper de om stripa.
- Pila følger veien (`veiviser()`), ikke luftlinja. En ny ting som sperrer, må ikke stenge en dør: `test-verden.js` går dit pila peker.
- Ingen skal bli stående: `rundt()` lar figuren skli forbi hjørner og ting, og `test-verden.js` går mot hver ting som sperrer, fra alle kanter.
  To ting som sperrer, trenger minst 14 px mellom kantene, og 21 px mot et hus.
- Feltene i HUD-en er knapper (`hudRute`). Ny tast eller nytt felt betyr ny rad i `KONTROLLER`.
- Biler og fotgjengere er pynt. De sperrer aldri veien, og står stille med redusert bevegelse. Hus og ting med navn står utenfor kjørebanen.
- Musikken er noter i `TEMA`, i formen A A' B A' (32 takter), og hver takt går opp i åtte åttendedeler. Bare egne melodier.
- Severdigheter bør vise en tilstand, som klokketårnet og tickersøyla. Tegnebudsjettet måles i `test-verden.js`.
- Behold nødutgangen i `oppdater()` *før* akse-testene, og vaktposten i `start()`. Uten dem kan spilleren sitte fast i en vegg.

## Tilgjengelighet

- Alt klikkbart er en `<button>` eller `<input>` og kan nås med Tab.
- **Status bæres av symbol og ord, som ekte tekst i DOM-en.** Bruk `--ok`/`--feil` (blå/oransje). `--gro` er bare dekor.
  En ny statusklasse legges i `SMERKER`-lista, så `merkStatus()` merker den.
- Nye farger måles, både kontrast og ΔE under deuteranopi og protanopi. `test-tilgjengelighet.js` gjør begge deler.

## Lagring og nett

- All lagring går gjennom `store`. I lærermodus (`?laerer`) er den et kart i minnet, så elevens fremgang ikke røres på en
  delt maskin. En ny nøkkel legges også i `RR.nullstill()`, og nullstilling rydder både lagringen og minnet.
- **Besøksmåleren sender bare det «Personvern» på `laerer.html` sier.** Teksten er et løfte til lærere. Skal måleren sende
  mer, endres teksten og `og-laerer.png` først, og Valiant avgjør. Undersidene sender ingenting.
- **`sw.js` henter fra nettet først**, med `cache: 'no-cache'`, så ingen blir sittende med fjorårets satser. Mangler en side
  i kopien, skal den feile, ikke vise spillet. Endres `FORHAAND`, bytt `VERSJON`. Slett bare cacher som begynner på
  `renteriket-`: evers.no deler origo med andre apper.

## Undersidene

- `laerer.html` følger spillet: nytt oppdrag betyr ny rad, nytt tallord og kompetansemål sitert ordrett fra Udir, med ny dato.
- `julekalender.html` gjelder satsene for 2026, også etter at `SATSER` går til 2027. Neste jul er en ny fil.
- `dagens.html` har ingen satser: alt som trengs, står i spørsmålet. Endres rekkefølgen eller verdiene i `MALER`, får dagens spillere
  en annen gåte midt på dagen.
- `budrunden.html` har kopier av fire satser og `F.maksBud`. Endrer du regnestykket i spillet, endre kopien. `MODELL` er
  anslag og skal stå som det på siden.
- `handlingsregelen.html` har egne tall fra Perspektivmeldingen 2024, Nasjonalbudsjettet 2027 og SSB, og bruker ikke
  spillets `SATSER`. Årsrekkene er generert (`kilder/lag_data.py` i forslagsmappa fra 2026-11-26) og
  redigeres ikke for hånd. Kommer en ny melding, er det en ny datablokk og en
  ny kalibrering.

## Tekst

Lang tankestrek (—) er spillets egen stemme, i etiketter og korttitler (Valiant 2026-08-17). Resten av evers.no bruker den
ikke, men den skal ikke «rettes» her.

## Alt går som PR

`main` er låst på GitHub. Fletting publiserer på evers.no/renteriket, så den er alltid Valiants valg. Commit-meldinger på
norsk, uten `Co-Authored-By`.

1. `bash test-alle.sh` og `bash test-alle.sh --http` skal begge være grønne. CI kjører bare kjernesuitene, så skriv
   resultatet i PR-en.
2. Legger du til innhold, legg til sjekken som beviser at det virker.
3. Spill det også, slik en spiller gjør: last siden, klikk START, trykk mellomrom og gå. En test som flytter spilleren
   først, måler ikke spillet.
4. PR-teksten sier hva spilleren merker, hva som er testet og hva Valiant bør se på. Ta med skjermbilder før og etter når
   noe synlig er endret.

## Årlig ettersyn

Sjekk `SATSER` mot Skatteetaten hver januar, og skjermingsrenten når den fastsettes. Se README, «Satser og kilder».
