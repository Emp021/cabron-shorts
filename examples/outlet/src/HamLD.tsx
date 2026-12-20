// Look-dev stills for Peanut the hamster: a turnaround and his poses (asleep, startled, running, spent).
import React from "react";
import { AbsoluteFill } from "remotion";
import { useFonts } from "../inkbeat/core/frame";
import { boxG, M } from "../inkbeat/core/kit";
import { aim } from "../inkbeat/core/rig";
import type { Cam } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import { Hamster, useHamReady } from "./Hamster";
import type { HamPose } from "./Hamster";

type Shot = { cam: Cam; pose: HamPose };
const P0: HamPose = { pos: [0, 0, 0] };
export const HAM_LD: Record<string, Shot> = {
  q34: { cam: aim([1.5, 0.75, 2.0], [0, 0.32, 0.05], 30, 0.5), pose: P0 },
  side: { cam: aim([2.6, 0.45, 0.05], [0, 0.32, 0.05], 30, 0.5), pose: P0 },
  front: { cam: aim([0.0, 0.55, 2.6], [0, 0.36, 0.1], 30, 0.5), pose: P0 },
  face: { cam: aim([0.55, 0.55, 1.35], [0, 0.42, 0.35], 30, 0.45), pose: P0 },
  back: { cam: aim([-1.4, 0.8, -1.9], [0, 0.3, 0], 30, 0.5), pose: P0 },
  asleep: { cam: aim([1.5, 0.75, 2.0], [0, 0.3, 0.05], 30, 0.5), pose: { ...P0, asleep: true, squash: 0.9, nod: 14, earsBack: 20 } },
  wide: { cam: aim([1.5, 0.75, 2.0], [0, 0.35, 0.05], 30, 0.5), pose: { ...P0, wide: true, squash: 1.08, nod: -12, turn: 18 } },
  run: { cam: aim([2.2, 0.55, 0.8], [0, 0.32, 0.05], 30, 0.5), pose: { ...P0, run: 1.0, runAmt: 1, pitch: 6, stretch: 1.06, squash: 0.96, earsBack: 30 } },
  spent: { cam: aim([1.4, 0.6, 1.9], [0, 0.22, 0.1], 30, 0.5), pose: { ...P0, flop: 1, blink: 0.55, tongue: true, nod: 10, earsBack: 25 } },
};

export const LDHam: React.FC<{ k: string }> = ({ k }) => {
  const fonts = useFonts();
  const ham = useHamReady();
  if (!fonts || !ham) return <AbsoluteFill style={{ background: "#000" }} />;
  const s = HAM_LD[k];
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood="day" cam={s.cam} t={0} focus={s.cam.look} blur={0} width={1080} height={1080} sky={false}>
        <M g={boxG(20, 0.1, 20)} c="#4f8fb0" p={[0, -0.05, 0]} cast={false} />
        <M g={boxG(20, 10, 0.1)} c="#e9dcc4" p={[0, 5, -3]} cast={false} />
        <Hamster pose={s.pose} />
      </View>
    </AbsoluteFill>
  );
};
