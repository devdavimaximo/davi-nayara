import { useEffect, useRef, useState } from 'react';
import type { Aliancas } from '../aliancas/cena';
import { wedding } from '../config/wedding';
import { ABRE, TRILHO, alianca, vao, versoEm } from '../lib/alianca';
import { FINO, LARGA, REDUZIDO, naVez, trecho, useMidia } from '../lib/env';
import { olhar } from '../lib/olhar';
import { ScrollTrigger, noQuadro, pincel, useGSAP } from '../lib/rolagem';
import { fase } from '../lib/tempo';

const imagens = import.meta.glob('../assets/aliancas/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const imagem = (larga: boolean, qual: 'duas' | 'uma') => imagens[`../assets/aliancas/${larga ? 'largo' : 'alto'}-${qual}.webp`];

/**
 * Do versículo à data, num movimento só. O branco da página se revela água, e
 * dela saem as duas alianças, cada uma com o nome do outro e a data gravados
 * por dentro. Vistas de frente, uma fica dentro da outra; a câmera passa por
 * elas, e é por ali que o calendário se abre (Sitio.tsx).
 *
 * O 3D mora em src/aliancas; o que se diz, em `amor` e `sim` (wedding.ts).
 */
export default function Sim() {
  const raiz = useRef<HTMLElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const cena = useRef<Aliancas | null>(null);
  const onde = useRef(0);
  const naTela = useRef(false);
  /** manda o versículo para a água: ao montar, e quando a tela muda de tamanho */
  const refletir = useRef(() => {});
  const larga = useMidia(LARGA);
  const [quebrou, setQuebrou] = useState(REDUZIDO);
  const s = wedding.sim;

  useEffect(() => {
    if (REDUZIDO) return;
    let morto = false;
    const comecar = async () => {
      if (morto) return;
      const { montarAliancas } = await import('../aliancas/cena');
      if (morto) return;
      const { ele, ela } = wedding.noivos;
      const leve = !FINO || innerWidth < 900 || (navigator.hardwareConcurrency || 8) <= 4;
      const c = await montarAliancas(tela.current!, [ela, ele].map((n) => `${n} · ${wedding.dataCurta}`), leve, () => setQuebrou(true));
      if (morto) return c.largar();
      cena.current = c;
      c.ir(onde.current);
      c.ligar(naTela.current);
      refletir.current();
    };
    // antes do sítio: é a primeira cena em 3D que aparece
    void naVez(comecar).catch(() => setQuebrou(true));
    const visivel = () => cena.current?.ligar(naTela.current && !document.hidden);
    document.addEventListener('visibilitychange', visivel);
    return () => {
      morto = true;
      document.removeEventListener('visibilitychange', visivel);
      cena.current?.largar();
      cena.current = null;
    };
  }, []);

  useGSAP(
    () => {
      if (REDUZIDO) return;
      const r = raiz.current!;
      const [palco, verso, agua, um, dois] = ['.sim-palco', '.sim-verso', '.sim-agua', '.sim-frase--um', '.sim-frase--dois'].map((q) => r.querySelector<HTMLElement>(q)!);
      const pinta = pincel();
      let H = 0;
      let total = 0;
      const medir = () => {
        H = palco.clientHeight;
        total = r.offsetHeight / H - 1;
        Object.assign(alianca, vao(palco.clientWidth, H));
        cena.current?.medir();
        refletir.current();
      };
      const frase = verso.querySelector('p')!;
      refletir.current = () => cena.current?.refletir(frase, verso.offsetLeft + frase.offsetLeft, verso.offsetTop + frase.offsetTop);
      const mostra = (el: HTMLElement, o: number, y = 0) => {
        pinta(el, { opacity: o.toFixed(3), visibility: o < 0.004 ? 'hidden' : 'visible', transform: `translate3d(0, ${y.toFixed(1)}px, 0)` });
      };
      const pintar = (v: number) => {
        onde.current = v;
        const { sobe, opacidade } = versoEm(v);
        mostra(verso, opacidade, -sobe * H);
        const [a, b] = [trecho(v, 1.3, 1.65), trecho(v, 2.02, 2.3)];
        mostra(um, a * (1 - b), (1 - a) * 26 - b * 26);
        const [c, d] = [trecho(v, 2.5, 2.85), trecho(v, 3.75, 4.1)];
        mostra(dois, c * (1 - d), (1 - c) * 26 - d * 26);
        cena.current?.ir(v);
        // só desenha enquanto aparece
        const sim = v > 0.05 && v < TRILHO + ABRE;
        pinta(agua, { visibility: sim ? 'visible' : 'hidden' });
        // sem 3D, a imagem das duas só chega depois que o versículo se despede
        if (agua.firstElementChild?.tagName === 'IMG') agua.style.opacity = trecho(v, 0.95, 1.4).toFixed(3);
        if (sim !== naTela.current) {
          naTela.current = sim;
          cena.current?.ligar(sim);
        }
      };
      medir();
      pintar(0);
      const pintarNoQuadro = noQuadro(pintar);
      ScrollTrigger.create({
        trigger: r,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onRefresh: (st) => {
          medir();
          pintar(st.progress * total);
        },
        onUpdate: (st) => pintarNoQuadro(st.progress * total),
      });
    },
    { scope: raiz, dependencies: [larga], revertOnUpdate: true },
  );

  useEffect(() => {
    if (!FINO || REDUZIDO) return;
    let id = 0;
    const passo = () => {
      id = requestAnimationFrame(passo);
      if (naTela.current) cena.current?.olhar(olhar.x, olhar.y);
    };
    passo();
    return () => cancelAnimationFrame(id);
  }, []);

  const f = fase();
  return (
    <section className="sim" ref={raiz} style={{ '--trilho': TRILHO, '--abre': ABRE } as React.CSSProperties} aria-label="Nós dois">
      <span className="ancora" id="sim" />
      <div className="sim-palco">
        <div className="sim-agua" aria-hidden="true">
          {quebrou ? <img src={imagem(larga, REDUZIDO ? 'duas' : 'uma')} alt="" loading="lazy" /> : <canvas ref={tela} />}
        </div>
        <blockquote className="sim-verso">
          <p>{wedding.amor.versiculo}</p>
          <cite>{wedding.amor.referencia}</cite>
        </blockquote>
        <p className="sim-frase sim-frase--um">{s.primeiro}</p>
        <p className="sim-frase sim-frase--dois">{f === 'dia' ? s.hoje : f === 'depois' ? s.depois : s.proximo}</p>
      </div>
    </section>
  );
}
