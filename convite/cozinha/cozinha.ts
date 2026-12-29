import { Color, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, NoToneMapping, PlaneGeometry, Scene, WebGLRenderer } from 'three';
import { PhysicalCamera, WebGLPathTracer } from 'three-gpu-pathtracer';
import { V, aPino, sala } from './barro';
import * as Pratos from './pratos';
import * as Mesa from './mesa';
const P = { ...Pratos, ...Mesa };

const c = document.getElementById('c') as HTMLCanvasElement;
const r = new WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
r.toneMapping = NeutralToneMapping;
r.toneMappingExposure = 0.8;
let t: WebGLPathTracer | null = null;
const w = window as never as Record<string, unknown>;
/** monta um prato (ou só a mesa) e começa a calcular a luz */
const servir = (w.servir = (nome: string, L: number, A: number, vista = 'meia', recorte = false) => {
  r.setPixelRatio(recorte ? 3 : 1);
  r.setSize(L, A, true);
  const s = new Scene();
  s.environment = vista === 'cima' ? aPino(nome.startsWith('redonda') ? 0.85 : 0) : sala(0.62);
  s.background = new Color('#fff');
  const mesa = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: nome.startsWith('lugar') ? Mesa.LINHO : '#f1efeb', roughness: 1 }));
  s.add(mesa);
  if (!nome.endsWith('-vazia')) s.add((P as never as Record<string, () => never>)[nome.replace('-vazia', '')]());
  const cam = new PhysicalCamera(16, L / A, 0.1, 300);
  const lado = nome === 'redonda' ? 19.4 : 4.4;
  const D = vista === 'cima' ? lado / 2 / Math.tan((8 * Math.PI) / 180) : 9.6;
  const e = vista === 'cima' ? 1.5706 : 0.86;
  cam.position.set(0, Math.sin(e) * D, vista === 'cima' ? 0 : Math.cos(e) * D);
  if (vista === 'cima') cam.up.set(0, 0, -1);
  cam.lookAt(vista === 'cima' ? V(0, 0, 0) : V(0, 0.12, 0.02));
  cam.fStop = vista === 'cima' ? 400 : 14;
  cam.focusDistance = D - 0.2;
  cam.updateMatrixWorld();
  if (recorte) {
    s.remove(mesa);
    s.background = new Color('#000');
    s.overrideMaterial = new MeshBasicMaterial({ color: '#fff', side: DoubleSide });
    r.toneMapping = NoToneMapping;
    r.render(s, cam);
    r.toneMapping = NeutralToneMapping;
    return;
  }
  t ??= new WebGLPathTracer(r);
  t.bounces = 7;
  t.filterGlossyFactor = 0.4;
  t.tiles.set(3, 3);
  t.renderToCanvas = true;
  t.setScene(s, cam);
}) as (n: string, L: number, A: number, v?: string, r?: boolean) => void;
w.passo = () => { t!.renderSample(); return t!.samples; };
/** o recorte: só o que é louça e comida, em branco no preto, com a borda bem lisa */
w.recorte = (nome: string, L: number, A: number, vista = 'meia') => {
  servir(nome, L, A, vista, true);
  return c.toDataURL('image/png');
};
w.pronto = true;
