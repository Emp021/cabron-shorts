// The people and the two things of the example Short: a man, an old lady, a kid, a cup and a peel. Generic characters, no likeness, no brands.
import React from "react";
import type { Held } from "../inkbeat/char/hold";
import { CAST } from "../inkbeat/char/cast";
import type { CharacterSpec } from "../inkbeat/char/Character3D";
import { cylG, M, sphG } from "../inkbeat/core/kit";
import type { V3 } from "../inkbeat/types";

export const YOU: CharacterSpec = CAST.adult as CharacterSpec;
export const LADY: CharacterSpec = CAST.elder as CharacterSpec;
export const KID: CharacterSpec = CAST.kid as CharacterSpec;

/** a paper cup, centre = the middle of the sleeve; metres */
export const CupShape: React.FC = () => (
  <>
    <M g={cylG(0.044, 0.034, 0.12, 28)} c="#f6efe2" tex="paper" />
    <M g={cylG(0.0425, 0.0375, 0.05, 28)} c="#8a5a36" p={[0, -0.004, 0]} s={[1.03, 1, 1.03]} />
    <M g={cylG(0.047, 0.048, 0.016, 28)} c="#3a2a30" p={[0, 0.066, 0]} />
  </>
);
/** described once: a cone, held like a glass. The hand finds its own hold (src/inkbeat/char/hold.ts) */
export const CUP: Held = { solids: [{ cyl: [0.036, 0.06, 0.046] }], hold: { from: [1, 0, 0], thumb: [0, 1, 0] }, node: <CupShape /> };

/** a banana peel, inside up: the stub and four strips */
export const Peel: React.FC<{ p: V3; yaw?: number }> = ({ p, yaw = 0 }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    {[0, 1, 2, 3].map((i) => (
      <group key={i} rotation={[0, (i * Math.PI) / 2 + 0.3 * (i % 2), 0]}>
        <M g={sphG(0.1, 28)} c={i % 2 ? "#b07600" : "#a06a00"} p={[0, 0.022, 0.115]} r={[0.08, 0, 0]} s={[0.52, 0.2, 1.15]} />
      </group>
    ))}
    <M g={cylG(0.016, 0.03, 0.07, 16)} c="#8a6a1e" p={[0, 0.06, 0]} />
  </group>
);
