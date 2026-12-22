// The "splash revenge" Short. Every setup and beat comes from the word-anchored plan (plan/splash_plan_src.py ->
// plan.gen.ts); the camera rig is the anx2/gum rig (keys on beats, overlapping keys hand over without a snap, a slow
// drift, push / whip transitions with a 2-frame blend; unknown keys throw).
// Places: the bus stop (S01-S07), the sidewalk to his house (S08), his front yard at dusk (S10-S11), his street in the
// rain (S12-S15).
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Character3D, headOf, seatedY } from "../inkbeat/char/Character3D";
import { setProbe } from "../inkbeat/core/probe";
import { planBlur, subAt } from "../inkbeat/core/blurPlan";
import { gaitPhase, MOVES } from "../inkbeat/char/moves";
import type { CharacterSpec, FaceState, Pose } from "../inkbeat/char/Character3D";
import { Captions, makeChunks } from "../inkbeat/core/captions";
import type { Word } from "../inkbeat/core/captions";
import { CastLight } from "../inkbeat/core/castLight";
import { subFrame, useFonts } from "../inkbeat/core/frame";
import { holdInFront } from "../inkbeat/core/ik";
import { boxG, M } from "../inkbeat/core/kit";
import { aim, panned } from "../inkbeat/core/rig";
import type { Cam } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { SPLASH_CAST } from "./cast";
import { SPLASH_MOODS } from "./moods";
import { BEATS, DURATION, FPS, SHOTS, WORDS } from "./plan.gen";
import { BusStop, CAR, Car, Drips, HideBush, HX, LANE_Z, MudWave, Notepad, Notes, PriceTag, PUD1, PUD2, Puddle, Rain, Ripples, ST, StepsCard, STOP, Street } from "./sets";

export const SPLASH_FRAMES = DURATION;
const TOTAL = DURATION / FPS;
const CHUNKS = makeChunks(WORDS as unknown as Word[], TOTAL);
type Who = CharacterSpec;
const C = SPLASH_CAST;
const D2R = Math.PI / 180;

