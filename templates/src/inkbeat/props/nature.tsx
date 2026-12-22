// Nature props: trees, bushes, rocks, plants. Real scale; `seed` varies the shape, `s` scales the whole prop.
import React from "react";
import { coneG, cylG, M, sphG } from "../core/kit";
import { geom, hash, Place } from "./shared";
import * as THREE from "three";
import type { PropBase } from "./shared";

/** a round broadleaf tree, ~4 m: a tapered trunk with two limbs into a clustered canopy (5-7 seeded blobs) */
export const Tree: React.FC<PropBase & { leaf?: string; leaf2?: string; bark?: string }> = ({ leaf = "#5e9e4c", leaf2 = "#4a8a44", bark = "#6a4a34", ...b }) => {
  const seed = b.seed ?? 1;
  const n = 5 + Math.floor(hash(seed, 7) * 3);
  return (
    <Place {...b}>
      <M g={cylG(0.11, 0.17, 2.3, 10)} c={bark} tex="bark" bump={1.4} p={[0, 1.15, 0]} />
      <M g={cylG(0.05, 0.08, 1.0, 8)} c={bark} tex="bark" bump={1.4} p={[0.25, 2.35, 0]} r={[0, 0, -0.6]} />
      <M g={cylG(0.05, 0.08, 0.9, 8)} c={bark} tex="bark" bump={1.4} p={[-0.2, 2.4, 0.05]} r={[0.1, 0, 0.55]} />
      <M g={sphG(0.22, 10)} c={bark} tex="bark" bump={1.4} p={[0, 0.06, 0]} s={[1.3, 0.35, 1.3]} />
      {Array.from({ length: n }, (_, i) => {
        const a = i * 2.39 + seed;
        const rr = i === 0 ? 0 : 0.55 + 0.2 * hash(seed, i);
        return <M key={i} g={sphG(i === 0 ? 1.0 : 0.62 + 0.28 * hash(seed, i + 20), 16)} c={i % 2 ? leaf2 : leaf} tex="foliage" bump={1.3} p={[Math.sin(a) * rr, 3.0 + (i === 0 ? 0.25 : (hash(seed, i + 40) - 0.3) * 0.8), Math.cos(a) * rr * 0.85]} />;
      })}
    </Place>
  );
};

/** a conifer, ~4.5 m: four stacked tiers turned against each other */
export const Pine: React.FC<PropBase & { leaf?: string; leaf2?: string }> = ({ leaf = "#3a7a52", leaf2 = "#2f6a4a", ...b }) => (
  <Place {...b} yaw={(b.yaw ?? 0) + (b.seed ?? 1)}>
    <M g={cylG(0.09, 0.13, 1.2, 8)} c="#5a3e2e" tex="bark" bump={1.4} p={[0, 0.6, 0]} />
    {[0, 1, 2, 3].map((i) => (
      <M key={i} g={coneG(1.05 - i * 0.2, 1.3, 9)} c={i % 2 ? leaf2 : leaf} tex="foliage" bump={1.3} p={[0, 1.4 + i * 0.72, 0]} r={[0, i * 0.7, 0]} />
    ))}
  </Place>
);

const tri = (pos: number[], nor: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  return g;
};
/** one merged mesh of small leaves standing off a ball of radius R (normals point outward, so it shades like the ball) */
const sprigG = (seed: number, R: number) =>
  geom(`sprig${seed}|${R.toFixed(3)}`, () => {
    const pos: number[] = [];
    const nor: number[] = [];
    const q = new THREE.Quaternion();
    for (let i = 0; i < 190; i++) {
      const y = 1 - (1.5 * (i + 0.5)) / 190;
      const a = i * 2.39996;
      const n = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
      const l = 0.045 + 0.028 * hash(seed, i);
      const up = n.clone().add(new THREE.Vector3(hash(seed, i + 90) - 0.5, 0.35, hash(seed, i + 180) - 0.5)).normalize();
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      const P = ([[0, 0], [0.17, 0.2], [0.24, 0.45], [0.14, 0.76], [0, 1], [-0.14, 0.76], [-0.24, 0.45], [-0.17, 0.2]] as const).map(([x, v]) => new THREE.Vector3(x * l, v * l - 0.01, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 6.28 * hash(seed, i + 270)).applyQuaternion(q).addScaledVector(n, R * 0.985));
      for (const j of [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]) {
        pos.push(P[j].x, P[j].y, P[j].z);
        nor.push(n.x, n.y, n.z);
      }
    }
    return tri(pos, nor);
  });
