// Finds everything that passes through something else in a whole Short: arms through walls, feet under a floor, a car through
// a fence, people through each other. It measures the real shapes on every 3rd frame without drawing them (core/solid.ts).
//   node plan/solid_check.mjs --entry src/index.ts --comp MyShort --out out/x_solid [--no-bundle] [--every 3] [--from 0 --to 300] [--allow plan/x_touch.json]
// Writes <out>/report.json and one picture per place (a pink ring marks it). Exit code 1 when something visible is wrong.
// Meant to touch? List it with a reason: [{ "who": "you", "part": "arm", "what": "bush", "why": "hides in the bush" }] (regular expressions).
import { bundle } from "@remotion/bundler";
import { openBrowser, renderFrames, renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const has = (k) => process.argv.includes("--" + k);
const entry = arg("entry", "src/index.ts");
const out = arg("out", "out/solid");
const every = Number(arg("every", "3"));
const listed = arg("allow") ? JSON.parse(fs.readFileSync(arg("allow"), "utf8")).filter((a) => !a.kind) : [], skipOk = listed.filter((a) => a.skip); // entries with a kind belong to touch_check.mjs, with skip to things left out on purpose
const allow = listed.filter((a) => !a.skip);
for (const a of listed) if (!a.why) throw new Error("every entry of the allow file needs a why: " + JSON.stringify(a));
const bundleDir = path.resolve(arg("bundle", "out/bundle_" + path.basename(path.dirname(entry))));
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (/^hit_\d+\.png$/.test(f)) fs.unlinkSync(path.join(out, f));
const t0 = Date.now();
const sec = () => ((Date.now() - t0) / 1000).toFixed(0) + " s";
if (!has("no-bundle")) await bundle({ entryPoint: path.resolve(entry), outDir: bundleDir, publicDir: path.resolve("public"), symlinkPublicDir: false });
const chromiumOptions = { gl: "angle" };
const browser = await openBrowser("chrome", { chromiumOptions });
const common = { serveUrl: bundleDir, puppeteerInstance: browser, chromiumOptions, timeoutInMilliseconds: 240000 };
const props = JSON.parse(arg("props", "{}"));
const ask = { ...props, inkSolid: true };
const comp = await selectComposition({ ...common, id: arg("comp"), inputProps: ask });
const from = Number(arg("from", "0")), to = Math.min(comp.durationInFrames - 1, Number(arg("to", "1e9")));
console.log(`checking ${comp.id}: frames ${from}-${to}, every ${every} (${sec()})`);
const samples = new Map(), left = new Map();
await renderFrames({
  ...common, composition: comp, inputProps: ask, imageFormat: "none", outputDir: null, everyNthFrame: every, frameRange: [from, to], concurrency: Number(arg("tabs", "2")), muted: true,
  onStart: () => {}, onFrameUpdate: () => {},
  onBrowserLog: (l) => {
    if (l.text.startsWith("INKSOLID ")) { const s = JSON.parse(l.text.slice(9)); samples.set(s.frame, [...(samples.get(s.frame) ?? []), ...s.hits]); for (const q of s.skipped ?? []) left.set([q.what, ...q.cm, ...q.at].join("|"), q); }
    else if (l.type === "error") console.log("[page]", l.text.slice(0, 300));
  },
});
console.log(`${samples.size} frames measured (${sec()})`);
if (!samples.size) { console.log("NOTHING WAS MEASURED: does this composition use <View> from inkbeat/core?"); process.exit(2); }
const events = [];
for (const f of [...samples.keys()].sort((a, b) => a - b))
  for (const h of samples.get(f)) {
    const e = events.find((x) => x.who === h.who && x.what === h.what && f - x.last <= 4 * every);
    const rank = { yes: 2, hidden: 1, off: 0 };
    if (!e) events.push({ ...h, parts: [h.part], first: f, last: f, frame: f });
    else { e.last = f; if (!e.parts.includes(h.part)) e.parts.push(h.part); if (rank[h.seen] > rank[e.seen] || (h.seen === e.seen && h.cm > e.cm)) Object.assign(e, h, { first: e.first, last: f, frame: f }); }
  }
const ok = (e) => allow.find((a) => ["who", "what"].every((k) => !a[k] || new RegExp(a[k], "i").test(e[k])) && (!a.part || e.parts.every((p) => new RegExp(a.part, "i").test(p))));
const meant = events.filter(ok);
const bad = events.filter((e) => !ok(e) && e.seen === "yes").sort((a, b) => b.cm - a.cm);
const quiet = events.filter((e) => !ok(e) && e.seen !== "yes");
const t = (f) => (f / comp.fps).toFixed(1);
const say = (e) => `${t(e.first)}-${t(e.last)} s  ${e.kind === "soft" ? `the ${e.who}` : `${e.who}'s ${e.part}`}${e.parts.length > 1 ? ` (+ ${e.parts.filter((p) => p !== e.part).join(", ")})` : ""} ${e.what === "their own neck" ? `is bent back ${e.cm.toFixed(0)} degrees, the neck comes out through the chin: lift the chest (MOVES.lieFront({ look: 1 })), of` : e.kind === "inside" ? "is INSIDE" : e.kind === "gap" ? `has a gap of ${e.cm.toFixed(0)} cm between` : e.kind === "soft" ? "dives under the skin of" : e.kind === "self" ? `disappears (${e.cm.toFixed(0)} cm deep) in` : "goes " + e.cm.toFixed(0) + " cm through"} ${e.what}   at ${e.at.join(", ")}`;
const frames = [...new Set(bad.map((e) => e.frame))].slice(0, Number(arg("pictures", "6")));
await Promise.all([0, 1].map(async (w) => {
  for (let i = w; i < frames.length; i += 2) {
    const inputProps = { ...props, inkRings: bad.filter((e) => e.frame === frames[i]).map((e) => e.at) };
    const c = await selectComposition({ ...common, id: comp.id, inputProps });
    await renderStill({ ...common, composition: c, inputProps, frame: frames[i], scale: 0.5, output: path.join(out, `hit_${frames[i]}.png`), overwrite: true });
  }
}));
await browser.close({ silent: true });
fs.writeFileSync(path.join(out, "report.json"), JSON.stringify({ comp: comp.id, every, bad, quiet, meant, frames: Object.fromEntries(samples) }, null, 1));
// furniture marked solid: false: the check cannot see anybody sit inside it. Take the mark off, or give the reason in the allow file: { "skip": "beanbag", "why": "..." }
const out_ = [...left.values()].filter((q) => !skipOk.some((a) => new RegExp(a.skip, "i").test(q.what)));
console.log(`\n${bad.length} VISIBLE collisions, ${quiet.length} hidden or out of frame, ${meant.length} meant, ${out_.length} left out of the check (${sec()})`);
for (const q of out_.slice(0, 20)) console.log(` - LEFT OUT: ${q.what}, ${q.cm.join(" x ")} cm, at ${q.at.join(", ")}: it is marked solid: false, so nothing that goes through it is reported`);
for (const e of bad) console.log(" - " + say(e) + (frames.includes(e.frame) ? `   -> hit_${e.frame}.png` : ""));
for (const e of quiet) if (has("all") || (e.kind === "inside" && e.seen === "hidden")) console.log(`   (${e.seen}) ` + say(e));
const okFile = path.join(out, "ok.json"); // progress.py reads it: written only by a clean run over the whole Short
fs.rmSync(okFile, { force: true });
if (!bad.length && !out_.length && from === 0 && to === comp.durationInFrames - 1) fs.writeFileSync(okFile, JSON.stringify({ comp: comp.id, every, meant: meant.length }));
process.exit(bad.length || out_.length ? 1 : 0);
