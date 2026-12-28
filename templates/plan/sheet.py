"""Fewer pictures, same checks.
  python plan/sheet.py pick <video> <out prefix> [--n 90]        the frames that really differ, big enough to judge hands and faces: <prefix>_N.jpg
  python plan/sheet.py same <final.mp4> <approved.mp4> <out.jpg>  is the finished film the one that was approved? Prints every place that differs and
                                                                  draws the 9 worst as pairs. The approved film may be a half-rate preview of any size.
Look at the picked sheets ONCE, on the preview, before the final render. After the render `same` replaces looking at everything again."""
import subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
def probe(f):
    w, h, r, n = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=width,height,r_frame_rate,nb_read_packets", "-of", "csv=p=0", f], text=True).strip().split(",")[:4]
    a, b = r.split("/"); return int(w), int(h), float(a) / float(b), int(n)
def frames(f, w, h, keep=None):
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", f, "-vf", f"scale={w}:{h}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE, bufsize=w * h * 30); i = 0
    while True:
        b = p.stdout.read(w * h * 3)
        if len(b) < w * h * 3: break
        if keep is None or i in keep: yield i, np.frombuffer(b, np.uint8).reshape(h, w, 3)
        i += 1
def label(im, s): ImageDraw.Draw(im).text((6, 6), s, fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0)); return im
cmd, A = sys.argv[1], sys.argv[2:]
if cmd == "pick":
    f, out = A[:2]; n = int(A[A.index("--n") + 1]) if "--n" in A else 90; W, H, fps, N = probe(f)
    small = np.stack([a.astype(np.float32).mean(2) for _, a in frames(f, 54, 96)]); d = np.abs(np.diff(small, axis=0)).mean((1, 2)); d = np.minimum(d, np.percentile(d, 98)); d = np.concatenate([[0], d + d.mean() * 0.35])  # a little time counts too: still parts are seen as well
    c = np.cumsum(d); pick = sorted({int(np.searchsorted(c, x)) for x in np.linspace(0, c[-1], n)} | {0, len(c) - 1}); tw, th = 260, round(260 * H / W); cols = 6 if H > W else 5; rows = 3 if H > W else 6
    if W > H: tw, th = 312, round(312 * H / W)
    big = [label(Image.fromarray(a.copy()), f"{i}  {i / fps:.1f}s") for i, a in frames(f, tw, th, set(pick))]; k = cols * rows
    for s in range(0, len(big), k):
        im = Image.new("RGB", (cols * tw, -(-len(big[s:s + k]) // cols) * th)); [im.paste(b, ((j % cols) * tw, j // cols * th)) for j, b in enumerate(big[s:s + k])]; im.save(f"{out}_{s // k}.jpg", quality=90)
    print(f"{len(big)} of {N} frames on {-(-len(big) // k)} sheets: {out}_0..{(len(big) - 1) // k}.jpg")
elif cmd == "same":
    f, g, out = A[:3]; W, H, fa, na = probe(f); _, _, fb, nb = probe(g); w, h = (90, 160) if H > W else (160, 90); r = fa / fb
    y = {i: a for i, a in frames(g, w, h)}; sc, at = [], []
    def spread(a, fn): p = np.pad(a, ((1, 1), (1, 1), (0, 0)), mode="edge"); return fn.reduce([p[i:i + h, j:j + w] for i in range(3) for j in range(3)])
    lo = {i: spread(a, np.minimum) for i, a in y.items()}; hi = {i: spread(a, np.maximum) for i, a in y.items()}
    for i, a in frames(f, w, h):
        j = round(i / r)
        if abs(j * r - i) > 0.01 or j not in y: continue
        # the final has motion blur, the preview is sharp: a blurred pixel lies between what was there just before and just after
        q = [k for k in (j - 1, j, j + 1) if k in y]; L, U = np.minimum.reduce([lo[k] for k in q]).astype(np.float32), np.maximum.reduce([hi[k] for k in q]).astype(np.float32); a = a.astype(np.float32); d = np.maximum(np.maximum(L - a, a - U), 0).max(2)
        b = d.reshape(h // 10, 10, w // 10, 10).mean((1, 3)); sc.append(float(np.sort(b.ravel())[-3:].mean())); at.append(i)
    sc = np.array(sc); base = np.array([np.median(sc[max(0, k - 12):k + 13]) for k in range(len(sc))]); bad = (sc > 9) & (sc > base * 2) | (sc > 22)
    print(f"{len(sc)} frames compared ({na} in the film, {nb} approved): usual difference {np.median(sc):.1f}, highest {sc.max():.1f} at frame {at[int(sc.argmax())]}"); runs = []
    for k in np.where(bad)[0]:
        if runs and at[k] - runs[-1][1] <= 6: runs[-1][1] = at[k]; runs[-1][2] = max(runs[-1][2], sc[k])
        else: runs.append([at[k], at[k], sc[k]])
    print("DIFFERENT:" if runs else "same film everywhere", ", ".join(f"{a}-{b} ({a / fa:.1f}s, {s:.0f})" for a, b, s in runs)); top = []
    for k in np.argsort(-sc):
        if all(abs(at[k] - t) > 10 for t in top): top.append(at[k])
        if len(top) == 9: break
    tw, th = 170, round(170 * H / W); P = {i: a.copy() for i, a in frames(f, tw, th, set(top))}; Q = {round(i * r): a.copy() for i, a in frames(g, tw, th, {round(t / r) for t in top})}; im = Image.new("RGB", (9 * tw, 2 * th))
    for n, t in enumerate(sorted(top)): im.paste(label(Image.fromarray(P[t]), f"{t} final {sc[at.index(t)]:.0f}"), (n * tw, 0)); im.paste(label(Image.fromarray(Q[t]), "approved"), (n * tw, th))
    im.save(out, quality=90); sys.exit(1 if runs else 0)
