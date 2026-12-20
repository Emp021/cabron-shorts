// Act moods for "How Outlets Really Work" (the crisp + premium pass). The light follows the story:
// bedroom (night: luminous ultramarine moonlight, a warm bedside-lamp key), shop (the workshop inside the wall:
// warm amber lamplight, teal fill), power (the generator is on: cyan electric fill, cleaner and brighter),
// spent (after: a lower, warmer key, violet shade, the energy gone).
import { mk, MOODS } from "../inkbeat/core/moods";
import type { MoodPreset } from "../inkbeat/core/moods";

const sky = (top: string, mid: string, bottom: string, o: Partial<MoodPreset["sky"]> = {}): MoodPreset["sky"] => ({
  ...MOODS.day.sky, top, mid, bottom, sunOn: 0, moonOn: 0, clouds: 0, stars: 0, rays: 0, ...o,
});

export const OUTLET_MOODS: Record<string, MoodPreset> = {
  bedroom: mk({
    note: "night bedroom: warm lamp key from the right, ultramarine moon fill from the left",
    hemi: ["#8aa0ff", "#2a2850", 0.7], key: ["#ffc890", 3.2, [0.7, 0.55, 0.5]], rim: ["#a8c0ff", 2.2, [-0.7, 0.5, -0.5]],
    fill: ["#6a80ff", 0.7, [-0.8, 0.3, 0.6]], prac: ["#ffb868", 4, "#fff0d0"], fog: ["#3a3a78", 0.0],
    sky: sky("#1c2260", "#2c3a86", "#4a5aa8"),
    toon: { shadowTint: [0.8, 0.84, 1.28], hiTint: [1.1, 1.0, 0.9], rimColor: "#b8c8ff" },
    grade: { exposure: 0.74, contrast: 1.16, saturation: 1.18, shadowTint: "#26287a", highlightTint: "#ffe8cc", gain: "#f6f8ff" }, bloomTint: "#ffd8a8", ink: "#141238",
    camFill: ["#c8d4ff", 0.3], cast: { rim: ["#b0c4ff", 1.8], fill: ["#ffd8b0", 0.5] },
  }),
  shop: mk({
    note: "the workshop in the wall: warm amber lamplight from above-left, teal fill",
    hemi: ["#ffe2b8", "#4a3a4a", 0.9], key: ["#ffd29a", 4.4, [-0.45, 0.8, 0.45]], rim: ["#9ae6ff", 1.6, [0.6, 0.5, -0.7]],
    fill: ["#6ad0d8", 0.55, [0.8, 0.3, 0.5]], prac: ["#ffb060", 4, "#fff0c8"], fog: ["#6a4a3a", 0.0],
    sky: sky("#3a2a2a", "#4a3a34", "#5a4a40"),
    toon: { shadowTint: [0.88, 0.86, 1.14], hiTint: [1.08, 1.0, 0.88], rimColor: "#b8f0ff" },
    grade: { exposure: 0.86, contrast: 1.14, saturation: 1.14, shadowTint: "#3a2a6a", highlightTint: "#fff0d8", gain: "#fffaf2" }, bloomTint: "#ffd8a0", ink: "#1c1222",
    camFill: ["#ffeedd", 0.3], cast: { rim: ["#b8f0ff", 1.6], fill: ["#ffe0c0", 0.55] },
  }),
  power: mk({
    note: "power on: the same room under cyan electric fill and a cleaner, brighter key",
    hemi: ["#d8f4ff", "#2a3a60", 0.95], key: ["#fff0dc", 4.2, [-0.45, 0.8, 0.45]], rim: ["#6ae8ff", 2.8, [0.6, 0.5, -0.7]],
    fill: ["#40c8ff", 0.9, [0.8, 0.3, 0.5]], prac: ["#8ae8ff", 5, "#e8fbff"], fog: ["#2a4a6a", 0.0],
    sky: sky("#1a2a4a", "#2a3a5a", "#3a4a6a"),
    toon: { shadowTint: [0.82, 0.92, 1.22], hiTint: [1.04, 1.02, 0.98], rimColor: "#8af0ff" },
    grade: { exposure: 0.88, contrast: 1.16, saturation: 1.18, shadowTint: "#1a3a7a", highlightTint: "#eefcff", gain: "#f6fdff" }, bloomTint: "#a8f0ff", ink: "#0e1428",
    camFill: ["#e0f6ff", 0.32], cast: { rim: ["#8af0ff", 2.0], fill: ["#ffe8d0", 0.5] },
  }),
  spent: mk({
    note: "after: a low warm key, violet shade, the electric light gone",
    hemi: ["#ffd8b8", "#3a2a50", 0.8], key: ["#ffbe80", 3.8, [-0.5, 0.6, 0.5]], rim: ["#c8a8ff", 1.6, [0.6, 0.45, -0.7]],
    fill: ["#9a88ff", 0.5, [0.8, 0.3, 0.5]], prac: ["#ff9a48", 3.5, "#ffe0b0"], fog: ["#4a3048", 0.0],
    sky: sky("#2a1a2a", "#3a2a34", "#4a3a40"),
    toon: { shadowTint: [0.9, 0.82, 1.18], hiTint: [1.1, 0.98, 0.86], rimColor: "#d8c0ff" },
    grade: { exposure: 0.84, contrast: 1.14, saturation: 1.1, shadowTint: "#3a2070", highlightTint: "#ffe2c0", gain: "#fff6ee" }, bloomTint: "#ffc890", ink: "#1a1024",
    camFill: ["#ffe4d0", 0.3], cast: { rim: ["#d8c0ff", 1.6], fill: ["#ffd8c0", 0.55] },
  }),
};
