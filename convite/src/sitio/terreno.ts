import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry } from 'three';
import { RUIDO_GLSL, vestir } from './materiais';
import { CAMINHO_FIM, ESCADA, NO_CAMINHO, chao, ida, margem } from './mapa';
import { nuvem, suave } from './semente';
import { tijolo } from './texturas';

/** a cor do gramado em cada ponto: o capim e o chão usam a mesma conta */
export function corGrama(x: number, z: number, c: Color) {
  const a = nuvem(x * 0.05, z * 0.05, 3);
  const b = nuvem(x * 0.4 + 7, z * 0.4, 2);
  return c.setHSL(0.222 + 0.03 * (a - 0.5) * 2, 0.36 + 0.1 * (b - 0.5), 0.235 + 0.07 * (a - 0.5) + 0.05 * (b - 0.5));
}

export function solo(n: number) {
  const g = new BufferGeometry();
  const pos = new Float32Array((n + 1) ** 2 * 3);
  const cor = new Float32Array((n + 1) ** 2 * 3);
  // malha fina no centro, larga nas colinas
  const eixo = (k: number) => {
    const u = (k / n) * 2 - 1;
    return Math.sign(u) * (Math.abs(u) * 52 + Math.abs(u) ** 4.5 * 330);
  };
  const c = new Color();
  const terra = new Color('#6d6350');
  const seco = new Color('#8d8a5c');
  const mata = new Color('#39462f');
  let i = 0;
  for (let b = 0; b <= n; b++)
    for (let a = 0; a <= n; a++, i++) {
      const x = eixo(a);
      const z = eixo(b) + 14;
      const y = chao(x, z);
      pos.set([x, y, z], i * 3);
      corGrama(x, z, c);
      const beira = suave(0.42, 0.06, y) * (margem(x, z) < 2 ? 1 : 0);
      c.lerp(terra, beira * 0.85);
      const d = Math.hypot(x, z);
      c.lerp(seco, 0.5 * suave(50, 120, d) * nuvem(x * 0.02, z * 0.02, 3));
      c.lerp(mata, suave(150, 230, d) * 0.85);
      cor.set([c.r, c.g, c.b], i * 3);
    }
  const ix: number[] = [];
  for (let b = 0; b < n; b++)
    for (let a = 0; a < n; a++) {
      const k = b * (n + 1) + a;
      ix.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
    }
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(cor, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = vestir(new MeshLambertMaterial({ vertexColors: true }), {
    fCab: RUIDO_GLSL,
    // uma leitura dá a mancha do gramado e a sua ondulação; o sol baixo faz o resto
    fCor: `vec4 mancha = texture2D(tRuido, vMundo.xz*0.05); vec4 moita = texture2D(tRuido, vMundo.xz*0.19);
      { float d = distance(vMundo, cameraPosition);
      float f = moita.g*0.6 + rd(vMundo.xz*31.0)*0.4;
      diffuseColor.rgb *= mix(1.0, 0.55 + 0.9*f, exp(-d*0.05)) * (0.74 + 0.3*mancha.r + 0.24*moita.r); }`,
    fNormal: 'normal = deita(normal, vec3(mancha.b - 0.5 + (moita.b - 0.5)*0.8, 0.0, mancha.a - 0.5 + (moita.a - 0.5)*0.8) * (0.2 + 0.5*exp(-distance(vMundo, cameraPosition)*0.03)));',
  });
  const malha = new Mesh(g, m);
  malha.receiveShadow = true;
  return malha;
}

/** caminho de tijolo, dos degraus até o salão */
export function caminho() {
  const w = 2.5;
  // entra um pouco por baixo do primeiro degrau, que na curva fica enviesado
  const de = ESCADA.de - 0.5;
  const L = CAMINHO_FIM - de;
  const g = new PlaneGeometry(w, L, 6, 100).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getZ(i) + de + L / 2;
    const [x, z] = ida(NO_CAMINHO, p.getX(i), v);
    p.setXYZ(i, x, Math.max(chao(x, z), chao(...ida(NO_CAMINHO, 0, v))) + 0.05, z);
  }
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * (L / w) * 1.5);
  g.computeVertexNormals();
  const t = tijolo();
  const m = vestir(new MeshStandardMaterial({ map: t.cor, roughness: 1 }), {
    fCab: `${RUIDO_GLSL}\nuniform sampler2D tRelevo;`,
    uniforms: { tRelevo: { value: t.relevo } },
    fRug: 'roughnessFactor = rlv.a;',
    fNormal: 'normal = inclina(normal, vMapUv, (rlv.gb*2.0 - 1.0) * 0.5);',
    // a grama invade as beiradas
    fCor: `vec4 rlv = texture2D(tRelevo, vMapUv); diffuseColor.rgb *= rlv.r;
      { float b = abs((vMundo.x - (${NO_CAMINHO.x.toFixed(3)})) * ${NO_CAMINHO.cos.toFixed(5)} - (vMundo.z - ${NO_CAMINHO.z.toFixed(3)}) * ${NO_CAMINHO.sen.toFixed(5)}) + 0.3*nv(vMundo.xz*3.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055,0.075,0.026), smoothstep(1.22,1.42,b)); rlv = mix(rlv, vec4(1.0, 0.5, 0.5, 1.0), smoothstep(1.22,1.42,b)); diffuseColor.rgb *= 0.86 + 0.44*nv(vMundo.xz*0.9); }`,
  });
  const malha = new Mesh(g, m);
  malha.receiveShadow = true;
  return malha;
}

/** a serra ao fundo, em camadas que a névoa separa */
export function serra() {
  const g = new Group();
  for (const [R, alto, tom, s] of [[380, 30, '#39482f', 3], [640, 58, '#3a4a38', 5]] as const) {
    const n = 220;
    const pos: number[] = [];
    const ix: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = Math.cos(a) * R;
      const z = Math.sin(a) * R;
      const k = nuvem(Math.cos(a) * s + 20, Math.sin(a) * s + 20, 2);
      const mais = 1 + 0.7 * suave(0.2, -0.9, Math.sin(a));
      pos.push(x, -20, z, x * 1.05, (alto * 0.45 + alto * k) * mais, z * 1.05);
      if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const b = new BufferGeometry();
    b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    b.setIndex(ix);
    b.computeVertexNormals();
    const m = new Mesh(b, vestir(new MeshLambertMaterial({ color: tom, side: 2 }), { fCab: RUIDO_GLSL, fCor: 'diffuseColor.rgb *= 0.6 + 0.8*nv(vec2(atan(vMundo.x, vMundo.z)*60.0, vMundo.y*0.2));', semLampadas: true, fFim: 'gl_FragColor.rgb = mix(corNevoa(vMundo - cameraPosition) * vec3(0.62,0.72,0.84), gl_FragColor.rgb, 0.22);' }));
    m.position.y = -4;
    g.add(m);
  }
  return g;
}
