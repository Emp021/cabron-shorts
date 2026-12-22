// A hero prop modelled in Sculta (public/car/car.sculta -> car.glb) and dressed in our toon materials and ink, with a driver
// who really holds the wheel. Copy src/ to src/car/ and public/ to public/car/. Needs only the .glb, not Sculta itself.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Rig, Vec } from "../inkbeat/char/body";
import { CAST } from "../inkbeat/char/cast";
import { Character3D } from "../inkbeat/char/Character3D";
import { boxG, coreMat, M } from "../inkbeat/core/kit";
import { MOODS } from "../inkbeat/core/moods";
import { aim } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";

type Geos = Record<string, THREE.BufferGeometry>;
let loading: Promise<Geos> | null = null;
const load = () =>
  (loading ??= new GLTFLoader().loadAsync(staticFile("car/car.glb")).then((g) => {
    const out: Geos = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) out[m.name || m.parent!.name] = m.geometry.clone().applyMatrix4(m.matrixWorld);
    });
    return out;
  }));

const WHEEL_R = 0.33;
const SPOKES = 5;
/** wheel angle after `metres`. Spokes that turn more than half their gap in one frame seem to roll BACKWARDS (above ~6 m/s
 *  here), so a shot whose top speed (m/s) is higher gets its spin slowed to 0.4 of a gap per frame; the blur hides it */
export const wheelSpin = (metres: number, topSpeed: number, fps = 30) =>
  ((metres / WHEEL_R) * Math.min(1, (0.4 * 2 * Math.PI * WHEEL_R * fps) / (SPOKES * Math.max(0.01, topSpeed)))) % (2 * Math.PI);

const GLASS = "#b8d8f0";
/** 4.0 x 1.76 x 1.72 m, x forward, the driver on -z, wheels on y = 0. `spin` from wheelSpin(); `winDown` opens the driver's window; `shell` false = x-ray check */
export const HeroCar: React.FC<{ g: Geos; c?: string; p?: V3; yaw?: number; spin?: number; winDown?: boolean; shell?: boolean; children?: React.ReactNode }> = ({ g, c = "#d8342a", p = [0, 0, 0], yaw = 0, spin = 0, winDown = false, shell = true, children }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    {shell ? <M g={g.body} c={c} tex="metal" bump={0.3} /> : null}
    {shell ? <M g={g.cabin} c={c} tex="metal" bump={0.3} /> : null}
    <M g={g.bumper} c="#b9bfc8" tex="metal" bump={0.3} />
    <M g={g.bumper_r} c="#b9bfc8" tex="metal" bump={0.3} />
    <M g={g.bars} c="#b9bfc8" />
    <M g={g.plate} c="#f4ead6" />
    <M g={g.dash} c="#2e2a34" />
    <M g={g.wheel} c="#1e1e24" />
    {[g.gl_front, g.gl_back, g.gl_rear, g.gl_pass, ...(winDown ? [] : [g.gl_driver])].map((x, i) => <M key={i} g={x} c={GLASS} op={i === 0 ? 0.16 : 0.26} cast={false} />)}
    {[1, -1].map((s) => (
      <group key={s}>
        <M g={g.seat} c="#8a5a3c" tex="fabric" p={[0, 0, s > 0 ? 0 : 0.76]} />
        <M g={g.bezel} c="#b9bfc8" p={[0, 0, s > 0 ? 0 : 1.24]} />
        <mesh geometry={g.lamp} material={coreMat("#fff2c8", 0.8)} position={[0, 0, s > 0 ? 0 : 1.24]} />
        <mesh geometry={g.tail} material={coreMat("#e8302a", 0.6)} position={[0, 0, s > 0 ? 0 : 1.28]} />
        <M g={g.mirror1} c={c} s={[1, 1, s]} />
        <M g={g.handle} c="#b9bfc8" p={[-0.24, 0.88, s * 0.895]} />
        {[1.25, -1.25].map((x) => (
          <group key={x} position={[x, 0.33, s * 0.775]} rotation={[0, 0, -spin]}>
            <M g={g.tyre} c="#24242a" />
            <M g={g.dish} c="#3a3a44" />
            <M g={g.rim} c="#b9bfc8" tex="metal" bump={0.3} />
          </group>
        ))}
      </group>
    ))}
    {children}
  </group>
);
/** loads the car once; the frame waits for it */
export const useCar = () => {
  const [g, setG] = useState<Geos | null>(null);
  const [h] = useState(() => delayRender("car.glb"));
  useEffect(() => { load().then((x) => { setG(x); continueRender(h); }); }, [h]);
  return g;
};

/** the driver's floor inside the car, and where their soles stand (car frame) */
const FLOOR = 0.335;
export const SEAT: V3 = [-0.35, FLOOR, -0.38];
/** a driver of this height: hips on the seat, hands on the wheel at ten to two, feet on the floor. Checked at 1.8 m */
export const driving = (height = 1.8): Rig => {
  const at = (x: number, y: number, z: number): Vec => [-(z - SEAT[2]) / height, (y - SEAT[1]) / height, (x - SEAT[0]) / height];
  const hand = (s: 1 | -1): Rig["armL"] => ({ in: "body", at: at(0.02, 1.03, SEAT[2] - s * 0.135), palm: [-0.3, -0.2, 1], fingers: [-0.35, 1, 0.3], pole: [0.8, -1, 0], shape: "grip" });
  return {
    pelvis: { p: [0, -0.77, 0] },
    spine: { pitch: 2 },
    head: { level: 0.9 },
    armL: hand(1),
    armR: hand(-1),
    legL: { p: [1.1, 0, 0.72], pitch: -8, knee: [0.1, 1, 0.5] },
    legR: { p: [1.1, 0, 0.8], pitch: -12, knee: [0.1, 1, 0.5] },
  };
};

/** check scene: the car passing at `speed` m/s; `cut` takes the body off to check hands and feet */
export const CarDemo: React.FC<{ speed?: number; cut?: boolean }> = ({ speed = 10, cut = false }) => {
  const { width, height } = useVideoConfig();
  const t = useCurrentFrame() / 30;
  const g = useCar();
  if (!g) return <AbsoluteFill />;
  const x = speed * t;
  const cam = cut ? aim([x + 0.3, 1.7, -3], [x - 0.05, 0.85, -0.38], 30, 0.45) : aim([x + 4.4, 1.7, -4.6], [x, 0.85, 0], 34, 0.5);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={MOODS.day} cam={cam} t={t} focus={[x, 1, -0.6]} blur={0} width={width} height={height} sky>
        <M g={boxG(200, 0.1, 60)} c="#6a6874" tex="asphalt" p={[0, -0.05, 0]} cast={false} />
        <HeroCar g={g} p={[x, 0, 0]} spin={wheelSpin(x, speed)} winDown shell={!cut}>
          <Character3D {...CAST.adult} height={1.8} position={SEAT} yaw={Math.PI / 2} t={t} face={{ eyes: "open", mouth: "grin", brows: "raised" }} pose={{ rig: driving(1.8) }} />
        </HeroCar>
      </View>
    </AbsoluteFill>
  );
};
