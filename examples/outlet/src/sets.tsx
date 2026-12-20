// Sets and props for "How Outlets Really Work". Two places, each a pure function of its props:
//  - the kid's BEDROOM at night (real metres): a wall outlet over the bed corner, a white charger, its cable draped
//    onto the bed, a phone on the blanket (battery screen), a nightstand with a warm lamp, books, a clock, a poster.
//  - the WORKSHOP inside the wall (the worker's metres): plank floor, teal plaster over brick wainscot, timber studs,
//    the plug's brass prongs punching through the back wall, an alarm lamp with a PLUGGED IN sign, an armchair, a side
//    table, Peanut's basket bed, the big wheel on its stand, a belt to the generator (POWER gauge), a copper cable up
//    the wall to the socket, a clock, sconces, a toolbox, an extinguisher, a seed bowl, a water bottle.
// Our own designs: nothing from the reference.
import React from "react";
import * as THREE from "three";
import { boxG, canvasTex, coreMat, cylG, Label, M, sphG, torG } from "../inkbeat/core/kit";
import { toonMaterial } from "../inkbeat/mat/materials";
import type { V3 } from "../inkbeat/types";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const D = Math.PI / 180;
/** quantize a continuous intensity / opacity so the material caches stay small */
const qz = (v: number) => Math.round(v * 20) / 20;

// geometry LRU for meshes that change every frame: evicted entries MUST be disposed (see the float Short's note)
const geoLru = (limit: number) => {
  const m = new Map<string, THREE.BufferGeometry>();
  return (k: string, make: () => THREE.BufferGeometry) => {
    const g = m.get(k);
    if (g) {
      m.delete(k);
      m.set(k, g);
      return g;
    }
    const n = make();
    m.set(k, n);
    while (m.size > limit) {
      const first = m.keys().next().value as string;
      m.get(first)?.dispose();
      m.delete(first);
    }
    return n;
  };
};
const tubeCache = geoLru(64);
const staticGeo = new Map<string, THREE.BufferGeometry>();
const once = (k: string, make: () => THREE.BufferGeometry) => {
  let g = staticGeo.get(k);
  if (!g) {
    g = make();
    staticGeo.set(k, g);
  }
  return g;
};
const curve = (pts: V3[]) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "centripetal");
/** a whole cable along points (static) */
const cableG = (key: string, pts: V3[], r: number) => once(key, () => new THREE.TubeGeometry(curve(pts), 120, r, 10, false));
/** the part of a cable between u0 and u1 (quantized, LRU-cached) */
const cablePart = (key: string, pts: V3[], r: number, u0: number, u1: number) => {
  const a = Math.round(clamp(u0) * 240) / 240;
  const b = Math.round(clamp(u1) * 240) / 240;
  if (b - a < 1 / 240) return null;
  return tubeCache(`${key}|${a}|${b}|${r}`, () => {
    const c = curve(pts);
    const n = 16;
    const sub = Array.from({ length: n + 1 }, (_, i) => c.getPointAt(a + ((b - a) * i) / n));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sub), 24, r, 10, false);
  });
};
/** a point along a cable at u */
export const cableAt = (pts: V3[], u: number): V3 => {
  const p = curve(pts).getPointAt(clamp(u));
  return [p.x, p.y, p.z];
};

// ================================================================== THE BEDROOM (metres; wall face z = 0, floor y = 0)
export const OUTLET_P: V3 = [0, 0.62, 0];
export const CHARGER_IN_Z = 0.031; // the charger's centre when pushed home (its back face on the plate)
export const PHONE_P: V3 = [0.56, 0.515, 0.46];
export const BED_TOP = 0.51;
/** the charger's cable: out of its bottom, sagging, over the bed edge, along the blanket to the phone */
export const CABLE_B: V3[] = [
  [0, 0.594, 0.031],
  [0.004, 0.56, 0.04],
  [0.04, 0.5, 0.07],
  [0.13, 0.47, 0.11],
  [0.24, 0.5, 0.15],
  [0.31, BED_TOP + 0.03, 0.2],
  [0.4, BED_TOP + 0.012, 0.3],
  [0.5, BED_TOP + 0.01, 0.38],
  [0.555, BED_TOP + 0.01, 0.415],
];

const Outlet: React.FC = () => (
  <group position={OUTLET_P}>
    {/* an ivory plate 4 mm proud of the wall, two slots */}
    <M g={boxG(0.075, 0.118, 0.006)} c="#efe9dc" p={[0, 0, 0.003]} />
    <M g={boxG(0.05, 0.05, 0.003)} c="#e6dfd0" p={[0, 0, 0.0075]} />
    {[-1, 1].map((s) => (
      <M key={s} g={boxG(0.0055, 0.019, 0.002)} c="#1a1620" p={[s * 0.0115, 0.002, 0.009]} />
    ))}
    <M g={cylG(0.0035, 0.0035, 0.002, 12)} c="#cfc6b4" p={[0, -0.046, 0.0065]} r={[Math.PI / 2, 0, 0]} />
  </group>
);

/** the white charger: z = its centre's distance from the wall (CHARGER_IN_Z when home) */
export const Charger: React.FC<{ p: V3 }> = ({ p }) => (
  <group position={p}>
    <M g={boxG(0.046, 0.052, 0.04)} c="#f4f4f6" />
    <M g={boxG(0.04, 0.046, 0.002)} c="#e4e6ec" p={[0, 0, 0.0205]} />
    {/* two brass prongs out of its back */}
    {[-1, 1].map((s) => (
      <M key={s} g={boxG(0.004, 0.016, 0.018)} c="#d8a84a" p={[s * 0.0115, 0.002, -0.029]} />
    ))}
    {/* a small status light (green once charging) */}
    <mesh geometry={sphG(0.0022, 10)} material={coreMat("#7aff9a", 1.0)} position={[0.014, 0.017, 0.0215]} userData={{ outline: false }} />
  </group>
);

