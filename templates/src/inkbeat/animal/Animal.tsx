// The animal kit: ONE component for every four-legged species built by plan/animal/animal_build.py (public/animals/
// <species>.bin + .json). The body is one seamless sculpted, painted mesh deformed on the CPU by the shared 23-bone
// quadruped rig every frame (a pure function of the pose, so every render tab and every frame agree). Eyes, ears,
// horns and the tail are separate parts described by the species file (hdr.parts) and carried by the head / pelvis.
//
// Frame: the animal faces +z, +x is ITS LEFT, y up, the ground at y = 0. Pose angles in degrees.
//   const ready = useAnimalsReady(["dog"]);            // at the composition level, like useFonts
//   <Animal species="dog" pose={{ ...walkPose("dog", t), head: [-8, 10, 0] }} />
import React, { useMemo } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { toonMaterial } from "../mat/materials";
import type { V3 } from "../types";

// ------------------------------------------------------------------ data
type EyeSpec = { r: number; ball: string; iris: string; irisCap: number; pupil: "bar" | "round" | "slit"; pupilW: number; pupilH: number; lid: string; yaw: number; pitch: number };
type EarSpec = { shape: "leaf" | "flop" | "point"; len: number; width: number; outer: string; inner: string; rim: string; fringe: string; twist: number; yaw: number; roll: number };
type HornSpec = { color: string; len: number; rise: number; r: number };
type TailSpec = {
  style: "switch" | "brush";
  len: number;
  r0: number;
  r1: number;
  tuft: number;
  color: string;
  tip: string;
  tipFrom?: number;
  droop: number;
  dir: V3;
  curl?: number;
};
type Hdr = {
  species: string;
  verts: number;
  tris: number;
  offsets: number[];
  bones: { name: string; parent: string | null; pos: V3 }[];
  palette: string[];
  head: { origin: V3; pitch: number };
  footF: V3;
  footH: V3;
  bounds: [V3, V3];
  headLocal: Record<string, V3>;
  headWorld: Record<string, V3>;
  world: Record<string, V3 | V3[]>;
  parts: { eye: EyeSpec; ear?: EarSpec; horn?: HornSpec; tail?: TailSpec };
};
export type AnimalData = { hdr: Hdr; pos: Float32Array; nrm: Float32Array; idx: Uint32Array; sw: Uint16Array; si: Uint8Array; region: Uint8Array };

