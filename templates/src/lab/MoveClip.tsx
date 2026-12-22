// The movement test in motion: two rows of moves playing in a loop (a sheet of stills cannot show sliding feet, pops or strobing).
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { CAST } from "../inkbeat/char/cast";
import { Character3D } from "../inkbeat/char/Character3D";
import { faceAt } from "../inkbeat/char/emotions";
import type { Emotion } from "../inkbeat/char/emotions";
import { act, gaitPhase, MOVES } from "../inkbeat/char/moves";
import { moodOf } from "../inkbeat/core/moods";
import { View } from "../inkbeat/core/View";
import { toonMaterial } from "../inkbeat/mat/materials";

const floor = new THREE.PlaneGeometry(60, 60);
const T = 4; // seconds in the loop
const loop = (t: number, d: number) => (t % d) / d;
type Lane = { x: number; z: number; yaw: number; go?: { gait: "walk" | "run" | "crawl"; v: number }; pose?: (t: number) => object; face: [number, Emotion][] };
const S = Math.PI / 2;
const LANES: Lane[] = [
  { x: -3.4, z: -2.2, yaw: S, go: { gait: "run", v: 3.1 }, face: [[0, "scared"]] },
  { x: -3.7, z: 0.6, yaw: S, go: { gait: "crawl", v: 0.95 }, face: [[0, "angry"]] },
  { x: 1.3, z: 0.3, yaw: 0.35, pose: (t) => ({ rig: act(t, [[0, MOVES.stand()], [0.6, MOVES.think()], [1.6, MOVES.point()], [2.5, MOVES.facepalm()], [3.4, MOVES.shrug()]]) }), face: [[0, "neutral"], [0.6, "suspicious"], [1.6, "shocked"], [2.5, "tired"], [3.4, "smug"]] },
  { x: 2.6, z: 0.2, yaw: -0.35, pose: (t) => ({ rig: MOVES.jump(loop(t, 1.33)) }), face: [[0, "joy"]] },
];
export const MOVE_CLIP = T * 30;
export const MoveClip: React.FC = () => {
  const { width, height } = useVideoConfig();
  const t = useCurrentFrame() / 30;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={moodOf("day")} cam={{ pos: [0, 1.5, 8.2], look: [0, 0.95, 0], fov: 27 }} t={t} blur={0} width={width} height={height} sky>
        <mesh geometry={floor} material={toonMaterial({ color: "#c9b795", tex: "concrete" })} rotation={[-Math.PI / 2, 0, 0]} receiveShadow />
        {LANES.map((l, i) => {
          const d = l.go ? l.go.v * t : 0;
          return <Character3D key={i} {...CAST.adult} position={[l.x + d, 0, l.z]} yaw={l.yaw} t={t} face={faceAt(t, l.face)} pose={l.go ? { rig: MOVES[l.go.gait](gaitPhase(l.go.gait, d, CAST.adult.height, CAST.adult.build)) } : l.pose!(t)} />;
        })}
      </View>
    </AbsoluteFill>
  );
};
