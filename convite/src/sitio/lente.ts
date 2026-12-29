import { AdditiveBlending, HalfFloatType, LinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, type PerspectiveCamera, PlaneGeometry, RGBAFormat, ShaderMaterial, type Texture, Vector2, Vector3, WebGLRenderTarget, Matrix3, type WebGLRenderer } from 'three';
import { clima } from './luz';
import { DEZ_BITS, SOLTA } from './materiais';

/**
 * A lente: a cena é desenhada em luz de verdade (HDR) e só aqui vira imagem.
 * Num passe só entram o brilho das luzes fortes (bloom), os raios de sol, o
 * desfoque de movimento e o tratamento de cor de cada hora do dia. A curva de
 * filme, que antes era paga por cada camada de cada objeto, agora é paga uma vez
 * por ponto da tela.
 */
type Tom = { /** o que tinge as sombras e as luzes */ sombra: number[]; luz: number[]; sat: number; contraste: number; bloom: number; raios: number };
/** por altura do sol, em graus, como a tabela de luz.ts */
const TONS: [number, Tom][] = [
  [-14, { sombra: [0.9, 0.98, 1.14], luz: [1.04, 1.0, 0.95], sat: 0.98, contraste: 0.36, bloom: 0.62, raios: 0 }],
  [-4, { sombra: [0.94, 0.98, 1.1], luz: [1.04, 0.995, 0.96], sat: 0.99, contraste: 0.36, bloom: 0.5, raios: 0 }],
  [2, { sombra: [0.98, 0.98, 1.06], luz: [1.05, 1.0, 0.94], sat: 1.0, contraste: 0.38, bloom: 0.36, raios: 0.7 }],
  [12, { sombra: [0.97, 0.99, 1.05], luz: [1.035, 1.0, 0.955], sat: 0.96, contraste: 0.38, bloom: 0.24, raios: 0.62 }],
  [28, { sombra: [0.98, 0.99, 1.04], luz: [1.025, 1.0, 0.965], sat: 0.95, contraste: 0.38, bloom: 0.2, raios: 0.42 }],
];
const NA_FESTA: Tom = { sombra: [0.95, 0.97, 1.1], luz: [1.03, 1.0, 0.97], sat: 1.04, contraste: 0.34, bloom: 0.42, raios: 0 };

const VERTICE = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const NIVEIS = 4;

