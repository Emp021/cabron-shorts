// The engine every Short is built on: timeline helpers, people helpers and the beat-driven camera rig. A Short gives its plan, moods, setups and movers to buildShort() and gets its compositions back. Pure functions of time only.
// World angles: 0 = toward the lens (+z), 90 = toward +x, 180 = away.
import React from "react";
import { AbsoluteFill, Composition, getInputProps, useCurrentFrame } from "remotion";
import { loadAnimals, useAnimalsReady } from "../inkbeat/animal/Animal";
import { Character3D, headOf } from "../inkbeat/char/Character3D";
import type { FaceState } from "../inkbeat/char/Character3D";
import type { Held } from "../inkbeat/char/hold";
import type { ArmRig, Rig } from "../inkbeat/char/body";
import { EMOTIONS } from "../inkbeat/char/emotions";
import { ANKLE_Y } from "../inkbeat/char/family";
import { MOVES } from "../inkbeat/char/moves";
import { layoutOf } from "../inkbeat/char/skeleton";
import type { Emotion } from "../inkbeat/char/emotions";
import { planBlur, planTotal, subAt } from "../inkbeat/core/blurPlan";
import { Captions, makeChunks } from "../inkbeat/core/captions";
import type { Word } from "../inkbeat/core/captions";
import { CastLight } from "../inkbeat/core/castLight";
import { useFonts } from "../inkbeat/core/frame";
import { useModelsReady } from "../inkbeat/core/glb";
import { handWorld, reachRig, reachRigW } from "../inkbeat/core/ik";
import type { MoodPreset } from "../inkbeat/core/moods";
import { setProbe } from "../inkbeat/core/probe";
import { panned } from "../inkbeat/core/rig";
import type { Cam } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { add, clamp, ease, headFrame, headToWorld, len, lerp, mixV, sub } from "./math";
import type { Who } from "./math";

export { add, clamp, ease, headFrame, headToWorld, len, lerp, mixV, sub };
export type { Who, Cam, V3, FaceState, Rig, ArmRig };
export const D = Math.PI / 180;

// ------------------------------------------------------------------ small math
export const mixCam = (a: Cam, b: Cam, u: number): Cam => ({ pos: mixV(a.pos, b.pos, u), look: mixV(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll ?? 0, b.roll ?? 0, u) });
export const rotY = (v: V3, a: number): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
export const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
/** 0 -> 1 over dur from t0 */
export const up = (t: number, t0: number, dur: number) => ease((t - t0) / dur);
/** 0 -> 1 with a small overshoot: something that stops */
export const snap = (t: number, t0: number, dur: number, k = 0.06) => { const u = clamp((t - t0) / dur), e = ease(u), q = clamp((t - t0 - dur) / 0.28); return e + (t > t0 + dur ? k * Math.sin(q * Math.PI) * (1 - q) : 0); };
/** a camera shake after an impact */
export const bump = (t0: number, k = 1) => (t: number) => (t > t0 && t < t0 + 0.3 ? k * Math.sin((t - t0) * 40) * (1 - (t - t0) / 0.3) : 0);
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");

// ------------------------------------------------------------------ the plan
export type Shot = { id: string; t: number; in: string };
export type PlanBeat = { t: number; move: string; word: string; start: number; shot: string };
export type Plan = { WORDS: readonly (readonly (string | number)[])[]; SHOTS: readonly Shot[]; BEATS: readonly PlanBeat[]; DURATION: number; FPS: number };
export const timeline = (P: Plan) => {
  const TOTAL = P.DURATION / P.FPS;
  const word = (w: string, n = 1) => { let k = 0; for (const x of P.WORDS) if (norm(x[0] as string) === w && ++k === n) return x[1] as number; throw new Error(`word "${w}" #${n} not in the timings`); };
  const S = (id: string) => { const s = P.SHOTS.find((x) => x.id === id); if (!s) throw new Error(`no shot ${id}`); return s.t; };
  const E = (id: string) => { const i = P.SHOTS.findIndex((x) => x.id === id); return i + 1 < P.SHOTS.length ? P.SHOTS[i + 1].t : TOTAL; };
  return { TOTAL, word, S, E };
};

