// Farm and storage props: barn, fence, hay bale, pail, stool, crate, barrel, sack, sandbag. Real scale.
import React from "react";
import * as THREE from "three";
import { toonMaterial } from "../mat/materials";
import { cylG, M, sphG, torG } from "../core/kit";
import { extrude, hash, lathe, latheStaves, Place, rbox } from "./shared";
import type { PropBase } from "./shared";

/** a red barn, 8 × 10 m footprint, 7.2 m to the ridge, doors facing +z */
export const Barn: React.FC<PropBase & { c?: string; trim?: string; roof?: string }> = ({ c = "#b8362c", trim = "#f2ece0", roof = "#5a5660", ...b }) => {
  const gable = extrude("barnGable", [[-4, 0], [4, 0], [4, 4.6], [0, 7.0], [-4, 4.6]], 10);
  const roofSlab = rbox(5.0, 0.16, 10.5, 0.04);
  const pitch = Math.atan2(2.4, 4);
  return (
    <Place {...b}>
      <mesh geometry={gable} material={toonMaterial({ color: c, tex: "planks", bump: 1.3 })} castShadow receiveShadow />
      {[1, -1].map((sx) => (
        <mesh key={sx} geometry={roofSlab} material={toonMaterial({ color: roof, tex: "roofTiles", bump: 1.4 })} position={[sx * 2.0, 5.86, 0]} rotation={[0, 0, -sx * pitch]} castShadow receiveShadow />
      ))}
      <group position={[0, 0, 5.02]}>
        <M g={rbox(3.2, 3.4, 0.06, 0.01)} c="#8a2a24" tex="planks" bump={1.3} p={[0, 1.7, 0]} />
        {[1, -1].map((s) => (
          <M key={s} g={rbox(0.16, 4.6, 0.06, 0.01)} c={trim} tex="paint" bump={0.8} p={[0, 1.7, 0.05]} r={[0, 0, s * 0.76]} s={[1, 0.98, 1]} />
        ))}
        <M g={rbox(3.5, 0.16, 0.08, 0.01)} c={trim} tex="paint" bump={0.8} p={[0, 3.45, 0.05]} />
        {[-1.66, 1.66].map((x) => (
          <M key={x} g={rbox(0.16, 3.5, 0.08, 0.01)} c={trim} tex="paint" bump={0.8} p={[x, 1.7, 0.05]} />
        ))}
        <M g={rbox(1.2, 1.2, 0.06, 0.01)} c={trim} tex="paint" bump={0.8} p={[0, 5.3, 0]} />
        <M g={rbox(1.0, 1.0, 0.06, 0.01)} c="#2a2a3a" p={[0, 5.3, 0.02]} />
      </group>
    </Place>
  );
};

/** a post-and-rail fence from a to b (ground x,z), `n` bays; seeded post wobble */
export const Fence: React.FC<{ a: [number, number]; b: [number, number]; n?: number; c?: string; seed?: number }> = ({ a, b, n = 4, c = "#8a6a4a", seed = 1 }) => {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const L = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  return (
    <group>
      {Array.from({ length: n + 1 }, (_, i) => (
        <M key={i} g={rbox(0.1, 1.15, 0.1, 0.02)} c={c} tex="wood" bump={1.3} p={[a[0] + (dx * i) / n, 0.57, a[1] + (dz * i) / n]} r={[0, yaw + (hash(seed + i, 9) - 0.5) * 0.1, (hash(seed + i, 8) - 0.5) * 0.05]} />
      ))}
      {[0.45, 0.9].map((y) => (
        <M key={y} g={rbox(0.05, 0.12, L + 0.1, 0.015)} c="#9a7a56" tex="wood" bump={1.3} p={[a[0] + dx / 2 + Math.cos(yaw) * 0.07, y, a[1] + dz / 2 - Math.sin(yaw) * 0.07]} r={[0, yaw, 0]} />
      ))}
    </group>
  );
};

/** a round hay bale, 1.24 m tall, axis along x, with a wrapped band */
export const HayBale: React.FC<PropBase> = (b) => (
  <Place {...b}>
    <group position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
      <M g={cylG(0.62, 0.62, 1.2, 24)} c="#d8b45a" tex="hay" bump={1.6} />
      <M g={cylG(0.5, 0.5, 1.205, 24)} c="#c8a04a" tex="hay" ts={1.6} bump={1.6} cast={false} />
      {[-0.35, 0.35].map((y) => (
        <M key={y} g={torG(0.625, 0.012)} c="#b8b0a0" p={[0, y, 0]} r={[Math.PI / 2, 0, 0]} cast={false} />
      ))}
    </group>
  </Place>
);

/** a metal pail, 0.3 m, handle on x. `fill` 0..1 of `milk` (any liquid colour) */
export const Pail: React.FC<PropBase & { fill?: number; liquid?: string }> = ({ fill = 0, liquid = "#f6f2ea", ...b }) => {
  const h = 0.3;
  const r0 = 0.12;
  const r1 = 0.15;
  const lv = 0.02 + (h - 0.06) * Math.max(0, Math.min(1, fill));
  const rl = r0 + ((r1 - r0) * lv) / h - 0.008;
  return (
    <Place {...b}>
      <M g={lathe("pail", [[0, 0], [r0, 0], [r1, h], [r1 + 0.006, h], [r1 + 0.006, h - 0.012], [r0 + 0.003, 0.012], [0, 0.012]])} c="#8e98a6" tex="metal" bump={0.7} side={THREE.DoubleSide} />
      {[0.08, 0.2].map((y) => (
        <M key={y} g={torG(r0 + ((r1 - r0) * y) / h + 0.002, 0.004)} c="#9aa2ae" p={[0, y, 0]} r={[Math.PI / 2, 0, 0]} cast={false} />
      ))}
      {fill > 0 ? <M g={cylG(rl, rl, 0.004, 32)} c={liquid} p={[0, lv, 0]} cast={false} /> : null}
      <M g={torG(r1 + 0.01, 0.0045, Math.PI)} c="#8a929c" p={[0, h, 0]} s={[1, 1.1, 1]} />
    </Place>
  );
};

