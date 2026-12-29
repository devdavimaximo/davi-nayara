import {
  BoxGeometry, type BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  MeshLambertMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEM_REFLEXO } from './agua';
import { type Fios, fiosEm } from './lampadas';
import { RUIDO_GLSL, vestir } from './materiais';
import { AGUA, ARCOS, ESCADA, NA_PONTE, NO_CAMINHO, NO_PAVILHAO, NO_SALAO, PISO, PONTE, PORTA, SALAO, alturaPonte, assentar, chao, encosto, ida } from './mapa';
import { GRANDE } from './plantas';
import { type Flores, floresEm } from './flores';
import { sorteio } from './semente';
import { cortinas, forro } from './tecido';
import { madeira, tela, tijolo } from './texturas';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const cima = V(0, 1, 0);

export const caixa = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => {
  const g = new BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  return solta(g.translate(x, y, z));
};
export const barra = (a: Vector3, b: Vector3, r: number, lados = 6) => {
  const d = new Vector3().subVectors(b, a);
  return new CylinderGeometry(r, r, d.length(), lados, 1, true)
    .applyQuaternion(new Quaternion().setFromUnitVectors(cima, d.clone().normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    .toNonIndexed();
};
const tubo = (p: Vector3[], r: number, n = p.length * 3, lados = 8) => new TubeGeometry(new CatmullRomCurve3(p), n, r, lados).toNonIndexed();
const solta = (g: BufferGeometry) => (g.index ? g.toNonIndexed() : g);
export const juntar = (g: BufferGeometry[]) => mergeGeometries(g.map(solta));

let cal: MeshStandardMaterial | undefined;
/** ferro e madeira pintados de branco: a tinta acetinada pega a cor do céu e o calor do poente */
export const branco = () => (cal ??= vestir(new MeshStandardMaterial({ color: '#f7f5f0', roughness: 0.4 }), { fCab: RUIDO_GLSL, fCor: 'float gasto = nv(vMundo.xy*1.7 + vMundo.z); diffuseColor.rgb *= 0.92 + 0.14*gasto;', fRug: 'roughnessFactor += (gasto - 0.5) * 0.5;',
  // branco no meio de um gramado claro nunca fica cinza: tudo em volta devolve luz
  fFim: 'gl_FragColor.rgb += diffuseColor.rgb * mix(uNevoa, uNevoaSol, 0.35) * 0.2 * (1.0 - uLampadas) * uCeuF;' }));

/** parede rebocada e caiada: o relevo da desempenadeira aparece quando a luz passa rente; `luz` é a das arandelas */
export const reboco = (luz = '') =>
  vestir(new MeshStandardMaterial({ color: '#f4efe6', roughness: 0.9 }), {
    vCab: 'varying vec3 vPeca;',
    vPos: 'vPeca = position;',
    fCab: `${RUIDO_GLSL}\nvarying vec3 vPeca;`,
    fCor: `vec2 pw = vec2(vPeca.x + vPeca.z, vPeca.y); vec4 mao = texture2D(tRuido, pw*vec2(0.07, 0.11)); vec4 grao = texture2D(tRuido, pw*0.43);
      diffuseColor.rgb *= (0.92 + 0.08*mao.r + 0.06*grao.g) * (0.84 + 0.16*smoothstep(0.0, 0.9, vPeca.y));`,
    fNormal: 'normal = inclina(normal, pw, (mao.ba - 0.5)*0.1 + (grao.ba - 0.5)*0.2);',
    fFim: luz,
  });

/** tábuas envernizadas: veio, relevo e brilho vêm da mesma leitura; o tom e a fresta, da conta. eixo = para que lado elas se repetem; g = quanto o piso está girado */
const tabuas = (eixo: 'x' | 'z', passo: number, tom: string, g = 0) => {
  const o = eixo === 'x' ? 'z' : 'x';
  return vestir(new MeshStandardMaterial({ color: tom, roughness: 0.6 }), {
    fCab: `${RUIDO_GLSL}\nuniform sampler2D tMadeira;`,
    uniforms: { tMadeira: { value: madeira() } },
    fCor: `mat2 gira = mat2(${[Math.cos(g), Math.sin(g), -Math.sin(g), Math.cos(g)].map((v) => v.toFixed(5)).join(', ')});
      vec2 xz = gira * vMundo.xz; vec3 pt = vec3(xz.x, 0.0, xz.y);
      float k = pt.${eixo} / ${passo.toFixed(3)}; float i = floor(k); float f = fract(k); float px = fwidth(k); float nitido = clamp(1.0 - px*2.0, 0.0, 1.0);
      float a = h21(vec2(i, 3.0));
      vec4 veio = texture2D(tMadeira, vec2(pt.${o}*0.32 + a*7.0, f*0.22 + a*5.0));
      diffuseColor.rgb *= veio.r * (0.8 + 0.5*a);
      float fr = 1.0 - smoothstep(0.03, 0.03 + max(px, 0.03), min(f, 1.0-f));
      diffuseColor.rgb *= 1.0 - 0.75*fr*nitido;`,
    fRug: 'roughnessFactor = clamp(0.24 + 0.52*veio.a + 0.16*a + 0.4*fr, 0.0, 1.0);',
    // cada tábua é um pouco abaulada, e nenhuma está no mesmo nível da outra
    fNormal: `{ vec2 n = (veio.gb*2.0 - 1.0) * vec2(0.3, 0.5); n.y += ((f - 0.5)*0.1 + (a - 0.5)*0.05 + (smoothstep(0.93, 1.0, f) - smoothstep(0.07, 0.0, f)) * 0.5) * nitido;
      vec2 w = ${o === 'x' ? 'n' : 'n.yx'} * gira; normal = deita(normal, vec3(w.x, 0.0, w.y)); }`,
  });
};

const N = 12;
export function ponte(todosFios: Fios, todas: Flores) {
  const fios = fiosEm(todosFios, NA_PONTE);
  const flor = floresEm(todas, NA_PONTE);
  const g = assentar(new Group(), NA_PONTE);
  const { de, ate, largura } = PONTE;
  const L = de - ate;
  // piso
  const n = 60;
  const piso = new PlaneGeometry(largura, L, 1, n).rotateX(-Math.PI / 2);
  const p = piso.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) + (de + ate) / 2;
    p.setXYZ(i, p.getX(i), alturaPonte(z), z);
  }
  // o último lance é plano, sobre a ilha, e encosta enviesado no piso do pavilhão
  const lance = new PlaneGeometry(largura, 1, 4, 8).rotateX(-Math.PI / 2);
  const q = lance.attributes.position;
  const fimDaPonte = (x: number, t: number) => V(x, PONTE.altura + (PISO - 0.006 - PONTE.altura) * t, ate + (encosto(x) - 0.12 - ate) * t);
  for (let i = 0; i < q.count; i++) q.setXYZ(i, ...fimDaPonte(q.getX(i), 0.5 - q.getZ(i)).toArray());
  const tudo = mergeGeometries([piso, lance]);
  tudo.computeVertexNormals();
  const deck = new Mesh(tudo, tabuas('z', 0.145, '#a87350'));
  deck.receiveShadow = deck.castShadow = true;
  g.add(deck);
  // vigas por baixo e guarda-corpo
  const b: BufferGeometry[] = [];
  const X = largura / 2 + 0.03;
  const corrimao = (z: number) => {
    const t = (de - z) / L;
    return alturaPonte(z) + 0.92 + 0.3 * 4 * t * (1 - t);
  };
  for (const x of [-X, X]) {
    const linha = (y: (z: number) => number) => Array.from({ length: N + 1 }, (_, i) => V(x, y(de - (i / N) * L), de - (i / N) * L));
    b.push(tubo(linha(corrimao), 0.034, 72), tubo(linha((z) => alturaPonte(z) + 0.09), 0.02, 72, 6));
    const viga = tubo(linha((z) => alturaPonte(z) - 0.12), 0.085, 48, 4);
    b.push(viga, barra(fimDaPonte(x, 0).setY(PONTE.altura - 0.09), fimDaPonte(x, 0.97).setY(PISO - 0.09), 0.07, 4));
    for (let i = 0; i <= N; i++) {
      const z = de - (i / N) * L;
      b.push(barra(V(x, alturaPonte(z) - 0.1, z), V(x, corrimao(z), z), i === 0 || i === N ? 0.045 : 0.022));
      if (i < N) {
        const z2 = de - ((i + 1) / N) * L;
        b.push(barra(V(x, alturaPonte(z) + 0.09, z), V(x, corrimao(z2), z2), 0.0095, 5), barra(V(x, corrimao(z), z), V(x, alturaPonte(z2) + 0.09, z2), 0.0095, 5));
        fios.fio(V(x * 0.985, corrimao(z) - 0.04, z), V(x * 0.985, corrimao(z2) - 0.04, z2), 3, 0.05, 0.085);
      }
    }
    for (const z of [de - 0.05, ate + 0.05]) flor.por(x * 1.02, corrimao(z) + 0.02, z, 0.2, 12, 0.13, 1.2);
  }
  // pilares na água
  for (const z of [25, 20.4, 15.8]) for (const x of [-0.95, 0.95]) b.push(barra(V(x, -1.4, z), V(x, alturaPonte(z) - 0.1, z), 0.09, 8));
  const ferro = new Mesh(juntar(b), branco());
  ferro.castShadow = ferro.receiveShadow = true;
  g.add(ferro);
  return g;
}

