// The full-body rig: pelvis, bending spine, neck, IK arms and legs, wrists and feet, root (falls, lying, flips), squash.
// A Rig is plain data in build-independent units, so one pose fits an adult, a kid and an elder:
//   legs   [out, up, fwd]: out 1 = under its own hip (0 = midline, 2 = wide), up / fwd in leg lengths, from the ground
//   arms   [out, up, fwd]: in arm lengths from the shoulder; or `touch` (hands ON the hips, chin, knees...), or `ground`
//   angles in degrees; pitch + = forward, yaw + = toward +x, side / tilt + = toward +x. "L" is the -x side, "R" the +x side.
// moves.ts holds the library (walk, run, crawl, crouch, kneel, jump...); Character3D draws it; core/ik.ts reads it.
import * as THREE from "three";
import { ANKLE_Y, ARM_R, FOOT_X, HAND_R, HAND_SHAPE, HEAD_BOT, HEAD_DEPTH, HEAD_HW, HIP_T, HIP_X, LEG_R, SHOE, SHOULDER_T, TORSO_DEPTH, TORSO_R, WALK } from "./family";
import { sstep } from "./geometry";
import { armChain, torsoRadiusAt } from "./skeleton";
import type { ArmPose, Layout } from "./skeleton";

export type Vec = [number, number, number];
import type { RawPose } from "./motion";
export type HandShape = "relaxed" | "open" | "flat" | "fist" | "point" | "grip" | "thumb" | "pinch";
export type Touch = "hip" | "thigh" | "knee" | "belly" | "chest" | "chin" | "mouth" | "cheek" | "brow" | "crown" | "nape" | "neck" | "elbow" | "back";
export type ArmRig = {
  /** the hand, from the shoulder, in arm lengths [out, up, fwd] */
  p?: Vec;
  /** the axes of p, palm, fingers and pole: the chest's (default, moves with the torso) or the upright body's */
  in?: "chest" | "body";
  /** rest the hand on a body part instead (off = extra offset [out, up, fwd] in arm lengths); cross = the other side's */
  touch?: Touch;
  cross?: boolean;
  off?: Vec;
  /** plant the hand on the ground at p's out / fwd (its height is the palm on the floor + this, in arm lengths) */
  ground?: number;
  /** the hand center in the character frame (h = 1): what reach() fills in for world targets */
  at?: Vec;
  fingers?: Vec;
  palm?: Vec;
  /** where the elbow points */
  pole?: Vec;
  shape?: HandShape;
};
export type LegRig = {
  /** the ankle, foot flat: [out, up, fwd] */
  p?: Vec;
  /** + = heel up, rolling over the ball of the foot; - = toe up on the heel */
  pitch?: number;
  /** toes out, degrees */
  yaw?: number;
  /** where the knee points [out, up, fwd] (default straight ahead, a little out) */
  knee?: Vec;
  /** kneel: the knee rests ON the ground this far ahead of its hip (leg lengths), the shin lies back to the toes. The hips
   *  settle to the height that makes it true, so p and pelvis.p's height are ignored */
  kneeAt?: number;
};
export type Rig = {
  /** turns the WHOLE body (feet too) about the hips or the feet, then moves it by p (h units): falls, lying, flips */
  root?: { pitch?: number; yaw?: number; roll?: number; p?: Vec; pivot?: "hips" | "feet" };
  /** 1 = none; 0.9 = squashed, 1.1 = stretched (volume kept) */
  squash?: number;
  /** p: [toward +x, up, fwd] in leg lengths from the standing hips */
  pelvis?: { p?: Vec; pitch?: number; yaw?: number; roll?: number };
  /** the chest relative to the pelvis */
  spine?: { pitch?: number; twist?: number; side?: number };
  /** shoulders up, 0..1 (one number, or [L, R]) */
  shrug?: number | [number, number];
  /** level 1 = the head stays upright whatever the chest does (default 0.8), 0 = it follows the chest */
  head?: { nod?: number; yaw?: number; tilt?: number; level?: number };
  armL?: ArmRig;
  armR?: ArmRig;
  legL?: LegRig;
  legR?: LegRig;
  /** a pose from a recording (char/motion.ts): it sets hips, spine, head, arms and feet. armL / armR given beside it win, so a hand can hold a prop */
  raw?: RawPose;
  rawMore?: number;
};
/** two rigs and how far between them; u may overshoot past 0..1 (anticipation, settle) */
export type RigBlend = { from: Rig | RigBlend; to: Rig | RigBlend; u: number; /** per-part progress (overlapping action); missing parts use u */ us?: PartU };
/** hips (with legs, root, squash) lead; the chest, head, arms and then the hands' own turn arrive later */
export type PartU = { chest: number; head: number; arms: [number, number]; hands: [number, number] };
export const isBlend = (r: Rig | RigBlend): r is RigBlend => (r as RigBlend).u !== undefined && (r as RigBlend).from !== undefined;
export type RigPose = ArmPose & { rig?: Rig | RigBlend; headTilt?: number; headNod?: number; headYaw?: number };

const D2R = Math.PI / 180;
type Q = THREE.Quaternion;
type P3 = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const euler = (pitch = 0, yaw = 0, roll = 0): Q => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * D2R, yaw * D2R, -roll * D2R, "YXZ"));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** everything stage 1 decides; stage 2 (solve) only does the limbs. Blending happens here. */
type HandT = { rel: P3; fingers: P3 | null; palm: P3 | null; pole: P3 | null; shape: HandShape; fk: { E: P3; H: P3 } | null; /** a recorded arm goes round the body more gently, so it never snaps */ calm?: number };
type FootT = { ankle: P3; q: Q; knee: P3 };
type Targets = {
  root: { q: Q; p: P3; feet: number };
  squash: number;
  hips: P3;
  qPel: Q;
  qSpine: Q;
  shrug: [number, number];
  head: { nod: number; yaw: number; tilt: number; level: number; faceYaw: number; lift?: number; /** the part of a recorded turn and tilt that the neck makes */ turn?: number; lean?: number };
  hands: [HandT, HandT];
  feet: [FootT, FootT];
};