/** the phone's battery screen (a canvas: dark glass, a battery outline, a bolt, a big percentage) */
const screenTex = (pct: number, flash: number) =>
  canvasTex(`phone|${pct}|${Math.round(flash * 4)}`, 512, 1100, (g, W, H) => {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, "#14183a");
    grd.addColorStop(1, "#0a0c22");
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    // the battery
    const bw = 230, bh = 420, bx = (W - bw) / 2, by = 250;
    g.lineWidth = 22;
    g.strokeStyle = "#f2f4ff";
    g.beginPath();
    g.roundRect(bx, by, bw, bh, 34);
    g.stroke();
    g.fillStyle = "#f2f4ff";
    g.fillRect(W / 2 - 50, by - 42, 100, 36);
    const lvl = Math.max(0.03, pct / 100);
    g.fillStyle = pct < 10 ? "#ff3b4e" : "#46e07a";
    g.fillRect(bx + 26, by + bh - 26 - (bh - 52) * lvl, bw - 52, (bh - 52) * lvl);
    // the bolt
    g.fillStyle = flash > 0.5 ? "#ffffff" : "#ffd84a";
    g.beginPath();
    g.moveTo(W / 2 + 26, by + 90);
    g.lineTo(W / 2 - 52, by + 236);
    g.lineTo(W / 2 - 4, by + 236);
    g.lineTo(W / 2 - 30, by + 340);
    g.lineTo(W / 2 + 56, by + 186);
    g.lineTo(W / 2 + 6, by + 186);
    g.closePath();
    g.fill();
    // the percentage
    g.fillStyle = pct < 10 ? "#ff5a6a" : "#ffffff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${pct < 10 ? 250 : 250}px Poppins`;
    g.fillText(`${pct}%`, W / 2, 870);
  });
