import type { CSSProperties } from 'react';
import manifesto from '../assets/fotos/manifesto.json';
import { LARGA } from '../lib/env';

type Dados = { w: number; h: number; avif: number[]; webp: number[]; alt: string; previa: string; /** o texto por cima dela é claro */ escura?: boolean; };
export type NomeFoto = keyof typeof manifesto;

const arquivos = import.meta.glob('../assets/fotos/*.{avif,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const dados = (n: NomeFoto) => manifesto[n] as Dados & { recorte?: Omit<Dados, 'alt' | 'previa'> };
export const arquivo = (nome: string, l: number | 'veu', ext = 'avif') => arquivos[`../assets/fotos/${nome}-${l}.${ext}`];
const lista = (nome: string, ls: number[], ext: string) => ls.map((l) => `${arquivo(nome, l, ext)} ${l}w`).join(', ');

/** largura real de uma foto que cobre a tela inteira, cortando as sobras */
export const cobre = (n: NomeFoto) => `max(100vw, ${Math.round((dados(n).w / dados(n).h) * 100)}vh)`;

type Props = {
  nome: NomeFoto;
  /** outra foto para telas mais largas do que altas */
  larga?: NomeFoto;
  sizes?: string;
  /** ponto da foto que nunca sai do enquadramento */
  foco?: string;
  urgente?: boolean;
  decorativa?: boolean;
  className?: string;
};

export default function Foto({ nome, larga, sizes, foco, urgente, decorativa, className }: Props) {
  const d = dados(nome);
  const g = larga ? dados(larga) : null;
  const s = sizes ?? cobre(nome);
  return (
    <picture className={`foto${className ? ` ${className}` : ''}`} style={{ '--foco': foco } as CSSProperties}>
      {g && larga && <source media={LARGA} type="image/avif" srcSet={lista(larga, g.avif, 'avif')} sizes={sizes ?? cobre(larga)} />}
      {g && larga && <source media={LARGA} type="image/webp" srcSet={lista(larga, g.webp, 'webp')} sizes={sizes ?? cobre(larga)} />}
      <source type="image/avif" srcSet={lista(nome, d.avif, 'avif')} sizes={s} />
      <img
        src={arquivo(nome, d.webp[0], 'webp')}
        srcSet={lista(nome, d.webp, 'webp')}
        sizes={s}
        width={d.w}
        height={d.h}
        alt={decorativa ? '' : d.alt}
        loading={urgente ? 'eager' : 'lazy'}
        fetchPriority={urgente ? 'high' : undefined}
        decoding="async"
        draggable={false}
        style={{ backgroundImage: `url(${d.previa})` }}
      />
    </picture>
  );
}