export type Limb = { a: P3; b: P3; c: P3; axis: P3 };
/** to: the place the hand was sent to; miss: how far (body heights) it stays short of it */
export type HandS = { p: P3; wrist: P3; q: Q; shape: HandShape; miss?: number; to?: P3 };
export type FootS = { ankle: P3; q: Q };
/** the solved skeleton in the character frame (h = 1, before the character's yaw and height) */
export type Skeleton = {
  spine: { t: number; p: P3; q: Q }[];
  qChest: Q;
  neck: P3[];
  /** the head's pivot (chin) and its orientation, before the head's own yaw / nod / tilt */
  headP: P3;
  headQ: Q;
  arms: [Limb, Limb];
  hands: [HandS, HandS];
  legs: [Limb, Limb];
  feet: [FootS, FootS];
  hips: P3;
  squash: number;
  /** the rig's own head turn (degrees), already including pose.headNod / headYaw / headTilt */
  head: { nod: number; yaw: number; tilt: number };
};

const NSP = 20;
const spineAt = (s: { t: number; p: P3; q: Q }[], t: number) => {
  const x = Math.min(NSP - 1e-6, Math.max(0, t * NSP));
  const i = Math.floor(x);
  return { p: s[i].p.clone().lerp(s[i + 1].p, x - i), q: s[i].q.clone().slerp(s[i + 1].q, x - i) };
};
/** the bent spine: the pelvis end keeps the pelvis' turn, the ribcage the chest's, the waist bends between them */
const makeSpine = (hips: P3, qPel: Q, qSpine: Q, l: Layout) => {
  const qAt = (t: number) => qPel.clone().multiply(new THREE.Quaternion().slerp(qSpine, sstep(0.08, 0.66, t)));
  const raw: P3[] = [v()];
  const up = v(0, 1, 0);
  for (let i = 0; i < NSP; i++) raw.push(raw[i].clone().addScaledVector(up.clone().applyQuaternion(qAt((i + 0.5) / NSP)), l.torsoH / NSP));
  const x = HIP_T * NSP;
  const at = raw[Math.floor(x)].clone().lerp(raw[Math.floor(x) + 1], x - Math.floor(x));
  return raw.map((p, i) => ({ t: i / NSP, p: p.sub(at).add(hips), q: qAt(i / NSP) }));
};

const headFrames = (T: Targets, sp: ReturnType<typeof makeSpine>, l: Layout) => {
  const top = spineAt(sp, 1);
  const qC = top.q;
  const upright = new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), T.head.faceYaw);
  const q = qC.clone().slerp(upright, T.head.level);
  // a recorded nod turns at the neck, not inside the skull: the chin stays over the collar
  if (T.head.lift || T.head.turn || T.head.lean) q.multiply(euler((T.head.lift ?? 0) * 0.75, T.head.turn, T.head.lean));
  // a head turned far from the chest line needs neck: move it out along the chest so its back clears the shoulders
  const off = qC.angleTo(q);
  const headP = top.p.clone().add(v(0, l.chinY - l.torsoTop + 0.05 * Math.min(1.4, off), 0).applyQuaternion(qC));
  return { headP, headQ: q, qC };
};

const armLen = (l: Layout) => l.upper + l.fore;
const legLen = (l: Layout) => l.hipY - ANKLE_Y;
const shoulderOf = (sp: ReturnType<typeof makeSpine>, l: Layout, s: number, shrug: number) => {
  const c = spineAt(sp, SHOULDER_T);
  return c.p.clone().add(v(s * l.shoulderX * (1 - 0.06 * shrug), 0.034 * shrug, 0.004).applyQuaternion(spineAt(sp, 1).q));
};

