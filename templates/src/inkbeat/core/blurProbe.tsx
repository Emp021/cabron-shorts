// plan/blur_auto.mjs: measures how far everything in the picture really moves while the shutter is open, instead of trusting a list of
// movers written by hand. Draws nothing: it follows sample points of every visible mesh (also of bodies whose geometry is rebuilt each frame).
import { useFrame } from "@react-three/fiber";
import React from "react";
import * as THREE from "three";

type Spot = { p: Float32Array; n: number; who: string };
/** a name for the report: the mesh, or the nearest named parent, and its place */
const nameOf = (o: THREE.Object3D) => { let q: THREE.Object3D | null = o; while (q && !q.name) q = q.parent; const e = o.matrixWorld.elements; return `${q?.name || o.type} (${(o as THREE.Mesh).geometry?.type ?? ""}) at ${[e[12], e[13], e[14]].map((x) => x.toFixed(2)).join(" ")}`; };
type Store = { spots: Map<string, Spot>; canvas: HTMLCanvasElement }[];
const SAMPLES = 40;
const m4 = new THREE.Matrix4();
const v = new THREE.Vector4();

/** screen positions (px) of sample points, per mesh; NaN = behind the lens */
const look = (scene: THREE.Scene, cam: THREE.PerspectiveCamera, w: number, h: number) => {
  scene.updateMatrixWorld();
  cam.updateMatrixWorld();
  const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const out = new Map<string, Spot>();
  let k = 0;
  scene.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material & { opacity: number };
    if (!mat || !mat.visible || (mat.transparent && mat.opacity < 0.08)) return;
    const pos = mesh.geometry?.getAttribute("position");
    if (!pos) return;
    const id = `${k++}:${pos.count}`; // the order of a scene is the same at both moments; rebuilt bodies keep their point count
    m4.multiplyMatrices(vp, mesh.matrixWorld);
    const n = Math.min(SAMPLES, pos.count);
    const p = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const j = Math.floor((i * pos.count) / n);
      v.set(pos.getX(j), pos.getY(j), pos.getZ(j), 1).applyMatrix4(m4);
      if (v.w < 0.05) p[2 * i] = NaN;
      else {
        p[2 * i] = ((v.x / v.w + 1) / 2) * w;
        p[2 * i + 1] = ((1 - v.y / v.w) / 2) * h;
      }
    }
    out.set(id, { p, n, who: nameOf(o) });
  });
  return out;
};

export const BlurProbe: React.FC<{ width: number; height: number }> = ({ width, height }) => {
  useFrame((s) => {
    const g = globalThis as { __inkBlur?: Map<HTMLCanvasElement, Map<string, Spot>> };
    (g.__inkBlur ??= new Map()).set(s.gl.domElement, look(s.scene, s.camera as THREE.PerspectiveCamera, width, height));
  }, 1);
  React.useEffect(() => {
    (globalThis as { __inkMoved?: typeof moved }).__inkMoved = (a, b) => moved(a, b, width, height);
  }, [width, height]);
  return null;
};

/** the longest way (px) any mesh of some size goes between two looks, and how much of the picture had no partner */
export const moved = (a: Map<string, Spot>, b: Map<string, Spot>, w: number, h: number) => {
  let far = 0;
  let who = "";
  let lost = 0;
  for (const [id, x] of a) {
    const y = b.get(id);
    if (!y) {
      lost++;
      continue;
    }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const ds: number[] = [];
    for (let i = 0; i < x.n; i++) {
      const px = x.p[2 * i], py = x.p[2 * i + 1], qx = y.p[2 * i], qy = y.p[2 * i + 1];
      if (!(px === px && qx === qx)) continue;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      if ((px > 0 && px < w && py > 0 && py < h) || (qx > 0 && qx < w && qy > 0 && qy < h)) ds.push(Math.hypot(px - qx, py - qy));
    }
    if (ds.length < 2 || Math.max(x1 - x0, y1 - y0) < 14) continue; // smaller than a fingertip: nobody sees its steps
    ds.sort((p, q) => q - p);
    const d = ds[Math.min(ds.length - 1, Math.floor(ds.length * 0.1))]; // one wild point does not count
    if (d > 260) continue; // that is a jump (a page starting over, a sign that appears), not a movement: blur cannot help it
    if (d > far) { far = d; who = x.who; }
  }
  return { far, lost, of: a.size, who };
};
export type { Store };
