/**
 * Prepara as fotos do convite. Coloque os originais em fotos/ com os nomes que
 * já estão lá (capa.jpg, fim.jpg, menu.jpg...) e rode:
 *
 *   npm run fotos            todas
 *   npm run fotos capa fim   só essas
 *
 * O que cada opção de fotos/fotos.json faz:
 *   alt        descrição para quem usa leitor de tela
 *   pb         preto e branco
 *   saturacao  1 = como veio; menos que 1 acalma a cor
 *   ceu        acrescenta céu acima da foto (0.16 = 16% da altura): só quando o
 *              alto da foto é céu liso, para os nomes terem onde respirar
 *   faixa      quanto do alto da foto serve de céu para esticar (0.21 se faltar);
 *              diminua se as cabeças estiverem perto da borda
 *   corte      [x, y, largura, altura] em pontos da foto original
 *   escura     foto escura: o texto por cima dela fica claro
 *   recorte    separa o casal do céu, para os nomes passarem por trás deles. Só
 *              funciona com céu azul liso atrás das cabeças; sem isso, tire a
 *              opção e os nomes ficam na frente. Em foto de fundo escuro, dê o
 *              contorno da cabeça: [[x, y], ...] em pontos da foto original
 *   max        maior largura gerada
 */
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';

const ENT = 'fotos';
const SAI = 'src/assets/fotos';
mkdirSync(SAI, { recursive: true });
const receita = JSON.parse(readFileSync(`${ENT}/fotos.json`, 'utf8'));
const so = process.argv.slice(2);
const MANIFESTO = `${SAI}/manifesto.json`;
const manifesto = existsSync(MANIFESTO) ? JSON.parse(readFileSync(MANIFESTO, 'utf8')) : {};
for (const k of Object.keys(manifesto)) if (!receita[k]) delete manifesto[k];

const achar = (nome) => ['jpg', 'jpeg', 'png', 'webp'].map((e) => `${ENT}/${nome}.${e}`).find(existsSync);

