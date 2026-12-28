// The adaptive blur plan from what really moves (src/inkbeat/core/blurProbe.tsx): looks at every output frame at two moments, draws nothing.
//   node plan/blur_auto.mjs --serve out/bundle_x --comp XShortSub --out out/x_blur.json [--step 4] [--max 24] [--from 0 --to 300]
// The composition's own plan (camera + movers) stays the lower limit where a set changes. Pass the result on: fast_render.mjs --plan out/x_blur.json --own-plan
import { openBrowser, renderFrames, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const serve = path.resolve(arg("serve")), step = +arg("step", 4), max = +arg("max", 24), T = Date.now();
const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } }), sel = (inputProps) => selectComposition({ serveUrl: serve, id: arg("comp"), inputProps, puppeteerInstance: browser, timeoutInMilliseconds: 240000, logLevel: "error" });
const own = (await sel({})).props.plan, two = { plan: own.map(() => 2), inkBlur: true, noCaptions: true }, comp = await sel(two), from = +arg("from", 0), to = Math.min(own.length, +arg("to", own.length)), px = Array(own.length).fill(null);
const IN = "(()=>{const w=window,cs=[...document.querySelectorAll('canvas')].filter(c=>w.__inkBlur?.has(c));if(FIRST){w.__a=new Map(cs.map(c=>[c,w.__inkBlur.get(c)]));return null}let far=0,who='',lost=0,of=0,same=cs.length===w.__a.size;for(const c of cs){const a=w.__a.get(c);if(!a){same=false;continue}const r=w.__inkMoved(a,w.__inkBlur.get(c));if(r.far>far){far=r.far;who=r.who}lost+=r.lost;of+=r.of}for(const c of [...w.__inkBlur.keys()])if(!c.isConnected)w.__inkBlur.delete(c);return [far,lost,of,same,who]})()";
const np = browser.newPage.bind(browser), TINY = "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";
browser.newPage = async (...x) => { const p = await np(...x), c = typeof p._client === "function" ? p._client() : p._client, o = c.send.bind(c); let g = -1;
  c.send = async (m, a) => { if (m === "Runtime.callFunctionOn" && /remotion_setFrame\(/.test(a.functionDeclaration)) g = a.arguments[0].value; if (m !== "Page.captureScreenshot") return o(m, a);
    const r = await o("Runtime.evaluate", { expression: IN.replace("FIRST", String(g % 2 === 0)), returnByValue: true }), v = r.value ?? r; if (v.exceptionDetails) throw new Error(v.exceptionDetails.exception?.description ?? "probe"); if (g % 2) px[(g - 1) / 2] = v.result.value; return { value: { data: TINY }, data: TINY }; }; return p; };
await renderFrames({ serveUrl: serve, composition: comp, inputProps: two, outputDir: null, onFrameBuffer: () => {}, imageFormat: "jpeg", concurrency: 1, frameRange: [from * 2, to * 2 - 1], muted: true, puppeteerInstance: browser, timeoutInMilliseconds: 240000, logLevel: "error", onStart: () => {}, onFrameUpdate: () => {} });
await browser.close({ silent: true }).catch(() => {});
// the two looks are half a shutter apart, so the whole way is twice as long. Up to 12 steps at `step` px, then the eye follows less: twice the gap
const need = (d) => Math.min(max, Math.max(2, Math.ceil(d <= 12 * step ? d / step : 12 + (d - 12 * step) / (2 * step))));
const plan = own.map((n, i) => { const m = px[i]; if (!m) return n; const a = need(m[0] * 2); return !m[3] || m[1] > m[2] * 0.3 ? Math.max(n, a) : a; }), sum = (p) => p.reduce((a, b) => a + b, 0);
fs.writeFileSync(arg("out"), JSON.stringify({ comp: comp.id, plan, own, px: px.map((m) => m && Math.round(m[0] * 20) / 10), step, max }));
const less = own.map((n, i) => [plan[i] / n, i]).sort((a, b) => b[0] - a[0]).slice(0, 8);
console.log(`${to - from} frames in ${((Date.now() - T) / 1000).toFixed(0)} s: ${sum(own)} exposures by hand, ${sum(plan)} measured; at the limit of ${max}: ${plan.filter((n) => n === max).length} frames`); console.log("most underrated by hand (frame: hand -> measured, px moved):", less.map(([, i]) => `${i}: ${own[i]} -> ${plan[i]}, ${px[i] && Math.round(px[i][0] * 2)} ${px[i]?.[4] ?? ""}`).join("\n  ")); process.exit(0);