// ------------------------------------------------------------------ people
export const Man: React.FC<Who & { t: number; face: FaceState; name?: string; /** any object in a hand, see char/hold.ts */ holds?: { L?: Held; R?: Held } }> = ({ spec, p, yaw, rig, t, face, name = "you", holds }) => <Character3D {...spec} holds={holds} name={name} position={p} yaw={yaw} t={t} pose={{ rig }} face={face} />;
export const headAt = (w: Who): V3 => headOf(w.p, w.spec.height, w.spec.build, { rig: w.rig }, w.yaw);
export type ReachO = Pick<ArmRig, "shape" | "palm" | "fingers" | "pole" | "in">;
const told = new Set<string>();
/** a hand to a point of the world; palm, fingers and pole in the chest's own axes. For a body that lies, falls or hangs take reachW: here its hand would land somewhere else */
export const reach = (w: Who, side: "L" | "R", target: V3, o: ReachO = {}): Who => {
  const r = { ...w, rig: reachRig({ rig: w.rig, side, target, position: w.p, yaw: w.yaw, height: w.spec.height, build: w.spec.build, ...o }) }, root = (w.rig as Rig).root as { pitch?: number; roll?: number } | undefined;
  if (root && Math.abs(root.pitch ?? 0) + Math.abs(root.roll ?? 0) > 8 && !told.has(side + target.join())) { const miss = len(sub(handOf(r, side), target)); if (miss > 0.05 * w.spec.height && told.size < 6) { told.add(side + target.join()); console.error(`reach(): this body lies or leans, its ${side} hand lands ${Math.round(miss * 100)} cm beside the target. Use reachW() (palm, fingers and pole in the world)`); } }
  return r;
};
/** the same for any body, also one that lies, falls or hangs: target, palm, fingers and pole are all given in the WORLD */
export const reachW = (w: Who, side: "L" | "R", target: V3, o: Omit<ReachO, "in"> = {}): Who => ({ ...w, rig: reachRigW({ rig: w.rig, side, target, position: w.p, yaw: w.yaw, height: w.spec.height, build: w.spec.build, ...o }) });
export const handOf = (w: Who, side: "L" | "R"): V3 => handWorld({ position: w.p, yaw: w.yaw, height: w.spec.height, build: w.spec.build, pose: { rig: w.rig } as never, side });
/** the tip of the nose: what moves fastest when a head turns */
export const nose = (w: Who): V3 => headToWorld(headFrame(w), [0, 0, 0.17]);
export const crown = (w: Who): V3 => headToWorld(headFrame(w), [0.03, 0.2, 0.02]);
/** the head turned to a point in the world; k = how far. Plain rigs only (not a blend) */
export const lookAt = (w: Who, at: V3, k = 1, max = 74): Who => {
  const r = w.rig as Rig, d = sub(at, headAt(w)), yaw = clamp(wrap(Math.atan2(d[0], d[2]) / D - w.yaw / D), -max, max), nod = clamp(-Math.atan2(d[1], Math.hypot(d[0], d[2])) / D, -26, 30);
  return { ...w, rig: { ...r, head: { ...r.head, level: 0.96, yaw: lerp(r.head?.yaw ?? 0, yaw, k), nod: lerp(r.head?.nod ?? 0, nod, k) } } };
};
/** sitting with the hips resting on a seat whose top is at `seat` (feet on the floor), whatever the size of the body */
export const sitOn = (spec: Who["spec"], seat: number, o: Rig = {}): Rig => { const l = layoutOf(spec.build), h = spec.height, L = (l.hipY - ANKLE_Y) * h; return { ...MOVES.sit(), ...o, pelvis: { ...o.pelvis, p: [0, (seat + 0.13 * (h / 1.72) - l.hipY * h) / L, 0] } }; };
/** a named expression with changes */
export const E_ = (e: Emotion | FaceState, x: Partial<FaceState> = {}): FaceState => ({ ...(typeof e === "string" ? EMOTIONS[e] : e), ...x } as FaceState);
/** a child group in a head's own frame (head units, +z = the face) */
export const OnHead: React.FC<{ w: Who; children: React.ReactNode }> = ({ w, children }) => { const f = headFrame(w); return <group position={f.pos} quaternion={f.q} scale={f.s}>{children}</group>; };

