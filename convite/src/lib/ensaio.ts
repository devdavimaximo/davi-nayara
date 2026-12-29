/**
 * A primeira vez que o navegador junta uma combinação nova de camadas (um recorte em
 * círculo com folhas em 3D por dentro, por exemplo), ele para para se preparar, e a
 * rolagem engasga ali. O ensaio faz isso antes, com o selo ainda fechado: uma cópia do
 * palco, de poucos pontos e quase transparente, passa pelos mesmos momentos.
 *
 * `posar(v)` pinta o palco de verdade no momento `v`; `voltar()` o devolve. Os dois
 * acontecem dentro do mesmo quadro, então na tela o palco nunca sai do lugar.
 * O que se repete não precisa ir na cópia: `dispensa` diz o que fica de fora.
 */
export function ensaiar(palco: HTMLElement, dispensa: string, momentos: number[], posar: (v: number) => void, voltar: () => void) {
  const caixa = document.createElement('div');
  caixa.className = 'ensaio';
  caixa.inert = true;
  caixa.setAttribute('aria-hidden', 'true');
  const copia = palco.cloneNode(true) as HTMLElement;
  for (const el of copia.querySelectorAll('[id]')) el.removeAttribute('id');
  caixa.append(copia);
  const daqui = [palco, ...palco.querySelectorAll<HTMLElement>('*')];
  const deLa = [copia, ...copia.querySelectorAll<HTMLElement>('*')];
  const pares = daqui.map((el, i) => [el, deLa[i]] as const).filter(([el]) => el.hasAttribute('style'));
  for (const el of copia.querySelectorAll(dispensa)) el.replaceChildren();
  let id = 0;
  let i = 0;
  let quadros = 0;
  const passo = () => {
    // tocaram no selo: a abertura vem primeiro
    if (document.documentElement.dataset.estado !== 'selado' || i >= momentos.length) return parar();
    // cada momento fica uns quadros na tela, para o navegador alcançar
    if (quadros++ % 4 === 0) {
      posar(momentos[i++]);
      for (const [el, eco] of pares) eco.style.cssText = el.style.cssText;
      voltar();
      if (!caixa.isConnected) document.body.append(caixa);
    }
    id = requestAnimationFrame(passo);
  };
  const parar = () => {
    cancelAnimationFrame(id);
    caixa.remove();
  };
  id = requestAnimationFrame(passo);
  return parar;
}

/**
 * O ensaio do celular: a página de verdade passa pelos lugares `ys`, atrás do selo fechado, e volta. Assim o que
 * se prepara é exatamente o que vai aparecer depois. O selo fica um nada transparente, senão o navegador percebe
 * que a página está tapada e não a desenha. As cenas 3D costumam não estar prontas: uma figura qualquer, do mesmo
 * tamanho, faz o papel de cada uma.
 */
const DEMORA = 4;
export function percorrer(ys: number[], cenas: Element[]) {
  const selo = document.querySelector<HTMLElement>('.abertura');
  const fechado = () => document.documentElement.dataset.estado === 'selado';
  if (!selo || !fechado()) return;
  const volta = window.scrollY;
  let id = 0;
  let i = 0;
  let n = 0;
  const figuras = cenas.map((lugar) => {
    const f = document.createElement('canvas');
    f.width = f.height = 300;
    f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:1';
    const g = f.getContext('2d')!;
    g.fillStyle = '#a7c7e7';
    g.fillRect(0, 0, 300, 300);
    lugar.append(f);
    return f;
  });
  selo.style.opacity = '0.999';
  const parar = () => {
    if (!id) return;
    cancelAnimationFrame(id);
    id = 0;
    selo.style.opacity = '';
    for (const f of figuras) f.remove();
    window.scrollTo(0, volta);
  };
  const passo = () => {
    // tocaram no selo: volta na hora, antes de as folhas se mexerem
    if (!fechado() || i >= ys.length) return parar();
    if (n-- <= 0) {
      window.scrollTo(0, ys[i]);
      // na primeira parada as folhas ainda estão sendo pintadas: o que não chegou não é ensaiado
      n = i++ ? DEMORA : DEMORA * 6;
    }
    id = requestAnimationFrame(passo);
  };
  id = requestAnimationFrame(passo);
  return parar;
}
