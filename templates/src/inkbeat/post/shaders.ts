import * as THREE from "three";
// GLSL for the PostFX pipeline. All passes are fullscreen triangles drawn with
// THREE.ShaderMaterial (WebGL2 / GLSL ES 3.00 via three's prefix, so texture2D/gl_FragColor work).

export const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// Shared helpers: depth buffer value -> positive view distance.
const DEPTH_HELPERS = /* glsl */ `
uniform float uNear;
uniform float uFar;
uniform float uPersp;
float viewDist(float d) {
  if (uPersp > 0.5) {
    // perspectiveDepthToViewZ, negated (positive distance)
    return (uNear * uFar) / ((uFar - uNear) * d - uFar) * -1.0;
  }
  return uNear + d * (uFar - uNear);
}
`;

// ---------------------------------------------------------------------------
// 1. Edge detection on the normal+depth buffer.
//    Output: r = edge strength (1px line, drawn on the NEAR side of a silhouette),
//            g = distance fade 0 (near) .. 1 (far), b = unused, a = 1.
// Depth test: second derivative of 1/z (which is affine in screen space for planes, so slanted
// floors and walls produce no false lines), relative to 1/z at the center (scale-invariant).
export const EDGE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uDepthThr;
uniform float uNormalThr;
uniform float uJump;
uniform float uIdEdge;
uniform float uSoft;
uniform float uFadeNear;
uniform float uFadeFar;
${DEPTH_HELPERS}

float invZ(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  if (d >= 0.999999) return 0.0;   // background (cleared depth): treat as infinitely far
  return 1.0 / max(viewDist(d), 1e-4);
}
vec4 nrm(vec2 uv) {
  vec4 n = texture2D(tNormal, uv);
  return vec4(n.xyz * 2.0 - 1.0, n.a);
}
// leaves and grass (userData.inkSoft) carry a flat normal with a marked length: 0.8 = ink only round the outside, 0.6 = no
// ink. Read unfiltered, all four sub-pixels: a blade is thinner than a pixel and filtering would blur the mark away.
float kindAt(vec2 uv) {
  if (uSoft < 0.5) return 1.0;
  ivec2 s = textureSize(tNormal, 0), c = ivec2(uv * vec2(s));
  float k = 1.0;
  for (int i = 0; i < 4; i++) {
    vec3 n = texelFetch(tNormal, clamp(c - ivec2(i % 2, i / 2), ivec2(0), s - 1), 0).xyz * 2.0 - 1.0;
    if (max(abs(n.x), abs(n.y)) < 0.012 && n.z < 0.9 && n.z > 0.5) k = min(k, n.z);
  }
  return k;
}

