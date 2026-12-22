// Keeps people and things out of each other, as pure functions of their inputs (a physics engine steps through time, so
// render tabs that draw frames out of order would disagree). Give it the solid things of the set as blocks:
//   const BLOCKS: Block[] = [{ x: 2, z: 0, w: 1.2, d: 0.6, y1: 0.75 }, { x: 0, z: 3, round: 0.3 }];
//   const path = walkPath([[-3, 0, 0], [3, 0, 0]], BLOCKS);               // walks AROUND the table
//   const { p, yaw } = path.at(1.2 * t);                                  // metres walked -> place and heading
//   hand = stopAt(shoulder, target, BLOCKS);                              // the palm lands ON the wall, not in it
import type { V3 } from "../types";

/** a solid thing: a box w (x) by d (z) turned by yaw, or `round` = a radius; from y0 to y1 (default 0 to 2.5) */
export type Block = { x: number; z: number; w?: number; d?: number; round?: number; yaw?: number; y0?: number; y1?: number; what?: string };
type P2 = [number, number];
/** room a walking adult needs to each side, swinging arms included (measured: walk 0.37 m, run 0.31 m; a tiptoe with the arms out needs 0.48) */
export const BODY_R = 0.42;

const toLocal = (b: Block, x: number, z: number): P2 => {
  const c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0);
  const dx = x - b.x, dz = z - b.z;
  return [dx * c - dz * s, dx * s + dz * c];
};
const toWorld = (b: Block, x: number, z: number): P2 => {
  const c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0);
  return [b.x + x * c + z * s, b.z - x * s + z * c];
};
const half = (b: Block): P2 => (b.round !== undefined ? [b.round, b.round] : [(b.w ?? 0) / 2, (b.d ?? 0) / 2]);
/** how far a point is inside a block grown by r (0 or less = outside) */
const depth = (b: Block, x: number, z: number, r: number) => {
  if (b.round !== undefined) return b.round + r - Math.hypot(x - b.x, z - b.z);
  const [lx, lz] = toLocal(b, x, z);
  const [hx, hz] = half(b);
  return Math.min(hx + r - Math.abs(lx), hz + r - Math.abs(lz));
};
const inTheWay = (b: Block, y: number, h: number) => (b.y0 ?? 0) < y + h && (b.y1 ?? 2.5) > y + 0.12;

/** the nearest free place to stand: pushes a point out of every block (r = the body's radius) */
export const keepOut = (p: V3, blocks: Block[], r = BODY_R, height = 1.8): V3 => {
  let [x, , z] = p;
  const near = blocks.filter((b) => inTheWay(b, p[1], height));
  for (let n = 0; n < 12; n++) {
    let moved = false;
    for (const b of near) {
      const e = depth(b, x, z, r);
      if (e <= 1e-6) continue;
      moved = true;
      if (b.round !== undefined) {
        const d = Math.hypot(x - b.x, z - b.z);
        const k = (b.round + r + 1e-4) / Math.max(d, 1e-6);
        [x, z] = d < 1e-6 ? [b.x + b.round + r, b.z] : [b.x + (x - b.x) * k, b.z + (z - b.z) * k];
      } else {
        const [lx, lz] = toLocal(b, x, z);
        const [hx, hz] = half(b);
        const ex = hx + r + 1e-4, ez = hz + r + 1e-4;
        [x, z] = ex - Math.abs(lx) < ez - Math.abs(lz) ? toWorld(b, Math.sign(lx || 1) * ex, lz) : toWorld(b, lx, Math.sign(lz || 1) * ez);
      }
    }
    if (!moved) return [x, p[1], z];
  }
  throw new Error(`keepOut: no free place near ${p.map((q) => q.toFixed(2)).join(", ")} (the blocks overlap or leave a gap under ${(2 * r).toFixed(2)} m)`);
};

const clear = (a: P2, b: P2, blocks: Block[], r: number) => {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04));
  for (let i = 0; i <= n; i++) for (const q of blocks) if (depth(q, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, r) > 1e-3) return false;
  return true;
};
export type WalkPath = { length: number; points: V3[]; at: (metres: number) => { p: V3; yaw: number } };
/** the shortest walk through the points that goes around every block, corners rounded. Drive a gait from the same metres:
 *  pose={{ rig: MOVES.walk(gaitPhase("walk", metres, height, build)) }}. Throws when a point is blocked or there is no way */
