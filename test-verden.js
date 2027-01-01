// test-verden.js — går byen faktisk an å bo i?
// Sjekker bevegelse, kollisjon, at hver dør svarer på noe, at hver figur
// er tilgjengelig, og at alle åtte bydelene kan nås til fots fra Startgata.
const {chromium}=require('playwright');
const CHROMIUM=require('./test-chromium');
let ok=0, feil=0;
function sant(n,x){ if (x) ok++; else { feil++; console.log('  ✗ '+n); } }

(async()=>{
const b=await chromium.launch({executablePath:CHROMIUM,args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1280,height:820}});
p.on('pageerror',e=>{ console.log('  ✗ PAGEERROR '+e.message); feil++; });
await p.goto(process.env.RR_URL||('file://'+__dirname+'/index.html'));
await p.evaluate(()=>{ RR.nullstill(); });
await p.reload();
await p.evaluate(()=>RR.start());
await p.waitForTimeout(700);
await p.evaluate(()=>RR.lukkAlt());   // hopp over åpningsdialogen

const BYGG=await p.evaluate(()=>RR.BYGG);
const FOLK=await p.evaluate(()=>RR.FOLK);
const SONER=await p.evaluate(()=>RR.SONER);
const OPPDRAG=await p.evaluate(()=>RR.OPPDRAG);

console.log('\n=== GRUNNTALL ===');
sant('åtte bydeler', SONER.length===8);
sant('25 bygninger', BYGG.length===25);
sant('seksten figurer', FOLK.length===16);
sant('nitten oppdrag', OPPDRAG.length===19);
sant('alle bygg-id-er er unike', new Set(BYGG.map(b=>b.id)).size===BYGG.length);
sant('alle oppdrag peker på en bygning som finnes',
  OPPDRAG.every(o=>BYGG.some(b=>b.id===o.bygg)));
sant('alle oppdrag peker på en figur som finnes',
  OPPDRAG.every(o=>FOLK.some(f=>f.id===o.figur)));
sant('alle oppdrag har et minispill',
  await p.evaluate(()=>RR.OPPDRAG.every(o=>typeof RR.MINI[o.id]==='function')));
sant('kravene peker bare på oppdrag som finnes',
  OPPDRAG.every(o=>o.krav.every(k=>OPPDRAG.some(x=>x.id===k))));
sant('ingen oppdrag krever seg selv', OPPDRAG.every(o=>!o.krav.includes(o.id)));
// avhengighetsgrafen skal være løsbar: topologisk sortering må gå gjennom
{
  const igjen=OPPDRAG.map(o=>o.id), lost=new Set();
  let runder=0;
  while (igjen.length && runder++<30){
    for (let i=igjen.length-1;i>=0;i--){
      const o=OPPDRAG.find(x=>x.id===igjen[i]);
      if (o.krav.every(k=>lost.has(k))){ lost.add(o.id); igjen.splice(i,1); }
    }
  }
  sant('avhengighetsgrafen er løsbar (ingen sirkel, ingen døde oppdrag)', igjen.length===0);
  sant('minst ett oppdrag er åpent fra start', OPPDRAG.some(o=>o.krav.length===0));
}

console.log('\n=== SLIK EN SPILLER FAKTISK STARTER ===');
// Denne testen manglet, og det er derfor «det går ikke an å bevege seg» slapp
// gjennom hele pakka (838 sjekker den gang, 970 i dag): alle de andre kaller
// RR.flyttTil() eller RR.lukkAlt()
// først, og flytter dermed spilleren vekk fra startposisjonen før de prøver noe.
// Startposisjonen lå inne i BUTIKKENs kollisjonsboks — begge akser blokkert,
// spilleren bom fast fra første sekund.
{
  const start=await p.evaluate(()=>RR.START_POS);
  const blokk=await p.evaluate(s=>RR.blokkert(s.x,s.y),start);
  sant('startposisjonen ('+start.x+','+start.y+') er et fritt punkt', !blokk);
  if (blokk) console.log('      blokkert av: '+(await p.evaluate(s=>RR.BYGG.filter(b=>
    s.x>b.x-14&&s.x<b.x+b.w+14&&s.y>b.y-14&&s.y<b.y+b.h+14).map(b=>b.id),start)).join(', '));
  // og det skal være fritt i alle fire retninger, ikke bare i punktet
  for (const [dx,dy,navn] of [[40,0,'øst'],[-40,0,'vest'],[0,-40,'nord'],[0,40,'sør']]){
    const fri=!(await p.evaluate(([x,y])=>RR.blokkert(x,y),[start.x+dx,start.y+dy]));
    sant('  det er fritt '+navn+' for startposisjonen', fri);
  }

  // Hele spillerens åpning: last på nytt, klikk START, les dialogen med
  // mellomrom, og gå — uten et eneste programmatisk grep.
  await p.evaluate(()=>RR.nullstill());
  await p.reload();
  await p.waitForTimeout(300);
  await p.click('#startknapp');
  await p.waitForTimeout(1100);
  sant('spillet kjører etter klikk på START', await p.evaluate(()=>RR.tilstand.kjorer));
  sant('åpningsdialogen vises', await p.evaluate(()=>RR.tilstand.dAapen));
  const laast=await p.evaluate(()=>RR.tilstand.pos);
  await p.keyboard.down('d'); await p.waitForTimeout(300); await p.keyboard.up('d');
  const laast2=await p.evaluate(()=>RR.tilstand.pos);
  sant('man kan ikke gå mens dialogen er åpen', Math.abs(laast2[0]-laast[0])<1);
  // mellomrom gjennom dialogen, slik en spiller gjør
  let trykk=0;
  for (let i=0;i<8;i++){
    if (!(await p.evaluate(()=>RR.tilstand.dAapen))) break;
    await p.keyboard.press('Space'); trykk++;
    await p.waitForTimeout(140);
  }
  sant('mellomrom lukker åpningsdialogen ('+trykk+' trykk)',
    !(await p.evaluate(()=>RR.tilstand.dAapen)));
  // og NÅ skal alle fem retninger virke, fra der spilleren faktisk står
  for (const [tast,akse,retning] of [['d',0,1],['a',0,-1],['s',1,1],['w',1,-1],['ArrowRight',0,1]]){
    const f=await p.evaluate(()=>RR.tilstand.pos);
    await p.keyboard.down(tast); await p.waitForTimeout(400); await p.keyboard.up(tast);
    const e=await p.evaluate(()=>RR.tilstand.pos);
    const d=(e[akse]-f[akse])*retning;
    sant(tast+' virker fra startposisjonen ('+Math.round(d)+' px)', d>25);
  }
  // tilbake til utgangspunktet for resten av testene
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== INGEN FIGUR STÅR INNI EN VEGG ===');
{
  const inni=await p.evaluate(()=>RR.FOLK.filter(f=>!f.skjul && RR.blokkert(f.x0||f.x, f.y0||f.y))
    .map(f=>f.id+' ('+Math.round(f.x0||f.x)+','+Math.round(f.y0||f.y)+')'));
  sant('ingen figur står inni en bygning eller rekvisitt', inni.length===0);
  if (inni.length) console.log('      inni vegg: '+inni.join(', '));
  // og de skal kunne nås: fritt punkt innenfor snakkeradien (46 px)
  const uten=await p.evaluate(()=>RR.FOLK.filter(f=>{
    if (f.skjul) return false;
    const x0=f.x0||f.x, y0=f.y0||f.y;
    for (let r=0;r<=40;r+=8) for (let a=0;a<12;a++){
      const x=x0+Math.cos(a/12*Math.PI*2)*r, y=y0+Math.sin(a/12*Math.PI*2)*r;
      if (!RR.blokkert(x,y,16)) return false;
    }
    return true;
  }).map(f=>f.id));
  sant('alle figurer kan nås til fots', uten.length===0);
  if (uten.length) console.log('      uten adkomst: '+uten.join(', '));
}

console.log('\n=== BEVEGELSE ===');
for (const [tast,akse,retning] of [['d',0,1],['a',0,-1],['s',1,1],['w',1,-1],
                                   ['ArrowRight',0,1],['ArrowUp',1,-1]]){
  await p.evaluate(()=>{ RR.lukkAlt(); RR.flyttTil(1560,1460); });
  await p.waitForTimeout(60);
  const f=await p.evaluate(()=>RR.tilstand.pos);
  await p.keyboard.down(tast); await p.waitForTimeout(420); await p.keyboard.up(tast);
  await p.waitForTimeout(60);
  const e=await p.evaluate(()=>RR.tilstand.pos);
  const flyttet=(e[akse]-f[akse])*retning;
  sant(tast+' flytter spilleren riktig vei (' + Math.round(flyttet) + ' px)', flyttet>25);
}
{
  // Shift skal gi høyere fart enn å gå
  await p.evaluate(()=>{ RR.lukkAlt(); RR.flyttTil(1560,1460); });
  const f1=await p.evaluate(()=>RR.tilstand.pos);
  await p.keyboard.down('d'); await p.waitForTimeout(500); await p.keyboard.up('d');
  const g=Math.abs((await p.evaluate(()=>RR.tilstand.pos))[0]-f1[0]);
  await p.evaluate(()=>RR.flyttTil(1560,1460));
  const f2=await p.evaluate(()=>RR.tilstand.pos);
  await p.keyboard.down('Shift'); await p.keyboard.down('d');
  await p.waitForTimeout(500);
  await p.keyboard.up('d'); await p.keyboard.up('Shift');
  const l=Math.abs((await p.evaluate(()=>RR.tilstand.pos))[0]-f2[0]);
  sant('Shift gir høyere fart ('+Math.round(g)+' → '+Math.round(l)+' px)', l>g*1.2);
}
{
  // gå rett inn i bankens vegg og bli stoppet
  const bank=BYGG.find(b=>b.id==='bank');
  // klar av døra — døra er et hull i veggen, så der SKAL man komme gjennom
  await p.evaluate(b=>RR.flyttTil(b.x+40, b.y+b.h+80),bank);
  const f=await p.evaluate(()=>RR.tilstand.pos);
  await p.keyboard.down('w'); await p.waitForTimeout(1100); await p.keyboard.up('w');
  const e=await p.evaluate(()=>RR.tilstand.pos);
  sant('veggen stopper spilleren ('+Math.round(e[1])+' > '+(bank.y+bank.h)+')',
    e[1] > bank.y+bank.h);
  sant('spilleren kom nærmere veggen først', e[1] < f[1]-20);
}
// kollisjon: gå rett inn i en vegg og bli stoppet
{
  const bank=BYGG.find(b=>b.id==='bank');
  const midtIVeggen=[bank.x+bank.w/2, bank.y+bank.h/2];
  sant('midt i en bygning er blokkert',
    await p.evaluate(m=>RR.blokkert(m[0],m[1]),midtIVeggen));
  sant('døra er ikke blokkert', !(await p.evaluate(id=>{
    const d=RR.dor(RR.BYGG.find(b=>b.id===id)); return RR.blokkert(d.x,d.y);
  },'bank')));
  sant('utenfor kartet er blokkert', await p.evaluate(()=>RR.blokkert(10,10)));
  sant('midt på Rentetorget er fritt', !(await p.evaluate(()=>RR.blokkert(1600,1450))));
}

console.log('\n=== ALLE ÅTTE BYDELER NÅS TIL FOTS ===');
// Bredde-først-søk på et grid over kartet, med spillets egen kollisjon.
{
  const naadd=await p.evaluate(()=>{
    const R=20;                              // rutestørrelse
    const bredde=Math.ceil(3200/R), hoyde=Math.ceil(2400/R);
    const set=new Set();
    const start=[Math.round(RR.START_POS.x/R),Math.round(RR.START_POS.y/R)];
    const ko=[start]; set.add(start[0]+','+start[1]);
    const sonerNaadd=new Set();
    while (ko.length){
      const [cx,cy]=ko.shift();
      const wx=cx*R, wy=cy*R;
      const s=RR.sonenPaa(wx,wy); if (s) sonerNaadd.add(s.id);
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=cx+dx, ny=cy+dy;
        if (nx<0||ny<0||nx>=bredde||ny>=hoyde) continue;
        const nk=nx+','+ny; if (set.has(nk)) continue;
        if (RR.blokkert(nx*R,ny*R,16)) continue;
        set.add(nk); ko.push([nx,ny]);
      }
    }
    return {soner:[...sonerNaadd], ruter:set.size};
  });
  console.log('  nådde '+naadd.soner.length+' av 8 bydeler, '+naadd.ruter+' ruter');
  sant('alle åtte bydeler kan nås til fots fra startposisjonen', naadd.soner.length===8);
  SONER.forEach(s=>sant('  '+s.navn+' er nåbar', naadd.soner.includes(s.id)));
}

console.log('\n=== HVER DØR NÅS OG SVARER ===');
{
  const utenAdkomst=[];
  for (const bg of BYGG){
    const naa=await p.evaluate(id=>{
      const b=RR.BYGG.find(x=>x.id===id), d=RR.dor(b);
      // finnes et fritt punkt rett utenfor døra?
      for (let r=6;r<=34;r+=6) for (let a=0;a<12;a++){
        const x=d.x+Math.cos(a/12*Math.PI*2)*r, y=d.y+Math.sin(a/12*Math.PI*2)*r;
        if (!RR.blokkert(x,y,16)) return true;
      }
      return false;
    },bg.id);
    if (!naa) utenAdkomst.push(bg.id);
  }
  sant('alle dører har fri adkomst', utenAdkomst.length===0);
  if (utenAdkomst.length) console.log('      uten adkomst: '+utenAdkomst.join(', '));

  const tomme=[], korte=[];
  for (const bg of BYGG){
    await p.evaluate(id=>{ RR.lukkAlt(); RR.gaaTil(id); },bg.id);
    await p.waitForTimeout(60);
    await p.evaluate(()=>RR.handle());
    await p.waitForTimeout(90);
    const t=await p.evaluate(()=>RR.minispillTekst());
    if (!t) tomme.push(bg.id);
    else if (t.length<160) korte.push(bg.id+' ('+t.length+' tegn)');
    await p.evaluate(()=>RR.lukkAlt());
  }
  sant('hver bygning åpner noe når du trykker handle', tomme.length===0);
  if (tomme.length) console.log('      svarte ikke: '+tomme.join(', '));
  sant('ingen bygning har et innhold under 160 tegn', korte.length===0);
  if (korte.length) console.log('      tynt innhold: '+korte.join(', '));
  const besokt=await p.evaluate(()=>RR.tilstand.besokt.length);
  sant('alle 25 bygninger er registrert som besøkt', besokt===BYGG.length);
}

console.log('\n=== HVER FIGUR SNAKKER ===');
{
  const stumme=[];
  for (const f of FOLK){
    if (f.skjul) continue;
    await p.evaluate(()=>RR.lukkAlt());
    await p.evaluate(id=>RR.tilFigur(id),f.id);
    await p.waitForTimeout(60);
    await p.evaluate(()=>RR.handle());
    await p.waitForTimeout(80);
    let t=await p.evaluate(()=>RR.dialogTekst());
    // les alle linjene, og sjekk at hver av dem har innhold
    let linjer=0;
    while (t && linjer<10){
      if (t.length<15) break;
      linjer++;
      await p.evaluate(()=>RR.handle());
      await p.waitForTimeout(45);
      const ny=await p.evaluate(()=>RR.dialogTekst());
      if (ny===t) break;
      t=ny;
    }
    if (linjer<2) stumme.push(f.id+' ('+linjer+' linjer)');
    await p.evaluate(()=>RR.lukkAlt());
  }
  sant('alle figurer har minst to dialoglinjer', stumme.length===0);
  if (stumme.length) console.log('      stumme: '+stumme.join(', '));
}

console.log('\n=== LANDEMERKENE SVARER ===');
for (const [x,y,navn] of [[1620,1290,'statuen'],[1470,1170,'Rentetreet'],
                          [1790,1408,'oppslagstavla'],[1992,1756,'postkassa']]){
  await p.evaluate(()=>RR.lukkAlt());
  await p.evaluate(([x,y])=>RR.flyttTil(x,y),[x,y]);
  await p.waitForTimeout(60);
  await p.evaluate(()=>RR.handle());
  await p.waitForTimeout(90);
  const d=await p.evaluate(()=>RR.dialogTekst()), m=await p.evaluate(()=>RR.minispillTekst());
  sant(navn+' svarer', (d&&d.length>15)||(m&&m.length>60));
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== HINTET PEKER PÅ DET NÆRMESTE ===');
{
  await p.evaluate(()=>{ RR.lukkAlt(); RR.gaaTil('bank'); });
  await p.waitForTimeout(250);
  const h=await p.evaluate(()=>RR.hintTekst());
  sant('hintet nevner Sparebanken når du står i døra', /SPAREBANKEN/.test(h));
  await p.evaluate(()=>RR.flyttTil(1600,1460));
  await p.waitForTimeout(300);
  const h2=await p.evaluate(()=>RR.hintTekst());
  sant('hintet er tomt midt på et åpent torg', h2==='');
}

console.log('\n=== PAUSEMENYEN ===');
{
  await p.evaluate(()=>{ RR.lukkAlt(); RR.vekslePause(); });
  await p.waitForTimeout(120);
  sant('pausemenyen åpner', await p.evaluate(()=>RR.tilstand.pause));
  const faner=await p.$$('#pause .fane button');
  sant('pausemenyen har seks faner', faner.length===6);
  const faneNavn=await p.evaluate(()=>[...document.querySelectorAll('#pause .fane button')]
    .map(b=>b.textContent));
  for (let i=0;i<faner.length;i++){
    const kn=await p.$$('#pause .fane button');
    await kn[i].click(); await p.waitForTimeout(80);
    const r=await p.evaluate(()=>({
      tegn:document.getElementById('pauseinner').textContent.length,
      kort:document.querySelectorAll('#pauseinner .kort').length,
      aktiv:(document.querySelector('#pause .fane button.pa')||{}).textContent
    }));
    console.log('  '+faneNavn[i].padEnd(22)+r.tegn+' tegn, '+r.kort+' rute(r)');
    sant('fanen «'+faneNavn[i]+'» er markert aktiv', r.aktiv===faneNavn[i]);
    sant('fanen «'+faneNavn[i]+'» viser minst én rute med innhold', r.kort>=1);
    sant('fanen «'+faneNavn[i]+'» har over 150 tegn', r.tegn>150);
  }
  // Satser-tabellen skrev periodene inn for hånd: «august» sto på innskuddsrenten etter at
  // tallet var september (29.10), og «september» ville stått på oktober-KPI-en (10.11).
  // Nå leses periodene fra SATSER; sjekken regner forventet tekst med egen månedsliste.
  {
    const MND=['januar','februar','mars','april','mai','juni','juli','august','september',
      'oktober','november','desember'];
    const S=await p.evaluate(()=>RR.SATSER);
    const mnd=iso=>{ const [a,m]=iso.split('-').map(Number); return MND[m-1]+' '+a; };
    const tekst=await p.evaluate(()=>{
      [...document.querySelectorAll('#pause .fane button')].find(b=>/Satser/.test(b.textContent)).click();
      return document.getElementById('pauseinner').textContent; });
    const forventet=['Grunnbeløpet (1. mai '+S.grunnbelopAar+')',
      'Boliglånsrente (snitt utestående, '+mnd(S.boliglaansrenteMaaned)+')',
      'Innskuddsrente (snitt husholdninger, '+mnd(S.innskuddsrenteMaaned)+')',
      'Forbrukslånsrente (SSB, '+S.forbrukslaansrenteKvartal+')',
      'KPI, tolvmåneders ('+mnd(S.kpiMaaned)+')'];
    const mangler=forventet.filter(f=>!tekst.includes(f));
    sant('satser-tabellen: periodene kommer fra SATSER, ingen NaN/undefined'
      +(mangler.length?' (mangler: '+mangler.join(' | ')+')':''),
      mangler.length===0 && !/NaN|undefined/.test(tekst));
  }
  await p.evaluate(()=>RR.vekslePause());
  sant('pausemenyen lukker', !(await p.evaluate(()=>RR.tilstand.pause)));
}

// Satsene går over til nytt år i januar, G først 1. mai. Trygdekontoret skrev G-året med
// `aar`, så 2026-G ville stått som «1. mai 2027» fra januar (funnet 2026-12-15).
// Årene her er vilkårlige og finnes ikke i spillet, så bare koden kan gi dem.
{
  const r=await p.evaluate(()=>{
    const S=RR.SATSER, for_={aar:S.aar,g:S.grunnbelopAar};
    S.aar=2041; S.grunnbelopAar=2040;
    const v=document.createElement('div'); RR.HUS.nav(v);
    RR.sett({});                               // tegner HUD-en, der datoen står
    const svar={nav:v.textContent, dato:document.querySelector('#dato b').textContent};
    S.aar=for_.aar; S.grunnbelopAar=for_.g; RR.sett({});
    return svar; });
  sant('trygdekontoret: G og taket står med G-året, ikke satsåret',
    r.nav.includes('per 1. mai 2040') && r.nav.includes('Gjennomsnittlig G for 2040')
    && r.nav.includes(' i 2040.') && !r.nav.includes('2041'));
  sant('kalenderen starter i satsåret (fant «'+r.dato+'»)', /\b204\d\b/.test(r.dato));
}

console.log('\n=== ØKONOMIEN STARTER NÅR DU BLIR ANSATT ===');
// Spilletest 2026-07-31: uten dette ble utforsking straffet. Faste utgifter uten
// inntekt ble overtrekk, som ble forbruksgjeld til 22,9 %, og en spiller som ruslet
// rundt i fem måneder før hen fant Jobbsenteret sto med 106 000 kr i gjeld og
// negativ formue — for å ha gjort nøyaktig det spillet ber om.
{
  await p.evaluate(()=>{ RR.lukkAlt(); RR.nullstill(); });
  await p.reload();
  await p.evaluate(()=>RR.start());
  await p.waitForTimeout(500);
  await p.evaluate(()=>RR.lukkAlt());
  sant('spilleren starter uten jobb', (await p.evaluate(()=>RR.tilstand.harJobb))===false);
  for (let m=0;m<8;m++) await p.evaluate(()=>RR.nyMaaned());
  const u=await p.evaluate(()=>RR.tilstand);
  console.log('  åtte måneder uten jobb: kontanter '+Math.round(u.kontanter)+
    ', gjeld '+Math.round(u.gjeld)+', måned '+u.mnd);
  sant('ingen gjeld påløper før man er ansatt', u.gjeld<1);
  sant('formuen er ikke negativ før man er ansatt', u.formue>=0);
  sant('kalenderen går likevel videre', u.mnd===8);
  sant('markedet går likevel videre', u.indeks!==100);

  // … og når man ER ansatt, skal regnskapet faktisk løpe
  await p.evaluate(()=>RR.sett({harJobb:true}));
  const f=await p.evaluate(()=>RR.tilstand);
  const h=await p.evaluate(()=>RR.nyMaaned());
  const e=await p.evaluate(()=>RR.tilstand);
  sant('lønn kommer inn når man er ansatt', h.some(x=>/Lønn/.test(x.t)&&x.v>0));
  sant('faste utgifter trekkes når man er ansatt', h.some(x=>/Faste utgifter/.test(x.t)&&x.v<0));
  sant('netto endring er positiv med startlønna', e.kontanter>f.kontanter);
  // og et overtrekk SKAL bli gjeld — det er en lærdom, ikke en feil
  await p.evaluate(()=>RR.sett({kontanter:-1}));
  await p.evaluate(()=>RR.sett({kontanter:500}));
  const utg=await p.evaluate(()=>RR.tilstand);
  sant('økonomien er i gang etter ansettelse', utg.harJobb===true);
}

console.log('\n=== SPILLET STÅR STILLE NÅR ET MINISPILL ER ÅPENT ===');
{
  await p.evaluate(()=>{ RR.lukkAlt(); RR.gaaTil('bors'); });
  await p.evaluate(()=>RR.handle());
  await p.waitForTimeout(120);
  const f1=await p.evaluate(()=>RR.tilstand.mnd);
  await p.keyboard.down('d'); await p.waitForTimeout(500); await p.keyboard.up('d');
  const f2=await p.evaluate(()=>RR.tilstand.mnd);
  sant('måneden går ikke videre mens minispillet står åpent', f1===f2);
  await p.evaluate(()=>RR.lukkMinispill());
}

console.log('\n=== MAN KOMMER SEG UT AV EN VEGG ===');
// Spillløkka gir bare TILLATELSE til å flytte. Er begge akser blokkert, er
// spilleren frosset for godt, uten et eneste signal. Det er nøyaktig feilen
// som gjorde spillet uspillbart i første utgave, og den koster fem linjer å
// gjøre umulig. Seks av åtte bydelsmidtpunkt ligger inne i en bygning, så
// marginen mot å gjøre det igjen er tynn.
{
  await p.evaluate(()=>RR.lukkAlt());
  // finn et punkt som faktisk er inne i en bygning
  const inni=await p.evaluate(()=>{
    for (const b of RR.BYGG){
      const x=b.x+b.w/2, y=b.y+b.h/2;
      if (RR.blokkert(x,y)) return {id:b.id,x,y};
    }
    return null;
  });
  sant('det finnes en bygning å bli fanget i (testforutsetning)', !!inni);
  if (inni){
    await p.evaluate(i=>RR.flyttTil(i.x,i.y),inni);
    sant('  spilleren står inne i '+inni.id, await p.evaluate(()=>RR.blokkert(...RR.tilstand.pos)));
    const f0=await p.evaluate(()=>RR.tilstand.pos);
    for (const t of ['s','d']){
      await p.keyboard.down(t); await p.waitForTimeout(900); await p.keyboard.up(t);
    }
    const f1=await p.evaluate(()=>RR.tilstand.pos);
    const flyttet=Math.hypot(f1[0]-f0[0],f1[1]-f0[1]);
    sant('  tastene virker inne i veggen ('+Math.round(flyttet)+' px)', flyttet>60);
    sant('  spilleren står fritt etterpå', await p.evaluate(()=>!RR.blokkert(...RR.tilstand.pos)));
  }
  // og vaktposten i start(): en blokkert startposisjon skal flyttes, ikke låse spillet
  await p.evaluate(()=>RR.nullstill());
  await p.reload();
  await p.waitForTimeout(250);
  await p.evaluate(()=>{ const s=RR.START_POS; const b=RR.BYGG[0];
    // dytt spilleren inn i en bygning FØR start() kalles
    RR.flyttTil(b.x+b.w/2,b.y+b.h/2); });
  await p.evaluate(()=>RR.start());
  await p.waitForTimeout(250);
  sant('start() setter aldri spilleren i gang inne i en vegg',
    await p.evaluate(()=>!RR.blokkert(...RR.tilstand.pos)));
}

console.log('\n=== DIALOGTELLEREN TELLER GJENSTÅENDE, IKKE DEN DU LESER ===');
// Sto «3 igjen» på linje 1 av 3, «2 igjen» på linje 2, og ingenting på linje 3.
{
  await p.evaluate(()=>RR.nullstill());
  await p.reload();
  await p.waitForTimeout(250);
  await p.click('#startknapp');
  await p.waitForTimeout(900);
  const tellere=[];
  for (let i=0;i<8;i++){
    if (!(await p.evaluate(()=>RR.tilstand.dAapen))) break;
    tellere.push(await p.evaluate(()=>{
      const e=document.querySelector('#dialog .n1'); return e?e.textContent.trim():''; }));
    await p.keyboard.press('Space');
    await p.waitForTimeout(150);
  }
  const n=tellere.length;
  console.log('    introdialogen ('+n+' linjer): '+JSON.stringify(tellere));
  sant('introdialogen har mer enn én linje (testforutsetning)', n>1);
  let riktig=true;
  tellere.forEach((t,i)=>{
    const skalVaere = (n-1-i)>0 ? (n-1-i)+' igjen' : '';
    if (t!==skalVaere) riktig=false;
  });
  sant('telleren viser antall linjer som er IGJEN på hver linje', riktig);
  sant('siste linje viser ingen teller', tellere[n-1]==='');
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== BYEN HAR INFLASJON OG LØNNSVEKST ===');
// Uten dette var overskuddet konstant 10 000 kr i måneden i førti år, i et spill
// der oppdrag F handler om at kroner lyver over tid og oppdrag N regner med
// 3,2 % lønnsvekst. Byen motsa pensum.
{
  await p.evaluate(()=>{ RR.nullstill(); });
  await p.reload(); await p.waitForTimeout(250);
  await p.evaluate(()=>{ RR.start(); RR.sett({harJobb:true,bruttoAar:456000,
    kontanter:0,portefolje:0,gjeld:0}); });
  // start() viser intro-dialogen 500 ms senere. Lukkes den etter 300 ms, er den ikke oppe ennå,
  // og den dukker i stedet opp midt i en senere seksjon. Vent til den faktisk er åpen.
  await p.waitForFunction(()=>RR.tilstand.dAapen,null,{timeout:3000}).catch(()=>{});
  await p.evaluate(()=>RR.lukkAlt());
  const S=await p.evaluate(()=>RR.SATSER);
  const start=await p.evaluate(()=>RR.tilstand);
  sant('prisnivået starter på 100 %', Math.abs(start.prisniva-1)<1e-9);
  sant('formue i startkroner er lik formue i måned 0',
    Math.abs(start.formueReal-start.formue)<1);
  await p.evaluate(()=>{ for (let i=0;i<120;i++) RR.nyMaaned(); });
  const ti=await p.evaluate(()=>RR.tilstand);
  console.log('    etter ti år: lønn '+Math.round(ti.bruttoAar)+
    ', utgifter '+Math.round(ti.utgiftNaa)+'/mnd, prisnivå '+(ti.prisniva*100).toFixed(0)+' %');
  console.log('    formue '+Math.round(ti.formue)+' kr = '+Math.round(ti.formueReal)+' kr i startkroner');
  const ventetPris=Math.pow(1+S.kpi,10);
  sant('prisnivået har fulgt KPI i ti år', Math.abs(ti.prisniva-ventetPris)<0.01);
  sant('utgiftene har fulgt prisnivået',
    Math.abs(ti.utgiftNaa-start.utgiftNaa*ventetPris)<50);
  const ventetLonn=456000*Math.pow(1+S.lonnsvekst,10);
  sant('lønna har vokst med lønnsveksten (±1 %)',
    Math.abs(ti.bruttoAar-ventetLonn)<ventetLonn*0.01);
  sant('lønna vokser raskere enn prisene', ti.bruttoAar/456000 > ti.prisniva);
  sant('formuen i startkroner er lavere enn i kroner', ti.formueReal<ti.formue);
  // og over førti år skal ingenting sprekke
  await p.evaluate(()=>{ for (let i=0;i<360;i++) RR.nyMaaned(); });
  const f=await p.evaluate(()=>RR.tilstand);
  console.log('    etter førti år: formue '+Math.round(f.formue)+' kr = '+
    Math.round(f.formueReal)+' kr i startkroner · gjeld '+Math.round(f.gjeld));
  sant('ingen gjeldsspiral over førti år med jobb', f.gjeld<1);
  sant('kontantene går ikke i minus', f.kontanter>=0);
  sant('formuen vokser fortsatt realt', f.formueReal>ti.formueReal);
  await p.evaluate(()=>{ RR.nullstill(); });
  await p.reload(); await p.waitForTimeout(250);
  await p.evaluate(()=>{ RR.start(); RR.sett({harJobb:true,bruttoAar:456000,kontanter:250000}); });
  // start() viser intro-dialogen 500 ms senere. Lukkes den etter 300 ms, er den ikke oppe ennå,
  // og den dukker i stedet opp midt i en senere seksjon. Vent til den faktisk er åpen.
  await p.waitForFunction(()=>RR.tilstand.dAapen,null,{timeout:3000}).catch(()=>{});
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== FONDSBUTIKKEN TREKKER SKATTEN DEN LOVER ===');
// Skjermen sa «over innskutt beløp beskattes gevinsten med 37,84 %» og flyttet
// så pengene uten å trekke en krone.
{
  const S=await p.evaluate(()=>RR.SATSER);
  // kjøp for 100 000, la porteføljen vokse til 200 000, selg alt
  const f=await p.evaluate(([sats])=>{
    RR.sett({kontanter:300000,portefolje:0,gjeld:0});
    RR.lukkAlt(); RR.aapneMinispill('hus-fond',RR.HUS.fond);
    // kjøp via skjemaet slik en spiller gjør
    const inp=document.querySelector('#spillinner input[type=range]');
    if (!inp) return {feil:'fant ikke skyveren'};
    inp.value=100000; inp.dispatchEvent(new Event('input',{bubbles:true}));
    const knapp=[...document.querySelectorAll('#spillinner button')]
      .find(b=>b.textContent.indexOf('Flytt brukskonto')===0);
    if (!knapp) return {feil:'fant ikke kjøpsknappen', knapper:
      [...document.querySelectorAll('#spillinner button')].map(b=>b.textContent)};
    knapp.click();
    return {etterKjop:RR.tilstand};
  },[S.aksjeskatt]);
  if (f.feil){ console.log('    ('+f.feil+' — '+JSON.stringify(f.knapper||'')+')'); }
  sant('kjøp av fond flytter penger fra kontanter til portefølje',
    !f.feil && f.etterKjop.portefolje>0);
  if (!f.feil){
    const ut=await p.evaluate(()=>{
      RR.sett({portefolje:200000});
      RR.lukkAlt(); RR.aapneMinispill('hus-fond',RR.HUS.fond);
      const foer=RR.tilstand;
      const sk=document.getElementById('flytt-indeksfond-brukskonto');
      if (!sk) return {feil:'fant ikke selg-skyveren'};
      sk.value=200000; sk.dispatchEvent(new Event('input',{bubbles:true}));
      const selg=[...document.querySelectorAll('#spillinner button')]
        .find(b=>b.textContent.indexOf('Flytt indeksfond')===0);
      if (!selg) return {feil:'fant ikke selg-knappen'};
      selg.click();
      return {foer, etter:RR.tilstand};
    });
    if (ut.feil){ console.log('    ('+ut.feil+')'); }
    const gevinst=200000-ut.foer.innskutt;
    const ventetSkatt=Math.round(Math.max(0,gevinst)*S.aksjeskatt);
    const fikk=200000-(ut.etter.kontanter-ut.foer.kontanter);
    console.log('    innskutt '+Math.round(ut.foer.innskutt)+', solgte 200 000, gevinst '+
      Math.round(gevinst)+' → skatt trukket '+Math.round(fikk)+' (ventet '+ventetSkatt+')');
    sant('skatten trekkes ved uttak over innskutt beløp',
      Math.abs(fikk-ventetSkatt)<=2);
  }
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== SKYGGEN FØLGER SOLA ===');
// Hver bygning kastet samme skygge — 7 px høyre, 11 px ned — hele døgnet. På et
// skjermbilde fra 00:49 pekte skyggene som om sola sto høyt.
{
  const les=async (d)=>await p.evaluate(x=>{ RR.settDogn(x); return {...RR.lys(), ...RR.dogn()}; },d);
  const morgen=await les(0.33), middag=await les(0.50), kveld=await les(0.79), natt=await les(0.02);
  console.log('    08:00  retning '+morgen.dx.toFixed(2)+','+morgen.dy.toFixed(2)+
    '  lengde '+morgen.lengde.toFixed(2)+'  styrke '+morgen.styrke.toFixed(2));
  console.log('    12:00  retning '+middag.dx.toFixed(2)+','+middag.dy.toFixed(2)+
    '  lengde '+middag.lengde.toFixed(2)+'  styrke '+middag.styrke.toFixed(2));
  console.log('    19:00  retning '+kveld.dx.toFixed(2)+','+kveld.dy.toFixed(2)+
    '  lengde '+kveld.lengde.toFixed(2)+'  styrke '+kveld.styrke.toFixed(2));
  sant('skyggen peker vestover om morgenen', morgen.dx<0);
  sant('skyggen peker østover om kvelden', kveld.dx>0);
  sant('skyggen er kortest midt på dagen',
    middag.lengde<morgen.lengde && middag.lengde<kveld.lengde);
  sant('skyggen er sterkest midt på dagen',
    middag.styrke>morgen.styrke && middag.styrke>kveld.styrke);
  sant('skyggen er nesten borte om natta', natt.styrke<0.15);
  sant('skyggen har en øvre lengde, den løper ikke løpsk', morgen.lengde<=7.5 && natt.lengde<=7.5);
}

console.log('\n=== NATTA ER DYPERE I JANUAR ENN I JULI ===');
{
  const natt=async (m)=>await p.evaluate(x=>{ RR.settMnd(x); RR.settDogn(0.0); return RR.dogn().natt; },m);
  const jan=await natt(0), jul=await natt(6);
  console.log('    midnatt i januar: '+jan.toFixed(2)+' · i juli: '+jul.toFixed(2));
  sant('lyse sommernetter: juli er grunnere enn januar', jul<jan-0.10);
  await p.evaluate(()=>RR.settMnd(0));
}

console.log('\n=== VINDUENE FØLGER ÅPNINGSTID ===');
// Alle vinduer tentes overalt, så Jobbsenteret lyste like sterkt 02:00 som 10:00.
{
  const ved=async (d,id)=>await p.evaluate(([x,i])=>{ RR.settDogn(x); return RR.apentNaa(i); },[d,id]);
  const r=[
    ['jobb','Jobbsenteret',0.42,true],  ['jobb','Jobbsenteret',0.08,false],
    ['kasino','Kasino Fortuna',0.08,true], ['kasino','Kasino Fortuna',0.42,false],
    ['bors','Børshuset',0.42,true],      ['bors','Børshuset',0.85,false]
  ];
  for (const [id,navn,d,vent] of r){
    const fikk=await ved(d,id);
    const kl=await p.evaluate(()=>RR.dogn().klokke);
    sant(navn+' er '+(vent?'åpent':'stengt')+' kl. '+kl, fikk===vent);
  }
  await p.evaluate(()=>RR.settDogn(0.42));
}

console.log('\n=== SEVERDIGHETENE STÅR DER, OG TO AV DEM LESER MARKEDET ===');
{
  const sev=await p.evaluate(()=>{
    const navngitte=RR.PROPS.filter(x=>x.navn);
    return navngitte.map(x=>({navn:x.navn,t:x.t,x:x.x,y:x.y,
      blokkert:RR.blokkert(x.x,x.y),
      sone:(RR.sonenPaa(x.x,x.y)||{}).id||'gate',
      // kan spilleren stå inntil den? naermeste() krever under max(46, r+34)
      // Fiskeplassene står på kanten med sjøen bak seg, så dem når du fra landsiden.
      naabar:x.evPlass ? [[0,-30],[-30,0]].some(([dx,dy])=>!RR.blokkert(x.x+dx,x.y+dy)&&Math.hypot(dx,dy)<x.r+34) : !RR.blokkert(x.x,x.y+x.r+20)}));
  });
  console.log('    '+sev.length+' navngitte severdigheter:');
  sev.forEach(x=>console.log('      '+x.navn.padEnd(20)+x.t.padEnd(12)+x.sone.padEnd(9)+
    (x.blokkert?'':'fri ')+(x.naabar?'· nåbar':'· IKKE NÅBAR')));
  sant('det finnes minst ti navngitte severdigheter', sev.length>=10);
  sev.forEach(x=>sant('  '+x.navn+' kan nås fra '+(x.t==='fiskeplass'?'land':'sør'), x.naabar));
  const soner=new Set(sev.map(x=>x.sone));
  console.log('    fordelt over: '+[...soner].join(', '));
  sant('severdighetene står i minst fire ulike bydeler', soner.size>=4);
  // oksen og bjørnen leser markedStemning
  const opp=await p.evaluate(()=>{ RR.settStemning(0.6);
    return {okse:RR.lyser('okse'), bjorn:RR.lyser('bjorn')}; });
  const ned=await p.evaluate(()=>{ RR.settStemning(-0.6);
    return {okse:RR.lyser('okse'), bjorn:RR.lyser('bjorn')}; });
  const rolig=await p.evaluate(()=>{ RR.settStemning(0);
    return {okse:RR.lyser('okse'), bjorn:RR.lyser('bjorn')}; });
  sant('oksen lyser i oppgang, bjørnen ikke', opp.okse && !opp.bjorn);
  sant('bjørnen lyser i nedgang, oksen ikke', ned.bjorn && !ned.okse);
  sant('ingen av dem lyser når markedet er rolig', !rolig.okse && !rolig.bjorn);
}

console.log('\n=== INGEN BYDEL ER UTEN GATELYS ===');
// Ti lykter i hele byen, og fem av åtte bydeler hadde ingen — inkludert
// Bakgata, den mørkeste. Lyktene genereres nå fra GATER.
{
  const d=await p.evaluate(()=>{
    const lykter=RR.PROPS.filter(x=>x.t==='lykt');
    const ut=RR.SONER.map(s=>{
      let verste=0, versteSted=null;
      for (let x=s.x+50;x<s.x+s.w-50;x+=50) for (let y=s.y+50;y<s.y+s.h-50;y+=50){
        if (RR.blokkert(x,y)) continue;
        let naer=1e9;
        for (const l of lykter){ const dd=Math.hypot(l.x-x,l.y-y); if (dd<naer) naer=dd; }
        if (naer>verste){ verste=naer; versteSted=[x,y]; }
      }
      return {navn:s.navn, verste:Math.round(verste), sted:versteSted};
    });
    return {ant:lykter.length, flimmer:lykter.filter(x=>x.flimmer).length, ut};
  });
  console.log('    '+d.ant+' lykter i alt, '+d.flimmer+' av dem flimrer (Bakgata)');
  d.ut.forEach(x=>console.log('      '+x.navn.padEnd(20)+'lengst fra en lykt: '+x.verste+' px'));
  sant('det er minst førti lykter i byen', d.ant>=40);
  sant('noen lykter flimrer', d.flimmer>=1);
  d.ut.forEach(x=>sant('  '+x.navn+' er aldri mer enn 520 px fra en lykt', x.verste<=520));
}

console.log('\n=== LYKTENE STÅR PÅ FORTAUET ===');
// Seks lykter sto midt på gulstripa (y 1550 og 950), og de genererte havnet i kryssene.
{
  const feil=await p.evaluate(()=>RR.PROPS.filter(x=>x.t==='lykt').filter(l=>RR.GATER.some(g=>{
    const f=RR.FORTAU; return l.x>g.x+f && l.x<g.x+g.w-f && l.y>g.y+f && l.y<g.y+g.h-f; })).map(l=>[l.x,l.y]));
  sant('ingen lyktestolpe står i kjørebanen'+(feil.length?': '+JSON.stringify(feil):''), feil.length===0);
}

console.log('\n=== MELLOMROM GJØR NOE VED ALT SOM VISER DET ===');
// Tigeren, Rentesøyla og fem andre viste «mellomrom», og så skjedde ingenting.
{
  const ut=await p.evaluate(()=>{ const r=[];
    for (const pr of RR.PROPS.filter(x=>x.navn)){
      RR.lukkAlt(); let traff=false;
      for (let a=0;a<24&&!traff;a++) for (const d of [pr.r+12,pr.r+20,pr.r+30]){
        const x=pr.x+Math.cos(a/24*Math.PI*2)*d, y=pr.y+Math.sin(a/24*Math.PI*2)*d;
        if (RR.blokkert(x,y)) continue; RR.flyttTil(x,y);
        const n=RR.naermeste(); if (n&&n.type==='prop'&&n.pr===pr){ traff=true; break; } }
      if (traff) RR.handle();
      const t=RR.tilstand; r.push({navn:pr.navn,t:pr.t,traff,svar:!!(t.dAapen||t.mAapen)}); }
    RR.lukkAlt(); return r; });
  ut.forEach(x=>sant('  '+x.navn+' svarer på mellomrom', x.traff&&x.svar));
  // og én gang med den ekte tasten, der replikken skal være tigerens egen
  await p.evaluate(()=>{ RR.lukkAlt(); RR.flyttTil(1420,2015); });
  await p.keyboard.press('Space');
  sant('mellomromstasten gir tigerens egen replikk', await p.evaluate(()=>{ const t=RR.dialogTekst(); RR.lukkAlt();
    const d=document.createElement('div'); return RR.PROPPRAT.tiger.some(f=>f().some(x=>{ d.innerHTML=x; return d.textContent===t; })); }));
  const linjer=await p.evaluate(()=>Object.entries(RR.PROPPRAT).flatMap(([t,l])=>l.flatMap(f=>f().map(x=>t+': '+x))));
  sant('ingen replikk har undefined eller NaN', !linjer.some(x=>/undefined|NaN|null/.test(x)));
}

console.log('\n=== PILA PEKER MOT NESTE OPPDRAG ===');
{
  const d=await p.evaluate(()=>{ RR.lukkAlt(); const v0=RR.veiviser(); if (!v0) return {ingen:true};
    const m=RR.dor(RR.BYGG.find(b=>b.id===v0.id)); const prov=[];
    for (const [x,y] of [[300,1600],[2900,950],[1300,160],[1650,1550]]){ RR.flyttTil(x,y); const v=RR.veiviser();
      // Pila følger veien, ikke luftlinja: 30 px i pilas retning skal alltid være ledig bakke.
      prov.push(!RR.blokkert(x+Math.cos(v.vinkel)*30,y+Math.sin(v.vinkel)*30) && v.synlig); }
    RR.flyttTil(m.x,m.y); return {prov, framme:RR.veiviser().synlig}; });
  sant('pila viser en vei du kan gå, fra fire kanter av byen', !d.ingen && d.prov.every(Boolean));
  sant('pila er borte når du står ved døra', !d.ingen && !d.framme);
}

console.log('\n=== HVER BYDEL HAR SIN EGEN MUSIKK ===');
{
  const d=await p.evaluate(()=>{ const T=RR.TEMA;
    return {soner:RR.SONER.map(s=>s.tema), finnes:RR.SONER.every(s=>T[s.tema]),
      takter:Object.entries(T).filter(([,t])=>t.takter.length!==32||t.linjer.length!==32||
        t.linjer.some(l=>l.reduce((a,x)=>a+x.d,0)!==8)||t.linjer.flat().some(x=>x.n!==null&&!Number.isFinite(x.n))).map(x=>x[0]),
      hus:['kasino','krypto'].map(id=>{ const q=RR.dor(RR.BYGG.find(b=>b.id===id)); return RR.temaPaa(q.x,q.y,'bakgata'); }),
      langt:RR.temaPaa(2850,1900,'bakgata')}; });
  sant('åtte bydeler, åtte ulike temaer', d.finnes && new Set(d.soner).size===8);
  sant('alle melodier har 32 takter på fire slag'+(d.takter.length?': '+d.takter:''), d.takter.length===0);
  sant('Kasino Fortuna og Kryptokjelleren har egen musikk utenfor døra', d.hus.join()==='kasino,krypto');
  sant('resten av Bakgata har bakgatemusikken', d.langt==='bakgata');
  // Formen A A' B A': delene skal være ulike, melodien skal hvile to takter ett sted, og slag 1 og 3 skal treffe akkorden.
  const f=await p.evaluate(()=>Object.entries(RR.TEMA).map(([id,t])=>{
    const del=(l,k)=>JSON.stringify(l.slice(k*8,k*8+8)), stille=t.linjer.map(l=>l.every(x=>x.n===null));
    let treff=0, alle=0;
    t.linjer.forEach((l,i)=>{ let n=0; l.forEach(x=>{ if (x.n!==null&&n%4===0){ alle++; if (t.takter[i].toner.some(a=>(x.n-a)%12===0)) treff++; } n+=x.d; }); });
    return {id, b:del(t.linjer,2)!==del(t.linjer,0)&&del(t.takter,2)!==del(t.takter,0),
      a2:del(t.linjer,1)!==del(t.linjer,0)&&del(t.linjer,3)!==del(t.linjer,0)&&del(t.linjer,1)!==del(t.linjer,3)
        &&[3,7].every(i=>JSON.stringify(t.linjer[24+i])!==JSON.stringify(t.linjer[i])),
      hvil:stille.filter(Boolean).length===2&&stille.some((x,i)=>x&&stille[i+1]), andel:treff/alle}; }));
  const mangler=k=>f.filter(x=>!k(x)).map(x=>x.id).join();
  sant('B-delen har egne akkorder og egen melodi: '+mangler(x=>x.b), !mangler(x=>x.b));
  sant('A\' er en variasjon, ikke en kopi: '+mangler(x=>x.a2), !mangler(x=>x.a2));
  sant('melodien hviler i to takter på rad, ett sted: '+mangler(x=>x.hvil), !mangler(x=>x.hvil));
  sant('melodien treffer akkorden på minst 85 % av slag 1 og 3 (Bakgata har blåtoner): '+f.map(x=>x.id+' '+x.andel.toFixed(2)).join(), f.every(x=>x.andel>=.85));
  const l=await p.evaluate(()=>{ settTema('bank'); const foer=erLav; planleggTakt(temaStart+60); const midt=erLav;
    planleggTakt(temaStart+LAVT_ETTER+1); const etter=erLav; settTema('torg'); return {foer,midt,etter,ny:erLav,start:temaBuss.gain.value}; });
  sant('musikken legger seg når du blir stående, og kommer opp igjen i neste bydel', !l.foer&&!l.midt&&l.etter&&!l.ny&&l.start===1);
}

console.log('\n=== FIGURENE ===');
{
  const d=await p.evaluate(()=>{ const ut={mangler:RR.FOLK.filter(f=>!RR.UTSEENDE[f.id]||!(RR.TULL[f.id]||[]).length).map(f=>f.id), kuttet:[], like:[]}; const sett={};
    for (const id of ['spiller',...RR.FOLK.map(f=>f.id)]){ const a=RR.arkFor(id), g=a.getContext('2d'), b=a.width/3, h=a.height/3;
      for (let r=0;r<3;r++) for (let k=0;k<3;k++){ const q=g.getImageData(k*b,r*h,b,1).data; if (q.some((v,i)=>i%4===3&&v)) ut.kuttet.push(id+r+k); }
      const n=a.toDataURL(); if (sett[n]) ut.like.push(id); sett[n]=1; }
    return ut; });
  sant('alle figurene har eget utseende og egne åpninger'+(d.mangler.length?': '+d.mangler:''), d.mangler.length===0);
  sant('ingen figur er kuttet i toppen av ruta'+(d.kuttet.length?': '+d.kuttet:''), d.kuttet.length===0);
  sant('ingen to figurer er like', d.like.length===0);
}

console.log('\n=== TRAFIKKEN ===');
// Bilene er pynt: de skal holde seg i gata, stoppe for spilleren og aldri låse seg.
{
  const d=await p.evaluate(()=>{ RR.lukkAlt(); RR.flyttTil(400,300); let ute=0; const vei=new Map(RR.biler.map(b=>[b,0]));
    for (let i=0;i<20*240;i++){ const f=RR.biler.map(b=>[b.x,b.y]); RR.oppdaterTrafikk(.05);
      RR.biler.forEach((b,j)=>{ vei.set(b,vei.get(b)+Math.hypot(b.x-f[j][0],b.y-f[j][1]));
        if (!RR.GATER.some(g=>b.x>g.x&&b.x<g.x+g.w&&b.y>g.y&&b.y<g.y+g.h)) ute++; }); }
    const b=RR.biler.find(x=>x.d===0||x.d===2)||RR.biler[0], dx=[1,0,-1,0][b.d], dy=[0,1,0,-1][b.d];
    RR.flyttTil(b.x+dx*70,b.y+dy*70); const x0=b.x,y0=b.y; for (let i=0;i<60;i++) RR.oppdaterTrafikk(.05);
    return {ute, kortest:Math.min(...vei.values()), kjørte:Math.hypot(b.x-x0,b.y-y0), sperrer:RR.PROPS.filter(p=>p.navn&&p.t!=='kum'&&RR.GATER.some(g=>{ const f=RR.FORTAU; return p.x>g.x+f&&p.x<g.x+g.w-f&&p.y>g.y+f&&p.y<g.y+g.h-f; })).map(p=>p.navn),
      hus:RR.BYGG.filter(h=>RR.GATER.some(g=>h.x<g.x+g.w&&h.x+h.w>g.x&&h.y<g.y+g.h&&h.y+h.h>g.y)).map(h=>h.navn)}; });
  sant('bilene holder seg i gatene gjennom fire minutter', d.ute===0);
  sant('ingen bil står fast (korteste kjøretur '+Math.round(d.kortest)+' px)', d.kortest>4000);
  sant('en bil stopper før den når deg (rullet '+Math.round(d.kjørte)+' px)', d.kjørte<62);
  sant('ingen hus eller ting står i kjørebanen'+(d.sperrer.concat(d.hus).length?': '+d.sperrer.concat(d.hus):''), d.sperrer.length+d.hus.length===0);
}

console.log('\n=== REDUSERT BEVEGELSE ===');
{
  const q=await p.context().browser().newPage({reducedMotion:'reduce'}); await q.goto(p.url().split('?')[0]); await q.click('#startknapp'); await q.waitForTimeout(700);
  const les=()=>q.evaluate(()=>[...RR.gjengere,...RR.biler].map(x=>[x.x,x.y])); const a=await les(); await q.waitForTimeout(500); const b=await les();
  sant('fotgjengere og biler er på plass, men står stille', a.every(x=>x[0]>100&&x[1]>100) && JSON.stringify(a)===JSON.stringify(b));
  await q.close();
}

console.log('\n=== HUSENE ===');
{
  const h=await p.evaluate(()=>{
    const ut=[];
    for (const b of RR.BYGG){ const a=RR.husFor(b), px=l=>l?l.c.getContext('2d').getImageData(0,0,l.c.width,l.c.height).data:[];
      const d=px(a.hus), farger=new Set(); let fylt=0;
      for (let i=0;i<d.length;i+=4) if (d[i+3]){ fylt++; farger.add(d[i]<<16|d[i+1]<<8|d[i+2]); }
      let hash=0; for (let i=0;i<d.length;i++) hash=(hash*31+d[i])|0;
      const lys=l=>{ const q=px(l); let n=0; for (let i=3;i<q.length;i+=4) if (q[i]===255) n++; return n; }, s=a.sti, k=RR.dor(b);
      ut.push({id:b.id, tegnet:!!RR.HUSTEGN[b.id], fylt:fylt/(b.w*b.h/4), farger:farger.size, hash:hash+':'+a.hus.c.width+'x'+a.hus.c.height,
        aapent:lys(a.aapent), stengt:lys(a.stengt), samme:RR.husFor(b)===a,
        dor:!!s&&k.x>=b.x+s.x&&k.x<=b.x+s.x+s.w&&k.y>=b.y+s.y&&k.y<=b.y+s.y+s.h }); }
    return ut; });
  const feilet=f=>h.filter(x=>!f(x)).map(x=>x.id).join(', ');
  const hver=(n,f)=>sant(n+(feilet(f)?': '+feilet(f):''),!feilet(f));
  sant('alle '+BYGG.length+' hus har eget ark', h.length===BYGG.length); hver('hvert hus har sin egen tegning',x=>x.tegnet);
  hver('ingen ark er tomme: huset fyller minst halve tomta, med minst ti farger',x=>x.fylt>.5&&x.farger>=10);
  sant('ingen to hus er like', new Set(h.map(x=>x.hash)).size===BYGG.length);
  hver('arket bakes bare én gang',x=>x.samme);
  hver('stien fører fram til dørpunktet, også når døra er bak huset',x=>x.dor);
  hver('minst ett vindu lyser om natta, og flere når det er åpent',x=>x.stengt>0&&x.aapent>x.stengt);
}

console.log('\n=== TINGENE I BYEN PYNTER, DE STENGER IKKE ===');
{
  const d=await p.evaluate(()=>{
    RR.lukkAlt(); const ut={};
    // til fots fra START_POS, med samme kollisjon som spilleren og i steg på åtte
    const S=8, N=400, sett=new Uint8Array(N*N), ko=[[Math.round(RR.START_POS.x/S),Math.round(RR.START_POS.y/S)]]; sett[ko[0][1]*N+ko[0][0]]=1;
    for (let i=0;i<ko.length;i++) for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const x=ko[i][0]+dx, y=ko[i][1]+dy;
      if (x<0||y<0||x>=N||y>=N||sett[y*N+x]||RR.blokkert(x*S,y*S)) continue; sett[y*N+x]=1; ko.push([x,y]); }
    const naar=(x,y,r)=>{ for (let a=-r;a<=r;a+=S) for (let b=-r;b<=r;b+=S){ if (Math.hypot(a,b)>r) continue;
      if (sett[Math.round((y+b)/S)*N+Math.round((x+a)/S)]) return true; } return false; };
    ut.dører=RR.BYGG.filter(b=>{ const q=RR.dor(b); return !naar(q.x,q.y,16); }).map(b=>b.navn);
    ut.folk=RR.FOLK.filter(f=>!f.skjul&&!naar(f.x,f.y,40)).map(f=>f.navn);
    ut.kort=RR.KORT.filter(k=>!naar(k.x,k.y,24)).map(k=>k.n);
    ut.navn=RR.PROPS.filter(q=>q.navn&&!naar(q.x,q.y,Math.max(46,q.r+34)-6)).map(q=>q.navn);
    const n=q=>q.t+' '+q.x+','+q.y, alle=RR.PROPS.filter(q=>q.t!=='kum');
    ut.vei=alle.filter(q=>RR.GATER.some(g=>q.x>g.x+RR.FORTAU&&q.x<g.x+g.w-RR.FORTAU&&q.y>g.y+RR.FORTAU&&q.y<g.y+g.h-RR.FORTAU)).map(n);
    // rammen rundt bildet mot det som ligger bak: et kort, en dør, en figur
    const over=(a,x,y,w,h)=>a.x<x+w&&a.x+a.w>x&&a.y<y+h&&a.y+a.h>y;
    ut.dekker=alle.flatMap(q=>{ const b=RR.tingBoks(q); return RR.KORT.filter(k=>q.y>k.y-10&&over(b,k.x-10,k.y-12,20,24)).map(k=>n(q)+' over kort '+k.n); });
    const smaa=alle.filter(q=>!q.navn&&q.t!=='lykt');
    ut.smaa=smaa.flatMap(q=>{ const b=RR.tingBoks(q); return [...RR.BYGG.filter(h=>{ const e=RR.dor(h); return over(b,e.x-14,e.y-14,28,28); }).map(h=>n(q)+' foran '+h.navn),
      ...RR.FOLK.filter(f=>q.y>f.y&&over(b,f.x-12,f.y-50,24,50)).map(f=>n(q)+' foran '+f.navn)]; });
    ut.soner=RR.SONER.filter(s=>smaa.filter(q=>RR.sonenPaa(q.x,q.y)===s).length<8).map(s=>s.navn);
    ut.typer=[...new Set(alle.map(q=>q.t))].filter(t=>t!=='maake'&&!RR.TING[t]);
    ut.antall=smaa.length; return ut; });
  const ingen=(t,l)=>sant(t+(l.length?': '+l.join(' · '):''), l.length===0);
  ingen('alle dører kan nås til fots fra START_POS', d.dører);
  ingen('alle figurer kan nås til fots fra START_POS', d.folk);
  ingen('alle kort kan nås til fots fra START_POS', d.kort);
  ingen('alt som viser «mellomrom», kan nås til fots fra START_POS', d.navn);
  ingen('ingen ting står i kjørebanen, heller ikke pynten', d.vei);
  ingen('ingen ting dekker et kunnskapskort', d.dekker);
  ingen('ingen pynt dekker en dør eller en figur', d.smaa);
  ingen('hver bydel har minst åtte småting ('+d.antall+' i alt)', d.soner);
  ingen('alle typer har et pikselbilde', d.typer);
}
{ // det som viser en tilstand, viser den fortsatt
  const d=await p.evaluate(()=>{ const T=RR.TING, u=c=>c.toDataURL(), rad=c=>{ const g=c.getContext('2d'), q=g.getImageData(0,0,c.width,c.height).data; let n=0; for (let i=3;i<q.length;i+=4) n+=q[i]>0; return n; };
    const gull=(()=>{ const c=T.rentesoyle(), q=c.getContext('2d').getImageData(9,0,1,46).data; let n=0; for (let i=0;i<46;i++) if (q[i*4]>200&&q[i*4+2]<90) n++; return n; })();
    return {tre:[0,6,12,18,24].map(n=>rad(T.tre(n))), okse:u(T.okse(true))!==u(T.okse(false)), bjorn:u(T.bjorn(true))!==u(T.bjorn(false)),
      ticker:new Set([['100',true],['100',false],['101',true]].map(a=>u(T.ticker(...a)))).size, lykt:u(T.lykt(true))!==u(T.lykt(false)), gull}; });
  const andel=await p.evaluate(()=>SATSER.styringsrente/.08);
  sant('rentetreet blir større for hvert steg i formuen', d.tre.every((x,i)=>!i||x>d.tre[i-1]));
  sant('oksen, bjørnen og lyktene har et eget bilde når de lyser', d.okse&&d.bjorn&&d.lykt);
  sant('tickersøyla viser både tallet og retningen', d.ticker===3);
  sant('rentesøyla står på styringsrenta ('+d.gull+' av 40 piksler)', Math.abs(d.gull-andel*40)<=1.5);
}

console.log('\n=== LYDENE ===');
{
  const s=await b.newPage(); await s.goto(process.env.RR_URL||('file://'+__dirname+'/index.html'));
  const d=await s.evaluate(()=>{
    // Teller alt som kobles rett til høyttaleren. Bare hovedbryteren (master) skal gjøre det, ellers virker ikke M.
    const utenom=[], ekte=AudioNode.prototype.connect; let koblet=0;
    AudioNode.prototype.connect=function(til){ koblet++; if (til instanceof AudioDestinationNode) utenom.push(this); return ekte.apply(this,arguments); };
    sfx('klikk'); blipp('vera'); fottrinn(500,1800); settTema('torg'); hymne(); const foer=AC===null&&koblet===0;
    RR.start(); RR.lukkAlt();
    const lyder={}; for (const n of ['maake','kasino','klikk']){ const k=koblet; sfx(n); lyder[n]=koblet>k; }
    for (const [n,g] of [['blipp',()=>blipp('vera')],['trinn',()=>fottrinn(500,1800)]]){ const k=koblet; g(); lyder[n]=koblet>k; }
    const m0=dempet; dempet=false; settVol(); dispatchEvent(new KeyboardEvent('keydown',{key:'m'})); const stum=dempet&&master.gain.value===0;
    if (dempet!==m0) dispatchEvent(new KeyboardEvent('keydown',{key:'m'}));
    return {foer, lyder, stum, bareMaster:utenom.length===1&&utenom[0]===master,
      stemmer:RR.FOLK.filter(f=>!RR.STEMME[f.id]).map(f=>f.id), ulike:new Set(Object.values(RR.STEMME)).size===Object.keys(RR.STEMME).length,
      lav:Object.entries(RR.STEMME).sort((a,b)=>a[1]-b[1]).map(x=>x[0]),
      under:[[500,1800],[600,1200],[1600,1300],[1700,1900],[1300,1300]].map(q=>RR.underlagPaa(...q)).join()}; });
  sant('ingen lyd før START', d.foer);
  sant('måka, kasinoet, replikkene og føttene lager lyd: '+JSON.stringify(d.lyder), Object.values(d.lyder).every(Boolean));
  sant('all lyd går gjennom hovedbryteren, og M skrur den til null', d.bareMaster && d.stum);
  sant('hver figur har sin egen stemme, Bjarne lavest og Vera høyest'+d.stemmer, !d.stemmer.length && d.ulike && d.lav[0]==='bjarne' && d.lav.at(-1)==='vera');
  sant('føttene hører gress, stein og asfalt: '+d.under, d.under==='gress,stein,stein,asfalt,asfalt');
  await s.close();
}

console.log('\n=== HUMOREN ===');
// Tullet skal være kort, helt og uten gjentakelser, og aldri stå i veien for den som bare vil videre.
{
  const d=await p.evaluate(()=>{ const alle=[], rent=x=>{ const e=document.createElement('div'); e.innerHTML=x; return e.textContent.trim(); };
    const ta=(hvor,x)=>alle.push({hvor,t:typeof x==='string'?rent(x):String(x)});
    for (const k in RR.TULL) RR.TULL[k].forEach(x=>ta('TULL.'+k,x));
    for (const k in RR.HUSTULL) RR.HUSTULL[k].forEach(x=>ta('HUSTULL.'+k,x));
    RR.ROP.forEach(x=>ta('ROP',x)); RR.HONK.forEach(x=>ta('HONK',x));
    for (const k in RR.PROPPRAT) RR.PROPPRAT[k].forEach(f=>f().forEach(x=>ta('PROPPRAT.'+k,x)));
    for (const k in RR.ETTER) RR.ETTER[k]().forEach(x=>ta('ETTER.'+k,x));
    const sett={}, dobbel=[]; alle.forEach(x=>{ if (sett[x.t]) dobbel.push(x.hvor+': '+x.t); sett[x.t]=1; });
    return {n:alle.length, dobbel, rare:alle.filter(x=>!x.t||/undefined|NaN|null|\[object/.test(x.t)).map(x=>x.hvor),
      lange:alle.filter(x=>x.t.length>160).map(x=>x.hvor+' '+x.t.length),
      hus:RR.BYGG.filter(b=>(RR.HUSTULL[b.id]||[]).length!==3).map(b=>b.id), ukjent:Object.keys(RR.HUSTULL).filter(k=>!RR.BYGG.some(b=>b.id===k)),
      faa:Object.keys(RR.TULL).filter(k=>RR.TULL[k].length<5), props:Object.keys(RR.PROPPRAT).filter(k=>RR.PROPPRAT[k].length<2)}; });
  sant('alle 25 hus har tre innledninger'+(d.hus.length?': '+d.hus:''), d.hus.length===0 && d.ukjent.length===0);
  sant('alle figurer har fem åpninger, og alle ting har minst to linjer'+d.faa.concat(d.props), d.faa.length+d.props.length===0);
  sant('ingen av de '+d.n+' replikkene er dobbel'+(d.dobbel.length?': '+d.dobbel.join(' | '):''), d.dobbel.length===0);
  sant('ingen replikk er tom eller har undefined/NaN'+(d.rare.length?': '+d.rare:''), d.rare.length===0);
  sant('ingen replikk er over 160 tegn'+(d.lange.length?': '+d.lange.join(' | '):''), d.lange.length===0);

  // Huset: én linje, ny for hver gang, aldri i et oppdrag, og ingen dialog å trykke bort.
  const h=await p.evaluate(()=>{ const les=()=>[...document.querySelectorAll('#spillinner .hustull')].map(e=>e.textContent), feil=[];
    for (const b of RR.BYGG){ const s=[]; for (let i=0;i<4;i++){ RR.lukkAlt(); RR.gaaTil(b.id); RR.handle(); const l=les();
        if (l.length!==1||RR.tilstand.dAapen||RR.tilstand.mAapen!=='hus-'+b.id) feil.push(b.id); s.push(l[0]); }
      if (new Set(s).size!==3||s[0]!==s[3]) feil.push(b.id+' går ikke på omgang'); }
    const opp=RR.OPPDRAG.filter(o=>{ RR.lukkAlt(); RR.aapneMinispill(o.id,RR.MINI[o.id]); return les().length; }).map(o=>o.id);
    RR.lukkAlt(); return {feil,opp}; });
  sant('hvert hus viser én innledning, på omgang, uten ekstra trykk'+(h.feil.length?': '+h.feil:''), h.feil.length===0);
  sant('ingen oppdrag har innledning'+(h.opp.length?': '+h.opp:''), h.opp.length===0);

  // Figurene: tull første gang, så annenhver gang, aldri mer enn én linje, og tellingen overlever en omlasting.
  // Egen side, for resten av fila bygger på tilstanden i denne.
  const c=await p.context().browser().newContext(), q=await c.newPage(); await q.goto(p.url().split('?')[0]);
  const snakk=()=>q.evaluate(()=>{ const ut={};
    for (const f of RR.FOLK){ if (f.skjul) continue; RR.lukkAlt(); RR.tilFigur(f.id); RR.handle(); const l=[];
      for (let i=0;i<9&&RR.dialogTekst()&&!RR.dialogValg().length;i++){ l.push(RR.dialogTekst()); RR.handle(); }
      const t=l.map(x=>RR.aarLinjer(f.id).concat(RR.TULL[f.id]).some(y=>{ const e=document.createElement('div'); e.innerHTML=y; return e.textContent===x; }));
      ut[f.id]={n:t.filter(Boolean).length, forst:t[0], linje:l[0], fag:l.length-t.filter(Boolean).length}; }
    RR.lukkAlt(); return ut; });
  await q.click('#startknapp'); await q.waitForTimeout(700);
  const a=await snakk(), b2=await snakk(); await q.reload(); await q.click('#startknapp'); await q.waitForTimeout(700); const e=await snakk();
  const alle=(x,f)=>Object.values(x).every(f);
  sant('første gang: én absurd åpning, og så det faglige', Object.keys(a).length>=15 && alle(a,x=>x.n===1&&x.forst&&x.fag>0));
  sant('andre gang: rett på sak', alle(b2,x=>x.n===0&&x.fag>0));
  sant('tredje gang: en ny åpning, også etter omlasting', alle(e,x=>x.n===1&&x.forst) && Object.keys(a).every(k=>a[k].linje!==e[k].linje));
  await q.evaluate(()=>{ RR.settStat({gang:'tull'}); RR.tilFigur('gro'); RR.handle(); });
  sant('en ødelagt teller velter ikke samtalen', (await q.evaluate(()=>RR.dialogTekst())).length>15);
  await c.close();
}

console.log('\n=== DET PRØVESPILLEREN FANT ===');
{
  const q=await p.context().browser().newPage({viewport:{width:1280,height:720}}), feil=[]; q.on('pageerror',e=>feil.push(e.message));
  await q.goto(p.url().split('?')[0]); await q.evaluate(()=>{ RR.nullstill(); }); await q.click('#startknapp'); await q.waitForTimeout(300);
  await q.evaluate(()=>{ RR.liv(false); RR.lukkAlt(); });
  const friskt=async()=>{ await q.evaluate(()=>RR.nullstill()); await q.reload(); await q.click('#startknapp'); await q.waitForTimeout(200); await q.evaluate(()=>{ RR.liv(false); RR.lukkAlt(); }); };   // nullstill() tar bare lagringen
  const sjekk=(n,a,b)=>sant(n+(a===b?'':' (ga '+a+')'),a===b);
  const paa=await q.evaluate(()=>RR.FOLK.map(f=>[f.id,Math.min(...RR.BYGG.map(b=>{ const d=RR.dor(b); return Math.hypot(d.x-f.x0,d.y-f.y0); }))]).filter(x=>x[1]<52));
  sjekk('ingen figur står i en dør', paa.length, 0); if (paa.length) console.log(paa);
  sjekk('alle figurene står ute i byen', await q.evaluate(()=>RR.FOLK.filter(f=>f.skjul||RR.blokkert(f.x0,f.y0)).length), 0);
  // Pila skal vise vei: følger du den blindt, kommer du fram, fra hvor som helst i byen.
  const vei=await q.evaluate(()=>{ const ut=[]; const maal=['A','C','E','G','I','K','L','M','N','O'];
    maal.forEach((id,n)=>{ [[190,190],[3090,2190],[1650,1420],[190,2190],[3090,190]].forEach(([x,y])=>{
      RR.sett({harJobb:true}); for (const o of RR.OPPDRAG){ if (o.id===id) break; RR.loesOppdrag(o.id); } RR.sett({harJobb:true}); RR.lukkAlt();
      if (RR.blokkert(x,y)) return; let X=x,Y=y,fram=false;
      for (let i=0;i<1500;i++){ RR.flyttTil(X,Y); RR.oppdaterVei(); const v=RR.veiviser(); if (!v||v.avstand<48){ fram=true; break; }
        const nx=X+Math.cos(v.vinkel)*7, ny=Y+Math.sin(v.vinkel)*7; if (!RR.blokkert(nx,Y)) X=nx; if (!RR.blokkert(X,ny)) Y=ny; }
      if (!fram) ut.push([id,x,y,Math.round(X),Math.round(Y)]); }); }); return ut; });
  sjekk('følger du pila, kommer du fram til døra', vei.length, 0); if (vei.length) console.log(JSON.stringify(vei));
  await friskt(); await q.evaluate(()=>{ RR.aapneMinispill('hus-jobb',RR.HUS.jobb); });
  sjekk('døra til jobbsenteret holder det stripa lover: oppdrag A', await q.evaluate(()=>[...document.querySelectorAll('#spillinner button')].filter(b=>/oppdrag A/.test(b.textContent)).length), 1);
  await friskt(); const skjult=[]; for (const id of await q.evaluate(()=>RR.OPPDRAG.map(o=>o.id))){ const y=await q.evaluate(id=>{ for (const o of RR.OPPDRAG){ if (o.id===id) break; RR.loesOppdrag(o.id); } RR.sett({harJobb:true}); RR.lukkAlt();
      const b=RR.OPPDRAG.find(o=>o.id===id).bygg; RR.aapneMinispill('hus-'+b,RR.HUS[b]); const k=[...document.querySelectorAll('#spillinner button')].find(x=>x.textContent.includes('(oppdrag '+id+')')); return k?k.getBoundingClientRect().bottom:-1; },id); if (y>720||y<0) skjult.push(id+':'+y); }
  sjekk('oppdragsknappen synes uten å bla på 1280 × 720', skjult.length, 0); if (skjult.length) console.log(skjult.join(' '));
  await friskt(); const kv=await q.evaluate(()=>{ RR.sett({harJobb:true,kontanter:60000}); RR.settStat({ko:['B']}); RR.lukkAlt(); RR.visKvartal(); const m1=RR.tilstand.mnd; RR.lukkAlt(); RR.visKvartal(); const m2=RR.tilstand.mnd, valg=document.querySelectorAll('[data-liv]').length; document.querySelector('[data-liv=a]').click(); RR.lukkAlt(); RR.visKvartal(); return {m1,m2,valg,aapen:!!document.querySelector('[data-liv]:not([disabled])')}; });
  sjekk('lukker du valget med Esc, kommer det igjen', kv.valg, 2); sjekk('… uten at månedene kjøres på nytt', kv.m2, kv.m1); sjekk('… og bare til du har svart', kv.aapen, false);
  await friskt(); await q.evaluate(()=>{ RR.tilFigur('solveig'); });
  for (let i=0;i<30;i++){ await q.keyboard.press('Space'); await q.waitForTimeout(90); }
  sjekk('hamrer du på mellomrom, sier du ikke ja uten å ha lest', await q.evaluate(()=>RR.tilstand.mAapen||RR.dialogValg().length), 2);
  await q.waitForTimeout(600); await q.keyboard.press('Space'); await q.waitForTimeout(150);
  sjekk('… og ett rolig trykk starter oppdraget', await q.evaluate(()=>RR.tilstand.mAapen), 'A');
  await q.setViewportSize({width:360,height:740});
  const bred=await q.evaluate(()=>{ const ut=[]; for (const b of RR.BYGG){ RR.lukkAlt(); if (!RR.HUS[b.id]) continue; RR.aapneMinispill('hus-'+b.id,RR.HUS[b.id]); document.querySelectorAll('#spillinner table.tab').forEach(t=>{ if (t.getBoundingClientRect().right>t.parentElement.getBoundingClientRect().right+1) ut.push(b.id+' '+t.rows[0].innerText.replace(/\s+/g,' ')); }); } return ut; });
  sjekk('ingen tabell i husene stikker ut av rammen på 360 px', bred.length, 0); if (bred.length) console.log(bred);
  sjekk('ingen JavaScript-feil', feil.length, 0); if (feil.length) console.log(feil); await q.close();
}

console.log('\n=== ÅRSTID, HØYTID OG KJØP ===');
{
  const r=await p.evaluate(()=>{
    const d=(a,m,n)=>RR.hoytidFor(new Date(a,m-1,n)), pd=a=>{ const x=RR.paaske(a); return (x.getMonth()+1)+'-'+x.getDate(); };
    const foer=RR.tilstand;
    const ut={paaske:[2024,2025,2026,2027,2028,2038].map(pd).join(' '), dager:[d(2026,12,24),d(2026,12,31),d(2027,1,1),d(2026,12,27),d(2027,3,28),d(2027,5,17),d(2026,10,31),d(2027,2,3)].join(' ')};
    RR.VARER.prove={id:'prove',gruppe:'prove',n:'Prøve',kr:500,d:''};
    RR.sett({kontanter:499}); ut.blakk=RR.kjop('prove'); ut.urort=RR.tilstand.kontanter;
    RR.sett({kontanter:800}); ut.kjopt=RR.kjop('prove'); ut.igjen=RR.tilstand.kontanter; ut.toGanger=RR.kjop('prove'); ut.gjeld=RR.tilstand.gjeld-foer.gjeld;
    ut.alt=Math.abs(RR.altVerdi(1000)-1000*Math.pow(1+RR.SATSER.realAksjer-RR.SATSER.gebyrIndeks,30))<1e-6;
    delete RR.VARER.prove; RR.sett({kontanter:foer.kontanter}); return ut; });
  sant('påsken faller på riktig dag (2024–2028 og 2038)', r.paaske==='3-31 4-20 4-5 3-28 4-16 4-25');
  sant('høytidene følger kalenderen ('+r.dager+')', r.dager==='julaften nyttaar nyttaar jul paaske mai17 halloween ');
  sant('du får ikke kjøpt det du ikke har råd til', r.blakk===false && r.urort===499);
  sant('et kjøp trekker prisen én gang, og gir aldri gjeld', r.kjopt===true && r.igjen===300 && r.toGanger===false && r.gjeld===0);
  sant('«kunne blitt til» regnes med satsene', r.alt);
}

console.log('\n=== ÅRSTIDENE OG HØYTIDENE SYNES ===');
{
  const TID=['vinter','vaar','sommer','host'], HOY=['jul','julaften','nyttaar','paaske','mai17','sankthans','halloween','valentin','aprilsnarr'];
  const r=await p.evaluate(([TID,HOY])=>{ RR.lukkAlt(); RR.settDogn(.45); const ut={bakke:{},ting:{},mangler:[],dekker:[],vei:[],feil:[],gull:[]};
    const over=(a,x,y,w,h)=>a.x<x+w&&a.x+a.w>x&&a.y<y+h&&a.y+a.h>y, n=(h,q)=>h+' '+q.t+' '+q.x+','+q.y;
    const lum=(r,g,b)=>{ const f=v=>{ v/=255; return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4); }; return .2126*f(r)+.7152*f(g)+.0722*f(b); };
    RR.settHoytid(null);
    for (const t of TID){ RR.settArstid(t); RR.maalTegning(1); const g=RR.bakke().getContext('2d');
      const snitt=(x,y,w,h)=>{ const d=g.getImageData(x/2,y/2,w/2,h/2).data, s=[0,0,0]; for (let i=0;i<d.length;i+=4) for (let k=0;k<3;k++) s[k]+=d[i+k]; return s.map(v=>Math.round(v/(d.length/4))); };
      ut.bakke[t]=[snitt(900,1620,330,60),snitt(230,820,1000,70),snitt(300,VH-90,2600,80)];
      ut.ting[t]=['tre','bytre','busk','gran','hekk'].map(k=>RR.TING[k](1).toDataURL());
      // kortet er en mørk ramme med gull i: rammen må skille seg fra bakken
      const L=lum(...ut.bakke[t][0]), K=lum(21,24,31); ut.gull.push((Math.max(L,K)+.05)/(Math.min(L,K)+.05)); }
    for (const h of HOY) for (const t of TID){ RR.settArstid(t); RR.settHoytid(h); const l=RR.aarPynt();
      if (l.length<8) ut.mangler.push(h+' '+t); if (new Set(l.map(q=>q.t)).size<3) ut.mangler.push('for likt '+h);
      l.forEach(q=>{ let b; try { b=RR.tingBoks(q); } catch(e){ ut.feil.push(n(h,q)+' '+e.message); return; }
        if (RR.GATER.some(g=>q.x>g.x+RR.FORTAU&&q.x<g.x+g.w-RR.FORTAU&&q.y>g.y+RR.FORTAU&&q.y<g.y+g.h-RR.FORTAU)) ut.vei.push(n(h,q));
        RR.KORT.filter(k=>q.y>k.y-10&&over(b,k.x-10,k.y-12,20,24)).forEach(k=>ut.dekker.push(n(h,q)+' over kort '+k.n));
        RR.BYGG.filter(x=>{ const e=RR.dor(x); return over(b,e.x-14,e.y-14,28,28); }).forEach(x=>ut.dekker.push(n(h,q)+' foran '+x.navn));
        RR.FOLK.filter(f=>q.y>f.y0&&over(b,f.x0-12,f.y0-50,24,50)).forEach(f=>ut.dekker.push(n(h,q)+' foran '+f.navn)); }); }
    ut.iProps=RR.PROPS.some(q=>q.pynt);
    // snøen på taket følger husbildet, også hus ingen har tegnet ennå
    RR.settHoytid(null); ut.tak=RR.BYGG.filter(b=>{ const a=RR.aarHus(RR.husFor(b)).sno, d=a.c.getContext('2d').getImageData(0,0,a.c.width,a.c.height).data; let k=0; for (let i=3;i<d.length;i+=4) k+=d[i]>0; return k<a.c.width; }).map(b=>b.id);
    RR.settArstid('sommer'); const u=[]; for (const t of ['vinter','sommer']){ RR.settArstid(t); RR.settDogn(.27); u.push(RR.dogn().natt); } ut.morgen=u;
    RR.settDogn(.02); ut.natt=RR.dogn().natt; RR.settDogn(.5); ut.middag=RR.dogn().natt; return ut; },[TID,HOY]);
  const par=[]; TID.forEach((a,i)=>TID.slice(i+1).forEach(b=>[0,1,2].forEach(k=>{ const x=r.bakke[a][k], y=r.bakke[b][k], d=Math.hypot(...x.map((v,j)=>v-y[j])); if (d<22) par.push(a+'/'+b+' '+['Startgata','Boligfeltet','sjøen'][k]+' '+d.toFixed(0)); })));
  sant('bakken og sjøen ser ulike ut i alle fire årstidene'+(par.length?': '+par:''), par.length===0);
  sant('trær, busker og hekker har ett bilde per årstid', [0,1,2,3,4].every(k=>new Set(TID.map(t=>r.ting[t][k])).size>=(k===3?2:4)));
  sant('rammen rundt kortene skiller seg fra bakken, også i snø ('+r.gull.map(x=>x.toFixed(1)).join(' ')+')', r.gull.every(x=>x>=3));
  sant('hver høytid har sin egen pynt'+r.mangler, r.mangler.length===0); sant('all pynten lar seg tegne'+r.feil, r.feil.length===0);
  sant('ingen pynt står i kjørebanen'+(r.vei.length?': '+r.vei:''), r.vei.length===0);
  sant('ingen pynt dekker et kort, en dør eller en figur'+(r.dekker.length?': '+[...new Set(r.dekker)].join(' · '):''), r.dekker.length===0);
  sant('pynten ligger ikke i PROPS, så den sperrer aldri', r.iProps===false);
  sant('alle hus får snø på taket'+r.tak, r.tak.length===0);
  sant('vintermorgenen er mørkere enn sommermorgenen, og settDogn virker', r.morgen[0]>r.morgen[1]+.05 && r.natt>.4 && r.middag===0);

  // bakken bakes når årstiden skifter, og bare da
  const bak=await p.evaluate(()=>{ RR.settHoytid(null); RR.settArstid(null); const f=RR.tilstand.mnd; RR.settMnd(6); RR.maalTegning(1); const a=RR.bakke(); RR.maalTegning(5); const b=RR.bakke(); RR.settMnd(7); RR.maalTegning(1); const c=RR.bakke(); RR.settMnd(9); RR.maalTegning(1); const d=RR.bakke(); RR.settMnd(f); return [a===b,b===c,c!==d]; });
  sant('bakken bakes på nytt når årstiden skifter, ikke hver ramme', bak.every(Boolean));

  // replikkene: korte, hele, ingen dobbel, og de kommer foran de vanlige
  const l=await p.evaluate(([TID,HOY])=>{ const alle=[], ut={feil:[]}; for (const k of [...TID,...HOY]){ const x=RR.AARTULL[k]||[]; if (x.length!==RR.FOLK.length) ut.feil.push(k+' har '+x.length); alle.push(...x); }
    if (RR.FOLK.some(f=>!RR.AARFOLK.includes(f.id))) ut.feil.push('figur uten plass'); const vanlige=new Set(Object.values(RR.TULL).flat());
    ut.n=alle.length; ut.dobbel=alle.length-new Set(alle).size+alle.filter(x=>vanlige.has(x)).length; ut.lange=alle.filter(x=>typeof x!=='string'||x.length>160||x.length<12);
    RR.settArstid('sommer'); RR.settHoytid('paaske'); RR.settStat({gang:{},aar:'ødelagt'}); const les=()=>{ RR.lukkAlt(); RR.tilFigur('kjell'); RR.handle(); const t=RR.dialogTekst(); RR.lukkAlt(); return t; };
    const i=RR.AARFOLK.indexOf('kjell'), s=[les(),les(),les(),les(),les()]; ut.rekke=s[0]===RR.AARTULL.paaske[i]&&s[2]===RR.AARTULL.sommer[i]&&RR.TULL.kjell.includes(s[4]); RR.settHoytid(null); return ut; },[TID,HOY]);
  sant('alle figurene har en linje til hver årstid og høytid'+l.feil, l.feil.length===0);
  sant('ingen av de '+l.n+' linjene er dobbel eller over 160 tegn'+l.lange, l.dobbel===0 && l.lange.length===0);
  sant('høytiden først, så årstiden, så de vanlige, også med ødelagt lagring', l.rekke);

  // redusert bevegelse: ingenting faller, og fyrverkeriet står stille. Ett helt døgn mellom bildene, så sola står likt
  const q=await (await p.context().browser().newContext({reducedMotion:'reduce'})).newPage(); await q.goto(p.url().split('?')[0]); await q.click('#startknapp'); await q.waitForTimeout(600);
  const still=await q.evaluate(()=>{ RR.lukkAlt(); const ut=[]; for (const [t,h,x,y] of [['vinter','nyttaar',1620,1330],['host','halloween',1650,1990],['vaar','mai17',1620,1330],['sommer','sankthans',800,2200]]){ RR.settArstid(t); RR.settHoytid(h); RR.flyttTil(x,y);
      const bilde=s=>{ RR.fastSpilltid(s); RR.maalTegning(1); return document.getElementById('cv').toDataURL(); }; const a=bilde(690), b=bilde(690+960); if (a!==b) ut.push(t+' '+h); } return ut; });
  sant('med redusert bevegelse rører verken været, pynten eller fyrverkeriet seg'+still, still.length===0); await q.context().close();

  // tegnetiden i de tyngste kombinasjonene
  const tid=await p.evaluate(()=>{ let v=0, hvor=''; for (const [t,h] of [['vinter','julaften'],['host','halloween'],['vaar','mai17'],['vinter','nyttaar'],['sommer','sankthans']]) for (const d of [.42,.03]) for (const [x,y] of [[1625,1250],[735,1890]]){
      RR.settArstid(t); RR.settHoytid(h); RR.settDogn(d); RR.flyttTil(x,y); RR.maalTegning(3); let m=1e9; for (let i=0;i<40;i++) m=Math.min(m,RR.maalTegning(2));   // beste av førti: andre jobber på maskinen skal ikke telle
       if (m>v){ v=m; hvor=t+' '+h+' '+d; } } RR.settArstid(null); RR.settHoytid(undefined); RR.settDogn(.42); return {v,hvor}; });
  sant('årstid og høytid holder seg under 4 ms per ramme ('+tid.v.toFixed(2)+' ms, '+tid.hvor+')', tid.v<4);
}

console.log('\n=== FISKE, SMÅOPPDRAG OG SAMLEBOK ===');
{
  const c=await p.context().browser().newContext({viewport:{width:1280,height:720}}), q=await c.newPage(), jsfeil=[]; q.on('pageerror',e=>jsfeil.push(e.message));
  const inn=async()=>{ await q.click('#startknapp'); await q.waitForTimeout(650); await q.evaluate(()=>{ RR.liv(false); RR.lukkAlt(); }); };
  const trykk=async()=>{ await q.keyboard.press('Space'); await q.waitForTimeout(60); };
  await q.goto(p.url().split('?')[0]); await inn();

  // Fangstene: hva som biter, følger av sted, klokke og årstid, og alt kan tas.
  const f=await q.evaluate(()=>{ const ut={hull:[],naadd:new Set(),ulik:new Set()};
    for (const pl in RR.EV_PLASSER) for (const t of ['vinter','vaar','sommer','host']) for (const d of [.02,.45,.9]){ RR.settArstid(t); RR.settDogn(d); const b=RR.evBiter(pl), igjen=RR.evBiter(pl);
      if (!b.vanlig||!b.stor||b.vanlig!==igjen.vanlig||b.stor!==igjen.stor||b.vanlig===b.stor) ut.hull.push(pl+t+d); else { ut.naadd.add(b.vanlig.id); ut.naadd.add(b.stor.id); } }
    RR.settArstid(null); const S=RR.EV_FANGST; S.forEach(x=>ut.ulik.add(RR.evBilde(x.id).toDataURL()));
    const lonn=RR.F.lonnsskatt(38000*12).netto/RR.EV_AARSVERK;
    return {hull:ut.hull, naadd:ut.naadd.size, n:S.length, ulik:ut.ulik.size, best:Math.max(...S.map(x=>x.kr))*60/RR.EV_KAST_MIN, lonn, billigst:Math.min(...S.filter(x=>!/dag|natt/.test(x.naar[0])).map(x=>x.kr)), dyrest:Math.max(...S.filter(x=>/dag|natt/.test(x.naar[0])).map(x=>x.kr)),
      soner:[0,.3,.5,.62,1].map(RR.evTreff).join(), hopp:[...Array(17)].map((_,i)=>RR.evTreff(RR.evSvomPos(i*.95+.1,true))).filter(x=>x!=='bom').length,
      lange:S.filter(x=>x.d.length>160).length+RR.EV_SMAA.flatMap(s=>s.tilbud.concat(s.steg.flatMap(x=>x.sier||[]))).filter(x=>x.length>160).length}; });
  sant('noe biter overalt, hele døgnet og hele året, og svaret er fast'+f.hull, f.hull.length===0);
  sant('alle '+f.n+' fangstene kan tas, og har hver sin tegning', f.naadd===f.n && f.ulik===f.n && f.n>=12);
  sant('selv den beste fisken gir dårligere timelønn enn startlønna ('+Math.round(f.best)+' mot '+Math.round(f.lonn)+' kr)', f.best<f.lonn);
  sant('det vanskelige treffet gir alltid mer enn det lette', f.billigst>f.dyrest);
  sant('treffet avhenger bare av hvor skyggen er', f.soner==='bom,bom,stor,vanlig,bom' && f.hopp===6);
  sant('ingen replikk i eventyrene er over 160 tegn', f.lange===0);

  // Fire kast: midt på, utenfor, i feltet, og ett i rolig fart.
  await q.evaluate(()=>{ RR.settArstid('vaar'); RR.settDogn(.45); RR.flyttTil(1000,2250); }); await q.waitForTimeout(150);
  await trykk(); sant('mellomrom på fiskeplassen åpner fisket', await q.evaluate(()=>RR.tilstand.mAapen)==='fiske');
  // Kastet er en ekte tast. Trekket sendes fra samme ramme som skyggen ble tegnet i, ellers måler testen hvor travel maskinen er.
  const kast=async maal=>{ await q.waitForTimeout(260); await q.keyboard.press('Space'); await q.waitForTimeout(430);
    await q.evaluate(m=>new Promise(ok=>{ const n=()=>{ const p=RR.evFiske.pos; if (m==='stor'?Math.abs(p-.5)<.03:m==='vanlig'?Math.abs(Math.abs(p-.5)-.1)<.03:p<.2||p>.8){ document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true})); ok(); } else requestAnimationFrame(n); }; n(); }),maal);
    return q.evaluate(()=>document.querySelector('.evsvar').textContent); };
  sant('midt under kroken gir storfangsten', /Torsk i slips/.test(await kast('stor')));
  sant('utenfor gir ingenting', /^Bom/.test(await kast('bom')));
  sant('i ytterkanten av feltet gir den vanlige fangsten', /Regningsål/.test(await kast('vanlig')));
  await q.click('#evrolig'); sant('rolig fart virker med samme tast', /Torsk i slips/.test(await kast('stor')));
  const s=await q.evaluate(()=>{ const foer=RR.tilstand, sum=[...RR.evS().botte].reduce((a,id)=>a+RR.EV_FANGST.find(x=>x.id===id).kr,0);
    [...document.querySelectorAll('#spillinner button')].find(b=>/^Selg alt/.test(b.textContent)).click(); const t=RR.evTur(), e=RR.evS();
    return {sum, fikk:RR.tilstand.kontanter-foer.kontanter, kast:e.kast, solgt:e.solgt, botte:e.botte.length, per:t.perTime, tekst:document.getElementById('evlonn').textContent, trivsel:foer.trivsel}; });
  sant('salget gir akkurat det bøtta var verdt', s.sum===65+18+65 && s.fikk===s.sum && s.solgt===s.sum && s.botte===0);
  sant('bommen teller i timelønna, og teksten sier alternativkostnad', s.kast===4 && Math.abs(s.per-s.sum/2)<1e-9 && s.tekst.includes(Math.round(s.per)+' kr i timen') && /alternativkostnad/.test(s.tekst) && /Anslag/.test(s.tekst));
  sant('en ny art gir trivsel én gang', s.trivsel===52);

  // Småoppdragene. Et hovedoppdrag går alltid først.
  const forst=await q.evaluate(()=>{ RR.lukkAlt(); RR.tilFigur('halvard'); RR.loesOppdrag('A'); RR.lukkAlt(); RR.evS().sma.ert=3; RR.handle(); for (let i=0;i<9&&!RR.dialogValg().length;i++) RR.handle(); const v=RR.dialogValg(); RR.lukkAlt(); delete RR.evS().sma.ert; return v; });
  sant('en figur med hovedoppdrag gir det først, og småoppdraget ligger nederst', /oppdraget \(B/.test(forst[0]) && /småoppdraget/.test(forst.at(-1)) && forst.length===3);
  await q.evaluate(()=>{ RR.sett({harJobb:true}); RR.loesAlle(); RR.lukkAlt(); RR.evS().tatt={}; });
  const les=async()=>{ for (let i=0;i<12&&await q.evaluate(()=>RR.tilstand.dAapen&&!RR.dialogValg().length);i++) await trykk(); };
  const velg=async re=>{ await q.evaluate(r=>[...document.querySelectorAll('#dialog .valg button')].find(b=>new RegExp(r).test(b.textContent)).click(),re); await q.waitForTimeout(40); };
  const PIL=await q.evaluate(()=>{ const v=RR.veiviser(); return v&&v.id; });
  for (const o of await q.evaluate(()=>RR.EV_SMAA.map(x=>({id:x.id,n:x.n,fra:x.fra,steg:x.steg.length,kr:x.kr,pynt:!!x.pynt})))){
    const foer=await q.evaluate(()=>RR.tilstand.kontanter-0);
    await q.evaluate(id=>{ RR.tilFigur(id); },o.fra); await q.waitForTimeout(90); await trykk(); await les(); await velg('^Småoppdrag'); await les(); await velg('Jeg ordner det'); await les();
    let vakt=0, naadd=true, merket=true;
    while (await q.evaluate(id=>RR.evS().sma[id]!=='ferdig',o.id) && vakt++<9){
      const m=await q.evaluate(id=>{ const s=RR.evStegNaa(RR.EV_SMAA.find(x=>x.id===id)); if (s.fangst) return {fisk:1}; const n=RR.evMaalene().length;
        const pr=s.samle?RR.PROPS.find(x=>x.evTing===id):s.prop?RR.PROPS.find(x=>x.t===s.prop&&(s.x===undefined||x.x===s.x)):null;
        const [x,y]=pr?[pr.x,pr.y]:s.bygg?Object.values(RR.dor(RR.BYGG.find(b=>b.id===s.bygg))):(f=>[f.x0,f.y0])(RR.FOLK.find(b=>b.id===s.folk));
        for (const r of [0,18,30,42]) for (let a=0;a<16;a++){ const X=x+Math.cos(a/8*Math.PI)*r, Y=y+Math.sin(a/8*Math.PI)*r; if (RR.blokkert(X,Y)) continue; RR.flyttTil(X,Y); const t=RR.naermeste();
          if (t&&(pr?t.pr===pr:s.bygg?t.b&&t.b.id===s.bygg:t.p&&t.p.id===s.folk)) return {ok:1,n}; } return {ok:0,n}; },o.id);
      if (m.fisk){ await q.evaluate(()=>{ RR.flyttTil(2600,2250); }); await q.waitForTimeout(120); await trykk(); await kast('stor'); await q.keyboard.press('Escape'); continue; }
      if (!m.ok) naadd=false; if (!m.n) merket=false;
      await q.waitForTimeout(60); await trykk(); await les();
      if (await q.evaluate(()=>RR.dialogValg().length)){ await velg('^Skriv koden'); await les(); if (await q.evaluate(()=>RR.evS().sma.lapp)!==0) naadd=false; await trykk(); await les(); await velg('^Legg lappen'); await les(); }
    }
    const e=await q.evaluate(([id,foer])=>({ferdig:RR.evS().sma[id]==='ferdig',kr:RR.tilstand.kontanter-foer,pynt:RR.PROPS.some(x=>x.evPynt===id),ting:RR.PROPS.some(x=>x.evTing)}),[o.id,foer]);
    const lonn=await q.evaluate(()=>RR.stat.mnd);
    sant('småoppdraget «'+o.n+'» kan spilles fra start til slutt', e.ferdig && naadd && merket && !e.ting);
    sant('  … og gir det det lover ('+e.kr+' kr)', (e.kr===o.kr || lonn>0) && e.pynt===o.pynt);
  }
  sant('pila er den samme som før småoppdragene', PIL===await q.evaluate(()=>{ const v=RR.veiviser(); return v&&v.id; }));

  // Pynt og ting: ikke oppå kort, ikke i veien, og alle kan nås.
  const t=await q.evaluate(()=>{ const ut=[], over=(a,x,y,w,h)=>a.x<x+w&&a.x+a.w>x&&a.y<y+h&&a.y+a.h>y, S=RR.evS(), gml={...S.sma};
    const sjekk=()=>RR.PROPS.filter(x=>x.evTing||x.evPynt||x.evPlass).forEach(x=>{ const b=RR.tingBoks(x), n=x.t+' '+x.x;
      if (RR.KORT.some(k=>x.y>k.y-10&&over(b,k.x-10,k.y-12,20,24))) ut.push(n+' over et kort'); if (RR.BYGG.some(h=>{ const e=RR.dor(h); return over(b,e.x-14,e.y-14,28,28); })) ut.push(n+' foran en dør');
      if (RR.FOLK.some(f=>x.y>f.y0&&over(b,f.x0-12,f.y0-50,24,50))) ut.push(n+' foran en figur'); if (!RR.GAAFORBI.has(x.t)) ut.push(n+' stenger');
      if (x.evTing&&RR.PROPS.some(o=>o!==x&&o.y>x.y&&(a=>over(a,b.x+4,b.y+4,b.w-8,b.h-8))(RR.tingBoks(o)))) ut.push(n+' er skjult bak noe'); if ((RR.PROPPRAT[x.t]||[]).length<2&&!x.evTing) ut.push(n+' er stum');
      if (RR.GATER.some(g=>x.x>g.x+16&&x.x<g.x+g.w-16&&x.y>g.y+16&&x.y<g.y+g.h-16)) ut.push(n+' i kjørebanen'); });
    sjekk(); return new Promise(ok=>{ S.sma.kongle=0; S.sma.garn=0; S.funn={}; setTimeout(()=>{ sjekk(); S.sma.garn=1; setTimeout(()=>{ sjekk(); S.sma=gml; ok(ut); },600); },600); }); });
  sant('ingen fiskeplass, pynt eller ting ligger i veien'+(t.length?': '+t.join(' · '):''), t.length===0);

  // Samleboka: tallene stemmer, alt overlever en omlasting, og en ødelagt lagring velter ingenting.
  const bok=()=>q.evaluate(()=>{ RR.lukkAlt(); RR.vekslePause(); [...document.querySelectorAll('#pause .fane button')].find(b=>b.textContent==='Samlebok').click(); const tx=[...document.querySelectorAll('.evtall')].map(x=>x.textContent).join('|'), i=document.getElementById('pauseinner');
    const ut={tx, mangler:i.querySelectorAll('.evmangler').length, bilder:i.querySelectorAll('.evfisk .evbilde').length, rart:/undefined|NaN/.test(i.textContent)}; RR.lukkAlt(); return ut; });
  const b1=await bok(); await q.reload(); await inn(); const b2=await bok();
  sant('samleboka teller riktig ('+b1.tx+')', /^\d+ av 40\|\d+ av 1\d\|1 av 16\|7 av 7$/.test(b1.tx) && b1.mangler===15 && b1.bilder===16 && !b1.rart);
  sant('… også etter en omlasting', b2.tx.split('|').slice(2).join()===b1.tx.split('|').slice(2).join());
  const odelagt=await q.evaluate(()=>[7,'x',[1],{tatt:[1],sma:{kongle:99,ert:'x',__proto__:3},funn:{kongle:'x'},botte:['hval',3],kast:-4,solgt:'mye'}].map(v=>{ RR.settStat({eventyr:v}); const s=RR.evS(); RR.evTur(); return Object.keys(s.sma).length+s.botte.length+s.kast+s.solgt; }).join());
  sant('en ødelagt lagring gir en tom bok, ikke en krasj', odelagt==='0,0,0,0' && !(await bok()).rart);
  sant('ingen JavaScript-feil i eventyrene'+jsfeil, jsfeil.length===0);
  await c.close();
}

console.log('\n=== GARDEROBEN ===');
{
  const r=await p.evaluate(()=>{ const G=RR.gard, foer=RR.stat, penger=RR.tilstand.kontanter, ut={}; RR.lukkAlt();
    const ren=()=>{ RR.settStat({eier:[],valgt:{},merker:[],stjerner:{}}); G.oppdater(); }; ren();
    const id=Object.keys(G.PLAGG), url=u=>RR.lagArk(u).toDataURL();
    // hvert plagg synes i alle tre retninger, og i portrettet når det sitter på hodet eller i ansiktet
    const rute=(u,rad,topp)=>{ const a=RR.lagArk(u), b=a.width/3, h=a.height/3; return a.getContext('2d').getImageData(0,rad*h,b,topp?28:h).data.join(); };
    ut.usynlig=id.filter(x=>[0,1,2].some(rad=>rute(G.utseende(x),rad)===rute(G.utseende(),rad))).filter(x=>!['sol','monokkel','slips','skjerf'].includes(x));
    ut.forfra=id.filter(x=>rute(G.utseende(x),0)===rute(G.utseende(),0)); ut.fraSiden=id.filter(x=>rute(G.utseende(x),2)===rute(G.utseende(),2));
    ut.portrett=id.filter(x=>/hode|ansikt/.test(G.PLAGG[x].plass)&&rute(G.utseende(x),0,1)===rute(G.utseende(),0,1));
    ut.like=id.length-new Set(id.map(x=>url(G.utseende(x)))).size;
    ut.priser=id.filter(x=>!G.PLAGG[x].krav).map(x=>G.PLAGG[x].kr); ut.krav=id.filter(x=>G.PLAGG[x].krav).length; ut.utenTekst=id.filter(x=>!G.PLAGG[x].d||(G.PLAGG[x].krav&&!G.PLAGG[x].kravTekst)).length;
    ut.valgSynes=[]; for (const f in G.VALG){ const n=Object.keys(G.VALG[f].v), s=new Set(n.map(k=>{ RR.velg('gard-'+f,k); return url(G.utseende()); })); if (s.size!==n.length) ut.valgSynes.push(f); RR.velg('gard-'+f,G.VALG[f].std); }
    // ødelagte valg gir standarden, og et plagg du ikke eier, blir ikke tegnet
    ren(); const std=JSON.stringify(G.utseende());
    ut.raat=[{'gard-hud':'#ff0000','gard-stil':'constructor','gard-hode':'krone','gard-kropp':'__proto__'},{'gard-hud':7,'gard-hode':'avis'},[1,2],'tull',null].filter(v=>{ RR.settStat({valgt:v,eier:v===null?{}:['gard-krone2']}); return JSON.stringify(G.utseende())!==std; }).length;
    RR.settStat({eier:['gard-krone'],valgt:{'gard-ansikt':'krone'}}); ut.feilPlass=JSON.stringify(G.utseende())!==std;
    // arket bakes på nytt bare når utseendet endres
    ren(); const a1=RR.arkFor('spiller'); G.oppdater(); RR.velg('noe-annet','x'); G.oppdater(); ut.sammeArk=RR.arkFor('spiller')===a1; RR.velg('gard-topp','lilla'); G.oppdater(); ut.nyttArk=RR.arkFor('spiller')!==a1;
    // kravene: merker, stjerner og oppdrag, aldri penger
    ren(); ut.laast=G.har('kikkert')||G.har('laurbaer')||G.har('skjerf'); RR.settStat({merker:['natt','kort20'],stjerner:Object.fromEntries(RR.OPPDRAG.slice(0,10).map(o=>[o.id,3]))}); ut.aapnet=G.har('kikkert')&&G.har('laurbaer')&&G.har('skjerf');
    ut.replikker=Object.entries(G.REPLIKK).filter(([f,l])=>!RR.FOLK.some(x=>x.id===f)||Object.keys(l).some(x=>!G.PLAGG[x])).length;
    ren(); RR.sett({kontanter:5000}); G.proverom(); ut.foer=foer; ut.penger=penger; return ut; });
  sant('hvert plagg synes, også bakfra ('+r.usynlig+')', r.usynlig.length===0);
  sant('… alle forfra og fra siden ('+r.forfra+' '+r.fraSiden+')', r.forfra.length===0 && r.fraSiden.length===0);
  sant('hatter og briller synes i portrettet ('+r.portrett+')', r.portrett.length===0);
  sant('ingen to plagg er like', r.like===0);
  sant('minst femten plagg til salgs, fra 200 til 15 000 kr, og noen som må fortjenes', r.priser.length>=15 && Math.min(...r.priser)===200 && Math.max(...r.priser)===15000 && r.krav>=3 && r.utenTekst===0);
  sant('hvert valg av farge og frisyre gir en egen figur ('+r.valgSynes+')', r.valgSynes.length===0);
  sant('ugyldige valg gir standardfiguren ('+r.raat+')', r.raat===0 && !r.feilPlass);
  sant('arket bakes på nytt bare når utseendet endres', r.sammeArk && r.nyttArk);
  sant('stjerner og merker låser opp plagg', !r.laast && r.aapnet);
  sant('replikkene peker på figurer og plagg som finnes', r.replikker===0);
  const plagg=n=>p.locator('.gard-plagg',{hasText:n}), handling=p.locator('.gard-info .knapp'), kontant=()=>p.evaluate(()=>RR.tilstand.kontanter);
  await plagg('Krone').click(); sant('prøving er gratis, og det du ikke har råd til, sier hva som mangler', await kontant()===5000 && await handling.isDisabled() && /mangler 10.000 kr/.test(await handling.textContent()));
  await plagg('Nattkikkert').click(); sant('låste plagg sier hva som skal til', await handling.isDisabled() && /Nattravn/.test(await p.textContent('.gard-pris')));
  await plagg('Måke på hodet').click(); sant('prisen og hva den kunne blitt til, står sammen', /4.900 kr.*indeksfond/.test(await p.textContent('.gard-pris')) && /Anslag/.test(await p.textContent('#spillinner')));
  await handling.click(); const k=await kontant();
  sant('kjøpet trekker prisen og tar plagget på', k===100 && await p.evaluate(()=>RR.gard.paa('hode'))==='maake' && /Kjøpt/.test(await p.textContent('.gard-svar')) && /på deg/.test(await plagg('Måke på hodet').textContent()));
  await handling.click(); await handling.click(); sant('av og på igjen koster ingenting', await kontant()===100 && await p.evaluate(()=>RR.gard.paa('hode'))==='maake');
  await plagg('Måke på hodet').focus(); await p.keyboard.press('ArrowRight'); sant('piltastene går videre i hylla', /Krone/.test(await p.evaluate(()=>document.activeElement.textContent)));
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); sant('Tab går fra hylla til figuren og videre', await p.evaluate(()=>!document.activeElement.closest('.gard-hylle')));
  const odd=await p.evaluate(()=>{ RR.lukkAlt(); RR.tilFigur('odd'); RR.handle(); const t=RR.dialogTekst(); RR.lukkAlt(); RR.handle(); const t2=RR.dialogTekst(); RR.lukkAlt(); return [t,t2]; });
  sant('Odd ser måka på hodet ditt, og sier det én gang', /mistenkte/.test(odd[0]) && !/mistenkte/.test(odd[1]));
  await p.evaluate(()=>RR.aapneMinispill('hus-leilighet',RR.HUS.leilighet)); await p.click('text=Se deg i speilet');
  await p.focus('input[name=gard-topp]:checked'); await p.keyboard.press('ArrowRight');
  sant('i speilet bytter piltasten farge, og fargen står med ord', /Genser: blå/.test(await p.textContent('#spillinner')) && await p.evaluate(()=>RR.UTSEENDE.spiller.topp)==='#3f7fd0');
  sant('måka ligger i klesskapet', await p.locator('input[name=gard-hode]').count()===2);
  await p.reload(); await p.evaluate(()=>{ RR.start(); RR.lukkAlt(); }); await p.waitForTimeout(700);
  sant('antrekket er der etter omlasting', await p.evaluate(()=>RR.UTSEENDE.spiller.hatt==='maake'&&RR.UTSEENDE.spiller.topp==='#3f7fd0'));
  await p.evaluate(r=>{ RR.lukkAlt(); RR.settStat({eier:[],valgt:{},merker:r.foer.merker||[],stjerner:r.foer.stjerner||{}}); RR.sett({kontanter:r.penger}); RR.gard.oppdater(); },r);
}

console.log('\n=== HUSET DU BYGGER UT ===');
{
  const r=await p.evaluate(async()=>{
    RR.lukkAlt(); const ut={}, foer=RR.stat, penger=RR.tilstand.kontanter, triv=RR.tilstand.trivsel, b=RR.BYGG.find(x=>x.id==='leilighet');
    const dor0=JSON.stringify(RR.dor(b)), boks0=[b.x,b.y,b.w,b.h].join(), V=RR.VARER, alle=Object.values(V).filter(v=>['hus','hage','rom'].includes(v.gruppe));
    const sett=l=>{ RR.settStat({eier:l}); RR.boligBakOm(); };
    // hvert kjøp utenfra gir et nytt bilde, bunnen står der den sto, og taket kommer aldri ut på fortauet
    sett([]); const bunn=()=>{ const h=RR.husFor(b).hus; return h.y+h.h; }, b0=bunn(), h0=RR.husFor(b).hus.h; let l=[], sist=RR.husFor(b).hus.c.toDataURL(); ut.like=[]; ut.bunn=[];
    for (const v of alle.filter(v=>v.gruppe==='hus')){ l=l.concat(v.id); sett(l); const n=RR.husFor(b).hus.c.toDataURL(); if (n===sist) ut.like.push(v.id); sist=n; if (Math.abs(bunn()-b0)>2) ut.bunn.push(v.id); }
    const full=RR.husFor(b); ut.vekst=full.hus.h/h0; ut.topp=b.y+full.hus.y; const s=RR.SONER.find(x=>x.id==='start'); ut.sone=s.y;
    ut.samme=RR.husFor(b)===full && JSON.stringify(RR.dor(b))===dor0 && [b.x,b.y,b.w,b.h].join()===boks0;
    const ram={x:b.x+full.hus.x,y:b.y+full.hus.y,w:full.hus.w,h:full.hus.h};
    ut.kort=RR.KORT.filter(k=>k.x+13>ram.x&&k.x-13<ram.x+ram.w&&k.y+14>ram.y&&k.y-14<ram.y+ram.h).map(k=>k.n);
    ut.folk=RR.FOLK.filter(f=>f.x+12>ram.x&&f.x-12<ram.x+ram.w&&f.y<b.y+b.h&&f.y>ram.y).map(f=>f.navn);
    const over=RR.BOLIGHAGE.map(([id,x,y])=>{ const c=RR.BOLIGTING[id](); return {id,x:x-c.width,y:y+4-c.height*2,w:c.width*2,h:c.height*2,b:y}; });
    ut.hage=over.flatMap(t=>[...RR.KORT.filter(k=>t.b>k.y-10&&k.x+10>t.x&&k.x-10<t.x+t.w&&k.y+12>t.y&&k.y-12<t.y+t.h).map(k=>t.id+' over kort '+k.n), ...[RR.dor(b)].filter(d=>d.x+14>t.x&&d.x-14<t.x+t.w&&d.y+14>t.y&&d.y-14<t.y+t.h).map(()=>t.id+' foran døra')]);
    ut.rom=alle.filter(v=>v.gruppe==='rom'&&!RR.BOLIGROM[v.id]).map(v=>v.id).concat(alle.filter(v=>v.gruppe==='hage'&&!RR.BOLIGTING[v.id]).map(v=>v.id));
    // rekkefølgen: ingenting i lufta, og ingen vare krever noe som ikke finnes
    sett([]); RR.sett({kontanter:1e7}); ut.tidlig=['husEtasje2','husTerrasse','husPenthouse','husHelipad'].filter(i=>RR.kjop(i));
    ut.hull=alle.flatMap(v=>v.ting.filter(t=>!V[t]).concat(v.opp.filter(o=>!RR.OPPDRAG.some(q=>q.id===o))));
    // prisene: noe etter to–tre oppdrag, helipaden er et langt mål
    ut.lave=alle.filter(v=>v.kr<=30000).length; ut.lang=V.husHelipad.kr+V.husPenthouse.kr+V.husEtasje1.kr+V.husEtasje2.kr+V.husTerrasse.kr;
    // kjøp slik en spiller gjør det: ruta, fanen, knappen
    sett([]); RR.sett({kontanter:50000}); RR.aapneMinispill('hus-leilighet',RR.HUS.leilighet); const $=q=>document.querySelector('#spillinner '+q);
    const px=()=>$('.boligbilde').toDataURL(); $('[data-bolig=rom]').click(); const r0=px(); $('[data-vare=romSofa] button').click();
    ut.sofa=px()!==r0 && RR.eier('romSofa') && RR.tilstand.kontanter===50000-V.romSofa.kr && !$('[data-vare=romSofa] button') && /Du har denne/.test($('[data-vare=romSofa]').textContent) && /Sofa er på plass/.test($('.boligstatus').textContent) && document.activeElement===$('.boligstatus');
    $('[data-bolig=ute]').click(); const u0=px(), a0=RR.husFor(b); $('[data-vare=husMaling] button').click(); const a1=RR.husFor(b); ut.maling=px()!==u0 && a1!==a0; $('[data-farge=rosa]').click(); ut.rosa=RR.valgt('maling')==='rosa' && RR.husFor(b)!==a1;
    ut.laast=/Låst: kjøp «En etasje til» først/.test($('[data-vare=husEtasje2]').textContent) && /Du mangler/.test($('[data-vare=husEtasje1]').textContent)===(RR.tilstand.kontanter<V.husEtasje1.kr) && ![...document.querySelectorAll('[data-vare=husEtasje2] button')].some(b=>/^Kjøp/.test(b.textContent));
    const t=RR.minispillTekst(); ut.tekst=/Oppussing er forbruk/.test(t)&&/Måkepriser/.test(t)&&/Du leier for/.test(t)&&/I indeksfond i 30 år/.test(t)&&/Anslag i dagens kroner/.test(t); $('[data-bolig=rom]').click(); RR.lukkAlt();
    // naboene: én ting om gangen, aldri det samme to ganger, og ødelagt lagring tåles
    sett(['husBalkong','husHelipad']); RR.settStat({bolig:{}}); ut.prat=['halvard','halvard','halvard','aakre','gro'].map(i=>RR.boligPrat(i).join('')); ut.pratId=Object.values(RR.BOLIGPRAT).flatMap(o=>Object.keys(o)).filter(i=>!V[i]);
    ut.odelagt=[['tull',7],[{},null],['husPenthouse','husMaling']].every(([e,q])=>{ try { RR.settStat({eier:e,valgt:q,bolig:q}); RR.boligBakOm(); RR.husFor(b); RR.boligPrat('halvard'); RR.aapneMinispill('hus-leilighet',RR.HUS.leilighet); RR.lukkAlt(); return true; } catch(x){ return false; } });
    RR.settStat({eier:foer.eier||[],valgt:foer.valgt||{},bolig:foer.bolig||{},trivsel:triv}); RR.boligBakOm(); RR.husFor(b); RR.sett({kontanter:penger}); return ut; });
  sant('hvert kjøp utenfra synes på huset'+(r.like.length?', men ikke '+r.like:''), !r.like.length);
  sant('huset vokser oppover: '+r.vekst.toFixed(1)+' ganger så høyt, og bunnen står stille', r.vekst>1.9 && !r.bunn.length);
  sant('taket holder seg sør for gata ('+r.topp+')', r.topp>=r.sone);
  sant('grunnflate og dør er urørt, og bildet bakes bare når noe er kjøpt', r.samme && r.maling && r.rosa);
  sant('huset dekker verken kort eller figurer'+(r.kort+r.folk?': '+r.kort+' '+r.folk:''), !r.kort.length && !r.folk.length);
  sant('tingene på tomta dekker verken kort eller dør'+(r.hage.length?': '+r.hage:''), !r.hage.length);
  sant('alt du kan kjøpe til rommet og tomta, er tegnet', !r.rom.length);
  sant('ingen etasje kan henge i lufta, og penthouset venter på oppdragene', !r.tidlig.length && !r.hull.length);
  sant('noe er innen rekkevidde tidlig ('+r.lave+' ting), og helipaden er et langt mål ('+r.lang+')', r.lave>=10 && r.lang>400000);
  sant('et møbel dukker opp i rommet når du kjøper det, og pengene går fra kontoen', r.sofa);
  sant('det som er låst eller for dyrt, sier hva som mangler', r.laast);
  sant('ruta sier at du leier, at oppussing er forbruk, og hva pengene kunne blitt', r.tekst);
  sant('naboene sier noe om hvert bygg én gang', !!r.prat[0] && !!r.prat[1] && r.prat[0]!==r.prat[1] && r.prat[2]==='' && !!r.prat[3] && r.prat[4]==='' && !r.pratId.length);
  sant('ødelagt lagring stopper ikke huset', r.odelagt);
}

console.log('\n=== KJØRETØYENE ===');
// Du skal kunne kjøre overalt der det er lov, aldri gjennom et hus, aldri på noen, og aldri bli sittende fast.
{
  const q=await p.context().browser().newPage({viewport:{width:1280,height:720}}), feilet=[]; q.on('pageerror',e=>feilet.push(e.message));
  await q.goto(p.url().split('?')[0]); await q.evaluate(()=>RR.nullstill()); await q.reload(); await q.click('#startknapp'); await q.waitForTimeout(700);
  await q.evaluate(()=>{ RR.liv(false); RR.lukkAlt(); RR.sett({kontanter:7000}); RR.flyttTil(656,1702); });
  // 1) som en spiller: mellomrom ved bua, kjøp, kjør ut, kjør, gå av, sett deg på igjen
  await q.keyboard.press('Space'); await q.waitForTimeout(120);
  const b1=await q.evaluate(()=>({t:RR.minispillTekst(), kan:[...document.querySelectorAll('[data-kjor] button')].length, mangler:[...document.querySelectorAll('[data-kjor] .pill')].length}));
  sant('bua viser alle fem med pris, årskostnad som anslag og hva pengene kunne blitt', /anslag/i.test(b1.t) && (b1.t.match(/I året/g)||[]).length===5 && (b1.t.match(/indeksfond i 30 år/g)||[]).length===10 && b1.kan+b1.mangler===5 && b1.kan===2);
  await q.click('[data-kjor=sykkel] button');
  const b2=await q.evaluate(()=>({k:RR.tilstand.kontanter, pris:RR.KJORETOY.sykkel.kr, g:RR.tilstand.gjeld}));
  sant('kjøpet trekker prisen, og ingenting mer', b2.k===7000-b2.pris && b2.g===0);
  await q.click('[data-kjor=sykkel] button'); await q.waitForTimeout(80);
  const s0=await q.evaluate(()=>({paa:RR.KJ.paa, pos:RR.tilstand.pos, skritt:RR.stat.skritt}));
  await q.keyboard.down('d'); await q.waitForFunction(x=>RR.tilstand.pos[0]-x>90,s0.pos[0],{timeout:8000}).catch(()=>{}); await q.keyboard.up('d');      // ikke en fast tid: maskinen kan være treg
  const s1=await q.evaluate(()=>({pos:RR.tilstand.pos, skritt:RR.stat.skritt}));
  sant('«Kjør ut» setter deg på sykkelen, og den går ('+Math.round(s1.pos[0]-s0.pos[0])+' px)', s0.paa && s1.pos[0]-s0.pos[0]>60 && s1.skritt===s0.skritt);
  await q.waitForFunction(()=>sp.fart<5,null,{timeout:8000}).catch(()=>{}); await q.evaluate(()=>RR.lukkAlt());
  await q.keyboard.press('e'); await q.waitForTimeout(60); const s2=await q.evaluate(()=>({paa:RR.KJ.paa, fri:!RR.blokkert(...RR.tilstand.pos), hint:RR.hintTekst()}));
  sant('E: du går av på ledig bakke, og stripa tilbyr den igjen ('+s2.hint+')', !s2.paa && s2.fri && /sykkelen/.test(s2.hint));
  await q.keyboard.press('Space'); await q.waitForTimeout(60); sant('mellomrom: på igjen', await q.evaluate(()=>RR.KJ.paa));
  await q.evaluate(()=>{ RR.flyttTil(1600,1470); }); await q.keyboard.press('Space'); sant('mellomrom i fart tuter, og åpner ingenting', await q.evaluate(()=>RR.KJ.paa && !RR.tilstand.mAapen && !RR.tilstand.dAapen));
  await q.evaluate(()=>{ RR.gaaTil('bank'); }); await q.keyboard.press('Space'); await q.waitForTimeout(60); sant('døra virker fra sykkelen', await q.evaluate(()=>RR.tilstand.mAapen==='hus-bank'));
  // 2) alle seks, styrt av en robot som svinger i hytt og vær: aldri i et hus, bilene aldri av gata, aldri nær noen, aldri fast
  const r=await q.evaluate(()=>{ RR.lukkAlt(); RR.sett({kontanter:2e6}); const ut={hus:0,utenfor:0,naer:1e9,fast:[],inn:[],skeiv:0,rask:{}}; for (const id in RR.KJORETOY) RR.kjop('kjor-'+id); livsstil.bil=true;
    let n=9; const rnd=()=>(n=(n*16807)%2147483647)/2147483647, D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1],[0,0]];
    for (const id in RR.KJORETOY){ const K=RR.KJORETOY[id]; RR.kjorHent(id); if (!RR.KJ.paa) ut.inn.push(id); let topp=0;
      for (let i=0;i<260;i++){ const d=D[Math.floor(rnd()*D.length)], m=10+Math.floor(rnd()*50);
        for (let j=0;j<m;j++){ RR.kjorFlytt(1/40,...d,false); RR.oppdaterTrafikk(1/40); RR.kjorVik(1/40); topp=Math.max(topp,sp.fart);
          if (RR.blokkert(sp.x,sp.y)) ut.hus++; if (!K.fot && !RR.kjorVei(sp.x,sp.y)) ut.utenfor++;
          if (sp.fart>K.topp*1.02) ut.skeiv++;
          for (const x of [...RR.biler,...RR.gjengere]) ut.naer=Math.min(ut.naer,Math.hypot(x.x+(x.ox||0)-sp.x,x.y+(x.oy||0)-sp.y)/(RR.biler.includes(x)?(K.fot?32:44.8):(K.fot?20.8:33.6))); } }
      ut.rask[id]=topp; const x0=sp.x,y0=sp.y; let best=0; for (const d of D.slice(0,4)){ RR.flyttTil(x0,y0); sp.vx=sp.vy=0; for (let j=0;j<50;j++) RR.kjorFlytt(1/40,...d,false); best=Math.max(best,Math.hypot(sp.x-x0,sp.y-y0)); } if (best<90) ut.fast.push(id); }
    return ut; });
  sant('alle seks lar seg hente', r.inn.length===0); sant('ingen kjører gjennom et hus', r.hus===0); sant('bilene holder seg på veien', r.utenfor===0);
  sant('ingen blir påkjørt ('+r.naer.toFixed(3)+' av minsteavstanden)', r.naer>.999); sant('ingen sitter fast: '+r.fast, r.fast.length===0);
  sant('toppfarten er den som står, og alle er raskere enn å løpe: '+r.skeiv+' '+JSON.stringify(r.rask), r.skeiv===0 && Object.values(r.rask).every(x=>x>300));
  // Roboten over treffer sjelden noen midt i. Under 1 px unna ble de før skjøvet opptil 2 px for kort, og CI ble rød av og til.
  const oppaa=await q.evaluate(()=>{ const x=RR.KJ.x, y=RR.KJ.y; let min=9; for (const n of [RR.biler[0],RR.gjengere[0]]){ const foer=[n.x,n.y,n.ox,n.oy], K=RR.KJORETOY[RR.KJ.id].fot;
      const R=RR.biler.includes(n)?(K?32:44.8):(K?20.8:33.6);
      for (const e of [0,.25,.5,.75,.99,1.01,3]) for (let v=0;v<8;v++){ n.x=x+Math.cos(v*Math.PI/4)*e; n.y=y+Math.sin(v*Math.PI/4)*e; n.ox=n.oy=0; RR.kjorVik(1e-6);
        min=Math.min(min,Math.hypot(n.x+n.ox-x,n.y+n.oy-y)/R); }
      [n.x,n.y,n.ox,n.oy]=foer; } return min; });
  sant('også den som står midt i kjøretøyet, skyves helt unna ('+oppaa.toFixed(3)+' av minsteavstanden)', oppaa>.999);
  // 3) hold inn til siden på vei mot et kryss: bilen svinger inn i gata, uansett fart
  const sv=await q.evaluate(()=>{ const ut=[]; for (const id of ['rust','polse','gull','familie']) for (const [d,a,t] of [[[1,0],[600,1550],[0,1]],[[1,0],[600,1550],[0,-1]],[[-1,0],[2700,950],[0,1]],[[0,1],[1300,1000],[1,0]],[[0,-1],[1950,2100],[-1,0]]]) for (const hold of [20,50,90]){
      RR.kjorHent(id); RR.flyttTil(...a); RR.KJ.v=Math.atan2(d[1],d[0]); sp.vx=sp.vy=0; for (let i=0;i<hold;i++) RR.kjorFlytt(1/60,...d,false);
      const x=sp.x,y=sp.y; let k=0; for (;k<600;k++){ RR.kjorFlytt(1/60,...t,false); if ((sp.x-x)*t[0]+(sp.y-y)*t[1]>200) break; } if (k===600) ut.push(id+d+t+hold); } return ut; });
  sant('du treffer svingen: '+sv, sv.length===0);
  // 4) pila i bil følger gatene helt til et sted du kan parkere, og derfra kan du gå
  const pil=await q.evaluate(()=>{ const ut=[]; RR.kjorHent('rust'); for (const b of RR.BYGG){ const d=RR.dor(b); let X=2950,Y=2230,k=0,L=1e9;
      for (;k<900;k++){ const v=RR.kjorVeipunkt.call(null,(sp.x=X,sp.y=Y,d)); if (v===d) break; const l=Math.hypot(v.x-X,v.y-Y); X+=(v.x-X)/l*Math.min(l,9); Y+=(v.y-Y)/l*Math.min(l,9); if (!RR.kjorVei(X,Y)) { k=999; break; } }
      if (k>=900||Math.hypot(d.x-X,d.y-Y)>470) ut.push(b.id+':'+k+':'+Math.round(Math.hypot(d.x-X,d.y-Y))); } return ut; });
  sant('pila fører bilen langs veien til alle hus: '+pil, pil.length===0);
  // 5) en runde rundt byen gir en tid, og en ødelagt lagring velter ingenting
  const run=await q.evaluate(()=>{ RR.settStat({bil:'tull'}); RR.kjorHent('gull'); RR.flyttTil(170,170); for (const d of [[1,0],[0,1],[-1,0],[0,-1]]) for (let i=0;i<520;i++) RR.kjorFlytt(1/60,...d,false); const a=RR.kjorRekord('gull'); RR.settStat({bil:{rekord:[1]}}); return {a, b:RR.kjorRekord('gull')}; });
  sant('en runde på ringveien gir bestetid ('+(run.a||0).toFixed(1)+' s)', run.a>15&&run.a<40 && run.b===null);
  // 6) omlasting: du eier den fortsatt, og den står i Startgata
  await q.evaluate(()=>{ RR.kjorUt(); RR.lukkAlt(); }); await q.reload(); await q.click('#startknapp'); await q.waitForTimeout(700);
  const o=await q.evaluate(()=>({id:RR.KJ.id, paa:RR.KJ.paa, fri:!RR.blokkert(RR.KJ.x,RR.KJ.y)&&RR.kjorVei(RR.KJ.x,RR.KJ.y), l:Math.hypot(RR.KJ.x-RR.START_POS.x,RR.KJ.y-RR.START_POS.y)}));
  sant('etter omlasting står bilen i Startgata', o.id==='gull'&&!o.paa&&o.fri&&o.l<260);
  const ark=await q.evaluate(()=>{ const s=new Set(); let kant=0; for (const id in RR.KJORETOY) for (let i=0;i<16;i++){ const c=RR.kjorBilde(id,i), d=c.getContext('2d').getImageData(0,0,60,60).data; s.add(c.toDataURL()); for (let k=0;k<60;k++) if (d[k*4+3]||d[(59*60+k)*4+3]||d[k*240+3]||d[k*240+239]) kant++; } return {n:s.size,kant}; });
  sant('seksten retninger av hvert kjøretøy, ingen like og ingen kuttet', ark.n>=94 && ark.kant===0);
  const rop=await q.evaluate(()=>[...RR.KJORROP,...RR.KJORVIK,...RR.KJORODD]); sant('replikkene er korte og ulike', new Set(rop).size===rop.length && rop.every(x=>x.length<70));
  sant('ingen JavaScript-feil: '+feilet, feilet.length===0); await q.close();
  // 7) redusert bevegelse: kjøringen virker, uten skrens og hopp, og ingen blir truffet
  const c=await p.context().browser().newPage({reducedMotion:'reduce'}); await c.goto(p.url().split('?')[0]); await c.click('#startknapp'); await c.waitForTimeout(700);
  await c.evaluate(()=>{ RR.lukkAlt(); RR.liv(false); RR.sett({kontanter:1e6}); RR.kjop('kjor-gull'); RR.kjorHent('gull'); });
  await c.keyboard.down('d'); await c.waitForFunction(()=>RR.tilstand.pos[0]>1000,null,{timeout:12000}).catch(()=>{}); await c.keyboard.up('d');
  const red=await c.evaluate(()=>({x:sp.x, spor:kjorSpor.length, naer:Math.min(...RR.biler.map(b=>Math.hypot(b.x+(b.ox||0)-sp.x,b.y+(b.oy||0)-sp.y)))}));
  sant('redusert bevegelse: bilen går, uten skrensemerker, og ingen er for nær', red.x>900 && red.spor===0 && red.naer>44); await c.close();
}