void main() {
  float wc = invZ(vUv);
  vec4 nc = nrm(vUv);
  float edge = 0.0;
  float kind = kindAt(vUv);
  float sky = 0.0;
  if (nc.a > 0.5 && wc > 0.0) {
    // --- depth: near side of silhouettes
    vec2 dirs[4];
    dirs[0] = vec2(1.0, 0.0); dirs[1] = vec2(0.0, 1.0); dirs[2] = vec2(1.0, 1.0); dirs[3] = vec2(1.0, -1.0);
    float dEdge = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = dirs[i] * uTexel;
      float wa = invZ(vUv + o);
      float wb = invZ(vUv - o);
      if (min(wa, wb) <= 0.0) sky = 1.0;
      // center nearer than the average of its neighbors -> negative second derivative
      float lap = (2.0 * wc - wa - wb) / wc;
      // also a hard one-sided jump (thin objects in front of far background)
      float jump = max(wc - wa, wc - wb) / wc * uJump;
      float k = (i >= 2) ? 0.85 : 1.0;
      dEdge = max(dEdge, k * max(lap * 0.5, jump));
    }
    float depthEdge = smoothstep(uDepthThr, uDepthThr * 1.8, dEdge);

    // --- normals: creases. Compare with the right and down neighbors (1px, one-sided),
    // and only against geometry that is not clearly farther (that case is a silhouette).
    float nEdge = 0.0;
    vec2 offs[2];
    offs[0] = vec2(1.0, 0.0); offs[1] = vec2(0.0, 1.0);
    for (int i = 0; i < 2; i++) {
      vec2 uv2 = vUv + offs[i] * uTexel;
      vec4 nb = nrm(uv2);
      if (nb.a < 0.5 || kindAt(uv2) < 0.7) continue;
      float wb = invZ(uv2);
      float diff = 1.0 - dot(normalize(nc.xyz), normalize(nb.xyz));
      float sameDepth = 1.0 - smoothstep(0.03, 0.12, abs(wb - wc) / wc);
      nEdge = max(nEdge, diff * sameDepth);
    }
    float normalEdge = smoothstep(uNormalThr, uNormalThr * 1.6 + 0.02, nEdge);
    if (kind < 0.9) { depthEdge *= sky; normalEdge = 0.0; }
    edge = max(depthEdge, normalEdge);
    // --- object boundaries: the neighbor belongs to another object (id in the normal pass alpha) and is not
    // nearer -> ink on this side. Solid along the whole boundary, no threshold to hover around.
    if (uIdEdge > 0.0) {
      vec2 io[4];
      io[0] = vec2(1.0, 0.0); io[1] = vec2(-1.0, 0.0); io[2] = vec2(0.0, 1.0); io[3] = vec2(0.0, -1.0);
      float idE = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 uv2 = vUv + io[i] * uTexel;
        vec4 nb = nrm(uv2);
        if (nb.a < 0.5 || abs(nb.a - nc.a) < 0.002) continue;
        // grass: only where it is clearly behind, never where an object stands in it
        if (invZ(uv2) <= wc * (kindAt(uv2) < 0.7 ? 0.92 : 1.0005)) idE = 1.0;
      }
      edge = max(edge, idE * uIdEdge);
    }
    if (kind < 0.9) edge *= kind < 0.7 ? 0.0 : 0.6;
  }
  float dist = wc > 0.0 ? 1.0 / wc : uFar;
  float fade = smoothstep(uFadeNear, uFadeFar, dist);
  gl_FragColor = vec4(edge, fade, 0.0, 1.0);
}`;

// ---------------------------------------------------------------------------
// 1b. Contact shading (ambient obscurance) from the same normal + depth buffer, at half resolution: where surfaces
//     meet or face each other (feet on a floor, an arm on a chest, under a porch, a chin over a collar) less sky light
//     arrives. Taps on a golden-angle spiral in the plane of the screen, scaled to a WORLD radius; each tap darkens by
//     how far it rises over the surface. The spiral turns in a fixed 4x4 pixel pattern that the 4x4 blur cancels out
//     exactly, so there is no noise to crawl.
export const AO_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform vec2 uRes;        // px of this pass
uniform vec2 uProj;       // tan(half fov) x aspect, tan(half fov)
uniform float uRadius;    // world units
${DEPTH_HELPERS}
vec3 posAt(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uProj * z, -z); }
void main() {
  float d = texture2D(tDepth, vUv).x;
  vec4 n0 = texture2D(tNormal, vUv);
  if (d >= 0.999999 || n0.a < 0.5) { gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; }
  float z = viewDist(d);
  vec3 P = posAt(vUv, z);
  vec3 N = normalize(n0.xyz * 2.0 - 1.0);
  float rPx = uRadius / (uProj.y * z) * 0.5 * uRes.y;
  float rMax = min(rPx, uRes.x * 0.13);
  float shown = smoothstep(1.5, 5.0, rPx);
  vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
  float turn = (cell.x + cell.y * 4.0) * 0.3926990817;   // sixteen evenly spread turns
  float jit = mod(cell.x * 5.0 + cell.y * 11.0, 16.0) / 16.0;
  float sum = 0.0;
  const int TAPS = 14;
  for (int i = 0; i < TAPS; i++) {
    float u = (float(i) + 0.3 + 0.7 * jit) / float(TAPS);
    float a = float(i) * 2.399963 + turn;
    float r = rMax * u * u + 1.2;                         // denser near the contact
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r / uRes;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) continue;
    float ds = texture2D(tDepth, uv).x;
    if (ds >= 0.999999) continue;
    vec3 v = posAt(uv, viewDist(ds)) - P;
    float len = length(v);
    float rise = dot(v / max(len, 1e-4), N) - 0.12;
    float near = 1.0 - smoothstep(uRadius * 0.35, uRadius, len);
    sum += max(rise, 0.0) * near;
  }
  float ao = clamp(1.0 - 2.1 * sum / float(TAPS), 0.0, 1.0);
  gl_FragColor = vec4(mix(1.0, ao, shown), 1.0, clamp(z / 40.0, 0.0, 1.0), 1.0);
}`;
/** the 4x4 blur that cancels the turn pattern; it stops at depth steps */
export const AO_BLUR_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tAo;
uniform vec2 uTexel;
void main() {
  vec4 c = texture2D(tAo, vUv);
  float s = 0.0, w = 0.0;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    vec4 q = texture2D(tAo, vUv + (vec2(float(x), float(y)) + 0.5) * uTexel);
    float k = 1.0 - smoothstep(0.02, 0.08, abs(q.b - c.b) / max(c.b, 1e-3));
    s += q.r * (k + 1e-3);
    w += k + 1e-3;
  }
  gl_FragColor = vec4(s / w, 1.0, c.b, 1.0);
}`;

// ---------------------------------------------------------------------------
// 2. Grade + ink: bloom add, exposure, highlight shoulder, sRGB encode, contrast, lift/gamma/gain,
//    saturation, split toning (all in display space), then the ink lines are drawn ON TOP of the
//    graded image (so they keep their exact color), and the signed circle of confusion (px,
//    negative = in front of the focus) is written to alpha for the DOF pass.
export const INK_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tEdge;
uniform sampler2D tDepth;
uniform sampler2D tBloom;
uniform vec2 uTexel;
uniform float uOutline;      // 0/1
uniform vec3 uInk;           // display (sRGB) color
uniform float uWidth;        // px, already scaled to the render size
uniform float uStrength;
uniform float uFarWidth;
uniform float uFarOpacity;
uniform float uDof;          // 0/1
uniform float uFocus;
uniform float uFocusRange;
uniform float uMaxBlur;      // px, scaled
uniform float uBloom;        // strength (0 = off)
uniform vec3 uBloomTint;
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform vec3 uLift;
uniform vec3 uGamma;
uniform vec3 uGain;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uSplit;
uniform float uWobble;
uniform float uSharpen;
uniform float uGlowKeep;
uniform float uViolet;
uniform vec3 uFloor;
uniform float uKnee;
uniform vec2 uRes;
uniform sampler2D tAo;
uniform float uAo;       // contact shading strength (0 = off)
uniform vec3 uAoTint;    // linear: what full occlusion multiplies by (never gray)
${DEPTH_HELPERS}

const int MAXI = 9;
uniform float uSS;      // edge-mask supersampling (1 or 2)
uniform float uSSOff;   // 0 for 1x, 0.5 for 2x (texel-center offset)

// Hash without Sine (c) 2014 David Hoskins, MIT; see THIRD_PARTY_NOTICES.md
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 toSRGB(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}
// soft shoulder: linear up to 0.8, then rolls off toward 1
vec3 shoulder(vec3 x) {
  vec3 t = max(x - 0.8, 0.0);
  vec3 r = 0.8 + 0.2 * (1.0 - exp(-t / 0.2));
  return mix(x, r, step(0.8, x));
}

// uLiq: 0..1, how much of this pixel is "thick dark liquid" (core/liquid.tsx marks it with scene alpha 0.4). Liquids
// keep their own dark floor: the mood lift (which turns a near-black into a mid plum-brown) mostly skips them.
float uLiq = 0.0;
vec3 grade(vec3 c) {
  c *= exp2(uExposure);
  // highlight shoulder on the max channel (keeps hue), then per channel
  float M = max(c.r, max(c.g, c.b));
  float Ms = shoulder(vec3(M)).x;
  vec3 hue = c * ((M > 1e-5) ? Ms / M : 1.0);
  // over-exposed practicals burn toward a cream-white core
  float burn = clamp((M - 1.0) / 3.0, 0.0, 0.75);
  vec3 cOld = mix(hue, vec3(Ms) * vec3(1.0, 0.97, 0.9), burn);
  // GLOW GRADE: roll off only the brightest channel and scale the pixel by the same factor, so every channel keeps its
  // ratio to it and a hot practical keeps its hue. Below uKnee nothing changes; the part above it is squeezed into the
  // room left under 1.0 with Reinhard's x/(1+x) (Reinhard et al. 2002), which leaves the knee with slope 1 (no kink).
  float room = 1.0 - uKnee;
  float over = max(M - uKnee, 0.0) / room;
  float top = M > uKnee ? uKnee + room * over / (1.0 + over) : M;
  vec3 cGlow = c * ((M > 1e-5) ? top / M : 1.0);
  // cores brighter than white drift toward white, as an overexposed bulb does on film; the drift saturates at one half,
  // so even a core 50x over white keeps half its colour (4% at 2x, 18% at 6x, 41% at 20x)
  cGlow = mix(cGlow, vec3(top), 0.5 * (1.0 - exp(-max(M - 1.0, 0.0) / 11.0)));
  c = mix(cOld, cGlow, uGlowKeep);
  // SHADOW FLOOR: the mood's floor hue (linear) rises into the darkest ~15% of the image only, so the blacks read
  // coloured without lifting the dark mid-tones. Its luminance is fixed (0.003 per unit of uViolet): the strength sets
  // how bright the floor is, the hue only its colour
  vec3 fl = uFloor * (0.003 / max(luma(uFloor), 1e-4));
  c += (1.0 - smoothstep(0.0, 0.15, luma(c))) * fl * uViolet;
  c = toSRGB(c);
  // contrast on luminance (does not over-saturate): stretch around 0.46 blended with a smooth S,
  // applied half as a ratio and half additively so dark saturated colors stay rich
  float Lc = clamp(luma(c), 0.0, 1.0);
  float Ll = (Lc - 0.46) * uContrast + 0.46;
  float Ls2 = Lc * Lc * (3.0 - 2.0 * Lc);
  float Lt = clamp(mix(Ll, Ls2, clamp((uContrast - 1.0) * 0.8, 0.0, 0.6)), 0.0, 1.0);
  vec3 cr = c * (Lt / max(Lc, 1e-4));
  vec3 ca = c + (Lt - Lc);
  // with the glow grade, contrast is a pure ratio: an additive offset lifts every channel alike and pinks saturated reds
  c = clamp(mix(mix(cr, ca, 0.5), cr, uGlowKeep), 0.0, 1.0);
  // lift / gamma / gain. lift neutral #000, gamma neutral #808080 (maps 0.5 -> value), gain neutral #fff
  c = c * uGain + uLift * (1.0 - 0.88 * uLiq) * (1.0 - c);
  c = clamp(c, 0.0, 1.0);
  vec3 gExp = log(vec3(0.5)) / log(clamp(uGamma, vec3(0.02), vec3(0.98)));
  c = pow(c, gExp);
  // saturation (luma preserving)
  float l2 = luma(c);
  c = mix(vec3(l2), c, uSaturation);
  // split toning: chroma of the tint colors added by luminance band
  float l3 = clamp(luma(c), 0.0, 1.0);
  float wS = 1.0 - smoothstep(0.05, 0.5, l3);
  float wH = smoothstep(0.55, 1.0, l3);
  c += (uShadowTint - luma(uShadowTint)) * uSplit * wS;
  c += (uHighTint - luma(uHighTint)) * uSplit * wH;
  return clamp(c, 0.0, 1.0);
}

void main() {
  vec4 scene0 = texture2D(tScene, vUv);
  vec3 col = scene0.rgb;
  // liquid marker (alpha 0.4; MSAA edges against alpha 1 resolve in between; the clear color has alpha 0)
  uLiq = clamp((1.0 - scene0.a) / 0.6, 0.0, 1.0) * step(0.2, scene0.a);
  if (uSharpen > 0.0) {
    // local contrast ("clarity"): luminance unsharp mask, radius ~2.5 px
    vec3 b = vec3(0.0);
    b += texture2D(tScene, vUv + vec2( 2.5,  0.0) * uTexel).rgb;
    b += texture2D(tScene, vUv + vec2(-2.5,  0.0) * uTexel).rgb;
    b += texture2D(tScene, vUv + vec2( 0.0,  2.5) * uTexel).rgb;
    b += texture2D(tScene, vUv + vec2( 0.0, -2.5) * uTexel).rgb;
    b += texture2D(tScene, vUv + vec2( 1.8,  1.8) * uTexel).rgb;
    b += texture2D(tScene, vUv + vec2(-1.8,  1.8) * uTexel).rgb;
    b += texture2D(tScene, vUv + vec2( 1.8, -1.8) * uTexel).rgb;
    b += texture2D(tScene, vUv + vec2(-1.8, -1.8) * uTexel).rgb;
    b /= 8.0;
    float l0 = luma(col), lb = luma(b);
    float k = clamp(1.0 + uSharpen * (l0 - lb) / max(lb + 0.05, 1e-3), 0.6, 1.6);
    col *= k;
  }
  if (uAo > 0.0) {
    // lights and glowing cores take no contact shade
    float lit = 1.0 - smoothstep(1.1, 1.9, max(col.r, max(col.g, col.b)));
    float occ = clamp((1.0 - texture2D(tAo, vUv).r) * uAo, 0.0, 1.0) * lit;
    col *= mix(vec3(1.0), uAoTint, occ);
  }
  if (uBloom > 0.0) col += texture2D(tBloom, vUv).rgb * uBloom * uBloomTint;
  col = grade(col);
  if (uOutline > 0.5) {
    float ink = 0.0;
    // hand-inked variation: slow noise along the frame modulates width and density
    vec2 px = vUv * vec2(1080.0, 1080.0 * uRes.y / uRes.x);
    float nz = vnoise(px / 46.0) * 0.65 + vnoise(px / 13.0 + 7.3) * 0.35;
    float wMul = 1.0 + uWobble * (nz - 0.5) * 1.3;
    // the edge mask may be supersampled (uSS = 2): march its texel centers in 1x-pixel units,
    // so the ink is a distance field to a half-pixel-accurate line (anti-aliased)
    float wMax = uWidth * wMul;
    float dMax = wMax * 0.5 + 0.75;
    for (int y = -MAXI; y <= MAXI; y++) {
      for (int x = -MAXI; x <= MAXI; x++) {
        vec2 o = (vec2(float(x), float(y)) + uSSOff) / uSS;
        float d = length(o);
        if (d > dMax) continue;
        vec4 e = texture2D(tEdge, vUv + o * uTexel);
        if (e.r <= 0.001) continue;
        float w = wMax * mix(1.0, uFarWidth, e.g);
        float cov = clamp(w * 0.5 - d + 0.5, 0.0, 1.0);
        ink = max(ink, cov * e.r * mix(1.0, uFarOpacity, e.g));
      }
    }
    col = mix(col, uInk, clamp(ink * uStrength, 0.0, 1.0));
  }
  float coc = 0.0;
  if (uDof > 0.5) {
    float d = texture2D(tDepth, vUv).x;
    float z = d >= 0.999999 ? 1e6 : viewDist(d);
    // thin-lens CoC |1 - f/z|, normalized so that z = focus + focusRange gives the full blur
    float f = max(uFocus, 0.01);
    float norm = 1.0 - f / (f + max(uFocusRange, 0.01));
    float c = (1.0 - f / max(z, 0.001)) / max(norm, 1e-3);
    // small sharp zone around the focus
    float s = sign(c) * max(abs(c) - 0.06, 0.0) / 0.94;
    coc = clamp(s, -1.6, 1.0) * uMaxBlur;
  }
  gl_FragColor = vec4(col, coc);
}`;

