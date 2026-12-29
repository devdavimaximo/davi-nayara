import { BackSide, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { clima, sol } from './luz';
import { NEVOA, RUIDO_GLSL, U } from './materiais';

/**
 * As nuvens são calculadas uma vez só, na montagem, com todo o capricho que não
 * caberia num quadro: r = quanto há de nuvem em cada direção, g = quanto da luz do
 * poente chega ali. Vista de baixo, a abóbada inteira cabe num círculo.
 */
function nuvens(r: WebGLRenderer, lado: number) {
  const alvo = new WebGLRenderTarget(lado, lado, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const m = new ShaderMaterial({
    depthTest: false,
    uniforms: { tRuido: U.tRuido, uPoente: { value: sol(17.8, new Vector3()) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      ${RUIDO_GLSL}
      varying vec2 vUv; uniform vec3 uPoente;
      float denso(vec2 q){
        q = vec2(q.x*0.8 + q.y*0.35, q.y*0.8 - q.x*0.35);
        vec2 w = vec2(nv(q*0.9 + 3.0), nv(q*0.9 + 9.0)) - 0.5;
        // véus altos, penteados pelo vento
        float a = nv(vec2(q.x*0.55, q.y*2.0) + w*1.7);
        float b = nv(vec2(q.x*2.0, q.y*5.2) + w*2.6 + 4.0);
        float c = nv(vec2(q.x*5.0, q.y*12.0) + w*4.0);
        float veu = smoothstep(0.5, 0.92, a + (b-0.47)*0.42 + (c-0.47)*0.2);
        // e alguns cachos miúdos, em bandos
        float bando = smoothstep(0.5, 0.74, nv(q*0.42 + 6.0));
        float cacho = smoothstep(0.44, 0.74, nv(q*3.4 + w*1.6)*0.66 + nv(q*8.0 + w*3.0)*0.34);
        return clamp(veu + bando*cacho*0.7, 0.0, 1.0);
      }
      void main(){
        vec2 p = vUv*2.0 - 1.0; float k = dot(p, p);
        vec3 d = vec3(2.0*p.x, 1.0 - k, 2.0*p.y) / (1.0 + k);
        vec2 q = d.xz / (max(d.y, 0.0) + 0.16);
        float n = denso(q);
        // caminha até o sol: o que está na frente faz sombra
        vec2 s = normalize(uPoente.xz) * 0.09; float na = 0.0;
        for (int i = 1; i <= 5; i++) na += denso(q + s*float(i)) * (1.0 - float(i)*0.14);
        gl_FragColor = vec4(n, exp(-na*0.62) * (0.62 + 0.38*(1.0 - n)), 0.0, 1.0);
      }`,
  });
  const malha = new Mesh(new PlaneGeometry(1, 1), m);
  malha.frustumCulled = false;
  r.setRenderTarget(alvo);
  r.render(malha, new OrthographicCamera());
  r.setRenderTarget(null);
  malha.geometry.dispose();
  m.dispose();
  return alvo;
}

export function ceu(r: WebGLRenderer, leve: boolean) {
  const alvo = nuvens(r, leve ? 1024 : 1536);
  const m = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { ...U, uNuvem: { value: clima.nuvem }, tNuvens: { value: alvo.texture } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      ${NEVOA}
      uniform vec3 uCeuAlto, uCeuMeio, uCeuHor, uNuvem; uniform sampler2D tNuvens; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        float s = max(dot(d, uSol), 0.0);
        vec3 c = mix(uCeuMeio, uCeuAlto, smoothstep(0.12, 0.85, y));
        c = mix(uCeuHor, c, smoothstep(0.0, 0.26, y));
        float baixo = 1.0 - smoothstep(-0.1, 0.45, uSol.y);
        // o calor em volta do sol se espalha ao longo do horizonte
        vec2 h = normalize(d.xz + 1e-5), hs = normalize(uSol.xz);
        float lado = pow(max(dot(h, hs), 0.0), 3.0);
        c = mix(c, uNevoaSol, baixo * lado * 0.7 * exp(-y * 5.5));
        float dia = step(-0.12, uSol.y);
        c += uNevoaSol * (pow(s, 6.0) * 0.16 + pow(s, 48.0) * 0.36 + pow(s, 420.0) * 0.9) * dia;
        // as nuvens andam com o céu inteiro, devagar
        float g = uTempo * 0.0011; vec2 q = mat2(cos(g), sin(g), -sin(g), cos(g)) * d.xz / (1.0 + y);
        vec2 n = texture2D(tNuvens, q*0.5 + 0.5).rg;
        float k = n.r * smoothstep(0.015, 0.2, d.y);
        vec3 nu = mix(mix(c, uNuvem, 0.55) * 0.93, uNuvem * 1.05, n.g);
        // contra o sol, o miolo escurece e a borda acende
        nu = mix(nu, uNevoaSol * (0.72 + 0.75*n.g), baixo * (0.25*lado + 0.65*s*s) * exp(-y*0.9));
        nu += uNevoaSol * pow(s, 9.0) * n.r * (1.0 - n.r) * 2.2 * dia;
        c = mix(c, nu, k * 0.8);
        c += uSolCor * smoothstep(0.99955, 0.99985, s) * 7.0 * step(-0.02, uSol.y) * (1.0 - k*0.6);
        c = mix(c, corNevoa(d), exp(-y * 26.0) * 0.85);
        // um grão que não se vê, para o degradê não formar faixas
        c *= 1.0 + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.022;
        gl_FragColor = vec4(guarda(c), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malha = new Mesh(new SphereGeometry(10, 24, 16), m);
  malha.frustumCulled = false;
  malha.renderOrder = 10;
  return { malha, largar: () => alvo.dispose() };
}
