import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DataTexture, EquirectangularReflectionMapping, FloatType, LatheGeometry, LinearFilter, Matrix4, Mesh, type Material, MeshBasicMaterial, MeshPhysicalMaterial, type MeshPhysicalMaterialParameters, RGBAFormat, SphereGeometry, Vector2, Vector3 } from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** 1 unidade = 10 cm */
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const sorteio = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const h3 = (x: number, y: number, z: number) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function ruido(x: number, y: number, z: number) {
  const [X, Y, Z] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [u, v, w] = [s(x - X), s(y - Y), s(z - Z)];
  const m = (a: number, b: number, t: number) => a + (b - a) * t;
  const f = (k: number) => m(m(h3(X, Y, Z + k), h3(X + 1, Y, Z + k), u), m(h3(X, Y + 1, Z + k), h3(X + 1, Y + 1, Z + k), u), v);
  return m(f(0), f(1), w) * 2 - 1;
}
export const nuvem = (x: number, y: number, z: number, n = 4) => {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < n; i++) {
    s += a * ruido(x, y, z);
    x = x * 2.03 + 7.1;
    y = y * 2.03 - 3.7;
    z = z * 2.03 + 1.9;
    a *= 0.5;
  }
  return s;
};
export const suave = (a: number, b: number, v: number) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
/** une duas formas com um colo macio */
export const funde = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
export const mat = (p: MeshPhysicalMaterialParameters) => new MeshPhysicalMaterial(p);

/** uma forma descrita por distância (negativa = dentro) vira malha */
export function esculpir(d: (p: Vector3) => number, centro: Vector3, meia: number, res = 120) {
  const mc = new MarchingCubes(res, new MeshBasicMaterial(), false, false, 900000);
  mc.isolation = 0;
  const f = mc.field as Float32Array;
  const p = V();
  for (let z = 0; z < res; z++) for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
    p.set((x - res / 2) / (res / 2), (y - res / 2) / (res / 2), (z - res / 2) / (res / 2)).multiplyScalar(meia).add(centro);
    f[z * res * res + y * res + x] = -d(p);
  }
  mc.update();
  const n = mc.geometry.drawRange.count;
  const g = new BufferGeometry();
  const src = mc.geometry.attributes.position.array as Float32Array;
  g.setAttribute('position', new BufferAttribute(src.slice(0, n * 3), 3));
  g.scale(meia, meia, meia).translate(centro.x, centro.y, centro.z);
  const m = mergeVertices(g, meia / res / 20);
  m.computeVertexNormals();
  return m;
}
/** empurra cada ponto para fora, na direção da normal */
export function relevo(g: BufferGeometry, f: (p: Vector3, n: Vector3) => number) {
  const s = mergeVertices((g.deleteAttribute('uv'), g.deleteAttribute('normal'), g), 1e-5);
  s.computeVertexNormals();
  const [p, n] = [s.attributes.position, s.attributes.normal];
  const [a, b] = [V(), V()];
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(n, i);
    a.addScaledVector(b, f(a, b)).toArray(out, i * 3);
  }
  s.setAttribute('position', new BufferAttribute(out, 3));
  s.computeVertexNormals();
  return s;
}
/** pinta cada ponto */
export function pintar(g: BufferGeometry, f: (p: Vector3, n: Vector3, c: Color) => void) {
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const c = new Float32Array(p.count * 4);
  const [a, b, k] = [V(), V(), new Color()];
  for (let i = 0; i < p.count; i++) {
    f(a.fromBufferAttribute(p, i), b.fromBufferAttribute(n, i), k.set('#fff'));
    c.set([k.r, k.g, k.b, 1], i * 4);
  }
  g.setAttribute('color', new BufferAttribute(c, 4));
  return g;
}
export const torno = (p: [number, number][], n = 96) => new LatheGeometry(p.map(([x, y]) => new Vector2(x, y)), n);
/** tubo com raio que muda ao longo do caminho; achata = proporção da espessura */
export function tubo(pts: Vector3[], raio: (t: number) => number, n = 60, lados = 16, achata = 1) {
  const c = new CatmullRomCurve3(pts);
  const fr = c.computeFrenetFrames(n);
  const pos: number[] = [];
  const ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const o = c.getPointAt(i / n);
    const r = raio(i / n);
    for (let k = 0; k < lados; k++) {
      const a = (k / lados) * Math.PI * 2;
      const q = o.clone().addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r * achata);
      pos.push(q.x, q.y, q.z);
      if (i < n) {
        const [A, B] = [i * lados + k, i * lados + ((k + 1) % lados)];
        ix.push(A, B, A + lados, B, B + lados, A + lados);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/** muitas cópias numa malha só */
export function repetir(g: BufferGeometry, ms: Matrix4[]) {
  return mergeGeometries(ms.map((m) => g.clone().applyMatrix4(m)))!;
}
export const juntar = (gs: BufferGeometry[]) => mergeGeometries(gs.map((g) => { const k = g.index ? g : mergeVertices(g); k.deleteAttribute('uv'); return k; }))!;
export const malha = (g: BufferGeometry, m: Material) => new Mesh(g, m);
export { BoxGeometry, SphereGeometry };

/** luz que vem de cima, igual para todos os lados: o lugar pode girar em volta da mesa */
export function aPino(lado = 0) {
  const [w, h] = [512, 256];
  const d = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const az = (x / w) * Math.PI * 2 - Math.PI;
    const el = Math.PI / 2 - ((h - 1 - y) / h) * Math.PI;
    const anel = suave(0.42, 0.6, el) * suave(1.12, 0.95, el) * (0.55 + 0.45 * Math.cos(az * 6)) * 5.4 * (1 + lado * Math.cos(az + 2.2));
    const v = 0.34 + 0.2 * suave(-0.2, 1.2, el) + anel + suave(1.36, 1.5, el) * 1.1;
    d.set([v, v * 0.992, v * 0.975, 1], (y * w + x) * 4);
  }
  const t = new DataTexture(d, w, h, RGBAFormat, FloatType);
  t.mapping = EquirectangularReflectionMapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** a luz de uma sala clara: uma janela grande atrás à esquerda, um rebatedor à direita */
export function sala(forca = 1) {
  const [w, h] = [512, 256];
  const d = new Float32Array(w * h * 4);
  const janela = (az: number, el: number, a: number, e: number, la: number, le: number, b: number) => suave(la + b, la - b, Math.abs(Math.atan2(Math.sin(az - a), Math.cos(az - a)))) * suave(le + b, le - b, Math.abs(el - e));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const az = (x / w) * Math.PI * 2 - Math.PI;
    const el = Math.PI / 2 - ((h - 1 - y) / h) * Math.PI;
    let [r, g, b] = [0.5, 0.52, 0.55].map((v) => v * (0.75 + 0.5 * suave(-0.4, 1.2, el)));
    const cruz = 1 - 0.75 * suave(0.035, 0.01, Math.abs(Math.sin((az + 2.2) * 2.4)) * 0.4);
    const j = janela(az, el, -2.2, 0.78, 0.62, 0.42, 0.06) * 13 * cruz;
    const k = janela(az, el, 0.5, 0.7, 0.5, 0.34, 0.2) * 1.5;
    r += j * 1.02 + k; g += j * 0.985 + k; b += j * 0.93 + k * 1.03;
    d.set([r * forca, g * forca, b * forca, 1], (y * w + x) * 4);
  }
  const t = new DataTexture(d, w, h, RGBAFormat, FloatType);
  t.mapping = EquirectangularReflectionMapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
