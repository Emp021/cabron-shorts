// What should touch and does not: solid.ts finds things that go through each other, this finds the opposite.
//   air     a person with nothing under the feet, the seat, the back or the hands
//   loose   a thing that touches neither the set nor a person (a spoon that hangs beside the hand)
//   reach   a hand that cannot get to where it was sent, so whatever waits there is not in the hand
// One look per call; plan/touch_check.mjs asks every few frames and only reports what stays. A thing that is meant to fly: userData={{ flies: true }}.
import * as THREE from "three";
import { ANKLE_Y } from "../char/family";
import { solidTools } from "./solid";
import type { Person, SolidMesh } from "./solid";
import type { V3 } from "../types";

export type Loose = { kind: "air" | "loose" | "reach"; who: string; what: string; cm: number; at: V3; px: number; xy?: [number, number] };
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TOUCH = 0.016;
const tri = new THREE.Triangle(), near = v(), box1 = new THREE.Box3();

/** the way from a point to a mesh (stops looking below `enough`) */
const away = (p: THREE.Vector3, m: SolidMesh, max: number, enough: number) => {
  if (m.box.distanceToPoint(p) > max) return Infinity;
  const t = solidTools.trisOf(m); let best = max;
  for (let i = 0; i < t.length; i += 9) {
    if (Math.min(t[i], t[i + 3], t[i + 6]) > p.x + best || Math.max(t[i], t[i + 3], t[i + 6]) < p.x - best || Math.min(t[i + 1], t[i + 4], t[i + 7]) > p.y + best || Math.max(t[i + 1], t[i + 4], t[i + 7]) < p.y - best || Math.min(t[i + 2], t[i + 5], t[i + 8]) > p.z + best || Math.max(t[i + 2], t[i + 5], t[i + 8]) < p.z - best) continue;
    tri.a.set(t[i], t[i + 1], t[i + 2]); tri.b.set(t[i + 3], t[i + 4], t[i + 5]); tri.c.set(t[i + 6], t[i + 7], t[i + 8]);
    tri.closestPointToPoint(p, near); const d = near.distanceTo(p); if (d < best) { best = d; if (d <= enough) return d; }
  }
  return best < max ? best : Infinity;
};
const pts = (m: SolidMesh, n: number) => { const t = solidTools.trisOf(m), k = t.length / 9, s = Math.max(1, Math.floor(k / n)), out: THREE.Vector3[] = []; for (let i = 0; i < k; i += s) { const j = i * 9; out.push(v(t[j], t[j + 1], t[j + 2]), v((t[j] + t[j + 3] + t[j + 6]) / 3, (t[j + 1] + t[j + 4] + t[j + 7]) / 3, (t[j + 2] + t[j + 5] + t[j + 8]) / 3), v((t[j] + t[j + 3]) / 2, (t[j + 1] + t[j + 4]) / 2, (t[j + 2] + t[j + 5]) / 2)); } return out; };
const touches = (a: SolidMesh, b: SolidMesh, T = TOUCH) => {
  if (!box1.copy(a.box).expandByScalar(T).intersectsBox(b.box)) return false;
  const [s, l] = a.size < b.size ? [a, b] : [b, a];
  for (const [p, q] of [[s, l], [l, s]]) { const B = q.box.clone().expandByScalar(T); for (const x of pts(p, 90)) if (B.containsPoint(x) && away(x, q, T * 1.01, T) <= T) return true; }
  // one runs right through the other without a sample point near its skin
  const t = solidTools.trisOf(s), step = Math.max(1, Math.floor(t.length / 9 / 60)) * 9, L = solidTools.trisOf(l), A = v(), C = v();
  for (let i = 0; i < t.length; i += step) for (let k = 0; k < 3; k++) { A.fromArray(t, i + k * 3); C.fromArray(t, i + ((k + 1) % 3) * 3); let hit = false; solidTools.cross(L, A, C, () => (hit = true)); if (hit) return true; }
  return false;
};

