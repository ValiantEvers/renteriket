// test-lagring.js — tåler spillet en ødelagt lagring, og husker det som skal huskes?
// Cars-lærdommen bak denne: en ødelagt nøkkel tok ned hele pausemenyen, og
// «nullstill» slettet lagringen men ikke tilstanden i minnet — som skrev seg
// selv tilbake ti sekunder senere.
const {chromium}=require('playwright');
const CHROMIUM=require('./test-chromium');
let ok=0, feil=0;
function sant(n,x){ if (x) ok++; else { feil++; console.log('  ✗ '+n); } }
const NØKLER=['rr-kontant','rr-buffer','rr-portfolio','rr-gjeld','rr-innskutt','rr-xp',
  'rr-gjort','rr-kort','rr-kronikk','rr-livsstil','rr-stat','rr-mnd','rr-besokt',
  'rr-lonn','rr-jobb','rr-indeks','rr-indekshist','rr-vol','rr-mute','rr-bsu','rr-ips','rr-aar'];

(async()=>{
const b=await chromium.launch({executablePath:CHROMIUM,args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1200,height:800}});
let sideFeil=[];
p.on('pageerror',e=>sideFeil.push(e.message));
await p.goto(process.env.RR_URL||('file://'+__dirname+'/index.html'));

console.log('\n=== FREMGANG OVERLEVER OMLASTING ===');
await p.evaluate(()=>RR.nullstill());
await p.reload();
await p.evaluate(()=>{ RR.start(); RR.sett({harJobb:true,kontanter:123456,buffer:60000,
  portefolje:400000,innskutt:300000,gjeld:25000}); RR.loesOppdrag('A'); RR.loesOppdrag('B'); });
await p.waitForTimeout(300);
// tving en lagring ved å la spillet gå litt
await p.waitForTimeout(7000);
const f1=await p.evaluate(()=>RR.tilstand);
await p.reload();
await p.evaluate(()=>RR.start());
await p.waitForTimeout(400);
const f2=await p.evaluate(()=>RR.tilstand);
sant('kontanter huskes', Math.round(f2.kontanter)===Math.round(f1.kontanter));
sant('buffer huskes', f2.buffer===f1.buffer);
sant('portefølje huskes', Math.round(f2.portefolje)===Math.round(f1.portefolje));
sant('gjeld huskes', Math.round(f2.gjeld)===Math.round(f1.gjeld));
sant('løste oppdrag huskes', f2.gjort.length===f1.gjort.length && f2.gjort.includes('A'));
sant('XP huskes', f2.xp===f1.xp);
sant('at du har jobb huskes', f2.harJobb===true);
sant('markedsindeksen huskes', Math.abs(f2.indeks-f1.indeks)<1e-6);

console.log('\n=== NYE SATSER FLYTTER IKKE KALENDEREN I ET LAGRET SPILL ===');
{
  const aar=await p.evaluate(()=>RR.SATSER.aar);
  const dato=async lagret=>{
    await p.evaluate(()=>RR.nullstill());
    await p.evaluate(l=>Object.entries(l).forEach(([k,v])=>localStorage.setItem(k,String(v))),lagret);
    await p.reload();
    await p.evaluate(()=>RR.start());
    await p.waitForTimeout(300);
    return p.evaluate(()=>document.querySelector('#dato b').textContent);
  };
  const har=(t,a)=>new RegExp('\\b'+a+'\\b').test(t);
  sant('lagring uten startår begynte i 2026', har(await dato({'rr-mnd':2}),2026));
  sant('fjorten måneder ut i den er det 2027', har(await dato({'rr-mnd':14}),2027));
  sant('lagret startår gjelder', har(await dato({'rr-mnd':2,'rr-aar':2026}),2026));
  sant('et spill fra satsåret står i satsåret', har(await dato({'rr-mnd':2,'rr-aar':aar}),aar));
  sant('nytt spill starter i satsåret', har(await dato({}),aar));
  sant('uspilt lagring følger satsåret', har(await dato({'rr-mnd':0,'rr-aar':2026}),aar));
  sant('et umulig startår gir ikke en umulig dato', har(await dato({'rr-mnd':2,'rr-aar':42}),2026));
  // «Ny runde» sletter i minnet uten omlasting: startåret fra den gamle lagringen må ikke bli med.
  await dato({'rr-mnd':14,'rr-aar':2026,'rr-gjort':'["N"]'});   // knappen kommer når N er løst
  const klikk=t=>p.evaluate(t=>[...document.querySelectorAll('#spill button')].find(b=>b.textContent.includes(t)).click(),t);
  await p.evaluate(()=>RR.visSlutt()); await klikk('Ny runde'); await klikk('Ja, slett');
  await p.evaluate(()=>RR.nyMaaned()); await p.waitForTimeout(300);
  const ny=await p.evaluate(()=>document.querySelector('#dato b').textContent);
  sant('en ny runde fra en 2026-lagring går videre i satsåret (står: '+ny+')', har(ny,aar) && /feb/i.test(ny));
}

console.log('\n=== ØDELAGT LAGRING TAR IKKE NED SPILLET ===');
// Hver nøkkel settes til noe som IKKE er den typen spillet forventer, én om
// gangen, og spillet skal fortsatt starte, tegne og åpne pausemenyen.
const SØPPEL=['"tekst"','42','null','true','[]','{}','[1,2,3]','{"a":1}',
  '"[unclosed"','[null,null]','["a","b"]','1e999','-1','[{"x":1}]'];
for (const n of NØKLER){
  for (const verdi of SØPPEL){
    sideFeil=[];
    await p.evaluate(([n,v])=>{
      RR.nullstill();
      try{ localStorage.setItem(n,v); }catch(e){}
    },[n,verdi]);
    await p.reload();
    const startet=await p.evaluate(()=>{
      try{ RR.start(); return true; }catch(e){ return 'FEIL: '+e.message; }
    });
    await p.waitForTimeout(90);
    const meny=await p.evaluate(()=>{
      try{ RR.vekslePause(); const t=document.getElementById('pauseinner').textContent.length;
        RR.lukkAlt(); return t; }catch(e){ return 'FEIL: '+e.message; }
    });
    const alleFaner=await p.evaluate(()=>{
      try{ RR.vekslePause();
        const kn=[...document.querySelectorAll('#pause .fane button')];
        kn.forEach(k=>k.click());
        RR.lukkAlt(); return kn.length;
      }catch(e){ return 'FEIL: '+e.message; }
    });
    const bra = startet===true && typeof meny==='number' && meny>150 && alleFaner===6
                && sideFeil.length===0;
    if (!bra){
      feil++;
      console.log('  ✗ '+n+' = '+verdi+'  → start:'+startet+' meny:'+meny+
        ' faner:'+alleFaner+(sideFeil.length?' feil:'+sideFeil[0]:''));
    } else ok++;
  }
}
console.log('  testet '+NØKLER.length+' nøkler × '+SØPPEL.length+' søppelverdier = '+
  (NØKLER.length*SØPPEL.length)+' kombinasjoner');

// Søppel INNE i et ellers gyldig objekt: klokka og årstakene ligger i rr-stat.
for (const s of ['{"klokke":"x","bsuInn":"y","bsuAar":0,"ipsInn":null,"ipsAar":0,"vakt":[]}','{"klokke":1e9,"bsuInn":-5,"bsuAar":0,"ipsInn":1e9,"ipsAar":0}']){
  await p.evaluate(v=>{ localStorage.setItem('rr-stat',v); localStorage.setItem('rr-mnd','3'); },s);
  await p.reload();
  const t=await p.evaluate(()=>{ RR.start(); RR.sett({kontanter:90000,harJobb:true}); let t='';
    for (const h of ['bsu','ips','jobb']){ RR.lukkAlt(); RR.aapneMinispill('hus-'+h,RR.HUS[h]); t+=RR.minispillTekst(); }
    RR.lukkAlt(); RR.nyMaaned(); return t+RR.tilstand.formue; });
  sant('ødelagte felter i rr-stat gir ikke NaN på skjermen ('+s.slice(0,16)+'…)', !/NaN|undefined|Infinity/.test(t));
}

console.log('\n=== NULLSTILL RYDDER BÅDE LAGRING OG MINNE ===');
await p.evaluate(()=>RR.nullstill());
await p.reload();
await p.evaluate(()=>{ RR.start(); RR.sett({kontanter:999999,xp:5000,harJobb:true});
  RR.loesAlle(); RR.taAlleKort(); });
await p.waitForTimeout(300);
sant('alt er løst før nullstilling', await p.evaluate(()=>RR.tilstand.gjort.length===RR.OPPDRAG.length));
// nullstill via pausemenyen, slik en spiller ville gjort det
await p.evaluate(()=>{
  RR.lukkAlt(); RR.vekslePause();
  [...document.querySelectorAll('#pause .fane button')].find(b=>/Hjelp/.test(b.textContent)).click();
});
await p.waitForTimeout(120);
await p.evaluate(()=>[...document.querySelectorAll('#pauseinner button')]
  .find(b=>/Nullstill all fremgang/.test(b.textContent)).click());
await p.waitForTimeout(100);
sant('ett trykk på «Nullstill» sletter ingenting', await p.evaluate(()=>RR.tilstand.gjort.length===RR.OPPDRAG.length));
sant('knappen sier hva som blir borte', await p.evaluate(()=>[...document.querySelectorAll('#pauseinner button')]
  .some(b=>b.textContent==='Trykk igjen for å slette '+RR.OPPDRAG.length+' oppdrag og '+RR.KORT.length+' kort')));
await p.evaluate(()=>[...document.querySelectorAll('#pauseinner button')]
  .find(b=>/Trykk igjen/.test(b.textContent)).click());
await p.waitForTimeout(200);
const e1=await p.evaluate(()=>RR.tilstand);
sant('oppdrag nullstilt i minnet', e1.gjort.length===0);
sant('kort nullstilt i minnet', e1.kort.length===0);
sant('XP nullstilt i minnet', e1.xp===0);
sant('kontanter nullstilt i minnet', e1.kontanter===0);
sant('jobben er borte', e1.harJobb===false);
sant('markedet er tilbake på 100', Math.abs(e1.indeks-100)<1e-9);
// dette er kjernen: la spillet gå lenger enn lagringsintervallet, og se at
// den gamle tilstanden IKKE skriver seg tilbake
await p.waitForTimeout(8000);
const lagret=await p.evaluate(()=>({xp:localStorage.getItem('rr-xp'),
  gjort:localStorage.getItem('rr-gjort'),kontant:localStorage.getItem('rr-kontant')}));
sant('lagringen skriver ikke den gamle tilstanden tilbake etterpå',
  (lagret.xp===null||+lagret.xp===0) &&
  (lagret.gjort===null||lagret.gjort==='[]') &&
  (lagret.kontant===null||+lagret.kontant===0));
await p.reload();
await p.evaluate(()=>RR.start());
await p.waitForTimeout(300);
const e2=await p.evaluate(()=>RR.tilstand);
sant('etter omlasting er alt fortsatt nullstilt',
  e2.gjort.length===0 && e2.xp===0 && e2.kontanter===0);

console.log('\n=== LAGRING SKJER PÅ TIMER, IKKE I LØKKA ===');
{
  await p.evaluate(()=>{ RR.nullstill(); });
  await p.reload();
  await p.evaluate(()=>{
    RR.start();
    window.__skriv=0;
    const ekte=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){ if (String(k).indexOf('rr-')===0) window.__skriv++;
      return ekte.call(this,k,v); };
  });
  await p.waitForTimeout(6500);
  const n=await p.evaluate(()=>window.__skriv);
  const rammer=await p.evaluate(()=>Math.round(RR.tilstand.spilltid*60));
  console.log('  '+n+' skrivinger på ca. '+rammer+' rammer');
  sant('under 120 skrivinger på seks sekunder (ikke én per ramme)', n<120);
  sant('men noe blir faktisk lagret', n>0);
}

