"""Species: a medium dog (a generic short-coated farm dog, about 0.56 m at the withers), and the base of the other
canines (wolf.py re-runs this sculpture with its own PARAMS). One seamless body: a deep chest, a tucked-up loin, a
lean neck, a skull with a clear stop and a blunt muzzle, digitigrade legs on round paws with four toes.

Frame: the dog faces +z, +x is ITS LEFT, y up, the ground at y = 0. Metres. Generic: no breed standard, no real dog.
Every measurement below is a fraction of the withers height H, so a preset can rescale it."""
import numpy as np

from sdf import HeadFrame, cone, ell, fold, mirror_legs, smax, smin, sph, sstep, vnoise

NAME = "dog"
PARAMS = {
    "H": 0.56,  # withers height (m)
    "leg": 1.0,  # leg length factor (wolf: longer)
    "body": 1.0,  # body length factor
    "chest": 1.0,  # chest depth / width factor
    "muzzle": 1.0,  # muzzle length factor (wolf / fox: longer)
    "limb": 1.0,  # leg thickness factor
    "ruff": 0.0,  # 0..1: a thick fur ruff round the neck and shoulders (wolf)
    "capHead": False,  # the saddle colour also covers the top of the head and the muzzle (wolf)
    "pitch": 12,  # how far the face points down (deg)
    "head": 1.22,  # head size factor (a dog's head is big for its body)
    "coat": "#c98b4e", "saddle": "#a86e3a", "white": "#f4ede2", "nose": "#1e1a1c", "mouth": "#5a3530",
    "blaze": True,  # a white blaze down the face and a white chest
    "face": "blaze",  # "blaze" (a stripe down the forehead) or "mask" (pale cheeks, lips and chin: a wolf's face)
    "socks": 0.07,  # white socks up to this height (m, unscaled); 0 = none
    # opt-in sculpt factors (2026-12, defaults keep the dog and wolf unchanged)
    "mdepth": 1.0,  # muzzle height factor (a Doberman's deep wedge: ~1.35)
    "cwidth": 1.0,  # chest / barrel WIDTH factor only (a sleek dog: < 1)
    "neckUp": 0.0,  # raises the head carriage (fraction of H): a proud, upright neck
    "wedge": 0.0,  # 0..1: the muzzle tapers to the nose (a Doberman wedge) instead of a blunt box
}


