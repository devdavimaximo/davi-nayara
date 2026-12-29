import { useRef, useState } from 'react';
import Foto, { dados } from '../ui/Foto';
import { convidado, wedding } from '../config/wedding';
import { REDUZIDO } from '../lib/env';
import { gsap, useGSAP } from '../lib/rolagem';

export default function Fim({ aoFechar }: { aoFechar: () => void }) {
  const f = wedding.encerramento;
  const [salvando, setSalvando] = useState(false);
  const raiz = useRef<HTMLElement>(null);
  // a câmera recua enquanto os dois caminham
  useGSAP(
    () => {
      if (REDUZIDO) return;
      gsap.fromTo('.foto img', { scale: 1.22 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: raiz.current, start: 'top bottom', end: 'bottom bottom', scrub: true } });
    },
    { scope: raiz },
  );
  const guardar = async () => {
    setSalvando(true);
    const { guardarConvite } = await import('../lib/lembranca');
    await guardarConvite(convidado()).catch(() => undefined);
    setSalvando(false);
  };
  return (
    <footer className="fim" ref={raiz} data-olhar data-escura={dados('fim').escura}>
      <Foto nome="fim" larga="fim-larga" />
      <blockquote className="verso" data-sobe>
        <p>{f.versiculo}</p>
        <cite>{f.referencia}</cite>
      </blockquote>
      <div className="fim-pe">
        <p className="fim-texto" data-sobe>
          {f.texto}
        </p>
        <p className="fim-nomes" data-sobe>
          <span>{f.assinatura}</span>
          {wedding.noivos.ele} <em>&amp;</em> {wedding.noivos.ela}
        </p>
        <div className="acoes">
          <button type="button" className="botao botao--claro" onClick={guardar} disabled={salvando}>
            {salvando ? 'Preparando' : f.guardar}
          </button>
          <button type="button" className="elo" onClick={aoFechar}>
            {f.fechar}
          </button>
        </div>
      </div>
    </footer>
  );
}
