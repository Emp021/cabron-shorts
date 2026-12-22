// The test of the solidity check itself: planted mistakes it must find, and correct contact it must leave alone.
//   node plan/solid_check.mjs --entry src/lab/index.ts --comp SolidLab --every 2 --out out/lab/solid --pictures 0
//   python plan/solid_test.py out/lab/solid/report.json
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CAST } from "../inkbeat/char/cast";
import { Character3D, seatedY } from "../inkbeat/char/Character3D";
import type { Pose } from "../inkbeat/char/Character3D";
import { gaitPhase, MOVES } from "../inkbeat/char/moves";
import { boxG, cylG, M } from "../inkbeat/core/kit";
import { MOODS } from "../inkbeat/core/moods";
import { View } from "../inkbeat/core/View";
import { walkPath } from "../inkbeat/core/keepApart";
import type { Block } from "../inkbeat/core/keepApart";
import type { V3 } from "../inkbeat/types";

const who = CAST.adult;
const Guy: React.FC<{ name?: string; p?: V3; yaw?: number; pose?: Pose; hold?: "mug" }> = ({ name = "guy", p = [0, 0, 0], yaw = 0, pose, hold }) => <Character3D {...who} name={name} position={p} yaw={yaw} pose={pose} hold={hold} />;
const Wall: React.FC<{ x?: number; z?: number }> = ({ x = 0, z = 0 }) => <M g={boxG(0.12, 2.4, 3)} c="#c8b090" p={[x, 1.2, z]} />;
const TABLE: Block[] = [{ x: 0, z: 0, w: 1.2, d: 0.7, y1: 0.75, what: "the table" }];
const AROUND = walkPath([[-1.4, 0, 0], [1.4, 0, 0]], TABLE);
const Table: React.FC = () => <M g={boxG(1.2, 0.75, 0.7)} c="#a07050" p={[0, 0.375, 0]} />;
/** 12 frames each; bad = the check must report it */
export const SOLID_CASES: { id: string; bad: boolean; el: (u: number) => React.ReactNode }[] = [
  { id: "stands on the floor", bad: false, el: () => <Guy pose={{ rig: MOVES.stand() }} /> },
  { id: "stands beside a wall", bad: false, el: () => <><Guy pose={{ rig: MOVES.stand() }} /><Wall x={0.6} /></> },
  { id: "arm through a wall", bad: true, el: () => <><Guy pose={{ rig: MOVES.point() }} yaw={Math.PI / 2} /><Wall x={0.42} /></> },
  { id: "walks through a wall", bad: true, el: (u) => <><Guy p={[-1 + 2 * u, 0, 0]} yaw={Math.PI / 2} pose={{ rig: MOVES.walk(gaitPhase("walk", 2 * u, who.height)) }} /><Wall /></> },
  { id: "walks past a wall", bad: false, el: (u) => <><Guy p={[-1 + 2 * u, 0, 1.95]} yaw={Math.PI / 2} pose={{ rig: MOVES.walk(gaitPhase("walk", 2 * u, who.height)) }} /><Wall /></> },
  { id: "sits on a box", bad: false, el: () => <><Guy p={[0, seatedY(0.45, who.height, who.build), 0]} pose={{ sit: true }} /><M g={boxG(0.6, 0.45, 0.5)} c="#a07050" p={[0, 0.225, -0.13]} /></> },
  { id: "sits inside a box", bad: true, el: () => <><Guy p={[0, seatedY(0.45, who.height, who.build), 0]} pose={{ sit: true }} /><M g={boxG(0.8, 0.8, 0.9)} c="#a07050" p={[0, 0.4, 0]} /></> },
  { id: "holds a mug", bad: false, el: () => <Guy hold="mug" pose={{ rig: MOVES.think() }} /> },
  { id: "feet sunk in the floor", bad: true, el: () => <Guy p={[0, -0.09, 0]} pose={{ rig: MOVES.stand() }} /> },
  { id: "crawls", bad: false, el: (u) => <Guy p={[0, 0, u]} pose={{ rig: MOVES.crawl(gaitPhase("crawl", u, who.height)) }} /> },
  { id: "kneels", bad: false, el: () => <Guy pose={{ rig: MOVES.kneel() }} /> },
  { id: "two people apart", bad: false, el: () => <><Guy name="a" p={[-0.45, 0, 0]} /><Guy name="b" p={[0.45, 0, 0]} /></> },
  { id: "two people merged", bad: true, el: () => <><Guy name="a" p={[-0.12, 0, 0]} /><Guy name="b" p={[0.12, 0, 0]} /></> },
  { id: "box slides through a wall", bad: true, el: (u) => <><group position={[-1 + 2 * u, 0.4, 0]}><M g={boxG(0.8, 0.8, 0.8)} c="#4080c0" /></group><Wall /></> },
  { id: "box slides on the floor", bad: false, el: (u) => <><group position={[-1 + 2 * u, 0.4, 0]}><M g={boxG(0.8, 0.8, 0.8)} c="#4080c0" /></group><Wall x={2.2} /></> },
  { id: "pole through a head", bad: true, el: () => <><Guy pose={{ rig: MOVES.stand() }} /><M g={cylG(0.04, 0.04, 2.6, 12)} c="#808890" p={[0.02, 1.3, 0.02]} /></> },
  { id: "walks straight at a table", bad: true, el: (u) => <><Guy p={[-1.4 + 2.8 * u, 0, 0]} yaw={Math.PI / 2} pose={{ rig: MOVES.walk(gaitPhase("walk", 2.8 * u, who.height)) }} /><Table /></> },
  { id: "walkPath goes around it", bad: false, el: (u) => { const m = AROUND.length * u; const q = AROUND.at(m); return <><Guy p={q.p} yaw={q.yaw} pose={{ rig: MOVES.walk(gaitPhase("walk", m, who.height)) }} /><Table /></>; } },
  { id: "arms crossed", bad: false, el: () => <Guy pose={{ rig: MOVES.armsCrossed() }} /> },
  { id: "facepalm", bad: false, el: () => <Guy pose={{ rig: MOVES.facepalm() }} /> },
];
export const SOLID_FRAMES = SOLID_CASES.length * 12;
export const SolidLab: React.FC = () => {
  const { width, height } = useVideoConfig();
  const f = useCurrentFrame();
  const i = Math.min(SOLID_CASES.length - 1, Math.floor(f / 12));
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={MOODS.day} cam={{ pos: [2.6, 1.7, 4.6], look: [0, 0.85, 0], fov: 34 }} t={f / 30} blur={0} width={width} height={height} sky>
        <M g={boxG(20, 0.1, 20)} c="#c9b795" tex="concrete" p={[0, -0.05, 0]} />
        <group key={i}>{SOLID_CASES[i].el((f % 12) / 11)}</group>
      </View>
    </AbsoluteFill>
  );
};
