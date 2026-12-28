// Body geometry for the rig: limbs with a real elbow / knee (a rounded corner in the bend plane, so a sleeve never
// twists or bows), a torso and its ink hull bent along the spine, fingered hands in eight shapes, sneaker laces.
import * as THREE from "three";
import { ARM_R, HAND_SHAPE, LEG_R, SHOE, TORSO_H } from "./family";
import { hullGeo, mergeGeos, setHull, smoothSeams } from "./geometry";
import type { HandShape, Limb, Skeleton } from "./body";

const V = THREE.Vector3;
type P3 = THREE.Vector3;
const smooth = (u: number) => u * u * (3 - 2 * u);
/** smooth interpolation through [x, y] keys */
const keyed = (k: [number, number][], x: number) => {
  if (x <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (x <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * smooth((x - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
  return k[k.length - 1][1];
};

/** A tube through pts with per-point radii. `axis` = the bend plane's normal: rings are framed by it, so there is no
 *  twist. Round caps at both ends. uv.x = around (0 = the outside of the bend), uv.y = 1 at the start → 0 at the end. */
export const sweep = (pts: P3[], radii: number[], axis: P3, radial = 16, capA = 4, capB = 3) => {
  const n = pts.length;
  const rings: { c: P3; r: number; t: P3; u: number }[] = [];
  const tan = pts.map((_, i) => pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
  for (let k = 0; k < capA; k++) {
    const a = (k / capA) * (Math.PI / 2);
    rings.push({ c: pts[0].clone().addScaledVector(tan[0], -radii[0] * Math.cos(a)), r: Math.max(1e-5, radii[0] * Math.sin(a)), t: tan[0], u: 0 });
  }
  let len = 0;
  const cum = pts.map((p, i) => (i ? (len += p.distanceTo(pts[i - 1])) : 0));
  pts.forEach((p, i) => rings.push({ c: p, r: radii[i], t: tan[i], u: cum[i] / Math.max(1e-9, len) }));
  for (let k = 1; k <= capB; k++) {
    const a = (k / capB) * (Math.PI / 2);
    rings.push({ c: pts[n - 1].clone().addScaledVector(tan[n - 1], radii[n - 1] * Math.sin(a)), r: Math.max(1e-5, radii[n - 1] * Math.cos(a)), t: tan[n - 1], u: 1 });
  }
  const pos = new Float32Array(rings.length * (radial + 1) * 3);
  const uv = new Float32Array(rings.length * (radial + 1) * 2);
  let o = 0;
  let q = 0;
  for (const g of rings) {
    const N = new V().crossVectors(axis, g.t).normalize();
    const B = new V().crossVectors(g.t, N);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a) * g.r;
      const sa = Math.sin(a) * g.r;
      pos[o++] = g.c.x + ca * N.x + sa * B.x;
      pos[o++] = g.c.y + ca * N.y + sa * B.y;
      pos[o++] = g.c.z + ca * N.z + sa * B.z;
      uv[q++] = j / radial;
      uv[q++] = 1 - g.u;
    }
  }
  const idx: number[] = [];
  const w = radial + 1;
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * w + j;
      const b = a + w;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // weld the seam column and the cap poles
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const t = new V();
  const t2 = new V();
  for (let i = 0; i < rings.length; i++) {
    const a = i * w;
    t.fromBufferAttribute(nor, a).add(t2.fromBufferAttribute(nor, a + radial)).normalize();
    nor.setXYZ(a, t.x, t.y, t.z);
    nor.setXYZ(a + radial, t.x, t.y, t.z);
  }
  for (const [ring, sg] of [[0, -1], [rings.length - 1, 1]] as const) {
    const r = rings[ring];
    if (r.r > 1e-4) continue;
    for (let j = 0; j <= radial; j++) nor.setXYZ(ring * w + j, r.t.x * sg, r.t.y * sg, r.t.z * sg);
  }
  g.userData.ringVerts = w;
  g.userData.radial = radial;
  return g;
};

const ARM_KEYS: [number, number][] = [[0, 1.16], [0.3, 1.1], [0.8, 0.98], [1, 1.0], [1.2, 1.0], [1.55, 0.93], [2, 0.76]];
const LEG_KEYS: [number, number][] = [[0, 1.3], [0.45, 1.2], [0.9, 1.02], [1, 1.04], [1.12, 1.0], [1.4, 1.04], [1.8, 0.9], [2, 0.86]];

/** an arm or a leg along a solved limb: straight bones, a rounded joint, muscle-like radii, one shell from the shoulder
 *  cap to the wrist. Its ink hull starts below the joint inside the torso, so no ink scraps poke through the cloth. */
export const limbGeo = (m: Limb, kind: "arm" | "leg", k: number) => {
  const R = (kind === "arm" ? ARM_R[0] : LEG_R[0]) * k;
  const keys = kind === "arm" ? ARM_KEYS : LEG_KEYS;
  const d1 = m.b.clone().sub(m.a);
  const d2 = m.c.clone().sub(m.b);
  const l1 = Math.max(1e-4, d1.length());
  const l2 = Math.max(1e-4, d2.length());
  d1.divideScalar(l1);
  d2.divideScalar(l2);
  const th = Math.acos(Math.min(1, Math.max(-1, d1.dot(d2))));
  const cut = Math.min(0.42 * Math.min(l1, l2), R * (0.5 + 1.15 * Math.tan(Math.min(2.3, th) / 2)));
  const pts: P3[] = [];
  const s: number[] = [];
  const A = m.b.clone().addScaledVector(d1, -cut);
  const C = m.b.clone().addScaledVector(d2, cut);
  const N1 = 12;
  const NC = 10;
  for (let i = 0; i < N1; i++) {
    pts.push(m.a.clone().lerp(A, i / N1));
    s.push(((i / N1) * (l1 - cut)) / l1);
  }
  for (let i = 0; i <= NC; i++) {
    const u = i / NC;
    // the joint keeps its bony corner: a cubic with its handles pulled toward the elbow
    const h1 = A.clone().lerp(m.b, 0.78);
    const h2 = C.clone().lerp(m.b, 0.78);
    const w = 1 - u;
    pts.push(new V().addScaledVector(A, w * w * w).addScaledVector(h1, 3 * w * w * u).addScaledVector(h2, 3 * w * u * u).addScaledVector(C, u * u * u));
    s.push(1 - cut / l1 + (cut / l1) * Math.min(1, 2 * u) + (cut / l2) * Math.max(0, 2 * u - 1));
  }
  for (let i = 1; i <= N1; i++) {
    pts.push(C.clone().lerp(m.c, i / N1));
    s.push(1 + (cut + (l2 - cut) * (i / N1)) / l2);
  }
  // cloth bunches a little on a bent joint
  const bunch = Math.min(1, th / 1.7);
  const radii = s.map((x) => R * keyed(keys, x) * (1 + 0.07 * bunch * Math.exp(-Math.pow((x - 1) / 0.16, 2)) + 0.022 * bunch * Math.sin((x - 1) * 38) * Math.exp(-Math.pow((x - 1) / 0.3, 2))));
  const g = sweep(pts, radii, m.axis, 18, 5, 3);
  const h = new THREE.BufferGeometry();
  h.setAttribute("position", g.attributes.position);
  h.setAttribute("normal", g.attributes.normal);
  const skip = (5 + Math.round(N1 * (kind === "arm" ? 0.16 : 0.1))) * 18 * 6;
  h.setIndex(Array.from(g.index!.array.slice(skip)));
  setHull(g, h);
  return g;
};

// ------------------------------------------------------------------ the torso along the spine
const q0 = new THREE.Quaternion();
const p0 = new V();
const at = (sk: Skeleton, t: number) => {
  const n = sk.spine.length - 1;
  const x = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(x);
  const u = x - i;
  p0.copy(sk.spine[i].p).lerp(sk.spine[i + 1].p, u);
  q0.copy(sk.spine[i].q).slerp(sk.spine[i + 1].q, u);
};
const bendOne = (g: THREE.BufferGeometry, sk: Skeleton, H: number) => {
  const c = g.clone();
  // clone() also copies the base's bounds (set once any upright character has been drawn): they sit at the base's own origin, so
  // three culled the bent torso in close-ups and the clothes vanished for whole seconds. Let three measure the bent shape
  c.boundingSphere = null;
  c.boundingBox = null;
  const p = c.attributes.position as THREE.BufferAttribute;
  const n = c.attributes.normal as THREE.BufferAttribute;
  const a = new V();
  const N = 64;
  const P: P3[] = [];
  const Q: THREE.Quaternion[] = [];
  for (let i = 0; i <= N; i++) {
    at(sk, i / N);
    P.push(p0.clone());
    Q.push(q0.clone());
  }
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, p.getY(i) / H)) * N;
    const k = Math.min(N - 1, Math.floor(t));
    p0.copy(P[k]).lerp(P[k + 1], t - k);
    q0.copy(Q[k]).slerp(Q[k + 1], t - k);
    a.set(p.getX(i), 0, p.getZ(i)).applyQuaternion(q0).add(p0);
    p.setXYZ(i, a.x, a.y, a.z);
    a.fromBufferAttribute(n, i).applyQuaternion(q0);
    n.setXYZ(i, a.x, a.y, a.z);
  }
  return c;
};
export const spineIsRigid = (sk: Skeleton) => sk.spine[0].q.angleTo(sk.spine[sk.spine.length - 1].q) < 0.004;
/** the torso (origin at its bottom, height TORSO_H × torsoHeight) bent along a solved spine, with its hull */
export const bentTorso = (base: THREE.BufferGeometry, sk: Skeleton, torsoHeight: number) => {
  const g = bendOne(base, sk, TORSO_H * torsoHeight);
  setHull(g, bendOne(hullGeo(base), sk, TORSO_H * torsoHeight));
  return g;
};

