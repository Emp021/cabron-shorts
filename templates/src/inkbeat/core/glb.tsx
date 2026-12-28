// A finished model (.glb in public/, for example made with Sculta) in our own paint and ink. Two steps:
//   1. name it once, so that the frame waits for it: a Short: buildShort({ ..., models: ["taxi/taxi.glb"] }); a POV part: models: ["lock/lock.glb"] in the
//      Episode; a scene of your own: `if (!useModelsReady(FILES)) return null` OUTSIDE the canvas (inside it the picture is taken before the model is there)
//   2. draw it: const TAXI = { body: { c: "#f2b632", tex: "metal", bump: 0.3 }, tyre: { c: "#24242a" }, glass: { c: "#b8d8f0", op: 0.25, cast: false } };
//      <Model file="taxi/taxi.glb" look={TAXI} p={[0, 0, 0]} yaw={0.5} />     every named part gets its own colour and texture; one without a look shows up in pink
//      const g = useGlb("taxi/taxi.glb")                                      the parts by name, to place them yourself (wheels that turn): <M g={g.tyre} c="#24242a" />
// Metres; Sculta's z up is already turned to three.js.
import React from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import type * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { V3 } from "../types";
import { M } from "./kit";

export type Geos = Record<string, THREE.BufferGeometry>;
const loading = new Map<string, Promise<Geos>>(), loaded = new Map<string, Geos>();
const load = (file: string) => {
  let p = loading.get(file);
  if (!p) {
    p = new GLTFLoader().loadAsync(staticFile(file)).then((g) => {
      const out: Geos = {};
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) out[m.name || m.parent?.name || `part${Object.keys(out).length}`] = m.geometry.clone().applyMatrix4(m.matrixWorld); });
      loaded.set(file, out);
      return out;
    });
    loading.set(file, p);
  }
  return p;
};
/** at the composition level (outside the canvas), like useFonts: true once every model is there */
export const useModelsReady = (files: string[]) => {
  const key = files.join("|"), all = () => files.every((f) => loaded.has(f));
  const [ready, setReady] = React.useState(all);
  const [h] = React.useState(() => (all() ? null : delayRender(`models ${key}`)));
  React.useEffect(() => {
    if (all()) { setReady(true); if (h !== null) continueRender(h); return; }
    Promise.all(files.map(load)).then(() => { setReady(true); if (h !== null) continueRender(h); }, (e) => cancelRender(new Error(`model not found in public/ (${key}): ${e}`)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ready;
};
/** the parts of a model by name */
export const useGlb = (file: string): Geos => {
  const g = loaded.get(file);
  if (!g) throw new Error(`model "${file}" is not loaded: name it in \`models\` of the Short or the episode (core/glb.tsx)`);
  return g;
};
export type Look = Record<string, Omit<React.ComponentProps<typeof M>, "g">>;
export const Model: React.FC<{ file: string; look: Look; p?: V3; yaw?: number; s?: number; children?: React.ReactNode }> = ({ file, look, p = [0, 0, 0], yaw = 0, s = 1, children }) => {
  const g = useGlb(file);
  return <group position={p} rotation={[0, yaw, 0]} scale={s}>{Object.keys(g).map((n) => <M key={n} g={g[n]} {...(look[n] ?? { c: "#ff2fa8" })} />)}{children}</group>;
};