export const walkPath = (stops: V3[], blocks: Block[], o: { r?: number; height?: number; turn?: number } = {}): WalkPath => {
  const r = o.r ?? BODY_R;
  const y = stops[0][1];
  const solid = blocks.filter((b) => inTheWay(b, y, o.height ?? 1.8));
  for (const s of stops) for (const b of solid) if (depth(b, s[0], s[2], r) > 1e-3) throw new Error(`walkPath: the stop ${s.map((q) => q.toFixed(2)).join(", ")} is inside ${b.what ?? "a block"} at ${b.x.toFixed(2)}, ${b.z.toFixed(2)} (needs ${r} m of room; try keepOut)`);
  const g = r + 0.02;
  const corners: P2[] = [];
  for (const b of solid) {
    const [hx, hz] = half(b);
    if (b.round !== undefined) for (let i = 0; i < 12; i++) corners.push(toWorld(b, ((hx + g) / Math.cos(Math.PI / 12)) * Math.cos((i * Math.PI) / 6), ((hx + g) / Math.cos(Math.PI / 12)) * Math.sin((i * Math.PI) / 6)));
    else for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) corners.push(toWorld(b, sx * (hx + g), sz * (hz + g)));
  }
  const free = corners.filter((c) => solid.every((b) => depth(b, c[0], c[1], r) <= 1e-3));
  const line: P2[] = [[stops[0][0], stops[0][2]]];
  for (let i = 0; i + 1 < stops.length; i++) {
    const nodes: P2[] = [[stops[i][0], stops[i][2]], [stops[i + 1][0], stops[i + 1][2]], ...free];
    const cost = nodes.map((_, j) => (j ? Infinity : 0));
    const from = nodes.map(() => -1);
    const done = nodes.map(() => false);
    for (;;) {
      let k = -1;
      for (let j = 0; j < nodes.length; j++) if (!done[j] && cost[j] < Infinity && (k < 0 || cost[j] < cost[k])) k = j;
      if (k < 0 || k === 1) break;
      done[k] = true;
      for (let j = 0; j < nodes.length; j++) {
        const d = cost[k] + Math.hypot(nodes[j][0] - nodes[k][0], nodes[j][1] - nodes[k][1]);
        if (!done[j] && d < cost[j] - 1e-9 && clear(nodes[k], nodes[j], solid, r)) { cost[j] = d; from[j] = k; }
      }
    }
    if (cost[1] === Infinity) throw new Error(`walkPath: no way from stop ${i + 1} to stop ${i + 2} that leaves ${r} m on each side`);
    const leg: P2[] = [];
    for (let j = 1; j > 0; j = from[j]) leg.unshift(nodes[j]);
    line.push(...leg);
  }
  // round the corners, but never into a block
  const pts: P2[] = [line[0]];
  for (let i = 1; i + 1 < line.length; i++) {
    const [a, c, b] = [line[i - 1], line[i], line[i + 1]];
    const la = Math.hypot(a[0] - c[0], a[1] - c[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]);
    for (let L = Math.min(o.turn ?? 0.45, la * 0.45, lb * 0.45); ; L *= 0.6) {
      const p: P2 = [c[0] + ((a[0] - c[0]) * L) / (la || 1), c[1] + ((a[1] - c[1]) * L) / (la || 1)];
      const q: P2 = [c[0] + ((b[0] - c[0]) * L) / (lb || 1), c[1] + ((b[1] - c[1]) * L) / (lb || 1)];
      const arc = Array.from({ length: 9 }, (_, j): P2 => { const u = j / 8, w = 1 - u; return [w * w * p[0] + 2 * w * u * c[0] + u * u * q[0], w * w * p[1] + 2 * w * u * c[1] + u * u * q[1]]; });
      if (L < 0.02) { pts.push(c); break; }
      if (arc.every((x) => solid.every((k) => depth(k, x[0], x[1], r - 0.02) <= 0))) { pts.push(...arc); break; }
    }
  }
  pts.push(line[line.length - 1]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = cum[cum.length - 1];
  const place = (m: number): P2 => {
    const s = Math.min(length, Math.max(0, m));
    let i = 1;
    while (i < pts.length - 1 && cum[i] < s) i++;
    const u = (s - cum[i - 1]) / Math.max(1e-9, cum[i] - cum[i - 1]);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
  };
  return {
    length,
    points: pts.map((p): V3 => [p[0], y, p[1]]),
    at: (m) => {
      const p = place(m);
      const c = Math.min(Math.max(0, length - 0.2), Math.max(Math.min(0.2, length), m)); // the heading turns over 40 cm, not at once
      const a = place(c - 0.2), b = place(c + 0.2);
      return { p: [p[0], y, p[1]], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    },
  };
};

/** the last free point on the way from -> to: a hand, a thrown ball or a camera stops `gap` before the surface */
export const stopAt = (from: V3, to: V3, blocks: Block[], gap = 0.03): V3 => {
  const L = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const n = Math.max(1, Math.ceil(L / 0.004));
  let last = from;
  for (let i = 0; i <= n; i++) {
    const p = [0, 1, 2].map((k) => from[k] + ((to[k] - from[k]) * i) / n) as V3;
    if (blocks.some((b) => p[1] > (b.y0 ?? 0) - gap && p[1] < (b.y1 ?? 2.5) + gap && depth(b, p[0], p[2], gap) > 0)) return last;
    last = p;
  }
  return to;
};
