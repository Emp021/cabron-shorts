// Peanut the hamster: one seamless sculpted body (plan/ham_build.py -> public/outlet/ham.bin + ham.json) deformed on
// the CPU every frame (a pure function of the pose: squash / stretch about the ground, a head nod / turn weighted by
// z), plus parts carried by the head: glossy black eyes with two catchlights and fur lids (blinks, sleepy, shut
// "‿" when asleep), round cupped ears with pink insides, whiskers, a forehead tuft, a tongue when he is spent; and
// parts on the body: four pink paws that cycle when he runs, a tail stub.
//
// Frame: Peanut faces +z, +x is HIS LEFT, y up, the ground at y = 0, about 1 unit nose to rump (scale with `s`).
import React, { useMemo } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { toonMaterial } from "../inkbeat/mat/materials";
import type { V3 } from "../inkbeat/types";

type Hdr = { verts: number; tris: number; offsets: number[]; palette: string[]; eyeL: V3; eyeR: number; earL: V3; nose: V3; tail: V3; pawF: V3; pawH: V3 };
type HamData = { hdr: Hdr; pos: Float32Array; nrm: Float32Array; idx: Uint32Array; fur: Float32Array; region: Uint8Array };

let hamP: Promise<HamData> | null = null;
let hamD: HamData | null = null;
const loadHam = () => {
  if (!hamP)
    hamP = Promise.all([fetch(staticFile("outlet/ham.json")).then((r) => r.json() as Promise<Hdr>), fetch(staticFile("outlet/ham.bin")).then((r) => r.arrayBuffer())]).then(([hdr, buf]) => {
      const n = hdr.verts;
      const o = hdr.offsets;
      hamD = {
        hdr,
        pos: new Float32Array(buf, o[0], n * 3),
        nrm: new Float32Array(buf, o[1], n * 3),
        idx: new Uint32Array(buf, o[2], hdr.tris * 3),
        fur: new Float32Array(buf, o[3], n),
        region: new Uint8Array(buf, o[4], n),
      };
      return hamD;
    });
  return hamP;
};
/** call at the composition level (outside the canvas), like useFonts: true once the hamster is loaded */
export const useHamReady = () => {
  const [ready, setReady] = React.useState(!!hamD);
  const [h] = React.useState(() => (hamD ? null : delayRender("hamster mesh")));
  React.useEffect(() => {
    if (hamD) {
      if (h !== null) continueRender(h);
      return;
    }
    loadHam().then(() => {
      setReady(true);
      if (h !== null) continueRender(h);
    });
  }, [h]);
  return ready;
};

export type HamPose = {
  pos: V3;
  yaw?: number;
  /** uniform scale (1 = one unit nose to rump) */
  s?: number;
  /** whole body pitch (deg, + = nose down) and roll (deg, + = toward his right) about the belly */
  pitch?: number;
  roll?: number;
  /** 1 = rest; < 1 squashes down (and bulges), > 1 stretches up */
  squash?: number;
  /** z stretch (a leap / a dash) */
  stretch?: number;
  /** head nod (deg, + = down) and turn (deg, + = toward his left) */
  nod?: number;
  turn?: number;
  /** 0 open .. 1 shut; asleep draws the shut "‿" line */
  blink?: number;
  asleep?: boolean;
  /** wide startled eyes (bigger catchlight, lids up) */
  wide?: boolean;
  /** the run cycle: phase (rad) and amount 0..1 */
  run?: number;
  runAmt?: number;
  /** tongue out (spent) */
  tongue?: boolean;
  /** ears folded back (deg) */
  earsBack?: number;
  /** 0..1 lying flat out, spent (paws splayed forward and back) */
  flop?: number;
};

const D = Math.PI / 180;
const sstep = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const PIVOT = new THREE.Vector3(0, 0.36, 0.1); // the head turns about the top of the chest

/** the head transform (rest body frame -> posed body frame, before squash) */
const headMatrix = (nod: number, turn: number) => {
  const m = new THREE.Matrix4().makeTranslation(PIVOT.x, PIVOT.y, PIVOT.z);
  m.multiply(new THREE.Matrix4().makeRotationY(turn * D));
  m.multiply(new THREE.Matrix4().makeRotationX(nod * D));
  m.multiply(new THREE.Matrix4().makeTranslation(-PIVOT.x, -PIVOT.y, -PIVOT.z));
  return m;
};

