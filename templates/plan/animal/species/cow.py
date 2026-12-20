"""Species: a Holstein dairy cow (about 1.48 m at the withers). The sculpture that made the cow Short; see
animal_build.py for how a species file is turned into a mesh, and ../README.md for the species interface."""
import numpy as np

from sdf import HeadFrame, cone, ell, fold, mirror_legs, smax, smin, sph, sstep, vnoise

NAME = "cow"
# ------------------------------------------------------------------ the skeleton (rest pose: standing, head ~42° down)
J = {
    "root": (0, 0, 0),
    "pelvis": (0, 1.24, -0.52),
    "spine": (0, 1.28, -0.02),
    "chest": (0, 1.24, 0.3),
    "neck": (0, 1.12, 0.56),  # the base of the neck, low between the shoulder points (the cervical spine runs low)
    "neck2": (0, 1.28, 0.87),  # mid-neck: the bend is shared by two bones
    "head": (0, 1.42, 1.17),  # the atlas, just behind the poll
    "jaw": None,  # set from the head frame below
    # her left legs (+x); the right legs mirror them
    "FL1": (0.17, 1.05, 0.62), "FL2": (0.17, 0.8, 0.5), "FL3": (0.15, 0.44, 0.54), "FL4": (0.15, 0.14, 0.55),
    "HL1": (0.21, 1.12, -0.66), "HL2": (0.23, 0.84, -0.44), "HL3": (0.17, 0.5, -0.79), "HL4": (0.16, 0.14, -0.73),
}
HOOF = {"F": np.array([0.15, 0.0, 0.6]), "H": np.array([0.16, 0.0, -0.69])}
FEET = HOOF

# the head frame
HEAD = HeadFrame(J["head"], 42)
HO, PITCH = HEAD.origin, HEAD.pitch
to_head, from_head = HEAD.to_head, HEAD.from_head

J["jaw"] = tuple(from_head([0, -0.06, 0.12]))
J = mirror_legs(J)

# head-local landmarks (her left; mirrored for the right)
EYE_L = np.array([0.107, 0.0, 0.16])  # eyeball centre (a cow's eye stands a little proud of the head)
EYE_R = 0.027  # eyeball radius
_g, _y = np.radians(62), np.radians(-14)  # the gaze: Euler YXZ (x = -14°, y = 62°), as in src/cow/Cow.tsx
EYE_GAZE = np.array([np.cos(_y) * np.sin(_g), -np.sin(_y), np.cos(_y) * np.cos(_g)])
EYE_UP = np.array([np.sin(_y) * np.sin(_g), np.cos(_y), np.sin(_y) * np.cos(_g)])
EYE_RIGHT = np.cross(EYE_UP, EYE_GAZE)
EAR_L = np.array([0.1, 0.045, 0.03])  # ear root
HORN_L = np.array([0.08, 0.085, 0.025])  # horn base
MUZ_L = np.array([0.0, -0.045, 0.53])  # muzzle front
MOUTH_L = np.array([0.0, -0.098, 0.5])  # between the lips
TEATS = [np.array(v) for v in ((0.064, 0.49, -0.39), (-0.064, 0.49, -0.39), (0.057, 0.49, -0.55), (-0.057, 0.49, -0.55))]
TAILHEAD = np.array([0.0, 1.37, -0.95])


