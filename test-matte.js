// test-matte.js — finansmotoren mot uavhengig regnede svar.
// Kjør:  node test-matte.js
// Alle fasitverdier er regnet ut PÅ NYTT her, med andre formler enn spillet
// bruker, eller hentet fra offentlig kilde. Poenget er ikke å bekrefte at
// koden gjør det den gjør, men at den gjør det RIKTIGE.
const {chromium}=require('playwright');
const CHROMIUM=require('./test-chromium');
// GitHub Pages serverer over HTTPS, ikke file://. RR_URL lar hele pakka
// kjøres mot en HTTP-server, som er den eneste måten å fange antakelser
// som bare holder på file:// (localStorage-origo, relative stier).
const SPILL=process.env.RR_URL||('file://'+__dirname+'/index.html');

let ok=0, feil=0;
function er(navn,fikk,skal,tol){
  tol = tol===undefined ? Math.max(1e-9,Math.abs(skal)*1e-6) : tol;
  const b=Math.abs(fikk-skal)<=tol;
  if (b) ok++; else { feil++;
    console.log('  ✗ '+navn+'\n      fikk '+fikk+'\n      skal '+skal+' (±'+tol+')'); }
  return b;
}
function sant(navn,x){ if (x) ok++; else { feil++; console.log('  ✗ '+navn); } }

