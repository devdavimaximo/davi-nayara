import { BoxGeometry, type BufferGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry, type Texture, SplineCurve, Vector2 } from 'three';
import { SEM_REFLEXO } from './agua';
import { cadeiras, juntar } from './construcoes';
import type { Fios } from './lampadas';
import { NO_SALAO, apoio, ida } from './mapa';
import { RUIDO_GLSL, vestir } from './materiais';
import type { Flores } from './flores';
import { toalha } from './tecido';
import { cartao } from './texturas';

const noSalao = (x: number, z: number) => ida(NO_SALAO, x, z);
/** a mesa onde fica o cartão com o nome do convidado: no salão, à beira da pista */
export const MESA = (([x, z]) => ({ x, z }))(noSalao(4.9, 5.2));
const R = 0.88;
const H = 0.77;
const NO_GRAMADO = [[-7.2, 46.4], [-11.6, 45], [-11.2, 50.2], [-6.4, 51.6], [-15.8, 48], [-6.9, 57], [-17.4, 54.4]] as const;
/** as outras do salão */
const EM_VOLTA = [noSalao(-4.9, 9.6), noSalao(5.2, 13.6), noSalao(-5.1, 13.9), noSalao(5.4, -1.1)] as const;
const ONDE = [[MESA.x, MESA.z] as const, ...EM_VOLTA, ...NO_GRAMADO];
export const mesaY = () => apoio(MESA.x, MESA.z) + H;

const torno = (p: [number, number][], n = 36) => new LatheGeometry(p.map(([x, y]) => new Vector2(x, y)), n);

/** o guardanapo: pano dobrado, fofo no meio e apertado pelo anel */
const dobrado = (fino: boolean) => {
  const g = fino ? new BoxGeometry(0.092, 0.0125, 0.2, 18, 1, 44) : new BoxGeometry(0.092, 0.0125, 0.2);
  if (!fino) return g;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0) continue;
    const [x, z] = [p.getX(i) / 0.046, p.getZ(i) / 0.1];
    const anel = Math.exp(-(((z - 0.07) / 0.16) ** 2));
    const cheio = (1 - Math.abs(x) ** 5) * (1 - Math.abs(z) ** 12);
    p.setY(i, 0.0022 + 0.0056 * cheio * (1 - 0.3 * anel) + 0.0007 * Math.sin(x * 5 + z * 2.2) * cheio * (1 - anel));
  }
  g.computeVertexNormals();
  return g;
};

