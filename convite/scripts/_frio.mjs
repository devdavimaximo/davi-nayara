import puppeteer from 'puppeteer-core';
const [porta='4199',N='2',modo='celular',det]=process.argv.slice(2); const esp=ms=>new Promise(r=>setTimeout(r,ms));
for(let n=0;n<+N;n++){
const nav=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--enable-gpu','--ignore-gpu-blocklist'],protocolTimeout:200000});
const cel=modo==='celular', p=await nav.newPage(); await p.setViewport(cel?{width:412,height:823,deviceScaleFactor:1.75,isMobile:true,hasTouch:true}:{width:1536,height:730,deviceScaleFactor:1.25});
await p.goto(`http://localhost:${porta}/?medir`); if(process.env.CSS) await p.addStyleTag({content:process.env.CSS}); await p.evaluate(()=>{window.__e=[];const t0=performance.now();new MutationObserver(m=>m.forEach(x=>{for(const n of x.addedNodes)if(n.className==='ensaio')__e.push('entra '+performance.now().toFixed(0));for(const n of x.removedNodes)if(n.className==='ensaio')__e.push('sai '+performance.now().toFixed(0))})).observe(document.body,{childList:true})}); await esp(+(process.env.SELO??1500)); const fez=await p.evaluate(()=>__e.join(' ')); await p.click('.abertura-toque'); await p.waitForSelector('.sitio-janela[data-vivo]',{timeout:60000}); await esp(3500);
const [sim,ini,H,por]=await p.evaluate(()=>{const H=document.querySelector('.abre-palco').clientHeight,t=q=>document.querySelector(q).getBoundingClientRect().top+scrollY,s=t('.sitio');return [t('.sim'),s,H,s+(document.querySelector('.sitio').offsetHeight/H-1-14.7-1.1)*H]});
const cdp=await p.createCDPSession(); const ev=[]; cdp.on('Tracing.dataCollected',e=>ev.push(...e.value));
await p.evaluate(()=>{window.__q=[];let y=scrollY;addEventListener('scroll',()=>y=scrollY,{capture:true,passive:true});const f=t=>(__q.push([t,y]),requestAnimationFrame(f));requestAnimationFrame(f)});
await cdp.send('Tracing.start',{transferMode:'ReportEvents',traceConfig:{includedCategories:['toplevel','gpu','viz','blink.user_timing','__metadata']}});
await p.evaluate(()=>performance.mark('zero')); const zero=await p.evaluate(()=>performance.getEntriesByName('zero')[0].startTime);
const toq=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:206,y:700-dy}]});
for(let i=0;i<60;i++){ if(await p.evaluate(()=>scrollY)>por+1.8*H) break;
 if(cel){await toq('touchStart',0);for(let k=1;k<=9;k++)(await toq('touchMove',40*k),await esp(14));await toq('touchEnd');await esp(380)}
 else for(let k=0;k<4;k++)(await cdp.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:700+i,y:400,deltaX:0,deltaY:100}),await esp(45)); }
const q=await p.evaluate(()=>__q); const ok=new Promise(r=>cdp.once('Tracing.tracingComplete',r)); await cdp.send('Tracing.end'); await ok;
const M=ev.find(e=>e.name==='zero'),ms=t=>(t-M.ts)/1000+zero,gm=new Set(ev.filter(e=>e.name==='thread_name'&&e.args.name==='CrGpuMain').map(e=>e.pid+'/'+e.tid));
const Y=t=>{const f=q.find(x=>x[0]>=t);return f?f[1]:1e9}; const zona=y=>y<sim?'hero':y<ini?'versículo':y<ini+H?'ali>cal':y<por?'calend':'cal>sit';
const Z={}; const z=n=>Z[n]??={n:0,lentos:0,juntar:0,pintar:0,trocar:0};
for(let i=1;i<q.length;i++){const o=z(zona(q[i][1]));o.n++;if(q[i][0]-q[i-1][0]>25)o.lentos++}
const T={'SkiaOutputSurfaceImplOnGpu::FinishPaintRenderPass':'juntar','RendererRasterWorker':'pintar','SkiaOutputSurfaceImplOnGpu::SwapBuffers':'trocar'}; const lista=[];
for(const e of ev){ if(e.ph!=='X'||e.dur<6000||!T[e.name]||!gm.has(e.pid+'/'+e.tid)) continue; const y=Y(ms(e.ts)); if(y>1e8) continue; z(zona(y))[T[e.name]]+=e.dur/1000; lista.push(`${T[e.name]} ${(e.dur/1000).toFixed(0)}ms@${zona(y)} ${((y-(zona(y)==='cal>sit'?por:ini))/H).toFixed(2)}`)}
console.log(`${porta} ${modo} ${n+1} (${fez}): `+Object.entries(Z).map(([k,o])=>`${k} ${o.lentos}/${o.n} [junta ${o.juntar.toFixed(0)} pinta ${o.pintar.toFixed(0)} troca ${o.trocar.toFixed(0)}]`).join('  ')); if(det) console.log('   '+lista.join(', '));
await nav.close(); }
