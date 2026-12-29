import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Agenda from '../ui/Agenda';
import Mesa from '../ui/Mesa';
import Qr from '../ui/Qr';
import { convidado, emReais, valorCrianca, wedding } from '../config/wedding';
import { FINO, LOCAL, REDUZIDO, memoria } from '../lib/env';
import { copiar, pixCopiaECola } from '../lib/pix';
import { gsap } from '../lib/rolagem';
import { fase, prazo, prazoVencido } from '../lib/tempo';

const c = wedding.presenca;
const VALOR = wedding.jantar.valor;
const MEIA = valorCrianca();
const TEM_MEIA = wedding.jantar.crianca < 1;
/** sem WhatsApp ou sem chave Pix, tudo é ensaio: o código não paga ninguém */
const SIMULACAO = !c.whatsapp || !c.pix.chave;

type Passo = 'mesa' | 'pix' | 'enviado' | 'ausente';
type Convidado = { nome: string; crianca: boolean };
type Ficha = { passo: Passo; vem: boolean; quem: Convidado[]; restricao: string; musica: string; recado: string };

/** "Maria e João" já entram como duas pessoas; "Família Souza" fica como veio */
const adulto = (nome = ''): Convidado => ({ nome, crianca: false });
const doLink = () => (convidado() ?? '').split(/\s+(?:e|&)\s+|,\s*/i).filter(Boolean).slice(0, c.maximo).map(adulto);

/** a pessoa sai para o banco e para o WhatsApp no meio do caminho: a ficha espera por ela no aparelho */
function comecar(): Ficha {
  const nova: Ficha = { passo: 'mesa', vem: true, quem: doLink(), restricao: '', musica: '', recado: '' };
  if (!nova.quem.length) nova.quem = [adulto()];
  try {
    const f = JSON.parse(memoria.ler('reserva') ?? 'null') as Ficha | null;
    return f && Array.isArray(f.quem) && f.quem.length ? { ...nova, ...f } : nova;
  } catch {
    return nova;
  }
}

