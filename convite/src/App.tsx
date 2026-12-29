import { useEffect, useLayoutEffect, useState } from 'react';
import Abertura from './cenas/Abertura';
import Convite from './cenas/Convite';
import Sim from './cenas/Sim';
import Sitio from './cenas/Sitio';
import Jantar from './cenas/Jantar';
import Presenca from './cenas/Presenca';
import Dia from './cenas/Dia';
import Fim from './cenas/Fim';
import Cabecalho from './ui/Cabecalho';
import { folga } from './lib/env';
import { ligarOlhar } from './lib/olhar';
import { ScrollTrigger, irPara, ligarRolagem, travar } from './lib/rolagem';

type Estado = 'selado' | 'abrindo' | 'aberto' | 'fechando';

const CENAS = [Convite, Sim, Sitio, Jantar, Presenca, Dia];

export default function App() {
  const [estado, setEstado] = useState<Estado>('selado');
  /** quantas cenas já estão montadas: elas entram uma a uma, enquanto a pessoa olha o selo */
  const [cenas, setCenas] = useState(0);
  useEffect(() => {
    if (cenas >= CENAS.length) return void document.fonts.ready.then(() => ScrollTrigger.refresh());
    // tocou no selo antes da hora: monta já
    if (estado !== 'selado') return setCenas(CENAS.length);
    return folga(() => setCenas((n) => n + 1));
  }, [cenas, estado]);

  useEffect(() => ligarRolagem(), []);
  useEffect(() => ligarOlhar(), []);
  useLayoutEffect(() => {
    document.documentElement.dataset.estado = estado;
  }, [estado]);
  useEffect(() => travar(estado !== 'aberto'), [estado]);

  // textos sobem quando chegam à tela
  useEffect(() => {
    if (estado !== 'aberto' || cenas < CENAS.length) return;
    const olho = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-visto');
          olho.unobserve(e.target);
        }),
      { rootMargin: '0px 0px -14% 0px' },
    );
    document.querySelectorAll('[data-sobe]:not(.is-visto)').forEach((el) => olho.observe(el));
    return () => olho.disconnect();
  }, [estado, cenas]);

  // as cenas escondem fotos atrás de recortes, e o navegador só as baixaria tarde demais: buscamos antes
  useEffect(() => {
    if (estado !== 'aberto' || cenas < CENAS.length) return;
    const olho = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.querySelectorAll('img').forEach((im) => (im.loading = 'eager'));
          olho.unobserve(e.target);
        }),
      { rootMargin: '150% 0px' },
    );
    document.querySelectorAll('.fim').forEach((el) => olho.observe(el));
    return () => olho.disconnect();
  }, [estado, cenas]);

  return (
    <>
      <main inert={estado === 'selado' || estado === 'fechando'}>
        {CENAS.slice(0, cenas).map((Cena, i) => (
          <Cena key={i} />
        ))}
        {cenas >= CENAS.length && <Fim aoFechar={() => setEstado('fechando')} />}
      </main>
      {estado === 'aberto' && <Cabecalho />}
      {estado !== 'aberto' && (
        <Abertura
          fechando={estado === 'fechando'}
          key={estado === 'fechando' ? 'fecha' : 'abre'}
          aoTocar={() => setEstado('abrindo')}
          aoAbrir={() => setEstado('aberto')}
          aoFechar={() => {
            irPara(0, true);
            setEstado('selado');
          }}
        />
      )}
    </>
  );
}
