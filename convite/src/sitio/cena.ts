import { desenharCartao } from './cartao';
import type { Recado, Resposta } from './operario';

type Pedido = { nome: string; noivos: string; leve: boolean; aoQuebrar: () => void };
export type Cena = {
  /** ponto do trajeto, 0..1 */
  ir(p: number): void;
  /** para onde a pessoa olha, -1..1 */
  olhar(x: number, y: number): void;
  medir(): void;
  ligar(sim: boolean): void;
  ritmo(): Promise<{ quadros: number[]; dpr: number }>;
  largar(): void;
};

/** o navegador desenha 3D fora da linha da página? (Chrome, Edge e Firefox sim; Safari a partir do 17) */
export const separa = () => (separado ??= testar());
let separado: boolean | undefined;
const testar = () => {
  try {
    return 'transferControlToOffscreen' in HTMLCanvasElement.prototype && !!new OffscreenCanvas(1, 1).getContext('webgl2');
  } catch {
    return false;
  }
};

/**
 * Devolve a vez à página entre um passo e outro. Não importe nada de src/lib
 * aqui: o Vite pediria de novo os estilos que já estão dentro do HTML.
 */
export const vez = () =>
  new Promise<void>((ok) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => ok(), { timeout: 300 });
    else setTimeout(ok, 30);
  });

/** monta o sítio numa linha própria; onde não dá, na da página mesmo */
export async function montarCena(tela: HTMLCanvasElement, { nome, noivos, leve, aoQuebrar }: Pedido): Promise<Cena> {
  const naLinha = !separa();
  if (naLinha && !document.createElement('canvas').getContext('webgl2')) throw new Error('sem 3D');
  await vez();
  // pedir uma fonte que já chegou faz o navegador dispor a página inteira de novo
  const faltam = ['300 100px "Playfair Titulo"', 'italic 400 44px Playfair'].filter((f) => !document.fonts.check(f));
  if (faltam.length) await Promise.all(faltam.map((f) => document.fonts.load(f))).catch(() => undefined);
  const arte = desenharCartao(nome, noivos);
  await vez();
  const medida = () => ({ largura: tela.clientWidth || 1, altura: tela.clientHeight || 1, dpr: window.devicePixelRatio || 1 });
  if (naLinha) {
    const { montar } = await import('./palco');
    const p = await montar(tela, { ...medida(), cartao: arte, leve, aoQuebrar });
    return { ...p, medir: () => p.medir(medida().largura, medida().altura), ritmo: async () => p.ritmo() };
  }
  const cartao = await createImageBitmap(arte);
  const op = new Worker(new URL('../operario.ts', import.meta.url), { type: 'module', name: 'sitio' });
  const manda = (r: Recado, leva: Transferable[] = []) => op.postMessage(r, leva);
  const ouve = <T extends Resposta['tipo']>(tipo: T) =>
    new Promise<Extract<Resposta, { tipo: T }>>((ok) => {
      const f = (e: MessageEvent<Resposta>) => {
        if (e.data.tipo !== tipo) return;
        op.removeEventListener('message', f);
        ok(e.data as Extract<Resposta, { tipo: T }>);
      };
      op.addEventListener('message', f);
    });
  const pronto = new Promise<void>((ok, nao) => {
    void ouve('pronto').then(() => ok());
    void ouve('quebrou').then((r) => {
      aoQuebrar();
      nao(new Error(r.erro));
    });
    op.onerror = () => {
      aoQuebrar();
      nao(new Error('a cena não carregou'));
    };
  });
  const fora = tela.transferControlToOffscreen();
  manda({ tipo: 'montar', tela: fora, cartao, leve, medida: medida() }, [fora, cartao]);
  // rolando com a cena ainda por montar: a rolagem tem a vez
  let avisou = 0;
  const rolou = () => {
    const t = performance.now();
    if (t - avisou < 90) return;
    manda({ tipo: 'calma' });
    avisou = t;
  };
  addEventListener('scroll', rolou, { passive: true });
  try {
    await pronto;
  } catch (e) {
    op.terminate();
    throw e;
  } finally {
    removeEventListener('scroll', rolou);
  }
  // a cena não sabe quando a página engasga por causa dela: a página conta
  let id = 0;
  let [antes, soma, n] = [0, 0, 0];
  const contar = (t: number) => {
    id = requestAnimationFrame(contar);
    const dt = t - antes;
    antes = t;
    if (dt > 200) return;
    soma += dt;
    if (++n < 16) return;
    if (soma / n > 18.2) manda({ tipo: 'aperto', m: soma / n });
    soma = n = 0;
  };
  return {
    ir: (p) => manda({ tipo: 'ir', p }),
    olhar: (x, y) => manda({ tipo: 'olhar', x, y }),
    medir: () => manda({ tipo: 'medir', largura: medida().largura, altura: medida().altura }),
    ligar: (sim) => {
      manda({ tipo: 'ligar', sim });
      cancelAnimationFrame(id);
      soma = n = 0;
      if (sim) id = requestAnimationFrame(contar);
    },
    ritmo: async () => {
      const r = ouve('ritmo');
      manda({ tipo: 'ritmo' });
      return r;
    },
    largar: () => {
      cancelAnimationFrame(id);
      op.terminate();
    },
  };
}
