"""Shared building blocks for the animal kit: SDF primitives, smooth blends, deterministic value noise, and the head
frame. Every species file in species/ sculpts its body from these; animal_build.py meshes it.
Units are metres; the animal faces +z, +x is ITS LEFT, y up, the ground at y = 0."""
import numpy as np


# ------------------------------------------------------------------ SDF primitives (vectorised over (..., 3) arrays)
def ell(p, c, r):
    """approximate ellipsoid distance (Inigo Quilez's bound)"""
    q = (p - np.asarray(c, float)) / np.asarray(r, float)
    k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm(q / np.asarray(r, float), axis=-1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)


def cone(p, a, b, ra, rb):
    """round cone: a capsule with radius ra at a and rb at b"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    ba = b - a
    pa = p - a
    h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)


def sph(p, c, r):
    return np.linalg.norm(p - np.asarray(c, float), axis=-1) - r


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def fold(p):
    """|x|: bilateral parts are modelled once, on her left (+x)"""
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ value noise (deterministic)
def _hash(ix, iy, iz, s):
    h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + s * 1442695041) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return (h & 0xFFFF) / 65535.0


def vnoise(p, f, s=0):
    q = p * f
    i = np.floor(q).astype(np.int64)
    t = q - i
    t = t * t * (3 - 2 * t)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (t[..., 0] if dx else 1 - t[..., 0]) * (t[..., 1] if dy else 1 - t[..., 1]) * (t[..., 2] if dz else 1 - t[..., 2])
                out = out + w * _hash(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, s)
    return out * 2 - 1


class HeadFrame:
    """the head is modelled in its own frame: local +z down the face to the muzzle, +y out of the forehead, +x its
    left. origin = the atlas (just behind the poll); pitch = how far the face points down from horizontal (deg)."""

    def __init__(self, origin, pitch_deg):
        self.origin = np.asarray(origin, float)
        self.pitch = np.radians(pitch_deg)
        self.fwd = np.array([0, -np.sin(self.pitch), np.cos(self.pitch)])
        self.up = np.array([0, np.cos(self.pitch), np.sin(self.pitch)])

    def to_head(self, p):
        d = p - self.origin
        return np.stack([d[..., 0], d @ self.up, d @ self.fwd], -1)

    def from_head(self, q):
        q = np.asarray(q, float)
        return self.origin + q[..., 0:1] * np.array([1, 0, 0]) + q[..., 1:2] * self.up + q[..., 2:3] * self.fwd


def mirror_legs(J):
    """J has the left legs (FL1..4, HL1..4); add the mirrored right legs and turn every joint into an array"""
    for k in list(J):
        if k[0] in "FH" and k[1] == "L":
            x, y, z = J[k]
            J[k[0] + "R" + k[2]] = (-x, y, z)
    return {k: np.array(v, float) for k, v in J.items()}
