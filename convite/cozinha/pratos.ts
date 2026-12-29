import { Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Matrix4, PlaneGeometry, Quaternion, TorusGeometry, Vector3, type BufferGeometry, LatheGeometry, Vector2, type Mesh } from 'three';
import { BoxGeometry, SphereGeometry, V, esculpir, funde, juntar, malha, mat, nuvem, pintar, relevo, repetir, ruido, sorteio, suave, torno, tubo } from './barro';

export const louca = mat({ color: '#f6f4ef', roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.08 });
export const ouro = mat({ color: '#d9ae6a', roughness: 0.22, metalness: 1 });
const verdeFolha = mat({ color: '#ffffff', vertexColors: true, roughness: 0.42, side: DoubleSide, clearcoat: 0.25, clearcoatRoughness: 0.35 });
export const cor = (a: string, b: string, t: number, c: Color) => c.set(a).lerp(new Color(b), Math.min(Math.max(t, 0), 1));

/** prato fundo de borda larga, com um fio de ouro. y = 0 é a mesa; o miolo fica em FUNDO */
export const FUNDO = 0.075;
export function prato(R = 1.4) {
  const g = new Group();
  g.add(malha(torno([[0.001, 0.02], [0.82, 0.02], [0.84, 0], [0.9, 0], [0.93, 0.03], [1.12, 0.09], [1.38, 0.15], [1.4, 0.158], [1.402, 0.168], [1.395, 0.176], [1.37, 0.174], [1.12, 0.122], [1.0, 0.096], [0.93, 0.08], [0.88, 0.075], [0.001, 0.075]].map(([x, y]) => [x * (R / 1.4), y] as [number, number]), 220), louca));
  const fio = new TorusGeometry(1.388 * (R / 1.4), 0.0085, 12, 260).rotateX(Math.PI / 2).translate(0, 0.1745, 0);
  g.add(malha(fio, ouro));
  return g;
}

/** folha curva: comprimento, largura, quanto curva e quanto ondula */
export function folha(c: number, l: number, curva: number, onda: number, serra = 0) {
  const g = new PlaneGeometry(1, 1, 24, 48);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const t = p.getY(i) + 0.5;
    const w = l * Math.sin(Math.PI * t ** 0.72) ** 0.8 * (1 + serra * Math.abs(Math.sin(t * 34)) * Math.abs(u));
    const x = u * w * 0.5;
    p.setXYZ(i, x, Math.sin(t * Math.PI * 0.9) * curva * c + (u * u) * w * 0.32 + onda * Math.sin(t * 19 + u * 2) * Math.abs(u) - Math.exp(-u * u * 260) * 0.006 - 0.004 * Math.exp(-((Math.sin((t - Math.abs(u) * 0.16) * 40)) ** 2) * 9), t * c);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
export const verde = (g: BufferGeometry, a: string, b: string) => pintar(g, (p, _n, c) => cor(a, b, 0.5 + nuvem(p.x * 6, p.y * 6, p.z * 6) * 1.2, c));
export const em = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1) => new Matrix4().compose(V(x, y, z), new Quaternion().setFromAxisAngle(V(0, 1, 0), ry).multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), rx)).multiply(new Quaternion().setFromAxisAngle(V(0, 0, 1), rz)), V(s, s, s));
export const folhas = (ms: Matrix4[], c = 0.3, l = 0.17, a = '#3f6b2c', b = '#76a046', serra = 0) => malha(repetir(verde(folha(c, l, 0.22, 0.008, serra), a, b), ms), verdeFolha);

/** endro e alecrim: um talo com agulhas */
function ramo(alt: number, n: number, agulha: number, abre: number, fio: number, semente = 1) {
  const r = sorteio(semente);
  const gs: BufferGeometry[] = [tubo([V(0, 0, 0), V(0.02 * alt, alt * 0.5, 0.05 * alt), V(0, alt, 0.16 * alt)], () => fio * 1.3, 20, 6)];
  for (let i = 0; i < n; i++) {
    const t = 0.18 + (0.82 * i) / n;
    const a = i * 2.4 + r();
    const o = V(0.02 * alt * Math.sin(t * 3), alt * t, 0.16 * alt * t * t);
    const L = agulha * (0.7 + r() * 0.5) * (1.15 - t * 0.5);
    gs.push(tubo([o, o.clone().add(V(Math.cos(a) * L * 0.5 * abre, L * 0.42, Math.sin(a) * L * 0.5 * abre)), o.clone().add(V(Math.cos(a) * L * abre, L * 0.66, Math.sin(a) * L * abre))], (k) => fio * (1.05 - k * 0.8), 6, 5));
  }
  return juntar(gs);
}

/** creme em bico de confeiteiro */
const creme = (R: number, H: number, giro = 5, g = 9) => {
  const k = new CylinderGeometry(1, 1, 1, 220, 90);
  const p = k.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const degrau = 0.5 + 0.5 * Math.cos(((t * 3) % 1) * Math.PI * 2 - Math.PI);
    const r = R * (1 - t) ** 0.62 * (0.8 + 0.2 * degrau) * (1 + 0.1 * Math.abs(Math.sin((a * g) / 2 + t * giro))) * Math.min(1, Math.hypot(p.getX(i), p.getZ(i)));
    p.setXYZ(i, Math.sin(a) * r, t * H, Math.cos(a) * r);
  }
  k.deleteAttribute('uv');
  return relevo(k, () => 0);
};