export const Phone: React.FC<{ p: V3; pct: number; flash?: number; glow?: number }> = ({ p, pct, flash = 0, glow = 0 }) => {
  const tex = screenTex(pct, flash);
  return (
    <group position={p} rotation={[0, -0.2, 0]}>
      <M g={boxG(0.074, 0.008, 0.152)} c="#262a3a" />
      <M g={boxG(0.07, 0.002, 0.148)} c="#0c0e1a" p={[0, 0.004, 0]} />
      <mesh position={[0, 0.0052, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={{ outline: false }}>
        <planeGeometry args={[0.064, 0.137]} />
        <meshBasicMaterial map={tex} toneMapped={false} color={new THREE.Color(1, 1, 1).multiplyScalar(0.95 + 0.15 * glow)} />
      </mesh>
      {/* the charging port end: toward -z (where the cable comes in) */}
      <M g={boxG(0.012, 0.004, 0.006)} c="#e8e8ee" p={[0, 0.0, -0.079]} />
      {glow > 0 ? <pointLight position={[0, 0.05, 0]} color="#8ad8ff" intensity={0.25 * glow} distance={0.6} decay={2} /> : null}
    </group>
  );
};

const Books: React.FC<{ p: V3 }> = ({ p }) => (
  <group position={p}>
    {[["#c8503a", 0.03], ["#3a7ac8", 0.024], ["#e0b040", 0.028]].map(([c, h], i) => (
      <M key={i} g={boxG(0.2 - i * 0.02, h as number, 0.14)} c={c as string} tex="paper" p={[0.01 * i, 0.015 + i * 0.028, 0]} r={[0, 0.12 * (i - 1), 0]} />
    ))}
  </group>
);

/** the bedroom: wall, baseboard, outlet, nightstand + lamp + books + clock, the bed corner, a rug, a poster, slippers */
export const Bedroom: React.FC<{ lamp?: number }> = ({ lamp = 1 }) => (
  <group>
    {/* the wall (lavender-blue paper) and floor */}
    <M g={boxG(5, 3, 0.1)} c="#3e4ea8" tex="plaster" ts={0.6} p={[0, 1.5, -0.05]} />
    <M g={boxG(0.1, 3, 4)} c="#38479c" tex="plaster" ts={0.6} p={[-1.6, 1.5, 2]} />
    <M g={boxG(5, 0.1, 5)} c="#a86c48" tex="planks" ts={0.5} p={[0, -0.05, 2.4]} />
    <M g={boxG(5, 0.09, 0.016)} c="#f2eee6" p={[0, 0.045, 0.008]} />
    <Outlet />
    {/* a poster (abstract rocket) on the wall above the bed */}
    <M g={boxG(0.42, 0.56, 0.01)} c="#f4e8d2" p={[0.75, 1.25, 0.006]} />
    <M g={boxG(0.34, 0.48, 0.004)} c="#2f3e86" p={[0.75, 1.25, 0.013]} />
    <M g={cylG(0.045, 0.045, 0.2, 16)} c="#ff6a4a" p={[0.75, 1.27, 0.03]} />
    <M g={coneG2()} c="#ffd04a" p={[0.75, 1.405, 0.03]} />
    {/* the nightstand, its lamp, books, an alarm clock */}
    <group position={[-0.42, 0, 0.24]}>
      <M g={boxG(0.46, 0.5, 0.4)} c="#d9a86a" tex="wood" p={[0, 0.25, 0]} />
      <M g={boxG(0.4, 0.18, 0.01)} c="#c8945a" p={[0, 0.32, 0.205]} />
      <M g={sphG(0.016, 10)} c="#8a5a2a" p={[0, 0.32, 0.215]} />
      <M g={cylG(0.06, 0.07, 0.02, 20)} c="#3a3a5a" p={[-0.1, 0.51, -0.05]} />
      <M g={cylG(0.012, 0.012, 0.26, 10)} c="#3a3a5a" p={[-0.1, 0.64, -0.05]} />
      <M g={cylG(0.07, 0.12, 0.14, 24, true)} c="#ffe6b0" p={[-0.1, 0.8, -0.05]} side={THREE.DoubleSide} />
      <mesh geometry={sphG(0.03, 14)} material={coreMat("#ffd9a0", qz(1.1 * lamp))} position={[-0.1, 0.77, -0.05]} userData={{ outline: false }} />
      {lamp > 0 ? <pointLight position={[-0.1, 0.78, 0.05]} color="#ffb868" intensity={1.6 * lamp} distance={3.2} decay={2} /> : null}
      <Books p={[0.09, 0.5, 0.02]} />
      <group position={[0.1, 0.62, -0.08]} rotation={[0, -0.4, 0]}>
        <M g={boxG(0.1, 0.06, 0.04)} c="#e44a5a" />
        <M g={boxG(0.08, 0.042, 0.004)} c="#1a1a2a" p={[0, 0, 0.021]} />
      </group>
    </group>
    {/* the bed: frame, mattress, a blue blanket, a pillow by the wall */}
    <group position={[0.85, 0, 1.0]}>
      <M g={boxG(1.1, 0.28, 2.1)} c="#e0b078" tex="wood" p={[0, 0.14, 0]} />
      <M g={boxG(1.02, 0.18, 2.0)} c="#d8d4e8" tex="fabric" p={[0, 0.37, 0]} />
      <M g={boxG(1.06, 0.06, 1.5)} c="#e0a838" tex="fabric" ts={0.6} p={[0, 0.48, 0.28]} />
      <M g={sphG(1, 20)} c="#fbf6ee" tex="fabric" s={[0.36, 0.09, 0.2]} p={[0.0, 0.53, -0.72]} />
      <M g={boxG(1.1, 0.8, 0.06)} c="#d9a46a" tex="wood" p={[0, 0.4, -0.96]} />
    </group>
    {/* a round rug and slippers */}
    <M g={cylG(0.7, 0.7, 0.012, 40)} c="#e8c25a" tex="fabric" p={[-0.2, 0.006, 1.0]} cast={false} />
    <M g={cylG(0.5, 0.5, 0.013, 40)} c="#d9644a" tex="fabric" p={[-0.2, 0.007, 1.0]} cast={false} />
    {[-1, 1].map((s) => (
      <M key={s} g={sphG(1, 14)} c="#5ac8b0" s={[0.05, 0.035, 0.12]} p={[-0.35 + s * 0.07, 0.03, 0.85]} r={[0, s * 0.2, 0]} />
    ))}
  </group>
);
const coneG2 = () => once("rocketnose", () => new THREE.ConeGeometry(0.045, 0.07, 16));

/** the charger's cable: the whole white cable, and a cyan charge pulse running along it (0..1, or < 0 off) */
export const BedCable: React.FC<{ pulse?: number; glow?: number }> = ({ pulse = -1, glow = 0 }) => {
  const part = pulse >= 0 ? cablePart("bed", CABLE_B, 0.006, pulse - 0.16, pulse) : null;
  const halo = pulse >= 0 ? cablePart("bed", CABLE_B, 0.016, pulse - 0.12, pulse) : null;
  const done = glow > 0 ? cablePart("bed", CABLE_B, 0.0041, 0, Math.min(1, pulse < 0 ? 1 : pulse)) : null;
  return (
    <group>
      <M g={cableG("bedcable", CABLE_B, 0.0035)} c="#f2f2f6" />
      {done ? <mesh geometry={done} material={coreMat("#6ae0ff", qz(0.75 * glow), 0.7)} userData={{ outline: false }} /> : null}
      {part ? (
        <>
          <mesh geometry={part} material={coreMat("#5ae4ff", 1.05)} userData={{ outline: false }} />
          {halo ? <mesh geometry={halo} material={coreMat("#1ab0ff", 0.9, 0.45)} userData={{ outline: false }} /> : null}
          <pointLight position={cableAt(CABLE_B, Math.min(1, pulse))} color="#40c8ff" intensity={0.12} distance={0.35} decay={2} />
        </>
      ) : null}
    </group>
  );
};

// ================================================================== THE WORKSHOP (the worker's metres)
export const BACK_Z = -2.0; // the back wall's face (the outlet side: the prongs come through it)
export const SOCKET_P: V3 = [-0.6, 2.75, BACK_Z];
export const ALARM_P: V3 = [-0.6, 2.12, BACK_Z];
export const CHAIR_P: V3 = [-0.8, 0, -0.75];
export const CHAIR_YAW = 0.32;
export const SEAT_TOP = 0.5;
export const BED_P: V3 = [0.25, 0, 0.78];
export const WHEEL_C: V3 = [1.5, 1.22, -1.05];
export const WHEEL_R = 1.0;
export const WHEEL_W = 0.86; // depth along z
export const WHEEL_FLOOR = WHEEL_C[1] - WHEEL_R + 0.045; // the tread's inside surface at the bottom
export const GEN_P: V3 = [2.36, 0, -1.5];
/** the copper cable: out of the generator top, up the back wall, left along it, down into the socket housing */
export const CABLE_W: V3[] = [
  [2.36, 1.18, -1.5],
  [2.36, 1.6, -1.62],
  [2.36, 2.1, -1.88],
  [2.36, 3.0, -1.9],
  [2.2, 3.45, -1.9],
  [1.4, 3.5, -1.9],
  [0.4, 3.5, -1.9],
  [-0.45, 3.5, -1.9],
  [-0.6, 3.38, -1.9],
  [-0.6, 3.22, -1.92],
];

/** the wall studs and plaster for one wall plane (inner face at the given plane) */
const Studs: React.FC<{ xs: number[]; z: number; h: number }> = ({ xs, z, h }) => (
  <>
    {xs.map((x) => (
      <M key={x} g={boxG(0.16, h, 0.12)} c="#b07a48" tex="wood" p={[x, h / 2, z + 0.06]} />
    ))}
  </>
);

/** the brass socket housing on the back wall and the plug's prongs: k 0 (not in) .. 1 (fully through) */
export const SocketProngs: React.FC<{ k: number; hot?: number }> = ({ k, hot = 0 }) => (
  <group position={SOCKET_P}>
    <M g={boxG(1.25, 0.95, 0.12)} c="#c8963c" tex="metal" p={[0, 0, 0.06]} />
    <M g={boxG(1.08, 0.78, 0.02)} c="#a8782a" tex="metal" p={[0, 0, 0.125]} />
    {[[-0.46, 0.33], [0.46, 0.33], [-0.46, -0.33], [0.46, -0.33]].map(([x, y], i) => (
      <M key={i} g={cylG(0.035, 0.035, 0.03, 12)} c="#7a5a2a" p={[x, y, 0.14]} r={[Math.PI / 2, 0, 0]} />
    ))}
    {[-1, 1].map((s) => (
      <group key={s}>
        <M g={boxG(0.2, 0.42, 0.03)} c="#1a1218" p={[s * 0.27, 0.0, 0.137]} />
        {k > 0 ? (hot > 0 ? <mesh geometry={boxG(0.12, 0.34, 1.0)} material={coreMat("#38d4ff", qz(0.9 + 0.3 * hot))} position={[s * 0.27, 0.0, -0.36 + 0.98 * k]} /> : <M g={boxG(0.12, 0.34, 1.0)} c="#e6b44c" tex="metal" p={[s * 0.27, 0.0, -0.36 + 0.98 * k]} />) : null}
      </group>
    ))}
  </group>
);

/** dust puffs round the slots, 0..1 after the slam */
export const SlamDust: React.FC<{ u: number }> = ({ u }) => {
  if (u <= 0 || u >= 1) return null;
  return (
    <group position={[SOCKET_P[0], SOCKET_P[1], SOCKET_P[2] + 0.2]}>
      {Array.from({ length: 10 }, (_, i) => {
        const a = i * 2.39;
        const r = 0.12 + 0.55 * u * (0.7 + 0.3 * Math.sin(i * 3.1));
        const s = 0.07 + 0.1 * u;
        return <mesh key={i} geometry={sphG(1, 12)} material={toonMaterial({ color: "#d8c8b0", transparent: true, opacity: qz(0.85 * (1 - u)) })} scale={s} position={[Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.9, 0.15 + 0.35 * u]} userData={{ outline: false }} />;
      })}
    </group>
  );
};

/** the alarm lamp: a red dome on a bracket, flashing; the PLUGGED IN board below it (lit when ringing) */
export const AlarmLamp: React.FC<{ on: number; t: number; tag: number }> = ({ on, t, tag }) => {
  const flash = on > 0 ? 0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 1.6) : 0;
  return (
    <group position={ALARM_P}>
      <M g={boxG(0.3, 0.12, 0.1)} c="#3a3a44" tex="metal" p={[0, -0.12, 0.05]} />
      <M g={cylG(0.16, 0.18, 0.06, 24)} c="#3a3a44" tex="metal" p={[0, -0.05, 0.16]} r={[Math.PI / 2, 0, 0]} />
      <mesh geometry={sphG(0.16, 24)} material={on > 0 ? coreMat("#ff3a2a", qz(0.4 + 0.45 * flash)) : toonMaterial({ color: "#9a2a22" })} position={[0, -0.05, 0.2]} scale={[1, 1, 0.8]} />
      {on > 0 ? <pointLight position={[0.0, 0.25, 0.7]} color="#ff3a22" intensity={2.2 * on * flash} distance={3.5} decay={2} /> : null}
      {/* the sign board */}
      <M g={boxG(0.9, 0.3, 0.04)} c="#f4ead6" p={[0, -0.45, 0.02]} />
      <M g={boxG(0.96, 0.36, 0.02)} c="#2a2030" p={[0, -0.45, 0.005]} />
      {tag > 0 ? <Label text="PLUGGED IN!" p={[0, -0.45, 0.045]} w={0.84} h={0.24} fg="#d8241a" bg="#fff6e0" font={0.72} /> : <Label text="STANDBY" p={[0, -0.45, 0.045]} w={0.84} h={0.24} fg="#6a6a72" bg="#f4ead6" font={0.55} />}
    </group>
  );
};

/** the armchair (seat top at SEAT_TOP), facing +z then turned by CHAIR_YAW */
const Armchair: React.FC = () => (
  <group position={CHAIR_P} rotation={[0, CHAIR_YAW, 0]}>
    <M g={boxG(0.9, 0.36, 0.82)} c="#8a2f3a" tex="fabric" p={[0, 0.22, 0]} />
    <M g={boxG(0.74, 0.12, 0.7)} c="#a03a46" tex="fabric" p={[0, SEAT_TOP - 0.06, 0.04]} />
    <M g={boxG(0.9, 0.82, 0.2)} c="#8a2f3a" tex="fabric" p={[0, 0.72, -0.34]} r={[-0.12, 0, 0]} />
    {[-1, 1].map((s) => (
      <M key={s} g={boxG(0.16, 0.3, 0.82)} c="#7a2832" tex="fabric" p={[s * 0.45, 0.55, 0]} />
    ))}
    {[-1, 1].map((s) => [-1, 1].map((r) => <M key={`${s}${r}`} g={cylG(0.03, 0.025, 0.06, 8)} c="#3a2418" p={[s * 0.38, 0.03, r * 0.34]} />))}
  </group>
);

/** Peanut's basket bed: an oval woven basket with a checked blanket and a name plate */
const BasketBed: React.FC<{ tag: number }> = ({ tag }) => (
  <group position={BED_P}>
    <M g={cylG(0.62, 0.55, 0.26, 40)} c="#c8904a" tex="fabric" ts={0.4} p={[0, 0.13, 0]} s={[1, 1, 0.72]} />
    <M g={torG(0.6, 0.06)} c="#b87e3c" tex="fabric" p={[0, 0.27, 0]} r={[Math.PI / 2, 0, 0]} s={[1, 0.72, 1]} />
    <M g={cylG(0.54, 0.54, 0.04, 40)} c="#5ab0a8" tex="fabric" ts={0.4} p={[0, 0.27, 0]} s={[1, 1, 0.7]} />
    <M g={boxG(0.5, 0.15, 0.02)} c="#f4ead6" p={[0, 0.15, 0.415]} r={[-0.1, 0, 0]} />
    {tag > 0 ? <Label text="PEANUT" p={[0, 0.15, 0.428]} r={[-0.1, 0, 0]} w={0.46} h={0.12} fg="#6a3a1a" bg="#f4ead6" font={0.72} /> : null}
  </group>
);

/** the wheel's spin angle at t is integrated in the Short; this draws it at angle `a` */
export const Wheel: React.FC<{ a: number; glow?: number }> = ({ a, glow = 0 }) => {
  const [cx, cy, cz] = WHEEL_C;
  const z0 = cz - WHEEL_W / 2;
  const z1 = cz + WHEEL_W / 2;
  return (
    <group>
      {/* the stand: two A-frames behind and in front of the drum's sides, a base, the axle */}
      <M g={boxG(1.5, 0.12, 1.3)} c="#8a2a22" tex="metal" p={[cx, 0.06, cz - 0.1]} />
      {[z0 - 0.12].map((z) => (
        <group key={z}>
          {[-1, 1].map((s) => (
            <M key={s} g={boxG(0.1, 1.42, 0.08)} c="#a8322a" tex="metal" p={[cx + s * 0.32, 0.72, z]} r={[0, 0, s * 0.42]} />
          ))}
        </group>
      ))}
      <M g={cylG(0.07, 0.07, 0.62, 16)} c="#5a5a64" tex="metal" p={[cx, cy, z0 - 0.2]} r={[Math.PI / 2, 0, 0]} />
      {/* the axle pulley (the belt runs from here) */}
      <M g={cylG(0.2, 0.2, 0.1, 28)} c="#3a3a44" tex="metal" p={[cx, cy, z0 - 0.42]} r={[Math.PI / 2, 0, 0]} />
      <group position={[cx, cy, 0]} rotation={[0, 0, a]}>
        {/* back disc with eight spokes and a hub plate (bolt motif) */}
        <M g={torG(WHEEL_R, 0.05)} c="#c0c8d4" tex="metal" p={[0, 0, z0]} />
        <M g={cylG(0.22, 0.22, 0.06, 28)} c="#e8b23a" tex="metal" p={[0, 0, z0]} r={[Math.PI / 2, 0, 0]} />
        {Array.from({ length: 8 }, (_, i) => (
          <M key={i} g={boxG(0.07, WHEEL_R - 0.2, 0.04)} c="#a8b0bc" tex="metal" p={[Math.cos((i * Math.PI) / 4) * (WHEEL_R / 2 + 0.1), Math.sin((i * Math.PI) / 4) * (WHEEL_R / 2 + 0.1), z0]} r={[0, 0, (i * Math.PI) / 4 - Math.PI / 2]} />
        ))}
        {/* the front rim (open: he climbs in over it) */}
        <M g={torG(WHEEL_R, 0.05)} c="#c0c8d4" tex="metal" p={[0, 0, z1]} />
        {/* the tread: slats across the drum */}
        {Array.from({ length: 44 }, (_, i) => {
          const th = (i / 44) * Math.PI * 2;
          return <M key={i} g={boxG(0.075, 0.03, WHEEL_W)} c={i % 11 === 0 ? "#e8b23a" : "#b8c0cc"} tex="metal" p={[Math.cos(th) * (WHEEL_R - 0.01), Math.sin(th) * (WHEEL_R - 0.01), cz]} r={[0, 0, th + Math.PI / 2]} />;
        })}
      </group>
      {glow > 0 ? <pointLight position={[cx, cy, cz + 0.6]} color="#7ae0ff" intensity={1.5 * glow} distance={3} decay={2} /> : null}
    </group>
  );
};

/** the belt from the axle pulley to the generator pulley, its chevrons moving with the spin */
const GEN_PULLEY: V3 = [GEN_P[0] - 0.5, 0.66, WHEEL_C[2] - WHEEL_W / 2 - 0.42];
export const Belt: React.FC<{ a: number }> = ({ a }) => {
  const A = new THREE.Vector3(WHEEL_C[0], WHEEL_C[1], GEN_PULLEY[2]);
  const B = new THREE.Vector3(...GEN_PULLEY);
  const dir = B.clone().sub(A);
  const L = dir.length();
  const ang = Math.atan2(dir.y, dir.x);
  const nrm = new THREE.Vector3(-Math.sin(ang), Math.cos(ang), 0);
  const runs = [
    { off: 0.2, rad: 0.2 },
    { off: -0.2, rad: 0.12 },
  ];
  return (
    <group>
      {runs.map((r, k) => {
        const mid = A.clone().add(B).multiplyScalar(0.5).add(nrm.clone().multiplyScalar(k === 0 ? 0.16 : -0.16));
        return (
          <group key={k} position={mid} rotation={[0, 0, ang]}>
            <M g={boxG(L, 0.03, 0.09)} c="#2a2228" />
            {Array.from({ length: 7 }, (_, i) => {
              const u = (((i / 7 + (k === 0 ? 1 : -1) * a * 0.08) % 1) + 1) % 1;
              return <M key={i} g={boxG(0.05, 0.034, 0.07)} c="#e8b23a" p={[(u - 0.5) * L, 0, 0]} />;
            })}
          </group>
        );
      })}
    </group>
  );
};

/** the generator: a riveted base, a drum with a glass window over copper coils (glow 0..1), a pulley, the POWER
 *  gauge (needle 0..1), warning stripes */
export const Generator: React.FC<{ glow: number; needle: number; t: number; tag: number }> = ({ glow, needle, t, tag }) => {
  const [gx, , gz] = GEN_P;
  const flick = glow > 0 ? 0.85 + 0.15 * Math.sin(t * 23.0) * Math.sin(t * 7.3) : 0;
  return (
    <group>
      <M g={boxG(1.0, 0.24, 0.9)} c="#3a4a5a" tex="metal" p={[gx, 0.12, gz]} />
      {/* the drum (axis along x) */}
      <M g={cylG(0.44, 0.44, 0.86, 32)} c="#e8a830" tex="metal" p={[gx, 0.66, gz]} r={[0, 0, Math.PI / 2]} />
      {[-1, 1].map((s) => (
        <M key={s} g={cylG(0.47, 0.47, 0.06, 32)} c="#3a3a44" tex="metal" p={[gx + s * 0.43, 0.66, gz]} r={[0, 0, Math.PI / 2]} />
      ))}
      {/* the window and the coils behind it */}
      <M g={boxG(0.52, 0.42, 0.04)} c="#2a2a34" p={[gx, 0.68, gz + 0.43]} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} geometry={torG(0.11, 0.028)} material={glow > 0.02 ? coreMat("#7ae8ff", qz(0.45 + 0.75 * glow * flick)) : toonMaterial({ color: "#c86a2a" })} position={[gx - 0.16 + i * 0.105, 0.68, gz + 0.43]} rotation={[0, Math.PI / 2, 0]} scale={[1, 1, 1]} userData={{ outline: false }} />
      ))}
      <M g={boxG(0.52, 0.42, 0.01)} c="#bfe8ff" op={0.25} p={[gx, 0.68, gz + 0.46]} cast={false} />
      {/* the pulley on its left end */}
      <M g={cylG(0.12, 0.12, 0.1, 24)} c="#3a3a44" tex="metal" p={[GEN_PULLEY[0], GEN_PULLEY[1], GEN_PULLEY[2]]} r={[Math.PI / 2, 0, 0]} />
      <M g={boxG(0.08, 0.08, gz - GEN_PULLEY[2] + 0.02)} c="#5a5a64" p={[GEN_PULLEY[0], GEN_PULLEY[1], (gz + GEN_PULLEY[2]) / 2]} />
      {/* the POWER gauge on a post in front, facing the room */}
      <group position={[gx - 0.18, 1.32, gz + 0.3]} rotation={[0, -0.35, 0]}>
        <M g={boxG(0.06, 0.5, 0.06)} c="#3a3a44" p={[0, -0.32, -0.04]} />
        <M g={cylG(0.22, 0.22, 0.06, 32)} c="#3a3a44" tex="metal" r={[Math.PI / 2, 0, 0]} />
        <M g={cylG(0.19, 0.19, 0.02, 32)} c="#f8f2e2" p={[0, 0, 0.032]} r={[Math.PI / 2, 0, 0]} />
        {/* the red zone */}
        <M g={torG(0.15, 0.018, Math.PI * 0.35)} c="#e03a2a" p={[0, 0, 0.045]} r={[0, 0, Math.PI * 0.12]} />
        <M g={boxG(0.012, 0.15, 0.008)} c="#1a1218" p={[Math.sin(lerpA(needle)) * 0.07, Math.cos(lerpA(needle)) * 0.07, 0.05]} r={[0, 0, -lerpA(needle)]} />
        <M g={cylG(0.018, 0.018, 0.02, 12)} c="#1a1218" p={[0, 0, 0.05]} r={[Math.PI / 2, 0, 0]} />
        {tag > 0 ? <Label text="POWER" p={[0, -0.085, 0.044]} w={0.2} h={0.06} fg="#1a1218" bg="#f8f2e2" font={0.8} /> : null}
      </group>
      {/* black and yellow warning stripes on the base */}
      {Array.from({ length: 6 }, (_, i) => (
        <M key={i} g={boxG(0.07, 0.2, 0.01)} c={i % 2 ? "#1a1a1a" : "#f4c21a"} p={[gx - 0.3 + i * 0.12, 0.12, gz + 0.455]} r={[0, 0, 0.5]} />
      ))}
      {glow > 0 ? <pointLight position={[gx, 0.9, gz + 0.9]} color="#6ad8ff" intensity={5 * glow * flick} distance={5} decay={2} /> : null}
    </group>
  );
};
const lerpA = (n: number) => (-115 + 230 * clamp(n)) * D;

