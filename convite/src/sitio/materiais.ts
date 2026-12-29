import { Color, CustomBlending, type Material, type MeshStandardMaterial, OneFactor, RGBAFormat, OneMinusSrcColorFactor, ShaderChunk, type Texture, Vector3, type WebGLProgramParametersWithUniforms } from 'three';
import { clima } from './luz';

/** o que todo material do sítio enxerga */
export const U = {
  uTempo: { value: 0 },
  uSol: { value: new Vector3(0, 1, 0) },
  uSolCor: { value: new Color() },
  uNevoa: { value: new Color() },
  uNevoaSol: { value: new Color() },
  uNevoaF: { value: 0.003 },
  uLampadas: { value: 0 },
  /** a bruma rente ao lago, ao entardecer */
  uBruma: { value: 0 },
  tRuido: { value: null as Texture | null },
  uCeuAlto: { value: clima.alto },
  uCeuMeio: { value: clima.meio },
  uCeuHor: { value: clima.horizonte },
  uCeuTerra: { value: clima.terra },
  /** quanto do céu chega às coisas: 0 dentro do salão */
  uCeuF: { value: 1 },
};

/**
 * A cena é pintada em 10 bits por canal, que custam o mesmo que uma imagem comum:
 * a luz, que vai até 16 vezes o branco, entra numa curva e a lente a desfaz.
 * Tudo que termina em gl_FragColor passa por `guarda`; quem lê, por `solta`.
 */
export const DEZ_BITS = { type: 'UNSIGNED_INT_2_10_10_10_REV' as never, internalFormat: 'RGB10_A2' as const, format: RGBAFormat };
export const GUARDA = 'vec3 guarda(vec3 c){ c = max(c, 0.0); return sqrt(c * 1.125 / (c + 2.0)); }';
/** para o que se soma com `SOMA`: desconta a curva, contando com um fundo escuro atrás */
export const SOMADO = `${GUARDA} vec3 somado(vec3 c){ const vec3 f = vec3(0.05); vec3 g = guarda(f); return (guarda(max(c, 0.0) + f) - g) / (1.0 - g); }`;
export const SOLTA = 'vec3 solta(vec3 c){ c *= c; return 2.0 * c / (1.125 - c); }';
/** brilho que se soma ao que está atrás sem nunca estourar a curva */
export const SOMA = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcColorFactor } as const;

/**
 * A mesma névoa no céu, na água e nas coisas: é ela que dá distância. A bruma é
 * outra: baixa, só perto da água, e aparece quando o sol se vai.
 */
export const NEVOA = /* glsl */ `
${GUARDA}
uniform vec3 uSol, uSolCor, uNevoa, uNevoaSol;
uniform float uNevoaF, uTempo, uLampadas, uBruma;
vec3 corNevoa(vec3 d){
  float s = max(dot(normalize(d), uSol), 0.0);
  return mix(uNevoa, uNevoaSol, 0.75 * pow(s, 3.0) + 0.12 * s);
}
vec3 comNevoa(vec3 cor, vec3 p){
  vec3 d = p - cameraPosition;
  float l = length(d);
  float h = exp(-max(p.y, 0.0) * 0.018);
  float f = 1.0 - exp(-pow(l * uNevoaF * h, 1.18));
  float b = 0.0;
  if (uBruma > 0.0) b = uBruma * exp(-max(p.y, 0.0) * 0.62) * (1.0 - exp(-l * 0.021)) * smoothstep(74.0, 30.0, length(p.xz - vec2(6.0, -3.0)));
  return mix(cor, corNevoa(d), clamp(f + b * (1.0 - f), 0.0, 1.0));
}`;

/**
 * O céu HDR que ilumina: a mesma cor do céu que se vê, em qualquer direção e já
 * borrada pela aspereza de quem reflete. Por ser conta, e não imagem, acompanha a
 * hora sem nunca ser refeito.
 */
const CEU = /* glsl */ `
uniform vec3 uCeuAlto, uCeuMeio, uCeuHor, uCeuTerra; uniform float uCeuF;
vec3 ceuHdr(vec3 d, float r){
  vec3 c = mix(uCeuHor, uCeuMeio, smoothstep(0.02 - 0.25*r, 0.34 + 0.4*r, d.y));
  c = mix(c, uCeuAlto, smoothstep(0.15, 1.0, d.y) * (1.0 - 0.45*r));
  // a mata fecha o horizonte e o gramado devolve a sua cor por baixo
  vec3 mata = uCeuTerra * 0.42 + uNevoa * 0.24;
  c = mix(mata, c, smoothstep(0.05 - 0.4*r, 0.17 + 0.35*r, d.y));
  c = mix(uCeuTerra * 0.5, c, smoothstep(-0.2 - 0.5*r, 0.06 + 0.3*r, d.y));
  float s = max(dot(d, uSol), 0.0);
  return c + uNevoaSol * pow(s, mix(40.0, 3.0, r)) * mix(1.5, 0.32, r) * step(-0.1, uSol.y);
}
`;
const REFLETE_CEU = /* glsl */ `
if (uCeuF > 0.0) {
  vec3 Nw = inverseTransformDirection(normal, viewMatrix); vec3 Vw = normalize(vMundo - cameraPosition);
  // material.dfg: quanto a superfície devolve deste ângulo, que o Three já leu para as luzes
  vec3 volta = ceuHdr(reflect(Vw, Nw), material.roughness) * (mix(vec3(0.04), diffuseColor.rgb, metalnessFactor) * material.dfg.x + material.dfg.y);
  // o lado do sol é mais quente que o outro, mesmo na sombra
  float lado = dot(Nw, uSol) * 0.5 + 0.5;
  gl_FragColor.rgb += (volta + diffuseColor.rgb * (1.0 - metalnessFactor) * uNevoaSol * lado * lado * 0.26) * uCeuF;
}`;

