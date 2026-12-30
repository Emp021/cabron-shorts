// The movement library: every pose and gait is a function returning a Rig (body.ts), so it fits any build and blends
// with any other. Gaits take a PHASE in radians (one full cycle = 2π = two steps); drive it from the distance walked so
// planted feet never slide:   const ph = gaitPhase("run", distance, height, build)
//   <Character3D pose={{ rig: MOVES.run(ph) }} />            one gait
//   <Character3D pose={{ rig: act(t, [[0, MOVES.stand()], [1.2, MOVES.crouch(), 0.35], [2, MOVES.jump(0.4), 0.2]]) }} />
import { ANKLE_Y } from "./family";
import type { Build } from "./family";
import type { ArmRig, LegRig, Rig, RigBlend, Vec } from "./body";
import { layoutOf } from "./skeleton";

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const frac = (x: number) => x - Math.floor(x);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

// ------------------------------------------------------------------ gaits
/** ground covered by one full cycle (two steps), in leg lengths */
export const STRIDE = { walk: 1.5, run: 3.3, sneak: 1.15, march: 1.35, tired: 1.05, crawl: 0.92, waddle: 0.8, limp: 1.1, tiptoe: 0.7 } as const;
export type Gait = keyof typeof STRIDE;
/** the phase after walking `distance` world units: feet stay planted at any speed */
export const gaitPhase = (g: Gait, distance: number, height = 1.7, build?: Partial<Build>) => {
  const l = layoutOf(build);
  return (distance / (STRIDE[g] * (l.hipY - ANKLE_Y) * height)) * TAU;
};
/** cycles per second at a speed (keep it under ~2.6 or the legs strobe) */
export const gaitRate = (g: Gait, speed: number, height = 1.7, build?: Partial<Build>) => gaitPhase(g, speed, height, build) / TAU;

type GaitDef = { stride: number; duty: number; lift: number; kick: number; heel: number; toe: number; wide: number; z0?: number };
/** one leg: planted for `duty` of the cycle (moving back exactly at ground speed), then lifted and swung forward */
const stepLeg = (ph: number, off: number, d: GaitDef): LegRig => {
  const c = frac(ph / TAU + off);
  const half = (d.stride * d.duty) / 2;
  const z0 = d.z0 ?? 0;
  if (c < d.duty) {
    const u = c / d.duty;
    // heel strike (toe up) → flat → the heel peels off
    return { p: [d.wide, 0, z0 + half - 2 * half * u], pitch: -d.toe * (1 - ss(0, 0.2, u)) + d.heel * ss(0.6, 1, u), yaw: 5 };
  }
  const u = (c - d.duty) / (1 - d.duty);
  const back = sin(Math.PI * clamp(u * 1.5)); // the trailing heel kicks up first
  const z = mix(-half, half, ss(0, 1, u));
  return { p: [d.wide, d.lift * sin(Math.PI * u) + d.kick * back * (1 - ss(0.4, 0.9, u)), z0 + z], pitch: mix(d.heel + 34 * back * (d.kick > 0.1 ? 1 : 0.35), -d.toe, ss(0.15, 0.9, u)), yaw: 5 };
};
/** + when the L foot leads */
const swing = (ph: number, duty: number) => cos(ph - Math.PI * duty);

