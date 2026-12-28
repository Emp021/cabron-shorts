// Real human movement (plan/motion.py turns a studio recording into a clip). A clip is a rig like any other: give it to a character, blend it
// with MOVES, and lay a reach() over it, so the hand holds its prop while the body slips on the banana.
//   const slip = motionOf(BANANA);
//   rig: slip(t - T_SLIP, { speed: 1.1 })                                 before 0 the first pose holds, after the end the last one
//   rig: slip(t, { loop: [0.4, 1.5], stay: true })                        a walk on the spot between two like poses; stay = no travelling
import type { Rig } from "./body";

export type MotionClip = { fps: number; name: string; /** half the hips' width in leg lengths */ w: number; f: number[][] };
export type MotionOpts = { speed?: number; from?: number; to?: number; loop?: [number, number]; stay?: boolean; mirror?: boolean; /** 1 = as recorded; 1.2 = bigger arms and leaning */ more?: number };
type Four = [number, number, number, number];
type Three = [number, number, number];
export type RawPose = { w: number; h: Three; qP: Four; qS: Four; head: Three; hands: { rel: Three; pole: Three }[]; feet: { a: Three; knee: Three; pitch: number; yaw: number }[] };

const nl = (a: number[], b: number[], i: number, n: number, u: number) => { const s = n === 4 && a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -1 : 1, r: number[] = []; let l = 0; for (let k = 0; k < n; k++) { r.push(a[i + k] * (1 - u) + s * b[i + k] * u); l += r[k] * r[k]; } if (n === 4) { l = Math.sqrt(l); return r.map((x) => x / l); } return r; };

export const motionOf = (c: MotionClip) => {
  const N = c.f.length, len = (N - 1) / c.fps;
  const row = (t: number) => { const x = Math.min(N - 1, Math.max(0, t * c.fps)), i = Math.min(N - 2, Math.floor(x)); return { a: c.f[i], b: c.f[i + 1], u: x - i }; };
  const at = (t: number, o: MotionOpts, off: Three = [0, 0, 0]): RawPose => {
    const { a, b, u } = row(t), g = (i: number, n: number) => nl(a, b, i, n, u), h = g(0, 3) as Three, h0 = c.f[0];
    const dx = off[0] - (o.stay ? h[0] - h0[0] : 0), dz = off[2] - (o.stay ? h[2] - h0[2] : 0);
    const p: RawPose = { w: c.w, h: [h[0] + dx, h[1], h[2] + dz], qP: g(3, 4) as Four, qS: g(7, 4) as Four, head: g(11, 3) as Three, hands: [0, 1].map((i) => ({ rel: g(14 + 6 * i, 3) as Three, pole: g(17 + 6 * i, 3) as Three })), feet: [0, 1].map((i) => { const q = g(26 + 8 * i, 8); return { a: [q[0] + dx, q[1], q[2] + dz] as Three, knee: q.slice(3, 6) as Three, pitch: q[6], yaw: q[7] }; }) };
    if (o.mirror) { const m = (v: Three): Three => [-v[0], v[1], v[2]], q = (v: Four): Four => [v[0], -v[1], -v[2], v[3]]; return { w: p.w, h: m(p.h), qP: q(p.qP), qS: q(p.qS), head: [p.head[0], -p.head[1], -p.head[2]], hands: [p.hands[1], p.hands[0]].map((x) => ({ rel: m(x.rel), pole: m(x.pole) })), feet: [p.feet[1], p.feet[0]].map((x) => ({ a: m(x.a), knee: m(x.knee), pitch: x.pitch, yaw: -x.yaw })) }; }
    return p;
  };
  const f = (t: number, o: MotionOpts = {}): Rig => {
    let x = t * (o.speed ?? 1) + (o.from ?? 0), off: Three = [0, 0, 0]; x = Math.max(o.from ?? 0, Math.min(o.to ?? len, x));
    if (o.loop && t * (o.speed ?? 1) + (o.from ?? 0) > o.loop[0]) { const [l0, l1] = o.loop, y = t * (o.speed ?? 1) + (o.from ?? 0) - l0, n = Math.floor(y / (l1 - l0)); x = l0 + (y - n * (l1 - l0)); const A = row(l0), B = row(l1), d = (i: number) => (B.a[i] * (1 - B.u) + B.b[i] * B.u) - (A.a[i] * (1 - A.u) + A.b[i] * A.u); off = [n * d(0), 0, n * d(2)]; }
    return { raw: at(x, o, off), rawMore: o.more };
  };
  return Object.assign(f, { len, clip: c });
};