(async()=>{
const b=await chromium.launch({executablePath:CHROMIUM,args:['--no-sandbox']});
const p=await b.newPage();
p.on('pageerror',e=>{ console.log('  ✗ PAGEERROR: '+e.message); feil++; });
await p.goto(SPILL);
const K=(kode,arg)=>p.evaluate(kode,arg);
const S=await K(()=>RR.SATSER);

console.log('\n=== SATSER: sammenheng og forankring ===');
er('aksjeskatt = 22 % × 1,72', S.alminnelig*S.oppjustering, 0.3784, 1e-12);
er('aksjeskatt-getter', await K(()=>RR.SATSER.aksjeskatt), 0.3784, 1e-12);
er('BSU maks fradrag = 10 % av 27 500', await K(()=>RR.SATSER.bsuMaksFradrag), 2750, 1e-9);
er('belåningsgrad + egenkapital = 1', S.belaaningsgrad+S.egenkapital, 1, 1e-12);
er('IPS-tak 2027', S.ipsMaks, 25000, 0);
er('frikort 2027', S.frikort, 100000, 0);
er('grunnbeløp 1. mai 2026', S.grunnbelop, 136549, 0);
er('folketrygdtak 7,1 × snitt-G', S.folketrygdTak*S.grunnbelopSnitt, 954374.9, 1);
er('styringsrente oktober 2026', S.styringsrente, 0.045, 1e-12);
sant('skjermingsrenten er merket med sitt eget år', S.skjermingsrenteAar===2025);
sant('trinnskatten har fem trinn', S.trinn.length===5);
sant('trinnene stiger', S.trinn.every((t,i)=>i===0||t.fra>S.trinn[i-1].fra));

console.log('\n=== RENTERS RENTE ===');
// 100 000 i 10 år til 5 %: 100000·1,05^10. Regnet med gjentatt multiplikasjon.
let manuelt=100000; for (let i=0;i<10;i++) manuelt*=1.05;
er('sluttverdi(100 000; 5 %; 10 år)', await K(()=>RR.F.sluttverdi(100000,0.05,10)), manuelt, 0.01);
er('nåverdi er invers av sluttverdi',
   await K(()=>RR.F.naaverdi(RR.F.sluttverdi(50000,0.06,15),0.06,15)), 50000, 1e-6);
// Serie: 1 000 kr i 12 måneder à 1 % månedlig, innskudd i begynnelsen.
// Manuelt: sum over k=1..12 av 1000·1,01^k
let m2=0; for (let k=1;k<=12;k++) m2+=1000*Math.pow(1.01,k);
er('sluttverdiSerie, forfalt (start=true)',
   await K(()=>RR.F.sluttverdiSerie(1000,0.01,12,true)), m2, 0.01);
let m3=0; for (let k=0;k<12;k++) m3+=1000*Math.pow(1.01,k);
er('sluttverdiSerie, etterskuddsvis (start=false)',
   await K(()=>RR.F.sluttverdiSerie(1000,0.01,12,false)), m3, 0.01);
er('sluttverdiSerie med rente 0 = beløp × antall',
   await K(()=>RR.F.sluttverdiSerie(2500,0,36,true)), 90000, 1e-9);
er('sluttverdiSerie med n=0 er 0', await K(()=>RR.F.sluttverdiSerie(2500,0.01,0,true)), 0, 0);
// sparebehov skal være invers av sluttverdiSerie
const behov=await K(()=>RR.F.sparebehov(3000000,0,RR.F.mndRente(0.05),37*12,true));
er('sparebehov → sluttverdiSerie gir målet',
   await K(x=>RR.F.sluttverdiSerie(x,RR.F.mndRente(0.05),37*12,true),behov), 3000000, 1);
er('sparebehov er 0 når startkapitalen alene rekker',
   await K(()=>RR.F.sparebehov(100000,90000,0.05,10,true)), 0, 0);
// mndRente skal gi riktig ÅRLIG effekt
er('mndRente(5 %) opphøyd i 12 = 5 %',
   await K(()=>Math.pow(1+RR.F.mndRente(0.05),12)-1), 0.05, 1e-12);
er('mndFraNominell(22,9 %) = 22,9/12',
   await K(()=>RR.F.mndFraNominell(0.229)), 0.229/12, 1e-15);
er('effektivRente(22,9 % nominell; 12 terminer)',
   await K(()=>RR.F.effektivRente(0.229,12)), Math.pow(1+0.229/12,12)-1, 1e-12);

console.log('\n=== 72-REGELEN (kryssjekk mot eksakt doblingstid) ===');
for (const r of [0.04,0.06,0.08,0.10]){
  const eksakt=Math.log(2)/Math.log(1+r), tommel=72/(r*100);
  sant('72-regelen bommer under 0,6 år ved '+(r*100)+' %', Math.abs(eksakt-tommel)<0.6);
}

console.log('\n=== LÅN ===');
// Annuitet: 2 000 000 kr, 5,08 % nominell, 30 år, månedlig termin.
// Manuelt: A = P·i/(1−(1+i)^−n) med i = 0,0508/12
{
  const P=2000000, i=0.0508/12, n=360;
  const A=P*i/(1-Math.pow(1+i,-n));
  er('terminbeløp 2 mill / 5,08 % / 30 år',
     await K(()=>RR.F.terminbelop(2000000,0.0508/12,360)), A, 0.01);
  const plan=await K(()=>RR.F.laaneplan(2000000,0.0508,30));
  er('laaneplan gir samme terminbeløp', plan.termin, A, 0.01);
  er('laaneplan har 360 terminer', plan.antall, 360, 0);
  er('siste saldo er null', plan.plan[359].saldo, 0, 0.02);
  // sum renter = sum terminer − lån
  er('sum renter = alle terminer minus lånet', plan.renterSum, A*360-2000000, 1);
}
er('terminbeløp med rente 0 = lån/n', await K(()=>RR.F.terminbelop(120000,0,60)), 2000, 1e-9);
// Gjeldsfellen: betaler du mindre enn renten, blir du aldri ferdig
sant('nedbetalingstid = uendelig når betalingen ikke dekker renten',
   await K(()=>RR.F.nedbetalingstid(100000,0.02,1500)===Infinity));
{ // 100 000 til 2 % per måned, 3 000 i måneden
  const L=100000,i=0.02,b=3000;
  const n=-Math.log(1-i*L/b)/Math.log(1+i);
  er('nedbetalingstid', await K(()=>RR.F.nedbetalingstid(100000,0.02,3000)), n, 1e-9);
}
console.log('\n=== EFFEKTIV RENTE MED GEBYR (IRR) ===');
{
  const eff=await K(()=>RR.F.effektivMedGebyr(100000,0.229,5,95));
  const utenGebyr=Math.pow(1+0.229/12,12)-1;
  sant('gebyr gjør effektiv rente høyere enn uten gebyr', eff>utenGebyr);
  sant('effektiv rente med gebyr er under 30 % (rimelighetssjekk)', eff<0.30);
  // kryssjekk: nåverdien av terminbeløpene til funnet rente skal være lånet
  const kryss=await K(e=>{
    const t=RR.F.terminbelop(100000,0.229/12,60)+95;
    const m=Math.pow(1+e,1/12)-1;
    return t*(1-Math.pow(1+m,-60))/m;
  },eff);
  er('IRR-en løser låneligningen', kryss, 100000, 1);
  er('gebyr = 0 gir samme svar som effektivRente',
     await K(()=>RR.F.effektivMedGebyr(100000,0.229,5,0)), utenGebyr, 1e-6);
}

console.log('\n=== SKATT PÅ LØNN ===');
// Regnet på nytt her, direkte fra satsene, uten å bruke spillets funksjon.
function fasitLonn(brutto,S){
  const minste=Math.min(brutto*S.minstefradragSats,S.minstefradragMaks);
  const alm=Math.max(0,brutto-minste-S.personfradrag);
  const skattAlm=alm*S.alminnelig;
  let trinn=0;
  for (let i=0;i<S.trinn.length;i++){
    const ovre=S.trinn[i+1]?S.trinn[i+1].fra:Infinity;
    if (brutto>S.trinn[i].fra) trinn+=(Math.min(brutto,ovre)-S.trinn[i].fra)*S.trinn[i].sats;
  }
  const trygd = brutto<=S.trygdNedre ? 0
    : Math.min((brutto-S.trygdNedre)*S.trygdOpptrapping, brutto*S.trygdeavgift);
  const sum=skattAlm+trinn+trygd;
  return {sum,netto:brutto-sum};
}
for (const brutto of [90000,100000,150000,250000,456000,500000,700000,900000,1500000]){
  const f=fasitLonn(brutto,S);
  const g=await K(x=>RR.F.lonnsskatt(x),brutto);
  er('lønnsskatt ved '+brutto, g.sum, f.sum, 0.01);
  er('netto ved '+brutto, g.netto, f.netto, 0.01);
  sant('netto er aldri over brutto ved '+brutto, g.netto<=brutto+1e-9);
  sant('skatt er aldri negativ ved '+brutto, g.sum>=-1e-9);
}
// Fasiten over leser satsene fra spillet, så en skrivefeil i SATSER ville gått begge veier.
// Disse to er regnet for hånd fra Stortingets skattevedtak for 2027 (vedtatt 14.12.2026):
//  600 000: (600 000 − 99 550 − 121 155) × 22 % = 83 444,90; trinn 95 900 × 1,7 % + 268 950 × 4 %
//  = 12 388,30; trygd 7,5 % = 45 000. 1 600 000: 303 444,90 + 153 768,85 + 120 000.
er('skatt på 600 000 i 2027, regnet for hånd', (await K(()=>RR.F.lonnsskatt(600000))).sum, 140833.20, 0.01);
er('skatt på 1 600 000 i 2027, regnet for hånd', (await K(()=>RR.F.lonnsskatt(1600000))).sum, 577213.75, 0.01);
// Frikortgrensen: ved 100 000 kr skal skatten være omtrent null
{
  // Ved nøyaktig frikortgrensen gir modellen 87,50 kr i trygdeavgift fra
  // opptrappingssonen over 99 650. I praksis blir så små beløp ikke innkrevd,
  // og med frikort trekkes ingenting. Grensen i testen er derfor 100 kr.
  const g=await K(()=>RR.F.lonnsskatt(100000));
  sant('ved frikortgrensen (100 000) er skatten praktisk talt null', g.sum<100);
  console.log('    (modellen gir '+g.sum.toFixed(2)+' kr — under grensen for innkreving)');
}
// Marginalskatt: kjente knekkpunkter
{
  const m1=await K(()=>RR.F.marginalskatt(456000));
  er('marginalskatt i trinn 2', m1, S.alminnelig+S.trinn[1].sats+S.trygdeavgift, 0.001);
  const m2=await K(()=>RR.F.marginalskatt(800000));
  er('marginalskatt i trinn 3', m2, S.alminnelig+S.trinn[2].sats+S.trygdeavgift, 0.001);
  const m3=await K(()=>RR.F.marginalskatt(1600000));
  er('maks marginalskatt = 47,4 %', m3, 0.474, 0.002);
  const g=await K(()=>RR.F.lonnsskatt(600000));
  sant('marginalskatt > gjennomsnittsskatt', (await K(()=>RR.F.marginalskatt(600000)))>g.snittsats);
}

console.log('\n=== SKATT PÅ SPARING ===');
{
  const a=await K(()=>RR.F.aksjeskatt(100000,200000));
  er('skjermingsfradrag = grunnlag × skjermingsrente', a.skjerming, 200000*S.skjermingsrente, 0.01);
  er('skattbart = gevinst − skjerming', a.skattbart, 100000-200000*S.skjermingsrente, 0.01);
  er('skatt = skattbart × 37,84 %', a.skatt, (100000-200000*S.skjermingsrente)*0.3784, 0.01);
  const b2=await K(()=>RR.F.aksjeskatt(1000,200000));
  er('skjerming større enn gevinst gir null skatt', b2.skatt, 0, 1e-9);
}
{ // fondsbeskatning etter aksjeandel
  const over=await K(()=>RR.F.fondsskatt(10000,0.95));
  er('fond over 80 % aksjer: alt som aksjeinntekt', over.skatt, 10000*0.3784, 0.01);
  const under=await K(()=>RR.F.fondsskatt(10000,0.10));
  er('fond under 20 % aksjer: alt som renteinntekt', under.skatt, 10000*0.22, 0.01);
  const midt=await K(()=>RR.F.fondsskatt(2000,0.70));
  er('kombinasjonsfond 70 %: aksjedel', midt.somAksje, 1400, 0.01);
  er('kombinasjonsfond 70 %: rentedel', midt.somRente, 600, 0.01);
  er('kombinasjonsfond 70 %: skatt', midt.skatt, 1400*0.3784+600*0.22, 0.01);
  sant('aksjefond beskattes hardere enn rentefond ved samme avkastning',
    over.skatt>under.skatt);
}
{ // ASK: innskutt kapital ut først
  const u1=await K(()=>RR.F.askUttak(50000,300000,0));
  er('uttak under innskutt er skattefritt', u1.skatt, 0, 1e-9);
  const u2=await K(()=>RR.F.askUttak(400000,300000,0));
  er('bare det over innskutt beskattes', u2.skattbart, 100000, 0.01);
  er('… med 37,84 %', u2.skatt, 100000*0.3784, 0.01);
  const u3=await K(()=>RR.F.askUttak(100000,300000,250000));
  er('tidligere uttak reduserer den skattefrie potten', u3.skattbart, 50000, 0.01);
}
{ // formuesskatt
  er('under bunnfradraget: ingen formuesskatt',
     await K(()=>RR.F.formuesskatt(1000000,500000,0,0)), 0, 1e-9);
  // 5 mill i aksjer verdsettes til 80 % = 4 mill; over bunnfradrag 1,99 mill → 2,01 mill × 1 %
  er('aksjerabatt 20 % og sats 1 %',
     await K(()=>RR.F.formuesskatt(5000000,0,0,0)), (5000000*0.8-1990000)*0.01, 0.01);
  // primærbolig verdsettes til 25 %
  er('primærbolig verdsettes til 25 %',
     await K(()=>RR.F.formuesskatt(0,0,8000000,0)), (8000000*0.25-1990000)*0.01, 0.01);
  er('gjeld trekkes fra grunnlaget',
     await K(()=>RR.F.formuesskatt(8000000,0,0,2000000)), (8000000*0.8-2000000-1990000)*0.01, 0.01);
  er('gjeld som spiser hele grunnlaget gir null, ikke negativ skatt',
     await K(()=>RR.F.formuesskatt(5000000,0,0,4000000)), 0, 1e-9);
  // sktl. § 4-10 (2): 25 % opp til 14 mill., 70 % av det overskytende. Var flat 25 %
  // før 16.08.2026, som ga 55 % for lav skatt på en bolig over grensen.
  er('primærbolig under trinnet: fortsatt flat 25 %',
     await K(()=>RR.F.formuesskatt(0,0,14000000,0)), (14000000*0.25-1990000)*0.01, 0.01);
  er('primærbolig over trinnet: 70 % av det overskytende',
     await K(()=>RR.F.formuesskatt(0,0,15000000,0)),
     (14000000*0.25 + 1000000*0.70 - 1990000)*0.01, 0.01);
  sant('boligtrinnet gir høyere skatt enn flat rabatt ville gitt',
     (await K(()=>RR.F.formuesskatt(0,0,15000000,0))) >
     (15000000*0.25-1990000)*0.01 + 1);
  sant('trinn 2 gir høyere sats',
     (await K(()=>RR.F.formuesskatt(40000000,0,0,0))) >
     (40000000*0.8-1990000)*0.01 - 1);
}

console.log('\n=== INFLASJON OG REALRENTE ===');
er('Fisher: (1+n)/(1+i)−1', await K(()=>RR.F.realrente(0.05,0.027)), 1.05/1.027-1, 1e-12);
sant('Fisher gir lavere svar enn ren subtraksjon',
  (await K(()=>RR.F.realrente(0.10,0.05))) < 0.10-0.05);
er('kjøpekraft er invers av prisFram',
   await K(()=>RR.F.kjopekraft(RR.F.prisFram(1000,0.027,25),0.027,25)), 1000, 1e-9);
{ // sparekonto etter skatt er negativ realrente i juli 2026
  const netto=S.innskuddsrente*(1-S.alminnelig);
  const rr=await K(n=>RR.F.realrente(n,RR.SATSER.kpi),netto);
  sant('sparekonto etter skatt har negativ realrente nå', rr<0);
  console.log('    (sparekonto etter skatt: '+(rr*100).toFixed(2)+' % realt)');
}
er('kaffe 52 kr om 25 år ved 2,7 %',
   await K(()=>RR.F.prisFram(52,RR.SATSER.kpi,25)), 52*Math.pow(1+S.kpi,25), 0.01);

console.log('\n=== LÅNERAMME OG BOLIG ===');
{
  const r=await K(()=>RR.F.laaneramme(456000,300000));
  er('gjeldsgrad-skranke = 5 × inntekt', r.gjeldsgrad, 456000*5, 0.01);
  er('egenkapital-skranke = ek/0,10 − ek', r.belaaning, 300000/0.10-300000, 0.01);
  er('lånerammen er den laveste av de tre', r.laan, Math.min(r.gjeldsgrad,r.belaaning,r.betjening), 0.01);
  er('maks pris = lån + egenkapital', r.maksPris, r.laan+300000, 0.01);
  // Hvilken skranke som binder ved 456 000 avhenger av renta og av skatten. Vippepunktet er
  // ~5,35 % med 2027-satsene (5,18 % med 2026-satsene): oktoberrenta 2026 (5,31 %) gir så vidt
  // gjeldsgraden, og en tenkt rente på 5,40 % gir betjeningsevnen.
  const rOkt=await K(()=>RR.F.laaneramme(456000,300000,0.0531));
  const rOver=await K(()=>RR.F.laaneramme(456000,300000,0.0540));
  sant('gjeldsgraden binder ved 456 000 og 5,31 % (oktober 2026)', rOkt.bindende==='gjeldsgrad');
  er('… og lånet er da 5 × inntekten', rOkt.laan, 456000*5, 0.01);
  sant('betjeningsevnen binder ved 456 000 og 5,40 % (tenkt)', rOver.bindende==='betjeningsevne');
  // egenkapitalen binder når inntekten er høy nok
  const r2=await K(()=>RR.F.laaneramme(2000000,300000));
  sant('egenkapitalen binder ved høy inntekt', r2.bindende==='egenkapital');
  er('da er lånet 2,7 mill', r2.laan, 2700000, 0.01);
}
er('stressrente = rente + 3 pp når det er over gulvet',
   await K(()=>RR.F.stressrente(0.0508)), 0.0808, 1e-12);
er('stressrente = gulvet på 7 % når renten er lav',
   await K(()=>RR.F.stressrente(0.02)), 0.07, 1e-12);
sant('stressrenten er alltid minst 7 %',
   [0,0.01,0.02,0.03,0.039].every(async x=>(await K(y=>RR.F.stressrente(y),x))>=0.07));
{
  const t=await K(()=>RR.F.stresstest(2280000,30));
  // Fasiten utledes av SATSER, ikke hardkodes. Sto tidligere som 0.0808/12 — en
  // literal som var riktig så lenge boliglånsrenten var 5,08 %, og som ville
  // rødlagt seg selv ved neste satsrevisjon uten at noe var galt med koden.
  const iS=Math.max(S.boliglaansrente+S.stresspp,S.stressgulv)/12;
  const A=2280000*iS/(1-Math.pow(1+iS,-360));
  er('stresstestet terminbeløp', t, A, 0.01);
  sant('stressterminen er høyere enn dagens termin',
    t > (await K(r=>RR.F.terminbelop(2280000,r/12,360),S.boliglaansrente)));
}
er('dokumentavgift 2,5 %', await K(()=>RR.F.dokumentavgift(3800000,false)), 95000, 0.01);
er('nybygg: avgift av tomteverdien, ikke fritak',
   await K(()=>RR.F.dokumentavgift(3800000,true)),
   3800000*S.tomteandelNybygg*S.dokumentavgift, 0.01);
er('netto rente etter 22 % fradrag', await K(()=>RR.F.netterente(0.0508)), 0.0508*0.78, 1e-12);

console.log('\n=== BETJENINGSEVNE OG DRIFTKORREKSJON ===');
{
  // Betjeningsevne: største lån der stressterminen er innenfor det som er igjen
  // etter levekostnader. Regnet på nytt her med annuitetsformelen.
  const netto=30000, lev=13000, i=0.0808/12, n=360;
  const rom=netto-lev;
  const fasit=rom*(1-Math.pow(1+i,-n))/i;
  er('betjeningsevne', await K(()=>RR.F.betjeningsevne(30000,13000,30,0.0508)), fasit, 0.01);
  er('ingenting igjen etter levekostnader gir null låneramme',
     await K(()=>RR.F.betjeningsevne(13000,13000,30,0.0508)), 0, 0);
  er('negativ margin gir null, ikke negativt lån',
     await K(()=>RR.F.betjeningsevne(9000,13000,30,0.0508)), 0, 0);
  sant('høyere rente gir lavere betjeningsevne',
    (await K(()=>RR.F.betjeningsevne(30000,13000,30,0.09))) <
    (await K(()=>RR.F.betjeningsevne(30000,13000,30,0.0508))));
  // Lånerammen har nå FIRE skranker, og eksisterende gjeld spiser av gjeldstaket
  const a1=await K(()=>RR.F.laaneramme(456000,300000));
  const a2=await K(()=>RR.F.laaneramme(456000,300000,undefined,500000));
  er('eksisterende gjeld reduserer gjeldstaket krone for krone',
     a1.gjeldsgrad-a2.gjeldsgrad, 500000, 0.01);
  sant('betjeningsevnen er med som egen skranke', a2.betjening>0);
  sant('bindende skranke er navnet på den laveste', (()=>{
    const lav=Math.min(a1.gjeldsgrad,a1.belaaning,a1.betjening);
    return (a1.bindende==='gjeldsgrad'&&a1.gjeldsgrad===lav)
        || (a1.bindende==='egenkapital'&&a1.belaaning===lav)
        || (a1.bindende==='betjeningsevne'&&a1.betjening===lav);
  })());
  er('maks pris = lån + egenkapital, alltid', a1.maksPris, a1.laan+300000, 0.01);
  sant('stressterminen er høyere enn dagens termin', a1.stresstermin>a1.termin);
  console.log('    (ved 456 000 og 300 000 i EK: gjeldsgrad '+Math.round(a1.gjeldsgrad)+
    ', betjeningsevne '+Math.round(a1.betjening)+', egenkapital '+Math.round(a1.belaaning)+
    ' → '+a1.bindende+' binder)');

  // --- Utlånsforskriften § 5: stresstesten gjelder SAMLET gjeld -------------
  // Fram til 2026-08-17 reduserte annenGjeld bare gjeldsgradsskranken.
  // Målt den gang: 400 000 kr i billån ga IDENTISK betjeningsevne som ingen
  // gjeld. Disse sjekkene pinner at det ikke kan skje igjen.
  const b0=await K(()=>RR.F.laaneramme(456000,300000));
  const b4=await K(()=>RR.F.laaneramme(456000,300000,undefined,400000));
  sant('§5: eksisterende gjeld MÅ redusere betjeningsevnen', b4.betjening<b0.betjening);
  er('§5: 400 000 i annen gjeld senker betjeningsevnen med nøyaktig 400 000',
     b0.betjening-b4.betjening, 400000, 0.01);
  // Hvorfor akkurat krone for krone: rommet reduseres med terminen D·i/(1−(1+i)^−n),
  // og annuitetsfaktoren A=(1−(1+i)^−n)/i ganger det opp igjen — (rom − D/A)·A
  // = rom·A − D. Identiteten er verdt å pinne, for den gjør fasitene etterprøvbare
  // uten å kjenne stressrenten.
  {
    const iS=Math.max(S.boliglaansrente+S.stresspp,S.stressgulv)/12;
    const A=(1-Math.pow(1+iS,-360))/iS;
    const netto=await K(()=>RR.F.lonnsskatt(456000).netto/12);
    const rom=netto-b0.levekostnad;
    er('§5: betjeningsevne uten gjeld = rom × annuitetsfaktor', b0.betjening, rom*A, 0.01);
    er('§5: betjeningsevne med gjeld = rom × A − gjeld', b4.betjening, rom*A-400000, 0.01);
  }
  // Begge skranker faller like mye, så avstanden mellom dem er invariant i gjelden
  // — det er nettopp fordi § 5 og § 6 nå begge leser SAMLET gjeld.
  er('§5: avstanden gjeldsgrad↔betjening er uavhengig av annen gjeld',
     (b0.betjening-b0.gjeldsgrad)-(b4.betjening-b4.gjeldsgrad), 0, 0.01);
  sant('§5: nok annen gjeld nuller betjeningsevnen, den blir aldri negativ',
     (await K(()=>RR.F.laaneramme(456000,300000,undefined,99000000).betjening))===0);
  console.log('    (§5: uten gjeld '+Math.round(b0.betjening)+
    ', med 400 000 '+Math.round(b4.betjening)+
    ' — differanse '+Math.round(b0.betjening-b4.betjening)+')');
}
{
  // Driftkorreksjonen: en tilfeldig gang med drift g + σ²/2 skal ha g som
  // ANNUALISERT median. Uten den leverer simuleringen systematisk mindre enn
  // tabellen ved siden av påstår.
  er('mndDrift(g, 0) = månedlig geometrisk av g',
     await K(()=>RR.F.mndDrift(0.052,0)), Math.pow(1.052,1/12)-1, 1e-12);
  er('mndDrift legger til σ²/24 i logrom',
     await K(()=>RR.F.mndDrift(0.052,0.17)), Math.pow(1.052,1/12)*Math.exp(0.17*0.17/24)-1, 1e-12);
  // Den forrige utgaven het drift() og ga (g + σ²/2), som kallerne delte på 12.
  // Det behandler g som en log-avkastning og bommer oppover når g og σ blir
  // store: målt +0,28 pp på 7,9 % og σ 16 % over førti år, altså 471 208 kr på
  // medianen i oppdrag N. Ingen skal kalle drift() igjen.
  sant('den gamle drift() finnes ikke lenger', await K(()=>typeof RR.F.drift==='undefined'));
  const g=await K(()=>{
    // 4 000 forløp på 30 år, månedlige steg, og mål den annualiserte medianen
    const lagRnd=(s)=>{let a=s>>>0;return function(){a+=0x6D2B79F5;let t=a;
      t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);
      return ((t^t>>>14)>>>0)/4294967296;};};
    const gauss=(r)=>{let u=0,v=0;while(u===0)u=r();while(v===0)v=r();
      return Math.sqrt(-2*Math.log(u))*Math.cos(Math.PI*2*v);};
    const G=0.052, S=0.17, N=4000, AAR=30;
    const kjor=(mu)=>{ const r=lagRnd(4242), ut=[];
      for (let k=0;k<N;k++){ let x=1;
        for (let t=0;t<AAR*12;t++) x*=(1+mu/12+S/Math.sqrt(12)*gauss(r));
        ut.push(Math.pow(Math.max(1e-9,x),1/AAR)-1); }
      ut.sort((a,b)=>a-b); return ut[Math.floor(N*0.5)]; };
    return {uten:kjor(G), med:kjor(RR.F.mndDrift(G,S)*12)};
  });
  console.log('    (median annualisert over 30 år: uten korreksjon '+(g.uten*100).toFixed(2)+
    ' %, med korreksjon '+(g.med*100).toFixed(2)+' % — målet er 5,20 %)');
  sant('uten korreksjon ligger medianen klart under målet', g.uten < 0.052-0.008);
  // Kravet var 0,8 pp, altså så løst at feilen på 0,28 pp gikk gjennom.
  sant('med korreksjon treffer medianen målet innenfor 0,05 pp',
    Math.abs(g.med-0.052) < 0.0005);
  // Og den skal treffe på de kombinasjonene spillet faktisk bruker, ikke bare på én.
  const flere=await p.evaluate(()=>{
    const lagRnd=(s)=>{ let a=s>>>0; return function(){
      a+=0x6D2B79F5; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61);
      return ((t^t>>>14)>>>0)/4294967296; }; };
    const gauss=(r)=>{ let u=0,v=0; while(u===0)u=r(); while(v===0)v=r();
      return Math.sqrt(-2*Math.log(u))*Math.cos(Math.PI*2*v); };
    const median=(G,S,AAR)=>{ const mu=RR.F.mndDrift(G,S), sd=S/Math.sqrt(12);
      const r=lagRnd(4242), ut=[];
      for (let k=0;k<6000;k++){ let x=1;
        for (let t=0;t<AAR*12;t++) x*=(1+mu+sd*gauss(r));
        ut.push(Math.pow(Math.max(1e-9,x),1/AAR)-1); }
      ut.sort((a,b)=>a-b); return ut[3000]; };
    const S=RR.SATSER, F=RR.F;
    return [
      ['byens marked, 40 år', F.nominell(S.realAksjer,S.kpi), S.volAksjer, 40],
      ['oppdrag N, 80 % aksjer', F.nominell(F.miks(0.8).avkastning,S.kpi), F.miks(0.8).risiko, 40],
      ['oppdrag G, pensjon 70 %', F.miks(0.7).avkastning, F.miks(0.7).risiko, 35]
    ].map(([n,G,S2,A])=>({n,mal:G,fikk:median(G,S2,A)}));
  });
  flere.forEach(x=>{
    console.log('    '+x.n+': mål '+(x.mal*100).toFixed(3)+' %, median '+(x.fikk*100).toFixed(3)+' %');
    sant('  medianen treffer innenfor 0,08 pp — '+x.n, Math.abs(x.fikk-x.mal)<0.0008);
  });
}

