// Acting for the face: named emotions, transitions that move (never a one-frame swap) and a talking mouth.
//   face={EMOTIONS.furious}
//   face={faceAt(t, [[0, "happy"], [1.2, "shocked"], [2.0, "furious", 0.25]])}
//   face={talkMouth(t, WORDS, faceAt(t, keys))}      // while a character says the line itself
import type { FaceState } from "./Character3D";
import type { Mouth } from "../types";

export const EMOTIONS = {
  neutral: { eyes: "open", mouth: "flat", brows: "neutral" },
  happy: { eyes: "open", mouth: "smile", brows: "raised" },
  joy: { eyes: "squint", mouth: "laugh", brows: "raised", browUp: 0.4 },
  proud: { eyes: "half", mouth: "smile", brows: "raised", lookY: 0.2 },
  smug: { eyes: "half", mouth: "smirk", brows: "skeptical" },
  evil: { eyes: "glare", mouth: "grin", brows: "evil" },
  mischief: { eyes: "half", mouth: "grin", brows: "evil", look: 0.5 },
  love: { eyes: "heart", mouth: "grin", brows: "raised", flush: 0.35 },
  starstruck: { eyes: "star", mouth: "gasp", brows: "raised", browUp: 0.6 },
  hopeful: { eyes: "pleading", mouth: "small", brows: "worried", pupil: 1.1 },
  sad: { eyes: "sad", mouth: "frown", brows: "sad", lookY: -0.4 },
  tearful: { eyes: "pleading", mouth: "wobble", brows: "sad", tears: 0.35 },
  crying: { eyes: "squint", mouth: "cry", brows: "sad", tears: 1, flush: 0.3 },
  worried: { eyes: "open", mouth: "wobble", brows: "worried" },
  nervous: { eyes: "wide", mouth: "bite", brows: "worried", sweat: true, look: 0.4 },
  scared: { eyes: "shock", mouth: "teeth", brows: "worried", sweat: true, gloom: 0.4 },
  terror: { eyes: "shock", mouth: "scream", brows: "worried", browUp: 0.6, pupil: 0.7, gloom: 0.7 },
  surprised: { eyes: "wide", mouth: "o", brows: "raised", browUp: 0.5 },
  shocked: { eyes: "shock", mouth: "gasp", brows: "raised", browUp: 0.7 },
  confused: { eyes: "open", mouth: "small", brows: "skeptical", look: -0.4, lookY: 0.4 },
  suspicious: { eyes: "suspicious", mouth: "flat", brows: "skeptical", mouthX: 0.5 },
  annoyed: { eyes: "half", mouth: "flat", brows: "low", mouthX: 0.4 },
  deadpan: { eyes: "half", mouth: "flat", brows: "neutral" },
  disgust: { eyes: "suspicious", mouth: "sneer", brows: "low" },
  angry: { eyes: "angry", mouth: "frown", brows: "angry" },
  furious: { eyes: "glare", mouth: "teeth", brows: "furious", vein: true, flush: 0.6 },
  rage: { eyes: "glare", mouth: "yell", brows: "furious", vein: true, flush: 0.85 },
  determined: { eyes: "angry", mouth: "flat", brows: "furious" },
  tired: { eyes: "tired", mouth: "flat", brows: "worried", bags: 1 },
  bored: { eyes: "half", mouth: "pout", brows: "low", lookY: 0.5, lids: 0.2 },
  relieved: { eyes: "closed", mouth: "small", brows: "worried" },
  embarrassed: { eyes: "wide", mouth: "wobble", brows: "worried", look: 0.7, flush: 0.9, sweat: true },
  dizzy: { eyes: "dizzy", mouth: "wobble", brows: "worried" },
  dead: { eyes: "dead", mouth: "tongue", brows: "none" },
  pain: { eyes: "squint", mouth: "teeth", brows: "furious", tears: 0.3 },
  holdingLaugh: { eyes: "squint", mouth: "puff", brows: "raised", flush: 0.4 },
  silly: { eyes: "wink", mouth: "tongue", brows: "raised" },
} satisfies Record<string, FaceState>;
export type Emotion = keyof typeof EMOTIONS;
const get = (e: Emotion | FaceState): FaceState => (typeof e === "string" ? EMOTIONS[e] : e);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const ease = (u: number) => u * u * (3 - 2 * u);

