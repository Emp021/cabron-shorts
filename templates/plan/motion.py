"""Real human movement for our characters, from studio recordings (BVH).
  python plan/motion.py find "slip|fall"                 search the 2,435 CMU recordings (free for commercial use, tools/mocap/cmu)
  python plan/motion.py get 90_17                        fetch one (0.2-4 MB)
  python plan/motion.py make 90_17 banana [--from 0.5 --to 4.2] [--turn 0]     -> src/inkbeat/mocap/banana.ts   (30 poses a second, about 6 KB a second)
In a Short:  const slip = motionOf(BANANA);  rig: slip(t - T_SLIP, { speed: 1.1 })        see src/inkbeat/char/motion.ts
Any other BVH with the usual joint names works too: give its path instead of the number."""
import json, math, os, re, sys, urllib.request
from pathlib import Path
import numpy as np
D = Path(os.environ.get("INK_MOCAP", Path.home() / "tools/mocap/cmu")); URL = "https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/{:03d}/{}.bvh"
def rot(ax, a):
    c, s = np.cos(a), np.sin(a); o, z = np.ones_like(a), np.zeros_like(a)
    return np.stack({"X": [o, z, z, z, c, -s, z, s, c], "Y": [c, z, s, z, o, z, -s, z, c], "Z": [c, -s, z, s, c, z, z, z, o]}[ax], -1).reshape(-1, 3, 3)
