// Hero props, indoors: the detailed versions for close-ups (within ~4 m of the lens). Real size, standing on y = 0, same facing
// as the light props in home.tsx, which stay the right choice for backgrounds.
import React from "react";
import * as THREE from "three";
import { boxG, canvasTex, coreMat, cylG, M, sphG } from "../core/kit";
import { toonMaterial } from "../mat/materials";
import type { V3 } from "../types";
import { around, merged, plate, ring, smoothLathe, tint, tube } from "./hero-kit";
import { geom, hash, lathe, Place, rbox } from "./shared";
import type { PropBase } from "./shared";

const BRASS = "#c9a24a";
const HP = Math.PI / 2;

// ------------------------------------------------------------------ bookshelf
const COVERS = ["#b8402e", "#2f66ae", "#d9a032", "#3c8a60", "#7a3f9c", "#23406c", "#a85a2c", "#5a2434"];
/** one upright book, spine to +z, standing on y = 0: boards, a raised spine, pages, gold bands and a label */
const Book: React.FC<{ w: number; h: number; c: string; label: boolean; p: V3; lean?: number }> = ({ w, h, c, label, p, lean = 0 }) => (
  <group position={p} rotation={[0, 0, -lean]}>
    <M g={merged(`bk${w}|${h}`, () => [
      { g: boxG(0.004, h, 0.17), p: [-w / 2 + 0.002, h / 2, 0] },
      { g: boxG(0.004, h, 0.17), p: [w / 2 - 0.002, h / 2, 0] },
      { g: rbox(w, h, 0.016, 0.006), p: [0, h / 2, 0.084] },
    ])} c={c} tex="weave" ts={2} bump={0.4} />
    <M g={boxG(w - 0.008, h - 0.014, 0.155)} c="#f2e8d0" tex="paper" p={[0, h / 2, 0.0]} />
    <M g={merged(`bb${w}|${h}`, () => [0.1, 0.16, 0.84, 0.9].map((k) => ({ g: boxG(w * 0.98, 0.004, 0.003), p: [0, h * k, 0.092] as V3 })))} c="#e2bd62" cast={false} ink={false} />
    {label ? <M g={boxG(w * 0.74, h * 0.22, 0.003)} c="#f2e6c8" p={[0, h * 0.62, 0.092]} cast={false} ink={false} /> : null}
  </group>
);
/** a bookcase, 1 m wide × 1.95 m, facing +z: plinth, crown, planked back, bound books and ornaments */
export const HeroBookshelf: React.FC<PropBase & { c?: string }> = ({ c = "#8c5834", ...b }) => {
  const seed = b.seed ?? 1;
  const W = 1.0;
  const dark = tint(c, "#2a1420", 0.45);
  const shelf = [0.13, 0.56, 0.98, 1.4];
  const row = (k: number, from: number, to: number) => {
    const out: React.ReactNode[] = [];
    let x = from;
    for (let i = 0; i < 30; i++) {
      const h = (n: number) => hash(seed * 13 + k * 31 + i, n);
      const w = 0.026 + 0.005 * Math.floor(h(1) * 5);
      const H = 0.24 + 0.02 * Math.floor(h(2) * 5);
      if (x + w > to) break;
      const last = x + w + 0.1 > to && k % 2 === 0;
      out.push(<Book key={i} w={w} h={H} c={COVERS[Math.floor(h(3) * COVERS.length)]} label={h(4) > 0.45} p={[x + w / 2 + (last ? 0.012 : 0), shelf[k] + 0.0135, 0.015 + 0.012 * h(5)]} lean={last ? -0.16 : 0} />);
      x += w + (last ? 0.2 : 0.0015);
    }
    return out;
  };
  return (
    <Place {...b}>
      <M g={rbox(W + 0.03, 0.1, 0.34, 0.01)} c={dark} tex="wood" bump={1} p={[0, 0.05, 0]} />
      <M g={rbox(W + 0.05, 0.025, 0.36, 0.01)} c={c} tex="wood" p={[0, 0.112, 0]} />
      {Array.from({ length: 6 }, (_, i) => <M key={i} g={boxG(W / 6 - 0.004, 1.72, 0.014)} c={tint(dark, c, 0.3 * hash(seed, i))} tex="wood" bump={1.2} p={[-W / 2 + (W / 6) * (i + 0.5), 0.97, -0.145]} cast={false} />)}
      {[-1, 1].map((s) => (
        <group key={s}>
          <M g={rbox(0.034, 1.72, 0.3, 0.006)} c={c} tex="wood" bump={1.2} p={[s * (W / 2 - 0.017), 0.98, 0]} />
          <M g={rbox(0.055, 1.72, 0.022, 0.007)} c={tint(c, "#e8b070", 0.18)} tex="wood" bump={1} p={[s * (W / 2 - 0.022), 0.98, 0.152]} />
          <M g={plate("bksp", [[-0.05, -0.62], [0.05, -0.62], [0.05, 0.62], [-0.05, 0.62]], 0.01, 0.004, [])} c={tint(c, "#e8b070", 0.12)} tex="wood" p={[s * (W / 2 + 0.002), 1.0, 0]} r={[0, HP, 0]} />
        </group>
      ))}
      {shelf.map((y) => (
        <group key={y}>
          <M g={rbox(W - 0.07, 0.026, 0.285, 0.005)} c={c} tex="wood" bump={1.2} p={[0, y, 0]} />
          <M g={rbox(W - 0.1, 0.034, 0.016, 0.006)} c={tint(c, "#e8b070", 0.18)} tex="wood" p={[0, y - 0.002, 0.148]} />
        </group>
      ))}
      <M g={rbox(W + 0.02, 0.05, 0.33, 0.008)} c={c} tex="wood" p={[0, 1.84, 0]} />
      <M g={rbox(W + 0.07, 0.035, 0.37, 0.014)} c={tint(c, "#e8b070", 0.18)} tex="wood" p={[0, 1.88, 0]} />
      <M g={rbox(W + 0.12, 0.03, 0.41, 0.012)} c={c} tex="wood" p={[0, 1.911, 0]} />
      {row(0, -0.445, 0.05)}
      {row(1, -0.2, 0.44)}
      {row(2, -0.445, 0.16)}
      {row(3, -0.13, 0.44)}
      {/* a lidded basket */}
      <group position={[0.265, shelf[0] + 0.013, 0.02]}>
        <M g={rbox(0.32, 0.2, 0.22, 0.03)} c="#c99a5c" tex="weave" ts={2.4} bump={1.6} p={[0, 0.1, 0]} />
        <M g={rbox(0.336, 0.04, 0.236, 0.016)} c="#a87840" tex="weave" ts={2.4} bump={1.6} p={[0, 0.212, 0]} />
        <M g={tube("bkh", [[-0.04, 0.02, 0], [-0.035, 0, 0.018], [0.035, 0, 0.018], [0.04, 0.02, 0]], 0.006, 18)} c="#6a4424" p={[0, 0.12, 0.112]} />
      </group>
      {/* a glazed vase */}
      <group position={[-0.335, shelf[1] + 0.013, 0.02]}>
        <M g={lathe("bkv", [[0, 0], [0.045, 0], [0.05, 0.008], [0.082, 0.07], [0.088, 0.115], [0.07, 0.17], [0.036, 0.205], [0.03, 0.235], [0.044, 0.26], [0.038, 0.262], [0.026, 0.235], [0, 0.2]], 32)} c="#2f8f96" />
        <M g={ring(0.0885, 0.004)} c="#f0d890" p={[0, 0.115, 0]} r={[HP, 0, 0]} cast={false} />
        <M g={ring(0.0725, 0.003)} c="#f0d890" p={[0, 0.167, 0]} r={[HP, 0, 0]} cast={false} />
      </group>
      {/* a framed picture */}
      <group position={[0.325, shelf[2] + 0.014, 0.02]} rotation={[-0.16, -0.18, 0]}>
        <M g={plate("bkf", [[-0.095, 0], [0.095, 0], [0.095, 0.25], [-0.095, 0.25]], 0.02, 0.005, [[[-0.07, 0.025], [0.07, 0.025], [0.07, 0.225], [-0.07, 0.225]]])} c={BRASS} tex="metal" p={[0, 0, 0]} />
        <M g={boxG(0.15, 0.21, 0.004)} c="#9fd0e4" p={[0, 0.125, -0.004]} cast={false} />
        <M g={plate("bkhill", [[-0.07, 0.026], [0.07, 0.026], [0.07, 0.09], [0.03, 0.12], [-0.01, 0.085], [-0.04, 0.105], [-0.07, 0.08]], 0.002, 0)} c="#5a9a4c" p={[0, 0, 0]} cast={false} />
        <M g={cylG(0.017, 0.017, 0.002, 18)} c="#ffd860" p={[0.032, 0.178, 0]} r={[HP, 0, 0]} cast={false} />
      </group>
      {/* a trailing plant */}
      <group position={[-0.3, shelf[3] + 0.013, 0.03]}>
        <M g={lathe("bkp", [[0, 0], [0.05, 0], [0.068, 0.1], [0.078, 0.104], [0.078, 0.122], [0.066, 0.122], [0, 0.11]], 24)} c="#e8dcc8" tex="clay" bump={0.5} />
        {Array.from({ length: 6 }, (_, i) => {
          const h = (n: number) => hash(seed + i * 3, n + 60);
          const a = -0.9 + i * 0.36;
          const L = 0.1 + 0.2 * h(1);
          const out: V3[] = [[0, 0.115, 0], [Math.sin(a) * 0.07, 0.165, Math.cos(a) * 0.07], [Math.sin(a) * 0.12, 0.1, Math.cos(a) * 0.115 + 0.01], [Math.sin(a) * 0.125, 0.1 - L, Math.cos(a) * 0.12 + 0.015]];
          const cv = new THREE.CatmullRomCurve3(out.map((q) => new THREE.Vector3(...q)));
          return (
            <group key={i}>
              <M g={tube(`bkvine${seed}|${i}`, out, 0.0028, 22)} c="#3c7238" />
              {Array.from({ length: 8 }, (_, j) => {
                const q = cv.getPointAt(0.18 + (j / 7) * 0.8);
                return <M key={j} g={sphG(1, 10)} c={j % 2 ? "#5cab4a" : "#418a3e"} p={[q.x + (j % 2 ? 0.012 : -0.012), q.y, q.z + 0.006]} r={[0.5, a, j % 2 ? -0.7 : 0.7]} s={[0.017, 0.022, 0.004]} />;
              })}
            </group>
          );
        })}
      </group>
    </Place>
  );
};

