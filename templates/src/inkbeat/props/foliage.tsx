// Living plants: a lawn of real blades and a branching tree with thousands of leaves, both moving in the wind.
// Instanced (one draw call each). The wind moves the instance matrices on the CPU from `t`, so the colour, ink and shadow
// passes all see the same leaf. Ink: grass takes none, a crown gets one line round its outside (userData.inkSoft).
import React from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toonMaterial } from "../mat/materials";
import { geom, hash, Place } from "./shared";
import type { PropBase } from "./shared";

const sm = (t: number) => t * t * (3 - 2 * t);
/** smooth 2D value noise, 0..1 */
const patch = (x: number, z: number) => {
  const X = Math.floor(x), Z = Math.floor(z), u = sm(x - X), v = sm(z - Z);
  const c = (i: number, j: number) => hash(X + i, Z + j);
  return (c(0, 0) * (1 - u) + c(1, 0) * u) * (1 - v) + (c(0, 1) * (1 - u) + c(1, 1) * u) * v;
};
/** the wind at a point: two slow waves (under 0.5 Hz) travelling over the ground, plus a steady lean */
export const windAt = (x: number, z: number, t: number) => 0.6 * Math.sin(t * 1.7 + x * 0.55 + z * 0.35) + 0.4 * Math.sin(t * 2.9 + x * 1.3 - z * 0.8) + 0.35;

/** both faces of a sheet with ONE normal: a double-sided material flips it on the back face and turns half the blades black */
const twoFaced = (g0: THREE.BufferGeometry, n?: [number, number, number]) => {
  const g = g0.index ? g0.toNonIndexed() : g0;
  const p = g.attributes.position, q = g.attributes.normal, c = p.count;
  const P = new Float32Array(c * 6), N = new Float32Array(c * 6);
  for (let i = 0; i < c; i++)
    for (const k of [i, c + i - (i % 3) + (2 - (i % 3))]) {
      P.set([p.getX(i), p.getY(i), p.getZ(i)], k * 3);
      N.set(n ?? [q.getX(i), q.getY(i), q.getZ(i)], k * 3);
    }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.BufferAttribute(P, 3));
  o.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  return o;
};
/** six curved blades, 1 unit tall; their normals lean up, so they take the lawn's light */
const bladesG = () => geom("fol-blades", () => {
  const pos: number[] = [], nor: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996, h = 0.6 + 0.4 * hash(i, 3), lean = 0.25 + 0.35 * hash(i, 4), w = 0.05, o = 0.12 * hash(i, 5);
    const d = [Math.sin(a), Math.cos(a)];
    const at = (u: number, k: number) => {
      const r = o + lean * u * u, e = k * w * (1 - u * u * 0.96);
      return [d[0] * r + d[1] * e, h * u, d[1] * r - d[0] * e];
    };
    for (const [u, v] of [[0, 0.4], [0.4, 0.75], [0.75, 1]])
      for (const p of [at(u, -1), at(u, 1), at(v, 1), at(u, -1), at(v, 1), at(v, -1)]) {
        pos.push(...p);
        nor.push(d[0] * 0.35, 0.93, d[1] * 0.35);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return twoFaced(g);
});
const leafG = () => geom("fol-leaf", () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.42, 0.38, 0, 1);
  s.quadraticCurveTo(-0.42, 0.38, 0, 0);
  const g = new THREE.ShapeGeometry(s, 3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.5 * p.getX(i) ** 2 - 0.12 * p.getY(i) ** 2);
  return twoFaced(g, [0, 0, 1]);
});

