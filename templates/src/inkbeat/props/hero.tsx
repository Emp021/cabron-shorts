// Hero props, outdoors: the detailed versions for close-ups (within ~4 m of the lens). Real size, standing on y = 0, same
// facing as the light props in farm.tsx / street.tsx, which stay the right choice for backgrounds and crowds of props.
import React from "react";
import * as THREE from "three";
import { boxG, coreMat, cylG, Label, M, sphG } from "../core/kit";
import { toonMaterial } from "../mat/materials";
import type { V3 } from "../types";
import { around, merged, plate, ring, smoothLathe, tint, tube } from "./hero-kit";
import { geom, hash, lathe, Place, rbox } from "./shared";
import type { PropBase } from "./shared";

const HP = Math.PI / 2;

// ------------------------------------------------------------------ barrel
const bulge = (y: number) => 0.285 + 0.055 * Math.sin((y / 0.9) * Math.PI);
/** one curved stave: a closed profile turned through a slice of the circle */
const staveG = (n: number) =>
  geom(`hstave${n}`, () => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) pts.push([bulge((i / 12) * 0.9) - (i === 0 || i === 12 ? 0.008 : 0), (i / 12) * 0.9]);
    for (let i = 12; i >= 0; i--) pts.push([bulge((i / 12) * 0.9) - 0.03, (i / 12) * 0.9]);
    const a = (Math.PI * 2) / n;
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 4, 0, a * 0.965);
    // the grain runs up the stave: metres along u, and its own strip of the tile per stave comes from the texture offset below
    const [uv, p] = [g.attributes.uv, g.attributes.position];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i) / 1.4, (uv.getX(i) * a * 0.33) / 1.4);
    return g;
  });
/** a barrel, 0.9 m: separate staves, riveted iron hoops, a sunk plank lid and a wooden tap on +z */
export const HeroBarrel: React.FC<PropBase & { c?: string; tap?: boolean }> = ({ c = "#b06a34", tap = true, ...b }) => {
  const N = 20;
  const seed = b.seed ?? 1;
  const strip = (x0: number, x1: number, R: number): [number, number][] => {
    const up = Array.from({ length: 7 }, (_, i) => x0 + ((x1 - x0) * i) / 6);
    const y = (x: number) => Math.sqrt(Math.max(0.0004, R * R - x * x));
    return [...up.map((x) => [x, y(x)] as [number, number]), ...up.reverse().map((x) => [x, -y(x)] as [number, number])];
  };
  return (
    <Place {...b}>
      <M g={lathe("hbIn", [[0, 0.03], ...Array.from({ length: 9 }, (_, i) => [bulge(0.03 + i * 0.1) - 0.018, 0.03 + i * 0.1] as [number, number]), [0, 0.835]])} c="#3a2018" cast={false} />
      {Array.from({ length: N }, (_, i) => (
        <mesh key={i} geometry={staveG(N)} material={toonMaterial({ color: tint(c, i % 3 ? "#7a3f1e" : "#d89a58", 0.15 + 0.5 * hash(seed, i)), tex: "wood", mapping: "uv", bump: 0.9, side: THREE.DoubleSide })} rotation={[0, (i / N) * Math.PI * 2, 0]} castShadow receiveShadow />
      ))}
      {[[0.03, 0.05], [0.2, 0.042], [0.66, 0.042], [0.82, 0.05]].map(([y, h]) => (
        <group key={y}>
          <M g={lathe(`hhoop${y}`, [[bulge(y) - 0.004, y], [bulge(y) + 0.006, y + 0.002], [bulge(y + h) + 0.006, y + h - 0.002], [bulge(y + h) - 0.004, y + h]], 56)} c="#565a66" tex="metal" bump={0.5} side={THREE.DoubleSide} />
          <M g={merged(`hriv${y}`, () => [0.35, 0.47].flatMap((a) => [0.28, 0.72].map((k) => ({ g: sphG(0.0075, 8), p: [Math.sin(a) * (bulge(y + h * k) + 0.006), y + h * k, Math.cos(a) * (bulge(y + h * k) + 0.006)] as V3 }))))} c="#8b909c" cast={false} />
        </group>
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <M key={`l${i}`} g={plate(`hlid${i}`, strip(-0.25 + i * 0.1 + 0.002, -0.15 + i * 0.1 - 0.002, 0.252), 0.02, 0.003)} c={tint(c, "#e0a060", 0.25 + 0.3 * hash(seed, i + 40))} tex="wood" bump={1.1} p={[0, 0.852, 0]} r={[-HP, 0, 0.3]} />
      ))}
      <M g={cylG(0.026, 0.022, 0.03, 16)} c="#6e4020" tex="wood" p={[0.1, 0.872, 0.07]} />
      {tap ? (
        <group position={[0, 0.13, bulge(0.13)]}>
          <M g={lathe("htap", [[0, -0.02], [0.026, -0.02], [0.026, 0.02], [0.017, 0.03], [0.017, 0.085], [0.024, 0.092], [0.024, 0.12], [0.014, 0.13], [0, 0.13]], 18)} c="#d29a58" tex="wood" bump={0.8} r={[HP, 0, 0]} />
          <M g={cylG(0.011, 0.013, 0.05, 12)} c="#d29a58" tex="wood" p={[0, -0.036, 0.106]} />
          <M g={cylG(0.009, 0.009, 0.06, 10)} c="#8a5228" p={[0, 0.045, 0.106]} />
          <M g={rbox(0.07, 0.018, 0.018, 0.008)} c="#8a5228" tex="wood" p={[0, 0.078, 0.106]} />
        </group>
      ) : null}
    </Place>
  );
};