const loaded = new Map<string, AnimalData>();
const loading = new Map<string, Promise<AnimalData>>();
const load = (sp: string) => {
  let p = loading.get(sp);
  if (!p) {
    p = Promise.all([fetch(staticFile(`animals/${sp}.json`)).then((r) => r.json() as Promise<Hdr>), fetch(staticFile(`animals/${sp}.bin`)).then((r) => r.arrayBuffer())]).then(([hdr, buf]) => {
      const n = hdr.verts;
      const o = hdr.offsets;
      const d: AnimalData = {
        hdr,
        pos: new Float32Array(buf, o[0], n * 3),
        nrm: new Float32Array(buf, o[1], n * 3),
        idx: new Uint32Array(buf, o[2], hdr.tris * 3),
        sw: new Uint16Array(buf, o[3], n * 4),
        si: new Uint8Array(buf, o[4], n * 4),
        region: new Uint8Array(buf, o[5], n),
      };
      loaded.set(sp, d);
      return d;
    });
    loading.set(sp, p);
  }
  return p;
};
/** for code that poses an animal outside a component (a blur plan in calculateMetadata): await this first */
export const loadAnimals = (species: string[]) => Promise.all(species.map(load));
/** call at the composition level (outside the canvas), like useFonts: true once every species is loaded */
export const useAnimalsReady = (species: string[]) => {
  const key = species.join(",");
  const all = () => species.every((s) => loaded.has(s));
  const [ready, setReady] = React.useState(all);
  const [h] = React.useState(() => (all() ? null : delayRender(`animals ${key}`)));
  React.useEffect(() => {
    if (all()) return;
    Promise.all(species.map(load)).then(() => {
      setReady(true);
      if (h !== null) continueRender(h);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ready;
};
export const animalData = (sp: string) => {
  const d = loaded.get(sp);
  if (!d) throw new Error(`animal "${sp}" not loaded: call useAnimalsReady(["${sp}"]) first`);
  return d;
};

// ------------------------------------------------------------------ pose
/** a leg: planted (foot at a ground-frame target, the lowest two segments kept at their rest direction; omit `foot`
 * for the rest foot) or free segment angles (deg; + swings the lower end FORWARD) */
export type LegPose = { foot?: V3 } | { free: [number, number, number, number] };
export type Leg = "FL" | "FR" | "HL" | "HR";
export type AnimalPose = {
  /** ground placement and heading (yaw 0 faces +z, radians) */
  pos?: V3;
  yaw?: number;
  /** whole-body pitch, + = nose UP, about the hip joints (rearing, sitting), and a lift / drop of that pivot (m) */
  rear?: number;
  drop?: number;
  /** + bends down */
  spine?: number;
  chest?: number;
  /** [down, toward its left] */
  neck?: [number, number];
  /** [down, toward its left, roll] */
  head?: [number, number, number?];
  /** [open, side] */
  jaw?: [number, number];
  legs?: Partial<Record<Leg, LegPose>>;
  /** ear angles [left, right]: + swings the ear UP; earsBack + folds both back */
  ears?: [number, number];
  earsBack?: number;
  /** the tail: time for its swish / wag (s), amount (0..1.5), wag speed (Hz; cow ~0.55, happy dog ~3) */
  tailT?: number;
  tailSwish?: number;
  tailHz?: number;
  /** the tail's carriage: + lifts it (deg) */
  tailLift?: number;
  /** where the tail trails once it reaches the ground (local, horizontal; default: straight behind) */
  tailRest?: V3;
  /** 0 open .. 1 shut */
  blink?: number;
  /** the eyes' gaze offset [left/right, up/down] (deg) */
  gaze?: [number, number];
};

const D = Math.PI / 180;
const rx = (a: number) => new THREE.Matrix4().makeRotationX(a * D);
const ry = (a: number) => new THREE.Matrix4().makeRotationY(a * D);
const rz = (a: number) => new THREE.Matrix4().makeRotationZ(a * D);
const tr = (v: THREE.Vector3 | V3) => (Array.isArray(v) ? new THREE.Matrix4().makeTranslation(v[0], v[1], v[2]) : new THREE.Matrix4().makeTranslation(v.x, v.y, v.z));
/** angle of a (y, z) direction for a rotation about x: Rx(θ) multiplies y + iz by e^{iθ} */
const ang = (y: number, z: number) => Math.atan2(z, y);

export type AnimalRig = { world: THREE.Matrix4[]; skin: THREE.Matrix4[]; G: THREE.Matrix4; index: Record<string, number> };

/** a leg's rest foot in the ground frame */
export const restFoot = (sp: string, l: Leg): V3 => {
  const { hdr } = animalData(sp);
  const h = l[0] === "F" ? hdr.footF : hdr.footH;
  return [l[1] === "L" ? h[0] : -h[0], h[1], h[2]];
};

/** solve the rig for a pose (cheap: 24 bones) */
export const animalRig = (sp: string, pose: AnimalPose): AnimalRig => {
  const { hdr } = animalData(sp);
  const B = hdr.bones;
  const index: Record<string, number> = {};
  B.forEach((b, i) => (index[b.name] = i));
  const J = B.map((b) => new THREE.Vector3(...b.pos));
  const local: THREE.Matrix4[] = B.map(() => new THREE.Matrix4());
  const world: THREE.Matrix4[] = [];
  const hip = new THREE.Vector3(0, J[index.HL1].y, J[index.HL1].z);
  const P = tr([0, -(pose.drop ?? 0), 0]).multiply(tr(hip)).multiply(rx(-(pose.rear ?? 0))).multiply(tr(hip.clone().negate()));
  const footRest = (l: string) => new THREE.Vector3(...restFoot(sp, l as Leg));
  const headUp = new THREE.Vector3(0, Math.cos(hdr.head.pitch), Math.sin(hdr.head.pitch));
  const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
  for (let i = 0; i < B.length; i++) {
    const b = B[i];
    const name = b.name;
    if (!/^[FH][LR][1234]$/.test(name)) {
      if (name === "spine") local[i] = rx(pose.spine ?? 0);
      else if (name === "chest") local[i] = rx(pose.chest ?? 0);
      // the neck's bend is shared by its two bones, most at the base (one joint creases the skin on a big bend)
      else if (name === "neck") local[i] = ry((pose.neck?.[1] ?? 0) * 0.5).multiply(rx((pose.neck?.[0] ?? 0) * 0.65));
      else if (name === "neck2") local[i] = ry((pose.neck?.[1] ?? 0) * 0.5).multiply(rx((pose.neck?.[0] ?? 0) * 0.35));
      else if (name === "head") local[i] = ry(pose.head?.[1] ?? 0).multiply(rx(pose.head?.[0] ?? 0)).multiply(rz(pose.head?.[2] ?? 0));
      else if (name === "jaw") local[i] = new THREE.Matrix4().makeRotationAxis(headUp, (pose.jaw?.[1] ?? 0) * D).multiply(rx(pose.jaw?.[0] ?? 0));
    }
    // a leg: solve its whole chain when its first bone comes up (the parent's world matrix is known by then). Every
    // rotation that reaches a leg is about x, so a leg lives in its own (y, z) plane.
    if (/^[FH][LR]1$/.test(name)) {
      const l = name.slice(0, 2) as Leg;
      const chain = [1, 2, 3, 4].map((k) => index[`${l}${k}`]);
      const lp = pose.legs?.[l] ?? {};
      const pIdx = index[b.parent!];
      const par = world[pIdx];
      const pe = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().extractRotation(par), "XYZ");
      const parentA = pe.x / D;
      const pts = [...chain.map((c) => J[c]), footRest(l)];
      const restA = [0, 1, 2, 3].map((k) => ang(pts[k + 1].y - pts[k].y, pts[k + 1].z - pts[k].z) / D);
      let rots: number[];
      if ("free" in lp) {
        let acc = parentA;
        rots = lp.free.map((f) => (acc += -f));
      } else {
        const target = lp.foot ? new THREE.Vector3(...lp.foot) : footRest(l);
        const k3 = target.clone().add(pts[2].clone().sub(pts[4]));
        const top = new THREE.Vector3().setFromMatrixPosition(par.clone().multiply(tr(pts[0].clone().sub(J[pIdx]))));
        const L1 = pts[1].distanceTo(pts[0]);
        const L2 = pts[2].distanceTo(pts[1]);
        const dy = k3.y - top.y;
        const dz = k3.z - top.z;
        const dd = Math.min(L1 + L2 - 1e-4, Math.max(Math.abs(L1 - L2) + 1e-4, Math.hypot(dy, dz)));
        const base = ang(dy, dz);
        const al = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd))));
        // hind: the stifle bends FORWARD of the hip-hock line; front: the elbow sits BEHIND the shoulder-wrist line
        const a1 = l[0] === "H" ? base - al : base + al;
        const my = Math.cos(a1) * L1;
        const mz = Math.sin(a1) * L1;
        const a2 = ang(dy - my, dz - mz);
        rots = [wrap(a1 / D - restA[0]), wrap(a2 / D - restA[1]), 0, 0];
      }
      let prev = parentA;
      for (let k = 0; k < 4; k++) {
        local[chain[k]] = rx(wrap(rots[k] - prev));
        prev = rots[k];
      }
    }
    if (b.parent === null) world[i] = P.clone().multiply(tr(J[i])).multiply(local[i]);
    else {
      const pi = index[b.parent];
      world[i] = world[pi].clone().multiply(tr(J[i].clone().sub(J[pi]))).multiply(local[i]);
    }
  }
  const skin = world.map((w, i) => w.clone().multiply(tr(J[i].clone().negate())));
  const G = new THREE.Matrix4().makeRotationY(pose.yaw ?? 0).setPosition(...(pose.pos ?? [0, 0, 0]));
  return { world, skin, G, index };
};

