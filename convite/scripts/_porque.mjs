import puppeteer from 'puppeteer-core';
const [porta='4199',V='4']=process.argv.slice(2); const esp=ms=>new Promise(r=>setTimeout(r,ms));
const nav=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--enable-gpu','--ignore-gpu-blocklist'],protocolTimeout:200000});
for(let v=0;v<+V;v++){
const p=await nav.newPage(); await p.setViewport({width:412,height:823,deviceScaleFactor:1.75,isMobile:true,hasTouch:true});
await p.goto(`http://localhost:${porta}/?medir`); await esp(1500); await p.click('.abertura-toque'); await p.waitForSelector('.sitio-janela[data-vivo]',{timeout:60000}); await esp(3500);
const [ini,H]=await p.evaluate(()=>[document.querySelector('.sitio').getBoundingClientRect().top+scrollY,document.querySelector('.abre-palco').clientHeight]);
await p.evaluate(y=>window.scrollTo(0,y),ini-1.3*H); await esp(2500);
const cdp=await p.createCDPSession(); const ev=[]; cdp.on('Tracing.dataCollected',e=>ev.push(...e.value));
await p.evaluate(()=>{window.__q=[];let y=scrollY;addEventListener('scroll',()=>y=scrollY,{capture:true,passive:true});const f=t=>(__q.push([t,y]),requestAnimationFrame(f));requestAnimationFrame(f)});
await cdp.send('Tracing.start',{transferMode:'ReportEvents',traceConfig:{includedCategories:['toplevel','devtools.timeline','disabled-by-default-devtools.timeline','cc','gpu','viz','blink.user_timing','__metadata']}});
await p.evaluate(()=>performance.mark('zero')); const zero=await p.evaluate(()=>performance.getEntriesByName('zero')[0].startTime);
const toq=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:206,y:700-dy}]});
for(let i=0;i<9;i++){await toq('touchStart',0);for(let k=1;k<=9;k++)(await toq('touchMove',40*k),await esp(14));await toq('touchEnd');await esp(420)}
const q=await p.evaluate(()=>__q); const ok=new Promise(r=>cdp.once('Tracing.tracingComplete',r)); await cdp.send('Tracing.end'); await ok;
const M=ev.find(e=>e.name==='zero'),ms=t=>(t-M.ts)/1000+zero, nome={}; for(const e of ev) if(e.name==='thread_name') nome[e.pid+'/'+e.tid]=e.args.name; else if(e.name==='process_name') nome[e.pid]=e.args.name;
const L=[];for(let i=1;i<q.length;i++) if(q[i][0]-q[i-1][0]>25) L.push([q[i-1][0],q[i][0],q[i][1]]);
console.log(`\n== ${porta} volta ${v+1}: ${L.length} lentos em ${q.length}`);
for(const [a,b,y] of L.slice(0,7)){ const s={}; for(const e of ev){ if(e.ph!=='X'||!e.dur) continue; const t0=ms(e.ts),t1=t0+e.dur/1000; const d=Math.min(t1,b+4)-Math.max(t0,a-4); if(d<5) continue; const k=(nome[e.pid]??'?')+'/'+(nome[e.pid+'/'+e.tid]??'?')+' '+e.name; s[k]=Math.max(s[k]??0,d)}
 console.log(`  ${(b-a).toFixed(0)}ms em ${((y-ini)/H).toFixed(2)} telas: `+Object.entries(s).sort((x,y)=>y[1]-x[1]).slice(0,9).map(([k,d])=>`${k} ${d.toFixed(0)}`).join(' | ')); }
await p.close();}
await nav.close();