/** inclinar a normal sem precisar de tangentes: \`n\` é a inclinação ao longo de \`uv\` */
const RELEVO = /* glsl */ `
vec3 inclina(vec3 N, vec2 uv, vec2 n){
  vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec2 s = dFdx(uv), t = dFdy(uv);
  vec3 p = cross(b, N), q = cross(N, a); vec3 T = p*s.x + q*t.x, B = p*s.y + q*t.y;
  float d = max(dot(T, T), dot(B, B));
  return d == 0.0 ? N : normalize(N + (T*n.x + B*n.y) * inversesqrt(d));
}
/** o mesmo, com a inclinação já em direções do mundo */
vec3 deita(vec3 N, vec3 w){ return normalize(N + mat3(viewMatrix) * w); }`;

type Extra = {
  /** antes de main() no vértice */
  vCab?: string;
  /** depois de begin_vertex: mexe em \`transformed\` */
  vPos?: string;
  fCab?: string;
  /** depois de color_fragment: mexe em diffuseColor */
  fCor?: string;
  /** mexe em roughnessFactor */
  fRug?: string;
  /** mexe em \`normal\`, com \`inclina\` ou \`deita\`; o que fCor deixou fora de chaves continua valendo */
  fNormal?: string;
  /** antes da névoa: mexe em gl_FragColor.rgb, ainda em luz linear */
  fFim?: string;
  /** longe das lâmpadas: não calcula as luzes de ponto */
  semLampadas?: boolean;
  /** normal sem virar no verso (folhas, capim) */
  semVirar?: boolean;
  /** dentro de casa: não reflete o céu */
  semCeu?: boolean;
  uniforms?: Record<string, { value: unknown }>;
};

/** só se procura a sombra onde a luz chega: nem no lado de costas para o sol, nem com ele apagado */
const SOMBRAS = ShaderChunk.lights_fragment_begin.replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( receiveShadow && directLight.color.r > 0.0 && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap');
/** lâmpada apagada ou fora de alcance não entra na conta: o resultado é o mesmo, a placa trabalha menos */
const LUZES = SOMBRAS.replace(/(getPointLightInfo\([^;]*;[\s\S]*?)(RE_Direct\()/, '$1if (directLight.visible) $2').replace(/(PointLight pointLight;[\s\S]*?#endif\s*)(#pragma unroll_loop_start[\s\S]*?#pragma unroll_loop_end)/, '$1if (uLampadas > 0.0) {\n$2\n}');

export function vestir<T extends Material>(m: T, e: Extra = {}): T {
  const padrao = m as unknown as MeshStandardMaterial;
  // quem tem o seu próprio reflexo (louça, vidro, talher) não precisa do céu
  const ceu = !!padrao.isMeshStandardMaterial && !padrao.envMap && !e.semCeu;
  const chave = `sitio|${[e.vCab, e.vPos, e.fCab, e.fCor, e.fRug, e.fNormal, e.fFim, e.semVirar, e.semLampadas, ceu].join('|')}`;
  m.customProgramCacheKey = () => chave;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, U, e.uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo;\nuniform float uTempo;\n${e.vCab ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${e.vPos ?? ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        { vec4 mw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mw = instanceMatrix * mw;
        #endif
          vMundo = (modelMatrix * mw).xyz; }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo;\n${NEVOA}\n${ceu ? CEU : ''}\n${e.fCab ?? ''}`)
      .replace('void main() {', `${e.fNormal ? RELEVO : ''}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${e.fCor ?? ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${e.fRug ?? ''}`)
      .replace('#include <lights_fragment_begin>', !e.semLampadas ? LUZES : SOMBRAS.replace('( NUM_POINT_LIGHTS > 0 )', '( 0 > 1 )'))
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${ceu ? REFLETE_CEU : ''}\n${e.fFim ?? ''}\ngl_FragColor.rgb = guarda(comNevoa(gl_FragColor.rgb, vMundo));`);
    if (e.semVirar) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    if (e.fNormal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${e.fNormal}`);
  };
  return m;
}

/** ruído já pronto numa textura: rd = simples (64 células por volta); nv = nuvem de 4 oitavas (16); nn = a inclinação dela */
export const RUIDO_GLSL = /* glsl */ `
uniform sampler2D tRuido;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rd(vec2 p){ return texture2D(tRuido, p / 64.0).g; }
float nv(vec2 p){ return texture2D(tRuido, p / 16.0).r; }
vec2 nn(vec2 p){ return texture2D(tRuido, p / 16.0).ba * 2.0 - 1.0; }`;
