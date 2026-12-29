import { useEffect, useRef, useState } from 'react';
import { emReais, valorCrianca, wedding } from '../config/wedding';
import { LARGA, REDUZIDO, entre, limitar, trecho, useMidia } from '../lib/env';
import { ScrollTrigger, irPara, noQuadro, pincel, useGSAP } from '../lib/rolagem';

const arquivos = import.meta.glob('../assets/jantar/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const foto = (n: string, l: number) => arquivos[`../assets/jantar/${n}-${l}.webp`];
/** largura ÷ altura das imagens dos pratos */
const PROPORCAO = 1400 / 1064;

const j = wedding.jantar;
const N = j.pratos.length;
/** em telas: quanto cada prato fica, quando a mesa se junta e quanto o valor fica */
const PASSO = 0.95;
const JUNTA = [(N - 1) * PASSO + 0.5, (N - 1) * PASSO + 1.25];
const TELAS = JUNTA[1] + 0.55;

function Prato({ nome, perto }: { nome: string; perto: boolean }) {
  return <img src={perto ? foto(nome, 640) : undefined} srcSet={perto ? `${foto(nome, 640)} 640w, ${foto(nome, 1200)} 1200w` : undefined} sizes="(min-aspect-ratio: 1/1) 54vw, 110vw" alt="" decoding="async" draggable={false} />;
}

function Valor() {
  return (
    <>
      <p className="jantar-preco">
        {emReais(j.valor)} <span>{j.porPessoa}</span>
      </p>
      {j.crianca < 1 && (
        <p className="jantar-crianca">
          {j.criancaTexto}
          {j.crianca > 0 && `: ${emReais(valorCrianca())}`}
        </p>
      )}
      <ul className="jantar-inclusos" aria-label="O que está incluso">
        {j.inclusos.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <p className="texto">{j.explica}</p>
      <p className="jantar-festa">{j.naFesta}</p>
      <a
        className="botao"
        href="#presenca"
        onClick={(e) => {
          e.preventDefault();
          irPara('#presenca');
        }}
      >
        {j.reservar}
      </a>
    </>
  );
}

/**
 * Os pratos chegam numa grande roda, como numa mesa que gira: um de cada vez, bem de perto. No fim a
 * roda se afasta, os quatro cabem na tela e no meio deles está o valor.
 */
export default function Jantar() {
  const raiz = useRef<HTMLElement>(null);
  const larga = useMidia(LARGA);
  const [perto, setPerto] = useState(false);
  const [ativa, setAtiva] = useState(0);

  // são imagens grandes: só descem quando a pessoa está chegando
  useEffect(() => {
    const olho = new IntersectionObserver(([e]) => e.isIntersecting && setPerto(true), { rootMargin: '300% 0px' });
    olho.observe(raiz.current!);
    return () => olho.disconnect();
  }, []);

  useGSAP(
    () => {
      if (REDUZIDO) return;
      const r = raiz.current!;
      const palco = r.querySelector<HTMLElement>('.jantar-palco')!;
      const pratos = [...r.querySelectorAll<HTMLElement>('.roda > img')];
      const pinta = pincel();
      let [W, H, P] = [0, 0, 0];
      let atual = 0;
      const medir = () => {
        W = palco.clientWidth;
        // no celular, sem contar o que a barra do navegador cobre
        H = Math.min(palco.clientHeight, larga ? Infinity : window.innerHeight);
        P = larga ? Math.min(W * 0.56, H * 1.16) : Math.min(W * 1.12, H * 0.57);
        pratos.forEach((el) => (el.style.width = `${P}px`));
      };
      const pintar = (v: number) => {
        const u = v * TELAS;
        const k = limitar(u / PASSO, 0, N - 1);
        const base = Math.min(Math.floor(k), N - 2);
        const junta = trecho(u, JUNTA[0], JUNTA[1]);
        // cada prato para um pouco antes de o próximo chegar
        const s = base + trecho(k - base, 0.24, 0.94) + junta * 0.5;
        const [px, py] = larga ? [W * 0.7, H * 0.53] : [W * 0.5, H * (H < 720 ? 0.315 : 0.35)];
        const raio = P * (larga ? 0.86 : 0.95);
        const cx = entre(px + raio, W * 0.5, junta);
        const cy = entre(py, H * (larga ? 0.52 : 0.525), junta);
        const rx = entre(raio, 0.36 * W * Math.SQRT2, junta);
        const ry = entre(raio * (larga ? 0.84 : 1), (larga ? 0.27 : 0.385) * H * Math.SQRT2, junta);
        const fim = larga ? Math.min(W * 0.33, H * 0.6) / P : Math.min(W * 0.62, H * 0.29) / P;
        pratos.forEach((el, i) => {
          const a = Math.PI - ((i - s) * Math.PI) / 2;
          const longe = Math.min(Math.abs(i - s), 1) * (1 - junta);
          const e = entre(1 - longe * 0.24, fim, junta);
          const x = cx + Math.cos(a) * rx - P / 2;
          const y = cy + Math.sin(a) * ry - P / PROPORCAO / 2;
          const fora = x > W || x + P < 0 || y > H * 1.15 || y + P / PROPORCAO < 0;
          pinta(el, { visibility: fora ? 'hidden' : 'visible', transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${((i - s) * (1 - junta) * 16).toFixed(2)}deg) scale(${e.toFixed(4)})` });
        });
        const qual = u > entre(JUNTA[0], JUNTA[1], 0.62) ? N : u > entre(JUNTA[0], JUNTA[1], 0.1) ? -1 : Math.abs(s - Math.round(s)) < 0.34 ? Math.round(s) : -1;
        if (qual !== atual) setAtiva((atual = qual));
      };
      medir();
      pintar(0);
      const pintarNoQuadro = noQuadro(pintar);
      ScrollTrigger.create({
        trigger: r,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onRefresh: (s) => {
          medir();
          pintar(s.progress);
        },
        onUpdate: (s) => pintarNoQuadro(s.progress),
      });
    },
    { scope: raiz, dependencies: [larga], revertOnUpdate: true },
  );

  return (
    <section className="jantar" id="jantar" ref={raiz} style={REDUZIDO ? undefined : { height: `calc(${(TELAS + 1).toFixed(2)} * 100lvh)` }} aria-label={j.titulo}>
      <div className="jantar-palco">
        {!REDUZIDO && (
          <div className="roda" aria-hidden="true">
            {j.pratos.map((x) => (
              <Prato key={x.foto} nome={x.foto} perto={perto} />
            ))}
          </div>
        )}
        <div className="jantar-titulo" data-some={ativa === N || ativa === -1 ? '' : undefined}>
          <h2>{j.titulo}</h2>
          {j.provisorio && <p className="nota">{j.aviso}</p>}
        </div>
        {j.pratos.map((x, i) => (
          <article className="etapa" key={x.foto} data-ativa={REDUZIDO || ativa === i || undefined}>
            {REDUZIDO && <Prato nome={x.foto} perto={perto} />}
            <div>
              <h3 className="titulo">{x.titulo}</h3>
              <p className="texto">{x.texto}</p>
              <ul>
                {x.itens.map((y) => (
                  <li key={y}>{y}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
        <div className="jantar-valor" data-ativa={REDUZIDO || ativa === N || undefined}>
          <Valor />
        </div>
      </div>
    </section>
  );
}