// ------------------------------------------------------------------ small math
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (u: number) => {
  const x = clamp(u);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const mixV = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const mixCam = (a: Cam, b: Cam, u: number): Cam => ({ pos: mixV(a.pos, b.pos, u), look: mixV(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll ?? 0, b.roll ?? 0, u) });
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const rotY = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
const push = (c: Cam, f: number): Cam => ({ ...c, pos: add(c.pos, sub(c.look, c.pos), f) });
const orbit = (c: Cam, a: number): Cam => ({ ...c, pos: add(c.look, rotY(sub(c.pos, c.look), a)) });
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9%']/g, "");
const word = (w: string, n = 1) => {
  let k = 0;
  for (const x of WORDS) if (norm(x[0] as string) === w.toLowerCase() && ++k === n) return x[1] as number;
  throw new Error(`word "${w}" #${n} not in the timings`);
};
const S = (id: string) => SHOTS.find((s) => s.id === id)!.t;
const qn = (v: number, q = 60) => Math.round(v * q) / q;
/** a car-local point to world: the car at `p`, turned `yaw` (front = +x) */
const carToWorld = (p: V3, yaw: number, l: V3): V3 => add(p, rotY(l, yaw));

// ------------------------------------------------------------------ people
const YAW_X = Math.PI / 2; // facing +x
const YAW_ROAD = Math.PI; // facing -z (the road, from the near sidewalk)
const YOU_STOP: V3 = [STOP[0] + 0.15, ST.curbH, STOP[2]];
const YOU_HEAD = headOf(YOU_STOP, C.you.height, C.you.build);

/** a seated driver inside a car frame (the car's children): facing +x, hands up at the wheel */
const Driver: React.FC<{ who: Who; t: number; face: FaceState; bob?: number; pose?: Pose }> = ({ who, t, face, bob = 0, pose }) => (
  <Character3D
    {...who}
    position={[CAR.driverX - 0.2, seatedY(CAR.seatTop, who.height, who.build), CAR.driverZ]}
    yaw={YAW_X}
    t={t}
    pose={{ sit: true, armL: [62, 58], armLFwd: 72, armR: [62, 58], armRFwd: 72, headNod: bob, ...pose }}
    face={face}
  />
);
/** the driver's head in car-local space */
const driverHeadLocal = (who: Who): V3 => headOf([CAR.driverX - 0.2, seatedY(CAR.seatTop, who.height, who.build), CAR.driverZ], who.height, who.build);

/** on all fours: a sitting body tipped forward 90° (thighs straight down, shins back along the ground), arms reaching
 * down; `ph` drives an alternating crawl at ~1.6 Hz (no strobing) */
const HIP_Y = 0.52;
const Crawler: React.FC<{ who: Who; hip: V3; yaw: number; t: number; ph: number; face: FaceState }> = ({ who, hip, yaw, t, ph, face }) => {
  // a planted crawl: the phase follows the ground covered, so hands and knees never slide
  return <Character3D {...who} position={[hip[0], hip[1] - HIP_Y, hip[2]]} yaw={yaw} t={t} pose={{ rig: MOVES.crawl(ph) }} face={face} />;
};

// ------------------------------------------------------------------ timing
const T_HIT1 = word("puddle") - 0.02; // his front wheel hits the bus-stop puddle
const V1 = 12.5;
const T_BIG = word("big");
const T_HIT2 = word("puddle", 2) - 0.02; // your front wheel hits his puddle
const V2 = 15;
const T_DOOR = S("S13") + 0.12;
const T_OUT = T_DOOR + 0.45;
/** his car on the way past the bus stop: its centre x at t (front wheel x+1.25 reaches the puddle at T_HIT1) */
const car1X = (t: number) => PUD1.c[0] - 1.25 + V1 * (t - T_HIT1);
const car2X = (t: number) => PUD2.c[0] - 1.25 + V2 * (t - T_HIT2);
const CAR_Z = LANE_Z + 0.05;
const RED = "#d8342a";
/** wipers: one sweep out and back in the first 0.5 s of every 1.2 s, parked flat otherwise (~0.8 Hz, no strobing) */
const sweep = (t: number) => {
  const x = ((t % 1.3) + 1.3) % 1.3;
  return x < 0.38 ? Math.sin((Math.PI * x) / 0.38) : 0;
};
const YELLOW = "#f2c230";
/** your parked yellow car down his street (S12, S14) */
const MY_CAR: V3 = [HX - 15, 0, CAR_Z + 0.55];

// ------------------------------------------------------------------ setups
type Key = { to: (prev: Cam, t: number) => Cam; dur?: number };
type Ctx = { t: number; tOut: number; cam: Cam };
type Setup = {
  mood: keyof typeof SPLASH_MOODS;
  blur: number;
  sky?: boolean;
  base: (t: number) => Cam;
  keys?: Record<string, Key>;
  focus: (t: number) => V3;
  cast?: (t: number) => V3 | null;
  drift?: number;
  shake?: (t: number) => number;
  scene: (c: Ctx) => React.ReactNode;
};

const hitShake = (t0: number) => (t: number) => (t > t0 && t < t0 + 0.32 ? Math.sin((t - t0) * 42) * (1 - (t - t0) / 0.32) : 0);

/** you at the bus stop: dry until the wave lands, then soaked; `pose` / `face` per shot */
const youStop = (t: number, pose: Pose, face: FaceState, yaw = YAW_ROAD, faceCam?: V3, faceAmt = 0) => {
  const wet = t >= S("S03") - 2 / FPS; // soaked from the cut on (the wave lands as S01 whips into S03)
  return (
    <>
      <Character3D {...(wet ? C.youWet : C.you)} position={YOU_STOP} yaw={yaw} t={t} pose={pose} face={face} faceCamera={faceCam} faceCameraAmount={faceAmt} />
      {wet ? <Drips p={YOU_STOP} top={YOU_HEAD[1] - ST.curbH} t={t} /> : null}
    </>
  );
};
const stopSet = (t: number, drain = 0) => (
  <>
    <Street />
    <BusStop />
    <Puddle {...PUD1} drain={drain} />
  </>
);

const SETUPS: Record<string, Setup> = {
  // low by the curb: the puddle in front, you at the BUS STOP; his red car speeds in and slams through the puddle
  S01: {
    mood: "day",
    blur: 0.6,
    drift: 1.0,
    base: () => aim([5.6, 0.95, 4.15], [0.1, 1.05, 3.85], 50, 0.42),
    keys: {
      bus: { to: (c) => push(c, 0.08), dur: 0.8 },
      car: { to: (c) => ({ ...c, look: add(c.look, [-0.8, 0.05, -0.5]), fov: 52 }), dur: 0.8 },
    },
    shake: hitShake(T_HIT1 + 0.25),
    focus: (t) => (t < T_HIT1 ? YOU_HEAD : add(PUD1.c, [0, 0.6, 0.8])),
    cast: () => add(YOU_HEAD, [0.4, 0.2, -0.6]),
    scene: ({ t }) => {
      const flinch = t > T_HIT1 + 0.15;
      return (
        <>
          {stopSet(t, clamp((t - T_HIT1) / 0.4))}
          {youStop(t, flinch ? { armL: [60, 90], armLFwd: 40, armR: [60, 90], armRFwd: 40, lean: -8 } : { armL: [10, 14], armR: [10, 14], headNod: 4 }, flinch ? { eyes: "closed", mouth: "o", brows: "raised" } : { eyes: "open", mouth: "smile", brows: "neutral", look: 0.3 * Math.sin(t * 1.3) }, YAW_X + 0.15)}
          <Car p={[car1X(t), 0, CAR_Z]} paint={RED} spin={(car1X(t) / CAR.wheelR) % (Math.PI * 2)} winDown>
            <Driver who={C.driver} t={t} face={{ eyes: "half", mouth: "smirk", brows: "neutral" }} bob={8 * Math.sin(t * 11)} />
          </Car>
          <MudWave at={[PUD1.c[0], 0.02, PUD1.c[2] - 0.1]} u={t - T_HIT1} s={1.0} />
        </>
      );
    },
  },
  // medium on you: drenched mud-brown, frozen, dripping; the tilt runs down you
  S03: {
    mood: "day",
    blur: 0.8,
    base: () => aim(add(YOU_HEAD, [0.35, -0.15, -2.6]), add(YOU_HEAD, [0.0, -0.35, 0]), 46, 0.42),
    keys: {
      head: { to: (c) => ({ ...c, look: add(c.look, [0, -0.22, 0]), pos: add(c.pos, [0, -0.08, 0]), fov: c.fov * 1.08 }), dur: 0.9 },
    },
    focus: () => add(YOU_HEAD, [0, -0.3, 0]),
    cast: () => add(YOU_HEAD, [0.4, 0.2, -0.6]),
    scene: ({ t }) => (
      <>
        {stopSet(t, 1)}
        {youStop(t, { armL: [26, 12], armLFwd: 10, armR: [26, 12], armRFwd: 10 }, { eyes: "wide", mouth: "flat", brows: "raised", blink: false })}
        <MudWave at={[PUD1.c[0], 0.02, PUD1.c[2] - 0.1]} u={t - T_HIT1} s={1.0} />
      </>
    ),
  },
  // behind you: you shake a fist after the car driving away; on "Big" the camera orbits round to your calm face
  S04: {
    mood: "day",
    blur: 0.6,
    base: () => aim(add(YOU_STOP, [-1.5, 1.75, 2.3]), add(YOU_STOP, [0.75, 1.5, -0.3]), 48, 0.42),
    keys: {
      yell: { to: (c) => push(c, 0.12), dur: 0.7 },
      big: { to: () => aim(add(YOU_HEAD, [1.35, -0.02, 1.95]), add(YOU_HEAD, [0.0, -0.18, 0]), 42, 0.42), dur: 0.95 },
    },
    focus: (t) => (t < T_BIG ? add(YOU_STOP, [3, 1.4, -1.2]) : YOU_HEAD),
    cast: () => add(YOU_HEAD, [0.4, 0.2, -0.6]),
    scene: ({ t, cam }) => {
      const calm = t > T_BIG - 0.1;
      const turn = ease((t - (T_BIG - 0.2)) / 0.6);
      const shake = 14 * Math.sin(t * 2 * Math.PI * 1.8);
      const pose: Pose = calm ? { armL: [lerp(118, 96, turn), lerp(72, 92, turn)], armLFwd: lerp(30, 60, turn), armR: [14, 20] } : { armL: [118 + shake, 72], armLFwd: 30, armR: [14, 20], lean: 6 };
      return (
        <>
          {stopSet(t, 1)}
          {youStop(t, pose, calm ? { eyes: "half", mouth: "smirk", brows: "neutral" } : { eyes: "squint", mouth: "o", brows: "angry" }, lerp(YAW_X - 0.25, 0.62, turn), cam.pos, 0.3 * turn)}
          <Car p={[car1X(t), 0, CAR_Z]} paint={RED} spin={(car1X(t) / CAR.wheelR) % (Math.PI * 2)} winDown />
        </>
      );
    },
  },
  // tracking his car at the open driver window: he bobs to loud music; notes pour out
  S06: {
    mood: "day",
    blur: 0.6,
    drift: 0.6,
    base: (t) => {
      const p: V3 = [car6X(t), 0, CAR_Z];
      const h = carToWorld(p, 0, driverHeadLocal(C.driver));
      return aim(add(h, [1.9, -0.04, -2.7]), add(h, [0.1, -0.1, 0]), 44, 0.42);
    },
    keys: {
      loud: { to: (c) => orbit(c, -0.28), dur: 0.85 }, // c is the base at t, already riding with the car
    },
    focus: (t) => carToWorld([car6X(t), 0, CAR_Z], 0, driverHeadLocal(C.driver)),
    cast: (t) => add(carToWorld([car6X(t), 0, CAR_Z], 0, driverHeadLocal(C.driver)), [0.4, 0.3, -0.6]),
    scene: ({ t }) => {
      const p: V3 = [car6X(t), 0, CAR_Z];
      const win = carToWorld(p, 0, [0.05, 1.22, -CAR.W / 2]);
      return (
        <>
          <Street />
          <Car p={p} paint={RED} spin={(p[0] / CAR.wheelR) % (Math.PI * 2)} winDown>
            <Driver who={C.driver} t={t} face={{ eyes: "closed", mouth: "grin", brows: "raised" }} bob={12 * Math.sin(t * 2 * Math.PI * 1.7)} pose={{ headTilt: 8 * Math.sin(t * 2 * Math.PI * 0.85) }} />
          </Car>
          <Notes p={win} t={t} dir={[-0.9, 0.55, -1.0]} n={8} />
        </>
      );
    },
  },
  // medium-close: still dripping, you hold up a little card: 3 STEPS
  S07: {
    mood: "day",
    blur: 0.8,
    base: () => aim(add(YOU_HEAD, [0.4, -0.2, -2.05]), add(YOU_HEAD, [0.02, -0.3, 0]), 44, 0.42),
    focus: () => add(YOU_HEAD, [0, -0.2, -0.2]),
    cast: () => add(YOU_HEAD, [0.4, 0.2, -0.6]),
    scene: ({ t, cam }) => {
      const up = ease((t - S("S07") + 0.05) / 0.35);
      const h = holdInFront({ position: YOU_STOP, yaw: YAW_ROAD, height: C.you.height, build: C.you.build, side: "L", forward: lerp(0.12, 0.32, up), up: lerp(0.35, 0.56, up), out: lerp(0.16, 0.05, up) });
      const card = add(h.hand, [0.02, 0.13, -0.02]);
      return (
        <>
          {stopSet(t, 1)}
          {youStop(t, { ...(h.pose as Pose), armR: [16, 18], armRFwd: 10 }, { eyes: "half", mouth: "smirk", brows: "raised" }, YAW_ROAD)}
          <StepsCard p={card} r={[0, Math.atan2(cam.pos[0] - card[0], cam.pos[2] - card[2]), 0.06]} />
        </>
      );
    },
  },
  // low on the sidewalk: you crawl on all fours after his car, up to his house (mailbox 42); the crane rises on "home"
  S08: {
    mood: "day",
    blur: 0.6,
    drift: 0.5,
    base: (t) => {
      const h = crawlHip(t);
      return aim(add(h, [2.4, 0.35, -1.55]), add(h, [0.6, 0.05, 0.1]), 50, 0.42);
    },
    keys: {
      crawl: { to: (c, t) => {
        const h = crawlHip(t);
        return aim(add(h, [1.7, 0.4, -1.75]), add(h, [0.7, 0.1, 0.2]), 50, 0.42);
      }, dur: 0.6 },
      home: { to: (c, t) => {
        const h = crawlHip(t);
        return aim(add(h, [-1.9, 2.0, -3.4]), mixV(h, [HX - 0.5, 1.8, 7.5], 0.6), 54, 0.42);
      }, dur: 0.9 },
    },
    focus: (t) => crawlHip(t),
    cast: (t) => add(crawlHip(t), [0.3, 0.6, -0.6]),
    scene: ({ t }) => {
      const h = crawlHip(t);
      const c = car8(t);
      return (
        <>
          <Street />
          <Driveway />
          <Crawler who={C.youWet} hip={h} yaw={YAW_X} t={t} ph={gaitPhase("crawl", h[0], C.youWet.height, C.youWet.build)} face={{ eyes: "squint", mouth: "flat", brows: "angry" }} />
          <Car p={c.p} yaw={c.yaw} paint={RED} spin={c.s / CAR.wheelR} />
        </>
      );
    },
  },
  // dusk: your eyes peek out of the bush in his front yard, his windows lit
  S10: {
    mood: "dusk",
    blur: 0.8,
    base: () => aim(add(BUSH, [1.4, 1.35, -3.7]), add(BUSH, [0.05, 1.12, 0.2]), 46, 0.42),
    keys: {
      bushes: { to: (c) => push(c, 0.22), dur: 0.8 },
    },
    focus: () => add(BUSH, [0.1, 1.1, 0]),
    cast: () => add(BUSH, [0.6, 1.5, -0.8]),
    scene: ({ t }) => {
      const look = qn(0.55 * Math.sin((t - S("S10")) * 2.2), 8);
      return (
        <>
          <Street lit={1} />
          <Driveway car />
          <HideBush p={BUSH} rustle={t < S("S10") + 0.4 ? 0.6 : 0.12} />
          <Character3D {...C.you} position={HIDE} yaw={HIDE_YAW} t={t} pose={{ sit: true, armL: [20, 70], armLFwd: 60, armR: [20, 70], armRFwd: 60, headNod: -4 }} face={{ eyes: "squint", mouth: "flat", brows: "angry", look }} />
        </>
      );
    },
  },
  // close insert: your notepad in the bush: DAY 7 and "7:00 OUT"
  S11: {
    mood: "dusk",
    blur: 1.0,
    base: () => aim(add(PAD, rotY([0.05, 0.06, 0.85], HIDE_YAW)), add(PAD, [0.0, 0.0, 0]), 40, 0.42),
    focus: () => PAD,
    cast: () => add(PAD, [0.3, 0.4, -0.4]),
    scene: ({ t, cam }) => (
      <>
        <Street lit={1} />
        <Driveway car />
        <HideBush p={BUSH} rustle={0.08} />
        <Character3D {...C.you} position={HIDE11P} yaw={HIDE_YAW} t={t} pose={{ sit: true, ...(pad11().pose as Pose), armR: [40, 80], armRFwd: 70, headNod: 6 }} face={{ eyes: "squint", mouth: "smirk", brows: "angry" }} />
        <Notepad p={PAD} r={[-0.05, Math.atan2(cam.pos[0] - PAD[0], cam.pos[2] - PAD[2]), 0.04]} s={1.6} />
      </>
    ),
  },
  // rainy morning: the crane comes down from the grey sky to his puddle and house; your yellow car waits down the street
  S12: {
    mood: "rain",
    blur: 0.6,
    base: () => aim([HX + 6.5, 4.2, -2.2], [HX - 2.0, 4.6, 6.5], 52, 0.42),
    keys: {
      rainy: { to: () => aim([HX + 5.8, 1.6, -1.4], [HX - 6.5, 1.0, 3.2], 52, 0.42), dur: 1.0 },
    },
    focus: () => add(PUD2.c, [0, 0.4, 0]),
    cast: () => [HX, 2, 6],
    scene: ({ t }) => (
      <>
        <Street wet={1} />
        <Driveway car wet />
        <Puddle {...PUD2} sky="#b8c4d8" />
        <Ripples {...PUD2} t={t} />
        <Car p={MY_CAR} paint={YELLOW} wipe={0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 0.9)} wet={1}>
          <Driver who={C.you} t={t} face={{ eyes: "squint", mouth: "smirk", brows: "angry" }} />
        </Car>
        <Rain c={[HX + 1, 0, 2.5]} t={t} hx={9} hz={7} h={7} />
      </>
    ),
  },
  // his front door opens: he steps out in a brand-new white suit (price tag on the sleeve), admiring himself
  S13: {
    mood: "rain",
    blur: 0.8,
    base: () => aim([HX + 1.3, 1.6, ST.houseZ - 4.4], [HX - 0.05, 1.45, ST.houseZ - 0.8], 46, 0.42),
    keys: {
      brandnew: { to: () => aim(add(him13(word("brandnew") + 0.6).head, [0.75, -0.25, -1.55]), add(him13(word("brandnew") + 0.6).head, [0.05, -0.55, 0]), 44, 0.42), dur: 0.8 },
    },
    focus: (t) => him13(t).head,
    cast: (t) => add(him13(t).head, [0.5, 0.3, -0.7]),
    scene: ({ t }) => {
      const m = him13(t);
      const admire = t > T_OUT + 0.4;
      const lap = ease((t - (T_OUT + 0.4)) / 0.4);
      return (
        <>
          <Street wet={1} door={ease((t - T_DOOR) / 0.45)} />
          <Driveway car wet />
          <Character3D {...C.suit} position={m.p} yaw={YAW_ROAD} t={t} pose={m.walking ? { walk: (t - T_OUT) * 3.2, armL: [12, 14], armR: [12, 14] } : { armL: [lerp(12, 64, lap), lerp(14, 118, lap)], armLFwd: 70, armR: [lerp(12, 64, lap), lerp(14, 118, lap)], armRFwd: 70, headNod: admire ? 16 : 0 }} face={{ eyes: admire ? "half" : "open", mouth: "smirk", brows: "raised" }} />
          <PriceTag p={tagAt(m.p, admire ? lap : 0)} yaw={Math.PI} t={t} />
          <Rain c={[HX, 0, ST.houseZ - 3]} t={t} hx={4} hz={3} h={6} n={260} />
        </>
      );
    },
  },
  // through your windshield, wipers going: your grin, hands on the wheel
  S14: {
    mood: "rain",
    blur: 0.8,
    base: () => {
      const h = carToWorld(MY_CAR, 0, driverHeadLocal(C.you));
      return aim(add(h, [3.0, 0.42, 0.28]), add(h, [0, -0.06, 0]), 40, 0.42);
    },
    focus: () => carToWorld(MY_CAR, 0, driverHeadLocal(C.you)),
    cast: () => add(carToWorld(MY_CAR, 0, driverHeadLocal(C.you)), [0.6, 0.4, 0.4]),
    shake: (t) => 0.25 * Math.sin(t * 31),
    scene: ({ t }) => (
      <>
        <Street wet={1} />
        <Car p={MY_CAR} paint={YELLOW} wipe={sweep(t)} wet={1}>
          <Driver who={C.you} t={t} face={{ eyes: "squint", mouth: "grin", brows: "angry" }} pose={{ lean: 10 }} />
        </Car>
        <Rain c={add(MY_CAR, [2, 0, 0])} t={t} hx={3} hz={3} h={4} n={220} />
      </>
    ),
  },
  // low at his puddle: your car blasts through, the brown wave buries him; he freezes, dripping, in your bus-stop pose
  S15: {
    mood: "rain",
    blur: 0.6,
    drift: 0.8,
    base: () => aim([HX + 5.6, 0.95, 4.3], [HX + 0.2, 1.05, 3.55], 48, 0.42),
    keys: {
      now: { to: () => aim(add(HIM15_HEAD, [0.4, -0.15, -2.4]), add(HIM15_HEAD, [0, -0.38, 0]), 46, 0.42), dur: 0.7 },
      even: { to: () => aim(add(HIM15_HEAD, [1.3, 0.1, -4.6]), add(HIM15_HEAD, [-0.4, -0.6, 0]), 50, 0.42), dur: 1.0 },
    },
    shake: hitShake(T_HIT2 + 0.22),
    focus: () => add(HIM15_HEAD, [0, -0.4, 0]),
    cast: () => add(HIM15_HEAD, [0.5, 0.3, -0.7]),
    scene: ({ t }) => {
      const wet = t > T_HIT2 + 0.3;
      const flinch = t > T_HIT2 + 0.12 && t < T_HIT2 + 0.45;
      return (
        <>
          <Street wet={1} />
          <Driveway car wet />
          <Puddle {...PUD2} sky="#b8c4d8" drain={clamp((t - T_HIT2) / 0.4)} />
          <Ripples {...PUD2} t={t} n={6} />
          <Character3D
            {...(wet ? C.suitWet : C.suit)}
            position={HIM15}
            yaw={YAW_ROAD - 0.9}
            t={t}
            pose={wet && !flinch ? { armL: [26, 12], armLFwd: 10, armR: [26, 12], armRFwd: 10 } : flinch ? { armL: [60, 90], armLFwd: 40, armR: [60, 90], armRFwd: 40, lean: -8 } : { armL: [64, 118], armLFwd: 70, armR: [64, 118], armRFwd: 70, headNod: 16 }}
            face={wet && !flinch ? { eyes: "wide", mouth: "flat", brows: "raised", blink: false } : flinch ? { eyes: "closed", mouth: "o", brows: "raised" } : { eyes: "half", mouth: "smirk", brows: "raised" }}
          />
          {!wet ? <PriceTag p={tagAt(HIM15, 1, YAW_ROAD - 0.9)} yaw={Math.PI - 0.9} t={t} /> : null}
          {wet ? <Drips p={HIM15} top={HIM15_HEAD[1] - ST.curbH} t={t} seed={5} /> : null}
          <Car p={[car2X(t), 0, CAR_Z]} paint={YELLOW} spin={(car2X(t) / CAR.wheelR) % (Math.PI * 2)} wipe={0.5 + 0.5 * Math.sin(t * 6.3)} wet={1}>
            <Driver who={C.you} t={t} face={{ eyes: "squint", mouth: "grin", brows: "angry" }} />
          </Car>
          <MudWave at={[PUD2.c[0], 0.02, PUD2.c[2] - 0.1]} u={t - T_HIT2} s={1.05} seed={4} />
          <Rain c={[HX + 1, 0, 3]} t={t} hx={5} hz={4} h={6} n={300} />
        </>
      );
    },
  },
};

