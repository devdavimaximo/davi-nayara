import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARCOS, NO_CAMINHO, type Quadro, chao, ida } from './mapa';
import { vestir } from './materiais';
import { sorteio } from './semente';

/** uma pétala em concha: grade n×n curvada, com o tom mais fundo na base */
function petala(n: number, larg: number, alt: number, concha: number, vira: number, base = 0.55) {
  const pos: number[] = [];
  const cor: number[] = [];
  const ix: number[] = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const v = j / n;
      const w = larg * Math.sin(Math.PI * (0.17 + 0.52 * v));
      pos.push(u * w, alt * v * (1 - 0.3 * u * u * v), -concha * (1 - (u * u + (v - 0.45) ** 2 * 1.6)) + vira * v ** 3);
      const s = base + (1.04 - base) * v ** 0.7;
      cor.push(s, s * (0.96 + 0.04 * v), s * (0.9 + 0.1 * v));
      if (i < n && j < n) {
        const k = j * (n + 1) + i;
        ix.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(cor), 3));
  g.setIndex(ix);
  return g;
}
const pronta = (gs: BufferGeometry[], arredonda = 0.45) => {
  const g = mergeGeometries(gs);
  g.computeVertexNormals();
  // mistura a normal da pétala com a da flor inteira: a luz corre macia pelo volume
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const a = new Vector3();
  const b = new Vector3();
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(n, i);
    b.fromBufferAttribute(p, i);
    b.y += 0.25;
    b.normalize();
    if (a.dot(b) < 0) a.negate();
    a.lerp(b, arredonda).normalize();
    n.setXYZ(i, a.x, a.y, a.z);
  }
  return g;
};