/** hands resting on body parts: the point ON the surface plus the palm's own thickness */
const touchPoint = (o: { touch: Touch; s: number; T: Targets; sp: ReturnType<typeof makeSpine>; l: Layout; hf: ReturnType<typeof headFrames>; feet: [FootT, FootT]; /** the shoulder of the arm that reaches */ from?: P3 }): { p: P3; palm: P3; fingers: P3 | null } => {
  const { touch, s, T, sp, l, hf } = o;
  const hs = l.b.headScale;
  const palmT = HAND_R * l.b.hand * HAND_SHAPE.t * 0.95;
  const on = (t: number, ang: number, extra = 0) => {
    // a point on the torso surface: t up the torso, ang 0 = front, 90 = the side
    const c = spineAt(sp, t);
    const r = torsoRadiusAt(l.torsoY0 + t * l.torsoH, l);
    const n = v(s * Math.sin(ang * D2R), 0, Math.cos(ang * D2R));
    const p = v(n.x * r * 1.03, 0, n.z * r * TORSO_DEPTH * l.b.torsoDepth * 1.06).add(n.clone().multiplyScalar(palmT + extra));
    return { p: p.applyQuaternion(c.q).add(c.p), palm: n.negate().applyQuaternion(c.q), q: c.q };
  };
  const qHead = hf.headQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(T.head.nod * D2R, T.head.yaw * D2R, -T.head.tilt * D2R, "YXZ")));
  const onHead = (x: number, y: number, z: number) => {
    // x, y, z in head half-widths from the head center, pushed out to the skull
    const R = HEAD_HW * hs, want = v(x, y, z).normalize(), out = (n: P3) => {
    const k = n.y > 0 ? 1.06 : HEAD_BOT;
    const surf = v(n.x * R, n.y * R * k, n.z * R * HEAD_DEPTH);
    const nn = v(n.x, n.y / k, n.z / HEAD_DEPTH).normalize();
    return { p: surf.addScaledVector(nn, palmT * 0.9).add(v(0, HEAD_BOT * R, 0)).applyQuaternion(qHead).add(hf.headP), palm: nn.clone().negate().applyQuaternion(qHead) }; };
    // these heads are big and the arms short: a place the hand cannot get to (the crown) would leave it inside the skull. It slides down
    // the side of the head, on the skin, to the first place it reaches
    let got = out(want); const far = 0.96 * armLen(l);
    if (o.from && got.p.distanceTo(o.from) > far) {
      const c = v(0, HEAD_BOT * R, 0).applyQuaternion(qHead).add(hf.headP), side = o.from.clone().sub(c).applyQuaternion(qHead.clone().invert()); side.x = Math.sign(side.x || s) * Math.max(Math.abs(side.x), 0.9 * Math.abs(side.y)); side.z = Math.max(side.z, 0.35 * Math.abs(side.x)); side.normalize();
      for (let u = 0.04; u <= 1.001; u += 0.04) { got = out(want.clone().lerp(side, u).normalize()); if (got.p.distanceTo(o.from) <= far) break; }
    }
    return got;
  };
  switch (touch) {
    case "hip": {
      const a = on(0.2, 82);
      return { p: a.p, palm: a.palm, fingers: v(-s * 0.25, -0.35, 1).applyQuaternion(a.q) };
    }
    case "belly": { const a = on(0.38, 12); return { p: a.p, palm: a.palm, fingers: v(-s, 0.05, 0.1).applyQuaternion(a.q) }; }
    case "chest": { const a = on(0.66, 4); return { p: a.p, palm: a.palm, fingers: v(-s, 0.25, 0.1).applyQuaternion(a.q) }; }
    case "back": { const a = on(0.3, 165); return { p: a.p, palm: a.palm, fingers: v(-s, 0, -0.1).applyQuaternion(a.q) }; }
    case "neck": { const a = onHead(s * 0.55, -0.95, 0.15); return { p: a.p, palm: a.palm, fingers: v(-s * 0.5, 0.7, -0.5).applyQuaternion(qHead) }; }
    case "elbow": { const a = on(0.52, 58, 0.03); return { p: a.p, palm: a.palm, fingers: v(s, 0.2, 0.35).applyQuaternion(a.q) }; }
    case "chin": { const a = onHead(s * 0.18, -1.0, 0.42); return { p: a.p, palm: a.palm, fingers: v(-s * 0.55, 0.75, 0.2).applyQuaternion(qHead) }; }
    case "mouth": { const a = onHead(s * 0.1, -0.62, 1); return { p: a.p, palm: a.palm, fingers: v(-s * 0.75, 0.6, 0).applyQuaternion(qHead) }; }
    case "cheek": { const a = onHead(s * 0.85, -0.38, 0.5); return { p: a.p, palm: a.palm, fingers: v(s * 0.12, 1, 0).applyQuaternion(qHead) }; }
    case "brow": { const a = onHead(s * 0.28, 0.42, 1); return { p: a.p, palm: a.palm, fingers: v(-s * 0.6, 0.75, 0).applyQuaternion(qHead) }; }
    case "crown": { const a = onHead(s * 0.7, 0.85, 0.05); return { p: a.p, palm: a.palm, fingers: v(-s * 0.7, 0.55, 0).applyQuaternion(qHead) }; }
    case "nape": { const a = onHead(s * 0.45, -0.1, -1); return { p: a.p, palm: a.palm, fingers: v(-s, 0.3, 0).applyQuaternion(qHead) }; }
    case "thigh":
    case "knee": {
      const i = s < 0 ? 0 : 1;
      const f = o.feet[i];
      const hip = v(s * TORSO_R * l.b.torsoWidth * HIP_X, 0, 0).applyQuaternion(T.qPel).add(T.hips);
      const k = twoBone(hip, f.ankle, legLen(l) * 0.51, legLen(l) * 0.51, f.knee).b;
      const at = touch === "knee" ? k : hip.clone().lerp(k, 0.62);
      const dir = k.clone().sub(hip).normalize();
      const n = v(0, 1, 0.55).addScaledVector(dir, -v(0, 1, 0.55).dot(dir)).normalize();
      return { p: at.clone().addScaledVector(n, 0.036 * l.b.limb + palmT), palm: n.clone().negate(), fingers: dir.clone().add(v(0, -0.25, 0)).normalize() };
    }
  }
};

/** two-bone IK: the middle joint bends toward `pole`; an out-of-reach target straightens the limb toward it */
const twoBone = (a: P3, target: P3, l1: number, l2: number, pole: P3): Limb => {
  const d = target.clone().sub(a);
  const dist = Math.max(1e-5, d.length());
  const reach = Math.min(dist, (l1 + l2) * 0.9985);
  const near = Math.max(reach, Math.abs(l1 - l2) * 1.02 + 0.012);
  const dir = d.divideScalar(dist);
  const c = a.clone().addScaledVector(dir, near);
  const x = (l1 * l1 - l2 * l2 + near * near) / (2 * near);
  const hgt = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pl = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (pl.lengthSq() < 1e-6) pl.set(0, 0, 1).addScaledVector(dir, -dir.z);
  pl.normalize();
  const b = a.clone().addScaledVector(dir, x).addScaledVector(pl, hgt);
  return { a: a.clone(), b, c, axis: v().crossVectors(dir, pl).normalize() };
};

/** how deep a point (a limb of radius r) sits inside the chest or the head: 0 = clear */
const depthIn = (p: P3, r: number, sp: ReturnType<typeof makeSpine>, l: Layout, head: { c: P3; inv: Q }) => {
  let deep = 0;
  // the torso as a stack of ellipses: the nearest spine sample
  let best = 1e9;
  let k = 0;
  for (let i = 1; i <= NSP; i++) {
    const d = sp[i].p.distanceToSquared(p);
    if (d < best) { best = d; k = i; }
  }
  const q = p.clone().sub(sp[k].p).applyQuaternion(sp[k].q.clone().invert());
  if (k < NSP || q.y < 0.02) {
    const rx = torsoRadiusAt(l.torsoY0 + sp[k].t * l.torsoH, l);
    const rz = rx * TORSO_DEPTH * l.b.torsoDepth;
    const e = Math.hypot(q.x / (rx + r), q.z / (rz + r));
    deep = Math.max(deep, (1 - e) * (rz + r));
  }
  const h = p.clone().sub(head.c).applyQuaternion(head.inv);
  const R = HEAD_HW * l.b.headScale;
  const e = Math.hypot(h.x / (R + r), h.y / (R * 1.02 + r), h.z / (R * HEAD_DEPTH + r));
  return Math.max(deep, (1 - e) * (R * HEAD_DEPTH + r));
};
/** an arm that goes AROUND the body: the elbow swivels about the shoulder-hand line toward the clearest side, blended
 *  over all angles so a moving arm never jumps from one solution to another */
