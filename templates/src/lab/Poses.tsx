// The pose sheet: characters side by side on a plain floor, any move of the library at any phase.
//   items: ["walk:0.25", "run:0.5@R", "crawl:0.1@S"]   name[:u][@view]; view F front, Q three-quarter (default), S side, B back
import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import * as THREE from "three";
import { Character3D } from "../inkbeat/char/Character3D";
import { CAST } from "../inkbeat/char/cast";
import { MOVES, STRIDE } from "../inkbeat/char/moves";
import { moodOf } from "../inkbeat/core/moods";
import { View } from "../inkbeat/core/View";
import { toonMaterial } from "../inkbeat/mat/materials";

const WHO = CAST as unknown as Record<string, (typeof CAST)["adult"]>;
const YAW: Record<string, number> = { F: 0, Q: 0.62, S: Math.PI / 2, B: Math.PI, L: -0.62 };
const PHASED = new Set([...Object.keys(STRIDE), "wave", "fistShake", "cheer", "dance", "push", "climb", "flail", "swim"]);
export const GAP = 1.05;
const floor = new THREE.PlaneGeometry(60, 60);

export type Item = string;
export const Poses: React.FC<{ items: Item[]; mood?: string; who?: string; cam?: { y?: number; h?: number; fov?: number }; gap?: number; legacy?: object[]; look?: object }> = ({ items, mood = "day", who = "adult", cam = {}, gap = GAP, legacy, look }) => {
  const { width, height } = useVideoConfig();
  const n = legacy ? legacy.length : items.length;
  const fov = cam.fov ?? 20;
  const hgt = cam.h ?? 2.15;
  const d = hgt / 2 / Math.tan((fov * Math.PI) / 360);
  const cy = cam.y ?? hgt / 2 - 0.16;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={moodOf(mood)} cam={{ pos: [0, cy + d * 0.1, d], look: [0, cy, 0], fov }} t={1} blur={0} width={width} height={height} sky>
        <mesh geometry={floor} material={toonMaterial({ color: "#c9b795" })} rotation={[-Math.PI / 2, 0, 0]} receiveShadow />
        {Array.from({ length: n }, (_, i) => {
          const [body, view = "Q"] = (items[i] ?? "x@Q").split("@");
          const [name, us = "0.25", w2] = body.split(":");
          const u = Number(us);
          const c = WHO[w2 ?? who];
          const f = (MOVES as unknown as Record<string, (x?: unknown) => never>)[name];
          const pose = legacy ? (legacy[i] as object) : { rig: PHASED.has(name) ? f(u * Math.PI * 2) : ["jump", "throw", "kick", "punch", "trip"].includes(name) ? f(u) : f() };
          return <Character3D key={i} {...c} look={{ ...c.look, ...look } as never} position={[(i - (n - 1) / 2) * gap, 0, 0]} yaw={YAW[view]} pose={pose} t={1} />;
        })}
      </View>
    </AbsoluteFill>
  );
};