// ---------------------------------------------------------------------------
// 3. Depth of field: a scatter-as-gather over a fixed disk of taps.
//    Each tap is a neighbor pixel whose own blur disk (|signed CoC| in alpha) may or may not reach this
//    pixel. A neighbor that lies BEHIND this pixel may only spread as far as this pixel's own blur, so a
//    sharp foreground keeps its edge against a blurred background; a neighbor IN FRONT spreads by its full
//    blur, so an out-of-focus foreground softly covers what is behind it. Each tap's weight is divided by its
//    blur area, so a wide, soft disk does not outweigh a small, sharp one. The tap table (DOF_TAP_COUNT
//    points on a golden-angle spiral, unit radius, radius in z) is built once in TypeScript: dofTaps().
export const DOF_TAP_COUNT = 64;
export const dofTaps = (n = DOF_TAP_COUNT) =>
  Array.from({ length: n }, (_, i) => {
    const rad = Math.sqrt((i + 0.5) / n);
    const ang = i * 2.399963229728653; // the golden angle
    return new THREE.Vector3(rad * Math.cos(ang), rad * Math.sin(ang), rad);
  });
export const DOF_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;            // rgb + signed CoC in px (alpha); negative = in front of the focus
uniform vec2 uTexel;
uniform float uMaxBlur;              // px: the gather disk radius
uniform vec3 uTaps[${DOF_TAP_COUNT}];       // unit disk offsets (xy) and their radius (z)

