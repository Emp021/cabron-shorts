// Face decal: features drawn with Canvas2D as filled, tapered shapes and cached by expression. The canvas covers
// head-local x, y in [-FACE_SPAN, FACE_SPAN] head half-widths (y down on the canvas) and is transparent elsewhere;
// material.ts projects it onto the front of the head and lights it with the head.
// Style: oval eyes with a highlight and an upper lid line, thick arched brows, a small nose, a mouth with a lip line,
// cheek blush. Expressions: eyes, mouth, brows, look, blink, sweat (and flush in the material).
import * as THREE from "three";
import type { Eyes, Mouth } from "../types";
import { shade } from "./clothes";
import { BROW_UP, CHEEK, EYE_X, EYE_Y, FACE_COLORS, FACE_SPAN, INK, IRIS, MOUTH_Y, NOSE_Y } from "./family";
import type { FaceStyle } from "./family";

const SIZE = 1024;
const PX = SIZE / (2 * FACE_SPAN); // px per hw

export type Brows = "none" | "angry" | "worried" | "raised" | "neutral" | "furious" | "sad" | "skeptical" | "low" | "evil";
export type FaceSpec = {
  eyes?: Eyes;
  mouth?: Mouth;
  brows?: Brows;
  look?: number; // -1..1, the eyes look sideways
  lookY?: number; // -1 (down) .. 1 (up)
  blink?: boolean;
  /** 0..1: the upper lids come down over any eyes (a blink passes through it; 0.4 = sleepy) */
  lids?: number;
  /** pupil size, 0.4 (terror) .. 1.4 (adoration) */
  pupil?: number;
  /** the brows' own height, -1 (pressed down) .. 1 (shot up), added to the brow shape */
  browUp?: number;
  /** stretches the mouth [width, height]: talking, wobbling, a smile that grows */
  mouthS?: [number, number];
  /** moves the mouth sideways, -1..1 */
  mouthX?: number;
  /** mouth "talk": open 0..1.35, round -1..wide 1, teeth 0..1, corners -1..1 */
  talk?: [number, number, number, number];
  sweat?: boolean; // a drop on the temple
  /** 0..1 tears: welling (0.3), one running (0.6), streams (1) */
  tears?: number;
  /** the angry pulse mark on the forehead */
  vein?: boolean;
  /** dark bags under the eyes, 0..1 */
  bags?: number;
  /** 0..1 blue shade down the forehead: dread, horror */
  gloom?: number;
  /** mud or food splats on the face, 0..1 */
  splat?: number;
  splatColor?: string;
  style: FaceStyle;
  skin: string;
  browColor: string;
  mustache?: string | false;
  beard?: string | false;
  /** a cartoon robber's domino mask across the eyes (its color) */
  mask?: string | false;
};

type P = [number, number];
const X = (x: number) => SIZE / 2 + x * PX;
const Y = (y: number) => SIZE / 2 + y * PX;
type Ctx = CanvasRenderingContext2D;

const qpt = (a: P, c: P, b: P, t: number): P => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
};