/** rosa de jardim aberta, raio ~0,5, olhando para +Y */
function rosa(n: number) {
  const r = sorteio(5);
  const gs: BufferGeometry[] = [];
  const voltas = [
    { q: 3, raio: 0.03, abre: 0.12, t: 0.42 },
    { q: 4, raio: 0.08, abre: 0.3, t: 0.52 },
    { q: 5, raio: 0.13, abre: 0.56, t: 0.62 },
    { q: 6, raio: 0.17, abre: 0.88, t: 0.68 },
    { q: 6, raio: 0.18, abre: 1.2, t: 0.7 },
  ];
  voltas.forEach((v, k) => {
    for (let i = 0; i < v.q; i++) {
      const g = petala(n, v.t * 0.5, v.t * 0.72, 0.12 + 0.03 * k, 0.1 + 0.05 * k, 0.5 + k * 0.05);
      g.applyMatrix4(new Matrix4().makeRotationX(v.abre + (r() - 0.5) * 0.12));
      g.translate(0, -0.12 - 0.02 * k, v.raio);
      g.applyMatrix4(new Matrix4().makeRotationY(((i + k * 0.5) / v.q) * Math.PI * 2 + (r() - 0.5) * 0.25));
      gs.push(g);
    }
  });
  return pronta(gs);
}
/** rosa de jardim vista de pertinho: pétalas largas que se abraçam em volta do miolo */
function rosaPerto() {
  const r = sorteio(15);
  const gs: BufferGeometry[] = [];
  const voltas = [3, 3, 4, 5, 5, 6, 7];
  const N = 7;
  voltas.forEach((q, k) => {
    const f = k / (voltas.length - 1);
    const raio = 0.07 + f * 0.33;
    const alto = 0.5 - f * 0.2;
    const vira = 0.015 + f * f * 0.13;
    for (let i = 0; i < q; i++) {
      const a0 = ((i + k * 0.5) / q) * Math.PI * 2 + (r() - 0.5) * 0.3;
      const meia = (Math.PI / q) * (1.38 + r() * 0.25);
      const jeito = r() * 6;
      const pos: number[] = [];
      const cor: number[] = [];
      const ix: number[] = [];
      for (let j = 0; j <= N; j++)
        for (let l = 0; l <= N; l++) {
          const u = (l / N) * 2 - 1;
          const v = j / N;
          const a = a0 + u * meia * (0.5 + 0.5 * Math.sin(Math.PI * (0.12 + 0.5 * v)));
          const onda = Math.sin(u * 4 + jeito) * 0.012 * v;
          const d = raio * (0.2 + 0.8 * v ** 0.55) + u * 0.022 + vira * v ** 4 + onda;
          const topo = 1 - 0.34 * Math.abs(u) ** 2.6 * v;
          pos.push(Math.cos(a) * d, -0.2 + (alto + 0.06) * v * topo - vira * 0.55 * v ** 7 + onda, Math.sin(a) * d);
          const s = 0.42 + 0.6 * v ** 0.8;
          cor.push(s, s * (0.93 + 0.07 * v), s * (0.84 + 0.15 * v));
          if (l < N && j < N) {
            const m = j * (N + 1) + l;
            ix.push(m, m + 1, m + N + 1, m + 1, m + N + 2, m + N + 1);
          }
        }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('color', new BufferAttribute(new Float32Array(cor), 3));
      g.setIndex(ix);
      gs.push(g);
    }
  });
  const g = mergeGeometries(gs);
  g.computeVertexNormals();
  return g;
}
/** folha larga de eucalipto, comprimento 1 */
const folhaPerto = () => pronta([petala(5, 0.24, 1, 0.05, -0.16, 0.7)], 0.1);
/** hortênsia: uma bola de florzinhas de quatro pétalas */
function hortensia(n: number, perto = false) {
  const r = sorteio(6);
  const gs: BufferGeometry[] = [];
  const q = new Quaternion();
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / n) * 1.45;
    const a = i * 2.39996;
    const h = Math.sqrt(1 - Math.min(y * y, 1));
    const d = new Vector3(Math.cos(a) * h, y, Math.sin(a) * h);
    q.setFromUnitVectors(new Vector3(0, 0, 1), d);
    const t = (perto ? 0.115 : 0.17) + r() * 0.05;
    for (let k = 0; k < 4; k++) {
      const p = perto ? petala(2, t * 0.6, t, 0.02, 0.012, 0.5) : petala(1, t * 0.55, t, 0.012, -0.02, 0.72);
      p.applyMatrix4(new Matrix4().makeRotationZ((k * Math.PI) / 2 + r()));
      p.applyQuaternion(q);
      p.translate(d.x * 0.42, d.y * 0.4, d.z * 0.42);
      gs.push(p);
    }
  }
  return pronta(gs, perto ? 0.45 : 0.75);
}
/** ramo de folhas, comprimento 1, crescendo em +Y */
function galho() {
  const r = sorteio(9);
  const gs: BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) {
    const t = i / 13;
    const f = petala(1, 0.09 * (1 - t * 0.4), 0.27 * (1 - t * 0.3), 0.012, 0.03, 0.75);
    f.applyMatrix4(new Matrix4().makeRotationX(0.7 + r() * 0.5));
    f.applyMatrix4(new Matrix4().makeRotationY(i * 2.3 + r()));
    f.translate(Math.sin(t * 2) * 0.09, t, 0);
    gs.push(f);
  }
  return pronta(gs, 0.2);
}

/** a partir de quantos metros a flor simples já não se distingue da outra */
const LONGE = 21;
const CORES_ROSA = ['#fdfaf3', '#fbf6ea', '#f8f1e2', '#f7dde3', '#fdfaf3'];
const CORES_HORT = ['#cfe1f2', '#fbfaf6', '#a7c7e7', '#e5f1fa', '#fbfaf6'];
const VERDES = ['#8b9a72', '#7a8a63', '#a7b88f', '#6f8060'];

