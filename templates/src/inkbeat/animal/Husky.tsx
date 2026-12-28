// The husky: the animal-kit body plus a tail that curls over its back (the kit's own tails cannot curl forward).
import React from "react";
import * as THREE from "three";
import { Animal, animalPoints } from "./Animal";
import type { AnimalPose } from "./Animal";
import { toonMaterial } from "../mat/materials";
import { geom } from "../props/shared";

const tailG = () => geom("husky-tail", () => {
  // the centre line in the animal's frame (z forward): up and back off the rump, over, and down onto the back
  const c = new THREE.CatmullRomCurve3(([[0, -0.03, 0.03], [0, 0.07, -0.05], [0, 0.18, -0.07], [0.01, 0.26, 0.0], [0.03, 0.25, 0.11], [0.05, 0.17, 0.17]] as const).map((p) => new THREE.Vector3(...p)));
  const n = 40, m = 22, pos: number[] = [], col: number[] = [], idx: number[] = [], f = c.computeFrenetFrames(n, false);
  const dark = new THREE.Color("#363b47"), white = new THREE.Color("#eceae6"), k = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = c.getPoint(u), r = 0.034 + 0.05 * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.03)) ** 0.8 * (u > 0.88 ? Math.sqrt(Math.max(0, 1 - ((u - 0.88) / 0.12) ** 2)) : 1) - (u > 0.88 ? 0.034 * ((u - 0.88) / 0.12) ** 2 : 0);
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * Math.PI * 2, w = Math.max(0.001, r) * (1 + 0.09 * Math.sin(a * 5 + u * 26) + 0.05 * Math.sin(a * 9 - u * 40));
      const q = p.clone().addScaledVector(f.normals[i], Math.cos(a) * w).addScaledVector(f.binormals[i], Math.sin(a) * w);
      pos.push(q.x, q.y, q.z);
      k.copy(dark).lerp(white, THREE.MathUtils.smoothstep(u + 0.05 * Math.sin(a * 4), 0.62, 0.7));
      col.push(k.r, k.g, k.b);
      if (i < n && j < m) { const s = i * (m + 1) + j; idx.push(s, s + m + 1, s + 1, s + 1, s + m + 1, s + m + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // outward: the first ring's normals must point away from the centre line
  const N = g.attributes.normal, P0 = c.getPoint(0.5), mid = Math.round(n / 2) * (m + 1);
  if ((pos[mid * 3] - P0.x) * N.getX(mid) + (pos[mid * 3 + 1] - P0.y) * N.getY(mid) + (pos[mid * 3 + 2] - P0.z) * N.getZ(mid) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
});
/** wag: degrees each way; hz: how fast */
export const Husky: React.FC<{ pose: AnimalPose; t: number; wag?: number; hz?: number }> = ({ pose, t, wag = 10, hz = 1.6 }) => {
  const at = animalPoints("husky", pose).tailhead;
  return (
    <group userData={{ solid: "husky" }}>
      <Animal species="husky" pose={pose} />
      <group position={at} rotation={[0, pose.yaw ?? 0, 0]}>
        <group rotation={[(-(pose.rear ?? 0) * Math.PI) / 180, 0, ((wag * Math.PI) / 180) * Math.sin(t * hz * Math.PI * 2)]}>
          <mesh geometry={tailG()} material={toonMaterial({ color: "#ffffff", vertexColors: true })} castShadow receiveShadow />
        </group>
      </group>
    </group>
  );
};
/** flat on the belly, front paws out, chin up */
export const LIE: AnimalPose = {
  drop: 0.285,
  legs: { FL: { free: [-40, 100, -5, -10] }, FR: { free: [-40, 100, -5, -10] }, HL: { free: [31, -58, 97, 0] }, HR: { free: [31, -58, 97, 0] } },
};