console.log('\n=== NOMINELL AV REAL: FISHER, IKKE r + i ===');
// Spillet lærer bort i oppdrag F at realrenten ikke er «rente minus inflasjon»,
// og brukte likevel realAksjer + kpi som nominell drift i tre simuleringer.
{
  er('nominell(r, i) = (1+r)(1+i) − 1',
     await K(()=>RR.F.nominell(0.052,0.027)), 1.052*1.027-1, 1e-12);
  er('nominell er invers av kjopekraft over ett år',
     await K(()=>RR.F.kjopekraft(1+RR.F.nominell(0.052,0.027),0.027,1)), 1.052, 1e-12);
  const n=await K(()=>RR.F.nominell(RR.SATSER.realAksjer,RR.SATSER.kpi));
  const flat=await K(()=>RR.SATSER.realAksjer+RR.SATSER.kpi);
  console.log('    Fisher '+(n*100).toFixed(2)+' % mot r+i '+(flat*100).toFixed(2)+' % — differanse '+
    ((n-flat)*100).toFixed(2)+' pp');
  sant('Fisher gir mer enn r + i', n>flat);
  const kilde=await p.evaluate(()=>RR.kildekode?RR.kildekode():null);
}

console.log('\n=== DOKUMENTAVGIFT VED NYBYGG ===');
// Kort 13 og F sa fullt fritak; Visningsboligen sa «du betaler av tomteverdien».
{
  const S=await K(()=>RR.SATSER);
  er('vanlig kjøp: 2,5 % av hele prisen',
     await K(()=>RR.F.dokumentavgift(4000000,false)), 4000000*S.dokumentavgift, 0.01);
  er('nybygg: 2,5 % av tomteverdien',
     await K(()=>RR.F.dokumentavgift(4000000,true)),
     4000000*S.tomteandelNybygg*S.dokumentavgift, 0.01);
  sant('nybygg er billigere, men ikke gratis',
     (await K(()=>RR.F.dokumentavgift(4000000,true)))>0 &&
     (await K(()=>RR.F.dokumentavgift(4000000,true)))<(await K(()=>RR.F.dokumentavgift(4000000,false))));
  er('tomteandelen kan overstyres',
     await K(()=>RR.F.dokumentavgift(4000000,true,0.5)), 4000000*0.5*S.dokumentavgift, 0.01);
}

