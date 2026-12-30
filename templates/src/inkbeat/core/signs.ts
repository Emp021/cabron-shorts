// Can a sign be read? A Label that stands behind a head, under fingers or outside the picture says nothing, and no other check notices
// (29 Dec 2026: TEN INCHES behind the head, LAST ALIVE behind the fingers). Measured per look; plan/touch_check.mjs reports a sign that is never readable.
import * as THREE from "three";
import type { V3 } from "../types";
import { solidTools } from "./solid";

export type SignLook = { text: string; /** 0..1 of the letters that can be seen */ seen: number; /** height of the letters in the picture, px of a 1080 wide frame */ px: number; by: string; at: V3 };
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** every Label of the scene (kit.tsx marks its plate with userData.sign), as the lens sees it now */
export const unreadable = (scene: THREE.Object3D, cam: THREE.PerspectiveCamera): SignLook[] => {
  scene.updateMatrixWorld(true);
  const signs: THREE.Mesh[] = [], ms: { o: THREE.Mesh; box: THREE.Box3 }[] = [], eye = v().setFromMatrixPosition(cam.matrixWorld), out: SignLook[] = [];
  const walk = (o: THREE.Object3D) => {
    if (!o.visible) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry?.attributes?.position) {
      if (o.userData.sign) signs.push(m);
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material;
      if (mat && !mat.transparent && mat.side !== THREE.BackSide && mat.colorWrite && !(m as unknown as THREE.InstancedMesh).isInstancedMesh) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); ms.push({ o: m, box: m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld) }); }
    }
    o.children.forEach(walk);
  };
  walk(scene);
  for (const s of signs) {
    if (!s.geometry.boundingBox) s.geometry.computeBoundingBox();
    const b = s.geometry.boundingBox!, sign = s.userData.sign as { text: string; w: number; h: number }, front = v(0, 0, 1).transformDirection(s.matrixWorld), mid = v().setFromMatrixPosition(s.matrixWorld);
    if (front.dot(eye.clone().sub(mid)) <= 0) continue; // its back: nobody expects to read that
    const P = (x: number, y: number) => v(b.min.x + (b.max.x - b.min.x) * (0.5 + (x - 0.5) * sign.w), b.min.y + (b.max.y - b.min.y) * (0.5 + (y - 0.5) * sign.h), b.max.z).applyMatrix4(s.matrixWorld);
    const q0 = P(0.5, 0).project(cam), q1 = P(0.5, 1).project(cam);
    if (q0.z > 1) continue;
    const px = (Math.abs(q1.y - q0.y) / 2) * (1080 / cam.aspect);
    let n = 0, ok = 0; const by = new Map<string, number>();
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
      const p = P((i + 0.5) / 9, (j + 0.5) / 3), q = p.clone().project(cam); n++;
      if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1) { by.set("the edge of the picture", (by.get("the edge of the picture") ?? 0) + 1); continue; }
      const end = p.clone().addScaledVector(front, 0.012), box = new THREE.Box3().setFromPoints([eye, end]); let hid = "";
      for (const m of ms) { if (m.o === s || m.o.parent === s.parent && m.o.position.distanceTo(s.position) < 0.05 || !m.box.intersectsBox(box)) continue; solidTools.cross(solidTools.trisOf({ o: m.o, tris: null } as never), eye, end, () => { hid = solidTools.label(m.o); return true; }); if (hid) break; }
      if (hid) by.set(hid, (by.get(hid) ?? 0) + 1); else ok++;
    }
    out.push({ text: sign.text, seen: ok / n, px: Math.round(px), by: [...by].sort((a, c) => c[1] - a[1])[0]?.[0] ?? "", at: [mid.x, mid.y, mid.z].map((x) => Math.round(x * 100) / 100) as V3 });
  }
  return out;
};
