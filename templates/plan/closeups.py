"""Full-size check of every head, hand and foot. Small contact sheets hid jagged armpits, mitten hands and cut heads;
this crops each of them from the full-resolution still at 1:1 and lints the geometry the probe printed.
   python plan/closeups.py out/x_check            (folder written by plan/stills.mjs with probe.json; stills at --scale 1)
Writes <folder>/closeups_N.jpg and prints one line per problem. Exit code 1 when something must be looked at."""
import glob, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

d = sys.argv[1]
for f in glob.glob(os.path.join(d, "closeups_*.jpg")): os.remove(f)
probe = json.load(open(os.path.join(d, "probe.json")))
CAP = (0.655, 0.745)  # the caption band
bad, tiles = [], []

def camera(c, W, H):
    p, l = np.array(c["pos"], float), np.array(c["look"], float)
    f = (l - p) / np.linalg.norm(l - p)
    a = math.radians(c.get("roll") or 0)
    up = np.array([0, 1, 0.0]); up = up * math.cos(a) + np.cross(f, up) * math.sin(a) + f * f.dot(up) * (1 - math.cos(a))
    r = np.cross(f, up); r /= np.linalg.norm(r); u = np.cross(r, f)
    k = H / 2 / math.tan(math.radians(c["fov"]) / 2)
    def proj(q):
        v = np.array(q, float) - p; z = v.dot(f)
        return (W / 2 + v.dot(r) / z * k, H / 2 - v.dot(u) / z * k, z, k / z) if z > 0.03 else None
    return p, proj

def seen(cs):
    out = {}
    for c in cs: out[(c["name"], *[round(x, 2) for x in c["head"]])] = c
    return out.values()

for sid, P in sorted(probe.items()):
    img = os.path.join(d, sid + ".png")
    if not os.path.exists(img): continue
    im = Image.open(img).convert("RGB"); W, H = im.size
    eye, proj = camera(P["cam"], W, H)
    for c in seen(P["chars"]):
        who = f'{sid} {c["name"]}'
        def crop(kind, q, rad):
            s = proj(q)
            if not s: return None
            x, y, z, k = s; R = rad * k
            if R < W * 0.012 or x < -R or x > W + R or y < -R or y > H + R: return None
            R = min(R, 1200)  # a head right beside the lens (your own eyes, a phone in your hand) asked for a crop of 20,000 px and stopped the tool
            t = im.crop((int(x - R), int(y - R), int(x + R), int(y + R))).resize((300, 300), Image.LANCZOS)
            g = ImageDraw.Draw(t); g.rectangle((0, 0, 300, 16), fill=(0, 0, 0)); g.text((4, 3), f"{who} {kind} {2 * R:.0f}px", fill=(255, 255, 90))
            tiles.append(t); return s
        hd = proj(c["head"]); R = c["headR"]
        if np.linalg.norm(np.array(c["head"]) - eye) < R * 1.25: bad.append(f"{who}: the camera is inside or touching the head")
        if hd:
            x, y, z, k = hd; r = R * k
            inside = -r < x < W + r and -r < y < H + r
            if inside and r > W * 0.04:
                cut = [n for n, v in (("left", r - x), ("right", x + r - W), ("top", r - y), ("bottom", y + r - H)) if v > 0.22 * r]
                if cut: bad.append(f"{who}: head cut by the {'/'.join(cut)} edge")
                if y - 0.1 * r < CAP[1] * H and y + 0.55 * r > CAP[0] * H and 0.2 * W < x < 0.8 * W: bad.append(f"{who}: the face sits in the caption band")
            crop("head", c["head"], R * 1.5)
        for i, h in enumerate(c["hands"]):
            crop("hand " + "RL"[i], h, 0.12 * c["height"])
            if h[1] < c["ground"] - 0.03: bad.append(f"{who}: hand {'RL'[i]} is {100 * (c['ground'] - h[1]):.0f} cm under the ground")
        lo = min(f[1] for f in c["feet"]) - c["ground"]
        for i, f in enumerate(c["feet"]):
            crop("foot " + "RL"[i], f, 0.14 * c["height"])
            if f[1] < c["ground"] - 0.03: bad.append(f"{who}: foot {'RL'[i]} is {100 * (c['ground'] - f[1]):.0f} cm under the ground")
        low = min(lo, min(h[1] for h in c["hands"]) - c["ground"] - 0.06, min(k[1] for k in c["knees"]) - c["ground"] - 0.06, c["hips"][1] - c["ground"] - 0.16 * c["height"])
        if 0.05 < low: bad.append(f"{who}: nothing touches the ground ({100 * low:.0f} cm up): fine in a jump or a seat, a bug otherwise")
N = 24
for j in range(0, len(tiles), N):
    t = tiles[j:j + N]; rows = (len(t) + 5) // 6
    s = Image.new("RGB", (1800, 300 * rows), (30, 30, 30))
    for i, x in enumerate(t): s.paste(x, (300 * (i % 6), 300 * (i // 6)))
    s.save(os.path.join(d, f"closeups_{j // N + 1}.jpg"), quality=90)
print(f"{len(probe)} stills, {len(tiles)} close-ups in {(len(tiles) + N - 1) // N} sheet(s); {len(bad)} to look at")
for b in bad: print(" -", b)
sys.exit(1 if bad else 0)