# ------------------------------------------------------------------ the sculpture
def head(p, cuts=True):
    q = fold(to_head(p))
    d = ell(q, (0, 0.015, 0.1), (0.108, 0.105, 0.125))  # cranium / broad flat forehead
    d = smin(d, cone(q, (0.095, 0.07, 0.035), (0, 0.08, 0.035), 0.045, 0.05), 0.04)  # poll ridge
    # the orbit (a prominent brow round the eye), blended in WIDE: a tight blend leaves a concave crease all round it
    # that the ink draws as an empty ring (a goggle) wherever the eyeball itself is out of view
    d = smin(d, sph(q, (0.09, 0.0, 0.16), 0.038), 0.058)
    d = smin(d, cone(q, (0, 0.0, 0.16), (0, -0.032, 0.42), 0.085, 0.064), 0.05)  # face, narrowing to the nose bridge
    mz = smax(ell(q, (0, -0.045, 0.468), (0.094, 0.074, 0.066)), q[..., 2] - 0.522, 0.02)  # muzzle: broad, flat in front
    d = smin(d, mz, 0.035)
    d = smin(d, ell(q, (0.06, -0.075, 0.2), (0.058, 0.085, 0.12)), 0.05)  # cheek / masseter
    d = smin(d, ell(q, (0, -0.112, 0.33), (0.062, 0.048, 0.14)), 0.04)  # lower jaw
    d = smin(d, ell(q, (0, -0.118, 0.14), (0.068, 0.08, 0.1)), 0.05)  # jaw angle / throat
    d = smin(d, sph(q, (0, -0.108, 0.45), 0.04), 0.03)  # chin
    # the eye: lids sculpted INTO the head (a low almond lid mound blended softly into the orbit, with an almond
    # opening along the gaze); the eyeball is a separate mesh behind the opening, so the only ink there is the lid edge
    c = q - EYE_L
    xe, ye, ze = c @ EYE_RIGHT, c @ EYE_UP, c @ EYE_GAZE
    mound = (np.sqrt((xe / 0.04) ** 2 + (ye / 0.03) ** 2 + ((ze + 0.004) / 0.036) ** 2) - 1) * 0.03
    d = smin(d, mound, 0.036)  # the lids: no crease where they meet the face
    if not cuts:
        return d
    k = np.sqrt((xe / 0.0252) ** 2 + (ye / 0.0136) ** 2)
    opening = np.maximum((k - 1) * 0.0128, 0.004 - ze)
    d = smax(d, -opening, 0.004)  # a rounded lid margin (a sharp one inks as a ring)
    d = smax(d, -sph(q, EYE_L, EYE_R + 0.0012), 0.002)  # room for the eyeball
    d = smax(d, -ell(q, (0.037, -0.014, 0.522), (0.019, 0.012, 0.024)), 0.006)  # nostrils
    # (the mouth line is PAINTED along the lip line, not cut: a sub-centimetre slot meshes as a ragged cavity)
    return d


def body(p):
    q = fold(p)
    d = ell(p, (0, 1.0, -0.06), (0.33, 0.39, 0.7))  # barrel
    d = smin(d, ell(p, (0, 0.86, -0.1), (0.3, 0.24, 0.5)), 0.12)  # belly
    d = smin(d, ell(p, (0, 1.08, 0.41), (0.25, 0.34, 0.26)), 0.12)  # chest
    d = smin(d, ell(p, (0, 0.88, 0.55), (0.14, 0.12, 0.12)), 0.08)  # brisket
    d = smin(d, ell(p, (0, 1.17, -0.62), (0.27, 0.25, 0.32)), 0.12)  # hindquarters
    d = smin(d, cone(p, (0, 1.36, 0.46), (0, 1.34, -0.8), 0.11, 0.1), 0.1)  # topline
    d = smin(d, sph(p, (0, 1.37, 0.5), 0.12), 0.08)  # withers
    d = smin(d, sph(q, (0.22, 1.35, -0.5), 0.07), 0.08)  # hook bones
    d = smin(d, sph(q, (0.085, 1.29, -0.88), 0.055), 0.06)  # pin bones
    d = smin(d, cone(p, (0, 1.35, -0.84), (0, 1.38, -0.93), 0.07, 0.055), 0.05)  # tailhead
    d = smax(d, -ell(q, (0.33, 1.12, -0.32), (0.06, 0.1, 0.1)), 0.06)  # the hollow under the hook (paralumbar fossa)
    d = smin(d, ell(q, (0.2, 1.08, 0.5), (0.08, 0.24, 0.14)), 0.08)  # shoulder blade
    d = smin(d, ell(q, (0.19, 1.0, -0.68), (0.13, 0.25, 0.24)), 0.1)  # thigh
    d = smin(d, cone(p, (0, 1.12, 0.52), (0, 1.35, 1.09), 0.25, 0.13), 0.12)  # neck: long and lean
    d = smin(d, ell(p, (0, 1.0, 0.76), (0.045, 0.1, 0.15)), 0.08)  # dewlap: a modest fold under the throat
    return d


def udder(p):
    q = fold(p)
    d = ell(p, (0, 0.8, -0.6), (0.12, 0.15, 0.1))  # rear attachment, high between the thighs
    d = smin(d, ell(q, (0.07, 0.63, -0.53), (0.09, 0.11, 0.11)), 0.06)  # rear quarters
    d = smin(d, ell(q, (0.068, 0.62, -0.36), (0.085, 0.1, 0.12)), 0.06)  # fore quarters
    d = smin(d, ell(p, (0, 0.68, -0.25), (0.1, 0.07, 0.14)), 0.06)  # fore attachment
    d = smin(d, cone(q, (0.062, 0.56, -0.38), (0.064, 0.49, -0.39), 0.017, 0.013), 0.015)  # teats
    d = smin(d, cone(q, (0.055, 0.56, -0.54), (0.057, 0.49, -0.55), 0.017, 0.013), 0.015)
    return d