const clearArm = (S: P3, target: P3, l1: number, l2: number, pole: P3, r: number, inside: (p: P3, r: number) => number, calm = 1): Limb => {
  const base = twoBone(S, target, l1, l2, pole);
  const cost0 = (m: Limb) => {
    let c = 0;
    for (const u of [0.55, 0.8, 1]) c += Math.max(0, inside(m.a.clone().lerp(m.b, u), r));
    for (const u of [0.25, 0.5, 0.75]) c += Math.max(0, inside(m.b.clone().lerp(m.c, u), r * 0.9));
    return c;
  };
  if (calm === 1 && cost0(base) < 0.002) return base;
  const dir = base.c.clone().sub(S).normalize();
  let sw = 0;
  let sa = 0;
  for (let a = -150; a <= 150; a += 15) {
    const m = twoBone(S, target, l1, l2, pole.clone().applyAxisAngle(dir, a * D2R));
    const w = Math.exp(-(cost0(m) / (0.01 * calm) + Math.abs(a) / 60));
    sw += w;
    sa += a * w;
  }
  return twoBone(S, target, l1, l2, pole.clone().applyAxisAngle(dir, (sa / sw) * D2R));
};

/** elbows fall back, down and a little out; as the hand rises above the shoulder they swing out and forward */
const defaultPole = (rel: P3, s: number) => {
  const up = sstep(-0.2, 0.9, rel.y / Math.max(1e-4, rel.length()));
  const inn = sstep(0, 0.7, (-s * rel.x) / Math.max(1e-4, rel.length()));
  return v(s * (0.42 + 0.5 * up + 0.5 * inn), -0.75 + 0.4 * up, -0.62 + 0.75 * up).normalize();
};

const footTarget = (g: LegRig | undefined, s: number, l: Layout): FootT => {
  const L = legLen(l);
  const p = g?.p ?? [1, 0, 0];
  const yaw = (g?.yaw ?? 6) * s;
  const pitch = g?.pitch ?? 0;
  const base = v(s * p[0] * TORSO_R * l.b.torsoWidth * FOOT_X, ANKLE_Y + p[1] * L, p[2] * L);
  const q = euler(pitch, yaw, 0);
  // roll over the ball of the foot (heel up) or the heel (toe up): the ground contact stays where it was
  const piv = v(0, -ANKLE_Y, pitch > 0 ? SHOE.fwd + SHOE.l * 0.62 : SHOE.fwd - SHOE.l * 0.8);
  const ankle = base.clone().add(piv.clone().applyQuaternion(euler(0, yaw, 0))).sub(piv.clone().applyQuaternion(q));
  const k = g?.knee ?? [0.16, 0, 1];
  return { ankle, q, knee: v(s * k[0], k[1], k[2]).normalize() };
};

/** knees that rest on the ground: lower the hips until the lowest one touches, then lay the shin back to the toes */
const settleKnees = (rig: Rig, T: Targets, l: Layout) => {
  const at = [rig.legL?.kneeAt, rig.legR?.kneeAt];
  if (at[0] === undefined && at[1] === undefined) return;
  const th = legLen(l) * 0.51;
  const kr = LEG_R[0] * l.b.limb;
  const joint = (i: number) => v((i ? 1 : -1) * TORSO_R * l.b.torsoWidth * HIP_X, 0, 0).applyQuaternion(T.qPel);
  const drop = (z: number) => Math.sqrt(Math.max(0, th * th - z * z));
  const z = at.map((k) => (k === undefined ? 0 : k * legLen(l)));
  T.hips.y = Math.max(...[0, 1].filter((i) => at[i] !== undefined).map((i) => kr + drop(z[i]) - joint(i).y));
  for (const i of [0, 1]) {
    if (at[i] === undefined) continue;
    const hip = joint(i).add(T.hips);
    const K = hip.clone().add(v(0, -drop(z[i]), z[i]));
    const f = T.feet[i];
    const dy = f.ankle.y - K.y;
    f.ankle.set(K.x, f.ankle.y, K.z - Math.sqrt(Math.max(0, th * th - dy * dy)));
    f.knee = K.sub(hip.add(f.ankle).multiplyScalar(0.5)).applyQuaternion(T.qPel.clone().invert()).normalize();
  }
};