/** a filled tapered stroke along a quadratic curve: thick middle, round thin ends; bias > 0 = thicker at a */
const taper = (ctx: Ctx, a: P, c: P, b: P, wMid: number, wEnd = wMid * 0.4, color = INK, bias = 0) => {
  const N = 30;
  const L: P[] = [];
  const R: P[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = qpt(a, c, b, t);
    const p2 = qpt(a, c, b, Math.min(1, t + 0.01));
    const p1 = qpt(a, c, b, Math.max(0, t - 0.01));
    let dx = p2[0] - p1[0];
    let dy = p2[1] - p1[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const prof = Math.pow(Math.sin(Math.PI * t), 0.6);
    const w = (wEnd + (wMid - wEnd) * prof) * (1 + bias * (0.5 - t)) * 0.5;
    L.push([p[0] - dy * w, p[1] + dx * w]);
    R.push([p[0] + dy * w, p[1] - dx * w]);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(X(L[0][0]), Y(L[0][1]));
  for (const p of L) ctx.lineTo(X(p[0]), Y(p[1]));
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(X(R[i][0]), Y(R[i][1]));
  ctx.closePath();
  ctx.fill();
  for (const [p, k] of [
    [a, 1 + bias * 0.5],
    [b, 1 - bias * 0.5],
  ] as [P, number][]) {
    ctx.beginPath();
    ctx.arc(X(p[0]), Y(p[1]), Math.max(1, wEnd * 0.5 * k * PX), 0, Math.PI * 2);
    ctx.fill();
  }
};

const ellipse = (ctx: Ctx, cx: number, cy: number, rx: number, ry: number, fill?: string, stroke?: string, lw = 0.03, rot = 0) => {
  ctx.beginPath();
  ctx.ellipse(X(cx), Y(cy), rx * PX, ry * PX, rot, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw * PX;
    ctx.stroke();
  }
};

// ------------------------------------------------------------------ eyes
/** iris + highlight (clipped to an optional top line) */
const iris = (ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string, clipTop?: number) => {
  ctx.save();
  if (clipTop !== undefined) {
    ctx.beginPath();
    ctx.rect(X(cx - 0.4), Y(clipTop), 0.8 * PX, 0.6 * PX);
    ctx.clip();
  }
  ellipse(ctx, cx, cy, rx, ry, color);
  // a darker pupil and the glint
  ellipse(ctx, cx, cy + ry * 0.08, rx * 0.55, ry * 0.55, shade(color, 0.55));
  ellipse(ctx, cx + rx * 0.36, cy - ry * 0.36, rx * 0.34, ry * 0.27, FACE_COLORS.glint);
  ellipse(ctx, cx - rx * 0.3, cy + ry * 0.42, rx * 0.13, ry * 0.1, "rgba(253,253,251,0.8)");
  ctx.restore();
};

/** the upper lid line; s = side (+1 viewer's right), lift moves it up, drop flattens it onto the eye */
const lid = (ctx: Ctx, cx: number, s: number, y: number, style: FaceStyle, tilt = 0, w = 0.056) => {
  const ix = cx - s * 0.13;
  const ox = cx + s * 0.14;
  taper(ctx, [ix, y + 0.055 + tilt * -0.5], [cx + s * 0.01, y - 0.04], [ox, y + 0.045 + tilt * 0.5], w, w * 0.4, INK, -0.35);
  if (style.lash) taper(ctx, [ox - s * 0.01, y + 0.045 + tilt * 0.5], [ox + s * 0.03, y + 0.02], [ox + s * 0.05, y - 0.02], 0.032, 0.012);
};

/** a five-point star or a heart, centered, filled with an ink edge */
const glyph = (ctx: Ctx, kind: "star" | "heart", cx: number, cy: number, r: number, fill: string) => {
  ctx.beginPath();
  if (kind === "star")
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? r * 0.5 : r;
      ctx.lineTo(X(cx + Math.cos(a) * q), Y(cy + Math.sin(a) * q));
    }
  else {
    ctx.moveTo(X(cx), Y(cy + r));
    ctx.bezierCurveTo(X(cx - r * 1.5), Y(cy - r * 0.1), X(cx - r * 0.75), Y(cy - r * 1.15), X(cx), Y(cy - r * 0.35));
    ctx.bezierCurveTo(X(cx + r * 0.75), Y(cy - r * 1.15), X(cx + r * 1.5), Y(cy - r * 0.1), X(cx), Y(cy + r));
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 0.026 * PX;
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.stroke();
  ellipse(ctx, cx - r * 0.3, cy - r * 0.25, r * 0.16, r * 0.12, "rgba(255,255,255,0.85)");
};

type EyeO = { look: number; lookY: number; blink: boolean; lids: number; pupil: number; style: FaceStyle };
const NO_LIDS = new Set<Eyes>(["closed", "squint", "dizzy", "dead", "star", "heart"]);
/** the eye under a lid that comes down over it: everything above the lid's edge is cut, the edge is a lid line */
const drawEye = (ctx: Ctx, s: -1 | 1, eyes: Eyes, o: EyeO) => {
  const cx = s * EYE_X;
  if (eyes === "wink") return drawEyeBase(ctx, s, s > 0 ? "squint" : "open", o);
  if (o.blink || o.lids < 0.06 || NO_LIDS.has(eyes)) return drawEyeBase(ctx, s, eyes, o);
  const big = eyes === "wide" || eyes === "shock" || eyes === "pleading";
  const h = big ? 0.175 : 0.135;
  const cut = EYE_Y - h + 2 * h * Math.min(0.9, o.lids) * 0.86;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(X(cx - 0.3), Y(cut + 0.02));
  ctx.quadraticCurveTo(X(cx), Y(cut - 0.045), X(cx + 0.3), Y(cut + 0.02));
  ctx.lineTo(X(cx + 0.3), Y(EYE_Y + 0.4));
  ctx.lineTo(X(cx - 0.3), Y(EYE_Y + 0.4));
  ctx.closePath();
  ctx.clip();
  drawEyeBase(ctx, s, eyes, o);
  ctx.restore();
  const w = big ? 0.155 : 0.135;
  taper(ctx, [cx - w, cut + 0.012], [cx, cut - 0.03], [cx + w, cut + 0.012], 0.054, 0.024);
};
const drawEyeBase = (ctx: Ctx, s: -1 | 1, eyes: Eyes, o: EyeO) => {
  const { look, blink, style } = o;
  const EY = EYE_Y;
  const cx = s * EYE_X;
  const lx = look * 0.055;
  const ly = -o.lookY * 0.05;
  const pk = o.pupil;
  const top = EYE_Y - IRIS.ry - 0.035; // lid line height over an open eye
  if (blink) {
    taper(ctx, [cx - 0.13, EYE_Y + 0.0], [cx, EYE_Y + 0.045], [cx + 0.13, EYE_Y - 0.0], 0.05, 0.02);
    if (style.lash) taper(ctx, [cx + s * 0.12, EYE_Y], [cx + s * 0.15, EYE_Y - 0.005], [cx + s * 0.17, EYE_Y - 0.035], 0.03, 0.01);
    return;
  }
  switch (eyes) {
    case "shock": {
      // huge whites, pinprick pupils, a tremble line
      ellipse(ctx, cx, EY - 0.02, 0.165, 0.195, FACE_COLORS.sclera, INK, 0.03);
      ellipse(ctx, cx + lx * 1.4, EY + ly * 1.4, 0.034 * pk, 0.04 * pk, style.eyeColor);
      ellipse(ctx, cx + lx * 1.4 + 0.01, EY + ly * 1.4 - 0.012, 0.01, 0.01, FACE_COLORS.glint);
      taper(ctx, [cx - 0.09, EY + 0.225], [cx, EY + 0.245], [cx + 0.09, EY + 0.225], 0.02, 0.006, "rgba(60,30,40,0.6)");
      return;
    }
    case "sad":
    case "pleading": {
      const k = eyes === "pleading" ? 1.28 : 1;
      if (k > 1) ellipse(ctx, cx, EY, 0.15, 0.168, FACE_COLORS.sclera, INK, 0.026);
      iris(ctx, cx + lx, EY + 0.012 + ly, IRIS.rx * k * pk, IRIS.ry * k * 0.96 * pk, style.eyeColor);
      // a wet shine along the lower rim
      ellipse(ctx, cx + lx, EY + 0.012 + IRIS.ry * k * 0.72, IRIS.rx * 0.62 * k, IRIS.ry * 0.16 * k, "rgba(225,240,255,0.75)");
      // the lid slants down to the outside
      const y = EY - IRIS.ry * k - 0.02;
      taper(ctx, [cx - s * 0.13, y - 0.035], [cx, y - 0.035], [cx + s * 0.155, y + 0.075], 0.056, 0.02, INK, 0.2);
      return;
    }
    case "tired": {
      const cut = EY + 0.005;
      iris(ctx, cx + lx, EY + 0.03 + ly * 0.4, IRIS.rx, IRIS.ry * 0.95, style.eyeColor, cut);
      taper(ctx, [cx - s * 0.13, cut - 0.012], [cx, cut - 0.012], [cx + s * 0.14, cut + 0.04], 0.062, 0.028);
      taper(ctx, [cx - s * 0.1, cut - 0.075], [cx, cut - 0.09], [cx + s * 0.12, cut - 0.045], 0.022, 0.008, "rgba(60,30,40,0.65)");
      return;
    }
    case "suspicious":
    case "glare": {
      // a slot between a flat upper and a raised lower lid
      const up = EY - 0.035;
      const lo = EY + 0.07;
      const tl = eyes === "glare" ? 0.26 : 0;
      ctx.save();
      ctx.translate(X(cx), Y(EY));
      ctx.rotate(-s * tl);
      ctx.translate(-X(cx), -Y(EY));
      ctx.save();
      ctx.beginPath();
      ctx.rect(X(cx - 0.17), Y(up), 0.34 * PX, (lo - up) * PX);
      ctx.clip();
      ellipse(ctx, cx, EY, 0.155, 0.15, FACE_COLORS.sclera);
      iris(ctx, cx + lx * 1.5, EY + 0.012, IRIS.rx * 0.95 * pk, IRIS.ry * pk, style.eyeColor);
      ctx.restore();
      taper(ctx, [cx - 0.155, up + 0.006], [cx, up - 0.014], [cx + 0.155, up + 0.006], 0.06, 0.03);
      taper(ctx, [cx - 0.135, lo], [cx, lo + 0.014], [cx + 0.135, lo], 0.034, 0.016);
      ctx.restore();
      return;
    }
    case "dizzy": {
      ellipse(ctx, cx, EY, 0.15, 0.165, FACE_COLORS.sclera, INK, 0.028);
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 5 * s + 0.6;
        const r = 0.012 + 0.115 * (i / 60);
        ctx.lineTo(X(cx + Math.cos(a) * r), Y(EY + Math.sin(a) * r * 1.08));
      }
      ctx.lineWidth = 0.026 * PX;
      ctx.lineCap = "round";
      ctx.strokeStyle = style.eyeColor;
      ctx.stroke();
      return;
    }
    case "dead":
      taper(ctx, [cx - 0.1, EY - 0.1], [cx, EY], [cx + 0.1, EY + 0.1], 0.062, 0.034);
      taper(ctx, [cx + 0.1, EY - 0.1], [cx, EY], [cx - 0.1, EY + 0.1], 0.062, 0.034);
      return;
    case "star":
      glyph(ctx, "star", cx, EY, 0.17 * Math.min(1.2, pk), "#ffd23c");
      return;
    case "heart":
      glyph(ctx, "heart", cx, EY, 0.145 * Math.min(1.2, pk), "#f0465e");
      return;
    case "wide": {
      ellipse(ctx, cx, EYE_Y - 0.01, 0.135, 0.158, FACE_COLORS.sclera, INK, 0.026);
      iris(ctx, cx + lx * 1.3, EYE_Y + 0.005 + ly * 1.2, IRIS.rx * 0.88 * pk, IRIS.ry * 0.82 * pk, style.eyeColor);
      lid(ctx, cx, s, EYE_Y - 0.205, style, 0, 0.042);
      return;
    }
    case "half": {
      const cut = EYE_Y - 0.02;
      iris(ctx, cx + lx, EYE_Y + 0.02 + ly * 0.5, IRIS.rx, IRIS.ry, style.eyeColor, cut);
      taper(ctx, [cx - 0.13, cut + 0.012], [cx, cut - 0.02], [cx + 0.135, cut + 0.012], 0.058, 0.026);
      if (style.lash) taper(ctx, [cx + s * 0.125, cut + 0.01], [cx + s * 0.155, cut - 0.0], [cx + s * 0.175, cut - 0.03], 0.03, 0.01);
      return;
    }
    case "angry": {
      const cut = EYE_Y - 0.01;
      ctx.save();
      ctx.translate(X(cx), Y(cut));
      ctx.rotate(s * -0.32);
      ctx.translate(-X(cx), -Y(cut));
      iris(ctx, cx + lx, EYE_Y + 0.025, IRIS.rx, IRIS.ry * 0.95, style.eyeColor, cut);
      taper(ctx, [cx - 0.135, cut + 0.008], [cx, cut - 0.012], [cx + 0.135, cut + 0.008], 0.062, 0.03);
      ctx.restore();
      return;
    }
    case "closed": {
      // asleep / content: a soft downward arc with lashes
      taper(ctx, [cx - 0.125, EYE_Y - 0.01], [cx, EYE_Y + 0.075], [cx + 0.125, EYE_Y - 0.01], 0.05, 0.022);
      for (const k of [0.35, 0.7]) {
        const bx = cx + s * 0.11 * k;
        taper(ctx, [bx, EYE_Y + 0.03 + 0.012 * (1 - k)], [bx + s * 0.012, EYE_Y + 0.06], [bx + s * 0.02, EYE_Y + 0.085], 0.022, 0.008);
      }
      return;
    }
    case "squint": {
      // happy squint: an upward arc with a lower lid crease
      taper(ctx, [cx - 0.125, EYE_Y + 0.045], [cx, EYE_Y - 0.085], [cx + 0.125, EYE_Y + 0.045], 0.056, 0.024);
      taper(ctx, [cx - 0.08, EYE_Y + 0.105], [cx, EYE_Y + 0.085], [cx + 0.08, EYE_Y + 0.105], 0.022, 0.008, shade(INK, 1.0));
      return;
    }
    default: {
      // open: an oval iris with a highlight under a curved upper lid line
      iris(ctx, cx + lx, EYE_Y + ly, IRIS.rx * pk, IRIS.ry * pk, style.eyeColor);
      lid(ctx, cx, s, top + ly * 0.7 + IRIS.ry * (1 - pk), style);
    }
  }
};

const drawBrow = (ctx: Ctx, s: -1 | 1, brows: Brows, eyes: Eyes, style: FaceStyle, color: string, up = 0) => {
  if (brows === "none") return;
  const cx = s * (EYE_X + 0.015);
  const by = EYE_Y - BROW_UP - (eyes === "wide" || eyes === "pleading" ? 0.06 : eyes === "shock" ? 0.1 : 0) - up * 0.09;
  let inner = cx - s * 0.13;
  const outer = cx + s * 0.17;
  let thick = 1;
  let yi = by + 0.01;
  let yo = by + 0.03;
  let arch = -0.07;
  if (brows === "angry") {
    yi = by + 0.085;
    yo = by - 0.03;
    arch = -0.02;
  } else if (brows === "worried") {
    yi = by - 0.07;
    yo = by + 0.06;
    arch = -0.025;
  } else if (brows === "raised") {
    yi = by - 0.06;
    yo = by - 0.03;
    arch = -0.11;
  } else if (brows === "furious" || brows === "evil") {
    // slammed together over the nose, thick; evil keeps a high outer flick
    inner = cx - s * 0.19;
    yi = by + 0.155;
    yo = by - (brows === "evil" ? 0.13 : 0.05);
    arch = brows === "evil" ? 0.05 : 0.0;
    thick = 1.25;
  } else if (brows === "sad") {
    yi = by - 0.105;
    yo = by + 0.115;
    arch = 0.0;
  } else if (brows === "low") {
    yi = by + 0.1;
    yo = by + 0.1;
    arch = -0.012;
  } else if (brows === "skeptical") {
    // one brow up, one pressed down
    yi = by + (s > 0 ? -0.1 : 0.1);
    yo = by + (s > 0 ? -0.06 : 0.055);
    arch = s > 0 ? -0.12 : -0.012;
  }
  const w = 0.072 * style.brow * thick;
  // blunt, full inner end, pointed outer end; a thin darker edge underneath gives the brow volume
  taper(ctx, [inner, yi], [cx + s * 0.01, (yi + yo) / 2 + arch], [outer, yo], w, w * 0.32, color, 0.7);
  taper(ctx, [inner + s * 0.02, yi + w * 0.38], [cx + s * 0.01, (yi + yo) / 2 + arch + w * 0.42], [outer - s * 0.03, yo + w * 0.15], w * 0.22, w * 0.06, shade(color, 0.7), 0.4);
};

// ------------------------------------------------------------------ nose, cheeks, lines
const drawNose = (ctx: Ctx, style: FaceStyle, skin: string) => {
  const sh = shade(skin, 0.68, [1.02, 0.94, 0.92]);
  if (style.nose === "hook") {
    taper(ctx, [0.035, NOSE_Y - 0.13], [0.115, NOSE_Y + 0.02], [-0.015, NOSE_Y + 0.045], 0.038, 0.012, INK, -0.4);
    ellipse(ctx, -0.045, NOSE_Y + 0.04, 0.022, 0.014, sh);
  } else if (style.nose === "button") {
    ellipse(ctx, 0, NOSE_Y, 0.085, 0.068, shade(skin, 0.9, [1.02, 0.96, 0.96]));
    taper(ctx, [-0.075, NOSE_Y + 0.02], [0, NOSE_Y + 0.085], [0.075, NOSE_Y + 0.02], 0.03, 0.01, INK);
    ellipse(ctx, 0.025, NOSE_Y - 0.03, 0.022, 0.016, "rgba(255,250,244,0.55)");
  }
};

const drawBlush = (ctx: Ctx, amt: number) => {
  if (amt <= 0) return;
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(X(s * CHEEK.x), Y(CHEEK.y), 0, X(s * CHEEK.x), Y(CHEEK.y), CHEEK.rx * PX);
    g.addColorStop(0, `rgba(236,122,127,${(0.55 * amt).toFixed(3)})`);
    g.addColorStop(1, "rgba(236,122,127,0)");
    ctx.save();
    ctx.translate(X(s * CHEEK.x), Y(CHEEK.y));
    ctx.scale(1, CHEEK.ry / CHEEK.rx);
    ctx.translate(-X(s * CHEEK.x), -Y(CHEEK.y));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(X(s * CHEEK.x), Y(CHEEK.y), CHEEK.rx * PX, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
};

const drawLines = (ctx: Ctx, skin: string) => {
  const c = shade(skin, 0.62, [1.02, 0.93, 0.92]);
  for (const s of [-1, 1]) {
    // a crease under the eye and a smile line beside the nose
    taper(ctx, [s * (EYE_X - 0.08), EYE_Y + 0.17], [s * EYE_X, EYE_Y + 0.2], [s * (EYE_X + 0.1), EYE_Y + 0.16], 0.02, 0.006, c);
    taper(ctx, [s * 0.17, NOSE_Y + 0.06], [s * 0.27, MOUTH_Y - 0.08], [s * 0.24, MOUTH_Y + 0.06], 0.024, 0.006, c);
  }
};

// ------------------------------------------------------------------ mouths
const MY = MOUTH_Y;

const mouthPath = (ctx: Ctx, pts: (ctx: Ctx) => void, inner: (ctx: Ctx) => void, lw = 0.03) => {
  ctx.beginPath();
  pts(ctx);
  ctx.closePath();
  ctx.fillStyle = FACE_COLORS.mouth;
  ctx.fill();
  ctx.save();
  ctx.clip();
  inner(ctx);
  ctx.restore();
  ctx.beginPath();
  pts(ctx);
  ctx.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw * PX;
  ctx.lineJoin = "round";
  ctx.stroke();
};

const teeth = (ctx: Ctx, x0: number, x1: number, yTop: number, hgt: number) => {
  ctx.fillStyle = FACE_COLORS.teeth;
  ctx.fillRect(X(x0), Y(yTop - 0.1), (x1 - x0) * PX, (hgt + 0.1) * PX);
  ctx.fillStyle = "rgba(91,30,46,0.35)";
  ctx.fillRect(X(x0), Y(yTop + hgt - 0.012), (x1 - x0) * PX, 0.012 * PX);
};

const tongue = (ctx: Ctx, cx: number, cy: number, rx: number, ry: number) => {
  ellipse(ctx, cx, cy, rx, ry, FACE_COLORS.tongue);
  ellipse(ctx, cx - rx * 0.25, cy - ry * 0.35, rx * 0.35, ry * 0.25, "rgba(255,230,232,0.35)");
};

/** the lower lip: a short soft arc under the mouth in a darker skin tone */
const lowerLip = (ctx: Ctx, skin: string, y: number, w = 0.075) => {
  taper(ctx, [-w, y], [0, y + 0.03], [w, y], 0.03, 0.008, shade(skin, 0.74, [1.04, 0.9, 0.9]));
};

/** one spoken shape between closed lips, a wide ee, a round oo and an open ah; every number glides, so the lips never jump */
const drawTalk = (ctx: Ctx, [open, wide, tth, up]: [number, number, number, number], skin: string) => {
  const r = Math.max(0, -wide), w = (wide >= 0 ? 0.135 + 0.055 * wide : 0.135 - 0.078 * r) * (1 + 0.1 * Math.max(0, up)), c = -0.045 * up * (1 - 0.6 * r), top = MY - 0.012 - 0.045 * open - 0.02 * r * open, bot = MY + 0.02 + 0.21 * open;
  if (open < 0.05) { taper(ctx, [-w, MY + c], [0, MY + 0.012 + 0.05 * up], [w, MY + c], 0.042, 0.018); lowerLip(ctx, skin, MY + 0.075, w * 0.5); return; }
  const k = 0.35 + 0.5 * r; // how round the corners are
  mouthPath(ctx, (q) => { if (r > 0.42) { q.ellipse(X(0), Y((top + bot) / 2), w * PX, Math.max(0.016, (bot - top) / 2) * PX, 0, 0, Math.PI * 2); return; } q.moveTo(X(-w), Y(MY + c)); q.bezierCurveTo(X(-w * (1 - 0.1 * k)), Y(top - 0.02 * k), X(-w * 0.45), Y(top), X(0), Y(top + 0.008 * (1 - r))); q.bezierCurveTo(X(w * 0.45), Y(top), X(w * (1 - 0.1 * k)), Y(top - 0.02 * k), X(w), Y(MY + c)); q.bezierCurveTo(X(w * (0.98 + 0.04 * k)), Y(MY + (bot - MY) * (0.62 + 0.25 * k)), X(w * 0.55), Y(bot), X(0), Y(bot)); q.bezierCurveTo(X(-w * 0.55), Y(bot), X(-w * (0.98 + 0.04 * k)), Y(MY + (bot - MY) * (0.62 + 0.25 * k)), X(-w), Y(MY + c)); },
    (q) => { if (open > 0.3) tongue(q, 0, bot + 0.012, w * 0.62, 0.028 + 0.055 * open); const h = 0.03 + 0.045 * Math.max(tth, 0.5 * (1 - r)); if (r < 0.42 || tth > 0.6) teeth(q, -w, w, top + 0.004, Math.min(h, (bot - top) * (0.42 + 0.25 * tth))); if (tth > 0.7 && open < 0.3) { q.fillStyle = FACE_COLORS.teeth; q.fillRect(X(-w), Y(bot - 0.03), 2 * w * PX, 0.05 * PX); } }, 0.03);
  lowerLip(ctx, skin, bot + 0.045, w * 0.5);
};

const drawMouth = (ctx: Ctx, m: Mouth, skin: string, talk?: [number, number, number, number]) => {
  if (m === "talk") return drawTalk(ctx, talk ?? [0, 0, 0, 0], skin);
  switch (m) {
    case "smile":
      taper(ctx, [-0.17, MY - 0.045], [0, MY + 0.1], [0.17, MY - 0.045], 0.044, 0.018);
      for (const s of [-1, 1]) taper(ctx, [s * 0.195, MY - 0.075], [s * 0.18, MY - 0.045], [s * 0.155, MY - 0.02], 0.022, 0.01);
      lowerLip(ctx, skin, MY + 0.105);
      return;
    case "frown":
      taper(ctx, [-0.14, MY + 0.05], [0, MY - 0.055], [0.14, MY + 0.05], 0.042, 0.018);
      lowerLip(ctx, skin, MY + 0.07, 0.06);
      return;
    case "smirk":
      taper(ctx, [-0.12, MY + 0.015], [0.05, MY + 0.06], [0.18, MY - 0.055], 0.042, 0.016, INK, 0.4);
      taper(ctx, [0.2, MY - 0.08], [0.185, MY - 0.05], [0.16, MY - 0.03], 0.02, 0.008);
      lowerLip(ctx, skin, MY + 0.085, 0.06);
      return;
    case "o":
      mouthPath(
        ctx,
        (c) => c.ellipse(X(0), Y(MY + 0.01), 0.062 * PX, 0.082 * PX, 0, 0, Math.PI * 2),
        (c) => tongue(c, 0, MY + 0.08, 0.05, 0.035),
        0.028,
      );
      lowerLip(ctx, skin, MY + 0.125, 0.055);
      return;
    case "open":
      mouthPath(
        ctx,
        (c) => {
          c.moveTo(X(-0.16), Y(MY - 0.04));
          c.quadraticCurveTo(X(0), Y(MY - 0.07), X(0.16), Y(MY - 0.04));
          c.bezierCurveTo(X(0.17), Y(MY + 0.09), X(0.07), Y(MY + 0.15), X(0), Y(MY + 0.15));
          c.bezierCurveTo(X(-0.07), Y(MY + 0.15), X(-0.17), Y(MY + 0.09), X(-0.16), Y(MY - 0.04));
        },
        (c) => {
          teeth(c, -0.14, 0.14, MY - 0.08, 0.075);
          tongue(c, 0.01, MY + 0.145, 0.1, 0.055);
        },
        0.03,
      );
      lowerLip(ctx, skin, MY + 0.19, 0.07);
      return;
    case "grin":
      mouthPath(
        ctx,
        (c) => {
          c.moveTo(X(-0.27), Y(MY - 0.07));
          c.quadraticCurveTo(X(0), Y(MY - 0.02), X(0.27), Y(MY - 0.07));
          c.bezierCurveTo(X(0.23), Y(MY + 0.12), X(0.11), Y(MY + 0.18), X(0), Y(MY + 0.18));
          c.bezierCurveTo(X(-0.11), Y(MY + 0.18), X(-0.23), Y(MY + 0.12), X(-0.27), Y(MY - 0.07));
        },
        (c) => {
          tongue(c, 0, MY + 0.18, 0.12, 0.05);
          c.save();
          c.beginPath();
          c.moveTo(X(-0.4), Y(MY - 0.2));
          c.lineTo(X(0.4), Y(MY - 0.2));
          c.lineTo(X(0.4), Y(MY + 0.0));
          c.quadraticCurveTo(X(0), Y(MY + 0.07), X(-0.4), Y(MY + 0.0));
          c.closePath();
          c.clip();
          teeth(c, -0.3, 0.3, MY - 0.2, 0.26);
          c.restore();
        },
        0.032,
      );
      for (const s of [-1, 1]) taper(ctx, [s * 0.3, MY - 0.11], [s * 0.285, MY - 0.07], [s * 0.255, MY - 0.045], 0.022, 0.01);
      lowerLip(ctx, skin, MY + 0.225, 0.09);
      return;
    case "yell":
      mouthPath(
        ctx,
        (c) => {
          c.moveTo(X(-0.23), Y(MY - 0.1));
          c.quadraticCurveTo(X(0), Y(MY - 0.15), X(0.23), Y(MY - 0.1));
          c.bezierCurveTo(X(0.24), Y(MY + 0.1), X(0.13), Y(MY + 0.25), X(0), Y(MY + 0.25));
          c.bezierCurveTo(X(-0.13), Y(MY + 0.25), X(-0.24), Y(MY + 0.1), X(-0.23), Y(MY - 0.1));
        },
        (c) => {
          tongue(c, 0.02, MY + 0.24, 0.14, 0.08);
          teeth(c, -0.2, 0.2, MY - 0.18, 0.105);
        },
        0.034,
      );
      lowerLip(ctx, skin, MY + 0.3, 0.09);
      return;
    case "teeth":
    case "ee": {
      // clenched (teeth) or a wide spoken "ee": a rounded bar of teeth
      const w = m === "teeth" ? 0.25 : 0.19;
      const h = m === "teeth" ? 0.1 : 0.062;
      mouthPath(
        ctx,
        (c) => {
          c.moveTo(X(-w), Y(MY - h * 0.3));
          c.quadraticCurveTo(X(-w), Y(MY - h), X(-w * 0.7), Y(MY - h));
          c.quadraticCurveTo(X(0), Y(MY - h * 0.8), X(w * 0.7), Y(MY - h));
          c.quadraticCurveTo(X(w), Y(MY - h), X(w), Y(MY - h * 0.3));
          c.quadraticCurveTo(X(w * 1.02), Y(MY + h * 1.05), X(w * 0.6), Y(MY + h));
          c.quadraticCurveTo(X(0), Y(MY + h * 0.8), X(-w * 0.6), Y(MY + h));
          c.quadraticCurveTo(X(-w * 1.02), Y(MY + h * 1.05), X(-w), Y(MY - h * 0.3));
        },
        (c) => {
          c.fillStyle = FACE_COLORS.teeth;
          c.fillRect(X(-0.4), Y(MY - 0.2), 0.8 * PX, 0.4 * PX);
          c.fillStyle = "rgba(91,30,46,0.55)";
          c.fillRect(X(-0.4), Y(MY - 0.008), 0.8 * PX, 0.016 * PX);
          if (m === "teeth") for (let i = -4; i <= 4; i++) c.fillRect(X(i * 0.055 - 0.004), Y(MY - 0.2), 0.008 * PX, 0.4 * PX);
        },
        0.032,
      );
      if (m === "teeth") for (const s of [-1, 1]) taper(ctx, [s * 0.29, MY - 0.1], [s * 0.315, MY], [s * 0.285, MY + 0.09], 0.022, 0.008);
      return;
    }
    case "wobble": {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const px = -0.17 + 0.34 * u;
        const py = MY + 0.04 - 0.05 * Math.sin(Math.PI * u) + 0.018 * Math.sin(u * Math.PI * 7);
        ctx.lineTo(X(px), Y(py));
      }
      ctx.lineWidth = 0.04 * PX;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = INK;
      ctx.stroke();
      lowerLip(ctx, skin, MY + 0.1, 0.07);
      return;
    }
    case "scream":
    case "cry": {
      // scream: a tall egg; cry: a wailing shape wide at the bottom corners
      const cry = m === "cry";
      mouthPath(
        ctx,
        (c) => {
          if (cry) {
            c.moveTo(X(-0.13), Y(MY - 0.12));
            c.quadraticCurveTo(X(0), Y(MY - 0.17), X(0.13), Y(MY - 0.12));
            c.bezierCurveTo(X(0.24), Y(MY - 0.05), X(0.33), Y(MY + 0.12), X(0.27), Y(MY + 0.17));
            c.bezierCurveTo(X(0.18), Y(MY + 0.23), X(0.1), Y(MY + 0.15), X(0), Y(MY + 0.15));
            c.bezierCurveTo(X(-0.1), Y(MY + 0.15), X(-0.18), Y(MY + 0.23), X(-0.27), Y(MY + 0.17));
            c.bezierCurveTo(X(-0.33), Y(MY + 0.12), X(-0.24), Y(MY - 0.05), X(-0.13), Y(MY - 0.12));
          } else c.ellipse(X(0), Y(MY + 0.06), 0.2 * PX, 0.255 * PX, 0, 0, Math.PI * 2);
        },
        (c) => {
          tongue(c, 0.0, cry ? MY + 0.17 : MY + 0.27, cry ? 0.15 : 0.13, cry ? 0.075 : 0.1);
          teeth(c, -0.3, 0.3, MY - 0.2, cry ? 0.12 : 0.085);
          if (!cry) {
            // the uvula
            c.fillStyle = shade(FACE_COLORS.tongue, 0.8);
            c.beginPath();
            c.ellipse(X(0), Y(MY - 0.045), 0.02 * PX, 0.045 * PX, 0, 0, Math.PI * 2);
            c.fill();
          }
        },
        0.036,
      );
      return;
    }
    case "gasp":
      mouthPath(ctx, (c) => c.ellipse(X(0), Y(MY + 0.03), 0.1 * PX, 0.125 * PX, 0, 0, Math.PI * 2), (c) => { tongue(c, 0, MY + 0.14, 0.08, 0.05); teeth(c, -0.1, 0.1, MY - 0.12, 0.045); }, 0.03);
      lowerLip(ctx, skin, MY + 0.19, 0.06);
      return;
    case "small":
      mouthPath(ctx, (c) => c.ellipse(X(0), Y(MY + 0.01), 0.1 * PX, 0.042 * PX, 0, 0, Math.PI * 2), (c) => tongue(c, 0, MY + 0.05, 0.07, 0.025), 0.026);
      lowerLip(ctx, skin, MY + 0.09, 0.055);
      return;
    case "laugh":
      mouthPath(
        ctx,
        (c) => {
          c.moveTo(X(-0.3), Y(MY - 0.13));
          c.quadraticCurveTo(X(0), Y(MY - 0.08), X(0.3), Y(MY - 0.13));
          c.bezierCurveTo(X(0.3), Y(MY + 0.12), X(0.16), Y(MY + 0.27), X(0), Y(MY + 0.27));
          c.bezierCurveTo(X(-0.16), Y(MY + 0.27), X(-0.3), Y(MY + 0.12), X(-0.3), Y(MY - 0.13));
        },
        (c) => {
          tongue(c, 0, MY + 0.25, 0.17, 0.1);
          teeth(c, -0.32, 0.32, MY - 0.15, 0.115);
        },
        0.036,
      );
      for (const s of [-1, 1]) taper(ctx, [s * 0.335, MY - 0.18], [s * 0.325, MY - 0.13], [s * 0.29, MY - 0.1], 0.024, 0.01);
      return;
    case "pout":
      taper(ctx, [-0.09, MY + 0.02], [0, MY - 0.055], [0.09, MY + 0.02], 0.042, 0.02);
      ellipse(ctx, 0, MY + 0.05, 0.075, 0.034, shade(skin, 0.82, [1.1, 0.86, 0.86]));
      taper(ctx, [-0.06, MY + 0.085], [0, MY + 0.11], [0.06, MY + 0.085], 0.024, 0.008, shade(skin, 0.6, [1.04, 0.9, 0.9]));
      return;
    case "tongue":
      taper(ctx, [-0.17, MY - 0.035], [0, MY + 0.075], [0.17, MY - 0.035], 0.044, 0.018);
      ctx.beginPath();
      ctx.moveTo(X(-0.02), Y(MY + 0.03));
      ctx.bezierCurveTo(X(-0.03), Y(MY + 0.19), X(0.15), Y(MY + 0.19), X(0.12), Y(MY + 0.005));
      ctx.closePath();
      ctx.fillStyle = FACE_COLORS.tongue;
      ctx.fill();
      ctx.lineWidth = 0.028 * PX;
      ctx.strokeStyle = INK;
      ctx.lineJoin = "round";
      ctx.stroke();
      taper(ctx, [0.05, MY + 0.045], [0.055, MY + 0.08], [0.055, MY + 0.11], 0.016, 0.006, shade(FACE_COLORS.tongue, 0.7));
      return;
    case "sneer":
      // one corner hitched up over the teeth
      mouthPath(
        ctx,
        (c) => {
          c.moveTo(X(-0.15), Y(MY + 0.035));
          c.quadraticCurveTo(X(0.04), Y(MY - 0.02), X(0.2), Y(MY - 0.1));
          c.quadraticCurveTo(X(0.235), Y(MY - 0.02), X(0.16), Y(MY + 0.035));
          c.quadraticCurveTo(X(0.02), Y(MY + 0.065), X(-0.15), Y(MY + 0.035));
        },
        (c) => teeth(c, -0.2, 0.3, MY - 0.12, 0.3),
        0.03,
      );
      taper(ctx, [0.13, NOSE_Y + 0.07], [0.24, MY - 0.2], [0.26, MY - 0.12], 0.024, 0.008, shade(skin, 0.58, [1.02, 0.93, 0.92]));
      return;
    case "kiss":
      ellipse(ctx, 0, MY, 0.062, 0.058, shade(skin, 0.8, [1.15, 0.8, 0.82]), INK, 0.026);
      taper(ctx, [-0.03, MY], [0, MY + 0.012], [0.03, MY], 0.022, 0.01);
      return;
    case "bite":
      // teeth on the lower lip: nerves
      taper(ctx, [-0.15, MY + 0.0], [0, MY - 0.035], [0.15, MY + 0.0], 0.04, 0.018);
      ctx.fillStyle = FACE_COLORS.teeth;
      ctx.fillRect(X(-0.07), Y(MY - 0.012), 0.14 * PX, 0.05 * PX);
      ctx.lineWidth = 0.016 * PX;
      ctx.strokeStyle = INK;
      ctx.strokeRect(X(-0.07), Y(MY - 0.012), 0.07 * PX, 0.05 * PX);
      ctx.strokeRect(X(0), Y(MY - 0.012), 0.07 * PX, 0.05 * PX);
      lowerLip(ctx, skin, MY + 0.07, 0.09);
      return;
    case "puff":
      // cheeks full of air, or holding a laugh in
      taper(ctx, [-0.06, MY + 0.008], [0, MY - 0.018], [0.06, MY + 0.008], 0.046, 0.026);
      for (const s of [-1, 1]) taper(ctx, [s * 0.2, MY - 0.13], [s * 0.3, MY - 0.01], [s * 0.19, MY + 0.09], 0.028, 0.008, shade(skin, 0.62, [1.02, 0.9, 0.9]));
      return;
    default:
      // flat: a calm line, a slight dip at the center
      taper(ctx, [-0.13, MY], [0, MY + 0.018], [0.13, MY - 0.004], 0.04, 0.018);
      lowerLip(ctx, skin, MY + 0.06, 0.065);
  }
};

// ------------------------------------------------------------------ facial hair
/** a brush mustache: a rounded bar with turned-down ends, an ink outline and hair ticks */
const drawMustache = (ctx: Ctx, color: string) => {
  const y = MY - 0.12;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(X(0), Y(y - 0.06));
    ctx.bezierCurveTo(X(0.12), Y(y - 0.1), X(0.25), Y(y - 0.06), X(0.27), Y(y + 0.05));
    ctx.bezierCurveTo(X(0.27), Y(y + 0.1), X(0.22), Y(y + 0.11), X(0.19), Y(y + 0.07));
    ctx.bezierCurveTo(X(0.13), Y(y + 0.04), X(0.06), Y(y + 0.045), X(0), Y(y + 0.05));
    ctx.bezierCurveTo(X(-0.06), Y(y + 0.045), X(-0.13), Y(y + 0.04), X(-0.19), Y(y + 0.07));
    ctx.bezierCurveTo(X(-0.22), Y(y + 0.11), X(-0.27), Y(y + 0.1), X(-0.27), Y(y + 0.05));
    ctx.bezierCurveTo(X(-0.25), Y(y - 0.06), X(-0.12), Y(y - 0.1), X(0), Y(y - 0.06));
    ctx.closePath();
  };
  path();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(X(-0.3), Y(y - 0.11), 0.6 * PX, 0.05 * PX);
  ctx.strokeStyle = shade(color, 0.72);
  ctx.lineWidth = 0.014 * PX;
  ctx.lineCap = "round";
  for (let i = -5; i <= 5; i++) {
    const xv = i * 0.045;
    ctx.beginPath();
    ctx.moveTo(X(xv), Y(y + 0.04));
    ctx.lineTo(X(xv + i * 0.004), Y(y - 0.03));
    ctx.stroke();
  }
  ctx.restore();
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.03 * PX;
  ctx.lineJoin = "round";
  ctx.stroke();
};

