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
import { BlurProbe } from "./blurProbe";
import { moodOf } from "./moods";
import { probed, probeOn, setProbe } from "./probe";
import type { MoodPreset } from "./moods";
import { contact } from "./contact";
import { samePlace } from "./sameplace";
import { unreadable } from "./signs";
import { checkSolid, solidSkipped } from "./solid";
import { shotLight } from "./shadows"; // also patches three's screen-locked PCF dither
import type { Cam } from "./shadows";

export type { Cam };

const CamSet: React.FC<{ cam: Cam & { near?: number }; far: number }> = ({ cam, far }) => {
  const { camera } = useThree();
  const c = camera as THREE.PerspectiveCamera;
  c.fov = cam.fov;
  c.near = cam.near ?? 0.02;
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
  useFrame((s) => console.log("INKSOLID " + JSON.stringify({ frame: f.current, hits: checkSolid(s.scene, s.camera as THREE.PerspectiveCamera), skipped: solidSkipped() })), 1);
  return null;
};
/** plan/same_place.mjs: surfaces that lie in the same place and will flicker */
const FlatOut: React.FC = () => {
  useFrame((s) => { ((globalThis as { __inkFlat?: Map<HTMLCanvasElement, unknown> }).__inkFlat ??= new Map()).set(s.gl.domElement, { same: samePlace(s.scene, s.camera as THREE.PerspectiveCamera), loose: contact(s.scene, s.camera as THREE.PerspectiveCamera), signs: unreadable(s.scene, s.camera as THREE.PerspectiveCamera) }); }, 1);
  return null;
};
/** touch_check.mjs --plant: two faults on purpose, a box that hangs in the air before the lens and two plates in one place. A check that does not
 *  find them is blind in this scene */
const Planted: React.FC<{ cam: Cam }> = ({ cam }) => {
  const d = new THREE.Vector3(...cam.look).sub(new THREE.Vector3(...cam.pos)).normalize(), p = new THREE.Vector3(...cam.pos).addScaledVector(d, 0.45), q = p.clone().add(new THREE.Vector3(0, 0.12, 0));
  return <><mesh position={p}><boxGeometry args={[0.06, 0.06, 0.06]} /><meshStandardMaterial color="#ff0000" /></mesh>{["#00ff00", "#0000ff"].map((c, i) => <mesh key={c} position={q}><boxGeometry args={[0.08 + 0.02 * i, 0.05, 0.02]} /><meshStandardMaterial color={c} /></mesh>)}</>;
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

type Ask = { inkSolid?: boolean; inkBlur?: boolean; inkFlat?: boolean; inkPlant?: boolean; inkRings?: V3[]; /** plan/eyes.py: print where everybody is */ inkProbe?: boolean; /** plan/eyes.py: the same moment through another lens, sharp everywhere; `near` cuts away a wall in between */ inkCam?: Cam & { near?: number } };
export const View: React.FC<ViewProps> = ({ mood: m, cam: own, t, focus: sharp, blur: soft = 1.4, exposure = 0, air, sky = true, width = 1080, height = 1920, children, style }) => {
  const ask = getInputProps() as Ask;
  const cam: Cam & { near?: number } = ask.inkCam ?? own, focus = ask.inkCam ? undefined : sharp, blur = ask.inkCam ? 0 : soft;
  if (ask.inkProbe) setProbe(true);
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
  const canvas = (
    <ThreeCanvas width={width} height={height} shadows flat style={{ position: "absolute", inset: 0, ...style }}>
      <CamSet cam={cam} far={600} />
      <LookLights look={L.look} center={L.center} extent={L.extent} fog />
      <ToonSync look={L.look} />
      <CamFill cam={cam} color={mood.camFill.color} intensity={mood.camFill.intensity} />
      {sky ? <LookSky look={L.look} t={t} cloudSeed={3} /> : null}
      {children}
      {ask.inkPlant ? <Planted cam={cam} /> : null}
      {ask.inkSolid ? <SolidOut /> : ask.inkFlat ? <FlatOut /> : ask.inkBlur ? <BlurProbe width={width} height={height} /> : <PostFX settings={post} />}
      <ProbeOut cam={cam} width={width} height={height} />
    </ThreeCanvas>
  );
  return ask.inkRings ? <>{canvas}<Rings cam={cam} width={width} height={height} at={ask.inkRings} /></> : canvas;
};
