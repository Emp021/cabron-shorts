// Solidity check: WebGL draws surfaces and has no idea that they are solid, so an arm can pass through a wall and nothing
// complains. This measures it from the real geometry of a frame, without drawing it (plan/solid_check.mjs runs a whole Short):
//   people   every bone chain (arm to the hand, leg to the toe, spine, head) against every triangle that is not their own
//   objects  everything that moves, and every <Solid> or library prop, against what it could run into
// Soft things are skipped: foliage, grass blades, instanced and unlit see-through meshes, `ink={false}` bits, <Soft>.
import * as THREE from "three";
import { headCenter } from "../char/body";
import type { Skeleton } from "../char/body";
import { ANKLE_Y, HEAD_HW, TORSO_DEPTH, TORSO_R } from "../char/family";
import type { Layout } from "../char/skeleton";
import type { V3 } from "../types";

/** what Character3D hangs on its root group (userData.person) */
export type Person = { name?: string; sk: Skeleton; l: Layout; lean: number };
/** seen: "yes", "hidden" (something opaque is in front) or "off" (outside the frame) */
export type SolidHit = { kind: "person" | "self" | "object" | "inside"; who: string; part: string; what: string; cm: number; at: V3; seen: "yes" | "hidden" | "off" };

type Mesh = { o: THREE.Mesh; box: THREE.Box3; tris: Float32Array | null; person: THREE.Object3D | null; root: THREE.Object3D | null; size: number; opaque: boolean };
type Chain = { part: string; pts: THREE.Vector3[]; tol: number; hand?: number };
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** degrees a head may be bent back from the chest before the neck shows through the chin */
const NECK = 45;

/** bone chains in the world, from the body outwards; the last point of an arm is the middle of the hand, of a leg the toes */
export const chainsOf = (P: Person, m: THREE.Matrix4): Chain[] => {
  const { sk, l } = P;
  const M = m.clone().multiply(new THREE.Matrix4().makeRotationX(P.lean));
  const w = (p: THREE.Vector3) => p.clone().applyMatrix4(M);
  const out: Chain[] = [];
  const k = v().setFromMatrixScale(M).y; // the character's height
  ["left", "right"].forEach((s, i) => {
    const a = sk.arms[i];
    out.push({ part: s + " arm", pts: [w(a.a), w(a.b), w(sk.hands[i].p)], tol: 0.035, hand: 0.075 * k });
    const g = sk.legs[i];
    const f = sk.feet[i];
    const at = (y: number, z: number) => w(f.ankle.clone().add(v(0, y, z).applyQuaternion(f.q)));
    out.push({ part: s + " leg", pts: [w(g.a), w(g.b), at(-ANKLE_Y, 0)], tol: 0.03 });
    out.push({ part: s + " foot", pts: [at(0, 0), at(-ANKLE_Y * 0.6, 0.06)], tol: 0.03 });
  });
  const x = 0.7 * TORSO_R * l.b.torsoWidth;
  const z = 0.7 * TORSO_R * TORSO_DEPTH * l.b.torsoDepth;
  const n = sk.spine.length - 1;
  for (const [ox, oz] of [[0, 0], [x, 0], [-x, 0], [0, z], [0, -z]])
    out.push({ part: "body", pts: [0.15, 0.5, 0.88].map((t) => { const s = sk.spine[Math.round(t * n)]; return w(s.p.clone().add(v(ox, 0, oz).applyQuaternion(s.q))); }), tol: 0.04 });
  const c = headCenter(sk, l);
  const R = 0.8 * HEAD_HW * l.b.headScale;
  for (const d of [v(1), v(0, 1), v(0, 0, 1)]) { d.applyQuaternion(sk.headQ).multiplyScalar(R); out.push({ part: "head", pts: [w(c.clone().sub(d)), w(c), w(c.clone().add(d))], tol: 0.04 }); }
  return out;
};

