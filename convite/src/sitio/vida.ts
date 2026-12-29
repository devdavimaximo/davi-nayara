import { BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, MeshLambertMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Points, ShaderMaterial } from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEM_REFLEXO } from './agua';
import { ARCOS, AGUA, ILHA, NA_PONTE, NO_CAMINHO, NO_PAVILHAO, PISO, chao, contornoDoLago, ida, margem } from './mapa';
import { RUIDO_GLSL, SOMA, SOMADO, U, vestir } from './materiais';
import { nuvem, sorteio } from './semente';

/**
 * O que paira no ar, num desenho só: de tarde, o pólen que o sol acende contra a
 * luz; à noite, vagalumes sobre o gramado; na festa, a poeira dos canhões. São
 * sempre os mesmos pontos, que acompanham a câmera: quem voa é a conta, na placa.
 */
export function ar(leve: boolean, px: { value: number }) {
  const n = leve ? 200 : 380;
  const r = sorteio(41);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3).map(r), 3));
  g.setAttribute('aS', new BufferAttribute(new Float32Array(n).map(r), 1));
  const uMomento = { value: [1, 0, 0] };
  const m = new ShaderMaterial({
    ...SOMA,
    uniforms: { ...U, uPx: px, uMomento },
    vertexShader: /* glsl */ `
      uniform float uPx, uTempo, uMomento[3]; uniform vec3 uSol, uSolCor; attribute float aS; varying vec3 vC;
      void main(){
        float festa = uMomento[2]; float noite = uMomento[1];
        vec3 B = mix(vec3(15.0, 6.5, 15.0), vec3(24.0, 2.6, 24.0), noite) * (1.0 - 0.45*festa);
        float t = uTempo; float f = aS * 40.0;
        vec3 anda = vec3(sin(t*0.21 + f)*0.7 + t*0.07, sin(t*0.33 + f*1.7)*0.35 - t*0.03*(1.0 - noite), cos(t*0.17 + f*0.6)*0.7);
        // a caixa de ar segue a câmera, mas cada ponto fica onde está
        vec3 frente = -vec3(viewMatrix[0][2], 0.0, viewMatrix[2][2]) * B.x * 0.42;
        vec3 c = cameraPosition + frente; c.y = mix(c.y, 1.6, noite);
        vec3 q = mod(position*B + anda - c, B) - B*0.5; vec3 p = c + q;
        vec3 v = p - cameraPosition; float d = length(v); v /= d;
        float borda = smoothstep(0.5, 0.36, abs(q.x)/B.x) * smoothstep(0.5, 0.36, abs(q.z)/B.z) * smoothstep(0.5, 0.4, abs(q.y)/B.y) * smoothstep(0.5, 1.5, d);
        float contra = pow(max(dot(v, uSol), 0.0), 5.0);
        vec3 dia = uSolCor * (0.03 + 0.5*contra) * uMomento[0] * (0.4 + 0.6*sin(t*0.8 + f*3.0));
        // o vagalume respira devagar, e são poucos
        float pisca = pow(0.5 + 0.5*sin(t*(0.55 + aS*0.4) + f*5.0), 4.0) * step(aS, 0.24);
        vC = max(dia, 0.0) + vec3(1.0, 0.82, 0.32) * pisca * noite * 1.5 + vec3(0.6, 0.7, 1.0) * festa * 0.1 * (0.5 + 0.5*sin(t + f*4.0));
        vC *= borda;
        vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
        float s = uPx * mix(0.021 + 0.016*aS, 0.075, noite) / max(-m.z, 0.2);
        gl_PointSize = dot(vC, vec3(1.0)) < 0.004 ? 0.0 : clamp(s, 1.6*uPx/900.0, uPx*0.03);
      }`,
    fragmentShader: /* glsl */ `${SOMADO} varying vec3 vC;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(somado(vC * (exp(-d*d*4.5) - 0.011) * step(d, 1.0)), 1.0); }`,
  });
  const malha = new Points(g, m);
  malha.frustumCulled = false;
  malha.renderOrder = 21;
  malha.layers.set(SEM_REFLEXO);
  return { malha, momento: (dia: number, noite: number, festa: number) => (uMomento.value = [dia, noite, festa]) };
}

