// test-handlingsregelen.js — handlingsregelen.html (idé 47): statsbudsjettet fra stortingsperiode til
// stortingsperiode, mot Perspektivmeldingen 2024s referansebane.
// Det siden lover, og som måles her: at modellen gjenskaper meldingens referansebane (kalibreringen),
// at tallene henger sammen på tvers av meldingens tabeller, at ingen tall står skrevet inn i en
// tekst, at spakene virker den veien de skal, at dommen ikke krever flaks, og at det kan spilles med
// ekte klikk og tastatur, på mobil, fargeblind, uten at noe sendes eller lagres.
const path=require('path');
const fs=require('fs');
const {pathToFileURL}=require('url');
const {chromium}=require('playwright');
const CHROMIUM=require('./test-chromium');
let ok=0, feil=0;
function sant(n,x,info){ if (x) ok++; else { feil++; console.log('  ✗ '+n+(info!==undefined?' ('+info+')':'')); } }

const BASE=process.env.RR_URL||pathToFileURL(path.join(__dirname,'index.html')).href;
const HRURL=new URL('handlingsregelen.html',BASE).href;
const kilde=fs.readFileSync(path.join(__dirname,'handlingsregelen.html'),'utf8');

function luminans(rgb){ const [r,g,b]=rgb.map(v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); });
  return 0.2126*r+0.7152*g+0.0722*b; }
function kontrast(a,b){ const [x,y]=[luminans(a),luminans(b)].sort((p,q)=>q-p); return (x+0.05)/(y+0.05); }
const rgb=s=>s.match(/\d+(\.\d+)?/g).slice(0,3).map(Number);
// Viénot 1999 in linear RGB, CIE76 ΔE on the result (the same as test-tilgjengelighet.js).
const lin=c=>{c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);};
const srgb=c=>{c=Math.max(0,Math.min(1,c)); return 255*(c<=0.0031308?12.92*c:1.055*Math.pow(c,1/2.4)-0.055);};
const lms=v=>{const r=lin(v[0]),g=lin(v[1]),b=lin(v[2]);
  return [17.8824*r+43.5161*g+4.11935*b, 3.45565*r+27.1554*g+3.86714*b, 0.0299566*r+0.184309*g+1.46709*b];};
const ut=(L,M,S)=>[srgb(0.0809444479*L-0.130504409*M+0.116721066*S), srgb(-0.0102485335*L+0.0540193266*M-0.113614708*S),
  srgb(-0.000365296938*L-0.00412161469*M+0.693511405*S)];
const deuter=v=>{const [L,M,S]=lms(v); return ut(L,0.494207*L+1.24827*S,S);};
const protan=v=>{const [L,M,S]=lms(v); return ut(2.02344*M-2.52581*S,M,S);};
const lab=v=>{const a=v.map(lin); const X=(a[0]*0.4124+a[1]*0.3576+a[2]*0.1805)/0.95047, Y=a[0]*0.2126+a[1]*0.7152+a[2]*0.0722,
  Z=(a[0]*0.0193+a[1]*0.1192+a[2]*0.9505)/1.08883; const f=t=>t>0.008856?Math.cbrt(t):(7.787*t+16/116);
  return [116*f(Y)-16,500*(f(X)-f(Y)),200*(f(Y)-f(Z))];};
const dE=(x,y)=>{const A=lab(x),B=lab(y); return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]);};
const hex=h=>{h=h.trim().replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));};

// The page's script without the SATSER block, split into code, strings and comments. Template
// literals give their static parts as strings; ${…} goes back to code. Good enough for this file,
// which has no regex literal with a quote in it.
function deler(js){
  const strenger=[], kode=[]; let i=0, k='';
  const stack=[];
  while (i<js.length){
    const c=js[i], n=js[i+1];
    if (c==='/'&&n==='/'){ const e=js.indexOf('\n',i); i=e<0?js.length:e; continue; }
    if (c==='/'&&n==='*'){ const e=js.indexOf('*/',i+2); i=e<0?js.length:e+2; continue; }
    if (c==="'"||c==='"'){ let j=i+1, s=''; while (j<js.length&&js[j]!==c){ if (js[j]==='\\'){ if (js[j+1]==='u'){ s+='?'; j+=6; } else { s+=js[j+1]; j+=2; } } else s+=js[j++]; }
      strenger.push(s); k+=' S '; i=j+1; continue; }
    if (c==='`'||(c==='}'&&stack.length&&stack[stack.length-1]===0)){
      if (c==='}') stack.pop();
      let j=i+1, s='';
      while (j<js.length&&js[j]!=='`'&&!(js[j]==='$'&&js[j+1]==='{')){ if (js[j]==='\\'){ s+=js[j+1]; j+=2; } else s+=js[j++]; }
      strenger.push(s); k+=' S ';
      if (js[j]==='$'){ stack.push(0); i=j+2; } else i=j+1;
      continue; }
    if (c==='{'&&stack.length) stack[stack.length-1]++;
    if (c==='}'&&stack.length) stack[stack.length-1]--;
    k+=c; i++;
  }
  return {strenger,kode:k};
}