// how much of a neighbor's blur disk (radius px) covers a point at distance dist px; soft over 1 px
float reach(float radius, float dist) {
  return clamp(radius - dist + 1.0, 0.0, 1.0);
}

void main() {
  vec4 here = texture2D(tColor, vUv);
  float hereBlur = abs(here.a);
  // the pixel itself, weighted by the inverse of its blur area like every tap
  float hereW = 1.0 / max(hereBlur * hereBlur, 1.0);
  vec3 sum = here.rgb * hereW;
  float wsum = hereW;
  for (int k = 0; k < ${DOF_TAP_COUNT}; k++) {
    vec3 tap = uTaps[k];
    float dist = tap.z * uMaxBlur;
    vec4 nb = texture2D(tColor, vUv + tap.xy * uMaxBlur * uTexel);
    float nbBlur = abs(nb.a);
    // nb.a > here.a: the neighbor is farther away than this pixel -> clamp its spread to this pixel's blur
    float spread = nb.a > here.a ? min(nbBlur, hereBlur) : nbBlur;
    float w = reach(spread, dist) / max(nbBlur * nbBlur, 1.0);
    sum += nb.rgb * w;
    wsum += w;
  }
  gl_FragColor = vec4(sum / wsum, here.a);
}`;

// ---------------------------------------------------------------------------
// 4. Bloom: prefilter (soft-knee threshold) + 13-tap downsample, then tent upsample.
export const BLOOM_PREFILTER_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;          // texel of the SOURCE
uniform float uThreshold;
uniform float uKnee;
vec3 tap(vec2 o) { return texture2D(tSrc, vUv + o * uTexel).rgb; }
void main() {
  // 13-tap (Jimenez 2014) downsample
  vec3 a = tap(vec2(-2.0, -2.0)), b = tap(vec2(0.0, -2.0)), c = tap(vec2(2.0, -2.0));
  vec3 d = tap(vec2(-1.0, -1.0)), e = tap(vec2(1.0, -1.0));
  vec3 f = tap(vec2(-2.0, 0.0)), g = tap(vec2(0.0, 0.0)), h = tap(vec2(2.0, 0.0));
  vec3 i = tap(vec2(-1.0, 1.0)), j = tap(vec2(1.0, 1.0));
  vec3 k = tap(vec2(-2.0, 2.0)), l = tap(vec2(0.0, 2.0)), m = tap(vec2(2.0, 2.0));
  vec3 col = (d + e + i + j) * 0.125 + (a + b + f + g) * 0.03125 + (b + c + g + h) * 0.03125
           + (f + g + k + l) * 0.03125 + (g + h + l + m) * 0.03125;
  float br = max(col.r, max(col.g, col.b));
  float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-4);
  float contrib = max(soft, br - uThreshold) / max(br, 1e-4);
  col *= contrib;
  col = min(col, vec3(40.0));
  gl_FragColor = vec4(col, 1.0);
}`;

