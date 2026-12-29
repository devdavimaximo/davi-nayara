import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Matrix4, PlaneGeometry, Quaternion, Shape, SphereGeometry, Vector3 } from 'three';
import { V, malha, mat, nuvem, pintar, relevo, repetir, sorteio, suave, torno } from './barro';
import { cor, em, folha, louca, ouro, prato, verde } from './pratos';

export const LINHO = '#b4cbe2';
const linho = mat({ color: LINHO, roughness: 0.95, sheen: 0.25, sheenRoughness: 0.6 });
/** superfície paramétrica */
function pano(nu: number, nv: number, f: (u: number, v: number) => Vector3) {
  const g = new BufferGeometry();
  const p = new Float32Array((nu + 1) * (nv + 1) * 3);
  const ix: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    f(i / nu, j / nv).toArray(p, (j * (nu + 1) + i) * 3);
    if (i < nu && j < nv) { const a = j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
  }
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** talher: perfil no plano, com a borda arredondada */
const talher = (s: Shape) => new ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.026, bevelSize: 0.016, bevelSegments: 7, curveSegments: 24 }).rotateX(-Math.PI / 2).translate(0, 0.016, 0);
const cabo = (s: Shape, topo: number, fundo: number) => { s.bezierCurveTo(0.028, topo - 0.12, 0.022, topo - 0.4, 0.034, fundo + 0.2); s.bezierCurveTo(0.052, fundo + 0.04, 0.03, fundo, 0, fundo); s.bezierCurveTo(-0.03, fundo, -0.052, fundo + 0.04, -0.034, fundo + 0.2); s.bezierCurveTo(-0.022, topo - 0.4, -0.028, topo - 0.12, -0.028, topo); };
function garfo() {
  const s = new Shape();
  s.moveTo(0.028, 0.18);
  cabo(s, 0.18, -1.02);
  s.bezierCurveTo(-0.05, 0.3, -0.115, 0.34, -0.115, 0.5);
  s.lineTo(-0.108, 0.98);
  s.lineTo(-0.088, 0.98);
  for (const x of [-0.074, -0.0095, 0.055]) { s.lineTo(x, 0.56); s.quadraticCurveTo(x + 0.0095, 0.53, x + 0.019, 0.56); s.lineTo(x + 0.0155, 0.98); s.lineTo(x + 0.05, 0.98); }
  s.lineTo(0.115, 0.5);
  s.bezierCurveTo(0.115, 0.34, 0.05, 0.3, 0.028, 0.18);
  return talher(s);
}
function faca() {
  const s = new Shape();
  s.moveTo(0.028, 0.02);
  cabo(s, 0.02, -1.02);
  s.bezierCurveTo(-0.03, 0.1, -0.1, 0.12, -0.108, 0.3);
  s.bezierCurveTo(-0.118, 0.66, -0.06, 0.92, 0.03, 1.02);
  s.bezierCurveTo(0.045, 0.7, 0.036, 0.3, 0.028, 0.02);
  return talher(s);
}
/** um lugar posto: prato de apoio com fio de ouro, prato, guardanapo serenity e talheres dourados */
export function lugar() {
  const g = new Group();
  const apoio = prato(1.42);
  g.add(apoio);
  const p2 = prato(1.06);
  p2.position.y = 0.085;
  p2.updateMatrixWorld();
  g.add(p2);
  const polido = mat({ color: '#d8b077', roughness: 0.26, metalness: 1 });
  g.add(malha(garfo().translate(-1.72, 0, 0.02), polido), malha(faca().translate(1.7, 0, 0.02), polido));
  void louca;
  return g;
}
/** guardanapo dobrado, solto do prato para receber o nome */
export function guardanapo() {
  const g = new Group();
  const m = mat({ color: '#a7c7e7', roughness: 0.9, sheen: 1, sheenRoughness: 0.5, side: DoubleSide });
  for (let k = 0; k < 3; k++) g.add(malha(relevo(pano(120, 60, (u, v) => V((u - 0.5) * (1.5 - k * 0.012), 0.03 + k * 0.026 - 0.02 * suave(0.9, 1, Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2), (v - 0.5) * (0.62 - k * 0.012))), (p) => nuvem(p.x * 3 + k * 4, 1, p.z * 3) * 0.014 + nuvem(p.x * 30, 2, p.z * 30) * 0.002), m));
  return g;
}

