import { acalmar } from './compilar';
import { type Medida, type Palco, montar } from './palco';

/**
 * A cena roda aqui, numa linha só dela: montar o sítio e desenhar cada quadro
 * não disputa tempo com a rolagem, os textos e os toques da página.
 */
export type Recado =
  | { tipo: 'montar'; tela: OffscreenCanvas; cartao: ImageBitmap; leve: boolean; medida: Medida }
  | { tipo: 'ir'; p: number }
  | { tipo: 'olhar'; x: number; y: number }
  | { tipo: 'medir'; largura: number; altura: number }
  | { tipo: 'ligar'; sim: boolean }
  | { tipo: 'calma' }
  | { tipo: 'aperto'; m: number }
  | { tipo: 'ritmo' };
export type Resposta = { tipo: 'pronto' } | { tipo: 'quebrou'; erro?: string } | { tipo: 'ritmo'; quadros: number[]; dpr: number };

const eu = self as unknown as { onmessage: ((e: MessageEvent<Recado>) => void) | null; postMessage(r: Resposta): void };
let palco: Palco | null = null;

eu.onmessage = async ({ data: m }) => {
  if (m.tipo === 'montar') {
    try {
      palco = await montar(m.tela, { ...m.medida, cartao: m.cartao, leve: m.leve, aoQuebrar: () => eu.postMessage({ tipo: 'quebrou' }) });
      eu.postMessage({ tipo: 'pronto' });
    } catch (e) {
      eu.postMessage({ tipo: 'quebrou', erro: String(e) });
    }
  } else if (m.tipo === 'calma') acalmar();
  else if (m.tipo === 'aperto') palco?.aperto(m.m);
  else if (m.tipo === 'ir') palco?.ir(m.p);
  else if (m.tipo === 'olhar') palco?.olhar(m.x, m.y);
  else if (m.tipo === 'medir') palco?.medir(m.largura, m.altura);
  else if (m.tipo === 'ligar') palco?.ligar(m.sim);
  else if (palco) eu.postMessage({ tipo: 'ritmo', ...palco.ritmo() });
};
