// A person against themselves, and soft things against a person: what solid.ts leaves out, because it follows bones and skips cloth.
//   self   an arm, a hand, a leg or a held thing through their own head, hair, body or other limb; the chin or the hair in the chest
//   soft   a tie, a strand of hair, a scarf (<Soft>, solid: false) that goes into a person and comes out again. One end may be rooted in them
//   hair   hair, a bun or a hat through a wall, a door, a lamp, another person
//   gap    a joint that came apart: hand and sleeve, shoe and leg (the neck: solid.ts)
// Measured on the real shapes: a head is star-shaped round its middle and a body round its spine, so the depth of a point is the way to the skin.
import * as THREE from "three";
import { headCenter } from "../char/body";
import { ARM_R, HEAD_HW, LEG_R } from "../char/family";
import type { Person, SolidHit, SolidMesh } from "./solid";

type P3 = THREE.Vector3;
type Tools = {
  trisOf: (m: SolidMesh) => Float32Array;
  cross: (t: Float32Array, a: P3, b: P3, hit: (u: number) => boolean | void) => void;
  label: (o: THREE.Object3D) => string;
  isSolid: (o: THREE.Mesh) => boolean;
};
type Add = (h: Omit<SolidHit, "at" | "seen">, at: P3, skip: (m: SolidMesh) => boolean) => void;
type Man = { o: THREE.Object3D; P: Person; name: string };
/** metres at a height of 1.7. The question is not "does it touch" but "does it disappear": a sleeve lies 3 to 5 cm deep in a soft body and looks right, so
 *  arms and legs are measured at their middle line, a hand by the share of it that is gone. Set on finished Shorts, every report looked at in a close-up (31 Dec 2026) */
export const OWN = { hand: 0.65, armHead: 0.004, armHair: 0.03, armBody: 0.04, limb: 0.02, crossed: 0.042, legBody: 0.03, held: 0.025, chin: 0.14, hairBody: 0.07, soft: 0.002, world: 0.05, gap: 0.012 };
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const sample = (T: Tools, ms: SolidMesh[], n: number) => {
  const out: P3[] = [], all = ms.reduce((s, m) => s + T.trisOf(m).length / 9, 0);
  if (!all) return out;
  for (const m of ms) { const t = T.trisOf(m), k = t.length / 9, s = Math.max(1, Math.floor(all / n)); for (let i = Math.min(k - 1, s >> 1); i < k; i += s) out.push(v(t[9 * i], t[9 * i + 1], t[9 * i + 2])); }
  return out;
};
const tag = (o: THREE.Object3D, stop: THREE.Object3D) => { for (let q: THREE.Object3D | null = o; q && q !== stop; q = q.parent) if (typeof q.userData.part === "string") return q.userData.part as string; return ""; };

const bodyOf = (T: Tools, { o, P, name }: Man, ms: SolidMesh[]) => {
  const M = o.matrixWorld.clone().multiply(new THREE.Matrix4().makeRotationX(P.lean)), w = (p: P3) => p.clone().applyMatrix4(M), H = v().setFromMatrixScale(o.matrixWorld).y, by = new Map<string, SolidMesh[]>();
  for (const m of ms) if (m.person === o) { const k = tag(m.o, o); if (k) by.set(k, [...(by.get(k) ?? []), m]); }
  const get = (...k: string[]) => k.flatMap((x) => by.get(x) ?? []), c = w(headCenter(P.sk, P.l)), R = HEAD_HW * P.l.b.headScale * H, axis = P.sk.spine.map((s) => w(s.p));
  /** the way from a middle through p to the last skin in that direction, minus the way to p: how deep p is inside */
  const star = (mid: P3, list: SolidMesh[], far: number) => (p: P3) => {
    const d = p.clone().sub(mid), L = d.length(); if (L > far || !list.length) return -1; if (L < 1e-4) return far;
    const e = mid.clone().addScaledVector(d, far / L); let out = 0; for (const m of list) T.cross(T.trisOf(m), mid, e, (u) => { out = Math.max(out, u * far); }); return out ? out - L : -1;
  };
  const head = star(c, get("head"), 1.6 * R), hair = star(c, get("hair", "hat"), 2.4 * R), torso = get("torso");
  const body = (p: P3) => { let best = Infinity, q = axis[0]; const l = new THREE.Line3(), x = v(); for (let i = 1; i + 2 < axis.length; i++) { l.set(axis[i], axis[i + 1]).closestPointToPoint(p, true, x); const d = x.distanceToSquared(p); if (d < best) { best = d; q = x.clone(); } } return star(q, torso, 0.28 * H)(p); };
  const limb = (m: { a: P3; b: P3; c: P3 }, r: [number, number], from = 0) => { const A = w(m.a), B = w(m.b), C = w(m.c), k = P.l.b.limb * H, l1 = new THREE.Line3(from ? A.clone().lerp(B, from) : A, B), l2 = new THREE.Line3(B, C), x = v(); return (p: P3) => Math.max((r[0] + r[1]) / 2 * k - l1.closestPointToPoint(p, true, x).distanceTo(p), r[1] * k - l2.closestPointToPoint(p, true, x).distanceTo(p)); };
  return { o, P, name, H, k: H / 1.7, w, get, c, R, head, hair, body, axis, arm: (i: number) => limb(P.sk.arms[i], ARM_R, 0.5), leg: (i: number) => limb(P.sk.legs[i], LEG_R, 0.35), // the middle line of a forearm (with the end of the upper arm) and of a shin
    fore: (i: number) => { const m = P.sk.arms[i], e = w(m.b), a = w(m.a), c2 = w(m.c); return [0.92].map((u) => a.clone().lerp(e, u)).concat([0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 1].map((u) => e.clone().lerp(c2, u))); },
    shin: (i: number) => { const m = P.sk.legs[i], e = w(m.b), c2 = w(m.c); return [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => e.clone().lerp(c2, u)); } };
};

