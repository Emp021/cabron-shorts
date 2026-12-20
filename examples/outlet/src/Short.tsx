// "How Outlets Really Work": the vertical Short. Every setup and beat comes from the word-anchored plan
// (plan/outlet_plan_src.py -> plan.gen.ts). Rig: keys on beats, a slow drift, push / whip transitions with a 2-frame
// blend, 0.4 s dissolves between the two places. The bedroom (S01, S08, S09) and the workshop in the wall (the rest).
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Character3D } from "../inkbeat/char/Character3D";
import type { FaceState, Pose } from "../inkbeat/char/Character3D";
import { seatedY } from "../inkbeat/char/Character3D";
import { Captions, makeChunks } from "../inkbeat/core/captions";
import type { Word } from "../inkbeat/core/captions";
import { CastLight } from "../inkbeat/core/castLight";
import { subFrame, useFonts } from "../inkbeat/core/frame";
import { handWorld, solveArm } from "../inkbeat/core/ik";
import { aim, panned } from "../inkbeat/core/rig";
import type { Cam } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { OUTLET_CAST } from "./cast";
import { Hamster, useHamReady } from "./Hamster";
import type { HamPose } from "./Hamster";
import { OUTLET_MOODS } from "./moods";
import { BEATS, DURATION, FPS, SHOTS, WORDS } from "./plan.gen";
import {
  AlarmLamp, Arcs, BED_P, BedCable, Bedroom, Belt, CABLE_B, CABLE_W, cableAt, CHAIR_P, CHAIR_YAW, Charger, CHARGER_IN_Z, Generator, GEN_P,
  OUTLET_P, Phone, PHONE_P, SEAT_TOP, SlamDust, SOCKET_P, SocketProngs, WallCable, Wheel, WHEEL_C, WHEEL_FLOOR, Workshop,
} from "./sets";

export const OUTLET_FRAMES = DURATION;
const TOTAL = DURATION / FPS;
// a caption holds until the next one, or 0.45 s after its last word when the next line is far away (this Short has
// long stretches of picture with no voice: a caption must not sit on screen through them)
const CHUNKS = makeChunks(WORDS as unknown as Word[], TOTAL).map((c) => {
  const ends = WORDS.filter((w) => (w[1] as number) >= c.a - 1e-6 && (w[1] as number) < c.b).map((w) => w[2] as number);
  return ends.length ? { ...c, b: Math.min(c.b, Math.max(...ends) + 0.45) } : c;
});
const WORKER = OUTLET_CAST.worker;
const KID = OUTLET_CAST.kid;

// ------------------------------------------------------------------ small math
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (u: number) => {
  const x = clamp(u);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const mixV = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const rotY = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
const mixCam = (a: Cam, b: Cam, u: number): Cam => ({ pos: mixV(a.pos, b.pos, u), look: mixV(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll ?? 0, b.roll ?? 0, u) });
const push = (c: Cam, f: number): Cam => ({ ...c, pos: add(c.pos, sub(c.look, c.pos), f) });
const orbit = (c: Cam, a: number, up = 0): Cam => ({ ...c, pos: add(add(c.look, rotY(sub(c.pos, c.look), a)), [0, up, 0]) });
const bump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
const word = (w: string, n = 1) => {
  let k = 0;
  for (const x of WORDS) if (norm(x[0] as string) === norm(w) && ++k === n) return x[1] as number;
  return 0;
};
const S = (id: string) => SHOTS.find((s) => s.id === id)?.t ?? 0;
const yawTo = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);