/** stage 1: a Rig becomes targets in the character frame */
const targetsOf = (rig: Rig | RigBlend, pose: RigPose, l: Layout): Targets => {
  if (isBlend(rig)) return mixTargets(targetsOf(rig.from, pose, l), targetsOf(rig.to, pose, l), rig.u, rig.us);
  const L = legLen(l);
  const A = armLen(l);
  const pp = rig.pelvis?.p ?? [0, 0, 0];
  const raw = rig.raw;
  const more = rig.rawMore ?? 1;
  const hips = raw ? v(raw.h[0] * L, ANKLE_Y + raw.h[1] * L, raw.h[2] * L) : v(pp[0] * L, l.hipY + pp[1] * L, pp[2] * L);
  const qPel = raw ? new THREE.Quaternion(...raw.qP) : euler(rig.pelvis?.pitch, rig.pelvis?.yaw, rig.pelvis?.roll);
  const qSpine = raw ? powQ(new THREE.Quaternion(...raw.qS), more) : euler((rig.spine?.pitch ?? 0) + l.b.stoop, rig.spine?.twist, rig.spine?.side);
  const shrug: [number, number] = Array.isArray(rig.shrug) ? rig.shrug : [rig.shrug ?? 0, rig.shrug ?? 0];
  const feet: [FootT, FootT] = raw
    ? ([-1, 1].map((s, i) => { const f = raw.feet[i], a = v(s * (TORSO_R * l.b.torsoWidth * FOOT_X - raw.w * L), 0, 0).applyQuaternion(euler(0, f.yaw, 0)).add(v(f.a[0] * L, ANKLE_Y + Math.max(f.a[1], 0) * L, f.a[2] * L)); return { ankle: a, q: euler(Math.max(-40, Math.min(70, f.pitch)), f.yaw, 0), knee: v(...f.knee) }; }) as [FootT, FootT])
    : [footTarget(rig.legL, -1, l), footTarget(rig.legR, 1, l)];
  const T: Targets = {
    root: { q: euler(rig.root?.pitch, rig.root?.yaw, rig.root?.roll), p: v(...(rig.root?.p ?? [0, 0, 0])), feet: rig.root?.pivot === "feet" ? 1 : 0 },
    squash: rig.squash ?? 1,
    hips,
    qPel,
    qSpine,
    shrug,
    head: {
      lift: raw ? raw.head[0] : 0,
      turn: raw ? raw.head[1] * 0.6 : 0,
      lean: raw ? raw.head[2] * 0.75 : 0,
      nod: (raw?.head[0] ?? 0) * 0.25 + (rig.head?.nod ?? 0) + (pose.headNod ?? 0),
      yaw: (raw?.head[1] ?? 0) * 0.4 + (rig.head?.yaw ?? 0) + (pose.headYaw ?? 0),
      tilt: (raw?.head[2] ?? 0) * 0.25 + (rig.head?.tilt ?? 0) + (pose.headTilt ?? 0),
      level: raw ? 0 : rig.head?.level ?? 0.8,
      faceYaw: ((rig.pelvis?.yaw ?? 0) + (rig.spine?.twist ?? 0) * 0.8) * D2R,
    },
    hands: [] as unknown as [HandT, HandT],
    feet,
  };
  settleKnees(rig, T, l);
  let sp = makeSpine(hips, qPel, qSpine, l);
  let hf = headFrames(T, sp, l);
  if (raw) {
    // our belly and head are rounder than the actor's: a lying body rests ON the floor
    const up = v(0, 1, 0);
    const deep = () => {
      let y = 0;
      for (const s of sp.slice(1)) {
        const r = torsoRadiusAt(l.torsoY0 + s.t * l.torsoH, l);
        y = Math.max(y, Math.hypot(v(1, 0, 0).applyQuaternion(s.q).dot(up) * r, v(0, 0, 1).applyQuaternion(s.q).dot(up) * r * TORSO_DEPTH * l.b.torsoDepth) - s.p.y);
      }
      const hq = hf.headQ.clone().multiply(euler(T.head.nod, T.head.yaw, T.head.tilt));
      const R = HEAD_HW * l.b.headScale;
      return { body: y, head: R - hf.headP.y - v(0, HEAD_BOT * R, 0).applyQuaternion(hq).y };
    };
    const soft = (x: number) => (x < -0.02 ? 0 : x > 0.02 ? x : ((x + 0.02) * (x + 0.02)) / 0.08);
    const d = deep();
    // the neck gives way first, up to 35 degrees, then the whole body comes up
    hips.y += soft(d.body);
    const h = soft(d.head - soft(d.body));
    if (h > 0) {
      const face = v(0, 0, 1).applyQuaternion(hf.headQ).y;
      T.head.lift = (T.head.lift ?? 0) + (face < 0 ? -1 : 1) * Math.min(35, (h / (HEAD_BOT * HEAD_HW * l.b.headScale)) * 57);
    }
    sp = makeSpine(hips, qPel, qSpine, l);
    hf = headFrames(T, sp, l);
    const rest = deep().head;
    if (rest > 0) {
      hips.y += rest;
      sp = makeSpine(hips, qPel, qSpine, l);
      hf = headFrames(T, sp, l);
    }
  }
  const qC = hf.qC;
  const hand = (side: "L" | "R"): HandT => {
    const s = side === "L" ? -1 : 1;
    const S = shoulderOf(sp, l, s, shrug[side === "L" ? 0 : 1]);
    const a = side === "L" ? rig.armL : rig.armR;
    if (!a && raw) {
      const x = raw.hands[side === "L" ? 0 : 1];
      const rel = v(...x.rel).multiplyScalar(A * Math.min(1.12, more));
      rel.y = Math.max(rel.y, HAND_R * l.b.hand * HAND_SHAPE.t * 1.4 - S.y);
      return { rel, fingers: null, palm: null, pole: v(...x.pole), shape: "relaxed", fk: null, calm: 2 };
    }
    if (!a) {
      const ang = side === "L" ? pose.armL : pose.armR;
      if (ang) {
        // angle-posed arms still work on top of any rig: solved in the chest frame
        const c = armChain(pose, side, l);
        const f = (p: P3) => p.clone().sub(c.S).applyQuaternion(qC).add(S);
        const H = f(c.H);
        return { rel: H.clone().sub(S), fingers: null, palm: null, pole: null, shape: "relaxed", fk: { E: f(c.E), H } };
      }
    }
    const arm: ArmRig = a ?? { p: [0.17, -0.93, 0.12] };
    const frame = arm.in === "body" ? new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), (rig.pelvis?.yaw ?? 0) * D2R) : qC;
    const dir = (x: Vec) => v(s * x[0], x[1], x[2]).normalize().applyQuaternion(frame);
    let H: P3;
    let palm = arm.palm ? dir(arm.palm) : null;
    let fingers = arm.fingers ? dir(arm.fingers) : null;
    if (arm.at) H = v(...arm.at);
    else if (arm.touch) {
      const c = touchPoint({ touch: arm.touch, s: arm.cross ? -s : s, T, sp, l, hf, feet, from: S });
      H = c.p;
      if (arm.off) H.add(v(s * arm.off[0] * A, arm.off[1] * A, arm.off[2] * A).applyQuaternion(frame));
      palm = palm ?? c.palm;
      fingers = fingers ?? (arm.cross ? null : c.fingers);
    } else {
      const p = arm.p ?? [0.17, -0.93, 0.12];
      H = S.clone().add(v(s * p[0] * A, p[1] * A, p[2] * A).applyQuaternion(frame));
      if (arm.ground !== undefined) {
        // planted: the palm flat on the floor under where p asks, fingers ahead
        const flat = v(s * p[0] * A, 0, p[2] * A).applyAxisAngle(v(0, 1, 0), (rig.pelvis?.yaw ?? 0) * D2R);
        H = v(S.x + flat.x, HAND_R * l.b.hand * HAND_SHAPE.t + arm.ground * A, S.z + flat.z);
        palm = palm ?? v(0, -1, 0);
        fingers = fingers ?? v(s * 0.18, 0, 1).normalize();
      }
    }
    return { rel: H.sub(S), fingers, palm, pole: arm.pole ? dir(arm.pole) : null, shape: arm.shape ?? (arm.ground !== undefined ? "flat" : "relaxed"), fk: null };
  };
  T.hands = [hand("L"), hand("R")];
  return T;
};

