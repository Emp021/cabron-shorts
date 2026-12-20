// Street props: lamps, hydrant, bench, bin, bollard, traffic light, mailbox, planter, a parked car. Real scale.
// No brands, no real signage. Lamps take `on` 0..1 (core brightness + an optional point light).
import React from "react";
import * as THREE from "three";
import { coreMat, cylG, Label, M, sphG, torG } from "../core/kit";
import { Place, rbox } from "./shared";
import type { PropBase } from "./shared";

const IRON = "#2c3440";

/** a street lamp, 4.3 m, the head over +z. `light` adds a point light (off by default: lights cost every frame) */
export const StreetLamp: React.FC<PropBase & { on?: number; light?: boolean }> = ({ on = 0, light = false, ...b }) => (
  <Place {...b}>
    <M g={cylG(0.13, 0.16, 0.5, 12)} c={IRON} tex="paint" bump={0.8} p={[0, 0.25, 0]} />
    <M g={cylG(0.055, 0.075, 4.0, 12)} c={IRON} tex="paint" bump={0.8} p={[0, 2.2, 0]} />
    <M g={torG(0.35, 0.03, Math.PI / 2)} c={IRON} tex="paint" bump={0.8} p={[0, 4.2, 0.35]} r={[0, Math.PI / 2, 0]} />
    <M g={cylG(0.07, 0.22, 0.16, 14)} c={IRON} tex="paint" bump={0.8} p={[0, 4.48, 0.7]} />
    <mesh geometry={sphG(0.1, 12)} material={coreMat("#ffe0a0", 0.45 + 0.6 * on)} position={[0, 4.38, 0.7]} />
    {light && on > 0 ? <pointLight position={[0, 4.1, 0.7]} color="#ffb860" intensity={8 * on} distance={9} decay={2} /> : null}
  </Place>
);

/** a fire hydrant, 0.7 m */
export const Hydrant: React.FC<PropBase & { c?: string }> = ({ c = "#c42a1e", ...b }) => (
  <Place {...b}>
    <M g={cylG(0.15, 0.16, 0.06, 16)} c={c} tex="paint" bump={0.8} p={[0, 0.03, 0]} />
    <M g={cylG(0.11, 0.12, 0.5, 16)} c={c} tex="paint" bump={0.8} p={[0, 0.3, 0]} />
    <M g={cylG(0.135, 0.135, 0.05, 16)} c={c} tex="paint" bump={0.8} p={[0, 0.56, 0]} />
    <M g={sphG(0.11, 16)} c={c} tex="paint" bump={0.8} p={[0, 0.58, 0]} s={[1, 0.8, 1]} />
    <M g={cylG(0.025, 0.025, 0.05, 6)} c="#a82a1e" p={[0, 0.69, 0]} />
    {[1, -1].map((x) => (
      <M key={x} g={cylG(0.045, 0.05, 0.08, 10)} c="#c83222" tex="paint" bump={0.8} p={[x * 0.14, 0.4, 0]} r={[0, 0, Math.PI / 2]} />
    ))}
    <M g={cylG(0.06, 0.065, 0.07, 10)} c="#c83222" tex="paint" bump={0.8} p={[0, 0.38, 0.13]} r={[Math.PI / 2, 0, 0]} />
  </Place>
);