export type Flores = ReturnType<typeof criarFlores>;
/** arranjos: \`por\` espalha flores numa bola de raio R; no fim, tudo vira três desenhos */
export function criarFlores(leve: boolean) {
  const rosas: Matrix4[] = [];
  const horts: Matrix4[] = [];
  const folhas: Matrix4[] = [];
  const rosasPerto: Matrix4[] = [];
  const hortsPerto: Matrix4[] = [];
  const folhasPerto: Matrix4[] = [];
  const r = sorteio(12);
  const o = new Object3D();
  const d = new Vector3();
  const q = new Quaternion();
  const cima = new Vector3(0, 1, 0);
  const virar = (v: Vector3) => q.setFromUnitVectors(cima, v).multiply(new Quaternion().setFromEuler(new Euler(0, r() * 6.28, 0)));
  /** n flores na superfície de uma bola de raio R; t é o tamanho da flor; perto: vista de pertinho, com mais pétala */
  const por = (x: number, y: number, z: number, R: number, n: number, t = 0.13, verde = 1, perto = false) => {
    const m = perto ? n : Math.max(3, Math.round(n * (leve ? 0.62 : 1)));
    const g0 = r() * 6;
    for (let i = 0; i < m; i++) {
      const h = 1 - ((i + 0.5) / m) * 1.7;
      const a = g0 + i * 2.39996;
      const k = Math.sqrt(1 - h * h);
      d.set(Math.cos(a) * k, h, Math.sin(a) * k);
      const R2 = R * (0.78 + r() * 0.36);
      o.position.set(x + d.x * R2, y + d.y * R2 * 0.85, z + d.z * R2);
      o.quaternion.copy(virar(d));
      const hort = r() < (perto ? 0.24 : 0.36);
      o.scale.setScalar(t * (hort ? 1.25 : 1) * (0.8 + r() * 0.45) * (leve && !perto ? 1.18 : 1));
      o.updateMatrix();
      (perto ? (hort ? hortsPerto : rosasPerto) : hort ? horts : rosas).push(o.matrix.clone());
    }
    if (perto) {
      for (let i = 0; i < m * verde; i++) {
        const a = g0 + i * 2.39996;
        d.set(Math.cos(a), -0.05 + r() * 0.4, Math.sin(a)).normalize();
        o.position.set(x + d.x * R * 0.7, y - R * 0.3, z + d.z * R * 0.7);
        o.quaternion.copy(virar(d));
        o.scale.setScalar(R * (0.55 + r() * 0.3));
        o.updateMatrix();
        folhasPerto.push(o.matrix.clone());
      }
      return;
    }
    for (let i = 0; i < m * 1.5 * verde; i++) {
      d.set(r() - 0.5, r() * 0.9 - 0.42, r() - 0.5).normalize();
      o.position.set(x + d.x * R * 0.35, y + d.y * R * 0.3, z + d.z * R * 0.35);
      o.quaternion.copy(virar(d));
      o.scale.setScalar((R * 0.75 + t * 0.7) * (0.75 + r() * 0.5));
      o.updateMatrix();
      folhas.push(o.matrix.clone());
    }
  };
  const malha = () => {
    const g = new Group();
    const c = new Color();
    const mat = (luz: number, perto = false) =>
      vestir(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
        semVirar: !perto,
        fFim: `gl_FragColor.rgb += diffuseColor.rgb * (uSolCor * 0.05 + uSolCor * pow(max(dot(normalize(vMundo - cameraPosition), uSol), 0.0), 3.0) * ${luz.toFixed(2)});${perto ? ' gl_FragColor.rgb += diffuseColor.rgb * vec3(1.0, 0.84, 0.7) * uLampadas * 0.24;' : ' gl_FragColor.rgb += diffuseColor.rgb * vec3(1.0, 0.72, 0.5) * uLampadas * 0.06;'}`,
      });
    /** em trechos do terreno, para os que estão fora da tela não custarem nada */
    const noSalao = (x: number, z: number) => x > 15 && z > 40;
    const trecho = leve ? (x: number, z: number) => (noSalao(x, z) ? 2 : z < 32 ? 0 : 1) : (x: number, z: number) => (noSalao(x, z) ? 4 : z < 10 ? 0 : z < 32 ? 1 : z < 43 ? 2 : 3);
    const T = leve ? 3 : 5;
    const mesaFina = new Group();
    g.add(mesaFina);
    type Leva = { l: Matrix4[]; tons: string[] };
    const tingir = (l: Matrix4[], cores: string[]): Leva => ({ l, tons: l.map(() => cores[Math.floor(r() * cores.length)]) });
    const trechos: { caixa: Box3; a: InstancedMesh; b: InstancedMesh; semMesa: number }[] = [];
    const por = (geo: BufferGeometry, material: MeshLambertMaterial, { l, tons }: Leva, onde: Group) => {
      const m = new InstancedMesh(geo, material, l.length);
      l.forEach((x, i) => {
        m.setMatrixAt(i, x);
        m.setColorAt(i, c.set(tons[i]));
      });
      m.castShadow = m.receiveShadow = true;
      onde.add(m);
      return m;
    };
    /** cada trecho tem a flor de perto e a de longe; só uma das duas é desenhada. As da mesa do convidado vão no fim da lista, para saírem quando as finas entram */
    const espalhar = (geo: BufferGeometry, simples: BufferGeometry, material: MeshLambertMaterial, base: Leva, mesa: Leva) => {
      for (let t = 0; t < T; t++) {
        const ix = base.l.map((_, i) => i).filter((i) => trecho(base.l[i].elements[12], base.l[i].elements[14]) === t);
        const leva: Leva = { l: ix.map((i) => base.l[i]), tons: ix.map((i) => base.tons[i]) };
        const semMesa = leva.l.length;
        if (t === T - 1) {
          leva.l.push(...mesa.l);
          leva.tons.push(...mesa.tons);
        }
        if (!leva.l.length) continue;
        const caixa = new Box3().setFromPoints(leva.l.map((x) => new Vector3().setFromMatrixPosition(x)));
        trechos.push({ caixa, a: por(geo, material, leva, g), b: por(simples, material, leva, g), semMesa });
      }
    };
    const [r1, h1, r2, h2, v2, v1] = [tingir(rosas, CORES_ROSA), tingir(horts, CORES_HORT), tingir(rosasPerto, CORES_ROSA), tingir(hortsPerto, CORES_HORT), tingir(folhasPerto, VERDES), tingir(folhas, VERDES)];
    espalhar(rosa(leve ? 2 : 3), rosa(1), mat(0.22), r1, r2);
    espalhar(hortensia(leve ? 26 : 46), hortensia(leve ? 16 : 22), mat(0.2), h1, h2);
    const ramos = galho();
    espalhar(ramos, ramos, mat(0.4), v1, { l: [], tons: [] });
    por(rosaPerto(), mat(0.22, true), r2, mesaFina);
    por(hortensia(150, true), mat(0.2, true), h2, mesaFina);
    por(folhaPerto(), mat(0.3, true), v2, mesaFina);
    const chegar = (perto: boolean, olho: Vector3) => {
      for (const t of trechos) {
        t.b.visible = t.caixa.distanceToPoint(olho) > LONGE;
        t.a.visible = !t.b.visible;
        t.a.count = t.b.count = perto ? t.semMesa : t.a.instanceMatrix.count;
      }
      mesaFina.visible = perto;
    };
    return { malha: g, chegar };
  };
  return { por, malha };
}