const bodyGeometry = (d: HamData) => {
  const g = new THREE.BufferGeometry();
  const n = d.hdr.verts;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const cols = d.hdr.palette.map((h) => new THREE.Color(h));
  const C = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const c = cols[d.region[v]] ?? cols[0];
    // the fur shade only on fur (not the nose / mouth)
    const f = d.region[v] >= 3 ? 1 : d.fur[v];
    C[v * 3] = c.r * f;
    C[v * 3 + 1] = c.g * f;
    C[v * 3 + 2] = c.b * f;
  }
  g.setAttribute("color", new THREE.BufferAttribute(C, 3));
  g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 1.2);
  return g;
};

/** deform the rest mesh into the posed one: head rotation weighted by z, then squash / stretch about the ground */
const deformInto = (d: HamData, pose: HamPose, P: Float32Array, N: Float32Array) => {
  const hm = headMatrix(pose.nod ?? 0, pose.turn ?? 0);
  const e = hm.elements;
  const sq = pose.squash ?? 1;
  const st = pose.stretch ?? 1;
  const flop = pose.flop ?? 0;
  const sy = sq * (1 - 0.22 * flop);
  const sx = (1 / Math.sqrt(sq)) * (1 + 0.12 * flop);
  const sz = st * (1 / Math.sqrt(sq)) * (1 + 0.08 * flop);
  const n = d.hdr.verts;
  const src = d.pos;
  const nr = d.nrm;
  for (let v = 0; v < n; v++) {
    const i = v * 3;
    const x = src[i], y = src[i + 1], z = src[i + 2];
    const w = sstep(0.04, 0.3, z);
    // rotated copy (the head), blended by w
    const hx = e[0] * x + e[4] * y + e[8] * z + e[12];
    const hy = e[1] * x + e[5] * y + e[9] * z + e[13];
    const hz = e[2] * x + e[6] * y + e[10] * z + e[14];
    const px = x + (hx - x) * w, py = y + (hy - y) * w, pz = z + (hz - z) * w;
    P[i] = px * sx;
    P[i + 1] = py * sy;
    P[i + 2] = pz * sz;
    const ax = nr[i], ay = nr[i + 1], az = nr[i + 2];
    const bx = e[0] * ax + e[4] * ay + e[8] * az, by = e[1] * ax + e[5] * ay + e[9] * az, bz = e[2] * ax + e[6] * ay + e[10] * az;
    // normals under a scale transform: divide by the scale, renormalize
    let qx = (ax + (bx - ax) * w) / sx, qy = (ay + (by - ay) * w) / sy, qz = (az + (bz - az) * w) / sz;
    const l = Math.hypot(qx, qy, qz) || 1;
    qx /= l;
    qy /= l;
    qz /= l;
    N[i] = qx;
    N[i + 1] = qy;
    N[i + 2] = qz;
  }
};

// ------------------------------------------------------------------ parts
const mats = new Map<string, THREE.Material>();
const mat = (c: string, o: { e?: string; ei?: number; vc?: boolean } = {}) => {
  const k = `${c}|${o.e}|${o.ei}|${o.vc}`;
  let m = mats.get(k);
  if (!m) {
    m = toonMaterial({ color: c, emissive: o.e, emissiveIntensity: o.ei, vertexColors: o.vc });
    mats.set(k, m);
  }
  return m;
};
const geos = new Map<string, THREE.BufferGeometry>();
const cached = (k: string, f: () => THREE.BufferGeometry) => {
  let g = geos.get(k);
  if (!g) {
    g = f();
    geos.set(k, g);
  }
  return g;
};
const sphere = (r: number, n = 24) => cached(`s${r}|${n}`, () => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)));
/** a lid: a shell over the top of the eye, quantized to 12 steps (bounded cache) */
const lid = (r: number, k: number) => {
  const q = Math.round(Math.min(1, Math.max(0, k)) * 12) / 12;
  return cached(`l${r}|${q}`, () => new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.max(0.02, q * Math.PI)));
};
const arc = (r: number, t: number) => cached(`a${r}|${t}`, () => new THREE.TorusGeometry(r, t, 8, 24, Math.PI * 0.75));
const cone = (r: number, h: number) => cached(`k${r}|${h}`, () => new THREE.ConeGeometry(r, h, 10));
const cyl = (r: number, h: number) => cached(`c${r}|${h}`, () => new THREE.CylinderGeometry(r, r * 0.5, h, 6));