// ------------------------------------------------------------------ the story's clock
const HUH = word("Huh?!");
const T_PLUG = HUH - 2.55; // the charger goes home
const T_SLAM = HUH - 1.72; // the prongs punch through the workshop wall
const T_ALARM = HUH - 1.3; // the alarm lamp starts flashing
const T_JOLT = HUH - 0.25; // the worker jolts awake
const T_WAKE = word("work"); // Peanut's eyes pop open
const T_OUT0 = word("do!") + 0.42; // he hops out of his bed
const T_OUT1 = T_OUT0 + 0.38;
const T_HOP0 = T_OUT1 + 1.05; // and hops into the wheel
const T_HOP1 = T_HOP0 + 0.4;
const T_RUN = T_HOP1 + 0.05;
const T_FAST1 = word("Faster!", 1);
const T_FAST2 = word("Faster!", 2);
const T_PULSE_W = S("S07") + 0.12; // the charge climbs the wall cable
const PULSE_W_DUR = 1.5;
const T_PULSE_B = S("S08") + 0.18; // and runs along the bedroom cable
const PULSE_B_DUR = 1.45;
const T_TWO = word("Two") - 1.7; // the phone ticks to 2%
const T_STOP = S("S10"); // everyone is spent

/** the wheel's angular speed (rad/s) and its angle (integrated, deterministic) */
const omega = (t: number) => {
  if (t < T_RUN || t >= T_STOP) return 0;
  return 3.2 * ease((t - T_RUN) / 0.9) + 1.6 * ease((t - (T_FAST1 - 0.1)) / 0.5) + 1.2 * ease((t - (T_FAST2 - 0.1)) / 0.5);
};
const wheelAngle = (t: number) => {
  const end = Math.min(t, T_STOP);
  if (end <= T_RUN) return 0;
  let a = 0;
  const dt = 1 / 240;
  for (let x = T_RUN; x < end; x += dt) a += omega(x + dt / 2) * Math.min(dt, end - x);
  return a;
};
const genGlow = (t: number) => (t >= T_STOP ? 0 : ease((t - (T_RUN + 0.3)) / 1.4));

/** talking: the mouth flaps while a word is being said */
const talking = (t: number) => WORDS.some((w) => t >= (w[1] as number) - 0.02 && t <= (w[2] as number));
const flap = (t: number, open: FaceState["mouth"], rest: FaceState["mouth"]) => (talking(t) ? (Math.floor(t * 9) % 2 === 0 ? open : rest) : rest);

// ------------------------------------------------------------------ the kid (bedroom)
const KID_P: V3 = [-0.06, 0, 0.4];
const KID_YAW = Math.PI + 0.12;
/** the charger's centre at t (in from the kid's hand, then pushed home) */
const chargerAt = (t: number): V3 => {
  const z = t < T_PLUG ? lerp(0.16, 0.06, ease(t / (T_PLUG - 0.25))) - 0.029 * ease((t - (T_PLUG - 0.25)) / 0.25) : CHARGER_IN_Z;
  return [OUTLET_P[0], OUTLET_P[1] + 0.002, z];
};
const kidPose = (target: V3 | null, lean = 8): Pose => {
  const pose: Pose = { lean, armL: [12, 18], armLFwd: 10, armR: [12, 18], armRFwd: 10 };
  if (target) {
    const a = solveArm({ position: KID_P, yaw: KID_YAW, side: "R", base: { lean }, target, height: KID.height, build: KID.build });
    pose.armR = a.arm;
    pose.armRFwd = a.fwd;
  }
  return pose;
};

// ------------------------------------------------------------------ the worker (workshop)
const SEAT_Y = seatedY(SEAT_TOP, WORKER.height, WORKER.build);
const W_SEAT: V3 = [CHAIR_P[0], SEAT_Y, CHAIR_P[2] + 0.06];
const W_STAND: V3 = [-0.3, 0, -0.15];
const W_CHEER: V3 = [0.55, 0, 0.15];
const W_END: V3 = [0.25, 0, 0.1];
const Worker: React.FC<{ p: V3; yaw: number; t: number; pose: Pose; face: FaceState; cam: Cam; fc?: number }> = ({ p, yaw, t, pose, face, cam, fc = 0 }) => (
  <Character3D {...WORKER} position={p} yaw={yaw} t={t} pose={pose} face={face} faceCamera={fc > 0 ? cam.pos : undefined} faceCameraAmount={fc} />
);
const SNORE: FaceState = { eyes: "closed", mouth: "o", brows: "neutral" };