export const DOWN_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;
vec3 tap(vec2 o) { return texture2D(tSrc, vUv + o * uTexel).rgb; }
void main() {
  vec3 a = tap(vec2(-2.0, -2.0)), b = tap(vec2(0.0, -2.0)), c = tap(vec2(2.0, -2.0));
  vec3 d = tap(vec2(-1.0, -1.0)), e = tap(vec2(1.0, -1.0));
  vec3 f = tap(vec2(-2.0, 0.0)), g = tap(vec2(0.0, 0.0)), h = tap(vec2(2.0, 0.0));
  vec3 i = tap(vec2(-1.0, 1.0)), j = tap(vec2(1.0, 1.0));
  vec3 k = tap(vec2(-2.0, 2.0)), l = tap(vec2(0.0, 2.0)), m = tap(vec2(2.0, 2.0));
  vec3 col = (d + e + i + j) * 0.125 + (a + b + f + g) * 0.03125 + (b + c + g + h) * 0.03125
           + (f + g + k + l) * 0.03125 + (g + h + l + m) * 0.03125;
  gl_FragColor = vec4(col, 1.0);
}`;

export const UP_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tLow;      // smaller level (already accumulated)
uniform sampler2D tHigh;     // this level's downsample
uniform vec2 uTexel;         // texel of tLow
uniform float uScatter;
vec3 tap(vec2 o) { return texture2D(tLow, vUv + o * uTexel).rgb; }
void main() {
  vec3 s = tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))
         + 2.0 * (tap(vec2(0.0, -1.0)) + tap(vec2(0.0, 1.0)) + tap(vec2(-1.0, 0.0)) + tap(vec2(1.0, 0.0)))
         + 4.0 * tap(vec2(0.0));
  s /= 16.0;
  vec3 hi = texture2D(tHigh, vUv).rgb;
  gl_FragColor = vec4(mix(hi, s, uScatter), 1.0);
}`;

