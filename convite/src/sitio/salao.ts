import {
  BoxGeometry, type BufferGeometry, BufferAttribute, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Object3D, Path, PlaneGeometry, Points, BufferGeometry as Geometria, Quaternion, Shape, ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three';
import { SEM_REFLEXO } from './agua';
import { V, barra, branco, caixa, juntar, reboco } from './construcoes';
import { type Flores, floresEm } from './flores';
import { type Fios, fiosEm } from './lampadas';
import { NO_SALAO, SALAO, assentar, chao, ida } from './mapa';
import { NEVOA, RUIDO_GLSL, SOLTA, SOMA, SOMADO, U, vestir } from './materiais';
import { halo, janela } from './texturas';

/**
 * O salão, onde é a festa: a pista de LED 4 x 4, a treliça em X em cima dela,
 * os canhões de luz, o globo, o DJ e a cortina de luzes atrás do bolo.
 * Tudo em metros, no trecho NO_SALAO: a porta fica em z = 18 e a festa, para
 * dentro dela.
 */
const { larg: W, fundo: D, alto: H, cume: C } = SALAO;
/** o meio da pista, e o lado dela */
export const PISTA = { z: 3, lado: 4 };
const PORTA_S = { larg: 3.4, alto: 2.9 };
/** onde a cortina de luzes fecha o salão, e onde fica a do bolo */
const FIM = -7.9;
const BOLO = { x: -7.22, de: -3.6, ate: 6.2 };

/** as arandelas da fachada, dos dois lados da porta */
const ARANDELA = { x: [2.95, 5.9], y: 2.35 };

/** os canhões: 8 na treliça, 8 nas paredes e 4 no chão, atrás do DJ */
const CANHOES: { em: [number, number, number]; tipo: 'x' | 'parede' | 'chao' }[] = [
  ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [0.42, 0.84].map((k) => ({ em: [a * 2.62 * k, 3.66, PISTA.z + b * 2.62 * k] as [number, number, number], tipo: 'x' as const })))),
  ...[-1, 1].flatMap((a) => [13.4, 8.4, 3.2, -2].map((z) => ({ em: [a * 7, 3.95, z] as [number, number, number], tipo: 'parede' as const }))),
  ...[-4.6, -2.7, 2.7, 4.6].map((x) => ({ em: [x, 0.42, -6.3] as [number, number, number], tipo: 'chao' as const })),
];
const N = CANHOES.length;
/** as cores passeiam devagar entre os canhões; nada pisca (luz piscando faz mal a quem tem epilepsia) */
const CORES = ['#eaf2ff', '#5b9dff', '#46d3ea', '#8d72ff', '#ff6fae', '#ffb765'].map((c) => new Color(c));

const F = {
  uFoco: { value: CANHOES.map(() => new Vector3()) },
  uRumo: { value: CANHOES.map(() => new Vector3(0, -1, 0)) },
  uFcor: { value: CANHOES.map(() => new Color()) },
  uComp: { value: new Float32Array(N) },
  /** 0 = a pista é um chão preto de pontos de luz; 1 = acesa em cores */
  uAcesa: { value: 0 },
  uPista: { value: new Color() },
  uMeio: { value: new Vector3() },
  uGlobo: { value: new Vector3() },
};

const FESTA = /* glsl */ `
uniform vec3 uFoco[${N}], uRumo[${N}], uFcor[${N}], uPista, uMeio, uGlobo; uniform float uAcesa;
/** o que os canhões, a pista e o globo jogam numa superfície */
vec3 daFesta(vec3 p, vec3 n){
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${N}; i++) {
    vec3 d = p - uFoco[i]; float a = dot(d, uRumo[i]); float l2 = dot(d, d);
    // fora do facho, que é quase tudo, a conta acaba aqui
    if (a <= 0.0 || a * a < 0.99321 * l2) continue;
    float l = sqrt(l2); d /= l; float c = smoothstep(0.9966, 0.9989, a / l);
    s += uFcor[i] * c * (0.25 + 0.75 * max(-dot(n, d), 0.0)) * 3.4 / (1.0 + l * l * 0.035);
  }
  vec3 d = p - uMeio; float l2 = dot(d, d);
  s += uPista * uAcesa * (0.3 + 0.7 * max(-dot(n, d) / sqrt(l2 + 0.01), 0.0)) * 5.0 / (l2 + 5.0);
  // os pontinhos que o globo espalha
  vec3 q = p - uGlobo; float l = length(q); q /= l;
  float g = uTempo * 0.12; q.xz = mat2(cos(g), -sin(g), sin(g), cos(g)) * q.xz;
  float a = asin(clamp(q.y, -1.0, 1.0)) * 8.5; float j = floor(a);
  float m = max(floor(cos((j + 0.5) / 8.5) * 30.0), 1.0);
  float b = atan(q.x, q.z) / 6.2831853 * m + j * 0.37;
  vec2 f = vec2(fract(b), fract(a)) - 0.5;
  s += vec3(0.8, 0.9, 1.0) * smoothstep(0.17, 0.08, length(f)) * step(0.35, fract(sin(floor(b) * 12.9 + j * 78.2) * 437.5)) * 0.85 / (1.0 + l * l * 0.05);
  return s;
}`;

/** a cortina: fios de lâmpadas miúdas, em metros. borrao é o tamanho de um ponto da tela ali */
const CORTINA = /* glsl */ `
vec3 cortina(vec2 p, float borrao){
  float a = p.x / 0.2; float i = floor(a);
  float b = p.y / 0.17 + h21(vec2(i, 7.0)) * 9.0; float j = floor(b);
  float s = h21(vec2(i, j));
  vec2 d = vec2((fract(a) - 0.5) * 0.2 + (s - 0.5) * 0.05, (fract(b) - 0.5) * 0.17);
  float r = max(0.012, borrao * 0.75); float q = dot(d, d);
  float g = exp(-q / (r * r)) * min(1.0, 0.00055 / (r * r)) * 3.4 + exp(-q / 0.0028) * 0.2;
  g = mix(g, 0.1, smoothstep(0.05, 0.12, borrao));
  return vec3(1.0, 0.66, 0.32) * g * (0.72 + 0.28 * sin(uTempo * 1.1 + s * 40.0));
}`;
const CAB = 'varying vec3 vPeca, vNm;';
const POS = 'vPeca = position; vNm = mat3(modelMatrix) * objectNormal;';

