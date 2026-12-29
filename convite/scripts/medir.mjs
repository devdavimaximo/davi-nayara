/**
 * Atravessa o sítio inteiro, no tamanho de celular e no de computador, e diz
 * quantos quadros saíram no prazo. Precisa do convite publicado localmente:
 *   npm run build && npm run preview   (em outra janela)
 *   npm run medir
 * Feche outros programas pesados antes: eles disputam a placa de vídeo.
 */
import puppeteer from 'puppeteer-core';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const resumo = (q) => {
  const v = [...q].sort((a, b) => a - b);
  const pct = (n) => v[Math.floor(v.length * n)].toFixed(1);
  return `${((1000 * v.length) / q.reduce((a, b) => a + b)).toFixed(1)} fps, ${((100 * v.filter((x) => x < 25).length) / v.length).toFixed(1)}% no prazo, 99% dos quadros em até ${pct(0.99)} ms`;
};

const nav = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [nome, viewport] of [
  ['celular', { width: 412, height: 823, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true }],
  ['computador', { width: 1350, height: 940 }],
]) {
  const p = await nav.newPage();
  await p.setViewport(viewport);
  await p.goto(`${BASE}/?medir`, { waitUntil: 'load' });
  await espera(1500);
  await p.click('.abertura-toque');
  await p.waitForSelector('.sitio-janela[data-vivo]', { timeout: 60000 });
  await espera(2500);
  const { quadros, dpr } = await p.evaluate(async () => {
    const r = document.querySelector('.sitio');
    const ir = (k) => window.scrollTo(0, r.offsetTop + k * (r.offsetHeight - innerHeight));
    ir(0.16);
    await new Promise((ok) => setTimeout(ok, 1000));
    await window.cena.ritmo();
    const t0 = performance.now();
    for (let k = 0; k < 1; ) {
      k = Math.min((performance.now() - t0) / 21000, 1);
      ir(0.16 + k * 0.84);
      await new Promise(requestAnimationFrame);
    }
    return window.cena.ritmo();
  });
  console.log(`${nome}: ${resumo(quadros)}, nitidez ${dpr.toFixed(2)}`);
  await p.close();
}
await nav.close();