const isSolid = (o: THREE.Mesh) => {
  if ((o as unknown as THREE.InstancedMesh).isInstancedMesh || !o.geometry?.attributes?.position) return false;
  const u = o.userData;
  if (u.outline === false || u.soft) return false;
  const m = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.Material & { isMeshBasicMaterial?: boolean };
  if (!m || m.side === THREE.BackSide || !m.colorWrite || m.blending === THREE.AdditiveBlending) return false;
  return !(m.transparent && (m.isMeshBasicMaterial || (m as unknown as THREE.ShaderMaterial).isShaderMaterial || m.opacity < 0.1));
};
const cache = new Map<string, { key: string; tris: Float32Array }>();
const trisOf = (q: Mesh) => {
  if (q.tris) return q.tris;
  const g = q.o.geometry;
  const key = g.uuid + q.o.matrixWorld.elements.map((e) => e.toFixed(4)).join();
  const hit = cache.get(q.o.uuid);
  if (hit?.key === key) return (q.tris = hit.tris);
  const pos = g.attributes.position;
  const ix = g.index;
  const n = ix ? ix.count : pos.count;
  const t = new Float32Array(n * 3);
  const p = v();
  for (let i = 0; i < n; i++) { p.fromBufferAttribute(pos, ix ? ix.getX(i) : i).applyMatrix4(q.o.matrixWorld); t[3 * i] = p.x; t[3 * i + 1] = p.y; t[3 * i + 2] = p.z; }
  if (cache.size > 1500) cache.clear();
  cache.set(q.o.uuid, { key, tris: t });
  return (q.tris = t);
};

/** calls back for every triangle the segment a-b crosses: u along it, and the triangle's plane (unit normal, offset) */
const cross = (t: Float32Array, a: THREE.Vector3, b: THREE.Vector3, hit: (u: number, nx: number, ny: number, nz: number, w: number) => boolean | void) => {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y), z0 = Math.min(a.z, b.z), z1 = Math.max(a.z, b.z);
  for (let i = 0; i < t.length; i += 9) {
    const ax = t[i], bx = t[i + 3], cx = t[i + 6];
    if ((ax < x0 && bx < x0 && cx < x0) || (ax > x1 && bx > x1 && cx > x1)) continue;
    const ay = t[i + 1], by = t[i + 4], cy = t[i + 7];
    if ((ay < y0 && by < y0 && cy < y0) || (ay > y1 && by > y1 && cy > y1)) continue;
    const az = t[i + 2], bz = t[i + 5], cz = t[i + 8];
    if ((az < z0 && bz < z0 && cz < z0) || (az > z1 && bz > z1 && cz > z1)) continue;
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const sx = a.x - ax, sy = a.y - ay, sz = a.z - az;
    const U = (sx * px + sy * py + sz * pz) / det;
    if (U < 0 || U > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const V = (dx * qx + dy * qy + dz * qz) / det;
    if (V < 0 || U + V > 1) continue;
    const u = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (u < 0 || u > 1) continue;
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const L = Math.hypot(nx, ny, nz) || 1;
    if (hit(u, nx / L, ny / L, nz / L, (nx * ax + ny * ay + nz * az) / L)) return;
  }
};
const around = (pts: THREE.Vector3[]) => new THREE.Box3().setFromPoints(pts);
/** closed mesh with the point inside: an odd number of crossings in three directions */
const inside = (q: Mesh, p: THREE.Vector3) => {
  if (!q.box.containsPoint(p)) return false;
  const L = q.box.getSize(v()).length() + 1;
  return [v(0.31, 0.9, 0.22), v(-0.83, 0.17, 0.51), v(0.12, -0.33, -0.93)].every((d) => { let n = 0; cross(trisOf(q), p, p.clone().addScaledVector(d, L), () => { n++; }); return n % 2 === 1; });
};