/** the worker in his armchair: asleep, then the jolt, then pointing up at the prongs */
const seatedWorker = (t: number, cam: Cam) => {
  const awake = t >= T_JOLT;
  const j = bump(t, T_JOLT, T_JOLT + 0.35);
  const breathe = Math.sin(t * 2.2) * 1.5;
  const pointing = ease((t - (word("plugged") - 0.35)) / 0.35);
  const pose: Pose = awake
    ? { sit: true, recline: lerp(6, 0, ease((t - T_JOLT) / 0.3)), bob: 6 * j, headNod: lerp(0, -16, pointing), headTilt: 0, armL: [lerp(40, 12, pointing), 30], armLFwd: 40, armR: [lerp(48, 158, pointing), lerp(40, 8, pointing)], armRFwd: lerp(40, 28, pointing), shin: [20, 26] }
    : { sit: true, recline: 22, headTilt: 16 + breathe * 0.4, headNod: 12, armL: [8, 30], armLFwd: 30, armR: [8, 30], armRFwd: 30, shin: [34, 40], bob: breathe * 0.4 };
  const face: FaceState = awake ? { eyes: "wide", mouth: flap(t, t < word("Somebody") ? "yell" : "open", "o"), brows: "raised" } : SNORE;
  return <Worker p={W_SEAT} yaw={CHAIR_YAW} t={t} pose={pose} face={face} cam={cam} fc={awake ? 0.12 : 0} />;
};

// ------------------------------------------------------------------ Peanut
const BED_TOP: V3 = [BED_P[0], 0.29, BED_P[2]];
const PATH_OUT: V3 = [0.9, 0, 1.0]; // where he lands out of the bed
const WHEEL_IN: V3 = [WHEEL_C[0] + 0.05, WHEEL_FLOOR, WHEEL_C[2] + 0.05];
const WHEEL_FRONT: V3 = [WHEEL_C[0] - 0.05, 0, WHEEL_C[2] + 0.85];
const HS = 0.74; // his scale (nose to rump, worker metres)
const hamAt = (t: number): HamPose => {
  if (t < T_OUT0) {
    const w = t >= T_WAKE;
    const pop = bump(t, T_WAKE, T_WAKE + 0.32);
    return { pos: [BED_TOP[0], BED_TOP[1] + 0.12 * pop, BED_TOP[2]], yaw: -0.7 + (w ? 0.35 * ease((t - T_WAKE) / 0.4) : 0), s: HS, asleep: !w, wide: w, squash: w ? 1 + 0.12 * pop : 0.9 + 0.025 * Math.sin(t * 2.6), nod: w ? -10 : 14, earsBack: w ? 0 : 20 };
  }
  if (t < T_OUT1) {
    const u = ease((t - T_OUT0) / (T_OUT1 - T_OUT0));
    const p = mixV(BED_TOP, PATH_OUT, u);
    return { pos: [p[0], p[1] + 0.35 * Math.sin(u * Math.PI), p[2]], yaw: yawTo(BED_TOP, PATH_OUT), s: HS, wide: true, stretch: 1.12, squash: 0.95, nod: -8, run: u * 6, runAmt: 0.4 };
  }
  if (t < T_HOP0) {
    const u = (t - T_OUT1) / (T_HOP0 - T_OUT1);
    const p = mixV(PATH_OUT, WHEEL_FRONT, ease(u));
    return { pos: p, yaw: yawTo(PATH_OUT, WHEEL_FRONT), s: HS, run: t * 26, runAmt: 1, stretch: 1.06, squash: 0.97 + 0.03 * Math.sin(t * 52), pitch: 4, earsBack: 25 };
  }
  if (t < T_HOP1) {
    const u = ease((t - T_HOP0) / (T_HOP1 - T_HOP0));
    const p = mixV(WHEEL_FRONT, WHEEL_IN, u);
    return { pos: [p[0], p[1] + 0.45 * Math.sin(u * Math.PI), p[2]], yaw: lerp(yawTo(PATH_OUT, WHEEL_FRONT), -Math.PI / 2, u), s: HS, stretch: 1.1, nod: -6, run: u * 4, runAmt: 0.5 };
  }
  if (t < T_STOP) {
    const w = omega(t);
    const a = wheelAngle(t);
    return { pos: [WHEEL_IN[0] + 0.03 * Math.min(1, w / 5), WHEEL_IN[1] + 0.012 * Math.abs(Math.sin(a * 3.2)), WHEEL_IN[2]], yaw: -Math.PI / 2, s: HS, run: a * 3.2, runAmt: Math.min(1, w / 1.5), pitch: 6, stretch: 1.05, squash: 0.97 + 0.03 * Math.sin(a * 6.4), earsBack: 30, nod: -4, wide: t > T_FAST1 };
  }
  // spent: flopped on the tread, tongue out, panting
  const pant = Math.sin((t - T_STOP) * Math.PI * 2 * 2.2);
  return { pos: [WHEEL_IN[0] - 0.02, WHEEL_IN[1], WHEEL_IN[2] + 0.06], yaw: -0.45, s: HS, flop: 1, blink: 0.6, tongue: true, squash: 1 + 0.02 * pant, nod: 8, earsBack: 30 };
};

