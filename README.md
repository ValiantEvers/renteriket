# renteriket — spillet som gjør deg til investor

Et originalt læringsspill om privatøkonomi og investering, for voksne som starter
på null. Du kommer til byen med tom lommebok og ingen aning; nitten oppdrag
senere vet du hvordan penger faktisk virker.

Åtte bydeler, tjuefem bygninger du kan gå inn i, seksten figurer, **nitten
oppdrag med hvert sitt minispill**, og **førti kunnskapskort** gjemt rundt om.
Én `index.html`, ingen avhengigheter, ingen eksterne ressurser, ingen byggesteg:
du åpner fila og spiller.

Universelle prinsipper i bunn, norsk virkelighet oppå: renters rente og
diversifisering står side om side med aksjeskatt på 37,84 %, egenkapitalkrav på
10 %, gjeldstak på fem ganger inntekten og IPS-grensen som ble hevet til
25 000 kroner i 2026.

## Byen

Byen tegnes i canvas 2D ovenfra, og alt som er dyrt er bakt på forhånd: bakken
til ett eget lerret, glødene til sprites, vignetten til ett lerret per
vindusstørrelse. **Tyngste tegnede ramme er 0,68 ms av de 16,7 som finnes ved
60 fps** — målt per bydel, dag og natt, av `test-verden.js`. Det er rundt
tjuefem ganger hodeplass, og det er meningen: detaljnivået skal kunne vokse uten
at noen må måle på nytt.

**Lyset.** Skyggen følger sola: retningen roterer gjennom døgnet, lengden vokser
når sola står lavt, og styrken faller mot natta. Natta er et kaldt blått lag med
en varm strek over ved gry og skumring, og den er dypere i januar enn i juli —
lyse sommernetter, som i Norge. Vinduene tennes bare i bygninger som er åpne, så
Jobbsenteret er mørkt klokka to mens Kasino Fortuna lyser. Bakgata har lykter som
flimrer, alltid de samme.

**Elleve severdigheter, og fire av dem viser noe.** Oksen og bjørnen står vendt
mot hverandre på Børstorget, og den ene lyser etter markedsstemningen: oksen
grønt i oppgang, bjørnen i nedgang. Klokketårnet på Rentetorget har visere som
viser den faktiske klokka. Rentesøyla viser styringsrenta som en fysisk søyle mot
en skala som slutter på 8 %, der bankens stressgulv ligger. Tickersøyla viser
indeksnivået. Tigeren står i Bakgata, ikke på torget — «Tigerstaden» er
Bjørnsons bilde av den kalde, rovgriske byen, og det er den bydelen det handler
om. Børshuset er den ene bygningen med en silhuett folk kjenner igjen: seks
søyler, gavl og en flaggstang der flagget blafrer.

**56 lyktestolper**, generert fra gatenettet og ikke plassert for hånd, så en ny
gate får lys uten at noen må huske det. Ingen bydel er mer enn 520 px fra en
lykt. Hver bydel har sitt eget møbelvokabular: marmorpullerter og granittkasser i
Bankgata, sperrebånd og sykkelstativ i Skattekvartalet, containere og graffiti i
Bakgata, bussholdeplass og en sykkel i Startgata.

| Bydel | Hva som bor der | Tema |
|---|---|---|
| **STARTGATA** | Leiligheten, Jobbsenteret, Kafé Krona, Butikken | lønn, budsjett, kjøpekraft, alternativkostnad |
| **BANKGATA** | Sparebanken, Kvikklån AS, BSU-luka, Vern & Vakt | rente, buffer, gjeld, forsikring |
| **BOLIGFELTET** | Meglerkontoret, Visningsboligen, Bygg & Bo, Borettslaget | egenkapital, vedlikehold, fellesgjeld |
| **SKATTEKVARTALET** | Skatteetaten, ASK-kontoret, IPS-hvelvet | skatt, kontotyper, skjerming |
| **PENSJONSHØYDEN** | Pensjonstårnet, Tidsmaskinen, Trygdekontoret | tid, nåverdi, folketrygd |
| **RENTETORGET** | Statuen, Rentetreet, Oppslagstavla | byens midtpunkt |
| **BØRSTORGET** | Børshuset, Fondsbutikken, Indeksbiblioteket | risiko, spredning, gebyrer |
| **BAKGATA** | Kryptokjelleren, Telefonkiosken, Kasino Fortuna, Opptur Nettverk | svindel, spekulasjon, forventningsverdi |

**Rentetreet** på torget er like høyt som formuen din. Det er hele HUD-en i ett
bilde, og det er ikke pynt: du ser på det og vet hvor du står.

Verdenen går sin egen gang. **Klokka** løper: ett døgn på seksten minutter, sola
går ned og gatelysene tennes. **Kalenderen** går også: hver syttifemte sekund
kommer en ny måned med lønn inn, faste utgifter ut, avkastning på porteføljen,
renter på gjelden, og av og til et uhell. Har du buffer, blir uhellet en utgift.
Har du ikke, blir det et lån. **Markedet** løper hele tiden, med sjeldne krakk,
og indeksen står på MEGA-SKJERMEN over Børshuset enten du ser på den eller ikke.

## Oppdragene

Nitten oppdrag, A til S, i rekkefølgen de kommer i spillet. Hvert av dem er et minispill der du må gjøre noe som
faktisk krever forståelse, ikke en flervalgsprøve med tekst rundt.

| | Oppdrag | Hva du gjør | Hva det lærer |
|---|---|---|---|
| **A** | Den første lønnsslippen | Gjett nettolønna før du åpner slippen, og finn ut hva den neste tusenlappen er verdt | brutto mot netto, gjennomsnittsskatt mot marginalskatt |
| **B** | Budsjettet som holder | Et ryggsekkproblem: maksimer livskvalitet med minst 20 % sparing | at riktig svar ikke er «kutt alt» |
| **Q** | Hybelkontrakten | Velg blant fire hybler, og svar på utleierens fem krav et år senere | at laveste leie ikke er billigst, og at vanlig slitasje er utleierens |
| **C** | Bufferstormen | Velg buffer, kjør tolv måneder med uhell | at bufferen koster noe uansett: renter eller tapt avkastning |
| **S** | Egenandelen | Bytt paraply over seks ting, med 40 000 kr i buffer | forsikre det du ikke kan bære selv, og velg høy egenandel der bufferen holder |
| **D** | Rentetrappa | Finn beløpet Bodil må spare for å ende likt med Ada | at ti års forsprang er verdt mer enn dobbelt så mye penger |
| **E** | Gjeldsraset | Sett nedbetalingsrekkefølgen på fire lån | at dyreste rente først alltid vinner, og hvor mye |
| **R** | Studieåret | Sett sammen et år med jobber ved siden av studiene | at skatten og stipendet går samtidig over inntektsgrensen |
| **F** | Inflasjonstyven | Følg kjøpekraften i 25 år, fire steder å legge pengene | Fisher-formelen, og at sparekonto etter skatt taper realt |
| **G** | Kurven som lurer | Velg aksjeandel for tre sparemål med tre ulike krav | at horisonten bestemmer, ikke magefølelsen |
| **H** | Ikke alt i én kurv | Hundre brikker, fem år, ett sektorsjokk per år | at spredning fjerner selskapsrisiko, men ikke markedsrisiko |
| **I** | Gebyrlekkasjen | Finn året da gebyrforskjellen har spist 100 000 kroner | at gebyret er den eneste størrelsen du kjenner på forhånd |
| **J** | Panikkprøven | Tretti år, fire krakk, tre valg hver gang | at atferd slår kunnskap |
| **K** | Kontoen som sparer skatt | Fem sparere, fem kontotyper, riktig par | hvilken konto som passer til hvilket mål |
| **L** | Nøkkelen til boligen | Finn ut hvilken av tre skranker som faktisk stopper deg | at gjeldstaket og betjeningsevnen binder før egenkapitalen |
| **M** | Svindelsjekken | Fjorten meldinger, fem av dem ekte | mønsteret, ikke produktet |
| **N** | Tidsmaskinen | Seks valg, førti år, ett tall | alt sammen, satt sammen |
| **O** | Budrunden | Regn ut smertegrensen hjemme, by mot Bjarne, og hold den | at egenkapitalen betaler dokumentavgiften før noe går inn i boligen, og at et bud er bindende |
| **P** | Fellesgjelden | Finn høyeste bud på en borettslagsleilighet med lav prisantydning, og felleskostnaden når avdragene starter | at fellesgjelden spiser gjeldstaket, og at avdragsfrihet er utsatt betaling |

Oppdragene låser opp hverandre i en rekkefølge som er der av en grunn: du får
ikke regne på boliglån før du har vært gjennom gjeld og risiko, og
**Tidsmaskinen** i toppetasjen av Pensjonstårnet krever seks av de andre.
**Budrunden** i Visningsboligen og **Fellesgjelden** i Borettslaget krever oppdrag L, og
står utenfor finalen: de kom inn 2026-11-17, og en spiller som alt har løst N, skal ikke
miste det. Det samme gjelder **Q**, **R** og **S**, som kom 2026-12-28 og krever henholdsvis B, E og C. Den som alt
hadde løst A til P, beholder slutten, fargene, XP og merkene (`stat.slutt`, sjekket i `test-lagring.js`).

Ingen oppdrag kan løses ved å gjette. Der du kan svare feil, får du en forklaring
på hvorfor det var feil, og lov til å prøve igjen.

## Kunnskapskortene

