// Three really different openings of one Short as 3-second clips, made BEFORE the voice (rules: plan/shorts/_OPENINGS.md, run by `short.py openings`).
// An opening is a setup with its own clock (t = 0 is frame one) and its line; the words come up at a reader's speed until the real voice exists.
//   src/<key>/openings.tsx:  export const OPEN: Record<string, Opening> = { A: {...}, B: {...}, C: {...} };
//   src/<key>/open.ts:        registerRoot(openRoot("Wave", WAVE_MOODS, OPEN));
import React from "react";
import { AbsoluteFill, Composition, useCurrentFrame, useVideoConfig } from "remotion";
import { loadAnimals, useAnimalsReady } from "../inkbeat/animal/Animal";
import { useModelsReady } from "../inkbeat/core/glb";
import { Captions, makeChunks } from "../inkbeat/core/captions";
import type { Word } from "../inkbeat/core/captions";
import { CastLight } from "../inkbeat/core/castLight";
import { useFonts } from "../inkbeat/core/frame";
import type { MoodPreset } from "../inkbeat/core/moods";
import type { Cam } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";

export type Opening = { line: string; mood: string; cam: (t: number) => Cam; focus: (t: number) => V3; cast?: (t: number) => V3 | null; blur?: number; scene: (t: number) => React.ReactNode };
/** the line's words at the narrator's speed (3.5 a second, long words longer, a breath at a comma) */
export const guessWords = (line: string, rate = 3.5): Word[] => {
  const w = line.split(/\s+/).filter(Boolean), size = w.map((x) => 0.55 + 0.1 * x.replace(/[^a-z0-9]/gi, "").length), k = w.length / rate / size.reduce((a, b) => a + b, 0);
  let t = 0;
  return w.map((x, i) => { const a = t, b = t + size[i] * k; t = b + (/[,;:]$/.test(x) ? 0.12 : /[.?!]$/.test(x) ? 0.25 : 0); return [x, a, b]; });
};
export const openRoot = (name: string, moods: Record<string, MoodPreset>, open: Record<string, Opening>, animals: string[] = [], models: string[] = []): React.FC => {
  const N = 45, Open: React.FC<{ ids: string[] }> = ({ ids }) => {
    const f = useFonts(), a = useAnimalsReady(animals), g = useModelsReady(models), n = useCurrentFrame(), id = ids[Math.min(ids.length - 1, Math.floor(n / N))], t = (n % N) / useVideoConfig().fps, o = open[id];
    if (!o) throw new Error(`no opening ${id}: ${Object.keys(open).join(" ")}`);
    if (!f || !g || (animals.length && !a)) return <AbsoluteFill style={{ background: "#000" }} />;
    const words = guessWords(o.line), m = moods[o.mood], cam = o.cam(t), at = o.cast ? o.cast(t) : null;
    return <AbsoluteFill style={{ background: "#000" }}><View key={id} mood={m} cam={cam} t={t} focus={o.focus(t)} blur={o.blur ?? 0.7}>{o.scene(t)}{at ? <CastLight at={at} cam={cam.pos} mood={m} /> : null}</View><Captions chunks={makeChunks(words, 9)} t={t} until={words[words.length - 1][2] + 0.4} /></AbsoluteFill>;
  };
  return () => <Composition id={`${name}Open`} component={Open} calculateMetadata={async ({ props }) => { await loadAnimals(animals); return { props, durationInFrames: N * props.ids.length }; }} durationInFrames={N} fps={15} width={1080} height={1920} defaultProps={{ ids: Object.keys(open) }} />;
};
