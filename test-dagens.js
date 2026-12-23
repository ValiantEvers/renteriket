// test-dagens.js — dagens rentegåte: lik for alle, ny ved midnatt i Oslo, riktig regnet, og mulig å spille på telefon.
const {chromium}=require('playwright');
const CHROMIUM=require('./test-chromium');
const fs=require('fs'), path=require('path'), {pathToFileURL}=require('url');
let ok=0, feil=0;
function sant(n,x){ if (x) ok++; else { feil++; console.log('  ✗ '+n); } }
const BASE=process.env.RR_URL||pathToFileURL(path.join(__dirname,'index.html')).href, SIDE=BASE.replace(/index\.html$/,'dagens.html');
const kilde=fs.readFileSync(path.join(__dirname,'dagens.html'),'utf8');

(async()=>{
const b=await chromium.launch({executablePath:CHROMIUM,args:['--no-sandbox']}); const feilP=[];
async function ny(tid,opts){ const k=await b.newContext(Object.assign({viewport:{width:390,height:700},hasTouch:true,isMobile:true},opts||{})); const p=await k.newPage(); p.on('pageerror',e=>feilP.push(e.message));
  if (tid) await p.clock.setFixedTime(new Date(tid)); await p.goto(SIDE); return p; }

console.log('\n=== FASITENE, REGNET PÅ NYTT ===');
{
  const p=await ny('2026-12-24T12:00:00Z');
  const alle=await p.evaluate(()=>Array.from({length:371},(_,i)=>{ const d=new Date(Date.UTC(2026,11,24+i)).toISOString().slice(0,10), g=DG.gaate(d); return {d,q:g.q.replace(/<[^>]+>/g,'').replace(/\u00a0/g,' '),svar:g.svar,enhet:g.enhet,tekst:(g.regn+' '+g.laer).replace(/\u00a0/g,' ')}; }));
  const T=s=>+s.replace(/ /g,''), P=s=>+s.replace(',','.')/100, typer={};
  // Hver type kjennes igjen på teksten, og svaret regnes ledd for ledd fra tallene i spørsmålet. Ingen formler fra siden.
  const regn=[
    ['spar',/^Du sparer ([\d ]+) kr i måneden i (\d+) år, og pengene vokser ([\d,]+) % i året/,m=>{ let k=0; const v=Math.pow(1+P(m[3]),1/12); for (let i=0;i<m[2]*12;i++) k=(k+T(m[1]))*v; return k; }],
    ['doble',/^Pengene vokser ([\d,]+) % i året\. Hvor mange hele år/,m=>{ let k=1,n=0; while (k<2-1e-9){ k*=1+P(m[1]); n++; } return n; }],
    ['pris',/koster ([\d ]+) kr i dag\. Prisene stiger ([\d,]+) % i året\. Hva koster det om (\d+) år/,m=>{ let k=T(m[1]); for (let i=0;i<+m[3];i++) k*=1+P(m[2]); return k; }],
    ['laan',/^Du låner ([\d ]+) kr til ([\d,]+) % rente .* i (\d+) år/,m=>{ let lo=0,hi=1e6; for (let j=0;j<80;j++){ const t=(lo+hi)/2; let r=T(m[1]); for (let i=0;i<m[3]*12;i++) r=r*(1+P(m[2])/12)-t; if (r>0) lo=t; else hi=t; } return lo; }],
    ['kort',/^Du skylder ([\d ]+) kr på kredittkortet, med ([\d,]+) % rente\. Du betaler ([\d ]+) kr/,m=>{ let g=T(m[1]),s=0; const i=P(m[2])/12,t=T(m[3]); while (g*(1+i)>t){ s+=g*i; g=g*(1+i)-t; } return s+g*i; }],
    ['gebyr',/^To like fond vokser 7 % i året\. Det ene tar ([\d,]+) % mer i gebyr\. Du sparer ([\d ]+) kr i måneden i (\d+) år/,m=>{ let a=0,c=0; for (let i=0;i<+m[3];i++){ a=(a+T(m[2])*12)*1.07; c=(c+T(m[2])*12)*(1.07-P(m[1])); } return a-c; }],
    ['maal',/^Du vil ha ([\d ]+) kr om (\d+) år\. Pengene vokser ([\d,]+) % i året/,m=>{ let k=0; const v=Math.pow(1+P(m[3]),1/12); for (let i=0;i<m[2]*12;i++) k=(k+1)*v; return T(m[1])/k; }]];
  let avvik=0, uten=0; for (const g of alle){ const t=regn.find(x=>x[1].test(g.q)); if (!t){ uten++; continue; } typer[t[0]]=(typer[t[0]]||0)+1; const s=t[2](g.q.match(t[1])); if (Math.abs(s/g.svar-1)>.004){ avvik++; if (avvik<4) console.log('      '+g.d+' '+g.q+' side '+g.svar+' test '+s); } }
  console.log('    371 dager: '+JSON.stringify(typer));
  sant('alle fasitene stemmer med en egen utregning', avvik===0 && uten===0);
  sant('hver uke har alle sju typene', Array.from({length:53},(_,u)=>new Set(alle.slice(u*7,u*7+7).map(g=>regn.findIndex(x=>x[1].test(g.q)))).size).every(n=>n===7));
  sant('ingen rusk i noen tekst, og alle svar er positive', alle.every(g=>g.svar>0 && !/NaN|undefined|Infinity|−-/.test(g.q+g.tekst)));
  await p.context().close();
}

console.log('\n=== LIK FOR ALLE, NY VED MIDNATT I OSLO ===');
{
  const q=async (tid,sone)=>{ const p=await ny(tid,{timezoneId:sone}); const r=await p.evaluate(()=>[DG.G.nr,DG.G.q]); await p.context().close(); return JSON.stringify(r); };
  const a=await q('2027-02-10T22:59:00Z','America/New_York'), c=await q('2027-02-10T22:59:00Z','Asia/Tokyo'), d=await q('2027-02-10T23:01:00Z','America/New_York');
  sant('samme gåte i New York og Tokyo', a===c); sant('ny gåte to minutter senere, når det er midnatt i Oslo', a!==d);
}

console.log('\n=== SPILT PÅ TELEFON ===');
{
  const p=await ny('2026-12-28T12:00:00Z'); const svar=await p.evaluate(()=>DG.G.svar);
  const gjett=async x=>{ await p.fill('#felt',String(Math.round(x))); await p.tap('form button'); };
  sant('ingen sideveis rulling', await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  sant('spørsmål og felt er synlige sammen, over tastaturet', await p.evaluate(()=>{ const r=document.getElementById('felt').getBoundingClientRect(); return r.top>0 && r.bottom<420; }));
  await p.tap('form button'); sant('tomt svar koster ikke et forsøk', await p.evaluate(()=>DG.forsok.length===0) && /Skriv et tall/.test(await p.innerText('#melding')));
  await gjett(svar*.4); sant('for lavt: pil opp og ord', /▲ høyere/.test(await p.innerText('#brett li:nth-child(1)')));
  await gjett(svar*.4); sant('samme tall en gang til koster ikke et forsøk', await p.evaluate(()=>DG.forsok.length===1));
  await gjett(svar*1.1); const l2=await p.innerText('#brett li:nth-child(2)'); sant('nær og for høyt: pil ned, tre ruter og «Varmt»', /▼ lavere/.test(l2) && /Varmt/.test(l2) && /■■■□□/.test(await p.innerHTML('#brett li:nth-child(2)')));
  await p.reload(); sant('forsøkene står der etter omlasting', await p.evaluate(()=>DG.forsok.length===2));
  await gjett(svar*1.015); sant('innenfor 2 % er riktig', /Riktig/.test(await p.innerText('#brett li:nth-child(3)')) && await p.isVisible('#ferdig') && !(await p.isVisible('#skjema')));
  const t=await p.evaluate(()=>DG.delTekst()); console.log('    '+t.split('\n').join(' | '));
  sant('delingen røper ikke svaret', /nr\. 5 {2}3\/6/.test(t) && !t.includes(String(Math.round(svar))) && !/kr/.test(t.replace('renteriket','')) && t.split('\n').length===5);
  await p.context().close();
  const q=await ny('2026-12-29T12:00:00Z'); for (const x of [1,2,3,4,5,6]) { await q.fill('#felt',String(x)); await q.tap('form button'); }
  sant('seks gale: svaret forklares likevel', /Ikke i dag/.test(await q.innerText('#dom')) && (await q.innerText('#regn')).length>20 && /X\/6/.test(await q.evaluate(()=>DG.delTekst())));
  await q.context().close();
}

console.log('\n=== TASTATUR, SØPPEL OG PERSONVERN ===');
{
  const p=await ny('2026-12-24T12:00:00Z',{viewport:{width:1280,height:800},isMobile:false,hasTouch:false}); const kall=[]; p.on('request',r=>kall.push(r.url()));
  await p.focus('#felt'); await p.keyboard.type('250000'); sant('tallet får mellomrom mens du skriver', (await p.inputValue('#felt')).replace(/\u00a0/g,' ')==='250 000'); await p.keyboard.press('Enter'); sant('Enter gjetter', await p.evaluate(()=>DG.forsok.length===1));
  for (const s of ['{"dag":"2026-12-24","forsok":["x",null,-4,1e400]}','[]','"a"','{"dag":"2026-12-24","forsok":{"a":1},"lost":"mange"}']){ await p.evaluate(v=>localStorage.setItem('rr-dagens',v),s); await p.reload(); sant('søppel i lagringen tåles: '+s.slice(0,30), await p.evaluate(()=>DG.forsok.length===0 && !/NaN|undefined/.test(document.body.innerText))); }
  sant('siden sender ingenting', kall.every(u=>u.startsWith(SIDE.slice(0,20)) || u.startsWith('data:')) && !/fetch\(|sendBeacon|XMLHttpRequest|https?:\/\/(?!www\.evers\.no|www\.w3\.org)/.test(kilde));
  sant('nedtellingen peker på midnatt', true && await p.evaluate(()=>{ [1,2,3,4,5,6].forEach(x=>DG.gjett(x)); return /Ny gåte om 11 t 0 min/.test(document.getElementById('neste').textContent); }));
  await p.context().close();
}
sant('ingen sidefeil'+(feilP.length?': '+feilP[0]:''), feilP.length===0);
await b.close();
console.log('\n'+'='.repeat(58));
console.log(feil? ('✗ '+feil+' feil av '+(ok+feil)) : ('✓ alle '+ok+' sjekker OK'));
process.exit(feil?1:0);
})();