// ------------------------------------------------------------------ S06: his car driving on past the houses
const car6X = (t: number) => 9 + 7.5 * (t - S("S06"));

// ------------------------------------------------------------------ S08: the crawl and his car turning into the driveway
const DRIVE_X = HX + 3.4;
/** the driveway slab beside his house; `car` parks his red car on it */
const Driveway: React.FC<{ car?: boolean; wet?: boolean }> = ({ car = false, wet = false }) => (
  <group>
    <M g={boxG(3.0, 0.02, ST.houseZ + 6 - ST.roadZ)} c={wet ? "#8a8690" : "#b8b2aa"} tex="concrete" p={[DRIVE_X, ST.curbH + 0.01, (ST.houseZ + 6 + ST.roadZ) / 2]} cast={false} />
    {car ? <Car p={[DRIVE_X, ST.curbH, ST.houseZ - 2.6]} yaw={-Math.PI / 2} paint={RED} wet={wet ? 1 : 0} /> : null}
  </group>
);
/** a hurried crawl, m/s: about 1.8 cycles a second */
const CRAWL_V = 1.3;
const crawlHip = (t: number): V3 => {
  const u = clamp((t - S("S08")) / (S("S10") - S("S08")));
  return [HX - 3.4 - CRAWL_V * (S("S10") - S("S08")) * (1 - u), ST.curbH + HIP_Y, 4.45];
};
/** his car: along the near lane, then a quarter turn into the driveway (arc length s for the wheels) */
const car8 = (t: number): { p: V3; yaw: number; s: number } => {
  const u = clamp((t - S("S08")) / 3.3);
  const R = 3.2;
  const x0 = DRIVE_X - R - 9;
  const straight = 9;
  const arc = (Math.PI / 2) * R;
  const s = (straight + arc + 2.5) * (1 - (1 - u) * (1 - u));
  if (s < straight) return { p: [x0 + s, 0, CAR_Z], yaw: 0, s };
  if (s < straight + arc) {
    const a = (s - straight) / R;
    return { p: [x0 + straight + R * Math.sin(a), ST.curbH * clamp(a / 1.2), CAR_Z + R * (1 - Math.cos(a))], yaw: -a, s };
  }
  return { p: [DRIVE_X, ST.curbH, CAR_Z + R + (s - straight - arc)], yaw: -Math.PI / 2, s };
};