/** estica o céu de cima da foto, que é liso, até caber o que falta */
async function comCeu(buf, fracao, alto = 0.21) {
  const { width: w, height: h } = await sharp(buf).metadata();
  const extra = Math.round(h * fracao);
  const faixa = Math.round(h * alto);
  const ceu = await sharp(buf).extract({ left: 0, top: 0, width: w, height: faixa }).resize(w, extra + faixa, { fit: 'fill', kernel: 'cubic' }).blur(4).toBuffer();
  const emenda = Math.round(h * Math.min(0.03, alto / 2));
  const rampa = Buffer.from(
    `<svg width="${w}" height="${extra + faixa}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="${1 - emenda / (extra + faixa)}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  );
  const capa = await sharp(ceu).ensureAlpha().composite([{ input: rampa, blend: 'dest-in' }]).png().toBuffer();
  return sharp({ create: { width: w, height: h + extra, channels: 3, background: '#8aa3ba' } })
    .composite([{ input: buf, left: 0, top: extra }, { input: capa, left: 0, top: 0 }])
    .jpeg({ quality: 97, chromaSubsampling: '4:4:4' })
    .toBuffer();
}

/** a cabeça, por um contorno dado à mão, com a borda encaracolada do cabelo */
async function contornar(buf, pts, desce) {
  const { width: W, height: H } = await sharp(buf).metadata();
  const p = pts.map(([x, y]) => [x, y + desce]);
  let bolas = '';
  for (let i = 0; i < p.length - 7; i++) {
    const [a, b] = [p[i], p[i + 1]];
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5);
    for (let k = 0; k < n; k++) {
      const s = Math.abs(Math.sin((i * 7 + k) * 12.9898) * 43758.5453) % 1;
      bolas += `<circle cx="${a[0] + ((b[0] - a[0]) * k) / n}" cy="${a[1] + ((b[1] - a[1]) * k) / n}" r="${1.5 + s * 4}"/>`;
    }
  }
  const svg = `<svg width="${W}" height="${H}"><rect width="100%" height="100%"/><g fill="#fff"><polygon points="${p.join(' ')}"/>${bolas}</g></svg>`;
  const m = await sharp(Buffer.from(svg)).blur(0.9).removeAlpha().toColourspace('b-w').raw().toBuffer();
  const rgb = await sharp(buf).removeAlpha().raw().toBuffer();
  return sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).joinChannel(m, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
}

/** máscara do que não é céu: compara cada ponto com o céu da mesma altura */
async function recortar(buf) {
  const L = 1400;
  const { data, info } = await sharp(buf).resize({ width: L }).blur(0.6).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const a = Buffer.alloc(w * h);
  // o céu de cada linha: a mediana das bordas esquerda e direita
  const med = (v) => v.sort((x, y) => x - y)[v.length >> 1];
  let ref = null;
  let limite = h;
  for (let y = 0; y < h; y++) {
    const px = [[], [], []];
    for (let x = 0; x < w * 0.12; x += 3) for (let c = 0; c < 3; c++) px[c].push(data[(y * w + x) * 3 + c], data[(y * w + w - 1 - x) * 3 + c]);
    const s = px.map(med);
    // quando a linha deixa de ser azul, acabou o céu
    if (s[2] - s[0] < 8 || (ref && Math.hypot(s[0] - ref[0], s[1] - ref[1], s[2] - ref[2]) > 26)) {
      limite = y;
      break;
    }
    ref = s;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      const cor = Math.abs(data[i + 2] - data[i] - (s[2] - s[0])) * 1.2;
      const luz = Math.abs(data[i] + data[i + 1] + data[i + 2] - s[0] - s[1] - s[2]) / 3;
      const d = Math.max(cor, luz);
      a[y * w + x] = Math.max(0, Math.min(255, ((d - 26) / 22) * 255));
    }
  }
  // some aos poucos antes do horizonte
  const fim = Math.round(limite * 0.96);
  const some = Math.round(h * 0.05);
  for (let y = fim - some; y < h; y++) {
    const k = y >= fim ? 0 : (fim - y) / some;
    for (let x = 0; x < w; x++) a[y * w + x] *= k;
  }
  // fica só o que está ligado ao casal: ilhas soltas no céu saem
  const vivo = new Uint8Array(w * h);
  const pilha = [];
  const base = fim - some - 1;
  for (let x = 0; x < w; x++) if (a[base * w + x] > 128) pilha.push(base * w + x);
  while (pilha.length) {
    const p = pilha.pop();
    if (vivo[p] || a[p] < 20) continue;
    vivo[p] = 1;
    const x = p % w;
    if (x) pilha.push(p - 1);
    if (x < w - 1) pilha.push(p + 1);
    if (p >= w) pilha.push(p - w);
    if (p < w * (h - 1)) pilha.push(p + w);
  }
  for (let i = 0; i < a.length; i++) if (!vivo[i]) a[i] = 0;
  const { width: W, height: H } = await sharp(buf).metadata();
  const mascara = await sharp(a, { raw: { width: w, height: h, channels: 1 } }).blur(0.8).resize(W, H).toColourspace('b-w').raw().toBuffer();
  const rgb = await sharp(buf).removeAlpha().raw().toBuffer();
  return sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).joinChannel(mascara, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
}

async function gravar(nome, buf, max, alfa = false) {
  const { width, height } = await sharp(buf).metadata();
  for (const f of readdirSync(SAI)) if (new RegExp(`^${nome}-\\d+\\.(avif|webp)$`).test(f)) unlinkSync(`${SAI}/${f}`);
  const topo = Math.min(width, max);
  const larguras = [...new Set([480, 800, 1200, 1700, 2400, 3200].filter((l) => l < topo * 0.9).concat(topo))];
  let peso = 0;
  for (const l of larguras) {
    const im = sharp(buf).resize({ width: l });
    peso = (await im.clone().avif({ quality: alfa ? 62 : l > 1300 ? 60 : 64, effort: 5 }).toFile(`${SAI}/${nome}-${l}.avif`)).size;
  }
  // reserva para navegadores sem avif
  const webp = [800, 1600].filter((l) => l <= topo);
  if (!webp.length) webp.push(topo);
  for (const l of webp) await sharp(buf).resize({ width: l }).webp({ quality: 74 }).toFile(`${SAI}/${nome}-${l}.webp`);
  return { w: width, h: height, avif: larguras, webp, peso };
}

/** o que se vê através da folha translúcida da abertura: o convite inteiro, desfocado */
async function gravarVeu(nome, buf) {
  const larga = nome === 'convite-larga';
  const [w, h] = larga ? [480, 250] : [300, 620];
  // o mesmo lugar do cartão na tela (.carta, em src/estilos/cenas.css): x, y, largura, altura
  const [x, y, l, a] = larga ? [15, 20, 450, 220] : [11, 47, 278, 560];
  const [fl, fa] = larga ? [Math.round(l * 0.44), a] : [l, Math.round(a * 0.56)];
  const foto = await sharp(buf).resize(fl, fa, { position: 'centre' }).toBuffer();
  const mesa = Buffer.from(
    `<svg width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe1f2"/><stop offset=".6" stop-color="#a7c7e7"/><stop offset="1" stop-color="#8fb3d9"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><rect x="${x}" y="${y}" width="${l}" height="${a}" fill="#fafaf8"/></svg>`,
  );
  const inteiro = await sharp(mesa).composite([{ input: foto, left: x, top: y }]).png().toBuffer();
  // do tamanho da tela, e não menor: é a primeira imagem que aparece, e ampliada o navegador passa a contar
  // a foto escondida atrás dela como a principal (o carregamento perde pontos)
  const cheia = await sharp(inteiro).removeAlpha().blur(w * 0.03).resize(larga ? 1200 : 640).png().toBuffer();
  // puxado para o azul claro: atrás da folha branca, o escuro da foto viraria cinza
  await sharp(cheia).linear([0.36, 0.36, 0.36], [114, 134, 154]).webp({ quality: 55 }).toFile(`${SAI}/${nome}-veu.webp`);
}