/** as duas folhas da porta branca na entrada da ponte; abrir(0..1) */
export function porta() {
  const g = assentar(new Group(), NA_PONTE);
  const mat = branco();
  // a porta é vista sempre contra a luz: o fundo das almofadas ganha um tom, senão elas somem
  const pintura = vestir(new MeshStandardMaterial({ color: '#f7f5f0', roughness: 0.5 }), {
    vCab: 'varying vec2 vL;',
    vPos: 'vL = vec2(abs(position.x), position.y);',
    fCab: `varying vec2 vL;
      float almofada(vec2 a, vec2 b){ vec2 d = max(a - vL, vL - b); return max(d.x, d.y); }`,
    fCor: `{ float d = min(min(almofada(vec2(0.15,0.16), vec2(0.87,0.82)), almofada(vec2(0.15,0.98), vec2(0.87,1.3))), almofada(vec2(0.15,1.46), vec2(0.87,2.32)));
      float vinco = exp(-abs(d) * 46.0); float dentro = exp(-abs(d + 0.066) * 70.0);
      diffuseColor.rgb *= 1.0 - 0.34*vinco - 0.26*dentro - 0.05*step(d, 0.0); diffuseColor.rgb *= 0.9 + 0.1*smoothstep(0.0, 0.5, vL.y); }`,
  });
  const LARG = 1.02;
  const topo = (x: number) => 2.36 + 0.5 * Math.sqrt(1 - (1 - x / LARG) ** 2 * 0.92);
  const folha = (lado: 1 | -1) => {
    const s = new Shape();
    s.moveTo(0, 0);
    s.lineTo(LARG - 0.004, 0);
    s.lineTo(LARG - 0.004, topo(LARG));
    for (let i = 20; i >= 0; i--) s.lineTo((i / 20) * (LARG - 0.004), topo((i / 20) * LARG));
    const gs: BufferGeometry[] = [new ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false }).translate(0, 0, -0.0225)];
    const moldura = (y0: number, y1: number) => {
      const x0 = 0.15;
      const x1 = LARG - 0.15;
      for (const z of [-0.032, 0.032])
        for (const [m, e] of [[0, 0.034], [0.055, 0.014]] as const) {
          const a = x0 + m;
          const c = x1 - m;
          const y = y0 + m;
          const Y = y1 - m;
          gs.push(caixa(c - a, e, 0.022, (a + c) / 2, y, z), caixa(c - a, e, 0.022, (a + c) / 2, Y, z), caixa(e, Y - y, 0.022, a, (y + Y) / 2, z), caixa(e, Y - y, 0.022, c, (y + Y) / 2, z));
        }
    };
    moldura(0.16, 0.82);
    moldura(0.98, 1.3);
    moldura(1.46, 2.32);
    const m = juntar(gs);
    if (lado < 0) m.scale(-1, 1, 1);
    if (lado < 0) {
      // espelhar vira as faces do avesso: refaz a ordem
      const p = m.attributes.position;
      const q = m.attributes.normal;
      for (let i = 0; i < p.count; i += 3)
        for (const at of [p, q]) {
          const a = [at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)] as const;
          at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2));
          at.setXYZ(i + 2, ...a);
        }
    }
    const corpo = new Mesh(m, pintura);
    corpo.castShadow = corpo.receiveShadow = true;
    const eixo = new Group();
    const puxador = new Mesh(barra(V(lado * (LARG - 0.07), 1.02, 0.07), V(lado * (LARG - 0.07), 1.3, 0.07), 0.011), vestir(new MeshStandardMaterial({ color: '#d4af7c', roughness: 0.35, metalness: 0.7 })));
    eixo.add(corpo, puxador);
    eixo.position.set(-lado * LARG, PONTE.altura + 0.03, PORTA);
    g.add(eixo);
    return eixo;
  };
  const [a, b] = [folha(1), folha(-1)];
  const m: BufferGeometry[] = [];
  for (const x of [-1.13, 1.13]) m.push(caixa(0.13, 2.62, 0.13, x, PONTE.altura + 1.31, PORTA), caixa(0.19, 0.06, 0.19, x, PONTE.altura + 2.63, PORTA));
  m.push(tubo(Array.from({ length: 13 }, (_, i) => V(-1.13 + (i / 12) * 2.26, PONTE.altura + 2.55 + Math.sqrt(1 - ((i - 6) / 6) ** 2 * 0.98) * 0.62, PORTA)), 0.035, 40));
  const batente = new Mesh(juntar(m), mat);
  batente.castShadow = true;
  g.add(batente);
  return {
    malha: g,
    abrir(t: number) {
      a.rotation.y = t * 1.98;
      b.rotation.y = -t * 1.98;
    },
  };
}

