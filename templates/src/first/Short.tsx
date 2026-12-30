// The example Short: a banana peel, a coffee, two seconds. Copy this folder's layout for your own (plan/first_plan_src.py, cast, Short, openings).
// It shows, in four setups, the four things a new Short should not do by hand: a cup the hand holds by itself (holds), a line a character really
// says (mouthFrom), a fall from a studio recording (motionOf), and movements tied to words (word), never to typed seconds.
import { MOUTH } from "./mouth.gen";
import * as PLAN from "./plan.gen";
import { CUP, CupShape, KID, LADY, Peel, YOU } from "./cast";
import { add, buildShort, clamp, E_, handOf, headAt, lookAt, Man, reach, timeline, up } from "../batch/engine";
import type { Rig, Setup, V3, Who } from "../batch/engine";
import { Street, StreetBoard } from "../demo/Street";
import { faceAt } from "../inkbeat/char/emotions";
import { holdDirs } from "../inkbeat/char/hold";
import { motionOf } from "../inkbeat/char/motion";
import { alive, MOVES } from "../inkbeat/char/moves";
import { mouthFrom } from "../inkbeat/char/speak";
import { MOODS } from "../inkbeat/core/moods";
import { aim } from "../inkbeat/core/rig";
import { BANANA } from "../inkbeat/mocap/banana";

const { word, S } = timeline(PLAN);
const say = mouthFrom(MOUTH), slip = motionOf(BANANA);

// ---- where everybody stands (metres; yaw 0 = toward the lens)
const P0: V3 = [-0.35, 0, -1.3], PEEL: V3 = [-0.07, 0, 0.5], LP: V3 = [0.95, 0, -1.2], KP: V3 = [-1.2, 0, -1.9];
/** the recording's foot lands on the peel 3.05 s in: that moment belongs to the word "whole" */
const T_SLIP = word("whole"), SLIP_AT = 3.05;
/** "R" is the hand on the +x side: seen from the front, the one on the right of the picture */
const cupHand = (w: Who, y = 1.16): Who => reach(w, "R", add(w.p, [0.36, y, 0.34]), holdDirs(CUP.hold, "R"));
const stand = (spec: Who["spec"], p: V3, yaw: number, t: number, o: Rig = {}): Who => ({ spec, p, yaw, rig: { ...alive(MOVES.stand({ relax: 0.4 }), t, p[0]), ...o } });

const you = (t: number) => cupHand(stand(YOU, P0, 0.1, t, { head: { level: 0.95, yaw: 10, nod: 14 } }));
const lady = (t: number) => lookAt(stand(LADY, LP, -0.3, t), [-0.35, 1.5, -1.3], 0.12);
const faller = (t: number): Who => { const w: Who = { spec: YOU, p: add(P0, [0, -0.05 * up(t, T_SLIP + 0.4, 0.2), 0]), yaw: 0, rig: slip(t - T_SLIP + SLIP_AT) }, h = headAt(w), k = up(t, T_SLIP - 0.65, 0.45); return t < T_SLIP ? reach(w, "R", [h[0] + 0.24 + 0.14 * k, 1.14 + 0.14 * k, h[2] + 0.34 + 0.22 * k], holdDirs(CUP.hold, "R")) : w; }; // the cup goes with the body
/** after the slip the cup is on its own: up, over, and down beside him */
const cupFly = (t: number): { p: V3; r: V3 } => { const u = Math.max(0, t - T_SLIP), h = handOf(faller(T_SLIP - 0.001), "R"), y = h[1] + 3.4 * u - 4.9 * u * u; return { p: [h[0] + 0.5 * u, Math.max(0.05, y), h[2] + 0.9 * u], r: y > 0.05 ? [6 * u, 0, 3 * u] : [Math.PI / 2, 0, 0.6] }; };