const walk = (ph: number, o: { energy?: number } = {}): Rig => {
  const e = o.energy ?? 1;
  const d: GaitDef = { stride: STRIDE.walk, duty: 0.6, lift: 0.09, kick: 0.05, heel: 32, toe: 16, wide: 0.72 };
  const s = swing(ph, d.duty);
  const arm = (k: number): ArmRig => ({ p: [0.2, -0.9 + 0.07 * Math.max(0, k), 0.1 + 0.42 * k * e], shape: "relaxed" });
  return {
    pelvis: { p: [0.045 * sin(ph - 0.6), -0.055 + 0.025 * cos(2 * (ph - Math.PI * 0.6)) * -1, 0], pitch: 3, yaw: 8 * s * e, roll: 3 * sin(ph - 0.6) },
    spine: { pitch: 2, twist: -15 * s * e, side: -3 * sin(ph - 0.6) },
    head: { nod: 1.5 * cos(2 * ph), level: 0.95 },
    armL: arm(-s),
    armR: arm(s),
    legL: stepLeg(ph, 0, d),
    legR: stepLeg(ph, 0.5, d),
  };
};
const run = (ph: number, o: { lean?: number } = {}): Rig => {
  const d: GaitDef = { stride: STRIDE.run, duty: 0.32, lift: 0.2, kick: 0.34, heel: 42, toe: 8, wide: 0.55, z0: -0.06 };
  const s = swing(ph, d.duty);
  const lean = o.lean ?? 17;
  // elbows locked near 90°, the fist from hip to chin
  const arm = (k: number): ArmRig => ({ p: [0.12 - 0.12 * Math.max(0, k), -0.52 + 0.4 * Math.max(0, k) + 0.1 * Math.max(0, -k), 0.16 + 0.42 * k], pole: [0.35, -0.55, -0.9], shape: "fist" });
  return {
    pelvis: { p: [0, -0.1 + 0.075 * cos(2 * (ph - Math.PI * d.duty) - Math.PI), 0], pitch: lean * 0.6, yaw: 11 * s },
    spine: { pitch: lean * 0.5, twist: -26 * s },
    shrug: 0.15,
    head: { level: 0.92, nod: -2 },
    armL: arm(-s),
    armR: arm(s),
    legL: stepLeg(ph, 0, d),
    legR: stepLeg(ph, 0.5, d),
  };
};
const sneak = (ph: number): Rig => {
  const d: GaitDef = { stride: STRIDE.sneak, duty: 0.62, lift: 0.26, kick: 0.06, heel: 30, toe: -14, wide: 0.8 };
  const s = swing(ph, d.duty);
  const arm = (k: number): ArmRig => ({ p: [0.16, -0.2 + 0.1 * k, 0.56 + 0.12 * k], pole: [0.8, -0.7, -0.4], palm: [0, -0.7, 0.7], fingers: [-0.1, 0.35, 0.9], shape: "relaxed" });
  return {
    pelvis: { p: [0.05 * sin(ph - 0.6), -0.3 + 0.04 * sin(2 * ph), -0.06], pitch: 18, yaw: 6 * s },
    spine: { pitch: 26, twist: -8 * s },
    shrug: 0.7,
    head: { level: 0.92, nod: -3, yaw: 14 * sin(ph * 0.5) },
    armL: arm(-s),
    armR: arm(s),
    legL: stepLeg(ph, 0, d),
    legR: stepLeg(ph, 0.5, d),
  };
};
const march = (ph: number): Rig => {
  const d: GaitDef = { stride: STRIDE.march, duty: 0.56, lift: 0.42, kick: 0.0, heel: 20, toe: 4, wide: 0.7 };
  const s = swing(ph, d.duty);
  const arm = (k: number): ArmRig => ({ p: [0.14, -0.66 + 0.5 * Math.max(0, k), 0.05 + 0.62 * k], shape: "fist" });
  return { pelvis: { p: [0, -0.03 + 0.03 * cos(2 * ph), 0], pitch: -3, yaw: 6 * s }, spine: { pitch: -5, twist: -14 * s }, head: { level: 1, nod: -5 }, armL: arm(-s), armR: arm(s), legL: stepLeg(ph, 0, d), legR: stepLeg(ph, 0.5, d) };
};
const tired = (ph: number): Rig => {
  const d: GaitDef = { stride: STRIDE.tired, duty: 0.66, lift: 0.03, kick: 0.02, heel: 18, toe: 2, wide: 0.85 };
  const s = swing(ph, d.duty);
  return {
    pelvis: { p: [0.07 * sin(ph - 0.6), -0.09, 0], pitch: 6, yaw: 5 * s, roll: 4 * sin(ph - 0.6) },
    spine: { pitch: 30, twist: -6 * s, side: -5 * sin(ph - 0.6) },
    head: { level: 0.25, nod: 14 + 5 * cos(2 * ph) },
    armL: { in: "body", p: [0.1, -0.95, 0.12 - 0.14 * s] },
    armR: { in: "body", p: [0.1, -0.95, 0.12 + 0.14 * s] },
    legL: stepLeg(ph, 0, d),
    legR: stepLeg(ph, 0.5, d),
  };
};
const limp = (ph: number): Rig => {
  const r = walk(ph, { energy: 0.5 });
  const d: GaitDef = { stride: STRIDE.limp, duty: 0.62, lift: 0.03, kick: 0, heel: 14, toe: 0, wide: 0.9 };
  const dip = Math.max(0, sin(ph));
  return { ...r, pelvis: { p: [0.08 * dip, -0.07 - 0.07 * dip, 0], roll: -8 * dip, pitch: 6 }, spine: { pitch: 10, side: 8 * dip }, armR: { touch: "thigh", off: [0.1, 0, 0.04], pole: [1, -0.2, -0.4], shape: "flat" }, legL: stepLeg(ph, 0, d), legR: stepLeg(ph, 0.5, d) };
};
const waddle = (ph: number): Rig => {
  const d: GaitDef = { stride: STRIDE.waddle, duty: 0.6, lift: 0.08, kick: 0, heel: 8, toe: 4, wide: 1.4 };
  return { pelvis: { p: [0.12 * sin(ph - 0.6), -0.1, 0], roll: 9 * sin(ph - 0.6) }, spine: { side: -5 * sin(ph - 0.6), pitch: -4 }, head: { level: 0.7 }, armL: { p: [0.72, -0.62, 0.1], shape: "open" }, armR: { p: [0.72, -0.62, 0.1], shape: "open" }, legL: stepLeg(ph, 0, d), legR: stepLeg(ph, 0.5, d) };
};
const tiptoe = (ph: number): Rig => {
  const d: GaitDef = { stride: STRIDE.tiptoe, duty: 0.55, lift: 0.2, kick: 0, heel: 0, toe: 0, wide: 0.6 };
  const up = (g: LegRig): LegRig => ({ ...g, pitch: 48 });
  const arm: ArmRig = { p: [0.42, -0.25, 0.42], palm: [0, -1, 0.2], pole: [1, -0.3, -0.4], shape: "open" };
  return { pelvis: { p: [0.03 * sin(ph), 0.05, 0], pitch: 4 }, spine: { pitch: 6 }, shrug: 0.6, head: { level: 1 }, armL: arm, armR: arm, legL: up(stepLeg(ph, 0, d)), legR: up(stepLeg(ph, 0.5, d)) };
};
/** a true crawl: hands planted flat, knees on the ground, the spine level, opposite hand and knee moving together */
const crawl = (ph: number, o: { low?: number } = {}): Rig => {
  const low = o.low ?? 0;
  const st = STRIDE.crawl;
  const duty = 0.62;
  const limb = (off: number) => {
    const c = frac(ph / TAU + off);
    const half = (st * duty) / 2;
    if (c < duty) return { z: half - (2 * half * c) / duty, up: 0 };
    const u = (c - duty) / (1 - duty);
    return { z: mix(-half, half, ss(0, 1, u)), up: sin(Math.PI * u) };
  };
  const hL = limb(0);
  const hR = limb(0.5);
  const kL = limb(0.5);
  const kR = limb(0);
  const s = hL.z - hR.z;
  const knee = (k: { z: number; up: number }): LegRig => ({ kneeAt: k.z * 0.72, p: [1, 0.05 * k.up, 0], pitch: 80, yaw: 0 });
  const arm = (h: { z: number; up: number }): ArmRig => ({ p: [0.1, 0, 0.1 + h.z * 0.62], ground: 0.12 * h.up, pole: [0.75, 0.1, -0.7], shape: "flat" });
  return {
    // the face looks 35 degrees down: more, and the neck comes out through the chin (over 45). Lift the chest for it and the hands hang in the air (up to
    // 18 cm in one of our Shorts). For a face to the lens put the lens low in front, or take lieFront({ look: 1 })
    pelvis: { p: [0.02 * sin(ph), -0.5, -0.3], pitch: 84 + 4 * low, yaw: 5 * s, roll: 4 * sin(ph) },
    spine: { pitch: -6 + 6 * low, twist: -8 * s },
    head: { level: 0.56 },
    shrug: 0.25,
    armL: arm(hL),
    armR: arm(hR),
    legL: knee(kL),
    legR: knee(kR),
  };
};

