// Act moods for the "splash revenge" Short (crisp + premium pass, glow grade + shadow floor on).
// day: a sunny street (bright suburban day); dusk: orange sky, warm window glow against blue shade;
// rain: a cold grey rainy morning (soft cool key, wet blue-grey, still clean and readable, never murky).
import { mk, MOODS } from "../inkbeat/core/moods";
import type { MoodPreset } from "../inkbeat/core/moods";

const sky = (top: string, mid: string, bottom: string, o: Partial<MoodPreset["sky"]> = {}): MoodPreset["sky"] => ({
  ...MOODS.day.sky, top, mid, bottom, sunOn: 0, moonOn: 0, clouds: 0, stars: 0, rays: 0, ...o,
});
const GLOW = { lift: "#0c0814", glowKeep: 1, violet: 1.1 };

export const SPLASH_MOODS: Record<string, MoodPreset> = {
  day: mk({
    note: "bright sunny street: warm sun key, cool sky fill", hemi: ["#e8f4ff", "#7a6a70", 0.95], key: ["#fff2d8", 4.6, [0.55, 0.7, 0.45]], rim: ["#fff4e0", 2.0, [-0.6, 0.45, -0.7]],
    fill: ["#a8c0ff", 0.5, [-0.7, 0.3, 0.5]], prac: ["#ffd8a0", 3, "#fff0d0"], fog: ["#cfe4f6", 0.004],
    sky: sky("#3a8ae8", "#8ac4f4", "#e8f4ff", { clouds: 0.45, cloudColor: "#f4f8ff", cloudLit: "#ffffff" }),
    toon: { shadowTint: [0.86, 0.88, 1.16], hiTint: [1.05, 1.02, 0.94], rimColor: "#fff0d8", bump: 1 },
    grade: { exposure: 0.88, contrast: 1.13, saturation: 1.16, shadowTint: "#3a4aa0", highlightTint: "#fff2d8", gain: "#fffcf6", ...GLOW }, bloomTint: "#fff0d8", ink: "#161626",
    camFill: ["#f4f6ff", 0.28], cast: { rim: ["#fff0d0", 1.8], fill: ["#dce6ff", 0.6] },
  }),
  dusk: mk({
    note: "dusk at his house: low orange sun key, violet-blue shade, warm window glow", hemi: ["#ffc8a8", "#4a3c70", 1.7], key: ["#ffb070", 4.2, [0.72, 0.5, 0.45]], rim: ["#ff9a6a", 2.4, [-0.6, 0.35, -0.7]],
    fill: ["#7a80e0", 0.6, [-0.75, 0.3, 0.5]], prac: ["#ffb060", 6, "#ffd8a0"], fog: ["#8a6a90", 0.006],
    sky: sky("#3a3a90", "#c86a8a", "#ffb070", { clouds: 0.35, cloudColor: "#9a6a9a", cloudLit: "#ffb888" }),
    toon: { shadowTint: [0.86, 0.82, 1.2], hiTint: [1.08, 1.0, 0.9], rimColor: "#ffb888", bump: 1 },
    grade: { exposure: 1.02, contrast: 1.1, saturation: 1.16, shadowTint: "#3a2a8a", highlightTint: "#ffd8b0", gain: "#fff4ec", ...GLOW }, bloomTint: "#ffc890", ink: "#1a1028",
    camFill: ["#ffe8e0", 0.5], cast: { rim: ["#ffb888", 2.0], fill: ["#c8c8ff", 0.6] },
  }),
  rain: mk({
    note: "cold grey rainy morning: soft cool key, blue-grey shade, wet road", hemi: ["#c8d4ec", "#3a4050", 1.0], key: ["#e0e8f8", 3.4, [0.45, 0.75, 0.4]], rim: ["#d8e4ff", 2.0, [-0.6, 0.45, -0.7]],
    fill: ["#8a9ad8", 0.7, [-0.75, 0.3, 0.5]], prac: ["#ffd090", 4, "#ffe8c0"], fog: ["#9aa4b8", 0.018],
    sky: sky("#5a6478", "#8a94a8", "#b8c0d0", { clouds: 0.85, cloudColor: "#6a7488", cloudLit: "#a8b0c0" }),
    toon: { shadowTint: [0.88, 0.9, 1.16], hiTint: [1.0, 1.02, 1.04], rimColor: "#dce6ff", bump: 1 },
    grade: { exposure: 0.92, contrast: 1.12, saturation: 1.06, shadowTint: "#2a3a7a", highlightTint: "#e8f0ff", gain: "#f6f8ff", ...GLOW }, bloomTint: "#dce6ff", ink: "#141826",
    camFill: ["#eef2ff", 0.32], cast: { rim: ["#dce6ff", 1.9], fill: ["#d8e0ff", 0.7] },
  }),
};
