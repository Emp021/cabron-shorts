// Short lab clips from an existing lab bundle, with the steady cost per frame (page load and first frames left out).
//   node plan/lab_clip.mjs --jobs jobs.json --out out/lab/kw [--bundle out/bundle_lab]
// jobs.json: [{ "id": "falls", "comp": "Keywords", "props": {...}, "from": 0, "to": 29, "scale": 1 }]
import { openBrowser, renderMedia, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const serveUrl = path.resolve(arg("bundle", "out/bundle_lab")), out = arg("out", "out/lab"), chromiumOptions = { gl: "angle" };
const puppeteerInstance = await openBrowser("chrome", { chromiumOptions });
for (const j of JSON.parse(fs.readFileSync(arg("jobs"), "utf8"))) {
  const base = { serveUrl, inputProps: j.props, puppeteerInstance, chromiumOptions, timeoutInMilliseconds: 240000 };
  const composition = await selectComposition({ ...base, id: j.comp });
  const at = [];
  await renderMedia({ ...base, composition, codec: "h264", crf: 14, concurrency: 1, muted: true, overwrite: true, scale: j.scale ?? 1, frameRange: [j.from, j.to],
    outputLocation: path.join(out, j.id + ".mp4"), onProgress: ({ renderedFrames: n }) => { if (n > 0) at[n] ??= Date.now(); } });
  const k = Object.keys(at).map(Number), a = k.find((n) => n >= 4), b = k[k.length - 1];
  console.log(`${j.id}: ${((at[b] - at[a]) / (b - a) / 1000).toFixed(2)} s per frame (${b - a} frames measured)`);
}
await puppeteerInstance.close({ silent: true });
process.exit(0);
