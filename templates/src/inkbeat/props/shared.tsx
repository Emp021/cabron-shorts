// Shared bits for the prop library: the common placement props, a rounded box, a seeded hash.
// Every prop is real scale (metres, +y up, standing on y = 0 at its origin) and a pure function of its props.
import React from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { V3 } from "../types";

/** what every prop takes: where it stands, which way it faces, a uniform scale, and a seed for its variation */
export type PropBase = { p?: V3; yaw?: number; s?: number; seed?: number };

const PROP = { solid: "prop" }; // core/solid.ts checks library props against each other
/** places a prop: position, yaw, uniform scale */
export const Place: React.FC<PropBase & { children: React.ReactNode }> = ({ p = [0, 0, 0], yaw = 0, s = 1, children }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s} userData={PROP}>
    {children}
  </group>
);

const cache = new Map<string, THREE.BufferGeometry>();
/** a bounded geometry cache (LRU, disposes what it evicts) */
export const geom = (k: string, make: () => THREE.BufferGeometry) => {
  let g = cache.get(k);
  if (g) {
    cache.delete(k);
    cache.set(k, g);
    return g;
  }
  g = make();
  cache.set(k, g);
  while (cache.size > 200) {
    const first = cache.keys().next().value as string;
    cache.get(first)?.dispose();
    cache.delete(first);
  }
  return g;
};

/** a rounded box: toy-like soft edges catch a highlight and take the ink cleanly */
export const rbox = (w: number, h: number, d: number, r = 0.03) =>
  geom(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));

/** a flat outline in the XY plane, extruded `t` along z and centred on z */
export const extrude = (key: string, pts: [number, number][], t: number) =>
  geom(`ex${key}|${t}`, () => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const e = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
    e.translate(0, 0, -t / 2);
    return e;
  });

/** a building block with a REAL doorway: a w x h x d box centred like boxG, its -z face opened dw wide and dh high at x,
 *  `deep` metres into the block. A dark panel on a solid box only looks like a doorway: whoever walks out of it walks
 *  through the wall. Line the opening with thin boxes in the hall colour */
export const doorBox = (w: number, h: number, d: number, dw: number, dh: number, deep = 1.5, x = 0) =>
  geom(`db${w}|${h}|${d}|${dw}|${dh}|${deep}|${x}`, () => {
    const [l, r, b] = [-w / 2, w / 2, -h / 2];
    const s = new THREE.Shape([[l, b], [x - dw / 2, b], [x - dw / 2, b + dh], [x + dw / 2, b + dh], [x + dw / 2, b], [r, b], [r, -b], [l, -b]].map(([px, py]) => new THREE.Vector2(px, py)));
    const front = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }).translate(0, 0, -d / 2);
    const back = new THREE.BoxGeometry(w, h, d - deep).translate(0, 0, deep / 2).toNonIndexed();
    const g = mergeGeometries([front, back])!;
    g.computeVertexNormals();
    return g;
  });

/** a lathe (a turned profile around y): pots, mugs, pails, vases. pts = [radius, y] from the bottom up */
export const lathe = (key: string, pts: [number, number][], n = 28) =>
  geom(`la${key}|${n}`, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n));

/** a lathe whose UVs are swapped (u = height, v = around), so a "planks" map on uv mapping runs as vertical staves */
export const latheStaves = (key: string, pts: [number, number][], n = 28) =>
  geom(`ls${key}|${n}`, () => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      uv.setXY(i, uv.getY(i), u);
    }
    uv.needsUpdate = true;
    return g;
  });

/** a seeded hash in [0, 1) */
export const hash = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