export const ownBody = (scene: THREE.Object3D, people: Man[], ms: SolidMesh[], T: Tools, add: Add) => {
  if (!people.length) return;
  const all = people.map((q) => bodyOf(T, q, ms)), side = ["left", "right"], LR = ["L", "R"];
  const worst = (pts: P3[], f: (p: P3) => number) => { let d = 0, at: P3 | null = null; for (const p of pts) { const x = f(p); if (x > d) { d = x; at = p; } } return { d, at }; };
  for (const b of all) {
    const mine = (q: SolidMesh) => q.person === b.o, say = (part: string, what: string, r: { d: number; at: P3 | null }, tol: number) => { if (r.at && r.d > tol * b.k) add({ kind: "self", who: b.name, part, what, cm: r.d * 100 }, r.at, mine); };
    /** a hand on a cheek or a hip sinks in a little and looks right: only one that is mostly gone counts */
    const gone = (pts: P3[], f: (p: P3) => number) => { const r = worst(pts, f); return pts.filter((p) => f(p) > 0.004 * b.k).length > OWN.hand * pts.length ? r : { d: 0, at: null }; };
    for (const i of [0, 1]) {
      const hand = sample(T, b.get("hand " + LR[i]), 60), arm = b.fore(i), A = side[i] + " arm", Hn = side[i] + " hand";
      say(Hn, "their own head", gone(hand, b.head), 0); say(A, "their own head", worst(arm, b.head), OWN.armHead); say(A, "their own hair or hat", worst(arm, b.hair), OWN.armHair);
      say(Hn, "their own body", gone(hand, b.body), 0); say(A, "their own body", worst(arm, b.body), OWN.armBody);
      for (const j of [0, 1]) say(A, `their own ${side[j]} leg`, worst(arm, b.leg(j)), OWN.limb);
      if (i === 0) say(A, "their own right arm", worst(arm, b.arm(1)), OWN.crossed);
      const held = sample(T, b.get("held " + LR[i]), 160), hs = side[i] + "-hand thing";
      if (held.length) { say(hs, "their own head", worst(held, b.head), OWN.held); say(hs, "their own body", worst(held, b.body), OWN.held); for (const j of [0, 1]) say(hs, `their own ${side[j]} leg`, worst(held, b.leg(j)), OWN.held); }
      const leg = b.shin(i), G = side[i] + " leg"; say(G, "their own body", worst(leg, b.body), OWN.legBody); say(G, "their own head", worst(leg, b.head), OWN.armHead); if (i === 0) say(G, "their own right leg", worst(leg, b.leg(1)), OWN.limb);
    }
    say("head", "their own body", worst(sample(T, b.get("head"), 160), b.body), OWN.chin * b.P.l.b.headScale); say("hair or hat", "their own body", worst(sample(T, b.get("hair", "hat"), 160), b.body), OWN.hairBody * b.P.l.b.headScale);
    // ---- joints that came apart
    const { sk } = b.P, gap = (what: string, cm: number, at: P3) => { if (cm > OWN.gap * b.k) add({ kind: "gap", who: b.name, part: "joint", what, cm: cm * 100 }, at, mine); };
    for (const i of [0, 1]) { gap(`${side[i]} hand and sleeve`, sk.arms[i].c.distanceTo(sk.hands[i].wrist) * b.H, b.w(sk.arms[i].c)); gap(`${side[i]} shoe and leg`, sk.legs[i].c.distanceTo(sk.feet[i].ankle) * b.H, b.w(sk.legs[i].c)); }
    // ---- hair and hats through what is not them
    const crown = sample(T, b.get("hair", "hat"), 50), q = new THREE.Quaternion().copy(b.P.sk.headQ as THREE.Quaternion);
    if (crown.length) {
      const box = new THREE.Box3().setFromPoints([...crown, b.c]), hq = new THREE.Quaternion(), headM = b.get("head")[0]?.o; headM?.getWorldQuaternion(hq); void q;
      const worn = (m: SolidMesh) => { const c = m.box.getCenter(v()); if (c.distanceTo(b.c) > 2.4 * b.R) return false; const x = new THREE.Quaternion(); for (let y: THREE.Object3D | null = m.o; y; y = y.parent) if (y.getWorldQuaternion(x).angleTo(hq) < 0.01) return true; return m.box.getSize(v()).length() < 2 * b.R; };
      for (const m of ms) {
        if (m.person === b.o || m.size < 0.12 || !m.box.intersectsBox(box) || (!m.person && worn(m)) || (m.person && !["head", "hair", "hat", "torso"].includes(tag(m.o, m.person)))) continue;
        let d = 0, at: P3 | null = null; for (const p of crown) { const L = p.distanceTo(b.c); T.cross(T.trisOf(m), b.c, p, (u) => { const x = (1 - u) * L; if (x > d) { d = x; at = b.c.clone().lerp(p, u); } }); }
        if (at && d > OWN.world * b.k) add({ kind: "hair", who: b.name, part: "head (hair or hat)", what: m.person ? all.find((x) => x.o === m.person)?.name ?? "somebody" : T.label(m.o), cm: d * 100 }, at, (x) => x === m || (x.person === b.o && ["hair", "hat"].includes(tag(x.o, b.o))));
      }
    }
  }
  // ---- soft things: a strand may grow out of a head, but it must not dive back in
  const soft: SolidMesh[] = [], near = all.map((b) => new THREE.Box3().setFromPoints([...b.axis, b.c]).expandByScalar(0.16 * b.H));
  const walk = (o: THREE.Object3D, s: boolean) => {
    if (!o.visible || o.userData.person) return; s ||= o.userData.solid === false || !!o.userData.soft || !!o.userData.inkSoft; const m = o as THREE.Mesh;
    if (s && m.isMesh && m.geometry) {
      const keep = m.userData.soft; if (keep) delete m.userData.soft; const good = T.isSolid(m) && !(Array.isArray(m.material) ? m.material[0] : m.material).transparent; if (keep) m.userData.soft = keep;
      if (good && m.geometry.type !== "SphereGeometry") { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const box = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld), z = box.getSize(v()), size = Math.max(z.x, z.y, z.z); if (size > 0.05 && size < 1.6 && near.some((n) => n.intersectsBox(box))) soft.push({ o: m, box, tris: null, person: null, root: null, size, opaque: true }); }
    }
    for (const c of o.children) walk(c, s);
  };
  walk(scene, false);
  for (const m of soft) {
    const pts = sample(T, [m], 260); if (pts.length < 6) continue;
    // Only long thin things: a tube or a ribbon is built from end to end, so its own order is the way along it, also when it curls. 14 slices; a slice is gone when
    // every point of it lies under the skin. Hats, coats and cushions round a person are no strands: they sit where they sit
    const N = 14, bin: P3[][] = Array.from({ length: N }, (_, j) => pts.slice(Math.floor((j * pts.length) / N), Math.floor(((j + 1) * pts.length) / N))), ext = (q: P3[]) => (q.length ? new THREE.Box3().setFromPoints(q).getSize(v()).length() : 0);
    const mids = bin.filter((q) => q.length).map((q) => q.reduce((s, p) => s.add(p), v()).divideScalar(q.length)), way = mids.reduce((s, p, j) => s + (j ? p.distanceTo(mids[j - 1]) : 0), 0);
    if (way < 0.08 || m.o.geometry.type === "ConeGeometry" || Math.max(...bin.map(ext)) > 0.3 * way) continue;
    all.forEach((b, i) => {
      if (!near[i].intersectsBox(m.box)) return;
      for (const [what, f] of [["head", b.head], ["body", b.body]] as const) {
        const deep = bin.map((q) => (q.length ? Math.min(...q.map(f)) : NaN)), full = deep.map((x, j) => ({ x, j })).filter((y) => !Number.isNaN(y.x)), sunk = full.map((y) => y.x > OWN.soft * b.k); if (!sunk.some(Boolean) || sunk.every(Boolean)) continue;
        const runs: [number, number][] = []; sunk.forEach((s, j) => { if (s) { const r = runs[runs.length - 1]; if (r && r[1] === j - 1) r[1] = j; else runs.push([j, j]); } });
        const end = (r: [number, number]) => r[0] === 0 || r[1] === sunk.length - 1, bad = runs.filter((r) => !end(r)); if (runs.filter(end).length > 1) bad.push(runs[runs.length - 1]);
        for (const r of bad) { const t = full.slice(r[0], r[1] + 1).sort((p, y) => y.x - p.x)[0]; add({ kind: "soft", who: T.label(m.o), part: "soft", what: `${b.name}'s ${what}`, cm: t.x * 100 }, bin[t.j].reduce((s, p) => s.add(p), v()).divideScalar(bin[t.j].length), (y) => y.person === b.o && tag(y.o, b.o) === (what === "head" ? "head" : "torso")); }
      }
    });
  }
};