// ------------------------------------------------------------------ globe
const LAND: [number, number][][] = [
  [[-166, 66], [-150, 71], [-125, 70], [-95, 72], [-82, 68], [-94, 59], [-80, 52], [-78, 62], [-65, 59], [-55, 52], [-66, 44], [-75, 38], [-81, 26], [-90, 30], [-97, 25], [-94, 17], [-87, 20], [-83, 9], [-92, 14], [-106, 21], [-117, 33], [-124, 42], [-131, 55], [-150, 60]],
  [[-78, 8], [-62, 11], [-50, 1], [-35, -7], [-39, -18], [-48, -27], [-58, -37], [-66, -45], [-70, -54], [-74, -46], [-71, -20], [-81, -5]],
  [[-17, 15], [-10, 30], [-5, 35], [10, 37], [20, 32], [32, 31], [43, 12], [51, 11], [40, -4], [40, -15], [33, -26], [20, -35], [13, -20], [9, 0], [6, 5], [-8, 5]],
  [[-9, 37], [-9, 43], [0, 46], [-3, 49], [8, 55], [6, 60], [14, 68], [28, 71], [45, 67], [70, 73], [105, 77], [140, 73], [178, 68], [163, 60], [157, 52], [142, 58], [135, 45], [127, 38], [121, 37], [122, 28], [109, 20], [104, 10], [99, 10], [94, 18], [80, 14], [77, 8], [71, 21], [57, 26], [56, 18], [43, 13], [35, 30], [28, 37], [22, 38], [13, 45], [18, 40], [8, 44], [0, 39]],
  [[114, -22], [130, -12], [137, -16], [142, -11], [153, -27], [147, -38], [136, -34], [117, -35]],
  [[-55, 60], [-22, 71], [-20, 81], [-55, 82], [-70, 77], [-52, 68]],
  [[130, 32], [140, 36], [142, 43], [138, 37]],
  [[96, 5], [105, -5], [118, -8], [118, 5], [109, 1]],
  [[44, -16], [50, -15], [47, -25], [43, -23]],
  [[-5, 50], [1, 52], [-3, 58], [-6, 56]],
];
const drawMap = (g: CanvasRenderingContext2D, W: number, H: number) => {
  const X = (lon: number) => ((lon + 180) / 360) * W;
  const Y = (lat: number) => ((90 - lat) / 180) * H;
  const sea = g.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, "#3d8ec4"); sea.addColorStop(0.5, "#2b74b8"); sea.addColorStop(1, "#3d8ec4");
  g.fillStyle = sea;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(230,245,255,0.30)";
  g.lineWidth = 2.5;
  for (let l = -180; l < 180; l += 20) { g.beginPath(); g.moveTo(X(l), 0); g.lineTo(X(l), H); g.stroke(); }
  for (let l = -80; l <= 80; l += 20) { g.beginPath(); g.moveTo(0, Y(l)); g.lineTo(W, Y(l)); g.stroke(); }
  const path = (pts: [number, number][]) => {
    g.beginPath();
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const [a, b] = [pts[i], pts[(i + 1) % n]];
      const m: [number, number] = [(X(a[0]) + X(b[0])) / 2, (Y(a[1]) + Y(b[1])) / 2];
      if (i === 0) { const z = pts[n - 1]; g.moveTo((X(z[0]) + X(a[0])) / 2, (Y(z[1]) + Y(a[1])) / 2); }
      g.quadraticCurveTo(X(a[0]), Y(a[1]), m[0], m[1]);
    }
    g.closePath();
  };
  g.lineJoin = "round";
  LAND.forEach((pts) => { path(pts); g.strokeStyle = "rgba(150,215,240,0.75)"; g.lineWidth = 26; g.stroke(); });
  LAND.forEach((pts, k) => {
    path(pts);
    g.save();
    g.clip();
    g.fillStyle = "#6fa044";
    g.fillRect(0, 0, W, H);
    const blot = (lon: number, lat: number, rx: number, ry: number, col: string) => {
      // a ragged patch: many small ellipses scattered inside the big one
      g.fillStyle = col;
      for (let i = 0; i < 26; i++) {
        const [a, q] = [hash(lon + i, lat) * 7, 0.86 * Math.sqrt(hash(lat + i, lon + 3))];
        const s = 0.2 + 0.2 * hash(i, lon + lat);
        g.beginPath(); g.ellipse(X(lon + Math.cos(a) * q * rx), Y(lat + Math.sin(a) * q * ry), (rx * s * W) / 360 + 7, (ry * s * H) / 180 + 5, 0, 0, 7); g.fill();
      }
    };
    blot(5, 22, 34, 9, "#dfb866"); blot(48, 26, 20, 9, "#dfb866"); blot(95, 42, 22, 6, "#d0b060"); blot(132, -25, 13, 6, "#d8a650"); blot(-110, 37, 9, 8, "#cfae5c"); blot(22, -23, 8, 6, "#d8b860");
    blot(-60, -5, 14, 9, "#3f8038"); blot(20, 0, 12, 7, "#3f8038"); blot(108, 60, 60, 7, "#4c8a48"); blot(-100, 56, 34, 6, "#4c8a48");
    blot(-70, -25, 3, 26, "#9a7448"); blot(86, 32, 12, 4, "#a8865c"); blot(-114, 48, 4, 12, "#9a7448");
    if (k === 5) { g.fillStyle = "#f6f8fa"; g.fillRect(0, 0, W, H); }
    g.fillStyle = "#f2f6fa"; g.fillRect(0, 0, W, Y(74));
    g.restore();
    path(pts); g.strokeStyle = "#3a4a2a"; g.lineWidth = 4; g.stroke();
  });
  g.fillStyle = "#f4f8fc";
  g.beginPath(); g.moveTo(0, H);
  for (let i = 0; i <= 36; i++) g.lineTo((i / 36) * W, Y(-74 + 4 * Math.sin(i * 1.05) * Math.sin(i * 0.4)));
  g.lineTo(W, H); g.closePath(); g.fill();
};
/** a desk globe, 0.62 m: a painted world map, a full brass meridian with degree marks, a turned stand. `spin` turns it */
export const HeroGlobe: React.FC<PropBase & { spin?: number }> = ({ spin = 0, ...b }) => {
  const r = 0.2;
  const mapped = toonMaterial({ color: "#ffffff", map: canvasTex("heroGlobe", 2048, 1024, drawMap) });
  return (
    <Place {...b}>
      <M g={lathe("hgbase", [[0, 0], [0.135, 0], [0.14, 0.006], [0.14, 0.018], [0.128, 0.026], [0.112, 0.03], [0.1, 0.044], [0.06, 0.056], [0.034, 0.066], [0.024, 0.08], [0.034, 0.094], [0.034, 0.102], [0.02, 0.112], [0.016, 0.128], [0.022, 0.14], [0, 0.142]], 40)} c="#7a4526" tex="wood" bump={0.9} />
      <M g={ring(0.129, 0.004)} c={BRASS} p={[0, 0.027, 0]} r={[HP, 0, 0]} cast={false} />
      <group position={[0, 0.145 + 0.026 + r, 0]}>
        <M g={cylG(0.016, 0.02, 0.028, 16)} c={BRASS} tex="metal" p={[0, -r - 0.026, 0]} />
        <group rotation={[0, 0.62, 0]}>
          <group rotation={[0, 0, -0.41]}>
            <M g={geom("hgmer", () => { const s = new THREE.Shape(); s.absarc(0, 0, r + 0.022, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, r + 0.007, 0, Math.PI * 2, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: 0.009, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 48 }).translate(0, 0, -0.0045); })} c={BRASS} tex="metal" bump={0.3} />
            <M g={merged("hgticks", () => around(36, (a, i) => ({ g: boxG(i % 3 ? 0.005 : 0.009, 0.0016, 0.0145), p: [Math.cos(a) * (r + 0.0145), Math.sin(a) * (r + 0.0145), 0], r: [0, 0, a] })))} c="#5a3a18" cast={false} ink={false} />
            {[1, -1].map((s) => <M key={s} g={lathe("hgpin", [[0, 0], [0.009, 0], [0.009, 0.008], [0.013, 0.012], [0.013, 0.02], [0.005, 0.027], [0, 0.028]], 16)} c={BRASS} tex="metal" p={[0, s * (r + 0.02), 0]} r={[s > 0 ? 0 : Math.PI, 0, 0]} />)}
            <mesh geometry={sphG(r, 56)} material={mapped} rotation={[0, spin, 0]} castShadow receiveShadow />
          </group>
        </group>
      </group>
    </Place>
  );
};