/** madeira do salão: tábuas em pé nas paredes, ao comprido no teto */
const madeirado = (cor: string) =>
  vestir(new MeshStandardMaterial({ color: cor, roughness: 0.8, side: DoubleSide }), {
    uniforms: F,
    semCeu: true,
    vCab: CAB,
    vPos: POS,
    fCab: `${RUIDO_GLSL}\n${FESTA}\n${CAB}`,
    fCor: `{ float s = (abs(vPeca.x) > ${(W / 2 - 0.3).toFixed(2)} && vPeca.y < ${(H - 0.1).toFixed(1)} ? vPeca.z : vPeca.x);
      float k = s / 0.19; float i = floor(k); float f = fract(k); float px = max(fwidth(k), 0.02);
      diffuseColor.rgb *= 0.66 + 0.4 * h21(vec2(i, 3.0)) + 0.24 * nv(vec2(s * 14.0, (vPeca.y + vPeca.z * 0.4) * 0.9 + i * 3.7));
      diffuseColor.rgb *= 1.0 - 0.6 * (1.0 - smoothstep(0.03, 0.03 + px, min(f, 1.0 - f))) * clamp(1.0 - px * 1.6, 0.0, 1.0); }`,
    fFim: 'gl_FragColor.rgb += diffuseColor.rgb * daFesta(vMundo, normalize(vNm) * (gl_FrontFacing ? 1.0 : -1.0));',
  });

/** treliça de alumínio de a até b */
function trelica(a: Vector3, b: Vector3, lado: number) {
  const g: BufferGeometry[] = [];
  const d = b.clone().sub(a);
  const L = d.length();
  d.normalize();
  const u = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  const w = new Vector3().crossVectors(d, u).normalize();
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => u.clone().multiplyScalar((i * lado) / 2).addScaledVector(w, (j * lado) / 2));
  const n = Math.round(L / (lado * 1.15));
  const em = (i: number, k: number) => a.clone().addScaledVector(d, (L * k) / n).add(q[i % 4]);
  for (let i = 0; i < 4; i++) {
    g.push(barra(em(i, 0), em(i, n), 0.024, 6));
    for (let k = 0; k < n; k++) g.push(barra(em(i + (k % 2), k), em(i + 1 - (k % 2), k + 1), 0.0095, 4));
  }
  return g;
}

/** o piso encerado e o vidro da pista: o que está em cima deles, de cabeça para baixo */
const ESPELHO = /* glsl */ `${SOLTA}
uniform sampler2D tEspelho; uniform mat4 uMatriz;
vec3 espelhado(vec3 p, vec2 torto, float borra){
  vec4 e = uMatriz * vec4(p, 1.0); vec2 uv = e.xy / e.w + torto * 0.5; vec2 b = vec2(0.18, 0.5) * borra;
  return solta((texture2D(tEspelho, uv).rgb * 2.0 + texture2D(tEspelho, uv + b).rgb + texture2D(tEspelho, uv - b).rgb + texture2D(tEspelho, uv + b*vec2(-1.7, 2.1)).rgb + texture2D(tEspelho, uv - b*vec2(-1.7, 2.1)).rgb) / 6.0);
}`;

