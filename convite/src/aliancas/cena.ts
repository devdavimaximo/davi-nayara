import { separa, vez } from '../sitio/cena';
import { desenharGravacao, desenharTexto } from './gravacao';
import type { Recado, Resposta } from './operario';

export type Aliancas = {
  /** quantas telas já se rolou desde o versículo */
  ir(v: number): void;
  /** para onde a pessoa olha, -1..1 */
  olhar(x: number, y: number): void;
  medir(): void;
  /** o texto que se reflete na água, e onde ele está na tela quando parado */
  refletir(el: HTMLElement, x: number, y: number): void;
  ligar(sim: boolean): void;
  largar(): void;
};

/** monta as alianças numa linha própria; onde não dá, na da página mesmo. Não importe nada de src/lib aqui (veja sitio/cena.ts) */
export async function montarAliancas(tela: HTMLCanvasElement, textos: string[], leve: boolean, aoQuebrar: () => void): Promise<Aliancas> {
  const naLinha = !separa();
  if (naLinha && !document.createElement('canvas').getContext('webgl2')) throw new Error('sem 3D');
  if (!document.fonts.check('400 100px Playfair')) await document.fonts.load('400 100px Playfair').catch(() => undefined);
  const artes: HTMLCanvasElement[] = [];
  for (const t of textos) {
    await vez();
    artes.push(desenharGravacao(t));
  }
  await vez();
  const medida = () => ({ largura: tela.clientWidth || 1, altura: tela.clientHeight || 1, dpr: window.devicePixelRatio || 1 });
  if (naLinha) {
    const { montar } = await import('./palco');
    const p = await montar(tela, { ...medida(), gravacoes: artes, leve, aoQuebrar });
    return { ...p, medir: () => p.medir(medida().largura, medida().altura), refletir: (el, x, y) => { const t = desenharTexto(el); p.refletirVerso(t.imagem, x, y, t.w, t.h); } };
  }
  // uma imagem pronta não é virada pela placa de vídeo, como o desenho seria: já vai de cabeça para baixo
  const gravacoes = await Promise.all(artes.map((a) => createImageBitmap(a, { imageOrientation: 'flipY' })));
  const op = new Worker(new URL('../operario.ts', import.meta.url), { type: 'module', name: 'aliancas' });
  const manda = (r: Recado, leva: Transferable[] = []) => op.postMessage(r, leva);
  await new Promise<void>((ok, nao) => {
    const falhou = () => {
      aoQuebrar();
      nao(new Error('as alianças não carregaram'));
    };
    op.onerror = falhou;
    op.onmessage = (e: MessageEvent<Resposta>) => (e.data === 'pronto' ? ok() : falhou());
    const fora = tela.transferControlToOffscreen();
    manda({ tipo: 'montar', tela: fora, gravacoes, leve, medida: medida() }, [fora, ...gravacoes]);
  });
  return {
    ir: (v) => manda({ tipo: 'ir', v }),
    olhar: (x, y) => manda({ tipo: 'olhar', x, y }),
    medir: () => manda({ tipo: 'medir', largura: medida().largura, altura: medida().altura }),
    refletir: (el, x, y) => {
      const { imagem: arte, w, h } = desenharTexto(el);
      void createImageBitmap(arte, { imageOrientation: 'flipY' }).then((imagem) => manda({ tipo: 'verso', imagem, x, y, w, h }, [imagem]));
    },
    ligar: (sim) => manda({ tipo: 'ligar', sim }),
    largar: () => op.terminate(),
  };
}