def hooves(p):
    q = fold(p)
    d = 9.0
    for kind, z_dew in (("F", 0.52), ("H", -0.775)):
        h = HOOF[kind]
        toe = np.minimum(ell(q, (h[0] + 0.023, 0.034, h[2] + 0.004), (0.028, 0.044, 0.056)),
                         ell(q, (h[0] - 0.023, 0.034, h[2] + 0.004), (0.028, 0.044, 0.056)))
        toe = smax(toe, -q[..., 1] + 0.002, 0.004)  # flat sole
        dew = np.minimum(sph(q, (h[0] + 0.026, 0.1, z_dew), 0.013), sph(q, (h[0] - 0.026, 0.1, z_dew), 0.013))
        d = np.minimum(d, np.minimum(toe, dew))
    return d


def legs(p):
    q = fold(p)
    F = {k: J["FL" + k] for k in "1234"}
    H = {k: J["HL" + k] for k in "1234"}
    # front: forearm, knee, cannon, fetlock, pastern
    fl = cone(q, F["2"], F["3"], 0.075, 0.05)
    fl = smin(fl, ell(q, (0.16, 0.66, 0.52), (0.07, 0.14, 0.08)), 0.04)  # forearm muscle
    fl = smin(fl, ell(q, F["3"], (0.05, 0.06, 0.055)), 0.03)  # knee
    fl = smin(fl, cone(q, F["3"], F["4"], 0.042, 0.037), 0.03)  # cannon
    fl = smin(fl, sph(q, F["4"], 0.047), 0.025)  # fetlock
    fl = smin(fl, cone(q, F["4"], HOOF["F"] + (0, 0.07, -0.015), 0.04, 0.044), 0.02)  # pastern
    fl = smin(fl, cone(q, F["1"], F["2"], 0.1, 0.085), 0.05)  # upper arm (mostly inside the body)
    # hind: stifle, gaskin, hamstring, hock, cannon, fetlock, pastern
    hl = sph(q, (0.21, 0.86, -0.48), 0.068)  # stifle (tucked into the thigh: a big one stands out as a sail)
    hl = smin(hl, cone(q, (0.2, 0.82, -0.56), H["3"], 0.1, 0.055), 0.05)  # gaskin
    hl = smin(hl, cone(q, (0.17, 0.53, -0.84), (0.17, 0.9, -0.86), 0.035, 0.09), 0.05)  # hamstring: the rear line
    hl = smin(hl, sph(q, H["3"], 0.055), 0.03)  # hock
    hl = smin(hl, sph(q, (0.17, 0.53, -0.835), 0.038), 0.025)  # point of the hock
    hl = smin(hl, cone(q, H["3"], H["4"], 0.045, 0.038), 0.03)  # cannon
    hl = smin(hl, sph(q, H["4"], 0.047), 0.025)  # fetlock
    hl = smin(hl, cone(q, H["4"], HOOF["H"] + (0, 0.07, -0.015), 0.04, 0.044), 0.02)  # pastern
    return np.minimum(fl, hl)


def sdf(p):
    d = body(p)
    d = smin(d, udder(p), 0.05)
    d = smin(d, head(p), 0.06)
    d = smin(d, legs(p), 0.08)
    d = smin(d, hooves(p), 0.012)
    return d


# ------------------------------------------------------------------ painted regions (negative = inside the region)
BLOBS = [  # black patches: deliberately asymmetric, big and few, like a real Holstein
    ((0.26, 1.2, 0.84), (0.22, 0.3, 0.24)),
    ((-0.22, 1.26, 0.9), (0.24, 0.26, 0.22)),
    ((0.4, 1.05, -0.02), (0.28, 0.33, 0.38)),
    ((-0.4, 1.12, 0.16), (0.27, 0.3, 0.3)),
    ((-0.38, 0.95, -0.36), (0.24, 0.2, 0.22)),
    ((0.32, 1.3, -0.68), (0.24, 0.22, 0.27)),
    ((-0.26, 1.34, -0.72), (0.22, 0.2, 0.22)),
    ((0.0, 1.5, 0.12), (0.24, 0.12, 0.28)),
    ((-0.3, 0.98, -0.66), (0.2, 0.2, 0.17)),
    ((0.0, 1.47, -0.42), (0.18, 0.1, 0.16)),
]


