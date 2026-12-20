// The cast of "How Outlets Really Work", one family (char/family.ts). Generic: no real person's likeness, no brands,
// not the reference's characters (ours: a hard-hatted night-shift worker with a mustache in an orange vest; a kid in
// striped-blue pajamas; Peanut the hamster lives in Hamster.tsx).
import type { CharacterSpec } from "../inkbeat/char/Character3D";
import { CLOTH, HAIR, KID_BUILD, SKIN } from "../inkbeat/char/family";

export const OUTLET_CAST = {
  /** the worker: a stocky little man, yellow hard hat, orange safety vest over a cream shirt, navy work trousers */
  worker: {
    height: 1.6,
    build: { torso: "barrel", torsoWidth: 1.1 },
    look: {
      skin: SKIN.medium,
      outfit: "vest",
      colors: { top: "#f2701c", inner: CLOTH.cream, bottom: "#2c3a62", shoes: CLOTH.chestnut, accent: "#e8f0ff" },
      hair: "swoop",
      hairColor: HAIR.espresso,
      hat: "helmet",
      hatColor: "#f6c21a",
      mustache: true,
      face: { nose: "hook", blush: 0.3, brow: 1.25 },
      seed: 41,
    },
  },
  /** the kid: blue pajamas, dark curls */
  kid: {
    height: 1.16,
    build: KID_BUILD,
    look: {
      skin: SKIN.brown,
      outfit: "shirt",
      colors: { top: "#4a78d8", inner: CLOTH.cream, bottom: "#3a5ab8", shoes: CLOTH.cream, accent: CLOTH.cream },
      hair: "curly",
      hairColor: HAIR.black,
      face: { nose: "button", blush: 0.45, lash: true, eyeColor: "#2a1d1a" },
      seed: 7,
    },
  },
} satisfies Record<string, CharacterSpec>;
