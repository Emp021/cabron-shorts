// Look-dev for the animal kit: every species must pass a turnaround before it goes into a Short.
//   AnimalTurn-<species>: one still per frame (side, 3/4 front, 3/4 rear, front, high 3/4, head close-ups, two walk
//     poses, an alert pose), framed from the mesh bounds. Render it as an image sequence, then
//     plan/animal/animal_sheet.py makes the contact sheet.
//   AnimalWalk-<species>: 4 s of the walk cycle on the spot under a slow orbiting camera, for the motion check
//     (flicker.py, a 2 fps sheet, zoom checks on the feet and the head).
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useFonts } from "../core/frame";
import { boxG, M } from "../core/kit";
import { aim } from "../core/rig";
import type { Cam } from "../core/rig";
import { View } from "../core/View";
import type { V3 } from "../types";
import { Animal, animalData, gaitPose, useAnimalsReady } from "./Animal";
import type { AnimalPose } from "./Animal";

export const TURN_SHOTS = ["side", "front34", "back34", "front", "high34", "head34", "headSide", "walkSide", "walk34", "alert"] as const;

const frameFor = (sp: string, k: (typeof TURN_SHOTS)[number], t: number): { cam: Cam; pose: AnimalPose } => {
  const h = animalData(sp).hdr;
  const [lo, hi] = h.bounds;
  const L = hi[2] - lo[2];
  const Hh = hi[1];
  const c: V3 = [0, Hh * 0.5, (lo[2] + hi[2]) / 2];
  const ho = h.head.origin;
  const nose = h.headWorld.muzzle;
  const headC: V3 = [0, (ho[1] + nose[1]) / 2, (ho[2] + nose[2]) / 2];
  const hl = Math.hypot(nose[1] - ho[1], nose[2] - ho[2]);
  const D = L * 4.5;
  const base: AnimalPose = { tailT: 0.3, tailSwish: 0.3 };
  const walk = (tt: number): AnimalPose => {
    const g = gaitPose(sp, tt);
    return { ...base, legs: g.legs, drop: g.drop, spine: g.spine, tailT: tt, head: [4 * Math.sin(tt * 7), 0, 0] };
  };
  switch (k) {
    case "side":
      return { cam: aim([D, c[1], c[2]], c, 30, 0.5), pose: base };
    case "front34":
      return { cam: aim([D * 0.55, c[1] + Hh * 0.15, c[2] + D * 0.7], c, 30, 0.5), pose: base };
    case "back34":
      return { cam: aim([-D * 0.55, c[1] + Hh * 0.15, c[2] - D * 0.7], c, 30, 0.5), pose: base };
    case "front":
      return { cam: aim([0, c[1] + Hh * 0.1, c[2] + D * 0.95], c, 28, 0.5), pose: base };
    case "high34":
      return { cam: aim([D * 0.5, c[1] + D * 0.55, c[2] + D * 0.45], c, 30, 0.5), pose: base };
    case "head34":
      return { cam: aim([headC[0] + hl * 3.4, headC[1] + hl * 0.5, headC[2] + hl * 4.2], headC, 30, 0.45), pose: { ...base, jaw: [3, 0] } };
    case "headSide":
      return { cam: aim([headC[0] + hl * 5.2, headC[1] + hl * 0.2, headC[2] + hl * 0.4], headC, 30, 0.45), pose: { ...base, blink: 0 } };
    case "walkSide":
      return { cam: aim([D, c[1], c[2]], c, 30, 0.5), pose: walk(t + 0.2) };
    case "walk34":
      return { cam: aim([D * 0.6, c[1] + Hh * 0.1, c[2] + D * 0.7], c, 30, 0.5), pose: walk(t + 0.55) };
    case "alert":
      return {
        cam: aim([D * 0.6, c[1] + Hh * 0.05, c[2] + D * 0.7], c, 30, 0.5),
        pose: { ...base, neck: [-10, 8], head: [-4, 12, 0], ears: [10, 10], tailLift: 30, tailSwish: 0.8, tailT: 0.1 },
      };
  }
};

const Ground: React.FC = () => <M g={boxG(40, 0.1, 40)} c="#7caa4a" p={[0, -0.05, 0]} cast={false} />;

export const AnimalTurn: React.FC<{ species: string }> = ({ species }) => {
  const frame = useCurrentFrame();
  const fonts = useFonts();
  const ready = useAnimalsReady([species]);
  if (!fonts || !ready) return <AbsoluteFill style={{ background: "#000" }} />;
  const k = TURN_SHOTS[Math.min(frame, TURN_SHOTS.length - 1)];
  const s = frameFor(species, k, 0);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood="day" cam={s.cam} t={0} focus={s.cam.look} blur={0}>
        <Ground />
        <Animal species={species} pose={s.pose} />
      </View>
    </AbsoluteFill>
  );
};

/** the walk cycle on the spot under a slow orbit (a treadmill: the feet slide back, the body stays) */
export const AnimalWalk: React.FC<{ species: string; gait?: "walk" | "trot" }> = ({ species, gait = "walk" }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fonts = useFonts();
  const ready = useAnimalsReady([species]);
  if (!fonts || !ready) return <AbsoluteFill style={{ background: "#000" }} />;
  const t = frame / fps;
  const h = animalData(species).hdr;
  const [lo, hi] = h.bounds;
  const L = hi[2] - lo[2];
  const c: V3 = [0, hi[1] * 0.5, (lo[2] + hi[2]) / 2];
  const a = 0.35 + (frame / durationInFrames) * Math.PI * 0.9; // a slow quarter-plus orbit
  const D = L * 4.6;
  const cam = aim([Math.sin(a) * D, c[1] + L * 0.25, c[2] + Math.cos(a) * D], c, 30, 0.5);
  const g = gaitPose(species, t, { gait });
  const pose: AnimalPose = { legs: g.legs, drop: g.drop, spine: g.spine, tailT: t, tailSwish: 0.6, head: [3 * Math.sin(t * 7), 0, 0], blink: frame % 75 < 4 ? 1 : 0 };
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood="day" cam={cam} t={t} focus={c} blur={0}>
        <Ground />
        <Animal species={species} pose={pose} />
      </View>
    </AbsoluteFill>
  );
};
