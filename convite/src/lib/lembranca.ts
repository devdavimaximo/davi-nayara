import { arquivo, dados } from '../ui/Foto';
import { wedding } from '../config/wedding';

/**
 * O convite da pessoa em 1080 × 1920, o tamanho dos stories: a capa, com os
 * nomes por trás do casal, e o nome dela embaixo.
 */
const W = 1080;
const H = 1920;

const imagem = (src: string) =>
  new Promise<HTMLImageElement>((ok, erro) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = erro;
    im.src = src;
  });

export async function desenharConvite(c: HTMLCanvasElement, nome: string | null) {
  const f = (px: number, it = false) => `${it ? 'italic ' : ''}300 ${px}px "Playfair Titulo", Georgia, serif`;
  const d = dados('capa');
  const recorte = d.recorte && arquivo('capa-recorte', d.recorte.webp.at(-1)!, 'webp');
  const [foto, casal] = await Promise.all([
    imagem(arquivo('capa', d.webp.at(-1)!, 'webp')),
    recorte ? imagem(recorte) : null,
    document.fonts?.load(f(80), 'Davi'),
    document.fonts?.load(f(80, true), '&'),
    document.fonts?.load('500 30px "Montserrat"', 'a'),
  ]);
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const k = Math.max(W / foto.width, H / foto.height);
  const caixa = [(W - foto.width * k) * 0.8, (H - foto.height * k) * 0.5, foto.width * k, foto.height * k] as const;
  g.drawImage(foto, ...caixa);

  const { ele, ela } = wedding.noivos;
  g.fillStyle = '#fff';
  g.font = f(304);
  if ('letterSpacing' in g) g.letterSpacing = '-10px';
  g.fillText(ele, 54, 420);
  g.textAlign = 'right';
  g.fillText(ela, W - 54, 680);
  // o & cabe no espaço que sobra antes do nome dela
  const vao = W - 54 - g.measureText(ela).width - 54;
  g.textAlign = 'left';
  g.font = f(200, true);
  g.font = f(Math.min(200, (200 * (vao - 14)) / g.measureText('&').width), true);
  g.fillText('&', 50, 680);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  if (casal) g.drawImage(casal, ...caixa);

  const sombra = g.createLinearGradient(0, H - 760, 0, H);
  sombra.addColorStop(0, 'rgba(47,58,69,0)');
  sombra.addColorStop(0.6, 'rgba(47,58,69,.82)');
  sombra.addColorStop(1, 'rgba(47,58,69,.92)');
  g.fillStyle = sombra;
  g.fillRect(0, H - 760, W, 760);
  g.fillStyle = '#fafaf8';
  g.textAlign = 'center';
  if (nome) {
    g.font = f(46, true);
    g.fillText(wedding.abertura.para, W / 2, H - 330);
    let px = 104;
    g.font = f(px);
    const w = g.measureText(nome).width;
    if (w > W - 140) g.font = f((px *= (W - 140) / w));
    g.fillText(nome, W / 2, H - 222);
  }
  g.font = '500 32px "Montserrat", sans-serif';
  g.fillText(wedding.dataExtenso, W / 2, H - 132);
}

/** no celular abre o "compartilhar" do aparelho (salvar, WhatsApp, stories); no computador, baixa */
export async function guardarConvite(nome: string | null) {
  const c = document.createElement('canvas');
  await desenharConvite(c, nome);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
  if (!blob) return;
  const titulo = 'convite-davi-e-nayara.jpg';
  const arq = new File([blob], titulo, { type: 'image/jpeg' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arq] })) {
    try {
      await navigator.share({ files: [arq] });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: titulo }).click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
