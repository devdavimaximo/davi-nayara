import { FINO, REDUZIDO, limitar } from './env';

/**
 * O olhar de quem visita: no computador, o mouse; no Android, a inclinação do
 * aparelho (o iPhone pede permissão numa janela, então lá fica só a rolagem).
 * Vira --mx e --my, de -1 a 1, em quem tem `data-olhar` e está na tela. Na raiz
 * seria mais simples, mas o navegador refaria o estilo da página inteira a cada quadro.
 */
export const olhar = { x: 0, y: 0 };
export function ligarOlhar(aoMudar?: () => void) {
  if (REDUZIDO) return () => undefined;
  const alvo = { x: 0, y: 0 };
  let id = 0;
  const passo = () => {
    olhar.x += (alvo.x - olhar.x) * 0.07;
    olhar.y += (alvo.y - olhar.y) * 0.07;
    // tudo se lê antes de se escrever
    const perto = [...document.querySelectorAll<HTMLElement>('[data-olhar]')].filter((el) => {
      const c = el.getBoundingClientRect();
      return c.bottom > 0 && c.top < innerHeight;
    });
    for (const el of perto) {
      el.style.setProperty('--mx', olhar.x.toFixed(4));
      el.style.setProperty('--my', olhar.y.toFixed(4));
    }
    aoMudar?.();
    id = Math.abs(alvo.x - olhar.x) + Math.abs(alvo.y - olhar.y) > 0.002 ? requestAnimationFrame(passo) : 0;
  };
  const ir = (x: number, y: number) => {
    alvo.x = limitar(x, -1, 1);
    alvo.y = limitar(y, -1, 1);
    id ||= requestAnimationFrame(passo);
  };
  const mouse = (e: PointerEvent) => e.pointerType === 'mouse' && ir((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  let base: number | null = null;
  const giro = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null) return;
    base ??= e.beta;
    // a posição de repouso vai atrás de como a pessoa segura o aparelho
    base += (e.beta - base) * 0.01;
    ir(e.gamma / 24, (e.beta - base) / 20);
  };
  const D = window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & { requestPermission?: unknown }) | undefined;
  const temGiro = !FINO && D && !D.requestPermission;
  if (FINO) window.addEventListener('pointermove', mouse, { passive: true });
  if (temGiro) window.addEventListener('deviceorientation', giro);
  return () => {
    cancelAnimationFrame(id);
    window.removeEventListener('pointermove', mouse);
    window.removeEventListener('deviceorientation', giro);
  };
}