/** a short jaw beard: everything below a wavy edge, so the head's own ink hull is the beard's lower outline */
const BEARD_EDGE: P[] = [
  [-1.05, 0.45],
  [-0.9, 0.48],
  [-0.62, 0.62],
  [-0.32, 0.72],
  [0, 0.76],
];
const drawBeard = (ctx: Ctx, col: string) => {
  const e: P[] = [...BEARD_EDGE, ...BEARD_EDGE.slice(0, -1).reverse().map(([x, y]) => [-x, y] as P)];
  const edge = () => {
    ctx.moveTo(X(-1.6), Y(e[0][1]));
    ctx.lineTo(X(e[0][0]), Y(e[0][1]));
    for (let i = 1; i < e.length; i++) {
      const [ax, ay] = e[i - 1];
      const [bx, by] = e[i];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const k = 0.05;
      ctx.quadraticCurveTo(X((ax + bx) / 2 + ((by - ay) / l) * k), Y((ay + by) / 2 - ((bx - ax) / l) * k), X(bx), Y(by));
    }
    ctx.lineTo(X(1.6), Y(e[0][1]));
  };
  ctx.beginPath();
  edge();
  ctx.lineTo(X(1.6), Y(1.7));
  ctx.lineTo(X(-1.6), Y(1.7));
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  edge();
  ctx.strokeStyle = shade(col, 0.75);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 0.12 * PX;
  ctx.stroke();
  ctx.globalAlpha = 1;
  for (let i = -3; i <= 3; i++) taper(ctx, [i * 0.15, 0.86], [i * 0.17, 0.95], [i * 0.16, 1.05], 0.022, 0.008, shade(col, i % 2 ? 0.8 : 1.12));
  ctx.restore();
  // the ink edge stops before the side of the head: there the flat projection smears it into a black patch under the ear
  ctx.save();
  ctx.beginPath();
  ctx.rect(X(-0.86), Y(-1), X(0.86) - X(-0.86), Y(1.7) - Y(-1));
  ctx.clip();
  ctx.beginPath();
  edge();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.045 * PX;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
};

