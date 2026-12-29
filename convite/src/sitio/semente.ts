/** acaso repetível: o sítio nasce igual em todo aparelho */
export function sorteio(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const h = (x: number, y: number) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** ruído suave 0..1 */
export function ruido(x: number, y: number) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const u = x - X;
  const v = y - Y;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  return (h(X, Y) * (1 - a) + h(X + 1, Y) * a) * (1 - b) + (h(X, Y + 1) * (1 - a) + h(X + 1, Y + 1) * a) * b;
}
export function nuvem(x: number, y: number, n = 4) {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < n; i++) {
    s += a * ruido(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.03 - 9.7;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** n);
}
export const suave = (a: number, b: number, v: number) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
export const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