// ------------------------------------------------------------------ setups
type Ctx = { t: number; cam: Cam };
type Key = { to: (c: Cam, t: number) => Cam; dur?: number };
type Setup = { mood: string; base: (t: number) => Cam; keys?: Record<string, Key>; drift?: number; blur: number; focus: (t: number) => V3; scene: (c: Ctx) => React.ReactNode };

/** the workshop with everything that animates in it at t */
const shopScene = (t: number, opts: { worker?: React.ReactNode; hot?: number; power?: number } = {}) => {
  const k = ease((t - (T_SLAM - 0.07)) / 0.07);
  const glow = genGlow(t);
  const pw = (t - T_PULSE_W) / PULSE_W_DUR;
  const pulse = t >= T_PULSE_W && t < T_STOP ? pw : -1;
  const hot = t >= T_PULSE_W + PULSE_W_DUR && t < T_STOP ? 1 : 0;
  return (
    <>
      <Workshop t={t} tagBed={t >= word("Peanut!") - 0.4 ? 1 : 0} lamps={t >= T_STOP ? 0.8 : 1} />
      <SocketProngs k={k} hot={hot} />
      <SlamDust u={(t - T_SLAM) / 0.7} />
      <AlarmLamp on={t >= T_ALARM && t < word("Peanut!") ? 1 : 0} t={t} tag={t >= T_ALARM - 0.05 ? 1 : 0} />
      <Wheel a={wheelAngle(t)} glow={glow * 0.5} />
      <Belt a={wheelAngle(t)} />
      <Generator glow={glow} needle={t >= T_STOP ? 0.04 : 0.04 + 0.92 * glow * (0.96 + 0.04 * Math.sin(t * 9))} t={t} tag={t >= S("S06") - 0.2 ? 1 : 0} />
      <WallCable pulse={pulse} glow={pulse >= 0 ? 1 : 0} />
      <Arcs from={[GEN_P[0] - 0.2, 1.1, GEN_P[2] + 0.2]} to={[GEN_P[0] + 0.2, 1.25, GEN_P[2] + 0.1]} t={t} k={t >= S("S07") - 0.5 && t < T_STOP ? glow : 0} seed={1} />
      {hot ? (
        <>
          <Arcs from={[SOCKET_P[0] - 0.27, SOCKET_P[1] + 0.12, SOCKET_P[2] + 0.55]} to={[SOCKET_P[0] + 0.27, SOCKET_P[1] - 0.12, SOCKET_P[2] + 0.6]} t={t} k={1} n={3} seed={2} />
          <Arcs from={[SOCKET_P[0] - 0.27, SOCKET_P[1] - 0.15, SOCKET_P[2] + 0.62]} to={[SOCKET_P[0] - 0.55, SOCKET_P[1] - 0.4, SOCKET_P[2] + 0.2]} t={t} k={1} n={2} seed={3} />
          <Arcs from={[SOCKET_P[0] + 0.27, SOCKET_P[1] + 0.15, SOCKET_P[2] + 0.62]} to={[SOCKET_P[0] + 0.58, SOCKET_P[1] + 0.42, SOCKET_P[2] + 0.2]} t={t} k={1} n={2} seed={4} />
        </>
      ) : null}
      <Hamster pose={hamAt(t)} />
      {opts.worker}
    </>
  );
};