/** rosa aberta, pétala por pétala */
function rosa(R: number, s: number, n = 26) {
  const ps: Matrix4[] = [];
  const g: BufferGeometry[] = [];
  const r = sorteio(s);
  void ps;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = i * 2.4 + r() * 0.5;
    const q = R * (0.07 + 0.72 * t ** 0.85);
    const H = R * (0.86 - 0.5 * t ** 1.4);
    const w = 1.25 - 0.42 * t;
    g.push(pano(18, 14, (u, v) => {
      const U = u * 2 - 1;
      const borda = 1 - 0.2 * U * U - 0.05 * Math.sin(U * 5 + i);
      const h = v * borda;
      const rad = q * (0.5 + 0.5 * h ** 0.7) + R * (0.05 + 0.34 * t) * suave(0.55, 1.05, h) + 0.018 * R * Math.sin(U * 6 + i * 2) * h;
      const an = a + U * w * (0.5 + 0.5 * Math.sin(Math.min(h, 1) * 2.2));
      return V(Math.cos(an) * rad, H * h - R * 0.2 * t * suave(0.75, 1.1, h), Math.sin(an) * rad);
    }));
  }
  return g;
}
/** vincos quase apagados de toalha passada */
const ruidinho = (a: number, R: number) => Math.exp(-(((Math.sin(a * 2) * R) / 0.5) ** 2));
export function redonda() {
  const g = new Group();
  const r = sorteio(12);
  // a toalha: plana em cima, cai em pregas na borda
  const T = 8;
  g.add(malha(pano(1800, 200, (u, v) => {
    const a = u * Math.PI * 2;
    const k = suave(0.86, 0.92, v);
    const cai = Math.max(0, v - 0.885) / 0.115;
    const prega = Math.sin(a * 46 + Math.sin(a * 5) * 1.9) * 0.6 + 0.4 * Math.sin(a * 27 + Math.sin(a * 3) * 2);
    const R = v < 0.885 ? (v / 0.885) * T : T + 0.06 * suave(0, 0.2, cai) + cai ** 0.8 * (0.5 + 0.13 * prega);
    return V(Math.cos(a) * R, -0.02 - k * 0.0 - cai ** 1.5 * 2.6 + nuvem(Math.cos(a) * R * 0.7, 0, Math.sin(a) * R * 0.7, 3) * 0.05 + 0.05 * suave(0.4, 0.9, ruidinho(a, R)) * suave(3, 5, R) * suave(8, 7.4, R), Math.sin(a) * R);
  }).translate(0, 3.3, 0), ((linho.side = DoubleSide), linho)));
  const Y = 3.3;
  const petala = mat({ color: '#fff', vertexColors: true, roughness: 0.6, sheen: 0.5, side: DoubleSide });
  const folhagem = mat({ color: '#fff', vertexColors: true, roughness: 0.6, side: DoubleSide });
  const flor = (R: number, x: number, z: number, y: number, s: number, tom: string, fundo: string, inc = 0, az = 0) => {
    const m = em(x, Y + y, z, az, inc);
    g.add(malha(repetir(pintar(juntas(rosa(R, s)), (p, _n, c) => cor(fundo, tom, suave(0.0, 0.62, Math.hypot(p.x, p.z) / R) * 0.75 + suave(0.1, 0.8, p.y / R) * 0.4, c)), [m]), petala));
  };
  const juntas = (gs: BufferGeometry[]) => { const ps: number[] = []; const ix: number[] = []; for (const k of gs) { const b = ps.length / 3; ps.push(...(k.attributes.position.array as Float32Array)); for (const i of k.index!.array) ix.push(i + b); } const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(new Float32Array(ps), 3)); o.setIndex(ix); o.computeVertexNormals(); return o; };
  // folhas de eucalipto espalhadas em estrela irregular
  const fs: Matrix4[] = [];
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * 6.283 + (r() - 0.5) * 0.3;
    const L = 2.0 + r() * 1.2;
    for (let i = 0; i < 13; i++) {
      const t = i / 12;
      const d = 0.8 + t * (L - 0.8);
      const an = a + Math.sin(t * 2 + k) * 0.12;
      for (const l of [-1, 1]) fs.push(em(Math.sin(an) * d, Y + 0.42 - 0.3 * t + r() * 0.06, Math.cos(an) * d, an + l * (0.95 - t * 0.35) + (r() - 0.5) * 0.4, -0.1 + (r() - 0.5) * 0.7, l * 0.3, (1.05 - t * 0.5) * (0.85 + r() * 0.3)));
    }
  }
  g.add(malha(repetir(verde(folha(0.46, 0.3, 0.12, 0.002), '#64796a', '#a9b9a6'), fs), folhagem));
  // hortênsias serenity
  const pet = pano(6, 6, (u, v) => { const U = u * 2 - 1; const w = Math.sin(Math.PI * Math.min(v * 0.86 + 0.08, 1)) ** 0.6 * 0.078; return V(U * w, 0.012 + 0.02 * v - 0.012 * U * U, v * 0.135); });
  const hort = (x: number, z: number, R: number, s: number) => {
    const ms: Matrix4[] = [];
    const N = 130;
    for (let i = 0; i < N; i++) {
      const h = 1 - (1.25 * (i + 0.5)) / N;
      const k = Math.sqrt(1 - h * h);
      const a = i * 2.39996 + s;
      const n = V(Math.cos(a) * k, h, Math.sin(a) * k);
      const base = new Matrix4().compose(n.clone().multiplyScalar(R * (0.95 + r() * 0.1)).add(V(x, Y + 0.32, z)), new Quaternion().setFromUnitVectors(V(0, 1, 0), n).multiply(new Quaternion().setFromAxisAngle(V(0, 1, 0), r() * 6)), V(1, 1, 1).multiplyScalar(0.9 + r() * 0.35));
      for (let q = 0; q < 4; q++) ms.push(base.clone().multiply(new Matrix4().makeRotationY((q * Math.PI) / 2)));
    }
    const G = repetir(pet, ms);
    g.add(malha(pintar(G, (p, _n, c) => cor('#5f8fc4', '#c4d9ee', 0.45 + nuvem(p.x * 5, p.y * 5, p.z * 5) * 1.7, c)), petala));
    g.add(malha(new SphereGeometry(R * 0.9, 24, 16).translate(x, Y + 0.32, z), mat({ color: '#3f628a', roughness: 1 })));
  };
  hort(0.98, 0.36, 0.56, 1);
  hort(-0.7, 0.86, 0.52, 2);
  hort(-0.36, -1.04, 0.55, 3);
  hort(0.72, -0.86, 0.4, 5);
  // rosas brancas
  const B = '#fdfaf3';
  const F = '#ecd9bd';
  flor(0.72, 0.02, 0.02, 0.62, 4, B, F);
  flor(0.6, 0.3, 1.12, 0.42, 7, B, F, 0.3, 0.3);
  flor(0.58, -1.12, -0.12, 0.42, 9, B, F, 0.3, -1.6);
  flor(0.54, 0.26, -0.98 - 0.28, 0.44, 11, B, F, 0.3, 3);
  flor(0.5, 1.3, -0.42, 0.36, 13, B, F, 0.35, 1.9);
  flor(0.42, -1.2, 0.78, 0.3, 15, '#fbf1e4', '#e6c9a4', 0.4, -1);
  flor(0.42, 1.06, 1.12, 0.3, 17, '#fbf1e4', '#e6c9a4', 0.4, 0.8);
  flor(0.4, -1.04, -0.92, 0.3, 19, B, F, 0.4, -2.3);
  // miosótis miúdos entre elas
  const mi: Matrix4[] = [];
  for (let i = 0; i < 150; i++) { const a = r() * 6.283; const d = 1.15 + r() * 0.75; mi.push(em(Math.cos(a) * d, Y + 0.5 + r() * 0.25 - (d - 1.1) * 0.25, Math.sin(a) * d, 0, 0, 0, 0.5 + r())); }
  g.add(malha(repetir(new SphereGeometry(0.036, 14, 10), mi), mat({ color: '#fdfdfb', roughness: 0.5 })));
  // velas em copos de borda dourada
  const cera = mat({ color: '#fbf3e2', roughness: 0.5 });
  for (const a of [0.5, 2.6, 4.7]) {
    const [x, z] = [Math.sin(a) * 3.0, Math.cos(a) * 3.0];
    g.add(malha(torno([[0.001, 0], [0.27, 0], [0.3, 0.03], [0.3, 0.6], [0.285, 0.6], [0.28, 0.42]], 90).translate(x, Y, z), louca), malha(new CylinderGeometry(0.283, 0.283, 0.4, 80).translate(x, Y + 0.22, z), cera));
    g.add(malha(torno([[0.29, 0.592], [0.304, 0.592], [0.304, 0.612], [0.282, 0.612], [0.282, 0.592], [0.29, 0.592]], 90).translate(x, Y, z), ouro));
    g.add(malha(new CylinderGeometry(0.012, 0.012, 0.1, 10).translate(x, Y + 0.46, z), mat({ color: '#2b211a', roughness: 1 })));
  }
  void PlaneGeometry;
  return g;
}