/** the copper cable up the wall, with a pulse (0..1, < 0 off) and an after-glow on the part it has passed */
export const WallCable: React.FC<{ pulse?: number; glow?: number }> = ({ pulse = -1, glow = 0 }) => {
  const part = pulse >= 0 && pulse <= 1.15 ? cablePart("wall", CABLE_W, 0.075, pulse - 0.14, pulse) : null;
  const done = glow > 0 ? cablePart("wall", CABLE_W, 0.068, 0, pulse < 0 ? 1 : Math.min(1, pulse)) : null;
  return (
    <group>
      <M g={cableG("wallcable", CABLE_W, 0.06)} c="#c8743a" tex="metal" />
      {/* clips holding it to the wall */}
      {[0.18, 0.3, 0.45, 0.6, 0.75, 0.88].map((u) => {
        const p = cableAt(CABLE_W, u);
        return <M key={u} g={boxG(0.16, 0.16, 0.05)} c="#5a5a64" p={[p[0], p[1], -1.965]} />;
      })}
      {done ? <mesh geometry={done} material={coreMat("#7ae8ff", qz(0.5 * glow), 0.5)} userData={{ outline: false }} /> : null}
      {part ? (
        <>
          <mesh geometry={part} material={coreMat("#d8faff", 1.2)} userData={{ outline: false }} />
          <pointLight position={cableAt(CABLE_W, Math.min(1, pulse))} color="#6ae0ff" intensity={6} distance={3} decay={2} />
        </>
      ) : null}
    </group>
  );
};

