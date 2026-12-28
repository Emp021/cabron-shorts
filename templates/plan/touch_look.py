"""python plan/touch_look.py <key> <touch json> <bundle> <out.jpg> [--max 12]   one picture of the places touch_check.mjs reported, ringed"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw
k, js, bundle, out = sys.argv[1:5]; mx = int(sys.argv[sys.argv.index("--max") + 1]) if "--max" in sys.argv else 12
L = [h for h in json.load(open(js))["bad"] if h.get("shots")]; seen, pick = set(), []
for h in L:
    q = (h["kind"], h["who"].split(" ")[0] if h["kind"] == "loose" else h["who"], h["what"].split(" /")[0].split(" #")[0], round(__import__("math").log2(h["px"]) / 1.5) if h["kind"] == "loose" else 0)
    if q not in seen: seen.add(q); pick.append(h)
pick = pick[:mx]; D = Path(out).with_suffix(""); D.mkdir(exist_ok=True); [p.unlink() for p in D.glob("*.png")]
for i, h in enumerate(pick): h["s"] = h["shots"][len(h["shots"]) // 2]
(D / "jobs.json").write_text(json.dumps([{"id": f"t{i:02d}", "comp": f"{k.capitalize()}Short", "frame": h["s"][0], "props": {"noCaptions": True}} for i, h in enumerate(pick)]))
r = subprocess.run([sys.executable, "plan/low_lock.py", "--", "node", "plan/stills.mjs", "--entry", f"src/{k}/index.ts", "--jobs", str(D / "jobs.json"), "--out", str(D), "--scale", "0.7", "--bundle", bundle, "--no-bundle"], capture_output=True, text=True, encoding="utf8", errors="replace")
T, cols = 300, 6; sh = Image.new("RGB", (cols * T, -(-len(pick) // cols) * (T + 44)), (25, 25, 25))
for i, h in enumerate(pick):
    p = D / f"t{i:02d}.png"
    if not p.exists(): continue
    im = Image.open(p).convert("RGB"); f = im.width / 1080; g, x, y, px = h["s"]; s = max(260, min(1000, px * 1.7)); x0, y0 = min(max(0, x - s / 2), 1080 - s), min(max(0, y - s / 2), 1920 - s); c = im.crop([int(v * f) for v in (x0, y0, x0 + s, y0 + s)]).resize((T, T)); d = ImageDraw.Draw(c); r_ = max(14, px / 2 * T / s); cx, cy = (x - x0) * T / s, (y - y0) * T / s; d.ellipse([cx - r_, cy - r_, cx + r_, cy + r_], outline=(255, 0, 224), width=3)
    X, Y = (i % cols) * T, i // cols * (T + 44); sh.paste(c, (X, Y + 44)); ImageDraw.Draw(sh).text((X + 4, Y + 3), f"{i + 1}. {h['kind']} f{g} {h['who'][:34]}\n{h['what'][:44]}\n{sorted(h['cms'])[len(h['cms']) // 2]} cm", fill=(255, 255, 0))
sh.save(out, quality=90); print(f"{len(pick)} places in {out}")
