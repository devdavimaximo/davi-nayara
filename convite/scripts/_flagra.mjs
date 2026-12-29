import puppeteer from 'puppeteer-core';
const [porta='4199',modo='celular',de='ali']=process.argv.slice(2);
const nav=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--enable-gpu','--ignore-gpu-blocklist']});
const br=await nav.target().createCDPSession();
for(let volta=0;volta<+(process.env.N??3);volta++){
const p=await nav.newPage(); await p.setViewport(modo==='celular'?{width:412,height:823,deviceScaleFactor:2,isMobile:true,hasTouch:true}:{width:1536,height:730,deviceScaleFactor:1.25});
await p.evaluateOnNewDocument(()=>{if(window!==top)return;performance.mark('zero');const q=window.__q=[];let y=0;addEventListener('scroll',()=>y=scrollY,{capture:true,passive:true});const f=t=>{q.push([t,y]);requestAnimationFrame(f)};requestAnimationFrame(f)});
await p.goto(`http://localhost:${porta}/?medir`); await new Promise(r=>setTimeout(r,1500)); await p.click('.abertura-toque'); await p.waitForSelector('.sitio-janela[data-vivo]',{timeout:60000}); await new Promise(r=>setTimeout(r,3000));
const ev=[]; const ouvir=e=>ev.push(...e.value); br.on('Tracing.dataCollected',ouvir);
await br.send('Tracing.start',{transferMode:'ReportEvents',traceConfig:{includedCategories:['devtools.timeline','toplevel','blink.user_timing','gpu','cc','viz']}});
const z0=await p.evaluate(()=>{performance.mark('m0');return performance.getEntriesByName('m0')[0].startTime});
const g=await p.evaluate(async()=>{const H=document.querySelector('.abre-palco').clientHeight,s=document.querySelector('.sitio'),t=s.getBoundingClientRect().top+scrollY,v=s.offsetHeight/H-1,portal=t+(v-14.7-1.1)*H;
  const y0=t-1.2*H,y1=portal+2.2*H; window.scrollTo(0,y0); await new Promise(r=>setTimeout(r,1200)); const T0=performance.now(); 
  await new Promise(ok=>{const f=()=>{const y=y0+(performance.now()-T0)*1.0;window.scrollTo(0,y);y<y1?requestAnimationFrame(f):ok()};f()}); return {H,t,portal,q:window.__q.filter(x=>x[0]>T0)}});
const fim=new Promise(o=>br.once('Tracing.tracingComplete',o)); await br.send('Tracing.end'); await fim; br.off('Tracing.dataCollected',ouvir);
const z=ev.filter(e=>e.name==='m0').at(-1); const ms=t=>(t-z.ts)/1000+z0; const nomes={}; for(const e of ev) if(e.name==='thread_name') nomes[e.pid+':'+e.tid]=e.args.name;
const onde=y=>y<g.t?`antes ${((y-g.t)/g.H).toFixed(2)}`:y<g.t+.95*g.H?`ali→cal ${((y-g.t)/g.H/.95).toFixed(2)}`:y<g.portal?`cal ${((g.portal-y)/g.H).toFixed(2)} p/ portal`:`portal ${((y-g.portal)/g.H/1.1).toFixed(2)}`;
{const w=await p.evaluate(()=>window.cena.ritmo()); console.log(`-- ${porta} ${modo} volta ${volta+1}: ${g.q.length} quadros nitidez ${w.dpr.toFixed(2)} parada ${(w.calmo??0).toFixed(2)}`);}
for(let i=1;i<g.q.length;i++){const d=g.q[i][0]-g.q[i-1][0]; if(d<25) continue; const [a,b]=[g.q[i-1][0]-20,g.q[i][0]];
  const dentro=ev.filter(e=>e.ph==='X'&&e.dur>7000&&ms(e.ts)<b&&ms(e.ts+e.dur)>a&&!/RunTask|ThreadController|Scheduler::Run|ThreadPool|Pipeline|MessagePump|SequenceManager/.test(e.name)).map(e=>`${(nomes[e.pid+':'+e.tid]??'?').replace('DedicatedWorker thread','cena').replace('CrRendererMain','pagina').slice(0,14)}/${e.name.slice(0,42)}=${Math.round(e.dur/1000)}`);
  console.log(`  ${Math.round(d)}ms em ${onde(g.q[i][1])}: ${[...new Set(dentro)].slice(0,9).join(' | ')}`);}
await p.close();}
await nav.close();
