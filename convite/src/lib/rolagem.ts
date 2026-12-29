import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { MAO, REDUZIDO } from './env';

gsap.registerPlugin(ScrollTrigger, useGSAP);
// a barra do navegador do celular aparece e some: isso não é motivo para recalcular tudo
ScrollTrigger.config({ ignoreMobileResize: true });

let lenis: Lenis | null = null;

/**
 * Perguntar a posição da rolagem no meio do quadro obriga o navegador a refazer os estilos ali mesmo, e o
 * GSAP pergunta várias vezes. No celular ele recebe a que veio no aviso de rolagem, quando ela sai de graça.
 */
if (MAO && !REDUZIDO) {
  let y = window.scrollY;
  window.addEventListener('scroll', () => (y = window.scrollY), { capture: true, passive: true });
  ScrollTrigger.scrollerProxy(document.documentElement, {
    scrollTop(v) {
      if (v !== undefined) {
        window.scrollTo(0, v);
        y = window.scrollY;
      }
      return y;
    },
    getBoundingClientRect: () => ({ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight }) as DOMRect,
  });
}

/** o que há para pintar neste quadro */
const fila = new Set<() => void>();
/**
 * Pinta no fim do quadro, uma vez só, com o último valor. O ScrollTrigger avisa de dentro
 * do evento de rolagem: pintar ali obriga o navegador a refazer o layout no meio do quadro.
 */
export function noQuadro(pintar: (v: number) => void) {
  let v = 0;
  const f = () => pintar(v);
  return (novo: number) => {
    v = novo;
    fila.add(f);
  };
}

export function ligarRolagem() {
  lenis = new Lenis({ lerp: REDUZIDO ? 1 : 0.11 });
  // a rolagem avisa várias vezes por quadro; as cenas se movem uma vez só, no quadro
  let andou = false;
  const tique = (t: number) => {
    lenis?.raf(t * 1000);
    if (andou) ScrollTrigger.update();
    andou = false;
    for (const f of fila) f();
    fila.clear();
  };
  lenis.on('scroll', () => (andou = true));
  gsap.ticker.add(tique);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tique);
    lenis?.destroy();
    lenis = null;
  };
}
export const travar = (sim: boolean) => {
  if (sim) lenis?.stop();
  else lenis?.start();
};
/** perto, desliza; longe, um véu cobre a tela e a página já reaparece no lugar */
export const irPara = (alvo: string | number, imediato = REDUZIDO) => {
  const el = typeof alvo === 'string' ? document.querySelector(alvo) : null;
  const longe = Math.abs((el ? el.getBoundingClientRect().top + window.scrollY : +alvo || 0) - window.scrollY) > window.innerHeight * 4;
  if (imediato || !longe) return void lenis?.scrollTo(alvo, { immediate: imediato, duration: 1.6, force: true, lock: false });
  const veu = document.createElement('div');
  veu.className = 'veu-salto';
  document.body.append(veu);
  gsap
    .timeline({ onComplete: () => veu.remove() })
    .to(veu, { opacity: 1, duration: 0.38, ease: 'power2.inOut' })
    .add(() => void lenis?.scrollTo(alvo, { immediate: true, force: true }))
    .to(veu, { opacity: 0, duration: 0.7, ease: 'power2.inOut' }, '+=0.18');
};

/**
 * Escreve no estilo só o que mudou. Escrever o mesmo valor também custa, e as cenas
 * escrevem dezenas deles por quadro.
 */
export function pincel() {
  const antes = new Map<HTMLElement | SVGElement, Record<string, string>>();
  return (el: HTMLElement | SVGElement, estilo: Record<string, string>) => {
    let a = antes.get(el);
    if (!a) antes.set(el, (a = {}));
    for (const k in estilo) if (a[k] !== estilo[k]) el.style.setProperty(k, (a[k] = estilo[k]));
  };
}

export { gsap, ScrollTrigger, useGSAP };