/** a grass tuft: 7 broad blades bending outward, normals up so it takes the lawn's light */
const tuftG = (seed: number) =>
  geom(`tuft${seed}`, () => {
    const pos: number[] = [];
    const nor: number[] = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39996 + seed;
      const h = 0.13 + 0.13 * hash(seed, i);
      const w = 0.016 + 0.006 * hash(seed, i + 20);
      const o = 0.05 + 0.1 * hash(seed, i + 40);
      const d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const s = new THREE.Vector3(d.z, 0, -d.x);
      const at = (u: number, k: number) => d.clone().multiplyScalar(0.015 + o * u * u).add(new THREE.Vector3(0, h * u, 0)).addScaledVector(s, k * w * (1 - u * u));
      for (const [u0, u1] of [[0, 0.5], [0.5, 1]])
        for (const p of [at(u0, -1), at(u0, 1), at(u1, 1), at(u0, -1), at(u1, 1), at(u1, -1)]) {
          pos.push(p.x, p.y, p.z);
          nor.push(d.x * 0.3, 0.95, d.z * 0.3);
        }
    }
    return tri(pos, nor);
  });

/** a round bush, ~0.9 m: four or five soft blobs; `rustle` 0..1 shakes it */
export const Bush: React.FC<PropBase & { leaf?: string; leaf2?: string; rustle?: number }> = ({ leaf = "#4e8a46", leaf2 = "#3e7a40", rustle = 0, ...b }) => {
  const seed = b.seed ?? 1;
  return (
    <Place {...b}>
      <group rotation={[0, 0, 0.04 * rustle]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <M key={i} g={sphG(0.38 + 0.12 * hash(seed, i), 18)} c={i % 2 ? leaf2 : leaf} tex="foliage" bump={1.3} p={[Math.sin(i * 2.3 + seed) * 0.36, 0.33 + (i % 2) * 0.16, Math.cos(i * 2.3 + seed) * 0.24]} s={[1, 1.17, 1]} />
        ))}
        {/* a broken outline: leaf sprigs standing off the lumps, so the bush never reads as a ball */}
        {Array.from({ length: 5 }, (_, i) => {
          const R = 0.38 + 0.12 * hash(seed, i);
          return (
            <group key={`s${i}`} position={[Math.sin(i * 2.3 + seed) * 0.36, 0.33 + (i % 2) * 0.16, Math.cos(i * 2.3 + seed) * 0.24]} scale={[1, 1.17, 1]}>
              <M g={sprigG(seed * 7 + i, R)} c={i % 2 ? leaf : leaf2} side={THREE.DoubleSide} cast={false} ink={false} />
            </group>
          );
        })}
      </group>
    </Place>
  );
};

/** a rock (a main lump and a smaller one), `s` ≈ its radius in metres (default 0.4) */
export const Rock: React.FC<PropBase & { c?: string }> = ({ c = "#86847e", ...b }) => {
  const seed = b.seed ?? 1;
  const r = b.s ?? 0.4;
  return (
    <Place {...b} s={1} yaw={(b.yaw ?? 0) + seed * 1.7}>
      <M g={sphG(1, 10)} c={c} tex="rock" bump={1.6} p={[0, r * 0.35, 0]} s={[r * 1.25, r * 0.75, r]} r={[hash(seed) * 0.4, 0, 0]} />
      <M g={sphG(1, 9)} c={c} tex="rock" bump={1.6} p={[r * 0.95, r * 0.2, r * 0.35]} s={[r * 0.55, r * 0.45, r * 0.5]} r={[0.3, hash(seed, 2) * 3, 0]} />
      <M g={sphG(1, 8)} c={c} tex="rock" bump={1.6} p={[-r * 0.8, r * 0.12, -r * 0.45]} s={[r * 0.38, r * 0.28, r * 0.34]} r={[0, hash(seed, 3) * 3, 0.4]} />
    </Place>
  );
};

/** a spiky shrub, ~0.4 m: blades over a dark base (reads as a plant, not as balls). dry = olive desert scrub */
export const Scrub: React.FC<PropBase & { dry?: boolean }> = ({ dry = false, ...b }) => {
  const seed = b.seed ?? 1;
  const k = 0.35;
  return (
    <Place {...b} yaw={(b.yaw ?? 0) + seed * 2.3}>
      <M g={sphG(1, 10)} c={dry ? "#6a6236" : "#3e5e26"} p={[0, k * 0.18, 0]} s={[k * 0.7, k * 0.3, k * 0.6]} />
      {Array.from({ length: 11 }, (_, i) => {
        const a = i * 2.39 + seed;
        const tilt = 0.35 + (0.35 * ((i * 7) % 3)) / 2;
        return <M key={i} g={coneG(k * 0.09, k * (0.9 + 0.25 * (i % 3)), 5)} c={dry ? (i % 2 ? "#8c8a44" : "#727438") : i % 2 ? "#5e8a34" : "#4a7a2e"} p={[Math.sin(a) * k * 0.25, k * 0.45, Math.cos(a) * k * 0.25]} r={[Math.cos(a) * tilt, 0, -Math.sin(a) * tilt]} />;
      })}
    </Place>
  );
};

