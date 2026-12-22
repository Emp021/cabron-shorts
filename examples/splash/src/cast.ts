// The cast of the "splash revenge" Short: one family; 'you' is the hero of the series (mustard
// sweater, auburn curls), soaked mud-brown after the splash. New: the driver (slicked black hair, a loud red jacket
// over a black tee; later a brand-new white suit, then mud-brown). Generic characters only: no likeness, no brands.
import type { CharacterSpec } from "../inkbeat/char/Character3D";
import { CLOTH, HAIR, SKIN } from "../inkbeat/char/family";

const you: CharacterSpec = {
  height: 1.72,
  build: { torso: "pear", torsoWidth: 0.98 },
  look: {
    skin: SKIN.light,
    outfit: "sweater",
    colors: { top: CLOTH.mustard, inner: CLOTH.cream, bottom: CLOTH.denim, shoes: CLOTH.brick, accent: CLOTH.cream },
    hair: "curly",
    hairColor: HAIR.auburn,
    face: { nose: "button", blush: 0.35, brow: 1.1 },
    seed: 71,
  },
};
const driver: CharacterSpec = {
  height: 1.8,
  build: { torso: "block", torsoWidth: 1.0 },
  look: {
    skin: SKIN.tan,
    outfit: "jacket",
    colors: { top: "#d8342a", inner: "#1e1e26", bottom: CLOTH.charcoal, shoes: "#1e1a1c", accent: "#f0c040" },
    hair: "swoop",
    hairColor: HAIR.black,
    face: { nose: "hook", blush: 0.25, brow: 1.2 },
    seed: 91,
  },
};
const MUD = { top: "#7a5634", inner: "#8a6a48", bottom: "#5a4430", shoes: "#4a3424", accent: "#8a6a48" };

export const SPLASH_CAST = {
  you,
  /** you after the splash: every garment mud-brown, the curls darker */
  youWet: { ...you, look: { ...you.look, colors: { ...you.look.colors, ...MUD }, hairColor: "#5a3424" } } as CharacterSpec,
  driver,
  /** the driver in his brand-new white suit */
  suit: { ...driver, look: { ...driver.look, colors: { top: "#f8f6f0", inner: "#1e1e26", bottom: "#f4f2ec", shoes: "#f0ece4", accent: "#d8b040" } } } as CharacterSpec,
  /** the white suit after the splash */
  suitWet: { ...driver, look: { ...driver.look, colors: { ...MUD, inner: "#3a2a20" }, hairColor: "#3a2618" } } as CharacterSpec,
};
