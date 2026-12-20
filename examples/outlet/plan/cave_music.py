"""An original, license-free music bed for "How a Cave Becomes a Home": a light, curious marimba + pizzicato-bass
groove (104 bpm, C major, I-vi-IV-V) that follows the acts: soft in the rain, almost gone in the dark, the groove
from the fire on, thinner and minor at night, warm and full for the cosy payoff, a final chord on the last word.

    python plan/cave_music.py src/cave/plan.gen.json vo/cave_music.wav
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import sfx_mix as S  # noqa: E402

SR = S.SR
BPM = 104
BEAT = 60 / BPM
E8 = BEAT / 2


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def marimba(f, d=0.9):
    t = S.tt(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 6) + 0.25 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 28)
    x += 0.08 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * 60)
    return S.fade(x, 0.002, 0.05)


def pluck_bass(f, d=0.7):
    t = S.tt(d)
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 10)
    return S.fade(x * np.exp(-t * 5), 0.004, 0.08)


def pad(fs, d):
    t = S.tt(d)
    x = sum(np.sin(2 * np.pi * f * t + k) + 0.3 * np.sin(2 * np.pi * f * 2.003 * t) for k, f in enumerate(fs))
    x = S.lowpass(x, 0.08) * np.minimum(1, t / 0.3) * np.where(t > d - 0.4, np.maximum(0, (d - t) / 0.4), 1)
    return x / len(fs)


def shaker(d=0.08, seed=1):
    n = S.noise(d, seed)
    t = S.tt(d)
    return (n - S.lowpass(n, 0.5)) * np.exp(-t * 60)


# chords as (bass midi, chord tones midi)
CH = {"C": (36, [60, 64, 67, 72]), "Am": (33, [57, 60, 64, 69]), "F": (41, [53, 57, 60, 65]), "G": (43, [55, 59, 62, 67]),
      "Dm": (38, [57, 62, 65, 69]), "E": (40, [56, 59, 64, 68])}
DAY = ["C", "Am", "F", "G"]
NIGHT = ["Am", "Dm", "E", "Am"]
PATTERNS = [[0, 2, 1, 3, 2, None, 1, 2], [0, None, 2, 3, 1, 2, None, 3], [3, 2, 1, None, 0, 1, 2, None], [0, 1, 2, 3, 2, 1, None, 2]]


def main(plan_p, out_p):
    plan = json.loads(Path(plan_p).read_text(encoding="utf8"))
    total = plan["duration_s"]
    acts = {a["id"]: a["t"] for a in plan["acts"]}
    end_word = next(c["t"] for c in plan["sfx"] if c["id"] == "tick")  # "move out"
    n = int(total * SR) + SR
    out = np.zeros((2, n))

    def put(x, t0, g, pan=0.0):
        a = int(t0 * SR)
        b = min(n, a + len(x))
        if b <= a:
            return
        out[0, a:b] += x[: b - a] * g * np.sqrt((1 - pan) / 2) * np.sqrt(2)
        out[1, a:b] += x[: b - a] * g * np.sqrt((1 + pan) / 2) * np.sqrt(2)

    def section(t):
        """(marimba, bass, shaker, pad, progression) levels for the act at time t"""
        if t < acts["A2"]:
            return 0.55, 0.5, 0.0, 0.25, DAY
        if t < acts["A3"]:
            return 0.0, 0.25, 0.0, 0.35, NIGHT
        if t < acts["A6"]:
            return 0.8, 0.8, 0.35, 0.2, DAY
        if t < acts["A7"]:
            return 0.45, 0.7, 0.15, 0.3, NIGHT
        return 0.9, 0.85, 0.4, 0.35, DAY

    rng = np.random.default_rng(7)
    bar = 8 * E8
    nb = int(np.ceil(end_word / bar)) + 1
    for i in range(nb):
        tb = i * bar
        if tb >= end_word - 0.05:
            break
        mk, bs, sh, pd, prog = section(tb + 0.01)
        name = prog[i % 4]
        root, tones = CH[name]
        pat = PATTERNS[(i // 2) % 4]
        if pd:
            put(pad([midi(x) for x in tones[:3]], bar + 0.3), tb, 0.12 * pd)
        for k in range(8):
            t = tb + k * E8
            if t >= end_word - 0.05:
                break
            mk, bs, sh, pd, _ = section(t)
            j = pat[k]
            if mk and j is not None:
                f = midi(tones[j] + (12 if (i % 4 == 3 and k > 4) else 0))
                put(marimba(f), t + 0.004 * rng.standard_normal(), 0.28 * mk * (1.0 if k % 2 == 0 else 0.75), pan=0.25 * np.sin(k))
            if bs and k in (0, 3, 6):
                put(pluck_bass(midi(root + (7 if k == 3 else 0))), t, 0.45 * bs)
            if sh:
                put(shaker(seed=10 + k), t, 0.12 * sh * (1.0 if k % 2 else 0.6), pan=0.4)
    # the final chord on "move out", ringing out
    root, tones = CH["C"]
    for m in tones + [76]:
        put(marimba(midi(m), 2.0), end_word, 0.25)
    put(pluck_bass(midi(root), 1.6), end_word, 0.5)
    put(pad([midi(x) for x in tones[:3]], 1.6), end_word, 0.18)
    out = out[:, : int(total * SR)]
    out *= 0.8 / np.abs(out).max()
    S.write_wav(out_p, out)
    print("wrote", out_p, f"{out.shape[1] / SR:.2f} s")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
