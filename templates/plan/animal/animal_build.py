"""The animal kit's builder: turns a species file (species/<name>.py) into ONE seamless sculpted, painted, skinned body
for src/inkbeat/animal/Animal.tsx.

    python animal_build.py <species> <out dir> [--quick]   -> <species>.bin + <species>.json + preview_*.png

How: the species' signed-distance sculpture is meshed with surface nets on a grid that is finer where the detail is
(the head and the feet), projected onto the exact surface, its painted regions are cut INTO the mesh exactly along
their edges (crisp colour edges, no texture), and it gets smooth skin weights for the shared 23-bone quadruped rig
(root, pelvis, spine, chest, neck, neck2, head, jaw, 4 bones per leg). Faces are wound outward (checked by volume).

A species file provides (see species/cow.py and species/dog.py): NAME, J (joints), FEET, HEAD (HeadFrame), sdf(p),
head(p), REGIONS, PALETTE, GRID, STEP, MUZZLE, JAW, PREVIEW, LANDMARKS_*, PARTS; optional bone_masks(V, BONES) and
carry(V). Without bone_masks, generic masks are derived from the joints (good for any standard quadruped).
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from sdf import sstep  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith("--")]
if len(args) < 2:
    sys.exit(__doc__)
QUICK = "--quick" in sys.argv
_spec = importlib.util.spec_from_file_location("species", HERE / "species" / f"{args[0]}.py")
S = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(S)
OUT = Path(args[1])
HC, HF = S.STEP
if QUICK:
    HF = HC
sdf = S.sdf
J = S.J
FEET = S.FEET
HEAD = S.HEAD
SIZE = float(J["neck"][1] + J["chest"][1]) / (1.12 + 1.24)  # 1 = cow scale: generic masks and blurs scale with it

# ------------------------------------------------------------------ surface nets on a rectilinear grid
def axis(lo, hi, bands):
    """grid coordinates: fine steps inside the bands, coarse elsewhere"""
    xs = [lo]
    x = lo
    while x < hi:
        fine = any(a <= x < b for a, b in bands)
        x = x + (HF if fine else HC)
        xs.append(x)
    return np.array(xs)


def mesh_sdf():
    xs, ys, zs = (axis(*S.GRID[k]) for k in "xyz")
    n = np.array([len(xs), len(ys), len(zs)])
    G = np.empty(tuple(n), np.float32)
    YZ = np.stack(np.meshgrid(ys, zs, indexing="ij"), -1)
    for i, x in enumerate(xs):
        P = np.concatenate([np.full(YZ.shape[:-1] + (1,), x), YZ], -1)
        G[i] = sdf(P)
    print("grid", n, f"{n.prod() / 1e6:.1f}M points")
    inside = G < 0
    corners = np.array([(dx, dy, dz) for dx in (0, 1) for dy in (0, 1) for dz in (0, 1)])
    c = [G[dx:n[0] - 1 + dx, dy:n[1] - 1 + dy, dz:n[2] - 1 + dz] for dx, dy, dz in corners]
    neg = np.zeros(c[0].shape, np.int8)
    for v in c:
        neg += v < 0
    mixed = (neg > 0) & (neg < 8)
    del neg
    idx = np.full(mixed.shape, -1, np.int64)
    cells = np.argwhere(mixed)
    idx[mixed] = np.arange(len(cells))
    edges = [(a, b) for a in range(8) for b in range(a + 1, 8) if np.abs(corners[a] - corners[b]).sum() == 1]
    vals = np.stack([v[mixed] for v in c], -1)
    del c
    acc = np.zeros((len(cells), 3))
    cnt = np.zeros(len(cells))
    for a, b in edges:
        va, vb = vals[:, a], vals[:, b]
        s = (va < 0) != (vb < 0)
        t = va / (va - vb + 1e-12)
        pt = corners[a] + (corners[b] - corners[a]) * t[:, None]
        acc[s] += pt[s]
        cnt[s] += 1
    f = acc / cnt[:, None]  # fractional position inside the cell
    i, j, k = cells.T
    V = np.stack([xs[i] + f[:, 0] * (xs[i + 1] - xs[i]), ys[j] + f[:, 1] * (ys[j + 1] - ys[j]), zs[k] + f[:, 2] * (zs[k + 1] - zs[k])], -1)
    F = []
    for ax in range(3):
        a1, a2 = [k for k in range(3) if k != ax]
        sl0 = [slice(None)] * 3
        sl1 = [slice(None)] * 3
        sl0[ax] = slice(0, n[ax] - 1)
        sl1[ax] = slice(1, n[ax])
        e = inside[tuple(sl0)] != inside[tuple(sl1)]
        pts = np.argwhere(e)
        pts = pts[(pts[:, a1] > 0) & (pts[:, a2] > 0) & (pts[:, a1] < n[a1] - 1) & (pts[:, a2] < n[a2] - 1)]
        flip = inside[tuple(pts.T)]

        def cell(o1, o2):
            q = pts.copy()
            q[:, a1] -= o1
            q[:, a2] -= o2
            return idx[tuple(q.T)]

        quad = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], -1)
        if ax == 1:
            flip = ~flip
        quad[flip] = quad[flip][:, ::-1]
        F.append(np.concatenate([quad[:, [0, 1, 2]], quad[:, [0, 2, 3]]]))
    F = np.concatenate(F)
    F = F[(F >= 0).all(1)]
    return V, F


def grad(p, e=0.0008):
    g = np.stack([sdf(p + d) - sdf(p - d) for d in np.eye(3) * e], -1)
    return g / (np.linalg.norm(g, axis=-1, keepdims=True) + 1e-12)


def project(V, it=4):
    for _ in range(it):
        V = V - sdf(V)[:, None] * grad(V)
    return V


# ------------------------------------------------------------------ cut the mesh along a region's edge
def split(V, F, region, fv, rid):
    """cut every triangle a region edge (fv = 0) crosses, so the colour changes exactly on the edge. Edge vertices are
    duplicated, one copy per side; the outside copy keeps the triangle's old region."""
    side = fv < 0
    newV, newR = [], []
    cache = {}
    base = len(V)

    def cut(a, b, inside_copy, old):
        key = (min(a, b), max(a, b), inside_copy)
        if key not in cache:
            t = min(0.92, max(0.08, fv[a] / (fv[a] - fv[b])))  # no needle slivers (they flip when the skin bends)
            newV.append(V[a] + (V[b] - V[a]) * t)
            newR.append(rid if inside_copy else old)
            cache[key] = base + len(newV) - 1
        return cache[key]

    s = side[F]
    mixed = s.any(1) & ~s.all(1)
    out = [F[~mixed]]
    extra = []
    for tri, st in zip(F[mixed], s[mixed]):
        lone = int(np.where(st != (st.sum() >= 2))[0][0])
        a, b, c = tri[lone], tri[(lone + 1) % 3], tri[(lone + 2) % 3]
        la = bool(side[a])
        old = int(region[b]) if la else int(region[a])
        ab_a, ac_a = cut(a, b, la, old), cut(a, c, la, old)
        ab_o, ac_o = cut(a, b, not la, old), cut(a, c, not la, old)
        extra += [(a, ab_a, ac_a), (ab_o, b, c), (ab_o, c, ac_o)]
    if extra:
        out.append(np.array(extra))
    V = np.concatenate([V, np.array(newV).reshape(-1, 3)])
    region = np.concatenate([np.where(side, rid, region), np.array(newR, np.int8)])
    return V, np.concatenate(out), region.astype(np.int8)



