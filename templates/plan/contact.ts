// How far palms, knees and soles are from the floor, in cm, for every move: seconds, no render.
//   node_modules/.bin/esbuild plan/contact.ts --bundle --platform=node --jsx=automatic --log-level=error --outfile=out/contact.cjs
//   node out/contact.cjs [move ...]        0 = touching, negative = under the floor
import * as THREE from "three";
import { skeletonOf } from "../src/inkbeat/char/body";
import { CAST } from "../src/inkbeat/char/cast";
import { ANKLE_Y, buildOf, HAND_R, HAND_SHAPE, LEG_R } from "../src/inkbeat/char/family";
import { MOVES, STRIDE } from "../src/inkbeat/char/moves";
import { layoutOf } from "../src/inkbeat/char/skeleton";

declare const process: { argv: string[] };
const c = CAST.adult;
const b = buildOf(c.build);
const l = layoutOf(b);
const cm = (x: number) => Math.round(x * c.height * 1000) / 10;
const lib = MOVES as unknown as Record<string, (x?: unknown) => never>;
const timed = ["jump", "throw", "kick", "punch", "trip"];
const loops = ["wave", "fistShake", "dance", "climb", "flail", "swim", "cheer", "push"];
const pick = process.argv.slice(2);
for (const k of pick.length ? pick : Object.keys(lib))
  for (const u of k in STRIDE ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i / 8) * Math.PI * 2) : loops.includes(k) ? [0, 1.57, 3.14, 4.71] : timed.includes(k) ? [0, 0.25, 0.5, 0.75, 1] : [undefined]) {
    const s = skeletonOf({ rig: lib[k](u) }, l);
    const palm = s.hands.map((h) => cm(h.p.y - HAND_R * b.hand * HAND_SHAPE.t * 0.66));
    const knee = s.legs.map((g) => cm(g.b.y - LEG_R[0] * b.limb));
    const sole = s.feet.map((f) => cm(f.ankle.clone().add(new THREE.Vector3(0, -ANKLE_Y, 0).applyQuaternion(f.q)).y));
    const low = Math.min(...palm, ...knee, ...sole);
    console.log(`${(k + (u === undefined ? "" : " " + u.toFixed(2))).padEnd(16)} palms ${palm.join(" / ").padEnd(14)} knees ${knee.join(" / ").padEnd(14)} soles ${sole.join(" / ").padEnd(14)}${low < -2 ? "  UNDER THE FLOOR" : ""}`);
  }