// ------------------------------------------------------------------ crate of apples
const appleG = () => smoothLathe("happle", [[0, 0.01], [0.012, 0.002], [0.025, 0.004], [0.036, 0.016], [0.042, 0.036], [0.04, 0.052], [0.031, 0.065], [0.019, 0.069], [0.008, 0.063], [0, 0.055]], 32, 26);
/** an open slatted crate, 0.62 × 0.4 × 0.44 m, nailed corners, rope handles, heaped with apples (`full`) */
export const HeroCrate: React.FC<PropBase & { c?: string; full?: boolean; fruit?: string }> = ({ c = "#c08a4e", full = true, fruit = "#cf2f26", ...b }) => {
  const seed = b.seed ?? 1;
  const [W, H, D] = [0.62, 0.36, 0.44];
  const col = (i: number) => tint(c, i % 2 ? "#7a4a24" : "#ecc48a", 0.15 + 0.4 * hash(seed, i));
  const ys = [0.055, 0.155, 0.255, 0.345];
  return (
    <Place {...b}>
      <M g={rbox(W - 0.02, 0.02, D - 0.02, 0.004)} c="#8a5a32" tex="wood" p={[0, 0.02, 0]} />
      {[1, -1].flatMap((sx) => [1, -1].map((sz) => <M key={`${sx}${sz}`} g={rbox(0.04, H + 0.03, 0.04, 0.006)} c="#94602f" tex="wood" bump={1.1} p={[sx * (W / 2 - 0.036), (H + 0.03) / 2 + 0.005, sz * (D / 2 - 0.036)]} />))}
      {ys.map((y, k) => (
        <group key={y}>
          {[1, -1].map((s) => <M key={s} g={rbox(W, 0.082, 0.015, 0.004)} c={col(k * 4 + s + 1)} tex="wood" bump={1.2} p={[0, y, s * (D / 2 - 0.008)]} r={[0, 0, (hash(seed + k, s + 3) - 0.5) * 0.02]} />)}
          {[1, -1].map((s) => (<M key={`x${s}`} g={rbox(0.015, 0.082, D - 0.034, 0.004)} c={col(k * 4 + s + 20)} tex="wood" bump={1.2} p={[s * (W / 2 - 0.008), y, 0]} />))}
        </group>
      ))}
      <M g={merged("hcnail", () => ys.flatMap((y) => [1, -1].flatMap((sx) => [1, -1].flatMap((sz) => [-0.02, 0.02].map((dy) => ({ g: sphG(0.0055, 8), p: [sx * (W / 2 - 0.034 + dy * 0.3), y + dy, sz * (D / 2)] as V3, s: [1, 1, 0.5] as V3 }))))))} c="#3c3a42" cast={false} />
      {[1, -1].map((s) => <M key={`r${s}`} g={tube(`hrope${s}`, [[s * (W / 2 - 0.004), 0.268, 0.09], [s * (W / 2 + 0.022), 0.262, 0.088], [s * (W / 2 + 0.03), 0.222, 0.06], [s * (W / 2 + 0.032), 0.2, 0], [s * (W / 2 + 0.03), 0.222, -0.06], [s * (W / 2 + 0.022), 0.262, -0.088], [s * (W / 2 - 0.004), 0.268, -0.09]], 0.0105)} c="#d8bd84" tex="weave" ts={3} />)}
      {full
        ? Array.from({ length: 41 }, (_, i) => {
            const top = i >= 30;
            const [cx, cz] = top ? [(i - 30) % 4, Math.floor((i - 30) / 4)] : [i % 6, Math.floor(i / 6)];
            const x = top ? -0.125 + cx * 0.083 + (cz % 2) * 0.025 : -0.2 + cx * 0.08;
            const z = top ? -0.075 + cz * 0.075 : -0.138 + cz * 0.069;
            const mound = 0.05 * (1 - (x * x) / 0.09) * (1 - (z * z) / 0.05);
            const h = (k: number) => hash(seed * 7 + i, k);
            return (
              <group key={i} position={[x + (h(1) - 0.5) * 0.012, (top ? 0.375 : 0.315) + mound * (top ? 0.75 : 1), z + (h(2) - 0.5) * 0.012]} rotation={[(h(3) - 0.5) * 0.9, h(4) * 6, (h(5) - 0.5) * 0.9]} scale={1.08 + 0.12 * h(6)}>
                <M g={appleG()} c={tint(fruit, h(7) > 0.75 ? "#e8b23a" : "#8e1a1e", h(7) > 0.75 ? 0.6 : 0.35 * h(8))} />
                <M g={tube("hstem", [[0, 0.056, 0], [0.002, 0.072, 0], [0.007, 0.086, 0]], 0.0022, 8)} c="#4a3020" cast={false} />
                {h(9) > 0.62 ? <M g={sphG(1, 10)} c="#5c9a3c" p={[0.02, 0.082, 0]} r={[0.2, 0, 0.35]} s={[0.019, 0.002, 0.009]} cast={false} /> : null}
              </group>
            );
          })
        : null}
    </Place>
  );
};

