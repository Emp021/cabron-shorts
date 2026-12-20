// Prop look-dev: one prop per frame at a 3/4 view, framed from its catalogue size, in the day light on a grey-green
// ground with a back wall for wall pieces. Render with --sequence and tile with plan/props/prop_sheet.py.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useFonts } from "../core/frame";
import { boxG, M } from "../core/kit";
import { aim } from "../core/rig";
import { View } from "../core/View";
import { MOODS } from "../core/moods";
import type { MoodPreset } from "../core/moods";
import type { V3 } from "../types";
import { CATALOGUE } from "./index";

/** the day light with relief on (toon.bump 1), as every Short using the library should run it */
const DAY_RELIEF: MoodPreset = { ...MOODS.day, toon: { ...MOODS.day.toon, bump: 1 } };

export const PropSheet: React.FC<{ cat?: string; close?: boolean }> = ({ cat, close = false }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const fonts = useFonts();
  if (!fonts) return <AbsoluteFill style={{ background: "#000" }} />;
  const list = cat ? CATALOGUE.filter((e) => e.cat === cat) : CATALOGUE;
  const e = list[Math.min(frame, list.length - 1)];
  const S = e.size;
  const c: V3 = [0, e.y ?? S * 0.45, 0];
  const D = S * (close ? 1.25 : 2.3);
  const cam = aim([D * 0.62, c[1] + D * 0.32, D * 0.78], c, 30, 0.5);
  const wall = e.name === "WallClock";
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={DAY_RELIEF} cam={cam} t={0} focus={c} blur={0} width={width} height={height}>
        <M g={boxG(Math.max(40, S * 12), 0.1, Math.max(40, S * 12))} c="#9aa888" p={[0, -0.05, 0]} cast={false} />
        {wall ? <M g={boxG(2, 1.2, 0.05)} c="#e8dcc8" tex="plaster" p={[0, 0.6, -0.025]} /> : null}
        {e.el()}
      </View>
    </AbsoluteFill>
  );
};

export const propSheetCount = (cat?: string) => (cat ? CATALOGUE.filter((e) => e.cat === cat).length : CATALOGUE.length);
export const propSheetNames = (cat?: string) => (cat ? CATALOGUE.filter((e) => e.cat === cat) : CATALOGUE).map((e) => e.name);
