"""Shared by the Doberman-type presets (dobie.py, dobiepup.py): the dog sculpture re-run as a sleek,
deep-chested, long-headed guard dog with a blue-black coat and rust-tan points (eyebrow dots, lips and chin, cheeks,
throat, two chest patches, lower legs). Generic: no real dog, no breed standard copied.

    import _dobe; _dobe.apply(dict(_dobe.ADULT), cropped=False, docked=False)   then `from dog import *` in the preset
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import dog  # noqa: E402
from sdf import ell, fold, sph, sstep, vnoise  # noqa: E402

BLACK, BLACK2, TAN = "#25262e", "#202129", "#7a4026"
ADULT = dict(H=0.68, leg=1.15, body=0.95, chest=0.95, muzzle=1.16, head=1.06, pitch=8, limb=0.92, ruff=0.0, capHead=False, mdepth=1.3, cwidth=0.8, neckUp=0.07,
             coat=BLACK, saddle=BLACK2, white=TAN, nose="#141216", mouth="#3a2026", blaze=True, face="blaze", socks=0.0)
PUP = dict(ADULT, H=0.27, leg=0.82, body=0.78, chest=1.12, muzzle=0.6, head=1.62, pitch=12, limb=1.35, mdepth=1.2, cwidth=1.0, neckUp=0.03, spot=0.62)


def f_tan(p):
    """the rust-tan points, crisp-edged (a little noise so they read painted, not stencilled)"""
    k, KH, U = dog.K, dog.KH, dog.U
    pp = p / k
    up = 0.29 * (dog.PARAMS["leg"] - 1)
    B = dog.PARAMS["body"]
    n = vnoise(pp, 14.0, 5) * 0.006
    q = fold(dog.to_head(p)) / KH
    zm = 0.11 + 0.11 * U
    # muzzle: tan on the lips, the lower jaw and the lower half of the snout only (the bridge stays black)
    md = dog.PARAMS.get("mdepth", 1.0)
    mid = -0.006 - 0.01 * (md - 1)  # the muzzle's mid-height: tan below it (the lower snout, the lips, the chin)
    # the edge runs along the lip line, rising toward the cheek at the back of the mouth
    muzz = np.maximum(q[..., 1] - mid + 0.022 - 0.014 * sstep(0.1, 0.05, q[..., 2]) + n * 0.4, 0.05 - q[..., 2])  # lips and chin only
    cheek = ell(q, (0.036, -0.018, 0.06), (0.017, 0.015, 0.02))  # a cheek spot under each eye
    brow = ell(q, dog.EYE_L / KH + np.array([-0.004, 0.026, -0.004]), (0.011, 0.008, 0.011))  # the eyebrow dot
    throat = ell(q, (0, -0.05, 0.03), (0.022, 0.02, 0.05))
    head_tan = np.minimum(np.minimum(muzz, cheek), np.minimum(brow, throat)) * KH / k
    # body: two chest patches, the lower legs (higher on the inside / back of the hind legs), under the tail
    sp = dog.PARAMS.get("spot", 1.0)
    chest = ell(fold(p) / k, (0.036, 0.37 + up, 0.31 * B), (0.03 * sp, 0.04 * sp, 0.05 * sp))  # two marks low on the chest front
    lf = dog.PARAMS["leg"]
    legs_tan = pp[..., 1] - lf * (0.105 + 0.04 * sstep(-0.1, -0.3, pp[..., 2])) + n  # pasterns and feet; higher at the hocks
    legs_tan = np.where(pp[..., 1] > 0.33 + up, 9.0, legs_tan)
    return np.minimum(head_tan, np.minimum(chest, legs_tan)) * k


def ear(cropped, kh, pup=False):
    if cropped:  # trimmed to a tall point and healed upright
        return {"shape": "point", "len": 0.118 * kh, "width": 0.04 * kh, "outer": BLACK, "inner": "#6a4a44", "rim": "#1c1a20",
                "fringe": BLACK, "twist": -0.9, "yaw": 14, "roll": 72}
    s = 1.18 if pup else 1.0  # natural: a soft fold-over drop ear (a pup's is bigger for its head)
    return {"shape": "flop", "len": 0.112 * kh * s, "width": 0.05 * kh * s, "outer": BLACK, "inner": "#5c3f3a", "rim": BLACK,
            "fringe": BLACK, "twist": 0.2, "yaw": 8, "roll": -80}


def tail(docked, kh):
    if docked:  # a short stub carried up
        return {"style": "brush", "len": 0.06 * kh, "r0": 0.024 * kh, "r1": 0.017 * kh, "tuft": 0.0, "color": BLACK, "tip": BLACK,
                "tipFrom": 0.95, "droop": 0.0, "dir": [0, 0.55, -1], "curl": 0.0}
    return {"style": "brush", "len": 0.42 * kh, "r0": 0.022 * kh, "r1": 0.006 * kh, "tuft": 0.0, "color": BLACK, "tip": BLACK,
            "tipFrom": 0.95, "droop": 0.0, "dir": [0, 0.05, -1], "curl": 0.3}


def apply(P, cropped, docked, pup=False):
    dog.build(P)
    # a big-headed pup's nose reaches past the dog's sampling box: extend it forward (an open snout otherwise)
    lo, hi, bands = dog.GRID["z"]
    ext = 0.12 * dog.K * (P["head"] - 1.0) if P["head"] > 1.2 else 0.0
    dog.GRID["z"] = (lo, hi + ext, [(bands[0][0], bands[0][1] + ext)] + list(bands[1:]))
    dog.REGIONS = [(1, dog.f_saddle), (2, f_tan), (3, dog.f_nose), (4, dog.f_mouth)]
    dog.EYE = dict(dog.EYE, iris="#4a2a16", lid="#1c1a20", sclera="#efe6dc")
    dog.PARTS = {"eye": dict(dog.EYE, r=dog.EYE_R), "ear": ear(cropped, dog.KH, pup), "tail": tail(docked, dog.KH)}