const FUR = "#d27424";
const FUR_DK = "#b8661e";
const PINK = "#f7a8b4";
const PINK_DK = "#e4808f";

/** the eye: origin at the eyeball centre, +z = straight out of the head (the gaze), +y = up */
const Eye: React.FC<{ r: number; blink: number; asleep: boolean; wide: boolean }> = ({ r, blink, asleep, wide }) => (
  <group>
    <mesh geometry={sphere(r, 28)} material={mat("#120c10")} />
    {!asleep && blink < 0.9 ? (
      <>
        <mesh geometry={sphere(r * (wide ? 0.34 : 0.28), 14)} material={mat("#ffffff", { e: "#ffffff", ei: 1 })} position={[r * 0.3, r * 0.38, r * 0.84]} userData={{ outline: false }} />
        <mesh geometry={sphere(r * 0.13, 10)} material={mat("#ffffff", { e: "#ffffff", ei: 1 })} position={[-r * 0.32, -r * 0.3, r * 0.9]} userData={{ outline: false }} />
      </>
    ) : null}
    {asleep ? (
      <>
        <mesh geometry={lid(r * 1.07, 1)} material={mat(FUR)} userData={{ outline: false }} />
        {/* the shut eye: a dark "‿" across the closed lid */}
        <mesh geometry={arc(r * 0.72, r * 0.11)} material={mat("#2a1410")} position={[0, -r * 0.05, r * 1.02]} rotation={[0, 0, Math.PI + Math.PI * 0.125]} userData={{ outline: false }} />
      </>
    ) : blink > 0.04 ? (
      <mesh geometry={lid(r * 1.07, wide ? blink * 0.6 : blink)} material={mat(FUR)} userData={{ outline: false }} />
    ) : null}
  </group>
);

/** a round, cupped ear: origin at the root, the pink inside facing +z */
const Ear: React.FC = () => (
  <group>
    <mesh geometry={sphere(1, 24)} material={mat("#b8764e")} scale={[0.085, 0.095, 0.024]} position={[0, 0.07, 0]} />
    <mesh geometry={sphere(1, 20)} material={mat(PINK)} scale={[0.062, 0.07, 0.013]} position={[0, 0.072, 0.013]} userData={{ outline: false }} />
  </group>
);

/** a paw: a soft pink pad with three toe bumps toward +z */
const Paw: React.FC<{ len: number }> = ({ len }) => (
  <group>
    <mesh geometry={sphere(1, 18)} material={mat(PINK)} scale={[0.04, 0.026, len]} />
    {[-1, 0, 1].map((k) => (
      <mesh key={k} geometry={sphere(0.0135, 10)} material={mat(PINK)} position={[k * 0.024, -0.004, len * 0.88]} />
    ))}
  </group>
);

