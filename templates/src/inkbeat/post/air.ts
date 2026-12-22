// The air between the lens and the set, off unless a shot asks for it (<View air={{ ... }}>):
//   fog:  haze that lies low (under a cliff, over a swamp, a foggy night street). It swallows the ink with the set.
//   mist: soft puffs and droplets where water lands. "Soft": a puff fades where it nears a surface, so no hard cut line.
// Drawn once after the ink pass, from the depth buffer. Everything is a pure function of `t`; no screen noise.
import * as THREE from "three";
import type { V3 } from "../types";
import type { AirHook } from "./pipeline";

export type Mist = { /** where the water lands */ at: V3; /** radius of the splash in metres */ r: number; color?: string; /** strength, default 1 */ k?: number; /** droplets (default true) */ drops?: boolean };
export type AirOpts = {
  /** full below y0, gone above y1 (world metres); density per metre: 0.03 a light haze, 0.09 thick. color: default = the
   *  mood's sky at the horizon. Keep faces above y1, or they turn grey */
  fog?: { color?: string; density?: number; y0: number; y1: number };
  mist?: Mist[];
};

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FOG = /* glsl */ `precision highp float; varying vec2 vUv;
uniform sampler2D tDepth; uniform mat4 uInv; uniform vec3 uCam, uFogC; uniform float uFogD, uY0, uY1;
float clear(){ // how much of the set still shows through the haze
  vec4 p = uInv * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0);
  vec3 v = p.xyz / p.w - uCam; float L = min(length(v), 46.0), od = 0.0; v = normalize(v);
  for (int i = 0; i < 32; i++) od += 1.0 - smoothstep(uY0, uY1, uCam.y + v.y * L * (float(i) + 0.5) / 32.0);
  return exp(-od * uFogD * L / 32.0);
}`;
const N = 170; // 60 puffs, then droplets
const h1 = (n: number, k: number) => { const x = Math.sin(n * 127.1 + k * 311.7 + 1.3) * 43758.5453; return x - Math.floor(x); };
const lin = (c: string) => { const x = new THREE.Color(c); return new THREE.Vector3(x.r, x.g, x.b); };