/** a park bench, 1.6 m wide, seat 0.45 m, facing +z */
export const Bench: React.FC<PropBase & { wood?: string }> = ({ wood = "#b8743e", ...b }) => (
  <Place {...b}>
    {[0, 1, 2].map((i) => (
      <M key={i} g={rbox(1.6, 0.04, 0.11, 0.012)} c={wood} tex="wood" bump={1.2} p={[0, 0.45, 0.14 - i * 0.13]} />
    ))}
    {[0, 1].map((i) => (
      <M key={i} g={rbox(1.6, 0.11, 0.035, 0.012)} c={wood} tex="wood" bump={1.2} p={[0, 0.62 + i * 0.15, -0.2 - i * 0.025]} r={[-0.18, 0, 0]} />
    ))}
    {[-0.68, 0.68].map((x) => (
      <group key={x} position={[x, 0, 0]}>
        <M g={rbox(0.05, 0.45, 0.05, 0.01)} c={IRON} tex="paint" bump={0.8} p={[0, 0.225, 0.15]} />
        <M g={rbox(0.05, 0.85, 0.05, 0.01)} c={IRON} tex="paint" bump={0.8} p={[0, 0.42, -0.2]} r={[-0.18, 0, 0]} />
        <M g={rbox(0.05, 0.04, 0.42, 0.01)} c={IRON} tex="paint" bump={0.8} p={[0, 0.42, -0.02]} />
        <M g={rbox(0.05, 0.04, 0.36, 0.01)} c={IRON} tex="paint" bump={0.8} p={[0, 0.66, 0]} />
      </group>
    ))}
  </Place>
);

/** a litter bin, 0.85 m */
export const Bin: React.FC<PropBase & { c?: string }> = ({ c = "#3e7a5a", ...b }) => (
  <Place {...b}>
    <M g={cylG(0.24, 0.2, 0.8, 18)} c={c} tex="paint" bump={0.8} p={[0, 0.4, 0]} />
    <M g={torG(0.24, 0.025)} c="#2e5a44" tex="paint" bump={0.8} p={[0, 0.8, 0]} r={[Math.PI / 2, 0, 0]} />
    <M g={cylG(0.2, 0.2, 0.01, 18)} c="#1e2a24" p={[0, 0.79, 0]} cast={false} />
    {[0.25, 0.55].map((y) => (
      <M key={y} g={torG(0.225 - y * 0.05, 0.012)} c="#2e5a44" tex="paint" bump={0.8} p={[0, y, 0]} r={[Math.PI / 2, 0, 0]} cast={false} />
    ))}
  </Place>
);

/** a bollard, 0.85 m */
export const Bollard: React.FC<PropBase & { c?: string }> = ({ c = IRON, ...b }) => (
  <Place {...b}>
    <M g={cylG(0.07, 0.085, 0.8, 14)} c={c} tex="paint" bump={0.8} p={[0, 0.4, 0]} />
    <M g={sphG(0.07, 14)} c={c} tex="paint" bump={0.8} p={[0, 0.8, 0]} s={[1, 0.6, 1]} />
    <M g={cylG(0.073, 0.073, 0.06, 14)} c="#e8dcc0" p={[0, 0.68, 0]} />
  </Place>
);

/** a traffic light, 3.9 m, lamps facing +z. `go` 0 = red, 1 = amber, 2 = green */
export const TrafficLight: React.FC<PropBase & { go?: 0 | 1 | 2 }> = ({ go = 2, ...b }) => (
  <Place {...b}>
    <M g={cylG(0.07, 0.085, 3.5, 12)} c={IRON} tex="paint" bump={0.8} p={[0, 1.75, 0]} />
    <M g={rbox(0.32, 0.86, 0.24, 0.05)} c={IRON} tex="paint" bump={0.8} p={[0, 3.45, 0]} />
    {["#e8282a", "#e8b020", "#30c860"].map((col, i) => (
      <group key={col} position={[0, 3.71 - i * 0.26, 0.12]}>
        <M g={cylG(0.1, 0.1, 0.12, 14, true, 0, Math.PI)} c={IRON} tex="paint" bump={0.8} p={[0, 0.03, 0.05]} r={[Math.PI / 2, 0, Math.PI / 2]} side={THREE.DoubleSide} />
        <mesh geometry={sphG(0.075, 14)} material={coreMat(col, i === go ? 1.0 : 0.22)} scale={[1, 1, 0.5]} />
      </group>
    ))}
  </Place>
);

