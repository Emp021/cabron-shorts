// One world through one camera: LookLights (hemisphere + shadowed key + rim + fill + fog + toon tint) for the mood,
// a lens-side fill, an optional sky dome, your scene, and the post chain (ink, grade, bloom, DOF, vignette).
// A pure function of its props: the camera is set every render, the shadow box is snapped (core/shadows.ts).
import { useFrame, useThree } from "@react-three/fiber";
import { getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import * as THREE from "three";
import { hullUniforms } from "../char/material";
import { applyToon, LookLights, LookSky } from "../lookdev/LookRig";
import { makeAir } from "../post/air";
import type { AirOpts } from "../post/air";
import { PostFX } from "../post/PostFX";
import type { V3 } from "../types";
import { moodOf } from "./moods";
import { probed, probeOn } from "./probe";
import type { MoodPreset } from "./moods";
import { checkSolid } from "./solid";
import { shotLight } from "./shadows"; // also patches three's screen-locked PCF dither
import type { Cam } from "./shadows";

export type { Cam };

const CamSet: React.FC<{ cam: Cam; far: number }> = ({ cam, far }) => {
  const { camera } = useThree();
  const c = camera as THREE.PerspectiveCamera;
  c.fov = cam.fov;
  c.near = 0.02;
  c.far = far;
  c.position.set(...cam.pos);
  const dir = new THREE.Vector3(...cam.look).sub(c.position).normalize();
  c.up.copy(new THREE.Vector3(0, 1, 0).applyAxisAngle(dir, ((cam.roll ?? 0) * Math.PI) / 180));
  c.lookAt(...cam.look);
  c.updateProjectionMatrix();
  return null;
};
const ToonSync: React.FC<{ look: MoodPreset }> = ({ look }) => {
  useFrame(() => applyToon(look), 0);
  return null;
};
const CamFill: React.FC<{ cam: Cam; color: string; intensity: number }> = ({ cam, color, intensity }) => {
  const target = React.useMemo(() => new THREE.Object3D(), []);
  target.position.set(...cam.look);
  target.updateMatrixWorld();
  const d = new THREE.Vector3(...cam.pos).sub(new THREE.Vector3(...cam.look));
  const side = new THREE.Vector3(0, 1, 0).cross(d).normalize();
  const p = new THREE.Vector3(...cam.pos).addScaledVector(side, d.length() * 0.3).add(new THREE.Vector3(0, d.length() * 0.35, 0));
  return (
    <>
      <primitive object={target} />
      <directionalLight position={[p.x, p.y, p.z]} target={target} color={color} intensity={intensity} />
    </>
  );
};

/** check stills only: prints the camera and every character's joints for plan/closeups.py (last child, so it runs last) */
const ProbeOut: React.FC<{ cam: Cam; width: number; height: number }> = ({ cam, width, height }) => {
  React.useLayoutEffect(() => {
    if (probeOn()) console.log("INKPROBE " + JSON.stringify({ cam, width, height, chars: probed() }));
  });
  return null;
};

/** plan/solid_check.mjs: measures the frame instead of drawing it (priority 1, so nothing is rendered) */
const SolidOut: React.FC = () => {
  const frame = useCurrentFrame();
  const f = React.useRef(frame);
  f.current = frame;
  useFrame((s) => console.log("INKSOLID " + JSON.stringify({ frame: f.current, hits: checkSolid(s.scene, s.camera as THREE.PerspectiveCamera) })), 1);
  return null;
};
/** plan/solid_check.mjs again, for its pictures: a ring around each place it reports */
const Rings: React.FC<{ cam: Cam; width: number; height: number; at: V3[] }> = ({ cam, width, height, at }) => {
  const c = new THREE.PerspectiveCamera(cam.fov, width / height, 0.02, 600);
  c.position.set(...cam.pos);
  const dir = new THREE.Vector3(...cam.look).sub(c.position).normalize();
  c.up.copy(new THREE.Vector3(0, 1, 0).applyAxisAngle(dir, ((cam.roll ?? 0) * Math.PI) / 180));
  c.lookAt(...cam.look);
  c.updateMatrixWorld(true);
  const r = width * 0.05;
  return <>{at.map((p, i) => { const q = new THREE.Vector3(...p).project(c); return <div key={i} style={{ position: "absolute", left: ((q.x + 1) / 2) * width - r, top: ((1 - q.y) / 2) * height - r, width: 2 * r, height: 2 * r, borderRadius: "50%", boxSizing: "border-box", border: `${width * 0.006}px solid #ff00e0` }} />; })}</>;
};

export type ViewProps = {
  mood: string | MoodPreset;
  cam: Cam;
  t: number;
  /** subject point for depth of field */
  focus?: V3;
  /** max DOF blur px at 1080 wide: wide 0.6, medium 1.4, close 2.4, macro 3.0 */
  blur?: number;
  /** extra exposure (stops) */
  exposure?: number;
  /** low haze and water mist (post/air.ts); leave it out on every shot that does not need them */
  air?: AirOpts;
  /** draw the sky dome (exteriors) */
  sky?: boolean;
  width?: number;
  height?: number;
  children?: React.ReactNode;
  style?: React.CSSProperties;
};

export const View: React.FC<ViewProps> = ({ mood: m, cam, t, focus, blur = 1.4, exposure = 0, air, sky = true, width = 1080, height = 1920, children, style }) => {
  const mood = typeof m === "string" ? moodOf(m) : m;
  const L = shotLight(mood, cam);
  const fd = Math.max(0.2, new THREE.Vector3(...cam.pos).distanceTo(new THREE.Vector3(...(focus ?? cam.look))));
  const P = mood.post;
  // post px values are authored on a frame whose SHORT side is 1080; the pipeline itself scales by width / 1080
  const k = Math.min(width, height) / width;
  hullUniforms.uViewH.value = height;
  const airNow = React.useRef<AirOpts & { t: number }>({ t });
  airNow.current = { ...air, t, fog: air?.fog ? { color: mood.sky.bottom, ...air.fog } : undefined };
  const [A] = React.useState(() => makeAir(() => airNow.current)); // builds nothing on the GPU until a shot uses it
  React.useEffect(() => () => A.dispose(), [A]);
  const post = {
    ...P,
    outline: { ...P.outline, widthPx: P.outline.widthPx * k },
    dof: { enabled: blur > 0, focusDistance: fd, focusRange: fd * 2.2, maxBlurPx: blur * k },
    bloom: { ...P.bloom, radiusPx: P.bloom.radiusPx * k },
    grade: { ...P.grade, exposure: P.grade.exposure + exposure },
    air: air?.fog || air?.mist?.length ? A.hook : undefined,
  };
  const ask = getInputProps() as { inkSolid?: boolean; inkRings?: V3[] };
  const canvas = (
    <ThreeCanvas width={width} height={height} shadows flat style={{ position: "absolute", inset: 0, ...style }}>
      <CamSet cam={cam} far={600} />
      <LookLights look={L.look} center={L.center} extent={L.extent} fog />
      <ToonSync look={L.look} />
      <CamFill cam={cam} color={mood.camFill.color} intensity={mood.camFill.intensity} />
      {sky ? <LookSky look={L.look} t={t} cloudSeed={3} /> : null}
      {children}
      {ask.inkSolid ? <SolidOut /> : <PostFX settings={post} />}
      <ProbeOut cam={cam} width={width} height={height} />
    </ThreeCanvas>
  );
  return ask.inkRings ? <>{canvas}<Rings cam={cam} width={width} height={height} at={ask.inkRings} /></> : canvas;
};