// ---------- 1. entradas
export function entradas() {
  const g = prato();
  const r = sorteio(7);
  const pao = mat({ color: '#fff', vertexColors: true, roughness: 0.75 });
  const base = (R: number, h: number, s: number) =>
    pintar(relevo(new CylinderGeometry(R, R * 0.97, h, 120, 14).toNonIndexed(), (p) => nuvem(p.x * 9 + s, p.y * 9, p.z * 9) * 0.02 + nuvem(p.x * 34, p.y * 34 + s, p.z * 34, 3) * 0.013), (p, n, c) => {
      const d = Math.hypot(p.x, p.z) / R;
      cor('#f0d3a0', '#a7642c', suave(0.62, 1.02, d) * 0.8 + nuvem(p.x * 12, p.y * 12, p.z * 12 + s) * 0.75 + (n.y > 0.5 ? 0 : 0.15), c);
    });
  const salmao = mat({ color: '#fff', vertexColors: true, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.18, sheen: 0.2 });
  /** uma fita de salmão enrolada em rosa */
  const rosa = (s: number) => {
    const G = new PlaneGeometry(1, 1, 420, 22);
    const p = G.attributes.position;
    const cs: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i) + 0.5;
      const v = p.getY(i) + 0.5;
      const a = t * Math.PI * 2 * 2.7 + s;
      const R = 0.028 + 0.135 * t ** 0.9;
      const abre = v * v * (0.03 + 0.1 * t);
      const on = Math.sin(a * 3.1 + s) * 0.016 * v * (0.3 + t);
      p.setXYZ(i, Math.cos(a) * (R + abre + on), v * (0.19 - 0.06 * t) + Math.sin(a * 2.3) * 0.014 * v, Math.sin(a) * (R + abre + on));
      cs.push(t, v);
    }
    G.deleteAttribute('uv');
    G.computeVertexNormals();
    let i = 0;
    return pintar(G, (_p, _n, c) => {
      const [t, v] = [cs[i * 2], cs[i * 2 + 1]];
      i++;
      const lista = suave(0.86, 0.99, Math.abs(Math.sin(t * 62 + v * 2.6 + Math.sin(v * 5) * 0.6)));
      cor('#f0703f', '#fbd3b8', lista * 0.75 + v * 0.16, c);
    });
  };
  salmao.side = DoubleSide;
  const nata = mat({ color: '#fbf6ea', roughness: 0.34, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const endro = mat({ color: '#4f7a34', roughness: 0.5 });
  const ovas = mat({ color: '#f0641c', roughness: 0.06, clearcoat: 1, transmission: 0.35, ior: 1.35, thickness: 0.05 });
  const onde: [number, number][] = [[0, 0.58], [2.094, 0.58], [4.189, 0.58]];
  onde.forEach(([a, d], i) => {
    const [x, z] = [Math.sin(a + 0.25) * d, Math.cos(a + 0.25) * d];
    const m = new Matrix4().makeTranslation(x, FUNDO, z);
    g.add(malha(base(0.265, 0.1, i * 5).translate(0, 0.055, 0).applyMatrix4(m), pao));
    g.add(malha(creme(0.215, 0.16).translate(0, 0.1, 0).applyMatrix4(m), nata));
    g.add(malha(rosa(i * 2).translate(0, 0.165, 0).applyMatrix4(m), salmao));
    g.add(malha(ramo(0.24, 34, 0.1, 0.95, 0.0038, i + 3).rotateZ(-0.5).rotateY(i * 2 + 1).translate(0.06, 0.24, 0.03).applyMatrix4(m), endro));
    const bs: Matrix4[] = [];
    for (let k = 0; k < 7; k++) { const an = k * 2.4 + i; const q = 0.03 + 0.012 * k; bs.push(new Matrix4().makeTranslation(x - 0.13 + Math.cos(an) * q * 0.6, FUNDO + 0.21 + (k < 3 ? 0.028 : 0), z + 0.13 + Math.sin(an) * q * 0.6)); }
    g.add(malha(repetir(new SphereGeometry(0.021, 20, 14), bs), ovas));
  });
  // bruschettas
  const tomate = mat({ color: '#b3200e', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.22 });
  const queijo = mat({ color: '#fdf9ee', roughness: 0.3, clearcoat: 0.35 });
  onde.forEach(([a, d], i) => {
    const [x, z] = [Math.sin(a + 0.25 + 1.047) * d, Math.cos(a + 0.25 + 1.047) * d];
    const giro = a + 0.9 + i;
    const m = em(x, FUNDO, z, giro);
    const fatia = pintar(relevo(new BoxGeometry(0.62, 0.11, 0.38, 90, 16, 60).toNonIndexed(), (p) => {
      const k = Math.max(Math.abs(p.x) / 0.31, Math.abs(p.z) / 0.19);
      return nuvem(p.x * 26 + i, p.y * 26, p.z * 26, 3) * 0.03 - suave(0.8, 1, k) * 0.03 * (Math.abs(p.x) > 0.25 && Math.abs(p.z) > 0.13 ? 2.1 : 0.4);
    }), (p, n, c) => cor('#f3dcae', '#9c5a25', suave(0.6, 1.05, Math.max(Math.abs(p.x) / 0.31, Math.abs(p.z) / 0.19)) * 0.75 + nuvem(p.x * 10, p.y * 10 + i, p.z * 10) * 0.8 + (n.y > 0.4 ? 0.02 : 0.35), c));
    g.add(malha(fatia.translate(0, 0.06, 0).applyMatrix4(m), pao));
    const ts: Matrix4[] = [];
    const qs: Matrix4[] = [];
    for (let k = 0; k < 46; k++) {
      const u = (r() - 0.5) * 0.48;
      const w = (r() - 0.5) * 0.27;
      const topo = 0.045 * (1 - (u / 0.3) ** 2) * (1 - (w / 0.18) ** 2) * (k / 20);
      (k % 7 === 3 ? qs : ts).push(m.clone().multiply(em(u, 0.145 + topo, w, r() * 6, (r() - 0.5) * 1.2, (r() - 0.5) * 1.2, 0.8 + r() * 0.5)));
    }
    const cubo = () => relevo(new BoxGeometry(0.076, 0.058, 0.07, 8, 8, 8).toNonIndexed(), (p) => -0.009 * suave(0.046, 0.062, p.length()) + nuvem(p.x * 30, p.y * 30, p.z * 30) * 0.004);
    g.add(malha(repetir(cubo(), ts), tomate), malha(repetir(cubo(), qs), queijo));
    g.add(folhas([m.clone().multiply(em(0.03, 0.215, -0.03, 1.1 + i, -0.12)), m.clone().multiply(em(0.03, 0.21, -0.02, 3.4 + i, -0.2, 0, 0.74))], 0.2, 0.14, '#2f6a24', '#69a13e'));
  });
  // balsâmico
  const bal = mat({ color: '#1c0b07', roughness: 0.05, clearcoat: 1 });
  const gotas: Matrix4[] = [];
  for (let k = 0; k < 13; k++) { const a = -0.5 + k * 0.105; const s = 0.018 + 0.03 * Math.abs(Math.sin(k * 1.9)); gotas.push(new Matrix4().makeScale(s, s * 0.26, s).setPosition(Math.sin(a) * 1.0, 0.103 + 0.0, Math.cos(a) * 1.0)); }
  g.add(malha(repetir(new SphereGeometry(1, 32, 16), gotas), bal));
  g.add(folhas([em(0, FUNDO + 0.02, 0, 0.4, -0.35), em(0, FUNDO + 0.02, 0, 2.5, -0.4), em(0, FUNDO + 0.02, 0, 4.5, -0.3)], 0.24, 0.15, '#35692a', '#7aa84a'));
  return g;
}

// ---------- 2. buffet
function camarao(s: number) {
  const N = 9;
  const c: Vector3[] = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; const a = -0.5 + t * 3.75; const R = 0.16 - 0.03 * t; c.push(V(Math.cos(a) * R, 0.012 * Math.sin(t * 3), Math.sin(a) * R)); }
  const cs: number[] = [];
  const corpo = tubo(c, (t) => { const k = (t * N) % 1; return (0.083 * (1 - t * 0.6) * suave(-0.09, 0.09, t) * (1 + 0.1 * (1 - k) * suave(0, 0.18, k)) + 0.001); }, 220, 30, 1.12);
  const n = 220 * 30 + 30;
  for (let i = 0; i < n; i++) cs.push(Math.floor(i / 30) / 220, (i % 30) / 30);
  let i = 0;
  pintar(corpo, (p, _n, k) => {
    const [t, u] = [cs[i * 2], cs[i * 2 + 1]];
    i++;
    const j = (t * N) % 1;
    const dorso = 0.5 + 0.5 * Math.cos((u - 0.5) * Math.PI * 2);
    cor('#fad2b4', '#ec6a33', 0.12 + dorso * 0.36 + suave(0.75, 0.0, j) * 0.36 * (0.3 + dorso) + suave(0.82, 1, t) * 0.7 + nuvem(p.x * 16, p.y * 16, p.z * 16 + s) * 0.7, k);
  });
  const gs = [corpo];
  const f = c[14];
  const dir = c[14].clone().sub(c[13]).normalize();
  for (const a of [-0.5, 0, 0.5]) {
    const h = folha(0.14, 0.075, 0.05, 0.002);
    h.rotateY(Math.atan2(dir.x, dir.z) + a).translate(f.x, f.y, f.z);
    gs.push(pintar(h, (_p, _n, k) => k.set('#e4562a')));
  }
  return juntar(gs);
}
export function buffet() {
  const g = prato();
  const r = sorteio(21);
  // risoto
  const monte = (x: number, z: number) => { const d = Math.hypot(x / 0.56, z / 0.5); return 0.23 * (1 - suave(0.15, 1.02, d)) + (d < 1.05 ? 0.012 : -1) + nuvem(x * 7, 1, z * 7) * 0.05 * (1 - suave(0.7, 1, d)); };
  const O = V(-0.38, FUNDO, 0.1);
  const cremoso = mat({ color: '#ecd08f', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
  g.add(malha(esculpir((p) => Math.max((p.y - O.y - monte(p.x - O.x, p.z - O.z)) * 0.7, O.y - 0.004 - p.y), V(O.x, O.y + 0.1, O.z), 0.66, 130), cremoso));
  const grao = relevo(new SphereGeometry(1, 14, 10), () => 0).scale(0.019, 0.017, 0.047);
  const graos: Matrix4[] = [];
  while (graos.length < 2500) {
    const x = (r() - 0.5) * 1.2; const z = (r() - 0.5) * 1.1; const y = monte(x, z);
    if (y < -0.1) continue;
    graos.push(em(O.x + x, O.y + y + (r() - 0.62) * 0.02, O.z + z, r() * 6.3, (r() - 0.5) * 0.55, 0, 0.85 + r() * 0.3));
  }
  g.add(malha(repetir(grao, graos), mat({ color: '#f3dda6', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })));
  const rosado = mat({ color: '#fff', vertexColors: true, roughness: 0.26, clearcoat: 0.8, clearcoatRoughness: 0.14, side: DoubleSide });
  const cam: [number, number, number, number, number][] = [[-0.5, 0.25, 0.3, 0.5, 0.35], [-0.16, 0.28, 0.16, 2.4, -0.25], [-0.48, 0.31, -0.08, 4.2, 0.22]];
  cam.forEach(([x, y, z, a, b], i) => g.add(malha(camarao(i).applyMatrix4(em(x, FUNDO + y, z, a, b, b * 0.6)), rosado)));
  const pique: Matrix4[] = [];
  for (let k = 0; k < 90; k++) { const x = (r() - 0.5) * 0.95; const z = (r() - 0.5) * 0.85; const y = monte(x, z); if (y > 0) pique.push(em(O.x + x, O.y + y + 0.022, O.z + z, r() * 6, r() - 0.5, r() - 0.5, 0.6 + r())); }
  g.add(malha(repetir(new BoxGeometry(0.028, 0.004, 0.019), pique), mat({ color: '#3f7a2a', roughness: 0.5 })));
  // molho e filé
  const poca = (p: Vector3) => { let d = 9; for (const [x, z, R] of [[0.52, 0.1, 0.36], [0.42, 0.46, 0.24], [0.6, -0.24, 0.26], [0.24, 0.62, 0.11], [0.78, 0.36, 0.13]]) d = funde(d, Math.hypot(p.x - x, (p.y - FUNDO) * 5.5, p.z - z) - R, 0.16); return d * 0.5; };
  const molho = mat({ color: '#3a1207', roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03 });
  g.add(malha(esculpir(poca, V(0.52, FUNDO, 0.16), 0.66, 140), molho));
  const carne = mat({ color: '#fff', vertexColors: true, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.25 });
  const medalhao = (s: number, R: number, H: number) =>
    pintar(esculpir((p) => {
      const a = Math.atan2(p.x, p.z);
      const q = [Math.hypot(p.x, p.z * 1.12) - R * (1 + 0.05 * Math.sin(a * 2 + s) + 0.03 * Math.sin(a * 5 + s * 2)) + 0.04, Math.abs(p.y) - H / 2 + 0.04];
      const lado = suave(-0.03, 0.03, q[0]);
      return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(q[0], q[1]), 0) - 0.04 + nuvem(p.x * 6 + s, p.y * 6, p.z * 6) * 0.02 + nuvem(p.x * 26, p.y * 26 + s, p.z * 26, 3) * (0.006 + 0.014 * lado) + nuvem(p.x * 60, p.y * 6, p.z * 14 + s, 2) * 0.004;
    }, V(), 0.36, 170), (p, n, c) => {
      const d = Math.hypot(p.x, p.z) / R + nuvem(p.x * 7, p.z * 7, s) * 0.12;
      const fibra = nuvem(p.x * 46 + s, p.y * 8, p.z * 12, 3);
      cor('#5a2a15', '#200d06', 0.4 + nuvem(p.x * 14, p.y * 14, p.z * 14 + s) * 1.5, c);
      const dentro = new Color('#a8483c').lerp(new Color('#a5684e'), suave(0.3, 0.8, d)).lerp(new Color('#d99a82'), Math.max(0, fibra) * 0.9);
      c.lerp(dentro, suave(0.45, 0.75, n.y) * suave(0.93, 0.8, d));
    });
  [[0.52, -0.3, 0.27, -0.7], [0.53, 0.0, 0.295, -0.66], [0.5, 0.32, 0.28, -0.6]].forEach(([x, z, R, inc], i) => g.add(malha(medalhao(i * 9, R, 0.17).applyMatrix4(em(x, FUNDO + 0.2, z, -0.15 + i * 0.1, -inc)), carne)));
  g.add(malha(ramo(0.62, 46, 0.15, 0.5, 0.0075, 5).rotateX(1.35).rotateY(0.5).translate(0.36, FUNDO + 0.4, -0.3), mat({ color: '#4c6a3c', roughness: 0.55 })));
  // sal grosso
  const sal: Matrix4[] = [];
  for (let k = 0; k < 46; k++) sal.push(em(0.52 + (r() - 0.5) * 0.4, FUNDO + 0.335 + r() * 0.02, -0.02 + (r() - 0.5) * 0.5, r() * 6, r() * 3, r() * 3, 0.5 + r()));
  // legumes: aspargos, tomates e folhas
  const asp = mat({ color: '#fff', vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, side: DoubleSide });
  for (let i = 0; i < 6; i++) {
    const cima = i > 3;
    const L = 0.88 + r() * 0.14;
    const R = 0.027 + r() * 0.007;
    const m = em(0.26 - r() * 0.05, FUNDO + 0.03 + (cima ? 0.05 : 0), -0.79 + (cima ? (i - 4) * 0.085 + 0.06 : i * 0.075), Math.PI + 0.16 - i * 0.045 - (cima ? -0.16 : 0));
    const meio = V(L * 0.5, 0.006, 0.02 * (r() - 0.5));
    const G = tubo([V(0, 0, 0), meio, V(L * 0.8, 0.008, 0.012), V(L, 0.012, 0.02)], (t) => R * (t < 0.03 ? 0.75 + t * 8 : 1) * (1 + 0.3 * suave(0.74, 0.88, t)) * Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2.4)), 160, 20);
    const tom = (p: Vector3, c: Color) => { cor('#a9bd78', '#5f7f3a', suave(0.1, 0.8, p.x / L) + nuvem(p.x * 7, p.y * 30, p.z * 30 + i) * 0.5, c); c.lerp(new Color('#4d5a3a'), suave(0.8, 1, p.x / L) * 0.6); };
    g.add(malha(pintar(G, (p, _n, c) => tom(p, c)).applyMatrix4(m), asp));
    // as escamas: raras no talo, apertadas na ponta
    const es: Matrix4[] = [];
    for (let k = 0; k < 40; k++) {
      const u = k < 6 ? 0.2 + k * 0.1 : 0.74 + ((k - 6) / 34) * 0.23;
      const an = k * 2.4;
      const rr = R * (1 + 0.3 * suave(0.74, 0.88, u)) * Math.sqrt(Math.max(0.05, 1 - Math.max(0, (u - 0.86) / 0.14) ** 2.4));
      const fora = V(0, Math.cos(an), Math.sin(an));
      const eixo = V(1, 0, 0);
      es.push(new Matrix4().makeBasis(new Vector3().crossVectors(fora, eixo), fora, eixo).setPosition(u * L, 0.006 + fora.y * rr * 0.96, 0.01 * u + fora.z * rr * 0.96).scale(V(1, 1, 1).multiplyScalar(k < 6 ? 0.8 : 1)));
    }
    g.add(malha(pintar(repetir(folha(0.075, 0.045, 0.16, 0), es), (p, _n, c) => { tom(p, c); c.lerp(new Color('#6b5f63'), 0.28); }).applyMatrix4(m), asp));
  }
  const rubi = mat({ color: '#c61d10', roughness: 0.1, clearcoat: 1 });
  for (const [x, z, R] of [[0.02, 0.78, 0.105], [-0.2, 0.84, 0.095], [0.46, -0.72, 0.1]]) {
    g.add(malha(relevo(new SphereGeometry(R, 48, 32), (p) => -0.02 * Math.exp(-((p.x ** 2 + p.z ** 2) / 0.0012)) * (p.y > 0 ? 1 : 0)).translate(x, FUNDO + R * 0.94, z), rubi));
    g.add(folhas([0, 1.26, 2.5, 3.77, 5].map((a) => em(x, FUNDO + R * 1.85, z, a, 0.25, 0, 0.28)), 0.24, 0.06, '#3d6b2b', '#5f8f3c'));
  }
  g.add(folhas([em(0.62, FUNDO + 0.02, -0.66, 5.2, -0.55, 0, 0.8), em(-0.06, FUNDO + 0.02, 0.72, 5.4, -0.5, 0, 0.75)], 0.3, 0.13, '#2f6126', '#7dab49', 0.5));
  return g;
}