const SETUPS: Record<string, Setup> = {
  S01: {
    mood: "day", blur: 0.7,
    base: () => aim([0.55, 1.35, 4.3], [-0.2, 0.95, -0.6], 44, 0.46),
    keys: { seen: { to: () => aim([0.35, 0.95, 2.6], [-0.12, 0.5, 0.1], 42, 0.5), dur: 0.8 } },
    focus: (t) => (t > word("seen") ? PEEL : headAt(you(t))), cast: (t) => headAt(you(t)),
    scene: ({ t }) => (<><Street t={t} /><StreetBoard p={[0.4, 0.16, -2.35]} text="MONDAY 8:59" /><Peel p={PEEL} yaw={0.4} /><Man {...you(t)} t={t} face={E_("happy", { lookY: -0.6 })} holds={{ R: CUP }} /></>),
  },
  S02: {
    mood: "day", blur: 1.0,
    base: () => aim([-0.1, 1.4, 0.75], [-0.24, 1.24, -1.1], 40, 0.5),
    keys: { seconds: { to: () => aim([-0.05, 1.55, 0.45], [-0.32, 1.5, -1.2], 40, 0.42), dur: 0.7 } },
    focus: (t) => headAt(you(t)), cast: (t) => headAt(you(t)),
    scene: ({ t }) => (<><Street t={t} /><Man {...you(t)} t={t} face={faceAt(t, [[0, E_("smug", { lookY: -0.5 })], [word("seconds"), E_("happy"), 0.15]])} holds={{ R: CUP }} /></>),
  },
  S03: {
    mood: "day", blur: 1.0,
    base: (t) => aim([0.55, 1.5, 1.35 - 0.2 * up(t, S("S03"), 1.8)], [1.0, 1.38, -1.0], 40, 0.42),
    focus: (t) => headAt(lady(t)), cast: (t) => headAt(lady(t)),
    scene: ({ t }) => (<><Street t={t} /><Man {...lady(t)} name="lady" t={t} face={say(t, word("nice") - 0.06, word("day") + 0.35, E_("happy"))} /></>),
  },
  S04: {
    mood: "golden", blur: 0.7,
    base: () => aim([0.5, 1.4, 5.4], [-0.05, 0.95, -0.3], 46, 0.48),
    keys: { name: { to: () => aim([0.3, 1.3, 5.0], [0.05, 0.62, 0], 47, 0.46), dur: 0.7 } },
    focus: (t) => (t < T_SLIP ? headAt(faller(t)) : PEEL), cast: (t) => (t < T_SLIP + 0.2 ? headAt(faller(t)) : null),
    shake: (t) => { const u = t - T_SLIP - 0.55; return u > 0 && u < 0.3 ? Math.sin(u * 40) * (1 - u / 0.3) : 0; },
    scene: ({ t }) => { const c = cupFly(t), u = clamp((t - T_SLIP) / 0.4); return (<><Street t={t} /><Peel p={add(PEEL, [0.1 * u, 0, 0.9 * u])} yaw={0.4 + 5 * u} />
      <Man {...faller(t)} t={t} face={faceAt(t, [[0, E_("happy")], [T_SLIP - 0.05, E_("terror"), 0.08], [T_SLIP + 0.7, E_("dizzy"), 0.12]])} holds={t < T_SLIP ? { R: CUP } : undefined} />
      {t >= T_SLIP ? <group position={c.p} rotation={c.r} userData={{ flies: true }}><CupShape /></group> : null}
      <Man {...lookAt(stand(LADY, LP, -0.5, t), PEEL, 0.8 * up(t, T_SLIP, 0.4))} name="lady" t={t} face={faceAt(t, [[0, E_("happy")], [T_SLIP + 0.1, E_("shocked"), 0.12]])} />
      <Man {...lookAt(stand(KID, KP, 0.5, t), PEEL, 0.8 * up(t, T_SLIP, 0.4))} name="kid" t={t} face={faceAt(t, [[0, E_("neutral")], [T_SLIP + 0.15, E_("joy"), 0.12]])} /></>); },
  },
};
export const First = buildShort({ plan: PLAN, moods: MOODS, setups: SETUPS });