/** a rest-pose point carried by a bone, in WORLD space */
export const animalPoint = (rig: AnimalRig, bone: string, rest: V3): V3 => {
  const v = new THREE.Vector3(...rest).applyMatrix4(rig.skin[rig.index[bone]]).applyMatrix4(rig.G);
  return [v.x, v.y, v.z];
};
/** handy world points for framing a camera on the animal: the nose, the mouth, the eyes, the head top, the chest */
export const animalPoints = (sp: string, pose: AnimalPose) => {
  const rig = animalRig(sp, pose);
  const h = animalData(sp).hdr;
  const e = h.headLocal.eyeL;
  const toW = (q: V3) => {
    const p = h.head.pitch;
    const o = h.head.origin;
    return [o[0] + q[0], o[1] + q[1] * Math.cos(p) - q[2] * Math.sin(p), o[2] + q[1] * Math.sin(p) + q[2] * Math.cos(p)] as V3;
  };
  const chest = h.bones.find((b) => b.name === "chest")!.pos;
  return {
    rig,
    nose: animalPoint(rig, "head", h.headWorld.muzzle),
    mouth: animalPoint(rig, "jaw", h.headWorld.mouth),
    eyes: [animalPoint(rig, "head", toW(e)), animalPoint(rig, "head", toW([-e[0], e[1], e[2]]))] as [V3, V3],
    headTop: animalPoint(rig, "head", [0, h.head.origin[1] + 0.06 * (h.bounds[1][1] / 1.6), h.head.origin[2]]),
    chest: animalPoint(rig, "chest", chest),
    /** the ear roots [left, right] (additive, 2026-12; empty when the species has no ear landmark) */
    ears: (h.headLocal.earL ? [animalPoint(rig, "head", toW(h.headLocal.earL)), animalPoint(rig, "head", toW([-h.headLocal.earL[0], h.headLocal.earL[1], h.headLocal.earL[2]]))] : []) as V3[],
    tailhead: animalPoint(rig, "pelvis", h.world.tailhead as V3),
  };
};