// ------------------------------------------------------------------ standing poses
const HANG: ArmRig = { p: [0.17, -0.93, 0.12], shape: "relaxed" };
/** a living stand: weight on one leg, hips and shoulders tilted against each other (never two straight pins) */
const stand = (o: { side?: 1 | -1; relax?: number } = {}): Rig => {
  const k = (o.side ?? 1) * (o.relax ?? 1);
  return {
    pelvis: { p: [0.055 * k, -0.02, 0], roll: 3.5 * k, yaw: -4 * k },
    spine: { side: -5 * k, twist: 5 * k, pitch: 1 },
    head: { tilt: 3 * k },
    armL: { p: [0.17, -0.93, 0.1 + 0.04 * k], shape: "relaxed" },
    armR: { p: [0.17, -0.93, 0.1 - 0.04 * k], shape: "relaxed" },
    legL: k > 0 ? { p: [1.5, 0, 0.13], yaw: 20, knee: [0.4, 0, 1] } : { p: [0.95, 0, -0.02], yaw: 6 },
    legR: k > 0 ? { p: [0.95, 0, -0.02], yaw: 6 } : { p: [1.5, 0, 0.13], yaw: 20, knee: [0.4, 0, 1] },
  };
};
const with_ = (base: Rig, o: Rig): Rig => ({ ...base, ...o });
const WIDE: Pick<Rig, "legL" | "legR"> = { legL: { p: [1.7, 0, 0.02], yaw: 14 }, legR: { p: [1.7, 0, 0.02], yaw: 14 } };

