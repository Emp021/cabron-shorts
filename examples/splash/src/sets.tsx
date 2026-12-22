// Sets and props for the "splash revenge" Short. Real scale (metres), +y up. Everything is a pure function of its
// props and t (no randomness, no clocks), so every render tab draws the same frame.
// World: a suburban street along x. The road spans z -3.5..3.5 (y 0); the near curb is z 3.5, the near sidewalk
// z 3.5..5.3 (top y 0.14), lawns behind it, the near houses' fronts face -z. The far side mirrors it.
// The bus stop is at x 0 (near side); his house (number 42) is at x HX on the near side.
import React from "react";
import * as THREE from "three";
import { boxG, canvasTex, coneG, coreMat, cylG, Label, M, sphG, torG } from "../inkbeat/core/kit";
import { Bench, Bin, Bush, Crack, Drain, Flowers, GrassTuft, HouseWindow, Hydrant, Leaves, Manhole, Pebbles, Mailbox, ParkedCar, StreetLamp, Tree, doorBox, rbox, extrude } from "../inkbeat/props";
import type { V3 } from "../inkbeat/types";

export const ST = { roadZ: 3.5, curbH: 0.14, walkZ1: 5.3, houseZ: 10.2, x0: -60, x1: 90 };
/** his house (42): the front-door x; the bus stop is at x 0 */
export const HX = 34;
export const STOP: V3 = [0, ST.curbH, 4.35];
/** the two puddles (centre, radii x/z): at the bus stop and at his curb */
export const PUD1 = { c: [0.4, 0, 2.55] as V3, rx: 1.35, rz: 0.75 };
export const PUD2 = { c: [HX + 0.2, 0, 2.6] as V3, rx: 1.45, rz: 0.8 };
export const LANE_Z = 1.75;

const qn = (v: number, q = 60) => Math.round(v * q) / q;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hsh = (i: number, k = 0) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ------------------------------------------------------------------ geometry helpers (bounded caches)
const gc = new Map<string, THREE.BufferGeometry>();
const G = (k: string, make: () => THREE.BufferGeometry) => {
  let x = gc.get(k);
  if (!x) {
    if (gc.size > 200) gc.clear();
    x = make();
    gc.set(k, x);
  }
  return x;
};
/** a flat ellipse disc lying in the XZ plane (top at y 0) */
const discG = (rx: number, rz: number, n = 40) =>
  G(`disc${rx}|${rz}`, () => {
    const s = new THREE.Shape();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wob = 1 + 0.07 * Math.sin(a * 3 + 1.3) + 0.05 * Math.sin(a * 5 + 0.4);
      const x = Math.cos(a) * rx * wob;
      const y = Math.sin(a) * rz * wob;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    const g = new THREE.ShapeGeometry(s, 4);
    g.rotateX(-Math.PI / 2);
    return g;
  });
/** a gable prism: width w along x, depth d along z, rising h above y 0 */
const gableG = (w: number, d: number, h: number) =>
  G(`gab${w}|${d}|${h}`, () => {
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const e = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    e.translate(0, 0, -w / 2);
    e.rotateY(Math.PI / 2);
    return e;
  });

// ------------------------------------------------------------------ the street
const HOUSES: { x: number; side: 1 | -1; wall: string; trim: string; door: string; roof: string; w: number }[] = [
  { x: -26, side: 1, wall: "#e8c890", trim: "#f6efe2", door: "#3a6aa8", roof: "#7a4a44", w: 9 },
  { x: -13, side: 1, wall: "#a8c8d8", trim: "#f6efe2", door: "#c8503a", roof: "#4a4a62", w: 8.5 },
  { x: 13, side: 1, wall: "#c8a8c8", trim: "#f6efe2", door: "#2e7a5a", roof: "#5a3e4e", w: 8.5 },
  { x: 22, side: 1, wall: "#d8e0b0", trim: "#f6efe2", door: "#8a3a3a", roof: "#4e5a3e", w: 8 },
  { x: HX, side: 1, wall: "#9ac0e0", trim: "#ffffff", door: "#d8342a", roof: "#3e4a6a", w: 10 },
  { x: 46, side: 1, wall: "#f0c8a0", trim: "#f6efe2", door: "#3a5a8a", roof: "#6a4a3a", w: 9 },
  { x: 58, side: 1, wall: "#b8d8b8", trim: "#f6efe2", door: "#a8642a", roof: "#4a4a5a", w: 8.5 },
  { x: -30, side: -1, wall: "#f0dca8", trim: "#f6efe2", door: "#3a6a8a", roof: "#6a3e3a", w: 9 },
  { x: -17, side: -1, wall: "#c8b8e0", trim: "#f6efe2", door: "#b8402a", roof: "#46465e", w: 8.5 },
  { x: -4, side: -1, wall: "#e8b0a0", trim: "#f6efe2", door: "#2e6a5a", roof: "#5a3a42", w: 9 },
  { x: 9, side: -1, wall: "#a8d0c8", trim: "#f6efe2", door: "#c86a2a", roof: "#3e4e5a", w: 8.5 },
  { x: 22, side: -1, wall: "#f0e0c0", trim: "#f6efe2", door: "#5a3a8a", roof: "#6a4a3a", w: 9 },
  { x: 35, side: -1, wall: "#d8c0a0", trim: "#f6efe2", door: "#2a5a8a", roof: "#4a3a3a", w: 9 },
  { x: 48, side: -1, wall: "#b0c8e8", trim: "#f6efe2", door: "#a83a4a", roof: "#4e4e62", w: 8.5 },
  { x: 61, side: -1, wall: "#e8d0b8", trim: "#f6efe2", door: "#3a7a4a", roof: "#5e4038", w: 9 },
];

