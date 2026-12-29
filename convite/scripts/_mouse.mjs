import puppeteer from 'puppeteer-core';
const nav=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--enable-gpu','--ignore-gpu-blocklist']});
for(const porta of [4198,4199]){const p=await nav.newPage();await p.setViewport({width:1536,height:730});await p.goto(`http://localhost:${porta}/?medir`);await new Promise(r=>setTimeout(r,1500));await p.click('.abertura-toque');await new Promise(r=>setTimeout(r,6000));
for(const y of [0,1e6]){await p.evaluate(y=>window.scrollTo(0,y),y);await new Promise(r=>setTimeout(r,1500));const o=[];for(const x of [100,1400]){await p.mouse.move(x,300,{steps:5});await new Promise(r=>setTimeout(r,1500));o.push(await p.evaluate(s=>{const e=document.querySelector(s);return getComputedStyle(e).getPropertyValue('--mx')+' '+[...e.querySelectorAll('*')].map(x=>getComputedStyle(x).transform+getComputedStyle(x).translate).join()},y?'.fim':'.carta'))}
console.log(porta,y?'fim':'hero','mx',o.map(x=>x.split(' ')[0]).join(' -> '),o[0].slice(20)!==o[1].slice(20)?'mexe':'PARADO')}await p.close()}
await nav.close();