const handsOnHips = (): Rig => with_(stand({ relax: 0.5 }), { ...WIDE, spine: { pitch: -4 }, armL: { touch: "hip", pole: [1, -0.05, -0.35], shape: "flat" }, armR: { touch: "hip", pole: [1, -0.05, -0.35], shape: "flat" } });
const armsCrossed = (): Rig => with_(stand(), { spine: { pitch: -3 }, shrug: 0.15, armL: { p: [-0.66, -0.33, 0.6], pole: [1, -0.55, 0.45], fingers: [-1, 0.25, 0.05], palm: [0, 0, -1], shape: "flat" }, armR: { p: [-0.62, -0.47, 0.74], pole: [1, -0.6, 0.6], fingers: [-1, 0.3, -0.1], palm: [0, 0, -1], shape: "flat" } });
const think = (): Rig => with_(stand(), { spine: { pitch: 5, side: -3 }, head: { tilt: 9, nod: 4 }, armR: { touch: "chin", off: [0.06, -0.03, 0.12], pole: [0.8, -1, 0.7], shape: "point" }, armL: { p: [-0.42, -0.42, 0.52], pole: [0.9, -0.7, 0], palm: [0, 1, 0], shape: "flat" } });
const point = (dir: Vec = [0.35, 0.05, 1]): Rig => {
  const n = Math.hypot(...dir);
  return with_(stand({ side: -1 }), { spine: { twist: -14, pitch: 4 }, armR: { in: "body", p: [(dir[0] / n) * 0.97, (dir[1] / n) * 0.97, (dir[2] / n) * 0.97], palm: [-0.4, -1, 0], shape: "point" }, armL: { touch: "hip", pole: [1, -0.05, -0.4], shape: "flat" } });
};
const wave = (ph: number): Rig => with_(stand(), { shrug: [0, 0.3], armR: { in: "body", p: [0.72 + 0.12 * sin(ph), 0.6 - 0.03 * Math.abs(sin(ph)), 0.2], pole: [1, -0.5, -0.1], palm: [0, 0, 1], fingers: [0.42 * sin(ph), 1, 0.05], shape: "open" } });
const shrug = (): Rig => with_(stand({ relax: 0.4 }), { shrug: 1, head: { tilt: 11, nod: -2 }, armL: { p: [0.62, -0.36, 0.42], pole: [0.25, -1, -0.5], palm: [0, 1, 0.15], fingers: [1, 0.1, 0.35], shape: "open" }, armR: { p: [0.62, -0.36, 0.42], pole: [0.25, -1, -0.5], palm: [0, 1, 0.15], fingers: [1, 0.1, 0.35], shape: "open" } });
const facepalm = (): Rig => with_(stand(), { spine: { pitch: 13 }, head: { nod: 17, level: 0.5 }, shrug: [0, 0.35], armR: { touch: "brow", pole: [0.7, -1, 0.3], shape: "flat" }, armL: HANG });
const headInHands = (): Rig => with_(stand({ relax: 0 }), { spine: { pitch: 18 }, head: { nod: 15, level: 0.5 }, shrug: 0.5, armL: { touch: "crown", pole: [1, -0.5, 0.3], shape: "open" }, armR: { touch: "crown", pole: [1, -0.5, 0.3], shape: "open" } });
const fistShake = (ph: number): Rig => with_(stand({ side: -1 }), { spine: { pitch: 8, twist: -8 }, head: { nod: -3 }, armR: { in: "body", p: [0.2, 0.42 + 0.07 * sin(ph), 0.52 + 0.05 * cos(ph)], pole: [0.8, -0.8, -0.1], palm: [-1, 0, -0.2], fingers: [-0.1, 1, 0.12], shape: "fist" }, armL: { p: [0.36, -0.72, -0.1], shape: "fist" } });
const cheer = (ph = 0): Rig => {
  const k = Math.abs(sin(ph));
  return { pelvis: { p: [0, -0.08 + 0.1 * k, 0] }, spine: { pitch: -9 }, shrug: 0.5, head: { nod: -10, level: 0.5 }, ...WIDE, armL: { p: [0.44, 0.84, 0.08], pole: [1, 0, 0.1], palm: [0, 0, 1], shape: "fist" }, armR: { p: [0.44, 0.84, 0.08], pole: [1, 0, 0.1], palm: [0, 0, 1], shape: "fist" } };
};
const surrender = (): Rig => with_(stand({ relax: 0 }), { shrug: 0.55, spine: { pitch: -6 }, armL: { p: [0.52, 0.42, 0.16], pole: [1, -0.7, 0], palm: [0, 0, 1], fingers: [0, 1, 0], shape: "open" }, armR: { p: [0.52, 0.42, 0.16], pole: [1, -0.7, 0], palm: [0, 0, 1], fingers: [0, 1, 0], shape: "open" } });
const cower = (): Rig => ({ pelvis: { p: [0, -0.34, -0.12], pitch: 14 }, spine: { pitch: 34 }, shrug: 0.9, head: { nod: 12, level: 0.4 }, armL: { touch: "crown", pole: [0.8, -0.9, 0.7], shape: "flat" }, armR: { touch: "crown", pole: [0.8, -0.9, 0.7], shape: "flat" }, legL: { p: [0.9, 0, 0.08], knee: [0.02, 0, 1], yaw: -4 }, legR: { p: [0.9, 0, -0.1], knee: [0.02, 0, 1], yaw: -4, pitch: 12 } });
/** soaked, frozen, arms held off the body */
const drenched = (): Rig => ({ pelvis: { p: [0, -0.05, 0] }, spine: { pitch: 9 }, shrug: 0.7, head: { nod: 3 }, armL: { p: [0.5, -0.8, 0.16], pole: [1, 0, -0.5], palm: [-0.3, 0, 1], shape: "open" }, armR: { p: [0.5, -0.8, 0.16], pole: [1, 0, -0.5], palm: [-0.3, 0, 1], shape: "open" }, legL: { p: [1.45, 0, 0.03], yaw: 2, knee: [0, 0, 1] }, legR: { p: [1.45, 0, -0.03], yaw: 2, knee: [0, 0, 1] } });
const startled = (): Rig => ({ pelvis: { p: [0, -0.06, -0.16], pitch: -6 }, spine: { pitch: -16 }, shrug: 0.9, head: { nod: 4, level: 0.7 }, armL: { p: [0.5, 0.05, 0.5], pole: [1, -0.4, -0.3], palm: [0, 0, 1], fingers: [0.35, 1, 0.1], shape: "open" }, armR: { p: [0.5, 0.05, 0.5], pole: [1, -0.4, -0.3], palm: [0, 0, 1], fingers: [0.35, 1, 0.1], shape: "open" }, legL: { p: [1.1, 0, 0.2], pitch: -16 }, legR: { p: [1.2, 0, -0.3], pitch: 20 } });
const flourish = (): Rig => with_(stand({ side: -1 }), { spine: { pitch: -5, twist: -6 }, head: { nod: -6 }, armR: { p: [0.72, -0.02, 0.45], pole: [0.5, -1, -0.3], palm: [0, 1, 0.3], fingers: [1, 0.25, 0.4], shape: "open" }, armL: { touch: "hip", pole: [1, 0, -0.4], shape: "flat" } });