/** a two-storey suburban house; its front faces -z at local z 0 (side 1) — the group turns it for the far side.
 * `door` 0..1 opens the front door (hinged on its -x edge), `lit` lights the windows */
export const House: React.FC<{ x: number; side: 1 | -1; wall: string; trim: string; door: string; roof: string; w: number; open?: number; lit?: number; mail?: string }> = ({ x, side, wall, trim, door, roof, w, open = 0, lit = 0, mail }) => {
  const d = 8;
  const z = side * ST.houseZ;
  const H = 5.6;
  return (
    <group position={[x, ST.curbH, z]} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
      {/* walls: the front face at local z 0, the body behind it (+z) */}
      <M g={doorBox(w, H, d, 1.08, 2.46)} c={wall} tex="siding" p={[0, H / 2, d / 2]} />
      <M g={boxG(w + 0.1, 0.195, d + 0.1)} c="#8a8a90" tex="concrete" p={[0, 0.0975, d / 2]} />
      {/* the hall behind the door: a real opening, so he walks out of the house and not through its wall */}
      <M g={boxG(1.06, 2.28, 0.04)} c="#2a2228" p={[0, 1.32, 1.46]} />
      <M g={boxG(1.06, 0.03, 1.5)} c="#2a2228" p={[0, 2.44, 0.76]} />
      {[-1, 1].map((k) => (
        <M key={k} g={boxG(0.03, 2.24, 1.5)} c="#2a2228" p={[k * 0.525, 1.31, 0.76]} />
      ))}
      {/* the roof: a gable along x with shingles, overhanging the walls */}
      <group position={[0, H, d / 2]}>
        <M g={gableG(w + 0.6, d + 0.8, 2.6)} c={roof} tex="shingles" />
      </group>
      <M g={boxG(w + 0.3, 0.16, 0.2)} c={trim} p={[0, H - 0.08, -0.08]} />
      {/* the porch: a step, a small roof on two posts over the door */}
      <M g={boxG(2.6, 0.2, 1.4)} c="#b8b0a8" tex="concrete" p={[0, 0.1, -0.7]} />
      <M g={boxG(2.9, 0.14, 1.7)} c={roof} p={[0, 2.75, -0.82]} />
      {[-1.3, 1.3].map((k) => (
        <M key={k} g={cylG(0.07, 0.07, 2.55, 12)} c={trim} p={[k, 1.475, -1.5]} />
      ))}
      {/* the front door (red on his house), its frame and knob; it swings outward/inward around its -x edge */}
      {[-1, 1].map((k) => (
        <M key={k} g={boxG(0.11, 2.34, 0.06)} c={trim} p={[k * 0.565, 1.37, -0.03]} />
      ))}
      <M g={boxG(1.02, 0.14, 0.06)} c={trim} p={[0, 2.47, -0.03]} />
      <group position={[-0.51, 0.22, -0.08]} rotation={[0, open * 1.95, 0]}>
        <M g={boxG(1.02, 2.18, 0.06)} c={door} p={[0.51, 1.09, 0]} />
        <M g={boxG(0.6, 0.7, 0.02)} c={door} p={[0.51, 1.5, -0.04]} />
        <M g={sphG(0.04, 10)} c="#e0b840" tex="metal" p={[0.88, 1.02, -0.06]} />
      </group>
      {/* windows: two down, three up */}
      <HouseWindow p={[-w * 0.3, 1.6, 0]} yaw={Math.PI} seed={x + 100} trim={trim} lit={lit} shutters={door} box />
      <HouseWindow p={[w * 0.3, 1.6, 0]} yaw={Math.PI} seed={x + 101} trim={trim} lit={lit} shutters={door} box />
      {[-w * 0.33, 0, w * 0.33].map((k) => (
        <HouseWindow key={k} p={[k, 4.15, 0]} yaw={Math.PI} seed={x + 102 + Math.round(k)} w={1.0} h={1.05} trim={trim} lit={lit * (k === 0 ? 0.6 : 1)} shutters={door} />
      ))}
      {/* the front path to the sidewalk and a strip of flowers under the windows */}
      <M g={boxG(1.3, 0.02, ST.houseZ - ST.walkZ1)} c="#c8c0b4" tex="concrete" p={[0, 0.01, -(ST.houseZ - ST.walkZ1) / 2]} cast={false} />
      <Flowers p={[-w * 0.3, 0, -0.45]} seed={x + 1} />
      <Flowers p={[w * 0.3, 0, -0.45]} seed={x + 2} />
      {mail ? <Mailbox p={[-1.15, 0, -(ST.houseZ - ST.walkZ1) + 0.45]} yaw={Math.PI} text={mail} seed={4} /> : null}
    </group>
  );
};