/** zigzag electric arcs between points (deterministic from t), cyan cores */
export const Arcs: React.FC<{ from: V3; to: V3; t: number; n?: number; k: number; seed?: number }> = ({ from, to, t, n = 3, k, seed = 0 }) => {
  if (k <= 0) return null;
  const A = new THREE.Vector3(...from);
  const B = new THREE.Vector3(...to);
  const step = Math.floor(t * 24); // re-jag 24 times a second
  return (
    <group>
      {Array.from({ length: n }, (_, j) => {
        const pts: THREE.Vector3[] = [];
        const segs = 7;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const p = A.clone().lerp(B, u);
          if (i > 0 && i < segs) {
            const h = Math.sin((step + 1) * 12.9898 * (i + 1) + j * 78.233 + seed * 3.3) * 43758.5453;
            const h2 = Math.sin((step + 3) * 39.3468 * (i + 2) + j * 11.135 + seed) * 23421.631;
            p.add(new THREE.Vector3((h - Math.floor(h) - 0.5) * 0.22, (h2 - Math.floor(h2) - 0.5) * 0.22, 0.0));
          }
          pts.push(p);
        }
        const key = `arc|${step}|${j}|${seed}|${from.join(",")}|${to.join(",")}`;
        const g = tubeCache(key, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.1), 28, 0.022, 6, false));
        return <mesh key={j} geometry={g} material={coreMat("#c8f8ff", qz(1.2 * k))} userData={{ outline: false }} />;
      })}
    </group>
  );
};