// ---------- 3. sobremesa
const framboesa = (s: number) => {
  const ms: Matrix4[] = [];
  for (let l = 0; l < 7; l++) { const t = l / 6; const R = 0.074 * Math.sin(0.55 + t * 2.3); const n = Math.max(1, Math.round((R * 6.28) / 0.037)); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + l * 0.5 + s; ms.push(em(Math.cos(a) * R, 0.012 + t * 0.13, Math.sin(a) * R, 0, 0, 0, 0.92 + 0.16 * ((i * 7 + l) % 3) / 2)); } }
  return repetir(new SphereGeometry(0.0225, 18, 12), ms);
};
export function sobremesa() {
  const g = prato();
  const r = sorteio(33);
  const C = V(-0.24, FUNDO, 0.02);
  const H = 0.46;
  /** negativo dentro da fatia que foi tirada */
  const fatia = (p: Vector3) => {
    const [x, z] = [p.x - C.x + 0.03, p.z - C.z + 0.06];
    const [u, v] = [x * 0.5 + z * 0.866, x * 0.866 - z * 0.5];
    return Math.max(Math.abs(v) - 0.03 - u * 0.62, -u) + nuvem(p.x * 13, p.y * 13, p.z * 13) * 0.03;
  };
  // o bolinho, com o corte por onde o chocolate escorre
  const bolo = (p: Vector3) => {
    const y = p.y - C.y;
    const R = 0.405 - 0.075 * (y / H) + 0.018 * Math.sin((y / H) * 3.1);
    const d = Math.hypot(p.x - C.x, p.z - C.z);
    let k = Math.max(d - R, y - H + 0.012 * nuvem(p.x * 6, 3, p.z * 6) - 0.05 * (1 - (d / R) ** 2), -y);
    k = Math.max(k, k + 0.03 - Math.min(0.03, Math.hypot(Math.max(d - R + 0.03, 0), Math.max(y - H + 0.03, 0)) * -1 + 0.03));
    // a abertura
    k = Math.max(k, -fatia(p));
    return k + nuvem(p.x * 15, p.y * 15, p.z * 15, 4) * 0.014 + Math.max(0, nuvem(p.x * 9, p.y * 4, p.z * 9, 2)) * 0.016 * suave(H - 0.12, H, y);
  };
  const massa = esculpir((p) => bolo(p) * 0.8, V(C.x, C.y + 0.22, C.z), 0.5, 210);
  g.add(malha(pintar(massa, (p, n, c) => {
    const y = p.y - C.y;
    cor('#43200f', '#220c05', 0.45 + nuvem(p.x * 18, p.y * 18, p.z * 18) * 1.4, c);
    if (y < H - 0.03) c.lerp(new Color('#6a3218'), suave(0.03, 0.0, Math.abs(fatia(p))) * 0.8 * (0.7 + nuvem(p.x * 30, p.y * 30, p.z * 30)));
    const d = Math.hypot(p.x - C.x, p.z - C.z);
    // açúcar de confeiteiro
    const ac = suave(0.55, 0.95, n.y) * suave(H - 0.09, H, y) * (0.55 + 0.45 * suave(-0.3, 0.12, nuvem(p.x * 62, p.y * 62, p.z * 62, 2) + 0.1)) * suave(0.36, 0.24, d + nuvem(p.x * 11, 1, p.z * 11) * 0.08);
    c.lerp(new Color('#fbf7f0'), ac * 0.95);
  }), mat({ color: '#fff', vertexColors: true, roughness: 0.82 })));
  // o chocolate
  const fio: [number, number, number, number][] = [[-0.2, 0.2, 0.05, 0.15], [-0.13, 0.17, 0.17, 0.13], [-0.05, 0.1, 0.3, 0.13], [0.02, 0.03, 0.42, 0.12]];
  const lava = (p: Vector3) => {
    let d = 9;
    for (const [x, y, z, R] of fio) d = funde(d, p.distanceTo(V(x, FUNDO + y, z)) - R, 0.13);
    for (const [x, z, R] of [[0.12, 0.54, 0.24], [0.36, 0.5, 0.18], [0.02, 0.7, 0.13], [0.28, 0.7, 0.12], [0.55, 0.42, 0.1]]) d = funde(d, (Math.hypot(p.x - x, (p.y - FUNDO) * 5, p.z - z) - R) * 0.7, 0.13);
    return d;
  };
  g.add(malha(esculpir(lava, V(0.12, FUNDO + 0.14, 0.38), 0.6, 200), mat({ color: '#35120a', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 })));
  // o sorvete, numa cama de farofa
  const S = V(0.6, FUNDO + 0.24, -0.26);
  const bola = esculpir((p) => {
    const q = p.clone().sub(S);
    const d = q.length() - 0.262;
    const saia = Math.hypot(Math.hypot(q.x, q.z) - 0.25, (q.y + 0.13) * 1.25) - 0.052;
    return funde(d, saia + nuvem(p.x * 9, p.y * 9, p.z * 9) * 0.05, 0.05) + nuvem(p.x * 11, p.y * 24, p.z * 11, 4) * 0.028 * suave(0.2, -0.16, q.y) + nuvem(p.x * 30, p.y * 55, p.z * 30, 3) * 0.006;
  }, S, 0.37, 190);
  g.add(malha(pintar(bola, (p, _n, c) => { cor('#fbf0d3', '#f4e2b4', 0.5 + nuvem(p.x * 8, p.y * 8, p.z * 8), c); if (ruido(p.x * 85, p.y * 85, p.z * 85) > 0.8) c.set('#5b4128'); }), mat({ color: '#fff', vertexColors: true, roughness: 0.42, clearcoat: 0.28, clearcoatRoughness: 0.4 })));
  const farofa: Matrix4[] = [];
  for (let k = 0; k < 520; k++) { const a = r() * 6.28; const d = 0.12 + Math.sqrt(r()) * 0.27; farofa.push(em(S.x + Math.cos(a) * d, FUNDO + 0.01 + r() * 0.03 * (1.3 - d * 2), S.z + Math.sin(a) * d, r() * 6, r() * 6, r() * 6, 0.4 + r() * 0.9)); }
  g.add(malha(repetir(relevo(new IcosahedronGeometry(0.02, 2), (p) => nuvem(p.x * 60, p.y * 60, p.z * 60) * 0.014), farofa), mat({ color: '#9a6232', roughness: 0.8 })));
  // frutas e hortelã
  const rasp = mat({ color: '#b3102e', roughness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.15 });
  for (const [x, y, z, a, b] of [[0.13, 0, -0.55, 0.4, 0.2], [-0.03, 0.01, -0.68, 2, 1.4], [0.84, 0.0, 0.16, 3, 1.2], [0.72, 0.0, 0.3, 1, 0.1]]) g.add(malha(framboesa(a).applyMatrix4(em(x, FUNDO + y + (b > 1 ? 0.075 : 0), z, a, b)), rasp));
  const mir = mat({ color: '#2c3558', roughness: 0.55, sheen: 1, sheenColor: new Color('#8ea2d8'), sheenRoughness: 0.5 });
  for (const [x, z] of [[0.28, -0.72], [0.93, 0.05], [-0.16, -0.58], [0.6, 0.36]]) g.add(malha(relevo(new SphereGeometry(0.062, 40, 28), (p) => -0.017 * Math.exp(-((p.x ** 2 + p.z ** 2) / 0.0006)) * (p.y > 0 ? 1 : 0) + 0.004 * Math.exp(-(((Math.hypot(p.x, p.z) - 0.022) / 0.006) ** 2)) * (p.y > 0 ? 1 : 0)).rotateX(0.4).translate(x, FUNDO + 0.058, z), mir));
  g.add(folhas([em(S.x, S.y + 0.235, S.z, 0.5, -0.35), em(S.x, S.y + 0.235, S.z, 2.7, -0.3, 0, 0.8), em(S.x, S.y + 0.24, S.z, 4.6, -0.5, 0, 0.62), em(0.08, FUNDO + 0.06, -0.6, 4.2, -0.5, 0, 0.7)], 0.22, 0.13, '#2f7a35', '#7fc062', 0.22));
  return g;
}

