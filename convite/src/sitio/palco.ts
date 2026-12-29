import { BackSide, CircleGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, type Object3D, PCFShadowMap, PerspectiveCamera, PointLight, PMREMGenerator, Scene, SphereGeometry, Vector3, WebGLRenderer } from 'three';
import { SEM_REFLEXO, lago } from './agua';
import { compilar, respiro } from './compilar';
import { PARADAS, curva } from './caminho';
import { ceu } from './ceu';
import { arredores, cordoes, entrada, pavilhao, ponte, porta } from './construcoes';
import { criarFios } from './lampadas';
import { criarLente } from './lente';
import { acertarClima } from './luz';
import { NA_PONTE, NO_CAMINHO, NO_SALAO, PISO, SALAO, ida } from './mapa';
import { U } from './materiais';
import { MESA, mesaY, mesas } from './mesa';
import { ar, beira, petalas } from './vida';
import { criarFlores, guirlandas } from './flores';
import { arvores, capim } from './plantas';
import { VIAGEM } from './roteiro';
import { salao } from './salao';
import { caminho, serra, solo } from './terreno';
import { ruidos } from './texturas';

export type Palco = Awaited<ReturnType<typeof montar>>;
export type Medida = { largura: number; altura: number; dpr: number };
export type Opcoes = Medida & { /** o cartão com o nome, já desenhado */ cartao: CanvasImageSource; leve: boolean; aoQuebrar?: () => void };
const BRANCO = new Color('#ffffff');
const suave = (a: number, b: number, v: number) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** o que metal, louça e vidro refletem: um céu escuro com pontos de luz quente */
function reflexo(r: WebGLRenderer) {
  const s = new Scene();
  const m = (cor: string, f: number) => new MeshBasicMaterial({ color: new Color(cor).multiplyScalar(f), side: BackSide });
  s.add(new Mesh(new SphereGeometry(20), m('#8fb3d9', 0.35)));
  const chao = new Mesh(new CircleGeometry(19, 24).rotateX(Math.PI / 2).translate(0, -4, 0), m('#e8dcc6', 0.5));
  s.add(chao);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const h = 1 + (i % 6) * 1.6;
    const l = new Mesh(new SphereGeometry(0.42 + (i % 3) * 0.3, 8, 8), new MeshBasicMaterial({ color: new Color('#ffd49a').multiplyScalar(9) }));
    l.position.set(Math.cos(a) * 11, h, Math.sin(a) * 11);
    s.add(l);
  }
  const g = new PMREMGenerator(r);
  const t = g.fromScene(s, 0.02).texture;
  g.dispose();
  return t;
}

