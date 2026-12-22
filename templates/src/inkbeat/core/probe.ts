// The probe: check stills print where every character's head, hands and feet ARE (world), so plan/closeups.py can crop
// each of them at full size and plan/pose_lint can catch cut heads, floating or buried feet, and a camera inside someone.
// Off unless a composition turns it on (props.probe), so finals never pay for it.
import * as THREE from "three";
import { headCenter } from "../char/body";
import type { Skeleton } from "../char/body";
import type { Layout } from "../char/skeleton";
import { ANKLE_Y, HEAD_HW } from "../char/family";
import type { V3 } from "../types";

export type ProbeChar = { name: string; height: number; head: V3; headR: number; hands: V3[]; feet: V3[]; knees: V3[]; hips: V3; ground: number };
let on = false;
let chars: ProbeChar[] = [];
/** call during render, before the scene's children render */
export const setProbe = (v: boolean) => {
  on = v;
  chars = [];
};
export const probeOn = () => on;
export const probed = () => chars;
export const probeCharacter = (o: { sk: Skeleton; l: Layout; position: V3; yaw: number; height: number; lean: number; name?: string }) => {
  const m = new THREE.Matrix4().makeRotationY(o.yaw).multiply(new THREE.Matrix4().makeRotationX(o.lean));
  const w = (p: THREE.Vector3): V3 => {
    const q = p.clone().applyMatrix4(m).multiplyScalar(o.height);
    return [q.x + o.position[0], q.y + o.position[1], q.z + o.position[2]];
  };
  const sole = (f: Skeleton["feet"][number]) => f.ankle.clone().add(new THREE.Vector3(0, -ANKLE_Y, 0).applyQuaternion(f.q));
  chars.push({
    name: o.name ?? "char" + chars.length, height: o.height, head: w(headCenter(o.sk, o.l)), headR: HEAD_HW * 1.15 * o.l.b.headScale * o.height,
    hands: o.sk.hands.map((h) => w(h.p)), feet: o.sk.feet.map((f) => w(sole(f))), knees: o.sk.legs.map((g) => w(g.b)), hips: w(o.sk.hips), ground: o.position[1],
  });
};