// ------------------------------------------------------------------ gaits (pure functions of time)
const smooth = (x: number) => x * x * (3 - 2 * x);
export type GaitOpts = {
  /** "walk": lateral sequence, 3 feet down most of the time; "trot": diagonal pairs */
  gait?: "walk" | "trot";
  /** stride length (m) and period (s) of one full cycle; lift = how high a swinging foot rises (m) */
  stride?: number;
  period?: number;
  lift?: number;
};
/** where the feet are at time t for a steady gait, in the animal's ground frame, plus how far the body has travelled
 * (dz, along its heading) and a small bob / sway. Spread the result into the pose and add dz to pos along the yaw. */
export const gaitPose = (sp: string, t: number, o: GaitOpts = {}) => {
  const { hdr } = animalData(sp);
  const H = hdr.bones.find((b) => b.name === "chest")!.pos[1];
  const gait = o.gait ?? "walk";
  const stride = o.stride ?? H * (gait === "walk" ? 0.75 : 1.0);
  const period = o.period ?? (gait === "walk" ? 0.9 : 0.55) * Math.sqrt(H / 0.5);
  const lift = o.lift ?? H * 0.1;
  const duty = gait === "walk" ? 0.62 : 0.45;
  const phase: Record<Leg, number> = gait === "walk" ? { HL: 0, FL: 0.25, HR: 0.5, FR: 0.75 } : { FL: 0, HR: 0, FR: 0.5, HL: 0.5 };
  const v = stride / (duty * period);
  const legs: Partial<Record<Leg, LegPose>> = {};
  for (const l of ["FL", "FR", "HL", "HR"] as Leg[]) {
    const f = restFoot(sp, l);
    const u = (((t / period + phase[l]) % 1) + 1) % 1;
    let z: number;
    let y = 0;
    if (u < duty) z = stride / 2 - (u / duty) * stride; // planted: the body walks over it
    else {
      const s = (u - duty) / (1 - duty);
      z = -stride / 2 + smooth(s) * stride;
      y = lift * Math.sin(Math.PI * s);
    }
    legs[l] = { foot: [f[0], f[1] + y, f[2] + z] };
  }
  const w = (2 * Math.PI * t) / period;
  return { legs, dz: v * t, drop: H * 0.012 * (0.5 + 0.5 * Math.cos(2 * w)), spine: 1.5 * Math.sin(2 * w), speed: v };
};

