import { NA_PONTE, NO_CAMINHO, NO_PAVILHAO, NO_SALAO, type Quadro, SALAO, ida } from './mapa';
import { MESA } from './mesa';
import { VIAGEM } from './roteiro';

type Ponto = [number, number, number];
/** cada parada da câmera: em que ponto da viagem (em telas), onde ela está, para onde olha e a hora */
type Parada = { u: number; de: Ponto; para: Ponto; hora: number; /** as medidas são de um trecho do sítio, não do terreno */ em?: Quadro; /** com o celular em pé, a mesma parada vista de mais longe */ alto?: { de?: Ponto; para?: Ponto } };
const M = MESA;
const ROTEIRO: Parada[] = [
  { u: 0, de: [-3, 17.5, 86], para: [0, 3.4, 10], hora: 16.5, em: NO_CAMINHO, alto: { para: [4, 3.4, 10] } },
  { u: 0.94, de: [-1.4, 8.6, 74], para: [0, 2.6, 18], hora: 16.7, em: NO_CAMINHO, alto: { para: [3.6, 2.6, 18] } },
  { u: 1.78, de: [0.5, 2.9, 59], para: [0, 2.4, 34], hora: 16.95, em: NO_CAMINHO, alto: { para: [2.1, 2.4, 34] } },
  { u: 2.61, de: [0, 1.95, 48.6], para: [0, 2.3, 30], hora: 17.1, em: NO_CAMINHO, alto: { para: [0.7, 2.3, 30] } },
  { u: 3.34, de: [0, 2.3, 38.4], para: [0, 2.5, 24], hora: 17.3, em: NO_CAMINHO, alto: { para: [2, 2.5, 24] } },
  { u: 3.97, de: [0, 2.8, 29.8], para: [0.5, 2.55, 8], hora: 17.5, em: NA_PONTE, alto: { para: [2.4, 2.55, 8] } },
  { u: 4.7, de: [0, 3.3, 20.5], para: [2, 2.6, 0], hora: 17.7, em: NA_PONTE, alto: { para: [2.9, 2.6, 0] } },
  { u: 5.38, de: [0, 2.9, 10], para: [0, 2.5, -6], hora: 17.9, em: NO_PAVILHAO },
  { u: 5.9, de: [0, 2.55, 2.2], para: [0, 2.5, -8], hora: 18, em: NO_PAVILHAO },
  { u: 6.37, de: [0.4, 2.4, -6.6], para: [5, 1.9, -24], hora: 18.1, em: NO_PAVILHAO },
  { u: 6.8, de: [9.5, 1.7, -17], para: [20, 1.8, -13], hora: 18.25 },
  { u: 7.2, de: [23, 1.35, -8], para: [6, 2.6, -1], hora: 18.4, alto: { de: [33, 1.6, -8], para: [2, 3, 0] } },
  { u: 7.7, de: [23.5, 1.25, 11], para: [-1, 3.4, -0.6], hora: 18.6, alto: { de: [31, 1.7, 14], para: [0, 3.2, 1] } },
  { u: 8.1, de: [18.5, 2.4, 22.5], para: [-3, 2.2, 4], hora: 18.85, alto: { de: [25, 3.6, 27.5], para: [1.5, 2.6, 4] } },
  { u: 8.6, de: [8.5, 7.2, 39], para: [-7, 1.2, 44.5], hora: 19.3 },
  { u: 9.1, de: [-1.6, 5, 53.4], para: [-7.8, 1.4, 41], hora: 19.8, alto: { de: [1, 4.6, 57], para: [-8.4, 1.9, 45] } },
  { u: 9.6, de: [-9.2, 2, 52.2], para: [-5.6, 1.75, 34], hora: 20.1 },
  // dali, pelo cordão de luzes, até o salão
  { u: 10.3, de: [-6.4, 2.5, 60.5], para: [10, 2.6, 66], hora: 21 },
  { u: 10.95, de: [0.5, 2, 30], para: [0, 2.3, 6], hora: 21.7, em: NO_SALAO, alto: { de: [0.4, 2, 32] } },
  { u: 11.5, de: [0, 1.7, 18.4], para: [0, 1.9, 2], hora: 22, em: NO_SALAO },
  { u: 12.1, de: [-0.3, 1.75, 12.6], para: [0, 1.7, 1], hora: 22, em: NO_SALAO, alto: { de: [-0.3, 1.8, 14], para: [0, 1.9, 1] } },
  { u: 12.8, de: [0.9, 2.15, 9.8], para: [-0.2, 1, 1.6], hora: 22, em: NO_SALAO, alto: { de: [0.9, 2.3, 11.4], para: [-0.1, 1.2, 1.6] } },
  { u: 13.4, de: [5.7, 2.15, 8.9], para: [2.2, 0.95, 1.2], hora: 22, em: NO_SALAO },
  { u: 13.8, de: [M.x - 0.1, SALAO.y + 1.55, M.z + 2.1], para: [M.x + 0.3, SALAO.y + 1, M.z - 5], hora: 22 },
  { u: VIAGEM, de: [M.x, 0, 0], para: [M.x, 0, 0], hora: 22 },
];
const noTerreno = (q: Quadro, [x, y, z]: Ponto): Ponto => {
  const [a, b] = ida(q, x, z);
  return [a, q === NO_SALAO ? y + SALAO.y : y, b];
};
export const PARADAS = ROTEIRO.map(({ em, ...k }): Parada => {
  if (!em) return k;
  const { de, para } = k.alto ?? {};
  return { ...k, de: noTerreno(em, k.de), para: noTerreno(em, k.para), alto: { de: de && noTerreno(em, de), para: para && noTerreno(em, para) } };
});

/** curva suave que passa por todas as paradas, sem parar em nenhuma */
export function curva(u: number, v: (k: Parada) => number) {
  const P = PARADAS;
  let i = 0;
  while (i < P.length - 2 && u > P[i + 1].u) i++;
  const inc = (k: number) => {
    if (k <= 0) return 0;
    if (k >= P.length - 1) return 0;
    const a = (v(P[k]) - v(P[k - 1])) / (P[k].u - P[k - 1].u);
    const b = (v(P[k + 1]) - v(P[k])) / (P[k + 1].u - P[k].u);
    // média harmônica quando a direção se mantém: não passa do ponto
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = P[i + 1].u - P[i].u;
  const t = Math.min(Math.max((u - P[i].u) / h, 0), 1);
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * v(P[i]) + (t3 - 2 * t2 + t) * h * inc(i) + (-2 * t3 + 3 * t2) * v(P[i + 1]) + (t3 - t2) * h * inc(i + 1);
}