// ------------------------------------------------------------------ low poses
const crouch = (o: { depth?: number } = {}): Rig => {
  const d = o.depth ?? 0.5;
  return { pelvis: { p: [0, -d, -0.14 * d * 2], pitch: 22 * d * 2 }, spine: { pitch: 20 }, head: { level: 0.95 }, armL: { p: [0.22, -0.6, 0.55], pole: [0.8, -0.3, -0.6] }, armR: { p: [0.22, -0.6, 0.55], pole: [0.8, -0.3, -0.6] }, legL: { p: [1.4, 0, 0.12], yaw: 16, knee: [0.35, 0, 1], pitch: d > 0.55 ? 16 : 0 }, legR: { p: [1.4, 0, -0.08], yaw: 16, knee: [0.35, 0, 1], pitch: d > 0.45 ? 28 : 0 } };
};
const kneel = (): Rig => ({ pelvis: { p: [0, -0.47, -0.04], pitch: 2 }, spine: { pitch: 7 }, head: { level: 0.9 }, armR: { touch: "knee", shape: "flat" }, armL: { p: [0.18, -0.9, 0.12] }, legR: { p: [1.1, 0, 0.5], yaw: 6 }, legL: { kneeAt: 0.02, pitch: 70 } });
const kneelBoth = (): Rig => ({ pelvis: { p: [0, -0.47, 0.02] }, spine: { pitch: 4 }, head: { level: 0.9 }, armL: HANG, armR: HANG, legL: { kneeAt: 0.03, pitch: 80 }, legR: { kneeAt: 0.03, pitch: 80 } });
const beg = (): Rig => ({ ...kneelBoth(), spine: { pitch: 8 }, head: { nod: -12, level: 0.9 }, armL: { p: [-0.36, -0.12, 0.55], palm: [-1, 0, 0], fingers: [0, 1, 0.25], pole: [0.8, -1, 0], shape: "flat" }, armR: { p: [-0.36, -0.12, 0.55], palm: [-1, 0, 0], fingers: [0, 1, 0.25], pole: [0.8, -1, 0], shape: "flat" } });
const sitFloor = (): Rig => ({ pelvis: { p: [0, -0.86, 0], pitch: -10 }, spine: { pitch: 16 }, head: { level: 0.9 }, armL: { touch: "knee" }, armR: { touch: "knee" }, legL: { p: [1.4, 0, 0.62], yaw: 14, knee: [0.3, 1, 0.3] }, legR: { p: [1.4, 0, 0.62], yaw: 14, knee: [0.3, 1, 0.3] } });
/** on a seat: `h` = the seat's height in leg lengths under the hips' joint (0.5 = a normal chair) */
const sit = (o: { recline?: number } = {}): Rig => ({ pelvis: { p: [0, -0.47, 0], pitch: -(o.recline ?? 0) * 0.5 }, spine: { pitch: 3 - (o.recline ?? 0) * 0.5 }, head: { level: 0.9 }, armL: { touch: "thigh", shape: "flat" }, armR: { touch: "thigh", shape: "flat" }, legL: { p: [1.15, 0, 0.46], knee: [0.12, 0.8, 0.6] }, legR: { p: [1.3, 0, 0.56], knee: [0.18, 0.8, 0.6] } });
const pickUp = (): Rig => ({ pelvis: { p: [0, -0.42, -0.26], pitch: 44 }, spine: { pitch: 34 }, head: { level: 0.55, nod: 16 }, armR: { in: "body", p: [0.1, -0.9, 0.34], palm: [-1, 0, 0], shape: "grip" }, armL: { p: [0.62, -0.5, 0.1], pole: [1, 0.3, -0.2], shape: "open" }, legL: { p: [1.2, 0, 0.2] }, legR: { p: [1.2, 0, -0.16], pitch: 20 } });