// ---------- 4. o fondue da festa
/** raio do morango na altura u (0 = ponta, 1 = folhas) */
const raioMorango = (u: number) => 0.188 * Math.max(u, 0) ** 0.6 * Math.max(1 - u, 0) ** 0.22;
const ALTO = 0.31;
const perfil = (n: number) => Array.from({ length: n + 1 }, (_, i) => { const u = (1 - Math.cos((i / n) * Math.PI)) / 2; return [Math.max(raioMorango(u), 0.0005), u * ALTO] as [number, number]; });
const sementes = Array.from({ length: 118 }, (_, i) => { const u = 0.05 + 0.87 * ((i + 0.5) / 118) ** 0.8; const a = i * 2.39996; return V(Math.sin(a) * raioMorango(u), u * ALTO, Math.cos(a) * raioMorango(u)); });
const covas = (p: Vector3) => { let d = 9; for (const s of sementes) d = Math.min(d, s.distanceToSquared(p)); return -0.0075 * Math.exp(-d / 0.00013); };
const peleMorango = mat({ color: '#fff', vertexColors: true, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.12, side: DoubleSide });
const semente = mat({ color: '#e8b85a', roughness: 0.4 });
const calice = [0, 0.7, 1.45, 2.1, 2.8, 3.5, 4.2, 4.95, 5.6];
const aoLeite = mat({ color: '#5c2a12', roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.03 });

