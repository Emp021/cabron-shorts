// ADAPTIVE MOTION BLUR. Four exposures on every frame show four separate ink outlines on a whip and waste time on a
// held frame. Here each output frame gets as many exposures as its picture moves: 2 when it barely moves, up to 16 on
// a whip, so neighbouring exposures land at most ~`stepPx` apart and read as one smear.
//   1. const plan = planBlur({ frames, fps, camAt, movers })           (a pure function: same plan in every tab)
//   2. register <Composition durationInFrames={planTotal(plan)}> and draw sub-frame g at subAt(plan, g).fp
//   3. node plan/blur_plan.mjs --comp XxxShortSub --out out/xxx_blur.json; render the Sub composition in chunks;
//      python plan/blur_merge.py out/xxx_sub.mp4 out/xxx_blur.json out/xxx.mp4 averages each group back to one frame
import * as THREE from "three";
import type { V3 } from "../types";
import type { Cam } from "./shadows";

export type BlurOpts = {
  frames: number;
  fps?: number;
  /** the camera at time t (seconds) and the shot it belongs to: exposures never straddle a cut */
  camAt: (t: number) => { cam: Cam; shot: number };
  /** world points that move on their own (a car, a runner, a thrown thing) at time t */
  movers?: (t: number) => V3[];
  shutter?: number;
  stepPx?: number;
  min?: number;
  max?: number;
  width?: number;
  height?: number;
};

const viewProj = (c: Cam, aspect: number) => {
  const m = new THREE.PerspectiveCamera(c.fov, aspect, 0.02, 600);
  m.position.set(...c.pos);
  const dir = new THREE.Vector3(...c.look).sub(m.position).normalize();
  m.up.copy(new THREE.Vector3(0, 1, 0).applyAxisAngle(dir, ((c.roll ?? 0) * Math.PI) / 180));
  m.lookAt(...c.look);
  m.updateMatrixWorld();
  m.updateProjectionMatrix();
  return m;
};
/** the shutter's open and close time for output frame n */
export const shutterOf = (n: number, fps = 30, shutter = 0.5): [number, number] => [Math.max(0, n - shutter / 2) / fps, (n + shutter / 2) / fps];

export const planBlur = (o: BlurOpts): number[] => {
  const { frames, fps = 30, camAt, movers, shutter = 0.5, stepPx = 5, min = 2, max = 16, width = 1080, height = 1920 } = o;
  const px = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(((a.x - b.x) * width) / 2, ((a.y - b.y) * height) / 2);
  const out: number[] = [];
  for (let n = 0; n < frames; n++) {
    const [t0, t1] = shutterOf(n, fps, shutter);
    const A = camAt(t0);
    const B = camAt(t1);
    if (A.shot !== B.shot) {
      out.push(4);
      continue;
    }
    const a = viewProj(A.cam, width / height);
    const b = viewProj(B.cam, width / height);
    const d = Math.max(0.3, new THREE.Vector3(...A.cam.pos).distanceTo(new THREE.Vector3(...A.cam.look)));
    let m = 0;
    // a grid over the middle of the frame, at the subject's distance, behind it, and the near floor in the lower half (it
    // moves fastest, and its thin seams ghost first)
    for (const k of [0.5, 1, 3])
      for (const x of [-0.6, 0, 0.6])
        for (const y of k < 1 ? [-0.7] : [-0.6, 0, 0.6]) {
          const s = new THREE.Vector3(x, y, 0);
          const w = s.clone().unproject(a).sub(a.position).normalize().multiplyScalar(d * k).add(a.position);
          m = Math.max(m, px(w.clone().project(a), w.project(b)));
        }
    if (movers) {
      const p = movers(t0);
      const q = movers(t1);
      for (let i = 0; i < Math.min(p.length, q.length); i++) {
        const u = new THREE.Vector3(...p[i]).project(a);
        if (Math.abs(u.x) < 1.4 && Math.abs(u.y) < 1.4 && u.z < 1) m = Math.max(m, px(u, new THREE.Vector3(...q[i]).project(b)));
      }
    }
    // a slow pan shows every line (stepPx apart at most); past 9 steps the eye cannot follow, so the gap may widen (~9 px)
    const slow = 9 * stepPx;
    out.push(Math.min(max, Math.max(min, Math.ceil(m <= slow ? m / stepPx : 9 + (m - slow) / (stepPx * 2.4)))));
  }
  return out;
};
export const planTotal = (plan: number[]) => plan.reduce((a, b) => a + b, 0);

const starts = new WeakMap<number[], number[]>();
/** sub-frame g of a plan: the output frame n it belongs to and the frame position fp to draw it at */
export const subAt = (plan: number[], g: number, shutter = 0.5) => {
  let st = starts.get(plan);
  if (!st) {
    st = [];
    let s = 0;
    for (const c of plan) {
      st.push(s);
      s += c;
    }
    starts.set(plan, st);
  }
  let lo = 0;
  let hi = st.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (st[mid] <= g) lo = mid;
    else hi = mid - 1;
  }
  return { n: lo, fp: Math.max(0, lo + ((g - st[lo] + 0.5) / plan[lo]) * shutter - shutter / 2) };
};

/** time for things that SWITCH instead of moving (a counter, a page number, a blinking lamp): it stands still inside a frame and
 * changes at most `perSecond` times. With plain t every exposure shows another number and motion blur piles them up unreadably. */
export const stepped = (t: number, perSecond = 10) => Math.floor(t * perSecond + 1e-4) / perSecond;
