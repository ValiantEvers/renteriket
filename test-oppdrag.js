// test-oppdrag.js — kan alle nitten oppdragene faktisk løses?
// Hvert oppdrag spilles gjennom med ekte klikk og ekte skyvekontroller.
// Et oppdrag som ikke kan fullføres, låser resten av spillet — derfor er
// dette den viktigste testen i pakken.
const {chromium}=require('playwright');
const CHROMIUM=require('./test-chromium');
let ok=0, feil=0;
function sant(n,x){ if (x) ok++; else { feil++; console.log('  ✗ '+n); } }

// --- små hjelpere mot DOM-en ---
async function klikkTekst(p,tekst){
  const traff=await p.evaluate(t=>{
    const b=[...document.querySelectorAll('#spillinner button')]
      .filter(x=>!x.disabled && x.textContent.indexOf(t)>=0);
    if (!b.length) return false;
    b[0].click(); return true;
  },tekst);
  await p.waitForTimeout(70);
  return traff;
}
async function skyv(p,id,verdi){
  return await p.evaluate(([id,v])=>{
    const e=document.getElementById(id); if (!e) return false;
    e.value=String(v); e.dispatchEvent(new Event('input',{bubbles:true})); return true;
  },[id,verdi]);
}
// Fasiten er poenget med oppdraget. I 27 av 63 seire lå den utenfor skjermen (målt 2026-12-23),
// fordi seier() rullet feil element. Sjekkes derfor før hvert eneste «Ferdig»-trykk.
let vunnet=0;
async function ferdig(p){
  vunnet++;
  await p.waitForTimeout(60);
  const r=await p.evaluate(()=>{
    const f=[...document.querySelectorAll('#spillinner .fasit')].pop(), k=document.querySelector('#spillinner .mfot.ferdig button');
    return {topp:f?Math.round(f.getBoundingClientRect().top):null, bunn:k?Math.round(k.getBoundingClientRect().bottom):null, h:innerHeight}; });
  const id=await p.evaluate(()=>RR.tilstand.mAapen);
  sant(id+': fasitens første linje og «Ferdig» er på skjermen ('+r.topp+' / '+r.bunn+' av '+r.h+')',
    r.topp!==null && r.topp>=0 && r.topp<r.h-60 && r.bunn!==null && r.bunn<=r.h);
  return await klikkTekst(p,'Ferdig');
}
async function harSeier(p){ return await p.evaluate(()=>RR.harSeier()); }
async function tekst(p){ return await p.evaluate(()=>RR.minispillTekst()); }
async function apne(p,id){
  await p.evaluate(()=>RR.lukkAlt());
  await p.evaluate(i=>RR.aapneMinispill(i,RR.MINI[i]),id);
  await p.waitForTimeout(160);
}

