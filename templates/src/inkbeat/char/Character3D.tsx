// Character3D: a 3D cartoon person built from the family in family.ts. Real lit meshes: an egg head with a drawn
// face decal and ears, a skin neck, a shaped torso with a painted outfit, thick two-tone limbs (sleeves, pants)
// with skin hands and small shoes, hair and hat meshes that cast shadows, inverted-hull ink on every part, a soft
// contact shadow. Acting: expressions, auto blinks and breathing from `t`, head tilt / nod / turn, lean, stoop, walk,
// props held in the hand (the arm chain is shared with core/ik.ts).
//   <Character3D {...CAST.adult} position={[0, 0, 0]} yaw={0.4} faceCamera={cam.pos} t={t} face={{ mouth: "smile" }} />
import { useThree } from "@react-three/fiber";
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Eyes, Hat, Mouth, V3 } from "../types";
import { clothTexture, hairTexture, hatTexture, legKind, limbTexture, outfitColors, shade, sleeveKind } from "./clothes";
import type { Outfit, OutfitColors } from "./clothes";
import { faceTexture } from "./face";
import type { Brows } from "./face";
import {
  ANKLE_Y,
  ARM_R,
  buildOf,
  CLOTH,
  CONTACT,
  DEFAULT_FACE_STYLE,
  EYE_X,
  EYE_Y,
  FACE_SPAN,
  HAIR,
  HAND_R,
  HAT_COLORS,
  HEAD_BOT,
  HEAD_HW,
  HEAD_ROLL,
  INK_K,
  INK_PARTS,
  LEG_R,
  LIGHT,
  NECK_R,
  SKIN,
  TORSO_R,
} from "./family";
import type { Build, FaceStyle } from "./family";
import {
  bunGeo,
  cuffGeo,
  earGeo,
  glassesGeo,
  hairGeo,
  hairHemGeo,
  hatParts,
  hattedHairGeo,
  disposeInked,
  headGeo,
  shoeGeo,
  torsoGeo,
} from "./geometry";
import type { HairKind } from "./geometry";
import { HandProp } from "./handProps";
import { fitHold } from "./hold";
import type { Held } from "./hold";
import type { HandPropKind } from "./handProps";
import { Inked } from "./Inked";
import { charMat, faceMat, hullUniforms, inkMat, skinMat } from "./material";
import type { FaceUniforms } from "./material";
import { layoutOf, toCharacter } from "./skeleton";
import type { ArmPose } from "./skeleton";
import { headCenter, leaned, skeletonOf } from "./body";
import type { HandShape, Limb, Rig, RigBlend, Skeleton } from "./body";
import { bentTorso, fingerHand, laceGeo, limbGeo, spineIsRigid, sweep } from "./bodyGeo";
import { probeCharacter, probeOn } from "../core/probe";

export type { V3 };

export type Look = {
  skin?: string;
  outfit?: Outfit;
  /** outfit colors (top, inner shirt, bottom, shoes, accent / buttons) */
  colors?: Partial<OutfitColors>;
  hair?: HairKind;
  hairColor?: string;
  hat?: Hat;
  hatColor?: string;
  /** the hat band / pom-pom color */
  hatBand?: string;
  /** round glasses; a string sets the frame color */
  glasses?: boolean | string;
  /** facial hair drawn in the face decal; a string sets its color (default: the hair color) */
  mustache?: boolean | string;
  /** a cartoon robber's domino mask across the eyes: its color */
  mask?: string;
  beard?: boolean | string;
  /** mittens / gloves: their color (default: bare hands) */
  gloves?: string;
  /** a ring of fur round the neck: its color (a parka) */
  furCollar?: string;
  /** laces and a light sole, or a plain dark-soled shoe (default by outfit) */
  shoe?: "sneaker" | "dress";
  ears?: boolean;
  /** face style overrides (eye color, brows, nose, blush, lash, lines) */
  face?: Partial<FaceStyle>;
  /** head shape variant (any integer); default derived from the look */
  seed?: number;
};

