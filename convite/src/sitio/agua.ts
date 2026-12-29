import { type Camera, LinearFilter, Matrix4, Mesh, PerspectiveCamera, Plane, type Scene, Shape, ShapeGeometry, Vector2, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { DEZ_BITS, NEVOA, SOLTA, U } from './materiais';
import { AGUA, contornoDoLago } from './mapa';
import { ondas } from './texturas';

/** camada do que não entra no reflexo (capim, pétalas, mesas) */
export const SEM_REFLEXO = 1;

/**
 * O lago: espelho de verdade, desenhado de novo por uma câmera debaixo d'água. Dentro
 * do salão a água não aparece, e o mesmo espelho passa a servir ao piso da festa.
 */
export function lago(resolucao: number) {
  const alvo = new WebGLRenderTarget(resolucao, resolucao, { ...DEZ_BITS, minFilter: LinearFilter, magFilter: LinearFilter, samples: 0 });
  const matriz = new Matrix4();
  const mat = new ShaderMaterial({
    uniforms: { ...U, tEspelho: { value: alvo.texture }, tOndas: { value: ondas() }, uMatriz: { value: matriz } },
    vertexShader: /* glsl */ `
      uniform mat4 uMatriz; varying vec4 vEsp; varying vec3 vMundo;
      void main(){ vec4 m = modelMatrix * vec4(position,1.0); vMundo = m.xyz; vEsp = uMatriz * m; gl_Position = projectionMatrix * viewMatrix * m; }`,
    fragmentShader: /* glsl */ `
      ${NEVOA}\n${SOLTA}
      uniform sampler2D tEspelho, tOndas; varying vec4 vEsp; varying vec3 vMundo;
      void main(){
        vec2 p = vMundo.xz;
        vec3 v = cameraPosition - vMundo; float dist = length(v); v /= dist;
        vec2 a = texture2D(tOndas, p*0.11 + vec2(uTempo*0.008, uTempo*0.011)).rg - 0.5;
        vec2 b = texture2D(tOndas, p*0.31 - vec2(uTempo*0.016, -uTempo*0.009)).rg - 0.5;
        vec2 c = texture2D(tOndas, p*0.021 + uTempo*0.002).rg - 0.5;
        // vento em manchas: partes lisas como vidro, partes crespas
        float vento = smoothstep(-0.12, 0.2, c.x + c.y);
        vec2 n = (a*0.7 + b*0.5) * mix(0.35, 1.15, vento);
        vec3 N = normalize(vec3(n.x*0.32, 1.0, n.y*0.32));
        vec2 uv = vEsp.xy / vEsp.w + n * 0.075 * clamp(14.0/dist, 0.25, 1.0) * vec2(0.6, 1.6);
        // onde o vento passa, o reflexo se alonga
        vec2 borra = vec2(0.0, mix(0.0022, 0.0085, vento));
        vec3 r = solta(texture2D(tEspelho, uv).rgb * 0.4 + texture2D(tEspelho, uv + borra).rgb * 0.3 + texture2D(tEspelho, uv - borra).rgb * 0.3);
        float f = 0.035 + 0.965 * pow(1.0 - max(dot(N, v), 0.0), 4.2);
        vec3 fundo = mix(vec3(0.020,0.040,0.036), uNevoa * 0.12, 0.45);
        vec3 cor = mix(fundo, r * 0.93, clamp(f, 0.0, 0.96));
        vec3 h = normalize(v + uSol);
        // o caminho de sol: lascas de luz mais fortes que o branco, que a lente faz brilhar
        vec3 Nf = normalize(vec3(N.x + b.x*0.2, 1.0, N.z + b.y*0.2)); float sh = max(dot(Nf, h), 0.0);
        cor += uSolCor * (pow(sh, 1100.0) * 5.0 + pow(sh, 160.0) * 0.12) * step(0.0, uSol.y);
        gl_FragColor = vec4(guarda(comNevoa(cor, vMundo)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malha = new Mesh(new ShapeGeometry(new Shape(contornoDoLago.map((p) => new Vector2(p.x + Math.sign(p.x - 7) * 1.1, -p.z - Math.sign(p.z) * 1.1)))).rotateX(-Math.PI / 2), mat);
  malha.position.y = AGUA;
  malha.layers.set(SEM_REFLEXO);

  const esp = new PerspectiveCamera();
  const alvoV = new Vector3();
  const plano = new Plane();
  const recorte = new Vector4();
  const q = new Vector4();
  const cima = new Vector3();
  const chao = new Vector3();
  /** `y` é a altura do espelho; `tudo` inclui também o que a água não reflete; `parte` é quanto da imagem se usa: o que vai ser borrado não precisa de tudo */
  function refletir(r: WebGLRenderer, cena: Scene, cam: Camera, y = AGUA, tudo = false, parte = 1) {
    if (cam.position.y < y + 0.02) return;
    if (tudo) esp.layers.enable(SEM_REFLEXO);
    else esp.layers.disable(SEM_REFLEXO);
    const c = cam as PerspectiveCamera;
    c.updateMatrixWorld();
    esp.position.set(c.position.x, 2 * y - c.position.y, c.position.z);
    c.getWorldDirection(alvoV);
    alvoV.y *= -1;
    // espelha a câmera: olha para a direção refletida, com o "para cima" também refletido
    cima.set(0, 1, 0).applyQuaternion(c.quaternion);
    cima.y *= -1;
    esp.up.copy(cima);
    esp.lookAt(alvoV.add(esp.position));
    esp.projectionMatrix.copy(c.projectionMatrix);
    esp.updateMatrixWorld();
    esp.matrixWorldInverse.copy(esp.matrixWorld).invert();
    const k = parte / 2;
    alvo.viewport.set(0, 0, resolucao * parte, resolucao * parte);
    matriz.set(k, 0, 0, k, 0, k, 0, k, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(esp.projectionMatrix).multiply(esp.matrixWorldInverse);
    // nada que está debaixo d'água pode aparecer no espelho
    plano.setFromNormalAndCoplanarPoint(plano.normal.set(0, 1, 0), chao.set(0, y - 0.02, 0)).applyMatrix4(esp.matrixWorldInverse);
    recorte.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant);
    const P = esp.projectionMatrix.elements;
    q.set((Math.sign(recorte.x) + P[8]) / P[0], (Math.sign(recorte.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    recorte.multiplyScalar(2 / recorte.dot(q));
    P[2] = recorte.x;
    P[6] = recorte.y;
    P[10] = recorte.z + 1;
    P[14] = recorte.w;
    esp.projectionMatrixInverse.copy(esp.projectionMatrix).invert();
    const sombra = r.shadowMap.needsUpdate;
    r.shadowMap.needsUpdate = false;
    r.setRenderTarget(alvo);
    r.render(cena, esp);
    r.setRenderTarget(null);
    r.shadowMap.needsUpdate = sombra;
  }
  return { malha, alvo, refletir, espelho: { tEspelho: mat.uniforms.tEspelho, uMatriz: mat.uniforms.uMatriz }, largar: () => alvo.dispose() };
}
