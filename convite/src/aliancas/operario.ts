import { type Medida, type Palco, montar } from './palco';

/** as alianças são desenhadas aqui, numa linha só delas, sem disputar tempo com a rolagem */
export type Recado =
  | { tipo: 'montar'; tela: OffscreenCanvas; gravacoes: ImageBitmap[]; leve: boolean; medida: Medida }
  | { tipo: 'ir'; v: number }
  | { tipo: 'olhar'; x: number; y: number }
  | { tipo: 'verso'; imagem: ImageBitmap; x: number; y: number; w: number; h: number }
  | { tipo: 'medir'; largura: number; altura: number }
  | { tipo: 'ligar'; sim: boolean };
export type Resposta = 'pronto' | 'quebrou';

const eu = self as unknown as { onmessage: ((e: MessageEvent<Recado>) => void) | null; postMessage(r: Resposta): void };
let palco: Palco | null = null;

eu.onmessage = async ({ data: m }) => {
  if (m.tipo === 'montar') {
    try {
      palco = await montar(m.tela, { ...m.medida, gravacoes: m.gravacoes, leve: m.leve, aoQuebrar: () => eu.postMessage('quebrou') });
      eu.postMessage('pronto');
    } catch {
      eu.postMessage('quebrou');
    }
  } else if (m.tipo === 'ir') palco?.ir(m.v);
  else if (m.tipo === 'olhar') palco?.olhar(m.x, m.y);
  else if (m.tipo === 'verso') palco?.refletirVerso(m.imagem, m.x, m.y, m.w, m.h);
  else if (m.tipo === 'medir') palco?.medir(m.largura, m.altura);
  else palco?.ligar(m.sim);
};