const WallClock: React.FC<{ p: V3; t: number }> = ({ p, t }) => (
  <group position={p}>
    <M g={cylG(0.24, 0.24, 0.06, 32)} c="#3a2a24" p={[0, 0, 0.03]} r={[Math.PI / 2, 0, 0]} />
    <M g={cylG(0.2, 0.2, 0.02, 32)} c="#f8f2e2" p={[0, 0, 0.065]} r={[Math.PI / 2, 0, 0]} />
    {Array.from({ length: 12 }, (_, i) => (
      <M key={i} g={boxG(0.015, 0.04, 0.01)} c="#3a2a24" p={[Math.sin((i * Math.PI) / 6) * 0.165, Math.cos((i * Math.PI) / 6) * 0.165, 0.078]} r={[0, 0, -(i * Math.PI) / 6]} />
    ))}
    {/* 3 a.m. (night shift), the second hand ticking */}
    <M g={boxG(0.02, 0.1, 0.008)} c="#1a1218" p={[0.05, 0, 0.082]} r={[0, 0, -Math.PI / 2]} />
    <M g={boxG(0.016, 0.15, 0.008)} c="#1a1218" p={[0, 0.075, 0.086]} />
    <M g={boxG(0.006, 0.16, 0.006)} c="#d8241a" p={[Math.sin(Math.floor(t) * 0.105) * 0.08, Math.cos(Math.floor(t) * 0.105) * 0.08, 0.09]} r={[0, 0, -Math.floor(t) * 0.105]} />
  </group>
);