console.log('\n=== LYDINNSTILLINGER HUSKES ===');
await p.evaluate(()=>{ RR.lukkAlt(); RR.vekslePause();
  [...document.querySelectorAll('#pause .fane button')].find(b=>/Hjelp/.test(b.textContent)).click(); });
await p.waitForTimeout(100);
await p.evaluate(()=>{ const s=document.getElementById('vol');
  s.value='0.25'; s.dispatchEvent(new Event('input',{bubbles:true})); });
await p.evaluate(()=>[...document.querySelectorAll('#pauseinner button')]
  .find(b=>/Slå lyden av/.test(b.textContent)).click());
await p.waitForTimeout(150);
const lyd=await p.evaluate(()=>({v:localStorage.getItem('rr-vol'),m:localStorage.getItem('rr-mute')}));
sant('volum lagres', Math.abs(+lyd.v-0.25)<1e-9);
sant('demping lagres', lyd.m==='true');
await p.reload();
await p.evaluate(()=>RR.start());
await p.waitForTimeout(200);
sant('lyden er fortsatt dempet etter omlasting',
  await p.evaluate(()=>localStorage.getItem('rr-mute')==='true'));

console.log('\n=== TO FANER SKRIVER IKKE OVER HVERANDRE ===');
// Øvingsrommet og Handlingsregelen åpnes i ny fane og lenker tilbake hit. Da sto spillet oppe to
// ganger, og den gamle fanen skrev sin gamle fremgang over den nye innen seks sekunder.
{
  const k=await b.newContext(); const url=process.env.RR_URL||('file://'+__dirname+'/index.html');
  const ny=async()=>{ const s=await k.newPage(); await s.goto(url); return s; };
  const lagret=async s=>(await s.evaluate(()=>JSON.parse(localStorage.getItem('rr-gjort')||'[]'))).sort().join();
  const lagre=s=>s.evaluate(()=>RR.lukkMinispill()).catch(()=>{});       // kaller lagre(); siden kan laste på nytt
  const lastet=s=>s.waitForFunction(()=>window.RR && !RR.tilstand.kjorer,null,{timeout:5000}).then(()=>true,()=>false);
  const gjort=s=>s.evaluate(()=>RR.tilstand.gjort.slice().sort().join());

  // En skjult fane får ingen rammer, så spillet står stille der. Hodeløs Chromium holder alle fanene
  // synlige, og da spilte og lagret den «gamle» fanen videre midt i testen.
  const skjul=s=>s.evaluate(()=>{ window.requestAnimationFrame=()=>0; });

  const gml=await ny(); await gml.evaluate(()=>{ RR.start(); RR.loesOppdrag('A'); }); await skjul(gml); await gml.waitForTimeout(60);
  const venter=await ny();                                                // lastet, men ikke startet
  const n=await ny(); await n.evaluate(()=>{ RR.start(); RR.loesOppdrag('B'); RR.loesOppdrag('C'); });
  // Chromium synker localStorage mellom fanenes prosesser med litt forsinkelse. Ingen bytter fane så fort.
  const synk=()=>n.waitForTimeout(400);
  await synk(); await lagre(gml); await synk();
  sant('den gamle fanen skriver ikke over den nye', await lagret(n)==='A,B,C');
  sant('den laster på nytt og viser den nye fremgangen', await lastet(gml) && await gjort(gml)==='A,B,C');
  await venter.evaluate(()=>RR.start()).catch(()=>{}); await venter.waitForTimeout(400);
  sant('en fane som sto på tittelsiden, starter ikke med gammel fremgang', await lastet(venter) && await gjort(venter)==='A,B,C');

  await n.evaluate(()=>{ RR.vekslePause(); [...document.querySelectorAll('#pause .fane button')].find(x=>/Hjelp/.test(x.textContent)).click(); });
  const gml2=await ny();                                                  // har den gamle fremgangen i minnet
  for (const re of ['Nullstill all','Trykk igjen']) await n.evaluate(t=>[...document.querySelectorAll('#pauseinner button')].find(x=>x.textContent.startsWith(t)).click(),re);
  await lagre(n); await synk(); await gml2.evaluate(()=>RR.start()).catch(()=>{}); await gml2.waitForTimeout(400);
  sant('nullstilt i én fane kommer ikke tilbake fra en annen', await lastet(gml2) && await gjort(gml2)==='' && await lagret(n)==='');
  await k.close();
}