def build(P):
    """sets every module-level name animal_build.py reads, from the parameters P"""
    g = globals()
    g["PARAMS"] = P
    k = P["H"] / 0.56
    L = P["leg"]
    B = P["body"]
    Cd = P["chest"]
    U = P["muzzle"]
    s = lambda v: tuple(np.asarray(v, float) * k)
    # legs: y scales with the leg factor below the elbow / stifle; body z with the body factor
    def jy(y):  # a height: the part below 0.29 (the elbow) stretches with the leg factor
        return (y * L if y < 0.29 else y + 0.29 * (L - 1))

    def jz(z):
        return z * B

    J = {
        "root": (0, 0, 0),
        "pelvis": (0, jy(0.47), jz(-0.26)),
        "spine": (0, jy(0.5), jz(0.0)),
        "chest": (0, jy(0.48), jz(0.2)),
        "neck": (0, jy(0.44), jz(0.27)),
        "neck2": (0, jy(0.53 + 0.5 * P.get("neckUp", 0.0)), jz(0.32)),
        "head": (0, jy(0.61 + P.get("neckUp", 0.0)), jz(0.365 - 0.3 * P.get("neckUp", 0.0))),
        "jaw": None,
        "FL1": (0.085, jy(0.42), jz(0.25)), "FL2": (0.085, jy(0.29), jz(0.17)), "FL3": (0.075, jy(0.09), jz(0.2)), "FL4": (0.075, 0.036, jz(0.214)),
        "HL1": (0.09, jy(0.45), jz(-0.28)), "HL2": (0.095, jy(0.29), jz(-0.19)), "HL3": (0.08, jy(0.12), jz(-0.35)), "HL4": (0.076, 0.036, jz(-0.32)),
    }
    J = {kk: (None if v is None else s(v)) for kk, v in J.items()}
    feet = {"F": np.array(s((0.075, 0.0, jz(0.236)))), "H": np.array(s((0.076, 0.0, jz(-0.298))))}
    head = HeadFrame(J["head"], P["pitch"])
    hs = P["head"]
    J["jaw"] = tuple(head.from_head(np.array([0, -0.028, 0.07]) * k * hs))
    J = mirror_legs(J)
    g.update(J=J, FEET=feet, HEAD=head, K=k, U=U, CD=Cd, HS=hs, KH=k * hs)
    g["to_head"], g["from_head"] = head.to_head, head.from_head
    # head-local landmarks (its left)
    kh = k * hs
    g["EYE_R"] = 0.0135 * kh
    g["EYE_L"] = np.array([0.031, 0.03, 0.1]) * kh
    g["EAR_L"] = np.array([0.058, 0.046, 0.03]) * kh
    g["NOSE_L"] = np.array([0, 0.004, 0.115 + 0.11 * U]) * kh
    g["MOUTH_L"] = np.array([0, -0.032, 0.1 + 0.1 * U]) * kh
    g["TAILHEAD"] = np.array([0, jy(0.5), jz(-0.335)]) * k
    _y, _g = np.radians(-6), np.radians(28)
    g["EYE_GAZE"] = np.array([np.cos(_y) * np.sin(_g), -np.sin(_y), np.cos(_y) * np.cos(_g)])
    g["EYE_UP"] = np.array([np.sin(_y) * np.sin(_g), np.cos(_y), np.sin(_y) * np.cos(_g)])
    g["EYE_RIGHT"] = np.cross(g["EYE_UP"], g["EYE_GAZE"])
    lo = lambda a: a * k
    g["GRID"] = {
        "x": (lo(-0.2), lo(0.2), [(lo(-0.11), lo(0.11))]),
        "y": (lo(-0.015), lo(0.8 + 0.29 * (L - 1)), [(lo(-0.015), lo(0.07)), (lo(0.5 + 0.29 * (L - 1)), lo(0.8 + 0.29 * (L - 1)))]),
        "z": (lo(-0.48 * B), lo(0.47 * B + 0.12 + 0.11 * U), [(lo(0.36 * B), lo(0.47 * B + 0.12 + 0.11 * U)), (lo(-0.33 * B), lo(-0.27 * B)), (lo(0.19 * B), lo(0.26 * B))]),
    }
    g["STEP"] = (0.011 * 0.42 * k, 0.0045 * 0.42 * k)
    g["MUZZLE"] = g["NOSE_L"] + np.array([0, 0, 0.012 * kh])
    g["JAW"] = {"y": (-0.024 * kh, -0.034 * kh), "z": (0.05 * kh, 0.1 * kh), "w": (0.05 * kh, 0.04 * kh)}
    g["PREVIEW"] = {"span": 1.35 * k * max(B, L), "u0": 0.55 * k * B, "v0": 0.03 * k}
    g["PALETTE"] = {0: P["coat"], 1: P["saddle"], 2: P["white"], 3: P["nose"], 4: P["mouth"]}
    g["LANDMARKS_HEAD"] = {"eyeL": EYE_L, "earL": EAR_L}
    g["LANDMARKS_HEAD_WORLD"] = {"muzzle": NOSE_L, "mouth": MOUTH_L}
    g["LANDMARKS_WORLD"] = {"tailhead": TAILHEAD}


