// Saves a Sub composition's adaptive blur plan (exposures per output frame) for plan/blur_merge.py.
//   node plan/blur_plan.mjs --serve out/bundle --comp SplashShortSub --out out/splash_blur.json
import { selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const c = await selectComposition({ serveUrl: path.resolve(arg("serve", "out/bundle")), id: arg("comp"), inputProps: JSON.parse(arg("props", "{}")), chromiumOptions: { gl: "angle" }, timeoutInMilliseconds: 240000 });
const plan = c.props.plan;
if (!Array.isArray(plan)) throw new Error("this composition has no blur plan (calculateMetadata must return props.plan)");
fs.writeFileSync(arg("out"), JSON.stringify({ comp: c.id, plan }));
const tot = plan.reduce((a, b) => a + b, 0);
const h = {};
for (const n of plan) h[n] = (h[n] ?? 0) + 1;
console.log(`${plan.length} frames, ${tot} exposures (${(tot / plan.length).toFixed(2)} per frame)`, JSON.stringify(h));
process.exit(0);
