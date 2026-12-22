"""Builds the splash Short's cover (1080x1920): you, soaked mud-brown at the bus stop, staring into the lens (S03),
and the hook at the bottom. The frame is a caption-free full-size still of SplashCheck
(plan/splash_check.ps1 -Shots "S03:0.35" -NoCaptions -Scale 1 -NoBundle).

    python plan/splash_cover.py <S03 still>
"""
import sys

from PIL import Image, ImageDraw, ImageFont

D = "out/splash_cover/"
W, H = 1080, 1920
img = Image.open(sys.argv[1]).convert("RGB").resize((W, H), Image.LANCZOS)
d = ImageDraw.Draw(img)
IMPACT = "C:/Windows/Fonts/impact.ttf"
INK = (14, 18, 40)


def text(lines, y, sizes, fills):
    for ln, size, fill in zip(lines, sizes, fills):
        f = ImageFont.truetype(IMPACT, size)
        w = d.textlength(ln, font=f)
        d.text(((W - w) / 2, y), ln, font=f, fill=fill, stroke_width=max(6, size // 9), stroke_fill=INK)
        y += int(size * 1.02)
    return y


text(["CAR SPLASHED YOU?", "DO THIS..."], 1440, [118, 150], [(255, 255, 255), (255, 214, 40)])
img.save(D + "splash_cover.jpg", quality=95)
img.resize((W // 5, H // 5), Image.LANCZOS).save(D + "splash_cover_phone.png")
print("wrote", D + "splash_cover.jpg")