// ------------------------------------------------------------------ fire hydrant
/** a fire hydrant, 0.72 m: flanges with bolts, ribbed bonnet, three capped nozzles with nuts and chains */
export const HeroHydrant: React.FC<PropBase & { c?: string; cap?: string }> = ({ c = "#c9271c", cap = "#e9b93c", ...b }) => {
  const capG = (r: number) => lathe(`hcap${r}`, [[0, 0], [r, 0], [r, 0.02], [r * 1.14, 0.024], [r * 1.14, 0.052], [r * 1.04, 0.06], [r * 0.6, 0.07], [0, 0.072]], 28);
  const nozzle = (r: number, yaw: number, y: number) => (
    <group key={yaw} position={[0, y, 0]} rotation={[0, yaw, 0]}>
      <group position={[0, 0, 0.1]} rotation={[HP, 0, 0]}>
        <M g={lathe(`hnoz${r}`, [[r * 1.1, -0.02], [r * 1.1, 0.008], [r * 0.92, 0.014], [r * 0.92, 0.03]], 28)} c={c} tex="paint" bump={0.5} side={THREE.DoubleSide} />
        <group position={[0, 0.024, 0]}>
          <M g={capG(r)} c={cap} tex="paint" bump={0.5} />
          <M g={merged(`hrib${r}`, () => around(10, (a) => ({ g: boxG(0.008, 0.024, 0.008), p: [Math.sin(a) * r * 1.14, 0.038, Math.cos(a) * r * 1.14], r: [0, a, 0] })))} c={cap} />
          <M g={cylG(0.016, 0.018, 0.03, 5)} c="#c8952a" p={[0, 0.085, 0]} />
        </group>
      </group>
    </group>
  );
  const chain = (side: 1 | -1) =>
    merged(`hchain${side}`, () => {
      const cv = new THREE.CatmullRomCurve3(([[side * 0.055, 0.445, 0.098], [side * 0.1, 0.35, 0.118], [side * 0.145, 0.315, 0.085], [side * 0.17, 0.355, 0.05]] as V3[]).map((p) => new THREE.Vector3(...p)));
      return Array.from({ length: 13 }, (_, i) => {
        const p = cv.getPointAt(i / 12);
        const d = cv.getTangentAt(i / 12);
        const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i % 2 ? 0 : HP)));
        return { g: ring(0.0085, 0.0026), p: [p.x, p.y, p.z] as V3, r: [e.x, e.y, e.z] as V3, s: [0.8, 1.35, 1] as V3 };
      });
    });
  return (
    <Place {...b}>
      <M
        g={lathe("hhyd", [[0, 0], [0.168, 0], [0.172, 0.006], [0.172, 0.034], [0.166, 0.04], [0.128, 0.046], [0.116, 0.062], [0.112, 0.09], [0.11, 0.2], [0.114, 0.215], [0.114, 0.23], [0.11, 0.245], [0.11, 0.43], [0.116, 0.448], [0.148, 0.455], [0.152, 0.461], [0.152, 0.484], [0.146, 0.49], [0.128, 0.495], [0.126, 0.515], [0.118, 0.555], [0.1, 0.595], [0.072, 0.626], [0.042, 0.642], [0.038, 0.66], [0, 0.662]], 44)}
        c={c} tex="paint" bump={0.5}
      />
      <M g={merged("hdomerib", () => around(8, (a) => ({ g: tube("hdr", [[0, 0.5, 0.127], [0, 0.555, 0.119], [0, 0.596, 0.1], [0, 0.628, 0.072]], 0.006, 14), r: [0, a, 0] })))} c={c} tex="paint" bump={0.5} />
      <M g={cylG(0.024, 0.027, 0.05, 5)} c={cap} p={[0, 0.685, 0]} />
      <M g={merged("hbolt", () => [...around(8, (a) => ({ g: cylG(0.012, 0.012, 0.016, 6), p: [Math.sin(a + 0.2) * 0.147, 0.048, Math.cos(a + 0.2) * 0.147] })), ...around(8, (a) => ({ g: cylG(0.009, 0.009, 0.014, 6), p: [Math.sin(a + 0.2) * 0.139, 0.496, Math.cos(a + 0.2) * 0.139] }))])} c={cap} />
      {nozzle(0.062, 0, 0.335)}
      {nozzle(0.044, HP, 0.36)}
      {nozzle(0.044, -HP, 0.36)}
      <M g={chain(1)} c="#9aa0ac" cast={false} />
      <M g={chain(-1)} c="#9aa0ac" cast={false} />
    </Place>
  );
};

