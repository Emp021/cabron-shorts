// Facade and ground dressing: windows with a room behind the glass, and the small things that make a floor a place
// (cracks, leaves, manholes, drains, weeds, pebbles). Real scale, pure functions of their props.
import React from "react";
import * as THREE from "three";
import { boxG, canvasTex, cylG, M } from "../core/kit";
import { toonMaterial } from "../mat/materials";
import { geom, hash, Place } from "./shared";
import type { PropBase } from "./shared";

const CURTAINS = ["#d8705a", "#5a8ac0", "#e0b050", "#6aa078", "#b878a8", "#e8dcc4"];

/** what you see through a window: a dim room (or a lit one), curtains or a blind, something on the sill, a sky glint */
const paneTex = (seed: number, lit: boolean, w: number, h: number) =>
  canvasTex(`pane${seed}|${lit}|${w}|${h}`, 256, Math.round((256 * h) / w), (g, W, H) => {
    const r = (k: number) => hash(seed + 1, k);
    const room = g.createLinearGradient(0, 0, 0, H);
    room.addColorStop(0, lit ? "#ffcf80" : "#1e2a44");
    room.addColorStop(1, lit ? "#e88a40" : "#3a4c6c");
    g.fillStyle = room;
    g.fillRect(0, 0, W, H);
    // the back wall: a picture, a lamp or a shelf
    g.fillStyle = lit ? "rgba(140,70,30,0.55)" : "rgba(12,16,34,0.6)";
    const kind = Math.floor(r(1) * 3);
    if (kind === 0) g.fillRect(W * 0.4, H * 0.24, W * 0.24, H * 0.2);
    else if (kind === 1) {
      g.beginPath();
      g.moveTo(W * 0.4, H * 0.5);
      g.lineTo(W * 0.46, H * 0.32);
      g.lineTo(W * 0.56, H * 0.32);
      g.lineTo(W * 0.62, H * 0.5);
      g.fill();
      g.fillRect(W * 0.5, H * 0.5, W * 0.025, H * 0.5);
    } else for (const y of [0.32, 0.5]) for (let i = 0; i < 5; i++) g.fillRect(W * (0.34 + i * 0.065), H * (y - 0.1 * (0.6 + 0.4 * r(9 + i))), W * 0.045, H * 0.12);
    const col = CURTAINS[Math.floor(r(2) * CURTAINS.length)];
    if (r(3) < 0.72) {
      // curtains: two bunches tied back, with folds
      for (const s of [0, 1]) {
        g.save();
        if (s) {
          g.translate(W, 0);
          g.scale(-1, 1);
        }
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(W * 0.36, 0);
        g.quadraticCurveTo(W * 0.32, H * 0.5, W * 0.15, H * 0.66);
        g.quadraticCurveTo(W * 0.24, H * 0.85, W * 0.22, H);
        g.lineTo(0, H);
        g.closePath();
        g.fillStyle = col;
        g.fill();
        g.clip();
        for (let i = 0; i < 6; i++) {
          g.strokeStyle = i % 2 ? "rgba(255,255,255,0.22)" : "rgba(30,10,40,0.34)";
          g.lineWidth = W * 0.02;
          g.beginPath();
          g.moveTo(W * (0.03 + i * 0.06), 0);
          g.quadraticCurveTo(W * (0.03 + i * 0.05), H * 0.5, W * (0.02 + i * 0.024), H * 0.66);
          g.lineTo(W * (0.02 + i * 0.036), H);
          g.stroke();
        }
        g.restore();
      }
    } else {
      // a half-lowered blind
      const y1 = H * (0.3 + 0.25 * r(4));
      for (let y = 0; y < y1; y += H * 0.05) {
        g.fillStyle = "#e8e0d0";
        g.fillRect(0, y, W, H * 0.05);
        g.fillStyle = "rgba(40,30,60,0.4)";
        g.fillRect(0, y + H * 0.038, W, H * 0.012);
      }
    }
    if (r(5) < 0.55) {
      // a plant on the sill
      const x = W * (0.42 + 0.16 * r(6));
      g.fillStyle = "#b8603c";
      g.fillRect(x - W * 0.05, H * 0.86, W * 0.1, H * 0.14);
      g.fillStyle = lit ? "#5a7a34" : "#3e7a4a";
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.ellipse(x + Math.sin(i * 2.4) * W * 0.055, H * (0.8 - 0.05 * Math.abs(Math.cos(i * 1.7))), W * 0.026, H * 0.06, Math.sin(i * 2.4) * 0.7, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (!lit) {
      // the sky in the glass: two slanted bands
      g.fillStyle = "rgba(200,226,255,0.2)";
      for (const [a, b] of [[0.1, 0.3], [0.38, 0.45]]) {
        g.beginPath();
        g.moveTo(W * (a + 0.4), 0);
        g.lineTo(W * (b + 0.4), 0);
        g.lineTo(W * (b - 0.1), H);
        g.lineTo(W * (a - 0.1), H);
        g.fill();
      }
    }
    // the reveal's shadow along the top and one side
    const sh = g.createLinearGradient(0, 0, 0, H * 0.22);
    sh.addColorStop(0, "rgba(10,8,28,0.6)");
    sh.addColorStop(1, "rgba(10,8,28,0)");
    g.fillStyle = sh;
    g.fillRect(0, 0, W, H * 0.22);
  });

const litCache = new Map<string, THREE.MeshBasicMaterial>();
const litMat = (t: THREE.Texture, k: number) => {
  const key = `${t.uuid}|${k.toFixed(2)}`;
  let m = litCache.get(key);
  if (!m) {
    if (litCache.size > 80) litCache.clear();
    m = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k), toneMapped: false });
    litCache.set(key, m);
  }
  return m;
};