// ------------------------------------------------------------------ effort
const push = (ph = 0): Rig => {
  const d: GaitDef = { stride: 0.6, duty: 0.64, lift: 0.06, kick: 0, heel: 34, toe: 0, wide: 0.85, z0: -0.42 };
  const a: ArmRig = { in: "body", p: [0.05, -0.08, 0.72], palm: [0, 0, 1], fingers: [0.1, 1, 0.15], pole: [0.8, -0.7, -0.4], shape: "flat" };
  return { pelvis: { p: [0, -0.2, 0], pitch: 34 }, spine: { pitch: 14 }, shrug: 0.4, head: { level: 0.75, nod: 6 }, armL: a, armR: a, legL: stepLeg(ph, 0, d), legR: stepLeg(ph, 0.5, d) };
};
const pull = (): Rig => ({ pelvis: { p: [0, -0.28, -0.42], pitch: -20 }, spine: { pitch: -4 }, shrug: 0.3, head: { level: 0.7 }, armL: { in: "body", p: [-0.08, 0.02, 0.92], palm: [-1, 0, 0], shape: "grip" }, armR: { in: "body", p: [-0.08, 0.1, 0.86], palm: [-1, 0, 0], shape: "grip" }, legL: { p: [1.1, 0, 0.42], pitch: -14 }, legR: { p: [1.2, 0, 0.02] } });
const carry = (): Rig => with_(stand({ relax: 0.3 }), { pelvis: { p: [0, -0.06, 0.02], pitch: -4 }, spine: { pitch: -9 }, armL: { p: [-0.02, -0.42, 0.68], palm: [-0.2, 1, 0.1], fingers: [-0.55, 0.1, 0.8], pole: [0.5, -1, -0.4], shape: "flat" }, armR: { p: [-0.02, -0.42, 0.68], palm: [-0.2, 1, 0.1], fingers: [-0.55, 0.1, 0.8], pole: [0.5, -1, -0.4], shape: "flat" } });
/** u 0 → 1: wind up, throw, follow through */
const throw_ = (u: number): RigBlend | Rig => {
  const wind: Rig = { pelvis: { p: [0, -0.12, -0.16], yaw: 32 }, spine: { pitch: -8, twist: 26 }, head: { level: 1, yaw: -44 }, armR: { p: [0.52, 0.42, -0.42], pole: [1, -0.4, -0.5], palm: [0, 1, 0.5], shape: "grip" }, armL: { p: [0.2, 0.05, 0.85], shape: "open" }, legL: { p: [1, 0.18, 0.42], pitch: -8 }, legR: { p: [1.1, 0, -0.34], yaw: 34 } };
  const rel: Rig = { pelvis: { p: [0, -0.16, 0.2], yaw: -20, pitch: 10 }, spine: { pitch: 16, twist: -30 }, head: { level: 1, yaw: 34 }, armR: { p: [-0.05, 0.28, 0.92], pole: [1, -0.2, 0], palm: [0, -1, 0.3], shape: "open" }, armL: { p: [0.4, -0.55, -0.4] }, legL: { p: [1, 0, 0.42] }, legR: { p: [1, 0, -0.5], pitch: 48 } };
  const end: Rig = { ...rel, spine: { pitch: 30, twist: -42 }, armR: { p: [-0.4, -0.5, 0.72], shape: "relaxed" } };
  return u < 0.45 ? { from: stand(), to: wind, u: ss(0, 0.45, u) } : u < 0.65 ? { from: wind, to: rel, u: ss(0.45, 0.65, u) } : { from: rel, to: end, u: ss(0.65, 1, u) };
};
const kick = (u: number): Rig | RigBlend => {
  const back: Rig = { pelvis: { p: [0, -0.08, 0], yaw: 16 }, spine: { pitch: 8, twist: -20 }, armL: { p: [0.6, -0.4, 0.4] }, armR: { p: [0.6, -0.4, -0.3] }, legL: { p: [0.9, 0, 0] }, legR: { p: [0.9, 0.22, -0.52], pitch: 50 } };
  const hit: Rig = { pelvis: { p: [0, -0.04, 0.04], yaw: -18, pitch: -12 }, spine: { pitch: -4, twist: 18 }, armL: { p: [0.7, -0.2, -0.3], shape: "open" }, armR: { p: [0.7, -0.2, 0.3], shape: "open" }, legL: { p: [0.9, 0, 0], pitch: 10 }, legR: { p: [0.6, 0.52, 0.8], pitch: 20 } };
  return u < 0.4 ? { from: stand(), to: back, u: ss(0, 0.4, u) } : u < 0.62 ? { from: back, to: hit, u: ss(0.4, 0.62, u) } : { from: hit, to: stand(), u: ss(0.68, 1, u) };
};
const punch = (u: number): Rig | RigBlend => {
  const guard: Rig = { pelvis: { p: [0, -0.14, 0], yaw: 24 }, spine: { pitch: 10, twist: 10 }, shrug: 0.4, head: { level: 1, yaw: -26 }, armL: { p: [-0.05, 0.1, 0.52], pole: [0.6, -1, 0], palm: [-1, 0, 0], shape: "fist" }, armR: { p: [-0.05, 0.02, 0.34], pole: [0.7, -1, -0.2], palm: [-1, 0, 0], shape: "fist" }, legL: { p: [1.2, 0, 0.3] }, legR: { p: [1.2, 0, -0.3], yaw: 30, pitch: 12 } };
  const hit: Rig = { ...guard, pelvis: { p: [0, -0.16, 0.12], yaw: -26 }, spine: { pitch: 12, twist: -28 }, head: { level: 1, yaw: 44 }, armR: { in: "body", p: [-0.02, 0.05, 1], palm: [0, -1, 0], shape: "fist" }, legR: { p: [1.2, 0, -0.34], yaw: 6, pitch: 42 } };
  return u < 0.3 ? { from: stand(), to: guard, u: ss(0, 0.3, u) } : u < 0.55 ? { from: guard, to: hit, u: ss(0.38, 0.55, u) } : { from: hit, to: guard, u: ss(0.65, 1, u) };
};
/** climbing a ladder / wall, phase like a gait */
const climb = (ph: number): Rig => {
  const s = sin(ph);
  const arm = (k: number): ArmRig => ({ in: "body", p: [0.02, 0.55 + 0.32 * k, 0.4], pole: [1, -0.7, -0.2], palm: [0, 0, 1], fingers: [0, 1, 0.1], shape: "grip" });
  const leg = (k: number): LegRig => ({ p: [1.3, 0.25 + 0.2 * k, 0.24], knee: [0.5, 0.2, 1], pitch: 8 });
  return { pelvis: { p: [0.04 * s, 0.0, 0], roll: 4 * s }, spine: { pitch: -4, side: -4 * s }, head: { nod: -16 }, armL: arm(s), armR: arm(-s), legL: leg(-s), legR: leg(s) };
};

