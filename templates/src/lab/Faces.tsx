// The expression sheet: heads of one character, one emotion (or a blend "a>b:0.5") each.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Character3D } from "../inkbeat/char/Character3D";
import { blendFace, EMOTIONS } from "../inkbeat/char/emotions";
import type { Emotion } from "../inkbeat/char/emotions";
import { MOVES } from "../inkbeat/char/moves";
import { View } from "../inkbeat/core/View";
import { moodOf } from "../inkbeat/core/moods";
import { CAST } from "../inkbeat/char/cast";

export const Faces: React.FC<{ items?: string[]; who?: string; cols?: number; mood?: string }> = ({ items = Object.keys(EMOTIONS), who = "adult", cols = 8, mood = "day" }) => {
  const c = (CAST as unknown as Record<string, (typeof CAST)["adult"]>)[who];
  const rows = Math.ceil(items.length / cols);
  const dx = 0.62;
  const dy = 0.66;
  const hgt = Math.max(rows * dy, (cols * dx * 9) / 16) * 1.02;
  const d = hgt / 2 / Math.tan((14 * Math.PI) / 360);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={moodOf(mood)} cam={{ pos: [0, 0, d], look: [0, 0, 0], fov: 14 }} t={1} blur={0} width={1920} height={1080}>
        {items.map((it, i) => {
          const [ab, u] = it.split(":");
          const [a, b] = ab.split(">") as Emotion[];
          const face = b ? blendFace(a, b, Number(u)) : EMOTIONS[a];
          const x = ((i % cols) - (cols - 1) / 2) * dx;
          const y = ((rows - 1) / 2 - Math.floor(i / cols)) * dy;
          return <Character3D key={i} {...c} position={[x, y - c.height * 0.83, 0]} yaw={0.18} pose={{ rig: MOVES.stand({ relax: 0 }) }} face={{ ...face, blink: false }} />;
        })}
      </View>
    </AbsoluteFill>
  );
};
