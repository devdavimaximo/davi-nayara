import { useEffect, useState } from 'react';

/** o Pix em QR code, para pagar com o celular quem abriu o convite no computador */
export default function Qr({ texto }: { texto: string }) {
  const [d, setD] = useState({ tamanho: 0, traco: '' });
  useEffect(() => {
    let vale = true;
    void import('uqr').then(({ encode }) => {
      const q = encode(texto, { ecc: 'M', border: 0 });
      let traco = '';
      // cada fileira de quadradinhos vizinhos vira um risco só
      q.data.forEach((l, y) => {
        for (let x = 0; x < l.length; x++) {
          if (!l[x]) continue;
          const de = x;
          while (l[x + 1]) x++;
          traco += `M${de} ${y}h${x + 1 - de}v1H${de}z`;
        }
      });
      if (vale) setD({ tamanho: q.size, traco });
    });
    return () => {
      vale = false;
    };
  }, [texto]);
  return (
    <svg className="qr" viewBox={`-3 -3 ${d.tamanho + 6} ${d.tamanho + 6}`} role="img" aria-label="QR code do Pix" shapeRendering="crispEdges">
      <path d={d.traco} fill="currentColor" />
    </svg>
  );
}
