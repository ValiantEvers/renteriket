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
    if (x.id!=='Eb') sant(x.id+': beløpet som vises, er det som skjer ('+x.kr+' kr)', x.kr===0 ? !/💰/.test(t) : t.includes('💰'+(x.kr>0?'+':'−')+Math.abs(x.kr)+'kr'));
    sant(x.id+': det koster eller gir noe', x.kr!==0||x.liv!==0); }
  const v=id=>r.ut.find(x=>x.id===id);
  sant('verken «a» eller «b» gir alltid mest trivsel', r.ut.some((x,i)=>i%2===0&&x.liv>r.ut[i+1].liv) && r.ut.some((x,i)=>i%2===0&&x.liv<r.ut[i+1].liv));
  // Fasitene i valgene, regnet på nytt med andre formler enn spillet
  const S=await p.evaluate(()=>RR.SATSER); let sp=0; const m=Math.pow(1+S.realAksjer,1/12); for (let i=0;i<720;i++) sp=(sp+100)*m;
  const tall=x=>x.toString().replace(/\B(?=(\d{3})+(?!\d))/g,' '), rens=x=>x.replace(/\u00a0/g,' ');
  sant('Veras gris: '+Math.round(sp)+' kr', rens(v('Db').tekst).includes(tall(Math.round(sp/1e4)*1e4)+' kr'));
  let g=40000,mn=0; while (g>0){ g=g*(1+S.forbrukslaansrente/12)-1500; mn++; } sant('Rolfs lån er borte om '+mn+' måneder', v('Eb').tekst.includes(mn+' måneder') && v('Eb').kr===-40000);
  sant('lønnsøkning på 2 % er et kutt', v('Fa').tekst.includes(((1-(1.02/(1+S.kpi)))*100).toFixed(1).replace('.',',')+' %'));
  await p.context().close();
}