console.log('\n=== SKJØTENE I RUNDE FIRE ===');
{
  const c=await p.context().browser().newContext({viewport:{width:360,height:740},hasTouch:true,isMobile:true}), q=await c.newPage(), jsfeil=[]; q.on('pageerror',e=>jsfeil.push(e.message));
  await q.goto(p.url().split('?')[0]); await q.click('#startknapp'); await q.waitForTimeout(300);
  await q.evaluate(()=>{ RR.liv(false); RR.loesOppdrag('A'); RR.lukkAlt(); RR.sett({harJobb:true,kontanter:4e6,gjeld:250000}); }); await q.waitForTimeout(400);
  const o=await q.evaluate(()=>{ const b=document.getElementById('oppdragsboks').getBoundingClientRect(); return [...document.querySelectorAll('#hud .chip')].map(x=>x.getBoundingClientRect()).filter(x=>x.width&&x.right>b.left&&x.left<b.right&&x.bottom>b.top&&x.top<b.bottom).length; });
  sant('HUD-en ligger ikke under oppdragsboksen på 360 px, heller ikke med gjeld og 4 mill.', o===0);
  const h=await q.evaluate(()=>{ RR.loesAlle(); RR.lukkAlt(); RR.sett({kontanter:5e6,gjeld:0}); for (let i=0;i<4;i++) for (const id in RR.VARER) RR.kjop(id); RR.settHoytid(null); RR.settDogn(.5);
    const b=RR.BYGG.find(x=>x.id==='leilighet'), cv=document.getElementById('cv'), snitt=t=>{ RR.settArstid(t); RR.flyttTil(b.x+b.w/2,b.y-70); RR.maalTegning(2); const g=cv.getContext('2d'), w=cv.width, hh=cv.height, d=g.getImageData(w*.35|0,hh*.2|0,w*.3|0,hh*.45|0).data; let n=0; for (let i=0;i<d.length;i+=4) n+=d[i]>225&&d[i+1]>230&&d[i+2]>235; return n; };
    RR.maalTegning(1); const ut={topp:b.topp, sommer:snitt('sommer'), vinter:snitt('vinter')}; RR.settArstid(null); return ut; });
  sant('huset vokser også når testen handler', h.topp>100);
  sant('det ligger snø på det utbygde huset ('+h.sommer+' → '+h.vinter+')', h.vinter>h.sommer*1.1);
  await q.evaluate(()=>{ document.getElementById('pauseknapp').click(); }); await q.waitForTimeout(200);
  await q.locator('#pause .fane button',{hasText:'Hjelp og innstillinger'}).click();
  await q.evaluate(()=>{ const n=[...document.querySelectorAll('#pauseinner button')].find(x=>/Nullstill all/.test(x.textContent)); n.click(); n.click(); });
  const n=await q.evaluate(()=>{ RR.maalTegning(2); return {topp:RR.BYGG.find(x=>x.id==='leilighet').topp||0, eier:RR.eier('kjor-gull'), kr:RR.tilstand.kontanter, naer:!!(RR.KJ&&RR.KJ.id)}; });
  sant('nullstilling river huset og tar bilen', n.topp===0 && !n.eier && n.kr===0 && !n.naer);
  sant('ingen JavaScript-feil i skjøtene', jsfeil.length===0); if (jsfeil.length) console.log(jsfeil); await c.close();
}