# ------------------------------------------------------------------ skin weights
BONES = ["root", "pelvis", "spine", "chest", "neck", "neck2", "head", "jaw",
         "FL1", "FL2", "FL3", "FL4", "FR1", "FR2", "FR3", "FR4",
         "HL1", "HL2", "HL3", "HL4", "HR1", "HR2", "HR3", "HR4"]
PARENT = {"root": None, "pelvis": "root", "spine": "pelvis", "chest": "spine", "neck": "chest", "neck2": "neck", "head": "neck2", "jaw": "head"}
for s_ in "LR":
    PARENT.update({f"F{s_}1": "chest", f"F{s_}2": f"F{s_}1", f"F{s_}3": f"F{s_}2", f"F{s_}4": f"F{s_}3",
                   f"H{s_}1": "pelvis", f"H{s_}2": f"H{s_}1", f"H{s_}3": f"H{s_}2", f"H{s_}4": f"H{s_}3"})


def seg_dist(p, a, b):
    ba = b - a
    h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * ba, axis=-1)


def generic_masks(V, BONES):
    """bone masks from the joints alone (the cow's hand-tuned numbers, re-expressed relative to its joints and scaled
    by SIZE): the neck skin starts at the shoulder, lower leg bones take only their leg column, the upper arm barely
    moves the chest skin, the thigh takes only the round behind the stifle"""
    s = SIZE
    sx = {"L": 1, "R": -1}
    ax_ = np.abs(V[:, 0])
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    ch, nk, n2 = J["chest"], J["neck"], J["neck2"]
    F1, F2, H1, H2 = J["FL1"], J["FL2"], J["HL1"], J["HL2"]
    M = np.ones((len(V), len(BONES)))
    for i, b in enumerate(BONES):
        if b in ("root", "jaw"):
            M[:, i] = 0
        elif b == "neck":
            M[:, i] = sstep(ch[2] - 0.06 * s, nk[2], z)
        elif b == "neck2":
            d = n2[2] - nk[2]
            M[:, i] = sstep(nk[2] + 0.2 * d, nk[2] + 0.77 * d, z)
        elif b[0] in "FH" and b[1] in "LR":
            m = sstep(0.0, 0.03 * s, x * sx[b[1]])
            if b[2] in "234":
                # the lower leg bones take the skin near THEIR leg's column (measured from the leg's own bones, so
                # thin legs keep their inner side: an |x| threshold left a dog's inner hock skin behind on a swing),
                # and only below the body
                side = np.array([sx[b[1]], 1, 1])
                ch = [J[f"{b[0]}{b[1]}{i}"] for i in "234"] + [FEET[b[0]] * side]
                dl = np.min([seg_dist(V, ch[i], ch[i + 1]) for i in range(3)], axis=0)
                m = m * sstep(0.13 * s, 0.09 * s, dl)
                if b[0] == "F":
                    m = m * sstep(F2[1] + 0.15 * s, F2[1] + 0.05 * s, y) * sstep(F2[2] - 0.2 * s, F2[2] - 0.1 * s, z)
                else:
                    m = m * sstep(H2[1] + 0.16 * s, H2[1] + 0.06 * s, y) * sstep(H2[2] + 0.08 * s, H2[2] - 0.02 * s, z)
            elif b[0] == "F":
                m = m * 0.15
            else:
                m = m * 0.6 * sstep(H1[2] + 0.36 * s, H1[2] + 0.08 * s, z) * sstep(0.06 * s, 0.13 * s, ax_) * sstep(H1[1] + 0.18 * s, H1[1], y)
            M[:, i] = m
    return M


