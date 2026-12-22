// Real rock: geometry pushed out into cracked boulders (not only a painted bump), so the silhouette breaks up too.
// The painted "rock" map is box-mapped in world space, so it never stretches over the bumps.
import React from "react";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toonMaterial } from "../mat/materials";
import { geom, Place } from "./shared";
import type { PropBase } from "./shared";

const h3 = (x: number, y: number, z: number, k = 0) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.19) * 43758.5453;
  return s - Math.floor(s);
};
const sm = (t: number) => t * t * (3 - 2 * t);
const ramp = (t: number, a: number, b: number) => sm(Math.min(1, Math.max(0, (t - a) / (b - a))));
const noise = (x: number, y: number, z: number) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = sm(x - X), v = sm(y - Y), w = sm(z - Z);
  const L = (a: number, b: number, t: number) => a + (b - a) * t, c = (i: number, j: number, k: number) => h3(X + i, Y + j, Z + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
};
/** 0 in the crack between two boulders, 1 on a boulder's face */
const cells = (x: number, y: number, z: number) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let a = 9, b = 9;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
    const d = (X + i + h3(X + i, Y + j, Z + k, 1) - x) ** 2 + (Y + j + h3(X + i, Y + j, Z + k, 2) - y) ** 2 + (Z + k + h3(X + i, Y + j, Z + k, 3) - z) ** 2;
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) * 2.2);
};
/** Pushes any dense, smooth, INDEXED geometry out along its normals into rock.
 *  amount: depth of the cracks in metres; size: a boulder's size in metres (vertices must sit well under size / 8 apart);
 *  keep(x, y, z): 0..1, how much rock a point gets (0 along a lip that must meet a lawn or water) */
export const rockify = (g: THREE.BufferGeometry, amount: number, size: number, seed = 0, keep?: (x: number, y: number, z: number) => number) => {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, f = 1 / size, o = seed * 7.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = x * f + o, Y = y * f * 0.8, Z = z * f;
    const d = amount * (0.62 * cells(X, Y, Z) + 0.16 * cells(X * 2.9, Y * 3.2, Z * 2.9) + 0.4 * (0.67 * noise(X * 1.1, Y * 1.4, Z * 1.1) + 0.33 * noise(X * 2.3, Y * 2.9, Z * 2.3) - 0.5) - 0.3) * (keep ? keep(x, y, z) : 1);
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
};
const rockMat = (c: string) => toonMaterial({ color: c, tex: "rock", bump: 1.6 });

/** a real boulder, `s` = its radius in metres (default 0.6). For pebble-sized stones in the background, Rock is enough */
export const Boulder: React.FC<PropBase & { c?: string }> = ({ c = "#9a8a80", seed = 1, s = 0.6, ...b }) => (
  <Place {...b} s={s}>
    <mesh castShadow receiveShadow material={rockMat(c)} geometry={geom(`boulder${seed}`, () => {
      const i = new THREE.IcosahedronGeometry(1, 26);
      i.deleteAttribute("normal"); i.deleteAttribute("uv");
      const g = mergeVertices(i, 1e-4), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (1.1 + 0.25 * h3(seed, 1, 0)), 0.35 + p.getY(k) * 0.72, p.getZ(k) * (0.9 + 0.25 * h3(seed, 2, 0)));
      return rockify(g, 0.5, 0.75, seed);
    })} />
  </Place>
);

/** A cliff, standing on y = 0 with its face toward +z at z = 0: w wide, h high, d deep; the top is flat at y = h, open for a
 *  lawn (Grass) and trees. calm: [x, half width], a smoother strip where a waterfall runs down */
export const Cliff: React.FC<PropBase & { w: number; h: number; d?: number; c?: string; calm?: [number, number] }> = ({ w, h, d = 4, c = "#9a7e70", calm, seed = 1, ...b }) => (
  <Place {...b}>
    <mesh castShadow receiveShadow material={rockMat(c)} geometry={geom(`cliff${w}|${h}|${d}|${seed}|${calm}`, () => {
      const R = Math.min(1.2, w / 4, d / 2), run = w - 2 * R, side = d - R, arc = (Math.PI / 2) * R, len = run + 2 * (side + arc);
      // once round the plan: up the left side, across the face, back along the right side
      const plan = (s: number): [number, number] => {
        if (s < side) return [-w / 2, -d + s];
        if (s < side + arc) { const a = (s - side) / R; return [-w / 2 + R - R * Math.cos(a), -R + R * Math.sin(a)]; }
        if (s < side + arc + run) return [-w / 2 + R + (s - side - arc), 0];
        if (s < side + 2 * arc + run) { const a = (s - side - arc - run) / R; return [w / 2 - R + R * Math.sin(a), -R + R * Math.cos(a)]; }
        return [w / 2, -R - (s - side - 2 * arc - run)];
      };
      const cell = Math.max(0.045, (len * h) ** 0.5 / 300), nu = Math.round(len / cell), nv = Math.round((h + 0.3) / cell), cap = 12;
      const soft = (x: number) => (calm ? ramp(Math.abs(x - calm[0]), calm[1], calm[1] + 0.9) : 1);
      const pos: number[] = [], idx: number[] = [];
      for (let j = 0; j <= nv + cap; j++) for (let i = 0; i <= nu; i++) {
        const [x, z] = plan((i / nu) * len);
        if (j <= nv) {
          const v = j / nv, out = 0.28 * (1 - v) * (1 + 0.6 * Math.sin(x * 0.9 + seed)) * Math.min(1.6, h * 0.3) * soft(x); // the foot spreads
          pos.push(x * (1 + out / w), -0.3 + v * (h + 0.3), z + out);
        } else pos.push(x, h, z + ((-d - z) * (j - nv)) / cap);
      }
      for (let j = 0; j < nv + cap; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      return rockify(g, 1.0, 1.25, seed, (x, y) => (1 - ramp(y, h - 0.35, h - 0.02)) * (0.22 + 0.78 * soft(x)));
    })} />
  </Place>
);
