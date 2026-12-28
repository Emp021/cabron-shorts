"""Three openings of a Short as clips, side by side, with the facts (rules: plan/shorts/_OPENINGS.md).   python plan/openings.py <key>
Facts only, no score: a score was tested on 13 Shorts and none was good enough."""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.stdout.reconfigure(encoding="utf8"); k = sys.argv[1]; N = k.capitalize(); FPS = 15; W, H = 360, 640; out = Path(f"out/{k}_openings"); out.mkdir(exist_ok=True); bad = []
src = Path(f"src/{k}/openings.tsx").read_text(encoding="utf8"); lines = dict(re.findall(r'^\s+"?(\w+)"?: \{\s*line: "((?:[^"\\]|\\.)*)"', src, re.M)); note = {}
p = Path(f"plan/shorts/{k}.json"); note = json.loads(p.read_text(encoding="utf8")).get("openings", {}) if p.is_file() else {}
if len(lines) < 3: sys.exit(f"{len(lines)} openings found in src/{k}/openings.tsx, three are needed (each starts with  A: {{ line: \"...\")")
ids = list(lines); f = out / "all.mp4"; (out / "plan.json").write_text(json.dumps({"plan": [1] * 45 * len(ids)}))
r = subprocess.run(["node", "plan/fast_render.mjs", "--serve", f"out/bundle_{k}_open", "--comp", f"{N}Open", "--plan", str(out / "plan.json"), "--props", json.dumps({"ids": ids}), "--out", str(f), "--work", str(out / "work"), "--fps", str(FPS), "--piece", str(45 * len(ids)), "--crf", "18"], capture_output=True, text=True, encoding="utf8", errors="replace")
if r.returncode or not f.exists(): print("\n".join((r.stdout + r.stderr).splitlines()[-6:])); sys.exit("the openings were not rendered")
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout; allf = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
if len(allf) != 45 * len(ids): sys.exit(f"{len(allf)} pictures instead of {45 * len(ids)}")
frames = {i: allf[45 * n:45 * (n + 1)] for n, i in enumerate(ids)}
kinds = {}
for i, l in lines.items():
    v = frames[i].astype(np.float32).mean(-1); n = len(l.split()); q = note.get(i, {}); no = []; kinds.setdefault(str(q.get("kind", "?"))[:1], []).append(i); move = float(np.abs(np.diff(v[: FPS // 2 + 1], axis=0)).mean())
    if n > 20: no.append(f"{n} words, at most 20")
    if not q.get("kind"): no.append("kind missing")
    if len(q.get("odd", "")) < 8: no.append("nothing written about what is odd in frame one")
    if v[0].std() < 18: no.append("the first picture is almost empty")
    if move < 0.25: no.append("stands still for the first half second")
    print(f'{i}  [{q.get("kind", "?")}] "{l}"\n   {n} words, about {n / 3.5:.1f} s | odd at once: {q.get("odd", "-")} | movement in the first half second {move:.1f}'); [print("   NO: " + x) for x in no]; bad += no
small = {i: np.asarray(Image.fromarray(f[0]).resize((54, 96)), np.float32)[8:64].reshape(-1) for i, f in frames.items()}
for a in range(len(ids)):
    for b in range(a):
        c = float(np.corrcoef(small[ids[a]], small[ids[b]])[0, 1])
        if c > 0.9: bad.append("alike"); print(f"   NO: {ids[b]} and {ids[a]} start with nearly the same picture ({c:.0%} alike): that tests nothing")
for x, g in kinds.items():
    if x != "?" and len(g) > 1: bad.append("kind"); print(f"   NO: {' and '.join(g)} are the same kind of opening")
G = 12; w = len(ids) * W + (len(ids) - 1) * G; tag = lambda im, i, x, y: (ImageDraw.Draw(im).rectangle((x + 8, y + 8, x + 46, y + 48), fill=(255, 210, 40)), ImageDraw.Draw(im).text((x + 18, y + 12), i, fill=(0, 0, 0), font_size=30))
def row(t):
    s = Image.new("RGB", (w, H), (20, 20, 24))
    for n, i in enumerate(ids): f = frames[i]; s.paste(Image.fromarray(f[min(t, len(f) - 1)]), (n * (W + G), 0)); tag(s, i, n * (W + G), 0)
    return s
pic = Image.new("RGB", (w, 3 * H + 2 * G), (20, 20, 24)); [pic.paste(row(t), (0, j * (H + G))) for j, t in enumerate((0, FPS, 2 * FPS))]; pic.resize((w * 3 // 4, pic.height * 3 // 4)).save(f"out/{k}_open.jpg", quality=88)
e = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{H}", "-r", str(FPS), "-i", "-", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", f"out/{k}_open.mp4"], stdin=subprocess.PIPE)
for r in range(2): [e.stdin.write(row(t).tobytes()) for t in range(max(len(f) for f in frames.values()))]   # twice, so nobody has to press replay
e.stdin.close(); e.wait(); print(f"out/{k}_open.mp4 (side by side, plays twice) and out/{k}_open.jpg (frame one, 1 s, 2 s)\nopenings: " + ("NOT READY" if bad else "ready to choose")); sys.exit(1 if bad else 0)
