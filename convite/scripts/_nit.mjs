import puppeteer from 'puppeteer-core';
const nav=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--enable-gpu','--ignore-gpu-blocklist']});
for(const [w,h,d,m] of [[412,823,1.75,true],[1536,730,1.25],[1920,950,1.5]]){const p=await nav.newPage(); await p.setViewport({width:w,height:h,deviceScaleFactor:d,isMobile:!!m,hasTouch:!!m}); await p.goto('http://localhost:4199/?medir'); const t=Date.now(); await new Promise(r=>setTimeout(r,1500)); await p.click('.abertura-toque'); await p.waitForSelector('.sitio-janela[data-vivo]',{timeout:60000}); const {quadros,...r}=await p.evaluate(()=>window.cena.ritmo()); console.log(w,h,d,r,'pronta em',Date.now()-t); await p.close();}
await nav.close();