# ------------------------------------------------------------------ the sculpture
def head(p, cuts=True):
    k = KH
    q = fold(to_head(p)) / k  # sculpt at the base size
    u = U
    zm = 0.11 + 0.11 * u  # the nose tip
    d = ell(q, (0, 0.028, 0.055), (0.056, 0.047, 0.068))  # cranium: broad between the ears, flat-ish on top
    d = smin(d, ell(q, (0, 0.042, 0.045), (0.028, 0.026, 0.05)), 0.03)  # the crest along the top of the skull
    d = smin(d, ell(q, (0.042, 0.004, 0.075), (0.026, 0.03, 0.045)), 0.03)  # cheeks (zygomatic arches)
    d = smin(d, sph(q, (0.027, 0.04, 0.098), 0.017), 0.02)  # brow ridge over each eye
    # the muzzle: a blunt box-ish snout lower than the forehead, so the stop reads in profile
    md = PARAMS.get("mdepth", 1.0)
    mz = ell(q, (0, -0.006 - 0.01 * (md - 1), 0.08 + 0.085 * u), (0.034, 0.03 * md, 0.03 + 0.06 * u))
    wd = PARAMS.get("wedge", 0.0)
    if wd > 0:  # opt-in (2026-12): a long tapering wedge (narrower and shallower toward the nose), sloping nose bridge
        qw = q * np.array([1.0 + 0.25 * wd, 1.0, 1.0])
        mz = cone(qw, (0, -0.002 - 0.01 * (md - 1), 0.05), (0, -0.012 - 0.008 * (md - 1), zm - 0.014), 0.036 * md, 0.036 * md * (1 - 0.42 * wd))
    mz = smax(mz, q[..., 2] - (zm + 0.003), 0.012)  # flat in front
    d = smin(d, mz, 0.03)
    d = smin(d, ell(q, (0.02, -0.024 - 0.012 * (md - 1), 0.08 + 0.075 * u), (0.019, 0.02 * md, 0.03 + 0.05 * u)), 0.016)  # upper lips (flews)
    d = smin(d, ell(q, (0, -0.036 - 0.016 * (md - 1), 0.06 + 0.07 * u), (0.026, 0.015 * md, 0.035 + 0.05 * u)), 0.02)  # lower jaw
    d = smin(d, ell(q, (0, -0.03, 0.03), (0.04, 0.035, 0.045)), 0.035)  # jaw angle / throat
    d = smin(d, ell(q, (0, 0.006, zm - 0.008), (0.018, 0.016, 0.013)), 0.008)  # the nose leather
    # the eye: a lid mound blended into the brow, an almond opening along the gaze, room for the eyeball
    r = 0.0135
    c = q - EYE_L / k
    xe, ye, ze = c @ EYE_RIGHT, c @ EYE_UP, c @ EYE_GAZE
    mound = (np.sqrt((xe / (r * 1.45)) ** 2 + (ye / (r * 1.15)) ** 2 + ((ze + 0.002) / (r * 1.3)) ** 2) - 1) * r * 1.1
    d = smin(d, mound, r * 1.3)
    if not cuts:
        return d * k
    kk = np.sqrt((xe / (r * 0.95)) ** 2 + (ye / (r * 0.68)) ** 2)
    opening = np.maximum((kk - 1) * r * 0.5, 0.002 - ze)
    d = smax(d, -opening, 0.002)  # a rounded lid margin (a sharp one inks as a ring)
    d = smax(d, -sph(q, EYE_L / k, r + 0.0008), 0.0012)  # room for the eyeball
    d = smax(d, -ell(q, (0.008, 0.0, zm), (0.0052, 0.0034, 0.006)), 0.002)  # nostrils
    return d * k


