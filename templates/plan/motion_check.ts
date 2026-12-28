// what the pictures cannot show: does a recorded movement sink into the floor, slide its feet or jump? Run by plan/motion_check.mjs
import * as THREE from "three";
import { layoutOf } from "../src/inkbeat/char/skeleton";
import { skeletonOf, headCenter } from "../src/inkbeat/char/body";
import { motionOf, type MotionClip } from "../src/inkbeat/char/motion";
import { torsoRadiusAt } from "../src/inkbeat/char/skeleton";
import { HEAD_HW, TORSO_DEPTH, ANKLE_Y } from "../src/inkbeat/char/family";
export const check = (c: MotionClip, o: any = {}) => {
  const l = layoutOf(), m = motionOf(c), n = Math.floor(m.len * 30), low = { torso: 9, head: 9, hand: 9, foot: 9 } as Record<string, number>, at: Record<string, number> = {}; let slide = 0, stand = 0, worst = 0, jump = 0, jumpAt = 0, who = ""; const J: string[] = []; const NM = ["head", "hips", "handL", "handR", "elbowL", "elbowR", "kneeL", "kneeR", "footL", "footR"]; const P: any[] = [];
  const put = (k: string, y: number, t: number) => { if (y < low[k]) { low[k] = y; at[k] = t; } };
  for (let i = 0; i <= n; i++) {
    const t = i / 30, sk = skeletonOf({ rig: m(t, o) } as any, l);
    for (const s of sk.spine.slice(1)) { const r = torsoRadiusAt(l.torsoY0 + s.t * l.torsoH, l), d = r * TORSO_DEPTH * l.b.torsoDepth, x = new THREE.Vector3(1, 0, 0).applyQuaternion(s.q), z = new THREE.Vector3(0, 0, 1).applyQuaternion(s.q); put("torso", s.p.y - Math.hypot(x.y * r, z.y * d), t); }
    put("head", headCenter(sk, l).y - HEAD_HW * l.b.headScale, t); sk.hands.forEach((h) => put("hand", h.p.y - 0.02, t));
    const feet = sk.feet.map((f) => { const b = new THREE.Vector3(0, -ANKLE_Y, 0.05).applyQuaternion(f.q).add(f.ankle), h = new THREE.Vector3(0, -ANKLE_Y, -0.03).applyQuaternion(f.q).add(f.ankle); put("foot", Math.min(b.y, h.y), t); return { b, a: f.ankle }; });
    const pts = [headCenter(sk, l), sk.hips, ...sk.hands.map((h) => h.p), ...sk.arms.map((a) => a.b), ...sk.legs.map((a) => a.b), ...sk.feet.map((f) => f.ankle)].map((p) => p.clone()); P.push(pts);
    if (i > 1) pts.forEach((p, k) => { const j = p.clone().add(P[i - 2][k]).addScaledVector(P[i - 1][k], -2).length(); if (j > 0.05) J.push(`${NM[k]} ${(j * 170).toFixed(0)}@${t.toFixed(2)}`); if (j > jump) { jump = j; jumpAt = t; who = NM[k]; } });
    if (i) feet.forEach((f, k) => { const q = (P as any).feet[k], src = c.f[Math.min(c.f.length - 1, i)], a0 = c.f[i - 1]; const w = (r: number[]) => [r[0] + r[26 + 8 * k], r[27 + 8 * k], r[2] + r[28 + 8 * k]], A = w(a0), B = w(src); if (B[1] < 0.07 && Math.hypot(B[0] - A[0], B[2] - A[2]) < 0.012) { const d = Math.hypot(f.a.x - q.a.x, f.a.z - q.a.z); slide += d; stand++; worst = Math.max(worst, d); } });
    (P as any).feet = feet;
  }
  const cm = (x: number) => +(x * 170).toFixed(1); return { clip: c.name, seconds: +m.len.toFixed(1), lowest_cm: Object.fromEntries(Object.entries(low).map(([k, v]) => [k, `${cm(v)} @${at[k]?.toFixed(1)}`])), foot_slide_cm_a_second: cm(slide / Math.max(1, stand) * 30), worst_step_cm: cm(worst), jump_cm: `${cm(jump)} @${jumpAt.toFixed(1)} ${who}`, jumps: J.length, list: J.slice(0, 8).join(", ") };
};