export type FaceState = {
  eyes?: Eyes;
  mouth?: Mouth;
  brows?: Brows;
  /** -1..1: the eyes look sideways */
  look?: number;
  /** -1 down .. 1 up, lids 0..1, pupil 0.4..1.4, browUp -1..1, mouthS [w, h], mouthX, tears, vein, bags, gloom, splat:
   *  see FaceSpec in face.ts; EMOTIONS, faceAt and talkMouth in emotions.ts combine and animate them */
  lookY?: number;
  lids?: number;
  pupil?: number;
  browUp?: number;
  mouthS?: [number, number];
  mouthX?: number;
  /** mouth "talk": open 0..1.35, round -1..wide 1, teeth 0..1, corners down -1..up 1 (char/speak.ts) */
  talk?: [number, number, number, number];
  tears?: number;
  vein?: boolean;
  bags?: number;
  gloom?: number;
  splat?: number;
  splatColor?: string;
  /** force a blink (otherwise blinks come from `t`) */
  blink?: boolean;
  /** true: the eyes hold exactly where look / lookY put them (a stare, a staring contest) */
  still?: boolean;
  /** 0..1 red face, cheeks first */
  flush?: number;
  /** a sweat drop on the temple */
  sweat?: boolean;
};

export type Pose = ArmPose & {
  /** walk phase in radians (advance ~2π per stride) */
  walk?: number;
  /** head roll (degrees, + = toward the character's right), nod (+ = down), extra turn (+ = toward its left) */
  headTilt?: number;
  headNod?: number;
  headYaw?: number;
  /** seated: thighs forward, shins down (place with seatedY so the hips rest on the seat). Default standing. */
  sit?: boolean;
  /** degrees the upper body leans BACK about the hips (a reclining seat). Default 0. */
  recline?: number;
  /** seated only: each shin's swing forward from hanging, degrees [left, right] (90 = kicked straight out) */
  shin?: [number, number];
  /** a full-body pose or gait from moves.ts (pelvis, spine, planted feet, hands that touch things). Wins over sit / walk;
   *  armL / armR angles still work on top of a rig that leaves that arm out */
  rig?: Rig | RigBlend;
  /** hand shapes [L, R]: open, fist, point, flat, grip, thumb, pinch, relaxed (null = the pose's own) */
  hands?: [HandShape | null, HandShape | null];
};

/** the soles' y that seats a `sit` character with its hips on a seat top at seatTop */
export const seatedY = (seatTop: number, height = 1.7, build?: Partial<Build>) => seatTop - (layoutOf(buildOf(build)).hipY - 0.035) * height;

/** a reusable character definition (see cast.ts) */
export type CharacterSpec = { height: number; build?: Partial<Build>; look: Look; face?: FaceState };

export type CharacterProps = {
  /** the soles, world units */
  position: V3;
  /** radians, 0 = facing +z */
  yaw?: number;
  /** soles to the top of the skull (no hat), world units */
  height?: number;
  /** turn toward this point (usually the camera): the body by faceCameraAmount, the head the rest, stopping
   *  threeQuarter degrees short so the face reads 3/4 (0 = allow a frontal face) */
  faceCamera?: V3;
  faceCameraAmount?: number;
  threeQuarter?: number;
  build?: Partial<Build>;
  look?: Look;
  face?: FaceState;
  pose?: Pose;
  /** seconds: drives the automatic blinks and breathing (omit for a still pose) */
  t?: number;
  /** a prop in the hand */
  hold?: HandPropKind | null;
  holdSide?: "L" | "R";
  /** ANY object in a hand: the fingers find their own hold and the object hangs on the hand (char/hold.ts) */
  holds?: { L?: Held; R?: Held };
  castShadow?: boolean;
  /** a label for the probe report (core/probe.ts) */
  name?: string;
};

const D2R = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const strHash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};
/** bright hats are capped to this sRGB luminance so they never bloom into a halo next to the face */
const HAT_MAX_L = 0.82;
const capLum = (c: string, maxL: number) => {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return c;
  const v = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  if (l <= maxL) return c;
  return "#" + v.map((x) => Math.round(Math.min(1, (x * maxL) / l) * 255).toString(16).padStart(2, "0")).join("");
};

