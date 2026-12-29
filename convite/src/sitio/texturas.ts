import { CanvasTexture, ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, type Texture } from 'three';
import { nuvem, ruido, sorteio, suave } from './semente';

export const tela = (w: number, h: number) => {
  // na linha própria da cena não existe página, só tela avulsa
  const c = typeof document === 'undefined' ? (new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement) : document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};
const textura = (c: HTMLCanvasElement, repete = false, srgb = true): Texture => {
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = repete ? RepeatWrapping : ClampToEdgeWrapping;
  t.anisotropy = 8;
  return t;
};

/** um ramo cheio de folhas, com a cor quase neutra: o tom vem de cada árvore */
export function ramo() {
  const S = 512;
  const [c, g] = tela(S, S);
  const r = sorteio(7);
  const folha = (x: number, y: number, a: number, l: number, luz: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const w = l * 0.42;
    const lg = g.createLinearGradient(0, -w, 0, w);
    lg.addColorStop(0, `hsl(${78 + r() * 16} ${26 + r() * 10}% ${luz + 9}%)`);
    lg.addColorStop(0.5, `hsl(${82 + r() * 14} 28% ${luz}%)`);
    lg.addColorStop(1, `hsl(${88 + r() * 14} 30% ${luz - 9}%)`);
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(l * 0.3, -w, l * 0.75, -w * 0.8, l, 0);
    g.bezierCurveTo(l * 0.75, w * 0.8, l * 0.3, w, 0, 0);
    g.fill();
    g.restore();
  };
  // cachos espalhados; os de trás mais escuros, os da frente com luz
  const cachos = Array.from({ length: 30 }, (_, i) => {
    const a = i * 2.4 + r();
    const d = Math.sqrt((i + 0.4) / 30) * S * 0.36;
    return { x: S / 2 + Math.cos(a) * d, y: S / 2 + Math.sin(a) * d * 0.9 };
  });
  for (let camada = 0; camada < 4; camada++)
    for (const k of cachos)
      for (let i = 0; i < 13; i++) {
        const a = r() * 6.28;
        const d = Math.sqrt(r()) * S * 0.1;
        folha(k.x + Math.cos(a) * d, k.y + Math.sin(a) * d, a + (r() - 0.5) * 1.8, 13 + r() * 13, 24 + camada * 9 + r() * 14);
      }
  // cor por baixo do transparente, para a borda não ficar preta ao longe
  g.globalCompositeOperation = 'destination-over';
  g.globalAlpha = 0.004;
  g.fillStyle = '#7d8a5e';
  g.fillRect(0, 0, S, S);
  return textura(c);
}

/**
 * O relevo de um material numa textura só, para a placa ler uma vez e saber tudo:
 * r = tom (ou sombra das frestas), g e b = inclinação da superfície, a = aspereza.
 */
function relevo(w: number, h: number, altura: Float32Array, forca: number, r: (i: number) => number, a: (i: number) => number) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx = altura[y * w + ((x + 1) % w)] - altura[y * w + ((x + w - 1) % w)];
      const dy = altura[((y + 1) % h) * w + x] - altura[((y + h - 1) % h) * w + x];
      d[i * 4] = Math.min(Math.max(r(i), 0), 1) * 255;
      d[i * 4 + 1] = Math.min(Math.max(0.5 - dx * forca, 0), 1) * 255;
      d[i * 4 + 2] = Math.min(Math.max(0.5 - dy * forca, 0), 1) * 255;
      d[i * 4 + 3] = Math.min(Math.max(a(i), 0), 1) * 255;
    }
  return dados(d, w, h, 8);
}
const dados = (d: Uint8Array<ArrayBuffer>, w: number, h: number, anisotropia = 1) => {
  const t = new DataTexture(d, w, h, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropia;
  t.needsUpdate = true;
  return t;
};
/** desenha uma vez só, por mais que se peça */
const guardado = <T>(f: () => T) => {
  let v: T | undefined;
  return () => (v ??= f());
};

/** tábua: tom do veio, relevo e o gasto do verniz */
export const madeira = guardado(() => {
  const [W, H] = [512, 256];
  const tom = new Float32Array(W * H);
  const gasto = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const veio = Math.sin((y * 0.16 + nuvem(x * 0.008, y * 0.05, 3) * 9) * 2.2) * 0.5 + 0.5;
      const fio = ruido(x * 0.02, y * 1.3);
      const n = nuvem(x * 0.03, y * 0.4, 3);
      tom[y * W + x] = Math.min(1, 0.72 + 0.2 * veio * fio + 0.16 * (n - 0.5) + (ruido(x * 0.05, y * 0.9) > 0.93 ? -0.14 : 0));
      gasto[y * W + x] = 0.42 + 0.5 * (n - 0.5) + 0.3 * (1 - veio * fio);
    }
  return relevo(W, H, tom, 1.9, (i) => tom[i] ** 2.2, (i) => gasto[i]);
});