def body(p):
    k = K
    q = fold(p) / k
    pp = p / k
    B, Cd = PARAMS["body"], CD
    up = 0.29 * (PARAMS["leg"] - 1)  # everything above the elbows rises with longer legs
    o = np.array([0, up, 0])
    Z = lambda z: z * B
    cw = PARAMS.get("cwidth", 1.0)
    d = ell(pp, o + (0, 0.4, Z(0.08)), (0.112 * Cd * cw, 0.135 * Cd, 0.2 * B))  # ribcage: deep, egg-shaped
    d = smin(d, ell(pp, o + (0, 0.34, Z(0.15)), (0.085 * Cd * cw, 0.075 * Cd, 0.12 * B)), 0.06)  # the keel of the chest
    d = smin(d, sph(pp, o + (0, 0.41, Z(0.26)), 0.068 * Cd), 0.05)  # the point of the chest
    d = smin(d, ell(pp, o + (0, 0.452, Z(-0.12)), (0.085 * cw, 0.078, 0.16 * B)), 0.06)  # loin: narrower, tucked up
    d = smin(d, ell(pp, o + (0, 0.462, Z(-0.25)), (0.094, 0.098, 0.095 * B)), 0.06)  # hindquarters / croup
    d = smin(d, cone(pp, o + (0, 0.525, Z(0.21)), o + (0, 0.515, Z(-0.3)), 0.048, 0.05), 0.05)  # topline
    d = smin(d, sph(pp, o + (0, 0.53, Z(0.2)), 0.052), 0.04)  # withers
    d = smin(d, ell(q, o + (0.085, 0.45, Z(0.205)), (0.035, 0.085, 0.065)), 0.04)  # shoulder blade
    d = smin(d, ell(q, o + (0.075, 0.385, Z(-0.25)), (0.055, 0.12, 0.09 * B)), 0.05)  # thigh
    d = smin(d, ell(q, o + (0.07, 0.31, Z(-0.215)), (0.04, 0.06, 0.06)), 0.04)  # stifle muscle (lower thigh)
    hj = J["head"] / k
    d = smin(d, cone(pp, o + (0, 0.435, Z(0.235)), hj + (0, -0.03, -0.035), 0.082 * Cd, 0.052), 0.05)  # neck
    d = smin(d, cone(pp, o + (0, 0.5, Z(-0.31)), o + (0, 0.505, Z(-0.345)), 0.032, 0.026), 0.02)  # tail root
    rf = PARAMS.get("ruff", 0.0)
    if rf > 0:  # a fur ruff: a thick collar round the neck that blends into the shoulders
        d = smin(d, cone(pp, o + (0, 0.46, Z(0.22)), hj + (0, -0.035, -0.06), 0.1 * rf + 0.06, 0.07 * rf + 0.045), 0.05)
        d = smin(d, ell(pp, (hj + o * 0) * np.array([1, 1, 1]) + (0, -0.05, -0.075), (0.075 * rf + 0.03, 0.08 * rf + 0.03, 0.05 * rf + 0.03)), 0.04)
    return d * k


def paws(p):
    k = K
    q = fold(p) / k
    d = 9.0
    lr = PARAMS.get("limb", 1.0)
    for kind, sc in (("F", 1.0 * lr), ("H", 0.93 * lr)):
        f = FEET[kind] / k
        pw = ell(q, (f[0], 0.019 * sc, f[2] - 0.004), (0.026 * sc, 0.021 * sc, 0.032 * sc))  # the paw
        for dx, dz in ((0.008, 0.024), (0.021, 0.018)):  # four toes: two middle, two outer (a little back)
            pw = smin(pw, sph(q, (f[0] + dx * sc, 0.012 * sc, f[2] + dz * sc), 0.0115 * sc), 0.006)
            pw = smin(pw, sph(q, (f[0] - dx * sc, 0.012 * sc, f[2] + dz * sc), 0.0115 * sc), 0.006)
        pw = smax(pw, -q[..., 1] + 0.0015, 0.003)  # flat sole
        d = np.minimum(d, pw)
    return d * k


