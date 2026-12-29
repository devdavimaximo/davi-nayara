/**
 * O encontro entre a cena das alianças (Sim.tsx) e o calendário (Sitio.tsx): o
 * calendário se abre por dentro das duas, e as duas crescem junto com ele.
 */
export type Circulo = { x: number; y: number; r: number };

/** o vão na tela de agora: Sim.tsx mede, Sitio.tsx usa */
export const alianca: Circulo = { x: 0, y: 0, r: 40 };

/** quantas telas de rolagem até as duas alianças ficarem uma dentro da outra */
export const TRILHO = 4.5;
/** quantas telas de rolagem o calendário leva para se abrir de dentro delas */
export const ABRE = 0.95;

/** o vão por onde o calendário se abre, numa tela de W por H pontos */
export const vao = (W: number, H: number): Circulo => ({ x: W / 2, y: H * (W >= H ? 0.5 : 0.53), r: Math.min(W * 0.22, H * 0.155) });

/** o versículo se despede: quanto já subiu, em telas, e o quanto ainda se vê */
const s = (a: number, b: number, v: number) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
export const versoEm = (v: number) => ({ sobe: s(0.45, 1.25, v) * 0.2, opacidade: 1 - s(0.68, 1.22, v) });

/** o raio de um círculo que cresce de `de` até cobrir a tela; k vai de 0 a 1 */
export function raioAberto(de: Circulo, k: number, W: number, H: number) {
  const max = Math.hypot(Math.max(de.x, W - de.x), Math.max(de.y, H - de.y)) + 40;
  return de.r * (max / de.r) ** (k * k * (3 - 2 * k));
}