// ------------------------------------------------------------------ air and falls
/** u 0 → 1: crouch (0-0.25), take off, tuck at the top (0.5), land (0.8) and recover. `up` = height in leg lengths */
const jump = (u: number, o: { up?: number } = {}): Rig | RigBlend => {
  const H = o.up ?? 0.55;
  const load: Rig = { squash: 0.94, pelvis: { p: [0, -0.4, -0.12], pitch: 26 }, spine: { pitch: 24 }, head: { level: 0.82 }, armL: { p: [0.2, -0.62, -0.62], shape: "fist" }, armR: { p: [0.2, -0.62, -0.62], shape: "fist" }, legL: { p: [1.2, 0, 0] }, legR: { p: [1.2, 0, 0] } };
  const at = (k: number, tuck: number): Rig => ({ squash: 1 + 0.05 * (1 - tuck), pelvis: { p: [0, H * k + 0.04, 0], pitch: 4 }, spine: { pitch: -6 + 14 * tuck }, shrug: 0.4, head: { level: 1, nod: -6 }, armL: { p: [0.42, 0.72, 0.3], palm: [0, 0, 1], shape: "open" }, armR: { p: [0.42, 0.72, 0.3], palm: [0, 0, 1], shape: "open" }, legL: { p: [1.1, H * k + 0.34 * tuck, 0.14 * tuck], pitch: 48 - 30 * tuck }, legR: { p: [1.1, H * k + 0.2 * tuck, -0.3 * tuck], pitch: 48 } });
  if (u < 0.22) return { from: stand({ relax: 0 }), to: load, u: ss(0, 0.2, u) };
  if (u < 0.32) return { from: load, to: at(0.25, 0), u: ss(0.22, 0.32, u) };
  if (u < 0.78) {
    const a = (u - 0.32) / 0.46;
    return at(0.25 + 0.75 * (1 - (2 * a - 1) * (2 * a - 1)) - 0.25 * ss(0.8, 1, a), sin(Math.PI * a));
  }
  if (u < 0.86) return { from: at(0, 0), to: { ...load, squash: 0.92 }, u: ss(0.78, 0.86, u) };
  return { from: { ...load, squash: 0.92 }, to: stand({ relax: 0 }), u: ss(0.86, 1, u) };
};
const flail = (ph: number): Rig => ({ pelvis: { p: [0, 0.2, 0], pitch: 10 * sin(ph) }, spine: { pitch: -10, twist: 14 * sin(ph) }, head: { level: 0.6, nod: -8 }, armL: { p: [0.72, 0.4 + 0.42 * sin(ph), 0.3 * cos(ph)], shape: "open" }, armR: { p: [0.72, 0.4 - 0.42 * sin(ph), -0.3 * cos(ph)], shape: "open" }, legL: { p: [1.2, 0.36 + 0.1 * cos(ph), 0.3 * sin(ph)], pitch: 40 }, legR: { p: [1.2, 0.36 - 0.1 * cos(ph), -0.3 * sin(ph)], pitch: 40 } });
/** u 0 → 1: the toe catches, the body pitches forward, arms out, down flat on the front */
const trip = (u: number): Rig | RigBlend => {
  const caught: Rig = { pelvis: { p: [0, -0.06, 0.2], pitch: 24 }, spine: { pitch: 18 }, head: { level: 0.6, nod: -8 }, armL: { p: [0.6, 0.1, 0.5], shape: "open" }, armR: { p: [0.6, 0.3, 0.3], shape: "open" }, legL: { p: [1, 0, 0.3] }, legR: { p: [1, 0.06, -0.55], pitch: 60 } };
  const fly: Rig = { root: { pitch: 58, p: [0, -0.12, 0.2] }, spine: { pitch: -14 }, head: { level: 0.1, nod: -26 }, armL: { p: [0.3, 0.72, 0.55], shape: "open" }, armR: { p: [0.3, 0.78, 0.5], shape: "open" }, legL: { p: [1.2, 0.12, -0.2], pitch: 40 }, legR: { p: [1.2, 0.3, -0.3], pitch: 50 } };
  return u < 0.4 ? { from: stand({ relax: 0 }), to: caught, u: ss(0, 0.4, u) } : u < 0.75 ? { from: caught, to: fly, u: ss(0.4, 0.75, u) } : { from: fly, to: lieFront(), u: ss(0.75, 1, u) };
};
const LEG_FLAT: LegRig = { p: [1.6, 0, -0.035], pitch: 55, yaw: 10, knee: [1, 0, 0.05] };
/** flat on the back (face up); hips on the floor. The body's length runs along -z from the hips */
const lieBack = (): Rig => ({ root: { pitch: -90, p: [0, -0.335, 0] }, spine: { pitch: 0 }, head: { level: 0, nod: 4 }, armL: { p: [0.5, -0.72, -0.16], palm: [0, 0, 1], shape: "open" }, armR: { p: [0.6, -0.5, -0.16], palm: [0, 0, 1], shape: "open" }, legL: { p: [1.7, 0, -0.06], pitch: 24, yaw: 26 }, legR: { p: [1.5, 0.1, 0.02], pitch: 20, yaw: 30 } });
/** flat on the front. look 0..1 = the chest comes up and the face looks ahead. Never bend only the head up: the neck comes out through the chin */
const lieFront = ({ look = 0 }: { look?: number } = {}): Rig => ({ root: { pitch: 90, p: [0, -0.325, 0] }, spine: { pitch: -4 - 56 * look }, head: { level: 0, nod: -22 - 8 * look, yaw: 24 - 20 * look }, armL: { p: [0.6 - 0.1 * look, 0.55 - 1.12 * look, 0.36 + 0.14 * look], palm: [0, -0.9 * look, 1 - 0.7 * look], shape: "open" }, armR: { p: [0.62 - 0.1 * look, 0.4 - (1.12 - 0.15) * look, 0.36 + 0.14 * look], palm: [0, -0.9 * look, 1 - 0.7 * look], shape: "open" }, legL: LEG_FLAT, legR: { ...LEG_FLAT, p: [1.3, 0.05, -0.035] } });
const swim = (ph: number): Rig => {
  const arm = (k: number): ArmRig => ({ p: [0.24 + 0.2 * Math.max(0, cos(k)), 0.9 * cos(k), 0.75 * sin(k)], shape: "flat" });
  return { root: { pitch: 82, p: [0, 0, 0] }, spine: { pitch: -8, twist: 16 * sin(ph) }, head: { level: 0.2, nod: -30 }, armL: arm(ph), armR: arm(ph + Math.PI), legL: { p: [0.9, 0.04, 0.16 * sin(ph * 2)], pitch: 60 }, legR: { p: [0.9, 0.04, -0.16 * sin(ph * 2)], pitch: 60 } };
};
const dance = (ph: number): Rig => {
  const s = sin(ph);
  const b = Math.abs(cos(ph));
  return { pelvis: { p: [0.14 * s, -0.12 - 0.05 * b, 0], roll: 9 * s, yaw: 12 * s }, spine: { side: -10 * s, twist: -16 * s }, head: { tilt: 9 * s, nod: 5 * b }, armL: { p: [0.5, 0.2 + 0.45 * s, 0.4], pole: [1, -0.8, 0], palm: [0, 0, 1], shape: "fist" }, armR: { p: [0.5, 0.2 - 0.45 * s, 0.4], pole: [1, -0.8, 0], palm: [0, 0, 1], shape: "fist" }, legL: { p: [1.7, 0, 0.05], yaw: 16, pitch: 24 * Math.max(0, s) }, legR: { p: [1.7, 0, 0.05], yaw: 16, pitch: 24 * Math.max(0, -s) } };
};
/** hands on a steering wheel, seated */
const drive = (turn = 0): Rig => ({ ...sit(), armL: { in: "body", p: [-0.02, 0.0 - 0.12 * turn, 0.74], palm: [-0.3, -0.2, 1], fingers: [-0.35, 1, 0.3], pole: [0.8, -1, 0], shape: "grip" }, armR: { in: "body", p: [-0.02, 0.0 + 0.12 * turn, 0.74], palm: [-0.3, -0.2, 1], fingers: [-0.35, 1, 0.3], pole: [0.8, -1, 0], shape: "grip" } });

