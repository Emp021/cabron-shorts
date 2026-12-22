// Shapes for the hero props (hero.tsx, heroHome.tsx): bent tubes, bevelled plates, merged repeats. All cached and seeded.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { V3 } from "../types";
import { geom } from "./shared";

export const v2 = (pts: [number, number][]) => pts.map(([x, y]) => new THREE.Vector2(x, y));

/** a round bar bent through points (smooth), radius r */
export const tube = (key: string, pts: V3[], r: number, seg = 40, closed = false) =>
  geom(`hu${key}|${r}|${seg}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, "catmullrom", 0.5), seg, r, 10, closed));

/** a smooth ring (finer than torG), axis z */
export const ring = (r: number, t: number, arc = Math.PI * 2) => geom(`hr${r}|${t}|${arc}`, () => new THREE.TorusGeometry(r, t, 12, 56, arc));

/** a flat outline with softened edges, `t` thick along z and centred */
export const plate = (key: string, pts: [number, number][], t: number, bevel = 0.004, holes: [number, number][][] = []) =>
  geom(`hp${key}|${t}|${bevel}`, () => {
    const s = new THREE.Shape(v2(pts));
    holes.forEach((h) => s.holes.push(new THREE.Path(v2(h))));
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, t - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12 });
    return g.translate(0, 0, -t / 2 + bevel);
  });

/** a turned profile smoothed through its points (domes, bells, fruit): no facets in the outline */
export const smoothLathe = (key: string, pts: [number, number][], n = 48, m = 40) =>
  geom(`hs${key}|${n}|${m}`, () => {
    const cv = new THREE.CatmullRomCurve3(pts.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, "centripetal");
    return new THREE.LatheGeometry(cv.getPoints(m).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), n);
  });

export type Part = { g: THREE.BufferGeometry; p?: V3; r?: V3; s?: V3 | number };
/** many small parts of one colour as ONE mesh (rivets, bolts, links): one draw call */
export const merged = (key: string, make: () => Part[]) =>
  geom(`hm${key}`, () => {
    const list = make().map(({ g, p = [0, 0, 0], r = [0, 0, 0], s = 1 }) => {
      const c = g.index ? g.toNonIndexed() : g.clone();
      const sc = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
      return c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc));
    });
    const out = mergeGeometries(list)!;
    list.forEach((c) => c.dispose());
    return out;
  });

/** n parts on a circle in the xz plane */
export const around = (n: number, f: (a: number, i: number) => Part): Part[] => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i));

/** a mixed colour, k 0..1 from a to b */
export const tint = (a: string, b: string, k: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