for (const [nome, o] of Object.entries(receita)) {
  if (so.length && !so.includes(nome)) continue;
  const arq = achar(nome);
  if (!arq) {
    console.warn(`falta ${ENT}/${nome}.jpg`);
    continue;
  }
  let im = sharp(arq).rotate();
  if (o.corte) im = im.extract({ left: o.corte[0], top: o.corte[1], width: o.corte[2], height: o.corte[3] });
  if (o.pb) im = im.grayscale().linear(1.06, -6);
  else if (o.saturacao) im = im.modulate({ saturation: o.saturacao });
  let buf = await im.jpeg({ quality: 97, chromaSubsampling: '4:4:4' }).toBuffer();
  const antes = (await sharp(buf).metadata()).height;
  if (o.ceu) buf = await comCeu(buf, o.ceu, o.faixa);
  const { peso, ...m } = await gravar(nome, buf, o.max ?? 1700);
  const previa = await sharp(buf).resize({ width: 20 }).blur(0.6).webp({ quality: 40 }).toBuffer();
  manifesto[nome] = { ...m, alt: o.alt ?? '', ...(o.escura && { escura: true }), previa: `data:image/webp;base64,${previa.toString('base64')}` };
  if (o.recorte) {
    const { peso: p2, ...r } = await gravar(`${nome}-recorte`, Array.isArray(o.recorte) ? await contornar(buf, o.recorte, Math.round(antes * (o.ceu ?? 0))) : await recortar(buf), o.max ?? 1700, true);
    manifesto[nome].recorte = r;
    console.log(`${nome}-recorte`, (p2 / 1024).toFixed(0) + ' KB');
  }
  if (nome === 'convite' || nome === 'convite-larga') await gravarVeu(nome, buf);
  console.log(nome, `${m.w}×${m.h}`, m.avif.join(' '), (peso / 1024).toFixed(0) + ' KB');
}
writeFileSync(MANIFESTO, JSON.stringify(manifesto, null, 1));