// ------------------------------------------------------------------ S10-S11: the bush beside his porch
const BUSH: V3 = [HX - 3.2, ST.curbH, ST.houseZ - 1.6];
const HIDE_YAW = YAW_X + 0.9; // facing his door side, turned toward the street (the camera)
const HIDE: V3 = [BUSH[0] - 0.05, seatedY(ST.curbH + 0.73, C.you.height, C.you.build), BUSH[2] + 0.12];
const HIDE11: V3 = add(BUSH, rotY([0, 0, 0.5], HIDE_YAW), 1);
const HIDE11P: V3 = [HIDE11[0], seatedY(ST.curbH + 0.45, C.you.height, C.you.build), HIDE11[2]];
const pad11 = () => holdInFront({ position: HIDE11P, yaw: HIDE_YAW, height: C.you.height, build: C.you.build, side: "L", forward: 0.34, up: 0.5, out: 0.04 });
const PAD: V3 = add(pad11().hand, [0, 0.12, 0.0]);

// ------------------------------------------------------------------ S13 / S15: him
const DOOR_IN: V3 = [HX, ST.curbH + 0.2, ST.houseZ + 0.35];
const PORCH: V3 = [HX, ST.curbH + 0.2, ST.houseZ - 0.85];
const him13 = (t: number) => {
  const u = ease((t - T_OUT) / 0.9);
  const p = mixV(DOOR_IN, PORCH, u);
  return { p, head: headOf(p, C.suit.height, C.suit.build), walking: t > T_OUT && u < 1 };
};
/** the price tag hangs from his right cuff (his -x side when facing -z); `lap` raises it with the lapel grab */
const tagAt = (p: V3, lap: number, yaw = YAW_ROAD): V3 => add(p, rotY([-(0.33 - 0.17 * lap), 0.88 + 0.36 * lap, 0.06 + 0.16 * lap], yaw));
const HIM15: V3 = [HX + 0.35, ST.curbH, 4.25];
const HIM15_HEAD = headOf(HIM15, C.suit.height, C.suit.build);

