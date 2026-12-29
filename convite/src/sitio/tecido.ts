import { BufferAttribute, BufferGeometry, DataTexture, DataUtils, DoubleSide, HalfFloatType, Mesh, MeshLambertMaterial, RGBAFormat, Sphere, Vector3 } from 'three';
import { vestir } from './materiais';
import { PISO } from './mapa';
import { sorteio } from './semente';

/** aproxima ou afasta dois pontos do pano até a distância que o fio permite; peso 0 = ponto preso */
function puxar(p: Float32Array, i: number, j: number, comp: number, wi: number, wj: number, k: number) {
  const x = p[j * 3] - p[i * 3];
  const y = p[j * 3 + 1] - p[i * 3 + 1];
  const z = p[j * 3 + 2] - p[i * 3 + 2];
  const d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
  const f = ((d - comp) / d) * (k / (wi + wj));
  p[i * 3] += x * f * wi;
  p[i * 3 + 1] += y * f * wi;
  p[i * 3 + 2] += z * f * wi;
  p[j * 3] -= x * f * wj;
  p[j * 3 + 1] -= y * f * wj;
  p[j * 3 + 2] -= z * f * wj;
}

/**
 * A toalha cai de verdade: um círculo de pano solto sobre a mesa, simulado uma vez
 * na montagem. As pregas são as que sobram quando o pano, maior que a mesa, desce.
 */
