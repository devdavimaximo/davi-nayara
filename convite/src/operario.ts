/**
 * A linha em que uma cena 3D é desenhada, fora da página. As duas cenas usam
 * este mesmo arquivo, e assim o celular baixa o Three uma vez só; o nome da
 * linha diz qual delas é.
 */
const eu = self as unknown as { name: string; onmessage: ((e: MessageEvent) => void) | null };
const espera: MessageEvent[] = [];
eu.onmessage = (e) => void espera.push(e);
(eu.name === 'aliancas' ? import('./aliancas/operario') : import('./sitio/operario')).then(
  () => espera.forEach((e) => eu.onmessage!(e)),
  // solto, o erro chega à página, que põe a imagem no lugar da cena
  (e) => setTimeout(() => { throw e; }),
);

export {};