Førti kort ligger gjemt rundt i byen, fem per bydel. Hvert kort er én setning som
står på egne bein: «Aksjeskatten er 37,84 %», «Et fall på 50 % krever 100 % opp»,
«Banken ber deg aldri flytte penger». Finner du dem, henger de på veggen i
Leiligheten, og de går inn i krøniken.

Plasseringene er **maskinkontrollert** (`sjekk-kort.js`): ingen kort ligger inni en
vegg, et tre eller utenfor kartet, og hvert kort har et fritt punkt innenfor
plukkeradiusen. Tre av de førti måtte flyttes etter første måling.

## Progresjonen

XP fra oppdrag, kort, bygninger du besøker og innskudd du gjør. Femten titler fra
**BLAKK** til **INVESTOR**, og hele stigen er 8 540 XP mot ca. 10 900 tilgjengelige
en spiller som gjør alt, når toppen. (Første forsøk hadde en kurve der man
havnet på nivå 8 av 15 med alt løst. Det øverste nivået sto i menyen som noe
ingen kunne nå.)

**Krøniken** i pausemenyen får én linje for hvert oppdrag du løser og hvert kort
du finner. Til slutt er den en lesbar oppsummering av alt spillet har lært deg.

## Livet i byen

Byen sto stille før: alle oppdragene kunne løses på én spillmåned, så lønn, buffer og uhell skjedde aldri. Fra 2026-12-24:

- **Tre måneder per oppdrag.** Etter «Ferdig» går det tre måneder (`visKvartal`), og så kommer **ett valg** fra `LIVET`:
  ett per oppdrag, med to svar, der du får bruk for det du nettopp lærte. Utfallet er det samme for alle og står forklart.
  Det er ikke lotteri. Lukkes fanen, ligger kvartalet i `stat.ko` og kommer neste gang.
- **Trivsel (♥)** går ned med tre hvert kvartal. Uten det var det kloke valget alltid også det triveligste, og da er det ikke noe valg.
- **Byens tabell.** Fru Åkre, Halvard og Nervøse Nils har samme lønn, samme marked og samme uhell som deg. Bare valgene er
  ulike (`naboMaaned`). Det er en konkurranse mot vaner, ikke mot andre spillere, og ingenting sendes.
- **Fast trekk** til buffer og indeksfond, en bryter som åpner etter oppdrag C og H.
- **Stjerner** for feilfri løsning, fjorten **merker**, og figurer som husker hva du gjorde.
- **Fargene.** Hver bydel er grå til oppdragene der er løst (`graahet`). Minikartet følger. Status står fortsatt i menyen med
  symbol og ord, for fargen er stemning og ikke informasjon.
- **Slutten** (`visSlutt`) er ikke en karakter, men en av fire typer etter formue og trivsel, med tekst som kan kopieres.

Lærermodus har ikke kvartalene eller den grå byen. `RR.liv(false)` slår dem av i tester som måler noe annet.

**Markedet i et nytt spill er valgt.** Frøet gir 1,26 ganger pengene på fire år, og medianen av 4 000 frø er 1,27, med ett
tydelig fall på veien. Med et flaksfrø ville tabellen lært bort noe som ikke stemmer.

Lånt inspirasjon: korte tosidige valg fra *Reigns* og *Spent*, fargene fra *Gris*, den daglige gåten fra *Wordle*.

## Runde fire: årstider, ting å spare til og ting å finne (2026-12-27)

- **Årstid og høytid.** `arstid()` følger datoen i spillet, så hvert oppdrag gir en ny årstid. `hoytid()` følger den ekte kalenderen.
- **Kjøp.** Alt går gjennom `vare()` og `kjop()`: bare penger på brukskontoen, aldri kreditt, og `alternativ()` viser hva prisen
  kunne blitt i indeksfond. Garderoben, huset, rommet og bruktbiltomta bruker det samme.
- **Kjøretøy.** Bua viser hva de koster i året (`F.kjoretoyAar`). Tallene er anslag og merket som det. Ingen kan bli påkjørt.
- **Fiske, småoppdrag og samlebok.** Timing avgjør fangsten, aldri flaks. Timelønna sammenlignes med jobben (`F.fisketur`).
- **Ikke med vilje:** tilfeldige belønninger, dagsrekker, nedtelling og tap av fremgang. Spillet brukes i skolen og advarer mot kasinoet.
- **Oppdragene er regnet over på nytt.** C hadde et hull som ikke fantes: dagpengene dekket utgiftene. Nå sier du opp selv og er to
  måneder uten lønn. F brukte real + prisvekst i stedet for Fisher. L regnet med en annen lønn enn skyveren viste.

## Dagens rentegåte

`dagens.html` (evers.no/renteriket/dagens.html): ett regnestykke om dagen, likt for alle, med seks forsøk. Etter hvert forsøk
viser pil, ord og fylte ruter hvor nær du er. Gåten bestemmes av datoen i Oslo, og alle sju typene kommer én gang i uka.
Alle tall som trengs, står i spørsmålet, så **ingen satser må oppdateres i januar**. Forsøkene lagres i `rr-dagens` i nettleseren.
Siden teller hvor mange gåter du har løst, men ikke dager på rad: en dag du hopper over, skal ikke koste noe.

## Kontroller

- **WASD / piltaster**: gå · **Shift**: løp
- **Mellomrom / Enter**: snakk, gå inn, handle, og trykk på knappen som har fokus (Tab flytter den)
- **Esc**: meny, eller lukk det som er åpent · **M**: lyd av/på
- **Mobil:** styrekors nede til venstre, HANDLE og MENY nede til høyre. Et trykk på
  snakkebobla blar i den, og − og + ved hver skyver flytter ett trinn. Formue,
  brukskonto og dato oppe til venstre, klar av minikartet; XP og hintstripe over
  knappene.

## Pausemenyen

Seks faner: **oppdrag** med låst/åpen/løst-status, stjerner og krøniken, **samlebok** (kunnskapskort med funn per
bydel, merker, fangster og småoppdrag), **utseende**, **statistikk** (formue, måneder spilt, skritt, riktige svar),
**hjelp og innstillinger** med kontroller, lyd, ny runde og nullstilling, og **satser og kilder**, hele
SATSER-blokka i lesbar form, med årstall og forbehold.

## Satser og kilder

Alle tall som kan endres av politikere står i **én blokk** øverst i fila
(`SATSER`), med årstall, og ingen andre steder. Verifisert **31. juli 2026** mot
Skatteetaten, Finansdepartementet, Finanstilsynet, Norges Bank, SSB, NAV og
Kartverket. Makrotallene (styringsrente, boliglåns- og innskuddsrente, KPI og
lønnsvekst) er oppdatert **15. oktober 2026** mot Norges Bank og SSB, og
boliglåns- og innskuddsrenten på nytt **29. oktober 2026** (septembertall) og
**27. november 2026** (oktobertall), KPI **10. november 2026** (oktobertall) og
forbrukslånsrenten samme dag (2026K3). Skattesatsene er for **2027**: vedtatt av
Stortinget 14. desember 2026 og lest i vedtaksteksten **15. desember 2026**. Med
2027-satsene og oktoberrenten (5,31 %) binder **gjeldsgraden** så vidt ved
startlønna i oppdrag L. Vippepunktet er 5,35 % (5,18 % med 2026-satsene, og da
bandt betjeningsevnen). Fasiten i oppdraget følger den
skranken som faktisk binder, så den tåler neste renteendring.
Tinglysingsgebyrene (581 kr for skjøte og 581 kr for pantedokument) er lest i
Kartverkets prisliste for 2027 og i forskriften (FOR-2026-12-21-3211) den
**1. januar 2027**. Budreglene i oppdrag O er lest på Lovdata 17. november 2026:
eiendomsmeglingsforskriften § 6-3 tredje ledd og § 6-4 annet ledd, og
avtaleloven § 7.