type Swarm = { mesh: THREE.InstancedMesh; move: (t: number, wind: number) => void };
type Bend = (i: number, m: Float32Array, o: number, rest: Float32Array, t: number, wind: number) => void;
const swarm = (g: THREE.BufferGeometry, base: THREE.Matrix4[], cols: THREE.Color[], bend: Bend): Swarm => {
  const n = base.length;
  const mesh = new THREE.InstancedMesh(g, toonMaterial({ color: "#ffffff" }), n);
  mesh.frustumCulled = false;
  const rest = new Float32Array(n * 16);
  base.forEach((m, i) => {
    m.toArray(rest, i * 16);
    mesh.setColorAt(i, cols[i]);
  });
  const a = mesh.instanceMatrix.array as Float32Array;
  return {
    mesh,
    move: (t, wind) => {
      a.set(rest);
      if (wind) for (let i = 0; i < n; i++) bend(i, a, i * 16, rest, t, wind);
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
};
const tint = (list: string[], r: number, j: number) => new THREE.Color(list[Math.floor(r * list.length) % list.length]).multiplyScalar(0.86 + 0.28 * j);

export type GrassProps = PropBase & {
  /** the lawn's size in metres, centred on p */
  w: number;
  d: number;
  /** current time in seconds (the wind) */
  t: number;
  /** tufts per square metre (default 100; at most 24000 tufts in one lawn) */
  density?: number;
  /** blade height in metres (default 0.3) */
  h?: number;
  /** wind strength, 0 = still air, 1 = a breeze */
  wind?: number;
  cols?: string[];
  /** the ground's height at a local x, z. Define it OUTSIDE the component: a new function every render rebuilds the lawn */
  ground?: (x: number, z: number) => number;
  /** 0..1 blade height at a local x, z: 0 = nothing grows (a path, a floor), 0.4 = trodden. Define it outside too */
  keep?: (x: number, z: number) => number;
};
/** a lawn of real blades. Lay it over a ground mesh of a similar, darker green (`tex="grass"`) */
export const Grass: React.FC<GrassProps> = ({ w, d, t, density = 100, h = 0.3, wind = 1, cols, ground, keep, seed = 1, ...b }) => {
  const key = (cols ?? ["#5c9440", "#74a848", "#8cb852", "#4e8a3e"]).join();
  const s = React.useMemo(() => {
    const list = key.split(","), n = Math.min(24000, Math.round(w * d * density));
    const base: THREE.Matrix4[] = [], c: THREE.Color[] = [], P: number[] = [];
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      // an even scatter without rows or clumps (the R2 sequence)
      const x = (((0.5 + seed * 0.37 + i * 0.7548776662) % 1) - 0.5) * w, z = (((0.5 + seed * 0.61 + i * 0.5698402909) % 1) - 0.5) * d;
      const k = keep ? keep(x, z) : 1;
      if (k <= 0.02) continue;
      const H = h * k * (0.55 + 0.6 * patch(x * 0.8 + 40, z * 0.8 + 40) + 0.35 * hash(i, 6));
      base.push(new THREE.Matrix4().compose(new THREE.Vector3(x, (ground ? ground(x, z) : 0) - 0.02, z), q.setFromAxisAngle(up, hash(i, 7) * 6.283), new THREE.Vector3(0.36, H, 0.36)));
      c.push(tint(list, 0.75 * patch(x * 0.5 + 90, z * 0.5 + 90) + 0.25 * hash(i, 9), hash(i, 8)));
      P.push(x, z, H);
    }
    const o = swarm(bladesG(), base, c, (i, m, k, _r, tt, W) => {
      const e = windAt(P[i * 3], P[i * 3 + 1], tt) * 0.3 * P[i * 3 + 2] * W;
      m[k + 4] += e;
      m[k + 6] += e * 0.35;
    });
    o.mesh.receiveShadow = true;
    o.mesh.userData.inkSoft = { ink: "none", id: seed };
    return o;
  }, [w, d, density, h, key, ground, keep, seed]);
  React.useEffect(() => () => void s.mesh.dispose(), [s]);
  s.move(t, wind);
  return <Place {...b}><primitive object={s.mesh} /></Place>;
};

const growTree = (seed: number, H: number, list: string[], total: number) => {
  const tips: THREE.Vector3[] = [], limbs: THREE.BufferGeometry[] = [];
  const k0 = H / 4.4, up = new THREE.Vector3(0, 1, 0);
  let id = seed * 100;
  const grow = (p: THREE.Vector3, d: THREE.Vector3, L: number, r: number, k: number) => {
    const n = id++;
    const mid = d.clone().add(new THREE.Vector3(hash(n, 1) - 0.5, 0.25, hash(n, 2) - 0.5).multiplyScalar(0.35)).normalize();
    const q = p.clone().addScaledVector(d, L * 0.5), e = q.clone().addScaledVector(mid, L * 0.5);
    for (const [a, b, r0, r1] of [[p, q, r, r * 0.85], [q, e, r * 0.85, r * 0.68]] as const) {
      const v = b.clone().sub(a);
      const g = new THREE.CylinderGeometry(r1, r0, v.length() * 1.04, k > 2 ? 10 : 6, 1, true);
      limbs.push(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2));
    }
    if (k <= 2) tips.push(e.clone(), q.clone());
    if (k === 0) return;
    const kids = k === 5 ? 3 : 2 + (hash(n, 5) > 0.6 ? 1 : 0), roll = hash(n, 6) * 6.28;
    for (let i = 0; i < kids; i++) {
      const az = roll + (i / kids) * 6.28 + 0.5 * hash(n, 10 + i), sp = 0.45 + 0.35 * hash(n, 20 + i);
      const side = new THREE.Vector3(Math.sin(az), 0, Math.cos(az));
      side.addScaledVector(mid, -side.dot(mid)).normalize();
      grow(e, mid.clone().multiplyScalar(Math.cos(sp)).addScaledVector(side, Math.sin(sp)).add(new THREE.Vector3(0, 0.08, 0)).normalize(), L * (0.68 + 0.14 * hash(n, 30 + i)), r * 0.62, k - 1);
    }
  };
  grow(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0.06, 1, 0.03).normalize(), H * 0.36, H * 0.045, 5);
  const wood = mergeGeometries(limbs);
  limbs.forEach((g) => g.dispose());
  const c0 = tips.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(tips.length);
  const base: THREE.Matrix4[] = [], cols: THREE.Color[] = [], P: number[] = [];
  const Z = new THREE.Vector3(0, 0, 1), rnd = (i: number, k: number) => hash(i + seed * 13, k) - 0.5;
  // the first fifth: big dark leaves deep inside, so the gaps read as shade (balls as a filling showed as balls)
  const fill = Math.round(total * 0.2);
  for (let i = 0; i < total; i++) {
    const dark = i < fill;
    // leaves stand on a ball round each twig, outside the dark ones
    const off = new THREE.Vector3(rnd(i, 1), rnd(i, 2), rnd(i, 3)).normalize().multiplyScalar(k0 * (dark ? 0.16 : 0.2 + 0.2) * (dark ? hash(i, 12) : 0.5 + 0.5 * hash(i, 12)));
    const p = tips[i % tips.length].clone().add(off);
    // and face away from the middle of the crown, so it shades as one round mass
    const f = p.clone().sub(c0).normalize().add(new THREE.Vector3(rnd(i, 4), rnd(i, 5) + 0.2, rnd(i, 6)).multiplyScalar(0.9)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(Z, f).multiply(new THREE.Quaternion().setFromAxisAngle(Z, hash(i, 7) * 6.283));
    const s = (0.2 + 0.11 * hash(i, 8)) * k0 * (dark ? 1.9 : 1);
    base.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s)));
    cols.push(tint(list, hash(i, 9), hash(i, 10)).multiplyScalar(dark ? 0.5 : 1));
    P.push(p.x + seed, p.y / H, p.z, hash(i, 11) * 6.28);
  }
  const leaves = swarm(leafG(), base, cols, (i, m, o, rest, t, W) => {
    const w = windAt(P[i * 4], P[i * 4 + 2], t) * 0.07 * P[i * 4 + 1] ** 2 * W;
    m[o + 12] += w;
    m[o + 14] += w * 0.4;
    const f = 0.22 * W * Math.sin(t * 5.2 + P[i * 4 + 3]);
    for (let j = 0; j < 3; j++) m[o + 4 + j] = rest[o + 4 + j] + f * rest[o + 8 + j];
  });
  return { wood, leaves };
};
export type BranchTreeProps = PropBase & { t: number; /** height in metres (default 4.4) */ h?: number; wind?: number; /** two to four leaf colours */ cols?: string[]; bark?: string; /** number of leaves (default 5200) */ leaves?: number };
/** a tree with real branches and leaves. Pink blossom: cols={["#e890b8", "#d8709e", "#f4b4cc"]}. Far background: use Tree */
export const BranchTree: React.FC<BranchTreeProps> = ({ t, h = 4.4, wind = 1, cols, bark = "#6a4a34", leaves = 5200, seed = 3, ...b }) => {
  const key = (cols ?? ["#5e9e4c", "#4a8a44", "#7ab052"]).join();
  const T = React.useMemo(() => {
    const list = key.split(","), x = growTree(seed, h, list, leaves);
    x.leaves.mesh.castShadow = x.leaves.mesh.receiveShadow = true;
    x.leaves.mesh.userData.inkSoft = { ink: "outer", id: 40 + seed };
    return x;
  }, [seed, h, key, leaves]);
  React.useEffect(() => () => { T.wood.dispose(); T.leaves.mesh.dispose(); }, [T]);
  T.leaves.move(t, wind);
  return (
    <Place {...b}>
      <mesh geometry={T.wood} material={toonMaterial({ color: bark, tex: "bark", bump: 1.4 })} castShadow receiveShadow />
      <primitive object={T.leaves.mesh} />
    </Place>
  );
};