const slerpV = (a: P3, b: P3, u: number) => {
  // swing a hand around its shoulder instead of cutting straight through the body
  const la = a.length();
  const lb = b.length();
  const q = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
  const part = new THREE.Quaternion().slerp(q, Math.max(-0.4, Math.min(1.4, u)));
  if (u < 0 || u > 1) part.copy(powQ(q, u));
  return a.clone().normalize().applyQuaternion(part).multiplyScalar(lerp(la, lb, u));
};
const powQ = (q: Q, u: number) => {
  const w = Math.min(1, Math.max(-1, q.w));
  const ang = 2 * Math.acos(w);
  const s = Math.sqrt(Math.max(0, 1 - w * w));
  if (s < 1e-5) return new THREE.Quaternion();
  return new THREE.Quaternion().setFromAxisAngle(v(q.x / s, q.y / s, q.z / s), ang * u);
};
const mixQ = (a: Q, b: Q, u: number) => (u >= 0 && u <= 1 ? a.clone().slerp(b, u) : a.clone().multiply(powQ(a.clone().invert().multiply(b), u)));
const mixDir = (a: P3 | null, b: P3 | null, u: number) => (a && b ? slerpV(a, b, Math.min(1, Math.max(0, u))).normalize() : u < 0.5 ? a : b);
const mixTargets = (a: Targets, b: Targets, u: number, us: PartU = { chest: u, head: u, arms: [u, u], hands: [u, u] }): Targets => ({
  root: { q: mixQ(a.root.q, b.root.q, u), p: a.root.p.clone().lerp(b.root.p, u), feet: lerp(a.root.feet, b.root.feet, Math.min(1, Math.max(0, u))) },
  squash: lerp(a.squash, b.squash, u),
  hips: a.hips.clone().lerp(b.hips, u),
  qPel: mixQ(a.qPel, b.qPel, u),
  qSpine: mixQ(a.qSpine, b.qSpine, us.chest),
  shrug: [lerp(a.shrug[0], b.shrug[0], us.chest), lerp(a.shrug[1], b.shrug[1], us.chest)],
  head: { nod: lerp(a.head.nod, b.head.nod, us.head), yaw: lerp(a.head.yaw, b.head.yaw, us.head), tilt: lerp(a.head.tilt, b.head.tilt, us.head), level: Math.min(1, Math.max(0, lerp(a.head.level, b.head.level, us.head))), lift: lerp(a.head.lift ?? 0, b.head.lift ?? 0, us.head), turn: lerp(a.head.turn ?? 0, b.head.turn ?? 0, us.head), lean: lerp(a.head.lean ?? 0, b.head.lean ?? 0, us.head), faceYaw: lerp(a.head.faceYaw, b.head.faceYaw, us.head) },
  hands: [0, 1].map((i) => {
    const x = a.hands[i];
    const y = b.hands[i];
    const ua = us.arms[i];
    const uh = us.hands[i];
    return { rel: slerpV(x.rel, y.rel, ua), fingers: mixDir(x.fingers, y.fingers, uh), palm: mixDir(x.palm, y.palm, uh), pole: mixDir(x.pole, y.pole, ua), shape: uh < 0.5 ? x.shape : y.shape, fk: null, calm: lerp(x.calm ?? 1, y.calm ?? 1, ua) };
  }) as [HandT, HandT],
  feet: [0, 1].map((i) => ({ ankle: a.feet[i].ankle.clone().lerp(b.feet[i].ankle, u), q: mixQ(a.feet[i].q, b.feet[i].q, u), knee: a.feet[i].knee.clone().lerp(b.feet[i].knee, u).normalize() })) as [FootT, FootT],
});

/** the hand's turn. Local frame: +y wrist → fingertips, +z out of the palm. Default palms: toward the thigh (and a little
 *  back) on a hanging arm, forward on a raised one */
export const handQuat = (E: P3, W: P3, fingers: P3 | null, palm: P3 | null, s: number, qC: Q) => {
  const fore = W.clone().sub(E).normalize();
  const y = (fingers ?? fore).clone().normalize();
  let n: P3;
  if (palm) n = palm.clone();
  else {
    const loc = fore.clone().applyQuaternion(qC.clone().invert());
    const rise = sstep(0.0, 0.75, loc.y);
    const fwd = sstep(0.35, 0.9, loc.z) * (1 - rise);
    n = v(-s * 0.75, 0, -0.65).multiplyScalar(1 - rise).add(v(0, 0, 1).multiplyScalar(rise)).add(v(-s * 0.5, -0.9, 0).multiplyScalar(fwd)).applyQuaternion(qC);
  }
  n.addScaledVector(y, -n.dot(y));
  if (n.lengthSq() < 1e-6) n.set(0, 0, 1).addScaledVector(y, -y.z);
  n.normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v().crossVectors(y, n).normalize(), y, n));
};