// ------------------------------------------------------------------ CPU skinning
const skinInto = (d: AnimalData, rig: AnimalRig, outP: Float32Array, outN: Float32Array) => {
  const n = d.hdr.verts;
  const S = new Float32Array(rig.skin.length * 12);
  rig.skin.forEach((m, i) => {
    const e = m.elements; // column-major
    S.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], i * 12);
  });
  const P = d.pos;
  const N = d.nrm;
  const si = d.si;
  const sw = d.sw;
  for (let v = 0; v < n; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    const a = N[v * 3], b = N[v * 3 + 1], c = N[v * 3 + 2];
    let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw[v * 4 + k] / 65535;
      if (w === 0) continue;
      const m = si[v * 4 + k] * 12;
      px += w * (S[m] * x + S[m + 1] * y + S[m + 2] * z + S[m + 3]);
      py += w * (S[m + 4] * x + S[m + 5] * y + S[m + 6] * z + S[m + 7]);
      pz += w * (S[m + 8] * x + S[m + 9] * y + S[m + 10] * z + S[m + 11]);
      nx += w * (S[m] * a + S[m + 1] * b + S[m + 2] * c);
      ny += w * (S[m + 4] * a + S[m + 5] * b + S[m + 6] * c);
      nz += w * (S[m + 8] * a + S[m + 9] * b + S[m + 10] * c);
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    outP[v * 3] = px;
    outP[v * 3 + 1] = py;
    outP[v * 3 + 2] = pz;
    outN[v * 3] = nx / l;
    outN[v * 3 + 1] = ny / l;
    outN[v * 3 + 2] = nz / l;
  }
};

const bodyGeometry = (d: AnimalData) => {
  const g = new THREE.BufferGeometry();
  const n = d.hdr.verts;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("restPos", new THREE.BufferAttribute(d.pos, 3));
  const cols = d.hdr.palette.map((h) => new THREE.Color(h));
  const C = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const c = cols[d.region[v]] ?? cols[0];
    C[v * 3] = c.r;
    C[v * 3 + 1] = c.g;
    C[v * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(C, 3));
  g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  const [lo, hi] = d.hdr.bounds;
  const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  // generous bounds: the rig can rear, stretch and turn the body far from its rest box
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), size * 1.2);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(lo[0] - size * 0.5, 0, lo[2] - size * 0.5), new THREE.Vector3(hi[0] + size * 0.5, hi[1] + size * 0.5, hi[2] + size * 0.5));
  return g;
};

// ------------------------------------------------------------------ parts
const mat = (c: string) => toonMaterial({ color: c });
const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = (k: string, f: () => THREE.BufferGeometry) => {
  let g = geoCache.get(k);
  if (!g) {
    if (geoCache.size > 96) geoCache.clear();
    g = f();
    geoCache.set(k, g);
  }
  return g;
};

/** an ear along +x (root at the origin), its inner side facing -y. leaf: a cow's cupped leaf; point: an upright
 * triangle (wolf, fox, cat) cupped forward; flop: a broad rounded flap that folds down (most dogs) */
const earGeometry = (e: EarSpec) =>
  cached(`ear|${JSON.stringify(e)}`, () => {
    const s = new THREE.SphereGeometry(1, 28, 18);
    s.rotateZ(-Math.PI / 2); // poles on the x axis: the root and the tip
    const p = s.attributes.position as THREE.BufferAttribute;
    const C = new Float32Array(p.count * 3);
    const outer = new THREE.Color(e.outer);
    const inner = new THREE.Color(e.inner);
    const fringe = new THREE.Color(e.fringe);
    const rim = new THREE.Color(e.rim);
    const L = e.len;
    const W = e.width;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const u = (x + 1) / 2; // 0 root .. 1 tip
      let half: number;
      let cup: number;
      let thick = W * 0.17 * (1 - 0.6 * u) + W * 0.06;
      let bend = 0;
      if (e.shape === "point") {
        half = W * Math.pow(1 - u, 0.85) * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, u * 1.6)));
        cup = -W * 0.3 * (1 - z * z) * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (1 - u * 0.5);
        thick = W * 0.09 * (1 - 0.6 * u) + W * 0.035; // a thin flap, not a cone
      } else if (e.shape === "flop") {
        half = W * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 0.75 + 0.25))) * (1 - Math.pow(u, 6) * 0.5);
        cup = -W * 0.12 * (1 - z * z) * Math.sin(Math.PI * u);
        thick = W * 0.1 * (1 - 0.4 * u) + W * 0.05;
        bend = W * 0.5 * u * u; // the flap folds in toward the cheek as it hangs
      } else {
        half = W * (0.3 + 0.7 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.03)), 0.65)) * (1 - Math.pow(u, 5) * 0.72);
        cup = -W * 0.36 * (1 - z * z) * Math.sin(Math.PI * Math.min(1, u * 1.1));
      }
      p.setXYZ(i, u * L, y * thick + cup - bend + (y < 0 ? W * 0.06 * (1 - z * z) * Math.sin(Math.PI * u) : 0), z * half);
      const c = y < -0.25 ? (Math.abs(z) > 0.8 && u > 0.18 ? fringe : inner) : y < 0.1 ? rim : outer;
      C.set([c.r, c.g, c.b], i * 3);
    }
    s.setAttribute("color", new THREE.BufferAttribute(C, 3));
    s.computeVertexNormals();
    s.computeBoundingBox();
    return s;
  });

