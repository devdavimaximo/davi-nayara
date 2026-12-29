import { CatmullRomCurve3, type Object3D, Vector3 } from 'three';
import { nuvem, ruido, suave } from './semente';

/**
 * A planta do Sítio da Benção, tirada da vista de satélite e das fotos.
 * Metros. O centro do pavilhão é a origem; a ponte corre na direção Z, um pouco
 * à esquerda dele.
 */
export const AGUA = 0.1;
export const ILHA = 12.4;
export const PISO = 1.12;
/** a ponte vai da margem (z maior) à ilha (z menor) */
export const PONTE = { de: 29.2, ate: 11.6, largura: 2.3, altura: 1.02, arco: 0.5 };
export const PORTA = 30.4;
export const ESCADA = { de: 34.4, ate: 31.8 };
export const ARCOS = { de: 36.2, passo: 2.3, n: 6 };
export const CAMINHO_FIM = 90;

/**
 * No sítio nada está em linha reta: quem vem pelos arcos vira à direita ao
 * chegar à ponte, e a ponte entra no pavilhão na diagonal. Cada trecho é
 * desenhado reto, com x = 0 no meio dele, e depois assentado aqui: em volta do
 * ponto (0, p) do trecho, posto em (x, z) do terreno e girado de g.
 */
export type Quadro = { x: number; z: number; p: number; cos: number; sen: number; g: number };
const quadro = (x: number, z: number, p: number, graus: number): Quadro => {
  const g = (graus * Math.PI) / 180;
  return { x, z, p, g, cos: Math.cos(g), sen: Math.sin(g) };
};
/** a ponte, a porta e os degraus */
export const NA_PONTE = quadro(-3.9, 0, 0, 0);
/** os arcos e o caminho de tijolo: a curva fica ao pé dos degraus */
export const NO_CAMINHO = quadro(NA_PONTE.x, 35, 35, 13.7);
export const NO_PAVILHAO = quadro(0, 0, 0, -24);
/** o salão da festa: a porta fica em z = 18, virada para a estrada; y é a altura do piso */
export const NO_SALAO = quadro(35, 62, 0, -56.55);
export const SALAO = { larg: 15, fundo: 36, alto: 4.3, cume: 2.1, y: 0.18 };

/** do trecho para o terreno */
export const ida = (q: Quadro, x: number, z: number): [number, number] => [q.x + x * q.cos + (z - q.p) * q.sen, q.z - x * q.sen + (z - q.p) * q.cos];
/** do terreno para o trecho */
export const volta = (q: Quadro, x: number, z: number): [number, number] => [(x - q.x) * q.cos - (z - q.z) * q.sen, q.p + (x - q.x) * q.sen + (z - q.z) * q.cos];
/** onde a ponte encontra a beira do piso do pavilhão; x é medido do meio da ponte */
export const encosto = (x: number) => (8.5 + (x + NA_PONTE.x) * -NO_PAVILHAO.sen) / NO_PAVILHAO.cos;
export const assentar = <T extends Object3D>(o: T, q: Quadro) => {
  const [x, z] = ida(q, 0, 0);
  o.position.set(x, o.position.y, z);
  o.rotation.y = q.g;
  return o;
};

export const alturaPonte = (z: number) => {
  const t = (PONTE.de - z) / (PONTE.de - PONTE.ate);
  return PONTE.altura + PONTE.arco * 4 * t * (1 - t);
};

const contorno = new CatmullRomCurve3(
  [
    [21.8, -33.9], [40, -18], [45.6, 2.1], [36.8, 17], [18.7, 24], [6, 28.4], [-8.5, 29.2], [-20.5, 27.1], [-29, 6], [-31, -22], [-19.3, -28.5], [2.7, -31.5],
  ].map(([x, z]) => new Vector3(x, 0, z)),
  true,
  'catmullrom',
  0.5,
).getPoints(110);