/** a sweat drop on the temple: light blue, ink outline, a glint */
const drawSweat = (ctx: Ctx) => {
  const cx = 0.66;
  const cy = -0.4;
  const r = 0.075;
  ctx.beginPath();
  ctx.moveTo(X(cx), Y(cy - r * 2.4));
  ctx.bezierCurveTo(X(cx + r * 0.3), Y(cy - r * 1.4), X(cx + r), Y(cy - r * 0.7), X(cx + r), Y(cy));
  ctx.arc(X(cx), Y(cy), r * PX, 0, Math.PI);
  ctx.bezierCurveTo(X(cx - r), Y(cy - r * 0.7), X(cx - r * 0.3), Y(cy - r * 1.4), X(cx), Y(cy - r * 2.4));
  ctx.closePath();
  ctx.fillStyle = FACE_COLORS.sweat;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.024 * PX;
  ctx.lineJoin = "round";
  ctx.stroke();
  ellipse(ctx, cx - r * 0.35, cy - r * 0.15, r * 0.2, r * 0.32, FACE_COLORS.glint, undefined, 0, 0.3);
};

// ------------------------------------------------------------------ states
const drop = (ctx: Ctx, cx: number, cy: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(X(cx), Y(cy - r * 2.2));
  ctx.bezierCurveTo(X(cx + r * 0.3), Y(cy - r * 1.3), X(cx + r), Y(cy - r * 0.7), X(cx + r), Y(cy));
  ctx.arc(X(cx), Y(cy), r * PX, 0, Math.PI);
  ctx.bezierCurveTo(X(cx - r), Y(cy - r * 0.7), X(cx - r * 0.3), Y(cy - r * 1.3), X(cx), Y(cy - r * 2.2));
  ctx.closePath();
  ctx.fillStyle = FACE_COLORS.sweat;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.02 * PX;
  ctx.stroke();
  ellipse(ctx, cx - r * 0.3, cy - r * 0.1, r * 0.2, r * 0.3, FACE_COLORS.glint);
};
const drawTears = (ctx: Ctx, k: number) => {
  for (const s of [-1, 1]) {
    const x = s * (EYE_X + 0.05);
    const y0 = EYE_Y + 0.12;
    if (k > 0.8) {
      // two streams down the cheeks
      ctx.beginPath();
      ctx.moveTo(X(x - 0.055), Y(y0));
      ctx.bezierCurveTo(X(x - 0.05), Y(y0 + 0.3), X(x + s * 0.02 - 0.05), Y(y0 + 0.5), X(x + s * 0.0 - 0.03), Y(y0 + 0.8));
      ctx.lineTo(X(x + 0.06), Y(y0 + 0.8));
      ctx.bezierCurveTo(X(x + 0.065), Y(y0 + 0.5), X(x + 0.06), Y(y0 + 0.3), X(x + 0.055), Y(y0));
      ctx.closePath();
      ctx.fillStyle = "rgba(150,212,246,0.92)";
      ctx.fill();
      ctx.lineWidth = 0.018 * PX;
      ctx.strokeStyle = INK;
      ctx.stroke();
      taper(ctx, [x - 0.015, y0 + 0.05], [x - 0.012, y0 + 0.3], [x - 0.004, y0 + 0.6], 0.022, 0.01, "rgba(255,255,255,0.9)");
    } else {
      ellipse(ctx, x, y0 - 0.01, 0.07, 0.03, "rgba(176,224,250,0.95)", INK, 0.014);
      if (k > 0.45 && s > 0) drop(ctx, x + 0.02, y0 + 0.1 + (k - 0.45) * 1.1, 0.05);
    }
  }
};
const drawBags = (ctx: Ctx, k: number, skin: string) => {
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.globalAlpha = 0.5 * k;
    ellipse(ctx, s * EYE_X, EYE_Y + 0.165, 0.125, 0.04, shade(skin, 0.66, [0.98, 0.88, 1.06]));
    ctx.restore();
    taper(ctx, [s * (EYE_X - 0.1), EYE_Y + 0.17], [s * EYE_X, EYE_Y + 0.225], [s * (EYE_X + 0.11), EYE_Y + 0.165], 0.022 * k, 0.006, shade(skin, 0.5, [1, 0.9, 1]));
  }
};
/** the comic pulse mark, high on the temple */
const drawVein = (ctx: Ctx) => {
  const cx = -0.52;
  const cy = -0.5;
  ctx.lineWidth = 0.036 * PX;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#c22d2d";
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(X(cx + a * 0.105), Y(cy + b * 0.028));
    ctx.quadraticCurveTo(X(cx + a * 0.034), Y(cy + b * 0.034), X(cx + a * 0.028), Y(cy + b * 0.105));
    ctx.stroke();
  }
};
/** a cold shade falling over the forehead and eyes, with a few vertical dread lines */
const drawGloom = (ctx: Ctx, k: number) => {
  const g = ctx.createLinearGradient(0, Y(-0.95), 0, Y(0.35));
  g.addColorStop(0, `rgba(48,52,120,${0.62 * k})`);
  g.addColorStop(1, "rgba(48,52,120,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, Y(0.35));
  for (let i = -3; i <= 3; i++) taper(ctx, [i * 0.17, -0.8], [i * 0.17, -0.5], [i * 0.17, -0.28 - 0.1 * ((i * i) % 3)], 0.02 * k, 0.006, "rgba(40,36,92,0.75)");
};
const drawSplat = (ctx: Ctx, k: number, col: string) => {
  const spots: [number, number, number][] = [[0.42, 0.34, 0.15], [-0.6, 0.12, 0.1], [-0.2, -0.52, 0.13], [0.58, -0.28, 0.07], [-0.36, 0.52, 0.085], [0.16, 0.86, 0.09], [-0.72, -0.2, 0.05], [0.24, -0.3, 0.045]];
  spots.slice(0, Math.max(1, Math.round(k * spots.length))).forEach(([x, y, r], j) => {
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const q = r * (1 + 0.2 * Math.sin(a * 3 + j) + 0.13 * Math.sin(a * 5 + j * 2.1)) * (Math.sin(a) > 0.75 ? 1.5 : 1);
      ctx.lineTo(X(x + Math.cos(a) * q), Y(y + Math.sin(a) * q));
    }
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 0.018 * PX;
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.stroke();
    ellipse(ctx, x - r * 0.3, y - r * 0.35, r * 0.26, r * 0.14, "rgba(255,255,255,0.35)");
  });
};

