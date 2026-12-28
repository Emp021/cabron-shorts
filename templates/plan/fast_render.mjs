// FAST RENDER of a Sub composition (adaptive motion blur): one finished picture per output frame, no screenshots.
// Chrome's screenshot takes 1-2 s a frame here while the scene itself is drawn in ~0.2 s. So Remotion still seeks and waits for every
// exposure, but instead of a screenshot the canvas is added up on the GPU; after the last exposure of an output frame the average goes
// straight to ffmpeg. Text and other HTML over the canvas is photographed once per change and laid on top.
//   node plan/fast_render.mjs --serve out/bundle_x --comp XShortSub --plan out/x_blur.json --out out/x_silent.mp4 [--from 0 --to 300]
//        [--piece 240] [--browsers 2] [--work out/x_fast] [--crf 16] [--props '{}'] [--own-plan]
// Resumes: finished pieces in --work are kept, as long as bundle, plan and settings are the same.
import { openBrowser, renderFrames, selectComposition } from "@remotion/renderer";
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const serve = path.resolve(arg("serve")), compId = arg("comp"), out = arg("out"), props = JSON.parse(arg("props", "{}"));
const plan = JSON.parse(fs.readFileSync(arg("plan"), "utf8")).plan, piece = +arg("piece", 240), crf = arg("crf", "16"), fps = +arg("fps", 30);
const from = +arg("from", 0), to = Math.min(plan.length, +arg("to", plan.length)), work = arg("work", out.replace(/(_silent)?\.mp4$/, "_fast"));
if (process.argv.includes("--own-plan")) props.plan = plan; // a plan measured by blur_auto.mjs instead of the composition's own
const start = [0]; for (const n of plan) start.push(start.at(-1) + n);

