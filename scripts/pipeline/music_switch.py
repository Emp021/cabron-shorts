"""Per-second similarity of the reference audio to each track at a known alignment (track_t = ref_t + offset), to see
which music plays when.   python scripts/pipeline/music_switch.py ref.wav trackA.wav offA trackB.wav offB"""
import subprocess
import sys

import numpy as np

SR = 22050


def load(p, ss=0.0, dur=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(max(ss, 0)), "-i", p] + (["-t", str(dur)] if dur else []) + \
          ["-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.check_output(cmd), np.float32)


def spec(x):
    n, h = 2048, 512
    fr = np.lib.stride_tricks.sliding_window_view(x, n)[::h] * np.hanning(n)
    s = np.abs(np.fft.rfft(fr, axis=1))[:, 20:400]  # ~200 Hz-4.3 kHz bins... coarse
    s = np.log1p(s)
    return (s - s.mean(0)) / (s.std(0) + 1e-6)  # per-bin z-score: compare changes over time, not the average tone


ref = load(sys.argv[1])
dur = len(ref) / SR
tracks = [(sys.argv[2], float(sys.argv[3])), (sys.argv[4], float(sys.argv[5]))]
S = spec(ref)
T = [spec(load(p, off, dur)) for p, off in tracks]
fps = SR / 512
for sec in range(int(dur)):
    a, b = int(sec * fps), int((sec + 1) * fps)
    row = []
    for t in T:
        u, v = S[a:b].ravel(), t[a:b].ravel()
        m = min(len(u), len(v))
        row.append(np.corrcoef(u[:m], v[:m])[0, 1] if m > 10 else float("nan"))
    print(f"{sec:2d}s  A {row[0]:+.2f}  B {row[1]:+.2f}")