// ------------------------------------------------------------------ cache
/** continuous controls are drawn in steps, so a held or moving face reuses its textures */
const step = (x: number, n: number) => Math.round(x * n) / n;
const quant = (f: FaceSpec) => ({
  look: step(f.look ?? 0, 10), lookY: step(f.lookY ?? 0, 10), lids: step(f.lids ?? 0, 8), pupil: step(f.pupil ?? 1, 10), browUp: step(f.browUp ?? 0, 8),
  mw: step(f.mouthS?.[0] ?? 1, 12), mh: step(f.mouthS?.[1] ?? 1, 12), mx: step(f.mouthX ?? 0, 8), t0: step(f.talk?.[0] ?? 0, 14), t1: step(f.talk?.[1] ?? 0, 6), t2: step(f.talk?.[2] ?? 0, 4), t3: step(f.talk?.[3] ?? 0, 4), tears: step(f.tears ?? 0, 20), bags: step(f.bags ?? 0, 4), gloom: step(f.gloom ?? 0, 6), splat: step(f.splat ?? 0, 8),
});
const cache = new Map<string, THREE.CanvasTexture>();
export const faceKey = (f: FaceSpec) => {
  return [f.eyes ?? "open", f.mouth ?? "flat", f.brows ?? "auto", Object.values(quant(f)).join(","), f.vein ? 1 : 0, f.splatColor ?? 0, f.blink ? 1 : 0, f.sweat ? 1 : 0, JSON.stringify(f.style), f.skin, f.browColor, f.mustache || 0, f.beard || 0, f.mask || 0].join("|");
};