| Post | Verdi | Merknad |
|---|---|---|
| Alminnelig inntekt | 22 % | |
| Aksjeinntekt | 37,84 % | 22 % × oppjusteringsfaktor 1,72 |
| Trygdeavgift, lønn | 7,5 % | ned fra 7,6 % i 2026 |
| Frikortgrense | 100 000 kr | 100 000 f.o.m. 2025; 70 000 i 2024 |
| Personfradrag | 121 155 kr | |
| Minstefradrag, maks | 99 550 kr | 46 % av lønn |
| Trinnskatt | fem trinn fra 235 150 kr | 1,7 % → 17,9 % |
| Skjermingsrente | 3,6 % | **gjelder 2025.** 2026-satsen fastsettes i januar 2027 |
| IPS, maks per år | 25 000 kr | 15 000 i 2025, hevet til 25 000 f.o.m. 2026 |
| BSU | 10 % av inntil 27 500 kr, tak 300 000 kr | t.o.m. året du fyller 33 |
| Formuesskatt | bunnfradrag 1 990 000 kr, 1,0 % | omlagt mellom stat og kommune i 2026, samlet sats uendret |
| Primærbolig, formuesverdi | 25 % opp til 14 mill., 70 % over | grensen hevet fra 10 mill. f.o.m. 2026 |
| Egenkapitalkrav bolig | 10 % | ned fra 15 % ved årsskiftet 2024/25 |
| Maks gjeldsgrad | 5 × brutto årsinntekt | uendret, og det er ofte denne som binder |
| Rentestresstest | +3 prosentpoeng, minimum 7 % | brukes i betjeningsevnekravet |
| Dokumentavgift | 2,5 % | fritak: nybygg ikke tatt i bruk, og borettslagsandeler |
| Rentefradrag | 22 % | |
| Folketrygd | 18,1 % opp til 7,1 G | G per 1. mai 2026: 136 549 kr |
| OTP, minimum | 2 % fra første krone | |
| Styringsrente | 4,50 % | hevet 24. september 2026 |
| Boliglånsrente | 5,31 % | snitt utestående, oktober 2026 (SSB) |
| Studielånsrente, flytende | 4,784 % | januar og februar 2027 (Lånekassen) |
| Basislån | 15 488 kr × 11 måneder = 170 368 kr | studieåret 2026–2027 (lanekassen.no, lest 2026-12-28) |
| Studiestipend | inntil 40 % av basislånet | borteboer. De siste 25 prosentene krever fullført grad |
| Inntektsgrense for stipend | 243 040 kr | 2027, støtte hele året (234 821 kr i 2026), forskrift om utdanningsstøtte § 98 (Lovdata, lest 2026-12-25). 5 % av det overskytende per måned med støtte |
| Depositum | høyst 6 måneders leie, på egen konto i leierens navn | husleieloven § 3-5. Lest i regjeringens engelske oversettelse (endret per 2009) 2026-12-28. Innst. 45 L (2025–2026) endrer bare § 12-5. **Lovdata lot seg ikke lese: kontroller der.** Ingen fasit bruker tallet |
| Skattetrekk | 10,5 måneder | ingenting i feriemåneden, halvt i desember |
| Feriepenger | minst 10,2 % | ferieloven § 10 |
| Dagpenger etter egen oppsigelse | ingen de første 18 ukene | folketrygdloven § 4-10, nav.no/dagpenger (lest 2026-12-27) |
| Dagpenger, krav til inntekt | 1,5 G siste 12 måneder | folketrygdloven § 4-4 (eller 3 G siste 36) |
| KPI | 3,3 % | november 2026 (SSB), mål 2,0 % |
| Realavkastning aksjer | 5,2 % | DMS verdensindeks 1900–2024 |
| Oljefondet, netto realt | 4,51 % | faktisk oppnådd siden 1998, per 30.06.2026 (NBIM) |
| Forvaltningshonorar | 0,25 % indeks / 1,30 % aktiv | Finanstilsynets prisundersøkelse nov. 2024: globale indeksfond 0,18–0,61 %, aktive globale 0,75–2,00 % |

**Årlig ettersyn.** Sjekk `SATSER` mot Skatteetaten hver januar. Det som endres
oftest: trinnskattens innslagspunkt, personfradrag, minstefradrag, skjermingsrente,
grunnbeløpet (1. mai) og styringsrenten. Endrer du ett tall der, følger hele
spillet etter, og ingen tall er skrevet inn i noen tekst.

Tre forbehold står også i spillet selv, fordi de er ærligere enn å late som:
skjermingsrenten for inneværende år **finnes ikke** før januar året etter;
gebyrtallene er fra november 2024, som er den nyeste prisundersøkelsen som finnes;
og verdensindeksens 5,2 % er **ikke** MSCI World, som er en annen indeks med en
annen starttid.

## Modellvalg som er verdt å vite om

**Oppdrag J-banen er konstruert, ikke tilfeldig.** Fire fall på 38–52 % ligger på
faste måneder, hver med en opphenting som tar igjen forrige topp, og grunndriften
løses numerisk ved åpning slik at de tretti årene lander på `F.nominell(realAksjer,
kpi)`. Det er et bevisst valg: oppdraget påstår i fasiten at fallene henter seg
inn, og en tilfeldig bane kan ikke garantere det. Prisen er at banen er én
historie og ikke et anslag, og teksten sier det.

**Innboforsikringen er priset slik en forsikring er.** En vannskade kommer med 0,7 % sjanse i måneden og koster
15 000–60 000 kr, eller 4 000 kr i egenandel. Det er spillets anslag, og det står på skjermen hos VERN & VAKT. I snitt
dekker forsikringen 235 kr i måneden og koster 320: litt dyrere enn det den gir, som er hele poenget med teksten der.

**Eie eller leie har to svar.** Renta er nominell og alternativkostnaden reell, så inflasjonen som spiser av lånet må med.
Med 2 % prisvekst er det litt dyrere å eie, med dagens KPI billigere. Visningsboligen viser begge.

**Oppdrag N og G dømmer på medianen av mange løp, ikke på ett.** N kjører 500
førtiårsløp, G kjører 1 200 per sparemål. Frøene er faste, så tallene er
deterministiske og hopper ikke av seg selv. 5.- og 95.-persentilen vises, fordi
medianen alene skjuler det som gjør sparing vanskelig.

**Oppdrag H dømmer på fordelingen, ikke på de fem årene du så.** De fem årene er
der for dramaet og for loggen; verdiktet kommer fra 2 000 femårsperioder med
samme fordeling. Grunnen er at fem år er støy: alle seks alternativene har samme
forventede avkastning i modellen, så et krav om positiv avkastning etter fem år er
et krav om flaks.

Tre steder gjør spillet noe som ikke er åpenbart, og der et enklere valg ville
gjort tallene subtilt gale.

**Driftkorreksjonen.** 5,2 % fra DMS er *annualisert* avkastning. Mates den rett
inn som drift i en tilfeldig gang, mister medianen σ²/2 ≈ 1,4 prosentpoeng i året,
og simuleringen leverer systematisk mindre enn tabellen ved siden av påstår.
`F.drift(g, σ)` legger til σ²/2 slik at **medianutfallet** treffer det spillet
lærer bort. Målt av `test-matte.js` over 4 000 forløp på tretti år: uten
korreksjonen ligger medianen på 3,78 %, med den på 5,29 %.

**Fire lånskranker, ikke to.** Utlånsforskriften § 5 er et krav om *betjeningsevne*
at du skal ha nok igjen til å leve etter at renta har steget tre prosentpoeng, og
i praksis er det ofte den som stopper folk, ikke egenkapitalen. `F.laaneramme`
regner derfor egenkapital, gjeldsgrad *og* betjeningsevne, og lar eksisterende
gjeld spise av gjeldstaket. Ved startlønna i spillet ligger gjeldsgraden på
2 280 000 og betjeningsevnen på 2 301 590, altså tjueen tusen fra hverandre. Det er
nettopp derfor banker sier nei til lån de to første kravene godtar.

**Indeksfondet er ikke et gratis aktivum.** I oppdrag H er indeksfondets
avkastning definert som den likevektede snittet av de fem sektorene. Det betyr at
det ikke er immunt mot at en sektor faller. Det er bare aldri avhengig av at én
av dem ikke gjør det. Første utgave ga indeksfondet sin egen, mildere avkastning,
og «beviste» dermed diversifisering ved å dele ut noe gratis. Den varianten tåler
ikke at spilleren regner etter.

## Teknisk

- Canvas 2D for byen, **ekte DOM for minispillene**. Det gir lesbare tall,
  tastaturnavigasjon gratis, og lar testene klikke seg gjennom med vanlige
  selektorer. Grafene inne i minispillene er små lerret med en egen linjemotor.
- **Finansmotoren (`F`) er rene funksjoner uten tilstand og uten tegning.** Alt
  spillet påstår om penger kommer derfra, aldri fra en tekststreng. Det er derfor
  `test-matte.js` kan bevise 162 påstander uten å åpne spillet.
- **Rentekonvensjon, holdt fra hverandre med vilje:** avkastning regnes
  geometrisk (`mndRente`), fordi den oppgitte avkastningen *er* den årlige. Lån
  regnes nominelt/12 (`mndFraNominell`), fordi det er slik norske lån oppgis, og
  differansen er ikke avrunding: 22,9 % nominelt er 25,5 % effektivt. Effektiv
  rente **med** termingebyr løses numerisk som en IRR, fordi den ikke har lukket form.
- **Spillet startet ved midnatt.** Døgnfasen manglet en forskyvning, så
  `nattMengde()` sto på maksimum i sekundet du trykket START. Førsteinntrykket var
  en svart skjerm med noen gule lapper i. Nå åpner byen klokka 07:12.
- **Verden tegnes ikke under et overlegg.** Minispillene ligger over hele skjermen
  med `backdrop-filter`, og nettleseren måtte regne om uskarpheten for hver ramme
  fordi lerretet under fortsatte å endre seg. Målt: **21 fps med tegning, 60 uten.**
  Lerretet er urørt, så det står ferdig tegnet i det overlegget lukkes.
- **`createLinearGradient` per bygning per ramme** var den dyreste linja i Bakgata
  om natta. Erstattet med tre flate bånd som ser like ut på disse størrelsene:
  22,4 → 16,7 ms. Glødesprites på vinduer og lykter kulles på avstand, siden en
  natt-skjerm full av opplyste vinduer bare gir kostnad, ikke bilde.
- **Bakken bygges én gang** til et eget lerret i halv oppløsning, glødene bakes
  til sprites, og vignetten caches per vindusstørrelse.
- **Musikken planlegges én takt av gangen** med ca. to sekunders forsprang. Legger
  man ut hele runden, ligger hundrevis av noder i lydgrafen samtidig og lydtråden
  går gjennom alle for hver sampleblokk. Fire temaer, ett per bydelstype, alt i en
  liten WebAudio-synth, ingen lydfiler. Forgasserdalens etterkommer: Startgata er
  varm og enkel, Bankgata kjølig og ordnet, Børstorget har puls, Bakgata er urolig.