// ---- runs inside the page --------------------------------------------------------------------------------------------------------
const inPage = (port, slot) => {
  // the picture must survive until it is added up. The last pass is one flat triangle, so an anti-aliased canvas only costs time.
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, o) { if (!/webgl/.test(kind) || this.__own) return get.call(this, kind, o);
    const g = get.call(this, kind, { ...o, preserveDrawingBuffer: true, antialias: false }); // a set that leaves the film kills its context, sometimes in the middle of a picture: save its share first
    if (g && !g.__lose) { const e = (g.__lose = g.getExtension("WEBGL_lose_context")), kill = e?.loseContext; if (e) e.loseContext = () => { rescue(this); kill.call(e); }; } return g; };
  const FF = window.FontFace, fonts = []; window.FontFace = class extends FF { constructor(f, src, d) { super(f, src, d); fonts.push([f, src, d ?? {}]); } }; // which fonts the film loads, for drawText
  window.__inkCanvas = new Map(); // canvas -> three renderer, filled in by post/pipeline.ts
  // nobody looks at the canvas itself: hidden, it costs the browser nothing
  const css = () => { const s = document.createElement("style"); s.textContent = "canvas{visibility:hidden!important} :has(canvas){background:transparent!important}"; document.documentElement.appendChild(s); };
  document.documentElement ? css() : addEventListener("DOMContentLoaded", css);
  const VS = "#version 300 es\nout vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0,1);}", HEAD = "#version 300 es\nprecision highp float;in vec2 v;out vec4 o;uniform sampler2D a,t;uniform float k;";
  const prog = (gl, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, HEAD + fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("shader: " + gl.getProgramInfoLog(p));
    gl.useProgram(p); const at = gl.getUniformLocation(p, "a"), tt = gl.getUniformLocation(p, "t"); if (at) gl.uniform1i(at, 0); if (tt) gl.uniform1i(tt, 1); p.k = gl.getUniformLocation(p, "k"); return p; };
  const tex = (gl) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const target = (gl, w, h, f) => { const t = tex(gl); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b }; };
  /** what this script needs in one drawing context */
  const kit = (gl, w, h) => {
    if (!gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("EXT_float_blend")) throw new Error("this card cannot add up float pictures");
    const x = { gl, vao: gl.createVertexArray(), grab: tex(gl), acc: null, out: null, over: null, overSig: "", weight: 0 };
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); x.acc = target(gl, w, h, gl.RGBA32F); x.out = target(gl, w, h, gl.RGBA8); x.over = tex(gl); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    x.add = prog(gl, "void main(){o=vec4(texture(a,v).rgb*k,1);}"); // one exposure, times its share of the picture
    x.fin = prog(gl, "void main(){vec3 r=texture(a,vec2(v.x,1.-v.y)).rgb/k;vec4 p=texture(t,v);o=vec4(p.rgb*p.a+r*(1.-p.a),1);}"); // average, upside down for readPixels, text on top
    x.mid = prog(gl, "void main(){o=vec4(texture(a,v).rgb/k,1);}"); return x;
  };
  const W0 = new WeakMap(); let sig0 = "", W = 0, H = 0, used = new Map(), left = 0, sig = "", changed = 0, text = { sig: "", bm: null }, mixer = null, mixed = false, broken = null, posting = Promise.resolve();
  const pass = (x, p, src, to, k, blend) => { const gl = x.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, W, H); gl.useProgram(p); gl.bindVertexArray(x.vao); gl.uniform1f(p.k, k); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
    for (const s of [gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(s); gl.colorMask(true, true, true, true); if (blend) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); };
  const solid = (el) => { let a = 1; for (let e = el; e && e !== document; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none") return 0; a *= +s.opacity; } return a; };
  /** everything visible that is not the 3D canvas, as text: when it changes, it needs a new photograph */
  const overlay = () => { let s = ""; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let n = w.currentNode;
    while (n) { if (n.nodeType === 3) { if (n.nodeValue.trim() && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) s += "|" + n.nodeValue; } else if (/^svg$/i.test(n.tagName)) s += "<SVG" + n.outerHTML.replace(/</g, "\u2039"); else if (/^(IMG|VIDEO)$/.test(n.tagName)) s += "<" + n.tagName + (n.getAttribute("style") ?? "") + n.getAttribute("src"); else if (!/^(SCRIPT|STYLE|CANVAS|BODY|LINK|NOSCRIPT)$/.test(n.tagName) && !n.querySelector("canvas") && n.getAttribute("style")) s += "<" + n.tagName + n.getAttribute("style") + (n.getAttribute("src") ?? ""); n = w.nextNode(); } return s; };
  /** the part of the screen that holds the text (with room for outline and shadow); pictures or coloured areas over the canvas = all of it */
  const around = () => { const b = [1e9, 1e9, -1e9, -1e9], w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT); let n = w.currentNode;
    while (n) { if (!/^(SCRIPT|STYLE|CANVAS|BODY|LINK|NOSCRIPT)$/.test(n.tagName) && !n.querySelector("canvas")) { const s = getComputedStyle(n), own = [...n.childNodes].some((c) => c.nodeType === 3 && c.nodeValue.trim());
      if (/^(IMG|SVG|VIDEO|PATH|svg)$/i.test(n.tagName) || s.backgroundImage !== "none" || !/^(rgba\(0, 0, 0, 0\)|transparent)$/.test(s.backgroundColor) || s.borderTopWidth !== "0px") return null;
      if (own) { const q = n.getBoundingClientRect(), m = 0.6 * parseFloat(s.fontSize); b[0] = Math.min(b[0], q.left - m); b[1] = Math.min(b[1], q.top - m); b[2] = Math.max(b[2], q.right + m); b[3] = Math.max(b[3], q.bottom + m); } } n = w.nextNode(); }
    if (b[2] < b[0]) return null; const x = Math.max(0, Math.floor(b[0])), y = Math.max(0, Math.floor(b[1])); return [x, y, Math.min(W, Math.ceil(b[2])) - x, Math.min(H, Math.ceil(b[3])) - y]; };
  /** draws the text itself (an SVG picture of the same HTML), because one screenshot costs this browser 1.5 s. null = cannot, take the screenshot */
  let faces = null; const b64 = (buf) => { let s = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  /** does this element paint something without any text in it: a fade, a bar, a frame, a vignette? */
  const paints = (e) => { if (/^(svg|img|video)$/i.test(e.tagName)) return true; const s = getComputedStyle(e); return !/^(rgba\(0, 0, 0, 0\)|transparent)$/.test(s.backgroundColor) || s.backgroundImage !== "none" || s.boxShadow !== "none" || ["Top", "Right", "Bottom", "Left"].some((k) => s[`border${k}Width`] !== "0px" && s[`border${k}Style`] !== "none"); };
  /** what this script cannot lay over or put on the 3D picture: better no film than a wrong one */
  const cannot = () => { for (const c of document.querySelectorAll("canvas")) for (let e = c; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); for (const [k, ok] of [["filter", /^none$/], ["clipPath", /^none$/], ["maskImage", /^none$/], ["mixBlendMode", /^normal$/], ["transform", /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/]]) if (!ok.test(s[k])) throw new Error(`"${k}: ${s[k]}" lies on the 3D picture: the fast render cannot do that, use the old render or do it in the scene`); }
    for (const e of document.body.querySelectorAll("*")) { if (e.tagName === "CANVAS" || e.querySelector("canvas")) continue; const s = getComputedStyle(e); if (s.mixBlendMode !== "normal" || (s.backdropFilter && s.backdropFilter !== "none")) throw new Error(`a layer with "${s.mixBlendMode !== "normal" ? "mixBlendMode: " + s.mixBlendMode : "backdropFilter"}" lies over the 3D picture: the fast render cannot do that, use the old render or do it in the scene`); } };
  /** the kind of layers on the screen: their tags and which properties they set, without text and values. Every kind is proven once against a screenshot */
  const kindOf = (s) => [...new Set(s.split(/(?=<[A-Z])/).map((x) => (x.startsWith("<") ? x.replace(/\|[\s\S]*$/, "|").replace(/:[^;]*(;|$)/g, ";") : "|")))].sort().join(" ");
  const drawText = async () => { if (document.querySelector("body link[rel=stylesheet]")) return null;
    if (faces === null) { faces = ""; for (const [f, src, d] of fonts) { const u = typeof src === "string" ? /url\(["']?([^"')]+)/.exec(src)?.[1] : null, buf = u ? await (await fetch(u)).arrayBuffer() : src instanceof ArrayBuffer ? src : src?.buffer; if (buf) faces += `@font-face{font-family:"${f}";font-weight:${d.weight ?? "normal"};font-style:${d.style ?? "normal"};src:url(data:font/woff2;base64,${b64(buf)})}`; } }
    const tops = []; const walk = (e) => { for (const c of e.children) if (/^(SCRIPT|STYLE|CANVAS|LINK|NOSCRIPT)$/.test(c.tagName)) continue; else if (c.querySelector("canvas")) walk(c); else if (getComputedStyle(c).display !== "none" && (c.textContent.trim() || paints(c) || [...c.querySelectorAll("*")].some(paints))) tops.push(c); }; walk(document.body); if (!tops.length) return null;
    let body = ""; for (const e of tops) { if (e.matches("img,video") || e.querySelector("img,video") || [...e.querySelectorAll("*"), e].some((x) => x.getAttribute("class") || /url\(/.test(getComputedStyle(x).backgroundImage))) return null; const q = e.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0, width: W, height: H }; body += `<div style="position:absolute;left:${q.left}px;top:${q.top}px;width:${q.width}px;height:${q.height}px;opacity:${solid(e.parentElement)}">${new XMLSerializer().serializeToString(e)}</div>`; }
    const cs = getComputedStyle(tops[0]?.parentElement ?? document.body), im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;font-family:${cs.fontFamily.replace(/"/g, "'")};font-size:${cs.fontSize};line-height:${cs.lineHeight}"><style>${faces}</style>${body}</div></foreignObject></svg>`);
    await im.decode(); const c = new OffscreenCanvas(W, H), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0); await new Promise((ok) => setTimeout(ok, 0)); g.clearRect(0, 0, W, H); g.drawImage(im, 0, 0); return g.getImageData(0, 0, W, H); };
  const drawn = new Map(); // kind of layers -> true = proven equal to the screenshot, false = use screenshots
  const finish = (x, k) => { const gl = x.gl; if (x.overSig !== text.sig) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, x.over); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      text.bm && text.box ? (gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null), gl.texSubImage2D(gl.TEXTURE_2D, 0, text.box[0], text.box[1], gl.RGBA, gl.UNSIGNED_BYTE, text.bm)) : text.bm ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, text.bm) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); x.overSig = text.sig; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, x.over); pass(x, x.fin, x.acc.t, x.out.b, k, false);
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const e = gl.getError(); if (e || gl.isContextLost()) throw new Error("GPU error " + e); return px; };
  /** lays the share of one canvas into the third context, where the shares of several sets meet */
  const mix = (x, c, r) => {
    if (!mixer) { const m = document.createElement("canvas"); m.__own = true; m.width = W; m.height = H; mixer = kit(m.getContext("webgl2", { antialias: false, alpha: false }), W, H); mixer.in = tex(mixer.gl); }
    const gl = mixer.gl; if (!mixed) { mixed = true; gl.bindFramebuffer(gl.FRAMEBUFFER, mixer.acc.b); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); }
    pass(x, x.mid, x.acc.t, null, x.weight, false); r.resetState(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mixer.in); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    pass(mixer, mixer.add, mixer.in, mixer.acc.b, x.weight, true); used.delete(x); const e = gl.getError(); if (e) throw new Error("mix: GPU error " + e); };
  function rescue(c) { const x = W0.get(c); if (x && used.has(x) && x.weight > 0 && !x.gl.isContextLost()) try { mix(x, c, used.get(x)[1]); } catch (e) { broken = e; } window.__inkCanvas.delete(c); }
  window.__fast = {
    /** one exposure: every canvas adds itself up in its own context, times the share the browser would show of it */
    add(first, last) {
      if (broken) throw broken; if (first) { used = new Map(); mixed = false; left = 0; sig = ""; }
      const cs = [...document.querySelectorAll("canvas")].map((c) => [c, solid(c)]).filter((x) => x[1] > 0.0005 && x[0].width > 1); if (!cs.length && !W) throw new Error("no canvas in the first picture");
      let see = 1; for (let i = cs.length - 1; i >= 0; i--) { const [c, a] = cs[i], share = see * a; see *= 1 - a; if (share < 1e-5) continue; const r = window.__inkCanvas.get(c); if (!r) throw new Error("this canvas is not drawn by the ink pipeline: use the old render");
        if (!W) { W = c.width; H = c.height; } if (c.width !== W || c.height !== H) throw new Error("canvas size changed"); const gl = r.getContext(); if (gl.isContextLost()) throw new Error("the GPU lost the picture"); let x = W0.get(c); if (!x) W0.set(c, (x = kit(gl, W, H)));
        if (!used.has(x)) { used.set(x, [c, r]); x.weight = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, x.acc.b); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x.grab); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H); pass(x, x.add, x.grab, x.acc.b, share, true); x.weight += share; r.resetState(); }
      left++; if (first && sig0 !== (sig0 = overlay().length + ":" + cs.length)) cannot(); const o = overlay(); if (!first && o !== sig) changed++; sig = o;
      const need = sig !== text.sig ? (sig === "" ? "none" : sig) : ""; return last ? { need, changed, box: need && need !== "none" ? around() : null } : null;
    },
    /** the new text without a screenshot, once the first one was proven the same; returns false when a screenshot is needed */
    async text(sigNow) { if (drawn.get(kindOf(sigNow)) !== true) return false; const d = await drawText(); if (!d) return false; text.bm?.close(); text = { sig: sigNow, bm: await createImageBitmap(d, { premultiplyAlpha: "none", colorSpaceConversion: "none" }), box: null }; return true; },
    async over(sigNow, b64, box) { const bm = b64 ? await createImageBitmap(await (await fetch("data:image/png;base64," + b64)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }) : null; if (bm && (bm.width !== (box?.[2] ?? W) || bm.height !== (box?.[3] ?? H))) throw new Error(`overlay ${bm.width}x${bm.height}`); text.bm?.close(); text = { sig: sigNow, bm, box };
      const kind = kindOf(sigNow); if (bm && !drawn.has(kind)) { drawn.set(kind, false); try { const d = await drawText(); if (d) { const c = new OffscreenCanvas(W, H), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bm, box?.[0] ?? 0, box?.[1] ?? 0); const q = g.getImageData(0, 0, W, H).data, e = d.data; let off = 0, ink = 0; for (let i = 0; i < q.length; i += 4) { if (q[i + 3] > 12 || e[i + 3] > 12) { ink++; const soft = q[i + 3] < 200 && e[i + 3] < 200 ? 30 : 90; if (Math.abs(q[i + 3] - e[i + 3]) > soft || Math.abs(q[i] * q[i + 3] - e[i] * e[i + 3]) > soft * 255) off++; } } window.__textOff = [off, ink]; if (ink > 200) drawn.set(kind, off < ink * 0.02); else drawn.delete(kind); /* a fade that has barely begun proves nothing: ask again */ } } catch (x) { window.__textOff = String(x); } } },
    async send(n, lastOne) {
      const q0 = performance.now(); let px; const u = [...used]; if (broken) throw broken;
      if (u.length === 1 && !mixed) { const [x, [, r]] = u[0]; px = finish(x, left); r.resetState(); } else { for (const [x, [c, r]] of u) mix(x, c, r); px = finish(mixer, left); }
      const q1 = performance.now(); await posting; posting = fetch(`http://127.0.0.1:${port}/${slot}/${n}/${W}/${H}/${left}`, { method: "POST", body: px }).then((r) => { if (!r.ok) throw new Error("the writer refused frame " + n); }); posting.catch(() => {}); if (lastOne) await posting; return [q1 - q0, 0, performance.now() - q1];
    },
  };
};