// ------------------------------------------------------------------ monstera
/** a split leaf: a curved, folded blade whose edge is cut by slanted slots (metres, stem end at the origin, tip along +y) */
const splitLeaf = (L: number, cut: number) =>
  geom(`hleaf${L}|${cut}`, () => {
    const rows = 90;
    const cols = 12;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const v = i / rows;
      const heart = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.62)), 0.75) * 0.44;
      const n = v * 6.2 - 0.6;
      const f = n - Math.floor(n);
      const slot = v > 0.13 && v < 0.86 ? Math.max(0, 1 - Math.abs(f - 0.5) / 0.13) : 0;
      const w = heart * (1 - cut * Math.min(1, slot * 1.6));
      for (let j = 0; j <= cols; j++) {
        const u = (j / cols) * 2 - 1;
        const x = u * w * L;
        const ax = Math.abs(x);
        const y = v * L - 0.12 * L * Math.max(0, 1 - v * 4) * Math.pow(Math.abs(u), 1.5) + ax * 0.42;
        const z = ax * 0.34 - (ax * ax) / (L * 0.62) - v * v * L * 0.34;
        pos.push(x, y, z);
        uv.push(j / cols, v);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j; idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
/** a monstera, ~0.85 m, in a ribbed glazed pot on a wooden stand */
export const HeroPlant: React.FC<PropBase & { pot?: string; leaf?: string; stand?: boolean }> = ({ pot = "#e8e0d0", leaf = "#2f7d42", stand = true, ...b }) => {
  const seed = b.seed ?? 1;
  const Y = stand ? 0.1 : 0;
  return (
    <Place {...b}>
      {stand ? (
        <group>
          {[0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 2 + 0.5; return <M key={i} g={cylG(0.012, 0.009, 0.25, 12)} c="#a86a38" tex="wood" p={[Math.sin(a) * 0.158, 0.122, Math.cos(a) * 0.158]} r={[Math.cos(a) * -0.08, 0, Math.sin(a) * 0.08]} />; })}
          {[0.5, 0.5 + HP].map((a) => <M key={a} g={rbox(0.31, 0.02, 0.024, 0.005)} c="#a86a38" tex="wood" p={[0, 0.088 + (a > 1 ? 0.003 : 0), 0]} r={[0, a - HP, 0]} />)}
        </group>
      ) : null}
      <group position={[0, Y, 0]}>
        <M g={geom("hppot", () => {
          const g = new THREE.LatheGeometry(([[0, 0], [0.098, 0], [0.106, 0.008], [0.122, 0.08], [0.134, 0.16], [0.14, 0.215], [0.149, 0.222], [0.151, 0.232], [0.151, 0.25], [0.146, 0.256], [0.136, 0.254], [0.132, 0.225], [0, 0.222]] as [number, number][]).map(([r, y]) => new THREE.Vector2(r, y)), 144);
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const R = Math.hypot(x, z); if (y > 0.004 && y < 0.219 && R > 0.1) { const k = 1 - 0.028 * Math.pow(Math.abs(Math.sin(Math.atan2(x, z) * 12)), 3); p.setX(i, x * k); p.setZ(i, z * k); } }
          g.computeVertexNormals();
          return g;
        })} c={pot} tex="clay" bump={0.3} />
        <M g={cylG(0.134, 0.134, 0.012, 32)} c="#46301f" tex="sand" bump={1.4} p={[0, 0.236, 0]} cast={false} />
        <M g={merged(`hpsoil${seed}`, () => Array.from({ length: 34 }, (_, i) => { const a = hash(seed, i) * 7; const R = 0.125 * Math.sqrt(hash(seed, i + 50)); return { g: sphG(0.009, 7), p: [Math.sin(a) * R, 0.243, Math.cos(a) * R] as V3, s: [1, 0.6, 0.8] as V3 }; }))} c="#6a4a32" cast={false} />
        {Array.from({ length: 10 }, (_, i) => {
          const h = (n: number) => hash(seed * 5 + i, n);
          const a = i * 2.399 + 0.5;
          const inner = i / 9;
          const reach = 0.2 - 0.15 * inner + 0.03 * h(1);
          const H = 0.36 + 0.24 * inner + 0.04 * h(2);
          const L = 0.25 + 0.05 * h(3) - 0.09 * inner;
          const tip: V3 = [Math.sin(a) * reach, H, Math.cos(a) * reach];
          return (
            <group key={i}>
              <M g={tube(`hpst${seed}|${i}`, [[Math.sin(a) * 0.025, 0.235, Math.cos(a) * 0.025], [Math.sin(a) * reach * 0.35, 0.235 + (H - 0.235) * 0.6, Math.cos(a) * reach * 0.35], tip], 0.0062, 22)} c="#5a9a48" />
              <group position={tip} rotation={[0, a, 0]}>
                <group rotation={[0.95 - 0.3 * inner + 0.2 * h(4), 0, (h(5) - 0.5) * 0.5]}>
                  <M g={splitLeaf(Number(L.toFixed(2)), i > 8 ? 0.3 : 0.62)} c={tint(leaf, i % 3 ? "#58ac4e" : "#1f6240", 0.45 * h(6) + (i > 7 ? 0.4 : 0))} side={THREE.DoubleSide} />
                  <M g={tube(`hprib${L.toFixed(2)}`, [0, 0.25, 0.5, 0.75, 0.97].map((v) => [0, v * L, -v * v * L * 0.34 + 0.0015] as V3), 0.0028, 20)} c="#a8d480" cast={false} ink={false} />
                </group>
              </group>
            </group>
          );
        })}
      </group>
    </Place>
  );
};

