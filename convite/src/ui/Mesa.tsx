import type { CSSProperties } from 'react';
import mesaG from '../assets/jantar/mesa-1200.webp';
import mesaP from '../assets/jantar/mesa-800.webp';
import posto from '../assets/jantar/posto-420.webp';

/** as medidas da mesa que foi desenhada, em unidades de 10 cm (cozinha/mesa.ts) */
const LADO = 19.4;
const LADO_POSTO = 4.4;
/** distância do centro da mesa ao centro do prato; com mais de seis, eles se afastam das flores */
const DO_CENTRO = [5.55, 6.15];

type Props = {
  convidados: { nome: string; crianca: boolean }[];
  /** mostra a cadeira vazia que acrescenta alguém */
  aoAdicionar?: () => void;
};

/** a mesa vista de cima: cada convidado ganha um lugar posto, com o nome no prato */
export default function Mesa({ convidados, aoAdicionar }: Props) {
  const vagas = convidados.length + (aoAdicionar ? 1 : 0);
  // com pouca gente os pratos são maiores; com muita, encolhem para os talheres não se tocarem
  const r = DO_CENTRO[vagas > 6 ? 1 : 0];
  const t = vagas > 2 ? Math.tan(Math.PI / vagas) : 2;
  const s = Math.min(1.5, (r * t) / (1.88 + 1.05 * t));
  const lugar = (i: number) => ({ '--a': `${((i * 360) / vagas).toFixed(2)}deg` }) as CSSProperties;
  return (
    <div className="mesa" style={{ '--posto': `${((LADO_POSTO / LADO) * s * 100).toFixed(2)}%`, '--raio': `${((r / (LADO_POSTO * s)) * 100).toFixed(1)}%`, '--s': s.toFixed(3) } as CSSProperties}>
      <img className="mesa-toalha" src={mesaP} srcSet={`${mesaP} 800w, ${mesaG} 1200w`} sizes="(min-aspect-ratio: 1/1) 46vw, 120vw" alt="" loading="lazy" decoding="async" draggable={false} />
      {convidados.map(({ nome, crianca }, i) => {
        const primeiro = nome.trim().split(/\s+/)[0] ?? '';
        return (
          <div className="posto" data-crianca={crianca || undefined} key={i} style={lugar(i)} aria-hidden="true">
            <img src={posto} alt="" draggable={false} />
            <span style={{ '--letras': Math.max(primeiro.length, 6) } as CSSProperties}>{primeiro}</span>
          </div>
        );
      })}
      {aoAdicionar && (
        <button type="button" className="posto posto--vago" key="vago" style={lugar(convidados.length)} onClick={aoAdicionar} aria-label="Adicionar um convidado">
          <span aria-hidden="true">+</span>
        </button>
      )}
    </div>
  );
}
