"""Builds the outlet Short's 1080x1920 cover: Peanut (out of his basket, looking at the viewer) full frame, the phone's
"1%" as an inset top-left, and the hook at the bottom. Frames are caption-free stills of OutletShort (noCaptions):
302 (Peanut) and 585 (the phone).

    python plan/outlet_cover.py
"""
from PIL import Image, ImageDraw, ImageFilter, ImageFont

D = "out/outlet_cover/"
W, H = 1080, 1920
img = Image.open(D + "f302.jpg").convert("RGB")
d = ImageDraw.Draw(img)
IMPACT = "C:/Windows/Fonts/impact.ttf"
INK = (14, 18, 40)

# the phone inset, top left (over the brick wall, clear of Peanut)
src = Image.open(D + "f585.jpg").convert("RGB").crop((140, 360, 940, 1360))
S = 330
inset = src.resize((S, int(S * 1000 / 800)), Image.LANCZOS)
SH = inset.size[1]
x0, y0, R = 44, 70, 30
mask = Image.new("L", inset.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, SH - 1), R, fill=255)
sh = Image.new("L", (W, H), 0)
ImageDraw.Draw(sh).rounded_rectangle((x0 - 6, y0 + 4, x0 + S + 18, y0 + SH + 26), R + 10, fill=150)
img.paste((8, 10, 24), (0, 0), sh.filter(ImageFilter.GaussianBlur(14)))
d.rounded_rectangle((x0 - 12, y0 - 12, x0 + S + 11, y0 + SH + 11), R + 12, fill=(255, 255, 255))
img.paste(inset, (x0, y0), mask)


def text(lines, y, sizes, fills):
    for ln, size, fill in zip(lines, sizes, fills):
        fo = ImageFont.truetype(IMPACT, size)
        w = d.textlength(ln, font=fo)
        d.text(((W - w) / 2, y), ln, font=fo, fill=fill, stroke_width=max(6, size // 9), stroke_fill=INK)
        y += int(size * 1.02)
    return y


# the hook, low in the frame over the basket and floor
text(["HOW OUTLETS", "REALLY WORK"], 1440, [150, 190], [(255, 255, 255), (255, 214, 40)])
img.save(D + "outlet_cover.jpg", quality=95)
img.resize((W // 5, H // 5), Image.LANCZOS).save(D + "outlet_cover_phone.png")
print("wrote", D + "outlet_cover.jpg")
