// Home and office props: furniture, books, clocks, lamps, a globe, a mug, a potted plant, a rug. Real scale.
// Wall pieces (WallClock) have their back on z = 0 and face +z: place them 1 cm proud of the wall face.
import React from "react";
import * as THREE from "three";
import { boxG, coreMat, cylG, Label, M, sphG, torG } from "../core/kit";
import { hash, lathe, Place, rbox } from "./shared";
import type { PropBase } from "./shared";

const WOOD = "#b47c4a";

/** a dining / desk chair, seat 0.45 m, facing +z */
export const Chair: React.FC<PropBase & { c?: string; legs?: string }> = ({ c = "#3d5fbf", legs = "#3a3e4a", ...b }) => (
  <Place {...b}>
    <M g={rbox(0.46, 0.05, 0.44, 0.02)} c={c} tex="paint" bump={0.6} p={[0, 0.45, 0]} />
    <M g={rbox(0.46, 0.4, 0.045, 0.02)} c={c} tex="paint" bump={0.6} p={[0, 0.73, -0.21]} r={[-0.08, 0, 0]} />
    {[[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].map(([x, z], i) => (
      <M key={i} g={cylG(0.017, 0.017, 0.43, 8)} c={legs} tex="paint" bump={0.6} p={[x, 0.215, z]} />
    ))}
  </Place>
);

/** a wooden table, 1.2 × 0.75 m top at 0.75 m (w/d override the top) */
export const Table: React.FC<PropBase & { w?: number; d?: number; c?: string }> = ({ w = 1.2, d = 0.75, c = WOOD, ...b }) => (
  <Place {...b}>
    <M g={rbox(w, 0.045, d, 0.015)} c={c} tex="wood" bump={1.2} p={[0, 0.73, 0]} />
    <M g={rbox(w - 0.12, 0.08, d - 0.12, 0.01)} c={c} tex="wood" bump={1.2} p={[0, 0.67, 0]} />
    {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz], i) => (
      <M key={i} g={rbox(0.05, 0.71, 0.05, 0.012)} c={c} tex="wood" bump={1.2} p={[sx * (w / 2 - 0.08), 0.355, sz * (d / 2 - 0.08)]} />
    ))}
  </Place>
);

const BOOK_COLS = ["#c8503a", "#3a7ac8", "#e0b040", "#4a9a6a", "#8a4ab0", "#e8e0cc", "#2a4a7a"];

/** a stack of 2-5 books lying flat (seeded colours and twists) */
export const BookStack: React.FC<PropBase & { n?: number }> = ({ n = 3, ...b }) => {
  const seed = b.seed ?? 1;
  let y = 0;
  return (
    <Place {...b}>
      {Array.from({ length: n }, (_, i) => {
        const th = 0.024 + 0.014 * hash(seed, i);
        const w = 0.22 - 0.03 * hash(seed, i + 5);
        const yy = y + th / 2;
        y += th;
        return (
          <group key={i} position={[0, yy, 0]} rotation={[0, (hash(seed, i + 9) - 0.5) * 0.4, 0]}>
            <M g={rbox(w, th, 0.15, 0.004)} c={BOOK_COLS[Math.floor(hash(seed, i + 2) * BOOK_COLS.length)]} tex="weave" ts={2} bump={0.5} p={[0, 0, 0]} />
            <M g={boxG(w - 0.01, th - 0.006, 0.006)} c="#f4ecd8" p={[0.004, 0, 0.076]} cast={false} />{/* 4 mm in front of the cover: 1 mm flickered from far away */}
          </group>
        );
      })}
    </Place>
  );
};

/** a bookshelf, 0.9 m wide × 1.8 m, 4 shelves of seeded upright books, facing +z (back on z = -0.15) */
export const Bookshelf: React.FC<PropBase & { c?: string }> = ({ c = "#8a5a3a", ...b }) => {
  const seed = b.seed ?? 1;
  const W = 0.9;
  return (
    <Place {...b}>
      <M g={boxG(W, 1.8, 0.02)} c={c} tex="wood" bump={1.2} p={[0, 0.9, -0.14]} />
      {[-1, 1].map((sx) => (
        <M key={sx} g={rbox(0.03, 1.8, 0.3, 0.008)} c={c} tex="wood" bump={1.2} p={[sx * (W / 2 - 0.015), 0.9, 0]} />
      ))}
      {[0, 1, 2, 3, 4].map((k) => (
        <M key={k} g={rbox(W - 0.04, 0.025, 0.28, 0.006)} c={c} tex="wood" bump={1.2} p={[0, 0.05 + k * 0.42, 0]} />
      ))}
      {[0, 1, 2, 3].map((k) => {
        let x = -W / 2 + 0.05;
        const out: React.ReactNode[] = [];
        for (let i = 0; i < 24 && x < W / 2 - 0.12; i++) {
          const u = hash(seed + k * 31, i);
          if (u < 0.12) {
            x += 0.06;
            continue;
          }
          const bw = 0.025 + 0.02 * hash(seed + k, i + 3);
          const bh = 0.24 + 0.1 * hash(seed + k, i + 7);
          const lean = i === 6 && k % 2 ? 0.25 : 0;
          out.push(<M key={i} g={rbox(bw, bh, 0.2, 0.004)} c={BOOK_COLS[Math.floor(u * BOOK_COLS.length)]} tex="weave" ts={2} bump={0.5} p={[x + bw / 2, 0.063 + k * 0.42 + bh / 2, 0.01]} r={[0, 0, -lean]} />);
          x += bw + 0.002 + (lean ? 0.06 : 0);
        }
        return <group key={k}>{out}</group>;
      })}
    </Place>
  );
};