export const Hamster: React.FC<{ pose: HamPose; castShadow?: boolean }> = ({ pose, castShadow = true }) => {
  if (!hamD) throw new Error("hamster not loaded: call useHamReady() first");
  const d = hamD;
  const h = d.hdr;
  const geo = useMemo(() => bodyGeometry(d), [d]);
  deformInto(d, pose, (geo.attributes.position as THREE.BufferAttribute).array as Float32Array, (geo.attributes.normal as THREE.BufferAttribute).array as Float32Array);
  (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
  const bodyMat = mat("#ffffff", { vc: true });

  const sq = pose.squash ?? 1;
  const st = pose.stretch ?? 1;
  const flop = pose.flop ?? 0;
  const sy = sq * (1 - 0.22 * flop);
  const sx = (1 / Math.sqrt(sq)) * (1 + 0.12 * flop);
  const sz = st * (1 / Math.sqrt(sq)) * (1 + 0.08 * flop);
  // the head parts ride the head transform, then the same squash (approximated at the part's origin)
  const hm = headMatrix(pose.nod ?? 0, pose.turn ?? 0);
  const S = new THREE.Matrix4().makeScale(sx, sy, sz);
  const headM = S.clone().multiply(hm);
  const blink = pose.blink ?? 0;
  const run = pose.run ?? 0;
  const ra = pose.runAmt ?? 0;
  const head = new THREE.Vector3(0, 0.45, 0.29);
  const eye = (s: 1 | -1) => {
    const c = new THREE.Vector3(h.eyeL[0] * s, h.eyeL[1], h.eyeL[2]);
    const out = c.clone().sub(head).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out);
    // keep the eye's up roughly world up
    const e = new THREE.Euler().setFromQuaternion(q, "YXZ");
    e.z = 0;
    return { c, e };
  };
  // paws: front pair under the chest, hind pair under the haunches; a run cycle swings them (diagonal pairs)
  const paw = (front: boolean, s: 1 | -1): { p: V3; r: V3 } => {
    const base = front ? h.pawF : h.pawH;
    const ph = run + (front ? 0 : Math.PI) + (s > 0 ? 0 : Math.PI * 0.5);
    const swing = ra * 0.07 * Math.sin(ph);
    const lift = ra * 0.035 * Math.max(0, Math.cos(ph));
    const fl = flop * (front ? 0.12 : -0.1);
    return {
      p: [base[0] * s * sx * (1 + 0.25 * flop), base[1] + lift, (base[2] + swing + fl) * sz],
      r: [-(ra * 0.5 * Math.cos(ph)), 0, 0],
    };
  };
  return (
    <group position={pose.pos} rotation={[0, pose.yaw ?? 0, 0]} scale={pose.s ?? 1}>
      <group rotation={[(pose.pitch ?? 0) * D, 0, -(pose.roll ?? 0) * D]}>
        <mesh geometry={geo} material={bodyMat} castShadow={castShadow} receiveShadow frustumCulled={false} />
        <group matrixAutoUpdate={false} matrix={headM}>
          {([1, -1] as const).map((s) => {
            const { c, e } = eye(s);
            return (
              <group key={s} position={c} rotation={e}>
                <Eye r={h.eyeR} blink={blink} asleep={!!pose.asleep} wide={!!pose.wide} />
              </group>
            );
          })}
          {([1, -1] as const).map((s) => (
            <group key={`e${s}`} position={[h.earL[0] * s, h.earL[1] - 0.04, h.earL[2]]} rotation={new THREE.Euler((-12 - (pose.earsBack ?? 0)) * D, s * 28 * D, s * -22 * D, "YXZ")}>
              <Ear />
            </group>
          ))}
          {/* a little forehead tuft (three soft points leaning back) */}
          {[-1, 0, 1].map((k) => (
            <mesh key={`t${k}`} geometry={cone(0.022, 0.07)} material={mat(FUR_DK)} position={[k * 0.026, 0.655 - Math.abs(k) * 0.012, 0.29 - Math.abs(k) * 0.01]} rotation={[-0.75, 0, -k * 0.35]} />
          ))}
          {/* whiskers: three a side from the muzzle */}
          {([1, -1] as const).map((s) =>
            [0, 1, 2].map((k) => (
              <mesh key={`w${s}${k}`} geometry={cyl(0.0035, 0.16)} material={mat("#5a3a2c")}
                position={[s * 0.1, 0.4 - k * 0.018, 0.5]} rotation={[0, 0, s * (Math.PI / 2 + 0.25 - k * 0.22)]} userData={{ outline: false }} />
            )),
          )}
          {/* the nose: a soft pink button on the muzzle tip */}
          <mesh geometry={sphere(1, 18)} material={mat("#c83a5e")} scale={[0.036, 0.026, 0.026]} position={[h.nose[0], h.nose[1] + 0.004, h.nose[2] - 0.004]} />
          {pose.tongue ? <mesh geometry={sphere(1, 16)} material={mat(PINK_DK)} scale={[0.026, 0.012, 0.034]} position={[0.0, 0.345, 0.56]} rotation={[0.5, 0, 0]} /> : null}
        </group>
        {([1, -1] as const).flatMap((s) =>
          [true, false].map((front) => {
            const pw = paw(front, s);
            return (
              <group key={`p${s}${front}`} position={pw.p} rotation={pw.r}>
                <Paw len={front ? 0.045 : 0.07} />
              </group>
            );
          }),
        )}
        <mesh geometry={sphere(1, 14)} material={mat(FUR_DK)} scale={[0.035 * sx, 0.03 * sy, 0.04 * sz]} position={[h.tail[0], h.tail[1] * sy, h.tail[2] * sz]} />
      </group>
    </group>
  );
};
