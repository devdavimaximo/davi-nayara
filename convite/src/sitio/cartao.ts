/** o cartão de mesa com o nome do convidado; fica fora de texturas.ts para a página não carregar o three */
export function desenharCartao(nome: string, noivos: string) {
  const W = 1024;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fafaf8';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d4af7c';
  g.lineWidth = 3;
  g.strokeRect(34, 34, W - 68, H - 68);
  g.fillStyle = '#2f3a45';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const cabe = (ls: string[], teto: number) => {
    let t = teto;
    do g.font = `300 ${(t -= 4)}px "Playfair Titulo", Playfair, Georgia, serif`;
    while (ls.some((l) => g.measureText(l).width > W - 170) && t > 44);
    return t;
  };
  let linhas = [nome];
  if (cabe(linhas, 184) < 104 && /\s/.test(nome)) {
    // nome comprido: duas linhas, cortadas onde ficarem mais parelhas
    const ps = nome.split(/\s+/);
    const cortes = ps.slice(1).map((_, i) => [ps.slice(0, i + 1).join(' '), ps.slice(i + 1).join(' ')]);
    const maior = (l: string[]) => Math.max(...l.map((x) => g.measureText(x).width)) + (/\s(e|de|da|do|dos|das)$/i.test(l[0]) ? 60 : 0);
    linhas = cortes.sort((a, b) => maior(a) - maior(b))[0];
  }
  const t = cabe(linhas, linhas.length > 1 ? 132 : 184);
  linhas.forEach((l, i) => g.fillText(l, W / 2, H * 0.46 + (i - (linhas.length - 1) / 2) * t * 1.08));
  g.font = 'italic 400 44px Playfair, Georgia, serif';
  g.fillStyle = '#6b7280';
  g.fillText(noivos, W / 2, H * 0.77);
  return c;
}