/** the bedroom with the charger, cable (and its charge), the phone, the kid */
const bedScene = (t: number, cam: Cam) => {
  const ch = chargerAt(t);
  const inS01 = t < S("S02");
  const pb = (t - T_PULSE_B) / PULSE_B_DUR;
  const pulse = t >= T_PULSE_B ? pb : -1;
  const arrived = pb >= 1;
  const pct = t >= T_TWO ? 2 : 1;
  const flash = bump(t, T_TWO, T_TWO + 0.5);
  // the kid's hand on the charger while plugging in; then her hands drop and she watches the phone
  const grip = add(ch, [0.004, -0.004, 0.032]);
  const pose = inS01 && t < T_PLUG + 0.35 ? kidPose(grip, 16) : kidPose(null, 4);
  const hand = handWorld({ position: KID_P, yaw: KID_YAW, pose, side: "R", height: KID.height, build: KID.build });
  const off = inS01 && t < T_PLUG + 0.35 ? sub(hand, grip) : ([0, 0, 0] as V3);
  const chP = t < T_PLUG ? add(ch, off) : ch;
  return (
    <>
      <Bedroom />
      <Charger p={chP} />
      {t >= T_PLUG ? <BedCable pulse={pulse} glow={pulse >= 0 ? 1 : 0} /> : null}
      <Phone p={PHONE_P} pct={pct} flash={flash} glow={arrived ? 1 : 0} />
      {inS01 ? <Character3D {...KID} position={KID_P} yaw={inS01 ? KID_YAW : KID_YAW - 0.5} t={t} pose={pose} face={{ eyes: arrived ? "open" : "half", mouth: t >= T_TWO + 0.2 ? "frown" : "flat", brows: t >= T_TWO + 0.2 ? "raised" : "neutral" }} faceCamera={inS01 ? undefined : cam.pos} faceCameraAmount={0.1} /> : null}
    </>
  );
};

