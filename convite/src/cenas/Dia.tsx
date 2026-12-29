import { wedding } from '../config/wedding';
import { momentoAtual } from '../lib/tempo';

/** o que se procura com pressa: a que horas, onde, como ir */
export default function Dia() {
  const p = wedding.programacao;
  const l = wedding.local;
  const agora = momentoAtual();
  return (
    <section className="dia" id="dia" aria-label={p.titulo}>
      <div className="dia-horas">
        <h2 className="titulo" data-sobe>
          {p.titulo}
        </h2>
        <ol data-sobe>
          {p.momentos.map((x, i) => (
            <li key={x.titulo} data-agora={i === agora || undefined}>
              <time>{x.hora}</time>
              <span>{x.titulo}</span>
              {i === agora && <b>agora</b>}
            </li>
          ))}
        </ol>
        {p.provisorio && <p className="nota">{p.aviso}</p>}
      </div>
      <div className="dia-onde" data-sobe>
        <h3>{l.lugar.nome}</h3>
        <p className="texto">
          {l.lugar.endereco}
          <br />
          {l.lugar.cidade}
        </p>
        <div className="acoes">
          <a className="botao" href={l.lugar.mapa} target="_blank" rel="noopener">
            {l.comoChegar}
          </a>
          {l.lugar.waze && (
            <a className="elo" href={l.lugar.waze} target="_blank" rel="noopener">
              Abrir no Waze
            </a>
          )}
        </div>
        {l.traje && (
          <>
            <h3>Traje</h3>
            <p className="texto">{l.traje}</p>
          </>
        )}
        {l.presentes && (
          <>
            <h3>Lista de presentes</h3>
            <p className="texto">
              {l.presentes.texto}{' '}
              <a className="elo" href={l.presentes.link} target="_blank" rel="noopener">
                Ver a lista
              </a>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