const solve = (T: Targets, l: Layout): Skeleton => {
  const sp = makeSpine(T.hips, T.qPel, T.qSpine, l);
  const { headP, headQ, qC } = headFrames(T, sp, l);
  const L = legLen(l);
  const legs = [-1, 1].map((s, i) => {
    const hip = v(s * TORSO_R * l.b.torsoWidth * HIP_X, 0, 0).applyQuaternion(T.qPel).add(T.hips);
    return twoBone(hip, T.feet[i].ankle, L * 0.51, L * 0.51, T.feet[i].knee.clone().applyQuaternion(T.qPel));
  }) as [Limb, Limb];
  const wristBack = HAND_R * l.b.hand * HAND_SHAPE.l * 0.8;
  const arms = [] as unknown as [Limb, Limb];
  const hands = [] as unknown as [HandS, HandS];
  const hq = headQ.clone().multiply(euler(T.head.nod, T.head.yaw, T.head.tilt));
  const headBall = { c: headP.clone().add(v(0, HEAD_BOT * HEAD_HW * l.b.headScale, 0).applyQuaternion(hq)), inv: hq.clone().invert() };
  [-1, 1].forEach((s, i) => {
    const S = shoulderOf(sp, l, s, T.shrug[i]);
    const h = T.hands[i];
    if (h.fk) {
      const fore = h.fk.H.clone().sub(h.fk.E).normalize();
      const wrist = h.fk.H.clone().addScaledVector(fore, -wristBack);
      const up = h.fk.E.clone().sub(S);
      const ax = v().crossVectors(up, fore);
      if (ax.lengthSq() < 1e-8) ax.set(0, 0, s).applyQuaternion(qC).addScaledVector(fore, 0);
      arms[i] = { a: S, b: h.fk.E, c: wrist, axis: ax.normalize() };
      hands[i] = { p: h.fk.H, wrist, q: handQuat(h.fk.E, wrist, null, null, s, qC), shape: h.shape };
      return;
    }
    const H = S.clone().add(h.rel);
    // the IK reaches with the WRIST; a hand that bends at the wrist (planted, on a hip) needs its fingers' direction first
    const relC = h.rel.clone().applyQuaternion(qC.clone().invert());
    const pole = h.pole ?? defaultPole(relC, s).applyQuaternion(qC);
    const foreL = l.fore - wristBack;
    // cartoon reach: big heads and short arms, so an arm may stretch up to a quarter to get where it is going
    // (a hand bent at the wrist, flat on the floor or a wall, reaches with the wrist: the palm's length is no help)
    const want = h.fingers ? h.rel.clone().addScaledVector(h.fingers, -wristBack).length() / ((l.upper + foreL) * 0.985) : h.rel.length() / ((l.upper + l.fore) * 0.985);
    const st = Math.min(1.25, Math.max(1, want));
    const inside = (p: P3, r: number) => depthIn(p, r, sp, l, headBall);
    const twoBoneA = (tg: P3, l2: number) => clearArm(S, tg, l.upper * st, l2 * st, pole, ARM_R[0] * l.b.limb * 0.8, inside, h.calm);
    let wrist = h.fingers ? H.clone().addScaledVector(h.fingers, -wristBack) : H;
    let limb = h.fingers ? twoBoneA(wrist, foreL) : twoBoneA(H, l.fore);
    if (!h.fingers) {
      const fore = limb.c.clone().sub(limb.b).normalize();
      wrist = limb.c.clone().addScaledVector(fore, -wristBack);
      limb = { ...limb, c: wrist };
    } else wrist = limb.c;
    const y = h.fingers ?? limb.c.clone().sub(limb.b).normalize();
    hands[i] = { p: wrist.clone().addScaledVector(y, wristBack), wrist, q: handQuat(limb.b, wrist, h.fingers, h.palm, s, qC), shape: h.shape };
    hands[i].miss = hands[i].p.distanceTo(H);
    hands[i].to = H.clone();
    arms[i] = limb;
  });
  const sk: Skeleton = {
    spine: sp,
    qChest: qC,
    neck: [spineAt(sp, 0.74).p, spineAt(sp, 0.97).p, headP.clone().add(v(0, HEAD_BOT * HEAD_HW * l.b.headScale * 0.2, -0.008).applyQuaternion(headQ)), headP.clone().add(v(0, HEAD_BOT * HEAD_HW * l.b.headScale * 0.62, 0).applyQuaternion(headQ))],
    headP,
    headQ,
    arms,
    hands,
    legs,
    feet: T.feet.map((f, i) => ({ ankle: legs[i].c, q: f.q.clone() })) as [FootS, FootS],
    hips: T.hips.clone(),
    squash: T.squash,
    head: { nod: T.head.nod, yaw: T.head.yaw, tilt: T.head.tilt },
  };
  return rootTurn(sk, T, l);
};

/** apply the whole-body turn to every joint */
const rootTurn = (sk: Skeleton, T: Targets, l: Layout): Skeleton => {
  const { q, p, feet } = T.root;
  if (q.w > 0.999999 && p.lengthSq() < 1e-10) return sk;
  const piv = v(0, lerp(l.hipY, 0, feet), 0);
  if (feet < 1) piv.lerp(T.hips, 1 - feet);
  const f = (x: P3) => x.clone().sub(piv).applyQuaternion(q).add(piv).add(p);
  const r = (x: Q) => q.clone().multiply(x);
  const limb = (x: Limb): Limb => ({ a: f(x.a), b: f(x.b), c: f(x.c), axis: x.axis.clone().applyQuaternion(q) });
  return {
    ...sk,
    spine: sk.spine.map((s) => ({ t: s.t, p: f(s.p), q: r(s.q) })),
    qChest: r(sk.qChest),
    neck: sk.neck.map(f),
    headP: f(sk.headP),
    headQ: r(sk.headQ),
    arms: sk.arms.map(limb) as [Limb, Limb],
    hands: sk.hands.map((h) => ({ ...h, p: f(h.p), wrist: f(h.wrist), q: r(h.q) })) as [HandS, HandS],
    legs: sk.legs.map(limb) as [Limb, Limb],
    feet: sk.feet.map((x) => ({ ankle: f(x.ankle), q: r(x.q) })) as [FootS, FootS],
    hips: f(sk.hips),
  };
};

const cache = new Map<string, Skeleton>();
/** the solved skeleton of a rig pose (cached: IK, drawing, framing and probes all read the same one) */
export const solveRig = (pose: RigPose, l: Layout): Skeleton => {
  const key = JSON.stringify([pose.rig, pose.armL, pose.armR, pose.armLFwd, pose.armRFwd, pose.headNod, pose.headTilt, pose.headYaw, l.b]);
  const hit = cache.get(key);
  if (hit) return hit;
  const sk = solve(targetsOf(pose.rig!, pose, l), l);
  if (cache.size > 300) cache.clear();
  cache.set(key, sk);
  return sk;
};

/** the old angle poses (sit / walk / lean / armL: [a, b]) as the same Skeleton, joint for joint where they always were,
 *  so the pre-rig Shorts keep their framing and props while they get the new limbs, neck and hands */
