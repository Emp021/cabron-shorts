// Running water: a waterfall, a river, a pool. Two copies of one painted pattern ride a flow; each resets while the other
// is fully shown, so the pattern travels forever and never stretches. Flat cel bands (deep, mid, foam) keep it a cartoon.
// The water takes the colour and strength of the scene's own lights, so one waterfall works by day and by night.
import React from "react";
import * as THREE from "three";
import { geom } from "../props/shared";
import type { V3 } from "../types";

export type WaterLook = { deep?: string; mid?: string; foam?: string; /** extra brightness, default 1 */ light?: number };
const lin = (h: string) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
const sm = (t: number, a: number, b: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

const FRAG = /* glsl */ `precision highp float;
varying vec2 vUv; uniform float uT, uFlat, uLen; uniform sampler2D tFlow; uniform vec3 uDeep, uMid, uFoam, uLight; uniform vec2 uFrom;
// Hash without Sine, (c) 2014 David Hoskins, MIT (see THIRD_PARTY_NOTICES.md)
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float pat(vec2 p){
  #ifdef POOL
    return 0.6 * n(p * 3.4) + 0.4 * n(p * 7.5 + 4.0);
  #else
    return 0.55 * n(p * vec2(8.0, 1.1)) + 0.45 * n(p * vec2(19.0, 2.1) + 7.0);
  #endif
}
void main(){
  #ifdef POOL
    vec2 q = vUv * 2.0 - 1.0, p = q * uLen, f = (texture2D(tFlow, vUv).rg - 0.5) * 2.3; float T = 1.1;
  #else
    vec2 p = vUv; float drop = max(0.0, vUv.y - uFlat), fall = smoothstep(0.0, 0.7, drop);
    vec2 f = vec2(0.16 * (n(p * vec2(2.0, 0.8) + 3.0) - 0.5) * (1.0 - fall), 0.75 + 2.3 * smoothstep(0.0, 2.5, drop)); float T = 0.75;
  #endif
  float a = fract(uT / T), b = fract(uT / T + 0.5), k = abs(1.0 - 2.0 * a);
  float v = mix(pat(p - f * a * T), pat(p - f * b * T + 13.7), k);
  v = (v - 0.5) * (1.35 - 0.35 * abs(1.0 - 2.0 * k)) + 0.5; // the cross-fade averages two patterns: give the contrast back
  #ifdef POOL
    float foam = v + 0.55 * exp(-length(q - uFrom) * 2.4) + 0.3 * smoothstep(0.86, 1.0, length(q)) - 0.12;
  #else
    float foam = v + 0.24 * fall + 0.16 * smoothstep(uLen - 1.0, uLen, vUv.y) - 0.1;
  #endif
  vec3 col = mix(uDeep, uMid, smoothstep(0.34, 0.44, foam));
  col = mix(col, uFoam, 0.55 * smoothstep(0.52, 0.58, foam) + 0.45 * smoothstep(0.66, 0.72, foam));
  gl_FragColor = vec4(col * uLight, 1.0);
}`;
/** the pool's flow map: out from where the water lands, turning toward the outlet (both on the unit disc, x right, y back) */
const flowMap = (from: [number, number], to: [number, number]) => {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * 2 - 1, y = ((j + 0.5) / n) * 2 - 1;
    const ax = x - from[0], ay = y - from[1], r = Math.hypot(ax, ay) + 0.05, bx = to[0] - x, by = to[1] - y, q = Math.hypot(bx, by) + 0.15;
    const out = Math.exp(-r * 1.3), pull = 0.9 * sm(1.6 - q, 0, 1.6);
    const v = (a: number) => 128 + 110 * Math.max(-1, Math.min(1, a));
    d.set([v((ax / r) * out + (bx / q) * pull), v((ay / r) * out + (by / q) * pull), 0, 255], (j * n + i) * 4);
  }
  const t = new THREE.DataTexture(d, n, n);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
};
/** the light that reaches the water: sky plus key, 1 = our day mood */
const lit = (scene: THREE.Scene, out: THREE.Vector3, k: number) => {
  out.set(0, 0, 0);
  scene.traverse((o) => {
    const l = o as THREE.DirectionalLight;
    if ((o as THREE.HemisphereLight).isHemisphereLight) out.x += l.color.r * l.intensity, out.y += l.color.g * l.intensity, out.z += l.color.b * l.intensity;
    else if (l.isDirectionalLight && l.castShadow) out.x += 0.3 * l.color.r * l.intensity, out.y += 0.3 * l.color.g * l.intensity, out.z += 0.3 * l.color.b * l.intensity;
  });
  // half of the light's hue: foam stays foam, and never brighter than day
  const m = Math.max(out.x, out.y, out.z, 1e-3), e = Math.min(1, m / DAY);
  out.multiplyScalar(0.5 / m).addScalar(0.5).multiplyScalar(0.85 * k * e);
};
const DAY = 2.2;
const useWater = (t: number, look: WaterLook, len: number, flat: number, pool?: { from: [number, number]; to: [number, number] }) => {
  const key = pool ? [...pool.from, ...pool.to].join() : "";
  const m = React.useMemo(() => {
    const v = key.split(",").map(Number);
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide, toneMapped: false, defines: key ? { POOL: "" } : {}, fragmentShader: FRAG,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      uniforms: { uT: { value: 0 }, uFlat: { value: 0 }, uLen: { value: 1 }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uDeep: { value: null }, uMid: { value: null }, uFoam: { value: null }, tFlow: { value: key ? flowMap([v[0], v[1]], [v[2], v[3]]) : null }, uFrom: { value: new THREE.Vector2(v[0] || 0, v[1] || 0) } },
    });
  }, [key]);
  React.useEffect(() => () => { (m.uniforms.tFlow.value as THREE.Texture | null)?.dispose(); m.dispose(); }, [m]);
  const u = m.uniforms;
  u.uT.value = t + 20; u.uFlat.value = flat; u.uLen.value = len;
  u.uDeep.value = lin(look.deep ?? "#2c62a8"); u.uMid.value = lin(look.mid ?? "#5f9fd6"); u.uFoam.value = lin(look.foam ?? "#eaf4ff");
  const before = (_g: unknown, scene: unknown) => lit(scene as THREE.Scene, u.uLight.value as THREE.Vector3, look.light ?? 1);
  return { material: m, onBeforeRender: before };
};
/** a ribbon along +z that may drop; uv in metres (across, along the flow) */
const ribbon = (key: string, w: number, len: number, path: (s: number) => [number, number], flat: number) => geom(key, () => {
  const nu = 16, nv = Math.max(8, Math.round(len * 14)), g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = j * (nu + 1) + i, s = (j / nv) * len, a = (i / nu) * 2 - 1, [y, z] = path(s);
    const x = (a * w * (1 + 0.12 * sm(s, flat, len))) / 2;
    p.setXYZ(k, x, y, z + 0.1 * (1 - a * a) * sm(s, flat, flat + 1));
    uv.setXY(k, x, s);
  }
  g.computeVertexNormals();
  return g;
});
type Base = { p?: V3; yaw?: number; t: number } & WaterLook;
/** a waterfall facing +z: `p` is the lip, it falls h metres below it. back: length of stream behind the lip */
export const Waterfall: React.FC<Base & { w: number; h: number; back?: number; /** how far the water shoots out, default 0.4 m */ out?: number }> = ({ p = [0, 0, 0], yaw = 0, t, w, h, back = 1.2, out = 0.4, ...look }) => {
  const len = back + h + out, W = useWater(t, look, len, back);
  const g = ribbon(`wfall${w}|${h}|${back}|${out}`, w, len, (s) => {
    if (s < back) return [0, s - back];
    const d = s - back, z = out * (1 - Math.exp(-d / out));
    return [-Math.max(0, d - z), z];
  }, back);
  return <mesh geometry={g} {...W} position={p} rotation={[0, yaw, 0]} />;
};
/** a flat river flowing toward +z from p */
export const River: React.FC<Base & { w: number; len: number }> = ({ p = [0, 0, 0], yaw = 0, t, w, len, ...look }) => {
  const W = useWater(t, look, len + 50, len);
  return <mesh geometry={ribbon(`river${w}|${len}`, w, len, (s) => [0, s], len + 1)} {...W} position={p} rotation={[0, yaw, 0]} />;
};
/** a round pool, radius r. from: where a waterfall lands, to: where the water leaves; both on the unit disc, [x, z] with z
 *  toward +z. No fall: from={[0, 0]} */
export const Pool: React.FC<Base & { r: number; from?: [number, number]; to?: [number, number] }> = ({ p = [0, 0, 0], yaw = 0, t, r, from = [0, -0.5], to = [0, 1], ...look }) => {
  const W = useWater(t, look, r, 0, { from: [from[0], -from[1]], to: [to[0], -to[1]] });
  return <mesh geometry={geom(`wpool${r}`, () => new THREE.CircleGeometry(r, 56))} {...W} position={p} rotation={[-Math.PI / 2, 0, yaw]} />;
};
