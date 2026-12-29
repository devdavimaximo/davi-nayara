import puppeteer from 'puppeteer-core';
const [porta='4199',modo='celular']=process.argv.slice(2);
const nav=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-vsync','--disable-frame-rate-limit']});
const p=await nav.newPage(); await p.setViewport(modo==='celular'?{width:412,height:823,deviceScaleFactor:2.6,isMobile:true,hasTouch:true}:{width:1920,height:950,deviceScaleFactor:1.25});
await p.goto(`http://localhost:${porta}/?medir`); await new Promise(r=>setTimeout(r,1500)); await p.click('.abertura-toque'); await p.waitForSelector('.sitio-janela[data-vivo]',{timeout:60000}); await new Promise(r=>setTimeout(r,3000));
const casos={base:'', semAlianca:'.sim-agua{display:none!important}', semRecorte:'.sitio-palco,.sitio-janela{clip-path:none!important}', semSombra:'.mes::before{box-shadow:none!important}', semAro:'.aro{display:none!important}', semSitio:'.sitio-janela canvas{display:none!important}', semDado:'.meses{display:none!important}', ...JSON.parse(process.env.MAIS??'{}')};
const R=await p.evaluate(async(casos)=>{const H=document.querySelector('.abre-palco').clientHeight,t=document.querySelector('.sitio').getBoundingClientRect().top+scrollY,v=document.querySelector('.sitio').offsetHeight/H-1,portal=t+(v-14.7-1.1)*H;
  const pos=[['ali .3',t+.3*.95*H],['ali .5',t+.5*.95*H],['ali .75',t+.75*.95*H],['cal',t+1.8*H],['por .15',portal+.17*H],['por .35',portal+.38*H],['por .6',portal+.66*H],['por .85',portal+.93*H]];
  const st=document.createElement('style');document.head.append(st);const out={};
  for(const [n,y] of pos){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,900));for(const c in casos){st.textContent=casos[c];await new Promise(r=>setTimeout(r,250));let m=1e9;for(let k=0;k<2;k++){const N=60,t0=performance.now();for(let i=0;i<N;i++){window.scrollTo(0,y+(i%12)*3);await new Promise(requestAnimationFrame)}m=Math.min(m,(performance.now()-t0)/N)}(out[c]??=[]).push(m.toFixed(1))}st.textContent='';}
  return {pos:pos.map(x=>x[0]),out};},casos);
console.log(porta,modo,'ms por quadro, sem limite'); console.log(''.padEnd(12),R.pos.map(x=>x.padStart(8)).join('')); for(const c in R.out) console.log(c.padEnd(12),R.out[c].map(x=>x.padStart(8)).join(''));
await nav.close();
