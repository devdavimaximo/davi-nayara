import { Color, Vector3 } from 'three';

const G = Math.PI / 180;
const LAT = -29.836 * G;
const DEC = -13.5 * G; // 29 de outubro
const MEIO_DIA = 12.125; // meio-dia solar em Gravataí nessa data, hora de Brasília

/** onde o sol está de verdade no sítio, em 29 de outubro, a essa hora */
export function sol(hora: number, v: Vector3) {
  const H = (hora - MEIO_DIA) * 15 * G;
  const leste = -Math.cos(DEC) * Math.sin(H);
  const norte = Math.sin(DEC) * Math.cos(LAT) - Math.cos(DEC) * Math.sin(LAT) * Math.cos(H);
  const alto = Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H);
  return v.set(0.551 * leste + 0.834 * norte, alto, 0.834 * leste - 0.551 * norte);
}

const c = (s: string) => new Color(s);
type Clima = {
  alto: Color; meio: Color; horizonte: Color; brilho: Color; sol: Color; solF: number;
  ceu: Color; terra: Color; ambF: number; nevoa: number; exposicao: number; nuvem: Color;
};
/** o céu por altura do sol, em graus, sempre perto dos azuis e areias da paleta */
const TABELA: [number, Clima][] = [
  [-22, { alto: c('#101a26'), meio: c('#22344a'), horizonte: c('#3a516c'), brilho: c('#41556d'), sol: c('#9db8dc'), solF: 0.34, ceu: c('#4d6b91'), terra: c('#1b222b'), ambF: 0.5, nevoa: 0.00150, exposicao: 1.18, nuvem: c('#33465d') }],
  [-9, { alto: c('#1b2c42'), meio: c('#41608a'), horizonte: c('#8f9fb8'), brilho: c('#c89f8c'), sol: c('#9db8dc'), solF: 0.22, ceu: c('#6d8fbb'), terra: c('#2a323c'), ambF: 0.8, nevoa: 0.00158, exposicao: 1.12, nuvem: c('#5f7596') }],
  [-3.5, { alto: c('#35547c'), meio: c('#7d9dc4'), horizonte: c('#dcb9a4'), brilho: c('#f1a873'), sol: c('#ffb27a'), solF: 0.02, ceu: c('#93b1d6'), terra: c('#544d4a'), ambF: 1.15, nevoa: 0.00158, exposicao: 1.08, nuvem: c('#b79ea6') }],
  [1.5, { alto: c('#5479a8'), meio: c('#a9bfd8'), horizonte: c('#f0cda4'), brilho: c('#ffb871'), sol: c('#ffac66'), solF: 1.7, ceu: c('#a9c1de'), terra: c('#7a6c5d'), ambF: 1.2, nevoa: 0.00158, exposicao: 1.02, nuvem: c('#efc3a4') }],
  [9, { alto: c('#5b87bb'), meio: c('#a7c7e7'), horizonte: c('#f1e0c4'), brilho: c('#ffcf8c'), sol: c('#ffc588'), solF: 4, ceu: c('#b4cde8'), terra: c('#8c8268'), ambF: 1, nevoa: 0.00136, exposicao: 0.98, nuvem: c('#fff0dc') }],
  [21, { alto: c('#5486c0'), meio: c('#9fc3e6'), horizonte: c('#eaeae6'), brilho: c('#ffe4b4'), sol: c('#ffe6c2'), solF: 4.5, ceu: c('#b9d3ee'), terra: c('#8d8a6a'), ambF: 0.98, nevoa: 0.00114, exposicao: 0.96, nuvem: c('#ffffff') }],
  [42, { alto: c('#4f84c2'), meio: c('#97bfe6'), horizonte: c('#dfeaf4'), brilho: c('#fff6e4'), sol: c('#fff1da'), solF: 4.7, ceu: c('#bfd8f0'), terra: c('#8b8d6c'), ambF: 0.98, nevoa: 0.00101, exposicao: 0.94, nuvem: c('#ffffff') }],
];

export const clima = {
  alto: c('#000'), meio: c('#000'), horizonte: c('#000'), brilho: c('#000'), sol: c('#000'), ceu: c('#000'), terra: c('#000'), nuvem: c('#000'),
  solF: 0, ambF: 0, nevoa: 0, exposicao: 1,
  /** 0 = lâmpadas apagadas, 1 = noite acesa */
  lampadas: 0,
  dirSol: new Vector3(),
  dirLuz: new Vector3(),
};
const CORES = ['alto', 'meio', 'horizonte', 'brilho', 'sol', 'ceu', 'terra', 'nuvem'] as const;
const NUMEROS = ['solF', 'ambF', 'nevoa', 'exposicao'] as const;

export function acertarClima(hora: number) {
  sol(hora, clima.dirSol);
  const g = Math.asin(clima.dirSol.y) / G;
  let i = 0;
  while (i < TABELA.length - 2 && g > TABELA[i + 1][0]) i++;
  const [ga, a] = TABELA[i];
  const [gb, b] = TABELA[i + 1];
  const t = Math.min(Math.max((g - ga) / (gb - ga), 0), 1);
  for (const k of CORES) clima[k].copy(a[k]).lerp(b[k], t);
  for (const k of NUMEROS) clima[k] = a[k] + (b[k] - a[k]) * t;
  clima.lampadas = Math.min(Math.max((7 - g) / 10, 0), 1);
  // depois que o sol se põe, uma luz fria e alta desenha as formas
  if (g > -3) clima.dirLuz.copy(clima.dirSol).setY(Math.max(clima.dirSol.y, 0.035)).normalize();
  else clima.dirLuz.set(0.5, 0.75, 0.32).normalize();
  return clima;
}
