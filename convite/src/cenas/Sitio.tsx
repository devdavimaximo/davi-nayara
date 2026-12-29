import { memo, useEffect, useRef, useState } from 'react';
import Agenda from '../ui/Agenda';
import { destinatario, wedding } from '../config/wedding';
import { ABRE, alianca, raioAberto } from '../lib/alianca';
import { FINO, LARGA, MAO, REDUZIDO, folga, limitar, naVez, trecho, useMidia } from '../lib/env';
import { ensaiar, percorrer } from '../lib/ensaio';
import { olhar } from '../lib/olhar';
import { ScrollTrigger, noQuadro, pincel, useGSAP } from '../lib/rolagem';
import { agora, dias, fase } from '../lib/tempo';
import type { Cena } from '../sitio/cena';
import { FOTOS, LEGENDAS, LUGAR, VERSO, VIAGEM } from '../sitio/roteiro';

const imagens = import.meta.glob('../assets/sitio/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const imagem = (larga: boolean, i: number) => imagens[`../assets/sitio/${larga ? 'largo' : 'alto'}-${i}.webp`];

// criar um formatador custa caro no celular: um de cada basta
const formatos: Record<string, Intl.DateTimeFormat> = {};
const pt = (d: Date, o: Intl.DateTimeFormatOptions) => (formatos[JSON.stringify(o)] ??= new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...o })).format(d);
const inicio = new Date(wedding.inicio);
const [DIA, MES, ANO] = [+pt(inicio, { day: 'numeric' }), +pt(inicio, { month: 'numeric' }), +pt(inicio, { year: 'numeric' })];

/** os meses entre hoje e o casamento; no máximo doze, para a travessia não cansar */
function meses() {
  const h = new Date(agora());
  const falta = (ANO - +pt(h, { year: 'numeric' })) * 12 + MES - +pt(h, { month: 'numeric' });
  const n = fase() === 'antes' ? limitar(falta, 0, 11) : 0;
  return Array.from({ length: n + 1 }, (_, i) => {
    const d = new Date(Date.UTC(ANO, MES - 1 - (n - i), 15, 15));
    const [a, m] = [d.getUTCFullYear(), d.getUTCMonth()];
    return { ano: a, nome: pt(d, { month: 'long' }), vazios: new Date(Date.UTC(a, m, 1)).getUTCDay(), total: new Date(Date.UTC(a, m + 1, 0)).getUTCDate() };
  });
}

const PASSO = 520;
/** cada folha fica um pouco acima da anterior, como cartas em pé numa caixa */
const SOBE = 165;
/** quanto do trilho cada parte ocupa, em telas */
const T = { espera: 0.75, portal: 1.1, viagem: VIAGEM };

const m = wedding.programacao.momentos;

/** separado para não ser refeito a cada legenda que troca durante a viagem */
const Calendario = memo(function Calendario({ folhas, cheios }: { folhas: ReturnType<typeof meses>; cheios: number }) {
  return (
    <>
      {folhas.map((x, i) => (
        <div className="mes" key={i} style={{ '--z': `${-PASSO * i}px`, '--s': `${-SOBE * i}px` } as React.CSSProperties}>
          <p className="mes-nome">
            {x.nome} <span>{x.ano}</span>
          </p>
          <div className="mes-dias">
            {i >= folhas.length - cheios && (
              <>
                {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((s, k) => (
                  <b key={k}>{s}</b>
                ))}
                {Array.from({ length: x.total }, (_, k) => {
                  const eh = i === folhas.length - 1 && k + 1 === DIA;
                  return (
                    <span key={k} className={eh ? 'mes-hoje' : undefined} style={k ? undefined : { gridColumnStart: x.vazios + 1 }}>
                      {k + 1}
                      {eh && (
                        <svg viewBox="0 0 60 60">
                          <circle cx="30" cy="30" r="28" pathLength="1" />
                        </svg>
                      )}
                    </span>
                  );
                })}
              </>
            )}
          </div>
        </div>
      ))}
    </>
  );
});