/** the road, curbs, sidewalks, lawns, houses and street dressing. `wet` darkens and glosses the asphalt (rain) */
export const Street: React.FC<{ wet?: number; lit?: number; door?: number; hide?: number[] }> = ({ wet = 0, lit = 0, door = 0, hide = [] }) => {
  const len = ST.x1 - ST.x0;
  const cx = (ST.x0 + ST.x1) / 2;
  const road = wet > 0 ? "#3e3c48" : "#56545e";
  const walk = wet > 0 ? "#a09a94" : "#c8c0b4";
  const grass = wet > 0 ? "#4a7a4a" : "#6aa64e";
  return (
    <group>
      <M g={boxG(len, 0.1, 7)} c={road} tex="asphalt" p={[cx, -0.05, 0]} cast={false} />
      {Array.from({ length: Math.floor(len / 4) }, (_, i) => (
        <M key={i} g={boxG(2, 0.01, 0.14)} c="#f0e2b0" p={[ST.x0 + 1 + i * 4, 0.006, 0]} cast={false} />
      ))}
      {[1, -1].map((s) => (
        <group key={s}>
          {/* curb + sidewalk + lawn */}
          <M g={boxG(len, ST.curbH + 0.01, 0.18)} c="#d8d0c4" p={[cx, (ST.curbH + 0.01) / 2, s * (ST.roadZ + 0.09)]} cast={false} />
          <M g={boxG(len, ST.curbH, ST.walkZ1 - ST.roadZ - 0.18)} c={walk} tex="concrete" p={[cx, ST.curbH / 2, s * ((ST.walkZ1 + ST.roadZ + 0.18) / 2)]} cast={false} />
          {Array.from({ length: Math.floor(len / 1.6) }, (_, i) => (
            <M key={i} g={boxG(0.025, 0.004, ST.walkZ1 - ST.roadZ - 0.2)} c="#9a9288" p={[ST.x0 + i * 1.6, ST.curbH + 0.002, s * ((ST.walkZ1 + ST.roadZ + 0.18) / 2)]} cast={false} recv={false} />
          ))}
          <M g={boxG(len, ST.curbH - 0.02, 16)} c={grass} tex="grass" p={[cx, (ST.curbH - 0.02) / 2, s * (ST.walkZ1 + 8)]} cast={false} />
        </group>
      ))}
      {HOUSES.map((h, i) =>
        hide.includes(i) ? null : <House key={i} {...h} lit={lit} open={h.x === HX && h.side === 1 ? door : 0} mail={h.side === 1 ? (h.x === HX ? "42" : String(30 + i * 2)) : undefined} />,
      )}
      {/* trees and lamps in the lawn strip near each sidewalk, every ~9 m (skipping the doors and the bus stop) */}
      {Array.from({ length: Math.floor(len / 9) }, (_, i) => {
        const x = ST.x0 + 4.5 + i * 9;
        const k = i % 3;
        const z = ST.walkZ1 + 0.9;
        if (Math.abs(x - HX) < 3.5 || Math.abs(x) < 3) return null;
        return (
          <group key={i}>
            {k === 0 ? <Tree p={[x, ST.curbH - 0.02, z]} seed={i} s={1.05} /> : null}
            {k === 1 ? <StreetLamp p={[x, ST.curbH, ST.roadZ + 0.45]} yaw={Math.PI} on={lit} /> : null}
            {k === 2 ? <Tree p={[x + 1, ST.curbH - 0.02, -z]} seed={i + 40} /> : null}
            {k === 0 ? <StreetLamp p={[x + 3, ST.curbH, -ST.roadZ - 0.45]} on={lit} /> : null}
            {[0.3, 1.1, 2.3].map((dx, j) => (
              <GrassTuft key={j} p={[x + dx * 2, ST.curbH - 0.02, z + 0.6 + j * 0.4]} seed={i * 3 + j} />
            ))}
          </group>
        );
      })}
      {/* the floor is a place: cracks, leaves, grit in the gutter, a manhole, drains, tufts along the lawn's edge */}
      {Array.from({ length: Math.floor(len / 5) }, (_, i) => {
        const x = ST.x0 + 2 + i * 5 + 2 * hsh(i, 21);
        const s = i % 2 ? 1 : -1;
        return (
          <group key={`d${i}`}>
            <Crack p={[x, ST.curbH + 0.002, 4.4 + 0.3 * hsh(i, 22)]} yaw={hsh(i, 23) * 3} seed={(i % 6) + 1} len={0.9} />
            <Leaves p={[x + 1.4, ST.curbH + 0.002, s * 4.7]} seed={i + 3} n={9} w={2.6} d={1} />
            <Leaves p={[x, 0.002, s * 3.25]} seed={i + 50} n={7} w={2.8} d={0.35} />
            <Pebbles p={[x + 2, 0, -s * 3.3]} seed={i + 9} n={9} w={2.4} d={0.3} />
            {[0, 1, 2, 3].map((j) => (
              <GrassTuft key={j} p={[x + j * 1.2 + 0.7 * hsh(i, j + 30), ST.curbH - 0.02, ST.walkZ1 + 0.07 + 0.1 * hsh(i, j + 40)]} seed={i * 4 + j} s={0.6 + 0.4 * hsh(i, j + 50)} />
            ))}
            {i % 4 === 1 ? <Drain p={[x + 1, 0, s * 3.28]} /> : null}
          </group>
        );
      })}
      <Manhole p={[4.6, 0, -0.9]} />
      <Manhole p={[HX - 5, 0, 1.1]} />
      <Hydrant p={[-6.5, ST.curbH, ST.roadZ + 0.55]} />
      <ParkedCar p={[-12, 0, -2.4]} c="#3a78b8" />
      <ParkedCar p={[18, 0, -2.4]} c="#e8e0d0" />
      <ParkedCar p={[48, 0, -2.4]} c="#5a9a6a" yaw={Math.PI} />
    </group>
  );
};