function margemExata(x: number, z: number) {
  let d = 1e9;
  let dentro = false;
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
    const a = contorno[i];
    const b = contorno[j];
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const wx = x - a.x;
    const wz = z - a.z;
    const t = Math.min(Math.max((wx * ex + wz * ez) / (ex * ex + ez * ez || 1), 0), 1);
    const dx = wx - ex * t;
    const dz = wz - ez * t;
    d = Math.min(d, dx * dx + dz * dz);
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) dentro = !dentro;
  }
  return Math.sqrt(d) * (dentro ? -1 : 1);
}

// a distância exata é cara e é pedida dezenas de milhares de vezes: fica numa grade de 1 m
const LADO = 190;
const grade = new Float32Array(LADO * LADO);
for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) grade[j * LADO + i] = margemExata(i - LADO / 2, j - LADO / 2);
/** distância até a margem do lago: negativa dentro da água */
export function margem(x: number, z: number) {
  const a = Math.min(Math.max(x + LADO / 2, 0), LADO - 1.001);
  const b = Math.min(Math.max(z + LADO / 2, 0), LADO - 1.001);
  const i = Math.floor(a);
  const j = Math.floor(b);
  const u = a - i;
  const v = b - j;
  const k = j * LADO + i;
  return (grade[k] * (1 - u) + grade[k + 1] * u) * (1 - v) + (grade[k + LADO] * (1 - u) + grade[k + LADO + 1] * u) * v;
}
export const contornoDoLago = contorno;

/** a que distância do salão, em metros; 0 = dentro dele */
const doSalao = (x: number, z: number) => {
  const [a, b] = volta(NO_SALAO, x, z);
  return Math.hypot(Math.max(Math.abs(a) - SALAO.larg / 2, 0), Math.max(Math.abs(b) - SALAO.fundo / 2 - 1.6, 0));
};
/** onde as coisas se apoiam: o piso do salão ou o gramado */
export const apoio = (x: number, z: number) => (doSalao(x, z) === 0 ? SALAO.y + 0.012 : chao(x, z));

/** altura do terreno */
export function chao(x: number, z: number) {
  const r = Math.hypot(x, z);
  const n = nuvem(x * 0.09, z * 0.09, 3) - 0.5;
  // a ilha
  if (r < 17) {
    const b = r + (ruido(x * 0.5 + 9, z * 0.5) - 0.5) * 0.7;
    return b < ILHA ? AGUA + (1.02 - AGUA) * suave(ILHA, ILHA - 1.5, b) : AGUA - 1.4 * suave(ILHA, ILHA + 3.4, b);
  }
  const m = r < 90 ? margem(x, z) + (ruido(x * 0.35, z * 0.35 + 5) - 0.5) * 0.7 : 40;
  if (m < 0) return AGUA - 1.4 * suave(0, -3.6, m);
  // o talude em volta do lago, o gramado e, longe, as colinas
  const talude = 0.94 * suave(0, 1.6, m) * (1 - suave(2.7, 5.2, m));
  const gramado = n * 0.34 * suave(3, 12, m);
  const oeste = suave(44, 190, -z * 0.92 - x * 0.18) * 23 + suave(120, 260, -z) * 13;
  const lados = suave(70, 230, Math.abs(x + 5)) * 17 + suave(95, 240, z) * 13;
  const longe = suave(50, 130, r);
  const altura = AGUA * (1 - suave(0, 1.6, m)) + talude + gramado + (oeste + lados) * (0.72 + 0.56 * nuvem(x * 0.012 + 3, z * 0.012, 4)) + longe * n * 2.6;
  // em volta do salão, o terreno é aplainado
  const s = x > 5 && z > 30 ? doSalao(x, z) : 99;
  if (s < 5) return altura + (SALAO.y - 0.1 - altura) * suave(5, 0.6, s);
  // junto da escada e do patamar, o chão fica logo abaixo deles
  if (Math.abs(x - NA_PONTE.x) < 1.75 && z > 29.4 && z < 35) return Math.min(altura, Math.max(0.78 - Math.max(z - 31.5, 0) * 0.33, -0.12));
  return altura;
}