def legs(p):
    k = K
    q = fold(p) / k
    lr = PARAMS.get("limb", 1.0)
    cone_, sph_, ell_ = globals()["cone"], globals()["sph"], globals()["ell"]
    cone = lambda q_, a, b, ra, rb: cone_(q_, a, b, ra * lr, rb * lr)  # noqa: E731
    sph = lambda q_, c, r: sph_(q_, c, r * lr)  # noqa: E731
    ell = lambda q_, c, r: ell_(q_, c, tuple(np.asarray(r) * lr))  # noqa: E731
    F = {i: J["FL" + i] / k for i in "1234"}
    H = {i: J["HL" + i] / k for i in "1234"}
    fF, fH = FEET["F"] / k, FEET["H"] / k
    # front: upper arm (mostly inside the chest), forearm with its muscle, wrist, pastern
    fl = cone(q, F["1"], F["2"], 0.05, 0.038)
    fl = smin(fl, cone(q, F["2"], F["3"], 0.029, 0.018), 0.02)
    fl = smin(fl, ell(q, F["2"] * 0.65 + F["3"] * 0.35 + (0.002, 0, 0.004), (0.029, 0.065, 0.031)), 0.02)  # forearm muscle
    fl = smin(fl, sph(q, F["2"] + (0, 0, -0.012), 0.024), 0.02)  # elbow
    fl = smin(fl, sph(q, F["3"], 0.0195), 0.012)  # wrist
    fl = smin(fl, cone(q, F["3"], F["4"], 0.0175, 0.0185), 0.01)  # pastern
    fl = smin(fl, cone(q, F["4"], fF + (0, 0.018, -0.006), 0.019, 0.022), 0.012)
    # hind: gaskin (second thigh), hock, its point, the long rear pastern (metatarsus)
    hl = sph(q, H["2"], 0.03)  # stifle
    hl = smin(hl, cone(q, H["2"], H["3"], 0.036, 0.018), 0.025)
    hl = smin(hl, ell(q, H["2"] * 0.6 + H["3"] * 0.4 + (0, 0.01, -0.012), (0.028, 0.06, 0.034)), 0.02)  # gaskin muscle
    hl = smin(hl, sph(q, H["3"], 0.019), 0.012)  # hock
    hl = smin(hl, sph(q, H["3"] + (0, 0.004, -0.016), 0.014), 0.01)  # point of the hock
    hl = smin(hl, cone(q, H["3"], H["4"], 0.016, 0.0175), 0.01)  # metatarsus
    hl = smin(hl, cone(q, H["4"], fH + (0, 0.017, -0.006), 0.018, 0.021), 0.012)
    return np.minimum(fl, hl) * k


def sdf(p):
    d = body(p)
    d = smin(d, head(p), 0.035 * K)
    d = smin(d, legs(p), 0.035 * K)
    d = smin(d, paws(p), 0.01 * K)
    return d


# ------------------------------------------------------------------ painted regions (negative = inside the region)
def f_saddle(p):
    """a darker saddle along the back and the top of the neck, its lower edge broken by noise"""
    k = K
    pp = p / k
    up = 0.29 * (PARAMS["leg"] - 1)
    n = vnoise(pp, 9.0, 1) * 0.02 + vnoise(pp, 23.0, 2) * 0.008
    edge = (0.47 + up) - pp[..., 1] + n + 0.03 * sstep(0.1, -0.2, pp[..., 2])  # above this height
    if PARAMS.get("capHead"):  # the top of the head and the muzzle bridge too (above the eye line)
        q = to_head(p) / KH
        cap = (-0.004 - q[..., 1]) + vnoise(pp, 15.0, 6) * 0.006
        edge = np.minimum(edge, np.maximum(cap, -0.01 - q[..., 2] * 0 + (pp[..., 2] < 0.3 * PARAMS["body"]) * 9.0))
        return edge * k
    edge = np.maximum(edge, pp[..., 2] - 0.36 * PARAMS["body"])  # not on the head
    return edge * k


