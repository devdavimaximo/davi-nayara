import { horaDecimal, wedding } from '../config/wedding';

/**
 * O convite vive: antes conta os dias, no dia vira o guia da festa e
 * depois vira lembrança. `?ensaio=2027-10-29T17:30` faz de conta que é outra
 * data (hora de Brasília), para ver cada fase antes de ela chegar.
 */
const ensaio = new URLSearchParams(window.location.search).get('ensaio');
const alvo = ensaio ? Date.parse(`${ensaio.length <= 10 ? `${ensaio}T12:00` : ensaio}:00-03:00`) : NaN;
const salto = Number.isNaN(alvo) ? 0 : alvo - Date.now();
export const agora = () => Date.now() + salto;

const DIA = 86400000;
const BRASILIA = 3 * 3600000;
const INICIO = Date.parse(wedding.inicio);
const FIM = Date.parse(wedding.fim);
/** número do dia no calendário de Brasília */
const diaDe = (t: number) => Math.floor((t - BRASILIA) / DIA);

/** quantos dias faltam: 0 = é hoje, negativo = já passou */
export const dias = () => diaDe(INICIO) - diaDe(agora());

/** o prazo vale até o fim do dia, em Brasília */
export const prazoVencido = () => agora() > Date.parse(`${wedding.presenca.prazo}T23:59:59-03:00`);
/** "5 de outubro" */
export const prazo = () => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long' }).format(new Date(`${wedding.presenca.prazo}T12:00:00-03:00`));

export type Fase = 'antes' | 'dia' | 'depois';
export function fase(): Fase {
  const t = agora();
  if (t > FIM) return 'depois';
  return dias() === 0 || t >= INICIO ? 'dia' : 'antes';
}

/** no dia, o índice do momento que está acontecendo; -1 fora dele */
export function momentoAtual() {
  if (fase() !== 'dia') return -1;
  const h = (agora() - BRASILIA - diaDe(INICIO) * DIA) / 3600000;
  let i = -1;
  wedding.programacao.momentos.forEach((m, k) => {
    if (h >= horaDecimal(m.hora)) i = k;
  });
  return i;
}
