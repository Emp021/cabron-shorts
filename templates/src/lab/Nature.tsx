// The nature set: every living prop in one scene (Cliff, Waterfall, Pool, River, Grass, BranchTree, Boulder, haze, mist).
// Copy from here for an outdoor set; also the check scene after any change to those files, in motion (flicker.py).
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CAST } from "../inkbeat/char/cast";
import { Character3D } from "../inkbeat/char/Character3D";
import { faceAt } from "../inkbeat/char/emotions";
import { MOVES } from "../inkbeat/char/moves";
import { boxG, M } from "../inkbeat/core/kit";
import { moodOf } from "../inkbeat/core/moods";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import { Pool, River, Waterfall } from "../inkbeat/core/water";
import type { V3 } from "../inkbeat/types";
import { Boulder, BranchTree, Cliff, Flowers, Grass } from "../inkbeat/props";

const H = 3.4, FX = -1.5;
const POOL: [number, number, number] = [FX, 0.05, 1.55];
const LAND: [number, number] = [0, -0.6];
const CAMS: Record<string, Cam> = {
  wide: { pos: [2.2, 1.7, 11.5], look: [0, 2.5, 0], fov: 44 },
  people: { pos: [2.6, 1.3, 6.6], look: [0.9, 1.05, 1.4], fov: 40 },
  water: { pos: [-0.2, 1.5, 6.4], look: [FX, 1.35, 0.6], fov: 42 },
  tree: { pos: [2.4, 1.5, 7.4], look: [3.1, 2.5, 0.4], fov: 42 },
};
// outside the component, so the lawns are built once
const open = (x: number, z: number) => {
  const pool = Math.hypot(x - POOL[0], z + 2.2 - POOL[2]) - 1.75, river = z + 2.2 > POOL[2] ? Math.abs(x - POOL[0]) - 0.72 : 9;
  const trodden = Math.min(1, 0.45 + Math.max(0, Math.hypot(x - 1.5, z + 0.1) - 0.6) * 0.5);
  return Math.min(pool, river) < 0 || z + 2.2 < 0.35 ? 0 : trodden;
};
const top = (x: number) => (Math.abs(x - FX) < 0.75 ? 0 : 0.9);

/** cam "push": a 2 s dolly from wide to people, for the flicker check */
export type NatureProps = { mood?: string; cam?: string; haze?: boolean; mist?: boolean };
export const Nature: React.FC<NatureProps> = ({ mood = "day", cam = "wide", haze = false, mist = true }) => {
  const { width, height, fps } = useVideoConfig();
  const t = useCurrentFrame() / fps;
  const m = moodOf(mood);
  const u = Math.min(1, t / 2), e = u * u * (3 - 2 * u), A = CAMS.wide, B = CAMS.people;
  const mix = (a: V3, b: V3) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * e) as V3;
  const view: Cam = cam === "push" ? { pos: mix(A.pos, B.pos), look: mix(A.look, B.look), fov: A.fov + (B.fov - A.fov) * e } : CAMS[cam];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={{ ...m, toon: { ...m.toon, bump: 1 } }} cam={view} t={t} blur={0} width={width} height={height}
        air={{ fog: haze ? { density: 0.07, y0: -0.5, y1: 1.5 } : undefined, mist: mist ? [{ at: [FX, 0.05, 0.62], r: 0.7 }] : undefined }}>
        <M g={boxG(60, 0.1, 60)} c="#4f8438" tex="grass" p={[0, -0.05, 0]} cast={false} />
        <Grass w={13} d={9} t={t} p={[0, 0, 2.2]} keep={open} density={120} />
        <Cliff w={11} h={H} d={4.5} calm={[FX, 0.8]} seed={3} />
        <M g={boxG(10.6, 0.1, 4.2)} c="#4f8438" tex="grass" p={[0, H - 0.02, -2.3]} cast={false} />
        <Grass w={10.6} d={4.2} t={t} p={[0, H + 0.03, -2.3]} keep={top} seed={2} />
        <Waterfall p={[FX, H + 0.07, 0.12]} w={1.25} h={H + 0.02} back={2.6} t={t} />
        <Pool p={POOL} r={1.7} from={LAND} to={[0, 1]} t={t} />
        <River p={[FX, 0.045, POOL[2] + 1.5]} w={1.3} len={9} t={t} />
        {[[-3.3, 1.0, 0.55], [-3.15, 2.5, 0.38], [0.2, 0.75, 0.5], [0.12, 2.6, 0.3], [-2.75, 3.6, 0.26]].map(([x, z, s], i) => <Boulder key={i} p={[x, 0, z]} s={s} seed={i + 1} yaw={i} />)}
        <BranchTree p={[3.5, 0, 0.9]} seed={3} t={t} h={4.6} />
        <BranchTree p={[1.6, H, -2.4]} seed={8} t={t} h={3.4} cols={["#e890b8", "#d8709e", "#f4b4cc"]} />
        <BranchTree p={[-4, H, -2.2]} seed={5} t={t} h={3.2} cols={["#4f9050", "#3e7a46", "#6aa24e"]} />
        <Flowers p={[0.75, 0.05, 3.4]} seed={2} />
        <Character3D {...CAST.adult} position={[1.15, 0, 2.0]} yaw={0.2} t={t} face={faceAt(t, [[0, "joy"]])} pose={{ rig: MOVES.point() }} />
        <Character3D {...CAST.kid} position={[2.1, 0, 2.35]} yaw={-0.2} t={t} face={faceAt(t, [[0, "joy"]])} pose={{ rig: MOVES.stand() }} />
      </View>
    </AbsoluteFill>
  );
};