(async()=>{
  const b=await chromium.launch({executablePath:CHROMIUM});
  const sidefeil=[];
  const ny=async(opt={})=>{ const ctx=await b.newContext({viewport:{width:1200,height:900},...opt});
    const p=await ctx.newPage(); p.on('pageerror',e=>sidefeil.push(e.message)); return [ctx,p]; };
  const [ctx0,p0]=await ny();
  await p0.goto(HRURL+'?fro=7'); await p0.waitForFunction(()=>window.HR);

  console.log('\n=== KILDENE HENGER SAMMEN ===');
  {
    const m=await p0.evaluate(()=>{ const S=HR.SATSER, pm=S.pm, b=S.bidrag, ix=t=>t-pm.aar0;
      const lengder=[pm.bnpFn,pm.eldreAndel,pm.kontantstrom,pm.sou,pm.spuMrd].map(a=>a.length);
      const sum=[0,1].map(i=>S.reformer.reduce((x,r)=>x+r.e[i],0));
      return {lengder, aar:b.aar[1]-pm.aar0+1, bef:S.befolkning.alle.length, befSlutt:S.befolkning.aar0+S.befolkning.alle.length-1,
        uttak:b.aar.map((t,i)=>pm.sou[ix(t)]-pm.sou[0]-b.uttak[i]),
        gap:b.aar.map((t,i)=>b.utgifter[i]-(b.skatt[i]+b.uttak[i])+b.buffer[i]-b.gap[i]),
        sum, reformSum:S.reformSum, nb:S.start.souMrd/S.start.fondMrd-S.start.souAndelFond,
        buffer:b.aar.map((t,i)=>S.regel.buffer*pm.sou[ix(t)]/S.regel.uttak-b.buffer[i]),
        slutt:S.spill.sluttAar, monotont:pm.bnpFn.every((x,i)=>!i||x>pm.bnpFn[i-1]) }; });
    sant('meldingens årsrekker har ett tall per år fra '+2024+' til den siste i tabell 7.2', m.lengder.every(n=>n===m.aar), m.lengder+' mot '+m.aar);
    sant('befolkningsrekka dekker hele spillet', m.befSlutt>=m.slutt, m.befSlutt+' < '+m.slutt);
    sant('tabell 3.4 og 7.2 stemmer: underskuddets økning siden basisåret er uttaksbidraget (begge år)', m.uttak.every(d=>Math.abs(d)<0.0005), m.uttak);
    sant('tabell 7.2 går opp: utgifter − inntekter + buffer = inndekningsbehovet (avrunding ≤ 0,15 pe)', m.gap.every(d=>Math.abs(d)<=0.0015), m.gap);
    sant('bufferen i tabell 7.2 er 0,3 % av fondet under 3 %-regelen (≤ 0,1 pe)', m.buffer.every(d=>Math.abs(d)<=0.001), m.buffer);
    sant('reformene summerer til tabell 7.3s sum (≤ 0,1 pe, kilden runder)', m.sum.every((x,i)=>Math.abs(x-m.reformSum[i])<=0.001+1e-12), m.sum+' mot '+m.reformSum);
    sant('nasjonalbudsjettet går opp: 608,4 / 22 400 ≈ 2,7 % av fondet', Math.abs(m.nb)<0.0005, m.nb);
    sant('BNP for Fastlands-Norge vokser hvert år i referansebanen', m.monotont);
  }

  console.log('\n=== KALIBRERING MOT PERSPEKTIVMELDINGENS REFERANSEBANE ===');
  {
    const k=await p0.evaluate(()=>{ const K=HR.F.kalibrer(); return {maks:K.maksAvvik, gap:K.gap, tol:HR.SATSER.kalibrering.toleranse,
      n:K.avvik.length, hoy:(()=>{ const S=HR.SATSER; const r=HR.F.bane({valg:()=>({uttak:S.regel.uttak,skatt:0,standard:S.standard.hoy}),start:'pm',til:HR.F.sisteAar});
        return {modell:r[r.length-1].gap, melding:S.standard.gapHoy}; })()}; });
    console.log(`  underskuddet, ${k.n} år: største avvik ${(k.maks*100).toFixed(2)} pe; gapet ${k.gap.map(g=>g.aar+' '+(g.modell*100).toFixed(2)+' mot '+(g.melding*100).toFixed(1)).join(', ')}; ` +
      `standardvekst som før: ${(k.hoy.modell*100).toFixed(2)} mot ${(k.hoy.melding*100).toFixed(1)}`);
    sant('underskuddet hvert år innenfor toleransen av tabell 3.4 ('+k.n+' år)', k.maks<=k.tol, (k.maks*100).toFixed(3));
    sant('gapet i begge årene i tabell 7.2 innenfor toleransen', k.gap.every(g=>Math.abs(g.modell-g.melding)<=k.tol), JSON.stringify(k.gap));
    sant('standardvekst som før gir boks 7.4s gap innenfor toleransen', Math.abs(k.hoy.modell-k.hoy.melding)<=k.tol, (k.hoy.modell*100).toFixed(2));
    sant('toleransen er høyst 0,3 prosentenheter', k.tol<=0.003);
  }

  console.log('\n=== INGEN TALL I TEKSTSTRENGER ===');
  {
    const skript=kilde.slice(kilde.indexOf("<script>")+8, kilde.lastIndexOf('</script>'));
    const a=skript.indexOf('// <SATSER>'), z=skript.indexOf('// </SATSER>');
    sant('SATSER-blokka er merket', a>0&&z>a);
    const utenom=skript.slice(0,a)+skript.slice(z);
    const {strenger,kode}=deler(utenom);
    // A digit glued to a letter is a name (x1, y2 in SVG), not a number in a text.
    const medSiffer=strenger.filter(s=>/(^|[^A-Za-z_\d])\d/.test(s));
    sant('ingen strengliteral utenfor SATSER har et siffer', medSiffer.length===0, JSON.stringify(medSiffer.slice(0,8)));
    const desimal=(kode.match(/(^|[^\w.])\d+\.\d+/g)||[]);
    sant('ingen desimaltall i koden utenfor SATSER (satser hører i SATSER)', desimal.length===0, desimal.slice(0,8).join(' '));
    sant('tokenizeren fant strengene (mer enn hundre)', strenger.length>100, strenger.length);
    const tekst=await p0.evaluate(()=>{ const ut=[]; const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      let n; while ((n=w.nextNode())) { const el=n.parentElement; if (el.closest('script')) continue; if (!el.closest('[data-js]')) ut.push(n.textContent); }
      return ut; });
    const statisk=kilde.slice(kilde.indexOf('<body>'),kilde.indexOf('<script>')).replace(/<[^>]+>/g,' ');
    sant('ingen siffer i sidens faste tekst (alt regnes ut fra SATSER)', !/\d/.test(statisk), (statisk.match(/.{0,30}\d.{0,30}/)||[''])[0]);
    sant('teksten er lest', tekst.length>20);
  }

  console.log('\n=== MOTOREN ===');
  {
    const m=await p0.evaluate(()=>{ const {F,SATSER:S}=HR; const ref=F.referanseValg;
      const siste=r=>r[r.length-1], ved=(r,t)=>r.find(x=>x.aar===t);
      const R=F.bane({valg:ref});
      const skatt=F.bane({valg:()=>({...ref(),skatt:0.01})});
      const mye=F.bane({valg:()=>({...ref(),uttak:S.spaker.uttak.max})});
      const lite=F.bane({valg:()=>({...ref(),uttak:S.spaker.uttak.min})});
      const alle={}; S.reformer.forEach(r=>alle[r.id]=S.start.aar+1);
      const reform=F.bane({valg:ref,reformAar:alle});
      const std=F.bane({valg:()=>({...ref(),standard:S.standard.hoy})});
      const kutt=F.bane({valg:()=>({...ref(),standard:S.standard.valg[0].v})});
      const like=[]; for (let f=1;f<=20;f++) like.push(JSON.stringify(F.lagHendelser(f))===JSON.stringify(F.lagHendelser(f)));
      // Frequencies over many seeds.
      let fall=0, olje=0, perioder=0, sumPhi=0, N=3000; const fasit=ved(R,2060).phi;
      for (let f=1;f<=N;f++){ const h=F.lagHendelser(f); fall+=Object.keys(h.fall).length; olje+=new Set(Object.values(h.olje)).size; perioder+=HR.RUNDER.length;
        sumPhi+=ved(F.bane({valg:ref,hendelser:h}),2060).phi; }
      const aar=S.spill.sluttAar-S.start.aar;
      // A winning strategy exists with choices the player controls (no luck): search constant choices.
      let vinner=null;
      for (const sk of [0,0.01,0.02,0.03,0.04,0.05,0.06]) for (const u of [0.025,0.03]) {
        const r=F.bane({valg:()=>({uttak:u,skatt:sk,standard:S.standard.ref}),reformAar:alle});
        const g=F.domGap(siste(r).gap), fd=F.domFond(siste(r).perInnbygger/r[0].perInnbygger);
        if (g.kode==='ok'&&fd.kode==='ok'&&!vinner) vinner={sk,u}; }
      const dRef=F.domGap(siste(R).gap);
      return {
        skattDiff:R.slice(1).map((x,i)=>skatt[i+1].gap-x.gap), fast:skatt[0].gap-R[0].gap,
        mye:{gapTidlig:ved(mye,2033).gap-ved(R,2033).gap, fond:siste(mye).perInnbygger-siste(R).perInnbygger},
        lite:{gapTidlig:ved(lite,2033).gap-ved(R,2033).gap, fond:siste(lite).perInnbygger-siste(R).perInnbygger},
        reform:ved(reform,2060).gap-ved(R,2060).gap, reformVentet:S.reformer.reduce((x,r)=>x+F.reformEffekt(r.e,2060-(S.start.aar+1)),0),
        std:ved(std,2060).gap-ved(R,2060).gap, stdVentet:F.standardBidrag(S.standard.hoy)*(2060-S.start.aar),
        kutt:ved(kutt,2060).gap-ved(R,2060).gap,
        like:like.every(Boolean), fallRate:fall/perioder, oljeRate:olje/perioder, phiSnitt:sumPhi/N, fasit,
        fallVentet:S.hendelser.fallPerAar*aar/HR.RUNDER.length, oljeVentet:S.hendelser.oljePerPeriode*aar/S.spill.periode/HR.RUNDER.length,
        dRef:dRef.kode, vinner, startUttak:R[0].uttakFond, sluttAar:siste(R).aar,
        nan:[R,skatt,mye,reform,std].some(r=>r.some(x=>Object.values(x).some(v=>typeof v==='number'&&!Number.isFinite(v)))) };
    });
    sant('høyere skatt med 1 pe senker gapet med nøyaktig 1 pe hvert år etter startåret', m.skattDiff.every(d=>Math.abs(d+0.01)<1e-12), m.skattDiff.slice(0,3));
    sant('startåret er budsjettet som er lagt fram, og rokkes ikke av valgene', m.fast===0 && Math.abs(m.startUttak-0.027)<0.001, m.startUttak);
    sant('mer uttak: lavere gap tidlig, mindre fond per innbygger til slutt', m.mye.gapTidlig<0 && m.mye.fond<0, JSON.stringify(m.mye));
    sant('mindre uttak: høyere gap tidlig, mer fond per innbygger til slutt', m.lite.gapTidlig>0 && m.lite.fond>0, JSON.stringify(m.lite));
    sant('alle reformene fra første runde senker gapet i 2060 med summen av effektene', Math.abs(m.reform-m.reformVentet)<1e-9 && m.reform<-0.04, m.reform);
    sant('standardvekst som før øker gapet i 2060 med bidraget per år ganger årene', Math.abs(m.std-m.stdVentet)<1e-9 && m.std>0.05, m.std);
    sant('ingen forbedring i standarden senker gapet', m.kutt<0, m.kutt);
    sant('samme frø gir samme hendelser (20 av 20)', m.like);
    sant('børsfall per periode som SATSER sier (±0,02)', Math.abs(m.fallRate-m.fallVentet)<0.02, m.fallRate.toFixed(3)+' mot '+m.fallVentet.toFixed(3));
    sant('oljeprisfall per periode som SATSER sier (±0,02)', Math.abs(m.oljeRate-m.oljeVentet)<0.02, m.oljeRate.toFixed(3)+' mot '+m.oljeVentet.toFixed(3));
    sant('hendelsene gjør ikke banen dårligere i snitt: fondet i 2060 over 3000 frø innenfor 2 %', Math.abs(m.phiSnitt/m.fasit-1)<0.02, (m.phiSnitt/m.fasit).toFixed(4));
    sant('startstillingen er feil: referansebanens valg gir udekket gap', m.dRef==='feil', m.dRef);
    sant('spillet kan vinnes uten flaks (✓ på begge med valg spilleren styrer)', !!m.vinner, JSON.stringify(m.vinner));
    sant('spillet går til sluttåret', m.sluttAar===await p0.evaluate(()=>HR.SATSER.spill.sluttAar));
    sant('ingen NaN eller uendelig i noen bane', !m.nan);
    // The shapes between the table points, checked against the table itself, not against F.
    const f=await p0.evaluate(()=>{ const {F,SATSER:S}=HR, b=S.bidrag, a0=S.pm.aar0, [a1,a2]=b.aar, v=b.utgifter, e=S.reformer[2].e;
      const k1=a1-a0, k2=a2-a0;
      return {start:F.linje(v,a0), midt:F.linje(v,(a0+a1)/2), p1:F.linje(v,a1), p2:F.linje(v,a2), etter:F.linje(v,a2+10),
        ventetMidt:v[0]/2, ventetEtter:v[1]+(v[1]-v[0])*10/(a2-a1), v,
        r0:F.reformEffekt(e,0), rHalv:F.reformEffekt(e,k1/2), r1:F.reformEffekt(e,k1), r2:F.reformEffekt(e,k2), rSen:F.reformEffekt(e,k2+20), e}; });
    sant('utgiftsbanen starter på null i basisåret og går rett til tabellpunktet', f.start===0 && Math.abs(f.midt-f.ventetMidt)<1e-12, JSON.stringify(f));
    sant('utgiftsbanen treffer begge tabellpunktene og forlenges med samme helning', Math.abs(f.p1-f.v[0])<1e-12 && Math.abs(f.p2-f.v[1])<1e-12 && Math.abs(f.etter-f.ventetEtter)<1e-12);
    sant('en reform virker ikke i vedtaksåret, halvt etter halve tiden, og som tabell 7.3 etter like mange år som i meldingen',
      f.r0===0 && Math.abs(f.rHalv-f.e[0]/2)<1e-12 && Math.abs(f.r1-f.e[0])<1e-12 && Math.abs(f.r2-f.e[1])<1e-12, JSON.stringify(f));
    sant('og står fast etter det', f.rSen===f.e[1]);
  }

  console.log('\n=== SOM EN SPILLER ===');
  {
    const [ctx,p]=await ny();
    await p.goto(HRURL+'?fro=7'); await p.waitForSelector('#fakta dd');
    sant('frøet står på siden', /Frø 7/.test(await p.textContent('#fronr')));
    const f1=await p.textContent('#forhand');
    await p.focus('#skatt');
    for (let i=0;i<4;i++) await p.keyboard.press('ArrowRight');
    const v=await p.inputValue('#skatt');
    sant('skatten flyttes med piltastene', Number(v)>0, v);
    const f2=await p.textContent('#forhand');
    sant('forhåndsvisningen endres når skatten endres', f1!==f2 && /[✓⚠✗] /.test(f2), f2);
    await p.check('#reformvalg input[value="ufore"]');
    await p.click('#vedta');
    sant('én rad i periodetabellen etter første vedtak', await p.locator('#periodetab tbody tr').count()===1);
    sant('reformen telles i tabellen og står med navn i nyhetene', /1 nye/.test(await p.textContent('#periodetab .kol-reform:not(th)')) && /Vedtatt: Færre over på uføretrygd\./.test(await p.textContent('#nyheter')));
    sant('vedtatt reform er låst neste runde', await p.isChecked('#reformvalg input[value="ufore"]') && await p.isDisabled('#reformvalg input[value="ufore"]'));
    sant('neste runde er neste stortingsperiode', /budsjettene \d{4}–\d{4}/.test(await p.textContent('#vedtak-h')) &&
      (await p.textContent('#vedtak-h')).includes(String(await p.evaluate(()=>HR.RUNDER[1].fra))));
    sant('nyhetene har et utfall for perioden, med symbol og ord', /[✓⚠✗] (Dekket|Nesten dekket|Udekket): gapet/.test(await p.textContent('#nyheter')));
    await p.click('#resten');
    await p.waitForSelector('#etterpaa:not([hidden])');
    const n=await p.evaluate(()=>HR.RUNDER.length);
    sant('alle periodene står i tabellen', await p.locator('#periodetab tbody tr').count()===n, n);
    sant('valgpanelet er borte når spillet er over', await p.locator('#vedtak').isHidden());
    const dg=await p.textContent('#domgap'), df=await p.textContent('#domfond');
    sant('dommen over gapet har symbol og ord', /^[✓⚠✗] Gapet med dine valg: (Dekket|Nesten dekket|Udekket)$/.test(dg), dg);
    sant('dommen over fondet har symbol og ord', /^[✓⚠✗] Fondet med dine valg: (Bevart for neste generasjon|Delvis brukt opp|Tappet)$/.test(df), df);
    const dm=await p.textContent('#dommed');
    sant('utfallet med hendelsene har også symbol og ord, for både gapet og fondet', /^Med hendelsene i dette spillet: [✓⚠✗] (Dekket|Nesten dekket|Udekket) .+ og [✓⚠✗] (Bevart for neste generasjon|Delvis brukt opp|Tappet) /.test(dm), dm);
    const motorMed=await p.evaluate(()=>{ const {med,uten}=HR.resultat(); const s=med[med.length-1]; return HR.F.domGap(s.gap).ord+'|'+HR.F.domFond(s.perInnbygger/uten[0].perInnbygger).ord; });
    sant('og det er motorens bane med hendelsene', motorMed.split('|').every(o=>dm.includes(o)), motorMed);
    sant('fokus flyttes til dommen', await p.evaluate(()=>document.activeElement&&document.activeElement.id==='domgap'));
    // The verdict on the page is the engine's verdict on the same choices without events.
    const motor=await p.evaluate(()=>{ const {uten}=HR.resultat(); const s=uten[uten.length-1];
      return {gap:HR.F.domGap(s.gap).ord, fond:HR.F.domFond(s.perInnbygger/uten[0].perInnbygger).ord}; });
    sant('dommen på siden er motorens dom uten hendelser', dg.endsWith(motor.gap) && df.endsWith(motor.fond), JSON.stringify(motor));
    sant('siden sier at dommen ikke krever flaks', /krever ikke flaks/.test(await p.textContent('#domflaks')));
    sant('hver periode i tabellen har symbol og ord', (await p.locator('#periodetab tbody td:nth-child(5)').allTextContents()).every(t=>/^[✓⚠✗] \S/.test(t)));
    sant('to grafer, hver med to linjer (ditt spill heltrukket, referansebanen stiplet)',
      await p.locator('.graf path.deg').count()===2 && await p.locator('.graf path.ref').count()===2 &&
      await p.evaluate(()=>getComputedStyle(document.querySelector('.graf path.ref')).strokeDasharray!=='none' &&
        getComputedStyle(document.querySelector('.graf path.deg')).strokeDasharray==='none'));
    sant('linjene har direkte etiketter og en forklaring', await p.locator('.graf text.etikett', {hasText:'Ditt spill'}).count()===2 &&
      await p.locator('.graf text.etikett', {hasText:'Referanse'}).count()===2 &&
      await p.locator('#forklaring span').count()===2);
    await p.locator('#grafgap svg').scrollIntoViewIfNeeded();
    const flate=await p.locator('#grafgap rect').boundingBox();
    await p.mouse.move(flate.x+flate.width*0.5, flate.y+flate.height*0.5);
    const tips=await p.textContent('#grafgap-tips');
    sant('peker over grafen gir år og begge verdiene', await p.locator('#grafgap-tips').isVisible() && /^\d{4}: ditt spill .+, referansebanen /.test(tips), tips);
    const tekst=await p.evaluate(()=>document.body.innerText);
    sant('ingen NaN, undefined eller Infinity på siden', !/NaN|undefined|Infinity/.test(tekst));
    const h1=await p.evaluate(()=>JSON.stringify(HR.hendelser));
    await p.click('#samme');
    sant('«Samme hendelser igjen» gir samme hendelser og tømmer tabellen', await p.evaluate(()=>JSON.stringify(HR.hendelser))===h1 &&
      await p.locator('#periodetab tbody tr').count()===0 && await p.locator('#vedtak').isVisible());
    sant('og nullstiller valgene til startstillingen', await p.evaluate(()=>Number(document.getElementById('skatt').value)===0 &&
      [...document.querySelectorAll('#reformvalg input')].every(x=>!x.checked&&!x.disabled)));
    await ctx.close();
  }

  console.log('\n=== FARGEBLIND OG KONTRAST ===');
  {
    const [ctx,p]=await ny();
    await p.goto(HRURL+'?fro=7'); await p.waitForSelector('#fakta dd'); await p.click('#resten'); await p.waitForSelector('#etterpaa:not([hidden])');
    const c=await p.evaluate(()=>{ const s=getComputedStyle(document.documentElement); const l=n=>s.getPropertyValue(n).trim();
      return {ok:l('--ok'),feil:l('--feil'),deg:l('--serie-deg'),ref:l('--serie-ref'),kort:l('--ink2')}; });
    const par=[['statusparet',c.ok,c.feil,40],['grafseriene',c.deg,c.ref,20]];
    for (const [navn,x,y,gulv] of par){
      const d=dE(deuter(hex(x)),deuter(hex(y))), pr=dE(protan(hex(x)),protan(hex(y)));
      console.log(`  ${navn}: ΔE deuteranopi ${d.toFixed(1)}, protanopi ${pr.toFixed(1)}`);
      sant(navn+' skilles under deuteranopi (ΔE > '+gulv+')', d>gulv, d.toFixed(1));
      sant(navn+' skilles under protanopi (ΔE > '+gulv+')', pr>gulv, pr.toFixed(1));
    }
    sant('grafseriene er ikke statusfargene', dE(hex(c.deg),hex(c.ok))>20 && dE(hex(c.deg),hex(c.feil))>20 && dE(hex(c.ref),hex(c.ok))>20 && dE(hex(c.ref),hex(c.feil))>20);
    for (const v of ['deg','ref']) sant('grafserien '+v+' har minst 3:1 mot flaten', kontrast(hex(c[v]),hex(c.kort))>=3, kontrast(hex(c[v]),hex(c.kort)).toFixed(2));
    const tekster=await p.evaluate(()=>{ const f=(sel)=>{ const e=document.querySelector(sel); const cs=getComputedStyle(e);
      let bg=cs.backgroundColor, n=e; while ((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&n.parentElement){ n=n.parentElement; bg=getComputedStyle(n).backgroundColor; }
      return [e.tagName==='text'?cs.fill:cs.color,bg]; };
      return {ingress:f('.ingress'),liten:f('#modelltekst'),fakta:f('#fakta dd'),dt:f('#fakta dt'),celle:f('#periodetab td'),nyhet:f('#nyheter p'),
        aar:f('#nyheter .aar'),knapp:f('#samme'),primaer:f('#nytt'),akse:f('.graf text'),etikett:f('.graf text.etikett'),lenke:f('.topp a')}; });
    for (const [n,[fg,bg]] of Object.entries(tekster)){ const k=kontrast(rgb(fg),rgb(bg)); sant('kontrast '+n+' ≥ 4,5:1', k>=4.5, k.toFixed(2)); }
    await ctx.close();
  }

  console.log('\n=== TASTATUR OG MOBIL ===');
  {
    const [ctx,p]=await ny();
    await p.goto(HRURL+'?fro=7'); await p.waitForSelector('#fakta dd');
    const naadd=[];
    for (let i=0;i<20;i++){ await p.keyboard.press('Tab'); naadd.push(await p.evaluate(()=>{ const a=document.activeElement; return a.id||a.value||a.textContent.trim(); })); }
    sant('uttak, skatt, standard, reformer og knappene nås med Tab',
      ['uttak','skatt','vedta','resten'].every(x=>naadd.includes(x)) && naadd.includes('ufore') && naadd.some(x=>/^0\.00\d$/.test(x)), naadd.join(' | '));
    await p.focus('#vedta');
    sant('fokusring på knappene', await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle)==='solid');
    await p.focus('#uttak');
    sant('fokusring på skyveren', await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle)==='solid');
    await p.keyboard.press('Enter');
    await ctx.close();
    for (const [w,h] of [[390,844],[360,640]]){
      const [c2,m]=await ny({viewport:{width:w,height:h}});
      await m.goto(HRURL+'?fro=7'); await m.waitForSelector('#fakta dd');
      sant(w+' px: ingen sidelengs rulling ved start', await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const r=await m.locator('#vedta').boundingBox();
      sant(w+' px: «Vedta budsjettene» er minst 44 px høy og innenfor skjermen', r&&r.height>=44&&r.x+r.width<=w);
      await m.click('#resten'); await m.waitForSelector('#etterpaa:not([hidden])');
      sant(w+' px: ingen sidelengs rulling når spillet er over', await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const g=await m.locator('#grafgap svg').boundingBox();
      sant(w+' px: grafen får plass', g&&g.x>=0&&g.x+g.width<=w, g&&(g.x+g.width));
      // The chart's text must be readable on a phone: rendered font size of the axis labels.
      const px=await m.evaluate(()=>{ const t=document.querySelector('#grafgap svg text:not(.etikett)'); return t.getBoundingClientRect().height; });
      sant(w+' px: aksetekstene i grafen er minst 11 px høye', px>=11, px.toFixed(1));
      sant(w+' px: periodetabellen trenger ingen sidelengs rulling', await m.evaluate(()=>{ const r=document.querySelector('#perioder .rull'); return r.scrollWidth<=r.clientWidth+1; }));
      sant(w+' px: reformkolonnen er skjult (navnene står i nyhetene)', await m.locator('#periodetab th.kol-reform').isHidden());
      await c2.close();
    }
  }

  console.log('\n=== MODELLEN STÅR PÅ SIDEN, INGENTING SENDES ELLER LAGRES ===');
  {
    const [ctx,p]=await ny();
    const foresporsler=[];
    p.on('request',r=>foresporsler.push(r.url()));
    await p.goto(HRURL+'?fro=7'); await p.waitForSelector('#fakta dd');
    const modell=await p.textContent('#modelltekst');
    sant('modellteksten nevner Perspektivmeldingen, Nasjonalbudsjettet og SSB', /Perspektivmeldingen/.test(modell) && /Nasjonalbudsjettet/.test(modell) && /SSB/.test(modell));
    sant('modellteksten sier hva som er anslag', (modell.match(/[Aa]nslag/g)||[]).length>=3);
    sant('modellteksten gir kalibreringen med tall', /gjenskaper modellen meldingens underskudd hvert år innenfor \d/.test(modell));
    sant('modellteksten sier at det ikke er råd om verdipapirer', /ikke råd om verdipapirer/.test(modell));
    sant('mellomtrinnene for standardveksten er merket som anslag på spaken', (await p.locator('#standardvalg .anslag').count())===2);
    const foer=await p.evaluate(()=>JSON.stringify({...localStorage}));
    await p.click('#resten'); await p.waitForSelector('#etterpaa:not([hidden])');
    sant('ingenting skrevet til localStorage', await p.evaluate(()=>JSON.stringify({...localStorage}))===foer);
    sant('ingen forespørsler utover selve siden', foresporsler.every(u=>u.split('?')[0]===HRURL.split('?')[0]), foresporsler.join(' '));
    sant('ingen fetch, XHR, sendBeacon eller WebSocket i kilden', !/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(kilde));
    sant('ingen eksterne skript, stiler eller bilder', !/<(script|link|img)[^>]+(src|href)="https?:/.test(kilde.replace(/<link rel="canonical"[^>]*>/,'')));
    sant('lenken tilbake går til spillet', await p.getAttribute('.topp a','href')==='./');
    await ctx.close();
  }

  console.log('\n=== LENKEN FRA SPILLET ===');
  // A page nobody finds is not made. The link sits in «Om spillet» under «Satser og kilder», next to
  // the teacher link, and must work with the mouse and with Tab.
  {
    const ctx=await b.newContext({viewport:{width:1280,height:860}});
    const p=await ctx.newPage(); p.on('pageerror',e=>sidefeil.push(e.message));
    await p.goto(BASE); await p.waitForFunction(()=>window.RR&&RR.F);
    await p.evaluate(()=>{ RR.nullstill(); RR.start(); RR.lukkAlt(); RR.vekslePause(); });
    await p.waitForTimeout(150);
    await p.click('#pauseinner .fane button:has-text("Satser og kilder")');
    await p.waitForTimeout(100);
    const l=await p.evaluate(()=>{ const a=document.getElementById('handlingslenke'); if (!a) return null;
      const kort=a.closest('.kort'); const cs=getComputedStyle(a);
      return {attr:a.getAttribute('href'), href:a.href, target:a.target, rel:a.rel, kort:kort&&kort.querySelector('h3')?kort.querySelector('h3').textContent:'',
        farge:cs.color, bg:getComputedStyle(kort).backgroundColor, understrek:cs.textDecorationLine}; });
    sant('spillet lenker til Handlingsregelen i «Om spillet»', !!l && /OM SPILLET/.test(l.kort));
    sant('lenken peker på handlingsregelen.html ved siden av spillet', !!l && l.attr==='handlingsregelen.html' && l.href===HRURL);
    sant('den åpner i ny fane med noopener (spillet lagrer hvert sjette sekund)', !!l && l.target==='_blank' && /noopener/.test(l.rel));
    sant('den er understreket, ikke bare farget', !!l && /underline/.test(l.understrek));
    const k=l?kontrast(rgb(l.farge),rgb(l.bg)):0;
    sant('kontrasten mot kortet er minst 4,5:1', k>=4.5, k.toFixed(2));
    await p.evaluate(()=>document.activeElement&&document.activeElement.blur());
    let naadd=false;
    for (let i=0;i<70&&!naadd;i++){ await p.keyboard.press('Tab'); naadd=await p.evaluate(()=>document.activeElement&&document.activeElement.id==='handlingslenke'); }
    sant('lenken nås med Tab og får fokusringen', naadd && await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle==='solid'));
    const [ny]=await Promise.all([ctx.waitForEvent('page'),p.click('#handlingslenke')]);
    await ny.waitForLoadState();
    sant('et ekte klikk åpner Handlingsregelen i ny fane', ny.url()===HRURL && (await ny.title())==='Handlingsregelen · Renteriket', ny.url());
    sant('spillet står i den første fanen, på pause', await p.evaluate(()=>RR.tilstand.pause));
    await ny.close(); await ctx.close();
  }

  await ctx0.close();
  sant('ingen sidefeil', sidefeil.length===0, sidefeil.join(' | '));
  await b.close();
  console.log(feil?`\n✗ ${feil} feil, ${ok} OK`:`\n✓ alle ${ok} sjekker OK`);
  process.exit(feil?1:0);
})().catch(e=>{ console.log('✗ krasj: '+e.message); process.exit(1); });