// ------------------------------------------------------------------ street lantern
/** a cast-iron street lantern, 3.5 m: stepped base, fluted post, ladder bar, a four-pane lantern with a glowing bulb */
export const HeroStreetLamp: React.FC<PropBase & { on?: number; light?: boolean; c?: string }> = ({ on = 1, light = false, c = "#27443f", ...b }) => {
  const flute = geom("hflute", () => {
    const pts = Array.from({ length: 96 }, (_, i) => {
      const a = (i / 96) * Math.PI * 2;
      const r = 0.058 - 0.008 * Math.pow(Math.abs(Math.sin(a * 6)), 0.6);
      return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    });
    return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 1.72, bevelEnabled: false }).rotateX(-HP);
  });
  const L = 2.72;
  const corner = (y: number, r: number, i: number): V3 => [Math.sin((i * Math.PI) / 2) * r, y, Math.cos((i * Math.PI) / 2) * r];
  return (
    <Place {...b}>
      <M g={cylG(0.2, 0.22, 0.12, 8)} c={c} tex="paint" bump={0.5} p={[0, 0.06, 0]} r={[0, Math.PI / 8, 0]} />
      <M g={lathe("hlbase", [[0, 0.12], [0.185, 0.12], [0.185, 0.15], [0.16, 0.17], [0.145, 0.24], [0.14, 0.42], [0.15, 0.45], [0.15, 0.48], [0.11, 0.52], [0.085, 0.6], [0.08, 0.68], [0.09, 0.7], [0.09, 0.74], [0.07, 0.76], [0, 0.76]], 32)} c={c} tex="paint" bump={0.5} />
      <M g={flute} c={c} tex="paint" bump={0.4} p={[0, 0.75, 0]} />
      <M g={lathe("hltop", [[0, 2.44], [0.066, 2.44], [0.082, 2.46], [0.082, 2.5], [0.06, 2.52], [0.05, 2.58], [0.056, 2.62], [0.1, 2.67], [0.125, 2.7], [0.125, 2.72], [0, 2.72]], 32)} c={c} tex="paint" bump={0.5} />
      <M g={lathe("hlmid", [[0.055, 1.5], [0.074, 1.515], [0.074, 1.545], [0.055, 1.56]], 28)} c="#c9a24a" tex="metal" />
      <M g={cylG(0.014, 0.014, 0.56, 12)} c={c} p={[0, 2.35, 0]} r={[0, 0, HP]} />
      <M g={merged("hlballs", () => [1, -1].map((s) => ({ g: sphG(0.027, 14), p: [s * 0.29, 2.35, 0] as V3 })))} c="#c9a24a" />
      <group position={[0, L, 0]} rotation={[0, Math.PI / 4, 0]}>
        <M g={merged("hlframe", () => [0, 1, 2, 3].flatMap((i) => [
          { g: tube(`hlp${i}`, [corner(0, 0.145, i), corner(0.24, 0.195, i), corner(0.48, 0.245, i)], 0.0115, 6) },
          { g: tube(`hla${i}`, [corner(0.01, 0.145, i), corner(0.01, 0.145, i + 1)], 0.0115, 2) },
          { g: tube(`hlb${i}`, [corner(0.475, 0.245, i), corner(0.475, 0.245, i + 1)], 0.014, 2) },
        ]))} c={c} />
        <M g={cylG(0.235, 0.137, 0.46, 4, true)} c="#ffe9b0" op={0.22 + 0.14 * on} p={[0, 0.243, 0]} side={THREE.DoubleSide} cast={false} ink={false} />
        <M g={geom("hlroof", () => { const g = new THREE.LatheGeometry([[0.285, 0.482], [0.285, 0.5], [0.2, 0.545], [0.13, 0.6], [0.09, 0.66], [0.085, 0.69], [0.105, 0.7], [0.105, 0.715], [0.05, 0.74], [0, 0.745]].map(([r, y]) => new THREE.Vector2(r, y)), 4).toNonIndexed(); g.computeVertexNormals(); return g; })} c={c} tex="paint" bump={0.4} side={THREE.DoubleSide} />
        <M g={lathe("hlfin", [[0, 0.74], [0.022, 0.742], [0.014, 0.765], [0.026, 0.785], [0.026, 0.805], [0.008, 0.83], [0, 0.86]], 18)} c="#c9a24a" tex="metal" />
      </group>
      <M g={cylG(0.028, 0.036, 0.09, 14)} c="#c9a24a" tex="metal" p={[0, L + 0.05, 0]} />
      <mesh geometry={smoothLathe("hlbulb", [[0, 0], [0.026, 0], [0.034, 0.03], [0.062, 0.09], [0.066, 0.13], [0.05, 0.175], [0.02, 0.198], [0, 0.2]])} material={coreMat("#ffd58a", 0.5 + 0.85 * on)} position={[0, L + 0.095, 0]} />
      {light && on > 0 ? <pointLight position={[0, L + 0.2, 0]} color="#ffb860" intensity={8 * on} distance={9} decay={2} /> : null}
    </Place>
  );
};