/** the bus stop: a post with the BUS STOP sign (board 1 cm off the post, label 4 mm off the board), a bench and a bin */
export const BusStop: React.FC = () => (
  <group>
    <group position={[STOP[0] - 1.05, ST.curbH, ST.roadZ + 0.35]}>
      <M g={cylG(0.045, 0.045, 2.9, 12)} c="#7a8090" tex="metal" p={[0, 1.45, 0]} />
      <group position={[0.06, 2.5, 0]} rotation={[0, Math.PI / 2, 0]}>
        <M g={rbox(0.78, 0.56, 0.04, 0.02)} c="#2a6ac8" />
        <Label text="BUS" p={[0, 0.12, -0.024]} r={[0, Math.PI, 0]} w={0.7} h={0.24} fg="#ffffff" bg="none" font={0.9} />
        <Label text="STOP" p={[0, -0.13, -0.024]} r={[0, Math.PI, 0]} w={0.7} h={0.24} fg="#ffffff" bg="none" font={0.9} />
        <Label text="BUS" p={[0, 0.12, 0.024]} w={0.7} h={0.24} fg="#ffffff" bg="none" font={0.9} />
        <Label text="STOP" p={[0, -0.13, 0.024]} w={0.7} h={0.24} fg="#ffffff" bg="none" font={0.9} />
      </group>
    </group>
    <Bench p={[STOP[0] + 1.2, ST.curbH, ST.walkZ1 - 0.45]} yaw={Math.PI} />
    <Bin p={[STOP[0] + 2.6, ST.curbH, ST.walkZ1 - 0.35]} />
  </group>
);

