import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, MeshLambertMaterial, MeshStandardMaterial, type Matrix4, Object3D, Quaternion, type Texture, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEM_REFLEXO } from './agua';
import { RUIDO_GLSL, vestir } from './materiais';
import { AGUA, CAMINHO_FIM, NA_PONTE, NO_CAMINHO, PONTE, chao, encosto, ida, margem, volta } from './mapa';
import { mistura, nuvem, sorteio, suave } from './semente';
import { corGrama } from './terreno';
import { casca, ramo } from './texturas';

type Pto = { p: Vector3; r: number };

function tronco(linhas: Pto[][], lados: number) {
  const gs = linhas.map((l) => {
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const ix: number[] = [];
    const t = new Vector3();
    const u = new Vector3();
    const v = new Vector3();
    l.forEach((a, i) => {
      t.subVectors(l[Math.min(i + 1, l.length - 1)].p, l[Math.max(i - 1, 0)].p).normalize();
      u.set(1, 0, 0.3).cross(t).normalize();
      v.crossVectors(t, u);
      for (let k = 0; k <= lados; k++) {
        const g = (k / lados) * Math.PI * 2;
        const n = u.clone().multiplyScalar(Math.cos(g)).addScaledVector(v, Math.sin(g));
        pos.push(a.p.x + n.x * a.r, a.p.y + n.y * a.r, a.p.z + n.z * a.r);
        nor.push(n.x, n.y, n.z);
        uv.push((k / lados) * 2, a.p.y * 0.35);
        if (i && k) {
          const w = lados + 1;
          const b = i * w + k;
          ix.push(b - w - 1, b - w, b - 1, b - 1, b - w, b);
        }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(ix);
    return g;
  });
  return mergeGeometries(gs);
}

/** cartões de folhagem; a normal aponta para fora da copa, e é isso que dá volume à luz */
function copa(tufos: { p: Vector3; s: number; c: Vector3; fundo: number }[], r: () => number) {
  const n = tufos.length;
  const pos = new Float32Array(n * 12);
  const nor = new Float32Array(n * 12);
  const uv = new Float32Array(n * 8);
  const cor = new Float32Array(n * 12);
  const ix = new Uint32Array(n * 6);
  const q = new Quaternion();
  const e = new Vector3();
  const v = new Vector3();
  tufos.forEach((t, i) => {
    e.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    q.setFromAxisAngle(e, r() * Math.PI * 2);
    const cant = [-1, -1, 1, -1, 1, 1, -1, 1];
    for (let k = 0; k < 4; k++) {
      v.set((cant[k * 2] * t.s) / 2, (cant[k * 2 + 1] * t.s) / 2, 0).applyQuaternion(q).add(t.p);
      pos.set([v.x, v.y, v.z], (i * 4 + k) * 3);
      e.subVectors(v, t.c).normalize();
      e.y += 0.25;
      e.normalize();
      nor.set([e.x, e.y, e.z], (i * 4 + k) * 3);
      uv.set([(cant[k * 2] + 1) / 2, (cant[k * 2 + 1] + 1) / 2], (i * 4 + k) * 2);
      const s = t.fundo * (0.9 + r() * 0.2);
      cor.set([s, s, s], (i * 4 + k) * 3);
    }
    ix.set([0, 1, 2, 0, 2, 3].map((x) => x + i * 4), i * 6);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('color', new BufferAttribute(cor, 3));
  g.setIndex(new BufferAttribute(ix, 1));
  return g;
}

type Especie = { /** longe: tronco simples */ longe?: boolean; alto: number; largo: number; pes: number; tufos: number; cartao: number; copa: 'guarda-sol' | 'redonda' | 'eucalipto' };

function arvore(e: Especie, semente: number) {
  const r = sorteio(semente);
  const linhas: Pto[][] = [];
  const pontas: Vector3[] = [];
  const cresce = (p: Vector3, d: Vector3, comp: number, raio: number, nivel: number) => {
    const l: Pto[] = [{ p: p.clone(), r: raio }];
    const passos = nivel === 0 ? 5 : 4;
    const q = p.clone();
    const dir = d.clone();
    for (let i = 1; i <= passos; i++) {
      dir.x += (r() - 0.5) * 0.34;
      dir.z += (r() - 0.5) * 0.34;
      dir.y += (r() - 0.42) * 0.22;
      dir.normalize();
      q.addScaledVector(dir, comp / passos);
      l.push({ p: q.clone(), r: raio * (1 - 0.42 * (i / passos)) });
    }
    linhas.push(l);
    if (nivel >= (e.longe ? 1 : 3) || raio < 0.035) {
      pontas.push(q.clone());
      return;
    }
    const n = nivel === 0 ? 3 : 2 + Math.round(r());
    const g0 = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const g = g0 + (i / n) * 6.28 + (r() - 0.5) * 0.7;
      const abre = e.copa === 'eucalipto' ? 0.42 : 0.78;
      const nd = new Vector3(Math.cos(g) * abre, 0.62 + r() * 0.3, Math.sin(g) * abre).addScaledVector(dir, 0.75).normalize();
      cresce(q, nd, comp * (0.68 + r() * 0.16), raio * 0.56, nivel + 1);
      if (nivel > 0) pontas.push(q.clone());
    }
  };
  const base = e.alto * (e.copa === 'eucalipto' ? 0.42 : 0.27);
  for (let i = 0; i < e.pes; i++) {
    const g = (i / e.pes) * 6.28 + r();
    const s = e.pes > 1 ? 0.52 : 0.08;
    cresce(new Vector3(Math.cos(g) * 0.25 * (e.pes - 1), -0.3, Math.sin(g) * 0.25 * (e.pes - 1)), new Vector3(Math.cos(g) * s, 1, Math.sin(g) * s).normalize(), base, e.alto * 0.034 * (e.pes > 1 ? 0.8 : 1), 0);
  }
  // a copa: tufos sobre as pontas dos galhos, empurrados para a casca de um volume
  const c = new Vector3(0, e.alto * (e.copa === 'eucalipto' ? 0.66 : 0.6), 0);
  const tufos = Array.from({ length: e.tufos }, () => {
    const p = new Vector3();
    if (r() < 0.45 && pontas.length) {
      p.copy(pontas[Math.floor(r() * pontas.length)]);
      p.x += (r() - 0.5) * e.cartao * 1.3;
      p.y += (r() - 0.2) * e.cartao * 0.7;
      p.z += (r() - 0.5) * e.cartao * 1.3;
    } else {
      const g = r() * 6.28;
      const y = r() * 2 - 1;
      const h = Math.sqrt(1 - y * y);
      // gomos: a copa não é uma bola
      const gomo = 0.66 + 0.42 * nuvem(Math.cos(g) * 1.7 + 5 + semente, Math.sin(g) * 1.7 + y * 2.1 + 5, 2);
      const k = gomo * (0.74 + 0.26 * r());
      const ay = e.copa === 'guarda-sol' ? 0.36 : e.copa === 'redonda' ? 0.42 : 0.38;
      p.set(Math.cos(g) * h * e.largo * 0.5 * k, c.y + y * e.alto * ay * k * (y < 0 ? 0.62 : 1), Math.sin(g) * h * e.largo * 0.5 * k);
    }
    const f = Math.min(1, Math.hypot((p.x / e.largo) * 2, ((p.y - c.y) / e.alto) * 2.6, (p.z / e.largo) * 2));
    const fundo = mistura(0.34, 1.12, f ** 1.5) * mistura(0.62, 1.08, suave(c.y - e.alto * 0.25, c.y + e.alto * 0.3, p.y));
    return { p, s: e.cartao * (0.7 + r() * 0.6), c: new Vector3(c.x, c.y - e.alto * 0.12, c.z), fundo };
  });
  return { lenha: tronco(linhas.filter((l) => l[0].r > 0.05), e.longe ? 4 : 7), toco: e.longe ? tronco(linhas.slice(0, 1).map((l) => [l[0], l[2], l[5]]), 3) : null, folhas: copa(tufos, r) };
}

let ramoT: Texture;
function matFolhas(luz = 0.2, semLampadas = false) {
  ramoT ??= ramo();
  const m = new MeshLambertMaterial({ map: ramoT, vertexColors: true, alphaTest: 0.36, side: DoubleSide });
  return vestir(m, {
    semVirar: true,
    semLampadas,
    vPos: `{ vec3 ip = (modelMatrix * vec4(position, 1.0)).xyz;
      #ifdef USE_INSTANCING
        ip = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
      #endif
      float b = sin(uTempo*0.9 + ip.x*0.35 + ip.z*0.27) * 0.05 + sin(uTempo*2.3 + ip.x*1.7 + ip.y*1.1) * 0.018;
      transformed.x += b; transformed.z += b*0.6; }`,
    // a luz que atravessa as folhas quando o sol está atrás
    fFim: `{ vec3 vd = normalize(vMundo - cameraPosition);
      float t = pow(max(dot(vd, uSol), 0.0), 3.0);
      gl_FragColor.rgb += diffuseColor.rgb * uSolCor * t * ${luz.toFixed(2)}; }`,
  });
}

const M = new Object3D();
const matriz = (x: number, y: number, z: number, g: number, s: number, sy = s) => {
  M.position.set(x, y, z);
  M.rotation.set(0, g, 0);
  M.scale.set(s, sy, s);
  M.updateMatrix();
  return M.matrix;
};

export const GRANDE = { x: -13.5, z: 57 };

export function arvores(q: number) {
  const g = new Group();
  const folhasPerto = matFolhas();
  const folhasLonge = matFolhas(0.2, true);
  const lenha = vestir(new MeshStandardMaterial({ map: casca(), color: '#b5a797', roughness: 0.95 }), { fCab: RUIDO_GLSL, fNormal: 'normal = inclina(normal, vMapUv, nn(vMapUv*vec2(9.0, 2.2)) * 0.8);' });
  const c = new Color();
  const r = sorteio(99);
  const plantar = (e: Especie, semente: number, onde: { x: number; z: number; s: number; g?: number; tom?: number }[], sombra: boolean) => {
    const a = arvore(e, semente);
    const ps = onde.map((o) => {
      const m = matriz(o.x, chao(o.x, o.z) - 0.1, o.z, o.g ?? r() * 6.28, o.s, o.s * (0.92 + r() * 0.16)).clone();
      const tom = o.tom ?? r();
      return { m, d: Math.hypot(o.x, o.z - 20), a: Math.atan2(o.z - 20, o.x), cor: c.setHSL(0.2 + tom * 0.07, 0.17 + r() * 0.1, 0.42 + r() * 0.13).clone() };
    });
    // em fatias à volta do lago, da mais perto para a mais longe: o que está fora da tela não é desenhado, e o que está atrás de outra copa sai barato
    const n = ps.length > 60 ? (q < 0.6 ? 5 : 10) : ps.length > 4 ? 3 : q < 0.6 ? 1 : ps.length;
    const fatias = Array.from({ length: n }, (): typeof ps => []);
    ps.forEach((p, i) => fatias[ps.length > 4 ? Math.min(n - 1, Math.floor(((p.a + Math.PI) / (Math.PI * 2)) * n)) : i % n].push(p));
    for (const l of fatias) {
      if (!l.length) continue;
      l.sort((x, y) => x.d - y.d);
      const f = new InstancedMesh(a.folhas, sombra ? folhasPerto : folhasLonge, l.length);
      l.forEach((p, i) => {
        f.setMatrixAt(i, p.m);
        f.setColorAt(i, p.cor);
      });
      f.castShadow = f.receiveShadow = sombra;
      g.add(f);
    }
    // troncos: os do fundo da mata são só o fuste
    const madeira = (geo: BufferGeometry, l: typeof ps) => {
      if (!l.length) return;
      const t = new InstancedMesh(geo, lenha, l.length);
      l.forEach((p, i) => t.setMatrixAt(i, p.m));
      t.castShadow = sombra;
      g.add(t);
    };
    madeira(a.lenha, a.toco ? ps.filter((p) => p.d < 175) : ps);
    if (a.toco) madeira(a.toco, ps.filter((p) => p.d >= 175));
  };
  const GS: Especie = { alto: 10.5, largo: 17, pes: 4, tufos: Math.round(2600 * q), cartao: 1.75, copa: 'guarda-sol' };
  // as grandes do sítio: a das mesas, e as do salão
  plantar(GS, 5, [{ x: GRANDE.x, z: GRANDE.z, s: 1.04, g: 0.6 }, { x: 25, z: 37.5, s: 0.62 }], true);
  plantar({ ...GS, alto: 11, largo: 15, pes: 3 }, 17, [{ x: -30, z: 52, s: 1.02 }, { x: -25, z: 78, s: 1.15 }, { x: 47, z: 26, s: 0.8 }, { x: -41, z: 30, s: 0.9 }], true);
  // bosque: muitas árvores simples, só para o olho ir longe
  const longe = (e: Especie, semente: number, n: number, onde: (x: number, z: number, d: number) => number) => {
    const l: { x: number; z: number; s: number }[] = [];
    let voltas = 0;
    while (l.length < n && voltas++ < n * 60) {
      const a = r() * 6.28;
      const d = 52 + r() ** 0.8 * 230;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d + 8;
      if (r() < onde(x, z, d)) l.push({ x, z, s: 0.75 + r() * 0.6 });
    }
    plantar(e, semente, l, false);
  };
  const mata2 = q < 0.6 ? 0.8 : 1;
  const mata = (x: number, z: number, d: number) => {
    // pasto do outro lado da estrada, com a mata no alto; bosque fechado a leste
    if (z < -20) return suave(105, 190, d) * 1.1 + 0.035 + (nuvem(x * 0.03, z * 0.03, 2) > 0.63 ? 0.25 : 0);
    if (margem(x, z) < 7 || (x > -28 && x < 56 && z < 104)) return 0;
    return 0.2 + 0.8 * suave(62, 110, d);
  };
  longe({ longe: true, alto: 11, largo: 11, pes: 1, tufos: q < 0.6 ? 66 : 100, cartao: q < 0.6 ? 4.7 : 4, copa: 'redonda' }, 31, Math.round(560 * mata2), mata);
  longe({ longe: true, alto: 10, largo: 12, pes: 1, tufos: q < 0.6 ? 66 : 100, cartao: q < 0.6 ? 4.6 : 3.9, copa: 'redonda' }, 47, Math.round(500 * mata2), mata);
  longe({ longe: true, alto: 19, largo: 8, pes: 1, tufos: q < 0.6 ? 70 : 110, cartao: q < 0.6 ? 3.6 : 3, copa: 'eucalipto' }, 53, Math.round(190 * mata2), (x, z, d) => mata(x, z, d) * 0.7 + (z < -44 && d < 90 ? 0.06 : 0));
  // arbustos na beira do lago
  const moitas: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 4000 && moitas.length < 46 * q; i++) {
    const x = -36 + r() * 88;
    const z = -40 + r() * 74;
    const m = margem(x, z);
    if (m > 1.4 && m < 4.5 && (z < 8 || Math.abs(x) > 15) && nuvem(x * 0.12, z * 0.12, 2) > 0.52) moitas.push({ x, z, s: 0.5 + r() * 0.8 });
  }
  plantar({ alto: 2.4, largo: 3.2, pes: 2, tufos: Math.round(70 * q), cartao: 0.95, copa: 'redonda' }, 61, moitas, true);
  return g;
}

/** capim em lâminas, em blocos para o que está fora da tela não custar nada */
export function capim(q: number) {
  const g = new Group();
  /** nível 1: lâmina de um triângulo só, para quem está longe; nível 2: menos lâminas, mais largas, onde cada uma é menor que um ponto da tela */
  const fazer = (nivel: 0 | 1 | 2) => {
    const pos: number[] = [];
    const nor: number[] = [];
    const cor: number[] = [];
    const ix: number[] = [];
    const r = sorteio(4);
    for (let i = 0; i < 7; i++) {
      const a = r() * 6.28;
      const d = r() * 0.13;
      const w = (0.007 + r() * 0.007) * (nivel === 2 ? 1.75 : 1);
      const h = 0.05 + r() * 0.075;
      const cai = 0.02 + r() * 0.06;
      const ox = Math.cos(a * 3) * d;
      const oz = Math.sin(a * 3) * d;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      if (nivel === 2 && i > 3) continue;
      const b = pos.length / 3;
      pos.push(ox - dz * w, 0, oz + dx * w, ox + dz * w, 0, oz - dx * w, ox - dz * w * 0.7 + dx * cai * 0.35, h * 0.6, oz + dx * w * 0.7 + dz * cai * 0.35, ox + dz * w * 0.7 + dx * cai * 0.35, h * 0.6, oz - dx * w * 0.7 + dz * cai * 0.35, ox + dx * cai, h, oz + dz * cai);
      for (let k = 0; k < 5; k++) {
        nor.push(dx * 0.25, 1, dz * 0.25);
        const s = [0.55, 0.55, 1, 1, 1.35][k];
        cor.push(s, s, s * 0.92);
      }
      if (nivel) ix.push(b, b + 1, b + 4);
      else ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    geo.setAttribute('color', new BufferAttribute(new Float32Array(cor), 3));
    geo.setIndex(ix);
    return geo;
  };
  const [lamina, fio, longe] = [fazer(0), fazer(1), fazer(2)];
  const mat = vestir(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
    semVirar: true,
    vPos: `{ vec3 ip = (modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
      float k = position.y * position.y * 9.0;
      k = min(k, 0.6); transformed.x += k * (sin(uTempo*1.3 + ip.x*0.8 + ip.z*0.5)*0.035 + 0.02); transformed.z += k * sin(uTempo*1.7 + ip.z)*0.02; }`,
    fFim: `{ vec3 vd = normalize(vMundo - cameraPosition);
      gl_FragColor.rgb += diffuseColor.rgb * uSolCor * pow(max(dot(vd, uSol), 0.0), 4.0) * 0.5; }`,
  });
  const r = sorteio(8);
  const c = new Color();
  /** lado do bloco, em metros */
  const B = q < 0.6 ? 15 : 12;
  const blocos = new Map<string, { x: number; y: number; z: number; s: number; h: number }[]>();
  const por = (x: number, z: number, s: number, h: number) => {
    const w = Math.abs(x - NA_PONTE.x);
    if (w < 1.56 && z > 29 && z < 34.8) return;
    if (w < 1.3 && z < PONTE.ate + 0.6 && z > encosto(x - NA_PONTE.x)) return;
    const [u, v] = volta(NO_CAMINHO, x, z);
    if (Math.abs(u) < 1.22 && v > 34.4 && v < CAMINHO_FIM) return;
    const y = chao(x, z);
    if (y < AGUA + 0.1 && margem(x, z) < 1.5) return;
    const d = Math.hypot(x, z);
    if (d < 9.9) return;
    const k = `${Math.floor(x / 9)},${Math.floor(z / 9)}`;
    let b = blocos.get(k);
    if (!b) blocos.set(k, (b = []));
    b.push({ x, y: y - 0.01, z, s, h });
  };
  const n = Math.round(46000 * q);
  for (let i = 0; i < n; i++) {
    // mais denso onde a câmera passa: a beira do caminho e o gramado das mesas
    const t = r();
    if (t < 0.5) por(...ida(NO_CAMINHO, (r() - 0.5) * 2 * (1.1 + r() ** 1.4 * 9), 30 + r() * 31), 0.8 + r() * 0.8, 0.7 + r() * 0.7);
    else if (t < 0.82) por(-7 + (r() - 0.5) * 18, 40 + r() * 20, 0.8 + r() * 0.8, 0.7 + r() * 0.6);
    else {
      const a = r() * 6.28;
      const d = 9.9 + r() * 2.4;
      por(Math.cos(a) * d, Math.sin(a) * d, 0.9 + r(), 1 + r() * 1.5);
    }
  }
  // capim alto na margem
  for (let i = 0; i < 9000 * q; i++) {
    const x = -34 + r() * 84;
    const z = -38 + r() * 72;
    const m = margem(x, z);
    if (m > 0.2 && m < 2.6 && nuvem(x * 0.25, z * 0.25, 2) > 0.42) por(x, z, 1.6 + r() * 1.4, 3 + r() * 6);
  }
  // o desenho é por blocos maiores, para dar menos ordens à placa de vídeo
  const juntos = new Map<string, { m: Matrix4; cor: Color }[]>();
  for (const b of blocos.values())
    for (const o of b) {
      const k = `${Math.floor(o.x / B)},${Math.floor(o.z / B)}`;
      const l = juntos.get(k) ?? [];
      juntos.set(k, l);
      l.push({ m: matriz(o.x, o.y, o.z, r() * 6.28, o.s, o.h).clone(), cor: corGrama(o.x, o.z, c).multiplyScalar(0.95 + r() * 0.42).clone() });
    }
  for (const b of juntos.values()) {
    const m = new InstancedMesh(lamina, mat, b.length);
    b.forEach((o, i) => {
      m.setMatrixAt(i, o.m);
      m.setColorAt(i, o.cor);
    });
    m.receiveShadow = true;
    m.layers.set(SEM_REFLEXO);
    m.computeBoundingSphere();
    g.add(m);
  }
  const afinar = (olho: Vector3) => {
    for (const m of g.children as InstancedMesh[]) {
      const d = m.boundingSphere!.center.distanceTo(olho) - B * 0.7;
      m.geometry = d > 38 ? longe : d > 17 ? fio : lamina;
    }
  };
  return { malha: g, afinar };
}