export function salao(todas: Flores, todosFios: Fios, espelho: Record<string, { value: unknown }>) {
  const fios = fiosEm(todosFios, NO_SALAO);
  const flor = floresEm(todas, NO_SALAO);
  const fora = assentar(new Group(), NO_SALAO);
  const dentro = assentar(new Group(), NO_SALAO);
  fora.position.y = dentro.position.y = SALAO.y;

  // ---- por fora: o mesmo salão de sempre, agora com uma porta de verdade
  const frente = (porta: boolean) => {
    const s = new Shape([new Vector2(-W / 2, -0.4), new Vector2(W / 2, -0.4), new Vector2(W / 2, H), new Vector2(0, H + C), new Vector2(-W / 2, H)]);
    if (porta) s.holes.push(new Path([new Vector2(-PORTA_S.larg / 2, 0), new Vector2(-PORTA_S.larg / 2, PORTA_S.alto), new Vector2(PORTA_S.larg / 2, PORTA_S.alto), new Vector2(PORTA_S.larg / 2, 0)]));
    return new ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false });
  };
  const cal = new Mesh(juntar([frente(true).translate(0, 0, D / 2 - 0.2), frente(false).translate(0, 0, -D / 2), caixa(0.2, H + 0.4, D, -W / 2 + 0.1, H / 2 - 0.2, 0), caixa(0.2, H + 0.4, D, W / 2 - 0.1, H / 2 - 0.2, 0)]), reboco(
    // cada arandela lava a parede para cima e para baixo
    `if (vPeca.z > ${(D / 2 - 0.01).toFixed(2)}) { vec2 a = vec2(abs(vPeca.x), vPeca.y - ${ARANDELA.y.toFixed(2)}); float luz = 0.0;
      ${ARANDELA.x.map((x) => `{ float x = a.x - ${x.toFixed(2)}; float s = abs(a.y); luz += exp(-x*x / (0.02 + s*s*0.3)) * exp(-s*0.95) * smoothstep(0.03, 0.2, s) / (0.75 + s); }`).join(' ')}
      gl_FragColor.rgb += diffuseColor.rgb * vec3(1.0, 0.6, 0.3) * uLampadas * luz * 1.5; }`,
  ));
  const ag = Math.atan2(C, W / 2);
  const La = Math.hypot(W / 2, C) + 0.5;
  const aba = (l: number) => new BoxGeometry(La, 0.12, D + 0.9).translate((l * La) / 2, 0, 0).rotateZ(-l * ag).translate(0, H + C + 0.08, 0);
  const telhado = new Mesh(juntar([aba(-1), aba(1)]), vestir(new MeshStandardMaterial({ color: '#a3a9ae', roughness: 0.7 })));
  const j: BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) for (const l of [-1, 1]) j.push(caixa(0.06, 1.7, 1.5, (l * W) / 2, 1.9, -D / 2 + ((i + 0.5) / 9) * D));
  const janelas = new Mesh(juntar(j), vestir(new MeshStandardMaterial({ color: '#3b4550', roughness: 0.12, emissive: '#000000', emissiveMap: janela() }), {
    uniforms: F,
    vCab: CAB,
    vPos: POS,
    fCab: `uniform vec3 uPista; ${CAB}`,
    // à noite, as cores da festa passam atrás dos vidros
    fFim: 'gl_FragColor.rgb += texture2D(emissiveMap, vEmissiveMapUv).rgb * 2.2 * mix(vec3(1.0,0.8,0.62), uPista * 1.1, smoothstep(0.75, 1.0, uLampadas) * (0.5 + 0.4 * sin(vPeca.z * 0.35 + uTempo * 0.5))) * uLampadas * (0.35 + 0.4 * smoothstep(1.0, 2.8, vPeca.y));',
  }));
  // a porta: duas folhas de madeira clara e vidro
  const folha = (l: 1 | -1) => {
    const w = PORTA_S.larg / 2;
    const h = PORTA_S.alto;
    const x = (v: number) => l * v;
    const m = new Mesh(juntar([caixa(0.13, h, 0.06, x(0.065), h / 2, 0), caixa(0.13, h, 0.06, x(w - 0.07), h / 2, 0), ...[0.1, 1, h - 0.07].map((y) => caixa(w, y < 0.2 ? 0.2 : 0.13, 0.06, x(w / 2), y, 0)), caixa(0.035, h, 0.05, x(w / 2), h / 2, 0), caixa(w, 0.9, 0.025, x(w / 2), 0.5, 0)]), branco());
    const vidro = new Mesh(new PlaneGeometry(w - 0.2, h - 1.1).translate(x(w / 2), 1 + (h - 1.1) / 2, 0), vestir(new MeshStandardMaterial({ color: '#2c3540', roughness: 0.1, side: DoubleSide, emissive: '#000000', emissiveMap: janela() }), { uniforms: F, fCab: 'uniform vec3 uPista;', fFim: 'gl_FragColor.rgb += texture2D(emissiveMap, vEmissiveMapUv).rgb * mix(vec3(1.0,0.75,0.5), uPista, 0.45) * uLampadas * 0.75;' }));
    const eixo = new Group();
    eixo.add(m, vidro);
    eixo.position.set(-l * w, 0.01, D / 2 - 0.1);
    fora.add(eixo);
    return eixo;
  };
  const [fa, fb] = [folha(1), folha(-1)];
  const degrau = new Mesh(caixa(4.6, 0.5, 1.6, 0, -0.25, D / 2 + 0.8), vestir(new MeshStandardMaterial({ color: '#b9aa98', roughness: 0.95 })));
  // o que faz de uma parede uma fachada: rodapé, pilastras, cimalha, e a moldura da porta
  const [z0, pw] = [D / 2, PORTA_S.larg / 2];
  const orna: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    orna.push(caixa(W / 2 - pw, 0.42, 0.08, (s * (W / 2 + pw + 0.08)) / 2, 0.02, z0 + 0.03));
    for (const x of [W / 2 - 0.2, 4.42]) orna.push(caixa(0.36, H - 0.2, 0.09, s * x, H / 2, z0 + 0.04), caixa(0.46, 0.12, 0.14, s * x, H - 0.14, z0 + 0.06), caixa(0.46, 0.36, 0.14, s * x, 0.16, z0 + 0.06));
    orna.push(caixa(0.2, PORTA_S.alto + 0.12, 0.13, s * (pw + 0.1), PORTA_S.alto / 2 + 0.06, z0 + 0.05), caixa(0.07, PORTA_S.alto + 0.2, 0.18, s * (pw + 0.23), PORTA_S.alto / 2 + 0.1, z0 + 0.07));
    // a beira do telhado, com dois filetes
    for (const [e, y] of [[0.1, 0.3], [0.05, 0.46]] as const) orna.push(barra(V((s * W) / 2 + s * 0.1, H - y + 0.06, z0 + 0.06), V(0, H + C - y + 0.06, z0 + 0.06), e, 4));
  }
  orna.push(caixa(W - 0.1, 0.1, 0.13, 0, H - 0.02, z0 + 0.05), caixa(W - 0.1, 0.05, 0.19, 0, H + 0.06, z0 + 0.07));
  orna.push(caixa(PORTA_S.larg + 0.7, 0.26, 0.15, 0, PORTA_S.alto + 0.21, z0 + 0.06), caixa(PORTA_S.larg + 0.9, 0.07, 0.26, 0, PORTA_S.alto + 0.37, z0 + 0.1));
  const enfeites = new Mesh(juntar(orna), reboco('gl_FragColor.rgb += diffuseColor.rgb * vec3(1.0, 0.62, 0.34) * uLampadas * 0.12;'));
  // as arandelas: dois copos de latão, abertos para cima e para baixo
  const latao: BufferGeometry[] = [];
  const mangas: BufferGeometry[] = [];
  for (const s of [-1, 1])
    for (const x of ARANDELA.x) {
      latao.push(caixa(0.09, 0.2, 0.05, s * x, ARANDELA.y, z0 + 0.03), new CylinderGeometry(0.05, 0.05, 0.05, 14).translate(s * x, ARANDELA.y, z0 + 0.12));
      for (const v of [-1, 1]) latao.push(new CylinderGeometry(v > 0 ? 0.062 : 0.045, v > 0 ? 0.045 : 0.062, 0.03, 14).translate(s * x, ARANDELA.y + v * 0.04, z0 + 0.12));
      for (const v of [-1, 1]) mangas.push(new CylinderGeometry(0.046, 0.046, 0.16, 14).translate(s * x, ARANDELA.y + v * 0.13, z0 + 0.12));
      todosFios.chama(...(([a, b]) => [a, SALAO.y + ARANDELA.y, b] as const)(ida(NO_SALAO, s * x, z0 + 0.13)));
    }
  fora.add(new Mesh(juntar(latao), vestir(new MeshStandardMaterial({ color: '#c9a067', roughness: 0.3, metalness: 0.85 }))));
  fora.add(new Mesh(juntar(mangas), vestir(new MeshStandardMaterial({ color: '#f6eee0', roughness: 0.35 }), { fFim: 'gl_FragColor.rgb += vec3(1.0,0.66,0.34) * uLampadas * 1.7;' })));
  // e as flores que emolduram a porta, mais cheias de um lado
  for (let i = 0; i <= 12; i++) flor.por(-2.02 + i * 0.335, SALAO.y + PORTA_S.alto + 0.4 + 0.05 * Math.sin(i * 1.9), z0 + 0.24, 0.27 - i * 0.012, 9, 0.16, 1.2);
  for (let i = 0; i < 6; i++) flor.por(-1.98 + 0.04 * Math.sin(i * 2.1), SALAO.y + PORTA_S.alto + 0.15 - i * 0.28, z0 + 0.24, 0.25 - i * 0.02, 8, 0.155, 1.3);
  for (let i = 0; i < 2; i++) flor.por(2.0, SALAO.y + PORTA_S.alto + 0.15 - i * 0.26, z0 + 0.24, 0.17 - i * 0.03, 6, 0.14, 1.3);
  fora.add(cal, enfeites, telhado, janelas, degrau);
  fora.traverse((m) => (m.castShadow = m.receiveShadow = true));
  for (const x of [-2.25, 2.25]) {
    flor.por(x, SALAO.y + 0.4, D / 2 + 0.45, 0.34, 16, 0.17, 1.2);
    flor.por(x * 1.03, SALAO.y + 0.78, D / 2 + 0.4, 0.24, 10, 0.15, 1.3);
  }

  // luzinhas no beiral da frente
  for (const l of [-1, 1]) for (let i = 0; i < 3; i++) {
    const em = (k: number) => V((l * W * k) / 2, SALAO.y + H + C * (1 - k) - 0.12, D / 2 + 0.5);
    fios.fio(em(i / 3), em((i + 1) / 3), 6, 0.12, 0.09);
  }

  // lanternas no gramado, dos dois lados de quem chega
  const lanternas: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++)
    for (const l of [-1, 1]) {
      const [lx, lz] = [l * (2 + i * 0.14), D / 2 + 2.6 + i * 1.75];
      const ly = chao(...ida(NO_SALAO, lx, lz)) - SALAO.y;
      lanternas.push(new CylinderGeometry(0.085, 0.1, 0.2, 10).translate(lx, ly + 0.1, lz));
      todosFios.chama(...(([a, b]) => [a, SALAO.y + ly + 0.25, b] as const)(ida(NO_SALAO, lx, lz)));
    }
  fora.add(new Mesh(juntar(lanternas), vestir(new MeshStandardMaterial({ color: '#f3ead9', roughness: 0.7 }), { vCab: 'varying float vAlt;', vPos: 'vAlt = uv.y;', fCab: 'varying float vAlt;', fFim: 'gl_FragColor.rgb += mix(vec3(1.0,0.4,0.13), vec3(1.0,0.64,0.32), vAlt) * uLampadas * (0.4 + 1.1 * vAlt * vAlt);' })));

  // ---- por dentro
  const pl = (w: number, h: number) => new PlaneGeometry(w, h);
  const xi = W / 2 - 0.22;
  const CD = D / 2 - FIM;
  const meio = (D / 2 + FIM) / 2;
  const teto = (l: number) => pl(La, CD).rotateX(Math.PI / 2).translate((l * La) / 2, 0, 0).rotateZ(-l * ag).translate(0, H + C - 0.05, meio);
  const empena = (z: number) => {
    const s = new Shape([new Vector2(-W / 2, 0), new Vector2(W / 2, 0), new Vector2(W / 2, H), new Vector2(0, H + C), new Vector2(-W / 2, H)]);
    return new ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }).translate(0, 0, z);
  };
  dentro.add(new Mesh(juntar([pl(CD, H).rotateY(Math.PI / 2).translate(-xi, H / 2, meio), pl(CD, H).rotateY(-Math.PI / 2).translate(xi, H / 2, meio), empena(FIM - 0.1)]), madeirado('#6b4f3a')));
  // teto e tesouras
  const viga: BufferGeometry[] = [];
  for (let z = 16; z > FIM; z -= 3.4) {
    viga.push(caixa(W - 0.4, 0.2, 0.13, 0, H, z), caixa(0.13, C - 0.1, 0.12, 0, H + C / 2, z));
    for (const l of [-1, 1]) viga.push(barra(V((l * W) / 2 - l * 0.3, H + 0.02, z), V(0, H + C - 0.16, z), 0.08, 4), barra(V(l * 0.1, H + 0.1, z), V(l * W * 0.25, H + C / 2 - 0.1, z), 0.05, 4));
  }
  dentro.add(new Mesh(juntar([teto(-1), teto(1)]), madeirado('#4d392b')), new Mesh(juntar(viga), madeirado('#5a4333')));
  // o piso, encerado: a cortina de luzes se reflete nele
  const vCam = 'varying vec3 vPeca, vNm, vOlho;';
  const pCam = `${POS} vOlho = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;`;
  const piso = new Mesh(pl(W - 0.4, CD).rotateX(-Math.PI / 2).translate(0, 0.012, meio), vestir(new MeshStandardMaterial({ color: '#4a3a30', roughness: 0.55 }), {
    uniforms: { ...F, ...espelho },
    semCeu: true,
    vCab: vCam,
    vPos: pCam,
    fCab: `${RUIDO_GLSL}\n${FESTA}\n${ESPELHO}\n${vCam}`,
    fCor: `vec4 cera = texture2D(tRuido, vPeca.xz * vec2(0.5, 0.09)); float tabua = h21(vec2(floor(vPeca.x / 0.16), 9.0));
      { float k = vPeca.x / 0.16; float i = floor(k); float f = fract(k); float px = max(fwidth(k), 0.02);
      diffuseColor.rgb *= 0.7 + 0.35 * h21(vec2(i, 5.0)) + 0.25 * nv(vec2(vPeca.x * 12.0, vPeca.z * 0.8 + i * 4.1));
      diffuseColor.rgb *= 1.0 - 0.5 * (1.0 - smoothstep(0.02, 0.02 + px, min(f, 1.0 - f))) * clamp(1.0 - px * 1.6, 0.0, 1.0);
      // a sombra da pista no chão em volta dela
      vec2 b = abs(vPeca.xz - vec2(0.0, ${PISTA.z.toFixed(1)})) - ${(PISTA.lado / 2 + 0.06).toFixed(2)};
      diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(0.0, 0.16, max(b.x, b.y)); }`,
    fFim: `{ gl_FragColor.rgb += diffuseColor.rgb * daFesta(vMundo, vec3(0.0, 1.0, 0.0));
      vec3 v = normalize(vPeca - vOlho);
      // a cera não é igual em toda parte: cada tábua devolve um pouco mais ou um pouco menos
      float fr = (0.09 + 0.62 * pow(1.0 + v.y, 3.4)) * (0.72 + 0.5 * cera.r) * (0.82 + 0.3 * tabua);
      gl_FragColor.rgb += espelhado(vMundo, vec2((cera.b - 0.5) * 0.012 + (tabua - 0.5) * 0.006, (cera.a - 0.5) * 0.01), 0.007 + 0.007 * cera.r) * fr;
      // o brilho da pista escorre no encerado
      vec2 b = max(abs(vPeca.xz - vec2(0.0, ${PISTA.z.toFixed(1)})) - ${(PISTA.lado / 2).toFixed(1)}, 0.0);
      gl_FragColor.rgb += uPista * uAcesa * (exp(-length(b) * 3.2) * 0.34 + exp(-length(b) * 0.9) * 0.07); }`,
  }));
  dentro.add(piso);
  // a cortina de luzes: no fundo do salão e atrás do bolo
  const pano = (eixo: 'xy' | 'zy') => vestir(new MeshStandardMaterial({ color: '#17181c', roughness: 0.95, side: DoubleSide }), { semCeu: true, uniforms: F, vCab: CAB, vPos: POS, fCab: `${RUIDO_GLSL}\n${FESTA}\n${CORTINA}\n${CAB}`, fCor: `diffuseColor.rgb *= 0.75 + 0.5 * sin(vPeca.${eixo[0]} * 21.0);`, fFim: `gl_FragColor.rgb += diffuseColor.rgb * daFesta(vMundo, normalize(vNm)) + cortina(vPeca.${eixo}, max(length(fwidth(vPeca)) * 0.7, 0.001)) * smoothstep(3.95, 3.7, vPeca.y);` });
  dentro.add(new Mesh(pl(W - 0.5, 3.95).translate(0, 1.98, FIM + 0.02), pano('xy')), new Mesh(pl(BOLO.ate - BOLO.de, 3.5).rotateY(Math.PI / 2).translate(BOLO.x, 1.76, (BOLO.ate + BOLO.de) / 2), pano('zy')));

  // a pista: 4 x 4 metros, cada placa com quatro espelhos de fundo infinito
  const L = PISTA.lado;
  const leds = new Mesh(pl(L, L).rotateX(-Math.PI / 2).translate(0, 0.075, PISTA.z), new ShaderMaterial({
    uniforms: { ...U, ...F, ...espelho },
    vertexShader: 'varying vec3 vPeca, vMundo, vOlho; void main(){ vPeca = position; vec4 m = modelMatrix * vec4(position, 1.0); vMundo = m.xyz; vOlho = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
    fragmentShader: /* glsl */ `
      ${NEVOA}\n${RUIDO_GLSL}\n${FESTA}\n${ESPELHO}
      varying vec3 vPeca, vMundo, vOlho;
      vec3 tom(float k){
        k = fract(k) * 5.0;
        vec3 a = vec3(0.05,0.24,1.0), b = vec3(0.03,0.72,1.0), c = vec3(0.34,0.16,1.0), d = vec3(1.0,0.13,0.5), e = vec3(1.0,0.5,0.12);
        return k < 1.0 ? mix(a, b, k) : k < 2.0 ? mix(b, c, k - 1.0) : k < 3.0 ? mix(c, d, k - 2.0) : k < 4.0 ? mix(d, e, k - 3.0) : mix(e, a, k - 4.0);
      }
      void main(){
        vec2 g = vPeca.xz - vec2(0.0, ${PISTA.z.toFixed(1)}) + ${(L / 2).toFixed(1)};
        vec3 v = normalize(vPeca - vOlho); vec2 anda = v.xz / max(-v.y, 0.12);
        vec2 id = floor(g * 2.0); vec2 f = fract(g * 2.0) * 0.5 - 0.25;
        vec3 led = tom(dot(id, vec2(0.071, 0.113)) + uTempo * 0.03 + 0.11 * sin(id.y * 0.9 - uTempo * 0.4));
        float px = length(fwidth(g));
        vec3 cor = led * 0.13;
        float forca = 1.0;
        for (int k = 0; k < 5; k++) {
          vec2 h = f + anda * float(k) * 0.034;
          vec2 q = abs(h); float e = 0.236 - max(q.x, q.y);
          float ao = q.x > q.y ? h.y : h.x;
          float conta = mix(0.45 + 0.55 * cos(ao * 251.3), 0.45, smoothstep(0.006, 0.014, px));
          float r = max(0.0045, px * 0.6);
          cor += led * forca * (exp(-e * e / (r * r)) * conta * 3.6 * (0.0045 / r) + exp(-abs(e) * 34.0) * 0.4) * step(-0.02, e);
          forca *= 0.66;
        }
        // o losango no meio de cada placa e as juntas entre elas
        vec2 c = abs(fract(g) - 0.5); float los = 0.1 - (c.x + c.y);
        cor = mix(cor, led * exp(-abs(los) * 60.0) * 1.3, smoothstep(-px, px, los));
        vec2 jt = min(fract(g * 2.0), 1.0 - fract(g * 2.0)) * 0.5;
        cor *= smoothstep(0.004, 0.004 + max(px, 0.004), min(jt.x, jt.y));
        // antes de acender: preta, com pontos de luz miúdos
        vec2 s = g / 0.085; vec2 i = floor(s); float a = h21(i);
        vec2 o = (fract(s) - 0.5 - (vec2(h21(i + 3.1), h21(i + 7.7)) - 0.5) * 0.6) * 0.085;
        float r = max(0.0042, px * 0.7);
        vec3 noite = vec3(1.0, 0.86, 0.66) * step(0.42, a) * exp(-dot(o, o) / (r * r)) * min(1.0, 0.00003 / (r * r)) * 2.6 * (0.6 + 0.4 * sin(uTempo * 1.4 + a * 50.0));
        // as cores se abrem do centro para as bordas
        float d = length(g - ${(L / 2).toFixed(1)});
        float onda = smoothstep(0.0, 0.7, uAcesa * 3.7 - d);
        cor = mix(noite, cor, onda);
        cor += vec3(0.6, 0.8, 1.0) * exp(-pow((uAcesa * 3.7 - d - 0.3) * 4.0, 2.0)) * step(0.001, uAcesa) * (1.0 - uAcesa) * 0.8;
        // o vidro reflete a festa e pega os canhões
        cor += espelhado(vMundo, vec2(0.0), 0.004) * (0.04 + 0.42 * pow(1.0 + v.y, 3.6));
        cor += daFesta(vMundo, vec3(0.0, 1.0, 0.0)) * 0.05 * (1.0 - 0.5 * uAcesa);
        gl_FragColor = vec4(guarda(cor), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  const metal = () => vestir(new MeshStandardMaterial({ color: '#b9c0c8', roughness: 0.38, metalness: 0.55 }), { semCeu: true, uniforms: F, vCab: CAB, vPos: POS, fCab: `${FESTA}\n${CAB}`, fFim: 'gl_FragColor.rgb += diffuseColor.rgb * daFesta(vMundo, normalize(vNm)) * 0.9;' });
  const b = L / 2 + 0.03;
  const moldura = [caixa(L + 0.12, 0.09, 0.06, 0, 0.045, PISTA.z - b), caixa(L + 0.12, 0.09, 0.06, 0, 0.045, PISTA.z + b), caixa(0.06, 0.09, L, -b, 0.045, PISTA.z), caixa(0.06, 0.09, L, b, 0.045, PISTA.z)];
  // a treliça em X: quatro pés e duas diagonais que se cruzam sobre a pista
  const q = 2.62;
  const topo = 3.9;
  const x: BufferGeometry[] = [...moldura];
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) x.push(...trelica(V(a * q, 0.03, PISTA.z + c * q), V(a * q, topo + 0.12, PISTA.z + c * q), 0.24), caixa(0.6, 0.03, 0.6, a * q, 0.02, PISTA.z + c * q));
  for (const a of [-1, 1]) x.push(...trelica(V(-a * q, topo, PISTA.z - q), V(a * q, topo, PISTA.z + q), 0.24));
  x.push(barra(V(0, topo, PISTA.z), V(0, 3.4, PISTA.z), 0.008));
  dentro.add(leds, new Mesh(juntar(x), metal()));

  // o globo
  const globo = new Mesh(new SphereGeometry(0.34, 48, 32), new ShaderMaterial({
    uniforms: { ...U, ...F },
    vertexShader: 'varying vec3 vPeca, vMundo; void main(){ vPeca = position; vec4 m = modelMatrix * vec4(position, 1.0); vMundo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
    fragmentShader: /* glsl */ `
      ${NEVOA}\n${FESTA}
      varying vec3 vPeca, vMundo;
      void main(){
        vec3 q = normalize(vPeca); float g = uTempo * 0.12; mat2 M = mat2(cos(g), -sin(g), sin(g), cos(g)); q.xz = M * q.xz;
        float a = asin(clamp(q.y, -1.0, 1.0)) * 11.0; float j = floor(a); float ea = (j + 0.5) / 11.0;
        float m = max(floor(cos(ea) * 66.0), 3.0); float b = atan(q.x, q.z) / 6.2831853 * m; float eb = (floor(b) + 0.5) / m * 6.2831853;
        vec3 n = vec3(sin(eb) * cos(ea), sin(ea), cos(eb) * cos(ea)); n.xz = n.xz * M;
        n = normalize(n + (fract(sin(vec3(j, floor(b), j + floor(b)) * 91.7) * 437.5) - 0.5) * 0.16);
        vec3 r = reflect(normalize(vMundo - cameraPosition), n);
        vec3 c = mix(vec3(0.02, 0.03, 0.06), vec3(0.2, 0.26, 0.36), smoothstep(-0.3, 0.8, r.y)) + uPista * uAcesa * max(-r.y, 0.0) * 1.1 + vec3(1.0, 0.66, 0.32) * 0.35 * smoothstep(0.5, 0.0, abs(r.y));
        for (int i = 0; i < ${N}; i++) c += uFcor[i] * pow(max(dot(r, normalize(uFoco[i] - vMundo)), 0.0), 90.0) * 5.0;
        vec2 f = min(fract(vec2(a, b)), 1.0 - fract(vec2(a, b)));
        gl_FragColor = vec4(guarda(c * smoothstep(0.02, 0.12, min(f.x, f.y))), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  globo.position.set(0, 3.08, PISTA.z);
  dentro.add(globo);

  // o DJ: a cabine de acrílico com as quinas acesas, e as caixas de som
  const cab = { w: 2.5, h: 1.06, d: 0.8, z: -3.4 };
  dentro.add(new Mesh(new BoxGeometry(cab.w, cab.h, cab.d), vestir(new MeshStandardMaterial({ color: '#0f1218', roughness: 0.3 }), { semCeu: true,
    uniforms: F,
    vCab: CAB,
    vPos: POS,
    fCab: `uniform vec3 uPista; ${CAB}`,
    fFim: `{ vec3 a = vec3(${(cab.w / 2).toFixed(3)}, ${(cab.h / 2).toFixed(3)}, ${(cab.d / 2).toFixed(3)}) - abs(vPeca); vec3 o = vec3(max(a.x, a.y), max(a.y, a.z), max(a.x, a.z));
      float q = min(o.x, min(o.y, o.z)); float t = min(abs(vPeca.x) , 9.0); q = min(q, abs(t - 0.42) + step(0.001, a.z) * 9.0);
      gl_FragColor.rgb += mix(vec3(0.12,0.4,1.0), vec3(1.0,0.2,0.6), 0.5 + 0.5 * sin(vPeca.x * 1.4 + uTempo * 0.5)) * (exp(-q * 70.0) * 2.6 + exp(-q * 7.0) * 0.2); }`,
  })).translateY(cab.h / 2).translateZ(cab.z));
  const preto = vestir(new MeshStandardMaterial({ color: '#1a1c20', roughness: 0.6 }), { semCeu: true, uniforms: F, vCab: CAB, vPos: POS, fCab: `${FESTA}\n${CAB}`, fFim: 'gl_FragColor.rgb += diffuseColor.rgb * daFesta(vMundo, normalize(vNm));' });
  const som: BufferGeometry[] = [caixa(0.36, 0.07, 0.36, -0.62, cab.h + 0.035, cab.z), caixa(0.36, 0.07, 0.36, 0.62, cab.h + 0.035, cab.z), caixa(0.34, 0.09, 0.4, 0, cab.h + 0.045, cab.z)];
  for (const s of [-1, 1]) som.push(caixa(0.72, 1.05, 0.7, s * 3.45, 0.53, -4), caixa(0.52, 0.9, 0.5, s * 3.45, 1.52, -4), caixa(0.52, 0.9, 0.5, s * 3.45, 2.44, -4));
  dentro.add(new Mesh(juntar(som), preto));

  // a mesa do bolo
  const mz = 1.3;
  const linho = vestir(new MeshStandardMaterial({ color: '#f1efea', roughness: 0.95 }), { semCeu: true, uniforms: F, vCab: CAB, vPos: POS, fCab: `${FESTA}\n${CAB}`, fCor: 'diffuseColor.rgb *= 0.86 + 0.14 * sin(vPeca.z * 34.0) * step(abs(vNm.y), 0.5);', fFim: 'gl_FragColor.rgb += diffuseColor.rgb * (daFesta(vMundo, normalize(vNm)) * 0.5 + vec3(1.0,0.66,0.36) * 0.1);' });
  const bolo: BufferGeometry[] = [caixa(0.86, 0.8, 3.2, -6.35, 0.4, mz)];
  for (const [r, h, y] of [[0.27, 0.2, 0.86], [0.2, 0.19, 1.055], [0.135, 0.18, 1.24]]) bolo.push(new CylinderGeometry(r, r, h, 36).translate(-6.35, y + h / 2 - 0.05, mz));
  dentro.add(new Mesh(juntar(bolo), linho));
  const fl = (px: number, y: number, z: number, R: number, n: number, t: number) => flor.por(px, SALAO.y + y, z, R, n, t, 1.1);
  fl(-6.2, 0.98, mz + 0.24, 0.1, 6, 0.09);
  fl(-6.3, 1.44, mz, 0.09, 6, 0.09);
  for (const z of [-1.2, 1.2]) fl(-6.35, 1.02, mz + z, 0.24, 14, 0.14);
  for (const z of [-2.1, 2.1]) {
    fl(-6.5, 0.45, mz + z, 0.34, 15, 0.16);
    fl(-6.5, 0.85, mz + z, 0.24, 10, 0.15);
  }

  // os canhões: a base parada e a cabeça que aponta
  const pes = new InstancedMesh(juntar([caixa(0.26, 0.08, 0.2, 0, 0.23, 0), caixa(0.035, 0.24, 0.1, -0.14, 0.09, 0), caixa(0.035, 0.24, 0.1, 0.14, 0.09, 0)]), preto, N);
  const cabecas = new InstancedMesh(juntar([new CylinderGeometry(0.075, 0.105, 0.26, 16).rotateX(Math.PI / 2), new CylinderGeometry(0.105, 0.105, 0.07, 16).rotateX(Math.PI / 2).translate(0, 0, 0.14)]), preto, N);
  pes.frustumCulled = cabecas.frustumCulled = false;
  const o = new Object3D();
  CANHOES.forEach((c, i) => {
    o.position.set(...c.em);
    o.rotation.set(c.tipo === 'chao' ? Math.PI : 0, 0, 0);
    o.updateMatrix();
    pes.setMatrixAt(i, o.matrix);
  });
  dentro.add(pes, cabecas);
  // os fachos: cada um é uma folha de luz sempre virada para quem olha
  const ids = new InstancedBufferAttribute(new Float32Array(N).map((_, i) => i), 1);
  const folhaG = pl(1, 1).translate(0, 0.5, 0);
  folhaG.setAttribute('aI', ids);
  const fachos = new InstancedMesh(folhaG, new ShaderMaterial({
    ...SOMA,
    side: DoubleSide,
    uniforms: { ...U, ...F },
    vertexShader: /* glsl */ `
      uniform vec3 uFoco[${N}], uRumo[${N}], uFcor[${N}]; uniform float uComp[${N}]; attribute float aI;
      varying vec2 vF; varying vec3 vC, vMundo; varying float vFrente, vResta;
      void main(){
        int i = int(aI + 0.5); vec3 d = uRumo[i]; float s = position.y * uComp[i];
        vec3 p = uFoco[i] + d * (s + 0.16); vec3 v = cameraPosition - p; vec3 l = cross(d, v);
        vFrente = length(l) / max(length(v), 0.001);
        float w = 0.085 + s * 0.047;
        vMundo = p + normalize(l + vec3(1e-5)) * position.x * 2.6 * w;
        vF = vec2(position.x * 2.6, s); vC = uFcor[i]; vResta = uComp[i] - s;
        gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;\n${SOMADO}\n${RUIDO_GLSL}
      varying vec2 vF; varying vec3 vC, vMundo; varying float vFrente, vResta;
      void main(){
        float a = exp(-vF.x * vF.x * 3.6) * smoothstep(1.3, 0.8, abs(vF.x));
        float fumo = 0.55 + 0.9 * nv(vMundo.xz * 0.9 + vec2(vMundo.y * 1.3 - uTempo * 0.12, uTempo * 0.07));
        a *= fumo * smoothstep(0.0, 1.6, vResta) / (1.0 + vF.y * 0.34) * smoothstep(0.05, 0.55, vFrente) * smoothstep(0.4, 2.2, distance(vMundo, cameraPosition));
        gl_FragColor = vec4(somado(vC * a * 0.27), 1.0);
        #include <colorspace_fragment>
      }`,
  }), N);
  fachos.frustumCulled = false;
  fachos.renderOrder = 18;
  const pg = new Geometria();
  pg.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3));
  pg.setAttribute('aI', new BufferAttribute(new Float32Array(N).map((_, i) => i), 1));
  const px = { value: 900 };
  const lentes = new Points(pg, new ShaderMaterial({
    ...SOMA,
    uniforms: { ...U, ...F, tHalo: { value: halo() }, uPx: px },
    vertexShader: `uniform vec3 uFoco[${N}], uRumo[${N}], uFcor[${N}]; uniform float uPx; attribute float aI; varying vec3 vC;
      void main(){ int i = int(aI + 0.5); vec3 p = uFoco[i] + uRumo[i] * 0.19; vec3 v = normalize(cameraPosition - p);
        float k = max(dot(v, uRumo[i]), 0.0); float f = 0.2 + 0.5 * k * k + 1.4 * pow(k, 26.0);
        vC = mix(uFcor[i], vec3(1.0), 0.35) * min(f, 1.3);
        vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * (0.42 + 1.1 * f) / max(-m.z, 0.3), 3.0, uPx * 0.42); }`,
    fragmentShader: `${SOMADO} uniform sampler2D tHalo; varying vec3 vC; void main(){ gl_FragColor = vec4(somado(texture2D(tHalo, gl_PointCoord).g * smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5)) * vC * 0.8), 1.0); }`,
  }));
  lentes.frustumCulled = false;
  lentes.renderOrder = 19;
  dentro.add(fachos, lentes);
  dentro.traverse((m) => m.layers.set(SEM_REFLEXO));

  // ---- movimento
  const mundo = new Matrix4();
  const giro = new Quaternion();
  const zFrente = V(0, 0, 1);
  const p = V(0, 0, 0);
  const d = V(0, 0, 0);
  const um = V(1, 1, 1);
  const limite = (a: number, v: number, lo: number, hi: number) => (Math.abs(v) < 1e-4 ? 1e9 : ((v > 0 ? hi : lo) - a) / v);
  let pronto = false;
  function animar(t: number) {
    if (!pronto) {
      pronto = true;
      mundo.copy(dentro.matrixWorld);
      giro.setFromRotationMatrix(mundo);
      F.uMeio.value.set(0, 0.1, PISTA.z).applyMatrix4(mundo);
      F.uGlobo.value.copy(globo.position).applyMatrix4(mundo);
    }
    CANHOES.forEach((c, i) => {
      p.set(...c.em);
      const f = i * 2.4;
      if (c.tipo === 'x') {
        const a = f + t * 0.24;
        const r = 3.4 + 2.4 * Math.sin(t * 0.31 + f * 1.7 + 1);
        d.set(Math.cos(a) * r, 0, PISTA.z + Math.sin(a) * r).sub(p);
      } else if (c.tipo === 'parede') d.set(-Math.sign(p.x) * (1.4 + 1.6 * Math.sin(t * 0.21 + f)), 2 + 2.3 * Math.sin(t * 0.27 + f * 1.7), p.z - 2 + 3 * Math.cos(t * 0.19 + f)).sub(p);
      else d.set(p.x * 0.18 + 0.4 * Math.sin(t * 0.3 + f), 0.9, 0.62 + 0.3 * Math.sin(t * 0.23 + f * 1.3));
      d.normalize();
      F.uComp.value[i] = Math.min(limite(p.x, d.x, -xi, xi), limite(p.y, d.y, 0, H + C * 0.7), limite(p.z, d.z, FIM, D / 2 - 0.3)) - 0.16;
      o.quaternion.setFromUnitVectors(zFrente, d);
      cabecas.setMatrixAt(i, o.matrix.compose(p, o.quaternion, um));
      F.uFoco.value[i].copy(p).applyMatrix4(mundo);
      F.uRumo.value[i].copy(d).applyQuaternion(giro);
      const k = t * 0.09 + (c.tipo === 'x' ? (i % 4) * 0.8 : c.tipo === 'parede' ? 2.2 + (i % 4) * 0.7 : 4 + (i % 2));
      const n = Math.floor(k);
      const s = Math.min(Math.max((k - n - 0.6) / 0.4, 0), 1);
      F.uFcor.value[i].copy(CORES[n % 6]).lerp(CORES[(n + 1) % 6], s);
    });
    cabecas.instanceMatrix.needsUpdate = true;
    const k = 0.5 + 0.5 * Math.sin(t * 0.18);
    F.uPista.value.setRGB(0.24 + 0.42 * k, 0.3 - 0.06 * k, 1);
  }
  let aberta = -1;
  return {
    fora,
    dentro,
    /** o que reflete não pode aparecer dentro do próprio reflexo */
    chaos: [piso, leds],
    px,
    animar,
    acender: (k: number) => void (F.uAcesa.value = k),
    /** abre as folhas da porta, 0..1 */
    abrir(k: number) {
      if (k === aberta) return;
      aberta = k;
      fa.rotation.y = k * 1.75;
      fb.rotation.y = -k * 1.75;
      fora.updateMatrixWorld(true);
    },
  };
}