/** a puddle: a muddy disc 6 mm above the road with a sky-glint rim; `drain` 0..1 empties it (after the splash) */
export const Puddle: React.FC<{ c: V3; rx: number; rz: number; drain?: number; sky?: string }> = ({ c, rx, rz, drain = 0, sky = "#9ac4f0" }) => {
  const k = 1 - 0.55 * clamp(drain);
  return (
    <group position={[c[0], 0.006, c[2]]}>
      <M g={discG(rx * k, rz * k)} c="#5a4a3a" cast={false} />
      <M g={discG(rx * k * 0.78, rz * k * 0.7)} c="#6a6a7a" p={[0.1, 0.002, -0.05]} cast={false} />
      <mesh geometry={discG(rx * k * 0.34, rz * k * 0.22)} material={coreMat(sky, 0.72)} position={[0.32 * rx, 0.004, -0.1]} />
    </group>
  );
};

/** the mud wave thrown by a tyre through a puddle: a fan of small brown droplets (stretched along their motion) arcing
 * toward +z and up, densest near the tyre. `u` = seconds since the tyre hit the water; `s` scales it. Pure function of u. */
export const MudWave: React.FC<{ at: V3; u: number; s?: number; dir?: number; seed?: number }> = ({ at, u, s = 1, dir = 1, seed = 1 }) => {
  if (u <= 0 || u > 1.5) return null;
  const n = 220;
  return (
    <group position={at}>
      {Array.from({ length: n }, (_, i) => {
        const a = hsh(i, seed);
        const b = hsh(i, seed + 3);
        const c = hsh(i, seed + 7);
        const born = 0.12 * hsh(i, seed + 13); // a fan: droplets leave the tyre over the first 0.12 s
        const w = u - born;
        if (w <= 0) return null;
        const vx = (b - 0.35) * 2.6 * s;
        const vz = (1.8 + 4.2 * a) * s * dir;
        const vy = (2.2 + 3.6 * c * c) * s;
        const x = vx * w;
        const z = vz * w;
        const vyNow = vy - 9.8 * w;
        const y = vy * w - 4.9 * w * w;
        if (y < -0.02) return null;
        const r = (0.014 + 0.026 * hsh(i, seed + 11)) * s * (1 - 0.8 * clamp((u - 0.45) / 0.6));
        const sp = Math.hypot(vx, vyNow, vz);
        const stretch = 1 + Math.min(1.5, sp * 0.16);
        const pitch = Math.atan2(Math.hypot(vx, vz), vyNow); // tilt the long axis along the motion
        const yaw = Math.atan2(vx, vz);
        return (
          <group key={i} position={[x, y, z]} rotation={[0, yaw, 0]}>
            <M g={sphG(1, 12)} c={i % 3 === 0 ? "#a88a62" : "#80623f"} s={[qn(r, 400), qn(r * stretch, 400), qn(r, 400)]} r={[qn(pitch, 20), 0, 0]} cast={false} />
          </group>
        );
      })}
    </group>
  );
};

/** brown drips falling off someone soaked: `top` = head height, around `p`. Pure function of t */
export const Drips: React.FC<{ p: V3; top: number; t: number; n?: number; seed?: number; w?: number }> = ({ p, top, t, n = 14, seed = 2, w = 0.32 }) => (
  <group>
    {Array.from({ length: n }, (_, i) => {
      const per = 0.55 + 0.4 * hsh(i, seed);
      const ph = ((t + hsh(i, seed + 1) * per) % per) / per; // 0..1, ~1-1.8 Hz per drop, staggered
      const y0 = 0.35 + (top - 0.35) * hsh(i, seed + 2);
      const y = y0 - ph * ph * (y0 - 0.15);
      const ang = hsh(i, seed + 3) * Math.PI * 2;
      return <M key={i} g={sphG(1, 8)} c="#6a4e34" p={[p[0] + Math.cos(ang) * w, p[1] + y, p[2] + Math.sin(ang) * w * 0.6]} s={[0.018, 0.029, 0.018]} cast={false} />;
    })}
  </group>
);

/** rain: thin pale streaks falling fast in a box around `c` (half-sizes hx, hz, height h). Pure function of t */
export const Rain: React.FC<{ c: V3; t: number; hx?: number; hz?: number; h?: number; n?: number }> = ({ c, t, hx = 6, hz = 6, h = 7, n = 420 }) => (
  <group>
    {Array.from({ length: n }, (_, i) => {
      const x = c[0] + (hsh(i, 1) - 0.5) * 2 * hx;
      const z = c[2] + (hsh(i, 2) - 0.5) * 2 * hz;
      const v = 8.5 + 2 * hsh(i, 3);
      const y = c[1] + h - ((hsh(i, 4) * h + v * t) % h);
      return <mesh key={i} geometry={boxG(0.008, 0.34, 0.008)} material={coreMat("#cfdcf0", 0.55, 0.7)} position={[x, y, z]} rotation={[0, 0, 0.12]} />;
    })}
  </group>
);

