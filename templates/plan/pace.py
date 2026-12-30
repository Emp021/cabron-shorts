"""How fast is this film really? The plan's estimate does not count whips, big pulls and fast bodies: it promised 32 % fast pictures, the film had 41 %.
  python plan/pace.py KEY [VIDEO]        measures the preview (out/KEY_preview.mp4), before the final render, and names the shots that are too fast
Aim: 56 +- 4 camera beats a minute, at most 35 % fast. The same measure as scripts/analyze_pacing.py. It informs, it does not stop: whether a faster film loses
viewers is not proven yet."""
import json, os, re, subprocess, sys
from pathlib import Path
import numpy as np
AIM, FAST = 0.35, 35.0


def measure(video):
    """change of the picture over a third of a second, one value per 1/30 s (a preview has 15 pictures a second, each is counted twice, as in the film)"""
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-vf", "fps=30,scale=180:320", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout; f = np.frombuffer(r, np.uint8).reshape(-1, 320, 180, 3)[:, ::4, ::4].astype(np.float32) @ np.array([.299, .587, .114], np.float32)
    d = np.zeros(len(f)); d[10:] = np.abs(f[10:] - f[:-10]).mean((1, 2)); s = np.convolve(d, np.ones(5) / 5, "same"); top = [i for i in range(1, len(s) - 1) if s[i] >= s[i - 1] and s[i] > s[i + 1] and s[i] > 20]; sel = []
    for p in sorted(top, key=lambda i: -s[i]):
        if all(abs(p - q) >= 12 for q in sel): sel.append(p)
    return s, len(sel) / (len(f) / 30) * 60, float((s[10:] > FAST).mean())


def main(k, video=None):
    v = Path(video or f"out/{k}_preview.mp4"); s, beats, fast = measure(v); say = "" if fast <= AIM else "  TOO FAST"
    print(f"measured in {v.name}: {beats:.0f} beats a minute (aim 56), {fast * 100:.0f} % fast (at most {AIM * 100:.0f} %){say}")
    g = Path(f"src/{k}/plan.gen.ts")
    if fast <= AIM or not g.is_file(): return fast
    t = g.read_text(encoding="utf8"); S = [(a, float(b)) for a, b in re.findall(r'"id": "(S\d+)", "t": ([\d.]+)', t)]; S = list(dict.fromkeys(S)); E = [b for _, b in S[1:]] + [len(s) / 30]
    R = sorted(((float((s[int(a * 30):max(int(a * 30) + 1, int(e * 30))] > FAST).sum()) / 30, n, e - a) for (n, a), e in zip(S, E)), reverse=True); need = (fast - AIM) * len(s) / 30; got = 0; print(f"  about {need:.1f} s less fast movement reaches the aim. Most of it is in:")
    for sec, n, long in R:
        if got >= need * 1.6 or sec < .2: break
        print(f"  {n}: {sec:.1f} of {long:.1f} s fast -> a longer or smaller move, one camera key less, or `push` instead of `whip`"); got += sec
    return fast


if __name__ == "__main__": sys.stdout.reconfigure(encoding="utf8"); os.chdir(Path(__file__).resolve().parent.parent); main(*sys.argv[1:3])