- **Lagring skjer på timer, ikke i løkka**: hvert sjette sekund. Målt: 15
  skrivinger på 391 rammer. All lesing går gjennom `lesTall`/`lesSett`/`lesObj`,
  som gir standardverdien i stedet for å krasje. `test-lagring.js` planter 294
  kombinasjoner av ødelagte nøkler og krever at spillet fortsatt starter og at alle
  seks fanene i menyen åpner.
- **Nullstilling rydder både lagring og minne.** Sletter man bare nøklene, skriver
  tilstanden i minnet seg selv tilbake ved neste lagring seks sekunder senere.
  Testen venter åtte sekunder nettopp for å fange det.
- **Tastelyttere hopper av hvis hendelsen kommer fra et `<input>`.** Uten det spiser
  W, A, S, D og mellomrom tegnene i skyvekontrollene inne i minispillene.
- **Landemerkene hadde et handlingsfelt fire piksler bredt.** Kollisjonsradiusen
  rundt statuen og treet var nesten like stor som radiusen der man kunne trykke
  handle, så de føltes ødelagte. Handlingsfeltet ligger nå klar av kollisjonen.
- Mobil-layouten er **målt, ikke antatt**: `test-mobil.js` henter bokser for alle
  HUD- og kontrollflater på 390×844, 360×640 og 820×1180 og feiler hvis to
  overlapper. Både `#hud × #minimap` og `#xpwrap × #hint` var reelle overlapp som
  ble funnet slik. Alle kontrollknapper er minst 44×44 px.
- Auto-pause ved fanebytte, `prefers-reduced-motion` respekteres, indekshistorikken
  er begrenset til 180 punkter.
- **Minispillene er ekte DOM, og det er også et tilgjengelighetsvalg.** Alle
  klikkbare elementer i alle nitten oppdrag kan nås med Tab, brikkene i
  budsjettpuslespillet er `<button>` og ikke `<div>`, og det finnes en
  `:focus-visible`-regel så man ser hvor man står. Lerretet har en
  alternativtekst som sier hvordan man kommer til innholdet, siden et canvas
  ikke kan leses. To farger måtte lysnes for å komme over 4,5:1: `--fare`
  lå på 4,44 og småteksten på tittelskjermen på 3,57. Fare-knappen har sin egen,
  mørkere bakgrunn, fordi hvit tekst på den lysere rødfargen bare gir 3,7:1.
- Én kjent begrensning: `user-scalable=no` i viewport-taggen. Touch-kontrollene
  trenger det for at gassknappen ikke skal zoome, men det hindrer knipezoom.
  `test-tilgjengelighet.js` skriver det ut ved hver kjøring i stedet for å skjule det.

## For lærere

`laerer.html` (evers.no/renteriket/laerer.html) er en egen side for lærere: hvilke
kompetansemål i LK20 hvert oppdrag treffer, sitert ordrett fra Udirs bokmålsoversettelse
(MAT01-06, SAF01-05, MAT08-01, lest 17.11.2026), og et opplegg for én skoletime med
regneoppgaver og fasit. Koblingen mellom oppdrag og mål er vår vurdering, og siden sier det.
Spillet lenker til den fra kortet «Om spillet» under «Satser og kilder» i menyen («Er du
lærer?»). Lenken åpner i ny fane, fordi spillet lagrer hvert sjette sekund og det siste
ellers kunne gått tapt.

**Lærermodus:** `?laerer` i adressen (evers.no/renteriket/?laerer) åpner alle nitten
oppdrag, og menyen (Esc / MENY) får en **Åpne**-knapp ved hvert av dem. Ingenting leses
fra eller skrives til nettleserens lagring i lærermodus: `store` bytter til et kart i
minnet som forsvinner med fanen. Grunnen er delte maskiner, der en lærer ikke skal
overskrive elevens fremgang og heller ikke starte midt i den. Merkelappen LÆRERMODUS
står i HUD-en på skrivebord og over MENY-knappen på berøringsskjerm: på 360 px med gjeld
synlig er HUD-en tre rader høy, og der havnet den oppå oppdragsboksen.

**Rett til ett oppdrag:** `?laerer&oppdrag=D` åpner Rentetrappa med en gang, uten oppdragene foran. Navnene i tabellen
på lærersiden er slike lenker. Parameteren virker bare sammen med `laerer`, så den kan ikke brukes til å hoppe over
rekkefølgen i et spill som lagres. På papir får regneoppgavene ett ark og fasiten et eget.

## Julekalenderen

`julekalender.html` (evers.no/renteriket/julekalender.html) er sesongvare for desember
2026: 24 bankbokser i hvelvet i Bankgata, én luke hver morgen fram til julaften. Hver luke
er et kunnskapskort fra spillet og en oppgave med fasit bak «Vis svaret». Lukene åpner
etter **norsk** dato (`Europe/Oslo`), uansett hvilken tidssone maskinen står i, og en side
som står åpen over midnatt åpner neste luke av seg selv. Etter nyttår er alle åpne, og
siden sier at tallene gjelder 2026. Ingenting lagres, og ingenting sendes.

Status bæres av tekst og form, ikke av farge: en låst boks har nøkkelhull og «LÅST · 5.
DES.», en åpen har håndtak og «ÅPNE», og dagens luke sier «I DAG». Fasiten regnes ut på
nytt av `test-jul.js` med egne formler og satsene for 2026 skrevet inn i testen; så lenge
spillet står på 2026, sjekkes det i tillegg at satsene er like spillets.

## Øvingsrommet for budrunden

`budrunden.html` (evers.no/renteriket/budrunden.html, fra 2026-11-18) er øvingsrommet til oppdrag O. Oppdraget
lærer regnestykket med ett fast tilfelle; her øver man på å **holde** grensen når budrundene er ulike hver gang.
Hver sak (frø i `?sak=`) har prisantydning, finansieringsbevis og egenkapital. Spilleren regner ut sitt høyeste bud
(sjekket mot `maksBud`, en kopi av `F.maksBud`), og byr så mot én til tre motbydere med skjulte grenser, hoppbud og
korte frister, med 20 sekunders betenkningstid (12 når fristen er kort) eller uten tidspress. Etterpå: utfallet med symbol og ord (kjøpt
innenfor grensen, riktig å tape, holdt grensen, bød over grensen, ga opp før grensen), motbydernes grenser, budjournalen anonymisert og en øvingslogg
for fanen. Motbyderne er en modell, og siden sier det. Ingenting lagres, og ingenting sendes. Fasiten i oppdrag O
lenker hit.

## Handlingsregelen

`handlingsregelen.html` (fra 2026-11-26, idé 47) er et spill om statsbudsjettet, ikke om husholdningen. Spilleren
styrer én stortingsperiode av gangen fra 2028 til 2077: uttaket fra oljefondet, skattenivået, hvor raskt ytelser og
tjenester skal bli bedre, og sju reformer for pensjonsalder og sysselsetting. Utfallene er gapet
(inndekningsbehovet), fondet per innbygger og generasjonsbalansen. Startpunktet er Nasjonalbudsjettet 2027 (fondet
ved inngangen til 2027 og budsjettets bruk av fondsmidler), banen videre er referanseforløpet i Perspektivmeldingen
2024 (tabell 3.2, 3.3, 3.4, 7.2 og 7.3 og boks 7.4), og befolkningen er SSBs framskrivinger fra 2026. Spilt med
referansebanens valg gjenskaper modellen meldingens underskudd hvert år og gapet i 2033 og 2060, og testen krever
det. Alt som ikke kommer fra kildene, står som anslag på siden: forlengelsen etter 2060, når reformene virker,
mellomtrinnene i standardveksten og hendelsene (børsfall av størrelsene i meldingens figur 7.14 og oljeprisfall).
Dommen bygger på dine valg uten hendelser, så den krever ikke flaks. Statsfinans og makro, ikke råd om
verdipapirer. Ingenting lagres, og ingenting sendes. «Om spillet» under Satser og kilder lenker hit, i ny fane.

## Uten nett

Spillet kan installeres som en app og spilles uten nett (fra 2026-11-18). `manifest.webmanifest`
gir navn, farger og ikoner (`ikon-*.png`, tegnet fra faviconet), og `sw.js` er en service worker
som gjør to ting: **nettet først**, og den lagrede kopien bare når nettet svikter. Satsene skifter
hver januar, og en spiller skal aldri sitte med fjorårets tall fordi en gammel kopi svarte først;
hvert vellykket svar oppdaterer kopien, og hentingen går forbi nettleserens egen cache
(`no-cache`), så GitHub Pages' `max-age=600` ikke holder igjen en ny utgave. Lærermodus
registrerer ingenting, og forespørsler med `?laerer` lagres ikke. Over `file://` registreres
ingenting. I spillet står det under Satser og kilder → Om spillet hvordan man installerer.

## Besøksmåler

Spillet teller besøk (fra 2026-12-20) med samme måler som resten av evers.no: én `sendBeacon` til egen Worker når
spillet åpnes, med stien, verten besøket kom fra og om det er en inngang. `?ref=` sendes ikke herfra, siden en slik
lenke kan ha et navn i seg. Workeren legger til land og enhetstype. Ingen cookies, ingen id, ingen IP-adresse lagres, og ingenting om spilleren eller fremgangen
sendes. Lærermodus teller ikke, og `?nostats` (her eller på forsiden) slår av tellingen i egen nettleser. `laerer.html` forteller
om dette under «Personvern». Lærersiden, julekalenderen, øvingsrommet og Handlingsregelen sender fortsatt ingenting.