const SETUPS: Record<string, Setup> = {
  S01: {
    mood: "bedroom",
    // the kid in profile reaching to the outlet, the charger in his hand; then a push in onto the outlet
    base: () => aim([0.95, 0.86, 0.2], [-0.06, 0.7, 0.2], 40, 0.45),
    keys: { "huh?!": { to: () => aim([0.3, 0.7, 0.32], [0.0, 0.63, 0.03], 36, 0.45), dur: 0.9 } },
    drift: 0.4,
    blur: 1.4,
    focus: () => [0, 0.62, 0.03],
    scene: ({ t, cam }) => bedScene(t, cam),
  },
  S02: {
    mood: "shop",
    base: () => aim([0.4, 1.9, 5.3], [-0.12, 1.75, -1.2], 42, 0.5),
    keys: {
      "huh?!#2": { to: (c) => ({ ...push(c, 0.22), look: [-0.6, 1.55, -0.9] }), dur: 0.7 },
    },
    drift: 0.5,
    blur: 0.6,
    focus: () => [-0.7, 1.2, -0.7],
    scene: ({ t, cam }) => shopScene(t, { worker: seatedWorker(t, cam) }),
  },
  S03: {
    mood: "shop",
    base: () => aim([0.45, 1.35, 1.75], [-0.62, 1.22, -0.72], 36, 0.45),
    keys: {
      plugged: { to: () => aim([0.45, 1.75, 1.75], [-0.62, 2.2, -1.6], 40, 0.45), dur: 0.85 },
      "phone!": { to: () => aim([0.3, 1.45, 1.35], [-0.66, 1.33, -0.7], 36, 0.45), dur: 0.8 },
    },
    blur: 1.2,
    focus: () => [-0.7, 1.3, -0.7],
    scene: ({ t, cam }) => shopScene(t, { worker: seatedWorker(t, cam) }),
  },
  S04: {
    mood: "shop",
    base: () => aim([-1.3, 1.6, 2.8], [-0.03, 0.75, 0.3], 42, 0.45),
    keys: {
      "buddy,": { to: (c) => push(c, 0.22), dur: 0.8 },
      work: { to: () => aim([-0.45, 0.86, 1.95], [0.25, 0.48, 0.78], 34, 0.45), dur: 0.6 },
    },
    blur: 1.4,
    focus: () => [BED_P[0], 0.4, BED_P[2]],
    scene: ({ t, cam }) => {
      const yell = t >= word("Peanut!") - 0.1;
      const pose: Pose = { lean: 8, armR: [lerp(30, 70, ease((t - S("S04")) / 0.3)), 12], armRFwd: 82, armL: [lerp(20, 40, ease((t - S("S04")) / 0.3)), 60], armLFwd: 40, headNod: 8 };
      return shopScene(t, {
        worker: <Worker p={W_STAND} yaw={yawTo(W_STAND, BED_P)} t={t} pose={pose} face={{ eyes: "wide", mouth: flap(t, "yell", yell ? "open" : "flat"), brows: "angry" }} cam={cam} />,
      });
    },
  },
  S05: {
    mood: "shop",
    // from the right, so he runs across the frame toward the wheel (his face, not his back)
    // (S05 has no spoken word: the base follows Peanut from a slow crane up, about 2 m off so he never fills the frame)
    base: (t) => {
      const u = ease(clamp((t - S("S05")) / 2.2, 0, 1));
      return aim([2.85, lerp(0.95, 1.35, u), lerp(1.55, 1.25, u)], add(hamAt(t).pos, [0, 0.25, 0]), 40, 0.45);
    },
    keys: {},
    drift: 0.3,
    blur: 1.4,
    focus: (t) => hamAt(t).pos,
    scene: ({ t, cam }) =>
      shopScene(t, {
        worker: <Worker p={W_STAND} yaw={yawTo(W_STAND, hamAt(t).pos)} t={t} pose={{ lean: 2, armR: [30, 40], armRFwd: 30, armL: [30, 40], armLFwd: 30 }} face={{ eyes: "open", mouth: "grin", brows: "raised" }} cam={cam} />,
      }),
  },
  S06: {
    mood: "power",
    base: () => aim([-0.2, 1.3, 2.9], [1.2, 0.85, -0.72], 40, 0.5),
    keys: {
      "faster!#1": { to: (c) => push(c, 0.18), dur: 0.7 },
      "faster!#2": { to: (c) => orbit(c, 0.22, 0.05), dur: 0.85 },
    },
    drift: 0.6,
    blur: 1.0,
    focus: () => [1.5, 0.6, -0.9],
    scene: ({ t, cam }) => {
      const pump = (n: number) => bump(t, word("Faster!", n) - 0.08, word("Faster!", n) + 0.42);
      const up = Math.max(pump(1), pump(2));
      const pose: Pose = { lean: 4, armR: [lerp(70, 165, up), lerp(60, 10, up)], armRFwd: 30, armL: [60, 70], armLFwd: 40, bob: 3 * up };
      return shopScene(t, {
        worker: <Worker p={W_CHEER} yaw={1.25} t={t} pose={pose} face={{ eyes: "wide", mouth: flap(t, "yell", "grin"), brows: "raised" }} cam={cam} fc={0.25} />,
      });
    },
  },
  S07: {
    mood: "power",
    base: () => aim([1.3, 1.75, 0.65], [2.35, 1.0, -1.6], 40, 0.45),
    keys: {
      "faster!#1": { to: () => aim([0.6, 2.2, 1.4], [1.2, 3.4, -1.9], 42, 0.45), dur: 0.9 },
      "faster!#2": { to: () => aim([0.15, 2.4, 1.5], [-0.6, 2.72, -1.6], 38, 0.45), dur: 0.8 },
    },
    blur: 1.0,
    focus: (t) => cableAt(CABLE_W, clamp((t - T_PULSE_W) / PULSE_W_DUR)),
    scene: ({ t, cam }) =>
      shopScene(t, {
        worker: <Worker p={W_CHEER} yaw={1.25} t={t} pose={{ lean: 2, armR: [150, 20], armRFwd: 30, armL: [150, 20], armLFwd: 30, bob: 2 * Math.abs(Math.sin(t * 6)) }} face={{ eyes: "wide", mouth: "grin", brows: "raised" }} cam={cam} />,
      }),
  },
  S08: {
    mood: "bedroom",
    base: () => aim([0.62, 0.86, 0.95], [0.12, 0.54, 0.12], 38, 0.45),
    keys: { two: { to: () => aim([0.85, 0.82, 0.95], [0.46, 0.53, 0.37], 36, 0.45), dur: 1.0 } },
    blur: 1.4,
    focus: (t) => cableAt(CABLE_B, clamp((t - T_PULSE_B) / PULSE_B_DUR)),
    scene: ({ t, cam }) => bedScene(t, cam),
  },
  S09: {
    mood: "bedroom",
    // straight down the phone's long axis (its yaw is -0.2) so the screen reads upright
    base: () => aim([PHONE_P[0] - 0.2 * 0.24, PHONE_P[1] + 0.34, PHONE_P[2] + 0.98 * 0.24], [PHONE_P[0], PHONE_P[1], PHONE_P[2] - 0.005], 34, 0.45),
    keys: { two: { to: (c) => push(c, 0.22), dur: 0.6 } },
    drift: 0,
    blur: 2.0,
    focus: () => PHONE_P,
    scene: ({ t, cam }) => bedScene(t, cam),
  },
  S10: {
    mood: "spent",
    base: () => aim([-0.5, 1.35, 2.9], [0.82, 0.9, -0.5], 40, 0.45),
    keys: {
      "percent...": { to: (c) => push(c, 0.14), dur: 1.0 },
      "we're": { to: (c) => orbit(c, 0.12, 0.02), dur: 0.85 },
      bigger: { to: (c) => ({ ...push(c, 0.12), look: [0.72, 1.05, -0.4] }), dur: 0.7 },
    },
    blur: 1.2,
    focus: () => [0.45, 1.3, -0.1],
    scene: ({ t, cam }) => {
      const sigh = bump(t, word("Two") + 0.9, word("Two") + 1.9);
      const pose: Pose = { lean: 5 + 4 * sigh, armR: [14, 12], armRFwd: 10, armL: [14, 12], armLFwd: 10, bob: -4 * sigh, headNod: 6 + 6 * sigh, headTilt: 6 };
      const face: FaceState = { eyes: "half", mouth: flap(t, "open", "flat"), brows: t >= word("We're") ? "raised" : "worried", sweat: true };
      return (
        <>
          {shopScene(t, { worker: <Worker p={W_END} yaw={0.35} t={t} pose={pose} face={face} cam={cam} fc={0.35} /> })}
          <CastLight at={[W_END[0], 1.0, W_END[2] + 0.1]} cam={cam.pos} mood={OUTLET_MOODS.spent} />
        </>
      );
    },
  },
};

