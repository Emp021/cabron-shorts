"""The cover of a Short: a caption-free full-size still of the best frame + two lines of text.   python plan/batch_cover.py <key> [<key> ...]
Needs a current out/bundle_<key>. Writes out/<key>_cover/<key>_cover.jpg + a phone-size preview."""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
FONTS = ["C:/Windows/Fonts/impact.ttf", "/System/Library/Fonts/Supplemental/Impact.ttf", "public/fonts/Poppins-ExtraBold.ttf", *map(str, Path("public/fonts").glob("*.ttf"))]
F = next(f for f in FONTS if Path(f).exists())
for k in sys.argv[1:]:
    J = Path(f"plan/shorts/{k}.json"); J = json.loads(J.read_text(encoding="utf8")).get("cover") if J.exists() else None
    if not J: sys.exit(f'no cover chosen: plan/shorts/{k}.json  "cover": {{"at": "S03:0.7", "lines": ["FIRST LINE", "SECOND LINE"]}}')
    N, spec, a, b = k.capitalize(), J["at"], *J["lines"]; sid, u = spec.split(":"); D = Path(f"out/{k}_cover"); D.mkdir(exist_ok=True)
    (D / "jobs.json").write_text(json.dumps([{"id": "c1", "comp": f"{N}Check", "props": {"id": sid, "u": float(u), "noCaptions": True}}]))
    r = subprocess.run([sys.executable, "plan/low_lock.py", "--", "node", "plan/stills.mjs", "--entry", f"src/{k}/index.ts", "--jobs", str(D / "jobs.json"), "--out", str(D), "--scale", "1", "--bundle", f"out/bundle_{k}", "--no-bundle"], capture_output=True, text=True, encoding="utf8", errors="replace")
    if not (D / "c1.png").exists(): print(k, "FAILED", (r.stdout + r.stderr)[-600:]); continue
    W, H = 1080, 1920; img = Image.open(D / "c1.png").convert("RGB").resize((W, H), Image.LANCZOS); d = ImageDraw.Draw(img); y = 1425
    for ln, size, fill in ((a, 150, (255, 255, 255)), (b, 178, (255, 214, 40))):
        f = ImageFont.truetype(F, size)
        while d.textlength(ln, font=f) > W - 110: size -= 4; f = ImageFont.truetype(F, size)
        d.text(((W - d.textlength(ln, font=f)) / 2, y), ln, font=f, fill=fill, stroke_width=size // 9, stroke_fill=(20, 12, 34)); y += int(size * 1.04)
    img.save(D / f"{k}_cover.jpg", quality=95); img.resize((W // 5, H // 5), Image.LANCZOS).save(D / f"{k}_cover_phone.png"); print(k, "cover ready")