export function entrada(todosFios: Fios) {
  const fios = fiosEm(todosFios, NO_CAMINHO);
  const g = new Group();
  const t = tijolo();
  // patamar e degraus de tijolo
  const uvM = (geo: BufferGeometry) => {
    // projeta o tijolo pelo lado de cada face
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, p.getX(i) * 0.6, p.getZ(i) * 0.6);
      else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, p.getZ(i) * 0.6, p.getY(i) * 0.6);
      else uv.setXY(i, p.getX(i) * 0.6, p.getY(i) * 0.6);
    }
    return geo;
  };
  const gs = [caixa(3, 1.2, ESCADA.ate - PONTE.de + 0.1, 0, PONTE.altura - 0.6 + 0.004, (ESCADA.ate + PONTE.de) / 2)];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const d = (ESCADA.de - ESCADA.ate) / n;
    const y = PONTE.altura - ((i + 1) * PONTE.altura) / (n + 1);
    gs.push(caixa(3, 1.2, d, 0, y - 0.6, ESCADA.ate + d * (i + 0.5)));
  }
  const degraus = assentar(new Mesh(uvM(juntar(gs)), vestir(new MeshStandardMaterial({ map: t.cor, roughness: 1 }), {
    fCab: `${RUIDO_GLSL}\nuniform sampler2D tRelevo;`,
    uniforms: { tRelevo: { value: t.relevo } },
    fCor: 'vec4 rlv = texture2D(tRelevo, vMapUv); diffuseColor.rgb *= rlv.r * (0.86 + 0.44*nv(vMundo.xz*0.9 + vMundo.y*2.0));',
    fRug: 'roughnessFactor = rlv.a;',
    fNormal: 'normal = inclina(normal, vMapUv, (rlv.gb*2.0 - 1.0) * 0.5);',
  })), NA_PONTE);
  degraus.castShadow = degraus.receiveShadow = true;
  g.add(degraus);
  // o túnel de arcos: colunas brancas e aros duplos com travessas
  const b: BufferGeometry[] = [];
  const aros: Vector3[][] = [];
  for (let k = 0; k < ARCOS.n; k++) {
    const z = ARCOS.de + k * ARCOS.passo;
    const y = chao(...ida(NO_CAMINHO, 0, z));
    for (const x of [-1.62, 1.62]) b.push(caixa(0.15, 2.5, 0.15, x, y + 1.2, z), caixa(0.21, 0.07, 0.21, x, y + 2.44, z), caixa(0.22, 0.18, 0.22, x, y + 0.1, z));
    const aro = (R: number, H: number) => Array.from({ length: 17 }, (_, i) => V(-Math.cos((i / 16) * Math.PI) * R, y + 2.46 + Math.sin((i / 16) * Math.PI) * H, z));
    const f = aro(1.67, 1.42);
    const d = aro(1.4, 1.15);
    aros.push(f);
    b.push(tubo(f, 0.024, 48), tubo(d, 0.018, 48, 6));
    for (let i = 2; i < 16; i += 2) b.push(barra(d[i], f[i], 0.011, 5));
  }
  for (let k = 0; k < ARCOS.n - 1; k++)
    for (const i of [3, 8, 13]) {
      b.push(barra(aros[k][i], aros[k + 1][i], 0.016));
      fios.fio(aros[k][i].clone().setY(aros[k][i].y - 0.03), aros[k + 1][i].clone().setY(aros[k + 1][i].y - 0.03), 3, 0.1, 0.07);
    }
  const arcos = assentar(new Mesh(juntar(b), branco()), NO_CAMINHO);
  arcos.castShadow = arcos.receiveShadow = true;
  g.add(arcos);
  return g;
}

