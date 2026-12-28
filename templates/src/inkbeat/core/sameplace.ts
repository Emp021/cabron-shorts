// Two surfaces in the same place flicker: the card shows now one, now the other (a headboard flush with the wall). Finds flat faces of
// different meshes that look the same way, lie within `eps` of each other, overlap, and are seen by the camera. plan/same_place.mjs runs it.
import * as THREE from "three";

type Face = { m: THREE.Mesh; n: THREE.Vector3; d: number; tris: Float64Array; box: THREE.Box3; two: boolean };
export type SamePlace = { a: string; b: string; at: [number, number, number]; gap: number; px: number; colors: string };
const cache = new WeakMap<THREE.BufferGeometry, { n: THREE.Vector3; d: number; tris: number[]; area: number }[]>();

/** the big flat faces of a geometry, in its own space */
const flats = (g: THREE.BufferGeometry) => {
  const old = cache.get(g);
  if (old) return old;
  const p = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : p.count, by = new Map<string, { n: THREE.Vector3; d: number; tris: number[]; area: number }>();
  if (n / 3 > 6000) { cache.set(g, []); return []; }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    const [x, y, z] = ix ? [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)] : [i, i + 1, i + 2];
    a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, y); c.fromBufferAttribute(p, z);
    const nn = u.subVectors(b, a).cross(v.subVectors(c, a)), ar = nn.length() / 2;
    if (ar < 1e-7) continue;
    nn.divideScalar(ar * 2);
    const d = nn.dot(a), k = [nn.x, nn.y, nn.z].map((q) => Math.round(q * 200)).join() + ":" + Math.round(d * 2000);
    let f = by.get(k);
    if (!f) by.set(k, (f = { n: nn.clone(), d, tris: [], area: 0 }));
    f.area += ar; f.tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  const out = [...by.values()].sort((q, r) => r.area - q.area).slice(0, 14);
  cache.set(g, out);
  return out;
};
const inside = (p: THREE.Vector3, t: Float64Array, n: THREE.Vector3) => {
  const e = new THREE.Vector3(), w = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < t.length; i += 9) {
    let ok = true;
    for (let k = 0; k < 3 && ok; k++) { A.fromArray(t, i + k * 3); B.fromArray(t, i + ((k + 1) % 3) * 3); ok = e.subVectors(B, A).cross(w.subVectors(p, A)).dot(n) > 1e-9; }
    if (ok) return true;
  }
  return false;
};
const name = (o: THREE.Object3D) => { const s: string[] = []; for (let q: THREE.Object3D | null = o; q && s.length < 3; q = q.parent) if (q.name) s.push(q.name); return s.reverse().join("/"); };
const look = (m: THREE.Mesh) => { const q = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial; return (q.color ? "#" + q.color.getHexString() : q.type) + (q.map ? "+map" : ""); };