// ------------------------------------------------------------------ one setup's camera at t
const DUR: Record<string, number> = { PUSH: 0.7, PULL: 0.75, ORBIT: 0.85, CRANE: 0.9, DOLLY: 0.9, TILT: 0.7, MACRO: 0.75, PUNCH: 0.2 };
const camOf = (i: number, t: number): Cam => {
  const sh = SHOTS[i];
  const St = SETUPS[sh.id];
  const mine = BEATS.filter((b) => b.shot === sh.id && b.t > sh.t + 1e-3);
  let cam = St.base(t);
  const seen: Record<string, number> = {};
  for (const b of mine) {
    const w = b.word.toLowerCase();
    seen[w] = (seen[w] ?? 0) + 1;
    if (t < b.start) break;
    if (b.move === "PUNCH") {
      // a comic impact: a short shake that settles back (no lasting move)
      const s = bump(t, b.start, b.start + 0.35) * Math.sin((t - b.start) * 60);
      cam = { ...cam, pos: add(cam.pos, [0.035 * s, 0.025 * s, 0]) };
      continue;
    }
    const k = St.keys?.[`${w}#${seen[w]}`] ?? St.keys?.[w];
    if (!k) continue;
    const dur = k.dur ?? DUR[b.move] ?? 0.7;
    const target = k.to(cam, t);
    const u = (t - b.start) / dur;
    if (u < 1) {
      cam = mixCam(cam, target, ease(u));
      break;
    }
    cam = target;
  }
  const dr = St.drift ?? 1;
  if (dr > 0) {
    const dt = t - sh.t;
    const d = sub(cam.look, cam.pos);
    const pushed = add(cam.pos, d, Math.min(0.1, 0.014 * dt * dr));
    cam = { ...cam, pos: add(cam.look, rotY(sub(pushed, cam.look), (1.0 * dr * dt * Math.PI) / 180)) };
  }
  return cam;
};