/**
 * A data e o lugar são um movimento só: de dentro das alianças, os meses passam até outubro, o anel no
 * dia 29 se abre, e por dentro dele se chega ao sítio.
 */
export default function Sitio() {
  const raiz = useRef<HTMLElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const palco = useRef<Cena | null>(null);
  const naTela = useRef(false);
  const ponto = useRef(0);
  const ensaio = useRef<(() => (() => void) | undefined) | null>(null);
  const larga = useMidia(LARGA);
  const [vivo, setVivo] = useState(false);
  const [foto, setFoto] = useState(0);
  const [ativa, setAtiva] = useState(-1);
  const [folhas] = useState(meses);
  /** o calendário de outubro já nasce pronto (é ele que se mede); os outros meses se enchem aos poucos */
  const [cheios, setCheios] = useState(1);
  useEffect(() => {
    if (cheios >= folhas.length) return;
    return folga(() => setCheios((n) => n + 2), 400);
  }, [cheios, folhas]);
  /** medir obriga o navegador a dispor a página: fica para depois que ele já fez isso sozinho */
  const [disposto, setDisposto] = useState(false);
  useEffect(() => folga(() => setDisposto(true), 400), []);
  const ida = (REDUZIDO ? 0 : ABRE * 0.75) + (folhas.length > 1 ? 0.6 + folhas.length * 0.17 : 0.4);
  const telas = ida + T.espera + T.portal + T.viagem;
  const n = dias();
  const f = fase();
  const q = wedding.quando;
  const l = wedding.local;

  useEffect(() => {
    if (REDUZIDO) return;
    const c = tela.current!;
    let morto = false;
    const comecar = async () => {
      if (morto) return;
      const { montarCena } = await import('../sitio/cena');
      if (morto) return;
      const leve = !FINO || innerWidth < 900 || (navigator.hardwareConcurrency || 8) <= 4;
      const p = await montarCena(c, {
        nome: destinatario(),
        noivos: wedding.noivos.casal,
        leve,
        aoQuebrar: () => setVivo(false),
      });
      if (morto) return p.largar();
      palco.current = p;
      // só para medir (?medir): scripts/medir.mjs pergunta o ritmo da cena por aqui
      if (location.search.includes('medir')) (window as unknown as { cena: Cena }).cena = p;
      p.ir(ponto.current);
      if (naTela.current) p.ligar(true);
      setVivo(true);
    };
    // numa linha separada, a montagem não pesa na página: começa já, com o selo ainda fechado, depois das alianças
    void naVez(comecar).catch(() => undefined);
    const medir = () => palco.current?.medir();
    window.addEventListener('resize', medir);
    const visivel = () => palco.current?.ligar(naTela.current && !document.hidden);
    document.addEventListener('visibilitychange', visivel);
    return () => {
      morto = true;
      window.removeEventListener('resize', medir);
      document.removeEventListener('visibilitychange', visivel);
      palco.current?.largar();
      palco.current = null;
    };
  }, []);

  useGSAP(
    () => {
      if (!disposto) return;
      const r = raiz.current!;
      const $ = (s: string) => r.querySelector<HTMLElement>(s)!;
      const [palcoEl, mundo, data, hoje, traco, janela, aro, clarao] = ['.sitio-palco', '.meses-mundo', '.data', '.mes-hoje', '.mes-hoje circle', '.sitio-janela', '.aro', '.sitio-clarao'].map($);
      const fl = [...r.querySelectorAll<HTMLElement>('.mes')];
      const textos = [...r.querySelectorAll<HTMLElement>('.data-texto')];
      const F = fl.length - 1;
      const a = ida / telas;
      const b = (ida + T.espera) / telas;
      const c = (ida + T.espera + T.portal) / telas;
      let centro = { x: 0, y: 0, r: 27 };
      let [W, H] = [1, 1];
      const pinta = pincel();
      const medir = () => {
        [W, H] = [palcoEl.clientWidth, palcoEl.clientHeight];
        // mede o dia 29 com o calendário parado, sem escala
        const antes = data.style.transform;
        const am = mundo.style.transform;
        data.style.transform = 'none';
        mundo.style.transform = `translate3d(0, ${F * SOBE}px, ${F * PASSO}px)`;
        const p = palcoEl.getBoundingClientRect();
        const h = hoje.getBoundingClientRect();
        centro = { x: h.left - p.left + h.width / 2, y: h.top - p.top + h.height / 2, r: h.height * 0.56 };
        data.style.transform = antes;
        mundo.style.transform = am;
        data.style.transformOrigin = `${centro.x}px ${centro.y}px`;
      };
      let aparece = false;
      let fotoAtual = -1;
      let legendaAtual = -2;
      let dentroDela = false;
      const ligar = () => {
        const sim = aparece && dentroDela;
        if (sim === naTela.current) return;
        naTela.current = sim;
        palco.current?.ligar(sim);
      };
      /** um círculo que cresce de `r0` até cobrir a tela, com o aro na borda */
      const abrir = (de: { x: number; y: number; r: number }, k: number) => {
        const raio = raioAberto(de, k, W, H);
        if (!MAO && k > 0 && k < 1) {
          const lado = `${(raio * 2).toFixed(1)}px`;
          pinta(aro, { transform: `translate(${(de.x - raio).toFixed(1)}px, ${(de.y - raio).toFixed(1)}px)`, width: lado, height: lado });
        }
        return { raio, corte: k >= 1 ? 'none' : `circle(${raio.toFixed(1)}px at ${de.x.toFixed(1)}px ${de.y.toFixed(1)}px)` };
      };
      /**
       * Enquanto o círculo se abre, o que está dentro é juntado numa imagem só, e o recorte acontece uma vez.
       * Sem isso o navegador recorta camada por camada, e se prepara para cada uma no meio da rolagem.
       */
      const inteiro = (k: number) => (k > 0 && k < 1 ? '0.999' : '1');
      /**
       * No celular, o que ainda não abriu fica transparente, e não recortado: assim já chega pintado. O recorte
       * largo está ali só para o navegador não ter que refazer tudo quando o de verdade começar.
       */
      const escondido = (k: number) => (MAO && !REDUZIDO && k <= 0 ? { 'clip-path': 'circle(4000px)', opacity: '0' } : null);
      const espera = REDUZIDO ? 0 : (ABRE * 0.4) / telas;
      let ensaiando = false;
      /** onde começa a viagem */
      const parte = MAO ? c : b + (c - b) * 0.55;
      const pintar = (v: number) => {
        // 0. o calendário se abre de dentro das alianças (Sim.tsx)
        const nasce = REDUZIDO ? 1 : limitar((v * telas) / ABRE);
        pinta(palcoEl, escondido(nasce) ?? { 'clip-path': nasce <= 0 ? 'circle(0)' : abrir(alianca, nasce).corte, opacity: inteiro(nasce) });
        // 1. os meses vêm ao encontro
        const t = F ? limitar((v - espera) / (a - espera)) : 1;
        const cam = (1 - (1 - t) ** 1.6) * F;
        pinta(mundo, { transform: `translate3d(0, ${(cam * SOBE).toFixed(1)}px, ${(cam * PASSO).toFixed(1)}px)` });
        fl.forEach((el, i) => {
          const z = cam - i;
          const o = trecho(z, -5.2, -2.6) * (i === F ? 1 : 1 - trecho(z, 0.16, 0.62));
          pinta(el, { '--sombra': i === F ? (1 - trecho(z, -0.7, 0)).toFixed(2) : '1', opacity: o.toFixed(3) });
        });
        // na tela larga a contagem fica ao lado dos meses desde o começo
        const chegou = larga ? 1 : trecho(v, a * 0.9, a + (b - a) * 0.4);
        textos.forEach((el) => {
          const sai = 1 - trecho(v, b, b + (c - b) * 0.22);
          pinta(el, { opacity: (chegou * sai).toFixed(3), visibility: chegou * sai < 0.02 ? 'hidden' : 'visible' });
        });
        pinta(traco, { 'stroke-dashoffset': (1 - trecho(v, a * 0.96, a + (b - a) * 0.75)).toFixed(3) });
        // 2. o anel do dia 29 se abre
        const k = limitar((v - b) / (c - b));
        const { raio, corte } = k > 0 ? abrir(centro, k) : { raio: centro.r, corte: 'circle(0)' };
        const aberto = k > 0;
        // no celular o aro é uma chapa dourada atrás da janela, um fio maior do que ela: crescer não custa nada
        if (MAO) pinta(aro, { 'clip-path': k > 0 && k < 1 ? `circle(${(raio + 1.6).toFixed(1)}px at ${centro.x.toFixed(1)}px ${centro.y.toFixed(1)}px)` : 'circle(0)' });
        pinta(janela, escondido(k) ?? { visibility: aberto ? 'visible' : 'hidden', 'clip-path': corte, opacity: inteiro(k) });
        const seVe = (1 - trecho(k, 0.35, 0.7)) * (REDUZIDO ? 1 : trecho(nasce, 0, 0.3));
        pinta(data, { opacity: seVe.toFixed(3) });
        // depois que o calendário some, não faz sentido continuar a ampliá-lo
        if (seVe > 0.001 || k === 0) pinta(data, { transform: `scale(${Math.min(raio / centro.r, 14).toFixed(4)})` });
        if (!MAO) pinta(aro, { visibility: (aberto && k < 1) || (nasce > 0 && nasce < 1) ? 'visible' : 'hidden' });
        if (ensaiando) return;
        // 3. a viagem
        const p = limitar((v - parte) / (1 - parte));
        ponto.current = p;
        palco.current?.ir(p);
        // desenhar escondido entope a placa de vídeo: a cena só roda enquanto aparece
        // no celular, enquanto o círculo cresce o que se vê dentro dele é um quadro parado: ela ganha vida quando ele termina
        aparece = (MAO ? k >= 1 : aberto) && p < 1;
        ligar();
        pinta(clarao, { opacity: trecho(p * VIAGEM, VIAGEM - 0.19, VIAGEM - 0.017).toFixed(3) });
        let i = 0;
        while (i < FOTOS.length - 1 && p * VIAGEM > (FOTOS[i] + FOTOS[i + 1]) / 2) i++;
        if (i !== fotoAtual) setFoto((fotoAtual = i));
        const dentro = ([x, y]: [number, number]) => p * VIAGEM >= x && p * VIAGEM <= y;
        const l = k < 0.95 ? -1 : dentro(LUGAR) ? 100 : dentro(VERSO) ? 101 : LEGENDAS.findIndex(dentro);
        if (l !== legendaAtual) setAtiva((legendaAtual = l));
      };
      medir();
      pintar(0);
      const pintarNoQuadro = noQuadro(pintar);
      const trilho = ScrollTrigger.create({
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
      ScrollTrigger.create({ trigger: r, start: 'top top', end: 'bottom top', onToggle: (s) => ((dentroDela = s.isActive), ligar()) });
      ensaio.current = () => {
        const abre = ABRE / telas;
        if (MAO) {
          const em = (v: number) => trilho.start + v * (trilho.end - trilho.start);
          const passos = [...[0.7, 0.02, 0.06, 0.15, 0.25, 0.33, 0.4, 0.46, 0.53, 0.6, 0.7, 0.85, 0.97].map((x) => x * abre), ...[0.45, 0.7, 0.95].map((x) => x * a), (a + b) / 2, ...[0.03, 0.15, 0.3, 0.45, 0.6, 0.75, 0.95, 1.05].map((x) => b + (c - b) * x)];
          return percorrer(passos.map(em), vivo ? [] : [...document.querySelectorAll('.sim-agua, .sitio-janela')]);
        }
        const momentos = [...[0.04, 0.3, 0.45, 0.6, 0.85].map((x) => x * abre), ...[0.45, 0.7, 0.95].map((x) => x * a), (a + b) / 2, ...[0.1, 0.5, 0.75, 0.95].map((x) => b + (c - b) * x)];
        const posar = (v: number) => {
          ensaiando = true;
          pintar(v);
          ensaiando = false;
        };
        // três folhas escritas bastam: as outras são iguais
        return ensaiar(palcoEl, '.mes:nth-child(n + 3):not(:last-child) .mes-dias', momentos, posar, () => pintar(trilho.progress));
      };
    },
    { scope: raiz, dependencies: [larga, telas, disposto, MAO && vivo], revertOnUpdate: true },
  );

  // com os meses todos prontos, e antes de alguém tocar no selo
  useEffect(() => {
    if (REDUZIDO || !disposto || cheios < folhas.length) return;
    let parar: (() => void) | undefined;
    const desistir = folga(() => (parar = ensaio.current?.()));
    return () => (desistir(), parar?.());
    // no celular, de novo quando a cena do sítio fica pronta: aí ela também ensaia
  }, [disposto, cheios, folhas, larga, MAO && vivo]);

  useEffect(() => {
    let id = 0;
    if (!vivo || !FINO) return;
    const passo = () => {
      id = requestAnimationFrame(passo);
      if (naTela.current) palco.current?.olhar(olhar.x, olhar.y);
    };
    passo();
    return () => cancelAnimationFrame(id);
  }, [vivo]);

  return (
    <section className="sitio" ref={raiz} data-mao={MAO || undefined} style={{ height: `calc(${telas + 1} * 100lvh)`, '--abre-sitio': ABRE } as React.CSSProperties} aria-label="A data e o lugar">
      <span className="ancora" id="data" style={{ top: `calc(${(ida + T.espera * 0.86).toFixed(2)} * 100lvh)` }} />
      <span className="ancora" id="sitio" style={{ top: `calc(${(ida + T.espera + T.portal * 1.02).toFixed(2)} * 100lvh)` }} />
      <div className="sitio-palco">
        <div className="data">
          <div className="data-texto data-cima">
            <h2 className="titulo">{f === 'dia' ? q.hoje : f === 'depois' ? q.depois : n === 1 ? 'Falta 1 dia' : `Faltam ${n} dias`}</h2>
            <p className="texto">{wedding.dataExtenso}</p>
          </div>
          <div className="meses" aria-hidden="true">
            <div className="meses-mundo">
              <Calendario folhas={folhas} cheios={cheios} />
            </div>
          </div>
          <div className="data-texto data-baixo">{f === 'antes' && <Agenda />}</div>
        </div>

        {MAO && <i className="aro aro--chapa" aria-hidden="true" />}
        <div className="sitio-janela" data-vivo={vivo || undefined}>
          <div className="sitio-fotos" aria-hidden="true">
            {FOTOS.map((_, i) => (vivo || Math.abs(i - foto) > 1 ? null : <img key={i} src={imagem(larga, i)} alt="" data-ativa={i === foto || undefined} />))}
          </div>
          <canvas ref={tela} role="img" aria-label={`O ${l.lugar.nome} em três dimensões: o caminho de tijolos, a porta branca, a ponte sobre o lago o pavilhão da cerimônia na ilha e, dentro do salão, a pista de LED da festa`} />
          <div className="sitio-sombra" data-ativa={ativa >= 0 || undefined} />
          <div className="legenda" data-ativa={ativa === 100 || undefined}>
            <h2 className="titulo">{l.lugar.nome}</h2>
            <p>
              {l.lugar.endereco}
              <br />
              {l.lugar.cidade}
            </p>
            <a className="elo" href={l.lugar.mapa} target="_blank" rel="noopener" tabIndex={ativa === 100 ? 0 : -1}>
              {l.comoChegar}
            </a>
          </div>
          <div className="legenda legenda--verso verso" data-ativa={ativa === 101 || undefined}>
            <p>{wedding.manifesto}</p>
          </div>
          {m.map((x, i) => (
            <div className="legenda" key={x.titulo} data-ativa={ativa === i || undefined}>
              <time>{x.hora}</time>
              <h3>{x.titulo}</h3>
              <p>{x.texto}</p>
            </div>
          ))}
          <div className="sitio-clarao" />
        </div>
        {!MAO && <i className="aro" aria-hidden="true" />}
      </div>
    </section>
  );
}