/** a tapered tube along points with per-point radii, written into `g` (positions + normals recomputed) */
const tubeInto = (g: THREE.BufferGeometry, pts: THREE.Vector3[], radii: number[], seg: number) => {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const n = pts.length;
  let normal = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) {
    const t = (i < n - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
    normal = normal.sub(t.clone().multiplyScalar(normal.dot(t))).normalize(); // parallel transport: no twist
    if (normal.lengthSq() < 1e-6) normal = new THREE.Vector3(0, 0, 1).cross(t).normalize();
    const bi = t.clone().cross(normal).normalize();
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const r = radii[i];
      pos.setXYZ(i * (seg + 1) + j, pts[i].x + (normal.x * Math.cos(a) + bi.x * Math.sin(a)) * r, pts[i].y + (normal.y * Math.cos(a) + bi.y * Math.sin(a)) * r, pts[i].z + (normal.z * Math.cos(a) + bi.z * Math.sin(a)) * r);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
};
const tubeGeometry = (n: number, seg: number, colorAt?: (i: number) => THREE.Color) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * (seg + 1) * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1); // counter-clockwise seen from OUTSIDE
    }
  g.setIndex(idx);
  if (colorAt) {
    const C = new Float32Array(n * (seg + 1) * 3);
    for (let i = 0; i < n; i++) {
      const c = colorAt(i);
      for (let j = 0; j <= seg; j++) C.set([c.r, c.g, c.b], (i * (seg + 1) + j) * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(C, 3));
  }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3.2);
  return g;
};

const sphere = (r: number, n: number) => cached(`s${r}|${n}`, () => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)));
const cap = (r: number, th: number) => cached(`c${r}|${th}`, () => new THREE.SphereGeometry(r, 28, 10, 0, Math.PI * 2, 0, th));
/** the pupil, drawn ON the sphere (a cap round +y): bar = wide (cow, goat), round (dog, wolf), slit = tall (cat, fox) */
const pupil = (r: number, sx: number, sz: number) =>
  cached(`p${r}|${sx}|${sz}`, () => {
    const g = new THREE.SphereGeometry(r, 32, 8, 0, Math.PI * 2, 0, 0.5);
    const p = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i) * sx, p.getY(i), p.getZ(i) * sz);
      v.setY(Math.sqrt(Math.max(0, r * r - v.x * v.x - v.z * v.z)));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  });
const lid = (r: number, tl: number) => cached(`l${r.toFixed(4)}|${tl.toFixed(3)}`, () => new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.max(0.01, tl)));

/** the eye (frame: origin at the eyeball centre, +z = the gaze, +y = up). The lids are sculpted into the head; a
 * blink slides a lid down inside the opening (no ink of its own) */
const Eye: React.FC<{ e: EyeSpec; blink: number }> = ({ e, blink }) => {
  const r = e.r;
  const sx = e.pupil === "bar" ? e.pupilW : e.pupil === "slit" ? e.pupilW * 0.45 : e.pupilW;
  const sz = e.pupil === "bar" ? e.pupilH : e.pupil === "slit" ? e.pupilH * 1.9 : e.pupilH;
  return (
    <group>
      <mesh geometry={sphere(r, 28)} material={mat(e.ball)} />
      <mesh geometry={cap(r * 1.004, e.irisCap)} material={mat(e.iris)} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={pupil(r * 1.008, sx, sz)} material={mat("#0c080a")} rotation={[Math.PI / 2, 0, 0]} />
      <mesh
        geometry={sphere(r * 0.13, 12)}
        material={toonMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1 })}
        position={[r * 0.26, r * 0.31, r * 0.95]}
        userData={{ outline: false }}
      />
      {blink > 0.02 ? <mesh geometry={lid(r * 1.035, 1.05 + 1.0 * Math.min(1, blink))} material={mat(e.lid)} userData={{ outline: false }} /> : null}
    </group>
  );
};

