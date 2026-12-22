"""Old vs new: python plan/ab.py old_dir new_dir out.jpg [ids...]  -> pairs side by side + L* numbers"""
import glob, os, sys
import numpy as np
from PIL import Image
A, B, out, ids = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
ids = ids or sorted(os.path.basename(f)[:-4] for f in glob.glob(B + "/*.png") if os.path.exists(f"{A}/{os.path.basename(f)}"))
def L(im):
    a = np.asarray(im.resize((270, 480)), float) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); y = a @ [.2126, .7152, .0722]
    return np.where(y > .008856, 116 * np.cbrt(y) - 16, 903.3 * y)
W = 430; H = W * 16 // 9; per = 2
rows = (len(ids) + per - 1) // per
s = Image.new("RGB", (per * (2 * W + 16), rows * H))
for i, k in enumerate(ids):
    for j, d in enumerate((A, B)):
        im = Image.open(f"{d}/{k}.png").convert("RGB"); l = L(im)
        print(k, "old" if j == 0 else "new", "mean %.0f  darkest5%% %.0f" % (l.mean(), np.percentile(l, 5)))
        s.paste(im.resize((W, H), Image.LANCZOS), ((i % per) * (2 * W + 16) + j * W, (i // per) * H))
s.save(out, quality=90)
