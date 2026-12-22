// The keep-apart tools, off and on: a walk with a table in the way, then a hand reaching for something behind a wall.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CAST } from "../inkbeat/char/cast";
import { Character3D } from "../inkbeat/char/Character3D";
import { gaitPhase, MOVES } from "../inkbeat/char/moves";
import { reachRig } from "../inkbeat/core/ik";
import { stopAt, walkPath } from "../inkbeat/core/keepApart";
import type { Block } from "../inkbeat/core/keepApart";
import { boxG, cylG, M } from "../inkbeat/core/kit";
import { MOODS } from "../inkbeat/core/moods";
import { View } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
const who = CAST.adult;
const TABLE: Block[] = [{ x: 0, z: 0, w: 1.3, d: 0.8, y1: 0.8, what: "the table" }, { x: 1.15, z: 0.95, round: 0.16, y1: 1, what: "the pole" }];
const WALL: Block[] = [{ x: 0.5, z: 0, w: 0.12, d: 1 }];
const FROM: V3 = [-1.9, 0, 0], TO: V3 = [1.9, 0, 0];
const ROUTE = walkPath([FROM, TO], TABLE);
export const SOLID_DEMO = 165;
export const SolidDemo: React.FC<{ solid: boolean }> = ({ solid }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = f / 30;
  const walk = f < 100;
  const m = 1.35 * t;
  const w = solid ? ROUTE.at(m) : { p: [Math.min(1.9, -1.9 + m), 0, 0] as V3, yaw: Math.PI / 2 };
  const u = Math.min(1, Math.max(0, (f - 105) / 28));
  const e = u * u * (3 - 2 * u);
  const want: V3 = [0.12 + 0.5 * e, 1.0 + 0.25 * e, 0.24];
  const hand = solid ? stopAt([0.05, want[1], 0.24], want, WALL, 0.06) : want;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={MOODS.day} cam={walk ? { pos: [1.2, 3.4, 6.2], look: [0, 0.6, 0.2], fov: 36 } : { pos: [0.75, 1.55, 3.4], look: [0.3, 1.1, 0], fov: 34 }} t={t} blur={0} width={width} height={height} sky>
        <M g={boxG(20, 0.1, 20)} c="#c9b795" tex="concrete" p={[0, -0.05, 0]} />
        {walk ? (
          <>
            <Character3D {...who} name="man" position={w.p} yaw={w.yaw} t={t} pose={{ rig: MOVES.walk(gaitPhase("walk", m, who.height)) }} />
            <M g={boxG(1.3, 0.8, 0.8)} c="#a07050" tex="planks" p={[0, 0.4, 0]} />
            <M g={cylG(0.16, 0.16, 1, 20)} c="#c8503a" p={[1.15, 0.5, 0.95]} />
          </>
        ) : (
          <>
            <Character3D {...who} name="man" position={[0, 0, 0]} yaw={Math.PI / 2} t={t} pose={{ rig: reachRig({ rig: MOVES.stand(), side: "L", target: hand, position: [0, 0, 0], yaw: Math.PI / 2, height: who.height, build: who.build, shape: "flat" }) }} />
            <M g={boxG(0.12, 2.1, 1)} c="#6a9ab8" tex="planks" p={[0.5, 1.05, 0]} />
          </>
        )}
      </View>
    </AbsoluteFill>
  );
};