/** a wall window, origin at its centre on the wall plane, facing +z (turn it to face the street): frame, glass with a
 *  room behind it, muntins, a sill; `shutters` adds a pair in that colour; `lit` 0..1 is the evening glow */
export const HouseWindow: React.FC<PropBase & { w?: number; h?: number; lit?: number; trim?: string; shutters?: string; box?: boolean }> = ({ w = 1.1, h = 1.2, lit = 0, trim = "#f6efe2", shutters, box = false, ...b }) => {
  const seed = b.seed ?? 1;
  const tex = paneTex(seed, lit > 0, w, h);
  const pane = geom(`pane${w}|${h}`, () => new THREE.PlaneGeometry(w, h));
  const f = 0.085;
  return (
    <Place {...b}>
      {/* the frame is four bars around the glass, so the glass sits back and the frame shades it */}
      {[-1, 1].map((s) => (
        <M key={`v${s}`} g={boxG(f, h + 2 * f, 0.09)} c={trim} p={[s * (w / 2 + f / 2), 0, 0.045]} />
      ))}
      {[-1, 1].map((s) => (
        <M key={`h${s}`} g={boxG(w, f, 0.09)} c={trim} p={[0, s * (h / 2 + f / 2), 0.045]} />
      ))}
      <mesh geometry={pane} material={lit > 0 ? litMat(tex, 0.5 + 0.6 * lit) : toonMaterial({ color: "#ffffff", map: tex, mapping: "uv", bump: 0 })} position={[0, 0, 0.02]} receiveShadow />
      <M g={boxG(0.035, h, 0.03)} c={trim} p={[0, 0, 0.04]} />
      <M g={boxG(w, 0.035, 0.026)} c={trim} p={[0, h * 0.06, 0.038]} />
      <M g={boxG(w + 0.34, 0.07, 0.18)} c={trim} p={[0, -h / 2 - f - 0.036, 0.09]} />
      <M g={boxG(w + 0.3, 0.09, 0.13)} c={trim} p={[0, h / 2 + f + 0.046, 0.065]} />
      {shutters
        ? [-1, 1].map((s) => (
            <group key={`s${s}`} position={[s * (w / 2 + f + 0.2), 0, 0.03]}>
              <M g={boxG(0.34, h + 0.12, 0.05)} c={shutters} />
              {Array.from({ length: Math.round(h / 0.13) }, (_, i) => (
                <M key={i} g={boxG(0.25, 0.05, 0.02)} c={shutters} p={[0, -h / 2 + 0.08 + i * 0.13, 0.032]} r={[-0.5, 0, 0]} cast={false} />
              ))}
            </group>
          ))
        : null}
      {box ? (
        <group position={[0, -h / 2 - f - 0.06, 0.19]}>
          <M g={boxG(w, 0.18, 0.2)} c="#8a5a3a" tex="planks" />
          {Array.from({ length: 9 }, (_, i) => (
            <M key={i} g={geom("wbf", () => new THREE.SphereGeometry(0.07, 10, 8))} c={["#4e8a46", "#e86a7a", "#5a9a4e", "#f2c84a"][i % 4]} p={[(-0.44 + i * 0.11) * w, 0.13 + 0.04 * hash(seed, i), 0.03 * Math.sin(i * 3)]} />
          ))}
        </group>
      ) : null}
    </Place>
  );
};

/** a leaf outline, ~1 unit long, slightly cupped so it catches light */
const leafG = () =>
  geom("leafflat", () => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.quadraticCurveTo(0.42, -0.1, 0, 0.5);
    s.quadraticCurveTo(-0.42, -0.1, 0, -0.5);
    const g = new THREE.ShapeGeometry(s, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.5 + 0.16 * p.getY(i) * p.getY(i));
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  });

