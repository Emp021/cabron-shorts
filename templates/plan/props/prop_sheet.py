"""Contact sheet of a prop look-dev sequence (PropSheet-<cat> / PropClose-<cat> rendered with --sequence).
    python plan/props/prop_sheet.py out/props/<cat> Name1,Name2,...   -> out/props/<cat>_sheet.jpg
The names are the catalogue order (src/inkbeat/props/index.tsx, filtered by category)."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

d = Path(sys.argv[1])
names = sys.argv[2].split(",") if len(sys.argv) > 2 else []
cols = 5
files = sorted(d.glob("element-*.jp*g"), key=lambda p: int(p.stem.split("-")[1]))
ims = [Image.open(f).convert("RGB") for f in files]
tw = 400
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * (tw + 26)), "#111")
dr = ImageDraw.Draw(sheet)
for i, im in enumerate(ims):
    x, y = (i % cols) * tw, (i // cols) * (tw + 26)
    sheet.paste(im.resize((tw, tw)), (x, y + 26))
    dr.text((x + 8, y + 7), names[i] if i < len(names) else str(i), fill="#fff")
out = d.parent / f"{d.name}_sheet.jpg"
sheet.save(out, quality=90)
print(out)
