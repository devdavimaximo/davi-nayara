import { wedding } from '../config/wedding';
import { baixarIcs, googleAgenda } from '../lib/agenda';

/** iPhone, iPad e Mac abrem o .ics direto na Agenda da Apple; os outros vão para o Google */
const APPLE = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);

export default function Agenda() {
  const r = wedding.quando.guardar;
  return (
    <div className="acoes">
      {APPLE ? (
        <button type="button" className="botao" onClick={baixarIcs}>
          {r}
        </button>
      ) : (
        <a className="botao" href={googleAgenda()} target="_blank" rel="noopener">
          {r}
        </a>
      )}
      {APPLE ? (
        <a className="elo" href={googleAgenda()} target="_blank" rel="noopener">
          Usar o Google Agenda
        </a>
      ) : (
        <button type="button" className="elo" onClick={baixarIcs}>
          Usar Apple ou Outlook
        </button>
      )}
    </div>
  );
}