// ------------------------------------------------------------------ hands
type Finger = { x: number; len: number; r: number };
const FINGERS: Finger[] = [{ x: 0.52, len: 1.12, r: 0.3 }, { x: 0, len: 1.24, r: 0.31 }, { x: -0.5, len: 1.02, r: 0.285 }];
export type ShapeDef = { curl: [number, number, number][]; spread: number; thumb: { out: number; fwd: number; curl: number } };
/** curls per finger [knuckle, middle, tip] in degrees; index first. thumb: out = away from the palm's edge, fwd = across it */
const SHAPES: Record<HandShape, ShapeDef> = {
  relaxed: { curl: [[14, 24, 14], [20, 30, 18], [27, 36, 20]], spread: 4, thumb: { out: 34, fwd: 28, curl: 18 } },
  open: { curl: [[-2, 6, 4], [0, 5, 4], [2, 8, 5]], spread: 17, thumb: { out: 62, fwd: 10, curl: 6 } },
  flat: { curl: [[2, 3, 2], [0, 3, 2], [3, 4, 2]], spread: 3, thumb: { out: 38, fwd: 8, curl: 8 } },
  fist: { curl: [[84, 96, 50], [86, 98, 50], [86, 98, 50]], spread: 0, thumb: { out: -16, fwd: 74, curl: 44 } },
  point: { curl: [[2, 4, 2], [84, 96, 50], [86, 98, 50]], spread: 0, thumb: { out: -12, fwd: 72, curl: 44 } },
  grip: { curl: [[52, 62, 36], [54, 64, 36], [56, 66, 38]], spread: 1, thumb: { out: 14, fwd: 72, curl: 30 } },
  thumb: { curl: [[84, 96, 50], [86, 98, 50], [86, 98, 50]], spread: 0, thumb: { out: 82, fwd: 6, curl: -6 } },
  pinch: { curl: [[44, 48, 18], [26, 34, 18], [18, 28, 16]], spread: 5, thumb: { out: 14, fwd: 62, curl: 14 } },
};
const D = Math.PI / 180;
const handCache = new Map<string, THREE.BufferGeometry>();
/** the middle line of finger i (index, middle, ring) and of the thumb, 13 and 10 points in hand units; the hand is built on them and hold.ts closes them round a thing */
export const fingerPts = (i: number, curl: [number, number, number], spread: number): [number, number, number][] => {
  const f = FINGERS[i], q = new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), -Math.sign(f.x) * spread * D), dir = new V(), at = new V(f.x * 0.98, 0.02, 0), out: [number, number, number][] = [[at.x, at.y, at.z]];
  let ang = 0;
  [0.44, 0.32, 0.24].forEach((sg, j) => {
    const a0 = ang;
    ang += curl[j] * D;
    for (let m = 1; m <= 4; m++) {
      const a = a0 + (ang - a0) * Math.min(1, m / 2.5);
      dir.set(0, Math.cos(a), Math.sin(a)).applyQuaternion(q);
      at.addScaledVector(dir, (f.len * sg) / 4);
      out.push([at.x, at.y, at.z]);
    }
  });
  return out;
};
export const thumbPts = (T: ShapeDef["thumb"]): [number, number, number][] => {
  const at = new V(HAND_SHAPE.w * 0.5, -HAND_SHAPE.l * 0.62, 0.1), base = new V(Math.sin(T.out * D), Math.cos(T.out * D), 0), out: [number, number, number][] = [[at.x, at.y, at.z]];
  for (let m = 0; m < 9; m++) {
    const f = (T.fwd + T.curl * smooth(m / 8)) * D;
    at.addScaledVector(base.clone().multiplyScalar(Math.cos(f)).add(new V(-0.35 * Math.sin(f), 0.3 * Math.sin(f), Math.sin(f))).normalize(), 0.15);
    out.push([at.x, at.y, at.z]);
  }
  return out;
};
export const FINGER_R = (i: number) => Array.from({ length: 13 }, (_, j) => FINGERS[i].r * (1 - 0.14 * (j / 12)));
export const THUMB_R = (j: number) => 0.31 * (1 + 0.1 * Math.sin((j / 9) * Math.PI) - 0.1 * (j / 9));
/** points on the front of the palm */
export const PALM: [number, number, number][] = [-0.7, -0.35, 0, 0.35, 0.7].flatMap((x) => [-0.8, -0.4, 0, 0.4, 0.75].map((y): [number, number, number] => { const e = 2.7, z = Math.pow(Math.max(0, 1 - Math.abs(x) ** e - Math.abs(y) ** e), 1 / 2.2), wide = y < 0 ? 1 - 0.26 * -y : 1; return [x * HAND_SHAPE.w * 0.93 * wide, y * 0.84 - HAND_SHAPE.l * 0.4, z * HAND_SHAPE.t * 0.66]; }));
/** a cartoon hand: a rounded palm, three fingers and a thumb, in hand units. +y wrist → fingertips, +z out of the palm;
 *  thumbSide ±1 = the x side the thumb is on (the anatomy decides it, never the pose: see Character3D) */
