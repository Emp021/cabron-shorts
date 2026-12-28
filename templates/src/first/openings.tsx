// Three really different ways into the example Short, as 3-second clips made before the voice (plan/shorts/_OPENINGS.md; python plan/short.py openings first)
import { CUP, CupShape, KID, LADY, Peel, YOU } from "./cast";
import { add, clamp, ease, E_, headAt, lerp, lookAt, Man, reach } from "../batch/engine";
import type { Rig, V3, Who } from "../batch/engine";
import type { Opening } from "../batch/openings";
import { Street } from "../demo/Street";
import { holdDirs } from "../inkbeat/char/hold";
import { motionOf } from "../inkbeat/char/motion";
import { alive, MOVES } from "../inkbeat/char/moves";
import { aim } from "../inkbeat/core/rig";
import { BANANA } from "../inkbeat/mocap/banana";

const P0: V3 = [-0.35, 0, -1.3], PEEL: V3 = [-0.07, 0, 0.5], slip = motionOf(BANANA);
const stand = (spec: Who["spec"], p: V3, yaw: number, t: number, o: Rig = {}): Who => ({ spec, p, yaw, rig: { ...alive(MOVES.stand({ relax: 0.4 }), t, p[0]), ...o } });
const a1 = (t: number): Who => { const w = stand(YOU, P0, 0.1, t, { head: { level: 0.95, yaw: 10, nod: 14 } }); return reach(w, "R", add(P0, [0.36, 1.16, 0.34]), holdDirs(CUP.hold, "R")); };
const b1 = (t: number): Who => ({ spec: YOU, p: P0, yaw: 0, rig: slip(3.2 + 0.35 * t, { to: 3.62 }) }); // the worst moment, in slow motion
const c1 = (): Who => ({ spec: YOU, p: P0, yaw: 0, rig: slip(4.6) });
export const OPEN: Record<string, Opening> = {
  A: { line: "There is a banana on this street, and you have not seen it yet.", mood: "day", cam: (t) => aim([lerp(0.5, 0.35, ease(clamp(t / 2.6))), 0.9, lerp(3.5, 3.0, ease(clamp(t / 2.6)))], [-0.15, 0.85, -0.6], 46, 0.48), focus: (t) => headAt(a1(t)), cast: (t) => headAt(a1(t)),
    scene: (t) => <><Street /><Peel p={PEEL} yaw={0.4} /><Man {...a1(t)} t={t} face={E_("happy", { lookY: -0.6 })} holds={{ R: CUP }} /></> },
  B: { line: "This is the exact second you become the funniest person in town.", mood: "golden", cam: (t) => aim([lerp(0.9, 0.5, ease(clamp(t / 2.8))), 1.25, 4.4], [0, 0.95, 0.3], 44, 0.46), focus: (t) => headAt(b1(t)),
    scene: (t) => <><Street /><Peel p={add(PEEL, [0.15, 0, 0.9])} yaw={2} /><Man {...b1(t)} t={t} face={E_("terror")} /><group position={[-0.7, 1.75 + 0.12 * t, 0.2]} rotation={[0.8 + t, 0, 0.9]} userData={{ flies: true }}><CupShape /></group></> },
  C: { line: "You left the house for a coffee, and now an old lady knows your name.", mood: "day", cam: (t) => aim([0.3, lerp(1.9, 1.6, ease(clamp(t / 2.6))), 3.9], [0.35, 0.8, 0], 46, 0.46), focus: () => PEEL,
    scene: (t) => <><Street /><Man {...c1()} t={t} face={E_("dizzy")} /><Man {...lookAt(stand(LADY, [1.05, 0, -0.6], -0.5, t), [0.2, 0.2, 0.4], 0.9)} name="lady" t={t} face={E_("shocked")} /><Man {...lookAt(stand(KID, [-1.15, 0, -0.9], 0.5, t), [0.2, 0.2, 0.4], 0.9)} name="kid" t={t} face={E_("joy")} /></> },
};