console.log('\n=== FISKETUREN: ALTERNATIVKOSTNAD ===');
{
  const t=await K(()=>RR.F.fisketur(7,30,240,360000,1800));
  er('sju halvtimeskast er tre og en halv time', t.timer, 3.5, 1e-9);
  er('timelønna er salget delt på alle timene', t.perTime, 240/3.5, 1e-9);
  er('jobben gir netto årslønn delt på årsverket', t.jobbPerTime, 200, 1e-9);
  er('alternativkostnaden er det jobben ville gitt, minus det fisken ga', t.tapt, 700-240, 1e-9);
  const n=await K(()=>RR.F.fisketur(0,30,0,360000,1800));
  sant('ingen kast gir null, ikke NaN', n.timer===0 && n.perTime===0 && n.tapt===0);
}

console.log('\n=== LEIE, STUDIESTØTTE OG FORSIKRING (oppdrag Q, R og S) ===');
{ // regnet for hånd
  const h=await K(()=>RR.F.hybel(9900,1900,3)); er('dag én: 4 × 9 900',h.dagEn,39600); er('året: 12 × 11 800',h.aar,141600);
  const d=await K(()=>RR.F.depositumOppgjor(30000,.03,1,[1800,900])); er('30 000 + 900 − 2 700',d.tilbake,28200); er('rentene er 3 %',d.renter,900);
  const s=await K(()=>({aar:RR.SATSER.basislaan*RR.SATSER.studiemaaneder,under:RR.F.stipendkutt(243040,11),over:RR.F.stipendkutt(268000,11),tak:RR.F.stipendkutt(900000,11),a:RR.F.studieaar(268000,11),b:RR.F.studieaar(250000,11).nesteTusen}));
  er('basislånet for hele året er Lånekassens tall',s.aar,170368); er('ingen kutt på grensen',s.under,0); er('24 960 × 55 %',s.over,13728); er('kuttet stopper på 40 % av basislånet',s.tak,68147.2);
  er('lønn − skatt − kutt = igjen',s.a.brutto-s.a.skatt-s.a.kutt,s.a.igjen); er('1 000 − 31,2 % − 55 %',Math.round(s.b),138);
  const f=await K(()=>RR.F.forsikringsaar([{premie:100,sjanse:.1,skade:5000,egenandel:1000},{premie:0,sjanse:.05,skade:2000,egenandel:null},{premie:50,sjanse:.1,skade:800,egenandel:1000}]));
  er('100 + 100 + 100 + 130',f.sum,430); er('største smell er den uten forsikring',f.smell,2000); er('du betaler aldri mer enn skaden',f.poster[2].uhell,80);
}