// ------------------------------------------------------------------ desk lamp
/** a balanced-arm desk lamp, 0.55 m, shade pointing -x: weighted base, twin rods, springs, joint knobs, a cable */
export const HeroDeskLamp: React.FC<PropBase & { on?: number; c?: string; light?: boolean }> = ({ on = 1, c = "#d8452c", light = true, ...b }) => {
  const J0: V3 = [0, 0.075, 0];
  const J1: V3 = [0.15, 0.3, 0];
  const J2: V3 = [-0.07, 0.48, 0];
  const arm = (k: string, a: V3, q: V3, n: number) => {
    const d = [q[0] - a[0], q[1] - a[1]];
    const L = Math.hypot(d[0], d[1]);
    const rot: V3 = [0, 0, Math.atan2(d[1], d[0]) - HP];
    return (
      <group key={k} position={a} rotation={rot}>
        {[0.017, -0.017].map((z) => <M key={z} g={cylG(0.0055, 0.0055, L, 12)} c="#d4d8e0" tex="metal" bump={0.2} p={[0, L / 2, z]} />)}
        <M g={tube(`hdspr${k}`, Array.from({ length: n * 8 + 1 }, (_, i) => { const u = i / (n * 8); return [Math.cos(u * n * Math.PI * 2) * 0.0085, L * 0.13 + u * L * 0.42, Math.sin(u * n * Math.PI * 2) * 0.0085] as V3; }), 0.0018, n * 14)} c="#8c929e" />
        <M g={cylG(0.002, 0.002, L * 0.4, 6)} c="#8c929e" p={[0, L * 0.74, 0]} />
      </group>
    );
  };
  return (
    <Place {...b}>
      <M g={lathe("hdbase", [[0, 0], [0.112, 0], [0.118, 0.005], [0.118, 0.014], [0.11, 0.022], [0.07, 0.032], [0.034, 0.038], [0.024, 0.046], [0.022, 0.064], [0, 0.066]], 44)} c={c} />
      <M g={ring(0.1165, 0.003)} c={tint(c, "#1a0a14", 0.4)} p={[0, 0.005, 0]} r={[HP, 0, 0]} cast={false} />
      {arm("a", J0, J1, 13)}
      {arm("b", J1, J2, 13)}
      {[J0, J1, J2].map((q, i) => (
        <group key={i} position={q}>
          <M g={cylG(0.021, 0.021, 0.026, 20)} c={c} r={[HP, 0, 0]} />
          <M g={cylG(0.015, 0.015, 0.056, 18)} c="#d4d8e0" tex="metal" r={[HP, 0, 0]} />
          <M g={cylG(0.0125, 0.0145, 0.014, 8)} c="#2a2a32" p={[0, 0, 0.034]} r={[HP, 0, 0]} />
        </group>
      ))}
      <group position={J2} rotation={[0, 0, -0.62]}>
        <M g={smoothLathe("hdshade", [[0.019, 0.03], [0.026, 0.026], [0.0265, 0], [0.027, -0.03], [0.036, -0.045], [0.062, -0.068], [0.086, -0.106], [0.1, -0.153], [0.104, -0.158], [0.1, -0.161], [0.095, -0.153], [0.081, -0.11], [0.058, -0.075], [0.026, -0.05]], 52, 70)} c={c} side={THREE.DoubleSide} />
        <M g={lathe("hdcap", [[0, 0.044], [0.012, 0.043], [0.02, 0.036], [0.02, 0.028], [0, 0.028]], 24)} c="#d4d8e0" tex="metal" />
        <M g={merged("hdvent", () => around(10, (a) => ({ g: boxG(0.004, 0.024, 0.003), p: [Math.sin(a) * 0.0272, 0, Math.cos(a) * 0.0272], r: [0, a, 0] })))} c="#2a1218" cast={false} ink={false} />
        <mesh geometry={lathe("hdbulb", [[0, -0.146], [0.022, -0.14], [0.034, -0.122], [0.034, -0.106], [0.02, -0.078], [0.014, -0.06], [0, -0.058]], 24)} material={coreMat("#ffe6a8", 0.6 + 0.6 * on)} />
      </group>
      <M g={tube("hdcable", [[0.108, 0.008, -0.02], [0.17, 0.005, -0.05], [0.2, 0.005, -0.12], [0.14, 0.005, -0.18], [0.2, 0.005, -0.25], [0.34, 0.005, -0.27]], 0.0045, 60)} c="#2a2a32" />
      {light && on > 0 ? <pointLight position={[J2[0] - 0.12, J2[1] - 0.17, 0]} color="#ffc070" intensity={0.9 * on} distance={3} decay={2} /> : null}
    </Place>
  );
};

