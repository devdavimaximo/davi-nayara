/**
 * Refaz as imagens do jantar e da mesa (src/assets/jantar/), calculando a luz raio por raio.
 * Leva uns 7 minutos por prato e ocupa a placa de vídeo inteira.
 *
 *   npm install --legacy-peer-deps    (dentro de cozinha/, só na primeira vez)
 *   npm run assar                     todas
 *   npm run assar 60 buffet           rascunho rápido de uma só (60 amostras em vez de 480)
 *
 * Usa o sharp e o puppeteer-core do convite.
 */
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { join } from 'node:path';
const req = createRequire(join(import.meta.dirname, '../package.json')); const puppeteer = req('puppeteer-core'); const sharp = req('sharp');
const TUDO = { entradas: [1400, 1064, 'perto'], buffet: [1400, 1064, 'perto'], sobremesa: [1400, 1064, 'perto'], fondue: [1400, 1064, 'perto'], lugar: [800, 800, 'cima'], redonda: [1400, 1400, 'cima'] };
const SAI = join(import.meta.dirname, '../src/assets/jantar');
const GRAVA = { lugar: ['posto', [420], 86], redonda: ['mesa', [800, 1200], 82] };
const am = +(process.argv[2] ?? 480); const nomes = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(TUDO); mkdirSync(SAI, { recursive: true });
const s = await createServer({ root: import.meta.dirname, server: { port: 5198 }, logLevel: 'error' }); await s.listen();
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 3600000, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 1400 }); p.on('pageerror', (e) => console.log('ERRO', e.message));
const png = (u) => Buffer.from(u.split(',')[1], 'base64');
const luz = async (n, w, h, v, k) => { await p.evaluate((n, w, h, v) => servir(n, w, h, v), n, w, h, v); return png(await p.evaluate((am) => new Promise((ok) => { const f = () => { if (passo() >= am) ok(document.getElementById('c').toDataURL('image/png')); else requestAnimationFrame(f); }; f(); }), k)); };
for (const n of nomes) { const t = Date.now(); const [w, h, v] = TUDO[n]; await p.goto('about:blank'); await p.goto('http://localhost:5198/'); await p.waitForFunction('window.pronto', { timeout: 60000 });
  const cru = async (buf, blur = 0) => { let x = sharp(buf).removeAlpha(); if (blur) x = x.blur(blur); return x.raw().toBuffer(); };
  const mask = await sharp(png(await p.evaluate((n, w, h, v) => recorte(n, w, h, v), n, w, h, v))).resize(w, h, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const refB = await luz(n + '-vazia', w, h, v, 60); const ref = await cru(refB, 12);
  const im = await luz(n, w, h, v, am); const cor = await cru(im); const solto = await cru(im, 3.2);
  const tinta = n === 'lugar' ? [58, 86, 120] : [47, 58, 69]; const out = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) { const m = mask[i * 3] / 255; const L = (q) => q[i * 3] * 0.3 + q[i * 3 + 1] * 0.59 + q[i * 3 + 2] * 0.11;
    // a sombra vem da imagem suavizada; perto da louça, da imagem crua, para não puxar a cor dela
    const [x, y] = [i % w, (i / w) | 0]; let perto = 0; for (const [a, c] of [[8, 0], [-8, 0], [0, 8], [0, -8], [5, 5], [-5, 5], [5, -5], [-5, -5]]) { const j = Math.min(h - 1, Math.max(0, y + c)) * w + Math.min(w - 1, Math.max(0, x + a)); perto = Math.max(perto, mask[j * 3]); }
    const l = perto > 0 ? L(cor) : L(solto); let sb = Math.min(1, Math.max(0, 1 - l / L(ref) - 0.012) * 1.35); const bx = Math.min(x, w - 1 - x, y, h - 1 - y) / 40; if (bx < 1) sb *= bx;
    const A = m + (1 - m) * sb; for (let k = 0; k < 3; k++) out[i * 4 + k] = A ? Math.round((m * cor[i * 3 + k] + (1 - m) * sb * tinta[k]) / A) : tinta[k]; out[i * 4 + 3] = Math.round(A * 255); }
  const [para, larguras, q] = GRAVA[n] ?? [n, [640, 1200], 84];
  for (const l of larguras) await sharp(out, { raw: { width: w, height: h, channels: 4 } }).resize(l, null, { kernel: 'lanczos3' }).webp({ quality: q, alphaQuality: 88, effort: 6, smartSubsample: true }).toFile(join(SAI, `${para}-${l}.webp`));
  console.log(n, ((Date.now() - t) / 1000).toFixed(0) + 's'); }
await b.close(); await s.close(); process.exit(0);
