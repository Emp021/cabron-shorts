"""Contact sheet of an animal turnaround (the AnimalTurn-<species> image sequence), labelled per shot.
    python plan/animal/animal_sheet.py out/animal_ld/<species> [cols]   -> out/animal_ld/<species>_sheet.jpg"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

SHOTS = ["side", "front34", "back34", "front", "high34", "head34", "headSide", "walkSide", "walk34", "alert"]
d = Path(sys.argv[1])
cols = int(sys.argv[2]) if len(sys.argv) > 2 else 5
files = sorted(d.glob("element-*.jp*g"), key=lambda p: int(p.stem.split("-")[1]))
ims = [Image.open(f).convert("RGB") for f in files]
w, h = ims[0].size
tw = 480
th = int(h * tw / w)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * (th + 30)), "#111")
dr = ImageDraw.Draw(sheet)
for i, im in enumerate(ims):
    x, y = (i % cols) * tw, (i // cols) * (th + 30)
    sheet.paste(im.resize((tw, th)), (x, y + 30))
    dr.text((x + 8, y + 8), SHOTS[i] if i < len(SHOTS) else str(i), fill="#fff")
out = d.parent / f"{d.name}_sheet.jpg"
sheet.save(out, quality=90)
print(out)
