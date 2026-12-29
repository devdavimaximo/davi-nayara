import { BufferAttribute, BufferGeometry, Group, InstancedMesh, LineBasicMaterial, LineSegments, MeshBasicMaterial, Object3D, Points, ShaderMaterial, SphereGeometry, type Vector3 } from 'three';
import { SOMA, SOMADO, U, vestir } from './materiais';
import { type Quadro, ida } from './mapa';
import { halo } from './texturas';

export type Fios = ReturnType<typeof criarFios>;

/** os mesmos cordões, para quem desenha num trecho do sítio */
export const fiosEm = (f: Fios, q: Quadro): Fios => {
  const v = (a: Vector3) => {
    const [x, z] = ida(q, a.x, a.z);
    return a.clone().setX(x).setZ(z);
  };
  return { ...f, fio: (a, b, ...resto) => f.fio(v(a), v(b), ...resto) };
};

/** cordões de luz: o fio, as lâmpadas e o brilho em volta delas */
export function criarFios() {
  const linhas: number[] = [];
  const bulbos: number[] = [];
  const chamas: number[] = [];
  return {
    /** de a até b, com n lâmpadas penduradas; \`queda\` é a barriga do fio */
    fio(a: Vector3, b: Vector3, n: number, queda: number, pende: number) {
      const p = (t: number) => a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - queda * 4 * t * (1 - t));
      const k = n * 2;
      for (let i = 0; i < k; i++) linhas.push(...p(i / k).toArray(), ...p((i + 1) / k).toArray());
      for (let i = 0; i < n; i++) {
        const q = p((i + 0.5) / n);
        linhas.push(...q.toArray(), q.x, q.y - pende + 0.03, q.z);
        bulbos.push(q.x, q.y - pende, q.z);
      }
    },
    chama(x: number, y: number, z: number) {
      chamas.push(x, y, z);
    },
    malha(px: { value: number }) {
      const g = new Group();
      const l = new BufferGeometry();
      l.setAttribute('position', new BufferAttribute(new Float32Array(linhas), 3));
      g.add(new LineSegments(l, vestir(new LineBasicMaterial({ color: '#3a3d40' }))));
      const n = bulbos.length / 3;
      const vidro = vestir(new MeshBasicMaterial({ color: '#ffffff' }), {
        fFim: `{ float f = abs(dot(normalize(vBn), normalize(vBv))); gl_FragColor.rgb = mix(mix(vec3(0.34,0.36,0.38), vec3(1.0,0.86,0.6), pow(f, 1.6)), vec3(3.4,2.3,1.2), 0.08 + 0.92*uLampadas); }`,
        vCab: 'varying vec3 vBn, vBv;',
        vPos: '{ vBn = normalize(normalMatrix * position); vBv = -(modelViewMatrix * instanceMatrix * vec4(position, 1.0)).xyz; }',
        fCab: 'varying vec3 vBn, vBv;',
      });
      const esfera = new InstancedMesh(new SphereGeometry(0.026, 10, 8), vidro, n);
      const o = new Object3D();
      for (let i = 0; i < n; i++) {
        o.position.fromArray(bulbos, i * 3);
        o.scale.set(1, 1.25, 1);
        o.updateMatrix();
        esfera.setMatrixAt(i, o.matrix);
      }
      g.add(esfera);
      const h = new BufferGeometry();
      const todos = [...bulbos, ...chamas];
      h.setAttribute('position', new BufferAttribute(new Float32Array(todos), 3));
      h.setAttribute('aF', new BufferAttribute(new Float32Array(todos.length / 3).map((_, i) => (i < n ? 1 : 0.62)), 1));
      const brilho = new Points(
        h,
        new ShaderMaterial({
          ...SOMA,
          uniforms: { ...U, tHalo: { value: halo() }, uPx: px },
          vertexShader: `uniform float uPx, uTempo, uLampadas; attribute float aF; varying float vF; varying vec3 vP;
            void main(){ vP = position; vec4 m = viewMatrix * vec4(position,1.0);
              vF = aF < 0.9 ? aF * (0.86 + 0.14*sin(uTempo*9.0 + position.x*40.0) * sin(uTempo*5.3 + position.z*30.0)) : aF;
              gl_Position = projectionMatrix * m; gl_Position.z -= 0.0004 * gl_Position.w;
              float s = uPx * (0.5 + 0.4*uLampadas) / max(-m.z, 0.1); gl_PointSize = clamp(s, 5.0 * uPx/900.0, uPx * 0.3); }`,
          fragmentShader: `${SOMADO} uniform float uTempo, uLampadas; uniform sampler2D tHalo; varying float vF; varying vec3 vP;
            void main(){ vec3 h = texture2D(tHalo, gl_PointCoord).rgb;
              float d = distance(vP, cameraPosition);
              float perto = smoothstep(0.25, 1.6, d);
              gl_FragColor = vec4(somado(h * vF * perto * (0.02 + 1.05*uLampadas) * exp(-d*0.006)), 1.0);
              #include <colorspace_fragment>
            }`,
        }),
      );
      brilho.frustumCulled = false;
      brilho.renderOrder = 20;
      g.add(brilho);
      return g;
    },
  };
}