const label = (o: THREE.Object3D) => {
  for (let q: THREE.Object3D | null = o; q; q = q.parent) { if (typeof q.userData.solid === "string" && q.userData.solid !== "prop") return q.userData.solid as string; if (q.name) return q.name; }
  const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
  const g = (o as THREE.Mesh).geometry;
  return `${(g?.type ?? "object").replace(/Buffer|Geometry/g, "").toLowerCase() || "mesh"}${m?.color ? " #" + m.color.getHexString() : ""}`;
};
/** for core/contact.ts */
export const solidTools = { trisOf, cross, label, isSolid };
export type SolidMesh = Mesh;
/** big things that stand still and were marked `solid: false`: the check is blind there, so it says so (a man sat 20 cm inside a beanbag and the check said 0) */
export type Skipped = { what: string; cm: [number, number, number]; at: V3 };
const skipped = new Map<string, { m: number[]; moved: boolean; s: Skipped | null }>();
const skip = (o: THREE.Object3D) => {
  const e = o.matrixWorld.elements, old = skipped.get(o.uuid);
  if (old) { if (!old.moved && e.some((x, i) => Math.abs(x - old.m[i]) > 1e-3)) old.moved = true; return; }
  const b = new THREE.Box3().setFromObject(o);
  if (b.isEmpty()) { skipped.set(o.uuid, { m: [...e], moved: false, s: null }); return; }
  const s = b.getSize(v()), d = [s.x, s.y, s.z].sort((p, q) => p - q), c = b.getCenter(v());
  let big: THREE.Mesh | null = null, vol = 0;
  o.traverse((q) => { if ((q as THREE.Mesh).isMesh && (q as THREE.Mesh).geometry) { const g = (q as THREE.Mesh).geometry; if (!g.boundingBox) g.computeBoundingBox(); const l = g.boundingBox!.getSize(v()).length(); if (l > vol && g.type !== "TubeGeometry") { vol = l; big = q as THREE.Mesh; } } });
  // cables, flat pictures on a wall and small bits are no furniture
  skipped.set(o.uuid, { m: [...e], moved: false, s: big && d[0] > 0.08 && d[1] > 0.25 ? { what: o.name || label(big), cm: [s.x, s.y, s.z].map((x) => Math.round(x * 100)) as [number, number, number], at: [c.x, c.y, c.z].map((x) => Math.round(x * 100) / 100) as V3 } : null });
};
export const solidSkipped = (): Skipped[] => [...skipped.values()].filter((q) => q.s && !q.moved).map((q) => q.s as Skipped);
const before = new Map<string, Float32Array>(); // local matrices of the last sample: a group whose matrix changes is a moving object