/** a domino mask: one rounded band across both eyes, slightly upswept at the ends, ink outline; the eyes draw on top */
const drawMask = (ctx: Ctx, col: string) => {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(X(-0.5), Y(EYE_Y - 0.17));
    ctx.quadraticCurveTo(X(0), Y(EYE_Y - 0.26), X(0.5), Y(EYE_Y - 0.17));
    ctx.quadraticCurveTo(X(0.56), Y(EYE_Y + 0.02), X(0.42), Y(EYE_Y + 0.15));
    ctx.quadraticCurveTo(X(0.2), Y(EYE_Y + 0.2), X(0.06), Y(EYE_Y + 0.1));
    ctx.quadraticCurveTo(X(0), Y(EYE_Y + 0.07), X(-0.06), Y(EYE_Y + 0.1));
    ctx.quadraticCurveTo(X(-0.2), Y(EYE_Y + 0.2), X(-0.42), Y(EYE_Y + 0.15));
    ctx.quadraticCurveTo(X(-0.56), Y(EYE_Y + 0.02), X(-0.5), Y(EYE_Y - 0.17));
    ctx.closePath();
  };
  path();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.lineWidth = 0.022 * PX;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // a soft sheen along the top edge so it reads as cloth, not a hole
  ctx.save();
  path();
  ctx.clip();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(X(-0.5), Y(EYE_Y - 0.2), 1.0 * PX, 0.06 * PX);
  ctx.restore();
};