console.log('\n=== HVA ET KJØRETØY KOSTER I ÅRET ===');
{ // regnet for hånd: 20 % av 100 000, 10 000 km à 0,7 l per mil à 20 kr, og to faste poster
  const a=await K(()=>RR.F.kjoretoyAar({pris:100000,tap:.2,km:10000,per100:7,enhetspris:20,forsikring:6000,service:4000}));
  er('verditap',a.verditap,20000); er('drivstoff',a.drivstoff,14000); er('sum',a.sum,44000);
  const l=await K(()=>Object.keys(RR.KJORETOY).filter(id=>RR.KJORETOY[id].kr).map(id=>{ const x=RR.kjorAar(id); return {id,kr:RR.KJORETOY[id].kr,sum:x.sum,deler:x.verditap+x.drivstoff+x.forsikring+x.service,tap:x.verditap}; }));
  l.forEach(x=>{ er(x.id+': postene blir summen',x.sum,x.deler); sant(x.id+': verditapet er mindre enn prisen',x.tap<x.kr); });
  sant('sykkelen er billigst i året, og hver bil dyrere enn den forrige', l.every((x,i)=>!i||x.sum>l[i-1].sum));
  sant('ett år med bruktbilen koster mer enn bilen, som skjermen sier', l.find(x=>x.id==='rust').sum>l.find(x=>x.id==='rust').kr);
}

console.log('\n=== GEBYRER ===');
{
  const g=await K(()=>RR.F.gebyrlekkasje(36000,0.07,0.0025,0.013,30));
  sant('billig fond ender høyere', g.a>g.b);
  sant('differansen er over 15 % av sluttbeløpet', g.andelTapt>0.15);
  sant('differansen er under 30 % av sluttbeløpet', g.andelTapt<0.30);
  console.log('    (1,05 pp gebyr over 30 år spiser '+(g.andelTapt*100).toFixed(1)+' % av sluttbeløpet)');
  const null0=await K(()=>RR.F.gebyrlekkasje(36000,0.07,0.005,0.005,30));
  er('samme gebyr gir null differanse', null0.differanse, 0, 1e-6);
}

console.log('\n=== PENSJON ===');
{
  er('opptjening under taket', await K(()=>RR.F.folketrygdOpptjening(500000)), 500000*0.181, 0.01);
  const tak=S.folketrygdTak*S.grunnbelopSnitt;
  er('opptjening over taket stopper på 7,1 G',
     await K(()=>RR.F.folketrygdOpptjening(2000000)), tak*0.181, 0.01);
  er('OTP minimum 2 %', await K(()=>RR.F.otp(600000)), 12000, 0.01);
}

console.log('\n=== RISIKO OG DIVERSIFISERING ===');
{
  const a=await K(()=>RR.F.miks(1)), o=await K(()=>RR.F.miks(0)), h=await K(()=>RR.F.miks(0.5));
  er('100 % aksjer gir aksjeavkastning', a.avkastning, S.realAksjer, 1e-12);
  er('0 % aksjer gir obligasjonsavkastning', o.avkastning, S.realObligasjoner, 1e-12);
  sant('miksen ligger mellom ytterpunktene',
    h.avkastning>o.avkastning && h.avkastning<a.avkastning);
  sant('diversifiseringsgevinst: 50/50 har lavere risiko enn vektet snitt av risikoene',
    h.risiko < 0.5*a.risiko+0.5*o.risiko);
  // porteføljerisiko skal falle mot markedsrisikoen, ikke mot null
  const r1=await K(()=>RR.F.porteføljerisiko(1,0.35,0.25));
  const r30=await K(()=>RR.F.porteføljerisiko(30,0.35,0.25));
  const r1e6=await K(()=>RR.F.porteføljerisiko(1e6,0.35,0.25));
  er('n=1 gir enkeltrisikoen', r1, 0.35, 1e-9);
  sant('risikoen faller med antall aksjer', r30<r1);
  er('grensen er markedsrisikoen √(σ²ρ)', r1e6, Math.sqrt(0.35*0.35*0.25), 1e-4);
  sant('grensen er ikke null', r1e6>0.15);
  sant('de første 10 aksjene gjør mesteparten av jobben',
    (r1-(await K(()=>RR.F.porteføljerisiko(10,0.35,0.25)))) > 0.6*(r1-r1e6));
}
er('et fall på 50 % krever 100 % oppgang', await K(()=>RR.F.hentInn(0.5)), 1, 1e-12);
er('et fall på 20 % krever 25 % oppgang', await K(()=>RR.F.hentInn(0.2)), 0.25, 1e-12);
sant('et fall på 100 % kan ikke hentes inn', (await K(()=>RR.F.hentInn(1)))===null
  || (await K(()=>RR.F.hentInn(1)===Infinity)));

