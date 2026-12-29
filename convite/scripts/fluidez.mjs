/**
 * Rola a página inteira como uma pessoa, com o dedo e com o mouse, e diz, trecho
 * a trecho, quantos quadros a tela perdeu e quem gastou o tempo da página.
 *   npm run build && npm run preview   (em outra janela)
 *   npm run fluidez [endereço] [celular|computador] [rodadas]
 * Com LOGO=1, rola assim que o selo abre, com as cenas 3D ainda se montando.
 * "trabalho" é quanto a página ocupa o processador em cada quadro. Um celular comum leva umas 4 vezes
 * mais que um computador: o que passa de 4 ms aqui ("pesados") engasga lá. FREIO=4 imita isso de verdade,
 * mas o freio do Chrome anda aos solavancos e os números oscilam muito.
 */
import puppeteer from 'puppeteer-core';

const [BASE = 'http://localhost:4173', QUAL, RODADAS = 1] = process.argv.slice(2);
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const TIPOS = { UpdateLayoutTree: 'estilo', Layout: 'layout', PrePaint: 'pintura', Paint: 'pintura', Layerize: 'pintura', Commit: 'pintura', FunctionCall: 'script', FireAnimationFrame: 'script', EventDispatch: 'script' };

const nav = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--enable-gpu', '--ignore-gpu-blocklist'], protocolTimeout: 300000 });
for (const [nome, viewport, freio, gesto, passo] of [
  ['celular', { width: 412, height: 823, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true }, +(process.env.FREIO ?? 1), 'touch', 900],
  ['computador', { width: +(process.env.W ?? 1536), height: +(process.env.H ?? 730), deviceScaleFactor: +(process.env.DPR ?? 1.25) }, 1, 'mouse', 1100],
].filter(([n]) => !QUAL || QUAL === n))
  for (let rodada = 0; rodada < +RODADAS; rodada++) {
    const p = await nav.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(e.message));
    await p.setViewport(viewport);
    await p.goto(`${BASE}/?medir`, { waitUntil: 'load' });
    await espera(1500);
    await p.click('.abertura-toque');
    if (process.env.LOGO) await p.waitForFunction("document.documentElement.dataset.estado === 'aberto'", { timeout: 20000 });
    else {
      await p.waitForSelector('.sitio-janela[data-vivo]', { timeout: 60000 });
      await espera(3500);
    }
    const trechos = await p.evaluate(() => {
      const H = document.querySelector('.abre-palco').clientHeight;
      const t = (q) => document.querySelector(q).getBoundingClientRect().top + scrollY;
      const [sim, sitio] = [t('.sim'), t('.sitio')];
      const v = document.querySelector('.sitio').offsetHeight / H - 1;
      const viagem = +getComputedStyle(document.querySelector('.sitio')).getPropertyValue('--viagem') || 14.7;
      const portal = sitio + (v - viagem - 1.1) * H;
      return [
        ['hero', 0, sim],
        ['versículo e alianças', sim, sitio],
        ['alianças > calendário', sitio, sitio + 0.95 * H],
        ['calendário', sitio + 0.95 * H, portal],
        ['calendário > sítio', portal, portal + 1.6 * H],
        ['sítio', portal + 1.6 * H, sitio + (v - 0.6) * H],
        ['sítio > jantar', sitio + (v - 0.6) * H, t('.sitio') + document.querySelector('.sitio').offsetHeight],
        ['jantar em diante', t('.sitio') + document.querySelector('.sitio').offsetHeight, document.documentElement.scrollHeight - innerHeight],
      ];
    });
    const cdp = await p.createCDPSession();
    if (freio > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: freio });
    await p.evaluate(() => {
      window.__q = [];
      // a posição se lê no aviso de rolagem: lida no fim do quadro, ela mesma faria a página engasgar
      let y = 0;
      addEventListener('scroll', () => (y = scrollY), { capture: true, passive: true });
      const f = (t) => (window.__q.push([t, y]), requestAnimationFrame(f));
      requestAnimationFrame(f);
    });
    const eventos = [];
    cdp.on('Tracing.dataCollected', (e) => eventos.push(...e.value));
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'devtools.timeline.frame', 'disabled-by-default-devtools.timeline.frame', 'blink.user_timing', 'toplevel'] } });
    await p.evaluate(() => performance.mark('zero'));
    const zero = await p.evaluate(() => performance.getEntriesByName('zero')[0].startTime);
    // em arrancos, como quem lê
    const [x, y] = [viewport.width / 2, viewport.height * 0.6];
    const fim = process.env.ATE ? trechos[+process.env.ATE][2] : trechos.at(-1)[2];
    for (let i = 0; i < 200; i++) {
      const agora = await p.evaluate(() => scrollY);
      if (agora >= fim - 4) break;
      // o sítio já é medido em medir.mjs: aqui se passa por ele mais depressa
      const noSitio = agora > trechos[5][1] + 1500 && agora < trechos[5][2] - 2500;
      if (gesto === 'touch') {
        // um arrasto e a inércia que ele deixa
        const anda = noSitio ? 620 : passo * 0.4;
        const toque = (type, dy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: viewport.height * 0.85 - dy }] });
        await toque('touchStart', 0);
        for (let k = 1; k <= 9; k++) (await toque('touchMove', (anda * k) / 9), await espera(14));
        await toque('touchEnd');
        await espera(noSitio ? 250 : 420);
      }
      else for (let k = 0; k < 4; k++) (await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x + i, y, deltaX: 0, deltaY: noSitio ? 400 : 100 }), await espera(45));
    }
    await espera(300);
    const quadros = await p.evaluate(() => window.__q);
    const pronto = new Promise((ok) => cdp.once('Tracing.tracingComplete', ok));
    await cdp.send('Tracing.end');
    await pronto;
    const marca = eventos.find((e) => e.name === 'zero');
    const pid = marca.pid;
    const linha = marca.tid;
    const ms = (ts) => (ts - marca.ts) / 1000 + zero;
    const onde = (t) => {
      let [a, b] = [0, quadros.length - 1];
      while (a < b) {
        const m = (a + b) >> 1;
        if (quadros[m][0] < t) a = m + 1;
        else b = m;
      }
      return quadros[a][1];
    };
    const doTrecho = (y) => trechos.findIndex(([, a, b]) => y >= a && y < b);
    const T = trechos.map(() => ({ n: 0, tempo: 0, lentos: 0, pior: 0, perdidos: 0, caiu: 0, estilo: 0, layout: 0, pintura: 0, script: 0, longas: [], cena: [], carga: [] }));
    for (let i = 1; i < quadros.length; i++) {
      const o = T[doTrecho(quadros[i][1])];
      const d = quadros[i][0] - quadros[i - 1][0];
      if (!o) continue;
      o.n++;
      o.tempo += d;
      if (d > 25) o.lentos++;
      o.pior = Math.max(o.pior, d);
    }
    // quanto trabalho coube em cada quadro
    const tarefas = eventos.filter((e) => e.pid === pid && e.tid === linha && e.ph === 'X' && /RunTask/.test(e.name)).sort((a, b) => a.ts - b.ts || b.dur - a.dur);
    let livre = 0;
    let qi = 1;
    let soma = 0;
    for (const e of tarefas) {
      if (e.ts < livre) continue;
      livre = e.ts + e.dur;
      const t = ms(e.ts);
      while (qi < quadros.length && t > quadros[qi][0]) {
        T[doTrecho(quadros[qi][1])]?.carga.push(soma);
        soma = 0;
        qi++;
      }
      soma += e.dur / 1000;
    }
    // o ritmo das cenas 3D, cada uma na sua linha
    const cenas = {};
    for (const e of eventos) if (e.pid === pid && e.tid !== linha && e.name === 'FireAnimationFrame') (cenas[e.tid] ??= []).push(ms(e.ts));
    for (const c of Object.values(cenas)) {
      c.sort((a, b) => a - b);
      for (let i = 1; i < c.length; i++) if (c[i] - c[i - 1] < 400) T[doTrecho(onde(c[i]))]?.cena.push(c[i] - c[i - 1]);
    }
    for (const e of eventos) {
      if (e.pid !== pid) continue;
      if (e.name === 'DroppedFrame') T[doTrecho(onde(ms(e.ts)))] && T[doTrecho(onde(ms(e.ts)))].perdidos++;
      if (e.tid !== linha || e.ph !== 'X') continue;
      const o = T[doTrecho(onde(ms(e.ts)))];
      if (!o) continue;
      if (TIPOS[e.name] && (e.name !== 'FunctionCall' && e.name !== 'EventDispatch')) o[TIPOS[e.name]] += e.dur / 1000;
      if (/RunTask|RunTask$/.test(e.name) && e.dur > 30000) o.longas.push(Math.round(e.dur / 1000) + 'ms@' + Math.round(onde(ms(e.ts))));
    }
    console.log(`\n${nome}${RODADAS > 1 ? ' ' + (rodada + 1) : ''}`.padEnd(26) + '  fps  lentos  pior  caídos | trabalho: médio   p95  pior  pesados | cena 3D: fps  pior |  ms por quadro: script estilo layout pintura | tarefas longas');
    trechos.forEach(([q], i) => {
      const o = T[i];
      const m = (k) => (o[k] / o.n).toFixed(1).padStart(7);
      console.log(q.padEnd(24), ((1000 * o.n) / o.tempo).toFixed(0).padStart(5), `${o.lentos}/${o.n}`.padStart(8), o.pior.toFixed(0).padStart(5), String(o.perdidos).padStart(6), ' |', ...((c) => [c.length ? c.reduce((a, b) => a + b) / c.length : 0, c[Math.floor(c.length * 0.95)] ?? 0, c.at(-1) ?? 0].map((v, i) => v.toFixed(1).padStart(i ? 5 : 14)))(o.carga.sort((a, b) => a - b)), `${o.carga.filter((v) => v > 4).length}`.padStart(8), ' |', (o.cena.length > 5 ? `${((1000 * o.cena.length) / o.cena.reduce((a, b) => a + b)).toFixed(0)}  ${Math.max(...o.cena).toFixed(0)}` : '-').padStart(18), ' | '.padEnd(17), m('script'), m('estilo'), m('layout'), m('pintura'), ' |', o.longas.slice(0, 6).join(' '));
    });
    if (erros.length) console.log('erros:', erros.join(' / '));
    await p.close();
  }
await nav.close();