/** morango inteiro; banho = até que altura (0 a 1) ele foi mergulhado no chocolate */
function morango(m: Matrix4, s: number, banho = 0) {
  const g = new Group();
  const corpo = relevo(torno(perfil(70), 130), (p) => covas(p) + nuvem(p.x * 9 + s, p.y * 9, p.z * 9) * 0.012);
  g.add(malha(pintar(corpo, (p, _n, c) => cor('#b30d12', '#dd3a26', suave(0.55, 0.95, p.y / ALTO) + nuvem(p.x * 10, p.y * 10, p.z * 10 + s) * 0.6, c)).applyMatrix4(m), peleMorango));
  const gr = new SphereGeometry(1, 10, 8).scale(0.0048, 0.0078, 0.003);
  g.add(malha(repetir(gr, sementes.map((p) => m.clone().multiply(new Matrix4().compose(p.clone().multiplyScalar(1), new Quaternion().setFromUnitVectors(V(0, 0, 1), V(p.x, 0, p.z).normalize()), V(1, 1, 1))))), semente));
  g.add(malha(repetir(verde(folha(0.13, 0.052, 0.18, 0.002), '#3f7a2a', '#7fae48'), calice.map((a, i) => m.clone().multiply(em(0, ALTO * 0.985, 0, a, i % 2 ? 0.35 : 0.05, 0, 0.9 + (i % 3) * 0.12)))), verdeFolha));
  g.add(malha(tubo([V(0, ALTO * 0.97, 0), V(0.008, ALTO + 0.035, 0), V(0.022, ALTO + 0.075, 0.008)], () => 0.0085, 14, 10).applyMatrix4(m), mat({ color: '#7aa04a', roughness: 0.5 })));
  if (banho) g.add(malha(relevo(torno(perfil(110), 150), (p) => { const a = Math.atan2(p.x, p.z); const borda = (banho + 0.035 * Math.sin(a * 3 + s) + 0.02 * Math.sin(a * 5 + s * 2)) * ALTO; return 0.017 - 0.034 * suave(borda - 0.012, borda + 0.006, p.y); }).applyMatrix4(m), aoLeite));
  return g;
}
/** meio morango, com o miolo à mostra */
function meioMorango(m: Matrix4, s: number) {
  const g = new Group();
  const pts = perfil(60).map(([x, y]) => new Vector2(x, y));
  const casca = relevo(new LatheGeometry(pts, 80, Math.PI / 2, Math.PI), (p) => (p.z < -0.004 ? covas(p) : 0));
  g.add(malha(pintar(casca, (p, _n, c) => cor('#b30d12', '#dd3a26', suave(0.55, 0.95, p.y / ALTO) + nuvem(p.x * 10, p.y * 10, p.z * 10 + s) * 0.6, c)).applyMatrix4(m), peleMorango));
  const corte = new PlaneGeometry(1, 1, 110, 140);
  const p = corte.attributes.position;
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) { const u = (1 - Math.cos((p.getY(i) + 0.5) * Math.PI)) / 2; const x = p.getX(i) * 2; uv.push(Math.abs(x), u); p.setXYZ(i, x * raioMorango(u), u * ALTO, 0.004 * (1 - x * x)); }
  corte.deleteAttribute('uv');
  corte.computeVertexNormals();
  let i = 0;
  g.add(malha(pintar(corte, (q, _n, c) => {
    const [x, u] = [uv[i * 2], uv[i * 2 + 1]];
    i++;
    const fibra = 0.5 + 0.5 * Math.sin(Math.atan2(q.y - ALTO * 0.55, Math.abs(q.x)) * 34);
    const d = Math.max(x, Math.abs(u - 0.52) * 1.75);
    cor('#fbe3d8', '#e2543f', suave(0.12, 0.72, d) * (0.72 + 0.28 * fibra), c);
    c.lerp(new Color('#c01a18'), suave(0.82, 0.98, d));
  }).applyMatrix4(m), mat({ color: '#fff', vertexColors: true, roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.15, side: DoubleSide })));
  return g;
}
/** rodela de banana */
function rodela(m: Matrix4, s: number) {
  const [R, H] = [0.158, 0.085];
  const G = esculpir((p) => {
    const a = Math.atan2(p.x, p.z);
    const q = [Math.hypot(p.x, p.z) - R * (1 + 0.022 * Math.cos(a * 5 + s)) + 0.018, Math.abs(p.y) - H / 2 + 0.018];
    return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(q[0], q[1]), 0) - 0.018 + nuvem(p.x * 16 + s, p.y * 16, p.z * 16) * 0.005;
  }, V(), 0.2, 120);
  return malha(pintar(G, (p, n, c) => {
    const [a, d] = [Math.atan2(p.x, p.z) + s, Math.hypot(p.x, p.z) / R];
    cor('#fbeec4', '#f3dc9c', suave(0.5, 1, d) + nuvem(p.x * 14, p.y * 14, p.z * 14 + s) * 0.5, c);
    if (Math.abs(n.y) < 0.6) return;
    // o miolo em três partes, com as sementinhas
    const estrela = suave(0.5, 0.16, d) * (0.45 + 0.55 * Math.cos(a * 1.5) ** 2);
    c.lerp(new Color('#e5c27c'), estrela * 0.75);
    const grao = suave(0.055, 0.03, Math.abs(d - 0.24)) * suave(0.55, 0.9, Math.abs(Math.cos(a * 4.5)));
    c.lerp(new Color('#7a5a32'), grao * 0.7);
  }).applyMatrix4(m), mat({ color: '#fff', vertexColors: true, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 }));
}

