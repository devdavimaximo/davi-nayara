import puppeteer from 'puppeteer-core'; import {writeFileSync} from 'node:fs';
const [porta='4199',saida]=process.argv.slice(2); const esp=ms=>new Promise(r=>setTimeout(r,ms));
const nav=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--enable-gpu','--ignore-gpu-blocklist'],protocolTimeout:200000});
const p=await nav.newPage(); await p.setViewport({width:412,height:823,deviceScaleFactor:1.75,isMobile:true,hasTouch:true});
const cdp=await p.createCDPSession(); const ev=[]; cdp.on('Tracing.dataCollected',e=>ev.push(...e.value));
await cdp.send('Tracing.start',{transferMode:'ReportEvents',traceConfig:{recordMode:'recordAsMuchAsPossible',includedCategories:['skia.shaders','skia','disabled-by-default-skia','disabled-by-default-skia.shaders','disabled-by-default-skia.gpu','gpu.angle','viz','blink.user_timing','__metadata']}});
await p.goto(`http://localhost:${porta}/?medir`); const mk=n=>p.evaluate(n=>performance.mark(n),n);
if(process.env.CSS) await p.addStyleTag({content:process.env.CSS});
await esp(4500); await mk('toque'); await p.click('.abertura-toque'); await p.waitForSelector('.sitio-janela[data-vivo]',{timeout:60000}); await esp(3500);
const [ini,H]=await p.evaluate(()=>[document.querySelector('.sitio').getBoundingClientRect().top+scrollY,document.querySelector('.abre-palco').clientHeight]);
const toq=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:206,y:700-dy}]});
let f=0; for(let i=0;i<40;i++){const y=await p.evaluate(()=>scrollY); if(!f&&y>ini-.6*H){f=1;await mk('entra')} if(y>ini+1.2*H)break; await toq('touchStart',0);for(let k=1;k<=9;k++)(await toq('touchMove',40*k),await esp(14));await toq('touchEnd');await esp(380)}
await mk('saiu'); const ok=new Promise(r=>cdp.once('Tracing.tracingComplete',r)); await cdp.send('Tracing.end'); await ok; await nav.close();
const m=Object.fromEntries(['toque','entra','saiu'].map(n=>[n,ev.find(e=>e.name===n)?.ts])); const fase=t=>t<m.toque?'selo':t<m.entra?'antes':t<m.saiu?'transicao':'depois';
const c={}; for(const e of ev) if(/shader|compile|cache_miss|link|pipeline/i.test(e.name)||/skia\.shaders|angle/.test(e.cat)){const k=`${fase(e.ts)} | ${e.cat} | ${e.name}`; (c[k]??=[0,0])[0]++; c[k][1]+=(e.dur??0)/1000}
for(const k of Object.keys(c).sort()) console.log(k,c[k][0],c[k][1].toFixed(0)+'ms');
const ex=ev.filter(e=>/skia\.shaders/.test(e.cat)&&fase(e.ts)==='transicao').slice(0,3); console.log(JSON.stringify(ex).slice(0,1500));
writeFileSync(saida,JSON.stringify({m,ev:ev.filter(e=>/skia|angle/.test(e.cat)||/FinishPaint/.test(e.name))}));