// ---------------------------------------------------------------------------
// 5. Final: vignette, paper grain, dither. Output alpha = 1.
export const FINAL_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform float uVigAmount;
uniform float uVigSoft;
uniform vec3 uVigColor;
uniform float uGrain;
uniform float uFrame;
uniform vec2 uRes;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// Hash without Sine (c) 2014 David Hoskins, MIT; see THIRD_PARTY_NOTICES.md
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}

void main() {
  vec3 c = texture2D(tColor, vUv).rgb;
  // vignette: radial in frame space, 0 at the center, 1 at the corners
  float rr = length((vUv - 0.5) * 2.0) / 1.41421;
  float v = smoothstep(1.0 - clamp(uVigSoft, 0.05, 1.0), 1.0, rr);
  c = mix(c, c * uVigColor, v * uVigAmount);
  // paper texture (static fibers, scaled to the frame) + fine grain (per frame)
  if (uGrain > 0.0) {
    vec2 px = vUv * vec2(1080.0, 1080.0 * uRes.y / uRes.x);
    float paper = fbm(px / 7.0) - 0.5 + 0.6 * (fbm(px / 38.0 + 3.7) - 0.5);
    float g = hash12(floor(vUv * uRes) + fract(uFrame * 0.6180339) * 913.0) - 0.5;
    float mid = 1.0 - abs(luma(c) - 0.5) * 1.3;
    c += (paper * 0.07 + g * 0.03) * uGrain * mid;
  }
  // dither against banding
  c += (hash12(gl_FragCoord.xy + uFrame * 7.0) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// ---------------------------------------------------------------------------
// Normal-pass replacement for custom ShaderMaterials: keeps their vertex shader (so vertex
// displacement such as sea waves stays in place) and writes a camera-facing normal, so only
// depth silhouettes are drawn on them.
export const FLAT_NORMAL_FRAG = /* glsl */ `
void main() { gl_FragColor = vec4(0.5, 0.5, 1.0, 1.0); }`;