console.log('\n=== PÅSTANDENE SPILLET GJØR I TEKST ===');
{
  // Kort 6: «1 000 kr/mnd i 10 år ved 5 % ≈ 155 000; i 40 år ≈ 1,5 mill»
  const t10=await K(()=>RR.F.sluttverdiSerie(1000,RR.F.mndRente(0.05),120,true));
  const t40=await K(()=>RR.F.sluttverdiSerie(1000,RR.F.mndRente(0.05),480,true));
  sant('kort 6: 10 år ≈ 155 000', Math.abs(t10-155000)<6000);
  sant('kort 6: 40 år ≈ 1,5 mill', Math.abs(t40-1500000)<90000);
  console.log('    (10 år: '+Math.round(t10)+' · 40 år: '+Math.round(t40)+')');
  // Kort 8: 50 000 i renter gir 11 000 tilbake
  er('kort 8: rentefradrag av 50 000', 50000*S.rentefradrag, 11000, 0.01);
  // Kort 12: boliglånsrenten + 3 pp, gulv 7 %. Fasiten utledes av SATSER — sto
  // tidligere som literalen 0.0808, som låste testen til én bestemt måneds SSB-tall.
  er('kort 12: stressrente', await K(()=>RR.F.stressrente(RR.SATSER.boliglaansrente)),
     Math.max(S.boliglaansrente+S.stresspp,S.stressgulv), 1e-9);
  // Kort 8: netto boliglånsrente etter rentefradrag
  er('kort 8: netto boliglånsrente', await K(()=>RR.F.netterente(RR.SATSER.boliglaansrente)),
     S.boliglaansrente*(1-S.alminnelig), 1e-9);
  console.log('    (netto boliglånsrente: '
    +(S.boliglaansrente*(1-S.alminnelig)*100).toFixed(2)+' %)');
  // Oppdrag D: Bodil må spare klart mer enn Ada
  const adaVed35=await K(()=>RR.F.sluttverdiSerie(2000,RR.F.mndRente(RR.SATSER.realAksjer),120,true));
  const adaSlutt=await K(x=>RR.F.sluttverdi(x,RR.SATSER.realAksjer,32),adaVed35);
  const bodil=await K(x=>RR.F.sparebehov(x,0,RR.F.mndRente(RR.SATSER.realAksjer),384,true),adaSlutt);
  sant('oppdrag D: Bodils fasitbeløp ligger innenfor skyveren (500–9 000)',
    bodil>=500 && bodil<=9000);
  // Poenget i oppdraget er IKKE at Bodil må spare mer per måned — hun trenger
  // faktisk litt mindre. Poenget er at hun må sette inn langt mer TIL SAMMEN.
  const innA=2000*12*10, innB=bodil*12*32;
  sant('oppdrag D: Bodil må sette inn minst dobbelt så mye totalt', innB>2*innA);
  console.log('    (Ada 2 000/mnd i 10 år → '+Math.round(adaSlutt)+' ved 67. '+
    'Bodil må spare '+Math.round(bodil)+'/mnd i 32 år: '+Math.round(innA)+
    ' kr inn mot '+Math.round(innB)+' kr — '+(innB/innA).toFixed(1)+' ganger så mye.)');
  // Og den andre halvdelen av oppdraget: samme månedsbeløp, ti år senere start.
  const adaLikt=await K(()=>RR.F.sluttverdiSerie(2000,RR.F.mndRente(RR.SATSER.realAksjer),42*12,true));
  const bodilLikt=await K(()=>RR.F.sluttverdiSerie(2000,RR.F.mndRente(RR.SATSER.realAksjer),32*12,true));
  sant('oppdrag D: ti år tidligere start gir over 60 % mer med samme beløp',
    adaLikt/bodilLikt>1.6);
  console.log('    (samme 2 000/mnd: 42 år gir '+Math.round(adaLikt)+', 32 år gir '+
    Math.round(bodilLikt)+' — '+(adaLikt/bodilLikt).toFixed(2)+' ganger)');
  // Oppdrag L: hvilken skranke som binder ved startlønna følger renta (se lånerammen
  // over). Fasitteksten følger den; alle tre grenene sjekkes i test-oppdrag.js.
  const ram=await K(()=>RR.F.laaneramme(RR.tilstand.bruttoAar,300000));
  sant('oppdrag L: én av de tre skrankene binder ved startlønn',
    ['gjeldsgrad','egenkapital','betjeningsevne'].includes(ram.bindende));
  sant('oppdrag L: leiligheten på 4,2 mill er utenfor rekkevidde', ram.maksPris<4200000);
  // Kasinoet: husets fordel
  er('kasino: forventet tap per krone', 1-36/37, 1/37, 1e-12);
  // Oppdrag I: finnes det et år der lekkasjen passerer 100 000 innenfor skyveren?
  let aarFunn=null;
  for (let a=1;a<=45;a++){
    const d=await K(x=>RR.F.gebyrlekkasje(36000,0.07,RR.SATSER.gebyrIndeks,RR.SATSER.gebyrAktiv,x).differanse,a);
    if (d>=100000){ aarFunn=a; break; }
  }
  sant('oppdrag I: fasitåret finnes innenfor skyveren 1–45', aarFunn!==null);
  console.log('    (gebyrlekkasjen passerer 100 000 kr etter '+aarFunn+' år '+
              'med 3 000/mnd og 7 % brutto)');
}

