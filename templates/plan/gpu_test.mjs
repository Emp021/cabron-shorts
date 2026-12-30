// Has this computer a graphics card that Chrome can use? Without one every picture takes minutes, and an agent once lowered the quality in the engine to get through.
//   node plan/gpu_test.mjs [--gl angle]      exit 0 = yes, 3 = no: build and write here, but check and render on another computer
import { openBrowser } from "@remotion/renderer";
const i = process.argv.indexOf("--gl"), gl = i < 0 ? "angle" : process.argv[i + 1], T = Date.now();
const browser = await openBrowser("chrome", { chromiumOptions: { gl } }), page = await browser.newPage(() => null, "error", false, null).catch(() => browser.newPage());
const ask = `(() => { const c = document.createElement("canvas"); c.width = c.height = 1024; const g = c.getContext("webgl2"); if (!g) return { name: "none", ms: 1e9 }; const e = g.getExtension("WEBGL_debug_renderer_info"), name = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER));
  const s = (t, x) => { const o = g.createShader(t); g.shaderSource(o, x); g.compileShader(o); return o; }, p = g.createProgram(); g.attachShader(p, s(g.VERTEX_SHADER, "#version 300 es\\nvoid main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0,1);}")); g.attachShader(p, s(g.FRAGMENT_SHADER, "#version 300 es\\nprecision highp float;out vec4 o;void main(){float a=0.;for(int i=0;i<200;i++)a+=sin(gl_FragCoord.x*.01+float(i))*cos(gl_FragCoord.y*.01);o=vec4(a);}")); g.linkProgram(p); g.useProgram(p); g.bindVertexArray(g.createVertexArray());
  const px = new Uint8Array(4), t = performance.now(); for (let k = 0; k < 5; k++) { g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } return { name, ms: Math.round((performance.now() - t) / 5) }; })()`;
const client = typeof page._client === "function" ? page._client() : page._client, r = await client.send("Runtime.evaluate", { expression: ask, returnByValue: true }), v = (r.value ?? r).result.value;
await browser.close({ silent: true }).catch(() => {});
const soft = /swiftshader|llvmpipe|softpipe|basic render|software|none/i.test(v.name), ok = !soft && v.ms < 400;
console.log(JSON.stringify({ ok, name: v.name, ms: v.ms, took: Date.now() - T }));
if (!ok) console.log(`NO GRAPHICS CARD FOR CHROME (${v.name}, ${v.ms} ms for a test picture). Script, voice, plan and scenes can be made here; stills, checks and render need another computer with a graphics card. Do NOT lower the quality in the engine to get through.`);
process.exit(ok ? 0 : 3);