/** cadeira Tiffany: tudo torneado, com a almofada solta no assento */
const cadeira = () => {
  const c: BufferGeometry[] = [caixa(0.4, 0.028, 0.4, 0, 0.445, 0)];
  // a almofada é abaulada
  const a = new BoxGeometry(0.37, 0.045, 0.37, 2, 1, 2);
  const p = a.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, 0.034 - 0.75 * (p.getX(i) ** 2 + p.getZ(i) ** 2) * 0.55);
  a.computeVertexNormals();
  c.push(a.translate(0, 0.478, 0));
  for (const x of [-0.185, 0.185]) {
    c.push(barra(V(x, 0, -0.185), V(x * 0.97, 0.445, -0.18), 0.014, 5), barra(V(x * 1.03, 0, 0.21), V(x, 0.45, 0.185), 0.014, 5), barra(V(x, 0.45, 0.185), V(x * 0.96, 0.94, 0.225), 0.013, 5));
    c.push(barra(V(x, 0.17, -0.183), V(x, 0.17, 0.2), 0.009, 4), barra(V(x, 0.29, -0.182), V(x, 0.29, 0.195), 0.009, 4));
  }
  const costas = (y: number) => 0.185 + ((y - 0.45) / 0.49) * 0.04;
  for (const [y, r] of [[0.56, 0.009], [0.8, 0.009], [0.925, 0.015]] as const) c.push(barra(V(-0.18, y, costas(y)), V(0.18, y, costas(y)), r, 5));
  for (const x of [-0.108, -0.054, 0, 0.054, 0.108]) c.push(barra(V(x, 0.56, costas(0.56)), V(x, 0.8, costas(0.8)), 0.0075, 4));
  c.push(barra(V(-0.18, 0.23, -0.182), V(0.18, 0.23, -0.182), 0.009, 4));
  return juntar(c);
};
export function cadeiras(onde: { x: number; y: number; z: number; g: number }[]) {
  const m = new InstancedMesh(cadeira(), branco(), onde.length);
  const o = new Object3D();
  onde.forEach((c, i) => {
    o.position.set(c.x, c.y, c.z);
    o.rotation.y = c.g;
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function pavilhao(todosFios: Fios, todas: Flores) {
  const fios = fiosEm(todosFios, NO_PAVILHAO);
  const flor = floresEm(todas, NO_PAVILHAO);
  const g = assentar(new Group(), NO_PAVILHAO);
  const R = 8.7;
  const canto = (i: number, r: number, y: number) => V(Math.sin(((i + 0.5) / 8) * Math.PI * 2) * r, y, Math.cos(((i + 0.5) / 8) * Math.PI * 2) * r);
  // base e deck
  const oct = new Shape(Array.from({ length: 8 }, (_, i) => new Vector2(canto(i, 9.2, 0).x, -canto(i, 9.2, 0).z)));
  const deck = new Mesh(new ShapeGeometry(oct).rotateX(-Math.PI / 2).translate(0, PISO, 0), tabuas('x', 0.15, '#a9805f', NO_PAVILHAO.g));
  deck.receiveShadow = true;
  const saia = new Mesh(new CylinderGeometry(9.2, 9.35, 0.7, 8, 1, true).rotateY(Math.PI / 8).translate(0, PISO - 0.352, 0), vestir(new MeshStandardMaterial({ color: '#b9aa98', roughness: 0.95 }), { fCab: RUIDO_GLSL, fCor: 'diffuseColor.rgb *= 0.7 + 0.6*nv(vMundo.xy*3.0+vMundo.z);' }));
  saia.receiveShadow = true;
  g.add(deck, saia);
  // telhado: chapa clara nervurada, por fora e por dentro
  const pos: number[] = [];
  const uv: number[] = [];
  const Y0 = PISO + 3.02;
  const Y1 = PISO + 5.95;
  const topo = V(0, Y1, 0);
  for (let i = 0; i < 8; i++) {
    const a = canto(i, 10.3, Y0);
    const b = canto(i + 1, 10.3, Y0);
    const w = a.distanceTo(b) / 2;
    pos.push(...a.toArray(), ...b.toArray(), ...topo.toArray());
    uv.push(-w, 0, w, 0, 0, 9.6);
  }
  const tel = new (deck.geometry.constructor as typeof ShapeGeometry)();
  tel.deleteAttribute('normal');
  tel.setIndex(null);
  tel.setAttribute('position', new Float32BufferAttribute(pos, 3));
  tel.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  tel.computeVertexNormals();
  const [cv, cx] = tela(64, 4);
  const lg = cx.createLinearGradient(0, 0, 64, 0);
  for (const [k, c] of [[0, '#8e939a'], [0.06, '#ffffff'], [0.14, '#d9dde1'], [0.86, '#cfd4d9'], [0.94, '#aab0b7'], [1, '#8e939a']] as const) lg.addColorStop(k, c);
  cx.fillStyle = lg;
  cx.fillRect(0, 0, 64, 4);
  const ch = new CanvasTexture(cv);
  ch.colorSpace = SRGBColorSpace;
  ch.wrapS = ch.wrapT = RepeatWrapping;
  ch.repeat.set(2.2, 1);
  ch.anisotropy = 8;
  const telhado = new Mesh(tel, vestir(new MeshStandardMaterial({ map: ch, color: '#c3c9ce', roughness: 0.4, metalness: 0.3, side: DoubleSide }), { fCab: RUIDO_GLSL, fCor: 'float gasto = nv(vMundo.xz*0.6 + vMundo.y); diffuseColor.rgb *= 0.84 + 0.3*gasto;',
    fRug: 'roughnessFactor += (gasto - 0.5) * 0.55;',
    // a dobra em pé de cada chapa
    fNormal: `{ float f = fract(vMapUv.x); float n = (exp(-f*20.0) - exp(-(1.0 - f)*20.0)) * clamp(1.0 - fwidth(vMapUv.x)*3.0, 0.0, 1.0); normal = inclina(normal, vMapUv, vec2(n*0.55, 0.0)); }`,
    // por dentro, a chapa clara devolve a luz do dia e, à noite, a das lâmpadas
    fFim: `if (!gl_FrontFacing) { float r = length(vMundo.xz); gl_FragColor.rgb += diffuseColor.rgb * (uNevoa * 0.34 + uNevoaSol * 0.08) * (1.0 - uLampadas*0.8);
      gl_FragColor.rgb += diffuseColor.rgb * vec3(1.0,0.62,0.3) * uLampadas * (0.5 + 0.9*exp(-r*0.22)); }` }));
  telhado.castShadow = telhado.receiveShadow = true;
  g.add(telhado);
  // estrutura
  const b: BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = canto(i, R, 0);
    const c = canto(i + 1, R, 0);
    const pe = a.clone().setY(PISO);
    const cab = a.clone().setY(Y0 + 0.38);
    b.push(barra(pe, cab, 0.075, 10));
    b.push(barra(cab, V(0, Y1 - 0.1, 0), 0.05), barra(cab.clone().setY(Y0 + 0.02), c.clone().setY(Y0 + 0.02), 0.055), barra(canto(i, 10.25, Y0 - 0.02), canto(i + 1, 10.25, Y0 - 0.02), 0.06));
    // tesouras: um triângulo leve em cada água
    const meio = canto(i, 4.4, Y0 + 1.62);
    const meio2 = canto(i + 1, 4.4, Y0 + 1.62);
    b.push(barra(meio, meio2, 0.03), barra(canto(i, 4.4, Y0 + 0.02), meio, 0.024), barra(cab.clone().setY(Y0 + 0.02), V(0, Y0 + 0.02, 0), 0.034));
    fios.fio(canto(i, R - 0.2, Y0 - 0.12), V(0, Y0 + 0.55, 0), 15, 0.62, 0.09);
    // mureta: abre na ponte (i=7) e no altar, para o lago (i=3)
    if (i !== 7 && i !== 3) {
      const e = PISO + 0.95;
      b.push(barra(a.clone().setY(e), c.clone().setY(e), 0.035), barra(a.clone().setY(PISO + 0.14), c.clone().setY(PISO + 0.14), 0.022));
      for (let k = 0; k < 4; k++) {
        const p0 = a.clone().lerp(c, k / 4);
        const p1 = a.clone().lerp(c, (k + 1) / 4);
        b.push(barra(p0.clone().setY(PISO + 0.14), p1.clone().setY(e), 0.012, 5), barra(p0.clone().setY(e), p1.clone().setY(PISO + 0.14), 0.012, 5));
        if (k) b.push(barra(p0.clone().setY(PISO), p0.clone().setY(e), 0.024));
      }
    }
  }
  const est = new Mesh(juntar(b), branco());
  est.castShadow = est.receiveShadow = true;
  g.add(est);
  // cadeiras da cerimônia, com o corredor no meio
  const on: { x: number; y: number; z: number; g: number }[] = [];
  const r = sorteio(2);
  for (let z = 5.2; z > -3.4; z -= 1.02)
    for (const s of [-1, 1])
      for (let i = 0; i < 12; i++) {
        const x = s * (1.05 + i * 0.5);
        if (Math.hypot(x, z) > 7.7) continue;
        on.push({ x: x + (r() - 0.5) * 0.03, y: PISO, z: z + (r() - 0.5) * 0.04, g: (r() - 0.5) * 0.06 });
      }
  g.add(cadeiras(on));
  for (let z = 5.2; z > -3.4; z -= 2.04) for (const s of [-1, 1]) flor.por(s * 0.84, PISO + 0.2, z + 0.22, 0.2, 11, 0.13, 1.1);
  // altar: um pórtico de madeira, aberto para o lago
  const m: BufferGeometry[] = [];
  const Z = -6.5;
  for (const z of [Z, Z - 0.55]) {
    for (const x of [-1.5, 1.5]) m.push(caixa(0.09, 2.78, 0.09, x, PISO + 1.39, z));
    m.push(caixa(3.09, 0.09, 0.09, 0, PISO + 2.76, z));
  }
  for (const x of [-1.5, 0, 1.5]) m.push(caixa(0.07, 0.07, 0.55, x, PISO + 2.76, Z - 0.275));
  const portico = new Mesh(juntar(m), vestir(new MeshStandardMaterial({ color: '#7d5a40', roughness: 0.75 }), { fCab: `${RUIDO_GLSL}`, fCor: 'diffuseColor.rgb *= 0.7 + 0.6*nv(vec2(vMundo.y*1.5, (vMundo.x+vMundo.z)*24.0));' }));
  portico.castShadow = true;
  g.add(portico);
  for (let k = 0; k < 12; k++) flor.por(-1.6 + k * 0.17, PISO + 2.8 + Math.sin(k * 1.9) * 0.04, Z + 0.04, 0.27 - k * 0.013, 10, 0.16, 1.2);
  for (let k = 0; k < 8; k++) flor.por(-1.54 + Math.sin(k * 2.2) * 0.05, PISO + 2.6 - k * 0.2, Z + 0.04, 0.27 - k * 0.018, 10, 0.16, 1.2);
  for (let k = 0; k < 5; k++) flor.por(1.55 - k * 0.09, PISO + 0.16 + (4 - k) * 0.15, Z + 0.08, 0.2 + k * 0.02, 10, 0.16, 1.1);
  // os panos: o voal que forra o telhado e as cortinas do altar, que o vento move
  const panoAlto = forro(Y1, Y0, 10.3 * Math.cos(Math.PI / 8));
  // o forro antes da chapa: por baixo, o telhado que ele esconde nem é pintado
  panoAlto.renderOrder = 1;
  telhado.renderOrder = 3;
  g.add(panoAlto);
  g.add(cortinas(Z - 0.55));
  // pétalas no corredor
  const n = 900;
  const pet = new InstancedMesh(new PlaneGeometry(0.045, 0.032).rotateX(-Math.PI / 2), vestir(new MeshLambertMaterial({ side: DoubleSide }), { semVirar: true }), n);
  const o = new Object3D();
  const cor = new Color();
  for (let i = 0; i < n; i++) {
    const s = r() < 0.5 ? -1 : 1;
    o.position.set(s * (0.78 - r() ** 2 * 0.62), PISO + 0.008 + r() * 0.012, 8.6 - r() * 14.6);
    o.rotation.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5);
    o.scale.setScalar(0.7 + r() * 0.8);
    o.updateMatrix();
    pet.setMatrixAt(i, o.matrix);
    pet.setColorAt(i, cor.set(['#fbf8f1', '#f7dde3', '#fbf8f1', '#e5f1fa'][Math.floor(r() * 4)]));
  }
  pet.layers.set(SEM_REFLEXO);
  pet.receiveShadow = true;
  g.add(pet);
  return g;
}

export function arredores() {
  const g = new Group();
  // cerca branca ao longo da estrada
  const c: BufferGeometry[] = [];
  const pts = [V(66, 0, -30), V(50, 0, -43), V(-32, 0, -38), V(-80, 0, -20), V(-104, 0, 10)];
  for (let s = 0; s < pts.length - 1; s++) {
    const L = pts[s].distanceTo(pts[s + 1]);
    const n = Math.round(L / 2.6);
    let ant: Vector3 | null = null;
    for (let i = 0; i <= n; i++) {
      const p = pts[s].clone().lerp(pts[s + 1], i / n);
      p.y = chao(p.x, p.z);
      c.push(caixa(0.12, 1.35, 0.12, p.x, p.y + 0.62, p.z));
      if (ant) for (const h of [0.4, 0.78, 1.16]) c.push(barra(ant.clone().setY(ant.y + h), p.clone().setY(p.y + h), 0.045, 4));
      ant = p;
    }
  }
  const mat = branco();
  g.add(new Mesh(juntar(c), mat));
  // as casas do outro lado do lago (o salão mora em salao.ts)
  const casa = (w: number, h: number, d: number, cume: number, x: number, z: number, ry: number, telha: string, janelas: number) => {
    const k = new Group();
    const y = chao(x, z) - 0.2;
    const s = new Shape([new Vector2(-w / 2, 0), new Vector2(w / 2, 0), new Vector2(w / 2, h), new Vector2(0, h + cume), new Vector2(-w / 2, h)]);
    const corpo = new Mesh(new ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), reboco());
    const ag = Math.atan2(cume, w / 2);
    const La = Math.hypot(w / 2, cume) + 0.5;
    const t: BufferGeometry[] = [];
    for (const l of [-1, 1]) {
      const p = new BoxGeometry(La, 0.12, d + 0.9).translate((l * La) / 2, 0, 0).rotateZ(-l * ag).translate(0, h + cume + 0.08, 0);
      t.push(p.toNonIndexed());
    }
    const tl = new Mesh(juntar(t), vestir(new MeshStandardMaterial({ color: telha, roughness: 0.7 })));
    k.add(corpo, tl);
    if (janelas) {
      const j: BufferGeometry[] = [];
      for (let i = 0; i < janelas; i++) for (const l of [-1, 1]) j.push(caixa(0.06, 1.7, 1.5, (l * w) / 2, 1.9, -d / 2 + ((i + 0.5) / janelas) * d));
      j.push(caixa(3.2, 2.6, 0.06, 0, 1.3, d / 2), caixa(3.2, 2.6, 0.06, 0, 1.3, -d / 2));
      k.add(new Mesh(juntar(j), vestir(new MeshStandardMaterial({ color: '#3b4550', roughness: 0.25 }), { fFim: 'gl_FragColor.rgb += vec3(1.0,0.62,0.3) * uLampadas * 1.35;' })));
    }
    k.traverse((m) => (m.castShadow = m.receiveShadow = true));
    k.position.set(x, y, z);
    k.rotation.y = ry;
    g.add(k);
  };
  casa(9, 3, 14, 1.6, -26, -92, 0.5, '#a9796a', 0);
  casa(7, 2.8, 10, 1.5, -8, -97, 0.3, '#b08a7b', 0);
  return g;
}

