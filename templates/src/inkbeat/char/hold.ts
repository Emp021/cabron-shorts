// A hand that finds its own hold on ANY object (idea and distance maths from the POV skill's autogrip.ts, made for our three thick fingers).
// Say what the object is made of and from where the hand comes; the palm moves in until it touches, every finger closes until it lies on the thing,
// the thumb looks for the place opposite. The object hangs on the hand, so it can never drift out of it.
//   const CUP: Held = { solids: [{ cyl: [0.04, 0.05] }], hold: { from: [1, 0, 0], thumb: [0, 1, 0] }, node: <MyCup /> };   metres, the object's own frame
//   <Man ... holds={{ R: CUP }} />      the hand's direction still comes from the pose: reach(w, "R", target, holdDirs(CUP.hold, "R")) keeps the object upright
import * as THREE from "three";
import type React from "react";
import { FINGER_R, fingerPts, PALM, THUMB_R, thumbPts } from "./bodyGeo";
import type { ShapeDef } from "./bodyGeo";

export type V = [number, number, number];
/** half sizes / radius and half height along y (a second radius = the top's) / a ball / a ring round z: its radius and its tube's. ghost: the hand ignores it */
export type Solid = ({ box: V } | { cyl: [number, number] | [number, number, number] } | { ball: number } | { ring: [number, number] }) & { at?: V; rot?: V; ghost?: boolean };
export type Hold = { /** where on the object the hand sits */ at?: V; /** the side of the object the palm is on */ from: V; /** where the thumb's side of the hand points: [0,1,0] = a fist round a cup */ thumb: V; /** only finger tips and thumb (a key, a photo, a pen) */ pinch?: boolean };
export type Held = { solids: Solid[]; hold: Hold; node?: React.ReactNode };
export type Fit = { def: ShapeDef; /** object frame (metres) -> hand units */ m: THREE.Matrix4; /** air between each finger, the thumb and the thing, in hand units: about 0 = lies on it */ air: number[]; id: string };

const D = Math.PI / 180, dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a: V): V => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const prim = (s: Solid, x: number, y: number, z: number): number => {
  if ("ball" in s) return Math.hypot(x, y, z) - s.ball;
  if ("ring" in s) return Math.hypot(Math.hypot(x, y) - s.ring[0], z) - s.ring[1];
  if ("box" in s) { const a = Math.abs(x) - s.box[0], b = Math.abs(y) - s.box[1], c = Math.abs(z) - s.box[2]; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c)); }
  const [r1, h] = s.cyl, r2 = s.cyl[2] ?? r1, q = Math.hypot(x, z), a = q - (r1 + ((r2 - r1) * Math.min(h, Math.max(-h, y)) + (r2 - r1) * h) / (2 * h)), b = Math.abs(y) - h;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b));
};
const matOf = (s: Solid) => new THREE.Matrix4().compose(new THREE.Vector3(...(s.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...((s.rot ?? [0, 0, 0]).map((x) => x * D) as V))), new THREE.Vector3(1, 1, 1));
/** metres from a point to the object: + outside, - inside */
export const fieldOf = (solids: Solid[]) => { const q = solids.filter((s) => !s.ghost).map((s) => ({ s, e: matOf(s).invert().elements })); return (p: V) => { let d = 9; for (const { s, e } of q) d = Math.min(d, prim(s, e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14])); return d; }; };
/** a hold is described for the RIGHT hand; the left one takes the thing in the mirror */
const sided = (h: Hold, side: "L" | "R"): Hold => { const f = (v: V): V => [-v[0], v[1], v[2]]; return side === "R" ? h : { ...h, from: f(h.from), thumb: f(h.thumb), at: h.at && f(h.at) }; };
/** the hand's axes in the object's frame: out of the palm, toward the thumb, toward the finger tips */
const axes = (h: Hold, side: "L" | "R") => { const z = unit(h.from).map((q) => -q) as V, th = unit(add(h.thumb, z, -dot(h.thumb, z))), y = cross(z, th).map((q) => q * (side === "L" ? 1 : -1)) as V; return { z, th, y }; };
/** palm and finger directions that keep the object the way it was described: use them in reach(); yaw = the object's turn against the BODY, in degrees */
export const holdDirs = (h: Hold, side: "L" | "R", yaw = 0) => { const { z, y } = axes(sided(h, side), side), flip = side === "L" ? -1 : 1, c = Math.cos(yaw * D), s = Math.sin(yaw * D), r = (v: V): V => [flip * (v[0] * c + v[2] * s), v[1], v[2] * c - v[0] * s];   // the rig mirrors x for the left arm
  return { palm: r(z), fingers: r(y), shape: "grip" as const }; };