console.log('\n=== VALGENE ER EKTE, OG DEN ANDRE VEIEN RØRER INGENTING ===');
{
  const p=await ny(); await start(p);
  const r=await p.evaluate(()=>{ RR.liv(false); const ut=[], avtrykk=()=>JSON.stringify([RR.tilstand,RR.stat,Object.assign({},localStorage)],(k,v)=>k==='frametid'||k==='spilltid'?0:v);
    for (const fond of [0,50000]) for (const id of Object.keys(RR.LIVET)){ RR.sett({kontanter:60000,buffer:20000,portefolje:fond,gjeld:0,harJobb:true,bruttoAar:456000}); const L=RR.LIVET[id], foer=avtrykk(), x=L.a.gjor(), y=L.b.gjor(), etter=avtrykk(), t=f=>typeof f==='function'?f():f;
      ut.push({id,fond,klok:L.klok,ren:foer===etter,x,y,tekst:t(L.t)+' '+t(L.a.t)+' '+t(L.b.t)+' '+x.sier+' '+y.sier}); }
    return ut; });
  const ett=r.filter(x=>x.fond), nul=ett.filter(x=>x.klok===null), a=ett.filter(x=>x.klok==='a').length, bb=ett.filter(x=>x.klok==='b').length;
  console.log('    '+nul.length+' avveininger, klokest på a: '+a+', på b: '+bb);
  sant('minst halvparten av valgene er avveininger', nul.length*2>=ett.length);
  sant('ellers ligger det klokeste omtrent like ofte på a og b', Math.abs(a-bb)<=1);
  sant('alle valg sier om de har et klokt svar', ett.every(x=>[null,'a','b'].includes(x.klok)));
  const penger=x=>(x.kr||0)+(x.lonn||0)-(x.gjeld||0);
  for (const x of nul){ const dk=penger(x.x)-penger(x.y), dl=x.x.liv-x.y.liv; sant(x.id+': avveiningen koster noe begge veier ('+dk+' kr, '+dl+' ♥)', dk*dl<0); }
  sant('gjor() er ren: å regne ut et utfall endrer ingenting'+r.filter(x=>!x.ren).map(x=>' '+x.id), r.every(x=>x.ren));
  sant('begge svar har én setning for den andre veien', r.every(x=>[x.x,x.y].every(z=>typeof z.ellers==='string' && /[.!?]$/.test(z.ellers) && (z.ellers.match(/[.!?](\s|$)/g)||[]).length===1)));
  sant('den som ikke eier fond, blir ikke bedt om å selge eller beholde det', !/indeksfondet/i.test(r.find(x=>x.id==='H'&&!x.fond).tekst) && /Selg litt av indeksfondet/.test(r.find(x=>x.id==='H'&&x.fond).tekst));
  // Klikket: utfallet av det andre svaret er det du ville fått, og knappen endrer ingenting.
  const fo=await p.evaluate(()=>['H:b','J:a','I:a'].map(x=>{ const [id,k]=x.split(':'); RR.lukkAlt(); RR.settStat({ko:[id],ubesvart:null}); RR.visKvartal(); RR.sett({kontanter:60000,buffer:20000,portefolje:50000,gjeld:0});
    document.querySelector('[data-liv='+k+']').click(); const e=RR.tilstand; RR.lukkAlt(); return e.kontanter===60000 && e.buffer===20000 && e.portefolje<50000; }));
  sant('sier teksten at fondet betaler, er det fondet som betaler (H, J og I)', fo.every(Boolean), JSON.stringify(fo));
  const s=await p.evaluate(()=>{ const ut=[]; for (const id of Object.keys(RR.LIVET)) for (const k of ['a','b']){ const sett=()=>{ RR.lukkAlt(); RR.settMnd(0); RR.settStat({ko:[id],ubesvart:null,trivsel:50,merker:[],valg:{},trekk:'konto'}); RR.visKvartal(); RR.sett({kontanter:60000,buffer:20000,portefolje:50000,gjeld:0,bruttoAar:456000}); };
      const piller=e=>[...e.querySelectorAll('.pill')].map(x=>x.innerText).filter(x=>x!=='0 kr').join('|');
      sett(); document.querySelector('[data-liv='+(k==='a'?'b':'a')+']').click(); const ekte=piller(document.querySelector('.livsvar'));
      sett(); document.querySelector('[data-liv='+k+']').click(); const f=()=>JSON.stringify([RR.tilstand,RR.stat],(n,v)=>n==='frametid'||n==='spilltid'?0:v), foer=f(); const kn=document.querySelector('.valgandre button'); kn.click();
      ut.push({id:id+k,likt:ekte===piller(document.querySelector('.valgandre')),urort:foer===f(),tekst:document.querySelector('.valgandre').innerText,fokus:document.activeElement.className}); } RR.lukkAlt(); return ut; });
  sant('«Hva om …» viser det samme beløpet og den samme trivselen som svaret ville gitt'+s.filter(x=>!x.likt).map(x=>' '+x.id), s.length===36 && s.every(x=>x.likt));
  sant('… uten å endre penger, trivsel, lønn, XP eller merker'+s.filter(x=>!x.urort).map(x=>' '+x.id), s.every(x=>x.urort));
  sant('… med ren tekst, og fokus på svaret', s.every(x=>!/NaN|undefined|Infinity|=>/.test(x.tekst) && x.fokus==='valgandresvar'));
  await p.context().close();
}