/** a post mailbox, 1.3 m, the door facing +z. `text`: a house number painted on both sides */
export const Mailbox: React.FC<PropBase & { c?: string; text?: string }> = ({ c = "#3a6ab0", text = "", ...b }) => (
  <Place {...b}>
    <M g={rbox(0.09, 1.0, 0.09, 0.015)} c="#6a4a34" tex="wood" bump={1.2} p={[0, 0.5, 0]} />
    <M g={rbox(0.3, 0.26, 0.48, 0.1)} c={c} tex="paint" bump={0.8} p={[0, 1.12, 0]} />
    <M g={rbox(0.07, 0.025, 0.03, 0.008)} c="#c8ccd4" tex="metal" p={[0, 1.2, 0.24]} />
    <M g={rbox(0.02, 0.2, 0.04, 0.005)} c="#d8302a" p={[0.16, 1.26, -0.1]} r={[0, 0, -0.1]} />
    {text
      ? [1, -1].map((sx) => <Label key={sx} text={text} p={[sx * 0.152, 1.1, 0]} r={[0, (sx * Math.PI) / 2, 0]} w={0.3} h={0.16} fg="#ffffff" bg="none" font={0.95} />)
      : null}
  </Place>
);

/** a brick planter box with shrubs, 0.9 × 0.4 m */
export const Planter: React.FC<PropBase> = (b) => (
  <Place {...b}>
    <M g={rbox(0.9, 0.45, 0.4, 0.02)} c="#a85a3a" tex="brick" bump={1.3} p={[0, 0.225, 0]} />
    <M g={rbox(0.94, 0.04, 0.44, 0.015)} c="#c8b8a0" tex="concrete" bump={1.2} p={[0, 0.46, 0]} />
    <M g={rbox(0.82, 0.02, 0.32, 0.005)} c="#4a3426" p={[0, 0.47, 0]} cast={false} />
    {[-0.28, 0, 0.28].map((x, i) => (
      <M key={x} g={sphG(0.2 + (i % 2) * 0.05, 14)} c={i % 2 ? "#4a8a4a" : "#5aa04a"} tex="foliage" bump={1.3} p={[x, 0.6, 0]} />
    ))}
  </Place>
);

/** a parked compact car, 3.8 m long along x: a simple rounded two-box body (set dressing, not a hero car) */
export const ParkedCar: React.FC<PropBase & { c?: string }> = ({ c = "#c84a3a", ...b }) => (
  <Place {...b}>
    <M g={rbox(3.8, 0.62, 1.7, 0.16)} c={c} tex="metal" bump={0.3} p={[0, 0.62, 0]} />
    <M g={rbox(2.1, 0.56, 1.52, 0.2)} c={c} tex="metal" bump={0.3} p={[-0.25, 1.15, 0]} />
    <M g={rbox(1.95, 0.4, 1.54, 0.12)} c="#6a8aa8" p={[-0.25, 1.17, 0]} />
    <M g={rbox(0.05, 0.38, 1.4, 0.02)} c={c} tex="metal" bump={0.3} p={[-0.2, 1.17, 0]} />
    {[1, -1].map((s) => (
      <group key={s}>
        <mesh geometry={sphG(0.08, 10)} material={coreMat(s > 0 ? "#fff2c8" : "#e8302a", 0.5)} position={[s * 1.88, 0.72, 0.55]} scale={[0.4, 1, 1.4]} />
        <mesh geometry={sphG(0.08, 10)} material={coreMat(s > 0 ? "#fff2c8" : "#e8302a", 0.5)} position={[s * 1.88, 0.72, -0.55]} scale={[0.4, 1, 1.4]} />
      </group>
    ))}
    {[1.2, -1.2].map((x) =>
      [1, -1].map((s) => (
        <group key={`${x}${s}`} position={[x, 0.31, s * 0.76]} rotation={[Math.PI / 2, 0, 0]}>
          <M g={cylG(0.31, 0.31, 0.22, 20)} c="#24242a" />
          <M g={cylG(0.17, 0.17, 0.225, 14)} c="#a8aeb8" tex="metal" />
        </group>
      )),
    )}
  </Place>
);