const cache = new Map<string, Fit>(), GAP = 0.004;
/** unitM: metres of one hand unit (HAND_R x hand size x body height) */
export const fitHold = (held: Pick<Held, "solids" | "hold">, side: "L" | "R", unitM: number): Fit => {
  const id = JSON.stringify([held.solids, held.hold, side, Math.round(unitM * 1e5)]), hit = cache.get(id); if (hit) return hit;
  const h = sided(held.hold, side), { z, th, y } = axes(h, side), at = h.at ?? [0, 0, 0], F = fieldOf(held.solids), pinch = !!h.pinch;
  // canonical hand: thumb at +x, fingers +y, the thing in front of the palm at +z; (cy, cz) = where the hold point sits in it
  const cx = pinch ? 0.42 : 0;                                                  // a pinched thing sits under the index finger, not under the middle one
  const field = (cy: number, cz: number) => (p: V) => { const a = (p[0] - cx) * unitM, b = (p[1] - cy) * unitM, c = (p[2] - cz) * unitM; return F([at[0] + th[0] * a + y[0] * b + z[0] * c, at[1] + th[1] * a + y[1] * b + z[1] * c, at[2] + th[2] * a + y[2] * b + z[2] * c]) / unitM; };
  let best: { s: number; def: ShapeDef; cy: number; cz: number; air: number[] } | null = null;
  const chainAir = (p: V[], r: number[], f: (q: V) => number, from = 2) => { let m = 9; for (let i = from; i < p.length; i++) m = Math.min(m, f(p[i]) - r[i]); return m; };
  for (const cy of pinch ? [0.75, 0.9, 1.05] : [-0.5, -0.3, -0.1, 0.1]) {
    let cz = 4; const f = (p: V) => field(cy, cz)(p);
    if (pinch) cz = 0.95; else for (let n = 0; n < 80; n++) { const g = field(cy, cz), m = Math.min(...PALM.map((q) => g(q))); if (m <= GAP || cz < -1) break; cz -= Math.max(0.002, m - GAP); }
    const curl: V[] = [], air: number[] = [], chains: { p: V[]; r: number[] }[] = [];
    for (let i = 0; i < 3; i++) {
      const top: V = pinch ? [[52, 56, 22], [46, 52, 24], [56, 60, 26]][i] as V : [90, 100, 54], pace: V = pinch ? [1, 1, 0.45] : [1, 1.12, 0.6], a: V = [0, 0, 0]; let free = 0;
      const ch = (q: V) => fingerPts(i, q, pinch ? 5 : 1) as V[], r = FINGER_R(i);
      for (let n = 0; n < 200 && free < 3; n++) {
        const b = a.map((x, j) => (j < free ? x : Math.min(top[j], x + 1.5 * pace[j]))) as V; if (b.every((x, j) => x === a[j])) break;
        const p = ch(b); let hitAt = -1; for (let k = 2; k < p.length; k++) if (f(p[k]) - r[k] < GAP) { hitAt = k; break; }
        if (hitAt < 0) { a.splice(0, 3, ...b); continue; }
        free = Math.max(free + 1, Math.min(3, Math.ceil(hitAt / 4)));      // the bone that touches stops, and those before it; the rest goes on closing
      }
      curl.push([...a] as V); const p = ch(a); chains.push({ p, r }); air.push(chainAir(p, r, f));
    }
    let tb: { s: number; T: ShapeDef["thumb"]; g: number } | null = null;
    for (let out = -16; out <= 64; out += 10) for (let fwd = 6; fwd <= 96; fwd += 9) for (const c of [-6, 14, 34, 54]) {
      const p = thumbPts({ out, fwd, curl: c }) as V[], tip = p[p.length - 1]; let m = 9, o = 9; for (let k = 3; k < p.length; k++) { m = Math.min(m, f(p[k]) - THUMB_R(k)); for (const q of chains) for (let j = 3; j < q.p.length; j += 2) o = Math.min(o, Math.hypot(p[k][0] - q.p[j][0], p[k][1] - q.p[j][1], p[k][2] - q.p[j][2]) - THUMB_R(k) - q.r[j]); }
      if (m < -0.03 || o < -0.16) continue;                                 // through the thing, or through the fingers
      const t = f(tip) - THUMB_R(9), s = -Math.abs(t - GAP) * 3 - Math.max(0, m) * 2 + tip[2] * 0.5 - Math.abs(tip[0]) * 0.25 - Math.max(0, -o) * 2;
      if (!tb || s > tb.s) tb = { s, T: { out, fwd, curl: c }, g: m };
    }
    if (!tb) tb = { s: -9, T: { out: 62, fwd: 10, curl: 6 }, g: 9 };        // no room for the thumb: it stays out, beside the thing
    const s = -air.reduce((q, x) => q + Math.min(1, Math.max(0, x)), 0) * 2 + tb.s; if (!best || s > best.s) best = { s, def: { curl, spread: pinch ? 5 : 1, thumb: tb.T }, cy, cz, air: [...air, tb.g] };
  }
  const b = best!, k = 1 / unitM, X = th.map((q) => q * (side === "L" ? 1 : -1)) as V, m = new THREE.Matrix4().set(X[0] * k, X[1] * k, X[2] * k, -dot(X, at) * k + cx * (side === "L" ? 1 : -1), y[0] * k, y[1] * k, y[2] * k, b.cy - dot(y, at) * k, z[0] * k, z[1] * k, z[2] * k, b.cz - dot(z, at) * k, 0, 0, 0, 1);
  const o: Fit = { def: b.def, m, air: b.air, id }; cache.set(id, o); return o;
};