class Air {
  out: THREE.WebGLRenderTarget | null = null;
  scene = new THREE.Scene();
  puffScene = new THREE.Scene();
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  u = { tDepth: { value: null as THREE.Texture | null }, tColor: { value: null as THREE.Texture | null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uFogC: { value: new THREE.Vector3() }, uFogD: { value: 0 }, uY0: { value: 0 }, uY1: { value: 1 } };
  mix = new THREE.ShaderMaterial({ vertexShader: VERT, uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
    fragmentShader: `${FOG} uniform sampler2D tColor; void main(){ vec4 c = texture2D(tColor, vUv); float T = clear(); gl_FragColor = vec4(c.rgb * T + uFogC * (1.0 - T), c.a); }` });
  // ink and contact shading sit on the set, so they fade into the haze with it: edge *= T, and ao goes to 1 (none)
  veil = [false, true].map((ao) => new THREE.ShaderMaterial({ vertexShader: VERT, uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendSrc: ao ? THREE.OneFactor : THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    fragmentShader: `${FOG} void main(){ float T = clear(); gl_FragColor = vec4(vec3(1.0 - T, ${ao ? "1.0 - T" : "0.0"}, 0.0), T); }` }));
  puffs: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  constructor() {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4), kind = new Float32Array(N);
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < N; i++) { for (let j = 0; j < 4; j++) seed[i * 4 + j] = h1(i, j + 40); kind[i] = i < 60 ? 0 : 1; }
    g.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 4));
    g.setAttribute("kind", new THREE.InstancedBufferAttribute(kind, 1));
    this.puffs = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: Object.fromEntries(["tDepth", "uT", "uAt", "uR", "uC", "uK", "uRes", "uNF"].map((x) => [x, { value: null }])),
      vertexShader: /* glsl */ `attribute vec4 seed; attribute float kind; uniform float uT, uR; uniform vec3 uAt; varying vec2 vP; varying float vA, vZ, vKind, vS;
      void main(){
        float a = seed.x * 6.2832, r = uR * sqrt(seed.y), life = kind < 0.5 ? 2.6 + 1.6 * seed.w : 0.55 + 0.4 * seed.w, u = fract(uT / life + seed.z), s;
        vec3 c = uAt + vec3(sin(a) * r, 0.0, cos(a) * r * 0.8);
        if (kind < 0.5) { c += vec3(sin(a) * 0.5 * u, 0.1 + 1.15 * u, cos(a) * 0.5 * u) * uR * 1.25; s = uR * (0.34 + 0.55 * u); vA = sin(3.1416 * u) * 0.2; }
        else { float v = 1.7 + 1.5 * seed.y, tt = u * life; c += vec3(sin(a) * 1.1 * tt, v * tt - 4.0 * tt * tt, cos(a) * 1.1 * tt); s = 0.014 + 0.016 * seed.w; vA = 0.95 * (1.0 - u * u); }
        vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * s; vP = position.xy; vZ = -mv.z; vKind = kind; vS = seed.x * 40.0;
        gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `precision highp float; uniform sampler2D tDepth; uniform vec3 uC; uniform float uK; uniform vec2 uRes, uNF; varying vec2 vP; varying float vA, vZ, vKind, vS;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float z = uNF.x * uNF.y / (uNF.y - (uNF.y - uNF.x) * texture2D(tDepth, gl_FragCoord.xy / uRes).x), r = length(vP), a;
        if (vKind < 0.5) a = smoothstep(1.0, 0.1, r + 0.35 * (n(vP * 2.2 + vS) - 0.5)) * clamp((z - vZ) / 0.7, 0.0, 1.0) * clamp((vZ - 0.3) / 0.8, 0.0, 1.0); // the soft part
        else a = step(r, 0.85) * step(vZ, z);
        gl_FragColor = vec4(uC * (vKind < 0.5 ? 1.0 : 1.25), a * vA * uK); }`,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }));
    this.puffs.frustumCulled = false;
    this.puffScene.add(this.puffs);
  }
  blit(gl: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) { this.quad.material = m; gl.setRenderTarget(to); gl.render(this.scene, this.cam); }
  dispose() { this.out?.dispose(); this.quad.geometry.dispose(); [this.mix, ...this.veil, this.puffs.material].forEach((m) => m.dispose()); this.puffs.geometry.dispose(); }
}

/** the hook for PostSettings.air. `get` returns the current options; View builds one per shot and disposes it */
export const makeAir = (get: () => AirOpts & { t: number }): { hook: AirHook; dispose: () => void } => {
  let A: Air | null = null;
  const hook: AirHook = ({ gl, camera, color, depth, edge, ao, w, h }) => {
    const o = get();
    A ??= new Air();
    if (!A.out || A.out.width !== w || A.out.height !== h) { A.out?.dispose(); A.out = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); }
    const u = A.u, f = o.fog;
    u.tDepth.value = depth; u.tColor.value = color;
    u.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    u.uFogC.value.copy(lin(f?.color ?? "#c8d4e0")); u.uFogD.value = f ? f.density ?? 0.04 : 0; u.uY0.value = f?.y0 ?? 0; u.uY1.value = f?.y1 ?? 1;
    A.blit(gl, A.mix, A.out);
    const keep = gl.autoClear;
    gl.autoClear = false;
    if (f) { A.blit(gl, A.veil[0], edge); if (ao) A.blit(gl, A.veil[1], ao); }
    const p = A.puffs.material.uniforms;
    for (const m of o.mist ?? []) {
      p.tDepth.value = depth; p.uT.value = o.t + 20; p.uAt.value = new THREE.Vector3(...m.at); p.uR.value = m.r; p.uC.value = lin(m.color ?? "#dfe2f2"); p.uK.value = m.k ?? 1;
      p.uRes.value = new THREE.Vector2(w, h); p.uNF.value = new THREE.Vector2(camera.near, camera.far);
      A.puffs.geometry.instanceCount = m.drops === false ? 60 : N;
      p.uAt.value.y += 0.02;
      gl.setRenderTarget(A.out);
      gl.render(A.puffScene, camera);
    }
    gl.autoClear = keep;
    return A.out.texture;
  };
  return { hook, dispose: () => { A?.dispose(); A = null; } };
};