def read(path):
    """positions {joint: (n,3)} and world rotations {joint: (n,3,3)}, frames a second"""
    T = Path(path).read_text(encoding="latin1").split(); i = 0; J, st = [], []
    while T[i] != "MOTION":
        t = T[i]
        if t in ("ROOT", "JOINT"): J.append({"n": T[i + 1], "p": st[-1] if st else None, "o": None, "c": []}); st.append(len(J) - 1); i += 3; continue
        if t == "End": st.append(None); i += 3; continue
        if t == "OFFSET":
            if st[-1] is not None: J[st[-1]]["o"] = np.array([float(x) for x in T[i + 1:i + 4]])
            i += 4; continue
        if t == "CHANNELS": k = int(T[i + 1]); J[st[-1]]["c"] = T[i + 2:i + 2 + k]; i += 2 + k; continue
        if t == "}": st.pop()
        i += 1
    n = int(T[T.index("Frames:", i) + 1]); q = T.index("Time:", i); dt = float(T[q + 1]); M = np.array(T[q + 2:], float); M = M[:n * (len(M) // n)].reshape(n, -1); P, R, k = {}, {}, 0
    for j in J:
        off = np.tile(j["o"], (n, 1)); r = np.tile(np.eye(3), (n, 1, 1)); pos = []
        for c in j["c"]:
            v = M[:, k]; k += 1
            if c.endswith("position"): pos.append(v)
            else: r = r @ rot(c[0], np.radians(v))
        if pos: off = off + np.stack(pos, 1)
        if j["p"] is None: P[j["n"]], R[j["n"]] = off, r
        else: a = J[j["p"]]["n"]; P[j["n"]] = P[a] + np.einsum("nij,nj->ni", R[a], off); R[j["n"]] = R[a] @ r
    return P, R, 1 / dt
unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def frame(x, y):
    """rotation whose x axis is x and whose y axis is as close to y as it can be"""
    x = unit(x); z = unit(np.cross(x, y)); return np.stack([x, np.cross(z, x), z], -1)
def quat(R):
    out = np.zeros((len(R), 4))
    for n, m in enumerate(R):
        t = np.trace(m)
        if t > 0: s = math.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
        else: i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(max(1e-12, 1 + m[i, i] - m[j, j] - m[k, k])) * 2; q = [0] * 4; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
        out[n] = q if n == 0 or np.dot(q, out[n - 1]) >= 0 else [-x for x in q]
    return out
def smooth(v, s):
    k = int(s * 3) + 1; w = np.exp(-0.5 * (np.arange(-k, k + 1) / s) ** 2); w /= w.sum(); p = np.pad(v, ((k, k), (0, 0)), mode="edge"); return np.stack([np.convolve(p[:, i], w, "valid") for i in range(v.shape[1])], 1)
def side(off, dflt, size):
    """which way an elbow or knee points. On a nearly straight limb that is noise: there the usual side takes over, and changes take time"""
    return unit(smooth(off / size + dflt * 0.07, 2.0) + 1e-9)
def plant(f, yaw, high, still=0.010):
    """a foot on the floor stands still: every stretch of contact gets one place, eased in and out"""
    v = np.r_[0, np.hypot(*np.diff(f[:, [0, 2]], axis=0).T)]; on = (f[:, 1] < high) & (v < still); out, y, runs, i = f.copy(), yaw.copy(), [], 0
    while i < len(on):
        if not on[i]: i += 1; continue
        j = i
        while j + 1 < len(on) and on[j + 1] and np.hypot(*(f[j + 1, [0, 2]] - f[i, [0, 2]])) < 0.10: j += 1
        if j - i >= 3: runs.append((i, j))
        i = j + 1
    d, dy, w = np.zeros((len(f), 2)), np.zeros(len(f)), np.zeros(len(f))
    for a, b in runs: m = np.median(f[a:b + 1][:, [0, 2]], axis=0); d[a:b + 1] = m - f[a:b + 1][:, [0, 2]]; dy[a:b + 1] = np.median(yaw[a:b + 1]) - yaw[a:b + 1]; w[a:b + 1] = 1
    known = np.flatnonzero(w)
    for n in np.flatnonzero(w == 0):   # between contacts the correction travels with the step
        a, b = known[known < n], known[known > n]; A, B = (a[-1] if len(a) else None), (b[0] if len(b) else None)
        if A is not None and B is not None: u = (n - A) / (B - A); u = u * u * (3 - 2 * u); d[n], dy[n] = d[A] * (1 - u) + d[B] * u, dy[A] * (1 - u) + dy[B] * u
        elif A is not None: d[n], dy[n] = d[A], dy[A]
        elif B is not None: d[n], dy[n] = d[B], dy[B]
    out[:, [0, 2]] += d; return out, y + dy, w
def convert(path, a=0.0, b=None, turn=0.0):
    P, R, fps = read(path); g = lambda *n: next(P[x] for x in n if x in P); T0 = 0   # frame 0 of these files is the T pose: the measure for "standing straight"
    # our "L" is the side of -x, which is the right side of a body that looks along +z
    up, leg, foot, toe = [[g(s + n) for s in ("Right", "Left")] for n in ("UpLeg", "Leg", "Foot", "ToeBase")]; sh, el, wr = [[g(s + n) for s in ("Right", "Left")] for n in ("Arm", "ForeArm", "Hand")]
    LL = np.median([np.linalg.norm(leg[i] - up[i], axis=1) + np.linalg.norm(foot[i] - leg[i], axis=1) for i in (0, 1)]); AL = np.median([np.linalg.norm(el[i] - sh[i], axis=1) + np.linalg.norm(wr[i] - el[i], axis=1) for i in (0, 1)])
    hips = (up[0] + up[1]) / 2; pel = frame(up[1] - up[0], g("Spine1", "Spine") - hips); che = frame(sh[1] - sh[0], g("Neck", "Head") - g("Spine", "Spine1")); hd = R["Head"]
    yaw = lambda m: math.atan2(m[0, 2], m[2, 2]); flat = lambda a: rot("Y", np.array([a]))[0]
    fix = lambda M: M @ (flat(-yaw(M[T0])) @ M[T0]).T   # what a straight T pose shows is zero
    pel, che, hd = fix(pel), fix(che), fix(hd)
    i0 = max(1, int(a * fps)); i1 = min(len(hips), int(b * fps)) if b else len(hips); at = np.arange(i0, i1 - 1, fps / 30); ix = np.round(at).astype(int); head0 = flat(-yaw(pel[ix[0]]) + math.radians(turn)); o = hips[ix[0]] * [1, 0, 1]
    W = lambda v: (v[ix] - o) @ head0.T; D3 = lambda v: v[ix] @ head0.T
    floor = np.percentile(np.minimum(toe[0], toe[1])[1:, 1], 4); rest = np.percentile(np.minimum(foot[0], foot[1])[1:, 1], 15)
    H = W(hips) / LL; H[:, 1] = (hips[ix, 1] - rest) / LL; Pq, Cq, Hq = head0 @ pel[ix], head0 @ che[ix], head0 @ hd[ix]; rel = np.swapaxes(Pq, 1, 2) @ Cq; hr = np.swapaxes(Cq, 1, 2) @ Hq
    nod, hy, tilt = np.degrees(np.arcsin(np.clip(-hr[:, 1, 2], -1, 1))), np.degrees(np.arctan2(hr[:, 0, 2], hr[:, 2, 2])), -np.degrees(np.arctan2(hr[:, 1, 0], hr[:, 1, 1])); col = [H, quat(Pq), quat(rel), np.stack([np.clip(nod, -45, 45), np.clip(hy, -75, 75), np.clip(tilt, -35, 35)], 1)]
    for i in (0, 1): m = (sh[i] + wr[i]) / 2; s = -1 if i == 0 else 1; ax = unit(D3(wr[i] - sh[i])); e = D3(el[i] - sh[i]); e = e - ax * (e * ax).sum(1, keepdims=True); d = np.einsum("nij,j->ni", Cq, np.array([s * 0.45, -0.6, -0.66])); d = d - ax * (d * ax).sum(1, keepdims=True); col += [D3(wr[i] - sh[i]) / AL, side(e, d, AL)]
    for i in (0, 1):
        s = -1 if i == 0 else 1; f = D3(toe[i] - foot[i]); f0 = toe[i][T0] - foot[i][T0]; base = math.degrees(math.atan2(-f0[1], math.hypot(f0[0], f0[2]))); pitch = np.degrees(np.arctan2(-f[:, 1], np.hypot(f[:, 0], f[:, 2]))) - base; fy = np.unwrap(np.degrees(np.arctan2(f[:, 0], f[:, 2])), period=360)
        r = W(foot[i]) / LL; r[:, 1] = (foot[i][ix, 1] - rest) / LL; r, fy, on = plant(r, fy, 0.09); on = smooth((on * (np.clip(r[:, 1], 0, 1) < 0.05))[:, None], 1.5)[:, 0]; pitch = pitch * (1 - on * np.interp(pitch, [-38, -26, 10, 20], [0, 1, 1, 0]))   # a standing foot is flat; a heel strike and a raised heel stay
        ax = unit(D3(foot[i] - up[i])); e = D3(leg[i] - up[i]); e = e - ax * (e * ax).sum(1, keepdims=True); d = np.einsum("nij,j->ni", Pq, np.array([s * 0.12, 0, 1.0])); d = d - ax * (d * ax).sum(1, keepdims=True); kn = np.einsum("nij,ni->nj", Pq, side(e, d, LL))
        col += [r, kn, np.stack([pitch, fy], 1)]
    A = np.concatenate(col, 1); return A, dict(leg=LL, floor=floor, rest=rest, fps=fps, w=float(np.median(np.linalg.norm(up[1] - up[0], axis=1)) / 2 / LL))
def describe(i): t = (D / "cmu-mocap-index-text.txt").read_text(encoding="utf8", errors="replace"); m = re.search(rf"^{i}\s+(.*?)\s*$", t, re.M); return m[1] if m else ""
if __name__ == "__main__":
    A = sys.argv[1:]; opt = lambda n, d: type(d)(A[A.index("--" + n) + 1]) if "--" + n in A else d
    if A[0] == "find": [print(i, d, "  (here)" if (D / f"{i}.bvh").exists() else "") for i, d in re.findall(r"^(\d{2,3}_\d{2})\s+(.*?)\s*$", (D / "cmu-mocap-index-text.txt").read_text(encoding="utf8", errors="replace"), re.M) if re.search(A[1], d, re.I)]
    elif A[0] == "get":
        for i in A[1:]: b = urllib.request.urlopen(URL.format(int(i.split("_")[0]), i), timeout=120).read(); assert b.startswith(b"HIERARCHY"); (D / f"{i}.bvh").write_bytes(b); print(i, f"{len(b) / 1e6:.1f} MB", describe(i))
    elif A[0] == "make":
        p = Path(A[1]) if A[1].endswith(".bvh") else D / f"{A[1]}.bvh"; M, info = convert(p, opt("from", 0.0), opt("to", 0.0) or None, opt("turn", 0.0)); out = Path(f"src/inkbeat/mocap/{A[2]}.ts"); out.parent.mkdir(exist_ok=True)
        rows = ",\n".join("[" + ",".join(f"{x:.3f}".rstrip("0").rstrip(".").replace("-0.", "-.") if x else "0" for x in np.round(r, 3)) + "]" for r in M).replace(",0.", ",.").replace("[0.", "[.")
        if not 0.06 < info['w'] < 0.17: print(f"  BAD RECORDING? the hips are {info['w'] / 0.1:.1f} x as wide as usual: look at the feet, or take another one")
        out.write_text(f"// {p.stem} {describe(p.stem)}: written by plan/motion.py from a recording of mocap.cs.cmu.edu (free for commercial use)\nexport const {A[2].upper()} = {{ fps: 30, name: \"{A[2]}\", w: {info['w']:.3f}, f: [\n{rows}] }};\n", encoding="utf8"); print(f"{out}: {len(M) / 30:.1f} s, moves {np.ptp(M[:, 0]):.1f} x {np.ptp(M[:, 2]):.1f} leg lengths, hips {M[:, 1].min():.2f}-{M[:, 1].max():.2f}, {out.stat().st_size / 1000:.0f} KB")
    else: sys.exit(__doc__)
