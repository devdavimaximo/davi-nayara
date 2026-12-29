import {
  BackSide,
  CanvasTexture,
  CircleGeometry,
  Color,
  BufferAttribute,
  CylinderGeometry,
  Group,
  HalfFloatType,
  LatheGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PMREMGenerator,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { compilar } from '../sitio/compilar';
import { ABRE, TRILHO, raioAberto, vao, versoEm } from '../lib/alianca';

export type Medida = { largura: number; altura: number; dpr: number };
export type Opcoes = Medida & { /** o que está gravado em cada uma: a da frente e a de trás */ gravacoes: CanvasImageSource[]; leve: boolean; aoQuebrar?: () => void };
export type Palco = Awaited<ReturnType<typeof montar>>;

/** o tamanho de cada uma: a dele, na frente, com o nome dela; a dela, atrás, com o nome dele */
const AROS = [20, 9];
/** no Brasil, o número do aro mais 40 dá a volta de dentro, em milímetros: é a proporção de verdade entre as duas */
const ESCALA = AROS.map((n) => (n + 40) / (AROS[0] + 40));
/** raio de dentro e de fora da maior, e largura de cada uma */
const DENTRO = 1;
const FORA = 1.125;
const LARGURA = [0.6, 0.46];
/** a de trás fica a esta distância da primeira */
const Z = [0, -2.7];
/** de pé na água: a altura do centro de cada uma */
const CENTRO = ESCALA.map((e) => FORA * e - 0.025);
/** a linha que passa pelo centro das duas: a menor fica mais baixa, e é por esta linha que a câmera as vê uma dentro da outra */
const eixoEm = (z: number) => CENTRO[0] + ((z - Z[0]) * (CENTRO[1] - CENTRO[0])) / (Z[1] - Z[0]);
/** a borda mais funda da segunda aliança: é o vão por onde o calendário se abre */
const FUNDO = Z[1] - LARGURA[1] / 2;

const suave = (a: number, b: number, v: number) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** quando cada uma sai da água */
const SOBE = [
  [0.8, 1.85],
  [2.0, 2.95],
];

/** o caminho da câmera: [quando, de onde (x, y, z), para onde (x, y, z), quanto o assunto anda para a direita] */
const CAMINHO = [
  [0.4, -3.9, 2.0, 9.4, 0, 0.75, -1.1, 0.17],
  [1.9, -4.1, 2.2, 7.4, 0, 0.9, -1.1, 0.17],
  [3.2, -0.42, 3.1, 4.55, 0, 0.7, 0, 0.17],
];
/** a mesma viagem com as paradas ligadas por uma curva, sem trancos */
function curva(v: number, k: number[][], i: number) {
  if (v <= k[0][0]) return k[0][i];
  const u = k.length - 1;
  if (v >= k[u][0]) return k[u][i];
  let a = 0;
  while (v > k[a + 1][0]) a++;
  const inc = (n: number) => (n <= 0 || n >= u ? 0 : (k[n + 1][i] - k[n - 1][i]) / (k[n + 1][0] - k[n - 1][0]));
  const d = k[a + 1][0] - k[a][0];
  const t = (v - k[a][0]) / d;
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * k[a][i] + (t3 - 2 * t2 + t) * d * inc(a) + (3 * t2 - 2 * t3) * k[a + 1][i] + (t3 - t2) * d * inc(a + 1);
}

/** o que o ouro reflete: um estúdio claro sobre a água, com janelas de luz e faixas escuras que desenham o metal */
function estudio(r: WebGLRenderer) {
  const s = new Scene();
  s.add(
    new Mesh(
      new SphereGeometry(10, 64, 32),
      new ShaderMaterial({
        side: BackSide,
        vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        // as bordas são macias, como as de um difusor: é isso que faz o reflexo parecer metal, e não plástico
        fragmentShader: /* glsl */ `
          varying vec3 vD;
          float janela(vec3 d, float az, float el, vec2 tam, float b){
            float a = atan(d.x, d.z) - az; a = abs(atan(sin(a), cos(a)));
            float e = abs(asin(clamp(d.y, -1.0, 1.0)) - el);
            return smoothstep(tam.x + b, tam.x - b, a) * smoothstep(tam.y + b, tam.y - b, e);
          }
          void main(){
            vec3 d = normalize(vD);
            vec3 c = mix(vec3(0.60, 0.68, 0.78), vec3(0.92, 0.94, 0.95), smoothstep(-0.1, 0.7, d.y));
            c = mix(c, mix(vec3(0.62, 0.70, 0.80), vec3(0.20, 0.30, 0.44), smoothstep(-0.05, -0.9, d.y)), smoothstep(0.06, -0.12, d.y));
            // faixas escuras
            c *= 1.0 - 0.86 * janela(d, 0.62, 0.3, vec2(0.13, 0.75), 0.12);
            c *= 1.0 - 0.8 * janela(d, -0.42, 0.35, vec2(0.10, 0.7), 0.1);
            c *= 1.0 - 0.78 * janela(d, -2.2, 0.2, vec2(0.34, 0.6), 0.25);
            c *= 1.0 - 0.6 * janela(d, 2.5, 0.1, vec2(0.25, 0.5), 0.2);
            c *= 1.0 - 0.45 * smoothstep(0.16, 0.0, abs(d.y + 0.03));
            // janelas de luz
            c += vec3(1.0, 0.985, 0.95) * 4.6 * janela(d, -1.1, 0.42, vec2(0.34, 0.42), 0.16);
            c += vec3(0.95, 0.98, 1.0) * 3.0 * janela(d, 1.35, 0.38, vec2(0.2, 0.46), 0.14);
            c += vec3(1.0, 0.98, 0.95) * 3.4 * smoothstep(0.80, 0.97, d.y);
            c += vec3(1.0) * 1.8 * janela(d, 3.1, 0.3, vec2(0.5, 0.16), 0.14);
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    ),
  );
  const g = new PMREMGenerator(r);
  const t = g.fromScene(s, 0.01).texture;
  g.dispose();
  return t;
}

/** o corte de uma aliança: por dentro quase reta, por fora levemente abaulada, cantos macios */
function perfil(larg: number, e: number) {
  const m = larg / 2;
  const [dentro, fora, q, bojo] = [DENTRO * e, FORA * e, 0.045 * e, 0.035 * e];
  const p: Vector2[] = [];
  const arco = (cx: number, cy: number, a0: number, a1: number, n: number) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      p.push(new Vector2(cx + Math.cos(a) * q, cy + Math.sin(a) * q));
    }
  };
  arco(dentro + q, -m + q, Math.PI, Math.PI * 1.5, 8);
  const borda = fora - bojo;
  arco(borda - q, -m + q, Math.PI * 1.5, Math.PI * 1.92, 8);
  for (let i = 1; i < 20; i++) {
    const y = (-1 + (2 * i) / 20) * (m - q * 0.7);
    p.push(new Vector2(borda + bojo * Math.sqrt(Math.max(1 - (y / m) ** 2, 0)), y));
  }
  arco(borda - q, m - q, Math.PI * 0.08, Math.PI * 0.5, 8);
  arco(dentro + q, m - q, Math.PI * 0.5, Math.PI, 8);
  p.push(p[0].clone());
  return p;
}

export async function montar(tela: HTMLCanvasElement | OffscreenCanvas, { gravacoes, leve, aoQuebrar, ...m0 }: Opcoes) {
  const r = new WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = NeutralToneMapping;
  r.debug.checkShaderErrors = import.meta.env.DEV;
  r.setClearColor('#fafaf8', 1);
  // debaixo d'água nada aparece, nem na tela nem no espelho
  r.clippingPlanes = [new Plane(new Vector3(0, 1, 0), 0.004)];
  const cena = new Scene();
  const cam = new PerspectiveCamera(30, 1, 0.05, 90);
  const luz = estudio(r);

  const ouro = new MeshStandardMaterial({ color: '#e2ba80', metalness: 1, roughness: 0.12, envMap: luz, vertexColors: true });
  const aneis = LARGURA.map((larg, i) => {
    const g = new Group();
    const e = ESCALA[i];
    const dentro = DENTRO * e;
    const forma = new LatheGeometry(perfil(larg, e), leve ? 144 : 224).rotateX(Math.PI / 2);
    // por dentro, ouro reflete ouro: a cor fica mais funda
    const p = forma.attributes.position;
    const cores = new Float32Array(p.count * 3);
    for (let n = 0; n < p.count; n++) {
      const fundo = 1 - suave(dentro, dentro + 0.045 * e, Math.hypot(p.getX(n), p.getY(n)));
      cores.set([1 - 0.1 * fundo, 1 - 0.24 * fundo, 1 - 0.42 * fundo], n * 3);
    }
    forma.setAttribute('color', new BufferAttribute(cores, 3));
    const corpo = new Mesh(forma, ouro);
    const mapa = new CanvasTexture(gravacoes[i] as HTMLCanvasElement);
    mapa.colorSpace = SRGBColorSpace;
    mapa.anisotropy = 8;
    // na parede de dentro, embaixo, de pé para quem olha pela frente
    const alt = larg * 0.6;
    const arco = (alt * 8) / dentro;
    const faixa = new CylinderGeometry(dentro - 0.002, dentro - 0.002, alt, 64, 1, true, -arco / 2, arco).rotateX(Math.PI / 2);
    const uv = faixa.attributes.uv;
    for (let n = 0; n < uv.count; n++) uv.setY(n, 1 - uv.getY(n));
    const letra = new Mesh(
      faixa,
      new MeshBasicMaterial({ map: mapa, transparent: true, side: BackSide, depthWrite: false, opacity: 0.9 }),
    );
    letra.renderOrder = 3;
    g.add(corpo, letra);
    g.position.z = Z[i];
    cena.add(g);
    return g;
  });

  // a luz que se acende no fim das duas, antes de o calendário tomar o lugar dela
  const claridade = new Mesh(new CircleGeometry(DENTRO * ESCALA[1] * 1.02, 96), new MeshBasicMaterial({ color: '#fafaf8', toneMapped: false, transparent: true, opacity: 0 }));
  claridade.position.set(0, eixoEm(FUNDO), FUNDO + 0.03);
  claridade.renderOrder = 2;
  cena.add(claridade);

  // a água
  const alvo = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, samples: leve ? 2 : 4 });
  const matriz = new Matrix4();
  /** de onde partem as ondas: x, z, força */
  const fontes = Array.from({ length: 4 }, () => new Vector4());
  const tom = (h: string) => {
    const c = new Color(h).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
    return { value: new Vector3(c.r, c.g, c.b) };
  };
  const agua = new Mesh(
    new PlaneGeometry(160, 160).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { tEspelho: { value: alvo.texture }, uMatriz: { value: matriz }, uTempo: { value: 0 }, uNasce: { value: 0 }, uFontes: { value: fontes }, uBranco: tom('#fafaf8'), uClaro: tom('#cfe1f2'), uSerenity: tom('#a7c7e7'), uSuave: tom('#8fb3d9') },
      vertexShader: /* glsl */ `
        uniform mat4 uMatriz; varying vec4 vEsp; varying vec3 vMundo;
        void main(){ vec4 m = modelMatrix * vec4(position, 1.0); vMundo = m.xyz; vEsp = uMatriz * m; gl_Position = projectionMatrix * viewMatrix * m; }`,
      // as cores são as da paleta, já como aparecem na tela: o branco do horizonte é o mesmo da página
      fragmentShader: /* glsl */ `
        uniform sampler2D tEspelho; uniform float uTempo, uNasce; uniform vec4 uFontes[4];
        uniform vec3 uBranco, uClaro, uSerenity, uSuave; varying vec4 vEsp; varying vec3 vMundo;
        vec2 onda(vec2 p, vec2 d, float f, float v, float a){ return d * a * f * cos(dot(p, d) * f + uTempo * v); }
        vec3 naTela(vec3 c){
          #ifdef TONE_MAPPING
            c = toneMapping(c);
          #endif
          return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        }
        void main(){
          vec2 p = vMundo.xz;
          vec3 v = cameraPosition - vMundo; float dist = length(v); v /= dist;
          float perto = 1.0 / (1.0 + dist * 0.09);
          vec2 g = onda(p, vec2(0.86, 0.51), 1.1, 0.55, 0.012) + onda(p, vec2(-0.42, 0.91), 1.9, 0.8, 0.007) + onda(p, vec2(0.24, -0.97), 3.1, 1.1, 0.0036) + onda(p, vec2(-0.93, -0.36), 4.7, 1.5, 0.0018);
          for (int i = 0; i < 4; i++) {
            vec2 d = p - uFontes[i].xy; float r = length(d) + 0.001;
            g += d / r * uFontes[i].z * exp(-r * 0.62) * smoothstep(0.0, 0.3, r) * cos(r * 8.5 - uTempo * 3.4);
          }
          vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
          vec3 R = reflect(-v, N);
          float f = 0.06 + 0.94 * pow(1.0 - max(dot(N, v), 0.0), 3.0);
          vec3 ceu = mix(uBranco, uSerenity, smoothstep(0.06, 0.75, R.y));
          vec3 cor = mix(mix(uSerenity, uSuave, 0.7), ceu, clamp(0.25 + f, 0.0, 1.0));
          // a crista das ondas pega a luz da janela
          cor += (uBranco - cor) * smoothstep(0.05, 0.22, dot(N.xz, normalize(vec2(-0.6, 0.8)))) * 0.75;
          vec4 e = texture2D(tEspelho, vEsp.xy / vEsp.w + N.xz * vec2(0.16, 0.3) * perto);
          vec3 anel = naTela(e.rgb / max(e.a, 0.001));
          cor = mix(cor, mix(anel, uSerenity, 0.08), e.a * clamp(0.6 + f, 0.0, 0.94));
          cor = mix(cor, uBranco, smoothstep(6.0, 21.0, dist));
          gl_FragColor = vec4(mix(uBranco, cor, uNasce), 1.0);
        }`,
    }),
  );
  agua.renderOrder = 1;
  cena.add(agua);

  /** o versículo da página, que só existe aqui para se refletir na água */
  let verso: { malha: Mesh; x: number; y: number; w: number; h: number } | null = null;

  let { largura, altura } = m0;
  const teto = Math.min(m0.dpr, leve ? 1.6 : 2);
  let dpr = teto;
  let v = 0;
  const pan = { x: 0, y: 0, ax: 0, ay: 0 };
  const U = (agua.material as ShaderMaterial).uniforms;
  const mira = new Vector3();

  function medir() {
    r.setPixelRatio(dpr);
    r.setSize(largura, altura, false);
    const e = leve ? 0.6 : 0.75;
    alvo.setSize(Math.round(largura * dpr * e), Math.round(altura * dpr * e));
    cam.aspect = largura / altura;
  }

  function posicionar() {
    const emPe = largura < altura;
    const c = vao(largura, altura);
    cam.fov = emPe ? 40 : 30;
    const f = altura / 2 / Math.tan((cam.fov * Math.PI) / 360);
    // no eixo das duas, à distância em que o fundo da segunda tem o raio do vão
    const raio = raioAberto(c, Math.min(Math.max((v - TRILHO) / ABRE, 0), 1), largura, altura);
    const eixo = FUNDO + 0.045 + (f * DENTRO * ESCALA[1]) / (raio * 0.985);
    const k = suave(CAMINHO[2][0], TRILHO - 0.05, v);
    const de = [1, 2, 3].map((i) => curva(v, CAMINHO, i));
    const para = [4, 5, 6].map((i) => curva(v, CAMINHO, i));
    // em pé a tela é estreita: a mesma viagem, de mais longe
    const longe = 1.32 + 0.3 * suave(2, 3.1, v);
    if (emPe) for (let i = 0; i < 3; i++) de[i] = para[i] + (de[i] - para[i]) * longe;
    cam.position.set(de[0] * (1 - k), de[1] + (eixoEm(eixo) - de[1]) * k, de[2] + (eixo - de[2]) * k);
    mira.set(para[0] * (1 - k), para[1] + (eixoEm(FUNDO) - para[1]) * k, para[2] + (FUNDO - para[2]) * k);
    cam.lookAt(mira);
    const solto = 1 - suave(TRILHO - 0.9, TRILHO - 0.1, v);
    cam.rotateY(-pan.x * 0.03 * solto);
    cam.rotateX(-pan.y * 0.018 * solto);
    const lado = emPe ? 0 : curva(v, CAMINHO, 7) * (1 - k);
    cam.setViewOffset(largura, altura, -lado * largura, altura / 2 - c.y - (emPe ? 0.07 * altura * (1 - k) : 0), largura, altura);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    aneis.forEach((a, i) => {
      const [ini, fim] = SOBE[i];
      const s = suave(ini, fim, v);
      a.visible = v > ini;
      const fora = FORA * ESCALA[i];
      a.position.y = -fora - 0.05 + (CENTRO[i] + fora + 0.05) * s;
      // sai da água girando de leve, até ficar de frente para a outra
      a.rotation.y = (i ? 0.85 : -0.95) * (1 - suave(ini, fim + 0.75, v));
      // enquanto sobe, corta a água em dois pontos; parada, toca num só
      const y = a.position.y;
      const x = Math.sqrt(Math.max(fora * fora - y * y, 0));
      const mexe = Math.min(Math.max((v - ini) / 0.12, 0), 1) * (1 - 0.86 * suave(fim - 0.35, fim + 0.7, v));
      for (const lado of [0, 1]) {
        const w = fontes[i * 2 + lado];
        const sx = (lado ? 1 : -1) * x;
        w.set(Math.cos(a.rotation.y) * sx, Z[i] - Math.sin(a.rotation.y) * sx, 0.085 * mexe, 0);
      }
    });
    U.uNasce.value = suave(0.1, 1.05, v);
    if (verso) {
      // no lugar em que a página o mostra, a 12 metros da câmera, quase tocando a água
      const { sobe, opacidade } = versoEm(v);
      const m = verso.malha;
      const d = 12;
      const e = d / f;
      const dx = verso.x + verso.w / 2 - largura / 2 + (cam.view?.offsetX ?? 0);
      const dy = verso.y + verso.h / 2 - sobe * altura - altura / 2 + (cam.view?.offsetY ?? 0);
      m.position.set(dx * e, -dy * e, -d).applyMatrix4(cam.matrixWorld);
      m.quaternion.copy(cam.quaternion);
      m.scale.set(verso.w * e, verso.h * e, 1);
      (m.material as MeshBasicMaterial).opacity = opacidade * 0.8;
    }
    (claridade.material as MeshBasicMaterial).opacity = suave(TRILHO - 0.75, TRILHO - 0.08, v);
  }

  const esp = new PerspectiveCamera();
  const dir = new Vector3();
  function refletir() {
    esp.position.set(cam.position.x, -cam.position.y, cam.position.z);
    cam.getWorldDirection(dir);
    dir.y *= -1;
    esp.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    esp.up.y *= -1;
    esp.lookAt(dir.add(esp.position));
    esp.projectionMatrix.copy(cam.projectionMatrix);
    // o espelho troca esquerda e direita: o deslocamento lateral da tela troca junto
    esp.projectionMatrix.elements[8] *= -1;
    esp.projectionMatrixInverse.copy(esp.projectionMatrix).invert();
    esp.updateMatrixWorld();
    matriz.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(esp.projectionMatrix).multiply(esp.matrixWorldInverse);
    agua.visible = false;
    claridade.visible = false;
    if (verso) verso.malha.visible = versoEm(v).opacidade > 0;
    r.setRenderTarget(alvo);
    r.setClearAlpha(0);
    r.clear();
    r.render(cena, esp);
    r.setRenderTarget(null);
    r.setClearAlpha(1);
    agua.visible = true;
    claridade.visible = true;
    if (verso) verso.malha.visible = false;
  }
  let vez = false;
  function desenhar(t: number, andando = false) {
    U.uTempo.value = t;
    posicionar();
    // no celular o espelho é refeito um quadro sim, outro não: ele guarda de onde foi visto, e o reflexo continua no lugar
    if (!(leve && andando && (vez = !vez))) refletir();
    r.render(cena, cam);
  }

  let quadro = 0;
  let ativo = false;
  let antes = 0;
  const tempos: number[] = [];
  let pede = 0;
  function acomodar() {
    if (!pede) return;
    dpr = pede;
    pede = 0;
    medir();
    desenhar(antes / 1000);
  }
  function passo(agora: number) {
    if (!ativo) return;
    quadro = requestAnimationFrame(passo);
    const dt = agora - antes;
    antes = agora;
    // se o aparelho não acompanha, perde um pouco de nitidez antes de perder fluidez
    if (dt < 200 && tempos.push(dt) >= 40) {
      const m = tempos.reduce((a, b) => a + b) / tempos.length;
      tempos.length = 0;
      // mudar o tamanho recria as imagens, o que é um tranco: fica para quando ninguém estiver vendo
      if (m > 19 && dpr > 1) pede = Math.max(1, dpr * 0.8);
    }
    pan.x += (pan.ax - pan.x) * 0.05;
    pan.y += (pan.ay - pan.y) * 0.05;
    desenhar(agora / 1000, true);
  }
  const perdeu = (e: Event) => {
    e.preventDefault();
    ativo = false;
    aoQuebrar?.();
  };
  tela.addEventListener('webglcontextlost', perdeu);

  medir();
  // compila tudo agora, para nada engasgar quando a primeira sair da água
  v = 3;
  posicionar();
  await compilar(r, cena, cam, 3);
  // cronometra as duas de perto, que é o mais pesado, e já começa na nitidez que cabe neste aparelho
  if (leve) {
    const gl = r.getContext();
    const ponto = new Uint8Array(4);
    v = TRILHO + 0.2;
    let melhor = Infinity;
    for (let i = 0; i < 4; i++) {
      const t = performance.now();
      desenhar(i);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, ponto);
      if (i) melhor = Math.min(melhor, performance.now() - t);
      await new Promise((ok) => setTimeout(ok, 12));
    }
    if (melhor > 10) {
      dpr = Math.max(1, dpr * Math.sqrt(10 / melhor));
      medir();
    }
  }
  desenhar(0);
  v = 0;
  desenhar(0);

  return {
    /** quantas telas já se rolou desde o versículo */
    ir: (x: number) => void (v = x),
    olhar: (x: number, y: number) => void ((pan.ax = x), (pan.ay = y)),
    medir(l: number, a: number) {
      largura = l;
      altura = a;
      medir();
      if (!ativo) desenhar(antes / 1000);
    },
    /** o versículo desenhado, e onde ele está na tela, em pontos */
    refletirVerso(imagem: CanvasImageSource, x: number, y: number, w: number, h: number) {
      if (verso) {
        const velho = verso.malha.material as MeshBasicMaterial;
        velho.map?.dispose();
        velho.dispose();
        cena.remove(verso.malha);
      }
      const mapa = new CanvasTexture(imagem as HTMLCanvasElement);
      mapa.colorSpace = SRGBColorSpace;
      const malha = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: mapa, transparent: true, depthWrite: false }));
      malha.visible = false;
      cena.add(malha);
      verso = { malha, x, y, w, h };
    },
    ligar(sim: boolean) {
      if (sim === ativo) return;
      ativo = sim;
      tempos.length = 0;
      if (sim) {
        antes = performance.now();
        quadro = requestAnimationFrame(passo);
      } else {
        cancelAnimationFrame(quadro);
        acomodar();
      }
    },
    /** um quadro parado, para fotografar a cena */
    fotografar(x: number, t = 4) {
      v = x;
      desenhar(t);
    },
    largar() {
      ativo = false;
      cancelAnimationFrame(quadro);
      tela.removeEventListener('webglcontextlost', perdeu);
      alvo.dispose();
      r.dispose();
    },
  };
}
