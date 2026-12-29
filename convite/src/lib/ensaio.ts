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
