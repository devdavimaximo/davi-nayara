/** um texto da página, com as quebras de linha que ele tem na tela, para se refletir na água */
export function desenharTexto(el: HTMLElement) {
  const caixa = el.getBoundingClientRect();
  const c = document.createElement('canvas');
  c.width = Math.ceil(caixa.width * 1.5);
  c.height = Math.ceil(caixa.height * 1.5);
  const g = c.getContext('2d')!;
  const e = getComputedStyle(el);
  g.scale(1.5, 1.5);
  g.font = `${e.fontWeight} ${e.fontSize} ${e.fontFamily}`;
  g.letterSpacing = e.letterSpacing;
  g.fillStyle = e.color;
  g.textBaseline = 'middle';
  const no = el.firstChild as Text;
  const trecho = document.createRange();
  for (const m of (no.textContent ?? '').matchAll(/\S+/g)) {
    trecho.setStart(no, m.index);
    trecho.setEnd(no, m.index + m[0].length);
    // uma palavra só se parte em duas se couber um espaço que não quebra nela: cada pedaço tem a sua caixa
    const r = trecho.getClientRects()[0];
    if (r) g.fillText(m[0], r.left - caixa.left, r.top - caixa.top + r.height / 2);
  }
  return { imagem: c, w: caixa.width, h: caixa.height };
}

/** a gravação de dentro de uma aliança, em baixo-relevo; desenhada na página, que é quem tem as fontes */
export function desenharGravacao(texto: string) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '400 168px Playfair, Georgia, serif';
  g.letterSpacing = '6px';
  // o sulco: a borda de cima faz sombra, a de baixo pega luz
  g.fillStyle = 'rgb(255 244 220 / 0.9)';
  g.fillText(texto, 1024, 131);
  g.fillStyle = '#3d2a12';
  g.fillText(texto, 1024, 126);
  return c;
}