// ------------------------------------------------------------------ one setup's camera at t (the gum rig)
const DUR: Record<string, number> = { PUSH: 0.7, PULL: 0.75, ORBIT: 0.85, CRANE: 0.9, PUNCH: 0.22, TILT: 0.7, DOLLY: 0.6 };
const keyName = (w: string) => w.split(" ")[0].toLowerCase().replace(/[^a-z0-9']/g, "");
for (const sh of SHOTS) if (!SETUPS[sh.id]) throw new Error(`no setup for ${sh.id}`);
const camOf = (i: number, t: number): Cam => {
  const sh = SHOTS[i];
  const St = SETUPS[sh.id];
  const mine = BEATS.filter((b) => b.shot === sh.id && b.t > sh.t + 1e-3);
  for (const b of mine) if (!St.keys?.[keyName(b.word)]) throw new Error(`${sh.id}: no camera key for beat "${b.word}"`);
  let cam = St.base(t);
  for (let j = 0; j < mine.length; j++) {
    const b = mine[j];
    const k = St.keys![keyName(b.word)];
    const dur = k.dur ?? DUR[b.move] ?? 0.7;
    if (t < b.start) break;
    const target = k.to(cam, t);
    const u = (t - b.start) / dur;
    cam = u < 1 ? mixCam(cam, target, ease(u)) : target;
    if (u < 1 && !(mine[j + 1] && t >= mine[j + 1].start)) break;
  }
  const dr = St.drift ?? 1;
  if (dr > 0) {
    const dt = t - sh.t;
    const d = sub(cam.look, cam.pos);
    const pushed = add(cam.pos, d, Math.min(0.12, 0.016 * dt * dr));
    cam = { ...cam, pos: add(cam.look, rotY(sub(pushed, cam.look), (1.0 * dr * dt * Math.PI) / 180)) };
  }
  const shake = St.shake ? St.shake(t) : 0;
  if (shake) {
    const a = 0.005 * len(sub(cam.look, cam.pos)) * shake;
    cam = { ...cam, look: add(cam.look, [a, a * 0.6, 0]) };
  }
  return cam;
};

const BLEND = 2 / FPS;
const WHIP = 7;
const soft = (inn: string) => inn === "whip" || inn === "push";
const withTransition = (i: number, t: number, cam: Cam): Cam => {
  const sh = SHOTS[i];
  const next = SHOTS[i + 1];
  let c = cam;
  if (next && soft(next.in) && t > next.t - 0.3) {
    const u = ease((t - (next.t - 0.3)) / 0.3);
    c = next.in === "whip" ? panned(c, WHIP * u) : { ...c, fov: c.fov * (1 - 0.08 * u) };
  }
  if (soft(sh.in) && t < sh.t + 0.35) {
    const u = ease((t - (sh.t - BLEND)) / (0.35 + BLEND));
    c = sh.in === "whip" ? panned(c, -WHIP * (1 - u)) : { ...c, fov: c.fov * (1 + 0.07 * (1 - u)) };
  }
  return c;
};

const ShotView: React.FC<{ i: number; t: number; tOut: number; opacity?: number }> = ({ i, t, tOut, opacity = 1 }) => {
  const St = SETUPS[SHOTS[i].id];
  const m = SPLASH_MOODS[St.mood];
  const cam = withTransition(i, t, camOf(i, t));
  const castAt = St.cast ? St.cast(t) : null;
  return (
    <AbsoluteFill style={{ opacity }}>
      <View mood={m} cam={cam} t={t} focus={St.focus(t)} blur={St.blur} sky={St.sky ?? true}>
        {St.scene({ t, tOut, cam })}
        {castAt ? <CastLight at={castAt} cam={cam.pos} mood={m} /> : null}
      </View>
    </AbsoluteFill>
  );
};

const shotAt = (t: number) => {
  let i = 0;
  while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].t) i++;
  return i;
};

