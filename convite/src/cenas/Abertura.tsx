import { useEffect, useRef } from 'react';
import selo from '../assets/selo.webp';
import { arquivo } from '../ui/Foto';
import { destinatario, wedding } from '../config/wedding';
import { FINO, LARGA, REDUZIDO } from '../lib/env';
import { gsap, useGSAP } from '../lib/rolagem';

type Props = { fechando: boolean; aoTocar: () => void; aoAbrir: () => void; aoFechar: () => void };

const ABERTA = 106;

/**
 * Duas folhas translúcidas sobre o convite, presas pelo selo. O que se vê através
 * delas é uma cópia desfocada do convite, que fica parada: quem gira é a folha. A
 * cada quadro calculamos onde a folha está na tela e mostramos só esse pedaço
 * da cópia, como acontece com papel vegetal de verdade.
 */
export default function Abertura({ fechando, aoTocar, aoAbrir, aoFechar }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const giro = useRef({ e: fechando ? ABERTA : 0, d: fechando ? ABERTA : 0 });
  const tocou = useRef(false);
  const pintar = useRef(() => {});

  const { contextSafe } = useGSAP(
    () => {
      const r = raiz.current!;
      const [fe, fd] = r.querySelectorAll<HTMLElement>('.folha');
      const [ce, cd] = r.querySelectorAll<HTMLElement>('.veu');
      pintar.current = () => {
        const W = r.clientWidth;
        const H = r.clientHeight;
        const P = Math.max(W, H) * 1.5;
        r.style.setProperty('--perspectiva', `${P}px`);
        const borda = (g: number) => {
          const a = (g * Math.PI) / 180;
          const u = W / 2;
          const k = P / (P - u * Math.sin(a));
          return { x: u + (u * Math.cos(a) - u) * k, y0: H / 2 - (H / 2) * k, y1: H / 2 + (H / 2) * k };
        };
        const e = borda(giro.current.e);
        const d = borda(giro.current.d);
        ce.style.clipPath = `polygon(0 0, ${e.x + 0.5}px ${e.y0}px, ${e.x + 0.5}px ${e.y1}px, 0 100%)`;
        cd.style.clipPath = `polygon(100% 0, ${W - d.x}px ${d.y0}px, ${W - d.x}px ${d.y1}px, 100% 100%)`;
        fe.style.transform = `rotateY(${-giro.current.e}deg)`;
        fd.style.transform = `rotateY(${giro.current.d}deg)`;
        ce.style.visibility = fe.style.visibility = e.x < -80 ? 'hidden' : '';
        cd.style.visibility = fd.style.visibility = d.x < -80 ? 'hidden' : '';
      };
      pintar.current();
      const medir = () => pintar.current();
      window.addEventListener('resize', medir);
      if (fechando) {
        if (REDUZIDO) {
          giro.current.e = giro.current.d = 0;
          pintar.current();
          gsap.from(r, { autoAlpha: 0, duration: 0.6, onComplete: aoFechar });
        } else {
          gsap
            .timeline({ onUpdate: medir, onComplete: aoFechar })
            .to(giro.current, { d: 0, duration: 1.7, ease: 'power2.inOut' })
            .to(giro.current, { e: 0, duration: 1.7, ease: 'power2.inOut' }, 0.14);
        }
      }
      return () => window.removeEventListener('resize', medir);
    },
    { scope: raiz },
  );

  const espiar = contextSafe((g: number) => {
    if (tocou.current || fechando || !FINO || REDUZIDO) return;
    gsap.to(giro.current, { d: g, duration: 0.9, ease: 'power2.out', overwrite: true, onUpdate: () => pintar.current() });
  });

  const abrir = contextSafe(() => {
    if (tocou.current || fechando) return;
    tocou.current = true;
    aoTocar();
    if (REDUZIDO) {
      gsap.to(raiz.current, { autoAlpha: 0, duration: 0.8, onComplete: aoAbrir });
      return;
    }
    gsap.killTweensOf(giro.current);
    gsap
      .timeline({ onUpdate: () => pintar.current(), onComplete: aoAbrir })
      .to('.selo', { scale: 0.95, duration: 0.16, ease: 'power2.out' })
      .to('.selo', { scale: 1.04, duration: 0.5, ease: 'power2.out' })
      .to('.abertura-dica', { autoAlpha: 0, duration: 0.3 }, 0)
      .to(giro.current, { d: ABERTA, duration: 2.1, ease: 'power2.inOut' }, 0.14)
      .to(giro.current, { e: ABERTA, duration: 2.1, ease: 'power2.inOut' }, 0.28);
  });

  // quem tocou no selo antes de o convite terminar de chegar não precisa tocar de novo
  useEffect(() => {
    const h = document.documentElement;
    if (h.dataset.toque === undefined) return;
    delete h.dataset.toque;
    abrir();
  });

  const veu = (
    <picture className="veu" aria-hidden="true">
      <source media={LARGA} srcSet={arquivo('convite-larga', 'veu', 'webp')} />
      <img src={arquivo('convite', 'veu', 'webp')} alt="" />
    </picture>
  );
  const nome = destinatario();
  const escrito = (
    <div className="folha-escrito">
      <p className="folha-para">{wedding.abertura.para}</p>
      <p className="folha-nome" data-longo={nome.length > 16 || undefined}>
        {nome}
      </p>
    </div>
  );

  return (
    <div className="abertura" ref={raiz}>
      {veu}
      {veu}
      <div className="folhas" aria-hidden="true">
        <div className="folha folha--e">
          <div className="folha-corte">{escrito}</div>
          <img className="selo" src={selo} alt="" width={230} height={230} />
        </div>
        <div className="folha folha--d">
          <div className="folha-corte">{escrito}</div>
        </div>
      </div>
      <button
        type="button"
        className="abertura-toque"
        autoFocus
        onClick={abrir}
        onPointerEnter={() => espiar(7)}
        onPointerLeave={() => espiar(0)}
        aria-label={`${FINO ? wedding.abertura.clique : wedding.abertura.toque}. Convite de ${wedding.noivos.casal} para ${nome}.`}
      >
        <span className="abertura-dica">{FINO ? wedding.abertura.clique : wedding.abertura.toque}</span>
      </button>
    </div>
  );
}
