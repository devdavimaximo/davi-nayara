import { useSyncExternalStore } from 'react';

const mq = (q: string) => typeof window !== 'undefined' && window.matchMedia(q).matches;

export const FINO = mq('(pointer: fine)');
export const REDUZIDO = mq('(prefers-reduced-motion: reduce)');
/** abrindo em casa, no computador ou no celular do mesmo Wi-Fi: libera a prévia do que ainda não está pronto */
export const LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(location.hostname) || location.protocol === 'file:';

/** celular: a placa e o processador são outros, e as cenas se movem do jeito mais leve */
export const MAO = !FINO || (typeof window !== 'undefined' && window.innerWidth < 900);

export const limitar = (v: number, a = 0, b = 1) => Math.min(Math.max(v, a), b);
export const entre = (a: number, b: number, t: number) => a + (b - a) * t;
/** o trecho [a, b] de um progresso 0..1, normalizado e suavizado */
export const trecho = (v: number, a: number, b: number) => {
  const t = limitar((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** acompanha uma media query */
export function useMidia(q: string) {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(q);
      m.addEventListener('change', avisar);
      return () => m.removeEventListener('change', avisar);
    },
    () => window.matchMedia(q).matches,
  );
}
/** tela mais larga do que alta: outra foto, outro enquadramento */
export const LARGA = '(min-aspect-ratio: 1/1)';

/** guarda pequenas escolhas no aparelho; em aba anônima, simplesmente esquece */
export const memoria = {
  ler(k: string) {
    try {
      return localStorage.getItem(`dn:${k}`);
    } catch {
      return null;
    }
  },
  gravar(k: string, v: string) {
    try {
      localStorage.setItem(`dn:${k}`, v);
    } catch {
      /* sem armazenamento: segue a vida */
    }
  },
};

/** faz quando o navegador estiver desocupado; devolve o cancelamento */
export const folga = (f: () => void, limite = 1500) => {
  // o Safari não avisa quando está desocupado
  if (!window.requestIdleCallback) {
    const id = window.setTimeout(f, 60);
    return () => clearTimeout(id);
  }
  const id = window.requestIdleCallback(f, { timeout: limite });
  return () => cancelIdleCallback(id);
};

/** as cenas 3D se montam uma de cada vez: juntas, disputam o aparelho e a página engasga */
let fila: Promise<unknown> = new Promise((ok) => setTimeout(ok, 1200));
export const naVez = (montar: () => Promise<void>) => {
  const p = fila.then(montar);
  // se uma demorar demais, a outra não espera por ela
  fila = Promise.race([p.catch(() => undefined), new Promise((ok) => setTimeout(ok, 8000))]);
  return p;
};