export const MOVES = {
  // gaits (phase)
  walk, run, sneak, march, tired, limp, waddle, tiptoe, crawl,
  // standing
  stand, handsOnHips, armsCrossed, think, point, wave, shrug, facepalm, headInHands, fistShake, cheer, surrender, cower, drenched, startled, flourish, dance,
  // low
  crouch, kneel, kneelBoth, beg, sit, sitFloor, pickUp, drive,
  // effort
  push, pull, carry, throw: throw_, kick, punch, climb,
  // air and ground
  jump, flail, trip, lieBack, lieFront, swim,
};
export type MoveName = keyof typeof MOVES;

// ------------------------------------------------------------------ sequencing
/** ease with a small wind-up and overshoot, so a pose lands with weight (0 = plain ease) */
export const springy = (u: number, k = 1) => {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const e = u * u * (3 - 2 * u);
  return e + k * (0.1 * sin(Math.PI * clamp((u - 0.55) / 0.45)) - 0.05 * sin(Math.PI * clamp(u / 0.3)));
};
export type ActKey = [at: number, rig: Rig | RigBlend, dur?: number, snap?: number];
/** a performance: the pose at time t from a list of [time, rig, transition seconds (0.35), springiness (1)] */
/** overlapping action, seconds each part arrives after the hips (lag 1). The hands' own turn drags last. */
const LAG = { chest: 0.035, head: 0.06, arms: [0.06, 0.09], hands: [0.11, 0.14] } as const;
/** lag 0 = every part starts and stops together; 1 = the hips lead and the rest follows (see LAG) */
export const act = (t: number, keys: ActKey[], lag = 0): Rig | RigBlend => {
  let cur = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [at, rig, dur = 0.35, k = 1] = keys[i];
    if (t < at) break;
    const u = (t - at) / dur;
    if (lag <= 0) {
      cur = u >= 1 ? rig : { from: cur, to: rig, u: springy(u, k) };
      continue;
    }
    if (t - at >= dur + lag * LAG.hands[1]) {
      cur = rig;
      continue;
    }
    const e = (d: number) => springy((t - at - d * lag) / dur, k);
    cur = { from: cur, to: rig, u: springy(u, k), us: { chest: e(LAG.chest), head: e(LAG.head), arms: [e(LAG.arms[1]), e(LAG.arms[0])], hands: [e(LAG.hands[1]), e(LAG.hands[0])] } };
  }
  return cur;
};
/** put props, reaches or a different upper body on any rig: layer(MOVES.run(ph), { armR: {...} }) */
export const layer = (r: Rig | RigBlend, over: Rig): Rig | RigBlend => ("from" in r && "u" in r ? { from: layer(r.from, over), to: layer(r.to, over), u: r.u, us: r.us } : { ...r, ...over });
/** breathing and micro-sway for a held pose (never frozen): add to the pelvis and spine */
export const alive = (r: Rig, t: number, seed = 0): Rig => ({
  ...r,
  pelvis: { ...r.pelvis, p: [(r.pelvis?.p?.[0] ?? 0) + 0.008 * sin(t * 0.9 + seed), (r.pelvis?.p?.[1] ?? 0) + 0.004 * sin(t * 1.8 + seed), r.pelvis?.p?.[2] ?? 0] },
  spine: { ...r.spine, pitch: (r.spine?.pitch ?? 0) + 0.9 * sin(t * 1.8 + seed + 0.6), side: (r.spine?.side ?? 0) + 0.7 * sin(t * 0.9 + seed) },
  head: { ...r.head, tilt: (r.head?.tilt ?? 0) + 1.2 * sin(t * 0.7 + seed * 1.7) },
});
