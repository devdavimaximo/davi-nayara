import { useEffect, useRef, useState } from 'react';
import Foto from './Foto';
import { wedding } from '../config/wedding';
import { fase, momentoAtual, prazoVencido } from '../lib/tempo';
import { irPara, travar } from '../lib/rolagem';

const ITENS = [
  ['#convite', 'O convite'],
  ['#sim', 'Nós dois'],
  ['#data', 'A data'],
  ['#sitio', 'O sítio'],
  ['#jantar', 'O jantar'],
  ['#presenca', 'Presença'],
  ['#dia', 'Horários e rota'],
] as const;

/** some quando a pessoa desce, volta quando ela sobe; no dia da festa fica sempre à mão */
export default function Cabecalho() {
  const [modo, setModo] = useState<'capa' | 'barra' | 'escondido'>('capa');
  const [som, setSom] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const f = fase();
  const k = momentoAtual();

  useEffect(() => {
    let antes = window.scrollY;
    const rolou = () => {
      const y = window.scrollY;
      if (y < window.innerHeight * 0.03) setModo('capa');
      else if (f === 'dia') setModo('barra');
      else if (Math.abs(y - antes) > 5) setModo(y < antes ? 'barra' : 'escondido');
      antes = y;
    };
    window.addEventListener('scroll', rolou, { passive: true });
    return () => window.removeEventListener('scroll', rolou);
  }, [f]);

  const abrir = () => {
    travar(true);
    menu.current!.showModal();
  };
  const ir = (alvo: string) => {
    menu.current?.close();
    travar(false);
    irPara(alvo);
  };
  const link = (alvo: string, texto: string) => (
    <a
      key={alvo}
      href={alvo}
      onClick={(e) => {
        e.preventDefault();
        ir(alvo);
      }}
    >
      {texto}
    </a>
  );
  const tocar = () => {
    const a = audio.current!;
    if (som) a.pause();
    else void a.play();
    setSom(!som);
  };
  const { ele, ela } = wedding.noivos;

  return (
    <>
      <header className="cabecalho" data-modo={modo}>
        <a className="cabecalho-marca" href="#convite" onClick={(e) => (e.preventDefault(), irPara(0))} aria-label="Voltar ao início">
          {ele[0]} <em>&amp;</em> {ela[0]}
        </a>
        <nav aria-label="Principal">
          {f === 'dia' ? link('#dia', k >= 0 ? `Agora: ${wedding.programacao.momentos[k].titulo}` : 'O dia') : f === 'antes' && !prazoVencido() && link('#presenca', 'Confirmar presença')}
          <button type="button" onClick={abrir} aria-haspopup="dialog">
            Menu
          </button>
        </nav>
      </header>
      <dialog className="menu" ref={menu} onClose={() => travar(false)} aria-label="Menu" data-lenis-prevent>
        <div className="menu-foto">
          <Foto nome="menu" decorativa sizes="50vw" />
        </div>
        <div className="menu-lista">
          <button type="button" className="menu-fechar" onClick={() => menu.current!.close()}>
            Fechar
          </button>
          <nav aria-label="Seções">{ITENS.map(([a, t]) => link(a, t))}</nav>
          <p className="texto">{wedding.dataExtenso}</p>
          {wedding.trilha && (
            <button type="button" className="elo" onClick={tocar} aria-pressed={som}>
              {som ? 'Desligar a música' : 'Ouvir a nossa música'}
            </button>
          )}
        </div>
      </dialog>
      {wedding.trilha && <audio ref={audio} src={wedding.trilha} loop preload="none" />}
    </>
  );
}