/** deterministic blinks: one every ~3.9 s, 0.1 s long, about 18% doubles, none in the first 0.6 s */
export const blinkAt = (t: number, seed: number) => {
  if (t < 0.6) return false;
  const P = 3.9;
  const x = t + seed * 1.37;
  const k = Math.floor(x / P);
  const ph = x - k * P;
  const dbl = (k * 7919 + seed * 31) % 100 < 18;
  const on = (u: number) => u >= 0 && u < 0.1;
  return on(ph - 1.2) || (dbl && on(ph - 1.42));
};

/** the same blinks as a moving lid, 0 open .. 1 shut: down in 0.05 s, up in 0.1 s */
export const lidAt = (t: number, seed: number) => {
  if (t < 0.6) return 0;
  const P = 3.9;
  const x = t + seed * 1.37;
  const k = Math.floor(x / P);
  const ph = x - k * P;
  const dbl = (k * 7919 + seed * 31) % 100 < 18;
  const on = (u: number) => (u <= -0.04 || u >= 0.17 ? 0 : u < 0.01 ? (u + 0.04) / 0.05 : u < 0.06 ? 1 : 1 - (u - 0.06) / 0.11);
  return Math.max(on(ph - 1.2), dbl ? on(ph - 1.45) : 0);
};

const EYES_FIXED = new Set<Eyes>(["closed", "squint", "dizzy", "dead", "star", "heart"]);
/** living eyes: they rest 0.5-2 s, then jump to a new spot within one frame, and mostly come back. [sideways, up] to add to look / lookY.
 *  Small when the scene points the eyes somewhere, quick and wide when nervous, slow when sleepy; `still: true` in the face switches it off */