/** one face becoming another: the lids shut over the change of eyes, the mouth closes and pops open into its new shape,
 *  the brows overshoot; colors and gaze glide */
export const blendFace = (a0: Emotion | FaceState, b0: Emotion | FaceState, u: number): FaceState => {
  const a = get(a0);
  const b = get(b0);
  if (u <= 0) return a;
  if (u >= 1) return b;
  const n = (k: keyof FaceState, d = 0) => mix((a[k] as number | undefined) ?? d, (b[k] as number | undefined) ?? d, ease(u));
  const f = u < 0.42 ? a : b;
  const eyesMove = (a.eyes ?? "open") !== (b.eyes ?? "open");
  // 0 → shut at 0.42 → open again, a touch wider than it will settle
  const shut = eyesMove ? (u < 0.42 ? ease(u / 0.42) : 1 - ease(Math.min(1, (u - 0.42) / 0.34))) : 0;
  const mouthMove = (a.mouth ?? "flat") !== (b.mouth ?? "flat");
  const pop = !mouthMove ? 1 : u < 0.42 ? 1 - 0.45 * ease(u / 0.42) : u < 0.75 ? mix(0.55, 1.14, ease((u - 0.42) / 0.33)) : mix(1.14, 1, ease((u - 0.75) / 0.25));
  const over = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.42) / 0.58)));
  return {
    ...f,
    look: n("look"), lookY: n("lookY"), pupil: n("pupil", 1), flush: n("flush"), tears: n("tears"), bags: n("bags"), gloom: n("gloom"), splat: n("splat"), mouthX: n("mouthX"),
    lids: Math.max(n("lids"), shut),
    browUp: n("browUp") + 0.45 * over,
    mouthS: [(f.mouthS?.[0] ?? 1) * mix(1, pop, 0.35), (f.mouthS?.[1] ?? 1) * pop],
  };
};
/** the face at time t from [time, emotion or face, transition seconds (default 0.2)] */
export const faceAt = (t: number, keys: [at: number, face: Emotion | FaceState, dur?: number][]): FaceState => {
  let i = 0;
  while (i + 1 < keys.length && t >= keys[i + 1][0]) i++;
  if (i === 0) return get(keys[0][1]);
  const [at, f, dur = 0.2] = keys[i];
  return blendFace(keys[i - 1][1], f, (t - at) / dur);
};

const VOWEL: Record<string, Mouth> = { a: "open", e: "ee", i: "ee", o: "o", u: "kiss", y: "ee" };
/** the mouth of someone SAYING these words (the plan's word timings): one shape per syllable, closed between words.
 *  Keeps the emotion's eyes and brows. Use it only on the character whose line it is, never on the narrator's subject */
export const talkMouth = (t: number, words: { w: string; t0: number; t1: number }[], base: FaceState = {}): FaceState => {
  const w = words.find((x) => t >= x.t0 - 0.03 && t < x.t1);
  if (!w) return base;
  const vowels = (w.w.toLowerCase().match(/[aeiouy]+/g) ?? ["a"]).map((v) => VOWEL[v[0]]);
  const u = Math.min(0.999, Math.max(0, (t - w.t0) / Math.max(0.05, w.t1 - w.t0)));
  const k = Math.floor(u * vowels.length);
  const p = Math.sin(Math.PI * (u * vowels.length - k));
  if (p < 0.22) return { ...base, mouth: /[mbpfv]/.test(w.w.toLowerCase()) ? "flat" : "small", mouthS: [1, 1] };
  return { ...base, mouth: vowels[k], mouthS: [mix(0.9, 1.04, p), mix(0.55, 1.08, p)] };
};