/** a round wall clock, 0.48 m, face +z, hands showing `hour` (0-12, fractional) */
export const WallClock: React.FC<PropBase & { hour?: number; rim?: string }> = ({ hour = 3, rim = "#3a2a24", ...b }) => {
  const ha = (hour / 12) * Math.PI * 2;
  const ma = (hour % 1) * Math.PI * 2;
  return (
    <Place {...b}>
      <M g={cylG(0.24, 0.24, 0.06, 32)} c={rim} tex="wood" bump={1} p={[0, 0, 0.03]} r={[Math.PI / 2, 0, 0]} />
      <M g={cylG(0.205, 0.205, 0.02, 32)} c="#f8f2e2" tex="paper" p={[0, 0, 0.065]} r={[Math.PI / 2, 0, 0]} />
      {Array.from({ length: 12 }, (_, i) => (
        <M key={i} g={boxG(0.014, i % 3 ? 0.03 : 0.05, 0.006)} c={rim} p={[Math.sin((i * Math.PI) / 6) * 0.17, Math.cos((i * Math.PI) / 6) * 0.17, 0.077]} r={[0, 0, -(i * Math.PI) / 6]} cast={false} />
      ))}
      <M g={boxG(0.022, 0.1, 0.006)} c="#1a1218" p={[Math.sin(ha) * 0.045, Math.cos(ha) * 0.045, 0.08]} r={[0, 0, -ha]} cast={false} />
      <M g={boxG(0.014, 0.15, 0.006)} c="#1a1218" p={[Math.sin(ma) * 0.07, Math.cos(ma) * 0.07, 0.085]} r={[0, 0, -ma]} cast={false} />
      <M g={cylG(0.014, 0.014, 0.012, 12)} c="#1a1218" p={[0, 0, 0.088]} r={[Math.PI / 2, 0, 0]} cast={false} />
    </Place>
  );
};

/** a digital alarm clock, 0.36 m wide, display +z. `text` is the time shown (unlit red, so light can't wash it) */
export const AlarmClock: React.FC<PropBase & { text?: string; glow?: boolean }> = ({ text = "7:00", glow = false, ...b }) => (
  <Place {...b}>
    <M g={rbox(0.36, 0.17, 0.12, 0.035)} c="#1a1a22" tex="paint" bump={0.5} p={[0, 0.085, 0]} />
    <mesh geometry={boxG(0.3, 0.11, 0.004)} material={coreMat("#2a0a0a", 1)} position={[0, 0.085, 0.061]} />
    <Label text={text} p={[0, 0.085, 0.064]} w={0.29} h={0.1} fg="#ff3a22" bg="none" font={0.8} />
    {glow ? <pointLight position={[0, 0.1, 0.25]} color="#ff4a2a" intensity={0.6} distance={1.4} decay={2} /> : null}
  </Place>
);

/** an angled desk lamp, 0.5 m, shade pointing -x. `light` adds its point light */
export const DeskLamp: React.FC<PropBase & { on?: number; c?: string; light?: boolean }> = ({ on = 1, c = "#2a4a3a", light = true, ...b }) => (
  <Place {...b}>
    <M g={cylG(0.1, 0.12, 0.03, 18)} c={c} tex="paint" bump={0.7} p={[0, 0.015, 0]} />
    <M g={cylG(0.012, 0.012, 0.42, 8)} c="#c9a24a" tex="metal" p={[0.02, 0.22, 0]} r={[0, 0, 0.2]} />
    <M g={sphG(0.022, 10)} c="#c9a24a" p={[-0.02, 0.43, 0]} />
    <M g={cylG(0.06, 0.13, 0.14, 18, true)} c={c} tex="paint" bump={0.7} p={[-0.08, 0.44, 0]} r={[0, 0, 0.9]} side={THREE.DoubleSide} />
    <mesh geometry={sphG(0.04, 12)} material={coreMat("#fff0c8", 0.6 + 0.5 * on)} position={[-0.11, 0.41, 0]} />
    {light && on > 0 ? <pointLight position={[-0.16, 0.36, 0]} color="#ffc070" intensity={3.2 * on} distance={4} decay={2} /> : null}
  </Place>
);