/** a three-legged stool, 0.34 m. `tip` 0..1 tips it over onto its side */
export const Stool: React.FC<PropBase & { tip?: number }> = ({ tip = 0, ...b }) => {
  const h = 0.34;
  const r = 0.15;
  return (
    <Place {...b}>
      <group position={[0, 0, -r]} rotation={[-tip * 1.35, 0, 0]}>
        <group position={[0, 0, r]}>
          <M g={cylG(r, r, 0.04, 24)} c="#b47c4a" tex="wood" bump={1.2} p={[0, h - 0.02, 0]} />
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2;
            return <M key={i} g={cylG(0.017, 0.02, h - 0.03, 8)} c="#9a6638" tex="wood" bump={1.2} p={[Math.sin(a) * r * 0.62, (h - 0.04) / 2, Math.cos(a) * r * 0.62]} r={[Math.cos(a) * 0.14, 0, -Math.sin(a) * 0.14]} />;
          })}
        </group>
      </group>
    </Place>
  );
};

/** a slatted wooden crate, 0.6 m cube by default (`size`) */
export const Crate: React.FC<PropBase & { size?: number; c?: string }> = ({ size = 0.6, c = "#c8945a", ...b }) => {
  const k = size;
  return (
    <Place {...b}>
      <M g={rbox(k * 0.96, k * 0.96, k * 0.96, 0.01)} c={c} tex="planks" bump={1.3} p={[0, k / 2, 0]} />
      {[0.08, 0.92].map((y) =>
        [1, -1].map((sz) => <M key={`${y}${sz}`} g={rbox(k, k * 0.1, 0.03, 0.008)} c="#8a5a32" tex="wood" bump={1.2} p={[0, k * y, sz * k * 0.49]} />),
      )}
      {[0.08, 0.92].map((y) =>
        [1, -1].map((sx) => <M key={`x${y}${sx}`} g={rbox(0.03, k * 0.1, k, 0.008)} c="#8a5a32" tex="wood" bump={1.2} p={[sx * k * 0.49, k * y, 0]} />),
      )}
      {[1, -1].map((sz) => (
        <M key={`d${sz}`} g={rbox(k * 1.08, k * 0.09, 0.03, 0.008)} c="#9a6a3e" tex="wood" bump={1.2} p={[0, k / 2, sz * k * 0.5]} r={[0, 0, 0.7]} />
      ))}
    </Place>
  );
};

/** a wooden barrel, 0.9 m, bulged staves and two iron hoops */
export const Barrel: React.FC<PropBase & { c?: string }> = ({ c = "#b8743a", ...b }) => {
  const pts: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    pts.push([0.29 + 0.05 * Math.sin(u * Math.PI), u * 0.9]);
  }
  pts.push([0, 0.9]);
  return (
    <Place {...b}>
      {/* 16 vertical staves: the planks map on the lathe's own (swapped) UVs, 2 tiles of 8 boards around */}
      <mesh geometry={latheStaves("barrel", pts, 32)} material={toonMaterial({ color: c, tex: "planks", mapping: "uv", texScale: 2, bump: 1.3 })} castShadow receiveShadow />
      {[0.14, 0.76].map((y) => (
        <M key={y} g={torG(0.29 + 0.05 * Math.sin((y / 0.9) * Math.PI) + 0.004, 0.014)} c="#4a4a52" tex="paint" bump={0.8} p={[0, y, 0]} r={[Math.PI / 2, 0, 0]} cast={false} />
      ))}
      <M g={cylG(0.26, 0.26, 0.01, 24)} c="#9a5e2e" tex="wood" bump={1.2} p={[0, 0.9, 0]} cast={false} />
    </Place>
  );
};

/** a tied cloth sack, 0.6 m, slightly slumped */
export const Sack: React.FC<PropBase & { c?: string }> = ({ c = "#c8b48a", ...b }) => (
  <Place {...b}>
    <M g={lathe("sack", [[0, 0], [0.14, 0.004], [0.21, 0.025], [0.25, 0.07], [0.268, 0.13], [0.272, 0.2], [0.262, 0.27], [0.235, 0.34], [0.19, 0.4], [0.13, 0.45], [0.075, 0.49], [0.05, 0.52], [0, 0.52]], 36)} c={c} tex="weave" bump={1.3} s={[1, 1, 0.85]} />
    <M g={torG(0.052, 0.012)} c="#8a6a44" p={[0, 0.51, 0]} r={[Math.PI / 2, 0, 0]} />
    <M g={cylG(0.09, 0.045, 0.09, 12, true)} c={c} tex="weave" bump={1.3} p={[0, 0.565, 0]} side={THREE.DoubleSide} />
  </Place>
);

/** one sandbag, 0.68 × 0.24 × 0.4 m (stack them with a slight stagger) */
export const Sandbag: React.FC<PropBase & { c?: string }> = ({ c = "#c2ab7c", ...b }) => (
  <Place {...b}>
    <M g={sphG(1, 14)} c={c} tex="weave" bump={1.3} p={[0, 0.12, 0]} s={[0.34, 0.12, 0.2]} />
  </Place>
);