## Testing

Femten filer, 2484 sjekker. `bash test-alle.sh` kjører alt over `file://`,
`bash test-alle.sh --http` starter en lokal server og kjører alt på nytt over HTTP.
Begge må være grønne: siden serveres over HTTPS i produksjon, og `file://` har sitt
eget origo-oppsett for `localStorage`.

| Fil | Hva den beviser |
|---|---|
| `test-matte.js` | Finansmotoren mot **uavhengig regnede** fasitverdier: samme svar, andre formler. Måler også at driftkorreksjonen faktisk gjør medianen lik den oppgitte avkastningen — innenfor 0,05 pp, på de tre kombinasjonene spillet bruker — og at `F.nominell` er Fisher og ikke `r + i`. Skatt på ni inntektsnivåer, annuitetsplaner, IRR med gebyr, ASK-uttak, formuesskatt, Fisher, lånerammer, stresstest, diversifiseringsgrense. Sjekker også hver tallpåstand spillet gjør i **tekst**. |
| `test-verden.js` | At skyggene peker vestover om morgenen og østover om kvelden, er kortest og hardest midt på dagen og nesten borte om natta. At natta er dypere i januar enn i juli. At Jobbsenteret er mørkt kl. 02 og Kasino Fortuna lyser. At alle elleve severdighetene kan nås til fots, står i minst fire bydeler, og at oksen lyser i oppgang og bjørnen i nedgang. At ingen bydel er mer enn 520 px fra en lyktestolpe. At tyngste tegnede ramme er under 4 ms av de 16,7 som finnes. At byen har inflasjon og lønnsvekst, og at ingenting sprekker over førti år. At Fondsbutikken trekker skatten den lover. Bevegelse i seks retninger, at Shift faktisk er raskere, at vegger stopper og dører ikke gjør det, at **alle åtte bydeler kan nås til fots** (bredde-først-søk gjennom spillets egen kollisjon), at hver av de 25 dørene svarer med minst 160 tegn innhold, og at hver figur har minst to dialoglinjer. Og siden juli 2026: at en spiller som *står inne i en vegg* kommer seg ut med tastene, at `start()` aldri setter spillet i gang på et blokkert punkt, og at dialogtelleren teller linjene som er igjen, ikke den du leser. |
| `sjekk-kort.js` | Alle førti kort er fysisk mulige å plukke opp, ligger inne på kartet, er spredt over bydelene, og plukkes faktisk opp når man går dit. |
| `test-oppdrag.js` | **Alle nitten oppdrag spilles gjennom med ekte klikk.** For hvert av dem sjekkes også at et *feil* svar ikke gir seier, og at fasitteksten sier det den skal. Til slutt: at nitten oppdrag gir minst nivå 11, og at alt løst pluss alle kort gir INVESTOR. Siden juli 2026 også: at oppdrag J-banen faktisk henter seg inn igjen fire ganger og treffer spillets egen avkastning, at oppdrag N dømmer på medianen av 500 løp og at tabellen går opp krone for krone, at oppdrag H ikke kan klares med flaks og gir de samme fem årene ved omstart, at oppdrag D regner 42 år, at spillerens gjeld spiser av gjeldstaket i oppdrag L, at **ingenting skriver «NaN», «undefined» eller «Infinity»** i noen av de seksten oppdragene eller de 25 bygningsskjermene, verken for en fersk eller en ferdig spiller; at **ingen oppdrag er løst i det det åpnes** og at ingen (unntatt D, som er ett tall) løses ved å flytte én enkelt skyver; at **ingen bygning tilbyr et oppdrag før kravene er løst**; og at oppdrag C sitt eget regnskap bunner ut der teksten sier at det gjør. Fra november 2026: at oppdrag O starter på fella (lån + egenkapital), at verken et bud over grensen eller å gå ut mens neste bud er innenfor gir seier, og at ingen av de tre stegene gir seier alene; og at oppdrag P starter på budet uten fellesgjeld, og at ingen av de tre gale felleskostnadene gir seier. |
| `test-mobil.js` | Ingen HUD-overlapp på tre skjermstørrelser, ingen flate utenfor skjermen, alle knapper minst 44×44, at styrekorset faktisk flytter spilleren, og at MENY lukker minispillet i stedet for å legge menyen oppå det. |
| `test-lagring.js` | Fremgang overlever omlasting; 308 kombinasjoner av ødelagt lagring tar ikke ned spillet; nullstilling rydder minne så vel som lagring og skriver ikke tilbake etterpå; lagring skjer på timer. |
| `test-laerer.js` | At lærersiden følger spillet: én rad per oppdrag i spillets rekkefølge og med spillets navn, riktig tallord for antall oppdrag, at hvert tall i fasiten regnes ut på nytt, at siden ikke har skript eller eksterne ressurser og bare lenker ut til Udir, at **besøksmåleren sender nøyaktig det «Personvern» sier** (én melding per besøk, tre felt, ikke spørrestrengen, ikke i lærermodus), og at lenken til lærermodus bruker parameteren spillet leser. At lærermodus **verken leser eller skriver** elevens lagring (localStorage er byte-likt før og etter en økt der oppdrag løses og «nullstill» trykkes), at alle seksten åpnes med et ekte klikk på Åpne og menyen lukker seg, at vanlig modus låser som før, og at merkelappen ikke overlapper noe på 390×844 og 360×640, også med gjeld synlig. At lenken «Er du lærer?» står i «Om spillet», peker på `laerer.html`, åpner i ny fane med et ekte klikk mens spillet blir stående, er understreket, har minst 4,5:1 mot kortet, nås med Tab og får fokusringen. Fjorten mutanter felt (17.11.2026), og seks til på lenken (18.11.2026). |
| `test-tilgjengelighet.js` | Kontrast regnet ut fra de **faktiske** fargene i DOM-en, ikke fra CSS-en man tror står der: 22 elementer mot WCGA 2.1 AA. At alle klikkbare elementer i alle nitten oppdrag kan nås med Tab, at brikkene er ekte knapper, at det finnes en `:focus-visible`-regel, at **hvert statuselement i alle nitten minispillene bærer symbol OG ord** og ikke bare farge — malt etter at det første valgkortet er trykket, siden fasit-boksen og «feil»-merket ikke finnes før spilleren har svart. Og at **statusfargene faktisk skilles under deuteranopi og protanopi** (Viénot 1999-simulering + CIE76 ΔE på de levende fargene): den gamle grønn/rød-paletten lå på ΔE 19,0 på tekst og 2,7 på flater — praktisk talt samme farge — og oppfylte likevel 4,5:1 hele veien. Kontrast og fargeblindhet er to forskjellige krav. Til slutt at spillet starter med `prefers-reduced-motion`. |
| `test-jul.js` | At julekalenderen følger spillet: 24 luker og 24 ulike kort, hvert med spillets tittel og bydel, og at **hver fasit regnes ut på nytt** med testens egne formler (lønnsskatt trinn for trinn, sparing summert ledd for ledd). At lukene åpner på norsk dato: ingen før 1. desember, én kl. 00:05 første dag, fem når klokka er 23:30 UTC 4. desember, alle på julaften og etter nyttår, og at neste luke åpner over midnatt uten omlasting. Med mus og tastatur: at Tab følger veggen, at Enter åpner, at svaret er skjult til man ber om det, at Esc lukker og gir fokus tilbake, at en låst luke ikke åpner men sier når den gjør det, og at hver boks sier status i tekst. Kontrast mot de mørkeste stoppene i gradientene, ingen sideveis rulling og ingen overlapp på 390 og 360 px, ingen dør-animasjon med `prefers-reduced-motion`, og at siden verken laster, sender eller lagrer noe. |
| `test-budrunden.js` | At øvingsrommet for budrunden regner som spillet: de fire satsene er spillets, og `maksBud` gir det samme som `F.maksBud` i 300 tilfeller. At motoren holder det siden lover over 500 saker: den som holder grensen får aldri feil og både vinner og taper, den som byr videre får «bød over» nøyaktig der den ikke vant innenfor, og den som gir opp med en gang får høre det; journalen er stigende, i hele tusen, med frist etter budet, og samme sak og samme valg gir samme runde. Så spilt med ekte klikk: feil grense for høyt og for lavt, to feil gir fasiten, holde og vinne, holde og tape, eget bud over grensen, gi opp for tidlig, «Samme sak igjen», øvingsloggen. Tidspress med styrt klokke (ute etter 20 s, ikke uten tidspress), Tab og fokusring, kontrast målt, 390 og 360 px, redusert bevegelse, at modellen står på siden som anslag, og at ingenting sendes eller lagres. |
| `test-handlingsregelen.js` | At kildene henger sammen (underskuddets økning i tabell 3.4 er uttaksbidraget i tabell 7.2, tabell 7.2 går opp, bufferen er 0,3 % av fondet, reformene summerer til tabell 7.3, nasjonalbudsjettet går opp), og **kalibreringen**: spilt med referansebanens valg treffer modellen meldingens underskudd hvert år 2025–2060 og gapet i 2033 og 2060 innenfor 0,3 prosentenheter, og standardvekst som før gir boks 7.4s gap. At ingen streng utenfor `SATSER` har et siffer og ingen desimaltall står i koden utenfor `SATSER`. At spakene virker den veien de skal (1 prosentenhet skatt er 1 prosentenhet gap, mer uttak gir lavere gap nå og mindre fond senere), at hendelsene kommer så ofte som `SATSER` sier og ikke gjør banen dårligere i snitt over 3 000 frø, at startstillingen gir udekket gap og at spillet kan vinnes uten flaks. Så spilt med ekte klikk og piltaster til slutt: periodetabellen, nyhetene, dommen med symbol og ord (også banen med hendelsene), grafene med etiketter og pekerhjelp. Fargeblindhet målt på status og grafserier, kontrast, Tab og fokusring, 390 og 360 px (også grafteksten og tabellen), og at ingenting sendes eller lagres. |
| `test-pwa.js` | Uten nett, mot en egen server som serverer spillet under `/renteriket/` med `max-age=600` og ETag som GitHub Pages: at manifestet og ikonene er gyldige og har oppgitt størrelse, at Chrome leser manifestet uten feil og ikke finner noe som hindrer installering, at service workeren bare gjelder `/renteriket/`. Så **stenges serveren**: spillet lastes, START, mellomrom og gange virker, fremgangen lagres, og julekalenderen og lenker med spørrestreng lastes, mens en side man aldri har åpnet, feiler i stedet for å vise spillet. En ny utgave vises med en gang nettet er tilbake, tross `max-age`, og blir kopien. Lærermodus registrerer ingenting og skriver ingenting i kopien, gamle renteriket-kopier slettes mens andre apper på evers.no står, og `file://` prøver ikke å registrere noe. |
| `test-livet.js` | Livet i byen, der første oppdrag spilles med klikk og taster fra START: kvartalet kommer av seg selv, overlever at fanen lukkes og uteblir i lærermodus. At alle atten valgene gir samme utfall hver gang, at beløpet på skjermen er det som skjer, og at tallene i dem stemmer med egne formler. At naboene lever samme måneder som deg, at fast trekk er låst til C og H, at et dårligere forsøk ikke tar stjerner tilbake, og at fargen faktisk kommer tilbake i pikslene. Fire slutter, delingstekst uten kronebeløp, og søppel i lagringen. |
| `test-dagens.js` | Dagens rentegåte: 371 dager regnet på nytt, ledd for ledd fra tallene i spørsmålet, alle sju typene hver uke, samme gåte i New York og Tokyo, ny ved midnatt i Oslo. Spilt på telefon, og at siden ikke sender noe. |
| `test-fps.js` | Fps per bydel med musikk på, i løp, om natta, og med hvert graftunge minispill åpent. Måler også spillets egen rammetid og at et skyvedrag i oppdrag G — som kjører 3 × 1 200 simuleringer — tar under 400 ms. |