export const faceTexture = (f: FaceSpec) => {
  const key = faceKey(f);
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = SIZE;
  cv.height = SIZE;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, SIZE, SIZE);
  const eyes: Eyes = f.eyes ?? "open";
  const q = quant(f);
  const auto: Partial<Record<Eyes, Brows>> = { angry: "angry", glare: "furious", sad: "sad", pleading: "worried", shock: "raised", tired: "worried", suspicious: "low", star: "raised", heart: "raised", dizzy: "worried" };
  const brows: Brows = f.brows ?? auto[eyes] ?? "neutral";
  drawBlush(ctx, f.style.blush);
  if (q.gloom > 0) drawGloom(ctx, q.gloom);
  if (f.style.lines) drawLines(ctx, f.skin);
  if (q.bags > 0 || eyes === "tired") drawBags(ctx, Math.max(q.bags, eyes === "tired" ? 0.75 : 0), f.skin);
  if (f.beard) drawBeard(ctx, f.beard);
  if (f.mask) drawMask(ctx, f.mask);
  const eo: EyeO = { look: q.look, lookY: q.lookY, blink: !!f.blink || q.lids > 0.9, lids: q.lids, pupil: q.pupil, style: f.style };
  drawEye(ctx, -1, eyes, eo);
  drawEye(ctx, 1, eyes, eo);
  if (q.tears > 0) drawTears(ctx, q.tears);
  drawBrow(ctx, -1, brows, eyes, f.style, f.browColor, q.browUp);
  drawBrow(ctx, 1, brows, eyes, f.style, f.browColor, q.browUp);
  drawNose(ctx, f.style, f.skin);
  ctx.save();
  if (f.beard && f.mustache) ctx.translate(0, 0.04 * PX);
  ctx.translate(X(q.mx * 0.09), Y(MOUTH_Y));
  ctx.scale(q.mw, q.mh);
  ctx.translate(-X(0), -Y(MOUTH_Y));
  drawMouth(ctx, f.mouth ?? "flat", f.skin, f.talk && [quant(f).t0, quant(f).t1, quant(f).t2, quant(f).t3]);
  ctx.restore();
  if (f.mustache) drawMustache(ctx, f.mustache);
  if (q.splat > 0) drawSplat(ctx, q.splat, f.splatColor ?? "#7a5634");
  if (f.vein) drawVein(ctx);
  if (f.sweat) drawSweat(ctx);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  if (cache.size > 48) {
    const first = cache.keys().next().value as string;
    cache.get(first)?.dispose();
    cache.delete(first);
  }
  cache.set(key, tex);
  return tex;
};