bone_masks = getattr(S, "bone_masks", generic_masks)
def blur_weights(V, W, h=0.02, sigma=2.2):
    """average the weights in space: splat to a 2 cm grid, Gaussian-blur (sigma in cells), sample back trilinearly.
    Resolution-independent, so fine and coarse parts of the mesh bend alike."""
    lo = V.min(0) - 6 * h
    u = (V - lo) / h
    idx = np.floor(u).astype(np.int64)
    shape = tuple(idx.max(0) + 7)
    flat = np.ravel_multi_index(idx.T, shape)
    ncell = int(np.prod(shape))
    R = int(np.ceil(3 * sigma))
    k = np.exp(-0.5 * (np.arange(-R, R + 1) / sigma) ** 2).astype(np.float32)
    k /= k.sum()

    def blur3(a):
        for ax in range(3):
            pad = [(0, 0)] * 3
            pad[ax] = (R, R)
            p = np.pad(a, pad)
            out = np.zeros_like(a)
            n = a.shape[ax]
            for j in range(2 * R + 1):
                out += k[j] * np.take(p, np.arange(j, j + n), axis=ax)
            a = out
        return a

    cnt = blur3(np.bincount(flat, minlength=ncell).astype(np.float32).reshape(shape))
    c = u - 0.5
    i0 = np.floor(c).astype(np.int64)
    f = (c - i0).astype(np.float32)
    out = np.zeros_like(W)
    for b in range(W.shape[1]):
        if not W[:, b].any():
            continue
        s = blur3(np.bincount(flat, weights=W[:, b], minlength=ncell).astype(np.float32).reshape(shape))
        avg = s / (cnt + 1e-6)
        acc = np.zeros(len(V), np.float32)
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    wt = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                    acc += wt * avg[i0[:, 0] + dx, i0[:, 1] + dy, i0[:, 2] + dz]
        out[:, b] = acc
    return out