### Fire spillfeil funnet av testene, ikke av øyet

1. **Oppdrag D var uløselig.** Skyveren gikk i steg på 100 kroner, og fasiten på
   1 645 lå 2,7 % fra nærmeste posisjon, mens kravet var 2 %. Ingen kunne klare det.
2. **Oppdrag G hadde mål som ikke kunne nås.** Depositumet krevde 120 000 kroner
   av 108 000 innbetalt, uansett aksjeandel. Målene og kravene er nå satt etter å
   ha *målt* fordelingen for hver aksjeandel, så hvert mål har et vindu, og
   vinduene flytter seg oppover med horisonten: 0–35 %, 40–60 %, 65–90 %.
3. **Finalen løste seg selv.** `MINI.N` tegnet forhåndsvisningen ved åpning, og
   standardvalgene nådde målet, så oppdraget var fullført før spilleren rørte
   noe. Nå må du trekke i spaken.
4. **Diversifisering var jukset til.** Indeksfondet i oppdrag H hadde sin egen,
   mildere avkastning, uavhengig av sektorene. Se «Modellvalg» over.

### Én funnet av å bli fortalt om den

Den viktigste av dem alle, og den mest ydmykende: **spilleren kunne ikke bevege
seg.** Startposisjonen (470, 2020) lå inne i BUTIKKENs kollisjonsboks. Begge akser
blokkert, bom fast fra første sekund, i et spill som handler om å gå rundt i en by.

854 sjekker gikk grønt over den, fordi hver enkelt av dem kalte `RR.flyttTil()`
eller `RR.lukkAlt()` først og dermed flyttet spilleren vekk fra startpunktet før
den prøvde noe. Bevegelsestesten målte at tastene virker. Den målte ikke at de
virker *der spilleren faktisk begynner*.

Verre: symptomet dukket opp i en tidligere spilletest, der både gange og løping
tok «3,4 sekunder» over samme strekning. Det ble forklart bort som at testen var
for kort. Den var ikke for kort. Spilleren rørte seg aldri.

`test-verden.js` har nå en seksjon som gjør det en spiller gjør, uten et eneste
programmatisk grep: last siden, klikk START, les åpningsdialogen med mellomrom,
og gå i alle fire retninger fra der du står. Den krever også at startpunktet er
fritt i alle fire retninger, og at ingen figur står inni en vegg, som fanget at
politibetjent Odd sto inne i telefonkiosken.

### To funnet ved å spille

Testene beviser at spillet virker, ikke at det er til å holde ut. En gjennomspilling
av de første minuttene fant to ting ingen sjekk så etter:

- **Å utforske ble straffet.** Faste utgifter løp fra første måned, også før man
  hadde tatt jobben på Jobbsenteret. Uten inntekt ble de overtrekk, og overtrekk
  ble forbruksgjeld til 22,9 %. En spiller som gjorde nøyaktig det spillet ber om
  — «se deg rundt» — sto etter fem spilte måneder med **106 000 kroner i gjeld
  og negativ formue**. Nå starter økonomien når du blir ansatt; før det bor du på
  ingenting. `test-verden.js` har fått en seksjon som holder fella ute.
- **Oppdrag G møtte deg med 409 ord.** Nesten to minutters lesing før du fikk røre
  en skyver, mot 42–178 ord i de tretten andre. Kuttet til 288; kravene sto
  allerede i tabellen under hver skyver.

### Og nitten funnet av en uavhengig gjennomgang

Da spillet var ferdig og testpakken grønn, gikk en egen gjennomgang over alt
faglig innhold: hver sats mot kilden, hver formel, og hvert tall som står i
*tekst* mot det motoren faktisk regner. Den fant nitten ting. De alvorligste var
ikke kodefeil, men steder der spillet lærte noe galt:

- **Borettslaget lærte feil egenkapitalkrav.** Tabellen viste at en
  borettslagsleilighet krever mindre egenkapital i kroner enn en selveier til
  samme totalpris. Det er den vanligste misforståelsen på boligmarkedet, og den er
  gal: fellesgjeld regnes med i *både* gjeldsgraden og belåningsgraden. Kravet er
  10 % av totalprisen i begge tilfeller. Borettslagets ene reelle fordel er
  dokumentavgiften.
- **ASK-gevinsten var fem ganger for stor.** Tabellen sammenlignet beløpet på ASK
  *før* uttak med en vanlig konto *etter* skatt, og oppga differansen som
  gevinsten ved utsatt skatt. Latent skatt er ikke formue. Riktig sammenligning
  gir en femtedel av tallet, og gevinsten er fortsatt reell.
- **Stresstesten var oppført som et feil svar.** Oppdrag L lærte at
  betjeningsevnen ikke betyr noe, i et regnestykke der stressterminen var 56 % av
  nettolønna. Løsningen var å modellere kravet, ikke å omskrive teksten.
- **IPS ble begrunnet med skattetrinn.** Fradraget gis i alminnelig inntekt med
  22 % uansett hvilket trinn du er i, og uttaket beskattes med de samme 22 %.
  Gevinsten ligger i formuesskattefritaket og den utsatte skatten. Spillet sa det
  riktig ett sted og galt et annet.
- **All gjeld kostet boliglånsrente.** Låner du 50 000 av Rolf i Kvikklån til
  22,9 %, tok månedsoppgjøret 5,08 %. Spillet gjorde forbruksgjeld fire og en halv
  gang mindre farlig enn den er, i et spill der ett av oppdragene handler om
  nettopp det.
- **BSU og IPS var ikke bundet.** BSU-innskudd havnet i bufferen, så et uhell
  kunne betale tannlegen med dem; IPS havnet i porteføljen og kunne selges i
  Fondsbutikken, samtidig som skjermen sa «låst til 62 år». Begge har nå egne
  saldoer som teller i formuen, men ikke kan brukes.
- **Kryptoveddemålet hadde positiv forventningsverdi.** De sju utfallene ga et
  aritmetisk snitt på 1,22. Bakgata belønnet altså spekulasjon med 22 % forventet
  gevinst. Utfallene er skalert til snitt 1,00, og skjermen viser nå både
  medianen og det geometriske snittet, som begge er tap.
- **Rasmetoden og snøballmetoden ga identisk svar** i oppdrag E, fordi
  kredittkortet var både det dyreste og det minste lånet. Fasitsetningen om hva
  snøballmetoden koster skrev «0 kr». Beløpene er endret, og startrekkefølgen er
  ikke lenger den riktige: tre av fjorten oppdrag kunne løses med ett klikk.
- **«KJØP MER» vant på penger, ikke på atferd.** Valget skjøt inn kapital som
  aldri ble bokført, og fasiten krediterte differansen til mot. Nå er det tørt
  krutt du har én gang, det telles med, og benken får det samme liggende i
  kontanter.
- **Rentefondet var skattefritt** i oppdraget om realavkastning etter skatt, mens
  sparekontoen ble beskattet. Alle fire alternativene behandles nå som de faktisk
  gjør.
- **Vedlikeholdstabellen summerte til 1,4 %** under en tekst som sa at
  tommelfingerregelen på 1 % «stemmer». Nå står det at 1 % er den snille enden.