export const checkSolid = (scene: THREE.Object3D, cam: THREE.PerspectiveCamera): SolidHit[] => {
  scene.updateMatrixWorld(true);
  cam.updateMatrixWorld(true);
  const people: { o: THREE.Object3D; P: Person; name: string }[] = [];
  const ms: Mesh[] = [];
  const movers = new Set<THREE.Object3D>();
  const walk = (o: THREE.Object3D, person: THREE.Object3D | null, root: THREE.Object3D | null) => {
    if (!o.visible) return;
    if (o.userData.solid === false) { if (!person) skip(o); return; }
    if (o.userData.person) { person = o; people.push({ o, P: o.userData.person as Person, name: (o.userData.person as Person).name ?? `person ${people.length + 1}` }); }
    o.updateMatrix();
    const old = before.get(o.uuid);
    const e = o.matrix.elements;
    if (!person && old && e.some((x, i) => Math.abs(x - old[i]) > 1e-4) && !(root && movers.has(root))) { root = o; movers.add(o); }
    else if (!person && !root && o.userData.solid) root = o;
    before.set(o.uuid, Float32Array.from(e));
    if ((o as THREE.Mesh).isMesh && isSolid(o as THREE.Mesh)) {
      const mesh = o as THREE.Mesh;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
      const s = box.getSize(v());
      const size = Math.max(s.x, s.y, s.z);
      const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material;
      if (size > 0.05) ms.push({ o: mesh, box, tris: null, person, root, size, opaque: !mat.transparent });
    }
    for (const c of o.children) walk(c, person, root);
  };
  if (before.size > 60000) before.clear();
  walk(scene, null, null);

  const eye = v().setFromMatrixPosition(cam.matrixWorld);
  const seen = (p: THREE.Vector3, skip: (m: Mesh) => boolean): SolidHit["seen"] => {
    const q = p.clone().project(cam);
    if (q.z > 1 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) return "off";
    const end = eye.clone().lerp(p, 1 - Math.min(0.5, 0.06 / Math.max(0.1, eye.distanceTo(p))));
    const b = around([eye, end]);
    for (const m of ms) { if (!m.opaque || skip(m) || !m.box.intersectsBox(b)) continue; let blocked = false; cross(trisOf(m), eye, end, () => (blocked = true)); if (blocked) return "hidden"; }
    return "yes";
  };
  const hits: SolidHit[] = [];
  const add = (h: Omit<SolidHit, "at" | "seen">, at: THREE.Vector3, skip: (m: Mesh) => boolean) => {
    const old = hits.find((x) => x.who === h.who && x.part === h.part && x.what === h.what && x.kind === h.kind);
    if (old && old.cm >= h.cm) return;
    if (h.kind === "inside") skip = () => false; // swallowed whole: the thing around it hides it too
    const full: SolidHit = { ...h, cm: Math.round(h.cm * 10) / 10, at: [at.x, at.y, at.z].map((x) => Math.round(x * 1000) / 1000) as V3, seen: seen(at, skip) };
    if (old) Object.assign(old, full); else hits.push(full);
  };

  // ---- people against everything that is not them
  for (const { o, P, name } of people) {
    for (const c of chainsOf(P, o.matrixWorld)) {
      const b = around(c.pts);
      for (const m of ms) {
        if (m.person === o || !m.box.intersectsBox(b)) continue;
        for (let i = 0; i + 1 < c.pts.length; i++)
          cross(trisOf(m), c.pts[i], c.pts[i + 1], (u, nx, ny, nz, w) => {
            const d = (p: THREE.Vector3) => p.x * nx + p.y * ny + p.z * nz - w;
            const sgn = Math.sign(d(c.pts[i + 1])) || 1;
            const past = Math.max(...c.pts.slice(i + 1).map((p) => sgn * d(p)));
            const back = Math.max(...c.pts.slice(0, i + 1).map((p) => -sgn * d(p)));
            const deep = Math.min(past, back);
            const at = c.pts[i].clone().lerp(c.pts[i + 1], u);
            // a hand closed round something small is holding it
            if (deep < c.tol || (c.hand && m.size < 0.5 && at.distanceTo(c.pts[c.pts.length - 1]) < c.hand)) return;
            add({ kind: "person", who: name, part: c.part, what: m.person ? `${people.find((q) => q.o === m.person)?.name}` : label(m.o), cm: Math.min(deep, m.size) * 100 }, at, (q) => q === m || q.person === o);
          });
      }
      const mid = c.pts[c.pts.length === 3 ? 1 : 0];
      for (const m of ms) if (m.person !== o && !m.person && m.size > 0.3 && c.pts.every((p) => m.box.containsPoint(p)) && inside(m, mid) && inside(m, c.pts[c.pts.length - 1]))
        add({ kind: "inside", who: name, part: c.part, what: label(m.o), cm: 99 }, mid, (q) => q === m || q.person === o);
    }
    // ---- the head bent back so far that the neck comes out through the chin: lift the chest instead (MOVES.lieFront({ look: 1 }))
    const upC = v(0, 1, 0).applyQuaternion(P.sk.qChest as THREE.Quaternion), upH = v(0, 1, 0).applyQuaternion(new THREE.Quaternion().copy(P.sk.headQ as THREE.Quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((P.sk.head.nod * Math.PI) / 180, (P.sk.head.yaw * Math.PI) / 180, (-P.sk.head.tilt * Math.PI) / 180, "YXZ")))), fC = v(0, 0, 1).applyQuaternion(P.sk.qChest as THREE.Quaternion);
    const bent = (upC.angleTo(upH) * 180) / Math.PI;
    if (bent > NECK && upH.dot(fC) < 0) { const h = chainsOf(P, o.matrixWorld).find((c) => c.part === "head")!.pts[1]; add({ kind: "self", who: name, part: "head", what: "their own neck", cm: bent }, h, (q) => q.person === o); }
    // ---- their own arm through their own body or head
    const cs = chainsOf(P, o.matrixWorld);
    const k = v().setFromMatrixScale(o.matrixWorld).y;
    const spine = cs.find((c) => c.part === "body")!.pts;
    const head = cs.find((c) => c.part === "head")!.pts[1];
    for (const c of cs) if (c.hand)
      for (let i = 0; i <= 8; i++) {
        const p = c.pts[1].clone().lerp(c.pts[2], i / 8);
        const line = new THREE.Line3(spine[0], spine[2]).closestPointToPoint(p, true, v());
        const rb = 0.6 * TORSO_R * TORSO_DEPTH * P.l.b.torsoDepth * k, rh = 0.72 * HEAD_HW * P.l.b.headScale * k;
        const deep = Math.max(rb - line.distanceTo(p), rh - head.distanceTo(p));
        if (deep > 0.01) add({ kind: "self", who: name, part: c.part, what: rh - head.distanceTo(p) > 0.01 ? "their own head" : "their own body", cm: deep * 100 + 3 }, p, (q) => q.person === o);
      }
  }

  // ---- moving objects against everything, still props against each other
  const roots = [...new Set(ms.map((m) => m.root).filter((r): r is THREE.Object3D => !!r))];
  const TOL = 0.03;
  const edgesIn = (A: Mesh, B: Mesh, R: THREE.Box3) => {
    const t = trisOf(A);
    const c = A.box.getCenter(v());
    const s = A.box.getSize(v());
    const f = [s.x, s.y, s.z].map((x) => Math.max(0, 1 - (2 * TOL) / Math.max(x, 1e-6)));
    const near = trisOf(B);
    const keep: number[] = [];
    for (let i = 0; i < near.length; i += 9) {
      let ok = true;
      for (let k = 0; k < 3 && ok; k++) { const lo = R.min.getComponent(k), hi = R.max.getComponent(k), a = near[i + k], b = near[i + 3 + k], d = near[i + 6 + k]; ok = !((a < lo && b < lo && d < lo) || (a > hi && b > hi && d > hi)); }
      if (ok) for (let k = 0; k < 9; k++) keep.push(near[i + k]);
    }
    if (!keep.length) return null;
    const B2 = Float32Array.from(keep);
    const step = Math.max(1, Math.ceil(t.length / 9 / 2500));
    let at: THREE.Vector3 | null = null;
    const p = [v(), v(), v()];
    for (let i = 0; i < t.length && !at; i += 9 * step) {
      for (let j = 0; j < 3; j++) p[j].set(c.x + (t[i + 3 * j] - c.x) * f[0], c.y + (t[i + 3 * j + 1] - c.y) * f[1], c.z + (t[i + 3 * j + 2] - c.z) * f[2]);
      for (let j = 0; j < 3 && !at; j++) { const a = p[j], b = p[(j + 1) % 3]; if (R.intersectsBox(around([a, b]))) cross(B2, a, b, (u) => { at = a.clone().lerp(b, u); return true; }); }
    }
    return at as THREE.Vector3 | null;
  };
  for (const r of roots) {
    const mine = ms.filter((m) => m.root === r && !m.person && m.size > 0.12);
    const whole = new THREE.Box3();
    mine.forEach((m) => whole.union(m.box));
    if (whole.isEmpty() || whole.getSize(v()).length() < 0.35) continue;
    for (const B of ms) {
      if (B.root === r || B.person || B.size < 0.12 || !B.box.intersectsBox(whole)) continue;
      if (!movers.has(r) && !(B.root && !movers.has(B.root) && r.id < B.root.id)) continue; // still against still: props only, once
      for (const A of mine) {
        const R = A.box.clone().intersect(B.box);
        if (R.isEmpty()) continue;
        const s = R.getSize(v());
        const deep = Math.min(s.x, s.y, s.z);
        if (deep < TOL) continue;
        const at = edgesIn(A, B, R) ?? edgesIn(B, A, R);
        if (at) add({ kind: "object", who: label(r === A.o ? A.o : typeof r.userData.solid === "string" && r.userData.solid !== "prop" ? r : A.o), part: movers.has(r) ? "moving" : "prop", what: label(B.o), cm: deep * 100 }, at, (q) => q === A || q === B);
      }
    }
  }
  return hits;
};