// ---- receives the pictures ---------------------------------------------------------------------------------------------------------
const onPic = {};
const server = http.createServer((q, r) => { const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Private-Network": "true" }; if (q.method === "OPTIONS") { r.writeHead(204, cors); return r.end(); }
  const b = []; q.on("data", (x) => b.push(x)); q.on("end", async () => { try { const [slot, ...u] = q.url.slice(1).split("/").map(Number); await onPic[slot](u, Buffer.concat(b)); r.writeHead(200, cors); } catch (e) { console.error(String(e)); r.writeHead(500, cors); } r.end(); }); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const port = server.address().port;

// ---- one piece = one browser -------------------------------------------------------------------------------------------------------
const TINY = "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";
const doPiece = async (a, b, file, slot) => {
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } }); const t0 = Date.now(); let shots = 0, drawnTexts = 0, ready = 0, changed = 0, W = 0, H = 0, next = a, enc = null, fatal = null; const queue = []; const spent = { seek: 0, add: 0, text: 0, send: 0, draw: 0, read: 0, post: 0 };
  onPic[slot] = async ([n, w, h, k], px) => { if (n !== next || k !== plan[n] || px.length !== w * h * 4) throw new Error(`frame ${n} (${k} exposures) arrived, frame ${next} (${plan[next]}) was due`);
    if (!enc) { W = w; H = h; enc = spawn("ffmpeg", ["-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-r", String(fps), "-i", "-", "-vf", "scale=out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p", "-c:v", "libx264", "-crf", crf, "-preset", "medium", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-f", "mp4", file + ".part"], { stdio: ["pipe", "inherit", "inherit"] }); enc.done = new Promise((ok) => enc.on("close", ok)); }
    next++; const w8 = new Promise((ok) => enc.stdin.write(px, ok)); queue.push(w8); if (queue.length > 6) await queue.shift(); };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...x) => {
    const page = await newPage(...x); const c = typeof page._client === "function" ? page._client() : page._client; const send = c.send.bind(c); let g = -1, hooked = false, lastT = 0;
    const ev = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); const v = r.value ?? r; if (v.exceptionDetails) throw new Error(v.exceptionDetails.exception?.description ?? v.exceptionDetails.text); return v.result.value; };
    await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${inPage})(${port},${slot})` });
    c.send = async (m, p) => {
      if (m === "Runtime.callFunctionOn" && /remotion_setFrame\(/.test(p.functionDeclaration)) g = p.arguments[0].value;
      if (m !== "Page.captureScreenshot") return send(m, p);
      try {
        const T0 = Date.now(); if (!hooked) { hooked = true; ready = T0; await send("Network.disable"); /* or every 8 MB picture is also copied into the network log: 1.2 s a frame */ } else spent.seek += T0 - lastT;
        let n = a; while (start[n + 1] <= g) n++;
        const first = g === start[n], last = g === start[n + 1] - 1; const t = Date.now(); const r = await ev(`window.__fast.add(${first},${last})`); spent.add += Date.now() - t;
        if (last) {
          changed = r.changed;
          if (r.need && r.need !== "none" && await ev(`window.__fast.text(${JSON.stringify(r.need)})`)) drawnTexts++; else if (r.need) { const t1 = Date.now(); let png = ""; if (r.need !== "none") { await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } }); const s = await send("Page.captureScreenshot", { format: "png", clip: r.box ? { x: r.box[0], y: r.box[1], width: r.box[2], height: r.box[3], scale: 1 } : { x: 0, y: 0, width: p.clip.width, height: p.clip.height, scale: 1 }, captureBeyondViewport: true, optimizeForSpeed: true }); png = (s.value ?? s).data; shots++; }
            await ev(`window.__fast.over(${JSON.stringify(r.need === "none" ? "" : r.need)},${JSON.stringify(png)},${JSON.stringify(r.box ?? null)})`); spent.text += Date.now() - t1; }
          const t3 = Date.now(); const [d, rd, post] = await ev(`window.__fast.send(${n},${n === b - 1})`); spent.draw += d; spent.read += rd; spent.post += post; spent.send += Date.now() - t3;
        }
      if (process.env.FAST_DEBUG && shots === 1) console.log("text check", JSON.stringify(await ev("window.__textOff")));
      lastT = Date.now();
      } catch (e) { fatal = e; throw e; }
      return { value: { data: TINY }, data: TINY, size: 0 };
    };
    return page;
  };
  try {
    const composition = await selectComposition({ serveUrl: serve, id: compId, inputProps: props, puppeteerInstance: browser, timeoutInMilliseconds: 240000, logLevel: "error" });
    if (JSON.stringify(composition.props.plan ?? plan) !== JSON.stringify(plan)) throw new Error("the blur plan file is from another build: run blur_plan.mjs again");
    await renderFrames({ serveUrl: serve, composition, inputProps: props, outputDir: null, onFrameBuffer: () => {}, imageFormat: "jpeg", concurrency: 1, frameRange: [start[a], start[b] - 1], muted: true, puppeteerInstance: browser, timeoutInMilliseconds: 240000, logLevel: "error", chromiumOptions: { gl: "angle" }, onStart: () => {}, onFrameUpdate: () => {} });
  } finally { const z = Date.now(); await browser.close({ silent: true }).catch(() => {}); spent.close = Date.now() - z; if (enc) { enc.stdin.end(); await enc.done; } spent.encode = Date.now() - z - spent.close; }
  if (fatal) throw fatal; if (next !== b) throw new Error(`stopped at frame ${next} of ${b}`);
  fs.renameSync(file + ".part", file);
  const e = start[b] - start[a], s = (Date.now() - ready) / 1000; console.log(`${path.basename(file)} frames ${a}-${b - 1}: ${e} exposures, start ${((ready - t0) / 1000).toFixed(0)} s + ${s.toFixed(0)} s = ${(s / e).toFixed(3)} s an exposure, ${shots} text screenshots + ${drawnTexts} drawn, ${Object.entries(spent).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}`).join(" ")} s${changed ? `, text changed inside ${changed} exposures` : ""}`);
};