/** fallen leaves scattered over a w × d patch */
export const Leaves: React.FC<PropBase & { w?: number; d?: number; n?: number; c?: string[] }> = ({ w = 3, d = 1.4, n = 16, c = ["#a8683a", "#a08444", "#6e7a3c", "#8e4c34"], ...b }) => {
  const k = b.seed ?? 1;
  return (
    <Place {...b}>
      {Array.from({ length: n }, (_, i) => (
        <M key={i} g={leafG()} c={c[Math.floor(hash(k, i) * c.length)]} side={THREE.DoubleSide} p={[(hash(k, i + 40) - 0.5) * w, 0.006 + 0.004 * (i % 3), (hash(k, i + 80) - 0.5) * d]} r={[0.1 * (hash(k, i + 7) - 0.5), hash(k, i + 120) * 6.28, 0.16 * (hash(k, i + 9) - 0.5)]} s={0.055 + 0.035 * hash(k, i + 160)} ink={false} />
      ))}
    </Place>
  );
};

/** small stones and grit */
export const Pebbles: React.FC<PropBase & { w?: number; d?: number; n?: number; c?: string }> = ({ w = 2, d = 0.6, n = 12, c = "#8e8a86", ...b }) => {
  const k = b.seed ?? 1;
  return (
    <Place {...b}>
      {Array.from({ length: n }, (_, i) => {
        const s = 0.014 + 0.028 * hash(k, i) ** 2;
        return <M key={i} g={geom("pebble", () => new THREE.IcosahedronGeometry(1, 1))} c={i % 3 ? c : "#b4a898"} p={[(hash(k, i + 40) - 0.5) * w, s * 0.4, (hash(k, i + 80) - 0.5) * d]} r={[0, hash(k, i + 3) * 6, 0]} s={[s * 1.3, s * 0.7, s]} ink={false} />;
      })}
    </Place>
  );
};

/** a manhole cover, 0.62 m, 6 mm proud of the road, with its cast pattern */
export const Manhole: React.FC<PropBase & { c?: string }> = ({ c = "#4a4852", ...b }) => (
  <Place {...b}>
    <M g={cylG(0.36, 0.36, 0.006, 40)} c="#2e2c36" p={[0, 0.003, 0]} cast={false} />
    <M g={cylG(0.31, 0.31, 0.012, 40)} c={c} tex="metal" p={[0, 0.006, 0]} cast={false} />
    {[-2, -1, 0, 1, 2].flatMap((i) => [-2, -1, 0, 1, 2].map((j) => (Math.hypot(i, j) > 2.3 ? null : <M key={`${i}${j}`} g={boxG(0.075, 0.008, 0.03)} c="#6a6872" p={[i * 0.105, 0.015, j * 0.105]} r={[0, (i + j) % 2 ? 0.785 : -0.785, 0]} cast={false} />)))}
  </Place>
);

/** a kerb drain: a dark slot with bars, 0.6 × 0.3 m */
export const Drain: React.FC<PropBase> = (b) => (
  <Place {...b}>
    <M g={boxG(0.64, 0.008, 0.34)} c="#5a5862" tex="metal" p={[0, 0.004, 0]} cast={false} />
    {Array.from({ length: 7 }, (_, i) => (
      <M key={i} g={boxG(0.045, 0.004, 0.26)} c="#16141e" p={[-0.24 + i * 0.08, 0.0105, 0]} cast={false} recv={false} />
    ))}
  </Place>
);

/** a crack in paving: a tapering jagged ribbon 2 mm proud, `len` metres along x, with one branch */
export const Crack: React.FC<PropBase & { len?: number; c?: string }> = ({ len = 1.2, c = "#4e4850", ...b }) => {
  const k = b.seed ?? 1;
  const g = geom(`crack${k}|${len}`, () => {
    const pos: number[] = [];
    const run = (x0: number, z0: number, a: number, L: number, wd: number, sd: number) => {
      const n = 11;
      let x = x0;
      let z = z0;
      let px = 0;
      let pz = 0;
      let pw = 0;
      for (let i = 0; i <= n; i++) {
        const w = wd * Math.sin((Math.PI * (i + 0.6)) / (n + 1.2)) ** 0.6 * (0.6 + 0.8 * hash(sd, i));
        if (i > 0) pos.push(px, 0.002, pz - pw, px, 0.002, pz + pw, x, 0.002, z + w, px, 0.002, pz - pw, x, 0.002, z + w, x, 0.002, z - w);
        px = x;
        pz = z;
        pw = w;
        const d = a + (hash(sd, i + 20) - 0.5) * 1.3;
        x += (Math.cos(d) * L) / n;
        z += (Math.sin(d) * L) / n;
      }
    };
    run(-len / 2, 0, 0, len, 0.009, k);
    run(-len * 0.05, 0, 0.9, len * 0.35, 0.006, k + 5);
    const q = new THREE.BufferGeometry();
    q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    q.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
    return q;
  });
  return (
    <Place {...b}>
      <M g={g} c={c} side={THREE.DoubleSide} cast={false} recv={false} ink={false} />
    </Place>
  );
};