// ------------------------------------------------------------------ setups and the camera
export type Key = { to: (prev: Cam, t: number) => Cam; dur?: number };
export type Ctx = { t: number; cam: Cam };
export type Setup = { mood: string; blur: number; base: (t: number) => Cam; keys?: Record<string, Key>; focus: (t: number) => V3; /** false = a room without a view: the sky is not painted (faster; no window shows it) */ sky?: boolean; cast?: (t: number) => V3 | null; drift?: number; shake?: (t: number) => number; /** metres the rim light stands behind the head (0.85); 1.5 puts it well behind a wall close to a bed, where 0.85 slides through the wall */ rimBack?: number; scene: (c: Ctx) => React.ReactNode };
export type ShortProps = { noCaptions?: boolean; /** set by `short.py render` when every check is done; without it the film carries a DRAFT mark */ checked?: boolean; plan?: number[]; /** preview: plan frames per composition frame */ step?: number };
export type CheckProps = { id: string; u: number; at?: number; noCaptions?: boolean };
export type Built = { FRAMES: number; animals: string[]; camOf: (id: string, t: number) => Cam; blur: () => number[]; Short: React.FC<ShortProps>; Check: React.FC<CheckProps> };
const DUR: Record<string, number> = { PUSH: 0.7, PULL: 0.75, ORBIT: 0.85, CRANE: 0.9, TILT: 0.7 };
const WHIP = 6;
const soft = (inn: string) => inn === "whip" || inn === "push";
/** joins: setups that continue the lens of the one before (no push frame on that join); movers: what moves faster than the lens; models: .glb files in public/ (core/glb.tsx) */
export const buildShort = (o: { plan: Plan; moods: Record<string, MoodPreset>; setups: Record<string, Setup>; joins?: string[]; movers?: (id: string, t: number) => V3[]; animals?: string[]; models?: string[] }): Built => {
  const { plan: P, setups: SETUPS, moods } = o, { SHOTS, BEATS, FPS, WORDS, DURATION } = P, { TOTAL, S, E } = timeline(P), JOIN = new Set(o.joins ?? []), BLEND = 2 / FPS;
  const CHUNKS = makeChunks(WORDS as unknown as Word[], TOTAL), LAST = (WORDS[WORDS.length - 1][2] as number) + 0.45, ANIMALS = o.animals ?? [], MODELS = o.models ?? [];
  for (const sh of SHOTS) if (!SETUPS[sh.id]) throw new Error(`no setup for ${sh.id}`);
  const key = (w: string) => norm(w.split(" ")[0]);
  for (const b of BEATS) { const sh = SHOTS.find((s) => s.id === b.shot)!; if (b.t > sh.t + 1e-3 && !SETUPS[b.shot].keys?.[key(b.word)]) throw new Error(`${b.shot}: no camera key for beat "${b.word}"`); }
  const camI = (i: number, t: number): Cam => {
    const sh = SHOTS[i], St = SETUPS[sh.id], mine = BEATS.filter((b) => b.shot === sh.id && b.t > sh.t + 1e-3);
    let cam = St.base(t);
    for (let j = 0; j < mine.length; j++) {
      const b = mine[j], k = St.keys![key(b.word)], dur = k.dur ?? DUR[b.move] ?? 0.7;
      if (t < b.start) break;
      const target = k.to(cam, t), u = (t - b.start) / dur;
      cam = u < 1 ? mixCam(cam, target, ease(u)) : target;
      if (u < 1 && !(mine[j + 1] && t >= mine[j + 1].start)) break;
    }
    const dr = St.drift ?? 1, dt = t - sh.t;
    if (dr > 0) { const pushed = add(cam.pos, sub(cam.look, cam.pos), Math.min(0.12, 0.016 * dt * dr)); cam = { ...cam, pos: add(cam.look, rotY(sub(pushed, cam.look), 1.0 * dr * dt * D)) }; }
    const shake = St.shake ? St.shake(t) : 0;
    if (shake) { const a = 0.005 * len(sub(cam.look, cam.pos)) * shake; cam = { ...cam, look: add(cam.look, [a, a * 0.6, 0]) }; }
    return cam;
  };
  const idx = (id: string) => SHOTS.findIndex((s) => s.id === id);
  const withTransition = (i: number, t: number, cam: Cam): Cam => {
    const sh = SHOTS[i], next = SHOTS[i + 1]; let c = cam;
    if (next && !JOIN.has(next.id) && soft(next.in) && t > next.t - 0.3) { const u = ease((t - (next.t - 0.3)) / 0.3); c = next.in === "whip" ? panned(c, WHIP * u) : { ...c, fov: c.fov * (1 - 0.08 * u) }; }
    if (!JOIN.has(sh.id) && soft(sh.in) && t < sh.t + 0.35) { const u = ease((t - (sh.t - BLEND)) / (0.35 + BLEND)); c = sh.in === "whip" ? panned(c, -WHIP * (1 - u)) : { ...c, fov: c.fov * (1 + 0.07 * (1 - u)) }; }
    return c;
  };
  const ShotView: React.FC<{ i: number; t: number; opacity?: number }> = ({ i, t, opacity = 1 }) => {
    const St = SETUPS[SHOTS[i].id], m = moods[St.mood], cam = withTransition(i, t, camI(i, t)), at = St.cast ? St.cast(t) : null;
    if (!m) throw new Error(`no mood ${St.mood}`);
    return <AbsoluteFill style={{ opacity }}><View mood={m} cam={cam} t={t} focus={St.focus(t)} blur={St.blur} sky={St.sky ?? true}>{St.scene({ t, cam })}{at ? <CastLight at={at} cam={cam.pos} mood={m} rimBack={St.rimBack} /> : null}</View></AbsoluteFill>;
  };
  const shotAt = (t: number) => { let i = 0; while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].t) i++; return i; };
  const useReady = () => { const a = useFonts(), b = useAnimalsReady(ANIMALS), c = useModelsReady(MODELS); return a && (ANIMALS.length === 0 || b) && c; };
  const blur = () => planBlur({ frames: Math.round(TOTAL * FPS), camAt: (t) => { const i = shotAt(t); return { shot: i, cam: withTransition(i, t, camI(i, t)) }; }, movers: (t) => (o.movers ? o.movers(SHOTS[shotAt(t)].id, t) : []) });
  const Short: React.FC<ShortProps> = ({ noCaptions = false, plan, step = 1, checked = false }) => {
    const ready = useReady(), g = useCurrentFrame();
    if (!ready) return <AbsoluteFill style={{ background: "#000" }} />;
    const { n, fp } = plan ? subAt(plan, g) : { n: g * step, fp: g * step }, t = fp / FPS, i = shotAt(t), next = SHOTS[i + 1];
    const w = next && !JOIN.has(next.id) && soft(next.in) ? BLEND : 0, k = w && t > next.t - w ? (t - (next.t - w)) / w : 0;
    return <AbsoluteFill style={{ background: "#000" }}><ShotView i={i} t={t} />{k > 0 ? <ShotView i={i + 1} t={t} opacity={k} /> : null}{!noCaptions && <Captions chunks={CHUNKS} t={n / FPS} until={LAST} />}{!checked && step === 1 && !noCaptions && !measuring() ? <Draft /> : null}</AbsoluteFill>;
  };
  /** a check still: setup `id` at fraction `u` of its span, or at absolute time `at` */
  const Check: React.FC<CheckProps> = ({ id, u, at, noCaptions = false }) => {
    const ready = useReady();
    if (!ready) return <AbsoluteFill style={{ background: "#000" }} />;
    const t = at ?? S(id) + (E(id) - S(id) - 0.02) * u;
    setProbe(true);
    return <AbsoluteFill style={{ background: "#000" }}><ShotView i={idx(id)} t={t} />{!noCaptions && <Captions chunks={CHUNKS} t={t} until={LAST} />}</AbsoluteFill>;
  };
  return { FRAMES: DURATION, animals: ANIMALS, camOf: (id, t) => camI(idx(id), t), blur, Short, Check };
};
/** a film made around the checks (a plain `npx remotion render`) shows that it was never checked */
const Draft: React.FC = () => <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 210 }}><div style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 58, color: "#fff", background: "#d40000", padding: "6px 34px", borderRadius: 14 }}>DRAFT, NOT CHECKED</div></AbsoluteFill>;
const measuring = () => Object.keys(getInputProps()).some((k) => k.startsWith("ink"));
/** <Name>Short (sharp), <Name>ShortSub (adaptive motion blur), <Name>Prev (every second frame, for the eye), <Name>Check (one still) */
export const batchRoot = (name: string, K: Built, fps = 30): React.FC => () => (
  <>
    <Composition id={`${name}Short`} component={K.Short} durationInFrames={K.FRAMES} fps={fps} width={1080} height={1920} defaultProps={{ noCaptions: false } as ShortProps} />
    <Composition id={`${name}ShortSub`} component={K.Short} calculateMetadata={async ({ props }) => { await loadAnimals(K.animals); const plan = (props as { plan?: number[] }).plan?.length ? (props as { plan: number[] }).plan : K.blur(); return { durationInFrames: planTotal(plan), props: { ...props, plan } }; }} durationInFrames={1} fps={fps * 4} width={1080} height={1920} defaultProps={{ noCaptions: false } as ShortProps} />
    <Composition id={`${name}Prev`} component={K.Short} durationInFrames={Math.ceil(K.FRAMES / 2)} fps={fps / 2} width={1080} height={1920} defaultProps={{ noCaptions: false, step: 2 } as ShortProps} />
    <Composition id={`${name}Check`} component={K.Check} durationInFrames={1} fps={fps} width={1080} height={1920} defaultProps={{ id: "S01", u: 0.5 } as CheckProps} />
  </>
);
