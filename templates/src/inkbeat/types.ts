// Shared types.
export type V3 = [number, number, number];
export type Eyes =
  | "open" | "wide" | "half" | "closed" | "squint" | "angry"
  // sad: inner corners up, wet; tired: heavy lids + bags; shock: tiny pupils in huge whites; dizzy: spirals; dead: x x
  | "sad" | "tired" | "shock" | "dizzy" | "dead" | "star" | "heart" | "suspicious" | "wink" | "pleading" | "glare";
export type Mouth =
  | "smile" | "grin" | "open" | "yell" | "flat" | "frown" | "o" | "smirk"
  // teeth: clenched; wobble: about to cry; scream: huge; cry: a wailing square; gasp: small open; laugh: a big D
  | "teeth" | "wobble" | "scream" | "cry" | "gasp" | "laugh" | "pout" | "tongue" | "sneer" | "kiss" | "small" | "ee" | "bite" | "puff"
  // talk: a spoken shape, drawn from FaceState.talk (char/speak.ts)
  | "talk";
export type Hat = "none" | "cap" | "flat" | "beanie" | "sunhat" | "helmet" | "captain" | "tophat";