/** pétalas que se soltam dos arcos e do altar */
export function petalas(leve: boolean) {
  const n = leve ? 54 : 96;
  const r = sorteio(52);
  const g = new PlaneGeometry(0.052, 0.04, 2, 1);
  // a pétala é uma concha
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * 14);
  g.computeVertexNormals();
  const m = new InstancedMesh(g, vestir(new MeshLambertMaterial({ side: DoubleSide }), {
    semVirar: true,
    vPos: `{ vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); float s = fract(sin(dot(ip.xz, vec2(12.99, 78.2))) * 437.5);
      float t = uTempo * (0.075 + 0.035*s) + s*9.0; float k = fract(t); float a = uTempo*(1.1 + s) + s*6.28; float b = uTempo*(0.7 + s*0.8);
      transformed.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * transformed.yz; transformed.xy = mat2(cos(b), sin(b), -sin(b), cos(b)) * transformed.xy;
      transformed *= smoothstep(0.0, 0.06, k) * smoothstep(1.0, 0.95, k);
      transformed += vec3(sin(t*21.0 + s*6.0)*0.24 + k*0.5, -k*3.2, cos(t*17.0 + s*9.0)*0.2); }`,
    fFim: 'gl_FragColor.rgb += diffuseColor.rgb * uSolCor * (0.06 + 0.4*pow(max(dot(normalize(vMundo - cameraPosition), uSol), 0.0), 3.0));',
  }), n);
  const o = new Object3D();
  const c = new Color();
  for (let i = 0; i < n; i++) {
    const nosArcos = i % 3 > 0;
    const [x, z] = nosArcos ? ida(NO_CAMINHO, (r() - 0.5) * 3.4, ARCOS.de - 1 + r() * (ARCOS.passo * ARCOS.n + 1)) : ida(NO_PAVILHAO, (r() - 0.5) * 3.2, -6.6 + r() * 5);
    o.position.set(x, (nosArcos ? chao(x, z) + 0.1 : PISO + 0.05) + 3.2, z);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.set(['#fdfaf3', '#f7dde3', '#fdfaf3', '#e5f1fa'][Math.floor(r() * 4)]));
  }
  m.frustumCulled = false;
  m.layers.set(SEM_REFLEXO);
  return m;
}

