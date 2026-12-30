// nine things of very different size and form, in metres, y up
import type { Held } from "../inkbeat/char/hold";
const fist = { from: [1, 0, 0], thumb: [0, 1, 0] } as { from: [number, number, number]; thumb: [number, number, number] };
export const THINGS: Record<string, Held> = {
  cup: { solids: [{ cyl: [0.042, 0.052] }], hold: fist }, bottle: { solids: [{ cyl: [0.034, 0.08] }, { cyl: [0.034, 0.02, 0.013], at: [0, 0.1, 0] }], hold: fist }, stick: { solids: [{ cyl: [0.012, 0.16] }], hold: fist }, bat: { solids: [{ cyl: [0.02, 0.25, 0.035], at: [0, 0.18, 0] }], hold: fist },
  ball: { solids: [{ ball: 0.055 }], hold: { from: [1, 0, 0.2], thumb: [0, 1, 0] } }, phone: { solids: [{ box: [0.038, 0.076, 0.006] }], hold: { from: [0, 0, -1], thumb: [-1, 0, 0], at: [0, -0.02, 0] } }, book: { solids: [{ box: [0.075, 0.1, 0.014] }], hold: { from: [0, 0, -1], thumb: [-1, 0, 0], at: [-0.02, -0.05, 0] } },
  /** seen from behind, its screen to the owner: held low, the wrist stays under its edge (a grip in the middle sends the forearm through its lower end) */
  phoneBack: { solids: [{ box: [0.038, 0.076, 0.006] }], hold: { from: [0, 0, -1], thumb: [-1, 0, 0], at: [0, -0.061, 0] } },
  pen: { solids: [{ cyl: [0.007, 0.07] }], hold: { from: [0, 0, -1], thumb: [-1, 0, 0], at: [0, -0.02, 0], pinch: true } }, photo: { solids: [{ box: [0.05, 0.065, 0.002] }], hold: { from: [0, 0, -1], thumb: [-1, 0, 0], at: [0, -0.055, 0], pinch: true } },
};