- **«Eie er ofte billigere enn å leie»** sto rett under en tabell som viste det
  motsatte, og begrunnelsen pekte på avdraget, nettopp posten som var holdt
  utenfor. Regnestykket er ferdigregnet nå, med alternativkostnaden på
  egenkapitalen, og konklusjonen er at spørsmålet ikke avgjøres av
  månedskostnaden.

Resten var mindre: forholdstall i to kunnskapskort, to gebyrintervaller som ikke
stemte med kilden de oppga, en aksjerisikopremie regnet på et annet tidsvindu enn
tallene rundt den, tre ulike avrundinger av samme prosenttall, en 5.-persentil
omtalt som «de fem prosent verste», og et par etterlatte tall i krøniken.

Gjennomgangen bekreftet samtidig at hele `SATSER`-blokka stemmer mot kilde, at
finansmotorens formler er riktige, og at rentekonvensjonene er konsekvente. Det
var innholdet rundt tallene som trengte arbeid, ikke tallene.

### Sju funnet av å spille gjennom hele spillet i produksjon

Etter at spillet var ute, ble det spilt gjennom på `evers.no/renteriket` som en
spiller: last siden, klikk START, mellomrom gjennom dialogen, gå med WASD, klikk
gjennom alle fjorten oppdrag. Alle 854 sjekker var grønne hele tiden. Det som
kom fram, kom fram fordi noen så på skjermen.

1. **Oppdrag F skrev «NaN %» på alle fire valgkortene.** Feltet het `brutto` i
   `STED`-lista, kortet leste `s.nom`. Første skjerm i oppdraget, live. Ingen av
   sjekkene så på teksten som faktisk sto der; nå gjør én av dem det, for alle
   oppdrag og alle bygninger.
2. **Oppdrag M kunne tas først av alt.** `HUS.kiosk` var den eneste bygningen
   uten `laastOpp()`-sjekk. En fersk spiller uten jobb kunne gå til Bakgata, ta
   svindelsjekken og få 450 XP og nivå 2 før Jobbsenteret, mens M står oppført
   med `krav: ['C']`. Sjekken går nå gjennom alle oppdrag med krav og alle
   bygninger som tilbyr dem.
3. **Oppdrag G løste seg ved å flytte én av tre skyvere.** Startstillingen
   `[50,50,50]` var alt riktig for både sabbatsåret og pensjonen; bare
   depositumet feilet. Spilleren fikk dermed aldri se at pensjonsvinduet
   begynner på 45 %, som er hele poenget med oppdraget. Nå starter de tre på
   `[90,10,20]`, utenfor alle tre vinduene, og de må flyttes i *ulik* retning.
   Dette er samme feil som `MINI.H` og `MINI.N` hadde i første utgave, i mildere
   form, og den nye sjekken fanger alle tre variantene.
4. **Oppdrag C konkluderte mot sin egen tabell.** Tipset sa at kostnaden «bunner
   ut rundt tre måneders utgifter». Modellens egne tall ga **én** måned, og det
   holdt også over 2 000 tilfeldige stormår og med lånet betalt helt ned.
   Årsaken var at stormen bare inneholdt husholdningsuhell på 2 000–16 000 kr,
   mens tremånedersregelen handler om å **miste inntekten**. Stormen har nå tre
   måneder med permittering og dagpenger (byttet 2026-12-27, se «Runde fire»), 62,4 % av grunnlaget etter
   folketrygdloven § 4-12, og da bunner regnskapet ut på nøyaktig tre måneder, målt. Lånet
   telles dessuten helt ned nå: fasiten sa alltid at «renta løper videre etter at
   oppdraget er over», men regnskapet stoppet ved tolvte måned og lot bufferen
   betale et helt års tapt avkastning mens lånet slapp unna med under et år med
   renter.
5. **Dialogtelleren sto én for høyt.** «3 igjen» på linje 1 av 3. Den regnet
   linja du leser som gjenstående.
6. **Ingenting hentet spilleren ut av en vegg.** Spillløkka ga bare *tillatelse*
   til å flytte: var begge akser blokkert, var spilleren frosset for godt, uten
   et eneste signal. Det var nøyaktig feilen som gjorde spillet uspillbart i
   første utgave. Posisjonen lagres ikke, så `START_POS` var den eneste
   inngangen, men seks av åtte bydelsmidtpunkt ligger inne i en bygning, så
   marginen var tynn. Nødutgangen ligger nå *før* akse-testene, og rekkefølgen
   er ikke likegyldig: lagt etter dem hadde `sp.vx*=-0.15` alt drept farten, og
   spilleren krøp 32 px på 2,4 sekunder i stedet for 291.
7. **`RR.loesAlle()` ga ingen XP.** `taAlleKort()` har en kommentar over seg om
   at den *skal* gi samme XP som å plukke kortene opp, «ellers måler testen noe
   annet enn det spilleren opplever». `loesAlle()` fulgte ikke regelen, og en
   test som brukte den målte nivå 8 av 15 med alt gjort, som ser ut som en
   ødelagt XP-kurve. Kurven var i orden: 9 200 XP tilgjengelig, 8 540 kreves.

I tillegg, funnet i samme gjennomgang og rettet: `blokkert()` returnerte `false`
fra dørhullet og hoppet dermed ut av hele funksjonen, så resten av bygningene og
alle landemerkene ble aldri sjekket så lenge du sto i en dør (latent: ingen dør
overlapper noe i dag); Kvikklåns banner oppgav effektiv rente regnet for
100 000 kr på et lån på 50 000; `MINI.N` lot skjermingsanslaget på 0,35 stå bare
i en kodekommentar, mens spilleren fikk se «37,84 % av gevinst utover skjerming»
uten forbehold; `MINI.N` foreslo «lengre horisont i aksjer» i et oppdrag uten
horisontkontroll; `kr()` skrev «−0 kr» for negativ null; XP-floaten lå oppå
navnelappene; banneret sloss med bygningen bak; og siden manglet favicon, som ga
én 404 i konsollen ved hver lasting.

### Fjorten funnet av en systematisk jakt på logiske brister

Etter at spillet var ute og alle 878 sjekker var grønne, ble det satt tre
uavhengige gjennomganger på fila — kryssjekk av hver faktapåstand, revisjon av
hver simuleringsløkke, og egne målinger av utfallene. Alt under er *kjørt*:
`SATSER`, `F`, `lagRnd` og `gauss` ble trukket uendret ut av fila og hver
simulering bygget om i Node, med uavhengige kontrollformler.

**Tre oppdrag lærte bort noe annet enn de trodde.**

1. **Oppdrag J: markedet hentet seg ikke inn igjen.** Fasiten sa at «alle fire
   fallene i denne banen hentet seg inn igjen». Målt: krakkene var på rundt 55 %
   (sju måneder à −7,5 til −12 %) og opphentingene på +44 % (tretten måneder), så
   hver krakksyklus ganget indeksen med 0,64. **Tre av fire kom aldri tilbake til
   forrige topp.** Tretti år med 3 000 kr i måneden ga 2,68 % nominelt, altså
   −0,02 % realt: 818 000 kr i kjøpekraft av 1 080 000 innskutt. Oppdraget som
   skal vise at man skal sitte stille, kjørte på den ene banen der det ikke lønner
   seg.
   Banen er nå **konstruert** til å oppfylle påstanden: fire fall på 38–52 % med
   historisk plausible dybder, hver med en opphenting som faktisk tar igjen
   forrige topp, og en grunndrift som løses numerisk slik at de tretti årene
   lander på 8,04 % nominelt = 5,20 % realt — spillets egen forventning. Ingen
   hardkodet drift: endres `SATSER`, retuner banen seg selv. Valget kommer nå på
   bunnen av fallet og ikke etter at oppgangen har startet, og «ikke rør» hele
   veien gir 1 787 000 kr i dagens kjøpekraft.
2. **Oppdrag N: den faste banen lå på 84. persentil.** Finalen kjørte
   `lagRnd(556677)` og viste det ene løpet som *resultatet* av spillerens seks
   valg. Målt mot 4 000 tilfeldige baner var persentilen 83–84 uansett
   innstilling, altså systematisk. Konsekvensen: den faste banen nådde seks
   millioner med 13 % sparerate og 80 % aksjer, mens **medianbanen krever 20 %** —
   sju prosentpoeng av nettolønn, 2 100 kr i måneden, på den ene skjermen som
   finnes for å svare på hva valgene dine er verdt.
   Nå kjøres 500 løp med faste frø, og det er **medianen** som gjelder. 5.- og
   95.-persentilen og treffandelen står i tabellen. Kostnaden er 20 ms per
   skyvedrag.
3. **Oppdrag H krevde flaks.** Vilkåret var «kom ut over startverdien». Målt over
   20 000 femårsperioder klarer 20 % i hver sektor det i **67 %** av tilfellene —
   og i denne modellen har alle seks alternativene samme forventede avkastning, så
   spredning slår «alt i teknologi» bare 55 % av gangene. En spiller som spredte
   helt riktig fikk «Du endte under startverdien» i én av tre forsøk. «Start på
   nytt» nullstilte heller ikke tilfeldighetskilden, så hvert forsøk ga *nye* fem
   år: målt BESTÅTT·BESTÅTT·BESTÅTT·BESTÅTT·STRYK·STRYK med samme vekting.
   Det spredning faktisk leverer er nedsiden: 5.-persentilen går fra 37 831 kr
   (alt i teknologi) til 75 903 kr (spredt), og standardavviket fra 56 950 til
   25 238. Vilkåret er nå regelen spilleren styrer selv — maks 40 % i én sektor —
   og fordelingen over 2 000 femårsperioder er det som beviser hvorfor regelen er
   verdt å følge. «Start på nytt» gir de samme fem årene, så man kan endre
   fordelingen og se hva den gjorde.

