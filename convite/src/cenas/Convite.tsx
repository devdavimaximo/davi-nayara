import { useRef } from 'react';
import Foto, { dados } from '../ui/Foto';
import { destinatario, wedding } from '../config/wedding';
import { LARGA, REDUZIDO, useMidia } from '../lib/env';
import { fase } from '../lib/tempo';
import { gsap, useGSAP } from '../lib/rolagem';

/** quantas telas de rolagem o convite fica parado enquanto o papel dele vira a página */
const VIRA = 0.9;

/**
 * O convite: um cartão de duas faces, a foto e o papel, que se desdobra quando
 * o selo abre. Os nomes atravessam a dobra e o & cai em cima dela. Cada face
 * tem a sua cópia dos nomes e mostra só o pedaço que lhe cabe: por isso eles
 * mudam de cor na dobra e se dobram junto com o cartão.
 *
 * Na rolagem, o papel cresce até cobrir a tela, e nele chega o versículo
 * (Sim.tsx).
 */
export default function Convite() {
  const raiz = useRef<HTMLElement>(null);
  const larga = useMidia(LARGA);
  const { ele, ela } = wedding.noivos;
  const c = wedding.convite;
  const nome = destinatario();
  const f = fase();

  useGSAP(
    () => {
      if (REDUZIDO) return;
      const r = raiz.current!;
      const palco = r.querySelector<HTMLElement>('.abre-palco')!;
      const papel = r.querySelector<HTMLElement>('.carta-papel')!;
      const carta = r.querySelector<HTMLElement>('.carta')!;
      // medidas de layout: não mudam com a inclinação nem com a dobra
      const recorte = () => {
        const x = carta.offsetLeft + papel.offsetLeft;
        const y = carta.offsetTop + papel.offsetTop;
        return `inset(${y}px ${palco.clientWidth - x - papel.offsetWidth}px ${palco.clientHeight - y - papel.offsetHeight}px ${x}px)`;
      };
      const tl = gsap
        .timeline({
          defaults: { ease: 'none' },
          scrollTrigger: { trigger: r, start: 'top top', end: () => `+=${palco.clientHeight * VIRA}`, scrub: 0.3, invalidateOnRefresh: true, onRefresh: () => preparar() },
        })
        .to(carta, { '--solta': 0, duration: 0.3 }, 0)
        .to('.carta-texto, .nomes', { y: () => -palco.clientHeight * 0.05, autoAlpha: 0, duration: 0.32, ease: 'power1.in' }, 0.05)
        .to('.carta-lente', { scale: 1.07, duration: 0.95 }, 0)
        // o papel vazio e a página têm a mesma cor e o mesmo lugar: a troca não se vê
        .fromTo('.carta-pagina', { clipPath: recorte, autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, 0.36)
        .to('.carta-pagina', { clipPath: 'inset(0px 0px 0px 0px)', duration: 0.52, ease: 'power2.inOut' }, 0.37)
        .set({}, {}, 1);
      // o GSAP só calcula cada passo na primeira vez que passa por ele: passa agora, e não no primeiro toque
      const preparar = () => {
        const p = tl.progress();
        tl.progress(1, true).progress(p, true);
      };
      preparar();
    },
    { scope: raiz, dependencies: [larga], revertOnUpdate: true },
  );

  const nomes = (
    <>
      <span className="nomes-ele">{ele}</span> <em>&amp;</em> <span className="nomes-ela">{ela}</span>
    </>
  );
  return (
    <section className="abre" id="convite" ref={raiz} style={{ '--vira': VIRA } as React.CSSProperties} aria-label="O convite">
      <div className="abre-palco">
        <div className="carta" data-olhar>
          <div className="carta-lado carta-foto" data-escura={dados(larga ? 'convite-larga' : 'convite').escura}>
            <div className="carta-lente">
              <Foto nome="convite" larga="convite-larga" urgente sizes={larga ? 'max(46vw, 100vh)' : 'max(100vw, 80vh)'} />
            </div>
            <div className="nomes" aria-hidden="true">
              {nomes}
            </div>
          </div>
          <div className="carta-lado carta-papel">
            <h1 className="nomes">{nomes}</h1>
            <div className="carta-texto">
              <p>{c.antes}</p>
              <p className="carta-convidado" data-longo={nome.length > 14 || undefined}>
                {nome}
              </p>
              <p>
                {c.depois}{' '}
                <span className="carta-data">
                  {c.data}
                  {!wedding.programacao.provisorio && `, ${c.hora}`}.
                </span>
              </p>
              {f !== 'antes' && <p className="carta-hoje">{f === 'dia' ? wedding.quando.hoje : wedding.quando.depois}</p>}
            </div>
          </div>
        </div>
        <div className="carta-pagina" />
      </div>
    </section>
  );
}