console.log('\n=== KOMMER DU FRAM OVERALT, OG VET DU HVA TALLENE ER? ===');
{
  const q=await p.context().browser().newPage({viewport:{width:1280,height:720}}), jsfeil=[]; q.on('pageerror',e=>jsfeil.push(e.message));
  await q.goto(p.url().split('?')[0]); await q.evaluate(()=>RR.nullstill()); await q.reload(); await q.click('#startknapp'); await q.waitForTimeout(400);
  // Mot hver ting som sperrer, fra fire kanter og tre høyder, med én tast nede. Du skal alltid ende på den andre siden.
  const r=await q.evaluate(()=>{ RR.liv(false); RR.lukkAlt(); const D={arrowright:[1,0],arrowleft:[-1,0],arrowdown:[0,1],arrowup:[0,-1]}, fast=[], gjennom=[]; let n=0;
    const gaa=q=>{ for (const k in D) for (const o of [-.6,0,.6]){ const [dx,dy]=D[k], R=q.r+10, x0=q.x-dx*(R+22)+(dx?0:o*R), y0=q.y-dy*(R+22)+(dy?0:o*R); if (RR.blokkert(x0,y0)) continue;
      n++; RR.lukkAlt(); RR.flyttTil(x0,y0); let x=x0,y=y0; for (let i=0;i<44;i++){ [x,y]=RR.gaa([k],.05); if (RR.blokkert(x,y)) gjennom.push(q.t+' '+q.x+','+q.y+' '+k); } if ((dx?(x-x0)*dx:(y-y0)*dy)<2*R+16) fast.push(q.t+' '+q.x+','+q.y+' '+k); } };
    RR.PROPS.filter(q=>!RR.GAAFORBI.has(q.t)).forEach(gaa);
    // på skrå mot de samme tingene og alle hushjørnene: aldri inn i dem
    const R=q=>q.r+10, hj=RR.BYGG.flatMap(b=>[[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]].map(([x,y])=>({t:b.id,x,y,r:6})));
    RR.PROPS.filter(q=>!RR.GAAFORBI.has(q.t)).concat(hj).forEach(q=>{ for (const [a,b,dx,dy] of [['arrowright','arrowdown',1,1],['arrowright','arrowup',1,-1],['arrowleft','arrowdown',-1,1],['arrowleft','arrowup',-1,-1]]) for (const o of [-14,-5,0,5,14]){
      const x0=q.x-dx*(R(q)+14)+o, y0=q.y-dy*(R(q)+14)-o*dx*dy; if (RR.blokkert(x0,y0)) continue; n++; RR.lukkAlt(); RR.flyttTil(x0,y0); for (let i=0;i<40;i++){ const [x,y]=RR.gaa([a,b,'shift'],1/60); if (RR.blokkert(x,y)){ gjennom.push(q.t+' '+q.x+','+q.y+' '+a+b); break; } } } });
    return {n,fast,gjennom}; });
  sant('du går rundt, aldri gjennom, heller ikke på skrå i fart', r.gjennom.length===0); if (r.gjennom.length) console.log(r.gjennom.length+' '+r.gjennom.slice(0,12).join('\n'));
  sant('du sklir forbi alt som står i veien ('+r.n+' forsøk)', r.n>1400 && r.fast.length===0); if (r.fast.length) console.log(r.fast.join('\n'));
  const sy=await q.evaluate(()=>{ const K=RR.KJ, D={arrowright:[1,0],arrowleft:[-1,0],arrowdown:[0,1],arrowup:[0,-1]}, fast=[]; let n=0; K.id='sykkel'; K.paa=true;
    RR.PROPS.filter(q=>!RR.GAAFORBI.has(q.t)).forEach(q=>{ for (const k in D){ const [dx,dy]=D[k], x0=q.x-dx*(q.r+50), y0=q.y-dy*(q.r+50); if (RR.blokkert(x0,y0)) continue; n++; RR.lukkAlt(); RR.flyttTil(x0,y0); K.x=x0; K.y=y0;
      let naa=0; for (let i=0;i<6&&naa<2*q.r+60;i++){ const [x,y]=RR.gaa([k],1); naa=dx?(x-x0)*dx:(y-y0)*dy; } if (naa<2*q.r+60) fast.push([q.t,q.x,q.y,k,'→',...RR.tilstand.pos.map(Math.round),RR.tilstand.mAapen,RR.tilstand.dAapen,RR.tilstand.pause,K.paa].join(' ')); } });
    K.paa=false; K.id=null; return {n,fast}; });
  sant('sykkelen kommer også forbi ('+sy.n+' forsøk)', sy.n>450 && sy.fast.length===0); if (sy.fast.length) console.log(sy.fast.join('\n'));
  // Hver ledige rute i byen henger sammen med startplassen
  const lomme=await q.evaluate(()=>{ const S=20, W=Math.ceil(3280/S), H=Math.ceil(2380/S), fri=(x,y)=>!RR.blokkert(x*S,y*S), sett=new Set(), ko=[[41,100]]; sett.add('41,100');
    while (ko.length){ const [x,y]=ko.pop(); [[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,b])=>{ const k=(x+a)+','+(y+b); if (x+a<0||y+b<0||x+a>W||y+b>H||sett.has(k)||!fri(x+a,y+b)||RR.blokkert((x+a/2)*S,(y+b/2)*S)) return; sett.add(k); ko.push([x+a,y+b]); }); }
    const ut=[]; for (let y=0;y<=H;y++) for (let x=0;x<=W;x++) if (fri(x,y)&&!sett.has(x+','+y)&&!RR.BYGG.some(b=>Math.hypot(RR.dor(b).x-x*S,RR.dor(b).y-y*S)<34)) ut.push([x*S,y*S]); return {ute:ut,n:sett.size}; });
  sant('ingen innestengte lommer ('+lomme.n+' ruter henger sammen)', lomme.n>5000 && lomme.ute.length===0); if (lomme.ute.length) console.log(JSON.stringify(lomme.ute.slice(0,20)));
  // Feltene øverst er knapper med forklaring
  await q.evaluate(()=>{ RR.loesAlle(); RR.lukkAlt(); RR.sett({kontanter:5000,buffer:60000,portefolje:90000,gjeld:20000}); RR.settStat({trekk:'fond'}); });
  for (const [id,ord] of [['formue',/Indeksfond/],['kontant',/HVOR ER PENGENE/],['gjeld',/forbruksgjeld/],['trivsel',/Tre vanlige måneder/],['dato',/sekunder ute i byen/]]){
    await q.click('#'+id); await q.waitForTimeout(80); sant('trykk på «'+id+'» forklarer tallet', ord.test(await q.textContent('#spillinner'))); await q.keyboard.press('Escape'); await q.waitForTimeout(60); }
  await q.keyboard.press('Space'); await q.waitForTimeout(100); sant('mellomrom etterpå åpner ikke feltet igjen', await q.evaluate(()=>RR.tilstand.mAapen!=='hudinfo'));
  await q.evaluate(()=>RR.lukkAlt()); await q.keyboard.press('k'); await q.waitForTimeout(100); sant('K viser kontrollene', /Løp/.test(await q.textContent('#pauseinner')) && /SYKKEL OG BIL/i.test(await q.textContent('#pauseinner'))); await q.keyboard.press('Escape');
  // Det som blir stående på kontoen, er det spilleren har valgt
  const k=await q.evaluate(()=>{ RR.lukkAlt(); const ut=[]; for (const n of [5000,75000]){ RR.sett({kontanter:300000,buffer:200000,gjeld:0}); RR.settStat({trekk:'fond',staar:n}); RR.nyMaaned(); ut.push([RR.tilstand.kontanter]); } RR.settStat({staar:'mye'}); RR.sett({kontanter:300000}); RR.nyMaaned(); ut.push([RR.tilstand.kontanter]); return ut.map(x=>x[0]); });
  sant('fast trekk lar det du har valgt, bli stående ('+k.map(Math.round)+')', Math.abs(k[0]-5000)<1 && Math.abs(k[1]-75000)<1 && Math.abs(k[2]-5000)<1);
  sant('ingen JavaScript-feil her', jsfeil.length===0); if (jsfeil.length) console.log(jsfeil); await q.close();
}