**Fire steder gikk ikke tallene opp.**

4. **Oppdrag N skattla spillerens egne innskudd.** `aarsgevinst = s - forrigeAar`
   er årets innskudd *pluss* gevinst, ikke gevinsten — og første år var
   `forrigeAar = 0`, så en femtedel av hele saldoen ble regnet som realisert.
   Spilleren uten ASK betalte 37,84 % skatt på sparepengene sine: 221 189 kr, og
   ASK-fordelen oppdraget skal demonstrere ble blåst opp fra 396 774 til
   617 963 kr — **56 % for stor**.
5. **Oppdrag N teller uhellene to ganger i tabellen.** «Avkastning» var netto
   etter uhell, og uhellene sto også som egen minuslinje; skjermingsfradraget sto
   som en pengelinje enda det bare senker skattegrunnlaget. Kolonnen bommet med
   nøyaktig uhellskostnaden. Den går nå opp krone for krone, og sjekken leser
   tabellcellene.
6. **Oppdrag D tegnet 43 år, ikke 42.** `for (let a=25;a<=67;a++)` ga 43 vekstår,
   så Adas sluttpunkt lå 82 481 kr — presis ett år à 5,20 % — over lukket form,
   mens fasitteksten på samme skjerm brukte 42/32 år.
7. **Oppdrag L så bort fra spillerens gjeld** — i oppdraget hvis fasit sier at
   gjeldstaket gjelder *all* gjeld. `F.laaneramme(bruttoAar,300000)` fikk ikke
   `annenGjeld`, mens Meglerkontoret bak samme dør sendte det inn. Med 50 000 tatt
   opp hos Kvikklån viste de to skjermene ulikt tak for samme spiller.

**Sju påstander ble motsagt et annet sted:** kaffen (12 → 52 kr på tretti år er
5,01 % i året, ikke de 2,70 % Ingrid tilskrev inflasjonen — historien er flyttet
til 55 år, som er det KPI faktisk gir); kort 21 (7,1 G «ca. 954 000» er 7,1 ×
*gjennomsnittlig* G, som bare NAV-skjermen nevnte); oppdrag K («IPS er den eneste
kontoen der avkastningen ikke beskattes løpende» — elleve linjer over sto ASK og
gjorde det samme); skjermingsforbeholdet i N (som sa at anslaget trakk i
spillerens favør, mens både kodekommentaren og regnestykket sa motsatt);
krønikelinjen for D (som sa at den som sparer lite slår den som sparer mye, mens
fasiten utløses bare når de ender likt); dokumentavgiften (fullt fritak ved
nybygg på kort 13 og i `F`, «du betaler bare av tomteverdien» i Visningsboligen);
og Fondsbutikken, som lovet 37,84 % på uttak over innskutt beløp og flyttet
pengene uten å trekke en krone.

**To ting i motoren var feil på en måte ingen ville sett.**

`F.drift(g,σ) = g + σ²/2` behandlet den aritmetiske avkastningen som en
log-avkastning. Kommentaren lovet at medianen traff den oppgitte annualiserte
avkastningen; målt bommet den med 0,05–0,08 pp i oppdrag G og **0,23–0,33 pp i
oppdrag N** — 471 208 kr på medianen ved 80 % aksjer. Riktig er å regne i logrom
og tilbake: `ln(1+µ) = ln(1+g)/12 + σ²/24`. Funksjonen heter nå `F.mndDrift`,
returnerer en månedlig forventning, og treffer innenfor 0,02 pp. Toleransen i
testen var 0,8 pp — så løs at feilen gikk gjennom; den er nå 0,05.

Og spillet regnet nominell avkastning som `realAksjer + kpi` i tre simuleringer —
nøyaktig den tilnærmingen oppdrag F advarer mot i klartekst. `F.nominell` bruker
Fisher: 8,04 % mot 7,90 %.

**Byen fikk inflasjon og lønnsvekst.** Overskuddet var konstant 10 000 kr i
måneden i førti år, i et spill der oppdrag F handler om at kroner lyver over tid
og oppdrag N regner med 3,2 % lønnsvekst. Nå følger utgiftene KPI og lønna
lønnsveksten, og både statistikken og banken viser formuen i kroner fra da du
begynte: etter førti år 7 466 442 kr, som er 2 572 148 kr i startkroner.

### Én funnet av å bygge et nytt oppdrag (2026-11-17)

Oppdrag L og Meglerkontoret kalte lån + egenkapital for «høyeste kjøpesum du kan
by». Det er det ikke. Dokumentavgiften og tinglysingen betales av egenkapitalen,
og banken låner ikke til dem. Med 3,2 mill. i lån og 450 000 i egenkapital er det
høyeste budet 3 559 912 kr, ikke 3 650 000. Raden heter nå «lån + egenkapital, før
omkostninger», en ny rad viser høyeste bud fra `F.maksBud`, og «Du mangler» i L
regner med omkostningene. Funnet ble oppdrag O, og oppdrag P tar det samme regnestykket
med fellesgjeld. Visningsboligen brukte i tillegg
1 000 kr skrevet inn for «tinglysing og gebyrer»; den leser nå `SATSER`.

### Ni funnet av å spille uten snarveier (2026-12-23)

Tretten agenter spilte spillet med ekte taster, mus og fingre i stedet for `window.RR`.
Alle 1542 sjekker var grønne mens dette var galt:

1. **Verken mellomrom eller Enter virket på en eneste knapp.** «Ja — la oss ta oppdraget» sto
   markert, og neste mellomrom lukket samtalen uten at oppdraget startet. Testen for dette
   sendte en kunstig tast og kalte så `b.click()` selv. Nå trykker den på ekte taster, og ett
   oppdrag løses fra START bare med tastatur.
2. **«Lukk», Esc og MENY kastet et løst oppdrag.** Bare «Ferdig» lagret seieren.
3. **Fasiten lå utenfor skjermen** i 27 av 63 seire, fordi `seier()` rullet feil element.
   `visNytt()` er nå den ene regelen for rulling, og `test-oppdrag.js` måler alle oppdragene.
4. **Oppdrag A gjorde deg ikke ansatt**, så den som ikke fant «Ta jobben», hadde 0 kr resten av spillet.
5. **Oppdragsboksen dekket halve minikartet på PC**, og menyknappen var usynlig der.
6. **Gro og Bente tilbød det gamle oppdraget** når boksen sa at de hadde det neste (D og P).
7. **MENY startet et tilfeldig oppdrag i lærermodus** på 7 av 9 telefonstørrelser: klikket etter
   trykket landet på menyen som nettopp åpnet seg.
8. **Forklaringen på et galt svar forsvant etter 5–7 sekunder**, midt i lesingen.
9. **To faner skrev over hverandre.** Undersidene åpnes i ny fane og lenker tilbake til spillet.
   Før hver lagring sammenligner spillet med det fanen selv leste eller skrev sist (`avtrykk()`).
   Er det endret, skriver ikke fanen mer, men laster på nytt.

Samme gjennomgang fant også regnefeil og tekster som motsa hverandre, rettet i neste runde: Panikkprøven lønte salg i
krakk 3 fordi valget kom én måned for tidlig (`test-oppdrag.js` spiller nå alle 81 valgrekker), krøniken sa det motsatte av
fasiten i L, BSU og IPS kunne bare fylles én gang i hele spillet, forsikringen kostet og dekket ingenting, markedet spilte
de samme månedene etter hver omlasting, y-aksen i finalen mistet første siffer, og husskiltene falt til 3:1 i kontrast om natta.

Lærdommen er den samme som for startposisjonen: en test som handler gjennom `RR`, beviser at
regnestykket er riktig, ikke at en spiller kommer fram til det.

## Om universet

Alle personer, firmaer og steder er oppdiktet for dette spillet: Solveig, Halvard,
Gro, Rolf «Rask», Ingrid, Tobias, Fru Åkre, Kjell, Nervøse Nils, Amina, Bente, Odd,
Signe, Vera og Primus, og Kvikklån AS, Opptur Nettverk og Kasino Fortuna.
Statuen på torget er **Den ukjente spareren**: hun satte av litt, hver måned, i
førti år, og ingen skrev om henne i avisen. Det er ingen historie der, og det er
poenget.

Navnene på ekte institusjoner — Skatteetaten, Norges Bank, NAV, Finanstilsynet,
Lånekassen — brukes bare der spillet gjengir hva de faktisk gjør eller sier.
Svindelmeldingene i oppdrag M er skrevet etter mønstrene Finans Norge og
Finanstilsynet beskriver, ikke etter virkelige enkeltsaker.

## Ansvar

Renteriket er en lærebok med føtter, ikke finansiell rådgivning. Tallene er ekte,
men forenklet der forenklingen ikke endrer poenget, og der den *kunne* endret
poenget, står forbeholdet i teksten. Simuleringene bruker historisk avkastning og
volatilitet; virkeligheten har fetere haler enn en normalfordeling, så de virkelig
dårlige årene er verre og kommer oftere enn modellen tror. Bruk tallene til å
forstå mekanikken, ikke til å spå. Og sjekk alltid Skatteetaten før du gjør noe
med egne penger.