/** monta o sítio aos poucos, para a página não travar enquanto isso */
export async function montar(tela: HTMLCanvasElement | OffscreenCanvas, { cartao, leve, aoQuebrar, ...m0 }: Opcoes) {
  // a tela só recebe a imagem pronta: quem suaviza as bordas e guarda a profundidade é a lente
  const r = new WebGLRenderer({ canvas: tela, antialias: false, depth: false, powerPreference: 'high-performance' });
  const lente = criarLente(r, leve);
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFShadowMap;
  r.shadowMap.autoUpdate = false;
  r.info.autoReset = false;
  r.debug.checkShaderErrors = import.meta.env.DEV;
  U.tRuido.value = ruidos();
  const q = leve ? 0.42 : 0.72;
  const cena = new Scene();
  const cam = new PerspectiveCamera(42, 1, 0.08, 1400);
  cam.layers.enable(SEM_REFLEXO);

  const fios = criarFios();
  const flor = criarFlores(leve);
  const morros = serra();
  const abobada = ceu(r, leve);
  cena.add(abobada.malha, morros);
  const agua = lago(leve ? 448 : 720);
  await respiro();
  const chaoVerde = solo(leve ? 170 : 220);
  const trilha = caminho();
  cena.add(chaoVerde, trilha);
  await respiro();
  cena.add(ponte(fios, flor), entrada(fios), pavilhao(fios, flor), arredores(), cordoes(fios), beira(q));
  const portas = porta();
  cena.add(portas.malha);
  await respiro();
  const jantar = mesas(fios, flor, cartao, q, reflexo(r));
  cena.add(jantar.malha);
  guirlandas(flor);
  const casa = salao(flor, fios, agua.espelho);
  cena.add(casa.fora, casa.dentro);
  const verde = arvores(q);
  const { malha: flores, chegar: florir } = flor.malha();
  cena.add(flores);
  // miudezas que ninguém nota no espelho d'água
  for (const g of [flores, jantar.malha]) g.traverse((o) => o.layers.set(SEM_REFLEXO));
  await respiro();
  cena.add(verde);
  await respiro();
  const gramado = capim(q);
  cena.add(gramado.malha);
  const px = { value: 900 };
  cena.add(fios.malha(px));
  const caindo = petalas(leve);
  const noAr = ar(leve, px);
  cena.add(caindo, noAr.malha);
  cena.add(agua.malha);
  /** dentro do salão nada disso se vê: nem chega a ser desenhado */
  const lado_de_fora = cena.children.filter((o) => ![flores, jantar.malha, casa.fora, casa.dentro, noAr.malha].includes(o as never));
  // do que está na frente para o que está atrás: o que fica escondido nem chega a ser pintado
  const ordem: [Object3D, number][] = [[gramado.malha, 1], [verde, 2], [trilha, 3], [chaoVerde, 4], [agua.malha, 5], [morros, 8]];
  for (const [o, n] of ordem) o.traverse((f) => (f.renderOrder = n));

  // luzes
  const hemi = new HemisphereLight();
  const luz = new DirectionalLight();
  luz.castShadow = true;
  luz.shadow.mapSize.setScalar(leve ? 1024 : 2048);
  luz.shadow.radius = leve ? 1.6 : 2.2;
  luz.shadow.bias = -0.0006;
  luz.shadow.normalBias = 0.05;
  const S = leve ? 25 : 32;
  Object.assign(luz.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 190 });
  luz.shadow.camera.layers.enable(SEM_REFLEXO);
  // contraluz pede um preenchimento suave do lado de quem olha
  const enche = new DirectionalLight();
  enche.position.set(26, 40, 60);
  cena.add(hemi, luz, luz.target, enche);
  const quente = (x: number, y: number, z: number, d: number, cor = '#ffb56b') => {
    const l = new PointLight(cor, 0, d, 1.7);
    l.position.set(x, y, z);
    cena.add(l);
    return l;
  };
  const pontos = [
    [quente(0, PISO + 2.7, 0, 26), 60],
    [quente(NA_PONTE.x, 3.1, 20.4, 15), 20],
    [quente(ida(NO_CAMINHO, 0, 39)[0], 3.4, ida(NO_CAMINHO, 0, 39)[1], 13), 13],
    [quente(-9.5, 4.2, 47.5, 19), 34],
    [quente(MESA.x + 0.2, mesaY() + 0.5, MESA.z + 0.42, 3, '#ffd3a4'), 0.42],
  ] as const;

  /** quando a câmera deixa as mesas para trás, as lâmpadas de ponto mudam para o salão: [quando, onde, cor, força, alcance] */
  const noSalao = (x: number, y: number, z: number) => new Vector3(ida(NO_SALAO, x, z)[0], SALAO.y + y, ida(NO_SALAO, x, z)[1]);
  const FESTA = [
    [10.2, noSalao(0, 2.7, 3), '#7f9dff', 30, 13],
    [10.2, noSalao(0, 2, 20.2), '#ffb98a', 9, 14],
    [10.2, noSalao(0, 2.3, -6.4), '#ffb56b', 22, 15],
    [11.55, noSalao(-5.7, 2.2, 1.3), '#ffb56b', 13, 10],
  ] as const;
  const casaDeles = pontos.map(([l]) => ({ onde: l.position.clone(), cor: l.color.clone(), alcance: l.distance }));
  let deDentro = false;

  const alvo = { p: 0 };
  const olho = new Vector3();
  const mira = new Vector3();
  const foco = new Vector3(1e6, 0, 0);
  const solAnt = new Vector3();
  const novo = new Vector3();
  let ultimo = -1;
  /** onde a câmera está; persegue `alvo.p` para a viagem deslizar mesmo quando a rolagem chega aos trancos */
  let atual = 0;
  let foco_ = 20;
  let raios = 0;
  /** o que o aparelho já pediu para poupar: 1 = desfoque, 2 = raios e espelho mais espaçado */
  let economia = 0;
  let { largura, altura } = m0;
  let dpr = 1;
  const teto = Math.min(m0.dpr, leve ? 1.5 : 1.75);
  const pan = { x: 0, y: 0, ax: 0, ay: 0 };

  /** com a viagem parada, a nitidez é a máxima que não prende a placa de vídeo */
  let repouso = false;
  let calmo = teto;

  function medir() {
    r.setPixelRatio(teto);
    r.setSize(largura, altura, false);
    lente.medir(largura * teto, altura * teto);
    cam.aspect = largura / altura;
    ultimo = -1;
    acertarNitidez();
  }
  /** muda só a parte do quadro que se usa: não recria nada, então não engasga */
  function acertarNitidez() {
    const d = repouso ? calmo : dpr;
    lente.nitidez(d / teto);
    px.value = casa.px.value = altura * d;
  }

  function posicionar(p: number) {
    const u = p * VIAGEM;
    const k = (f: (x: (typeof PARADAS)[number]) => number) => curva(u, f);
    const emPe = cam.aspect < 1;
    const de = (i: number) => k((x) => ((emPe && x.alto?.de) || x.de)[i]);
    const para = (i: number) => k((x) => ((emPe && x.alto?.para) || x.para)[i]);
    olho.set(de(0), de(1), de(2));
    mira.set(para(0), para(1), para(2));
    // de perto do cartão até ele tomar a tela
    const fim = PARADAS[PARADAS.length - 2].u;
    let fov = emPe ? 64 : 42;
    if (u > fim) {
      const a = PARADAS[PARADAS.length - 2];
      const t = (u - fim) / (VIAGEM - fim);
      const y = mesaY() + 0.047;
      const z = MESA.z + 0.415;
      const larg = 0.15;
      // distância em que o papel cobre a tela inteira
      const alt = Math.tan((fov * Math.PI) / 360) * 2;
      const perto = Math.max(cam.near * 1.08, Math.min((larg * 0.86) / (alt * cam.aspect), (larg * 0.625 * 0.8) / alt));
      const longe = emPe ? 0.4 : 0.38;
      const d = longe * (perto / longe) ** suave(0.74, 1, t);
      const s = suave(0, 0.5, t);
      const n = 0.3 * 0.95;
      novo.set(MESA.x, y + Math.sin(n) * d + 0.07 * (1 - suave(0.74, 0.97, t)), z + Math.cos(n) * d);
      olho.set(a.de[0], a.de[1], a.de[2]).lerp(novo, s);
      mira.set(a.para[0], a.para[1], a.para[2]).lerp(novo.set(MESA.x, y + 0.045 * (1 - suave(0.74, 0.97, t)), z), suave(0, 0.4, t));
    }
    if (emPe) fov += 6 * (1 - suave(0.22, 1.76, u));
    cam.fov = fov;
    cam.position.copy(olho);
    cam.lookAt(mira);
    const solto = 1 - suave(13.75, 14, u);
    cam.rotateY(-pan.x * 0.05 * solto);
    cam.rotateX(-pan.y * 0.03 * solto);
    // com o celular em pé, o assunto sobe um pouco e deixa o pé da tela para o texto
    if (emPe) cam.setViewOffset(largura, altura, 0, altura * 0.075 * solto, largura, altura);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    jantar.papel.emissiveIntensity = 0.12 + 0.73 * suave(VIAGEM - 0.8, VIAGEM - 0.1, u);
    portas.abrir(suave(2.88, 3.72, u));
    portas.malha.updateMatrixWorld(true);
    const naMesa = u > 11.3;
    jantar.chegar(naMesa);
    florir(naMesa, olho);
    // a porta do salão se abre quando a gente chega perto, e a pista acende depois que a gente entra
    casa.abrir(suave(10.5, 11.25, u));
    casa.dentro.visible = u > 10.4;
    casa.acender(suave(11.75, 12.75, u));
    const agora = u > 11.62;
    if (agora !== deDentro) {
      deDentro = agora;
      for (const o of lado_de_fora) o.visible = !agora;
    }
    if (!agora) gramado.afinar(olho);
    caindo.visible = u < 6.5;
    noAr.momento(1 - suave(7.4, 8.4, u), suave(8.3, 9, u) * (1 - suave(10.4, 11, u)), suave(11.6, 12.1, u) * (1 - suave(13.3, 13.8, u)));

    const c = acertarClima(curva(u, (x) => x.hora));
    U.uSol.value.copy(c.dirSol);
    U.uSolCor.value.copy(c.sol).multiplyScalar(Math.max(c.solF, 0) * suave(-0.09, 0.03, c.dirSol.y));
    U.uNevoa.value.copy(c.horizonte).lerp(c.meio, 0.35);
    U.uNevoaSol.value.copy(c.brilho);
    U.uNevoaF.value = c.nevoa;
    U.uLampadas.value = c.lampadas;
    hemi.color.copy(c.ceu).lerp(BRANCO, 0.3 * (1 - c.lampadas));
    hemi.groundColor.copy(c.terra);
    hemi.intensity = c.ambF * 1.45;
    enche.color.copy(c.ceu);
    enche.intensity = c.ambF * 0.62;
    luz.color.copy(c.sol);
    luz.intensity = c.solF;
    // o céu ilumina o que está ao ar livre; a bruma se deita no lago quando o sol se vai
    U.uCeuF.value = agora ? 0 : 1;
    U.uBruma.value = 0.3 * suave(17.6, 19, curva(u, (x) => x.hora)) * (1 - suave(9.6, 10.6, u));
    raios = lente.tratar(suave(11.3, 11.95, u), suave(VIAGEM - 0.75, VIAGEM - 0.2, u)) * (agora ? 0 : 1);
    foco_ = Math.min(Math.max(olho.distanceTo(mira), 0.3), 30);
    pontos.forEach(([l, f], i) => {
      const festa = FESTA[i];
      const la = festa && u > festa[0];
      l.position.copy(la ? festa[1] : casaDeles[i].onde);
      l.distance = la ? festa[4] : casaDeles[i].alcance;
      if (la) l.color.set(festa[2]);
      else l.color.copy(casaDeles[i].cor);
      // a troca acontece com a luz apagada
      const troca = festa ? suave(0, 0.2, Math.abs(u - festa[0])) : 1;
      l.intensity = (la ? festa[3] : f) * troca * c.lampadas ** 1.5;
      l.updateMatrixWorld();
    });
    if (naMesa) pontos[4][0].intensity = 0.8;
    if (deDentro) {
      // lá dentro, a noite não entra: só as luzes da festa
      hemi.intensity *= 0.5;
      enche.intensity *= 0.35;
      luz.intensity = 0;
    }
    // a sombra acompanha a câmera e o sol, mas só é refeita quando um dos dois muda de verdade
    novo.copy(mira).sub(olho).setY(0).normalize().multiplyScalar(S * 0.5).add(olho);
    novo.set(Math.round(novo.x / 5) * 5, 0, Math.round(novo.z / 5) * 5);
    if (novo.distanceToSquared(foco) > 1 || c.dirLuz.angleTo(solAnt) > (leve ? 0.03 : 0.012)) {
      foco.copy(novo);
      solAnt.copy(c.dirLuz);
      luz.target.position.copy(foco);
      luz.position.copy(foco).addScaledVector(c.dirLuz, 95);
      luz.target.updateMatrixWorld();
      luz.updateMatrixWorld();
      r.shadowMap.needsUpdate = true;
    }
  }

  let volta = false;
  let espelhado = -1;
  /** o que aparece no piso da festa: só o salão, sem as flores e as louças */
  const foraDoPiso = cena.children.filter((o) => o !== casa.dentro && !('isLight' in o) && o !== luz.target);
  const viam = foraDoPiso.map(() => true);
  function refletirFesta() {
    foraDoPiso.forEach((o, i) => ((viam[i] = o.visible), (o.visible = false)));
    for (const o of casa.chaos) o.visible = false;
    agua.refletir(r, cena, cam, SALAO.y + 0.03, true, 0.5);
    foraDoPiso.forEach((o, i) => (o.visible = viam[i]));
    for (const o of casa.chaos) o.visible = true;
  }
  function desenhar(t: number, parado = true, dt = 0) {
    U.uTempo.value = t;
    if (casa.dentro.visible) casa.animar(t);
    r.info.reset();
    // no caminho e à mesa quase não se vê água: o espelho descansa
    const u = atual * VIAGEM;
    // o espelho é refeito um quadro sim, outro não, e descansa quando a sombra está sendo refeita: como ele guarda de
    // onde foi visto, a água continua no lugar certo e ninguém percebe
    // o do piso da festa, que é borrado pela cera, espera ainda mais
    const naFesta = u > 9.9;
    const espera = economia > 1 ? 0.075 : naFesta ? 0.044 : 0.05;
    const descansa = !parado && ((volta = !volta) || naFesta || r.shadowMap.needsUpdate) && t - espelhado < espera;
    if (!descansa) {
      const lagoVisto = (u < 1.87 || u > 2.75) && u < 9.9;
      if (lagoVisto) agua.refletir(r, cena, cam);
      else if (casa.dentro.visible && u < 14.3) refletirFesta();
      espelhado = t;
    }
    r.setRenderTarget(lente.alvo);
    r.render(cena, cam);
    lente.revelar(cam, foco_, raios, parado ? 0 : dt, economia);
  }

  // laço: só roda com a cena na tela
  let quadro = 0;
  let ativo = false;
  let antes = 0;
  let corridos = 0;
  const ritmo: number[] = [];
  const tempos: number[] = [];
  /** o ritmo da página, que ela mesma conta: aqui os quadros podem sair em dia com a página já engasgando */
  let daPagina = 0;
  /** ritmo antes de baixar a nitidez, a nitidez que se tinha, e quantas vezes baixar não adiantou */
  let teste: { m: number; dpr: number; emVao: number } | null = null;
  let firme = false;
  let apertou = false;
  let folgados = 0;
  let imoveis = 0;
  /** o tempo da cena só corre com ela ligada: ao ganhar vida, o vento continua de onde o quadro parado estava */
  let relogio = 0;
  function passo(agora: number) {
    if (!ativo) return;
    quadro = requestAnimationFrame(passo);
    const dt = agora - antes;
    antes = agora;
    // os primeiros quadros depois de ligar não contam: são os de chegada
    if (dt < 1000 && ritmo.push(dt) > 4000) ritmo.shift();
    const falta = alvo.p - atual;
    // um salto (um link do menu) não é viagem: chega de uma vez
    if (Math.abs(falta) * VIAGEM > 1.6 || Math.abs(falta) * VIAGEM < 0.0004) {
      if (Math.abs(falta) * VIAGEM > 1.6) lente.saltar();
      atual = alvo.p;
    } else atual += falta * (1 - Math.exp(-Math.min(dt, 100) / 55));
    imoveis = atual === ultimo ? imoveis + 1 : 0;
    if (imoveis > 24 !== repouso) {
      repouso = !repouso;
      if (dpr < calmo) acertarNitidez();
      tempos.length = 0;
      corridos = 0;
    }
    if (++corridos > 12 && dt < 200 && !repouso) tempos.push(dt);
    if (tempos.length >= 24) {
      // se o aparelho não acompanha, perde um pouco de nitidez enquanto anda, antes de perder fluidez
      const m = Math.max(tempos.reduce((a, b) => a + b) / tempos.length, daPagina);
      daPagina = 0;
      const iguais = tempos.filter((d) => Math.abs(d - m) < 3).length > tempos.length * 0.85;
      tempos.length = 0;
      if (firme) {
        // já se sabe que baixar a nitidez não ajuda este aparelho
      } else if (teste && m > teste.m * 0.97 && ++teste.emVao > 2) {
        // três vezes e não adiantou (uma só não prova nada: o trecho seguinte pode ser mais pesado). Se os quadros
        // saem todos iguais, é o aparelho que se limita, como o iPhone poupando bateria: a nitidez volta
        if (iguais) dpr = teste.dpr;
        firme = true;
        acertarNitidez();
      } else if (m > 18.2 && dpr > 0.75) {
        apertou = true;
        if (!teste || m <= teste.m * 0.97) teste = { m, dpr, emVao: 0 };
        // muito abaixo do ritmo, o corte é maior: chegar logo é melhor do que ir aos trancos
        dpr = Math.max(0.75, dpr * Math.min(0.9, Math.max(0.7, Math.sqrt(15 / m))));
        // o desfoque e os raios são os primeiros a sair: fluidez vem antes
        economia = Math.min(economia + 1, 2);
        acertarNitidez();
      } else if (m <= 18.2) {
        teste = null;
        // sobrou folga: a cronometragem do começo foi tímida, e a nitidez sobe aos poucos até o primeiro sinal de aperto
        if (!apertou && dpr < teto && ++folgados > 1) {
          folgados = 0;
          dpr = Math.min(teto, dpr * 1.12);
          calmo = Math.max(calmo, dpr);
          acertarNitidez();
        }
      }
    }
    pan.x += (pan.ax - pan.x) * 0.05;
    pan.y += (pan.ay - pan.y) * 0.05;
    if (atual !== ultimo || Math.abs(pan.ax - pan.x) + Math.abs(pan.ay - pan.y) > 0.0005) {
      ultimo = atual;
      posicionar(atual);
    }
    relogio += Math.min(dt, 100) / 1000;
    desenhar(relogio, false, dt);
  }
  /**
   * Antes de aparecer, a cena se cronometra em dois pontos pesados da viagem, com a
   * nitidez cheia e com metade, e já começa na que este aparelho aguenta, em vez de
   * descobrir isso aos trancos no meio da rolagem.
   */
  async function calibrar() {
    const gl = r.getContext();
    const ponto = new Uint8Array(4);
    const cronometrar = async (k: number) => {
      lente.nitidez(k);
      let melhor = Infinity;
      for (let i = 0; i < 4; i++) {
        await respiro();
        const t = performance.now();
        desenhar(20 + i);
        // ler um ponto obriga a placa a terminar o quadro
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, ponto);
        if (i) melhor = Math.min(melhor, performance.now() - t);
      }
      return melhor;
    };
    let cabe = 1;
    let parada = 1;
    for (const u of leve ? [0.3, 2.1, 13.8] : [2.1, 13.8]) {
      posicionar(u / VIAGEM);
      const [cheia, meia] = [await cronometrar(1), await cronometrar(0.5)];
      // o tempo é uma parte fixa mais uma que cresce com os pontos pintados
      const area = Math.max((cheia - meia) / 0.75, 0.01);
      const ate = (ms: number) => Math.sqrt(Math.max(ms - (cheia - area), 0.5) / area);
      cabe = Math.min(cabe, ate(17));
      parada = Math.min(parada, ate(30));
    }
    dpr = Math.max(teto * cabe, Math.min(0.75, teto));
    calmo = Math.max(teto * parada, dpr);
    pousar();
  }
  /** deixa pronto, na nitidez cheia, o quadro parado do começo da viagem */
  function pousar() {
    atual = ultimo = 0;
    imoveis = 25;
    repouso = true;
    acertarNitidez();
    posicionar(0);
    desenhar(relogio);
  }
  const perdeu = (e: Event) => {
    e.preventDefault();
    ativo = false;
    aoQuebrar?.();
  };
  tela.addEventListener('webglcontextlost', perdeu);

  dpr = teto;
  medir();
  // nada no sítio muda de lugar, fora as portas e o sol: as posições são calculadas uma vez só
  cena.updateMatrixWorld(true);
  cena.matrixWorldAutoUpdate = false;
  posicionar(0);
  // a lente e o espelho usam a mesma versão de cada material, então é uma vez só
  r.setRenderTarget(lente.alvo);
  await compilar(r, cena, cam, leve ? 4 : 8);
  await lente.preparar();
  await respiro();
  // manda tudo para a placa de vídeo agora, aos poucos: sem isso, cada coisa engasgava a rolagem ao aparecer pela primeira vez
  const partes = cena.children.filter((o) => !('isLight' in o) && o !== luz.target);
  const vista = new Map(partes.map((o) => [o, o.visible]));
  const some = (o: Object3D) => o.children.filter((f) => !f.visible);
  lente.nitidez(0.1);
  r.setRenderTarget(lente.alvo);
  for (const o of partes) {
    for (const x of partes) x.visible = x === o;
    const escondidos = some(o);
    for (const f of escondidos) f.visible = true;
    const cortes: Object3D[] = [];
    o.traverse((f) => f.frustumCulled && (cortes.push(f), (f.frustumCulled = false)));
    r.render(cena, cam);
    for (const f of cortes) f.frustumCulled = true;
    for (const f of escondidos) f.visible = false;
    await respiro();
  }
  for (const [o, v] of vista) o.visible = v;
  r.setRenderTarget(null);
  acertarNitidez();
  r.shadowMap.needsUpdate = true;
  desenhar(0);
  await calibrar();

  return {
    ir: (p: number) => (alvo.p = p),
    aperto: (m: number) => void (daPagina = m),
    olhar: (x: number, y: number) => ((pan.ax = x), (pan.ay = y)),
    medir(l: number, a: number) {
      largura = l;
      altura = a;
      medir();
    },
    /** quanto durou cada um dos últimos quadros, em ms, e a nitidez atual */
    ritmo: () => ({ quadros: ritmo.splice(0), dpr, calmo }),
    ligar(sim: boolean) {
      if (sim === ativo) return;
      ativo = sim;
      tempos.length = 0;
      corridos = 0;
      if (sim) {
        lente.saltar();
        atual = alvo.p;
        antes = performance.now();
        quadro = requestAnimationFrame(passo);
      } else {
        cancelAnimationFrame(quadro);
        if (alvo.p === 0) pousar();
      }
    },
    /** um quadro parado, para fotografar a cena */
    fotografar(p: number, t = 20) {
      if (dpr < teto) {
        dpr = calmo = teto;
        acertarNitidez();
      }
      alvo.p = atual = ultimo = p;
      posicionar(p);
      desenhar(t);
    },
    info: () => r.info.render,
    miolo: { r, cena, cam, agua, pontos, lente },
    largar() {
      ativo = false;
      cancelAnimationFrame(quadro);
      tela.removeEventListener('webglcontextlost', perdeu);
      agua.largar();
      abobada.largar();
      lente.largar();
      cena.traverse((o) => {
        const m = o as unknown as { geometry?: { dispose(): void } };
        m.geometry?.dispose();
      });
      r.dispose();
    },
  };
}