/** tijolo: a cor, e o relevo com o rejunte fundo e as quinas gastas */
export const tijolo = guardado(() => {
  const S = 512;
  const [c, g] = tela(S, S);
  const r = sorteio(3);
  // espinha de peixe não: no sítio é fiada simples, cruzada
  const W = 128;
  const H = 64;
  const tijolos = Array.from({ length: 8 * 4 }, () => ({ luz: 44 + r() * 13, h: 13 + r() * 8, s: 22 + r() * 9, alto: 0.8 + r() * 0.2, liso: r() }));
  const im = g.createImageData(S, S);
  const altura = new Float32Array(S * S);
  const aspero = new Float32Array(S * S);
  const cor = tijolos.map((t) => {
    const l = t.luz / 100;
    const a = (t.s / 100) * Math.min(l, 1 - l);
    return [0, 8, 4].map((n) => {
      const k = (n + t.h / 30) % 12;
      return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
    });
  });
  const massa = [143, 133, 118];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const l = Math.floor(y / H);
      const u = (x + (l % 2 ? W / 2 : 0)) % S;
      const k = l * 4 + Math.floor(u / W);
      const n = nuvem(x * 0.05, y * 0.05, 4);
      // a quina não é reta: o tijolo é antigo
      const beira = Math.min(u % W, W - (u % W), y % H, H - (y % H)) - 1.6 - 2.6 * n;
      const e = suave(0, 5, beira);
      const i = y * S + x;
      altura[i] = e * (tijolos[k].alto + 0.34 * (n - 0.5)) + (1 - e) * 0.16 * n;
      aspero[i] = 1 - e * (0.2 + 0.3 * tijolos[k].liso * n * 1.6);
      for (let j = 0; j < 3; j++) im.data[i * 4 + j] = (massa[j] * 0.86 * (1 - e) + cor[k][j] * e) * (0.8 + 0.4 * n);
      im.data[i * 4 + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  return { cor: textura(c, true), relevo: relevo(S, S, altura, 1.5, (i) => 0.66 + 0.34 * Math.min(1, altura[i] * 1.3), (i) => aspero[i]) };
});

export function casca() {
  const [c, g] = tela(128, 256);
  const im = g.createImageData(128, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 128; x++) {
      const v = 0.5 + 0.42 * Math.abs(nuvem(x * 0.12, y * 0.025, 4) - 0.5) * 3 - 0.2 * ruido(x * 0.4, y * 0.1);
      const i = (y * 128 + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.min(255, v * 255);
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  return textura(c, true);
}

/** ondinhas: soma de senos com frequência inteira, então a textura emenda sozinha */
export function ondas() {
  const S = 256;
  const r = sorteio(11);
  const O = Array.from({ length: 34 }, () => {
    const f = 2 + Math.floor(r() ** 1.6 * 26);
    const a = r() * Math.PI * 2;
    return { u: Math.round(Math.cos(a) * f), v: Math.round(Math.sin(a) * f), p: r() * 6.28, h: 1 / (f + 3) };
  });
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let dx = 0;
      let dy = 0;
      for (const o of O) {
        const k = Math.cos(((x * o.u + y * o.v) / S) * 6.2832 + o.p) * o.h;
        dx += k * o.u;
        dy += k * o.v;
      }
      const i = (y * S + x) * 4;
      d[i] = 128 + dx * 14;
      d[i + 1] = 128 + dy * 14;
      d[i + 2] = 255;
      d[i + 3] = 255;
    }
  return dados(d, S, S, 8);
}

/** o brilho em volta de uma lâmpada */
export function halo() {
  const [c, g] = tela(128, 128);
  const l = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  l.addColorStop(0, 'rgb(255 255 255 / 1)');
  l.addColorStop(0.09, 'rgb(255 236 200 / 0.75)');
  l.addColorStop(0.25, 'rgb(255 206 140 / 0.2)');
  l.addColorStop(0.55, 'rgb(255 190 120 / 0.05)');
  l.addColorStop(1, 'rgb(255 190 120 / 0)');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
  return textura(c);
}

/** o que se vê por trás de uma janela do salão à noite: luz quente, cortina e caixilho */
export const janela = guardado(() => {
  const [c, g] = tela(128, 144);
  const l = g.createLinearGradient(0, 0, 0, 144);
  l.addColorStop(0, '#ffdca4');
  l.addColorStop(0.45, '#eda45e');
  l.addColorStop(1, '#7c4620');
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 144);
  // a cortina recolhida dos dois lados
  for (let x = 0; x < 128; x++) {
    const d = Math.min(x, 127 - x);
    if (d > 34) continue;
    g.fillStyle = `rgb(70 34 14 / ${(0.3 + 0.24 * Math.sin(d * 0.95)) * suave(36, 26, d)})`;
    g.fillRect(x, 0, 1, 144);
  }
  g.fillStyle = '#1c130d';
  for (const x of [0, 40, 84, 124]) g.fillRect(x, 0, 4, 144);
  for (const y of [0, 44, 140]) g.fillRect(0, y, 128, 4);
  return textura(c);
});

/** o cartão com o nome, desenhado na página (lá estão as fontes) e trazido para cá pronto */
export function cartao(arte: CanvasImageSource) {
  const [c, g] = tela(1024, 640);
  g.drawImage(arte, 0, 0);
  return textura(c);
}

/**
 * Ruído que emenda nas bordas, para os materiais não terem que calcular o seu:
 * r = nuvem de 4 oitavas, g = ruído simples, b e a = para onde a nuvem se inclina.
 * Com a inclinação pronta, qualquer material ganha relevo com uma leitura.
 */
export function ruidos() {
  const S = 256;
  const r = sorteio(77);
  const malha = (n: number) => {
    const g = Float32Array.from({ length: n * n }, r);
    return (x: number, y: number) => {
      const X = Math.floor(x);
      const Y = Math.floor(y);
      const u = x - X;
      const v = y - Y;
      const a = u * u * (3 - 2 * u);
      const b = v * v * (3 - 2 * v);
      const k = (i: number, j: number) => g[(((Y + j) % n) + n) % n * n + ((((X + i) % n) + n) % n)];
      return (k(0, 0) * (1 - a) + k(1, 0) * a) * (1 - b) + (k(0, 1) * (1 - a) + k(1, 1) * a) * b;
    };
  };
  const o = [16, 32, 64, 128].map((n) => [n, malha(n)] as const);
  const fino = malha(64);
  const d = new Uint8Array(S * S * 4);
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) o.forEach(([n, f], k) => (h[y * S + x] += f((x / S) * n, (y / S) * n) * 0.5 ** (k + 1)));
  const em = (x: number, y: number) => h[((y + S) % S) * S + ((x + S) % S)];
  const lado = (v: number) => Math.min(Math.max(0.5 - v * 2.6, 0), 1) * 255;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      d[i] = em(x, y) * 255;
      d[i + 1] = fino((x / S) * 64, (y / S) * 64) * 255;
      d[i + 2] = lado(em(x + 1, y) - em(x - 1, y));
      d[i + 3] = lado(em(x, y + 1) - em(x, y - 1));
    }
  return dados(d, S, S);
}
