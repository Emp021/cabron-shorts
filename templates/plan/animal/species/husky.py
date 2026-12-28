"""Species: a sled-dog type (about 0.6 m at the withers): the dog's sculpture with a short blunt muzzle, fluffy cheeks, a thick
ruff and sturdy legs. Dark charcoal back and cap with a widow's peak, a white face, belly and legs, ice-blue eyes, small
upright ears. The tail that curls over the back is drawn by src/inkbeat/animal/Husky.tsx. Generic: no real dog."""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import dog  # noqa: E402

P = dict(dog.PARAMS)
P.update(H=0.62, leg=0.94, body=0.94, chest=1.12, cwidth=1.08, muzzle=0.62, mdepth=1.16, head=1.5, pitch=8, limb=1.36, ruff=1.0, neckUp=0.03,
         coat="#6f7684", saddle="#363b47", white="#eceae6", nose="#17161a", mouth="#4a3032", blaze=True, face="mask", socks=0.12)
dog.build(P)
from dog import *  # noqa: E402,F401,F403  (the sculpture and every name the builder reads, now set for this dog)
from dog import EYE_R, K, KH, J, body, fold, head, legs, paws, to_head  # noqa: E402
from sdf import ell, smin, sstep, vnoise  # noqa: E402

NAME = "husky"
UP = 0.29 * (P["leg"] - 1)


def sdf(p):
    q = fold(to_head(p)) / KH
    fluff = ell(q, (0.047, -0.014, 0.022), (0.03, 0.044, 0.04)) * KH  # the cheek ruff frames the face
    bib = ell(p / K, (0, 0.4 + UP, 0.235 * P["body"]), (0.082, 0.115, 0.085)) * K  # a deep furry chest
    d = smin(body(p), bib, 0.05 * K)
    d = smin(d, smin(head(p), fluff, 0.028 * KH), 0.045 * K)
    d = smin(d, legs(p), 0.04 * K)
    return smin(d, paws(p), 0.01 * K)


def f_saddle(p):
    """the dark back, neck and skull cap; its lower edge is ragged fur"""
    pp = p / K
    n = vnoise(pp, 11.0, 1) * 0.022 + vnoise(pp, 34.0, 2) * 0.012
    back = 0.41 + UP - pp[..., 1] + n + 0.03 * sstep(0.1, -0.2, pp[..., 2])
    q = to_head(p) / KH
    inhead = q[..., 2] > 0.0
    cap = -0.02 - q[..., 1] + vnoise(pp, 20.0, 6) * 0.004
    return np.where(inhead, cap, back) * K


def f_white(p):
    """white legs, belly, chest and throat; on the face everything under the cap: two brow spots and a widow's peak"""
    pp = p / K
    n = vnoise(pp, 12.0, 3) * 0.014 + vnoise(pp, 36.0, 5) * 0.008
    low = pp[..., 1] - (0.325 + UP) + n
    chest = ell(pp, (0, 0.38 + UP, 0.26 * P["body"]), (0.085, 0.16, 0.1)) + n
    q = to_head(p) / KH
    x = np.abs(q[..., 0])
    line = 0.02 + 0.036 * np.exp(-(((x - 0.031) / 0.014) ** 2)) - 0.022 * np.exp(-((x / 0.012) ** 2)) - 0.02 * sstep(0.05, 0.075, x)
    face = np.maximum(q[..., 1] - line + vnoise(pp, 26.0, 7) * 0.003, 0.012 - q[..., 2] + 0.5 * np.maximum(0, q[..., 1] - 0.0))
    throat = np.maximum(ell(q, (0, -0.07, 0.03), (0.075, 0.06, 0.07)), -9.0) + n * 0.5
    return np.minimum(np.minimum(low, chest), np.minimum(face, throat)) * K


REGIONS = [(1, f_saddle), (2, f_white), (3, dog.f_nose), (4, dog.f_mouth)]
PARTS = {
    "eye": {"r": EYE_R, "ball": "#1c2a3a", "iris": "#5fb4ee", "irisCap": 0.92, "pupil": "round", "pupilW": 0.4, "pupilH": 0.4,
            "lid": "#1e2028", "yaw": 30, "pitch": -6},
    "ear": {"shape": "point", "len": 0.082 * KH, "width": 0.05 * KH, "outer": "#363b47", "inner": "#caa9a2", "rim": "#22252c",
            "fringe": "#eceae6", "twist": -1.25, "yaw": 18, "roll": 66},
}