console.log('\n=== SLUTTEN, MENYEN OG RYDDINGEN ===');
{
  const c=await p.context().browser().newContext({viewport:{width:1280,height:720}}), q=await c.newPage(), jsfeil=[]; q.on('pageerror',e=>jsfeil.push(e.message));
  await q.goto(p.url().split('?')[0]); await q.click('#startknapp'); await q.waitForTimeout(700); await q.evaluate(()=>{ RR.liv(false); RR.lukkAlt(); });
  const tekst=()=>q.evaluate(()=>RR.minispillTekst().replace(/\u00a0/g,' ')), klikk=async t=>{ await q.locator('button:visible',{hasText:t}).first().click(); await q.waitForTimeout(120); };
  // HUD: ingen klokke, ett ord. Fiskeskiltet sier fortsatt når.
  await q.evaluate(()=>RR.sett({harJobb:true,kontanter:60000,buffer:20000}));
  const hud=await q.textContent('#hud'); sant('HUD-en har dato, men ikke klokke, og sier «Brukskonto»', /jan 20\d\d/.test(hud) && !/\d\d:\d\d/.test(hud) && /Brukskonto/.test(hud));
  await q.evaluate(()=>{ RR.flyttTil(RR.EV_PLASSER.kaia.x,RR.EV_PLASSER.kaia.y-20); RR.handle(); }); sant('fiskeskiltet sier fortsatt når', /klokka er \d\d:\d\d/.test(await tekst()));
  // Banken: rentene bak en knapp, og ruta står etter en flytting (13)
  await q.evaluate(()=>{ RR.lukkAlt(); RR.aapneMinispill('hus-bank',RR.HUS.bank); });
  sant('rentene i banken ligger bak en knapp', await q.locator('text=Innskuddsrente').isHidden()); await klikk('Vis rentene'); sant('… og kommer fram når du ber om dem', await q.locator('text=Innskuddsrente').isVisible());
  const f0=await q.evaluate(()=>RR.tilstand.kontanter); await klikk('Flytt brukskonto'); const f1=await q.evaluate(()=>RR.tilstand);
  sant('du blir stående i banken når du flytter penger', f1.mAapen==='hus-bank' && f1.kontanter<f0 && /er flyttet fra brukskonto til buffer/.test(await tekst()));
  await q.evaluate(()=>RR.kjorButikk()); sant('årskostnaden for bilene er synlig, tabellen er skjult', await q.locator('text=/i året i tillegg|i året/').first().isVisible() && await q.locator('text=Verditap').first().isHidden());
  // Husleia er den samme hjemme og i B (7), og budsjettet betyr noe (15)
  const leie=await q.evaluate(()=>{ RR.settMnd(4); const v=document.createElement('div'); RR.HUS.leilighet(v); const a=/([\d\s]+) kr i måneden/.exec(v.textContent)[1]; RR.lukkAlt(); RR.aapneMinispill('B',RR.MINI.B); const b=/Husleie([\d\s]+) kr/.exec(document.getElementById('spillinner').textContent)[1]; return [a,b].map(x=>x.replace(/\s/g,'')); });
  sant('husleia er den samme hjemme og i oppdrag B ('+leie+')', leie[0]===leie[1]);
  const lett=await q.evaluate(()=>{ RR.settMnd(0); const ut=[]; for (const ord of [['Kino','Ferie','svømmehallen','Strømming'],['Kino','Ferie','svømmehallen','Strømming','Kaffe','Klær']]){ RR.lukkAlt(); RR.settStat({budsjett:undefined}); RR.aapneMinispill('B',RR.MINI.B);
      [...document.querySelectorAll('.brikke')].filter(b=>ord.some(o=>b.textContent.includes(o))).forEach(b=>b.click()); const k=[...document.querySelectorAll('#spillinner .knapp')].find(b=>/budsjettet mitt/.test(b.textContent)); if (k) k.click();
      RR.lukkAlt(); RR.settStat({trivsel:50,ko:['N']}); RR.visKvartal(); ut.push(50-RR.tilstand.trivsel); RR.lukkAlt(); } return ut; });
  sant('et bedre budsjett gir en lettere hverdag: −'+lett.join(' mot −'), lett[0]===3 && lett[1]<3);
  sant('ingen melder deg inn på treningssenteret to ganger', !/Treningssenter/.test(await q.evaluate(()=>{ RR.aapneMinispill('B',RR.MINI.B); return RR.minispillTekst(); })));
  // Kvartalet går opp på krona (8), og lønnsveksten er ikke et beløp for seg (9)
  const kv=await q.evaluate(()=>{ const ut={feil:[],vekst:0,n:0}; RR.lukkAlt(); RR.sett({kontanter:90000,buffer:31000.4,portefolje:52000.7,gjeld:41000.3}); const tall=s=>+s.replace(/[^\d−]/g,'').replace('−','-');
    for (let i=0;i<14;i++){ if (i===9) RR.sett({kontanter:0,buffer:0,portefolje:0,bruttoAar:150000}); RR.settStat({ko:['N'],trivsel:50}); RR.visKvartal(); const l=[...document.querySelectorAll('#spillinner .mlead')][0], rx=/Formuen gikk fra (−?[\d\s]+) kr til (−?[\d\s]+) kr/.exec(l.textContent); if (!rx) { ut.feil.push('?'); continue; }
      let sum=0; document.querySelectorAll('.regnlinje span:not(.lonnsmerke) b').forEach(b=>{ if (/kr/.test(b.textContent)) sum+=tall(b.textContent.replace(/^\+/,'')); }); const h=l.querySelectorAll('b')[1]; if (h) h.textContent.split(' · ').forEach(x=>{ const m=/([−+][\d\s]+) kr$/.exec(x); if (m) sum+=tall(m[1].replace('+','')); if (/Lønnsvekst/.test(x)) ut.feil.push('vekst'); });
      if (document.querySelector('.lonnsmerke')) ut.vekst++; ut.n++; if (tall(rx[1])+sum!==tall(rx[2])) ut.feil.push(i+': '+rx[1]+' + '+sum+' = '+rx[2]); RR.lukkAlt(); } return ut; });
  sant('kvartalsoppgjøret går opp på krona, '+kv.n+' kvartaler'+(kv.feil.length?': '+kv.feil:''), kv.n===14 && kv.feil.length===0); sant('lønnsveksten står som en merknad', kv.vekst>=3);
  // Statistikken teller gale svar i A og D også (11)
  const st=await q.evaluate(()=>{ RR.lukkAlt(); const s0=RR.stat; RR.aapneMinispill('D',RR.MINI.D); [...document.querySelectorAll('#spillinner .knapp')].find(b=>b.textContent==='Svar').click(); RR.lukkAlt(); const s1=RR.stat; return [s1.forsok-s0.forsok,s1.riktig-s0.riktig]; });
  sant('et galt svar i D telles', st[0]===1 && st[1]===0);
  // Halvard, Nils, kaffen og nivået (5, 10, 3, 6)
  const ord=await q.evaluate(()=>{ RR.sett({kontanter:0,buffer:0,portefolje:0,gjeld:0}); const n=k=>[{id:'aakre',k:0,p:0,g:0,ute:0},{id:'halvard',k,p:0,g:0,ute:0},{id:'nils',k:30000,p:0,g:40000,ute:4}];
    RR.settStat({naboer:n(285000)}); const langt=RR.ETTER.halvard()[0], nils=RR.tabell().find(x=>x.id==='nils').sier; RR.sett({kontanter:280000}); const naer=RR.ETTER.halvard()[0]; const v=document.createElement('div'); RR.HUS.kafe(v);
    return {langt,naer,nils,kaffe:+/blir det omtrent ([\d\s]+) kr/.exec(v.textContent)[1].replace(/\s/g,''),fasit:RR.F.sluttverdiSerie(52*21,RR.F.mndRente(RR.SATSER.realAksjer),480)}; });
  sant('Halvard sier «så vidt» bare når det er så vidt', !/så vidt/.test(ord.langt) && /285/.test(ord.langt) && /så vidt/.test(ord.naer)); sant('Nils sier hva han skylder, også når han har solgt', /solgte/.test(ord.nils) && /40/.test(ord.nils));
  sant('kaffetallet er månedlig sparing ('+ord.kaffe+')', Math.abs(ord.kaffe-ord.fasit)<=500);
  sant('ingen nivå påstår noe om gjelda di', await q.evaluate(()=>{ for (let x=0;x<9000;x+=150){ RR.sett({xp:x}); if (/GJELD/.test(RR.tilstand.tittel)) return false; } return true; }));
  // Tabellene: overskriften over tallene, og tekst til venstre (17)
  const tb=await q.evaluate(()=>{ RR.lukkAlt(); RR.aapneMinispill('hus-bors',RR.HUS.bors); const t=document.querySelector('#spillinner table'), a=(r,i)=>getComputedStyle(t.rows[r].cells[i]).textAlign; return [a(0,1),a(1,1),a(0,2),a(2,2)]; });
  sant('overskriftene står over tallene, og «samme» står til venstre: '+tb, tb[0]==='right'&&tb[1]==='right'&&tb[2]!=='right'&&tb[3]!=='right');
  // NESTE-boksen dekker ikke målet (14), og figuren er ikke gjemt bak Solveig (18)
  await q.evaluate(()=>{ RR.lukkAlt(); ['A','B','Q','C','S','D'].forEach(i=>RR.loesOppdrag(i)); RR.lukkAlt(); RR.gaaTil('bank'); }); for (let i=0;i<5;i++) await q.evaluate(()=>{ RR.maalTegning(1); slPlasserBoks(); });
  const bx=await q.evaluate(()=>{ const r=document.getElementById('oppdragsboks').getBoundingClientRect(), b=RR.BYGG.find(x=>x.id==='kvikklaan'), p=(x,y)=>({x:(x-kam.x)*kam.z+innerWidth/2,y:(y-kam.y)*kam.z+innerHeight/2}), a=p(b.x,b.y), o=p(b.x+b.w,b.y+b.h); return {vis:r.width>0, opp:r.left<o.x&&r.right>a.x&&r.top<o.y&&r.bottom>a.y}; });
  sant('NESTE-boksen dekker ikke Kvikklån fra Sparebankens dør', bx.vis && !bx.opp);
  await q.evaluate(()=>RR.tilFigur('solveig')); await q.evaluate(()=>RR.gaa([],2)); sant('Solveig går et skritt til siden når du står oppå', await q.evaluate(()=>Math.abs(RR.FOLK.find(f=>f.id==='solveig').x-RR.tilstand.pos[0])>24));
  // Slutten vet hva du har gjort, og regner med det du har kjøpt (4)
  await q.evaluate(()=>{ RR.loesAlle(); RR.taAlleKort(); RR.lukkAlt(); RR.sett({kontanter:9e5,harJobb:true}); ['kjor-polse','gard-maake','husEtasje1'].forEach(RR.kjop); for (let i=0;i<3;i++) RR.nyMaaned(); RR.velg('gard-hode','maake'); const e=RR.evS(); e.tatt.torsk=1; e.kast=4; e.sma.ert='ferdig';
    RR.settStat({dyrest:{t:'Ta lånet og reis',kr:40000}}); RR.visSlutt(); });
  const sl=await tekst(); sant('slutten nevner måka, pølsebilen, huset, fangsten, småoppdraget og valget', [/måke på hodet/,/pølse på taket/,/tre etasjer/,/1 av 16 fangster/,/Ert nummer 214/,/Ta lånet og reis/].every(r=>r.test(sl)));
  sant('dyreste ja er pølsebilen', /Dyreste ja\s*Varebil med pølse på taket, 165 000 kr/i.test(sl)); sant('slutten viser hva som gjenstår', /Fangster.*1 av 16/.test(sl) && /Trinn på huset.*1 av 9/.test(sl)); sant('bare én vei ut heter det samme', await q.locator('#spillinner button',{hasText:'Lukk'}).count()===0);
  // Ny runde: ingenting skjer før du har sagt ja
  const foer=await q.evaluate(()=>RR.tilstand); await klikk('Ny runde'); await klikk('Nei, bli i byen'); const nei=await q.evaluate(()=>RR.tilstand); sant('nei til ny runde sletter ingenting', nei.gjort.length===foer.gjort.length && nei.formue===foer.formue);
  await q.evaluate(()=>{ RR.lukkAlt(); RR.visSlutt(); }); await klikk('Ny runde'); await klikk('Ja, slett'); await q.reload(); await q.click('#startknapp'); await q.waitForTimeout(300);
  const ny=await q.evaluate(()=>({t:RR.tilstand, maake:RR.gard.paa('hode'), strikk:RR.gard.har('strikk'), bil:RR.eier('kjor-polse'), hus:RR.eier('husEtasje1'), tatt:RR.evS().tatt.torsk, sma:RR.evS().sma.ert, merker:(RR.stat.merker||[]).length, runde:RR.stat.runde}));
  sant('ny runde: oppdrag, penger, bil og hus er borte', ny.t.gjort.length===0 && ny.t.formue===0 && !ny.t.harJobb && !ny.bil && !ny.hus && ny.t.mnd===0);
  sant('ny runde: klærne og samleboka er med, også etter omlasting', ny.maake==='maake' && ny.strikk && ny.t.kort.length===40 && ny.tatt===1 && ny.sma==='ferdig' && ny.merker>0 && ny.runde===2); sant('XP er det kortene ga', ny.t.xp===40*60+600);
  sant('ingen JavaScript-feil i ryddingen', jsfeil.length===0); if (jsfeil.length) console.log(jsfeil); await c.close();
}