export type LegacyPose = RigPose & { walk?: number; sit?: boolean; recline?: number; shin?: [number, number] };
const legacy = (pose: LegacyPose, l: Layout): Skeleton => {
  const R = euler(l.b.stoop - (pose.recline ?? 0));
  const walking = pose.walk !== undefined;
  const ph = pose.walk ?? 0;
  const bob = (pose.bob ?? 0) / 430 + (walking ? Math.abs(Math.cos(ph)) * 0.011 - 0.0055 : 0);
  const f = (x: P3) => v(x.x, x.y - l.hipY, x.z).applyQuaternion(R).add(v(0, l.hipY + bob, 0));
  const spine = Array.from({ length: NSP + 1 }, (_, i) => ({ t: i / NSP, p: f(v(0, l.torsoY0 + (l.torsoH * i) / NSP, 0)), q: R }));
  const wristBack = HAND_R * l.b.hand * HAND_SHAPE.l * 0.8;
  const arms = [] as unknown as [Limb, Limb];
  const hands = [] as unknown as [HandS, HandS];
  (["L", "R"] as const).forEach((side, i) => {
    const s = side === "L" ? -1 : 1;
    const { S, E, H } = armChain(pose, side, l);
    if (walking) {
      const sw = -s * Math.sin(ph) * WALK.arm;
      E.z += sw * 0.45;
      H.z += sw;
    }
    // a hanging arm stays outside the hip and the chest: swing it out about the shoulder, both bones together
    const clear = (p: P3, r: number) => {
      const rx = torsoRadiusAt(p.y, l);
      const rz = rx * TORSO_DEPTH * l.b.torsoDepth;
      const need = rx * Math.sqrt(Math.max(0, 1 - (p.z * p.z) / Math.max(1e-6, rz * rz))) + r;
      return rx > 0 && Math.abs(p.z) < rz ? Math.max(0, need - s * p.x) : 0;
    };
    const out = Math.max(clear(E, ARM_R[0] * l.b.limb * 0.75), clear(H, HAND_R * l.b.hand * 0.5) * 0.8);
    E.x += s * out;
    H.x += s * out;
    const fore = H.clone().sub(E).normalize();
    const wrist = H.clone().addScaledVector(fore, -wristBack);
    const axis = v().crossVectors(E.clone().sub(S), H.clone().sub(E));
    if (axis.lengthSq() < 1e-7) axis.set(-1, 0, 0).addScaledVector(fore, fore.x);
    axis.normalize().negate();
    const q = handQuat(E, wrist, null, null, s, new THREE.Quaternion());
    arms[i] = { a: f(S), b: f(E), c: f(wrist), axis: axis.applyQuaternion(R) };
    hands[i] = { p: f(H), wrist: f(wrist), q: R.clone().multiply(q), shape: "relaxed" };
  });
  const L = legLen(l);
  const legs = [] as unknown as [Limb, Limb];
  const feet = [] as unknown as [FootS, FootS];
  [-1, 1].forEach((s, i) => {
    const hx = s * TORSO_R * l.b.torsoWidth * HIP_X;
    const fx = s * TORSO_R * l.b.torsoWidth * FOOT_X;
    const hip = v(hx, l.hipY, 0);
    if (pose.sit) {
      const knee = v(hx * 1.05, l.hipY + 0.005, L * 0.5);
      const sh = (pose.shin?.[i] ?? 0) * D2R;
      const a0 = Math.atan2(0.06, 0.505) + sh;
      const len = Math.hypot(L * 0.505, L * 0.06);
      const ankle = v(hx, knee.y - len * Math.cos(a0), knee.z + len * Math.sin(a0));
      legs[i] = { a: hip, b: knee, c: ankle, axis: v().crossVectors(ankle.clone().sub(hip), v(0, 1, 0.6)).normalize() };
      feet[i] = { ankle, q: euler(-sh / D2R, s * 5) };
      return;
    }
    const sw = walking ? s * Math.sin(ph) * WALK.stride : 0;
    const lift = walking ? Math.max(0, s * Math.cos(ph)) * WALK.lift : 0;
    const ankle = v(fx, ANKLE_Y + lift, sw);
    legs[i] = twoBone(hip, ankle, L * 0.503, L * 0.503, v(s * 0.16, 0, 1));
    feet[i] = { ankle, q: euler(walking ? (lift * 3) / D2R : 0, s * 7) };
  });
  const chin = f(v(0, l.chinY, 0));
  const c = (y: number, z = 0) => f(v(0, y, z));
  return {
    spine, qChest: R, arms, hands, legs, feet, hips: c(l.hipY), headP: chin, headQ: R, squash: 1,
    neck: [c(l.torsoY0 + 0.74 * l.torsoH, -0.006), c(l.torsoY0 + 0.97 * l.torsoH, -0.006), c(l.chinY + 0.02, -0.006), c(l.neckY1 + 0.02, -0.004)],
    head: { nod: (pose.headNod ?? 0) - l.b.stoop * 0.75 + (pose.recline ?? 0) * 0, yaw: pose.headYaw ?? 0, tilt: pose.headTilt ?? 0 },
  };
};
const legacyCache = new Map<string, Skeleton>();
/** the skeleton of any pose, rig or angles, in the character frame before its lean, yaw and height */
export const skeletonOf = (pose: LegacyPose, l: Layout): Skeleton => {
  if (pose.rig) return solveRig(pose, l);
  const key = JSON.stringify([pose, l.b]);
  const hit = legacyCache.get(key);
  if (hit) return hit;
  const sk = legacy(pose, l);
  if (legacyCache.size > 300) legacyCache.clear();
  legacyCache.set(key, sk);
  return sk;
};
/** a joint in the character frame AFTER the lean (still h = 1, before yaw): what IK and framing need */
export const leaned = (p: P3, pose: ArmPose) => p.clone().applyAxisAngle(v(1, 0, 0), (pose.lean ?? 0) * D2R);
/** the head's center (its widest row) in the character frame */
export const headCenter = (sk: Skeleton, l: Layout) => {
  const q = sk.headQ.clone().multiply(euler(sk.head.nod, sk.head.yaw, sk.head.tilt));
  return sk.headP.clone().add(v(0, HEAD_BOT * HEAD_HW * l.b.headScale, 0).applyQuaternion(q));
};

/** swap left and right */
export const mirrorRig = (r: Rig): Rig => ({
  ...r,
  root: r.root && { ...r.root, yaw: -(r.root.yaw ?? 0), roll: -(r.root.roll ?? 0), p: r.root.p && [-r.root.p[0], r.root.p[1], r.root.p[2]] },
  pelvis: r.pelvis && { ...r.pelvis, yaw: -(r.pelvis.yaw ?? 0), roll: -(r.pelvis.roll ?? 0), p: r.pelvis.p && [-r.pelvis.p[0], r.pelvis.p[1], r.pelvis.p[2]] },
  spine: r.spine && { ...r.spine, twist: -(r.spine.twist ?? 0), side: -(r.spine.side ?? 0) },
  shrug: Array.isArray(r.shrug) ? [r.shrug[1], r.shrug[0]] : r.shrug,
  head: r.head && { ...r.head, yaw: -(r.head.yaw ?? 0), tilt: -(r.head.tilt ?? 0) },
  armL: r.armR,
  armR: r.armL,
  legL: r.legR,
  legR: r.legL,
});
/** sleeve radius helper for props that must clear an arm */
export const sleeveR = (l: Layout) => ARM_R[0] * l.b.limb;