/** rain rings on a puddle: little expanding circles (pure function of t) */
export const Ripples: React.FC<{ c: V3; rx: number; rz: number; t: number; n?: number }> = ({ c, rx, rz, t, n = 10 }) => (
  <group position={[c[0], 0.014, c[2]]}>
    {Array.from({ length: n }, (_, i) => {
      const per = 0.7 + 0.3 * hsh(i, 9);
      const u = ((t + hsh(i, 8) * per) % per) / per;
      const x = (hsh(i, 5) - 0.5) * 1.4 * rx;
      const z = (hsh(i, 6) - 0.5) * 1.3 * rz;
      const r = qn(0.04 + 0.16 * u, 100);
      return <mesh key={i} geometry={torG(1, 0.035)} material={coreMat("#c8d4e8", 0.6, qn(0.8 * (1 - u), 10))} position={[x, 0, z]} rotation={[Math.PI / 2, 0, 0]} scale={[r, r, r]} />;
    })}
  </group>
);

// ------------------------------------------------------------------ the car (a hollow cabin so the camera can see in)
const GLASS = "#b8d8f0";
export const CAR = { L: 4.0, W: 1.76, belt: 1.0, roof: 1.66, seatTop: 0.52, driverX: -0.15, driverZ: -0.38, wheelR: 0.33 };
/** a toy-proportioned hatchback: front = +x, the driver on the -z (left) side. `paint` colours it; `spin` turns the
 * wheels; `winDown` drops the driver window; `wipe` 0..1 sweeps the wipers; `children` sit in the cabin frame */