console.log('\n=== SEIEREN OG MÅNEDEN TÅLER AT FANEN LUKKES ===');
{
  const k=await b.newContext(); const url=process.env.RR_URL||('file://'+__dirname+'/index.html'); const q=await k.newPage();
  await q.goto(url); await q.evaluate(()=>{ RR.start(); RR.aapneMinispill('A',RR.MINI.A); });
  await q.evaluate(()=>{ const finn=re=>[...document.querySelectorAll('#spillinner button')].find(x=>re.test(x.textContent));
    finn(/Åpne slippen/).click();
    const svar=String(Math.round((1-RR.F.marginalskatt(RR.tilstand.bruttoAar))*1000)); finn(new RegExp('^\\D*'+svar+'\\D')).click(); });
  sant('fasiten står, og ruta er ikke lukket', await q.evaluate(()=>RR.harSeier() && RR.tilstand.mAapen==='A'));
  await q.reload();
  sant('oppdraget er løst etter omlasting', (await q.evaluate(()=>RR.tilstand.gjort.join()))==='A');
  await q.evaluate(()=>RR.start());
  await q.waitForFunction(()=>RR.tilstand.kontanter>0,null,{timeout:8000}).catch(()=>{});
  sant('og den første lønna kommer fortsatt etter få sekunder', await q.evaluate(()=>RR.tilstand.kontanter>0));
  await k.close();
}