def weights(V, F):
    sx = {"L": 1, "R": -1}
    muz = HEAD.from_head(S.MUZZLE)
    segs = {
        "pelvis": (J["pelvis"] + (0, 0, -0.38 * SIZE), J["spine"]),
        "spine": (J["spine"], J["chest"]),
        "chest": (J["chest"], J["neck"] + (0, 0, -0.04 * SIZE)),
        "neck": (J["neck"], J["neck2"]),
        "neck2": (J["neck2"], J["head"]),
        "head": (J["head"], muz),
    }
    for s in "LR":
        f = np.array([sx[s], 1, 1])
        for kind in "FH":
            ch = [J[f"{kind}{s}{i}"] for i in "1234"] + [FEET[kind] * f]
            for i in range(4):
                segs[f"{kind}{s}{i + 1}"] = (ch[i], ch[i + 1])
    M = bone_masks(V, BONES)
    W = np.zeros((len(V), len(BONES)))
    for i, b in enumerate(BONES):
        if b in ("root", "jaw"):
            continue
        d = seg_dist(V, *segs[b])
        W[:, i] = M[:, i] / (d ** 4 + 1e-7)
    W /= W.sum(1, keepdims=True) + 1e-12
    carried = S.carry(V) if hasattr(S, "carry") else {}

    def carry_rule(W):  # skin carried by one bone alone (the cow's udder by the pelvis)
        for b, m in carried.items():
            W = W * (1 - m)[:, None]
            W[:, BONES.index(b)] += m
        return W

    W = carry_rule(W)
    # smooth in SPACE (sharp weight changes crease and fold the skin when a joint bends), then re-apply the masks
    Wb = blur_weights(V, W, h=0.02 * min(1.0, SIZE ** 0.5)) * M
    sb = Wb.sum(1)
    ok = sb > 1e-4
    print("blurred weights: rows kept", int(ok.sum()), "of", len(V))
    W[ok] = Wb[ok] / sb[ok, None]
    W = carry_rule(W)
    # smooth on the WELDED graph (an edge vertex has one copy per colour; both must deform identically)
    key = np.round(V * 1e6).astype(np.int64)
    _, canon, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    nU = len(canon)
    Wc = np.zeros((nU, len(BONES)))
    np.add.at(Wc, inv, W)
    cntc = np.bincount(inv, minlength=nU)[:, None]
    Wc /= cntc
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    E = inv[E]
    E = E[E[:, 0] != E[:, 1]]
    deg = np.bincount(E[:, 0], minlength=nU) + np.bincount(E[:, 1], minlength=nU)
    for _ in range(4):
        Sm = np.zeros_like(Wc)
        for b in range(Wc.shape[1]):
            if Wc[:, b].any():
                Sm[:, b] = np.bincount(E[:, 0], weights=Wc[E[:, 1], b], minlength=nU) + np.bincount(E[:, 1], weights=Wc[E[:, 0], b], minlength=nU)
        Wc = 0.5 * Wc + 0.5 * Sm / np.maximum(deg, 1)[:, None]
    W = Wc[inv]
    # the head is rigid in front of the poll; the lower jaw is cut at the mouth line (soft masks only: a hard one gives
    # neighbouring vertices different bones, and they pop out as ink dots on a bend)
    q = HEAD.to_head(V)
    hz = sstep(0.0, 0.1 * SIZE, q[:, 2]) * sstep(0.05 * SIZE, 0.01 * SIZE, S.head(V))
    jw = S.JAW
    jaw = sstep(*jw["y"], q[:, 1]) * sstep(*jw["z"], q[:, 2]) * sstep(*jw["w"], np.abs(q[:, 0])) * hz
    ih, ij = BONES.index("head"), BONES.index("jaw")
    W = W * (1 - hz)[:, None]
    W[:, ih] += hz * (1 - jaw)
    W[:, ij] += hz * jaw
    # keep 4 bones CONTINUOUSLY: subtract the 5th-largest weight from all, so a bone fades to 0 exactly where it
    # would drop out of the top 4 (a hard top-4 cut jumps there: dots on the flank when a leg swings)
    w5 = -np.sort(-W, 1)[:, 4]
    W = np.maximum(W - w5[:, None], 0)
    top = np.argsort(-W, 1)[:, :4]
    tw = np.take_along_axis(W, top, 1)
    tw /= tw.sum(1, keepdims=True) + 1e-12
    return top.astype(np.uint8), np.round(tw * 65535).astype(np.uint16)