fs.mkdirSync(work, { recursive: true });
const js = fs.readdirSync(serve).filter((f) => /bundle.*\.js$|index\.html$/.test(f)).sort(); const key = crypto.createHash("sha1"); for (const f of js) key.update(fs.readFileSync(path.join(serve, f))); key.update(JSON.stringify([compId, plan, crf, fps, props]));
const id = key.digest("hex").slice(0, 10), files = [], T = Date.now();
const todo = [];
for (let a = from; a < to; a += piece) { const b = Math.min(to, a + piece), f = path.join(work, `${id}_${String(a).padStart(5, "0")}_${String(b).padStart(5, "0")}.mp4`); files.push(f); fs.existsSync(f) ? console.log(path.basename(f), "kept") : todo.push([a, b, f]); }
const worker = async (slot) => { while (todo.length) { const [a, b, f] = todo.shift(); for (let k = 1; ; k++) try { await doPiece(a, b, f, slot); break; } catch (e) { console.log(`piece ${a}: ${String(e.stack ?? e).slice(0, 500)}`); if (k === 3) process.exit(1); } } };
await Promise.all(Array.from({ length: Math.min(+arg("browsers", 1), todo.length) }, (_, i) => worker(i)));
fs.writeFileSync(path.join(work, "list.txt"), files.map((f) => `file '${path.basename(f)}'`).join("\n"));
const j = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", path.join(work, "list.txt"), "-c", "copy", out], { stdio: "inherit" }); if (j.status) process.exit(1);
console.log(`${to - from} frames -> ${out} in ${((Date.now() - T) / 60000).toFixed(1)} min`); process.exit(0);