// ------------------------------------------------------------------ mailbox
/** a post mailbox, 1.35 m, facing +z: a hollow arched box, a hinged door (`open` 0..1), letters, a flag, a braced post */
export const HeroMailbox: React.FC<PropBase & { c?: string; text?: string; open?: number; letters?: boolean }> = ({ c = "#2f6fb4", text = "42", open = 0.85, letters = true, ...b }) => {
  const arch = (w: number, h: number): [number, number][] => [[-w, 0], [w, 0], [w, h], ...Array.from({ length: 15 }, (_, i) => [Math.cos(((i + 1) / 16) * Math.PI) * w, h + Math.sin(((i + 1) / 16) * Math.PI) * w] as [number, number]), [-w, h]];
  const env = (key: string, col: string, p: V3, r: V3) => (
    <group key={key} position={p} rotation={r}>
      <M g={rbox(0.15, 0.1, 0.005, 0.002)} c={col} tex="paper" />
      <M g={merged("henv", () => [{ g: tube("henvl", [[-0.074, 0.048, 0.003], [0, -0.008, 0.003], [0.074, 0.048, 0.003]], 0.0013, 8) }])} c="#a89878" cast={false} ink={false} />
    </group>
  );
  return (
    <Place {...b}>
      <M g={rbox(0.1, 1.02, 0.1, 0.014)} c="#8a5c38" tex="wood" bump={1.2} p={[0, 0.51, -0.02]} />
      <M g={rbox(0.14, 0.05, 0.14, 0.012)} c="#6e4628" tex="wood" p={[0, 0.03, -0.02]} />
      <M g={rbox(0.055, 0.34, 0.055, 0.01)} c="#7c5030" tex="wood" bump={1.2} p={[0, 0.87, 0.105]} r={[0.78, 0, 0]} />
      <M g={rbox(0.24, 0.03, 0.52, 0.008)} c="#8a5c38" tex="wood" bump={1.2} p={[0, 1.03, 0]} />
      <group position={[0, 1.046, 0]}>
        <M g={plate("hmshell", arch(0.13, 0.12), 0.48, 0.004, [arch(0.119, 0.12).map(([x, y]) => [x, y + 0.01 * (y === 0 ? 1 : 0)] as [number, number])])} c={c} tex="paint" bump={0.5} side={THREE.DoubleSide} />
        <M g={plate("hmback", arch(0.128, 0.12), 0.012, 0.003)} c={c} tex="paint" bump={0.5} p={[0, 0, -0.236]} />
        <M g={plate("hmin", arch(0.118, 0.118), 0.006, 0.001)} c="#142a44" p={[0, 0.002, -0.09]} cast={false} />
        {[0.2, -0.2].map((z) => <M key={z} g={tube("hmband", [[-0.134, 0.002, 0], ...arch(0.134, 0.12).slice(2).reverse().map(([x, y]) => [x, y, 0] as V3), [0.134, 0.002, 0]], 0.0055, 48)} c={tint(c, "#0c1c34", 0.35)} p={[0, 0, z]} />)}
        <group position={[0, 0.004, 0.246]} rotation={[open * 1.75, 0, 0]}>
          <M g={plate("hmdoor", arch(0.133, 0.12), 0.014, 0.004)} c={c} tex="paint" bump={0.5} />
          <M g={tube("hmhandle", [[-0.026, 0.2, 0.006], [-0.02, 0.2, 0.03], [0.02, 0.2, 0.03], [0.026, 0.2, 0.006]], 0.0055, 16)} c="#d8dce4" tex="metal" />
        </group>
        <M g={cylG(0.007, 0.007, 0.25, 10)} c="#d8dce4" p={[0, 0.002, 0.25]} r={[0, 0, HP]} />
        {letters ? [env("a", "#f6efdc", [-0.008, 0.0145, 0.19], [HP, 0, 0.1]), env("b", "#f2c9a0", [0.012, 0.0205, 0.2], [HP, 0, -0.16]), env("c", "#cfe3f2", [-0.004, 0.0265, 0.18], [HP, 0, 0.04])] : null}
        <group position={[0.137, 0.09, 0.03]}>
          <M g={cylG(0.013, 0.013, 0.014, 14)} c="#d8dce4" p={[0.004, 0, 0]} r={[0, 0, HP]} />
          <M g={plate("hmflag", [[-0.009, -0.012], [0.009, -0.012], [0.009, 0.13], [0.085, 0.13], [0.066, 0.165], [0.085, 0.2], [-0.009, 0.2]], 0.008, 0.002)} c="#dc3226" tex="paint" p={[0.012, 0, 0]} r={[0, HP, 0]} />
        </group>
        {text ? [1, -1].map((s) => <Label key={s} text={text} p={[s * 0.1355, 0.066, s > 0 ? 0.13 : 0]} r={[0, s * HP, 0]} w={0.15} h={0.095} fg="#ffffff" bg="none" font={0.95} />) : null}
      </group>
    </Place>
  );
};