console.log('\n=== BYEN SPØR IGJEN ===');
{
  const p=await ny(); await start(p); const N=60;
  const r=await p.evaluate(N=>{ RR.liv(false); const ut=[]; for (const id of Object.keys(RR.VG_SPOR)) for (let n=0;n<N;n++){ const f=()=>{ const q=RR.vgLag(id,n); return {id,n,t:q.t,svar:q.svar,tall:q.tall,regn:q.regn}; }, q=f(); if (JSON.stringify(q)!==JSON.stringify(f())) q.ustabil=true; ut.push(q); } return {ut,S:RR.SATSER,hvem:Object.values(RR.VG_SPOR).map(x=>x.hvem),folk:RR.FOLK.map(x=>x.id),oppdrag:RR.OPPDRAG.map(x=>x.id)}; },N);
  const S=r.S, rund=(x,n)=>Math.round(x/n)*n;
  // Skatten regnet trinn for trinn, uten spillets F.
  const skatt=b=>{ const alm=Math.max(0,b-Math.min(b*S.minstefradragSats,S.minstefradragMaks)-S.personfradrag)*S.alminnelig; let t=0; S.trinn.forEach((x,i)=>{ const o=S.trinn[i+1]?S.trinn[i+1].fra:Infinity; if (b>x.fra) t+=(Math.min(b,o)-x.fra)*x.sats; }); return alm+t+b*S.trygdeavgift; };
  const FASIT={
    Q:q=>q.l*q.d+q.l, R:q=>Math.round(q.o*.05*11), S:q=>q.e,
    A:q=>rund(q.mer-(skatt(q.lonn+q.mer*12)-skatt(q.lonn))/12,10), B:q=>q.n-q.n*q.p-q.f, C:q=>q.u+q.u+q.u-q.b, D:q=>{ let s=q.x; for (let i=0;i<q.n;i++) s+=s*q.p; return rund(s,1000); },
    E:q=>q.laan.slice().sort((a,b)=>b[2]-a[2])[0][0], F:q=>Math.round(((1+q.l)/(1+q.k)-1)*1000), G:q=>q.mnd<=36?'konto':'fond', H:q=>q.x/q.n, I:q=>Math.round(q.x*q.b-q.x*q.a), J:q=>Math.round((1/(1-q.f)-1)*100),
    K:q=>Math.round(q.x*S.alminnelig), L:q=>rund(q.x*q.d*(1-S.rentefradrag)/12,10), M:()=>'ring', N:q=>{ let v=q.x; for (let i=0;i<q.n;i++) v/=1+q.k; return rund(v,10000); },
    O:q=>{ let b=0; const g=S.tinglysingSkjote+S.tinglysingPant; while ((b+10000)*(1+S.dokumentavgift)+g<=q.L+q.E && (b+10000)*S.egenkapital+(b+10000)*S.dokumentavgift+g<=q.E) b+=10000; return b; },
    P:q=>{ const bor=q.p+q.g; return (bor>q.s?'selv':'bor')+Math.abs(bor-q.s); } };
  sant('hvert oppdrag har et spørsmål, og hver figur finnes', r.oppdrag.every(i=>r.ut.some(q=>q.id===i)) && r.hvem.every(h=>r.folk.includes(h)));
  for (const id of Object.keys(FASIT)){ const l=r.ut.filter(q=>q.id===id), galt=[];
    for (const q of l){ const ok=q.svar.filter(x=>x.ok);
      if (q.ustabil) galt.push(q.n+' ustabil'); if (ok.length!==1 || q.svar.length!==3) galt.push(q.n+' antall riktige'); else if (typeof FASIT[id](q.tall)==='number' ? Math.abs(ok[0].v-FASIT[id](q.tall))>(id==='A'?10:.51) : ok[0].v!==FASIT[id](q.tall)) galt.push(q.n+': '+ok[0].v+' mot '+FASIT[id](q.tall));
      if (new Set(q.svar.map(x=>x.t)).size!==3 || new Set(q.svar.map(x=>x.v)).size!==3) galt.push(q.n+' like svar'); if (q.svar.some(x=>!x.ok&&x.f.length<10)) galt.push(q.n+' mangler forklaring');
      if (/NaN|undefined|Infinity/.test(q.t+q.regn+q.svar.map(x=>x.t+x.f))) galt.push(q.n+' rusk'); if (q.svar.some(x=>/^-|−/.test(x.t))) galt.push(q.n+' negativt svar'); }
    sant(id+': '+N+' varianter er løst på nytt'+(galt.length?' ('+galt.slice(0,3).join(' · ')+')':''), !galt.length);
    sant(id+': tallene er nye fra gang til gang', new Set(l.slice(0,8).map(q=>q.t+q.svar.map(x=>x.t).sort())).size>=3);
    sant(id+': riktig svar står ikke alltid på samme plass', new Set(l.map(q=>q.svar.findIndex(x=>x.ok))).size===3); }
  // Spilt: gå forbi Solveig etter to oppdrag til.
  await p.evaluate(()=>{ RR.liv(true); ['A','B'].forEach(i=>RR.loesOppdrag(i)); RR.lukkAlt(); RR.settMnd(3); }); await p.waitForTimeout(3200);
  const bort=()=>p.evaluate(()=>{ RR.lukkAlt(); RR.flyttTil(1000,1540); }), hos=async id=>{ await p.evaluate(i=>RR.tilFigur(i),id); await p.waitForTimeout(700); return p.evaluate(()=>({t:RR.dialogTekst(),v:RR.tilstand.dAapen?RR.dialogValg():[]})); };
  await bort(); sant('ingen spør før det har gått to oppdrag', !(await hos('solveig')).v.length);
  await bort(); await p.evaluate(()=>{ ['C','D'].forEach(i=>RR.loesOppdrag(i)); RR.lukkAlt(); }); await p.waitForTimeout(3200);
  let d=await hos('solveig'); sant('så stopper Solveig deg, med tre svar og «Ikke nå»', d.v.length===4 && d.v[3]==='Ikke nå' && /marginalskatten/.test(d.t));
  const f0=await p.evaluate(()=>[RR.tilstand.kontanter,RR.tilstand.trivsel,RR.tilstand.xp]); await p.click('#dialog .valg button:has-text("Ikke nå")');
  await p.waitForTimeout(600); sant('«Ikke nå» koster ingenting, og ingen maser igjen', await p.evaluate(f=>!RR.tilstand.dAapen && JSON.stringify([RR.tilstand.kontanter,RR.tilstand.trivsel,RR.tilstand.xp])===f,JSON.stringify(f0)));
  await bort(); await p.waitForTimeout(400); sant('høyst ett spørsmål per kvartal', !(await hos('solveig')).v.length);
  await bort(); await p.evaluate(()=>RR.settMnd(6)); d=await hos('solveig'); sant('neste kvartal spør hun igjen', d.v.length===4);
  const riktig=n=>p.evaluate(n=>RR.vgLag('A',n).svar.findIndex(x=>x.ok),n); let i=await riktig(0);
  await p.click('#dialog .valg button >> nth='+(i+1)%3); let t=await p.evaluate(()=>RR.dialogTekst()); sant('feil svar gir forklaringen, og ingen straff', /^Ikke helt/.test(t) && await p.evaluate(f=>RR.tilstand.trivsel===f[1]&&RR.tilstand.kontanter===f[0]&&RR.tilstand.xp===f[2],f0));
  await bort(); await p.evaluate(()=>RR.settMnd(9)); await hos('solveig'); i=await riktig(1); await p.click('#dialog .valg button >> nth='+i); t=await p.evaluate(()=>RR.dialogTekst());
  sant('riktig svar gir 25 XP og en replikk', /^Riktig/.test(t) && await p.evaluate(x=>RR.tilstand.xp===x+25,f0[2]));
  await bort(); await p.evaluate(()=>RR.settMnd(12)); sant('etter riktig svar går det lenger til neste gang', !(await hos('solveig')).v.length);
  await p.reload(); sant('og det huskes', await p.evaluate(()=>RR.vgS().q.A.n===2));
  for (const s of ['{"vg":7}','{"vg":{"q":[1],"kv":"x","m":-3}}','{"vg":{"q":{"A":{"n":"z","neste":null},"__proto__":{"n":1}},"m":1e99}}']){ await p.evaluate(v=>localStorage.setItem('rr-stat',v),s); await p.reload();
    sant('søppel i stat.vg tåles: '+s, await p.evaluate(()=>{ const v=RR.vgS(); return Number.isInteger(v.m) && v.m>=0 && Object.values(v.q).every(x=>x.n>=0&&x.neste>=0) && RR.mTrekk(v.m).length===14; })); }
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
    RR.sett({gjeld:5000,harJobb:true,kontanter:1e5}); RR.settStat({ko:['E']}); RR.visKvartal(); document.querySelector('[data-liv=a]').click(); RR.lukkAlt(); const med=har().includes('fri');
    RR.sett({gjeld:0}); RR.settStat({ko:['J']}); RR.visKvartal(); document.querySelector('[data-liv=b]').click(); RR.lukkAlt(); return {med,etter:har()}; });
  sant('gjeldsmerket kommer når gjelden er borte, ikke før', !m.med && m.etter.includes('fri'));
  sant('valgene gir sine merker', m.etter.includes('nei') && m.etter.includes('kald'));
  const typer=await p.evaluate(()=>[[9e6,90],[9e6,10],[0,90],[0,10]].map(([k,t])=>{ RR.sett({kontanter:k,buffer:0,portefolje:0,gjeld:0}); RR.settStat({trivsel:t}); RR.visSlutt(); const s=document.querySelector('.type b').textContent; RR.lukkAlt(); return s; }));
  sant('fire ulike slutter ('+typer.join(', ')+')', new Set(typer).size===4);
  await p.evaluate(()=>RR.visSlutt()); await p.click('button:has-text("Kopier resultatet")'); await p.waitForTimeout(150);
  const t=await p.evaluate(()=>navigator.clipboard.readText().catch(()=>RR.delTekst()));
  sant('resultatet kan deles, uten kronebeløp', /RENTERIKET · /.test(t) && /plass av 4/.test(t) && /evers\.no\/renteriket/.test(t) && !/\d kr/.test(t));
  const alle=await p.evaluate(()=>{ const ut=[]; for (const fond of [0,50000]) for (const id of Object.keys(RR.LIVET)) for (const k of ['a','b']){ RR.lukkAlt(); RR.sett({portefolje:fond}); RR.settStat({valg:{[id]:k},dyrest:null});
    try { RR.visSlutt(); if (/=>|undefined|NaN/.test(RR.minispillTekst())) ut.push(id+k); } catch(e){ ut.push(id+k+': '+e.message); } } return ut; });
  sant('slutten tåler hvert eneste svar i LIVET', alle.length===0, alle.join(' | '));
  sant('slutten har ingen rusk', !/NaN|undefined|Infinity/.test(await p.evaluate(()=>RR.minispillTekst())));
  await p.context().close();
}

