/**
 * Fotografa as cenas 3D (o sítio e as alianças), para quem abre o convite num aparelho sem 3D
 * (ou com movimento reduzido) e para os segundos em que ela ainda está montando.
 *
 *   npm run dev      (deixe rodando)
 *   npm run sitio    noutra janela, sempre que uma cena em src/sitio ou src/aliancas mudar
 *
 * Usa o Chrome instalado; se ele estiver noutro lugar, passe CHROME=caminho.
 */
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// os pontos moram em src/sitio/roteiro.ts
const roteiro = readFileSync('src/sitio/roteiro.ts', 'utf8');
const VIAGEM = +roteiro.match(/VIAGEM = ([\d.]+)/)[1];
const PONTOS = JSON.parse(roteiro.match(/FOTOS = (\[[^\]]+\])/)[1]).map((u) => u / VIAGEM);
const b = await puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'],
});
mkdirSync('src/assets/sitio', { recursive: true });
mkdirSync('src/assets/aliancas', { recursive: true });
/** gravadas só no fim: um arquivo novo faz o Vite recarregar a página no meio das fotos */
const prontas = [];
const guardar = async (foto, nome, largura, qualidade) => {
  const f = await sharp(foto).resize({ width: largura }).webp({ quality: qualidade }).toBuffer();
  prontas.push([nome, f]);
  console.log(nome, Math.round(f.length / 1024) + ' KB');
};
/** npm run sitio aliancas: só elas */
const so = process.argv[2];
const ALIANCAS = [['duas', 2.95], ['uma', 4.5]]; // as duas lado a lado; uma dentro da outra (TRILHO, em src/lib/alianca.ts)
for (const [nome, w, h, dpr] of [['alto', 390, 844, 2.4], ['largo', 1440, 810, 1.5]]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: dpr });
  await p.goto(`${process.env.BASE ?? 'http://localhost:5173'}/estudio.html?aliancas`);
  await p.waitForFunction('window.palco', { timeout: 120000 });
  for (const [qual, v] of ALIANCAS) {
    await p.evaluate((v) => new Promise((r) => requestAnimationFrame(() => (window.palco.fotografar(v), r()))), v);
    await guardar(await p.screenshot({ type: 'png' }), `aliancas/${nome}-${qual}`, nome === 'alto' ? 820 : 1700, 78);
  }
  if (so === 'aliancas') {
    await p.close();
    continue;
  }
  await p.goto(`${process.env.BASE ?? 'http://localhost:5173'}/estudio.html?para=`);
  await p.waitForFunction('window.palco', { timeout: 120000 });
  for (const [i, v] of PONTOS.entries()) {
    await p.evaluate((v) => new Promise((r) => requestAnimationFrame(() => (window.palco.fotografar(v, 29), r()))), v);
    await guardar(await p.screenshot({ type: 'png' }), `sitio/${nome}-${i}`, nome === 'alto' ? 820 : 1700, 74);
  }
  await p.close();
}
await b.close();
for (const [nome, f] of prontas) writeFileSync(`src/assets/${nome}.webp`, f);