export function fondue() {
  const g = prato();
  const r = sorteio(44);
  const Y = FUNDO;
  const P = V(0, Y, -0.24);
  // a panelinha: cerâmica serenity com fio de ouro
  const esmalte = mat({ color: '#9fc0e2', roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.06 });
  g.add(malha(torno([[0.001, 0], [0.27, 0], [0.3, 0.012], [0.4, 0.07], [0.475, 0.17], [0.505, 0.29], [0.508, 0.4], [0.514, 0.42], [0.508, 0.436], [0.492, 0.44], [0.478, 0.432], [0.473, 0.41], [0.47, 0.29], [0.44, 0.18], [0.001, 0.12]], 200).translate(P.x, P.y, P.z), esmalte));
  g.add(malha(new TorusGeometry(0.499, 0.0085, 12, 220).rotateX(Math.PI / 2).translate(P.x, P.y + 0.4385, P.z), ouro));
  for (const l of [-1, 1]) g.add(malha(tubo([V(l * 0.49, 0.34, 0.1), V(l * 0.6, 0.355, 0.07), V(l * 0.63, 0.36, 0), V(l * 0.6, 0.355, -0.07), V(l * 0.49, 0.34, -0.1)], () => 0.03, 60, 20, 0.8).translate(P.x, P.y, P.z), esmalte));
  // o chocolate: liso, com o rastro de quem acabou de mexer
  const F = V(0.13, 0, 0.12);
  const nivel = 0.375;
  const cho = torno(Array.from({ length: 150 }, (_, i) => [0.4745 * (1 - i / 149) + 0.0005, nivel] as [number, number]), 320);
  g.add(malha(relevo(cho, () => 0), aoLeite));
  const s = (g.children.at(-1) as Mesh).geometry;
  const p = s.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const d = Math.hypot(x, z);
    const [dx, dz] = [x + 0.12, z + 0.02];
    const e = Math.hypot(dx, dz);
    const giro = 0.011 * Math.sin(e * 44 - Math.atan2(dz, dx)) * suave(0.32, 0.05, e);
    const encosta = 0.018 * suave(0.43, 0.475, d) + 0.03 * Math.exp(-(((Math.hypot(x - F.x, z - F.z) - 0.1) / 0.05) ** 2));
    p.setXYZ(i, x + P.x, nivel + giro + encosta + P.y, z + P.z);
  }
  s.computeVertexNormals();
  // um fio que escorreu pela borda
  const lado = V(-0.58, 0, 0.815);
  const pinga = ([[0.44, 0.385], [0.478, 0.428], [0.503, 0.452], [0.522, 0.43], [0.522, 0.37], [0.518, 0.3], [0.502, 0.225]] as number[][]).map(([d, y]) => lado.clone().multiplyScalar(d).add(V(P.x, P.y + y, P.z)));
  g.add(malha(tubo(pinga, (k) => 0.034 - 0.014 * suave(0.35, 0.7, k) + 0.012 * suave(0.8, 0.95, k) - 0.031 * suave(0.965, 1, k), 160, 28, 0.8), aoLeite));
  // o garfinho com um morango, saindo do chocolate
  const ponta = V(F.x, nivel + 0.075, F.z).add(P);
  const dir = V(0.66, 0.56, -0.34).normalize();
  const inclina = new Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
  g.add(morango(new Matrix4().compose(ponta.clone().addScaledVector(dir, -0.15), inclina, V(1.12, 1.12, 1.12)), 3, 0.66));
  g.add(malha(tubo([ponta.clone().addScaledVector(dir, 0.1), ponta.clone().addScaledVector(dir, 0.5), ponta.clone().addScaledVector(dir, 0.98)], (k) => 0.0125 + 0.012 * suave(0.72, 0.8, k) + 0.004 * suave(0.9, 1, k) - 0.02 * suave(0.985, 1, k), 120, 20), ouro));
  // morangos: deitados, com a ponta virada para lados diferentes
  const deita = (x: number, z: number, az: number, inc: number, e: number, y = 0.15) => em(x, Y + y, z, az, inc, 0, e).multiply(new Matrix4().makeTranslation(0, -ALTO * 0.6, 0));
  g.add(morango(deita(-0.76, 0.2, 0.7, 1.45, 1.1), 1));
  g.add(morango(deita(-0.44, 0.52, 2.5, 1.3, 1.05, 0.15), 5, 0.6));
  g.add(morango(deita(-0.82, -0.18, -0.5, 1.2, 0.98, 0.14), 8));
  g.add(meioMorango(em(-0.72, Y + 0.07, 0.5, 0.5, -1.25, 0, 1.02), 2));
  g.add(meioMorango(em(-0.12, Y + 0.06, 0.62, -0.9, -1.32, 0, 1), 4));
  // rodelas de banana, uma encostada na outra
  ([[0.14, 0.5, 0.05, 0.12, 0], [0.32, 0.62, 0.085, 0.34, 1], [0.42, 0.42, 0.09, 0.42, 2], [0.06, 0.76, 0.05, 0.05, 3], [0.36, 0.83, 0.05, 0.08, 4]] as number[][]).forEach(([x, z, y, inc, k]) => g.add(rodela(em(x, Y + y, z, 0.7 + k * 1.1, inc, 0, 1), k * 1.7)));
  // uvas, um cachinho de cada cor
  const roxa = mat({ color: '#fff', vertexColors: true, roughness: 0.26, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  const uva = (x: number, y: number, z: number, i: number, claro: boolean) => {
    const G = relevo(new SphereGeometry(0.098, 60, 44).scale(1, 1.14, 1), () => 0);
    g.add(malha(pintar(G, (q, _n, c) => { const n = 0.5 + nuvem(q.x * 13 + i, q.y * 13, q.z * 13) * 1.3; if (claro) cor('#9dbb4c', '#cbd98a', n, c); else { cor('#2a0f22', '#5a1f3e', n, c); c.lerp(new Color('#8a86a8'), suave(0.45, 1, n) * 0.3); } }).applyMatrix4(em(x, Y + y, z, r() * 6, 0.6 + r() * 1.6, 0, 0.92 + r() * 0.16)), roxa));
  };
  ([[0.72, 0.1, 0.3], [0.88, 0.1, 0.16], [0.7, 0.1, 0.08], [0.86, 0.1, -0.05], [0.78, 0.245, 0.17], [0.72, 0.1, -0.17], [0.79, 0.24, -0.02]] as number[][]).forEach(([x, y, z], i) => uva(x, y, z, i, false));
  ([[0.6, 0.1, 0.62], [0.78, 0.1, 0.52], [0.62, 0.1, 0.42], [0.68, 0.235, 0.52]] as number[][]).forEach(([x, y, z], i) => uva(x, y, z, i + 20, true));
  const cabinho = mat({ color: '#8a7a45', roughness: 0.7 });
  g.add(malha(tubo([V(0.78, Y + 0.32, 0.06), V(0.74, Y + 0.39, -0.02), V(0.77, Y + 0.44, -0.1)], (k) => 0.011 - 0.003 * k, 24, 10), cabinho));
  g.add(malha(tubo([V(0.68, Y + 0.33, 0.52), V(0.71, Y + 0.38, 0.48), V(0.76, Y + 0.41, 0.47)], (k) => 0.01 - 0.003 * k, 24, 10), cabinho));
  // hortelã
  g.add(folhas([em(-0.4, Y + 0.05, 0.78, 0.5, -0.4), em(-0.4, Y + 0.05, 0.78, 2.6, -0.4, 0, 0.8), em(-0.4, Y + 0.06, 0.78, 4.5, -0.5, 0, 0.7)], 0.2, 0.12, '#2f7a35', '#7fc062', 0.22));
  return g;
}