export const samePlace = (scene: THREE.Scene, cam: THREE.PerspectiveCamera, w = 1080, h = 1920, eps = 0.0016): SamePlace[] => {
  scene.updateMatrixWorld(); cam.updateMatrixWorld();
  const F: Face[] = [], eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), fr = new THREE.Frustum().setFromProjectionMatrix(vp);
  const meshes: THREE.Mesh[] = [];
  scene.traverseVisible((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.geometry?.getAttribute("position") || (o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.SkinnedMesh).isSkinnedMesh) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material; if (!mat?.visible || mat.side === THREE.BackSide || (mat.transparent && mat.opacity < 0.1)) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); if (!fr.intersectsObject(m)) return;
    meshes.push(m); if (mat.polygonOffset || !mat.depthWrite) return; // drawn on purpose just above something
    const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), flip = m.matrixWorld.determinant() < 0 ? -1 : 1, v = new THREE.Vector3();
    for (const f of flats(m.geometry)) {
      const n = f.n.clone().applyMatrix3(nm).normalize(), t = new Float64Array(f.tris.length), box = new THREE.Box3();
      for (let i = 0; i < t.length; i += 3) { v.fromArray(f.tris, i).applyMatrix4(m.matrixWorld); v.toArray(t, i); box.expandByPoint(v); }
      if (flip < 0) n.negate();
      const s = box.getSize(new THREE.Vector3()), big = [s.x, s.y, s.z].sort((a, b) => b - a); if (big[0] < 0.05 || big[1] < 0.02) continue;
      const d = n.dot(v), toEye = n.dot(eye) - d, two = mat.side === THREE.DoubleSide; if (toEye <= 0.01 && !two) continue;
      if (toEye < 0) { n.negate(); F.push({ m, n, d: -d, tris: t, box, two }); } else F.push({ m, n, d, tris: t, box, two });
    }
  });
  const out: SamePlace[] = [], ray = new THREE.Raycaster(), p = new THREE.Vector3(), q = new THREE.Vector3(), seen = new Set<string>();
  F.sort((a, b) => a.d - b.d);
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length && F[j].d - F[i].d < eps; j++) {
    const a = F[i], b = F[j]; if (a.m === b.m || a.n.dot(b.n) < 0.99995 || look(a.m) === look(b.m)) continue; // the same paint in the same place: nobody sees it
    const box = a.box.clone().expandByScalar(eps).intersect(b.box.clone().expandByScalar(eps)); if (box.isEmpty()) continue;
    const key = a.m.id < b.m.id ? `${a.m.id}:${b.m.id}` : `${b.m.id}:${a.m.id}`; if (seen.has(key)) continue;
    // a grid over the shared part: in both faces, on the screen, and the first thing the camera meets
    const s = box.getSize(new THREE.Vector3()); let hit = 0, tot = 0, at: THREE.Vector3 | null = null; const ax = [0, 1, 2].sort((x, y) => s.getComponent(y) - s.getComponent(x)), N = 9;
    for (let u = 0; u < N; u++) for (let v = 0; v < N; v++) {
      p.copy(box.min).addScaledVector(s, 0.5); p.setComponent(ax[0], box.min.getComponent(ax[0]) + (s.getComponent(ax[0]) * (u + 0.5)) / N); p.setComponent(ax[1], box.min.getComponent(ax[1]) + (s.getComponent(ax[1]) * (v + 0.5)) / N);
      p.addScaledVector(a.n, a.d - a.n.dot(p)); tot++; if (!inside(p, a.tris, a.n) || !inside(p, b.tris, b.n)) continue;
      q.copy(p).applyMatrix4(vp); if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue;
      const dist = p.distanceTo(eye); ray.set(eye, q.subVectors(p, eye).normalize()); ray.far = dist + 0.01; ray.camera = cam;
      const first = ray.intersectObjects(meshes, false).find((x) => ((x.object as THREE.Mesh).material as THREE.Material)?.opacity !== 0); if (first && first.distance < dist - 0.012) continue;
      hit++; at ??= p.clone();
    }
    if (hit < 2 || !at) continue;
    // the depth buffer (24 bit, near 0.02) tells steps of dist² x 0.003 mm apart; four steps are safe
    if (Math.abs(b.d - a.d) > Math.max(5e-5, 1.2e-5 * at.distanceToSquared(eye))) continue;
    seen.add(key); const area = (hit / tot) * s.getComponent(ax[0]) * s.getComponent(ax[1]), k = h / 2 / Math.tan((cam.fov * Math.PI) / 360) / at.distanceTo(eye), px = Math.round(Math.sqrt(area * Math.abs(a.n.dot(q.subVectors(eye, at).normalize()))) * k);
    if (px < 14) continue;
    out.push({ a: name(a.m) || a.m.geometry.type, b: name(b.m) || b.m.geometry.type, at: [at.x, at.y, at.z].map((x) => Math.round(x * 1000) / 1000) as [number, number, number], gap: Math.round((b.d - a.d) * 1e5) / 100, px, colors: `${look(a.m)} / ${look(b.m)}` });
  }
  void w; return out.sort((x, y) => y.px - x.px);
};