/** os postes e cordões sobre o gramado das mesas */
export function cordoes(fios: Fios) {
  const noSalao = (x: number, y: number, z: number) => (([a, b]) => V(a, y, b))(ida(NO_SALAO, x, z));
  const postes = [V(-4.9, 0, 42), V(-16.5, 0, 42.6), V(-2.9, 0, 54), V(-20, 0, 51.5), V(-9.4, 0, 41.2), noSalao(-4.4, 0, 25.5), noSalao(4.4, 0, 25.5)];
  const b: BufferGeometry[] = [];
  const H = 4.5;
  for (const p of postes) {
    p.y = chao(p.x, p.z);
    b.push(barra(p, p.clone().setY(p.y + H), 0.045, 8));
  }
  const m = new Mesh(juntar(b), branco());
  m.castShadow = true;
  const T = V(GRANDE.x, chao(GRANDE.x, GRANDE.z) + 5.4, GRANDE.z);
  const alto = (i: number) => postes[i].clone().setY(postes[i].y + H - 0.08);
  for (let i = 0; i < 5; i++) fios.fio(T, alto(i), 17, 0.75, 0.12);
  fios.fio(alto(4), alto(0), 9, 0.4, 0.12);
  fios.fio(alto(4), alto(1), 9, 0.4, 0.12);
  fios.fio(alto(0), alto(2), 14, 0.6, 0.12);
  fios.fio(alto(1), alto(3), 12, 0.5, 0.12);
  fios.fio(alto(4), alto(2), 16, 0.8, 0.12);
  // e o cordão que leva das mesas até a porta do salão
  const beiral = (x: number) => noSalao(x, SALAO.y + 4.1, SALAO.fundo / 2 + 0.05);
  fios.fio(alto(2), alto(5), 26, 1.1, 0.12);
  fios.fio(alto(2), alto(6), 28, 1.1, 0.12);
  fios.fio(alto(5), beiral(-3.4), 9, 0.4, 0.12);
  fios.fio(alto(6), beiral(3.4), 9, 0.4, 0.12);
  return m;
}

export { AGUA, V };