export const eyeDartAt = (t: number, seed: number, face: FaceState = {}): [number, number] => {
  const eyes = face.eyes ?? "open";
  if (t < 0.4 || face.still || EYES_FIXED.has(eyes) || (face.lids ?? 0) > 0.6) return [0, 0];
  const nervous = face.sweat || eyes === "suspicious" || eyes === "wide";
  const pace = eyes === "half" || eyes === "tired" ? 1.5 : nervous ? 0.7 : 1;
  const P = 2.6 * pace;
  // the same value for every exposure of an output frame: a jump, never two half-seen pupils
  const x = Math.floor(t * 30 + 1e-4) / 30 + seed * 0.83;
  const k = Math.floor(x / P);
  const ph = x / P - k;
  const h = (n: number) => { const s = Math.sin(k * 127.1 + seed * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };
  // in each stretch: rest, one glance, home again; every third time a second, smaller one on the way
  const a = 0.18 + 0.3 * h(1);
  const b = a + 0.2 + 0.2 * h(2);
  if (ph < a || ph >= b) return [0, 0];
  const aimed = Math.max(Math.abs(face.look ?? 0), Math.abs(face.lookY ?? 0));
  const size = (nervous ? 0.62 : 0.5) * (eyes === "shock" ? 0.5 : 1) * Math.max(0.3, 1 - 1.4 * aimed);
  const second = h(3) < 0.35 && ph > (a + b) / 2;
  const dir = h(4) < 0.5 ? -1 : 1;
  const w = second ? 0.45 : 1;
  const nx = dir * size * (0.7 + 0.5 * h(5)) * w;
  const ny = size * (h(6) - 0.6) * 0.8 * w;
  const keep = (v: number, base: number) => Math.max(-1, Math.min(1, base + v)) - base;
  return [keep(nx, face.look ?? 0), keep(ny, face.lookY ?? 0)];
};

/** the body yaw a character ends up with (pass it to core/ik.ts when the character uses faceCamera) */
export const bodyYawOf = (position: V3, yaw: number, faceCamera?: V3, amount = 0.5) => {
  if (!faceCamera) return yaw;
  const target = Math.atan2(faceCamera[0] - position[0], faceCamera[2] - position[2]);
  return yaw + wrap(target - yaw) * amount;
};

/** the head center in world space (for CastLight, focus and framing) */
export const headOf = (position: V3, height = 1.7, build?: Partial<Build>, pose: Pose = {}, yaw = 0): V3 => {
  const l = layoutOf(build);
  const p = pose.rig || pose.lean || pose.recline ? leaned(headCenter(skeletonOf(pose, l), l), pose) : toCharacter(new THREE.Vector3(0, l.headY, 0), l, pose);
  p.applyAxisAngle(UP, yaw);
  return [position[0] + p.x * height, position[1] + p.y * height, position[2] + p.z * height];
};

export const Character3D: React.FC<CharacterProps> = (props) => {
  const { position } = props;
  const height = props.height ?? 1.7;
  const look = props.look ?? {};
  const face = props.face ?? {};
  const pose = props.pose ?? {};
  const b = buildOf(props.build);
  const l = layoutOf(b);
  const size = useThree((s) => s.size);
  hullUniforms.uViewH.value = size.height || 1920;

  const hat: Hat = look.hat ?? "none";
  const hair: HairKind = look.hair ?? "crop";
  const skin = look.skin ?? SKIN.light;
  const hairColor = look.hairColor ?? HAIR.espresso;
  const colors: OutfitColors = { top: CLOTH.teal, inner: CLOTH.cream, bottom: CLOTH.denim, shoes: CLOTH.chestnut, accent: CLOTH.horn, ...(look.colors ?? {}) };
  const outfit: Outfit = look.outfit ?? "shirt";
  const oc = outfitColors(outfit, colors);
  const seed = look.seed ?? Math.floor(strHash(colors.top + hat + hairColor + skin + height.toFixed(2)) * 16);
  const style: FaceStyle = { ...DEFAULT_FACE_STYLE, ...(look.face ?? {}) };
  const cast = props.castShadow ?? true;
  const hs = b.headScale;
  const W = INK_K * HEAD_HW * 2; // ink hull base width
  const ink = (part: keyof typeof INK_PARTS, k = 1) => INK_PARTS[part][0] * W * k;
  const under = (part: keyof typeof INK_PARTS) => INK_PARTS[part][1];

  // ---------------------------------------------------------------- orientation: body, then a 3/4 head
  const yaw0 = props.yaw ?? 0;
  const yaw = bodyYawOf(position, yaw0, props.faceCamera, props.faceCameraAmount);
  let camYaw = 0;
  if (props.faceCamera) {
    const target = Math.atan2(props.faceCamera[0] - position[0], props.faceCamera[2] - position[2]);
    const rest = wrap(target - yaw);
    const tq = (props.threeQuarter ?? 22) * D2R;
    const sgn = rest >= 0 ? 1 : -1;
    camYaw = Math.max(-50 * D2R, Math.min(50 * D2R, rest - sgn * tq));
  }
  const t = props.t;
  const breath = t === undefined ? 0 : Math.sin(t * 1.7 + seed);
  const lid = t !== undefined ? lidAt(t, seed) : 0;
  const dart = t !== undefined ? eyeDartAt(t, seed + (strHash(props.name ?? "") * 7), face) : [0, 0];
  const rollSeed = strHash(String(seed) + "roll") * 2 - 1;
  const seedRoll = Math.sign(rollSeed || 1) * (HEAD_ROLL[0] + (HEAD_ROLL[1] - HEAD_ROLL[0]) * Math.abs(rollSeed));

  // ---------------------------------------------------------------- materials
  const headMat = useMemo(() => faceMat(skin, 1 / (2 * FACE_SPAN * HEAD_HW), FACE_SPAN), [skin]);
  useEffect(() => () => headMat.dispose(), [headMat]);
  const facial = (v: boolean | string | undefined) => (v ? (typeof v === "string" ? v : hairColor) : false);
  const ftex = faceTexture({
    ...face,
    look: (face.look ?? 0) + dart[0],
    lookY: (face.lookY ?? 0) + dart[1],
    blink: face.blink === true,
    lids: face.blink === false ? face.lids : Math.max(face.lids ?? 0, lid),
    style,
    skin,
    browColor: style.browColor ?? (hair === "none" ? shade(skin, 0.45) : shade(hairColor, 0.72)),
    mustache: facial(look.mustache),
    beard: facial(look.beard),
    mask: look.mask ?? false,
  });
  {
    const u = headMat.userData.u as FaceUniforms;
    u.uFaceMap.value = ftex;
    u.uFlush.value = face.flush ?? 0;
  }
  const skinM = skinMat(skin);
  const torsoMat = charMat("#ffffff", { spec: LIGHT.clothSpec, map: clothTexture(outfit, colors, seed + 1) });
  const cuffMat = charMat(oc.cuff, { spec: LIGHT.clothSpec * 0.6 });
  const hemMat = charMat(oc.hem, { spec: LIGHT.clothSpec * 0.5 });
  const shoeMat = charMat(colors.shoes, { spec: 0.55, gloss: 0.3 });
  const hairMat = charMat(hairColor, { spec: 0.12, rim: 0.4, map: hairTexture() });

  // ---------------------------------------------------------------- the skeleton and the parts it bends (rebuilt with the pose)
  const sk = skeletonOf(pose, l);
  const torsoBase = torsoGeo(b.torso, b.torsoWidth, b.torsoDepth, b.torsoHeight);
  const neckR = NECK_R * Math.sqrt(b.headScale) * (0.85 + 0.15 * b.torsoWidth);
  const parts3 = useMemo(() => {
    const rigid = spineIsRigid(sk);
    return {
      rigid,
      torso: rigid ? null : bentTorso(torsoBase, sk, b.torsoHeight),
      arms: sk.arms.map((m) => limbGeo(m, "arm", b.limb)),
      legs: sk.legs.map((m) => limbGeo(m, "leg", b.limb)),
      neck: neckGeo(sk.neck, neckR),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sk]);
  useEffect(
    () => () => {
      for (const g of [parts3.torso, ...parts3.arms, ...parts3.legs, parts3.neck]) if (g) disposeInked(g);
    },
    [parts3],
  );
  const holdI = (props.holdSide ?? "R") === "L" ? 0 : 1;
  const quatAlong = (d: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const endDir = (m: Limb) => m.c.clone().sub(m.b).normalize();
  const handShape = (i: number): HandShape => pose.hands?.[i] ?? (props.hold && i === holdI && sk.hands[i].shape === "relaxed" ? "grip" : sk.hands[i].shape);
  const sneaker = (look.shoe ?? (outfit === "jacket" || outfit === "vest" ? "dress" : "sneaker")) === "sneaker";
  const soleMat = charMat(sneaker ? "#ece6d8" : shade(colors.shoes, 0.5), { spec: 0.1 });
  const laceMat = charMat("#f2ede2", { spec: 0.1 });
  if (probeOn()) probeCharacter({ sk, l, position, yaw, height, lean: (pose.lean ?? 0) * D2R, name: props.name });

  // ---------------------------------------------------------------- head parts
  const head = headGeo(seed);
  const parts = hatParts(hat, seed);
  const hatColor = capLum(look.hatColor ?? HAT_COLORS[hat] ?? CLOTH.charcoal, HAT_MAX_L);
  const hatBand = look.hatBand ?? (hat === "beanie" ? CLOTH.cream : hat === "sunhat" ? CLOTH.rose : shade(hatColor, 0.6));
  const hairG = hair === "none" ? null : hat !== "none" ? hattedHairGeo(hat, hair, seed) : hairGeo(hair, seed);
  const hairHem = hairG && hat !== "none" ? hairHemGeo(hairG) : null;
  const bun = hair === "bun" && hat === "none" ? bunGeo(seed) : null;
  const ears = (look.ears ?? true) && !(hair === "bob" && hat === "none");
  const glasses = look.glasses ? glassesGeo(seed, EYE_X, EYE_Y) : null;
  const glassesMat = charMat(typeof look.glasses === "string" ? look.glasses : "#4a3426", { spec: 0.8, gloss: 0.5 });

  const lean = (pose.lean ?? 0) * D2R;
  const headTilt = sk.head.tilt + seedRoll;
  const headNod = sk.head.nod;
  const headYaw = sk.head.yaw * D2R + camYaw;
  const sq = sk.squash;
  const fat = 1 / Math.sqrt(sq);
  const legTex = limbTexture(legKind(outfit));
  const legM = charMat(oc.leg, { spec: LIGHT.clothSpec * 0.7, map: legTex });
  const armM = charMat(oc.sleeve, { spec: LIGHT.clothSpec * 0.8, map: limbTexture(sleeveKind(outfit)) });
  const shoes = shoeGeo();
  const handScale = HAND_R * b.hand;

  return (
    <group position={position} rotation={[0, yaw, 0]} scale={[height * fat, height * sq, height * fat]} userData={{ person: { name: props.name, sk, l, lean } }}>
      <ContactShadows sk={sk} w={TORSO_R * 2 * b.torsoWidth * CONTACT.size} />
      <group rotation={[lean, 0, 0]}>
        {/* legs, pant hems and shoes */}
        {parts3.legs.map((g, i) => {
          const m = sk.legs[i];
          const d = endDir(m);
          const r1 = LEG_R[1] * b.limb;
          return (
            <group key={i}>
              <Inked part={`leg ${i ? "R" : "L"}`} geo={g} mat={legM} ink={ink("limb")} under={under("limb")} cast={cast} />
              <Inked geo={cuffGeo()} mat={hemMat} ink={ink("limb", 0.6)} under={0.2} cast={cast} position={m.c.clone().addScaledVector(d, -r1 * 0.55)} quaternion={quatAlong(d)} scale={[r1 * 1.13, r1 * 0.9, r1 * 1.13]} />
              <group position={sk.feet[i].ankle} quaternion={sk.feet[i].q}>
                <group position={[0, -ANKLE_Y, 0]}>
                  <Inked part={`shoe ${i ? "R" : "L"}`} geo={shoes.upper} mat={shoeMat} ink={ink("shoe")} under={under("shoe")} cast={cast} />
                  <Inked part={`shoe ${i ? "R" : "L"}`} geo={shoes.sole} mat={soleMat} ink={ink("shoe", 0.7)} under={0.1} cast={cast} />
                  {sneaker ? <Inked geo={laceGeo()} mat={laceMat} ink={0} cast={false} /> : null}
                </group>
              </group>
            </group>
          );
        })}
        {parts3.torso ? (
          <Inked part="torso" geo={parts3.torso} mat={torsoMat} ink={ink("torso")} under={under("torso")} cast={cast} />
        ) : (
          <group position={sk.spine[0].p} quaternion={sk.spine[0].q} scale={[1 + breath * 0.004, 1 + breath * 0.007, 1 + breath * 0.006]}>
            <Inked part="torso" geo={torsoBase} mat={torsoMat} ink={ink("torso")} under={under("torso")} cast={cast} />
          </group>
        )}
        <Inked geo={parts3.neck} mat={skinM} ink={ink("ear")} under={0.2} cast={cast} />
        {look.furCollar ? (
          <group position={sk.neck[1]} quaternion={sk.qChest} scale={[b.torsoWidth, 1, b.torsoWidth]}>
            <Inked geo={furCollarGeo()} mat={charMat(look.furCollar, { spec: 0.05, rim: 0.5 })} ink={ink("hat")} under={under("hat")} cast={cast} />
          </group>
        ) : null}
        {/* arms: one shell from the round shoulder to the wrist, the cuff, the hand */}
        {parts3.arms.map((g, i) => {
          const m = sk.arms[i];
          const d = endDir(m);
          const h = sk.hands[i];
          const held = i === 0 ? props.holds?.L : props.holds?.R;
          const fit = held ? fitHold(held, i === 0 ? "L" : "R", handScale * height) : null;
          const r1 = ARM_R[1] * b.limb;
          return (
            <group key={i}>
              <Inked part={`arm ${i ? "R" : "L"}`} geo={g} mat={armM} ink={ink("limb")} under={under("limb")} cast={cast} />
              <Inked part={`arm ${i ? "R" : "L"}`} geo={cuffGeo()} mat={cuffMat} ink={ink("limb", 0.6)} under={0.2} cast={cast} position={m.c.clone().addScaledVector(d, -r1 * 0.2)} quaternion={quatAlong(d)} scale={[r1 * 1.2, r1 * 0.8, r1 * 1.2]} />
              <group position={h.p} quaternion={h.q} scale={handScale}>
                {/* the thumb side is anatomy, never the pose; hand ink is light (a hand is small on screen) */}
                <Inked part={`hand ${i ? "R" : "L"}`} geo={fingerHand(fit ?? handShape(i), i === 0 ? 1 : -1)} mat={look.gloves ? charMat(look.gloves, { spec: LIGHT.clothSpec * 0.6 }) : skinM} ink={ink("hand", 0.42) / handScale} under={0.15} back={0.035} cast={cast} />
                {fit && held?.node ? <group matrixAutoUpdate={false} matrix={fit.m} userData={{ part: i ? "held R" : "held L" }}>{held.node}</group> : null}
              </group>
            </group>
          );
        })}
        {props.hold ? (
          // props stay upright in the world (a mug never tips with the forearm; a book shows its cover, not its edge)
          <group position={sk.hands[holdI].p}>
            <HandProp kind={props.hold} side={holdI ? 1 : -1} />
          </group>
        ) : null}
        {/* head: pivots at the chin */}
        <group position={sk.headP} quaternion={sk.headQ}>
          <group position={[0, breath * 0.0012, 0]} rotation={[0, headYaw, 0]}>
            <group rotation={[headNod * D2R, 0, -headTilt * D2R]}>
              <group position={[0, HEAD_BOT * HEAD_HW * hs, 0]} scale={hs}>
                    <Inked part="head" geo={head} mat={headMat} ink={ink("head") / hs} under={under("head")} cast={cast} />
                    {ears
                      ? ([1, -1] as const).map((s) => <Inked key={s} geo={earGeo(s, seed)} mat={skinM} ink={ink("ear") / hs} under={under("ear")} cast={cast} />)
                      : null}
                    {hairG ? <Inked part="hair" geo={hairG} mat={hairMat} ink={ink("hair") / hs} under={under("hair")} cast={cast} /> : null}
                    {hairHem ? <mesh geometry={hairHem} material={inkMat()} /> : null}
                    {bun ? <Inked part="hair" geo={bun} mat={hairMat} ink={ink("hair") / hs} under={under("hair")} cast={cast} /> : null}
                    {/* thin wire: no post ink on the glasses (it would fill the rims) */}
                    {glasses ? <mesh geometry={glasses} material={glassesMat} castShadow={cast} userData={{ outline: false }} /> : null}
                    {parts.map((p, i) => (
                      <Inked
                        key={i}
                        part="hat"
                        geo={p.geo}
                        mat={charMat(p.color === "hat" ? hatColor : p.color === "band" ? hatBand : p.color, { spec: p.spec ?? 0, gloss: (p.spec ?? 0) * 0.2, rim: p.rim, map: p.tex ? hatTexture(p.tex) : null })}
                        ink={p.hull ? (ink("hat") * (p.inkK ?? 1)) / hs : 0}
                        under={under("hat")}
                        cast={cast && (p.cast ?? false)}
                      />
                    ))}
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ a fur collar: a fat ring of overlapping tufts, dipping at the front
let collarG: THREE.BufferGeometry | null = null;
const furCollarGeo = () => {
  if (collarG) return collarG;
  const g = new THREE.TorusGeometry(0.074, 0.036, 14, 84).rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), r = Math.hypot(x, z);
    const c = Math.atan2(y, r - 0.074);
    const k = 1 + 0.2 * Math.sin(a * 21 + c * 2.2) * (0.5 + 0.5 * Math.sin(c * 3 + a * 6)) + 0.07 * Math.sin(a * 9);
    const R = 0.074 + (r - 0.074) * k;
    p.setXYZ(i, (x / r) * R, y * k - 0.016 * Math.max(0, Math.cos(a)) + 0.004, (z / r) * R * 0.95 + 0.004);
  }
  g.computeVertexNormals();
  return (collarG = g);
};

// ------------------------------------------------------------------ neck
/** a tube from inside the collar to inside the skull, bent with the head: never an open stump */
const neckGeo = (p: THREE.Vector3[], r: number) => {
  const c = new THREE.CatmullRomCurve3(p, false, "centripetal").getPoints(16);
  const axis = new THREE.Vector3().crossVectors(p[1].clone().sub(p[0]), p[3].clone().sub(p[2]));
  if (axis.lengthSq() < 1e-7) axis.set(1, 0, 0);
  return sweep(c, c.map((_, i) => r * (1.04 - 0.1 * (i / 16))), axis.normalize(), 20, 3, 3);
};

// ------------------------------------------------------------------ soft contact shadow
let shadowTex: THREE.CanvasTexture | null = null;
const contactTex = () => {
  if (shadowTex) return shadowTex;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const ctx = cv.getContext("2d")!;
  const [r, g0, b] = CONTACT.rgb;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${r},${g0},${b},1)`);
  g.addColorStop(0.5, `rgba(${r},${g0},${b},0.7)`);
  g.addColorStop(1, `rgba(${r},${g0},${b},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  shadowTex = new THREE.CanvasTexture(cv);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  return shadowTex;
};
const shadowMats = new Map<number, THREE.MeshBasicMaterial>();
const blobMat = (op: number) => {
  const k = Math.max(1, Math.round(op * 20));
  let m = shadowMats.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map: contactTex(), transparent: true, opacity: k / 20, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
    shadowMats.set(k, m);
  }
  return m;
};
let shadowGeo: THREE.PlaneGeometry | null = null;
/** soft darkening on the ground under whatever is near it: each foot, planted hands, knees, and the body, fading with
 *  height (a jump leaves the ground, a crawl is grounded at the hands and knees) */
const ContactShadows: React.FC<{ sk: Skeleton; w: number }> = ({ sk, w }) => {
  shadowGeo ??= new THREE.PlaneGeometry(1, 1);
  const near = (y: number, h: number) => Math.max(0, 1 - Math.max(0, y) / h);
  const blobs: [number, number, number, number, number][] = [];
  const low = Math.max(near(sk.feet[0].ankle.y - ANKLE_Y, 0.16), near(sk.feet[1].ankle.y - ANKLE_Y, 0.16));
  const hipK = near(sk.hips.y - 0.1, 0.62);
  blobs.push([sk.hips.x, sk.hips.z + 0.012, w, w * 0.72, CONTACT.opacity * (0.45 + 0.55 * hipK) * Math.max(0.25, low)]);
  for (const f of sk.feet) blobs.push([f.ankle.x, f.ankle.z + 0.02, 0.12, 0.2, 0.55 * near(f.ankle.y - ANKLE_Y, 0.1)]);
  for (const h of sk.hands) blobs.push([h.p.x, h.p.z, 0.13, 0.15, 0.55 * near(h.p.y - 0.03, 0.09)]);
  for (const m of sk.legs) blobs.push([m.b.x, m.b.z, 0.14, 0.15, 0.5 * near(m.b.y - 0.045, 0.1)]);
  const top = sk.spine[sk.spine.length - 1].p;
  blobs.push([(top.x + sk.hips.x) / 2, (top.z + sk.hips.z) / 2, 0.3, 0.3, 0.45 * near(Math.min(top.y, sk.hips.y) - 0.08, 0.2)]);
  return (
    <>
      {blobs.map(([x, z, sx, sz, op], i) => (op > 0.03 ? <mesh key={i} geometry={shadowGeo!} material={blobMat(op)} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.004 + i * 0.0002, z]} scale={[sx, sz, 1]} renderOrder={1} /> : null))}
    </>
  );
};

export { charLook, setCharInk } from "./material";
export type { Outfit, OutfitColors } from "./clothes";
export type { HairKind } from "./geometry";
export type { HandPropKind } from "./handProps";
export type { Build, FaceStyle } from "./family";