/** as mesmas flores, para quem desenha num trecho do sítio */
export const floresEm = (f: Flores, q: Quadro): Flores => ({ ...f, por: (x, y, z, ...resto) => f.por(...(([a, b]) => [a, y, b] as const)(ida(q, x, z)), ...resto) });

/** guirlanda no primeiro e no último arco da entrada */
export function guirlandas(todas: Flores) {
  const f = floresEm(todas, NO_CAMINHO);
  for (const [i, k] of [ARCOS.n - 1, 0].entries()) {
    const Z = ARCOS.de + ARCOS.passo * k;
    const y = chao(...ida(NO_CAMINHO, 0, Z));
    for (let j = 0; j <= 22; j++) {
      const t = (j / 22) * Math.PI;
      if (i === 1 && j > 12) continue;
      const cheio = 0.16 + 0.07 * Math.abs(Math.sin(j * 1.7)) + (j < 5 ? 0.06 : 0);
      f.por(-Math.cos(t) * 1.6, y + 2.42 + Math.sin(t) * 1.4, Z, cheio, 7, 0.15, 1.3);
    }
    for (let j = 0; j < 5; j++) f.por(-1.62, y + 2.3 - j * 0.27, Z + 0.04, 0.19 - j * 0.02, 6, 0.14, 1.4);
    for (const x of [-1.7, 1.7]) {
      f.por(x, y + 0.3, Z + 0.28, 0.34, 18, 0.17, 1.2);
      f.por(x * 1.06, y + 0.55, Z + 0.1, 0.24, 9, 0.15, 1.3);
    }
  }
}
