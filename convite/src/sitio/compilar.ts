import type { Camera, Material, Object3D, Scene, WebGLRenderer } from 'three';

/** a página avisa que a pessoa está rolando: a montagem dá um tempo. O prazo final garante que ela sempre termina */
const calma = { ate: 0, prazo: 0 };
export function acalmar() {
  const t = performance.now();
  calma.prazo ||= t + 5000;
  calma.ate = Math.min(t + 220, calma.prazo);
}
/** devolve a vez entre um passo e outro da montagem */
export async function respiro() {
  do await new Promise<void>((ok) => setTimeout(ok, 0));
  while (performance.now() < calma.ate && (await new Promise<void>((ok) => setTimeout(ok, 50)), true));
}

/**
 * Compila os materiais numa fila, poucos de cada vez. Pedidos todos juntos, eles
 * prendem a placa de vídeo por segundos, e a página inteira congela com ela.
 */
export async function compilar(r: WebGLRenderer, cena: Scene, cam: Camera, quantos: number) {
  const vistos = new Set<string>();
  const fila: Object3D[] = [];
  cena.traverse((o) => {
    const x = o as Object3D & { material?: Material; isInstancedMesh?: boolean; instanceColor?: unknown };
    if (!x.material) return;
    const chave = [x.material.uuid, x.type, x.isInstancedMesh, !!x.instanceColor].join();
    if (!vistos.has(chave)) fila.push(o);
    vistos.add(chave);
  });
  const um = async () => {
    for (let o; (o = fila.shift()); ) {
      await r.compileAsync(o, cam, cena);
      await respiro();
    }
  };
  await Promise.all(Array.from({ length: quantos }, um));
}