def f_white(p):
    """a white chest and throat, a blaze down the face onto the muzzle, white socks"""
    if not PARAMS["blaze"] and not PARAMS["socks"]:
        return np.full(p.shape[:-1], 9.0)
    k = K
    pp = p / k
    up = 0.29 * (PARAMS["leg"] - 1)
    n = vnoise(pp, 12.0, 3) * 0.012
    d = np.full(p.shape[:-1], 9.0)
    if PARAMS["blaze"]:
        chest = ell(pp, (0, 0.36 + up, 0.24 * PARAMS["body"]), (0.07, 0.14, 0.09)) + n  # chest and throat bib
        throat = cone(pp, (0, 0.4 + up, 0.27 * PARAMS["body"]), J["head"] / k + (0, -0.05, 0.02), 0.045, 0.03) + n
        q = to_head(p) / KH
        blaze = np.maximum(np.abs(q[..., 0]) - (0.008 + 0.022 * sstep(0.06, 0.12, q[..., 2])), 0.05 - q[..., 2])
        blaze = np.maximum(blaze, -(q[..., 1] + 0.01))  # on the top of the face
        muzz = ell(q, (0, -0.02, 0.11 + 0.09 * U), (0.04, 0.04, 0.05 + 0.04 * U)) + n * 0.5  # the muzzle and chin
        if PARAMS.get("face") == "mask":  # no stripe; pale lips, chin and cheeks below the eye line
            blaze = np.full(p.shape[:-1], 9.0)
            muzz = np.maximum(ell(q, (0, -0.012, 0.07 + 0.07 * U), (0.075, 0.055, 0.1 + 0.07 * U)) + n * 0.5, q[..., 1] - 0.004 + 0.014 * sstep(0.08, 0.2, q[..., 2]))
        d = np.minimum(np.minimum(chest, throat), np.minimum(blaze + n * 0.5, muzz))
    if PARAMS["socks"]:
        d = np.minimum(d, pp[..., 1] - PARAMS["socks"] + vnoise(pp, 30.0, 4) * 0.008)
    return d * k


def f_nose(p):
    q = to_head(p) / KH
    zm = 0.11 + 0.11 * U
    return ell(q, (0, 0.006, zm - 0.006), (0.0205, 0.018, 0.016)) * KH


def f_mouth(p):
    """the lip line: a dark line along the muzzle's side where the upper lip meets the jaw, drooping to the corner"""
    q = fold(to_head(p)) / KH
    zm = 0.11 + 0.11 * U
    yl = -0.03 - 0.005 * sstep(zm - 0.03, 0.1, q[..., 2])
    d = np.abs(q[..., 1] - yl) - 0.0016 * (1 - 0.6 * sstep(zm - 0.03, 0.1, q[..., 2]))
    d = np.maximum(d, 0.1 + 0.02 * (U - 1) - q[..., 2])  # back to the corner of the mouth (under the eye) only
    d = np.maximum(d, head(p) / KH - 0.004)  # on the muzzle surface
    return d * KH


REGIONS = [(1, f_saddle), (2, f_white), (3, f_nose), (4, f_mouth)]
EYE = {"r": 0.0135, "ball": "#2a1a12", "iris": "#6b4426", "irisCap": 0.78, "pupil": "round", "pupilW": 0.42, "pupilH": 0.42,
       "sclera": "#efe6dc", "lid": "#5a3a22", "yaw": 28, "pitch": -6}
PARTS = {
    "eye": EYE,
    "ear": {"shape": "flop", "len": 0.12, "width": 0.044, "outer": PARAMS["saddle"], "inner": "#8a5a3c", "rim": PARAMS["saddle"],
            "fringe": PARAMS["saddle"], "twist": 0.25, "yaw": 6, "roll": -82},
    "tail": {"style": "brush", "len": 0.3, "r0": 0.027, "r1": 0.009, "tuft": 0.0, "color": PARAMS["coat"], "tip": PARAMS["white"],
             "tipFrom": 0.85, "droop": 0.0, "dir": [0, 0.12, -1], "curl": 0.22},
}


def carry(V):
    return {}


build(PARAMS)
PARTS["eye"]["r"] = EYE_R
for _k in ("len", "width"):
    PARTS["ear"][_k] *= KH