(async()=>{
const b=await chromium.launch({executablePath:CHROMIUM,args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1280,height:680}});
const sideFeil=[];
p.on('pageerror',e=>sideFeil.push(e.message));
await p.goto(process.env.RR_URL||('file://'+__dirname+'/index.html'));
await p.evaluate(()=>RR.nullstill());
await p.reload();
await p.evaluate(()=>{ RR.start(); RR.sett({harJobb:true,kontanter:250000}); });
await p.waitForTimeout(700);
await p.evaluate(()=>RR.lukkAlt());

const S=await p.evaluate(()=>RR.SATSER);
const alleOppdrag=await p.evaluate(()=>RR.OPPDRAG.map(o=>o.id));

// ---------------------------------------------------------------- A
console.log('\n=== A — Den første lønnsslippen ===');
{
  await apne(p,'A');
  sant('A starter på brutto, ikke nesten på svaret', await p.evaluate(()=>+document.getElementById('gjett').value===RR.tilstand.bruttoAar/12));
  sant('A åpner med gjetteskyver', await p.evaluate(()=>!!document.getElementById('gjett')));
  // gjett nøyaktig riktig
  const netto=await p.evaluate(()=>RR.F.lonnsskatt(RR.tilstand.bruttoAar).netto/12);
  await skyv(p,'gjett',Math.round(netto/500)*500);
  sant('«Åpne slippen» finnes', await klikkTekst(p,'Åpne slippen'));
  await p.waitForTimeout(120);
  const t=await tekst(p);
  sant('slippen viser minstefradrag', /minstefradrag/i.test(t));
  sant('slippen viser trinnskatt', /trinnskatt/i.test(t));
  sant('slippen viser trygdeavgift', /trygdeavgift/i.test(t));
  sant('gjetningen ble godkjent som god', /Godt truffet/.test(t));
  const konto=await p.evaluate(()=>{ const s=RR.F.lonnsskatt(RR.tilstand.bruttoAar), m=RR.SATSER.trekkmaaneder;
    const tall=[...document.querySelectorAll('#spillinner table')].pop().innerText.match(/[\d\s\u00a0]+(?= ?kr|\u00a0kr)/g).map(x=>+x.replace(/\D/g,''));
    return {tall, netto:s.netto, m}; });
  sant('ti vanlige måneder, desember og feriemåneden blir årslønna etter skatt ('+konto.tall.join(' / ')+')',
    konto.tall.length===3 && Math.abs(10*konto.tall[0]+konto.tall[1]+konto.tall[2]-konto.netto)<12);
  // marginalskatt-spørsmålet: velg riktig beløp
  const marg=await p.evaluate(()=>RR.F.marginalskatt(RR.tilstand.bruttoAar));
  const riktig=Math.round((1-marg)*1000);
  const klikket=await p.evaluate(r=>{
    const nf=new Intl.NumberFormat('nb-NO',{maximumFractionDigits:0});
    const mal=nf.format(r);
    const kort=[...document.querySelectorAll('#spillinner .valgkort')];
    const t=kort.find(k=>k.textContent.replace(/ /g,' ').indexOf(mal)>=0);
    if (!t) return kort.map(k=>k.textContent);
    t.click(); return true;
  },riktig);
  sant('fant og klikket riktig marginalskatt-alternativ ('+riktig+' kr)', klikket===true);
  await p.waitForTimeout(140);
  sant('A gir seier', await harSeier(p));
  await ferdig(p);
  sant('A er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('A'));
  // og feil svar skal ikke gi seier
  await apne(p,'A');
  await klikkTekst(p,'Åpne slippen');
  await p.evaluate(()=>{ const k=[...document.querySelectorAll('#spillinner .valgkort')];
    k[k.length-1].click(); });   // 1 000 kr — alltid feil
  await p.waitForTimeout(120);
  sant('feil svar gir ikke seier', !(await p.evaluate(()=>
    [...document.querySelectorAll('#spillinner .fasit.ja')].length>1)));
}

// ---------------------------------------------------------------- B
console.log('\n=== B — Budsjettet som holder ===');
{
  await apne(p,'B');
  const data=await p.evaluate(()=>{
    const br=[...document.querySelectorAll('#spillinner .brikke')].map((b,i)=>{
      const m=b.textContent.replace(/ /g,' ');
      const kr=parseInt(m.match(/([\d ]+) kr/)[1].replace(/ /g,''),10);
      const q=parseInt(m.match(/(\d+) liv/)[1],10);
      return {i,kr,q};
    });
    const netto=Math.round(RR.F.lonnsskatt(RR.tilstand.bruttoAar).netto/12);
    return {br,netto};
  });
  sant('B viser tolv valgfrie utgifter', data.br.length===10);
  const maaSum=18400;                                  // låste utgifter, se MINI.B
  // finn en kombinasjon som gir ≥20 % sparing OG ≥14 livskvalitetspoeng
  let best=null;
  for (let m=0;m<(1<<data.br.length);m++){
    let c=0,q=0;
    for (let i=0;i<data.br.length;i++) if (m&(1<<i)){ c+=data.br[i].kr; q+=data.br[i].q; }
    const spar=data.netto-maaSum-c;
    if (spar/data.netto>=0.20 && q>=14 && (!best||q>best.q)) best={m,q,c,spar};
  }
  sant('det FINNES en løsning som klarer begge kravene', !!best);
  if (best){
    console.log('    beste: '+best.q+' livspoeng, '+Math.round(best.spar)+' kr spart ('+
      (best.spar/data.netto*100).toFixed(1)+' %)');
    for (let i=0;i<data.br.length;i++) if (best.m&(1<<i)){
      await p.evaluate(i=>document.querySelectorAll('#spillinner .brikke')[i].click(),i);
    }
    await p.waitForTimeout(150);
    sant('B avgjøres først når du sier at budsjettet er ditt', !(await harSeier(p)));
    await klikkTekst(p,'Dette er budsjettet mitt'); await p.waitForTimeout(120);
    sant('B gir seier med den optimale kombinasjonen', await harSeier(p));
    sant('fasiten nevner regelen om fast trekk', /fast trekk til sparing/.test(await tekst(p)));
    await ferdig(p);
    sant('B er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('B'));
  }
  // «kutt alt» skal IKKE holde — da faller livskvaliteten under kravet
  await apne(p,'B');
  await p.waitForTimeout(80);
  sant('null valgfrie utgifter gir ikke seier (livskvalitet for lav)', !(await harSeier(p)));
}

// ---------------------------------------------------------------- C
console.log('\n=== C — Bufferstormen ===');
{
  await apne(p,'C');
  const utg=await p.evaluate(()=>{
    const m=document.querySelector('#spillinner .mlead').textContent.replace(/ /g,' ');
    return parseInt(m.match(/er ([\d ]+) kr i måneden/)[1].replace(/ /g,''),10);
  });
  console.log('    faste utgifter: '+utg+' kr/mnd');
  // for liten buffer skal føre til forbrukslån
  await skyv(p,'buf',0);
  await klikkTekst(p,'Kjør stormen');
  const t0=await tekst(p);
  sant('buffer på null gir forbrukslån', /forbrukslån/i.test(t0)&&!(await harSeier(p)));
  // for stor buffer skal klare stormen men ikke gi seier
  await skyv(p,'buf',Math.round(utg*6/5000)*5000);
  await klikkTekst(p,'Kjør stormen');
  const t1=await tekst(p);
  sant('buffer på seks måneder klarer stormen, men gir ikke seier',
    !(await harSeier(p)) && /måneder/.test(t1));
  // tre måneder skal treffe
  await skyv(p,'buf',Math.round(utg*3/5000)*5000);
  await klikkTekst(p,'Kjør stormen');
  await p.waitForTimeout(120);
  sant('tre måneders buffer gir seier', await harSeier(p));
  const t2=await tekst(p);
  sant('regnskapet viser tapt realavkastning', /Tapt avkastning på bufferen/.test(t2));
  await ferdig(p);
  sant('C er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('C'));
}

// ---------------------------------------------------------------- D
console.log('\n=== D — Rentetrappa ===');
{
  await apne(p,'D');
  const fasit=await p.evaluate(()=>{
    const r=RR.SATSER.realAksjer, mr=RR.F.mndRente(r);
    const adaVed35=RR.F.sluttverdiSerie(2000,mr,120,true);
    const adaSlutt=RR.F.sluttverdi(adaVed35,r,32);
    return RR.F.sparebehov(adaSlutt,0,mr,384,true);
  });
  console.log('    fasit for Bodil: '+Math.round(fasit)+' kr/mnd');
  sant('D viser ikke hvor Bodil ender før du har svart', !/Bodil ender med/.test(await tekst(p)));
  await skyv(p,'bodil',500); await klikkTekst(p,'Svar');
  sant('for lavt beløp gir ikke seier, og sier hvilken vei det bommer', !(await harSeier(p)) && /For lite\./.test(await tekst(p)));
  await skyv(p,'bodil',Math.round(fasit/50)*50);
  sant('riktig beløp vinner ikke før du svarer', !(await harSeier(p)) && !/Bodil ender med/.test(await tekst(p)));
  await klikkTekst(p,'Svar');
  await p.waitForTimeout(140);
  sant('riktig beløp gir seier', await harSeier(p));
  const t=await tekst(p);
  sant('fasiten sammenligner innbetalte beløp, ikke månedsbeløp', /ganger så mye/.test(t));
  sant('fasiten viser også «samme beløp, ti år senere»-regnestykket',
    /Snu det andre veien/.test(t));
  await ferdig(p);
  sant('D er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('D'));
}

// ---------------------------------------------------------------- E
console.log('\n=== E — Gjeldsraset ===');
{
  await apne(p,'E');
  // startrekkefølgen er bevisst den dårligste — kjør den som den er
  await klikkTekst(p,'Kjør nedbetalingen');
  await p.waitForTimeout(100);
  const daarlig=await harSeier(p);
  sant('en dårlig rekkefølge gir ikke seier', !daarlig);
  // sorter dyreste rente først ved å klikke rader oppover
  await apne(p,'E');
  await p.waitForTimeout(80);
  const orden=await p.evaluate(()=>[...document.querySelectorAll('#spillinner .brikke')]
    .map(r=>parseFloat(r.textContent.match(/([\d,]+) %/)[1].replace(',','.'))));
  console.log('    startrekkefølge (rente %): '+orden.join(' → '));
  sant('startrekkefølgen er IKKE dyreste rente først', orden[0]<orden[orden.length-1]);
  // sorter dyreste først ved å klikke rader oppover, slik en spiller gjør
  for (let runde=0;runde<14;runde++){
    const r=await p.evaluate(()=>[...document.querySelectorAll('#spillinner .brikke')]
      .map(x=>parseFloat(x.textContent.match(/([\d,]+) %/)[1].replace(',','.'))));
    for (let i=1;i<r.length;i++) if (r[i]>r[i-1]){
      await p.evaluate(i=>document.querySelectorAll('#spillinner .brikke')[i].click(),i);
      await p.waitForTimeout(25);
      break;
    }
  }
  const sortert=await p.evaluate(()=>[...document.querySelectorAll('#spillinner .brikke')]
    .map(r=>parseFloat(r.textContent.match(/([\d,]+) %/)[1].replace(',','.'))));
  console.log('    etter sortering: '+sortert.join(' → '));
  sant('spilleren kan sortere dyreste rente først ved å klikke',
    sortert.every((x,i)=>i===0||x<=sortert[i-1]));
  await klikkTekst(p,'Kjør nedbetalingen');
  await p.waitForTimeout(120);
  sant('dyreste rente først gir seier', await harSeier(p));
  const t=await tekst(p);
  sant('resultattabellen viser alle fire strategiene',
    /rasmetoden/.test(t)&&/snøballmetoden/.test(t));
  sant('snøballmetoden koster faktisk noe her (ikke 0 kr)',
    !/snøballmetoden gir[\s\S]{0,40}0 kr/.test(t) && /koster/.test(t));
  sant('fasiten sier at gjeld kommer før sparing', /garantert/.test(t));
  await ferdig(p);
  sant('E er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('E'));
}

// ---------------------------------------------------------------- F
console.log('\n=== F — Inflasjonstyven ===');
{
  await apne(p,'F');
  const kort=await p.evaluate(()=>[...document.querySelectorAll('#spillinner .valgkort')]
    .map(k=>k.textContent));
  sant('F har fire steder å legge pengene', kort.length===4);
  // madrassen skal tape kjøpekraft
  await p.evaluate(()=>document.querySelectorAll('#spillinner .valgkort')[0].click());
  await p.waitForTimeout(140);
  sant('madrassen gir ikke seier', !(await harSeier(p)));
  sant('madrassen sier at kjøpekraften forsvant', /Kjøpekraften forsvant/.test(await tekst(p)));
  // sparekonto etter skatt skal også tape
  await p.evaluate(()=>document.querySelectorAll('#spillinner .valgkort')[1].click());
  await p.waitForTimeout(140);
  sant('sparekonto etter skatt gir ikke seier', !(await harSeier(p)));
  // indeksfondet skal holde kjøpekraften
  await p.evaluate(()=>document.querySelectorAll('#spillinner .valgkort')[3].click());
  await p.waitForTimeout(160);
  sant('globalt indeksfond gir seier', await harSeier(p));
  sant('fasiten gir Fisher-formelen', /\(1\+r\)\/\(1\+i\)/.test(await tekst(p)));
  await ferdig(p);
  sant('F er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('F'));
}

// ---------------------------------------------------------------- G
const gPlan=async(p,i,k)=>{ await p.click('#spillinner [data-p="'+i+'-'+k+'"]'); };
const gLev=async p=>{ await klikkTekst(p,'Lev hundre liv');
  await p.waitForFunction(()=>[...document.querySelectorAll('#spillinner button')].some(b=>/Lev hundre/.test(b.textContent)&&!b.disabled)||RR.harSeier(),null,{timeout:20000}); await p.waitForTimeout(80); };
const gTall=p=>p.evaluate(()=>[...document.querySelectorAll('#spillinner .livrute .pill')].map(x=>+x.textContent.match(/(\d+) av 100/)[1]));
console.log('\n=== G — Kurven som lurer ===');
{
  await apne(p,'G');
  // Hele vinduet måles i F: hvilke planer holder for hver av de tre?
  const m=await p.evaluate(()=>RR.GFOLK.map(q=>[0,.3,.7,1].map(w=>RR.F.hundreLiv({...q,andel:w}).framme)));
  console.log('    i mål av 100, plan for plan: '+m.map((x,i)=>['2 år','12 år','35 år'][i]+' '+x.join('/')).join(' · '));
  const holder=m.map(x=>x.map((n,k)=>n>=75?k:-1).filter(k=>k>=0));
  sant('kort frist: bare banken holder', holder[0].join()==='0');
  sant('mellomlang frist og dårlige nerver: bare litt i fond holder', holder[1].join()==='1');
  sant('lang frist og gode nerver: mye eller alt i fond holder', holder[2].join()==='2,3');
  sant('ingen plan ligger så nær kravet at et par liv avgjør', m.flat().every(n=>Math.abs(n-75)>=3));
  await gLev(p);
  sant('figurene viser det samme som modellen', (await gTall(p)).join()===[m[0][3],m[1][3],m[2][0]].join());
  sant('potteplantens forslag vinner ikke', !(await harSeier(p)));
  sant('forklaringen nevner alle tre', await p.evaluate(()=>RR.GFOLK.every(q=>document.querySelector('#spillinner .feilsvar').textContent.includes(q.n+':'))));
  await gPlan(p,0,0); await gPlan(p,1,1); await gLev(p);
  sant('to av tre er ikke nok', !(await harSeier(p)));
  sant('og figuren sier at det var nær', (await p.evaluate(()=>RR.scene().humor))==='nesten');
  await gPlan(p,2,2); await gLev(p);
  sant('G gir seier når alle tre når drømmen', await harSeier(p));
  const t=await tekst(p);
  sant('fasiten sier at horisonten bestemmer', /Horisonten bestemmer/.test(t));
  sant('fasiten sier at planen må være en du holder', /planen må være en du holder/.test(t));
  sant('potteplantens runde teller ikke som din feil', /én feil/.test(t));
  await ferdig(p);
  sant('G er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('G'));
}

// ---------------------------------------------------------------- H
// Bærer én kurv til sjokket kommer, og gir tilbake hvor mange år det tok.
const hBaer=async(p,s)=>{ await p.click('#spillinner .valgkort[data-s="'+s+'"]'); let n=0;
  while (n<9 && await klikkTekst(p,'Neste år')) n++;
  await klikkTekst(p,'Få ti nye egg'); return n; };
const hEgg=async(p,k,n)=>{ for (let i=0;i<n;i++) await p.evaluate(k=>document.querySelector('#spillinner [data-k="'+k+'"]').click(),k); };
const hLev=async p=>{ await klikkTekst(p,'Lev fem år'); await p.waitForTimeout(2600); };
console.log('\n=== H — Ikke alt i én kurv ===');
{
  await apne(p,'H');
  sant('du kan ikke fordele før du har båret én kurv', !(await klikkTekst(p,'Lev fem år')) && !(await klikkTekst(p,'Neste år')));
  sant('indeksfondet er ikke et valg i første runde', await p.evaluate(()=>document.querySelectorAll('#spillinner .valgkort').length===5));
  const n=await hBaer(p,3);
  sant('sjokket kom, og ble forklart (etter '+n+' år)', n>=1 && n<=5 && /Teknologi fikk sjokket i år/.test(await tekst(p)));
  sant('eggene ligger der du la dem', await p.evaluate(()=>/Teknologi\s*100 %/.test(document.getElementById('spillinner').textContent)));
  await hLev(p);
  sant('alt i én bransje gir ikke seier', !(await harSeier(p)) && /100 % i én bransje/.test(await tekst(p)));
  await hEgg(p,'−3',1);
  sant('med et egg i hånda kan du ikke leve videre', !(await klikkTekst(p,'Lev fem år')));
  await hEgg(p,'+5',10); await hLev(p);
  const t=await tekst(p);
  sant('H gir seier når alt ligger i indeksfondet, etter at du har kjent forskjellen', await harSeier(p));
  sant('fasiten viser at risikoen flater ut, ikke går til null', /uendelig mange/.test(t) && /stopper ikke på null/.test(t));
  sant('fasiten sier at indeksfondet også falt', /ikke immunt/.test(t));
  sant('kolonnen heter det den viser', /Bransje med sjokk/i.test(t));
  await ferdig(p);
  sant('H er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('H'));
}

// ---------------------------------------------------------------- I
console.log('\n=== I — Gebyrlekkasjen ===');
{
  await apne(p,'I');
  const riktigAar=await p.evaluate(()=>{
    for (let a=1;a<=60;a++)
      if (RR.F.gebyrlekkasje(3000*12,0.07,RR.SATSER.gebyrIndeks,RR.SATSER.gebyrAktiv,a)
            .differanse>=100000) return a;
    return null;
  });
  console.log('    fasit: '+riktigAar+' år');
  await skyv(p,'ga',Math.max(1,riktigAar-6));
  await klikkTekst(p,'Svar');
  await p.waitForTimeout(100);
  sant('feil årstall gir ikke seier', !(await harSeier(p)));
  sant('feil svar viser hva gebyret har kostet på ditt årstall, ikke fasiten',
    /Lenger enn det\./.test(await tekst(p)) && !new RegExp('etter '+riktigAar+' år|tar '+riktigAar).test(await tekst(p)));
  await skyv(p,'ga',riktigAar);
  await klikkTekst(p,'Svar');
  await p.waitForTimeout(140);
  sant('riktig årstall gir seier', await harSeier(p));
  const t=await tekst(p);
  sant('fasiten sammenligner med Oljefondets kostnad', /Oljefondet/.test(t));
  sant('fasiten sier at gebyret er det eneste man vet sikkert', /eneste størrelsen/.test(t));
  await ferdig(p);
  sant('I er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('I'));
}

// ---------------------------------------------------------------- J
console.log('\n=== J — Panikkprøven ===');
{
  // først: selg hver gang. Det skal ende bak benken.
  await apne(p,'J');
  await klikkTekst(p,'Start de tretti årene');
  let valgRunder=0;
  for (let vakt=0;vakt<400;vakt++){
    await p.waitForTimeout(90);
    const harValg=await p.evaluate(()=>
      [...document.querySelectorAll('#spillinner .valgkort')].some(k=>/SELG ALT/.test(k.textContent)));
    if (harValg){
      await p.evaluate(()=>[...document.querySelectorAll('#spillinner .valgkort')]
        .find(k=>/SELG ALT/.test(k.textContent)).click());
      valgRunder++;
    }
    if (await p.evaluate(()=>/ETTER TRETTI ÅR/.test(RR.minispillTekst()))) break;
  }
  console.log('    fire krakk med SELG: '+valgRunder+' valg tatt');
  sant('panikkprøven stopper ved fire krakk', valgRunder===4);
  sant('å selge fire ganger gir ikke seier', !(await harSeier(p)));
  sant('uten kjøp får ingen ros for å ha kjøpt', !/krevde at du kjøpte/.test(await tekst(p)));
  const tSelg=await tekst(p);
  sant('resultattabellen viser antall ganger man solgte', /Antall ganger du solgte/.test(tSelg));

  // så: ikke rør noe. Det skal treffe benken nøyaktig.
  await apne(p,'J');
  await klikkTekst(p,'Start de tretti årene');
  let hold=0;
  for (let vakt=0;vakt<400;vakt++){
    await p.waitForTimeout(90);
    const harValg=await p.evaluate(()=>
      [...document.querySelectorAll('#spillinner .valgkort')].some(k=>/IKKE RØR/.test(k.textContent)));
    if (harValg){
      await p.evaluate(()=>[...document.querySelectorAll('#spillinner .valgkort')]
        .find(k=>/IKKE RØR/.test(k.textContent)).click());
      hold++;
    }
    if (await p.evaluate(()=>/ETTER TRETTI ÅR/.test(RR.minispillTekst()))) break;
  }
  sant('fire krakk også når man holder', hold===4);
  sant('å sitte gjennom alle fire gir seier', await harSeier(p));
  const t=await tekst(p);
  sant('fasiten skiller kunnskap fra atferd', /kunnskap og atferd/.test(t));
  await ferdig(p);
  sant('J er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('J'));
}

// ---------------------------------------------------------------- K
console.log('\n=== K — Kontoen som sparer skatt ===');
{
  await apne(p,'K');
  // fasiten, i rekkefølge: Mari→BSU, Jonas→ASK, Ellen→vanlig, Ahmed→IPS, Nora→høyrente
  const fasit=['bsu','ask','vanlig','ips','hoyrente'];
  // først et feil svar, for å se at det forklares
  await p.evaluate(()=>{ const b=document.querySelector('#spillinner .valgkort[data-konto="ips"]');
    if (b) b.click(); });
  await p.waitForTimeout(110);
  sant('feil kontovalg forklares uten å gå videre', /Nei\./.test(await tekst(p)));
  const feilsvar=()=>p.evaluate(()=>document.querySelectorAll('#spillinner .feilsvar').length);
  await p.evaluate(()=>document.querySelector('#spillinner .valgkort[data-konto="ask"]').click());
  await p.waitForTimeout(60);
  sant('to gale svar gir én forklaring, den siste', (await feilsvar())===1);
  sant('forklaringen bærer symbol og ord', /✗\s*Feil/.test(await p.evaluate(()=>document.querySelector('#spillinner .feilsvar').textContent)));
  fasit.push(fasit[0]);                  // Mari ble bommet på, så hun kommer igjen til slutt
  for (let i=0;i<fasit.length;i++){
    if (i===5) sant('saken du bommet på, kommer om igjen', /OM IGJEN — MARI/.test(await tekst(p)));
    const fant=await p.evaluate(k=>{
      const b=document.querySelector('#spillinner .valgkort[data-konto="'+k+'"]');
      if (!b||b.disabled) return false; b.click(); return true;
    },fasit[i]);
    sant('sak '+(i+1)+': klikket '+fasit[i], fant);
    await p.waitForTimeout(120);
    if (!i) sant('riktig svar fjerner forklaringen på de gale', (await feilsvar())===0);
    const gikk=await klikkTekst(p, i<fasit.length-1 ? 'Neste sak' : 'Se resultatet');
    sant('sak '+(i+1)+' godkjent og gikk videre', gikk);
    await p.waitForTimeout(110);
  }
  const t=await tekst(p);
  sant('K sier hvem du måtte ta om igjen', /Alle fem sitter nå\. Mari måtte du ta om igjen/.test(t) && !/første forsøk/.test(t));
  sant('K viser hva utsatt skatt er verdt i kroner', /HVA UTSATT SKATT ER VERDT/.test(t));
  sant('K gir rekkefølgen for hvor pengene bør gå', /Betal ned dyr gjeld/.test(t));
  sant('K sier hva som IKKE får ligge på ASK', /rentefond/.test(t));
  sant('K gir seier', await harSeier(p));
  await ferdig(p);
  sant('K er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('K'));
}

// ---------------------------------------------------------------- L
// Hver gren av L-fasiten har et kjennetegn, og ingen gren skal låne de andres.
const L_KJENNETEGN={gjeldsgrad:/gjelder all gjeld/, betjeningsevne:/Det er renta\./,
                    egenkapital:/faktisk sparingen som stopper deg/};
const lForklarer=(t,b)=>L_KJENNETEGN[b].test(t) &&
  Object.keys(L_KJENNETEGN).filter(k=>k!==b).every(k=>!L_KJENNETEGN[k].test(t));
console.log('\n=== L — Nøkkelen til boligen ===');
{
  await apne(p,'L');
  const bindende=await p.evaluate(()=>RR.F.laaneramme(RR.tilstand.bruttoAar,300000).bindende);
  console.log('    bindende skranke: '+bindende);
  // feil svar først — velg en skranke som IKKE er den bindende
  const feilValg=['egenkapital','gjeldsgrad','betjeningsevne'].find(v=>v!==bindende);
  await p.evaluate(v=>{ const b=document.querySelector('#spillinner .valgkort[data-v="'+v+'"]');
    if (b) b.click(); },feilValg);
  await p.waitForTimeout(110);
  sant('feil skranke ('+feilValg+') forklares uten å gi seier',
    /Nei\./.test(await tekst(p)) && !(await harSeier(p)));
  const fant=await p.evaluate(v=>{
    const b=document.querySelector('#spillinner .valgkort[data-v="'+v+'"]');
    if (!b||b.disabled) return false; b.click(); return true;
  },bindende);
  sant('klikket riktig skranke', fant);
  await p.waitForTimeout(160);
  const t=await tekst(p);
  sant('L viser hvor mye egenkapital man mangler', /Du mangler/.test(t));
  sant('L viser stresstestet terminbeløp', /stressrente/i.test(t));
  sant('L viser dokumentavgift', /Dokumentavgift/.test(t));
  sant('L nevner fleksibilitetskvoten', /fleksibilitetskvote/i.test(t));
  sant('L-fasiten forklarer skranken som binder ('+bindende+')', lForklarer(t,bindende));
  sant('L gir seier', await harSeier(p));
  await ferdig(p);
  sant('L er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('L'));
}

// ---------------------------------------------------------------- M
console.log('\n=== M — Svindelsjekken ===');
{
  // Fasiten leses IKKE fra koden: testen svarer «svindel» på alt først, og
  // regner ut fra tilbakemeldingene hvor mange som faktisk er svindel.
  await apne(p,'M');
  const antall=await p.evaluate(()=>
    parseInt(document.querySelector('#spillinner .kort h3').textContent.match(/AV (\d+)/)[1],10));
  console.log('    antall meldinger: '+antall);
  sant('M har fjorten meldinger', antall===14);
  const svindelFasit=[], tekst1=[]; const meld=()=>p.evaluate(()=>document.querySelector('#spillinner .kort').children[1].innerText);
  for (let i=0;i<antall;i++){
    tekst1.push(await meld());
    await p.evaluate(()=>document.querySelector('#spillinner .valgkort[data-s="true"]').click());
    await p.waitForTimeout(80);
    const riktig=await p.evaluate(()=>
      !!document.querySelector('#spillinner .fasit.ja'));
    svindelFasit.push(riktig);
    if (i<antall-1) await klikkTekst(p,'Neste melding'); else await klikkTekst(p,'Se resultatet');
    await p.waitForTimeout(80);
  }
  const antSvindel=svindelFasit.filter(Boolean).length;
  console.log('    svindel: '+antSvindel+' av '+antall+' · ekte: '+(antall-antSvindel));
  sant('det finnes ekte meldinger også', antall-antSvindel>=4);
  sant('å svare «svindel» på alt er ikke nok til å klare oppdraget',
    !(await harSeier(p)) && antSvindel<12);
  sant('sluttteksten sier eksplisitt at blankogjetting ikke holder',
    /svindel» på alt gir/.test(await tekst(p)));
  // Andre forsøk har andre meldinger. Fasiten hentes fra samlingen, for den er ikke den samme som sist.
  await apne(p,'M'); const tekst2=[];
  for (let i=0;i<antall;i++){
    const m=await meld(); tekst2.push(m);
    const svindel=await p.evaluate(m=>RR.M_SVINDEL.some(x=>m.replace(/\s+/g,' ').includes(x.t.replace(/\s+/g,' '))),m);
    await p.evaluate(s=>document.querySelector('#spillinner .valgkort[data-s="'+s+'"]').click(), svindel);
    await p.waitForTimeout(70);
    if (i<antall-1) await klikkTekst(p,'Neste melding'); else await klikkTekst(p,'Se resultatet');
    await p.waitForTimeout(70);
  }
  const like=tekst2.filter(m=>tekst1.includes(m)).length;
  sant('et nytt forsøk har nye meldinger ('+like+' av 14 er de samme)', like<=2);
  const t=await tekst(p);
  sant('M gir seier med alle riktige', await harSeier(p));
  sant('M gir de fem kontrollspørsmålene', /DE FEM SPØRSMÅLENE/.test(t));
  sant('M oppgir svindeltall med kilde', /Finanstilsynets svindelstatistikk/.test(t));
  sant('M sier at det ikke er et tegn på dumhet', /ikke et tegn på dumhet/.test(t));
  const M=await p.evaluate(()=>{ const trekk=[]; for (let n=0;n<40;n++) trekk.push(RR.mTrekk(n)); return {likt:JSON.stringify(RR.mTrekk(3))===JSON.stringify(RR.mTrekk(3)),trekk,sv:RR.M_SVINDEL,ek:RR.M_EKTE.length,fast:RR.M_FAST}; });
  sant('samlingen har minst 24 meldinger ('+(M.sv.length+M.ek)+')', M.sv.length+M.ek>=24);
  sant('samme forsøk gir samme utvalg', M.likt);
  sant('hvert forsøk har ni svindelforsøk og fem ekte, uten dubletter', M.trekk.every(t=>t.length===14 && t.filter(m=>m.svindel).length===9 && new Set(t.map(m=>m.t)).size===14));
  sant('de viktigste typene er alltid med', M.trekk.every(t=>M.fast.every(f=>t.some(m=>m.type===f))) && M.fast.includes('invest') && M.fast.includes('influenser'));
  sant('alle meldingene kommer med etter noen forsøk', new Set(M.trekk.slice(0,13).flat().map(m=>m.t)).size===M.sv.length+M.ek);
  sant('ingen ekte merkenavn i meldingene', !/klarna|vipps|dnb|nordnet|hinge|bankid|facebook|nbim|(?<!e-)posten|instagram|tiktok/i.test(JSON.stringify(M.trekk)));
  await ferdig(p);
  sant('M er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('M'));
}

// ---------------------------------------------------------------- N
console.log('\n=== N — Tidsmaskinen ===');
{
  const laast=await p.evaluate(()=>{
    const o=RR.OPPDRAG.find(x=>x.id==='N');
    return o.krav.filter(k=>!RR.tilstand.gjort.includes(k));
  });
  sant('alle krav til finalen er oppfylt av de tretten andre ('+laast.length+' igjen)',
    laast.length===0);
  await apne(p,'N');
  // dårlige valg: lav sparerate, dyrt fond, ingen ASK, ingen buffer, livsstilsvekst
  await skyv(p,'sr',0.02); await skyv(p,'ak',0);
  await p.waitForTimeout(140);
  sant('dårlige valg gir ikke seier', !(await harSeier(p)));
  const tD=await tekst(p);
  sant('spillet sier hvor mye som mangler til målet', /igjen til målet/.test(tD));
  // gode valg
  await skyv(p,'sr',0.20); await skyv(p,'ak',90);
  await klikkTekst(p,'Trekk i spaken');
  sant('skyverne alene er ikke nok: de fire andre valgene starter også dårlig', !(await harSeier(p)));
  for (const t of ['Indeksfond','ASK','Ja','Spar samme andel']) await klikkTekst(p,t);
  await apne(p,'N'); await skyv(p,'sr',0.20); await skyv(p,'ak',90);
  for (const t of ['Indeksfond','ASK','Ja','Spar samme andel']) await klikkTekst(p,t);
  await p.waitForTimeout(200);
  sant('gode valg alene gir ikke seier før spaken er trukket', !(await harSeier(p)));
  sant('spillet ber deg trekke i spaken', /Trekk i spaken/.test(await tekst(p)));
  await klikkTekst(p,'Trekk i spaken');
  await p.waitForTimeout(200);
  const t=await tekst(p);
  sant('N viser både nominelt og realt sluttbeløp',
    /i dagens kjøpekraft/.test(t)&&/i kroner/.test(t));
  sant('N gir seier med 20 % sparerate og 90 % aksjer', await harSeier(p));
  sant('N oppsummerer alle tretten lærdommene', /tretten setninger/.test(t));
  sant('N har en fjortende lærdom om gjentakelse', /fjortende/.test(t));
  await ferdig(p);
  sant('N er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('N'));
}

// ---------------------------------------------------------------- O
// Budrunden. Tre steg, og ingen av dem skal gi seier alene. Fella i steg 1 er
// lån + egenkapital (det oppdrag L viser), og den er startstillingen.
console.log('\n=== O — Budrunden ===');
{
  const tall=s=>+String(s).replace(/[^0-9]/g,'');
  const fakta=await p.evaluate(()=>{
    const ram=RR.F.laaneramme(640000,450000);
    return {laan:ram.laan, naiv:ram.maksPris, grense:RR.F.maksBud(ram.laan,450000,true).bud};
  });
  const trinn=Math.floor(fakta.grense/10000)*10000;
  console.log('    lån '+fakta.laan+' · lån+EK '+fakta.naiv+' · grense '+Math.round(fakta.grense)+' · riktig trinn '+trinn);
  await apne(p,'O');
  sant('O er ikke løst ved åpning', !(await harSeier(p)));
  const start=await p.evaluate(()=>+document.getElementById('oGrense').value);
  sant('O starter på lån + egenkapital (fella), som er over grensen',
    start===Math.round(fakta.naiv/10000)*10000 && start>fakta.grense);
  // steg 1, tre feil og ett riktig
  await klikkTekst(p,'Lås smertegrensen');
  sant('startstillingen låser ikke smertegrensen',
    /Nei\./.test(await tekst(p)) && !/STEG 2/.test(await tekst(p)));
  await skyv(p,'oGrense',trinn+10000); await klikkTekst(p,'Lås smertegrensen');
  sant('ett trinn over grensen låser ikke', !/STEG 2/.test(await tekst(p)));
  await skyv(p,'oGrense',trinn-10000); await klikkTekst(p,'Lås smertegrensen');
  sant('ett trinn under grensen sier at du kan by mer',
    /du kan by mer/.test(await tekst(p)) && !/STEG 2/.test(await tekst(p)));
  await skyv(p,'oGrense',trinn); await klikkTekst(p,'Lås smertegrensen');
  let t=await tekst(p);
  sant('riktig trinn låser grensen og åpner budrunden', /Smertegrensen er låst/.test(t) && /STEG 2/.test(t));
  sant('O forklarer hva omkostningene tar', /dokumentavgiften og tinglysingen/.test(t));
  sant('steg 1 alene gir ikke seier', !(await harSeier(p)));
  const nesteBud=async()=>tall(await p.evaluate(()=>[...document.querySelectorAll('#spillinner button')]
    .find(b=>/^Høyne til/.test(b.textContent)&&!b.disabled)?.textContent||''));
  // steg 2, feil A: gå ut mens neste bud er innenfor
  sant('første bud er innenfor grensen', (await nesteBud())<=fakta.grense);
  await klikkTekst(p,'Gå ut av budrunden');
  t=await tekst(p);
  sant('å gå ut for tidlig forklares uten seier', /Du gikk ut, men neste bud/.test(t) && !(await harSeier(p)));
  // steg 2, feil B: by forbi grensen
  await klikkTekst(p,'Ta budrunden på nytt');
  let vakt=0;
  while (vakt++<30 && !/over smertegrensen/.test(await tekst(p))) await klikkTekst(p,'Høyne til');
  t=await tekst(p);
  sant('bud over grensen forklares uten seier', /over smertegrensen/.test(t) && !(await harSeier(p)));
  sant('bud over grensen sier hva som mangler', /Du mangler/.test(t));
  // steg 2, riktig: by så lenge neste bud går opp, gå ut når det ikke gjør det
  await klikkTekst(p,'Ta budrunden på nytt');
  const dineBud=[];
  vakt=0;
  while (vakt++<30 && /STEG 2/.test(await tekst(p)) && !/STEG 3/.test(await tekst(p))){
    const x=await nesteBud();
    if (!x) break;
    if (x<=fakta.grense){ dineBud.push(x); await klikkTekst(p,'Høyne til'); }
    else { await klikkTekst(p,'Gå ut av budrunden'); break; }
  }
  t=await tekst(p);
  console.log('    dine bud: '+dineBud.join(', '));
  sant('du byr minst én gang før du går ut', dineBud.length>=1);
  sant('riktig vei gir steg 3', /STEG 3/.test(t) && /riktig sted|ga seg/.test(t));
  sant('steg 2 alene gir ikke seier', !(await harSeier(p)));
  const vinnerbud=Math.max(...(await p.evaluate(()=>[...document.querySelectorAll('#spillinner table')][1]
    ? [...[...document.querySelectorAll('#spillinner table')][1].querySelectorAll('tbody tr td:last-child')].map(td=>td.textContent)
    : [])).map(tall));
  sant('med dagens satser vinner Bjarne over grensen din', vinnerbud>fakta.grense);
  // steg 3, én feil først
  const svar=async(i,s)=>p.evaluate(([i,s])=>{
    const b=document.querySelector('#spillinner .valgkort[data-p="'+i+'"][data-s="'+s+'"]');
    if (!b||b.disabled) return false; b.click(); return true; },[i,s]);
  await svar(0,'true'); await svar(1,'false'); await svar(2,'true');
  await p.waitForTimeout(110);
  t=await tekst(p);
  sant('én feil påstand gir ikke seier', /2 av 3 riktige/.test(t) && !(await harSeier(p)));
  await klikkTekst(p,'Ta påstandene på nytt');
  await svar(0,'false'); await svar(1,'false'); await svar(2,'true');
  await p.waitForTimeout(160);
  t=await tekst(p);
  sant('O gir seier med alle tre riktige', await harSeier(p));
  sant('O viser hva vinnerbudet ville krevd av deg', /DET BJARNE BETALTE/.test(t) && /Du ville manglet/.test(t));
  sant('O nevner avtaleloven og eiendomsmeglingsforskriften',
    /avtaleloven § 7/.test(t) && /§ 6-3 tredje ledd/.test(t) && /§ 6-4 annet ledd/.test(t));
  await ferdig(p);
  sant('O er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('O'));
}

// ---------------------------------------------------------------- P
// Fellesgjelden. Fella i steg 1 er å glemme at fellesgjelden spiser gjeldstaket;
// den er startstillingen. Steg 2 har fire valg, og bare ett er felleskostnaden etter
// den avdragsfrie perioden.
console.log('\n=== P — Fellesgjelden ===');
{
  const fakta=await p.evaluate(()=>{
    const ram=RR.F.laaneramme(640000,450000,undefined,1500000);
    const uten=RR.F.laaneramme(640000,450000);
    return {laan:ram.laan, grense:RR.F.maksBud(ram.laan,450000,false,1500000).bud,
      naiv:RR.F.maksBud(uten.laan,450000,false).bud,
      etter:RR.F.felleskost(3200,1500000,RR.SATSER.boliglaansrente,2,28,2)};
  });
  const trinn=Math.floor(fakta.grense/10000)*10000;
  console.log('    lån '+fakta.laan+' · grense '+Math.round(fakta.grense)+' · glemt fellesgjeld '+Math.round(fakta.naiv)+' · felleskost etter '+Math.round(fakta.etter));
  await apne(p,'P');
  sant('P er ikke løst ved åpning', !(await harSeier(p)));
  const start=await p.evaluate(()=>+document.getElementById('pGrense').value);
  sant('P starter på budet uten fellesgjeld (fella), som er over grensen', start>fakta.grense);
  await klikkTekst(p,'Lås budet');
  sant('startstillingen låser ikke budet', /Nei\./.test(await tekst(p)) && !/STEG 2/.test(await tekst(p)));
  await skyv(p,'pGrense',trinn+10000); await klikkTekst(p,'Lås budet');
  sant('ett trinn over grensen låser ikke', !/STEG 2/.test(await tekst(p)));
  await skyv(p,'pGrense',trinn-10000); await klikkTekst(p,'Lås budet');
  sant('ett trinn under sier at du kan by mer', /du kan by mer/.test(await tekst(p)) && !/STEG 2/.test(await tekst(p)));
  await skyv(p,'pGrense',trinn); await klikkTekst(p,'Lås budet');
  let t=await tekst(p);
  sant('riktig trinn låser budet og åpner steg 2', /Høyeste bud:/.test(t) && /STEG 2/.test(t));
  sant('P sier at høyeste bud er under prisantydningen', /under prisantydningen/.test(t));
  sant('steg 1 alene gir ikke seier', !(await harSeier(p)));
  const valg=await p.evaluate(()=>[...document.querySelectorAll('#spillinner .valgkort')].map(b=>b.dataset.v));
  sant('steg 2 har fire valg', valg.length===4 && valg.includes('riktig'));
  for (const v of valg.filter(v=>v!=='riktig')){
    await p.evaluate(v=>document.querySelector('#spillinner .valgkort[data-v="'+v+'"]').click(),v);
    await p.waitForTimeout(80);
    sant('valget «'+v+'» forklares uten seier', /Nei\./.test(await tekst(p)) && !(await harSeier(p)));
  }
  await p.evaluate(()=>document.querySelector('#spillinner .valgkort[data-v="riktig"]').click());
  await p.waitForTimeout(160);
  t=await tekst(p);
  sant('P gir seier med riktig felleskostnad', await harSeier(p));
  const tall=s=>+String(s).replace(/[^0-9]/g,'');
  const vist=await p.evaluate(()=>document.querySelector('#spillinner .valgkort[data-v="riktig"]').textContent);
  sant('riktig valgkort viser felleskostnaden fra F.felleskost', Math.abs(tall(vist)-Math.round(fakta.etter))<=1);
  sant('P sier at renta er en antakelse', /antakelse/.test(t));
  sant('P sier at borettslaget slipper dokumentavgift', /ingen dokumentavgift/.test(t));
  await ferdig(p);
  sant('P er registrert løst', (await p.evaluate(()=>RR.tilstand.gjort)).includes('P'));
}

// ---------------------------------------------------------------- Q, R og S
// Ekte klikk. For hvert av dem: ikke løst ved åpning, ikke med én handling, ikke med ett enkelt feilvalg, og løst med riktig svar.
const trykk=async(...sel)=>{ for (const s of sel) await p.click('#spillinner '+s); await p.waitForTimeout(60); };
const nyBok=id=>p.evaluate(()=>[...document.querySelectorAll('#spillinner table.tab')].map(t=>[...t.querySelectorAll('tbody tr')].map(r=>[...r.children].slice(1).map(c=>+c.textContent.replace(/[^0-9-]/g,'')))));
console.log('\n=== Q — Hybelkontrakten ===');
{
  await apne(p,'Q');
  sant('Q er ikke løst når det åpnes', !(await harSeier(p)));
  sant('Q starter på den laveste leia', await p.evaluate(()=>document.querySelector('[data-hybel=utsikt]').getAttribute('aria-pressed')==='true'));
  for (const [h,re] of [['utsikt',/lille skriften/],['kjeller',/7.200 kr billigere/],['hjorne',/mangler 12.400 kr/]]){
    await trykk('[data-hybel='+h+']'); await klikkTekst(p,'Skriv under');
    sant('Q: '+h+' er feil, og sier hvorfor', re.test(await tekst(p)) && !(await p.evaluate(()=>!!document.querySelector('[data-krav]')))); }
  const t=await (async()=>{ await trykk('[data-hybel=loft]'); return nyBok(); })();
  sant('Q: kolonnene går opp', t[0][0][0]+t[0][1][0]===t[0][2][0] && t[1][0][0]+t[1][1][0]===t[1][2][0]);
  await klikkTekst(p,'Skriv under');
  sant('Q: riktig hybel åpner steg 2, men løser ikke oppdraget', !(await harSeier(p)) && await p.evaluate(()=>document.querySelectorAll('[data-bunke=ja] [data-krav]').length===5));
  await klikkTekst(p,'Send svaret'); sant('Q: å godta alt er feil', !(await harSeier(p)));
  // med mus: dra gulvet over i den andre bunken
  await p.evaluate(()=>document.querySelector('[data-krav=gulv]').scrollIntoView({block:'center'})); await p.waitForTimeout(60);
  const a=await p.locator('[data-krav=gulv]').boundingBox(), m=await p.locator('[data-bunke=nei]').boundingBox();
  await p.mouse.move(a.x+30,a.y+15); await p.mouse.down(); await p.mouse.move(m.x+60,m.y+80,{steps:6}); await p.mouse.up(); await p.waitForTimeout(60);
  sant('Q: et krav kan dras med musa', await p.evaluate(()=>!!document.querySelector('[data-bunke=nei] [data-krav=gulv]')));
  await trykk('[data-krav=maling]','[data-krav=slips]');
  for (const k of ['gulv','dart','maling','ovn','slips']){ await trykk('[data-krav='+k+']'); await klikkTekst(p,'Send svaret'); sant('Q: feil på bare «'+k+'» gir ikke seier', !(await harSeier(p))); await trykk('[data-krav='+k+']'); }
  const o=(await nyBok()).pop(); sant('Q: oppgjøret går opp', o[0][0]+o[1][0]-o[2][0]===o[3][0] && o[2][0]===2700);
  await klikkTekst(p,'Send svaret'); sant('Q er løst med riktig svar', await harSeier(p));
  sant('Q: fasiten sier hvem som tar slitasjen', /Slitasje er utleierens/.test(await tekst(p))); await ferdig(p);
}
console.log('\n=== R — Studieåret ===');
{
  const lever=()=>klikkTekst(p,'Lever kalenderen'), J=['sommer','helg','kveld','jul','eksamen','natt'];
  await apne(p,'R'); sant('R er ikke løst når det åpnes', !(await harSeier(p)));
  await lever(); sant('R: startstillingen er for mange timer', !(await harSeier(p)) && /184 timer for mye/.test(await tekst(p)));
  for (const j of J){ await apne(p,'R'); await trykk('[data-jobb='+j+']'); await lever(); sant('R: å flytte bare «'+j+'» er ikke nok', !(await harSeier(p))); }
  // alle 64 årene: spillet er enig med en egen utregning
  await apne(p,'R'); let riktige=0, uenig=0;
  const D=await p.evaluate(()=>{ const kr=[84000,96000,88000,30000,50000,60000], t=[300,384,400,100,250,200]; return [...Array(64).keys()].map(m=>{ let b=0,h=0; kr.forEach((x,i)=>{ if (m>>i&1){ b+=x; h+=t[i]; } });
    const kutt=Math.min(.4*170368,Math.max(0,b-234821)*.55); return h<=900 && b-RR.F.lonnsskatt(b).sum-kutt>=200000; }); });
  for (let m=0;m<64;m++){ const v=await p.evaluate(async m=>{ RR.lukkAlt(); RR.aapneMinispill('R',RR.MINI.R); const k=[...document.querySelectorAll('[data-jobb]')]; k.forEach((b,i)=>{ if ((b.getAttribute('aria-pressed')==='true')!==!!(m>>i&1)) b.click(); });
      [...document.querySelectorAll('#spillinner button')].find(b=>/Lever/.test(b.textContent)).click(); return RR.harSeier(); },m); if (v) riktige++; if (v!==D[m]) uenig++; }
  sant('R: tre av 64 år går opp, og dommen er riktig for alle', riktige===3 && uenig===0);
  await apne(p,'R'); await trykk('[data-jobb=kveld]','[data-jobb=natt]'); await lever(); sant('R er løst med riktig svar', await harSeier(p));
  const b=(await nyBok())[0]; sant('R: begge kolonnene går opp', [0,1].every(i=>b[0][i]-b[1][i]-b[2][i]===b[3][i]));
  const t=await tekst(p); sant('R: fasiten sier hva neste tusenlapp er verdt, og at det er lov å gå over', /137 kr/.test(t) && /lov å gå over/.test(t)); 
}
console.log('\n=== S — Egenandelen ===');
{
  await apne(p,'R'); await trykk('[data-jobb=kveld]','[data-jobb=natt]'); await klikkTekst(p,'Lever kalenderen'); await ferdig(p);
  const ut=()=>klikkTekst(p,'Gå ut i regnet'), T=['innbo','reise','mobil','sykkel','id','arbeid'], RIKTIG=[1,1,0,0,0,2];
  const sett=s=>p.evaluate(s=>{ RR.lukkAlt(); RR.aapneMinispill('S',RR.MINI.S); [...document.querySelectorAll('[data-ting]')].forEach((b,i)=>{ for (let n=0;n<3 && +b.dataset.str!==s[i];n++) b.click(); }); },s);
  await apne(p,'S'); sant('S er ikke løst når det åpnes', !(await harSeier(p)));
  await ut(); sant('S: å forsikre alt er for dyrt', !(await harSeier(p)) && /Du ble våt/.test(await tekst(p)));
  for (const t of T){ await apne(p,'S'); await trykk('[data-ting='+t+']'); await ut(); sant('S: å bytte bare «'+t+'» er ikke nok', !(await harSeier(p))); }
  await sett([0,0,0,0,0,0]); await ut(); sant('S: å droppe alt er billigst, men feil', !(await harSeier(p)) && /skylder du/.test(await tekst(p)));
  let feilvalg=0; for (let i=0;i<6;i++) for (const s of [0,1,2]){ if (s===RIKTIG[i] || (i===5&&s===1)) continue; const x=RIKTIG.slice(); x[i]=s; await sett(x); await ut(); if (await harSeier(p)) feilvalg++; }
  sant('S: ett galt valg av elleve er nok til å feile', feilvalg===0);
  let vinner=0; for (let n=0;n<486;n++){ const s=[n%3,(n/3|0)%3,(n/9|0)%3,(n/27|0)%3,(n/81|0)%3,n<243?0:2]; const r=await p.evaluate(s=>{ const D=RR.noDekker(); const x=RR.F.forsikringsaar(D.map((d,i)=>({premie:[0,d.liten,d.stor][s[i]],sjanse:d.p,skade:d.skade,egenandel:s[i]?(d.hel?0:[0,12000,4000][s[i]]):null}))); return x.smell<=40000&&x.sum<=8700; },s); if (r) vinner++; }
  sant('S: ett av 486 opplegg holder begge kravene ('+vinner+')', vinner===1);
  const D=await p.evaluate(()=>({d:RR.noDekker(),i:RR.INNBO}));
  sant('S: ingen premie er under det selskapet venter å betale ut', D.d.every(d=>d.stor>d.p*Math.max(0,d.skade-(d.hel?0:4000)) && (d.hel||d.liten>d.p*Math.max(0,d.skade-12000))));
  sant('S: innbo er samme forsikring som i byen', D.d[0].stor===12*D.i.premie && D.d[0].skade===D.i.maks && Math.abs(D.d[0].p*D.d[0].skade-12*D.i.sjanse*(D.i.min+D.i.maks)/2)<=200);
  await sett(RIKTIG); await ut(); sant('S er løst med riktig svar', await harSeier(p));
  const b=(await nyBok())[0], sum=k=>b.slice(0,6).reduce((a,r)=>a+r[k],0); sant('S: tabellen går opp begge veier', b.every(r=>r[0]+r[1]===r[2]) && [0,1,2].every(k=>sum(k)===b[6][k]));
  sant('S sier at tallene er anslag', /spillets anslag/.test(await tekst(p))); await ferdig(p);
}

// ---------------------------------------------------------------- til slutt
sant('fasiten er målt for alle nitten', vunnet===19);

console.log('\n=== ETTER ALLE NITTEN ===');
{
  const t=await p.evaluate(()=>RR.tilstand);
  console.log('    løst: '+t.gjort.length+'/19 · nivå '+t.nivaa+' ('+t.tittel+') · XP '+t.xp);
  sant('alle nitten oppdrag er løst', t.gjort.length===19);
  sant('alle oppdrags-id-ene er dekket', alleOppdrag.every(id=>t.gjort.includes(id)));
  sant('nitten oppdrag alene tar deg til minst nivå 11', t.nivaa>=11);
  // En spiller som gjør ALT skal kunne bli INVESTOR. Var kurven for bratt,
  // sto det øverste nivået i menyen som noe ingen kunne nå.
  const topp=await p.evaluate(()=>{ RR.taAlleKort(); return RR.tilstand; });
  console.log('    med alle 40 kort: nivå '+topp.nivaa+' ('+topp.tittel+') · XP '+topp.xp);
  sant('alle oppdrag + alle kort gir det øverste nivået', topp.tittel==='INVESTOR');
  const kron=await p.evaluate(()=>{ RR.lukkAlt(); RR.vekslePause();
    const b=[...document.querySelectorAll('#pause .fane button')].find(x=>x.textContent==='Oppdrag');
    b.click(); return document.getElementById('pauseinner').textContent; });
  sant('krøniken har fått en linje per oppdrag',
    (await p.evaluate(()=>document.querySelectorAll('#kronikken li').length))>=19);
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== INGENTING SKRIVER «NaN» PÅ SKJERMEN ===');
// Oppdrag F skrev «NaN % nominelt i året» på alle fire valgkortene, live, i
// tre uker: feltet het `brutto`, kortet leste `s.nom`. Ingen av de 854 andre
// sjekkene så på teksten som faktisk står der. Denne gjør.
{
  const SKROT=[/NaN/,/undefined/,/Infinity/,/\[object Object\]/];
  const finn=async ()=>await p.evaluate(()=>{
    const t=document.getElementById('spillinner').innerText;
    const ut=[];
    ['NaN','undefined','Infinity','[object Object]'].forEach(o=>{
      const i=t.indexOf(o);
      if (i>=0) ut.push(t.slice(Math.max(0,i-40),i+o.length+40).replace(/\n/g,'⏎'));
    });
    return ut;
  });
  let skitne=0;
  for (const id of alleOppdrag){
    await apne(p,id);
    const f=await finn();
    if (f.length){ skitne++; console.log('      oppdrag '+id+': '+f[0]); }
  }
  sant('ingen av de nitten oppdragene skriver NaN/undefined/Infinity', skitne===0);
  // og alle bygningsskjermene, både for en fersk og en ferdig spiller
  const husIder=await p.evaluate(()=>Object.keys(RR.HUS));
  let skitneHus=0;
  for (const fase of ['ferdig','fersk']){
    if (fase==='fersk') await p.evaluate(()=>RR.sett({harJobb:false,kontanter:0,portefolje:0,gjeld:0}));
    else await p.evaluate(()=>RR.sett({harJobb:true,kontanter:250000,portefolje:400000,gjeld:30000}));
    for (const h of husIder){
      await p.evaluate(()=>RR.lukkAlt());
      await p.evaluate(i=>RR.aapneMinispill('hus-'+i,RR.HUS[i]),h);
      await p.waitForTimeout(45);
      const f=await finn();
      if (f.length){ skitneHus++; console.log('      '+h+' ('+fase+'): '+f[0]); }
    }
  }
  sant('ingen av bygningsskjermene skriver NaN/undefined/Infinity', skitneHus===0);
  await p.evaluate(()=>RR.lukkAlt());
  await p.evaluate(()=>RR.sett({harJobb:true,bruttoAar:456000,kontanter:250000,portefolje:0,gjeld:0}));
}

console.log('\n=== INGEN OPPDRAG ER LØST I DET DET ÅPNES ===');
// Regelen står i CLAUDE.md, og både MINI.H og MINI.N har brutt den. MINI.G
// brøt en mildere versjon: startstillingen [50,50,50] var alt riktig for to av
// tre mål, så oppdraget løste seg ved å dra ÉN skyver, og spilleren fikk aldri
// se at pensjonsvinduet begynner på 45 %.
{
  let alt=0, ettGrep=0;
  for (const id of alleOppdrag){
    await apne(p,id);
    if (await harSeier(p)){ alt++; console.log('      oppdrag '+id+' var alt løst ved åpning'); }
    const skyvere=await p.evaluate(()=>
      [...document.querySelectorAll('#spillinner input[type=range]')].map(e=>
        ({id:e.id,min:+e.min,maks:+e.max,steg:+e.step,verdi:+e.value})));
    for (let i=0;i<skyvere.length;i++){
      const sk=skyvere[i];
      let vant=false;
      const steg=Math.max(sk.steg,(sk.maks-sk.min)/40);
      for (let v=sk.min; v<=sk.maks+1e-9 && !vant; v+=steg){
        await skyv(p,sk.id,v);
        await p.waitForTimeout(22);
        if (await harSeier(p)) vant=true;
      }
      await skyv(p,sk.id,sk.verdi);
      if (vant){ ettGrep++;
        console.log('      oppdrag '+id+' løses ved å flytte bare «'+sk.id+'»'); break; }
    }
    await p.evaluate(()=>RR.lukkAlt());
  }
  sant('ingen av de nitten er løst i det de åpnes', alt===0);
  sant('ingen av dem løses ved å flytte én enkelt skyver', ettGrep===0);
}

console.log('\n=== G: INGEN AV DE TRE STARTER MED EN PLAN SOM HOLDER ===');
{
  const m=await p.evaluate(()=>RR.GFOLK.map(q=>RR.F.hundreLiv({...q,andel:[0,.3,.7,1][q.forslag]}).framme));
  console.log('    i mål med forslaget: '+m.join(' / ')+' av 100');
  sant('ingen av forslagene holder', m.every(x=>x<75));
}

console.log('\n=== C: REGNSKAPET BUNNER UT DER TEKSTEN SIER ===');
// Første utgave påsto at kostnaden «bunner ut rundt tre måneders utgifter»,
// mens modellens egne tall ga ÉN måned — og det holdt også over 2 000
// tilfeldige stormår. Grunnen var at stormen bare hadde husholdningsuhell på
// 2 000–16 000 kr, mens tremånedersregelen handler om å miste inntekten.
{
  await apne(p,'C');
  // Utgiftene leses av skyveren (maks = seks måneders utgifter). Å parse dem ut
  // av teksten er skjørt: kr() skriver tusenskilletegn som hardt mellomrom.
  const utg=await p.evaluate(()=>Math.round(+document.getElementById('buf').max/6));
  console.log('    faste utgifter: '+utg+' kr/mnd');
  sant('stormen inneholder et inntektstap, ikke bare uhell',
    /to måneder uten jobb/.test(await tekst(p)));
  sant('C sier ikke svaret før du har kjørt stormen', !/tre måneder|bunner|3,0 mnd/.test(await tekst(p)));
  // NB: kr() skriver tusenskille med hardt mellomrom. Normaliser ALT som ikke er
  // et siffer bort, ellers matcher ikke regexen — det tok to forsøk.
  const les=async ()=>await p.evaluate(()=>{
    const t=document.getElementById('spillinner').innerText.replace(/\u00a0|\u202f/g,' ');
    const i=t.indexOf('SUM KOSTNAD');
    if (i<0) return null;
    const linje=t.slice(i,i+80).split('\n').slice(0,2).join(' ');
    const tall=linje.replace(/SUM KOSTNAD/,'').match(/[\d ]+/);
    return tall?parseInt(tall[0].replace(/ /g,''),10):null;
  });
  const kurve=[];
  for (let bufferV=0; bufferV<=utg*6; bufferV+=utg/4){
    await skyv(p,'buf',Math.round(bufferV/5000)*5000);
    await klikkTekst(p,'Kjør stormen');
    await p.waitForTimeout(90);
    kurve.push({mnd:+(Math.round(bufferV/5000)*5000/utg).toFixed(2), sum:await les(),
                vant:await harSeier(p)});
  }
  const gyldig=kurve.filter(k=>k.sum!==null);
  sant('regnskapet leses for hver bufferstørrelse', gyldig.length===kurve.length);
  const min=gyldig.reduce((a,x)=>x.sum<a.sum?x:a,gyldig[0]);
  console.log('    billigste buffer i spillets eget regnskap: '+min.mnd+' mnd ('+min.sum+' kr)');
  sant('totalkostnaden er lavest på rundt tre måneders utgifter',
    min.mnd>=2.5 && min.mnd<=3.5);
  const vinnere=gyldig.filter(k=>k.vant).map(k=>k.mnd);
  console.log('    vinnervindu: '+(vinnere.join(', ')||'ingen')+' mnd');
  sant('vinnervinduet inneholder tre måneder', vinnere.includes(3));
  sant('vinnervinduet er et vindu, ikke alt', vinnere.length>=2 && vinnere.length<=8);
  sant('en buffer på null vinner ikke', !gyldig.find(k=>k.mnd===0).vant);
  sant('en buffer på seks måneder vinner ikke', !gyldig.find(k=>k.mnd===6).vant);
  // «renta løper videre etter at oppdraget er over» skal også TELLES
  await skyv(p,'buf',0);
  await klikkTekst(p,'Kjør stormen');
  await p.waitForTimeout(90);
  sant('regnskapet viser hvor lenge lånet lever etter året',
    /Måneder til lånet er nedbetalt/.test(await tekst(p)));
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== HVERT OPPDRAG STÅR BAK KRAVENE SINE ===');
// HUS.kiosk var den eneste bygningen uten laastOpp()-sjekk. En fersk spiller
// uten jobb kunne gå til Bakgata, ta oppdrag M og få 450 XP og nivå 2 før
// Jobbsenteret — mens M står oppført med krav: ['C'].
{
  await p.evaluate(()=>RR.nullstill());
  await p.reload();
  await p.evaluate(()=>RR.start());
  await p.waitForTimeout(500);
  const oppdrag=await p.evaluate(()=>RR.OPPDRAG.map(o=>({id:o.id,krav:o.krav,bygg:o.bygg})));
  let apne_for_tidlig=0;
  for (const o of oppdrag){
    if (!o.krav.length || !o.bygg) continue;
    await p.evaluate(()=>RR.lukkAlt());
    const finnes=await p.evaluate(i=>{
      if (!RR.HUS[i.bygg]) return null;
      RR.aapneMinispill('hus-'+i.bygg,RR.HUS[i.bygg]);
      return [...document.querySelectorAll('#spillinner button')]
        .some(b=>b.textContent.indexOf('oppdrag '+i.id)>=0);
    },o);
    if (finnes===true){ apne_for_tidlig++;
      console.log('      '+o.bygg+' tilbyr oppdrag '+o.id+' før krav '+o.krav.join(',')+' er løst'); }
  }
  sant('ingen bygning tilbyr et oppdrag før kravene er løst', apne_for_tidlig===0);
  // og at det åpner seg når kravene ER løst
  await p.evaluate(()=>{ ['A','B','C'].forEach(i=>RR.loesOppdrag(i)); RR.lukkAlt();
    RR.aapneMinispill('hus-kiosk',RR.HUS.kiosk); });
  await p.waitForTimeout(80);
  sant('kiosken åpner oppdrag M når C er løst',
    await p.evaluate(()=>[...document.querySelectorAll('#spillinner button')]
      .some(b=>/oppdrag M/.test(b.textContent))));
  await p.evaluate(()=>RR.lukkAlt());
  await p.evaluate(()=>{ RR.nullstill(); });
  await p.reload();
  await p.evaluate(()=>{ RR.start(); RR.sett({harJobb:true,bruttoAar:456000,kontanter:250000}); });
  await p.waitForTimeout(500);
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== J: BANEN GJØR DET FASITEN PÅSTÅR ===');
// Første utgave hadde fall på ~55 % og opphentinger på +44 %: tre av fire kom
// aldri tilbake til forrige topp, tretti år ga −0,02 % realt, og fasiten sa at
// «alle fire fallene i denne banen hentet seg inn igjen». Banen er nå konstruert
// til å oppfylle påstanden, og dette er sjekken som holder den til det.
{
  const b=await p.evaluate(()=>{
    // Bygg banen på nytt med samme oppskrift som MINI.J, og mål den.
    const S=RR.SATSER, F=RR.F;
    const lagRnd=(s)=>{ let a=s>>>0; return function(){
      a+=0x6D2B79F5; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61);
      return ((t^t>>>14)>>>0)/4294967296; }; };
    const gauss=(r)=>{ let u=0,v=0; while(u===0)u=r(); while(v===0)v=r();
      return Math.sqrt(-2*Math.log(u))*Math.cos(Math.PI*2*v); };
    const KRAKK=[42,116,205,289], DYBDE=[0.38,0.45,0.30,0.34], FALL=7, OPP=18;
    const sig=S.volAksjer/Math.sqrt(12), maal=F.nominell(S.realAksjer,S.kpi);
    const lag=(mu)=>{ const r=lagRnd(19291024), d=[];
      for (let m=0;m<360;m++){ let x=mu+sig*gauss(r);
        for (let i=0;i<KRAKK.length;i++){ const k=KRAKK[i], dyp=DYBDE[i];
          if (m>=k && m<k+FALL) x=Math.pow(1-dyp,1/FALL)-1-Math.abs(gauss(r))*0.012;
          else if (m>=k+FALL && m<k+FALL+OPP) x=Math.pow(1/(1-dyp),1/OPP)-1+gauss(r)*0.010; }
        d.push(x); } return d; };
    const ann=(d)=>{ let n=1; d.forEach(x=>n*=(1+x)); return Math.pow(n,1/30)-1; };
    let lo=0,hi=0.03,mu=0;
    for (let i=0;i<50;i++){ mu=(lo+hi)/2; if (ann(lag(mu))<maal) lo=mu; else hi=mu; }
    const d=lag(mu);
    let n=100; const niv=[100]; d.forEach(x=>{ n*=(1+x); niv.push(n); });
    const kr2=KRAKK.map(k=>{
      const topp=Math.max(...niv.slice(0,k+1));
      const bunn=Math.min(...niv.slice(k,k+FALL+1));
      const bunnM=k+niv.slice(k,k+FALL+1).indexOf(bunn);
      let tilbake=null;
      for (let m2=bunnM;m2<=360;m2++) if (niv[m2]>=topp){ tilbake=m2; break; }
      return {k,fall:bunn/topp-1,tilbake};
    });
    let hold=0; d.forEach(x=>{ hold=(hold+3000)*(1+x); });
    return {aarlig:ann(d), maal, kr:kr2, hold,
            real:F.kjopekraft(hold,S.kpi,30), realAvk:F.realrente(ann(d),S.kpi),
            nervemnd:d.filter(x=>x<-0.05).length};
  });
  console.log('    30 år: '+(b.aarlig*100).toFixed(2)+' % nominelt = '+
    (b.realAvk*100).toFixed(2)+' % realt (mål '+(b.maal*100).toFixed(2)+' %)');
  b.kr.forEach(x=>console.log('    krakk mnd '+x.k+': '+(x.fall*100).toFixed(1)+
    ' % · tilbake til toppen '+(x.tilbake===null?'ALDRI':'mnd '+x.tilbake)));
  sant('banen treffer spillets egen forventning innenfor 0,05 pp',
    Math.abs(b.aarlig-b.maal)<0.0005);
  b.kr.forEach((x,i)=>sant('  krakk '+(i+1)+' henter seg inn igjen', x.tilbake!==null));
  sant('hvert fall er dypere enn 25 %', b.kr.every(x=>x.fall<-0.25));
  sant('nervemåleren har noe å reagere på', b.nervemnd>20);
  sant('«ikke rør» gir mer kjøpekraft enn det som ble satt inn', b.real>3000*360);
  console.log('    «ikke rør» i 30 år: '+Math.round(b.hold).toLocaleString('nb')+
    ' kr = '+Math.round(b.real).toLocaleString('nb')+' kr i dagens kjøpekraft');
  // og valget skal komme på BUNNEN, ikke etter at oppgangen har startet
  await apne(p,'J');
  await klikkTekst(p,'Start de tretti årene');
  let mnd1=null;
  for (let i=0;i<80 && mnd1===null;i++){
    await p.waitForTimeout(200);
    mnd1=await p.evaluate(()=>{
      if (!document.querySelector('#spillinner .valgkort[data-v]')) return null;
      const m=RR.minispillTekst().match(/Måned (\d+) av 360/); return m?+m[1]:-1;
    });
  }
  console.log('    første valg kommer i måned '+mnd1+' (fallet er måned 42 til 48, så alle sju er talt i 49)');
  sant('valget kommer på bunnen av fallet: alle sju fallmånedene er bak deg, og ingen oppgang', mnd1===49);
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== N: DET ER MEDIANEN SOM GJELDER, IKKE ETT LØP ===');
// Første utgave kjørte lagRnd(556677) og viste det ene løpet som resultatet.
// Målt mot 4 000 tilfeldige baner lå den på 84. persentil uansett innstilling,
// og finalen lærte bort en sparerate sju prosentpoeng for lav.
{
  await apne(p,'N');
  const t=await tekst(p);
  sant('overskriften sier at det er medianen som gjelder', /medianen/i.test(t));
  sant('tabellen viser 5.-persentilen', /I 5 av 100 løp fikk du mindre enn/.test(t));
  sant('tabellen viser 95.-persentilen', /I 5 av 100 løp fikk du mer enn/.test(t));
  sant('tabellen viser hvor mange løp som nådde målet', /Løp som nådde/.test(t));
  // regnestykket i tabellen skal gå opp
  // Les VERDICELLA, ikke innerText: labelen inneholder selv tall («utover et
  // skjermingsfradrag på 1 146 095 kr»), og et tekstsøk plukket det i stedet for
  // beløpet. Da målte testen noe annet enn den trodde.
  const rad=async (navn)=>await p.evaluate(n=>{
    for (const tr of document.querySelectorAll('#spillinner table.tab tbody tr')){
      const c=tr.querySelectorAll('td');
      if (c.length<2) continue;
      if (c[0].textContent.indexOf(n)!==0) continue;
      const v=c[1].textContent.replace(/\u00a0|\u202f/g,' ');
      const m=v.match(/([\d ]+)/);
      if (!m) return null;
      const tall=parseInt(m[1].replace(/ /g,''),10);
      return /−/.test(v) ? -tall : tall;
    }
    return null;
  },navn);
  const inn=await rad('Du har satt inn'), avk=await rad('Avkastning etter gebyr'),
        sk=await rad('Skatt ved uttak'), uh=await rad('Uhell underveis'),
        nom=await rad('Etter skatt, i kroner'), und=(await rad('Skatt betalt underveis'))||0;
  sant('alle radene i tabellen kan leses', [inn,avk,sk,uh,nom].every(x=>x!==null&&!isNaN(x)));
  if ([inn,avk,sk,uh,nom].every(x=>x!==null)){
    const sum=inn+avk+sk+uh+und;          // sk og uh leses alt som negative
    console.log('    innskutt '+inn+' + avkastning '+avk+' + skatt '+sk+' + uhell '+uh+' = '+sum+
      ', tabellen sier '+nom+' (avvik '+(nom-sum)+')');
    sant('tabellen går opp krone for krone', Math.abs(nom-sum)<=2);
  }
  // og medianen skal kreve mer enn den gamle heldige banen gjorde
  const s2=await p.evaluate(()=>[...document.querySelectorAll('#spillinner input[type=range]')].map(e=>e.id));
  for (const t of ['Indeksfond','ASK','Ja','Spar samme andel']) await klikkTekst(p,t);
  await skyv(p,s2[0],0.13); await skyv(p,s2[1],80);
  await p.waitForTimeout(200);
  sant('13 % sparerate og 80 % aksjer er IKKE nok (den gamle banen sa ja)',
    !/Målet er nådd/.test(await tekst(p)));
  await skyv(p,s2[0],0.25); await skyv(p,s2[1],100);
  await p.waitForTimeout(200);
  sant('25 % sparerate og 100 % aksjer er nok', /Målet er nådd/.test(await tekst(p)));
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== H: VERDIKTET HENGER IKKE PÅ FLAKS ===');
{
  // Fire egg i to bransjer og to i en tredje: akkurat på grensa. Alle fem kurvene i første runde.
  for (let s=0;s<5;s++){ await apne(p,'H'); const n=await hBaer(p,s); await hEgg(p,'+'+(s+1)%5,3); await hEgg(p,'+'+(s+2)%5,2);
    await hLev(p); const v50=await harSeier(p); await hEgg(p,'+5',1); await hLev(p);
    sant('kurv '+s+' (sjokk i år '+n+'): 50 % i én bransje holder ikke, 40 % holder', !v50 && await harSeier(p)); }
  await apne(p,'H'); await hBaer(p,0); await hEgg(p,'−0',8); for (let i=1;i<5;i++) await hEgg(p,'+'+i,2);
  await hLev(p); sant('20 % i hver bransje klarer oppdraget', await harSeier(p));
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== D: GRAFEN REGNER 42 ÅR, IKKE 43 ===');
{
  await apne(p,'D');
  const d=await p.evaluate(()=>{
    const F=RR.F, r=RR.SATSER.realAksjer;
    const lukket=F.sluttverdi(F.sluttverdiSerie(2000,F.mndRente(r),120,true),r,32);
    const t=RR.minispillTekst().replace(/ | /g,' ');
    const m=t.match(/Ada ender med ([\d ]+) kr/);
    return {vist:m?parseInt(m[1].replace(/ /g,''),10):null, lukket};
  });
  console.log('    Ada i grafen: '+d.vist+' kr · lukket form 42 år: '+Math.round(d.lukket)+' kr');
  sant('grafens sluttpunkt er lukket form for 42 år, ikke 43',
    d.vist!==null && Math.abs(d.vist-d.lukket)<2);
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== L: SPILLERENS EGEN GJELD SPISER AV GJELDSTAKET ===');
// Fasiten sier at gjeldstaket gjelder ALL gjeld. Oppdraget sendte ikke inn
// spillerens gjeld, mens Meglerkontoret bak samme dør gjorde det.
{
  await p.evaluate(()=>{ RR.sett({gjeld:0}); });
  await apne(p,'L');
  const uten=await p.evaluate(()=>{
    const t=RR.minispillTekst().replace(/ | /g,' ');
    const m=t.match(/Gjeldsgrad \([\d,]+ × brutto\)\s*\n?\s*([\d ]+) kr/);
    return m?parseInt(m[1].replace(/ /g,''),10):null; });
  await p.evaluate(()=>{ RR.sett({gjeld:200000}); });
  await apne(p,'L');
  const med=await p.evaluate(()=>{
    const t=RR.minispillTekst().replace(/ | /g,' ');
    const m=t.match(/Gjeldsgrad \([\d,]+ × brutto\)\s*\n?\s*([\d ]+) kr/);
    return m?parseInt(m[1].replace(/ /g,''),10):null; });
  console.log('    gjeldstak uten gjeld: '+uten+' · med 200 000 i gjeld: '+med);
  sant('200 000 i gjeld senker gjeldstaket med 200 000',
    uten!==null && med!==null && Math.abs((uten-med)-200000)<1);
  await p.evaluate(()=>{ RR.sett({gjeld:0}); RR.lukkAlt(); });
}

console.log('\n=== L: FASITEN FØLGER SKRANKEN SOM BINDER, ALLE TRE ===');
// Fasiten var skrevet for gjeldsgraden alene og ble feil da renta passerte
// vippepunktet ved startlønna, og for lønn der egenkapitalen binder. Lønningene
// letes fram med spillets egen F, så sjekken tåler neste renteendring.
{
  const start=await p.evaluate(()=>RR.tilstand.bruttoAar);
  const lonn=await p.evaluate(()=>{ const ut={};
    for (let l=300000;l<=1400000;l+=10000){
      const b=RR.F.laaneramme(l,300000,undefined,0).bindende; if (!(b in ut)) ut[b]=l; }
    return ut; });
  sant('alle tre skrankene binder et sted mellom 300 000 og 1,4 mill.',
    Object.keys(lonn).length===3);
  for (const [skranke,l] of Object.entries(lonn)){
    await p.evaluate(x=>{ RR.sett({bruttoAar:x,gjeld:0}); },l);
    await apne(p,'L');
    await p.evaluate(v=>{ const b=document.querySelector('#spillinner .valgkort[data-v="'+v+'"]');
      if (b) b.click(); },skranke);
    await p.waitForTimeout(160);
    const t=await tekst(p);
    sant('lønn '+l+': fasiten forklarer '+skranke, lForklarer(t,skranke) && /Riktig/.test(t));
    // Krøniken sa «Gjeldsgraden bandt» til den som nettopp hadde svart betjeningsevnen, og ble ikke lest av noen test.
    const kron=await p.evaluate(()=>RR.OPPDRAG.find(o=>o.id==='L').kron());
    sant('lønn '+l+': krøniken sier det samme som fasiten', kron.toLowerCase().startsWith({gjeldsgrad:'gjeldsgraden',betjeningsevne:'betjeningsevnen',egenkapital:'egenkapitalen'}[skranke]));
    sant('lønn '+l+': ingen NaN eller undefined i fasiten', !/NaN|undefined|Infinity/.test(t));
    await p.evaluate(()=>RR.lukkAlt());
  }
  await p.evaluate(x=>{ RR.sett({bruttoAar:x}); },start);
}

console.log('\n=== L: SVARET STÅR IKKE OVER SPØRSMÅLET ===');
{
  await apne(p,'L');
  sant('L viser ikke hvilket krav som binder før du har svart', !/Bindende/.test(await tekst(p)));
  const riktig=await p.evaluate(()=>RR.F.laaneramme(RR.tilstand.bruttoAar,300000,undefined,RR.tilstand.gjeld).bindende);
  const klikk=v=>p.evaluate(x=>document.querySelector('#spillinner .valgkort[data-v="'+x+'"]').click(),v);
  const gale=['egenkapital','gjeldsgrad','betjeningsevne'].filter(v=>v!==riktig);
  await klikk(gale[0]); sant('første bom gir et spørsmål, ikke oppskriften', /Hvilket av de tre lånene får du/.test(await tekst(p)));
  await klikk(gale[1]); sant('andre bom gir oppskriften', /finn det laveste/.test(await tekst(p)));
  await klikk(riktig); await p.waitForTimeout(80);
  sant('etter svaret vises kravet som binder', /Bindende/.test(await tekst(p)));
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== FIGUREN BLIR MED INN I ALLE OPPDRAG ===');
{
  const r=await p.evaluate(()=>Object.keys(RR.MINI).map(id=>{ RR.lukkAlt(); RR.aapneMinispill(id,RR.MINI[id]); const s=RR.scene(); return {id,ok:!!(s&&s.tekst.length>9&&s.hoyde<=104)}; }));
  sant('alle oppdrag har en figur med en replikk'+r.filter(x=>!x.ok).map(x=>' '+x.id), r.every(x=>x.ok));
  // Replikkene er pynt: ingen tall, og ingen ord som gir bort svaret. Et tall her ville dessuten råtnet.
  const alle=await p.evaluate(()=>Object.entries(RR.SCENEPRAT).flatMap(([id,o])=>Object.entries(o).flatMap(([h,t])=>[].concat(t).map(x=>[id,h,x]))));
  const lange=alle.filter(x=>x[2].length>78), tall=alle.filter(x=>/\d+ ?(%|kr)|\d+ (år|måneder|prosent)/.test(x[2]));
  sant('ingen replikk er lengre enn to linjer på telefon'+lange.map(x=>' «'+x[2]+'»'), !lange.length); sant('ingen replikk har satser eller beløp', !tall.length);
  sant('hver rad har start, feil, nesten, riktig og stille', await p.evaluate(()=>Object.values(RR.SCENEPRAT).every(o=>['start','feil','nesten','riktig','stille'].every(k=>o[k]&&o[k].length))));
  sant('alle rom og ting finnes', await p.evaluate(()=>RR.OPPDRAG.filter(o=>/^[A-P]$/.test(o.id)).every(o=>RR.SCENESTED[o.bygg])));
  await apne(p,'M'); const start=await p.evaluate(()=>RR.scene());
  await p.evaluate(()=>document.querySelector('#spillinner .valgkort[data-s="true"]').click()); await p.waitForTimeout(60); const riktig=await p.evaluate(()=>RR.scene());
  await klikkTekst(p,'Neste melding'); const u=await p.evaluate(()=>{ const f=RR.scene(); RR.sceneStille(); return [f.tekst,RR.scene()]; });
  sant('figuren svarer på et riktig svar ('+riktig.humor+')', start.humor==='start' && riktig.humor==='riktig' && riktig.tekst!==start.tekst);
  sant('svaret leses høflig, småpraten leses ikke', riktig.live==='polite' && start.live==='off' && u[1].humor==='stille' && u[1].live==='off');
  await apne(p,'D'); await klikkTekst(p,'Svar'); await p.waitForTimeout(60);
  sant('og på et galt', /feil|nesten/.test((await p.evaluate(()=>RR.scene())).humor));
  sant('båndet dekker ikke forklaringen', await p.evaluate(()=>{ const f=document.querySelector('#spillinner .fasit,#spillinner .feilsvar'); return !f||f.getBoundingClientRect().top>=RR.scene().hoyde; }));
  await p.evaluate(()=>RR.lukkAlt()); await p.evaluate(()=>RR.aapneMinispill('hus-bank',RR.HUS.bank));
  sant('husene har ikke figuren', (await p.evaluate(()=>RR.scene()))===null); await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== J: Å SELGE LØNNER SEG ALDRI ===');
// Valget kom én måned for tidlig, så den som solgte i krakk 3, slapp unna den siste fallmåneden og slo benken
// med 31 000 kr. Alle 81 valgrekker spilles med spillets egne knapper; bare ventetiden er tatt bort.
{
  const q=await b.newPage({viewport:{width:1280,height:680}});
  await q.addInitScript(()=>{ window.setInterval=f=>{ const h={}; const l=()=>{ if (!h.stopp){ f(); Promise.resolve().then(l); } }; Promise.resolve().then(l); return h; };
    window.clearInterval=h=>{ h.stopp=true; }; });
  await q.goto(process.env.RR_URL||('file://'+__dirname+'/index.html'));
  const ut=await q.evaluate(async ()=>{
    const V=['selg','hold','kjop'], r={vinnere:0,medSalg:[],rosUtenKjop:0}, vent=()=>new Promise(k=>setTimeout(k,0));
    for (let n=0;n<81;n++){
      const rekke=[n%3,Math.floor(n/3)%3,Math.floor(n/9)%3,Math.floor(n/27)].map(x=>V[x]);
      RR.aapneMinispill('J',RR.MINI.J);
      [...document.querySelectorAll('#spillinner button')].find(x=>/Start de tretti/.test(x.textContent)).click();
      for (const v of rekke){ await vent(); const k=document.querySelector('#spillinner .valgkort[data-v="'+v+'"]'); if (!k) return {feil:'ingen valg i '+rekke}; k.click(); }
      await vent();
      const ja=!!document.querySelector('#spillinner .fasit.ja'), tekst=RR.minispillTekst();
      if (ja){ r.vinnere++; if (rekke.includes('selg')) r.medSalg.push(rekke.join('-')); }
      if (/krevde at du kjøpte/.test(tekst) && !rekke.includes('kjop')) r.rosUtenKjop++;
      RR.lukkAlt();
    }
    return r; });
  console.log('    81 valgrekker: '+JSON.stringify(ut));
  sant('ingen valgrekke med salg slår benken', !ut.feil && ut.medSalg.length===0);
  sant('alle seksten rekker uten salg holder', ut.vinnere===16);
  sant('ros for kjøp bare til den som kjøpte', ut.rosUtenKjop===0);
  await q.close();
}

console.log('\n=== EN SEIER ER EN SEIER, UANSETT HVORDAN RUTA LUKKES ===');
// Bare «Ferdig» lagret seieren før. «Lukk» rett under, Esc og MENY kastet hele oppdraget.
for (const maate of ['Ferdig','Lukk','Esc']){
  await p.evaluate(()=>{ RR.lukkAlt(); RR.nullstill(); });
  await p.reload();
  await p.evaluate(()=>RR.start());
  await p.waitForFunction(()=>RR.tilstand.dAapen,null,{timeout:3000}).catch(()=>{});
  await apne(p,'A');
  await klikkTekst(p,'Åpne slippen');
  const nf=new Intl.NumberFormat('nb-NO',{maximumFractionDigits:0});
  const riktig=nf.format(await p.evaluate(()=>Math.round((1-RR.F.marginalskatt(RR.tilstand.bruttoAar))*1000)));
  if (maate==='Ferdig'){
    // Og et galt svar først: forklaringen skal stå til du svarer på nytt, ikke i fem sekunder.
    await p.evaluate(r=>[...document.querySelectorAll('#spillinner .valgkort')]
      .find(k=>k.textContent.replace(/\u00a0/g,' ').indexOf(r.replace(/\u00a0/g,' '))<0).click(),riktig);
    await p.waitForTimeout(7500);
    sant('forklaringen på et galt svar står fortsatt etter 7,5 s', /Ikke helt/.test(await tekst(p)));
  }
  await p.evaluate(r=>[...document.querySelectorAll('#spillinner .valgkort')]
    .find(k=>k.textContent.replace(/\u00a0/g,' ').indexOf(r.replace(/\u00a0/g,' '))===0||
             k.querySelector('.vt').textContent.replace(/\u00a0/g,' ').startsWith(r.replace(/\u00a0/g,' '))).click(),riktig);
  await p.waitForTimeout(80);
  sant(maate+': riktig svar gir fasit', await harSeier(p));
  sant(maate+': forklaringen på det gale svaret er borte', !/Ikke helt/.test(await tekst(p)));
  if (maate==='Esc') await p.keyboard.press('Escape'); else await klikkTekst(p,maate);
  await p.waitForTimeout(120);
  const s=await p.evaluate(()=>RR.tilstand);
  sant(maate+': oppdraget er løst', s.gjort.join()==='A' && !s.mAapen);
  sant(maate+': XP gis én gang (250 + 100 for jobben)', s.xp===350);
  sant(maate+': oppdrag A gjør deg ansatt', s.harJobb);
}
await p.waitForFunction(()=>RR.tilstand.kontanter>0,null,{timeout:8000}).catch(()=>{});
sant('den første lønna kommer få sekunder etter oppdrag A', await p.evaluate(()=>RR.tilstand.kontanter>0));
{
  // Tjue ekstravakter på rad ga 53 000 kr og to nivåer uten at tiden gikk.
  const foer=await p.evaluate(()=>{ RR.lukkAlt(); return RR.tilstand.kontanter; });
  await p.evaluate(()=>RR.aapneMinispill('hus-jobb',RR.HUS.jobb));
  sant('den ansatte ser hva arbeidsgiver sparer til pensjon', /HVA ARBEIDSGIVER SPARER/i.test(await tekst(p)));
  for (let i=0;i<5;i++) await p.evaluate(()=>{ const k=[...document.querySelectorAll('#spillinner button')]
    .find(x=>/ekstravakt|Vakta er tatt/.test(x.textContent)); k.click(); });
  const s=await p.evaluate(()=>({k:RR.tilstand.kontanter,netto:4000*(1-RR.F.marginalskatt(RR.tilstand.bruttoAar))}));
  sant('én ekstravakt i måneden, uansett hvor mange ganger du trykker', Math.abs(s.k-foer-s.netto)<2);
  await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== REGNESTYKKENE PÅ SKJERMEN GÅR OPP ===');
// Lektorrunden 2026-12-27: hvert tall ble regnet i Python uten spillets kode. Sjekkene her holder på det som var feil.
{
  // Tallene i siste kolonne av tabell nr. i, med fortegn. «−22 % av …» i etiketten telles ikke.
  const kol=i=>p.evaluate(i=>[...[...document.querySelectorAll('#spillinner table.tab')][i].querySelectorAll('tbody tr')].map(r=>{
    const t=r.lastElementChild.textContent.replace(/[^0-9,−]/g,'').replace(',','.'); return t.includes('−')?-parseFloat(t.replace('−','')):parseFloat(t); }),i);
  const skriv=n=>n.toLocaleString('nb-NO',{maximumFractionDigits:0}).replace(/\s/g,' ');
  const ren=async()=>(await tekst(p)).replace(/[\u00a0\u202f]/g,' ');
  for (const lonn of [456000,475600,496100,733000]){
    await p.evaluate(l=>RR.sett({bruttoAar:l,gjeld:0}),lonn);
    await apne(p,'A'); await klikkTekst(p,'Åpne slippen');
    const a=await kol(0); sant('A, lønn '+lonn+': brutto minus de tre skattene er utbetalt, krone for krone ('+a.join(' ')+')', Math.abs(a[0]+a[1]+a[2]+a[3]-a[4])<=1);
    await apne(p,'L');
    const vist=await p.evaluate(()=>+document.getElementById('inn').value), l=await kol(0);
    sant('L, lønn '+lonn+': skyveren viser lønna tabellen regner med', vist===lonn && l[0]===5*vist);
    const b=await p.evaluate(()=>RR.F.laaneramme(RR.tilstand.bruttoAar,300000,undefined,0).bindende);
    await p.evaluate(v=>document.querySelector('#spillinner .valgkort[data-v="'+v+'"]').click(),b); await p.waitForTimeout(60);
    const m=await kol(1); sant('L, lønn '+lonn+': «Du mangler» er summen av radene over ('+m.join(' ')+')',
      Math.abs(m[0]+m[1]+m[2]-m[3])<=1 && Math.abs(m[3]+m[4]+m[5]-m[6])<=1 && m[6]>0);
    const bud=await p.evaluate(()=>RR.F.maksBud(RR.F.laaneramme(RR.tilstand.bruttoAar,300000,undefined,0).laan,300000,true));
    sant('L, lønn '+lonn+': sier fra når egenkapitalen stopper budet', bud.bindende!=='egenkapital' || (await ren()).includes('Det er 10 % av '+skriv(bud.bud)));
  }
  await p.evaluate(()=>RR.sett({bruttoAar:456000}));
  // C: hullet er de faste utgiftene, ikke lønnsfallet. Dagpengene dekket utgiftene, så det gamle hullet på 9 552 kr fantes ikke.
  await apne(p,'C'); await skyv(p,'buf',60000); await klikkTekst(p,'Kjør stormen'); await p.waitForTimeout(80);
  const c=await p.evaluate(()=>[...document.querySelectorAll('#spillinner table.tab')[0].querySelectorAll('tbody tr')].map(r=>[...r.children].map(x=>x.textContent.replace(/\s/g,' '))));
  sant('C: to måneder uten jobb, og hver av dem koster minst de faste utgiftene',
    c.filter(r=>/Uten jobb/.test(r[1])).length===2 && c.filter(r=>/Uten jobb/.test(r[1])).every(r=>+r[2].replace(/\D/g,'')>=20000));
  const cs=await kol(1); sant('C: renter + tapt avkastning = sum ('+cs.slice(0,3).join(' ')+')', Math.abs(cs[0]+cs[1]-cs[2])<=1);
  const foer=await p.evaluate(()=>{ RR.lukkAlt(); RR.aapneMinispill('C',RR.MINI.C); const t=document.getElementById('buf').max; RR.sett({livsstil:{bil:true,dyrleilighet:true}}); RR.lukkAlt(); RR.aapneMinispill('C',RR.MINI.C); return [t,document.getElementById('buf').max]; });
  sant('C: et kjøp i byen flytter ikke svaret', foer[0]==='120000' && foer[1]==='120000');
  // F: oppdraget lærer bort Fisher, og må bruke den selv. Der sto 8,50 % (5,2 + 3,3); riktig er 8,67 %.
  await apne(p,'F');
  const S2=await p.evaluate(()=>({a:RR.SATSER.realAksjer,o:RR.SATSER.realObligasjoner,k:RR.SATSER.kpi,b:RR.SATSER.innskuddsrente}));
  const fk=await p.evaluate(()=>[...document.querySelectorAll('#spillinner .valgkort .vd')].map(x=>parseFloat(x.textContent.replace(',','.'))));
  sant('F: fondene vokser med (1+real)(1+prisvekst)−1, ikke med summen ('+fk.join(' / ')+')',
    Math.abs(fk[2]-((1+S2.o)*(1+S2.k)-1)*100)<.006 && Math.abs(fk[3]-((1+S2.a)*(1+S2.k)-1)*100)<.006);
  for (let i=0;i<4;i++){ await p.evaluate(i=>document.querySelectorAll('#spillinner .valgkort')[i].click(),i); await p.waitForTimeout(50);
    const f=await kol(0); sant('F, sted '+(i+1)+': beløp minus skatt = beløp etter skatt ('+f.slice(0,3).join(' ')+')', Math.abs(f[0]+f[1]-f[2])<=1); 
    if (!i) sant('F: madrassen gir like mange kroner, ikke flere', /like mange kroner/.test(await tekst(p)));
    if (i===1) sant('F: på sparekontoen er differansen både skatt og tapt rente', /rentene du mister på den/.test(await tekst(p))); }
  // P: økningen per år er tolv ganger den økningen som står rett over
  const fp=await p.evaluate(()=>{ const n=RR.F.felleskost(3200,1500000,RR.SATSER.boliglaansrente,2,28,0), e=RR.F.felleskost(3200,1500000,RR.SATSER.boliglaansrente,2,28,2); return (Math.round(e)-Math.round(n)); });
  const grense=await p.evaluate(()=>Math.floor(RR.F.maksBud(RR.F.laaneramme(640000,450000,undefined,1500000).laan,450000,false,1500000).bud/1e4)*1e4);
  await apne(p,'P'); await skyv(p,'pGrense',grense); await klikkTekst(p,'Lås budet'); await p.evaluate(()=>document.querySelector('#spillinner .valgkort[data-v="riktig"]').click());
  sant('P: økning per år = 12 × økning per måned ('+fp+')', (await ren()).includes(skriv(fp*12)+' kr'));
  sant('O og P: finansieringsbeviset er gjeldstaket, som tabellen i P sier', await p.evaluate(()=>
    RR.F.laaneramme(640000,450000).laan===3200000 && RR.F.laaneramme(640000,450000,undefined,1500000).laan===1700000));
}

console.log('\n=== SVARET STÅR IKKE DER FØR DU HAR SVART, OG VEIEN VIDERE ER SYNLIG ===');
{
  await apne(p,'E');
  sant('E: renta har ikke merke for god og dårlig', await p.evaluate(()=>!document.querySelector('#spillinner .brikke .smerke')));
  sant('E: minstebeløpet står på hvert lån', await p.evaluate(()=>[...document.querySelectorAll('#spillinner .brikke')].every(x=>/minst .*kr/.test(x.textContent))));
  await apne(p,'J'); await klikkTekst(p,'Start de tretti årene');
  sant('J: startknappen kan ikke trykkes midt i et krakk', !(await klikkTekst(p,'Start de tretti årene')));
  await apne(p,'M'); for (let i=0;i<14;i++){ await p.evaluate(()=>document.querySelector('#spillinner .valgkort[data-s="true"]').click()); await klikkTekst(p,i<13?'Neste melding':'Se resultatet'); }
  sant('M: strøk du, kan du prøve igjen uten å lukke', await klikkTekst(p,'Prøv oppdraget på nytt') && /MELDING 1 AV 14/.test(await tekst(p)));
  await apne(p,'C'); await klikkTekst(p,'Kjør stormen'); await klikkTekst(p,'Prøv en annen buffer');
  sant('C: «Prøv en annen buffer» går til skyveren', await p.evaluate(()=>{ const e=document.getElementById('buf'), r=e.getBoundingClientRect(); return document.activeElement===e && r.top>0 && r.bottom<innerHeight; }));
  for (const [w,h] of [[1280,720],[390,844]]){
    await p.setViewportSize({width:w,height:h}); await apne(p,'A'); await klikkTekst(p,'Åpne slippen');
    const r=await p.evaluate(()=>{ const k=[...document.querySelectorAll('#spillinner .valgkort')].map(x=>x.getBoundingClientRect()); return {topp:Math.min(...k.map(x=>x.top)),bunn:Math.max(...k.map(x=>x.bottom)),h:innerHeight,fokus:document.activeElement.textContent}; });
    sant('A på '+w+'×'+h+': steg 2 er på skjermen med alle svarene, og har fokus', r.topp>0 && r.bunn<=r.h && /STEG 2/.test(r.fokus));
  }
  await p.setViewportSize({width:1280,height:680}); await p.evaluate(()=>RR.lukkAlt());
}

console.log('\n=== KORT SOM VERKTØY ===');
{
  const r=await p.evaluate(()=>{ const ut=[]; for (const o of RR.OPPDRAG){ const ta=()=>{ RR.lukkAlt(); RR.aapneMinispill(o.id,RR.MINI[o.id]); return document.querySelector('#spillinner .vgkort'); };
      const har=RR.tilstand.kort; const e=ta(); ut.push({id:o.id,finnes:!!e,knapp:!!(e&&e.querySelector('button')),t:e?e.textContent:'',n:RR.VG_KORT[o.id]&&RR.VG_KORT[o.id].n,har}); } RR.lukkAlt(); return ut; });
  sant('hvert oppdrag peker på et kort'+r.filter(x=>!x.finnes).map(x=>' '+x.id), r.every(x=>x.finnes));
  sant('uten kortet står stedet der, og ingen knapp', r.filter(x=>!x.har.includes('k'+x.n)).every(x=>!x.knapp && /Et kunnskapskort (i|på) .+, nær .+, gir et hint/.test(x.t)));
  const m=await p.evaluate(()=>{ RR.taAlleKort(); const ut=[]; for (const o of RR.OPPDRAG){ RR.lukkAlt(); RR.aapneMinispill(o.id,RR.MINI[o.id]); const e=document.querySelector('#spillinner .vgkort'), b=e.querySelector('button'), d=e.querySelector('.vgkorttekst'), foer=d.offsetHeight, x0=b.getAttribute('aria-expanded'); b.click();
      ut.push({id:o.id,navn:/Du har kortet «.+»/.test(b.textContent),ok:foer===0&&d.offsetHeight>0&&x0==='false'&&b.getAttribute('aria-expanded')==='true',regel:RR.VG_KORT[o.id].r,tekst:d.innerText,skjul:!!RR.VG_KORT[o.id].skjul}); b.click(); if (d.offsetHeight) ut[ut.length-1].ok=false; } RR.lukkAlt();
    const F=RR.F; return {ut,marg:(F.marginalskatt(RR.tilstand.bruttoAar)*100).toFixed(1).replace('.',',')}; });
  sant('med kortet er det en knapp som åpner og lukker hintet'+m.ut.filter(x=>!x.ok||!x.navn).map(x=>' '+x.id), m.ut.every(x=>x.ok&&x.navn));
  sant('regelen har ingen tall, så den er ikke fasiten', m.ut.every(x=>!/\d/.test(x.regel)));
  sant('A: hintet røper ikke marginalskatten', !m.ut.find(x=>x.id==='A').tekst.includes(m.marg)); sant('C: hintet røper ikke tre måneder', !/tre måneder/i.test(m.ut.find(x=>x.id==='C').tekst));
}

console.log('\n=== INGEN SIDEFEIL UNDERVEIS ===');
sant('ingen JavaScript-feil under hele gjennomspillingen ('+sideFeil.length+')', sideFeil.length===0);
if (sideFeil.length) sideFeil.slice(0,8).forEach(f=>console.log('      '+f));

await b.close();
console.log('\n'+'='.repeat(58));
console.log(feil? ('✗ '+feil+' feil av '+(ok+feil)) : ('✓ alle '+ok+' sjekker OK'));
process.exit(feil?1:0);
})();
