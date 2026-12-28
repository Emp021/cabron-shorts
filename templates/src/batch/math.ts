// Small vector math and the exact place of a character's head, shared by every Short made with src/batch/engine.tsx.
import * as THREE from "three";
import type { CharacterSpec } from "../inkbeat/char/Character3D";
import { skeletonOf } from "../inkbeat/char/body";
import type { Rig, RigBlend } from "../inkbeat/char/body";
import { HEAD_BOT, HEAD_HW, HEAD_ROLL } from "../inkbeat/char/family";
import { layoutOf } from "../inkbeat/char/skeleton";
import type { V3 } from "../inkbeat/types";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); };
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const mixV = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const D2R = Math.PI / 180;

/** a person in the world: who, where the feet stand, which way (radians), and the pose */
export type Who = { spec: CharacterSpec; p: V3; yaw: number; rig: Rig | RigBlend };
const strHash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
export type HeadFrame = { pos: V3; q: THREE.Quaternion; s: number };
/** the exact place of a character's head (the same chain as Character3D): head-local units, +z = the face, +y = the crown */
export const headFrame = (w: Who): HeadFrame => {
  const l = layoutOf(w.spec.build), sk = skeletonOf({ rig: w.rig }, l), hs = l.b.headScale, h = w.spec.height;
  const rs = strHash(String(w.spec.look.seed) + "roll") * 2 - 1, roll = Math.sign(rs || 1) * (HEAD_ROLL[0] + (HEAD_ROLL[1] - HEAD_ROLL[0]) * Math.abs(rs));
  const m = new THREE.Matrix4().makeTranslation(...w.p).multiply(new THREE.Matrix4().makeRotationY(w.yaw)).multiply(new THREE.Matrix4().makeScale(h, h, h))
    .multiply(new THREE.Matrix4().compose(sk.headP.clone(), sk.headQ.clone(), new THREE.Vector3(1, 1, 1))).multiply(new THREE.Matrix4().makeRotationY(sk.head.yaw * D2R))
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(sk.head.nod * D2R, 0, -(sk.head.tilt + roll) * D2R))).multiply(new THREE.Matrix4().makeTranslation(0, HEAD_BOT * HEAD_HW * hs, 0)).multiply(new THREE.Matrix4().makeScale(hs, hs, hs));
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s);
  return { pos: [p.x, p.y, p.z], q, s: s.x };
};
export const headToWorld = (f: HeadFrame, v: V3): V3 => { const p = new THREE.Vector3(...v).multiplyScalar(f.s).applyQuaternion(f.q); return add(f.pos, [p.x, p.y, p.z]); };