export const contact = (scene: THREE.Object3D, cam: THREE.PerspectiveCamera, h = 1920): Loose[] => {
  scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
  const ms: (SolidMesh & { flies: boolean })[] = [], people: { o: THREE.Object3D; P: Person; name: string }[] = [], eye = v().setFromMatrixPosition(cam.matrixWorld), focal = h / 2 / Math.tan((cam.fov * Math.PI) / 360);
  const walk = (o: THREE.Object3D, person: THREE.Object3D | null, flies: boolean) => {
    if (!o.visible) return; flies ||= !!o.userData.flies;
    if (o.userData.person) { person = o; people.push({ o, P: o.userData.person as Person, name: (o.userData.person as Person).name ?? `person ${people.length + 1}` }); }
    const m = o as THREE.Mesh;
    const soft = !!m.userData.soft || !!m.userData.inkSoft; if (soft && m.isMesh) delete m.userData.soft; const counts = m.isMesh && solidTools.isSolid(m); if (soft && m.isMesh) m.userData.soft = true;
    if (counts) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const box = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld), s = box.getSize(v()), mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material; ms.push({ o: m, box, tris: null, person, root: null, size: Math.max(s.x, s.y, s.z), opaque: !mat.transparent, flies }); }
    for (const c of o.children) walk(c, person, flies);
  };
  walk(scene, null, false);
  const out: Loose[] = [], q = v(), on = (p: THREE.Vector3) => { q.copy(p).project(cam); return q.z < 1 && Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.98; }, px = (p: THREE.Vector3, size: number) => Math.round((size * focal) / Math.max(0.1, p.distanceTo(eye))), V = (p: THREE.Vector3) => [p.x, p.y, p.z].map((x) => Math.round(x * 1000) / 1000) as V3;
  const open = (p: THREE.Vector3, mine: (m: SolidMesh) => boolean) => { const e = eye.clone().lerp(p, 1 - Math.min(0.5, 0.04 / Math.max(0.1, eye.distanceTo(p)))), b = new THREE.Box3().setFromPoints([eye, e]); for (const m of ms) { if (!m.opaque || mine(m) || !m.box.intersectsBox(b)) continue; let hit = false; solidTools.cross(solidTools.trisOf(m), eye, e, () => (hit = true)); if (hit) return false; } return true; };
  const set = ms.filter((m) => !m.person);
  /** how far apart two things may be and still count as touching: 1.6 cm, but close to the lens only what 12 pixels hide (a handle 1 cm beside its mug is plain
   *  to see in a close-up) */
  const slack = (m: SolidMesh) => Math.min(TOUCH, Math.max(0.005, (12 * Math.max(0.1, m.box.distanceToPoint(eye))) / focal));

  // ---- people: is anything under them?
  const drop = (p: THREE.Vector3, far: number) => { const e = p.clone().add(v(0, -far, 0)), b = new THREE.Box3().setFromPoints([p, e]); let best = Infinity; for (const m of set) if (m.box.intersectsBox(b)) solidTools.cross(solidTools.trisOf(m), p, e, (u) => { best = Math.min(best, u * far); }); return best; };
  for (const { o, P, name } of people) {
    const M = o.matrixWorld.clone().multiply(new THREE.Matrix4().makeRotationX(P.lean)), H = v().setFromMatrixScale(o.matrixWorld).y, w = (p: THREE.Vector3) => p.clone().applyMatrix4(M), hips = w(P.sk.hips);
    const feet = P.sk.feet.map((f) => { const a = w(f.ankle); return { a, gap: drop(a.clone().add(v(0, 0.3 * H * 0.2, 0)), 3) - 0.3 * H * 0.2 - ANKLE_Y * H }; });
    const seat = Math.min(drop(hips, 3) - 0.1 * H, ...set.filter((m) => m.box.distanceToPoint(hips) < 0.14 * H).map((m) => away(hips, m, 0.14 * H, 0.02) - 0.13 * H)), back = Math.min(...[4, 10, 16].map((i) => drop(w(P.sk.spine[i].p), 3) - 0.13 * H));
    const hands = P.sk.hands.map((x) => { const p = w(x.p); return Math.min(Infinity, ...set.filter((m) => m.size > 0.3).map((m) => away(p, m, 0.12, 0.06))); });
    const gap = Math.min(feet[0].gap, feet[1].gap, seat, back);
    if (gap > 0.035 && !hands.some((x) => x < 0.09) && (on(feet[0].a) || on(feet[1].a) || on(hips)) && !set.some((m) => m.flies && m.box.containsPoint(hips))) out.push({ kind: "air", who: name, what: gap === Infinity ? "nothing below at all" : "", cm: gap === Infinity ? 99 : Math.round(gap * 1000) / 10, at: V(on(feet[0].a) ? feet[0].a : hips), px: px(hips, gap === Infinity ? 0.3 : gap) });
    P.sk.hands.forEach((x, i) => {
      const miss = (x.miss ?? 0) * H; if (miss < 0.045 || !x.to) return;
      const p = w(x.p), T = w(x.to); if (!on(p) && !on(T)) return;
      // what waits at the place the hand was sent to? If it is something small and the hand does not touch it, it is not in the hand
      const there = set.filter((m) => m.size < 0.9 && m.box.distanceToPoint(T) < 0.1).map((m) => ({ m, d: away(T, m, 0.1, 0.01) })).filter((y) => y.d < 0.1).sort((a, b) => a.d - b.d); if (!there.length) return;
      const m = there[0].m, gap = away(p, m, 1.5, 0.05); if (gap < 0.075 || !(open(p, (y) => y.person === o) || open(T, (y) => y === m))) return;
      out.push({ kind: "reach", who: `${name}, ${i ? "right" : "left"} hand`, what: solidTools.label(m.o), cm: Math.round(Math.min(gap, 1.5) * 1000) / 10, at: V(p), px: px(p, Math.min(gap, 1.5)) });
    });
  }

  // ---- things: does every one hang on something?
  const id = set.map((_, i) => i), find = (i: number): number => (id[i] === i ? i : (id[i] = find(id[i]))), held = new Set<number>(), body = ms.filter((m) => m.person);
  const order = set.map((m, i) => ({ m, i, x: m.box.min.x })).sort((a, b) => a.x - b.x), big = (m: SolidMesh) => m.size > 2.4 || m.box.min.y < 0.012;
  for (let a = 0; a < order.length; a++) for (let b = a + 1; b < order.length && order[b].x <= order[a].m.box.max.x + TOUCH; b++) { const A = order[a], B = order[b]; if (find(A.i) === find(B.i) || (big(A.m) && big(B.m))) continue; if (touches(A.m, B.m, slack(A.m.size < B.m.size ? A.m : B.m))) id[find(A.i)] = find(B.i); }
  const parts = new Map<number, (SolidMesh & { flies: boolean })[]>(); set.forEach((m, i) => { const r = find(i); parts.set(r, [...(parts.get(r) ?? []), m]); if (big(m) || m.flies) held.add(r); });
  for (const [r, P] of parts) {
    if (held.has(r)) continue; const b = P.reduce((x, m) => x.union(m.box), new THREE.Box3()), s = b.getSize(v()), size = Math.max(s.x, s.y, s.z), c = b.getCenter(v()), wide = px(c, size), tight = Math.min(...P.map(slack));
    if (size < 0.035 || wide < 26 || !on(c)) continue; let d = Infinity, who = "";
    for (const m of body) { if (m.box.distanceToPoint(b.clampPoint(m.box.getCenter(v()), v())) > 0.35 && !b.clone().expandByScalar(0.3).intersectsBox(m.box)) continue; for (const p of P) { if (touches(p, m)) { d = 0; break; } for (const x of pts(p, 25)) { const k = away(x, m, Math.min(d, 0.3), 0.01); if (k < d) { d = k; who = people.find((y) => y.o === m.person)?.name ?? ""; } } } if (d === 0) break; }
    if (d < 1.25 * tight) continue; let g = Infinity; for (const m of set) { if (P.includes(m)) continue; for (const p of P) { if (!p.box.clone().expandByScalar(0.3).intersectsBox(m.box)) continue; for (const x of pts(p, 25)) g = Math.min(g, away(x, m, Math.min(g, 0.3), 0.01)); } }
    if (Math.min(d, g) < 1.37 * tight || !open(c, (m) => P.some((y) => y === m))) continue;
    // in or beside somebody's hands: it must really touch. Anywhere else only a gap the camera can see counts
    const hand = Math.min(...people.flatMap((y) => { const M = y.o.matrixWorld.clone().multiply(new THREE.Matrix4().makeRotationX(y.P.lean)); return y.P.sk.hands.map((x) => { const p = x.p.clone().applyMatrix4(M); return Math.min(...P.map((m) => away(p, m, 0.3, 0.02))); }); }), Infinity);
    if (hand > 0.3 && g < 0.3) {
      const flat = (l: SolidMesh[], n: number) => l.flatMap((m) => pts(m, n)).map((x) => x.project(cam)).filter((x) => x.z < 1).map((x) => [((x.x + 1) / 2) * h * cam.aspect, ((1 - x.y) / 2) * h]), mine = flat(P, 40), grown = b.clone().expandByScalar(0.3), by = flat([...set.filter((m) => !P.includes(m) && m.box.intersectsBox(grown)), ...body.filter((m) => m.box.intersectsBox(grown))], 60);
      const x0 = Math.min(...mine.map((x) => x[0])), x1 = Math.max(...mine.map((x) => x[0])), y0 = Math.min(...mine.map((x) => x[1])), y1 = Math.max(...mine.map((x) => x[1]));
      if (by.some((x) => x[0] > x0 - 6 && x[0] < x1 + 6 && x[1] > y0 - 6 && x[1] < y1 + 6)) continue;
    }
    out.push({ kind: "loose", who: solidTools.label(P.sort((x, y) => y.size - x.size)[0].o), what: d < g ? `beside ${who}` : g < 0.3 ? "beside the set" : "alone in the air", cm: Math.round(Math.min(d, g, 0.99) * 1000) / 10, at: V(c), px: wide });
  }
  for (const x of out) { q.set(...x.at).project(cam); x.xy = [Math.round(((q.x + 1) / 2) * h * cam.aspect), Math.round(((1 - q.y) / 2) * h)]; }
  return out;
};