export function toalha(R: number, H: number, n: number) {
  const K = 9;
  const passo = (H - 0.02) / K;
  const N = n * (K + 1);
  const p = new Float32Array(N * 3);
  const r = sorteio(21);
  const f = [r(), r(), r()].map((v) => v * 6.28);
  for (let k = 0; k <= K; k++)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = k * passo;
      const d = R + s * (0.42 + 0.16 * Math.sin(a * 11 + f[0]) + 0.1 * Math.sin(a * 7 + f[1]) + 0.05 * Math.sin(a * 17 + f[2]) + (r() - 0.5) * 0.03);
      p.set([Math.sin(a) * d, H - s * 0.86, Math.cos(a) * d], (k * n + i) * 3);
    }
  const ant = p.slice();
  for (let t = 0; t < 64; t++) {
    for (let i = n; i < N; i++) {
      for (let e = 0; e < 3; e++) {
        const j = i * 3 + e;
        const v = (p[j] - ant[j]) * 0.93;
        ant[j] = p[j];
        p[j] += v - (e === 1 ? 0.0052 : 0);
      }
    }
    for (let v = 0; v < 7; v++)
      for (let k = 1; k <= K; k++) {
        const volta = (2 * Math.PI * (R + k * passo)) / n;
        for (let i = 0; i < n; i++) {
          const a = k * n + i;
          const b = k * n + ((i + 1) % n);
          puxar(p, a - n, a, passo, k > 1 ? 1 : 0, 1, 1);
          puxar(p, a, b, volta, 1, 1, 0.8);
          puxar(p, a - n, b, Math.hypot(passo, volta), k > 1 ? 1 : 0, 1, 0.12);
          // o linho é encorpado: não dobra em ponta
          puxar(p, a, k * n + ((i + 3) % n), volta * 2.72, 1, 1, 0.16);
        }
      }
    // a mesa e o chão seguram o pano
    for (let i = n; i < N; i++) {
      const d = Math.hypot(p[i * 3], p[i * 3 + 2]);
      if (d < R + 0.004) {
        p[i * 3] *= (R + 0.004) / d;
        p[i * 3 + 2] *= (R + 0.004) / d;
      }
      p[i * 3 + 1] = Math.max(p[i * 3 + 1], 0.012);
    }
  }
  // o tampo, liso, e a quina macia
  const tampo = [0.001, R * 0.5, R - 0.03, R - 0.008];
  const pos: number[] = [];
  for (const d of tampo) for (let i = 0; i < n; i++) pos.push(Math.sin((i / n) * Math.PI * 2) * d, d > R - 0.02 ? H - 0.002 : H, Math.cos((i / n) * Math.PI * 2) * d);
  for (let i = 0; i < N; i++) pos.push(p[i * 3], p[i * 3 + 1] - (i < n ? 0.012 : 0), p[i * 3 + 2]);
  const ix: number[] = [];
  for (let k = 0; k < tampo.length + K; k++)
    for (let i = 0; i < n; i++) {
      const a = k * n + i;
      const b = k * n + ((i + 1) % n);
      ix.push(a, a + n, b, b, a + n, b + n);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** voal: branco, leve, e aceso por dentro quando o sol ou as lâmpadas estão atrás dele */
const voal = (transparente: boolean, dentro = '', extra: Parameters<typeof vestir>[1] = {}) =>
  vestir(new MeshLambertMaterial({ color: '#fbf9f5', vertexColors: !transparente, side: DoubleSide, transparent: transparente, forceSinglePass: true }), {
    ...extra,
    fFim: `{ vec3 vd = normalize(vMundo - cameraPosition);
      gl_FragColor.rgb += diffuseColor.rgb * uSolCor * (${transparente ? '0.05 + 0.2' : '0.02 + 0.06'} * pow(max(dot(vd, uSol), 0.0), 3.0));
      ${dentro}
      ${transparente ? 'gl_FragColor.a = mix(0.97, 0.7, abs(dot(normal, normalize(vViewPosition))));' : ''} }`,
  });

/** duração do ciclo de vento, em segundos, e quantos quadros por segundo se guardam */
const [CICLO, RITMO] = [10, 10];
/** voltas completas por ciclo: é o que faz o fim emendar no começo */
const onda = (voltas: number, t: number) => (voltas * 2 * Math.PI * t) / CICLO;

/**
 * As duas cortinas de voal do altar, abertas para o lago. O vento sobre elas é
 * simulado na montagem, um ciclo inteiro, e gravado numa textura: daí em diante a
 * placa só lê o filme, que recomeça de onde acabou, sem custo nenhum por quadro.
 */
export function cortinas(z: number) {
  const [C, L] = [21, 13];
  const LARG = 1.45;
  const ALTO = 2.56;
  const n = C * L;
  const p = new Float32Array(n * 2 * 3);
  const topo = PISO + 2.72;
  const solto = (k: number) => (k < C ? 0 : 1);
  for (let c = 0; c < 2; c++)
    for (let k = 0; k < n; k++) {
      const i = k % C;
      const j = Math.floor(k / C);
      const s = c ? 1 : -1;
      // presa em pregas: o pano é bem mais largo que o vão que ocupa
      p.set([s * (1.44 - (i / (C - 1)) * 0.86), topo - (j / (L - 1)) * ALTO, z + 0.075 * Math.sin((i * Math.PI) / 2)], (c * n + k) * 3);
    }
  const ant = p.slice();
  const [dx, dy] = [LARG / (C - 1), ALTO / (L - 1)];
  const dd = Math.hypot(dx, dy);
  function passo(t: number) {
    const rajada = 0.55 + 0.45 * Math.sin(onda(1, t)) * Math.sin(onda(1, t) + 1.3);
    for (let c = 0; c < 2; c++) {
      const o = c * n;
      for (let k = C; k < n; k++) {
        const q = (o + k) * 3;
        const y = p[q + 1];
        const sopro = Math.sin(onda(2, t) + y * 1.7 + p[q] * 0.9 + c * 2) * 0.6 + Math.sin(onda(4, t) + y * 2.9 + p[q] * 2.1) * 0.3;
        const forca = [0.00016 * Math.sin(onda(1, t) + y * 1.1 + c), -0.0024, 0.00062 * rajada * (0.55 + sopro)];
        for (let e = 0; e < 3; e++) {
          const v = (p[q + e] - ant[q + e]) * 0.975;
          ant[q + e] = p[q + e];
          p[q + e] += v + forca[e];
        }
      }
      for (let v = 0; v < 4; v++)
        for (let k = C; k < n; k++) {
          const i = k % C;
          puxar(p, o + k - C, o + k, dy, solto(k - C), 1, 1);
          if (i) {
            puxar(p, o + k - 1, o + k, dx, 1, 1, 0.55);
            puxar(p, o + k - C - 1, o + k, dd, solto(k - C - 1), 1, 0.18);
          }
        }
    }
  }
  // a gravação: o pano se acalma por meio ciclo e o seguinte fica guardado, posição e normal de cada ponto
  const T = CICLO * 60;
  const Q = CICLO * RITMO;
  const base = p.slice();
  const total = n * 2;
  const filme = new Uint16Array(total * Q * 2 * 4);
  const meio = DataUtils.toHalfFloat;
  for (let i = T / 2; i < T * 2; i++) {
    if (i >= T && i % (60 / RITMO) === 0) {
      const f = (i - T) / (60 / RITMO);
      for (let k = 0; k < total; k++) {
        const [c, i, j] = [k < n ? 0 : 1, k % C, Math.floor((k % n) / C)];
        const o = c * n;
        const e = (o + j * C + Math.max(i - 1, 0)) * 3;
        const d = (o + j * C + Math.min(i + 1, C - 1)) * 3;
        const s = (o + Math.max(j - 1, 0) * C + i) * 3;
        const b = (o + Math.min(j + 1, L - 1) * C + i) * 3;
        const [ux, uy, uz] = [p[d] - p[e], p[d + 1] - p[e + 1], p[d + 2] - p[e + 2]];
        const [vx, vy, vz] = [p[b] - p[s], p[b + 1] - p[s + 1], p[b + 2] - p[s + 2]];
        const N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const m = Math.hypot(N[0], N[1], N[2]) || 1;
        for (let x = 0; x < 3; x++) {
          filme[(f * 2 * total + k) * 4 + x] = meio(p[k * 3 + x] - base[k * 3 + x]);
          filme[((f * 2 + 1) * total + k) * 4 + x] = meio(N[x] / m);
        }
      }
    }
    passo(i / 60);
  }
  const tFilme = new DataTexture(filme, total, Q * 2, RGBAFormat, HalfFloatType);
  tFilme.needsUpdate = true;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(base, 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(base.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  const ix: number[] = [];
  for (let c = 0; c < 2; c++)
    for (let j = 1; j < L; j++)
      for (let i = 1; i < C; i++) {
        const k = c * n + j * C + i;
        ix.push(k - C - 1, k - 1, k - C, k - C, k - 1, k);
      }
  g.setIndex(ix);
  g.boundingSphere = new Sphere(new Vector3(0, PISO + 1.4, z), 2.6);
  const malha = new Mesh(
    g,
    voal(true, '', {
      uniforms: { tFilme: { value: tFilme } },
      vCab: `uniform sampler2D tFilme;
      vec3 doFilme(int q, int o){ return texelFetch(tFilme, ivec2(gl_VertexID, ((q + ${Q}) % ${Q}) * 2 + o), 0).xyz; }`,
      // entre um quadro e outro do filme, uma curva: o movimento não tem quinas
      vPos: `{ float f = fract(uTempo / ${CICLO}.0) * ${Q}.0; int q = int(f); f -= float(q); float g = f*f, h = g*f;
        vec4 w = 0.5 * vec4(-f + 2.0*g - h, 2.0 - 5.0*g + 3.0*h, f + 4.0*g - 3.0*h, h - g);
        transformed += doFilme(q - 1, 0)*w.x + doFilme(q, 0)*w.y + doFilme(q + 1, 0)*w.z + doFilme(q + 2, 0)*w.w;
        transformedNormal = normalMatrix * mix(doFilme(q, 1), doFilme(q + 1, 1), f);
        vNormal = normalize(transformedNormal); }`,
    }),
  );
  malha.receiveShadow = true;
  malha.renderOrder = 12;
  return malha;
}

/** oito panos de voal que descem do cume ao beiral e forram o pavilhão */
export function forro(cume: number, beiral: number, apotema: number) {
  const [A, B] = [9, 32];
  const pos: number[] = [];
  const cor: number[] = [];
  const ix: number[] = [];
  const telhado = (d: number) => cume - (d / apotema) * (cume - beiral);
  for (let s = 0; s < 8; s++) {
    const g = (s / 8) * Math.PI * 2;
    const b0 = pos.length / 3;
    for (let a = 0; a <= A; a++)
      for (let b = 0; b <= B; b++) {
        const u = a / A;
        const v = (b / B) * 2 - 1;
        const d = 0.35 + u * (apotema - 1.25);
        const meia = d * Math.tan(Math.PI / 8) * 0.93;
        const barriga = Math.sin(Math.PI * Math.min(u * 1.04, 1)) ** 0.8;
        const y = telhado(d) - 0.1 - barriga * (0.16 + 0.36 * (1 - v * v)) - 0.032 * Math.cos(b * Math.PI * 0.5) * (0.3 + u);
        // no fundo de cada prega, e onde o pano encosta no telhado, há menos luz
        const s = (0.92 + 0.08 * Math.cos(b * Math.PI * 0.5)) * (0.84 + 0.16 * barriga) * (0.9 + 0.1 * (1 - v * v));
        cor.push(s, s, s * (0.985 + 0.015 * s));
        pos.push(Math.sin(g) * d + Math.cos(g) * v * meia, y, Math.cos(g) * d - Math.sin(g) * v * meia);
        if (a && b) {
          const k = b0 + a * (B + 1) + b;
          ix.push(k - B - 2, k - B - 1, k - 1, k - 1, k - B - 1, k);
        }
      }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(cor), 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  // a luz do dia atravessa a trama; à noite, são as lâmpadas que o acendem por baixo
  const m = new Mesh(g, voal(false, `float r = length(vMundo.xz);
      gl_FragColor.rgb += diffuseColor.rgb * (uNevoa * vec3(0.36, 0.385, 0.43) + uNevoaSol * 0.03) * (1.0 - uLampadas*0.85);
      gl_FragColor.rgb += diffuseColor.rgb * vec3(1.0,0.64,0.34) * uLampadas * (0.3 + 0.75*exp(-r*0.24));`));
  m.receiveShadow = true;
  return m;
}