// ------------------------------------------------------------------ alarm clock
const drawDial = (g: CanvasRenderingContext2D, W: number) => {
  const C = W / 2;
  g.fillStyle = "#fbf3de"; g.fillRect(0, 0, W, W);
  g.strokeStyle = "#e2d2a8"; g.lineWidth = W * 0.012; g.beginPath(); g.arc(C, C, W * 0.29, 0, 7); g.stroke();
  g.strokeStyle = "#2a1c24";
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const L = i % 5 ? 0.018 : 0.036; g.lineWidth = W * (i % 5 ? 0.005 : 0.012); g.beginPath(); g.moveTo(C + Math.sin(a) * W * 0.465, C - Math.cos(a) * W * 0.465); g.lineTo(C + Math.sin(a) * W * (0.465 - L), C - Math.cos(a) * W * (0.465 - L)); g.stroke(); }
  g.fillStyle = "#2a1c24"; g.font = `800 ${W * 0.105}px Poppins`; g.textAlign = "center"; g.textBaseline = "middle";
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillText(String(i), C + Math.sin(a) * W * 0.365, C - Math.cos(a) * W * 0.365 + W * 0.008); }
};
/** a twin-bell alarm clock, 0.3 m, dial to +z, hands showing `hour` (0-12). `ring` -1..1 swings the hammer (drive it with t) */
export const HeroAlarmClock: React.FC<PropBase & { hour?: number; c?: string; ringing?: number }> = ({ hour = 7, c = "#2e9c8e", ringing = 0, ...b }) => {
  const R = 0.1;
  const Y = 0.128;
  const ha = (hour / 12) * Math.PI * 2;
  const ma = (hour % 1) * Math.PI * 2;
  const hand = (a: number, w: number, L: number, z: number, col: string) => <M g={plate(`hah${w}`, [[-w * 0.5, -L * 0.18], [w * 0.5, -L * 0.18], [w, L * 0.6], [0, L], [-w, L * 0.6]], 0.003, 0.0006)} c={col} p={[0, 0, z]} r={[0, 0, -a]} cast={false} />;
  return (
    <Place {...b}>
      <group position={[0, Y, 0]}>
        <group rotation={[HP, 0, 0]}>
          <M g={lathe("habody", [[0, -0.045], [0.07, -0.045], [0.09, -0.036], [R, -0.018], [R, 0.026], [0.097, 0.03]], 52)} c={c} />
          <M g={lathe("habez", [[0.097, 0.024], [0.1065, 0.026], [0.108, 0.034], [0.103, 0.043], [0.093, 0.044], [0.089, 0.036], [0.089, 0.028]], 52)} c={BRASS} tex="metal" bump={0.2} side={THREE.DoubleSide} />
        </group>
        <mesh geometry={geom("hadial", () => new THREE.CircleGeometry(0.0905, 48))} material={toonMaterial({ color: "#ffffff", map: canvasTex("heroDial", 1024, 1024, drawDial) })} position={[0, 0, 0.03]} receiveShadow />
        {hand(ha, 0.0052, 0.045, 0.034, "#1e1418")}
        {hand(ma, 0.004, 0.068, 0.0375, "#1e1418")}
        <M g={cylG(0.0062, 0.0062, 0.006, 16)} c="#d8402a" p={[0, 0, 0.041]} r={[HP, 0, 0]} cast={false} />
        {[1, -1].map((s) => (
          <group key={s}>
            <group rotation={[0, 0, -s * 0.56]}>
              <M g={cylG(0.0045, 0.0045, 0.032, 10)} c={BRASS} tex="metal" p={[0, R + 0.012, 0]} />
              <M g={smoothLathe("habell", [[0.0505, 0], [0.0528, 0.002], [0.0515, 0.012], [0.046, 0.024], [0.036, 0.0345], [0.02, 0.0415], [0, 0.0435]])} c={BRASS} tex="metal" bump={0.2} p={[0, R + 0.021, 0]} side={THREE.DoubleSide} />
              <M g={sphG(0.0075, 14)} c={BRASS} p={[0, R + 0.068, 0]} />
            </group>
            <group rotation={[0, 0, Math.PI + s * 0.62]}>
              <M g={lathe("haleg", [[0, 0.09], [0.013, 0.09], [0.011, 0.11], [0.0065, 0.14], [0.0085, 0.15], [0, 0.157]], 18)} c={BRASS} tex="metal" />
            </group>
          </group>
        ))}
        <group rotation={[0, 0, ringing * 0.16]}>
          <M g={cylG(0.003, 0.003, 0.05, 8)} c="#5a5e6a" p={[0, R + 0.022, 0]} />
          <M g={rbox(0.03, 0.013, 0.013, 0.006)} c="#5a5e6a" p={[0, R + 0.05, 0]} />
        </group>
        <M g={tube("hahandle", [[-0.071, R + 0.047, 0], [-0.062, R + 0.082, 0], [-0.03, R + 0.104, 0], [0.03, R + 0.104, 0], [0.062, R + 0.082, 0], [0.071, R + 0.047, 0]], 0.0045, 48)} c={BRASS} tex="metal" />
      </group>
    </Place>
  );
};
