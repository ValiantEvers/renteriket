// test-livet.js — livet i byen: tre måneder per oppdrag, valgene, naboene, stjernene, merkene, fargene og slutten.
// Første del spilles med ekte klikk og taster fra START. RR brukes ellers til å komme raskt til en tilstand.
const {chromium}=require('playwright');
const CHROMIUM=require('./test-chromium');
let ok=0, feil=0;
function sant(n,x){ if (x) ok++; else { feil++; console.log('  ✗ '+n); } }
const URL_=process.env.RR_URL||('file://'+__dirname+'/index.html');
const naer=(a,b,t)=>Math.abs(a-b)<=(t===undefined?1:t);

(async()=>{
const b=await chromium.launch({executablePath:CHROMIUM,args:['--no-sandbox']});
const feilP=[];
async function ny(sok,opts){ const k=await b.newContext(Object.assign({viewport:{width:1366,height:700}},opts||{})); const p=await k.newPage();
  p.on('pageerror',e=>feilP.push(e.message)); await p.goto(URL_+(sok?(URL_.includes('?')?'&':'?')+sok:'')); return p; }
const start=async p=>{ await p.evaluate(()=>RR.start()); await p.waitForFunction(()=>RR.tilstand.dAapen,null,{timeout:3000}).catch(()=>{}); await p.evaluate(()=>RR.lukkAlt()); };
const kvartal=p=>p.waitForFunction(()=>RR.tilstand.mAapen==='kvartal',null,{timeout:9000}).then(()=>true,()=>false);
// Løser oppdrag A med ekte klikk. gale = hvor mange gale svar først.
const loesA=async (p,gale)=>{ await p.evaluate(()=>RR.aapneMinispill('A',RR.MINI.A)); await p.click('#spillinner button:has-text("Åpne slippen")');
  const svar=await p.evaluate(()=>String(Math.round((1-RR.F.marginalskatt(RR.tilstand.bruttoAar))*1000)));
  const kort=p.locator('#spillinner .valgkort'); const n=await kort.count(); let g=gale||0;
  for (let i=0;i<n&&g;i++) if (!(await kort.nth(i).innerText()).replace(/\D/g,'').startsWith(svar)){ await kort.nth(i).click(); g--; }
  for (let i=0;i<n;i++) if ((await kort.nth(i).locator('.vt').innerText()).replace(/\D/g,'')===svar) await kort.nth(i).click(); };

console.log('\n=== TRE MÅNEDER SENERE, SPILT MED KLIKK OG TASTER ===');
{
  const p=await ny(); await start(p); await loesA(p,0);
  sant('tre stjerner uten feil, og gjetningen teller ikke som feil', /★★★/.test(await p.innerText('.mfot.ferdig')));
  await p.click('button:has-text("Ferdig")');
  sant('valget kommer av seg selv', await kvartal(p));
  const s0=await p.evaluate(()=>({t:RR.tilstand,stat:RR.stat,marg:RR.F.marginalskatt(RR.tilstand.bruttoAar)}));
  sant('tre måneder er gått, og lønna er kommet', s0.t.mnd===3 && s0.t.kontanter>25000);
  sant('ingen tabell og ingen «Videre» før du har valgt', !(await p.locator('.byliste').count()) && !(await p.locator('button:has-text("Videre")').count()));
  // Tastatur: overskriften har fokus, Tab til første valg, Enter
  let truffet=false; for (let i=0;i<6&&!truffet;i++){ await p.keyboard.press('Tab'); truffet=await p.evaluate(()=>document.activeElement.dataset.liv==='a'); }
  sant('første valg nås med Tab', truffet); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  const s1=await p.evaluate(()=>RR.tilstand);
  sant('lørdagsjobben ga 12 000 minus marginalskatten', naer(s1.kontanter-s0.t.kontanter,12000*(1-s0.marg)));
  sant('og kostet trivsel', s1.trivsel===s0.t.trivsel-8);
  sant('valget kan ikke gjøres om', await p.evaluate(()=>[...document.querySelectorAll('[data-liv]')].every(x=>x.disabled)));
  const rad=await p.evaluate(()=>[...document.querySelectorAll('.byliste li')].map(l=>[l.className,l.innerText]));
  sant('tabellen har fire, og du er merket med tegn og ikke bare farge', rad.length===4 && rad.filter(r=>r[0]==='deg'&&/▶ Du/.test(r[1])).length===1);
  sant('«Videre» er på skjermen', await p.evaluate(()=>{ const r=[...document.querySelectorAll('#spillinner button')].find(x=>x.textContent==='Videre').getBoundingClientRect(); return r.top>=0&&r.bottom<=innerHeight; }));
  sant('«Lukk» er borte når «Videre» er der', !(await p.locator('#spillinner button:has-text("Lukk")').count()));
  await p.click('button:has-text("Videre")'); await p.waitForTimeout(3600);
  sant('det kommer ikke et kvartal til før neste oppdrag', !(await p.evaluate(()=>RR.tilstand.mAapen)));
  await p.context().close();
}

console.log('\n=== KVARTALET GÅR IKKE TAPT ===');
{
  const p=await ny(); await start(p); await loesA(p,0); await p.reload(); await p.evaluate(()=>RR.start());
  sant('lukkes fanen etter riktig svar, kommer kvartalet neste gang', await kvartal(p));
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  sant('Esc hopper over valget uten å hoppe over månedene', await p.evaluate(()=>RR.tilstand.mnd===3 && !RR.tilstand.mAapen && !RR.tilstand.ventende.length));
  await p.context().close();
  const q=await ny('laerer'); await start(q); await loesA(q,0); await q.click('button:has-text("Ferdig")'); await q.waitForTimeout(3600);
  sant('lærermodus har verken kvartal eller grå by', await q.evaluate(()=>!RR.tilstand.mAapen && RR.SONER.every(s=>RR.graahet(s.id)===0)));
  await q.context().close();
}

console.log('\n=== HVERT VALG: BEGGE SVAR, SAMME UTFALL HVER GANG ===');
{
  const p=await ny(); await start(p);
  const r=await p.evaluate(()=>{ const ut=[]; RR.liv(false);
    const ids=RR.OPPDRAG.map(o=>o.id), uten=ids.filter(i=>!RR.LIVET[i]);
    for (const id of Object.keys(RR.LIVET)) for (const k of ['a','b']){ const res=[];
      for (let n=0;n<2;n++){ RR.nullstill(); RR.sett({kontanter:60000,buffer:20000,portefolje:50000,gjeld:0,harJobb:true,bruttoAar:456000}); RR.settMnd(0); RR.settStat({ko:[id],trivsel:50,naboer:undefined,merker:[],valg:{},trekk:'konto'});
        RR.visKvartal(); RR.sett({kontanter:60000,buffer:20000,portefolje:50000,gjeld:0}); const f=RR.tilstand; document.querySelector('[data-liv='+k+']').click(); const e=RR.tilstand;
        const kr=(e.kontanter+e.buffer+e.portefolje-e.gjeld)-(f.kontanter+f.buffer+f.portefolje-f.gjeld);
        res.push({kr:Math.round(kr),liv:e.trivsel-f.trivsel,tekst:document.querySelector('.livsvar').innerText,hvem:!!RR.FOLK.find(x=>x.id===RR.LIVET[id].hvem)}); RR.lukkAlt(); }
      ut.push({id:id+k,likt:JSON.stringify(res[0].tekst)===JSON.stringify(res[1].tekst)&&res[0].kr===res[1].kr,...res[0]}); }
    return {ut,uten}; });
  sant('alle oppdrag utenom finalen har et valg', r.uten.join()==='N');
  for (const x of r.ut){ const t=x.tekst.replace(/[\u00a0 ]/g,'');
    sant(x.id+': figuren finnes, teksten er ren og utfallet er likt begge ganger', x.hvem && x.likt && x.tekst.length>60 && !/NaN|undefined|Infinity/.test(x.tekst));
    if (x.id!=='Ea') sant(x.id+': beløpet som vises, er det som skjer ('+x.kr+' kr)', x.kr===0 ? !/💰/.test(t) : t.includes('💰'+(x.kr>0?'+':'−')+Math.abs(x.kr)+'kr'));
    sant(x.id+': det koster eller gir noe', x.kr!==0||x.liv!==0); }
  const v=id=>r.ut.find(x=>x.id===id);
  sant('verken «a» eller «b» gir alltid mest trivsel', r.ut.some((x,i)=>i%2===0&&x.liv>r.ut[i+1].liv) && r.ut.some((x,i)=>i%2===0&&x.liv<r.ut[i+1].liv));
  // Fasitene i valgene, regnet på nytt med andre formler enn spillet
  const S=await p.evaluate(()=>RR.SATSER); let sp=0; const m=Math.pow(1+S.realAksjer,1/12); for (let i=0;i<720;i++) sp=(sp+100)*m;
  const tall=x=>x.toString().replace(/\B(?=(\d{3})+(?!\d))/g,' '), rens=x=>x.replace(/\u00a0/g,' ');
  sant('Veras gris: '+Math.round(sp)+' kr', rens(v('Db').tekst).includes(tall(Math.round(sp/1e4)*1e4)+' kr'));
  let g=40000,mn=0; while (g>0){ g=g*(1+S.forbrukslaansrente/12)-1500; mn++; } sant('Rolfs lån er borte om '+mn+' måneder', v('Ea').tekst.includes(mn+' måneder') && v('Ea').kr===-40000+0*mn);
  sant('ett prosentpoeng på 2,3 mill. er rundt 1 500 i måneden', rens(v('Lb').tekst).includes(tall(Math.round(2300000*.01*(1-S.rentefradrag)/12/100)*100)+' kr'));
  sant('lønnsøkning på 2 % er et kutt', v('Fa').tekst.includes(((1-(1.02/(1+S.kpi)))*100).toFixed(1).replace('.',',')+' %'));
  await p.context().close();
}

console.log('\n=== NABOENE: SAMME LØNN, SAMME MARKED, SAMME UHELL ===');
{
  const p=await ny(); await start(p);
  const r=await p.evaluate(()=>{ RR.liv(false); RR.aapneMinispill('hus-jobb',RR.HUS.jobb); [...document.querySelectorAll('#spillinner button')].find(x=>/Ta jobben/.test(x.textContent)).click(); const S=RR.SATSER; RR.nyMaaned(); RR.nyMaaned(); const to=RR.stat.naboer.find(n=>n.id==='halvard').k;
    for (let i=2;i<48;i++) RR.nyMaaned(); return {to,netto:RR.F.lonnsskatt(456000).netto/12,t:RR.tabell().map(x=>[x.id,Math.round(x.formue)]),s:S.innskuddsrente*(1-S.alminnelig)/12,kpi:S.kpi}; });
  const utg=m=>20000*Math.pow(1+r.kpi,m/12), fasit=(r.netto-utg(1))*(1+r.s)+r.netto-utg(2);
  sant('Halvard etter to måneder, regnet på nytt: '+Math.round(fasit)+' kr', naer(r.to,fasit));
  const f=Object.fromEntries(r.t); console.log('    etter fire år: '+r.t.map(x=>x.join(' ')).join(' · '));
  sant('i et vanlig marked er rekkefølgen Fru Åkre, Halvard, Nils', f.aakre>f.halvard && f.halvard>f.nils);
  sant('den som lar pengene stå, ligger bak Halvard, som har dem på sparekonto', f.deg<f.halvard);
  await p.context().close();
}

console.log('\n=== FAST TREKK ===');
{
  const p=await ny(); await start(p);
  const r=await p.evaluate(()=>{ RR.liv(false); RR.loesOppdrag('A'); RR.lukkAlt(); const ut={}; const bruk=(t,n)=>{ RR.sett({kontanter:0,buffer:0,portefolje:0,innskutt:0,gjeld:0}); RR.settStat({trekk:t}); for (let i=0;i<n;i++) RR.nyMaaned(); const s=RR.tilstand; return [s.kontanter,s.buffer,s.portefolje].map(Math.round); };
    ut.laast=bruk('fond',4); RR.loesOppdrag('B'); RR.loesOppdrag('C'); ut.fondFoerH=bruk('fond',4); ut.buffer=bruk('buffer',12); ['D','G','H'].forEach(i=>RR.loesOppdrag(i)); RR.lukkAlt(); ut.fond=bruk('fond',14); ut.tre=3*RR.tilstand.utgiftNaa; ut.proto=bruk('__proto__',1); return ut; });
  sant('trekk til bufferen er låst før oppdrag C', r.laast[1]===0 && r.laast[2]===0);
  sant('og til fond før oppdrag H', r.fondFoerH[2]===0);
  sant('bufferen fylles og stopper på tre måneder', r.buffer[1]>50000 && r.buffer[1]<=r.tre*1.02 && r.buffer[2]===0);
  sant('etter bufferen går resten i fond, og litt står igjen på konto', r.fond[2]>20000 && r.fond[0]<=5001);
  await p.context().close();
}

console.log('\n=== STJERNER ===');
{
  const p=await ny(); await start(p); await p.evaluate(()=>RR.liv(false)); const st=()=>p.evaluate(()=>RR.stjernerFor('A'));
  await loesA(p,3); sant('tre feil gir én stjerne', await st()===1); await p.click('button:has-text("Ferdig")');
  await loesA(p,1); sant('én feil neste gang gir to', await st()===2 && /én feil/.test(await p.innerText('.mfot.ferdig'))); await p.click('button:has-text("Ferdig")');
  await loesA(p,0); await p.click('button:has-text("Ferdig")'); await loesA(p,3); sant('et dårligere forsøk tar ikke stjernene tilbake', await st()===3);
  await p.evaluate(()=>{ RR.lukkAlt(); RR.vekslePause(); });
  sant('menyen viser stjernene med ord for skjermlesere', await p.locator('#pauseinner [aria-label="3 av 3 stjerner"]').count()===1);
  await p.context().close();
}

console.log('\n=== FARGENE KOMMER TILBAKE ===');
{
  const p=await ny(); await start(p); await p.waitForTimeout(2300);
  // Metning målt i pikslene, midt på taket til LEILIGHETEN.
  const metning=()=>p.evaluate(()=>{ const h=RR.BYGG.find(x=>x.id==='leilighet'); RR.flyttTil(h.x+h.w/2,h.y+h.h/2+130); return new Promise(k=>requestAnimationFrame(()=>requestAnimationFrame(()=>{ const c=document.getElementById('cv'), g=c.getContext('2d'); let s=0;
    const d=g.getImageData(c.width/2-60,c.height/2-150,120,60).data; for (let i=0;i<d.length;i+=4){ const a=Math.max(d[i],d[i+1],d[i+2]), z=Math.min(d[i],d[i+1],d[i+2]); s+=a?(a-z)/a:0; } k(s/(d.length/4)); }))); });
  const graa=await metning(), g0=await p.evaluate(()=>RR.graahet('start'));
  await p.evaluate(()=>{ RR.liv(false); RR.OPPDRAG.filter(o=>['leilighet','jobb','kafe'].includes(o.bygg)).forEach(o=>RR.loesOppdrag(o.id)); }); await p.waitForTimeout(1900); const farge=await metning();
  console.log('    metning i Startgata: '+graa.toFixed(3)+' før, '+farge.toFixed(3)+' etter oppdragene der');
  sant('Startgata er grå i starten og i farger når oppdragene der er løst', g0>.4 && farge>graa*1.4 && await p.evaluate(()=>RR.graahet('start')===0));
  sant('de andre bydelene er fortsatt grå', await p.evaluate(()=>RR.graahet('bors')>.4));
  await p.context().close();
}

console.log('\n=== MERKER OG SLUTT ===');
{
  const p=await ny(null,{permissions:['clipboard-read','clipboard-write']}); await start(p);
  const m=await p.evaluate(()=>{ RR.liv(false); RR.loesAlle(); RR.lukkAlt(); const har=()=>RR.stat.merker||[];
    RR.sett({gjeld:5000,harJobb:true,kontanter:1e5}); RR.settStat({ko:['E']}); RR.visKvartal(); document.querySelector('[data-liv=b]').click(); RR.lukkAlt(); const med=har().includes('fri');
    RR.sett({gjeld:0}); RR.settStat({ko:['J']}); RR.visKvartal(); document.querySelector('[data-liv=b]').click(); RR.lukkAlt(); return {med,etter:har()}; });
  sant('gjeldsmerket kommer når gjelden er borte, ikke før', !m.med && m.etter.includes('fri'));
  sant('valgene gir sine merker', m.etter.includes('nei') && m.etter.includes('kald'));
  const typer=await p.evaluate(()=>[[9e6,90],[9e6,10],[0,90],[0,10]].map(([k,t])=>{ RR.sett({kontanter:k,buffer:0,portefolje:0,gjeld:0}); RR.settStat({trivsel:t}); RR.visSlutt(); const s=document.querySelector('.type b').textContent; RR.lukkAlt(); return s; }));
  sant('fire ulike slutter ('+typer.join(', ')+')', new Set(typer).size===4);
  await p.evaluate(()=>RR.visSlutt()); await p.click('button:has-text("Kopier resultatet")'); await p.waitForTimeout(150);
  const t=await p.evaluate(()=>navigator.clipboard.readText().catch(()=>RR.delTekst()));
  sant('resultatet kan deles, uten kronebeløp', /RENTERIKET · /.test(t) && /plass av 4/.test(t) && /evers\.no\/renteriket/.test(t) && !/\d kr/.test(t));
  sant('slutten har ingen rusk', !/NaN|undefined|Infinity/.test(await p.evaluate(()=>RR.minispillTekst())));
  await p.context().close();
}

console.log('\n=== ØDELAGT LAGRING ===');
{
  const p=await ny(); await start(p);
  for (const s of ['{"naboer":"x","stjerner":[1],"ko":{"a":1},"trekk":"__proto__","trivsel":"mye","merker":7,"valg":null,"dyrest":{"kr":"x"}}','{"naboer":[{"id":"aakre"},{"id":"halvard","k":null},{"id":"nils","g":"z"}],"stjerner":{"A":99,"B":-4,"C":"x"},"ko":["Z",5,"A"],"trivsel":-1e9}']){
    await p.evaluate(v=>{ localStorage.setItem('rr-stat',v); localStorage.setItem('rr-gjort','["A","B","N"]'); localStorage.setItem('rr-jobb','true'); localStorage.setItem('rr-mnd','7'); },s); await p.reload();
    const t=await p.evaluate(()=>{ RR.start(); RR.lukkAlt(); let t=''; for (const f of ['Oppdrag','Merker','Statistikk']){ RR.vekslePause(); [...document.querySelectorAll('#pause .fane button')].find(x=>x.textContent===f).click(); t+=document.getElementById('pauseinner').textContent; RR.vekslePause(); } RR.settStat({ko:['B']}); RR.visKvartal(); t+=RR.minispillTekst(); RR.lukkAlt(); RR.visSlutt(); return t+RR.minispillTekst(); });
    sant('søppel i rr-stat gir ikke rusk på skjermen ('+s.slice(0,22)+'…)', !/NaN|undefined|Infinity|\[object/.test(t));
  }
  await p.context().close();
}

console.log('\n=== TITTELEN ===');
{
  const p=await ny(); await p.waitForTimeout(500);
  sant('byen tegnes bak tittelen, i farger', await p.evaluate(()=>{ const c=document.getElementById('cv'), d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; const s=new Set(); for (let i=0;i<d.length;i+=4001*4) s.add(d[i]+','+d[i+1]+','+d[i+2]); return s.size>12 && RR.graahet('bors')===0; }));
  sant('HUD-en vises ikke før spillet er i gang', await p.evaluate(()=>getComputedStyle(document.getElementById('hud')).visibility==='hidden'));
  await p.focus('#tittel a'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  sant('Enter på lenken åpner rentegåten, ikke spillet', /dagens\.html/.test(p.url()));
  await p.context().close();
}
sant('ingen sidefeil'+(feilP.length?': '+feilP[0]:''), feilP.length===0);
await b.close();
console.log('\n'+'='.repeat(58));
console.log(feil? ('✗ '+feil+' feil av '+(ok+feil)) : ('✓ alle '+ok+' sjekker OK'));
process.exit(feil?1:0);
})();