def f_black(p):
    n = vnoise(p, 6.0, 1) * 0.07 + vnoise(p, 14.0, 2) * 0.028 + vnoise(p, 31.0, 7) * 0.01
    d = np.full(p.shape[:-1], 9.0)
    for c, r in BLOBS:
        d = np.minimum(d, ell(p, c, r))
    d = d + n
    # the head is black (in front of the poll) except the blaze and the chin
    q = to_head(p)
    hn = vnoise(p, 11.0, 3) * 0.012
    hd = 0.02 - q[..., 2] + vnoise(p, 8.0, 4) * 0.04  # < 0 forward of the poll plane
    w = 0.021 + 0.06 * sstep(0.27, 0.12, q[..., 2]) * sstep(0.0, 0.07, q[..., 2]) + hn * 1.5  # the blaze widens into a star on the forehead
    blaze = np.maximum(np.abs(q[..., 0]) - w, -(q[..., 1] + 0.012))  # only on the front (top) of the face
    blaze = np.maximum(blaze, q[..., 2] - 0.47)
    chin = ell(q, (0, -0.14, 0.43), (0.075, 0.05, 0.1)) + hn  # the lower lip and chin stay white
    hd = np.maximum(hd, -np.minimum(blaze, chin))
    hd = np.maximum(hd, head(p) - 0.03)  # only on the head itself
    return np.minimum(d, hd)


def f_muzzle(p):
    q = to_head(p)
    return ell(q, (0, -0.052, 0.5), (0.104, 0.092, 0.085)) + vnoise(p, 14.0, 5) * 0.008


def f_nostril(p):
    q = fold(to_head(p))
    return ell(q, (0.037, -0.013, 0.53), (0.025, 0.017, 0.03))


_LIP = None


def lip_line():
    """the lip line ON the muzzle surface (her left half, head frame): rays from inside the jaw, swept from straight
    ahead (the front of the lips) round to the side (the corner of the mouth), each stopped at the surface; the line
    droops a little toward the corner"""
    global _LIP
    if _LIP is None:
        c0 = np.array([0.0, -0.099, 0.40])
        t = np.linspace(0.0, 0.18, 1801)
        pts = []
        for th in np.linspace(0.0, np.radians(90), 46):
            dr = np.array([np.sin(th), -0.07 * np.sin(th), np.cos(th)])
            dr /= np.linalg.norm(dr)
            qs = c0 + t[:, None] * dr
            d = head(from_head(qs))
            i = int(np.argmax(d > 0))
            if i == 0 or d[i] <= 0:
                continue
            t0 = t[i - 1] + (t[i] - t[i - 1]) * (-d[i - 1]) / (d[i] - d[i - 1])
            pts.append(c0 + t0 * dr)
        _LIP = np.array(pts)
        print("lip line", len(_LIP), "pts, front", np.round(_LIP[0], 3), "corner", np.round(_LIP[-1], 3))
    return _LIP


def f_mouth(p):
    """a painted line ~9 mm wide along the lip line, tapering to the corner"""
    q = fold(to_head(p))
    L = lip_line()
    n = len(L)
    best = np.full(q.shape[:-1], 9.0)
    for i in range(n - 1):
        a, b = L[i], L[i + 1]
        ba = b - a
        h = np.clip(((q - a) @ ba) / (ba @ ba), 0, 1)
        dist = np.linalg.norm(q - a - h[..., None] * ba, axis=-1)
        s = (i + h) / (n - 1)
        best = np.minimum(best, dist - 0.0034 * (1 - 0.5 * s ** 3))
    return best


def f_udder(p):
    return smax(udder(p) - 0.012, p[..., 1] - 0.7 + vnoise(p, 9.0, 8) * 0.015, 0.03)


def f_hoof(p):
    return np.maximum(hooves(p) - 0.006, p[..., 1] - 0.074)


REGIONS = [  # painted in this order; a later region paints over an earlier one
    (1, f_black), (3, f_udder), (2, f_muzzle), (4, f_nostril), (5, f_mouth), (6, f_hoof),
]
PALETTE = {  # sRGB
    0: "#f3f0e8",  # white coat
    1: "#1d1d24",  # black coat
    2: "#ec9c9a",  # pink muzzle
    3: "#f1b6b0",  # pink udder and teats
    4: "#3c161c",  # nostrils
    5: "#7a3440",  # mouth line: a lip seam, not a slit
    6: "#3a3438",  # hooves and dew claws
}