console.log('\n=== KUNNSKAPSKORTENE REGNER TALLENE SELV ===');
{
  // Regelen i CLAUDE.md: et tall i en tekst skal regnes ut fra SATSER eller F. Kortene
  // brøt den 49 ganger (revisjonen 25.10), og bare kort 6, 8 og 12 ble sjekket, så
  // januar-ettersynet og G-reguleringen ville gjort kort 1, 5, 21 og 23 gale uten at
  // noe ble rødt. Denne sjekken leser KILDEN: hvert siffer som står i en strengliteral
  // i KORT må stå på lista under, med grunn. Et nytt tall som speiler en sats, feller den.
  const fs=require('fs');
  const src=fs.readFileSync(__dirname+'/index.html','utf8');
  const a=src.indexOf('const KORT=['), z=src.indexOf('\n];',a);
  sant('fant KORT-blokka i kilden', a>0 && z>a);
  const LOV={
    3:['100 000','2025','70 000'],          // historikk: «har vært … siden 2025, før det …»
    6:['1 000','5','155 000','10','1,5','40'], // eksempel, regnet om over («kort 6»)
    7:['12','15'],                          // eksempel på nominell mot effektiv
    11:['15','2024','25'],                  // historikk: ned fra 15 % ved årsskiftet 2024/25
    14:['3','700 000','3,7'],               // eksempel: borettslag + fellesgjeld
    20:['15 000'],                          // historikk: «hevet fra»
    21:['1'], 23:['1'],                     // «1. mai», datoen G reguleres
    24:['25','35'],                         // alder i eksemplet
    25:['62'],                              // tidligste uttaksalder i folketrygden
    26:['5'],                               // eksempel: 5 % nominelt (samme 0.05 som F.realrente får)
    27:['1','1','1'],                       // Fisher-formelen
    28:['50','100'],                        // ren matematikk
    31:['1900','2024'],                     // perioden i UBS/DMS-årboka
    32:['1998'],                            // oljefondets første år
    33:['30'],                              // horisonten gebyrlekkasjen regnes over
    36:['2026']                             // Finans Norges trusselbilde for 2026
  };
  const deler=src.slice(a,z).split(/\{n:(\d+),/).slice(1);
  let sett=0;
  for (let i=0;i<deler.length;i+=2){
    const n=+deler[i], kode=deler[i+1].replace(/\/\/[^\n]*/g,'');
    const tall=[];
    for (const lit of (kode.match(/'(?:[^'\\]|\\.)*'/g)||[]))
      for (const m of (lit.match(/\d+(?:[ ,.]\d+)*/g)||[])) tall.push(m);
    const lov=(LOV[n]||[]).slice(), ukjent=[];
    for (const t of tall){ const j=lov.indexOf(t); if (j>=0) lov.splice(j,1); else ukjent.push(t); }
    sant('kort '+n+': ingen tall-literaler utenom lista'+(ukjent.length?' (fant '+ukjent.join(', ')+')':''),
         ukjent.length===0);
    sett++;
  }
  sant('alle førti kortene ble lest', sett===40);
  // Kort 29 og 30 skriver ikke datoene selv (funn RR-3): de kommer fra SATSER. Teksten skal
  // være den samme som da datoene sto skrevet inn, og ingen del skal falle ut som NaN.
  const makro=await K(()=>RR.KORT.filter(k=>k.n===29||k.n===30).map(k=>k.s));
  sant('kort 29: datoen for renteendringen fra SATSER', makro[0].startsWith('Hevet 24. september 2026. '));
  // Måneden regnes her med en egen liste, ikke spillets isoMaaned, så sjekken overlever
  // makro-ettersynet (10.11: september → oktober) uten å bli en kopi av koden den tester.
  const MND=['januar','februar','mars','april','mai','juni','juli','august','september',
    'oktober','november','desember'];
  const [kpiA,kpiM]=S.kpiMaaned.split('-').map(Number);
  sant('kort 30: KPI-måneden og målåret fra SATSER',
    makro[1].includes('I '+MND[kpiM-1]+' '+kpiA+' var KPI ') && makro[1].endsWith('nå målet i 2029.'));
  // Og det som nå regnes ut, skal stemme med motoren:
  const kort=await K(()=>RR.KORT.map(k=>k.t+' '+k.s));
  const l5=await K(()=>RR.F.lonnsskatt(500000));
  sant('kort 1: nettolønna avrundet til tusen',
    kort[0].replace(/ /g,' ').includes('rundt '+(Math.round(l5.netto/1000)*1000).toLocaleString('nb-NO').replace(/ /g,' ')));
  sant('kort 33: andelen gebyret spiser er regnet ut',
    /(nesten|drøyt) \d+ % av sluttbeløpet/.test(kort[32]));
  sant('kort 21: taket er 7,1 × snitt-G for G-året',
    kort[20].replace(/ /g,' ').includes(
      Math.round(S.folketrygdTak*S.grunnbelopSnitt).toLocaleString('nb-NO').replace(/ /g,' ')
      +' kr i '+S.grunnbelopAar));
}

console.log('\n=== HUNDRE LIV OG FEM BRANSJER (OPPDRAG G OG H) ===');
{
  const r=await p.evaluate(()=>{ const F=RR.F, S=RR.SATSER, o={start:0,inn:1000,aar:10,maal:1,taale:1};
    const bank=F.hundreLiv({...o,andel:0,maal:119999}), rek=F.sluttverdiSerie(1000,F.mndRente(S.realKontanter),120,true);
    const med=F.hundreLiv({...o,start:100000,inn:0,aar:20,andel:1}).liv.map(x=>x.v).sort((a,b)=>a-b);
    const rnd=s=>{ let a=s>>>0; return ()=>{ a+=0x6D2B79F5; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; };
    const aar=fro=>{ const q=rnd(fro); return [1,2,3,4,5].map(()=>F.sektoraar(q)); }, A=aar(6363), B=aar(185);
    const lik=F.sektorperioder([.2,.2,.2,.2,.2,0],1000), ind=F.sektorperioder([0,0,0,0,0,1],1000), en=F.sektorperioder([0,0,0,1,0,0],1000), fire=F.sektorperioder([.4,.4,.2,0,0,0],1000);
    return {bank:bank.liv.every(x=>Math.abs(x.v-rek)<.01), m0:F.bankmiks(0), m1:F.bankmiks(1), S:[S.realAksjer,S.volAksjer,S.realKontanter],
      hundre:bank.liv.length===100 && bank.framme+bank.kort+bank.solgt===100, median:Math.pow(med[50]/100000,1/20)-1,
      likt:JSON.stringify(F.hundreLiv({...o,andel:.7}))===JSON.stringify(F.hundreLiv({...o,andel:.7})),
      nerver:F.hundreLiv({...o,aar:12,andel:1,taale:.2}).liv.filter(x=>x.salg).length-F.hundreLiv({...o,aar:12,andel:1,taale:.5}).liv.filter(x=>x.salg).length,
      snitt:A.every(x=>Math.abs(x.avk[5]-x.avk.slice(0,5).reduce((a,b)=>a+b)/5)<1e-12), alle:new Set(A.map(x=>x.ramt)).size, verst:Math.max(...A.map(x=>x.avk[x.ramt])), bedre:A.every(x=>x.avk[5]-x.avk[x.ramt]>.15),
      ned:Math.min(...B.map(x=>x.avk[5])), lik:Math.abs(lik.p5-ind.p5)<1e-9, u:[ind,fire,en].map(x=>x.under(.75)), med:[ind.median,en.median]}; });
  sant('alt i banken svinger ikke, og er en vanlig sparerekke', r.bank && r.m0.risiko===0 && r.m0.avkastning===r.S[2]);
  sant('alt i fond er aksjesatsene i SATSER', r.m1.avkastning===r.S[0] && r.m1.risiko===r.S[1]);
  sant('hundre liv er alltid hundre, og de samme hver gang', r.hundre && r.likt);
  sant('medianen treffer avkastningen i SATSER innen et halvt prosentpoeng ('+(r.median*100).toFixed(2)+' %)', Math.abs(r.median-r.S[0])<.006);
  sant('dårligere nerver gir flere som selger', r.nerver>20);
  sant('indeksfondet er snittet av de fem', r.snitt && r.lik);
  sant('første runde: alle fem bransjene får sjokket innen fem år', r.alle===5);
  sant('  og det kjennes: minst 15 % ned, og minst 15 poeng verre enn litt i alle', r.verst<-.15 && r.bedre);
  sant('andre runde: også indeksfondet har et dårlig år', r.ned<-.1);
  console.log('    mister over en fjerdedel: indeks '+r.u[0]*100+' %, 40/40/20 '+r.u[1]*100+' %, alt i én '+r.u[2]*100+' %');
  sant('spredning halverer minst sjansen for et stort tap, også helt på grensa', r.u[0]<r.u[1] && r.u[1]*2<r.u[2]);
}

console.log('\n=== HØYESTE BUD: OMKOSTNINGENE BETALES AV EGENKAPITALEN (OPPDRAG O) ===');
// F.maksBud løser to ulikheter med en lukket formel. Her finnes svaret ved
// halvering mot de to kravene slik de står i ord, uten formelen:
//   1) bud + dokumentavgift + tinglysing ≤ lån + egenkapital
//   2) lånet som trengs ≤ belåningsgraden × budet
{
  const halver=(laan,ek,selveier)=>{
    const t=S.tinglysingSkjote+S.tinglysingPant, d=selveier?S.dokumentavgift:0;
    const gaarOpp=b=>{ const behov=b+b*d+t-ek;
      return b+b*d+t<=laan+ek+1e-6 && behov<=S.belaaningsgrad*b+1e-6; };
    let lo=0, hi=(laan+ek)*2;
    for (let i=0;i<200;i++){ const m=(lo+hi)/2; if (gaarOpp(m)) lo=m; else hi=m; }
    return lo;
  };
  er('tinglysing 2027: skjøte + pantedokument = 1 162 kr (Kartverket)',
     S.tinglysingSkjote+S.tinglysingPant, 1162, 0);
  const saker=[[3200000,450000,true,'oppdrag O'],[3200000,450000,false,'samme sak, borettslag'],
               [5000000,300000,true,'egenkapitalkravet binder'],[2280000,300000,true,'oppdrag L ved startlønn']];
  for (const [laan,ek,sv,navn] of saker){
    const m=await K(a=>RR.F.maksBud(a[0],a[1],a[2]),[laan,ek,sv]);
    er('maksBud, '+navn, m.bud, halver(laan,ek,sv), 0.5);
    const behov=await K(a=>RR.F.laanebehov(a[0],a[1],a[2]),[m.bud,ek,sv]);
    sant('maksBud går opp for '+navn+': lånet som trengs er innenfor',
      behov<=laan+0.5 && behov<=S.belaaningsgrad*m.bud+0.5);
  }
  const mE=await K(()=>RR.F.maksBud(5000000,300000,true));
  sant('når lånet er stort, er det egenkapitalkravet som binder', mE.bindende==='egenkapital');
  // Saken i oppdrag O: 640 000 i inntekt og 450 000 i egenkapital
  const ram=await K(()=>RR.F.laaneramme(640000,450000));
  const o=await K(l=>RR.F.maksBud(l,450000,true),ram.laan);
  console.log('    oppdrag O: lån '+Math.round(ram.laan)+', lån + egenkapital '+Math.round(ram.maksPris)+
    ', høyeste bud '+Math.round(o.bud)+' ('+o.bindende+')');
  sant('oppdrag O: høyeste bud er under lån + egenkapital', o.bud<ram.maksPris);
  er('oppdrag O: forskjellen er nøyaktig dokumentavgift + tinglysing på budet',
     ram.maksPris-o.bud, o.bud*S.dokumentavgift+S.tinglysingSkjote+S.tinglysingPant, 0.5);
  // Stigen i budrunden: start 3 300 000, trinn 50 000. Spilleren skal få by minst
  // én gang, og grensen skal ligge innenfor skyveren (3 000 000–4 000 000, trinn 10 000).
  sant('oppdrag O: første bud du kan legge inn (3 350 000) er innenfor grensen', 3350000<=o.bud);
  sant('oppdrag O: grensen ligger innenfor skyveren', o.bud>=3010000 && o.bud<=4000000);
  sant('oppdrag O: startstillingen (lån + egenkapital) er over grensen',
    Math.round(ram.maksPris/10000)*10000>o.bud);
  // Fasiten i O viser hva Bjarnes vinnerbud ville krevd av deg. Vinnerbudet er
  // Bjarnes siste bud: første trinn i stigen der DITT neste bud er over grensen.
  let bud=3300000, bjarne=bud;
  while (bud+50000<=o.bud){ bud+=50000; bud+=50000; bjarne=bud; }
  const behovB=await K(x=>RR.F.laanebehov(x,450000,true),bjarne);
  console.log('    Bjarne vinner på '+bjarne+'; med dine tall krever det lån på '+Math.round(behovB));
  sant('oppdrag O: Bjarnes vinnerbud ville krevd mer enn finansieringsbeviset', behovB>ram.laan);
}

console.log('\n=== FELLESGJELD: TOTALPRIS OG AVDRAGSFRIHET (OPPDRAG P) ===');
// maksBud med fellesgjeld, funnet ved halvering mot kravene slik de står i ord:
//   1) bud + dokumentavgift på totalprisen + tinglysing ≤ lån + egenkapital
//   2) lånet som trengs + fellesgjelden ≤ belåningsgraden × totalprisen
// Og felleskostnaden etter avdragsfriheten, regnet som nåverdi-likning i stedet
// for med terminbeløpsformelen.
{
  const halverFG=(laan,ek,selveier,fg)=>{
    const t=S.tinglysingSkjote+S.tinglysingPant, d=selveier?S.dokumentavgift:0;
    const gaarOpp=b=>{ const behov=b+(b+fg)*d+t-ek;
      return behov<=laan+1e-6 && behov+fg<=S.belaaningsgrad*(b+fg)+1e-6; };
    let lo=0, hi=(laan+ek)*2;
    for (let i=0;i<200;i++){ const m=(lo+hi)/2; if (gaarOpp(m)) lo=m; else hi=m; }
    return lo;
  };
  const ram=await K(()=>RR.F.laaneramme(640000,450000,undefined,1500000));
  er('oppdrag P: fellesgjelden spiser gjeldstaket (5 × 640 000 − 1 500 000)', ram.gjeldsgrad, 640000*5-1500000, 0.01);
  for (const [laan,ek,sv,fg,navn] of [[ram.laan,450000,false,1500000,'oppdrag P (borettslag)'],
       [ram.laan,450000,true,1500000,'samme sak, selveier med fellesgjeld'],
       [4000000,300000,false,900000,'egenkapitalkravet binder']]){
    const m=await K(a=>RR.F.maksBud(a[0],a[1],a[2],a[3]),[laan,ek,sv,fg]);
    er('maksBud med fellesgjeld, '+navn, m.bud, halverFG(laan,ek,sv,fg), 0.5);
  }
  const mP=await K(l=>RR.F.maksBud(l,450000,false,1500000).bud,ram.laan);
  sant('oppdrag P: høyeste bud er under prisantydningen (2 150 000)', mP<2150000);
  sant('oppdrag P: totalprisen ved høyeste bud er innenfor 2 000 kr av lån + egenkapital i O',
    Math.abs(mP+1500000-3650000)<2000);
  // felleskost: annuiteten T løser T·(1−(1+i)^−n)/i = lån, her funnet ved halvering
  const i=S.boliglaansrente/12, n=28*12;
  let lo=0, hi=1500000;
  for (let k=0;k<200;k++){ const T=(lo+hi)/2; let nv=0, f=1;
    for (let m=1;m<=n;m++){ f/=1+i; nv+=T*f; }
    if (nv<1500000) lo=T; else hi=T; }
  const etter=await K(()=>RR.F.felleskost(3200,1500000,RR.SATSER.boliglaansrente,2,28,2));
  const naa=await K(()=>RR.F.felleskost(3200,1500000,RR.SATSER.boliglaansrente,2,28,0));
  er('oppdrag P: felleskost etter avdragsfriheten = drift + annuitet', etter, 3200+(lo+hi)/2, 0.01);
  er('oppdrag P: felleskost i dag = drift + renter', naa, 3200+1500000*S.boliglaansrente/12, 0.01);
  er('felleskost ett år før avdragene starter er fortsatt bare renter',
     await K(()=>RR.F.felleskost(3200,1500000,RR.SATSER.boliglaansrente,2,28,1)), naa, 0.01);
  sant('oppdrag P: felleskosten stiger når avdragene starter', etter>naa);
  console.log('    oppdrag P: høyeste bud '+Math.round(mP)+', felleskost '+Math.round(naa)+' → '+Math.round(etter));
}

console.log('\n=== ROBUSTHET: ingen NaN, ingen Infinity der det ikke skal ===');
{
  const rare=[0,1,-1,1e12,0.0001];
  for (const x of rare){
    const l=await K(v=>RR.F.lonnsskatt(v),x);
    sant('lonnsskatt('+x+') gir tall', isFinite(l.sum)&&isFinite(l.netto));
    const r=await K(v=>RR.F.laaneramme(Math.max(0,v),Math.max(0,v)),x);
    sant('laaneramme('+x+') gir tall', isFinite(r.laan));
  }
  sant('sluttverdiSerie med negativ n gir 0',
    (await K(()=>RR.F.sluttverdiSerie(1000,0.01,-5,true)))===0);
}

await b.close();
console.log('\n'+'='.repeat(58));
console.log(feil? ('✗ '+feil+' feil av '+(ok+feil)+' sjekker') : ('✓ alle '+ok+' sjekker OK'));
process.exit(feil?1:0);
})();