export const fingerHand = (shape: HandShape | { def: ShapeDef; id: string }, thumbSide: 1 | -1) => {
  const key = (typeof shape === "string" ? shape : shape.id) + thumbSide;
  const hit = handCache.get(key);
  if (hit) return hit;
  const S = typeof shape === "string" ? SHAPES[shape] : shape.def;
  const { w, l, t } = HAND_SHAPE;
  const parts: THREE.BufferGeometry[] = [];
  const palm = new THREE.SphereGeometry(1, 28, 20);
  const p = palm.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const n = new V(p.getX(i), p.getY(i), p.getZ(i));
    // a rounded slab: squarer than an ellipsoid, narrower at the wrist
    const e = 2.7;
    const k = Math.pow(Math.pow(Math.abs(n.x), e) + Math.pow(Math.abs(n.y), e) + Math.pow(Math.abs(n.z), 2.2), -1 / e);
    n.multiplyScalar(k);
    const wide = n.y < 0 ? 1 - 0.26 * -n.y : 1;
    p.setXYZ(i, n.x * w * 0.93 * wide, n.y * 0.84 - l * 0.4, n.z * t * 0.66);
  }
  parts.push(smoothSeams(palm));
  const X = new V(1, 0, 0);
  FINGERS.forEach((f, i) => {
    const q = new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), -Math.sign(f.x) * S.spread * D);
    const pts: P3[] = fingerPts(i, S.curl[i], S.spread).map((e) => new V(...e));
    pts[0].y -= 0.2;
    parts.push(sweep(pts, pts.map((_, j) => f.r * (1 - 0.14 * (j / (pts.length - 1)))), X.clone().applyQuaternion(q), 12, 3, 5));
  });
  {
    const pts: P3[] = thumbPts(S.thumb).map((e) => new V(...e));
    const ax = new V().crossVectors(pts[2].clone().sub(pts[0]), pts[9].clone().sub(pts[5]));
    if (ax.lengthSq() < 1e-6) ax.set(0, 0, 1);
    // any stable axis off the tube's own direction will do: the thumb is round
    const tdir = pts[9].clone().sub(pts[0]).normalize();
    if (Math.abs(ax.clone().normalize().dot(tdir)) > 0.9) ax.set(0, 0, 1);
    parts.push(sweep(pts, pts.map((_, j) => 0.31 * (1 + 0.1 * Math.sin((j / 9) * Math.PI) - 0.1 * (j / 9))), ax.normalize(), 12, 3, 5));
  }
  const g = mergeGeos(parts);
  if (thumbSide < 0) {
    g.scale(-1, 1, 1);
    const idx = g.index!;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, a);
    }
    const n = g.attributes.normal as THREE.BufferAttribute;
    // scale() turned the normals with the inverse transpose already; only their length may have changed
    n.needsUpdate = true;
  }
  g.userData.inkThick = 0.075; // finger creases are inked only once a finger is ~20 px wide
  handCache.set(key, g);
  return g;
};

// ------------------------------------------------------------------ shoes
let laces: THREE.BufferGeometry | null = null;
/** three lace bars and a tongue over the instep of the family's shoe */
export const laceGeo = () => {
  if (laces) return laces;
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const z = SHOE.fwd + SHOE.l * (-0.02 + 0.2 * i);
    const y = SHOE.sole * 0.6 + SHOE.h * (1.0 - 0.1 * i - 0.06 * i * i);
    const x = SHOE.w * (0.5 - 0.03 * i);
    const pts = [-1, -0.5, 0, 0.5, 1].map((k) => new V(k * x, y - 0.0085 * k * k * 1.3 + 0.0022, z));
    parts.push(sweep(pts, pts.map(() => 0.0032), new V(0, 0, 1), 8, 2, 2));
  }
  laces = mergeGeos(parts);
  return laces;
};
