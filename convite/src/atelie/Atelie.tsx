import { useEffect, useMemo, useState } from 'react';
import { wedding } from '../config/wedding';
import { LOCAL, memoria } from '../lib/env';

/**
 * A página dos noivos: cola-se a lista de nomes e cada convite ganha o seu
 * link. A lista fica só neste navegador.
 */
const PADRAO = '{nome}, temos um convite para você: {link}';

const lerLista = (): string[] => {
  try {
    const l = JSON.parse(memoria.ler('atelie') ?? '[]');
    if (!Array.isArray(l)) return [];
    return l.map((c) => (typeof c === 'string' ? c : c?.nome)).filter((n) => typeof n === 'string');
  } catch {
    return [];
  }
};
const lerRecado = () => {
  const r = memoria.ler('recado');
  // a mensagem padrão da versão antiga falava em som
  return !r || r.includes('com o som ligado') ? PADRAO : r;
};

export default function Atelie() {
  const [lista, setLista] = useState(lerLista);
  const [novos, setNovos] = useState('');
  const [site, setSite] = useState(() => memoria.ler('site') ?? (LOCAL ? '' : new URL('./', location.href).href));
  const [recado, setRecado] = useState(lerRecado);
  const [aviso, setAviso] = useState('');

  useEffect(() => memoria.gravar('atelie', JSON.stringify(lista)), [lista]);
  useEffect(() => memoria.gravar('site', site), [site]);
  useEffect(() => memoria.gravar('recado', recado), [recado]);
  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(''), 2600);
    return () => clearTimeout(id);
  }, [aviso]);

  const base = useMemo(() => {
    const s = site.trim();
    if (!s) return new URL('./', location.href).href;
    return (/^https?:\/\//.test(s) ? s : `https://${s}`).replace(/\/?$/, '/');
  }, [site]);
  const link = (n: string) => `${base}?para=${encodeURIComponent(n)}`;
  const mensagem = (n: string) => recado.replaceAll('{nome}', n).replaceAll('{link}', link(n));

  const adicionar = () => {
    const nomes = novos
      .split(/\n/)
      .map((n) => n.replace(/\s+/g, ' ').trim().slice(0, 60))
      .filter(Boolean);
    setLista([...lista, ...nomes]);
    setNovos('');
  };
  const copiar = async (texto: string, dito: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso(dito);
    } catch {
      setAviso('O navegador não deixou copiar. Selecione o texto e copie à mão.');
    }
  };
  const planilha = () => ['Convite\tLink', ...lista.map((n) => `${n}\t${link(n)}`)].join('\n');

  return (
    <div className="atelie">
      <header>
        <h1 className="titulo">Convites</h1>
        <p className="texto">Um nome por linha, do jeito que deve aparecer no convite. Cada nome ganha o seu link.</p>
      </header>

      <section className="atelie-entrada">
        <label className="campo">
          <span>Nomes</span>
          <textarea rows={5} value={novos} onChange={(e) => setNovos(e.target.value)} placeholder={'Vó Lúcia\nMarina e Pedro\nFamília Souza'} />
        </label>
        <button type="button" className="botao" onClick={adicionar} disabled={!novos.trim()}>
          Criar convites
        </button>
        <label className="campo">
          <span>Endereço do site</span>
          <input value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://" inputMode="url" />
          {LOCAL && !site.trim() && <small>Sem o endereço publicado, os links só abrem neste computador.</small>}
        </label>
        <label className="campo">
          <span>Mensagem do WhatsApp</span>
          <textarea rows={3} value={recado} onChange={(e) => setRecado(e.target.value)} />
          <small>
            {'{nome}'} e {'{link}'} são trocados em cada envio.
          </small>
        </label>
      </section>

      <section className="atelie-lista" aria-label="Lista de convites">
        {lista.length === 0 ? (
          <p className="texto">Os convites aparecem aqui.</p>
        ) : (
          <>
            <div className="atelie-topo">
              <h2>
                {lista.length} {lista.length === 1 ? 'convite' : 'convites'}
              </h2>
              <button type="button" className="elo" onClick={() => copiar(planilha(), 'Lista copiada. Cole numa planilha para guardar.')}>
                Copiar a lista
              </button>
              <button type="button" className="elo" onClick={() => window.print()}>
                Imprimir marcadores de mesa
              </button>
            </div>
            <ol>
              {lista.map((n, i) => (
                <li key={i}>
                  <input
                    aria-label="Nome no convite"
                    value={n}
                    maxLength={60}
                    onChange={(e) => setLista(lista.map((x, k) => (k === i ? e.target.value : x)))}
                  />
                  <div className="atelie-acoes">
                    <button type="button" className="elo" onClick={() => copiar(link(n), `Link de ${n} copiado`)}>
                      Copiar link
                    </button>
                    <a className="elo" href={`https://wa.me/?text=${encodeURIComponent(mensagem(n))}`} target="_blank" rel="noopener">
                      WhatsApp
                    </a>
                    <a className="elo" href={link(n)} target="_blank" rel="noopener">
                      Ver
                    </a>
                    <button
                      type="button"
                      className="elo"
                      onClick={() => window.confirm(`Tirar o convite de ${n}?`) && setLista(lista.filter((_, k) => k !== i))}
                    >
                      Tirar
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
      <p className="atelie-aviso" role="status" data-visivel={!!aviso}>
        {aviso}
      </p>

      {/* só no papel: um marcador por convite, para a mesa */}
      <div className="marcadores" aria-hidden="true">
        {lista.map((n, i) => (
          <div className="marcador" key={i}>
            <strong>{n}</strong>
            <i />
            <small>
              {wedding.noivos.casal}, {wedding.data}
            </small>
          </div>
        ))}
      </div>
    </div>
  );
}