const Sconce: React.FC<{ p: V3; on: number }> = ({ p, on }) => (
  <group position={p}>
    <M g={boxG(0.12, 0.2, 0.04)} c="#7a5a2a" tex="metal" p={[0, 0, 0.02]} />
    <M g={cylG(0.02, 0.02, 0.16, 8)} c="#7a5a2a" p={[0, 0.02, 0.1]} r={[Math.PI / 2, 0, 0]} />
    <M g={cylG(0.1, 0.16, 0.18, 20, true)} c="#ffe2a8" p={[0, 0.1, 0.18]} side={THREE.DoubleSide} />
    <mesh geometry={sphG(0.055, 12)} material={coreMat("#ffd090", qz(1.0 * on))} position={[0, 0.07, 0.18]} userData={{ outline: false }} />
    {on > 0 ? <pointLight position={[0, 0.0, 0.45]} color="#ffb060" intensity={4.5 * on} distance={5} decay={2} /> : null}
  </group>
);

/** the workshop room: walls, floor, ceiling, studs, furniture, props (the animated pieces are drawn by the Short) */
export const Workshop: React.FC<{ t: number; tagBed: number; lamps?: number }> = ({ t, tagBed, lamps = 1 }) => (
  <group>
    {/* floor planks, a round braided rug */}
    <M g={boxG(6.4, 0.1, 6)} c="#9a6a42" tex="planks" ts={0.8} p={[0, -0.05, 0.8]} />
    <M g={cylG(1.05, 1.05, 0.02, 48)} c="#3a8a8a" tex="fabric" ts={0.5} p={[-0.55, 0.01, 0.15]} cast={false} />
    <M g={cylG(0.8, 0.8, 0.022, 48)} c="#e8b23a" tex="fabric" ts={0.5} p={[-0.55, 0.011, 0.15]} cast={false} />
    <M g={cylG(0.5, 0.5, 0.024, 48)} c="#3a8a8a" tex="fabric" ts={0.5} p={[-0.55, 0.012, 0.15]} cast={false} />
    {/* the back wall (outlet side): teal plaster, a brick wainscot, studs */}
    <M g={boxG(6.4, 4.4, 0.2)} c="#2f8a8e" tex="plaster" ts={0.9} p={[0, 2.2, BACK_Z - 0.1]} />
    <M g={boxG(6.4, 0.9, 0.04)} c="#b8583a" tex="brick" ts={0.7} p={[0, 0.45, BACK_Z + 0.02]} />
    <M g={boxG(6.4, 0.08, 0.06)} c="#7a4a2a" tex="wood" p={[0, 0.92, BACK_Z + 0.03]} />
    <Studs xs={[-2.4, -1.15, 1.05, 2.75]} z={BACK_Z} h={4.4} />
    {/* the side walls */}
    <M g={boxG(0.2, 4.4, 6)} c="#2a8086" tex="plaster" ts={0.9} p={[-2.9, 2.2, 0.8]} />
    <M g={boxG(0.04, 0.9, 6)} c="#b8583a" tex="brick" ts={0.7} p={[-2.78, 0.45, 0.8]} />
    <M g={boxG(0.2, 4.4, 6)} c="#2a8086" tex="plaster" ts={0.9} p={[3.2, 2.2, 0.8]} />
    {/* the ceiling and a beam with a pipe */}
    <M g={boxG(6.4, 0.2, 6)} c="#6a4a3a" tex="wood" p={[0, 4.1, 0.8]} />
    <M g={boxG(6.4, 0.24, 0.3)} c="#8a5a3a" tex="wood" p={[0, 3.88, -1.2]} />
    <M g={cylG(0.06, 0.06, 6.4, 12)} c="#b87a3a" tex="metal" p={[0, 3.72, -1.55]} r={[0, 0, Math.PI / 2]} />
    {/* sconces, the clock, a framed picture */}
    <Sconce p={[-1.75, 2.2, BACK_Z]} on={lamps} />
    <Sconce p={[1.7, 2.45, BACK_Z]} on={lamps} />
    <WallClock p={[-1.62, 3.05, BACK_Z]} t={t} />
    <group position={[-2.78, 2.0, -0.6]} rotation={[0, Math.PI / 2, 0]}>
      <M g={boxG(0.8, 0.6, 0.04)} c="#6a3a1a" tex="wood" />
      <M g={boxG(0.68, 0.48, 0.01)} c="#f0c870" p={[0, 0, 0.025]} />
      <M g={sphG(0.12, 16)} c="#d27424" p={[0, -0.04, 0.035]} s={[1.3, 1, 0.3]} />
      <M g={sphG(0.05, 12)} c="#fff2c0" p={[0.15, 0.13, 0.03]} s={[1, 1, 0.3]} />
    </group>
    <Armchair />
    {/* the side table: a mug, a little radio */}
    <group position={[-1.75, 0, -0.95]}>
      <M g={cylG(0.32, 0.32, 0.05, 28)} c="#c8904a" tex="wood" p={[0, 0.62, 0]} />
      <M g={cylG(0.05, 0.07, 0.6, 12)} c="#7a4a2a" tex="wood" p={[0, 0.3, 0]} />
      <M g={cylG(0.22, 0.24, 0.04, 20)} c="#7a4a2a" p={[0, 0.02, 0]} />
      <M g={cylG(0.07, 0.065, 0.14, 18)} c="#f2f0ea" p={[0.12, 0.715, 0.08]} />
      <M g={torG(0.045, 0.014)} c="#f2f0ea" p={[0.2, 0.72, 0.08]} />
      <M g={boxG(0.26, 0.16, 0.12)} c="#d8543a" p={[-0.1, 0.725, -0.08]} r={[0, 0.3, 0]} />
      <M g={cylG(0.05, 0.05, 0.02, 16)} c="#f4e2b8" p={[-0.06, 0.73, -0.02]} r={[Math.PI / 2, 0.3, 0]} />
    </group>
    <BasketBed tag={tagBed} />
    {/* a seed bowl and a water bottle by the bed */}
    <group position={[1.9, 0, 0.95]}>
      <M g={cylG(0.22, 0.16, 0.12, 28)} c="#e8543a" p={[0, 0.06, 0]} />
      {Array.from({ length: 9 }, (_, i) => (
        <M key={i} g={sphG(1, 8)} c={i % 2 ? "#f4e2b8" : "#4a3a2a"} s={[0.035, 0.022, 0.05]} p={[Math.cos(i * 2.4) * 0.1 * ((i % 3) / 2 + 0.3), 0.125, Math.sin(i * 2.4) * 0.1 * ((i % 3) / 2 + 0.3)]} r={[0, i, 0]} />
      ))}
    </group>
    <group position={[2.85, 0, 0.0]}>
      <M g={cylG(0.13, 0.13, 0.7, 20)} c="#bfe8ff" op={0.55} p={[0, 0.85, 0]} cast={false} />
      <M g={cylG(0.125, 0.125, 0.45, 20)} c="#5ab8e8" op={0.65} p={[0, 0.73, 0]} cast={false} />
      <M g={cylG(0.06, 0.04, 0.2, 12)} c="#3a3a44" p={[0, 0.42, 0]} />
      <M g={boxG(0.08, 0.5, 0.08)} c="#3a3a44" p={[0.2, 0.75, 0]} />
    </group>
    {/* a toolbox and a red extinguisher */}
    <group position={[-2.1, 0, 0.55]} rotation={[0, 0.4, 0]}>
      <M g={boxG(0.6, 0.3, 0.32)} c="#d8341f" tex="metal" p={[0, 0.15, 0]} />
      <M g={boxG(0.4, 0.04, 0.04)} c="#2a2a30" p={[0, 0.36, 0]} />
      {[-1, 1].map((s) => <M key={s} g={boxG(0.03, 0.08, 0.03)} c="#2a2a30" p={[s * 0.2, 0.32, 0]} />)}
    </group>
    <group position={[-2.5, 0, -1.6]}>
      <M g={cylG(0.11, 0.11, 0.55, 20)} c="#d8241a" p={[0, 0.3, 0]} />
      <M g={sphG(0.11, 16)} c="#d8241a" p={[0, 0.57, 0]} />
      <M g={boxG(0.05, 0.12, 0.05)} c="#2a2a30" p={[0, 0.7, 0]} />
    </group>
  </group>
);
