"""Species: a grey wolf (about 0.78 m at the withers): the dog's sculpture re-run with longer legs, a longer muzzle,
a narrower chest, a grey agouti coat with a pale mask and underside, amber eyes, upright pointed ears and a full
brush carried low. Generic: no real wolf, no breed."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import dog  # noqa: E402

P = dict(dog.PARAMS)
P.update(H=0.78, leg=1.1, body=1.04, chest=0.98, muzzle=1.16, head=1.12, pitch=14, limb=1.18, ruff=0.8, capHead=True,
         coat="#7a7369", saddle="#4a4541", white="#a99d8c", nose="#1a1819", mouth="#3a2c2c",
         blaze=True, face="mask", socks=0.0)
dog.build(P)
from dog import *  # noqa: E402,F401,F403  (the sculpture and every name the builder reads, now set for the wolf)
from dog import EYE_R, KH  # noqa: E402

NAME = "wolf"
PARTS = {
    "eye": {"r": EYE_R, "ball": "#3a2410", "iris": "#c98a2a", "irisCap": 0.85, "pupil": "round", "pupilW": 0.34, "pupilH": 0.34,
            "lid": "#3a3634", "yaw": 30, "pitch": -6},
    "ear": {"shape": "point", "len": 0.095 * KH, "width": 0.052 * KH, "outer": "#3d3935", "inner": "#5e564d", "rim": "#2a2725",
            "fringe": "#8f8478", "twist": -1.25, "yaw": 22, "roll": 62},
    "tail": {"style": "brush", "len": 0.36 * KH, "r0": 0.042 * KH, "r1": 0.02 * KH, "tuft": 0.0, "color": P["saddle"], "tip": "#211f1e",
             "tipFrom": 0.84, "droop": 0.0, "dir": [0, -0.75, -0.75], "curl": 0.04},
}