console.log('\n=== SPAREMÅL, FAST TREKK OG VEIEN TIL DET MORSOMME ===');
{
  const q=await b.newPage({viewport:{width:1280,height:720}}), jsfeil=[]; q.on('pageerror',e=>jsfeil.push(e.message)); const url=process.env.RR_URL||('file://'+__dirname+'/index.html');
  await q.goto(url); await q.evaluate(()=>RR.nullstill()); await q.reload(); await q.evaluate(()=>{ RR.start(); RR.lukkAlt(); }); await q.waitForTimeout(650); await q.evaluate(()=>{ RR.lukkAlt(); RR.liv(false); RR.sett({harJobb:true,kontanter:41250}); });
  const chip=()=>q.evaluate(()=>{ const e=document.getElementById('maal'); return getComputedStyle(e).display==='none'?'':e.textContent.trim(); });
  sant('uten mål er det ikke noe ekstra felt øverst', await chip()==='');
  // Hver vare som koster noe, kan bli et mål, i sin egen butikk
  const alle=await q.evaluate(()=>{ RR.sett({kontanter:0}); const ut=Object.keys(RR.VARER).filter(id=>!RR.mlBoks(id)||!/Jeg sparer til denne/.test(RR.mlBoks(id).textContent)); RR.sett({kontanter:41250}); return ut; });
  sant('alt som kan kjøpes, har knappen «Jeg sparer til denne»'+(alle.length?': '+alle:''), alle.length===0);
  for (const [navn,aapne,id] of [['tomta',()=>RR.kjorButikk(),'kjor-polse'],['leiligheten',()=>{ RR.aapneMinispill('hus-leilighet',RR.HUS.leilighet); document.querySelector('[data-bolig=ute]').click(); },'husEtasje1'],['Butikken',()=>RR.aapneMinispill('hus-butikk',RR.HUS.butikk),'liv-bil']]){
    await q.evaluate(aapne); await q.click('[data-maal="'+id+'"] button'); sant('målet kan velges i '+navn, await q.evaluate(id=>RR.stat.maal.id===id && RR.mlS().id===id,id)); await q.evaluate(()=>RR.lukkAlt()); }
  await q.evaluate(()=>RR.gard.proverom()); await q.click('.gard-plagg:has-text("Krone")'); await q.evaluate(()=>{ RR.sett({kontanter:3000}); }); await q.click('.gard-plagg:has-text("Krone")'); await q.click('[data-maal="gard-krone"] button');
  sant('… og i prøverommet, og det er bare ett mål om gangen', await q.evaluate(()=>RR.mlS().id==='gard-krone')); await q.evaluate(()=>RR.lukkAlt());
  await q.evaluate(()=>{ RR.mlSett({id:'kjor-polse',naadd:false}); RR.sett({kontanter:62700}); }); await q.waitForTimeout(100);
  sant('feltet viser navn og prosent ('+await chip()+')', /Sparemål: Pølsebil38 %/.test(await chip()));
  await q.click('#maal'); const t1=await q.textContent('#spillinner');
  const fas=await q.evaluate(()=>Math.ceil((165000-62700)/(RR.F.lonnsskatt(RR.tilstand.bruttoAar).netto/12-RR.tilstand.utgiftNaa)));
  sant('trykk på feltet forklarer: mangler, '+fas+' måneder og alternativet', /102\s?300 kr/.test(t1) && t1.includes(fas+' måneder') && /I indeksfond i 30 år/.test(t1));
  sant('… uten nedtelling eller mas', !/skynd|dager på rad|før det er for sent/i.test(t1));
  await q.click('#spillinner button:has-text("Bruktbiltomta")'); sant('snarveien åpner butikken', await q.evaluate(()=>RR.tilstand.mAapen==='bruktbil')); await q.evaluate(()=>RR.lukkAlt());
  // Når du har råd: én feiring, og én til når den er din
  await q.waitForTimeout(2800); await q.evaluate(()=>RR.sett({kontanter:166000})); await q.waitForTimeout(250);
  sant('du får vite det når du har råd', /DU HAR RÅD!Pølsebil/.test(await q.textContent('#banner')) && /✓ du har råd/.test(await chip()));
  await q.evaluate(()=>RR.sett({kontanter:1000})); await q.waitForTimeout(2900); await q.evaluate(()=>{ document.querySelector('#banner .b1').textContent=''; RR.sett({kontanter:166000}); }); await q.waitForTimeout(250);
  sant('… men bare én gang', !/DU HAR RÅD/.test(await q.textContent('#banner .b1')));
  await q.click('#maal'); await q.click('#spillinner button:has-text("Til kassa")'); await q.keyboard.press('Enter'); await q.waitForTimeout(100);
  sant('snarveien setter fokus på kjøpsknappen', await q.evaluate(()=>RR.eier('kjor-polse') && RR.tilstand.kontanter===1000 && RR.mlS().id===null));
  await q.evaluate(()=>RR.lukkAlt()); await q.waitForTimeout(250); sant('kjøpet feires når du er ute igjen, og feltet blir borte', /NÅ ER DEN DIN/.test(await q.textContent('#banner')) && await chip()==='');
  const sop=await q.evaluate(()=>{ const ut=[]; for (const m of ['x',7,null,[1],{id:'__proto__'},{id:'constructor'},{id:'kjor-polse'},{id:{},naadd:'ja',med:1},{id:'liv-dyrleilighet'},{id:'gard-krone',med:'nei',naadd:3}]){ RR.settStat({maal:m}); RR.hudRute('maal'); if (/NaN|undefined|\[object/.test(RR.minispillTekst()+document.getElementById('maal').textContent)||!Number.isFinite(RR.blirStaaende())) ut.push(JSON.stringify(m)); RR.lukkAlt(); } RR.settStat({maal:null}); return ut; });
  sant('søppel i stat.maal gir ikke rusk'+(sop.length?': '+sop:''), sop.length===0);

  // Fast trekk: rekkefølgen, og at ingenting forsvinner
  const tp=await q.evaluate(()=>{ const f=(ledig,buffer,gjeld,fond)=>{ const r=RR.F.trekkplan({ledig,buffer,gjeld,fond,liten:20,full:60}); return [r.buffer,r.gjeld,r.fond,r.igjen].join(' '); }; return [f(10,0,50,true),f(40,0,50,true),f(100,0,50,true),f(200,0,50,true),f(200,0,50,false),f(-5,0,50,true),f(30,60,0,true)]; });
  sant('trekket går til liten buffer, gjeld, resten av bufferen, fond ('+tp.join(' · ')+')', tp.join()==='10 0 0 0,20 20 0 0,50 50 0 0,60 50 90 0,60 50 0 90,0 0 0 0,0 0 30 0');
  const g=await q.evaluate(()=>{ RR.loesAlle(); RR.lukkAlt(); const ut={storst:Math.max(...RR.UFORUTSETT.map(x=>x.maks)),utg:RR.tilstand.utgiftNaa,rad:[],sum:[]};
    RR.sett({kontanter:5000,buffer:0,portefolje:0,innskutt:0,gjeld:48000}); RR.settStat({trekk:'fond',staar:5000,maal:null});
    for (let i=0;i<30;i++){ const a=RR.tilstand, h=RR.nyMaaned(), c=RR.tilstand; ut.rad.push([c.buffer,c.gjeld,c.portefolje,a.portefolje]); ut.sum.push(Math.abs(c.formue-a.formue-h.filter(x=>!/^Lønnsvekst/.test(x.t)).reduce((s,x)=>s+x.v,0))); } return ut; });
  sant('den lille bufferen dekker det største vanlige uhellet', g.utg>=g.storst);
  sant('trekket kjøper aldri fond mens du har dyr gjeld', g.rad.every(([,gj,p])=>gj<1||p===0) && g.rad[0][1]<50000 && g.rad.at(-1)[1]===0 && g.rad.at(-1)[2]>0);
  sant('månedens poster summerer til endringen i formuen (største avvik '+Math.max(...g.sum).toFixed(4)+' kr)', Math.max(...g.sum)<.01);
  const kv=await q.evaluate(()=>{ RR.sett({kontanter:5000,buffer:0,portefolje:0,innskutt:0,gjeld:9000}); const f=RR.tilstand; RR.settStat({ko:['C'],ubesvart:null}); RR.visKvartal(); const e=RR.tilstand, t=document.querySelector('.trekklinje').textContent.replace(/\s/g,''); RR.lukkAlt(); RR.settStat({ubesvart:null}); return {t,b:Math.round(e.formue-f.formue)}; });
  sant('kvartalsruta sier hva trekket flyttet ('+kv.t+')', /tilbufferen/.test(kv.t) && /nedpågjelda/.test(kv.t));
  // Å slå på trekket: du blir spurt om beløpet først
  await q.evaluate(()=>{ RR.settStat({trekk:'konto',staar:undefined,maal:{id:'gard-krone'}}); RR.sett({kontanter:9000,gjeld:0}); RR.trekkRute(()=>RR.lukkAlt()); }); await q.click('[data-trekk=fond]');
  const sp1=await q.evaluate(()=>({trekk:RR.stat.trekk,staar:RR.stat.staar,av:document.querySelector('[data-slaapaa]').disabled,maal:document.querySelector('[data-staarmaal]').getAttribute('aria-pressed'),fokus:!!document.activeElement.dataset.staar}));
  sant('trekket slås ikke på før du har valgt et beløp, og sparemålet er foreslått', sp1.trekk==='konto' && sp1.staar===undefined && sp1.av && sp1.maal==='true' && sp1.fokus);
  await q.click('[data-staar="25000"]'); await q.click('[data-slaapaa]');
  const sp2=await q.evaluate(()=>{ const ut={t:RR.stat.trekk,s:RR.blirStaaende()}; RR.lukkAlt(); RR.sett({kontanter:90000,buffer:300000}); RR.nyMaaned(); ut.k=RR.tilstand.kontanter; RR.kjop('gard-krone'); ut.etter=RR.blirStaaende(); return ut; });
  sant('etterpå blir beløpet og prisen på målet stående, og bare beløpet når den er kjøpt', sp2.t==='fond' && sp2.s===40000 && Math.abs(sp2.k-40000)<1 && sp2.etter===25000);

  // Småoppdragene: merket, og eget valg øverst
  await q.evaluate(()=>RR.nullstill()); await q.reload(); await q.evaluate(()=>{ RR.start(); RR.lukkAlt(); RR.liv(false); }); await q.waitForTimeout(600); await q.evaluate(()=>RR.lukkAlt());
  const ledig=()=>q.evaluate(()=>RR.FOLK.filter(RR.mlLedig).map(p=>p.id).join());
  sant('fra start har Vera og Primus et merke, og ingen med hovedoppdrag', await ledig()==='vera,primus');
  await q.evaluate(()=>{ RR.loesOppdrag('A'); }); const foerB=await ledig(); await q.evaluate(()=>{ RR.loesOppdrag('B'); RR.loesOppdrag('Q'); RR.lukkAlt(); RR.tilFigur('halvard'); });
  sant('Halvard får det når B og Q er løst: hovedoppdrag går foran', !/halvard/.test(foerB) && /halvard/.test(await ledig())); await q.waitForTimeout(120);
  sant('stripa sier det med ord', /småoppdrag/.test(await q.evaluate(()=>RR.hintTekst())));
  const valg=await q.evaluate(()=>{ RR.handle(); for (let i=0;i<9&&!RR.dialogValg().length;i++) RR.handle(); const v=RR.dialogValg(); RR.lukkAlt(); return v; });
  sant('småoppdraget står øverst, over «Ta B om igjen»', /^Småoppdrag/.test(valg[0]) && /Ta B om igjen/.test(valg[1]));
const tips=await q.evaluate(()=>['A','B','C','D'].map(id=>{ RR.settStat({ko:[id],ubesvart:null}); RR.visKvartal(); const foer=!!document.querySelector('.mltips'); document.querySelector('[data-liv=b]').click(); const e=document.querySelector('.mltips'), r=e&&e.getBoundingClientRect(); const ut=[foer,e?e.textContent:'',!e||r.top>=0&&r.bottom<innerHeight-60]; RR.lukkAlt(); return ut; }));
  sant('Solveig nevner prøverommet, Halvard bruktbiltomta og Gro kaia, etter svaret, og det synes', /Prøverommet/.test(tips[0][1]) && /Bruktbiltomta/.test(tips[1][1]) && /kaia/.test(tips[2][1]) && !tips[3][1] && tips.every(x=>!x[0]&&x[2]));
  const m=await b.newPage({viewport:{width:360,height:640},hasTouch:true,isMobile:true}); await m.goto(url);
  const smal=await m.evaluate(async()=>{ RR.start(); const ut=[]; for (const id of ['gard-grevling','kjor-sparkesykkel','husEtasje2']){ RR.lukkAlt(); RR.sett({harJobb:true,kontanter:3700,gjeld:48000}); RR.mlSett({id}); await new Promise(f=>setTimeout(f,150)); const g=x=>document.getElementById(x).getBoundingClientRect(); ut.push([Math.round(g('maal').right-g('minimap').left),Math.round(g('hud').height)]); } return ut; });
  sant('på 360 px holder feltet seg unna minikartet, og HUD-en er høyst fire rader ('+smal.join(' · ')+')', smal.every(([x,h])=>x<=0&&h<=135)); await m.close();
  sant('ingen JavaScript-feil i sparemålet', jsfeil.length===0); if (jsfeil.length) console.log(jsfeil); await q.close();
}

console.log('\n=== TEGNINGEN HAR HODEPLASS ===');
// Alt det nye koster noe. Budsjettet ved 60 fps er 16,7 ms.
{
  const m=await p.evaluate(()=>{
    const ut=[];
    for (const s of RR.SONER){
      RR.lukkAlt(); RR.flyttTil(s.x+s.w/2, s.y+s.h/2);
      RR.settDogn(0.42); const dag=RR.maalTegning(30);
      RR.settDogn(0.03); const natt=RR.maalTegning(30);
      ut.push({navn:s.navn, dag, natt});
    }
    return ut;
  });
  const verst=m.reduce((a,x)=>Math.max(a,x.dag,x.natt),0);
  m.forEach(x=>console.log('      '+x.navn.padEnd(20)+'dag '+x.dag.toFixed(2)+
    ' ms · natt '+x.natt.toFixed(2)+' ms'));
  console.log('    tyngste ramme: '+verst.toFixed(2)+' ms av 16,7 — hodeplass ×'+(16.7/verst).toFixed(0));
  sant('tyngste tegning er under 4 ms', verst<4);
  sant('det er minst fire ganger hodeplass igjen', 16.7/verst>4);
  await p.evaluate(()=>RR.settDogn(0.42));
}

console.log('\n=== LØST OPPDRAG A, MEN IKKE ANSATT (playtest F1) ===');
// Fra 2026-12-23 gjør oppdrag A deg ansatt (test-oppdrag.js). Hintet er til for eldre lagringer,
// der A er løst mens ansettelsen lå bak «Ta jobben» inne i BYGNINGEN. Da står harJobb=false, og før
// 2026-08-17 var hintstripa da helt tom: målt 12 månedsskift med kontanter, gjeld
// og formue 0 → 0. Denne sjekken dekker BEGGE tilstander, for et hint som alltid
// vises er like ubrukelig som et som aldri vises.
{
  // (60,60) er verifisert tomt — ingen bygning, figur eller gjenstand i nærheten,
  // så hintet som måles er nettopp det som ellers ville vært den tomme strengen.
  const TOMT=[60,60];
  await p.evaluate(()=>{ RR.lukkAlt(); RR.nullstill(); });
  await p.evaluate(xy=>{ RR.flyttTil(xy[0],xy[1]); RR.sett({harJobb:false}); },TOMT);
  await p.waitForTimeout(200);
  const foer=await p.evaluate(()=>RR.hintTekst());
  sant('uten oppdrag A løst er stripa tom (hintet maser ikke fra start)', foer==='');

  await p.evaluate(xy=>{ RR.loesOppdrag('A'); RR.sett({harJobb:false});
                         RR.flyttTil(xy[0],xy[1]); },TOMT);
  // Hintet settes i spill-løkka (rAF), så vent på det, men høyst 3 s: dukker det aldri opp,
  // feiler sjekkene under som før. Målt 12.11: 5 av 25 HTTP-kjøringer ga tom streng her fordi
  // intro-dialogen fra siste start() åpnet seg (seksjonen nås 517–557 ms etter start(), dialogen
  // kommer etter 500), og en åpen dialog tømmer hintstripa. Den tomme strengen i CI 18.10 ble
  // tilskrevet en kald runner; det er trolig samme kappløp. Rettet der dialogen lukkes, over.
  await p.waitForFunction(()=>/JOBBSENTERET/i.test(RR.hintTekst()),null,{timeout:3000}).catch(()=>{});
  const under=await p.evaluate(()=>RR.hintTekst());
  sant('A løst + ikke ansatt → hintet peker mot Jobbsenteret',
       /JOBBSENTERET/i.test(under));
  sant('hintet nevner knappen som faktisk ansetter deg', /Ta jobben/i.test(under));

  await p.evaluate(xy=>{ RR.sett({harJobb:true}); RR.flyttTil(xy[0],xy[1]); },TOMT);
  await p.waitForTimeout(200);
  const etter=await p.evaluate(()=>RR.hintTekst());
  sant('når du ER ansatt forsvinner hintet igjen', etter==='');
  console.log('    (hint ved A løst + uten jobb: '+JSON.stringify(under.slice(0,60))+'…)');

  // Hintet skal aldri overstyre et nærmere mål — ellers skjuler det navigasjonen.
  await p.evaluate(()=>{ RR.sett({harJobb:false}); RR.gaaTil('bank'); });
  await p.waitForTimeout(200);
  const vedBygg=await p.evaluate(()=>RR.hintTekst());
  sant('står du ved en bygning vinner bygningshintet', !/Ta jobben/i.test(vedBygg));
  await p.evaluate(()=>{ RR.nullstill(); RR.sett({harJobb:true}); });
}

console.log('\n=== VEIVISEREN: KARTET, MENYEN OG FIGURENE SIER DET SAMME ===');
{
  await p.evaluate(()=>{ RR.lukkAlt(); RR.nullstill(); });
  await p.reload();
  await p.evaluate(()=>RR.start());
  await p.waitForFunction(()=>RR.tilstand.dAapen,null,{timeout:3000}).catch(()=>{});
  await p.evaluate(()=>RR.lukkAlt());
  const f=await p.evaluate(()=>{ const r=i=>document.getElementById(i).getBoundingClientRect();
    return {kart:r('minimap').bottom, boks:r('oppdragsboks').top, meny:r('pauseknapp').width}; });
  sant('oppdragsboksen dekker ikke minikartet på PC ('+f.kart+' / '+f.boks+')', f.boks>=f.kart);
  sant('menyknappen er synlig på PC', f.meny>0);
  await p.click('#pauseknapp');
  sant('den åpner menyen', await p.evaluate(()=>RR.tilstand.pause));
  await p.keyboard.press('Escape'); await p.keyboard.press('Space'); await p.waitForTimeout(80);
  sant('mellomrom etterpå åpner den ikke igjen', !(await p.evaluate(()=>RR.tilstand.pause)));
  // Gro og Bente har to oppdrag hver. De tilbød det gamle om igjen mens boksen viste til det nye.
  await p.evaluate(()=>RR.lukkAlt());
  for (const id of await p.evaluate(()=>RR.OPPDRAG.map(o=>o.id))){
    const fig=await p.evaluate(i=>{ const o=RR.OPPDRAG.find(x=>x.id===i); RR.lukkAlt();
      return RR.FOLK.find(x=>x.id===o.figur).skjul ? null : o.figur; },id);
    if (fig){
      const tilbud=await p.evaluate(g=>{ RR.tilFigur(g); RR.handle();
        for (let i=0;i<9 && !RR.dialogValg().length;i++) RR.handle(); return RR.dialogValg()[0]||''; },fig);
      sant(fig+' tilbyr oppdrag '+id+' når det er neste («'+tilbud.slice(0,40)+'»)', tilbud.indexOf('('+id+':')>=0);
    }
    await p.evaluate(i=>{ RR.lukkAlt(); RR.loesOppdrag(i); },id);
  }
  const tapt=await p.evaluate(()=>RR.OPPDRAG.filter(o=>{ const f=RR.FOLK.find(x=>x.id===o.figur); if (f.skjul) return false; RR.lukkAlt(); RR.tilFigur(f.id); RR.handle();
    for (let i=0;i<14 && !RR.dialogValg().length;i++) RR.handle(); const v=RR.dialogValg(); RR.lukkAlt(); return !v.includes('Ta '+o.id+' om igjen'); }).map(o=>o.id));
  sant('hvert løst oppdrag kan tas om igjen hos figuren sin', tapt.length===0, tapt.join());
  await p.evaluate(()=>RR.sett({xp:400}));
  await p.waitForTimeout(600);                   // bredden er animert (0,4 s)
  sant('XP-stolpen synes', await p.evaluate(()=>document.getElementById('xpfill').getBoundingClientRect().width>1));
}

console.log('\n=== BYEN GJØR DET SKJERMENE SIER ===');
{
  await p.evaluate(()=>{ RR.lukkAlt(); RR.nullstill(); }); await p.reload();
  await p.evaluate(()=>RR.start());
  await p.waitForFunction(()=>RR.tilstand.dAapen,null,{timeout:3000}).catch(()=>{});
  const hus=id=>p.evaluate(i=>{ RR.lukkAlt(); RR.aapneMinispill('hus-'+i,RR.HUS[i]); return RR.minispillTekst().replace(/\u00a0/g,' '); },id);
  const knapp=re=>p.evaluate(r=>{ const k=[...document.querySelectorAll('#spillinner button')].find(x=>new RegExp(r).test(x.textContent)); if (!k) return false; k.click(); return true; },re);
  const formue=()=>p.evaluate(()=>RR.tilstand.formue);

  let t=await hus('jobb');
  sant('Jobbsenteret røper ikke svarene i oppdrag A', !/Utbetalt|33,60/.test(t) && /ikke det du får/.test(t));
  await knapp('Ta jobben'); t=await hus('jobb');
  sant('heller ikke etter at du er ansatt', !/Netto|Marginal|marginal/.test(t));
  await p.evaluate(()=>{ RR.lukkAlt(); RR.loesOppdrag('A'); }); t=await hus('jobb');
  sant('etter oppdrag A står hele slippen der', /Netto/.test(t) && /Marginalskatt/.test(t));

  // BSU: 27 500 i året, ikke én gang i hele spillet
  await p.evaluate(()=>RR.sett({kontanter:400000}));
  const spar=async id=>{ await hus(id); await p.evaluate(()=>{ const s=document.querySelector('#spillinner input[type=range]'); if (s){ s.value=s.max; s.dispatchEvent(new Event('input')); } }); return knapp('Flytt brukskonto'); };
  const S=await p.evaluate(()=>RR.SATSER);
  for (const [id,maks] of [['bsu',S.bsuMaks],['ips',S.ipsMaks]]){
    const f0=await p.evaluate(()=>RR.tilstand.kontanter); await spar(id);
    const brukt=f0-await p.evaluate(()=>RR.tilstand.kontanter);
    sant(id+': hele årets ramme på '+maks+' kan brukes', brukt>0 && brukt<=maks && brukt>maks*0.7);
    sant(id+': resten av året sier skjermen at rammen er brukt', /åpner igjen i januar/.test(await hus(id)) && !(await spar(id)));
  }
  await p.evaluate(()=>{ RR.lukkAlt(); for (let i=0;i<12;i++) RR.nyMaaned(); });
  sant('neste år kan du spare i BSU igjen', await spar('bsu'));
  sant('og i IPS', await spar('ips'));
  await p.evaluate(()=>RR.lukkAlt());

  // Buffer får rente; forsikring koster penger og dekker noe; ingen bil, ingen bil på verksted
  const loep=o=>p.evaluate(async o=>{ RR.lukkAlt(); RR.settMnd(0);
    RR.sett({kontanter:3e6,buffer:0,portefolje:0,gjeld:0}); const sett=new Set(); let vann=[], premie;
    if (o.buffer) RR.sett({buffer:o.buffer});
    const u0=RR.tilstand.utgiftNaa;
    for (let i=0;i<o.mnd;i++) RR.nyMaaned().forEach(h=>{ sett.add(h.t); if (/^Vannskade/.test(h.t)) vann.push([h.t,Math.round(-h.v)]); });
    return {navn:[...sett],vann,buffer:RR.tilstand.buffer,u0}; },o);
  const r=await loep({mnd:1,buffer:100000});
  const mr=S.innskuddsrente*(1-S.alminnelig)/12;
  sant('bufferen får rente etter skatt ('+Math.round(r.buffer)+' kr etter en måned)', Math.abs(r.buffer-100000*(1+mr))<1);
  const uten=await loep({mnd:900});
  sant('uten bil kommer ikke bilen på verksted', !uten.navn.some(n=>/Bilen/.test(n)) && uten.navn.some(n=>/Tannlegen/.test(n)));
  sant('uten forsikring koster en vannskade 15 000 kr eller mer', uten.vann.length>0 && uten.vann.every(v=>/uten forsikring/.test(v[0]) && v[1]>=15000));
  t=await hus('forsikring');
  sant('forsikringen sier hva den koster og hva den i snitt dekker', /320 kr/.test(t) && /235 kr i måneden/.test(t));
  await p.evaluate(()=>RR.settMnd(0)); const foer=await p.evaluate(()=>RR.tilstand.utgiftNaa);
  await knapp('Kjøp innboforsikring');
  sant('premien kommer på de faste utgiftene', Math.abs(await p.evaluate(()=>RR.tilstand.utgiftNaa)-foer-320)<0.01);
  const med=await loep({mnd:900});
  sant('med forsikring betaler du egenandelen', med.vann.length>0 && med.vann.every(v=>/egenandel/.test(v[0]) && v[1]===4000));

  // Markedet: samme måneder kom om igjen ved hver omlasting
  const avk=async()=>{ await p.evaluate(()=>{ RR.lukkAlt(); RR.sett({kontanter:1e5}); RR.lukkMinispill(); }); await p.reload();
    return p.evaluate(()=>{ RR.start(); const u=[]; for (let i=0;i<6;i++) u.push(RR.markedSteg().toFixed(5)); for (let i=0;i<6;i++) RR.nyMaaned(); RR.lukkMinispill(); return u.join(); }); };
  sant('markedet spiller ikke de samme månedene etter omlasting', await avk()!==await avk());

  t=await hus('kafe'); const pst=[...t.matchAll(/([\d,]+) % i året over (\d+) år\. Prisveksten nå er ([\d,]+) %/g)][0];
  sant('kaffeprosenten stemmer med årene og med prisveksten', !!pst && Math.abs(parseFloat(pst[1].replace(',','.'))-parseFloat(pst[3].replace(',','.')))<0.1 &&
    Math.abs(12*Math.pow(1+parseFloat(pst[1].replace(',','.'))/100,+pst[2])-52)<0.6);

  t=await hus('visning'); const rad=await p.evaluate(()=>[...document.querySelectorAll('#spillinner tr')].filter(r=>/^Å eie er/.test(r.textContent)).map(r=>[...r.cells].slice(1).map(c=>(c.textContent.includes('−')?-1:1)*+c.textContent.replace(/\D/g,'')))[0]);
  const ord=d=>Math.abs(d)<1000?/omtrent like dyrt/:(d>0?/dyrere i måneden/:/billigere i måneden/);
  sant('eie mot leie vises for to nivåer på prisveksten ('+rad+')', rad.length===2 && rad[0]>rad[1]);
  const setn=t.split('Holder prisveksten seg'); sant('teksten følger tallene', ord(rad[0]).test(setn[0].slice(-120)) && ord(rad[1]).test(setn[1].slice(0,120)));
  sant('ingen viser til den opphevede lotteriloven', !/lotteriloven/.test(await p.evaluate(()=>document.documentElement.innerHTML)));

  // Grafene: første siffer på y-aksen ble kuttet, og på telefon var akseteksten 4,4 px
  await p.evaluate(()=>{ window.__tekst=[]; const f=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(s,x,y){ if (this.canvas.classList.contains('graf')){ const w=this.measureText(s).width, a=this.textAlign;
      const v=a==='right'?x-w:a==='center'?x-w/2:x, m=this.getTransform().a; __tekst.push({s:String(s),v,h:v+w,W:this.canvas.width/m,px:parseFloat(this.font.match(/([\d.]+)px/)[1])*this.canvas.clientWidth*m/this.canvas.width}); }
      return f.apply(this,arguments); }; });
  // Siste runde bytter til en bred skrift, som på Linux og noen Android-telefoner: der stakk et langt serienavn ut.
  for (const [w,h,bred] of [[1440,900],[390,844],[390,844,true]]){
    await p.setViewportSize({width:w,height:h}); await p.evaluate(x=>{ __tekst.length=0; if (!x) return;
      const d=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'font');
      Object.defineProperty(CanvasRenderingContext2D.prototype,'font',{get:d.get,set(v){ d.set.call(this,v.replace(/-apple-system.*$/,'Verdana,"DejaVu Sans",sans-serif')); }}); },bred);
    for (const id of ['D','F','I','J','N']) await p.evaluate(i=>{ RR.lukkAlt(); RR.aapneMinispill(i,RR.MINI[i]); },id);
    await p.evaluate(()=>{ const s=[...document.querySelectorAll('#spillinner input[type=range]')][0]; s.value=s.max; s.dispatchEvent(new Event('input')); });
    const g=await p.evaluate(()=>({n:__tekst.length,ute:__tekst.filter(t=>t.v<0||t.h>t.W+.5).map(t=>t.s),liten:Math.min(...__tekst.map(t=>t.px))}));
    sant('graftekst på '+w+' px'+(bred?' med bred skrift':'')+': '+g.n+' tekster, ingen utenfor, minst '+g.liten.toFixed(1)+' px', g.n>20 && !g.ute.length && g.liten>=10.9);
    if (g.ute.length) console.log('      utenfor: '+g.ute.slice(0,6).join(' | '));
  }
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== TILBAKEKNAPPEN LUKKER DET SOM ER ÅPENT ===');
{
  const q=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true}); const url=process.env.RR_URL||('file://'+__dirname+'/index.html');
  await q.goto(url.replace('index.html','laerer.html')); await q.goto(url); await q.tap('#startknapp');
  await q.waitForFunction(()=>RR.tilstand.dAapen,null,{timeout:3000}).catch(()=>{});
  await q.evaluate(()=>{ RR.lukkAlt(); RR.aapneMinispill('A',RR.MINI.A); });
  await q.goBack(); await q.waitForTimeout(150);
  sant('tilbake i et oppdrag gir byen, ikke forrige side', await q.evaluate(()=>!!window.RR && RR.tilstand.kjorer && !RR.tilstand.mAapen));
  await q.tap('#ctl [data-t=meny]'); await q.waitForTimeout(100); await q.goBack(); await q.waitForTimeout(150);
  sant('tilbake i menyen lukker menyen', await q.evaluate(()=>RR.tilstand.kjorer && !RR.tilstand.pause));
  await q.goBack(); await q.waitForTimeout(150);
  sant('tilbake i byen åpner menyen', await q.evaluate(()=>RR.tilstand.pause));
  await q.goBack(); await q.waitForTimeout(300);
  sant('og en gang til går ut', !/\/(index\.html)?$/.test(q.url()));
  await q.close();
}

console.log('\n=== NYTTÅR FØR SATSENE ER BYTTET ===');
{
  const q=await b.newPage(); const aar=await p.evaluate(()=>RR.SATSER.aar), url=process.env.RR_URL||('file://'+__dirname+'/index.html');
  const satser=async()=>{ await q.goto(url); return q.evaluate(()=>{ RR.start(); RR.vekslePause(); [...document.querySelectorAll('#pause .fane button')].find(x=>/Satser/.test(x.textContent)).click(); return document.getElementById('pauseinner').textContent; }); };
  await q.clock.setFixedTime(new Date(aar+'-06-15T12:00:00Z')); sant('samme år: ingen advarsel', !/ikke oppdatert for/.test(await satser()));
  await q.clock.setFixedTime(new Date((aar+1)+'-01-10T12:00:00Z')); sant('nytt år: spillet sier at satsene er fjorårets', (await satser()).includes('Spillet er ikke oppdatert for '+(aar+1)+' ennå'));
  await q.close();
}

await b.close();
console.log('\n'+'='.repeat(58));
console.log(feil? ('✗ '+feil+' feil av '+(ok+feil)) : ('✓ alle '+ok+' sjekker OK'));
process.exit(feil?1:0);
})();