/** a desk globe, 0.62 m: painted land patches lying on the sphere; `spin` turns it */
export const Globe: React.FC<PropBase & { spin?: number }> = ({ spin = 0, ...b }) => {
  const r = 0.22;
  return (
    <Place {...b}>
      <M g={cylG(0.09, 0.12, 0.04, 20)} c="#5a3a2a" tex="wood" p={[0, 0.02, 0]} />
      <M g={cylG(0.012, 0.012, 0.2, 8)} c="#c9a24a" tex="metal" p={[0, 0.12, 0]} />
      <group position={[0, 0.17 + r, 0]} rotation={[0, 0, 0.41]}>
        {/* the meridian half-ring, pole to pole, on the side facing a 3/4 front camera */}
        <group rotation={[0, 3.8, 0]}>
          <M g={torG(r + 0.02, 0.008, Math.PI)} c="#c9a24a" tex="metal" r={[0, 0, -Math.PI / 2]} />
        </group>
        <group rotation={[0, spin, 0]}>
          <M g={sphG(r, 40)} c="#3a78c8" tex="paper" />
          {[[0.4, 0.3, 0.9], [0.55, 0.15, 0.8], [0.9, -0.1, 0.4], [-0.6, 0.5, 0.6], [-0.5, 0.35, 0.75], [-0.2, -0.6, 0.8], [0.1, 0.2, -1], [-0.8, -0.2, -0.5], [0.3, -0.4, -0.85], [0.7, 0.6, -0.3]].map(([x, y, z], i) => {
            const v = new THREE.Vector3(x, y, z).normalize();
            const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v));
            return <M key={i} g={sphG(1, 12)} c={i % 3 ? "#7aa84a" : "#d2b070"} p={[v.x * r * 0.97, v.y * r * 0.97, v.z * r * 0.97]} r={[e.x, e.y, e.z]} s={[r * (0.2 + 0.06 * (i % 3)), r * (0.14 + 0.05 * (i % 2)), r * 0.06]} cast={false} />;
          })}
        </group>
      </group>
    </Place>
  );
};

/** a mug, 0.1 m, handle on +x. `fill` 0..1 shows a drink of colour `drink` */
export const Mug: React.FC<PropBase & { c?: string; fill?: number; drink?: string }> = ({ c = "#3a78b8", fill = 0.8, drink = "#5a3424", ...b }) => (
  <Place {...b}>
    <M g={lathe("mug", [[0, 0], [0.038, 0], [0.042, 0.006], [0.042, 0.095], [0.039, 0.098], [0.036, 0.095], [0.036, 0.01], [0, 0.01]])} c={c} tex="clay" bump={0.6} side={THREE.DoubleSide} />
    <M g={torG(0.026, 0.007, Math.PI)} c={c} tex="clay" bump={0.6} p={[0.042, 0.05, 0]} r={[0, 0, -Math.PI / 2]} />
    {fill > 0 ? <M g={cylG(0.035, 0.035, 0.003, 20)} c={drink} p={[0, 0.012 + 0.078 * fill, 0]} cast={false} /> : null}
  </Place>
);

/** a potted house plant, ~0.75 m: a terracotta pot and seeded leaves fanning out */
export const PottedPlant: React.FC<PropBase & { pot?: string; leaf?: string }> = ({ pot = "#c8683e", leaf = "#4e9a4a", ...b }) => {
  const seed = b.seed ?? 1;
  return (
    <Place {...b}>
      <M g={lathe("pot", [[0, 0], [0.12, 0], [0.16, 0.26], [0.175, 0.27], [0.175, 0.31], [0.155, 0.31], [0.15, 0.27], [0, 0.27]])} c={pot} tex="clay" bump={1} side={THREE.DoubleSide} />
      <M g={cylG(0.15, 0.15, 0.01, 20)} c="#4a3426" p={[0, 0.28, 0]} cast={false} />
      {Array.from({ length: 9 }, (_, i) => {
        const a = i * 2.39 + seed;
        const tilt = 0.25 + 0.5 * hash(seed, i);
        const L = 0.3 + 0.18 * hash(seed, i + 4);
        return (
          <group key={i} position={[0, 0.28, 0]} rotation={[0, a, 0]}>
            <group rotation={[tilt, 0, 0]}>
              <M g={cylG(0.006, 0.008, L * 0.6, 5)} c="#3e7a3a" p={[0, L * 0.3, 0]} />
              <M g={sphG(1, 10)} c={i % 2 ? leaf : "#5eaa52"} tex="foliage" bump={0.8} p={[0, L * 0.78, 0]} s={[0.07, L * 0.32, 0.018]} />
            </group>
          </group>
        );
      })}
    </Place>
  );
};

/** a flat rug, 2 × 1.4 m, a border stripe; 2 mm thick so it never z-fights the floor */
export const Rug: React.FC<PropBase & { c?: string; border?: string; w?: number; d?: number }> = ({ c = "#b84a4a", border = "#f0d8a8", w = 2, d = 1.4, ...b }) => (
  <Place {...b}>
    <M g={rbox(w, 0.012, d, 0.004)} c={border} tex="weave" bump={1.2} p={[0, 0.006, 0]} cast={false} />
    <M g={boxG(w - 0.16, 0.004, d - 0.16)} c={c} tex="weave" bump={1.2} p={[0, 0.0135, 0]} cast={false} />
  </Place>
);