# ------------------------------------------------------------------ what animal_build.py needs
GRID = {  # meshing box (m) and the bands meshed at the fine step: the head and the hooves
    "x": (-0.47, 0.47, [(-0.22, 0.22)]),
    "y": (-0.02, 1.62, [(-0.02, 0.2), (0.9, 1.6)]),
    "z": (-1.1, 1.68, [(-0.84, -0.56), (0.44, 0.7), (1.0, 1.68)]),
}
STEP = (0.011, 0.0045)  # coarse / fine grid step (m)
MUZZLE = MUZ_L  # head-local front of the muzzle: the head bone's segment runs to it
JAW = {"y": (-0.088, -0.104), "z": (0.16, 0.3), "w": (0.125, 0.1)}  # head-local mask of the lower jaw
PREVIEW = {"span": 2.9, "u0": 1.25, "v0": 0.06}


def bone_masks(V, BONES):
    """per-bone multipliers: which skin each bone may take at all"""
    sx = {"L": 1, "R": -1}
    ax_ = np.abs(V[:, 0])
    M = np.ones((len(V), len(BONES)))
    for i, b in enumerate(BONES):
        if b in ("root", "jaw"):
            M[:, i] = 0
        elif b == "neck":  # the neck skin starts at the shoulder: the flank and the girth never follow the head down
            M[:, i] = sstep(0.24, 0.56, V[:, 2])  # a long ramp: the grazing bend spreads instead of folding at the shoulder
        elif b == "neck2":
            M[:, i] = sstep(0.62, 0.8, V[:, 2])
        elif b[0] in "FH" and b[1] in "LR":
            m = sstep(0.0, 0.03, V[:, 0] * sx[b[1]])
            if b[2] in "234":  # the lower leg bones take the leg column only: never the brisket, the belly or the udder
                if b[0] == "F":
                    m = m * sstep(0.05, 0.09, ax_) * sstep(0.95, 0.85, V[:, 1]) * sstep(0.3, 0.4, V[:, 2]) * sstep(0.31, 0.25, ax_)
                else:
                    m = m * sstep(0.11, 0.16, ax_ + 0.06 * sstep(0.5, 0.42, V[:, 1])) * sstep(1.0, 0.9, V[:, 1])
                    m = m * sstep(-0.36, -0.46, V[:, 2])  # and nothing in front of the stifle (the flank stays with the body)
            elif b[0] == "F":
                m = m * 0.15  # the upper arm lies under the chest skin: it barely moves it
            else:
                m = m * 0.6 * sstep(-0.3, -0.58, V[:, 2]) * sstep(0.06, 0.13, ax_) * sstep(1.3, 1.12, V[:, 1])
            M[:, i] = m
    return M


def carry(V):
    """skin carried by one bone alone, as {bone: soft mask}: the udder rides on the pelvis"""
    return {"pelvis": sstep(0.05, 0.0, udder(V))}


LANDMARKS_HEAD = {"eyeL": EYE_L, "earL": EAR_L, "hornL": HORN_L}  # head-local (its left; mirrored at run time)
LANDMARKS_HEAD_WORLD = {"muzzle": MUZ_L, "mouth": MOUTH_L}  # head-local, written out in rest WORLD space
LANDMARKS_WORLD = {"tailhead": TAILHEAD, "teats": TEATS}

# the parts src/inkbeat/animal/Animal.tsx adds on top of the body
PARTS = {
    "eye": {"r": EYE_R, "ball": "#33201a", "iris": "#6a3c24", "irisCap": 0.62, "pupil": "bar", "pupilW": 1.3, "pupilH": 0.5,
            "lid": "#1d1d24", "yaw": 62, "pitch": -14},
    "ear": {"shape": "leaf", "len": 0.22, "width": 0.066, "outer": "#1d1d24", "inner": "#eeb0aa", "rim": "#2a262c",
            "fringe": "#f2e8e2", "twist": -1.2, "yaw": 18, "roll": -14},
    "horn": {"color": "#e9dcc0", "len": 0.06, "rise": 0.042, "r": 0.021},
    "tail": {"style": "switch", "len": 1.0, "r0": 0.03, "r1": 0.014, "tuft": 0.034, "color": "#1d1d24", "tip": "#f3f0e8",
             "droop": 0.45, "dir": [0, -0.2, -1]},
}
