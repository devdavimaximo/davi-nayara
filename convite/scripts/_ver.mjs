import puppeteer from 'puppeteer-core';
const S=process.argv[2]; const esp=(ms)=>new Promise(r=>setTimeout(r,ms));
const nav=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--enable-gpu','--ignore-gpu-blocklist'],protocolTimeout:200000});
for(const porta of ['4198','4199']) for(const [modo,v] of [['cel',{width:412,height:823,deviceScaleFactor:1,isMobile:true,hasTouch:true}],['pc',{width:1536,height:730,deviceScaleFactor:1}]]){
 const p=await nav.newPage(); await p.bringToFront(); await p.setViewport(v); const e=[];
 p.on('pageerror',x=>e.push('ERRO '+x.message)); p.on('console',m=>/error|warn/.test(m.type())&&e.push(m.type()+' '+m.text().slice(0,160)));
 await p.goto(`http://localhost:${porta}/?medir`); await esp(1500); await p.click('.abertura-toque'); await p.waitForSelector('.sitio-janela[data-vivo]',{timeout:60000}); await esp(3000);
 const pos=await p.evaluate(()=>{const H=document.querySelector('.abre-palco').clientHeight,t=q=>{const e=document.querySelector(q);return e.getBoundingClientRect().top+scrollY},h=q=>document.querySelector(q).offsetHeight;const s=t('.sitio'),vv=h('.sitio')/H-1,por=s+(vv-14.7-1.1)*H,fim=s+h('.sitio'),max=document.documentElement.scrollHeight-innerHeight,sim=t('.sim');
  const r=[['hero',0],['hero2',sim*.35],['hero3',sim*.7],['sim1',sim+(s-sim)*.15],['sim2',sim+(s-sim)*.45],['sim3',sim+(s-sim)*.8],['ali1',s+.3*H],['ali2',s+.6*H],['ali3',s+.85*H],['cal',s+(por-s)*.6],['por1',por+.2*H],['por2',por+.5*H],['por3',por+.85*H],['por4',por+1.6*H],['sai1',fim-1.2*H],['sai2',fim-.6*H]];
  for(let i=0;i<=5;i++)r.push(['fim'+i,fim+(max-fim)*i/5]);return r});
 for(const [n,y] of pos){ // chega rolando, como gente
  for(let k=6;k>=0;k--){await p.evaluate(y=>window.scrollTo(0,y),Math.max(0,y-k*60));await esp(50)} await esp(1500);
  await p.screenshot({path:`${S}/ver/${modo}_${n}_${porta}.jpg`,type:'jpeg',quality:80}); }
 console.log(porta,modo,pos.length,e.length?[...new Set(e)].join(' | '):'sem erros'); await p.close(); }
await nav.close();