export function mesas(fios: Fios, flor: Flores, escrito: CanvasImageSource, q: number, reflexo: Texture) {
  const g = new Group();
  const o = new Object3D();
  const lugares = 6;
  // só a mesa do convidado é vista de perto: ela tem duas louças, a fina e a de quem ainda está longe
  const perto = new Group();
  const longe = new Group();
  g.add(perto, longe);
  let quais = ONDE.map((_, i) => i);
  let onde = g;
  const nas = (geo: BufferGeometry, mat: MeshStandardMaterial, porLugar: boolean, camada = 0) => {
    const m = new InstancedMesh(geo, mat, quais.length * (porLugar ? lugares : 1));
    let k = 0;
    quais.forEach((t) => {
      const [x, z] = ONDE[t];
      for (let i = 0; i < (porLugar ? lugares : 1); i++) {
        o.position.set(x, apoio(x, z), z);
        o.rotation.set(0, (porLugar ? (i / lugares) * Math.PI * 2 : 0) + t * 0.7 * (t ? 1 : 0), 0);
        o.updateMatrix();
        m.setMatrixAt(k++, o.matrix);
      }
    });
    m.castShadow = camada === 0;
    m.receiveShadow = true;
    m.layers.set(camada);
    onde.add(m);
    return m;
  };
  const px = R - 0.27;
  // centro da mesa: velas (x, z, altura), dentro de copos altos
  const velas: [number, number, number][] = [[0.24, 0.1, 0.12], [-0.2, 0.17, 0.08], [0.02, -0.27, 0.1], [-0.26, -0.1, 0.13]];
  const v2 = (x: number, z: number) => `vec2(${x.toFixed(3)}, ${z.toFixed(3)})`;
  // a sombra de contato de cada peça e a poça de luz de cada vela, direto no tecido
  const pano = vestir(new MeshStandardMaterial({ color: '#f1efea', roughness: 0.95, side: DoubleSide }), {
    vCab: 'varying vec3 vPeca;',
    vPos: 'vPeca = position;',
    fCab: `varying vec3 vPeca; ${RUIDO_GLSL}
      float assenta(vec2 p, vec2 c, float r, float s, float f){ return 1.0 - f * (1.0 - smoothstep(r, r + s, length(p - c))); }`,
    fCor: `if (vPeca.y > ${(H - 0.02).toFixed(3)}) {
      vec2 p = vPeca.xz;
      float passo = 6.2831853 / ${lugares}.0;
      float a = atan(p.x, p.y);
      a -= floor(a / passo + 0.5) * passo;
      vec2 s = length(p) * vec2(sin(a), cos(a));
      float o = assenta(s, ${v2(0, px)}, 0.12, 0.075, 0.55) * assenta(s, ${v2(0.2, px - 0.17)}, 0.02, 0.045, 0.3) * assenta(s, ${v2(0.115, px - 0.2)}, 0.016, 0.04, 0.3);
      o *= assenta(p, vec2(0.0), 0.06, 0.13, 0.72) * assenta(p, vec2(0.0, 0.4), 0.02, 0.075, 0.42);
      float g = 0.0;
      ${velas.map(([x, z]) => `{ float d = length(p - ${v2(x, z)}); o *= 1.0 - 0.45 * (1.0 - smoothstep(0.036, 0.075, d)); g += exp(-d * d / 0.035); }`).join('\n')}
      diffuseColor.rgb *= o * mix(vec3(1.0), (0.6 + 0.45 * min(g, 1.2)) * vec3(0.96, 1.03, 1.12), uLampadas);
    } else {
      // no fundo das pregas chega menos luz
      float s = ${H.toFixed(3)} - vPeca.y; diffuseColor.rgb *= 0.62 + 0.38 * smoothstep(-0.05, 0.75, (length(vPeca.xz) - ${R.toFixed(3)}) / (0.04 + s * 0.42));
    }`,
    // a trama do linho, que só se nota de perto
    fNormal: `{ float d = distance(vMundo, cameraPosition); if (d < 4.0 && abs(vPeca.y - ${(H).toFixed(3)}) < 0.01) normal = deita(normal, vec3(nn(vPeca.xz*7.0) * 0.1 + nn(vPeca.zx*vec2(60.0, 26.0)) * 0.12, 0.0).xzy * smoothstep(4.0, 1.0, d)); }`,
  });
  nas(toalha(R, H, q > 0.6 ? 132 : 96), pano, false);
  const feitos = new Map<string, MeshStandardMaterial>();
  /** o mesmo material para a louça fina e a simples */
  const um = (k: string, f: () => MeshStandardMaterial) => feitos.get(k) ?? (feitos.set(k, f()), feitos.get(k)!);
  for (const [destino, mesasDele, fino] of [[perto, [0], true], [longe, [...ONDE.map((_, i) => i).slice(1), 0], false]] as const) {
  onde = destino;
  quais = [...mesasDele];
  const L = fino ? (q > 0.6 ? 64 : 40) : 16;
  // louça
  const P = fino ? 72 : 24;
  const prato = juntar([
    torno([[0.001, 0.004], [0.1, 0.004], [0.112, 0.008], [0.152, 0.016], [0.154, 0.014], [0.11, 0.002], [0.001, 0]], P).translate(0, H, px),
    torno([[0.001, 0.016], [0.07, 0.016], [0.08, 0.019], [0.108, 0.027], [0.109, 0.025], [0.075, 0.013], [0.001, 0.012]], P).translate(0, H, px),
  ]);
  nas(prato, um('louca', () => vestir(new MeshStandardMaterial({ color: '#f7f6f2', envMap: reflexo, envMapIntensity: 0.4, roughness: 0.2 }))), true, SEM_REFLEXO);
  const faixa = (r: number, y: number) => torno([[r - 0.003, y], [r, y + 0.0012], [r + 0.0012, y]], P).translate(0, H, px);
  const talher = (x: number, garfo: boolean) => {
    const c: BufferGeometry[] = [new BoxGeometry(0.008, 0.0024, 0.13).translate(x, H + 0.003, px + 0.03).toNonIndexed()];
    if (garfo) for (const d of [-0.007, 0, 0.007]) c.push(new BoxGeometry(0.003, 0.002, 0.055).translate(x + d, H + 0.004, px - 0.066).toNonIndexed());
    else c.push(new BoxGeometry(0.015, 0.0018, 0.095).translate(x, H + 0.003, px - 0.07).toNonIndexed());
    return c;
  };
  nas(juntar([faixa(0.153, 0.016), faixa(0.1085, 0.027), new BoxGeometry(0.0935, 0.0172, 0.0045).translate(0, H + 0.0358, px + 0.012).toNonIndexed(), ...talher(-0.19, true), ...talher(-0.22, true), ...talher(0.19, false)]), um('ouro', () => vestir(new MeshStandardMaterial({ color: '#e2bd86', envMap: reflexo, envMapIntensity: 1.5, roughness: 0.24, metalness: 0.95 }))), true, SEM_REFLEXO);
  const guardanapo = um('pano', () => vestir(new MeshStandardMaterial({ color: '#6f9ddf', roughness: 0.95 }), {
    vCab: 'varying vec3 vPeca;',
    vPos: 'vPeca = position;',
    fCab: 'varying vec3 vPeca;',
    // bainha, vinco e a sombra do anel
    fCor: `{ vec2 b = vec2(0.046, 0.1) - abs(vPeca.xz - ${v2(0, px + 0.005)});
      float h = min(b.x, b.y);
      float k = 1.0 - 0.16 * smoothstep(0.0012, 0.0, abs(h - 0.006)) - 0.1 * smoothstep(0.012, 0.0, abs(vPeca.x));
      k *= 1.0 - 0.45 * smoothstep(0.022, 0.0, abs(vPeca.z - ${(px + 0.012).toFixed(3)}));
      if (vPeca.y < ${(H + 0.0385).toFixed(4)}) k *= 0.86 + 0.14 * step(0.5, fract((vPeca.y - ${H.toFixed(3)}) * 260.0));
      diffuseColor.rgb *= k; }`,
    fFim: 'gl_FragColor.rgb += diffuseColor.rgb * vec3(0.75, 0.62, 0.5) * uLampadas * 0.16;',
  }));
  nas(dobrado(fino).translate(0, H + 0.0332, px + 0.005), guardanapo, true, SEM_REFLEXO);
  // taças
  const vidro = um('vidro', () => vestir(new MeshStandardMaterial({ color: '#dfe8f0', envMap: reflexo, envMapIntensity: 1.1, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.07, depthWrite: false, side: DoubleSide, forceSinglePass: true }), {
    semLampadas: true,
    fFim: `{ float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2);
      gl_FragColor.rgb += (uNevoa*0.5 + vec3(1.0,0.72,0.42)*uLampadas*0.22) * fr; gl_FragColor.a = clamp(gl_FragColor.a + fr*0.5, 0.0, 0.8); }`,
  }));
  const bojo = (p: [number, number][], n: number) => new SplineCurve(p.map(([x, y]) => new Vector2(x, y))).getPoints(n).map((v): [number, number] => [v.x, v.y]);
  const perfil: [number, number][] = [[0.001, 0.002], [0.034, 0.003], [0.034, 0.005], [0.012, 0.0075], ...bojo([[0.0042, 0.014], [0.0034, 0.05], [0.0042, 0.088], [0.016, 0.101], [0.034, 0.121], [0.0415, 0.152], [0.039, 0.182], [0.035, 0.207]], fino ? (q > 0.6 ? 26 : 18) : 9), ...bojo([[0.034, 0.207], [0.0395, 0.152], [0.031, 0.122], [0.001, 0.104]], fino ? (q > 0.6 ? 12 : 8) : 4)];
  const taca = (x: number, z: number, k: number) => torno(perfil, L).scale(k, k, k).translate(x, H, z);
  const tc = nas(juntar([taca(0.2, px - 0.17, 1), taca(0.115, px - 0.2, 0.86)]), vidro, true, SEM_REFLEXO);
  tc.castShadow = false;
  tc.renderOrder = 15;
  nas(juntar(velas.map(([x, z, h]) => new CylinderGeometry(0.026, 0.026, h, fino ? 20 : 10).translate(x, H + h / 2, z))), um('cera', () => vestir(new MeshStandardMaterial({ color: '#f3ead9', roughness: 0.7 }), { vCab: 'varying float vAlt;', vPos: 'vAlt = uv.y;', fCab: 'varying float vAlt;',
    // a chama acende a cera por dentro, do alto para baixo
    fFim: 'gl_FragColor.rgb += mix(vec3(1.0,0.42,0.14), vec3(1.0,0.66,0.34), vAlt) * uLampadas * (0.13 + 0.85 * vAlt * vAlt * vAlt);' })), false, SEM_REFLEXO);
  const copos = nas(juntar(velas.map(([x, z, h]) => new CylinderGeometry(0.047, 0.043, h + 0.09, L, 1, true).translate(x, H + (h + 0.09) / 2, z))), vidro, false, SEM_REFLEXO);
  copos.castShadow = false;
  copos.renderOrder = 15;
  const chama = new SphereGeometry(0.0062, 10, 10).scale(1, 2.6, 1);
  const ch = nas(juntar(velas.map(([x, z, h]) => chama.clone().translate(x, H + h + 0.02, z))), um('fogo', () => vestir(new MeshStandardMaterial({ color: '#000' }), { fFim: 'gl_FragColor.rgb = vec3(3.4,2.0,0.8);' })), false, SEM_REFLEXO);
  ch.castShadow = false;
  }
  ONDE.forEach(([x, z], t) => {
    const y = apoio(x, z);
    const a = t * 0.7 * (t ? 1 : 0);
    for (const [vx, vz, h] of velas) fios.chama(x + vx * Math.cos(a) + vz * Math.sin(a), y + H + h + 0.022, z - vx * Math.sin(a) + vz * Math.cos(a));
    flor.por(x, y + H + (t ? 0.085 : 0.075), z, t ? 0.115 : 0.09, t ? 14 : 17, t ? 0.085 : 0.098, t ? 0.6 : 0.8, !t);
    flor.por(x + 0.1, y + H + (t ? 0.05 : 0.038), z - 0.07, t ? 0.07 : 0.055, t ? 6 : 7, t ? 0.07 : 0.082, 0.8, !t);
    flor.por(x - 0.1, y + H + (t ? 0.05 : 0.038), z + 0.05, t ? 0.07 : 0.055, t ? 6 : 7, t ? 0.07 : 0.082, 0.8, !t);
  });
  const lug: { x: number; y: number; z: number; g: number }[] = [];
  ONDE.forEach(([x, z], t) => {
    for (let i = 0; i < lugares; i++) {
      // a cadeira do convidado está afastada, à espera
      const a = (i / lugares) * Math.PI * 2 + t * 0.7 * (t ? 1 : 0);
      if (t === 0 && i === 0) continue;
      lug.push({ x: x + Math.sin(a) * (R + 0.24), y: apoio(x, z), z: z + Math.cos(a) * (R + 0.24), g: a });
    }
  });
  g.add(cadeiras(lug));
  // o cartão, dobrado em tenda
  const y = mesaY();
  const c = new Group();
  const W = 0.15;
  const A = W * 0.625;
  const arte = cartao(escrito);
  const papel = vestir(new MeshStandardMaterial({ map: arte, emissiveMap: arte, roughness: 0.9, side: DoubleSide, emissive: '#ffffff', emissiveIntensity: 0 }));
  const frente = new Mesh(new PlaneGeometry(W, A, 1, 1).translate(0, A / 2, 0).rotateX(-0.3).translate(0, 0, 0.028), papel);
  const verso = new Mesh(new PlaneGeometry(W, A).translate(0, A / 2, 0).rotateX(0.3).translate(0, 0, -0.028), vestir(new MeshStandardMaterial({ color: '#efede7', roughness: 0.9, side: DoubleSide })));
  c.add(frente, verso);
  c.position.set(MESA.x, y + 0.001, MESA.z + 0.4);
  c.traverse((m) => {
    m.castShadow = m.receiveShadow = true;
    m.layers.set(SEM_REFLEXO);
  });
  g.add(c);
  /** troca a louça simples pela fina antes de a mesa ficar perto o bastante para se notar */
  const chegar = (perto_: boolean) => {
    perto.visible = perto_;
    // na lista vêm primeiro as do salão, depois as do gramado e por último a do convidado: dentro do salão bastam as primeiras
    for (const m of longe.children as InstancedMesh[]) m.count = m.instanceMatrix.count * (perto_ ? EM_VOLTA.length / ONDE.length : 1);
  };
  return { malha: g, papel, chegar };
}