# ------------------------------------------------------------------ quick orthographic checks (vertex splats)
def preview(V, N, C, name):
    Sz = 1000
    pv = S.PREVIEW
    sc = Sz / pv["span"]
    if name == "side":  # its left side: looking along -x, head to the right
        u, v, w, L = V[:, 2], V[:, 1], V[:, 0], np.array([0.5, 0.75, 0.4])
    elif name == "front":
        u, v, w, L = -V[:, 0], V[:, 1], V[:, 2], np.array([0.3, 0.75, 0.6])
    elif name == "back":
        u, v, w, L = V[:, 0], V[:, 1], -V[:, 2], np.array([0.3, 0.75, -0.6])
    else:  # top, head to the right
        u, v, w, L = V[:, 2], -V[:, 0] + pv["span"] * 0.45, V[:, 1], np.array([0.3, 0.9, 0.3])
    L = L / np.linalg.norm(L)
    X = ((u + pv["u0"]) * sc).astype(int)
    Y = (Sz - (v + pv["v0"]) * sc).astype(int)
    sh = 0.4 + 0.6 * np.clip(N @ L, 0, 1)
    col = np.clip(C * sh[:, None] * 255, 0, 255).astype(np.uint8)
    o = np.argsort(w)
    img = np.full((Sz, Sz, 3), 236, np.uint8)
    for dx in (0, 1):
        for dy in (0, 1):
            xx, yy = np.clip(X[o] + dx, 0, Sz - 1), np.clip(Y[o] + dy, 0, Sz - 1)
            img[yy, xx] = col[o]
    Image.fromarray(img).save(OUT / f"preview_{name}.png")


def hex2rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    V, F = mesh_sdf()
    V = project(V)
    print("surface nets:", len(V), "verts", len(F), "tris")
    region = np.zeros(len(V), np.int8)
    for rid, fn in S.REGIONS:
        V, F, region = split(V, F, region, fn(V), rid)
    N = grad(V)
    print("after cuts:", len(V), "verts", len(F), "tris")
    si, sw = weights(V, F)
    # three.js draws counter-clockwise triangles (seen from outside) as front faces; surface nets come out wound
    # INWARD and the material culls back faces (the near skin vanished, the far wall's inside showed). Wind outward.
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    vol = np.einsum("ij,ij->i", V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])).sum() / 6
    if vol < 0:
        F = F[:, [0, 2, 1]]
        fn = -fn
    agree = ((fn * N[F].sum(1)).sum(1) > 0).mean()
    print(f"winding: outward (volume {abs(vol):.3f} m^3), {agree * 100:.2f}% of faces agree with the normals")
    if agree < 0.99:
        print("WARNING: under 99% of faces agree with the normals: check the sculpture for thin or inverted parts")
    # binary, 4-byte arrays first: positions f32x3, normals f32x3, indices u32x3, weights u16x4, bones u8x4, region u8
    parts = [V.astype(np.float32), N.astype(np.float32), F.astype(np.uint32), sw, si, region.astype(np.uint8)]
    off, blob = [], b""
    for a in parts:
        off.append(len(blob))
        blob += a.tobytes()
    (OUT / f"{S.NAME}.bin").write_bytes(blob)
    tl = lambda v: [x.tolist() for x in v] if isinstance(v, list) else np.asarray(v).tolist()
    lo, hi = V.min(0), V.max(0)
    hdr = {
        "species": S.NAME, "verts": int(len(V)), "tris": int(len(F)), "offsets": off,
        "bones": [{"name": b, "parent": PARENT[b], "pos": J[b].tolist()} for b in BONES],
        "palette": [S.PALETTE[i] for i in range(len(S.PALETTE))],
        "head": {"origin": HEAD.origin.tolist(), "pitch": float(HEAD.pitch)},
        "footF": FEET["F"].tolist(), "footH": FEET["H"].tolist(),
        "bounds": [lo.tolist(), hi.tolist()],
        "headLocal": {k: tl(v) for k, v in S.LANDMARKS_HEAD.items()},
        "headWorld": {k: HEAD.from_head(v).tolist() for k, v in S.LANDMARKS_HEAD_WORLD.items()},
        "world": {k: tl(v) for k, v in S.LANDMARKS_WORLD.items()},
        "parts": S.PARTS,
    }
    (OUT / f"{S.NAME}.json").write_text(json.dumps(hdr, indent=1))
    print(f"wrote {OUT / (S.NAME + '.bin')} ({len(blob) / 1e6:.1f} MB)")
    C = np.array([hex2rgb(S.PALETTE[int(r)]) for r in range(len(S.PALETTE))])[region]
    for v in ("side", "front", "back", "top"):
        preview(V, N, C, v)


if __name__ == "__main__":
    main()