// ------------------------------------------------------------------ park bench
/** a park bench, 1.6 m, facing +z: scrolled cast-iron ends, a dished slatted seat, bolted slats */
export const HeroBench: React.FC<PropBase & { wood?: string; iron?: string }> = ({ wood = "#b8743e", iron = "#24443c", ...b }) => {
  const seed = b.seed ?? 1;
  const seat = Array.from({ length: 6 }, (_, i) => { const u = i / 5; return { z: 0.22 - u * 0.37, y: 0.438 - 0.028 * Math.sin(u * Math.PI) + 0.004, a: -0.16 * Math.cos(u * Math.PI) }; });
  const back = Array.from({ length: 5 }, (_, i) => { const u = i / 4; return { z: -0.198 - 0.115 * u, y: 0.53 + 0.36 * u }; });
  const end = merged("hbend", () => {
    const T = (k: string, pts: [number, number][], r = 0.017, seg = 36) => ({ g: tube(`hb${k}`, pts.map(([z, y]) => [0, y, z] as V3), r, seg) });
    return [
      T("back", [[-0.36, 0.02], [-0.3, 0.12], [-0.23, 0.28], [-0.205, 0.42], [-0.245, 0.6], [-0.315, 0.8], [-0.35, 0.93]]),
      T("front", [[0.3, 0.02], [0.27, 0.12], [0.215, 0.25], [0.215, 0.41]]),
      T("rail", [[-0.205, 0.42], [-0.08, 0.392], [0.08, 0.392], [0.215, 0.415]]),
      T("arm", [[-0.262, 0.66], [-0.14, 0.7], [0.03, 0.69], [0.19, 0.68], [0.255, 0.635], [0.235, 0.575], [0.18, 0.575], [0.168, 0.615], [0.2, 0.63]], 0.0165, 60),
      T("sup", [[0.21, 0.42], [0.155, 0.47], [0.13, 0.55], [0.165, 0.62], [0.175, 0.68]], 0.012),
      T("brace", [[-0.285, 0.15], [-0.14, 0.235], [0, 0.255], [0.13, 0.235], [0.26, 0.15]], 0.012),
      { g: ring(0.06, 0.01), p: [0, 0.324, 0] as V3, r: [0, HP, 0] as V3 },
      { g: ring(0.034, 0.008), p: [0, 0.324, 0.105] as V3, r: [0, HP, 0] as V3 },
      { g: ring(0.034, 0.008), p: [0, 0.324, -0.105] as V3, r: [0, HP, 0] as V3 },
      { g: rbox(0.06, 0.024, 0.085, 0.008), p: [0, 0.012, 0.302] as V3 },
      { g: rbox(0.06, 0.024, 0.085, 0.008), p: [0, 0.012, -0.362] as V3 },
      { g: sphG(0.026, 14), p: [0, 0.94, -0.353] as V3 },
    ];
  });
  return (
    <Place {...b}>
      {[-0.7, 0.7].map((x) => <M key={x} g={end} c={iron} tex="paint" bump={0.4} p={[x, 0, 0]} />)}
      {seat.map(({ z, y, a }, i) => <M key={i} g={rbox(1.6, 0.024, 0.062, 0.009)} c={tint(wood, i % 2 ? "#8a4e26" : "#dc9a58", 0.35 * hash(seed, i))} tex="wood" bump={1.2} p={[0, y, z]} r={[a, 0, 0]} />)}
      {back.map(({ z, y }, i) => <M key={`b${i}`} g={rbox(1.6, 0.068, 0.022, 0.009)} c={tint(wood, i % 2 ? "#dc9a58" : "#8a4e26", 0.35 * hash(seed, i + 9))} tex="wood" bump={1.2} p={[0, y, z + 0.018]} r={[-0.3, 0, 0]} />)}
      <M g={merged("hbbolts", () => [-0.7, 0.7].flatMap((x) => [...seat.map(({ z, y, a }) => ({ g: sphG(0.0085, 10), p: [x, y + 0.012, z] as V3, r: [a, 0, 0] as V3, s: [1, 0.55, 1] as V3 })), ...back.map(({ z, y }) => ({ g: sphG(0.0085, 10), p: [x, y + 0.003, z + 0.0295] as V3, s: [1, 1, 0.55] as V3 }))]))} c="#d0b060" cast={false} />
      <M g={cylG(0.011, 0.011, 1.4, 10)} c={iron} p={[0, 0.256, 0]} r={[0, 0, HP]} />
    </Place>
  );
};