/** a palm, 5 m (s scales it): a gently curved ringed trunk and drooping fronds */
export const Palm: React.FC<PropBase> = (b) => {
  const seed = b.seed ?? 1;
  const h = 5;
  const lean = 0.08 + 0.06 * Math.sin(seed * 3.1);
  const segs = 7;
  return (
    <Place {...b} yaw={(b.yaw ?? 0) + seed * 1.9}>
      {Array.from({ length: segs }, (_, i) => {
        const y = (i + 0.5) * (h / segs);
        return <M key={i} g={cylG(0.13 - i * 0.008, 0.15 - i * 0.008, h / segs + 0.01, 10)} c={i % 2 ? "#8a6a4a" : "#7a5c40"} tex="bark" bump={1.4} p={[lean * y * y * 0.12, y, 0]} r={[0, 0, -lean * y * 0.12]} />;
      })}
      <group position={[lean * h * h * 0.12, h, 0]}>
        {Array.from({ length: 9 }, (_, i) => (
          // a frond: four leaf segments arching up then drooping, each a flat leaf blade with a midrib
          <group key={i} rotation={[0, (i / 9) * Math.PI * 2 + seed, 0]}>
            {[0, 1, 2, 3].map((k) => {
              const u = (k + 0.5) / 4;
              const z = 0.15 + u * 1.75;
              const y = 0.35 * Math.sin(u * 2.2) - 0.9 * u * u - (i % 2) * 0.15 * u;
              const pitch = -Math.atan2(0.35 * 2.2 * Math.cos(u * 2.2) - 1.8 * u, 1.75);
              return (
                <group key={k} position={[0, y, z]} rotation={[pitch, 0, 0]}>
                  <M g={sphG(1, 12)} c={i % 2 ? "#4f8a3a" : "#5c9a40"} tex="foliage" bump={1} s={[0.13 - k * 0.022, 0.02, 0.3]} />
                  <M g={cylG(0.012, 0.014, 0.46, 5)} c="#6a7a34" r={[Math.PI / 2, 0, 0]} />
                </group>
              );
            })}
          </group>
        ))}
        <M g={sphG(0.2, 10)} c="#6a5030" p={[0, -0.1, 0]} />
      </group>
    </Place>
  );
};

/** a patch of flowers, ~0.5 m across: stems with round heads in two colours */
export const Flowers: React.FC<PropBase & { c1?: string; c2?: string }> = ({ c1 = "#e86a8a", c2 = "#f2c84a", ...b }) => {
  const seed = b.seed ?? 1;
  return (
    <Place {...b}>
      <M g={sphG(1, 10)} c="#4a7a3a" p={[0, 0.03, 0]} s={[0.26, 0.06, 0.22]} />
      {Array.from({ length: 9 }, (_, i) => {
        const a = i * 2.39 + seed;
        const r = 0.06 + 0.16 * hash(seed, i);
        const h = 0.22 + 0.12 * hash(seed, i + 9);
        return (
          <group key={i} position={[Math.sin(a) * r, 0, Math.cos(a) * r]} rotation={[Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15]}>
            <M g={cylG(0.006, 0.008, h, 5)} c="#3e6e2e" p={[0, h / 2, 0]} />
            <M g={sphG(0.035, 10)} c={i % 3 ? c1 : c2} p={[0, h, 0]} s={[1, 0.6, 1]} />
            <M g={sphG(0.012, 8)} c="#f8ecc8" p={[0, h + 0.018, 0]} />
          </group>
        );
      })}
    </Place>
  );
};

/** a tuft of grass blades, ~0.25 m: breaks up a flat ground plane */
export const GrassTuft: React.FC<PropBase & { c?: string }> = ({ c = "#6aa04a", ...b }) => {
  const seed = b.seed ?? 1;
  return (
    <Place {...b} yaw={(b.yaw ?? 0) + seed}>
      {[0, 1].map((k) => (
        <M key={k} g={tuftG(seed + k * 11)} c={k ? c : "#86b858"} side={THREE.DoubleSide} cast={false} ink={false} />
      ))}
    </Place>
  );
};