export const Car: React.FC<{ p: V3; yaw?: number; paint: string; spin?: number; winDown?: boolean; wipe?: number; wet?: number; children?: React.ReactNode }> = ({ p, yaw = 0, paint, spin = 0, winDown = false, wipe = -1, wet = 0, children }) => {
  const { L, W, belt, roof } = CAR;
  const hw = W / 2;
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      {/* lower body: a rounded tub (floor to beltline), open on top */}
      <M g={rbox(L, belt - 0.26, W, 0.16)} c={paint} p={[0, 0.26 + (belt - 0.26) / 2, 0]} />
      {/* bonnet and boot tops (the cabin between them is open) */}
      <M g={rbox(1.05, 0.06, W - 0.04, 0.03)} c={paint} p={[L / 2 - 0.55, belt + 0.02, 0]} />
      <M g={rbox(0.5, 0.06, W - 0.04, 0.03)} c={paint} p={[-L / 2 + 0.28, belt + 0.02, 0]} />
      {/* the dark cabin floor/inside the tub, seen through the windows */}
      <M g={boxG(2.3, 0.04, W - 0.16)} c="#3a3440" p={[-0.25, belt + 0.035, 0]} />
      {/* roof + four pillars */}
      <M g={rbox(1.75, 0.07, W - 0.06, 0.035)} c={paint} p={[-0.45, roof, 0]} />
      {[1, -1].map((s) => (
        <group key={s}>
          <M g={boxG(0.08, roof - belt, 0.07)} c={paint} p={[0.55, (roof + belt) / 2, s * (hw - 0.06)]} r={[0, 0, -0.55]} />
          <M g={boxG(0.12, roof - belt, 0.07)} c={paint} p={[-1.32, (roof + belt) / 2, s * (hw - 0.06)]} r={[0, 0, 0.35]} />
          {/* side glass (front + rear); the driver's front window can be down */}
          {!(winDown && s === -1) ? <M g={boxG(0.95, roof - belt - 0.08, 0.01)} c={GLASS} op={0.32} p={[0.02, (roof + belt) / 2, s * (hw - 0.05)]} cast={false} /> : null}
          <M g={boxG(0.7, roof - belt - 0.08, 0.01)} c={GLASS} op={0.32} p={[-0.92, (roof + belt) / 2, s * (hw - 0.05)]} cast={false} />
          {/* wheels with hubs */}
          {[1.25, -1.25].map((x) => (
            <group key={x} position={[x, CAR.wheelR, s * (hw - 0.12)]} rotation={[Math.PI / 2, spin, 0]}>
              <M g={cylG(CAR.wheelR, CAR.wheelR, 0.24, 24)} c="#24242a" />
              <M g={cylG(0.19, 0.19, 0.25, 16)} c="#d0d4dc" tex="metal" />
              <M g={boxG(0.3, 0.26, 0.05)} c="#a8acb4" tex="metal" />
            </group>
          ))}
          {/* head and tail lights */}
          <mesh geometry={rbox(0.05, 0.13, 0.3, 0.03)} material={coreMat("#fff4d8", 0.95)} position={[L / 2 + 0.005, 0.74, s * 0.58]} />
          <mesh geometry={rbox(0.05, 0.14, 0.26, 0.03)} material={coreMat("#e8282a", 0.8)} position={[-L / 2 - 0.005, 0.76, s * 0.62]} />
          {/* side mirror */}
          <M g={rbox(0.1, 0.12, 0.16, 0.03)} c={paint} p={[0.62, belt + 0.06, s * (hw + 0.07)]} />
        </group>
      ))}
      {/* windshield (raked) and rear glass */}
      <group position={[0.55 + 0.02, (roof + belt) / 2, 0]} rotation={[0, 0, -0.55]}>
        <M g={boxG(0.012, (roof - belt) / Math.cos(0.55) - 0.05, W - 0.16)} c={GLASS} op={wet ? 0.2 : 0.16} cast={false} />
      </group>
      <group position={[-1.32, (roof + belt) / 2, 0]} rotation={[0, 0, 0.35]}>
        <M g={boxG(0.012, (roof - belt) / Math.cos(0.35) - 0.05, W - 0.2)} c={GLASS} op={0.32} cast={false} />
      </group>
      {/* wipers (pivot at the windshield's foot) */}
      {wipe >= 0
        ? [-0.35, 0.25].map((z, i) => (
            <group key={i} position={[0.82, belt + 0.08, z]} rotation={[0, 0, -0.55]}>
              <group rotation={[-(0.15 + 1.25 * wipe), 0, 0]}>
                <M g={boxG(0.014, 0.012, 0.6)} c="#1e1e24" p={[0, 0.0, 0.3]} />
              </group>
            </group>
          ))
        : null}
      {/* bumpers, grille, plate (blank) */}
      <M g={rbox(0.16, 0.16, W + 0.02, 0.06)} c="#d0d4dc" tex="metal" p={[L / 2, 0.4, 0]} />
      <M g={rbox(0.16, 0.16, W + 0.02, 0.06)} c="#d0d4dc" tex="metal" p={[-L / 2, 0.4, 0]} />
      <M g={boxG(0.02, 0.18, 0.7)} c="#2a2a30" p={[L / 2 + 0.002, 0.64, 0]} />
      <M g={boxG(0.02, 0.12, 0.4)} c="#f4ead6" p={[-L / 2 - 0.09, 0.56, 0]} />
      {/* cabin: two front seats, the dash and the steering wheel */}
      {[CAR.driverZ, -CAR.driverZ].map((z, i) => (
        <group key={i} position={[CAR.driverX - 0.25, 0, z]}>
          <M g={rbox(0.5, 0.16, 0.5, 0.05)} c="#4a4048" tex="fabric" p={[0, CAR.seatTop - 0.08, 0]} />
          <M g={rbox(0.14, 0.72, 0.5, 0.05)} c="#4a4048" tex="fabric" p={[-0.26, CAR.seatTop + 0.3, 0]} r={[0, 0, 0.18]} />
        </group>
      ))}
      <M g={rbox(0.36, 0.2, W - 0.2, 0.05)} c="#2e2a34" p={[0.62, belt - 0.06, 0]} />
      <group position={[0.38, 0.98, CAR.driverZ]} rotation={[0, 0, 1.0]}>
        <M g={torG(0.17, 0.022)} c="#1e1e24" r={[Math.PI / 2, 0, 0]} />
        <M g={cylG(0.025, 0.025, 0.3, 8)} c="#1e1e24" p={[0, -0.15, 0]} />
      </group>
      {children}
    </group>
  );
};