// ------------------------------------------------------------------ the animal
const NT = 22;
/** per-instance part overrides (additive, 2026-12): e.g. one body with cropped ears and a docked tail, or a pup's
 * natural ears swapped for trimmed ones mid-shot. `tail: null` removes the tail. */
export type PartsOverride = { eye?: Partial<EyeSpec>; ear?: Partial<EarSpec> | null; tail?: Partial<TailSpec> | null };
export const Animal: React.FC<{ species: string; pose: AnimalPose; castShadow?: boolean; parts?: PartsOverride; head?: React.ReactNode }> = ({ species, pose, castShadow = true, parts: over, head: headKids }) => {
  const d = animalData(species);
  const h = d.hdr;
  const overKey = over ? JSON.stringify(over) : "";
  const parts = useMemo(() => {
    const b = h.parts;
    if (!over) return b;
    return {
      ...b,
      eye: over.eye ? { ...b.eye, ...over.eye } : b.eye,
      ear: over.ear === null ? undefined : over.ear ? { ...(b.ear as EarSpec), ...over.ear } : b.ear,
      tail: over.tail === null ? undefined : over.tail ? { ...(b.tail as TailSpec), ...over.tail } : b.tail,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h, overKey]);
  const geo = useMemo(() => bodyGeometry(d), [d]);
  const tail = parts.tail;
  const tailG = useMemo(
    () => (tail ? tubeGeometry(NT, 10, (i) => new THREE.Color(i / (NT - 1) < (tail.tipFrom ?? (tail.style === "switch" ? 0.63 : 2)) ? tail.color : tail.tip)) : null),
    [tail],
  );
  const hornG = useMemo(() => (parts.horn ? [tubeGeometry(6, 10), tubeGeometry(6, 10)] : null), [parts.horn]);
  const rig = animalRig(species, pose);
  skinInto(d, rig, (geo.attributes.position as THREE.BufferAttribute).array as Float32Array, (geo.attributes.normal as THREE.BufferAttribute).array as Float32Array);
  (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  (geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
  const bodyMat = toonMaterial({ color: "#ffffff", vertexColors: true, restPosition: true });

  // the head frame (rest world) -> posed
  const Sh = rig.skin[rig.index.head];
  const headFrame = new THREE.Matrix4().makeRotationX(h.head.pitch).setPosition(new THREE.Vector3(...h.head.origin)); // local +z down the face
  const headM = Sh.clone().multiply(headFrame);
  const blink = pose.blink ?? 0;
  const gz = pose.gaze ?? [0, 0];

  // the tail: from the tail head along its carriage; a cow's hangs with gravity and swishes, a dog's is carried in
  // a curve and wags
  if (tail && tailG) {
    const Sp = rig.skin[rig.index.pelvis];
    const root = new THREE.Vector3(...(h.world.tailhead as V3)).applyMatrix4(Sp);
    const lift = (pose.tailLift ?? 0) * D;
    const d0 = new THREE.Vector3(...tail.dir).normalize().applyAxisAngle(new THREE.Vector3(1, 0, 0), -lift);
    let dir = d0.transformDirection(Sp);
    const tt = pose.tailT ?? 0;
    const sw = pose.tailSwish ?? 0.4;
    const hz = pose.tailHz ?? (tail.style === "switch" ? 0.55 : 2.2);
    const pts = [root.clone()];
    const radii: number[] = [];
    for (let i = 0; i < NT; i++) {
      const u = i / (NT - 1);
      if (tail.style === "switch")
        radii.push(u < 0.6 ? tail.r0 - (tail.r0 - tail.r1) * (u / 0.6) : tail.r1 + tail.tuft * Math.sin(Math.PI * Math.min(1, (u - 0.6) / 0.42)) * (u > 0.97 ? 0.4 : 1));
      else radii.push((tail.r0 + (tail.r1 - tail.r0) * u) * (1 + 0.35 * Math.sin(Math.PI * Math.min(1, u * 1.2))) * (u > 0.96 ? 0.45 : 1)); // a brush: fuller in the middle
    }
    const step = tail.len / (NT - 1);
    const tailBack = pose.tailRest ? new THREE.Vector3(...pose.tailRest).setY(0) : new THREE.Vector3(0, 0, -1).transformDirection(Sp).setY(0);
    if (tailBack.lengthSq() < 1e-4) tailBack.set(0, 0, -1);
    tailBack.normalize();
    const side = new THREE.Vector3(1, 0, 0).transformDirection(Sp);
    for (let i = 1; i < NT; i++) {
      const u = i / (NT - 1);
      const sway = sw * 0.11 * Math.sin(tt * 2 * Math.PI * hz - u * 2.2) * Math.min(1, u * 2.5);
      if (tail.style === "switch") dir = dir.add(new THREE.Vector3(sway, -tail.droop, 0)).normalize();
      else {
        // a carried tail curls up toward its tip and wags side to side about its root
        const curl = (tail.curl ?? 0) * 0.09;
        dir = dir.add(new THREE.Vector3(0, curl, 0)).addScaledVector(side, sway * 1.6).normalize();
      }
      const p = pts[i - 1].clone().addScaledVector(dir, step);
      const floor = radii[i] + 0.006;
      if (p.y < floor) {
        const flat = dir.clone().setY(0);
        const fl = flat.length();
        dir = (fl > 1e-3 ? flat.divideScalar(fl).lerp(tailBack, 0.35) : tailBack.clone()).normalize();
        p.copy(pts[i - 1]).addScaledVector(dir, step);
        p.y = floor;
      }
      pts.push(p);
    }
    tubeInto(tailG, pts, radii, 10);
  }

  // horns (head-local): out from the poll, curving up; the base sunk into the skull and closed, the tip a point
  if (parts.horn && hornG) {
    const hn = parts.horn;
    const hb = h.headLocal.hornL;
    for (const [i, s] of [[0, 1], [1, -1]] as const) {
      const base = new THREE.Vector3(s * hb[0], hb[1], hb[2]);
      const ptsH = [new THREE.Vector3(-s * hn.len * 0.58, -0.004, 0), ...[0, 0.25, 0.5, 0.75, 1].map((u) => new THREE.Vector3(s * hn.len * u * (1 - 0.25 * u), hn.rise * 0.19 * u + hn.rise * u * u, -hn.rise * 0.48 * u * u))];
      tubeInto(hornG[i], ptsH.map((p) => p.add(base)), [0, hn.r, hn.r * 0.86, hn.r * 0.69, hn.r * 0.45, 0], 10);
    }
  }

  const ears = pose.ears ?? [0, 0];
  const back = pose.earsBack ?? 0;
  const eye = parts.eye;
  const ear = parts.ear;
  const eL = h.headLocal.eyeL;
  const aL = h.headLocal.earL;
  const eyeAim = (s: 1 | -1) => new THREE.Euler((eye.pitch - gz[1]) * D, s * (eye.yaw - gz[0] * s) * D, 0, "YXZ");
  return (
    <group position={pose.pos ?? [0, 0, 0]} rotation={[0, pose.yaw ?? 0, 0]}>
      <mesh geometry={geo} material={bodyMat} castShadow={castShadow} receiveShadow frustumCulled={false} />
      {tailG ? <mesh geometry={tailG} material={toonMaterial({ color: "#ffffff", vertexColors: true })} castShadow={castShadow} receiveShadow frustumCulled={false} /> : null}
      <group matrixAutoUpdate={false} matrix={headM}>
        {([1, -1] as const).map((s) => (
          <React.Fragment key={s}>
            <group position={[s * eL[0], eL[1], eL[2]]} rotation={eyeAim(s)}>
              <Eye e={eye} blink={blink} />
            </group>
            {ear && aL ? (
              <group position={[s * aL[0], aL[1], aL[2]]} rotation={new THREE.Euler(0, s * (ear.yaw + back) * D, s * (ear.roll + ears[s > 0 ? 0 : 1]) * D, "YZX")}>
                <mesh geometry={earGeometry(ear)} material={toonMaterial({ color: "#ffffff", vertexColors: true })} scale={[s, 1, 1]} rotation={[ear.twist, 0, 0]} castShadow={castShadow} />
              </group>
            ) : null}
          </React.Fragment>
        ))}
        {hornG && parts.horn ? (
          <>
            <mesh geometry={hornG[0]} material={mat(parts.horn.color)} castShadow={castShadow} />
            <mesh geometry={hornG[1]} material={mat(parts.horn.color)} castShadow={castShadow} />
          </>
        ) : null}
        {/* anything carried by the head, in head-local space (+z down the face; the ear roots are at headLocal.earL) */}
        {headKids}
      </group>
    </group>
  );
};