console.log('\n=== ØDELAGT LAGRING ===');
{
  const p=await ny(); await start(p);
  for (const s of ['{"naboer":"x","stjerner":[1],"ko":{"a":1},"trekk":"__proto__","trivsel":"mye","merker":7,"valg":null,"dyrest":{"kr":"x"}}','{"naboer":[{"id":"aakre"},{"id":"halvard","k":null},{"id":"nils","g":"z"}],"stjerner":{"A":99,"B":-4,"C":"x"},"ko":["Z",5,"A"],"trivsel":-1e9}']){
    await p.evaluate(v=>{ localStorage.setItem('rr-stat',v); localStorage.setItem('rr-gjort','["A","B","N"]'); localStorage.setItem('rr-jobb','true'); localStorage.setItem('rr-mnd','7'); },s); await p.reload();
    const t=await p.evaluate(()=>{ RR.start(); RR.lukkAlt(); let t=''; for (const f of ['Oppdrag','Samlebok','Statistikk']){ RR.vekslePause(); [...document.querySelectorAll('#pause .fane button')].find(x=>x.textContent===f).click(); t+=document.getElementById('pauseinner').textContent; RR.vekslePause(); } RR.settStat({ko:['B']}); RR.visKvartal(); t+=RR.minispillTekst(); RR.lukkAlt(); RR.visSlutt(); return t+RR.minispillTekst(); });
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