/** music notes floating out of a window at `p`, drifting toward `dir` (pure function of t) */
export const Notes: React.FC<{ p: V3; t: number; dir?: V3; n?: number; face?: number }> = ({ p, t, dir = [0, 0.5, -1], n = 7, face = Math.PI }) => (
  <group>
    {Array.from({ length: n }, (_, i) => {
      const per = 1.3;
      const u = ((t * 0.9 + i / n) % 1) * per;
      const x = p[0] + dir[0] * u + 0.12 * Math.sin(u * 4 + i);
      const y = p[1] + dir[1] * u + 0.06 * Math.sin(u * 5 + i * 2);
      const z = p[2] + dir[2] * u;
      const s = 0.5 + 0.5 * Math.min(1, u * 3);
      const k = qn(s, 20);
      return (
        <group key={i} position={[x, y, z]} rotation={[0, face, 0.2 * Math.sin(i + u * 2)]} scale={[k, k, k]}>
          <Label text={i % 2 ? "♪" : "♫"} p={[0, 0, 0]} w={0.34} h={0.34} fg={["#ff4a8a", "#ffd030", "#4ad0ff"][i % 3]} bg="none" font={0.95} />
        </group>
      );
    })}
  </group>
);

/** the notepad (8x11 cm): a DAY 7 header, tally marks and "7:00 OUT"; front = +z */
export const Notepad: React.FC<{ p: V3; r?: V3; s?: number; k?: number }> = ({ p, r = [0, 0, 0], s = 1, k = 1 }) => {
  const tex = canvasTex(`notepad${k}`, 512, 680, (g, w, h) => {
    g.fillStyle = "#fbf6e4";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#9ab8d8";
    g.lineWidth = 3;
    for (let y = 150; y < h; y += 62) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.fillStyle = "#d8342a";
    g.font = "800 112px Poppins";
    g.textAlign = "center";
    g.fillText("DAY 7", w / 2, 118);
    g.strokeStyle = "#2a2a3a";
    g.lineWidth = 11;
    g.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const x = 70 + i * 52 + (i === 4 ? 0 : 0);
      if (i === 4) {
        g.beginPath();
        g.moveTo(52, 300);
        g.lineTo(290, 200);
        g.stroke();
        continue;
      }
      g.beginPath();
      g.moveTo(x, 190);
      g.lineTo(x + 6, 300);
      g.stroke();
    }
    g.fillStyle = "#1a1a2a";
    g.font = "800 104px Poppins";
    g.fillText("7:00", w / 2, 450);
    g.fillText("OUT", w / 2, 580);
  });
  return (
    <group position={p} rotation={r} scale={s}>
      <M g={boxG(0.085, 0.11, 0.008)} c="#7a4a2a" />
      <mesh position={[0, 0, 0.0046]}>
        <planeGeometry args={[0.08, 0.104]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <M g={cylG(0.004, 0.004, 0.084, 8)} c="#a0a4ac" tex="metal" p={[0, 0.055, 0.004]} r={[0, 0, Math.PI / 2]} />
    </group>
  );
};

/** a small white board you hold up: "3 STEPS" (front = +z) */
export const StepsCard: React.FC<{ p: V3; r?: V3 }> = ({ p, r = [0, 0, 0] }) => (
  <group position={p} rotation={r}>
    <M g={rbox(0.36, 0.26, 0.012, 0.01)} c="#f8f4ec" />
    <Label text="3 STEPS" p={[0, 0, 0.0075]} w={0.33} h={0.2} fg="#d8342a" bg="none" font={0.62} />
  </group>
);

/** the price tag on the suit sleeve: a paper tag on a string, "NEW" */
export const PriceTag: React.FC<{ p: V3; yaw?: number; t: number }> = ({ p, yaw = 0, t }) => (
  <group position={p} rotation={[0, yaw, 0.25 * Math.sin(t * 2.2)]}>
    <M g={cylG(0.002, 0.002, 0.07, 6)} c="#f4ead6" p={[0, -0.035, 0]} cast={false} />
    <group position={[0, -0.105, 0]}>
      <M g={boxG(0.12, 0.075, 0.004)} c="#f8f0d8" />
      <Label text="NEW" p={[0, 0, 0.004]} w={0.11} h={0.06} fg="#d8342a" bg="none" font={0.9} />
      <Label text="NEW" p={[0, 0, -0.004]} r={[0, Math.PI, 0]} w={0.11} h={0.06} fg="#d8342a" bg="none" font={0.9} />
    </group>
  </group>
);

/** the big front bush you hide in (scaled library Bush), `rustle` shakes it */
export const HideBush: React.FC<{ p: V3; rustle?: number; s?: number }> = ({ p, rustle = 0, s = 1.3 }) => <Bush p={p} s={s} seed={7} rustle={rustle} leaf="#4a8a46" leaf2="#3a7a3e" />;

void coneG;
void extrude;