console.log('\n=== NYE OPPDRAG I EN GAMMEL LAGRING ===');
// Q, R og S kom etter at noen hadde løst A til P. De skal få tre nye oppdrag, og ikke miste slutten, fargene, XP eller merkene.
{
  const url=process.env.RR_URL||('file://'+__dirname+'/index.html'), AP=[...'ABCDEFGHIJKLMNOP'];
  const gammel=async(stat,gjort)=>{ const k=await b.newContext(), q=await k.newPage(); await q.goto(url);
    await q.evaluate(([stat,gjort])=>{ localStorage.clear(); const s=(k,v)=>localStorage.setItem(k,JSON.stringify(v)); s('rr-gjort',gjort); s('rr-xp',7100); s('rr-jobb',true); s('rr-mnd',48); s('rr-kontant',50000); s('rr-kronikk',['en gammel linje']); s('rr-stat',stat); },[stat,gjort||AP]);
    await q.reload(); await q.evaluate(()=>{ RR.start(); RR.lukkAlt(); }); return q; };
  const S3=Object.fromEntries(AP.map(i=>[i,3]));
  const q=await gammel({stjerner:S3,merker:['full'],valg:{A:'a'}});
  const t=await q.evaluate(()=>({xp:RR.tilstand.xp,gjort:RR.tilstand.gjort.length,neste:RR.neste().id,slutt:RR.stat.slutt,graa:RR.SONER.every(s=>RR.graahet(s.id)===0)}));
  sant('XP og oppdrag står, og Q er neste', t.xp===7100 && t.gjort===16 && t.neste==='Q');
  sant('byen beholder fargene', t.slutt==='sett' && t.graa);
  sant('slutten kan fortsatt åpnes, og sier at det har kommet nye oppdrag', await q.evaluate(()=>{ RR.visSlutt(); const x=document.getElementById('spillinner').innerText; RR.lukkAlt(); return /Renteriket er ditt/.test(x) && /3 av dem er uløst/.test(x); }));
  await q.evaluate(()=>{ RR.liv(false); }); await q.evaluate(()=>['Q','S','R'].forEach(RR.loesOppdrag)); await q.waitForTimeout(1700);
  sant('når de nye er løst, spilles ikke slutten en gang til', await q.evaluate(()=>RR.tilstand.gjort.length===19 && !/RENTERIKET ER DITT/.test(document.getElementById('banner').textContent)));
  sant('de nye gir XP og linjer i krøniken', await q.evaluate(()=>RR.tilstand.xp===7100+350+350+400 && JSON.parse(localStorage.getItem('rr-kronikk')).length===4 && JSON.parse(localStorage.getItem('rr-kronikk'))[0]==='en gammel linje'));
  await q.context().close();
  const kv=await gammel({ko:['P']}); sant('den som ventet på slutten, får den etter det siste valget', await kv.evaluate(()=>{ const v=RR.stat.slutt; RR.visKvartal(); document.querySelector('[data-liv=b]').click(); return v==='venter' && [...document.querySelectorAll('#spillinner button')].some(x=>x.textContent==='Se livet ditt'); }));
  await kv.context().close();
  const esc=await gammel({utgave:2,ko:['P']}); await esc.evaluate(()=>{ RR.liv(false); ['Q','S','R'].forEach(RR.loesOppdrag); RR.settStat({ko:['P'],slutt:undefined}); RR.visKvartal(); document.querySelector('[data-liv=b]').click(); });
  await esc.keyboard.press('Escape'); await esc.evaluate(()=>RR.liv(true)); await esc.waitForTimeout(4200);
  sant('lukker du siste måned med Esc, kommer slutten likevel', await esc.evaluate(()=>RR.stat.slutt==='sett' && /Renteriket er ditt/.test(document.getElementById('spillinner').textContent)), await esc.evaluate(()=>RR.stat.slutt+document.getElementById('spillinner').textContent.slice(0,80))); await esc.context().close();
  const midt=await gammel({},[...'ABCD']); sant('midt i spillet: Q er neste, og slutten er ikke sett', await midt.evaluate(()=>RR.neste().id==='Q' && !RR.stat.slutt)); await midt.context().close();
  const ny=await gammel({utgave:2}); sant('en ny spiller uten Q, R og S har ikke sett slutten', await ny.evaluate(()=>!RR.stat.slutt));
  await ny.evaluate(()=>{ RR.liv(false); ['Q','S','R'].forEach(RR.loesOppdrag); }); await ny.waitForTimeout(1600);
  sant('… men får den når alt er løst', /RENTERIKET ER DITT/.test(await ny.evaluate(()=>document.getElementById('banner').textContent))); await ny.context().close();
}

console.log('\n=== BLOKKERT LAGRING SIES HØYT ===');
{
  const k=await b.newContext(); const q=await k.newPage(); const feilQ=[]; q.on('pageerror',e=>feilQ.push(e.message));
  await q.addInitScript(()=>{ Storage.prototype.setItem=function(){ throw new DOMException('full','QuotaExceededError'); }; });
  await q.goto(process.env.RR_URL||('file://'+__dirname+'/index.html'));
  await q.evaluate(()=>RR.start()); await q.waitForTimeout(300);
  sant('spilleren får vite at ingenting lagres', await q.evaluate(()=>/Lagres ikke/.test((document.getElementById('lagrechip')||{}).textContent||'')));
  sant('og spillet går likevel', !feilQ.length && await q.evaluate(()=>RR.tilstand.kjorer));
  await k.close();
  sant('med vanlig lagring vises ingen advarsel', await p.evaluate(()=>!document.getElementById('lagrechip')));
}

await b.close();
console.log('\n'+'='.repeat(58));
console.log(feil? ('✗ '+feil+' feil av '+(ok+feil)) : ('✓ alle '+ok+' sjekker OK'));
process.exit(feil?1:0);
})();