/** a beira do lago: seixos meio molhados, e ninfeias paradas onde a água é mansa */
export function beira(q: number) {
  const g = new Group();
  const r = sorteio(63);
  const o = new Object3D();
  const c = new Color();
  // um seixo de verdade não é uma bola: cada um é a mesma pedra, amassada e girada de um jeito
  const bruta = new IcosahedronGeometry(1, q < 0.6 ? 1 : 2);
  bruta.deleteAttribute('uv');
  bruta.deleteAttribute('normal');
  const pedra = mergeVertices(bruta);
  const p = pedra.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.72 + 0.5 * nuvem(x * 1.3 + z * 0.7 + 9, y * 1.3 - z * 0.9 + 9, 2);
    p.setXYZ(i, x * k, y * k * 0.62, z * k * 0.82);
  }
  pedra.computeVertexNormals();
  const onde: [number, number, number][] = [];
  const total = Math.round(230 * q);
  while (onde.length < total) {
    if (onde.length % 3 === 0) {
      const a = r() * 6.28;
      const d = ILHA + (r() - 0.4) * 0.7;
      onde.push([Math.cos(a) * d, Math.sin(a) * d, 0.1 + r() ** 2 * 0.3]);
      continue;
    }
    const k = contornoDoLago[Math.floor(r() * contornoDoLago.length)];
    const [x, z] = [k.x + (r() - 0.5) * 2.2, k.z + (r() - 0.5) * 2.2];
    if (Math.abs(margem(x, z)) > 0.6 || (Math.abs(x - NA_PONTE.x) < 1.5 && z > 25)) continue;
    onde.push([x, z, 0.12 + r() ** 2 * 0.42]);
  }
  const pedras = new InstancedMesh(pedra, vestir(new MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), {
    fCab: RUIDO_GLSL,
    fCor: `vec4 gr = texture2D(tRuido, (vMundo.xz + vMundo.y)*0.16); float molhado = smoothstep(${(AGUA + 0.1).toFixed(2)}, ${(AGUA + 0.02).toFixed(2)}, vMundo.y + gr.r*0.04);
      diffuseColor.rgb *= (0.7 + 0.6*gr.r) * (1.0 - 0.62*molhado);`,
    fRug: 'roughnessFactor = mix(0.92, 0.4, molhado);',
  }), total);
  onde.forEach(([x, z, s], i) => {
    o.position.set(x, AGUA + s * 0.12, z);
    o.rotation.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5);
    o.scale.set(s * (0.8 + r() * 0.5), s, s);
    o.updateMatrix();
    pedras.setMatrixAt(i, o.matrix);
    pedras.setColorAt(i, c.set(['#a39a8b', '#8f8a80', '#b7ab98', '#7f7f7b'][Math.floor(r() * 4)]));
  });
  pedras.receiveShadow = true;
  g.add(pedras);

  // ninfeias: a folha com o seu corte, e algumas flores
  const folha = new CircleGeometry(0.5, 22, 0.16, Math.PI * 2 - 0.32).rotateX(-Math.PI / 2);
  const f = folha.attributes.position;
  for (let i = 1; i < f.count; i++) f.setY(i, 0.01 + 0.008 * Math.sin(i * 1.9));
  const bandos = [[NA_PONTE.x + 4.6, 20.5], [NA_PONTE.x - 5.2, 17], [17.5, 9.5], [14.8, -7], [NA_PONTE.x + 7.5, 15.5], [-15, 8]];
  const folhas: [number, number, number][] = [];
  const flores: [number, number, number][] = [];
  for (let i = 0; folhas.length < 150 * q && i < 4000; i++) {
    const [bx, bz] = bandos[i % bandos.length];
    const a = r() * 6.28;
    const d = Math.sqrt(r()) * 2.6;
    const s = 0.34 + r() * 0.5;
    const [x, z] = [bx + Math.cos(a) * d * 1.3, bz + Math.sin(a) * d];
    if (Math.hypot(x, z) < ILHA + 0.9 || margem(x, z) > -1 || Math.abs(x - NA_PONTE.x) < 1.6) continue;
    if (folhas.some(([u, v, w]) => Math.hypot(u - x, v - z) < (w + s) * 0.47)) continue;
    folhas.push([x, z, s]);
    if (r() < 0.2) flores.push([x + s * 0.3, z + s * 0.28, 0.75 + r() * 0.4]);
  }
  const verdes = new InstancedMesh(folha, vestir(new MeshStandardMaterial({ color: '#ffffff', roughness: 0.42, side: DoubleSide }), { semLampadas: true, fCab: RUIDO_GLSL, fCor: 'diffuseColor.rgb *= 0.78 + 0.45*nv(vMundo.xz*4.0);' }), folhas.length);
  folhas.forEach(([x, z, s], i) => {
    o.position.set(x, AGUA + 0.008, z);
    o.rotation.set(0, r() * 6.28, 0);
    o.scale.set(s, 1, s);
    o.updateMatrix();
    verdes.setMatrixAt(i, o.matrix);
    verdes.setColorAt(i, c.set(['#66794c', '#74855a', '#5a6e47', '#83895a'][Math.floor(r() * 4)]));
  });
  const petala = (a: number, abre: number, t: number) => {
    const k = new CircleGeometry(0.5, 6).scale(0.42, 1, 1).translate(0, 0.5, 0).scale(t, t, t).rotateX(abre).rotateY(a);
    return k;
  };
  const flor = mergeGeometries([0, 1, 2].flatMap((v) => Array.from({ length: 8 - v }, (_, i) => petala(((i + v * 0.5) / (8 - v)) * Math.PI * 2, 1.25 - v * 0.42, 0.17 - v * 0.02))));
  const brancas = new InstancedMesh(flor, vestir(new MeshLambertMaterial({ color: '#fbf6f0', side: DoubleSide }), { semVirar: true, semLampadas: true, fFim: 'gl_FragColor.rgb += diffuseColor.rgb * uSolCor * 0.06;' }), flores.length);
  flores.forEach(([x, z, s], i) => {
    o.position.set(x, AGUA + 0.03, z);
    o.rotation.set(0, r() * 6.28, 0);
    o.scale.setScalar(s);
    o.updateMatrix();
    brancas.setMatrixAt(i, o.matrix);
  });
  for (const m of [verdes, brancas]) {
    m.layers.set(SEM_REFLEXO);
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}