const BLEND = 2 / FPS;
const DISSOLVE = 0.4;
const WHIP = 7;
const soft = (inn: string) => inn === "whip" || inn === "push";
const blendDur = (inn: string) => (inn === "dissolve" ? DISSOLVE : BLEND);
const withTransition = (i: number, t: number, cam: Cam): Cam => {
  const sh = SHOTS[i];
  const next = SHOTS[i + 1];
  let c = cam;
  if (next && soft(next.in) && t > next.t - 0.3) {
    const u = ease((t - (next.t - 0.3)) / 0.3);
    c = next.in === "whip" ? panned(c, WHIP * u) : { ...c, fov: c.fov * (1 - 0.08 * u) };
  }
  if (next && next.in === "dissolve" && t > next.t - DISSOLVE) {
    // push into the next place while it dissolves in
    c = push(c, 0.18 * ease((t - (next.t - DISSOLVE)) / DISSOLVE));
  }
  if (soft(sh.in) && t < sh.t + 0.35) {
    const u = ease((t - (sh.t - BLEND)) / (0.35 + BLEND));
    c = sh.in === "whip" ? panned(c, -WHIP * (1 - u)) : { ...c, fov: c.fov * (1 + 0.07 * (1 - u)) };
  }
  return c;
};

const ShotView: React.FC<{ i: number; t: number; opacity?: number }> = ({ i, t, opacity = 1 }) => {
  const St = SETUPS[SHOTS[i].id];
  const m = OUTLET_MOODS[St.mood];
  const cam = withTransition(i, t, camOf(i, t));
  return (
    <AbsoluteFill style={{ opacity }}>
      <View mood={m} cam={cam} t={t} focus={St.focus(t)} blur={St.blur} sky={false}>
        {St.scene({ t, cam })}
      </View>
    </AbsoluteFill>
  );
};

const shotAt = (t: number) => {
  let i = 0;
  while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].t) i++;
  return i;
};

export const ShortOutlet: React.FC<{ sub?: boolean; subN?: number; noCaptions?: boolean }> = ({ sub = false, subN, noCaptions = false }) => {
  const ready = useFonts();
  const ham = useHamReady();
  const g = useCurrentFrame();
  if (!ready || !ham) return <AbsoluteFill style={{ background: "#000" }} />;
  const { n, fp } = sub ? subFrame(g, subN) : { n: g, fp: g };
  const t = fp / FPS;
  const tOut = n / FPS;
  const i = shotAt(t);
  const next = SHOTS[i + 1];
  const bd = next ? blendDur(next.in) : BLEND;
  const blendIn = next && (soft(next.in) || next.in === "dissolve") && t > next.t - bd ? (t - (next.t - bd)) / bd : 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ShotView i={i} t={t} />
      {blendIn > 0 ? <ShotView i={i + 1} t={t} opacity={ease(blendIn)} /> : null}
      {!noCaptions && <Captions chunks={CHUNKS} t={tOut} />}
    </AbsoluteFill>
  );
};

/** a camera-check still: setup `id` at fraction `u` of its span (or at absolute time `at`) */
export const OutletCheck: React.FC<{ id: string; u: number; at?: number }> = ({ id, u, at }) => {
  const ready = useFonts();
  const ham = useHamReady();
  if (!ready || !ham) return <AbsoluteFill style={{ background: "#000" }} />;
  const i = SHOTS.findIndex((s) => s.id === id);
  const t0 = SHOTS[i].t;
  const t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t : TOTAL;
  const t = at ?? t0 + (t1 - t0 - 0.02) * u;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ShotView i={i} t={t} />
      <Captions chunks={CHUNKS} t={t} />
    </AbsoluteFill>
  );
};
void THREE;
