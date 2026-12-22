"""Tile images into one labelled sheet.  python plan/tile.py out.jpg cols width img1 img2 ..."""
import sys
from PIL import Image, ImageDraw

out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = [Image.open(p).convert("RGB") for p in sys.argv[4:]]
h = int(w * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * w, rows * h), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for i, (im, p) in enumerate(zip(ims, sys.argv[4:])):
    x, y = (i % cols) * w, (i // cols) * h
    sheet.paste(im.resize((w, h)), (x, y))
    d.rectangle([x, y, x + 110, y + 22], fill=(0, 0, 0))
    d.text((x + 4, y + 4), p.replace("\\", "/").split("/")[-1], fill=(255, 255, 0))
sheet.save(out, quality=90)
