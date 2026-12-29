import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { wedding } from './src/config/wedding';

/**
 * A prévia do link no WhatsApp precisa do endereço completo da imagem. Publique
 * com SITE_URL=https://o-endereco-de-voces npm run build
 */
const site = process.env.SITE_URL?.replace(/\/?$/, '/');
const previa = (): Plugin => ({
  name: 'previa-do-link',
  transformIndexHtml: (_html, { path }) =>
    path.includes('atelie')
      ? []
      : [
          { tag: 'meta', attrs: { property: 'og:image', content: `${site ?? './'}previa.jpg` }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:image:height', content: '630' }, injectTo: 'head' },
          ...(site ? [{ tag: 'meta', attrs: { property: 'og:url', content: site }, injectTo: 'head' as const }] : []),
        ],
});

/**
 * As folhas da abertura já vêm escritas no HTML: aparecem antes de qualquer
 * script, e o React assume no mesmo lugar (src/cenas/Abertura.tsx). Mudou a
 * marcação lá, mude aqui.
 */
const abertura = (): Plugin => {
  const a = wedding.abertura;
  const escrito = `<div class="folha-corte"><div class="folha-escrito"><p class="folha-para">${a.para}</p><p class="folha-nome">${a.destinatarioPadrao}</p></div></div>`;
  // uma metade por folha, como no componente
  const veu = (corte: string) => `<picture class="veu" style="clip-path: inset(${corte})"><source media="(min-aspect-ratio: 1/1)" srcset="/src/assets/fotos/convite-larga-veu.webp" /><img src="/src/assets/fotos/convite-veu.webp" alt="" decoding="sync" /></picture>`;
  const casca = `<div id="root"><div class="abertura" onclick="document.documentElement.dataset.toque=''">
      ${veu('0 calc(50% - 0.5px) 0 0')}${veu('0 0 0 calc(50% - 0.5px)')}
      <div class="folhas"><div class="folha folha--e">${escrito}<img class="selo" src="/src/assets/selo.webp" alt="" width="230" height="230" /></div><div class="folha folha--d">${escrito}</div></div>
      <button type="button" class="abertura-toque" autofocus><span class="abertura-dica">${a.toque}</span></button>
    </div></div>
    <script>
      (function (d) {
        var n = (new URLSearchParams(location.search).get('para') || '').replace(/\\s+/g, ' ').trim().slice(0, 60);
        if (n) d.querySelectorAll('.folha-nome').forEach(function (e) { e.textContent = n; if (n.length > 16) e.dataset.longo = 'true'; });
        if (matchMedia('(pointer: fine)').matches) d.querySelector('.abertura-dica').textContent = ${JSON.stringify(a.clique)};
      })(document);
    </script>`;
  return { name: 'abertura-pronta', transformIndexHtml: { order: 'pre', handler: (html, { path }) => (path.includes('atelie') || path.includes('estudio') ? html : html.replace('<div id="root"></div>', casca)) } };
};

/** o estilo vai dentro da página: a abertura não espera por mais nenhum arquivo */
const estiloDentro = (): Plugin => ({
  name: 'estilo-dentro',
  enforce: 'post',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { path, bundle }) =>
      path.includes('atelie') || !bundle
        ? html
        : html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+\.css)"[^>]*>\s*/g, (tudo, nome: string) => {
            const f = bundle[nome];
            if (f?.type !== 'asset') return tudo;
            const pasta = nome.replace(/[^/]*$/, '');
            const css = String(f.source).replace(/url\((["']?)(?!data:|https?:|\/)(?:\.\/)?([^)"']+)\1\)/g, `url(./${pasta}$2)`);
            return `<style>${css}</style>`;
          }),
  },
});

export default defineConfig({
  base: './',
  plugins: [react(), abertura(), previa(), estiloDentro()],
  worker: { format: 'es' },
  build: {
    rolldownOptions: {
      input: ['index.html', 'atelie.html'],
      // quem chama pedaços sob demanda mora sozinho: junto da página, a cena 3D pediria de novo os estilos
      // que já estão dentro do HTML, e o navegador recalcularia a página inteira
      output: { codeSplitting: { groups: [{ name: 'pedir', test: /preload-helper/ }] } },
    },
  },
});