const pessoas = (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;

/** a conta por partes: sem criança, uma linha só */
function conta(quem: Convidado[]) {
  const k = TEM_MEIA ? quem.filter((x) => x.crianca).length : 0;
  const a = quem.length - k;
  return {
    total: a * VALOR + k * MEIA,
    linhas: k
      ? [`${a} ${a === 1 ? 'adulto' : 'adultos'} × ${emReais(VALOR)}`, `${k} ${k === 1 ? 'criança' : 'crianças'} × ${emReais(MEIA)}`]
      : [`${pessoas(a)} × ${emReais(VALOR)}`],
  };
}

function mensagem(f: Ficha) {
  const nomes = f.quem.map((x) => x.nome.trim() + (TEM_MEIA && x.crianca ? ' (criança)' : ''));
  const { total, linhas } = conta(f.quem);
  const extras = [f.restricao.trim() && `Restrição alimentar: ${f.restricao.trim()}`, f.musica.trim() && `Música que não pode faltar: ${f.musica.trim()}`].filter((x) => x !== '');
  return (
    f.vem
      ? [
          `Oi, ${wedding.noivos.casal}! Aqui é ${nomes[0]}.`,
          `Quero confirmar presença no casamento, dia ${wedding.data}.`,
          '',
          nomes.length > 1 ? `Somos ${nomes.length}:` : 'Vou eu:',
          ...nomes.map((n, i) => `${i + 1}. ${n}`),
          '',
          ...linhas,
          `Pix do buffet: ${emReais(total)}`,
          'O comprovante vai logo abaixo.',
          ...extras,
        ]
      : [`Oi, ${wedding.noivos.casal}! Aqui é ${nomes[0]}.`, 'Infelizmente não vou conseguir ir ao casamento.']
  )
    .concat(f.recado.trim() ? ['', `Recado: ${f.recado.trim()}`] : [])
    .join('\n');
}
const abrirWhatsApp = (f: Ficha) => window.open(`https://wa.me/${c.whatsapp ?? ''}?text=${encodeURIComponent(mensagem(f))}`, '_blank', 'noopener');

/** o total corre até o novo valor quando alguém entra ou sai */
function Total({ centavos }: { centavos: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const v = useRef({ n: centavos });
  useEffect(() => {
    const t = gsap.to(v.current, {
      n: centavos,
      duration: REDUZIDO ? 0 : 0.7,
      ease: 'power3.out',
      onUpdate: () => {
        if (el.current) el.current.textContent = emReais(Math.round(v.current.n));
      },
    });
    return () => void t.kill();
  }, [centavos]);
  return (
    <span aria-hidden="true" ref={el}>
      {emReais(v.current.n)}
    </span>
  );
}

const PASSOS: [Passo, string][] = [
  ['mesa', 'Convidados'],
  ['pix', 'Pix'],
  ['enviado', 'Comprovante'],
];

function Confirmar() {
  const [f, setF] = useState(comecar);
  const [copiado, setCopiado] = useState<'sim' | 'nao' | null>(null);
  const lista = useRef<HTMLOListElement>(null);
  const cabeca = useRef<HTMLHeadingElement>(null);
  const andou = useRef(false);
  const muda = (x: Partial<Ficha>) => setF((a) => ({ ...a, ...x }));
  const { total, linhas } = conta(f.quem);
  const mudaUm = (i: number, x: Partial<Convidado>) => muda({ quem: f.quem.map((y, k) => (k === i ? { ...y, ...x } : y)) });

  useEffect(() => memoria.gravar('reserva', JSON.stringify(f)), [f]);

  // cada passo começa do próprio título, na tela e no leitor de tela
  useEffect(() => {
    if (!andou.current) return;
    andou.current = false;
    cabeca.current?.focus({ preventScroll: true });
    cabeca.current?.scrollIntoView({ block: innerWidth > innerHeight ? 'center' : 'start', behavior: REDUZIDO ? 'auto' : 'smooth' });
  }, [f.passo]);
  const ir = (passo: Passo) => {
    andou.current = true;
    setCopiado(null);
    muda({ passo });
  };

  const adicionar = (foca: boolean) => {
    if (f.quem.length >= c.maximo) return;
    muda({ quem: [...f.quem, adulto()] });
    // no celular, tocar na mesa não abre o teclado por cima dela
    if (foca) requestAnimationFrame(() => [...lista.current!.querySelectorAll<HTMLInputElement>('.campo input')].at(-1)?.focus({ preventScroll: !FINO }));
  };

  const codigo = useMemo(
    () => (c.pix.chave ? pixCopiaECola({ ...c.pix, chave: c.pix.chave }, total) : `SIMULACAO: aqui entra o Pix de ${emReais(total).replace(/\s/g, ' ')}. Este codigo nao paga ninguem.`),
    [total],
  );

  const enviar = (ev: FormEvent) => {
    ev.preventDefault();
    if (f.vem) return ir('pix');
    abrirWhatsApp(f);
    ir('ausente');
  };

  const passo = PASSOS.findIndex(([p]) => p === f.passo);
  const resumo = (
    <p className="conta">
      <span className="conta-pessoas">
        {linhas.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </span>
      <strong>
        <Total centavos={total} />
        <span className="so-leitor" aria-live="polite">
          Total: {emReais(total)}
        </span>
      </strong>
    </p>
  );

  return (
    <div className="reserva">
      <div className="reserva-mesa">
        <Mesa convidados={f.vem ? f.quem : []} aoAdicionar={f.passo === 'mesa' && f.vem && f.quem.length < c.maximo ? () => adicionar(FINO) : undefined} />
      </div>

      <div className="reserva-ficha">
        <h2 className="titulo">{c.titulo}</h2>
        {f.vem && (
          <ol className="passos">
            {PASSOS.map(([p, r], i) => (
              <li key={p} aria-current={i === passo ? 'step' : undefined} data-feito={i < passo || undefined}>
                {r}
              </li>
            ))}
          </ol>
        )}
        {SIMULACAO && <p className="ficha-previa">Simulação: só vocês veem esta parte. O Pix e o WhatsApp ainda não estão ligados, e o código não paga ninguém.</p>}

        {f.passo === 'mesa' && (
          <form className="ficha" onSubmit={enviar}>
            <h3 className="reserva-passo" ref={cabeca} tabIndex={-1}>
              {f.vem ? 'Quem vem?' : 'Sentiremos sua falta.'}
            </h3>
            <p className="texto">
              {f.vem ? c.texto : 'Deixe seu nome e, se quiser, um recado.'} {f.vem && `Confirme até ${prazo()}.`}
            </p>
            <fieldset className="escolha">
              <legend className="so-leitor">Você vem?</legend>
              {([true, false] as const).map((v) => (
                <label key={String(v)}>
                  <input type="radio" name="vem" checked={f.vem === v} onChange={() => muda({ vem: v })} />
                  <span>{v ? 'Sim, eu vou' : 'Não consigo ir'}</span>
                </label>
              ))}
            </fieldset>
            <ol className="convidados" ref={lista}>
              {(f.vem ? f.quem : f.quem.slice(0, 1)).map(({ nome, crianca }, i) => (
                <li key={i}>
                  <label className="campo">
                    <span>{i ? `Convidado ${i + 1}` : 'Seu nome'}</span>
                    <input
                      required
                      value={nome}
                      maxLength={60}
                      autoComplete={i ? 'off' : 'name'}
                      placeholder="Nome e sobrenome"
                      onChange={(e) => mudaUm(i, { nome: e.target.value })}
                    />
                  </label>
                  {i > 0 && TEM_MEIA && (
                    <label className="meia">
                      <input type="checkbox" checked={crianca} onChange={(e) => mudaUm(i, { crianca: e.target.checked })} />
                      <span>Criança</span>
                    </label>
                  )}
                  {i > 0 && (
                    <button type="button" className="tirar" onClick={() => muda({ quem: f.quem.filter((_, k) => k !== i) })} aria-label={`Tirar ${nome.trim() || `convidado ${i + 1}`}`}>
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {f.vem && f.quem.length < c.maximo && (
              <button type="button" className="adicionar" onClick={() => adicionar(true)}>
                <span aria-hidden="true">+</span> Adicionar convidado
              </button>
            )}
            <details className="extras" open={!f.vem || undefined}>
              <summary>{f.vem ? 'Restrição alimentar, música ou recado' : 'Um recado para nós'}</summary>
              {f.vem && (
                <>
                  <label className="campo">
                    <span>Restrição alimentar</span>
                    <input value={f.restricao} placeholder="De quem e qual" onChange={(e) => muda({ restricao: e.target.value })} />
                  </label>
                  <label className="campo">
                    <span>Uma música que não pode faltar na festa</span>
                    <input value={f.musica} onChange={(e) => muda({ musica: e.target.value })} />
                  </label>
                </>
              )}
              <label className="campo">
                <span>Recado</span>
                <textarea rows={2} value={f.recado} onChange={(e) => muda({ recado: e.target.value })} />
              </label>
            </details>
            {f.vem && resumo}
            <button type="submit" className="botao">
              {f.vem ? 'Continuar para o Pix' : 'Enviar resposta'}
            </button>
          </form>
        )}

        {f.passo === 'pix' && (
          <div className="ficha">
            <h3 className="reserva-passo" ref={cabeca} tabIndex={-1}>
              Falta o Pix.
            </h3>
            <div className="pix">
              <div className="pix-topo">
                <div>
                  <p>{pessoas(f.quem.length)}</p>
                  <p className="pix-valor">{emReais(total)}</p>
                  <p>para {c.pix.nome}</p>
                </div>
                <Qr texto={codigo} />
              </div>
              <p className="pix-codigo" aria-label="Código Pix copia e cola">
                {codigo}
              </p>
              <button type="button" className="botao" onClick={() => void copiar(codigo).then((ok) => setCopiado(ok ? 'sim' : 'nao'))} data-feito={copiado === 'sim' || undefined}>
                {copiado === 'sim' ? 'Código copiado' : 'Copiar código Pix'}
              </button>
              <p className="pix-dica" role="status">
                {copiado === 'nao' ? 'Não consegui copiar. Segure o dedo no código e copie por ali.' : 'No aplicativo do banco, escolha Pix copia e cola. O valor já vai certo.'}
              </p>
            </div>
            <div className="comprovante">
              <h4>Já pagou?</h4>
              <p className="texto">A mensagem abre pronta. Envie e anexe o comprovante na mesma conversa.</p>
              <button
                type="button"
                className="botao"
                onClick={() => {
                  abrirWhatsApp(f);
                  ir('enviado');
                }}
              >
                Enviar comprovante no WhatsApp
              </button>
              <p className="nota">{c.regra}</p>
            </div>
            <button type="button" className="elo" onClick={() => ir('mesa')}>
              Voltar aos convidados
            </button>
          </div>
        )}

        {f.passo === 'enviado' && (
          <div className="ficha">
            <h3 className="reserva-passo" ref={cabeca} tabIndex={-1}>
              Agora é com a gente.
            </h3>
            <p className="texto">Assim que conferirmos o Pix de {emReais(total)} e o comprovante, confirmamos {f.quem.length > 1 ? 'os lugares de vocês' : 'o seu lugar'} pelo WhatsApp.</p>
            <p className="ficha-aviso">{c.regra}</p>
            <Agenda />
            <div className="acoes acoes--fim">
              <button type="button" className="elo" onClick={() => abrirWhatsApp(f)}>
                Abrir o WhatsApp de novo
              </button>
              <button type="button" className="elo" onClick={() => ir('pix')}>
                Ver o Pix
              </button>
              <button type="button" className="elo" onClick={() => ir('mesa')}>
                Mudar os convidados
              </button>
            </div>
          </div>
        )}

        {f.passo === 'ausente' && (
          <div className="ficha">
            <h3 className="reserva-passo" ref={cabeca} tabIndex={-1}>
              Obrigado por avisar.
            </h3>
            <p className="texto">Se os planos mudarem até {prazo()}, é só voltar aqui.</p>
            <button type="button" className="elo" onClick={() => (andou.current = true, muda({ passo: 'mesa', vem: true }))}>
              Mudar minha resposta
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Presenca() {
  const passou = fase() === 'depois';
  const aberta = (!SIMULACAO || LOCAL) && !prazoVencido();
  return (
    <section className="presenca" id="presenca" aria-label="Confirmação de presença">
      {!passou && aberta ? (
        <Confirmar />
      ) : (
        <div className="presenca-texto">
          <h2 className="titulo">{passou ? c.depois : c.titulo}</h2>
          {!passou && (
            <>
              <p className="texto">{prazoVencido() ? `${c.encerrada} ${prazo()}.` : c.emBreve}</p>
              {prazoVencido() && c.whatsapp && (
                <p className="texto">
                  <a className="elo" href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noopener">
                    Falar com a gente
                  </a>
                </p>
              )}
              <Agenda />
            </>
          )}
        </div>
      )}
    </section>
  );
}