export type Lente = ReturnType<typeof criarLente>;
export function criarLente(r: WebGLRenderer, leve: boolean) {
  const alvo = new WebGLRenderTarget(4, 4, {
    ...DEZ_BITS,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    samples: 4,
    resolveDepthBuffer: false,
    generateMipmaps: false,
  });
  alvo.scissorTest = true;
  const menor = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false });
  const brilhos = Array.from({ length: NIVEIS }, menor);
  const raios = [menor(), menor()];

  // um triângulo só, maior que a tela: não tem emenda no meio
  const geo = new PlaneGeometry(2, 2);
  geo.attributes.position.array.set([-1, 3, 0, -1, -1, 0, 3, -1, 0, 3, -1, 0]);
  geo.attributes.uv.array.set([0, 2, 0, 0, 2, 0, 2, 0]);
  geo.setIndex([0, 1, 2]);
  const camF = new OrthographicCamera();
  const folha = new Mesh(geo);
  folha.frustumCulled = false;
  const passe = (m: ShaderMaterial, para: WebGLRenderTarget | null) => {
    folha.material = m;
    r.setRenderTarget(para);
    r.render(folha, camF);
  };
  const mat = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, soma = false) =>
    new ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, transparent: soma, blending: soma ? AdditiveBlending : NoBlending, ...(soma ? { premultipliedAlpha: true } : {}) });

  /** a parte do quadro que está em uso: é o que muda quando a nitidez cai */
  const uUso = { value: new Vector2(1, 1) };
  const uPonto = { value: new Vector2() };
  const uExp = { value: 1 };
  // separa o que brilha; no canal a, o que é claro o bastante para soltar raios
  const separa = mat(
    /* glsl */ `${SOLTA} varying vec2 vUv; uniform sampler2D tCena; uniform vec2 uUso, uPonto; uniform float uExp;
    vec4 um(vec2 o){ vec3 c = min(solta(texture2D(tCena, min(vUv*uUso + o*uPonto, uUso - uPonto*0.5)).rgb) * uExp, vec3(24.0)); return vec4(c, 1.0) / (1.0 + max(c.r, max(c.g, c.b))); }
    void main(){
      vec4 s = um(vec2(-1.0,-1.0)) + um(vec2(1.0,-1.0)) + um(vec2(-1.0,1.0)) + um(vec2(1.0,1.0));
      vec3 c = s.rgb / s.a; float b = max(c.r, max(c.g, c.b));
      float k = clamp(b - 0.62, 0.0, 0.76); k = k*k / 1.52;
      gl_FragColor = vec4(c * max(k, b - 1.0) / max(b, 1e-4), smoothstep(0.42, 1.15, dot(c, vec3(0.3, 0.5, 0.2))));
    }`,
    { tCena: { value: alvo.texture }, uUso, uPonto, uExp },
  );
  const tDe = { value: null as Texture | null };
  const uPasso = { value: new Vector2() };
  const quatro = /* glsl */ `varying vec2 vUv; uniform sampler2D tDe; uniform vec2 uPasso;
    void main(){ gl_FragColor = (texture2D(tDe, vUv + uPasso) + texture2D(tDe, vUv - uPasso) + texture2D(tDe, vUv + uPasso*vec2(1.0,-1.0)) + texture2D(tDe, vUv - uPasso*vec2(1.0,-1.0))) * 0.25; }`;
  const desce = mat(quatro, { tDe, uPasso });
  // na volta, um filtro redondo: com quatro leituras em X o halo das lâmpadas saía quadrado
  const sobe = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tDe; uniform vec2 uPasso;
    vec4 l(float x, float y){ return texture2D(tDe, vUv + uPasso*vec2(x, y)); }
    void main(){ gl_FragColor = ((l(1.0,1.0) + l(-1.0,1.0) + l(1.0,-1.0) + l(-1.0,-1.0)) * 2.0 + l(2.0,0.0) + l(-2.0,0.0) + l(0.0,2.0) + l(0.0,-2.0)) * 0.0767; }`,
    { tDe, uPasso },
    true,
  );
  const uLonge = { value: new Vector2() };
  const uAlcance = { value: 1 };
  const sopra = mat(
    /* glsl */ `varying vec2 vUv; uniform sampler2D tDe; uniform vec2 uLonge; uniform float uAlcance;
    void main(){ vec2 d = (uLonge - vUv) * uAlcance; float s = 0.0;
      for (int i = 0; i < 6; i++) s += texture2D(tDe, vUv + d*float(i)).a * (1.0 - float(i)*0.07);
      gl_FragColor = vec4(0.0, 0.0, 0.0, s / 4.95); }`,
    { tDe, uLonge, uAlcance },
  );

  const f = {
    tCena: { value: alvo.texture }, tBrilho: { value: brilhos[0].texture }, tRaios: { value: raios[1].texture },
    uUso, uPonto, uExp, uLonge,
    uBloom: { value: 0 }, uRaio: { value: new Vector3() }, uTela: { value: 1 },
    uVolta: { value: new Matrix3() }, uAnda: { value: 0 },
    uSombra: { value: new Vector3(1, 1, 1) }, uLuz: { value: new Vector3(1, 1, 1) }, uSat: { value: 1 }, uContraste: { value: 0.34 }, uVinheta: { value: 1 },
  };
  const AMOSTRAS = leve ? 4 : 7;
  const revela = mat(
    /* glsl */ `varying vec2 vUv;
    uniform sampler2D tCena, tBrilho, tRaios; uniform vec2 uUso, uPonto, uLonge; uniform vec3 uRaio, uSombra, uLuz; uniform mat3 uVolta;
    uniform float uExp, uBloom, uTela, uAnda, uSat, uContraste, uVinheta;
    ${SOLTA}
    vec3 ver(vec2 p){ return solta(texture2D(tCena, min(clamp(p, 0.0, 1.0)*uUso, uUso - uPonto*0.5)).rgb); }
    void main(){
      vec2 q = vUv*2.0 - 1.0; float grao = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      vec3 x;
      if (uAnda > 0.0) {
        // de onde este ponto veio desde o quadro anterior. O centro, que é para onde se olha, fica nítido
        vec3 a = uVolta * vec3(q, 1.0); vec2 v = (a.xy/a.z - q) * 0.5 * uAnda * smoothstep(0.12, 0.85, length(q));
        v *= min(1.0, 0.017 / max(length(v), 1e-5));
        x = vec3(0.0);
        for (int i = 0; i < ${AMOSTRAS}; i++) x += ver(vUv + v * ((float(i) + grao) / ${AMOSTRAS}.0 - 0.5));
        x /= ${AMOSTRAS}.0;
      } else x = ver(vUv);
      x = x * uExp + texture2D(tBrilho, vUv).rgb * uBloom;
      if (uRaio.r > 0.0) { vec2 d = (vUv - uLonge) * vec2(uTela, 1.0); x += uRaio * texture2D(tRaios, vUv).a * exp(-length(d) * 1.5); }
      // curva de filme: sombras firmes, altas-luzes que não estouram
      x *= 0.9;
      x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
      // o verde da mata puxa para a oliva da paleta
      float v = max(0.0, x.g - max(x.r, x.b));
      x += v * vec3(0.4, -0.24, 0.24);
      // e perde o ácido quando o sol o atravessa
      float a = max(0.0, x.g - x.b) * smoothstep(-0.03, 0.06, x.g - x.r);
      x += a * vec3(-0.01, -0.05, 0.17);
      x = clamp(x, 0.0, 1.0);
      x = mix(x, x * x * (3.0 - 2.0 * x), uContraste);
      float l = dot(x, vec3(0.2126, 0.7152, 0.0722));
      x *= mix(uSombra, uLuz, smoothstep(0.02, 0.62, l));
      x = mix(vec3(l), x, uSat) + vec3(0.003, 0.005, 0.01) * (1.0 - l);
      x *= 1.0 - uVinheta * 0.2 * smoothstep(0.55, 1.5, length(q));
      gl_FragColor = vec4(clamp(x, 0.0, 1.0), 1.0);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (grao - 0.5) / 255.0;
    }`,
    f,
  );

  const antes = new Matrix4();
  const agora = new Matrix4();
  const m = new Matrix4();
  const v = new Vector3();
  let temAntes = false;
  let [W, H] = [4, 4];

  /** onde está o sol na tela; fora dela os raios ainda entram, mas vão sumindo */
  function sol(cam: PerspectiveCamera) {
    v.copy(cam.position).addScaledVector(clima.dirSol, 1000).applyMatrix4(cam.matrixWorldInverse);
    if (v.z >= -1) return 0;
    v.applyMatrix4(cam.projectionMatrix);
    uLonge.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
    const fora = Math.max(Math.abs(v.x), Math.abs(v.y));
    return Math.min(Math.max((2.3 - fora) / 1.1, 0), 1);
  }

  return {
    alvo,
    /** o tamanho máximo, em pontos da tela */
    medir(w: number, h: number) {
      [W, H] = [Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h))];
      alvo.setSize(W, H);
      uPonto.value.set(1 / W, 1 / H);
      f.uTela.value = W / H;
      brilhos.forEach((b, i) => b.setSize(Math.max(2, W >> (i + 2)), Math.max(2, H >> (i + 2))));
      for (const b of raios) b.setSize(Math.max(2, W >> 3), Math.max(2, H >> 3));
      temAntes = false;
    },
    /** 0..1: quanto da nitidez máxima se usa. Não recria nada, por isso não engasga */
    nitidez(k: number) {
      const [w, h] = [Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k))];
      alvo.viewport.set(0, 0, w, h);
      alvo.scissor.set(0, 0, w, h);
      uUso.value.set(w / W, h / H);
    },
    /** o tratamento da hora; \`festa\` 0..1 dentro do salão, \`cartao\` 0..1 quando o papel toma a tela */
    tratar(festa: number, cartao: number) {
      const g = (Math.asin(clima.dirSol.y) * 180) / Math.PI;
      let i = 0;
      while (i < TONS.length - 2 && g > TONS[i + 1][0]) i++;
      const [[ga, a], [gb, b]] = [TONS[i], TONS[i + 1]];
      const t = Math.min(Math.max((g - ga) / (gb - ga), 0), 1);
      const n = (k: 'sat' | 'contraste' | 'bloom' | 'raios') => (a[k] + (b[k] - a[k]) * t) * (1 - festa) + NA_FESTA[k] * festa;
      const c = (k: 'sombra' | 'luz', j: number) => (a[k][j] + (b[k][j] - a[k][j]) * t) * (1 - festa) + NA_FESTA[k][j] * festa;
      f.uSombra.value.set(c('sombra', 0), c('sombra', 1), c('sombra', 2));
      f.uLuz.value.set(c('luz', 0), c('luz', 1), c('luz', 2));
      f.uSat.value = n('sat');
      f.uContraste.value = n('contraste');
      f.uBloom.value = n('bloom') * (1 - cartao);
      f.uVinheta.value = 1 - cartao;
      uExp.value = clima.exposicao;
      return n('raios');
    },
    /** transforma a luz em imagem. \`economia\`: 1 tira o desfoque, 2 tira também os raios */
    revelar(cam: PerspectiveCamera, foco: number, forcaRaios: number, dt: number, economia: number) {
      agora.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      f.uAnda.value = 0;
      if (temAntes && economia < 1 && dt > 0) {
        // tudo é tratado como se estivesse à distância do assunto: dispensa ler a profundidade
        const P = cam.projectionMatrix.elements;
        const z = (P[14] - P[10] * foco) / foco;
        const e = m.copy(agora).invert().premultiply(antes).elements;
        f.uVolta.value.set(e[0], e[4], e[8] * z + e[12], e[1], e[5], e[9] * z + e[13], e[3], e[7], e[11] * z + e[15]);
        let anda = 0;
        for (const [x, y] of [[-1, -1], [1, 1], [-1, 1]]) {
          v.set(x, y, 1).applyMatrix3(f.uVolta.value);
          anda = Math.max(anda, Math.hypot(v.x / v.z - x, v.y / v.z - y));
        }
        // abaixo de um ponto e meio não se vê; um salto não é movimento
        if (anda * W > 3 && anda < 0.5) f.uAnda.value = 0.55;
      }
      antes.copy(agora);
      temAntes = true;

      const limpar = r.autoClear;
      r.autoClear = false;
      passe(separa, brilhos[0]);
      for (let i = 1; i < NIVEIS; i++) {
        tDe.value = brilhos[i - 1].texture;
        uPasso.value.set(1 / brilhos[i - 1].width, 1 / brilhos[i - 1].height);
        passe(desce, brilhos[i]);
      }
      const raio = forcaRaios > 0 && economia < 2 ? forcaRaios * sol(cam) : 0;
      f.uRaio.value.setScalar(0);
      if (raio > 0.01) {
        // dois sopros de seis leituras valem por trinta e seis
        tDe.value = brilhos[1].texture;
        uAlcance.value = 0.72 / 36;
        passe(sopra, raios[0]);
        tDe.value = raios[0].texture;
        uAlcance.value = 0.72 / 6;
        passe(sopra, raios[1]);
        f.uRaio.value.set(clima.brilho.r, clima.brilho.g, clima.brilho.b).multiplyScalar(raio);
      }
      for (let i = NIVEIS - 1; i > 0; i--) {
        tDe.value = brilhos[i].texture;
        uPasso.value.set(1 / brilhos[i].width, 1 / brilhos[i].height);
        passe(sobe, brilhos[i - 1]);
      }
      passe(revela, null);
      r.autoClear = limpar;
    },
    /** a próxima imagem não vem de um movimento */
    saltar: () => (temAntes = false),
    /** compila os passes na montagem, e não no primeiro quadro */
    preparar: async () => {
      for (const [x, para] of [[separa, brilhos[0]], [desce, brilhos[0]], [sobe, brilhos[0]], [sopra, brilhos[0]], [revela, null]] as const) {
        folha.material = x;
        r.setRenderTarget(para);
        await r.compileAsync(folha, camF);
      }
      r.setRenderTarget(null);
    },
    largar() {
      for (const x of [alvo, ...brilhos, ...raios]) x.dispose();
      geo.dispose();
    },
  };
}