/** exposures per output frame (adaptive motion blur); the cars count as movers */
export const splashBlur = () =>
  planBlur({
    frames: Math.round(TOTAL * FPS),
    camAt: (t) => { const i = shotAt(t); return { shot: i, cam: withTransition(i, t, camOf(i, t)) }; },
    movers: (t) => [[car1X(t), 0.6, CAR_Z], [car2X(t), 0.6, CAR_Z], add(car8(t).p, [0, 0.6, 0])],
  });
export const ShortSplash: React.FC<{ sub?: boolean; noCaptions?: boolean; plan?: number[] }> = ({ sub = false, noCaptions = false, plan }) => {
  const ready = useFonts();
  const g = useCurrentFrame();
  if (!ready) return <AbsoluteFill style={{ background: "#000" }} />;
  const { n, fp } = plan ? subAt(plan, g) : sub ? subFrame(g) : { n: g, fp: g };
  const t = fp / FPS;
  const tOut = n / FPS;
  const i = shotAt(t);
  const next = SHOTS[i + 1];
  const blendIn = next && soft(next.in) && t > next.t - BLEND ? (t - (next.t - BLEND)) / BLEND : 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ShotView i={i} t={t} tOut={tOut} />
      {blendIn > 0 ? <ShotView i={i + 1} t={t} tOut={tOut} opacity={blendIn} /> : null}
      {!noCaptions && <Captions chunks={CHUNKS} t={tOut} />}
    </AbsoluteFill>
  );
};

/** a camera-check still: setup `id` at fraction `u` of its span (or at absolute time `at`) */
export const SplashCheck: React.FC<{ id: string; u: number; at?: number; noCaptions?: boolean }> = ({ id, u, at, noCaptions = false }) => {
  const ready = useFonts();
  if (!ready) return <AbsoluteFill style={{ background: "#000" }} />;
  const i = SHOTS.findIndex((s) => s.id === id);
  const t0 = SHOTS[i].t;
  const t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t : TOTAL;
  const t = at ?? t0 + (t1 - t0 - 0.02) * u;
  setProbe(true);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ShotView i={i} t={t} tOut={Math.round(t * FPS) / FPS} />
      {!noCaptions && <Captions chunks={CHUNKS} t={t} />}
    </AbsoluteFill>
  );
};

void D2R;
