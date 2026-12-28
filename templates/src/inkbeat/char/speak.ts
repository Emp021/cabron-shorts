// A character who really says a line. plan/mouth.py turns the finished voice into MOUTH (src/<short>/mouth.gen.ts); then:
//   const say = mouthFrom(MOUTH);                                      once, at the top of the Short
//   face={say(t, word("where") - 0.03, word("to") + 0.35, E_("happy"))}   only while THIS character speaks; before and after, the plain face
// The emotion keeps its eyes and brows and colours the mouth: a smile lifts the corners of every shape, a sad face drops them.
import type { FaceState } from "./Character3D";

export type MouthTrack = { fps: number; d: string };
const at = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const UP: Record<string, number> = { smile: 1, grin: 1, laugh: 1, smirk: 0.6, frown: -1, wobble: -0.6, cry: -0.8, pout: -0.8, teeth: -0.3, sneer: -0.4, scream: -0.3, yell: -0.2 };
/** how big the feeling opens the mouth */
const BIG: Record<string, number> = { laugh: 1.2, scream: 1.35, yell: 1.35, grin: 1.1, small: 0.75, flat: 0.9, bite: 0.8, wobble: 0.85 };

export const mouthFrom = (m: MouthTrack) => {
  const n = m.d.length / 3, v = (i: number, k: number) => at.indexOf(m.d[Math.min(n - 1, Math.max(0, i)) * 3 + k]) / 61;
  return (t: number, from: number, to: number, base: FaceState = {}): FaceState => {
    if (t < from - 0.06 || t > to + 0.1) return base;
    const x = t * m.fps, i = Math.floor(x), u = x - i, g = (k: number) => v(i, k) * (1 - u) + v(i + 1, k) * u, edge = Math.min(1, Math.max(0, Math.min((t - from + 0.06) / 0.08, (to + 0.1 - t) / 0.12))), was = base.mouth ?? "flat";
    if (edge < 0.35 && was !== "flat") return base; // hand over to the emotion's own mouth
    return { ...base, mouth: "talk", talk: [Math.min(1.35, g(0) * (BIG[was] ?? 1)) * edge, g(1) * 2 - 1, g(2), UP[was] ?? 0], mouthS: [1, 1] };
  };
};
