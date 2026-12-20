"""An original, license-free music bed for "How Outlets Really Work": a sneaky pizzicato tiptoe in the bedroom, a
comic plucked groove in the workshop, the full driving groove (shaker, octave bass, marimba runs) while Peanut runs,
a bright lift as the charge reaches the phone, then the groove deflates: a descending "wah-wah" sting on the punchline.

    python plan/outlet_music.py src/outlet/plan.gen.json vo/outlet/outlet_timings.json vo/outlet/outlet_music.wav
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import sfx_mix as S  # noqa: E402
from cave_music import marimba, midi, pad, pluck_bass, shaker  # noqa: E402

SR = S.SR
BPM = 120
E8 = 60 / BPM / 2


def pizz(f, d=0.35):
    t = S.tt(d)
    x = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) * np.exp(-t * 18) + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 30)
    return S.fade(x * np.exp(-t * 14), 0.002, 0.03)


def brass(f0, f1, d):
    """a muted-trombone note gliding f0 -> f1 with a wobble: the deflating 'wah'"""
    t = S.tt(d)
    f = np.geomspace(f0, f1, len(t)) * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum((0.8 ** k) * np.sin(k * ph) for k in range(1, 8))
    wah = 0.25 + 0.75 * (0.5 - 0.5 * np.cos(2 * np.pi * np.minimum(t / d, 1) * 1.0))
    x = S.lowpass(x, 0.12) * 0.6 + x * 0.4 * wah
    return S.fade(x * np.minimum(1, t / 0.04), 0.01, 0.12)


def kick(d=0.25):
    t = S.tt(d)
    f = 50 + 70 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)


CH = {"F": (41, [65, 69, 72, 77]), "Dm": (38, [62, 65, 69, 74]), "Bb": (46, [58, 62, 65, 70]), "C": (48, [60, 64, 67, 72]),
      "Gm": (43, [62, 67, 70, 74])}
PROG = ["F", "Dm", "Bb", "C"]
RUN = [[0, 1, 2, 3, 2, 1, 2, 3], [3, 2, 1, 0, 1, 2, 3, 2], [0, 2, 1, 3, 0, 2, 1, 3], [0, 1, 2, 3, 3, 2, 3, None]]
TIP = [[0, None, 2, None, 1, None, 3, None], [2, None, 0, None, 3, None, 1, None]]


def main(plan_p, timings_p, out_p):
    plan = json.loads(Path(plan_p).read_text(encoding="utf8"))
    words = [w for tr in json.loads(Path(timings_p).read_text(encoding="utf8"))["turns"] for w in tr["words"]]
    wt = lambda s, n=0: [w["t"] for w in words if w["w"].lower().strip("?!.,") == s][n]  # noqa: E731
    total = plan["duration_s"]
    acts = {a["id"]: a["t"] for a in plan["acts"]}
    t_huh, t_work, t_two, t_ham = wt("huh"), wt("work"), wt("two"), wt("hamster")
    n = int(total * SR) + SR
    out = np.zeros((2, n))

    def put(x, t0, g, pan=0.0):
        a = int(t0 * SR)
        b = min(n, a + len(x))
        if b > a:
            out[0, a:b] += x[: b - a] * g * np.sqrt(1 - pan)
            out[1, a:b] += x[: b - a] * g * np.sqrt(1 + pan)

    bar = 8 * E8
    stop = acts["A5"]  # the groove stops when we cut back to the exhausted pair
    for i in range(int(np.ceil(stop / bar)) + 1):
        tb = i * bar
        root, tones = CH[PROG[i % 4]]
        for k in range(8):
            t = tb + k * E8
            if t >= stop - 0.02:
                break
            if t < acts["A2"]:  # bedroom tiptoe: sparse pizzicato
                j = TIP[i % 2][k]
                if j is not None:
                    put(pizz(midi(tones[j])), t, 0.32, pan=0.3 * np.sin(k))
                if k in (0, 4):
                    put(pizz(midi(root + 12), 0.5), t, 0.35)
            elif t < acts["A3"]:  # the workshop: snore hush, then a comic plucked bounce from the wake-up
                if t < t_huh - 0.1:
                    if k == 0:
                        put(pad([midi(x) for x in tones[:3]], bar), t, 0.05)
                    continue
                j = TIP[i % 2][k]
                if j is not None:
                    put(marimba(midi(tones[j])), t, 0.22, pan=0.25 * np.sin(k))
                if k in (0, 3, 6):
                    put(pluck_bass(midi(root + (7 if k == 3 else 0))), t, 0.4)
                if t > t_work and k % 2:
                    put(shaker(seed=10 + k), t, 0.07, pan=0.4)
            else:  # power: the full driving groove, one step up for the charge in the bedroom
                up = 2 if t >= acts["A4"] else 0
                j = RUN[i % 4][k]
                if j is not None:
                    put(marimba(midi(tones[j] + up + (12 if k >= 4 and i % 2 else 0)), 0.6), t, 0.26, pan=0.3 * np.sin(k * 1.3))
                put(pizz(midi(root + up + (12 if k % 2 else 0)), 0.3), t, 0.36)
                put(shaker(seed=20 + k), t, 0.12 * (1.0 if k % 2 else 0.6), pan=0.4)
                if k in (0, 4):
                    put(kick(), t, 0.5)
                if k == 0:
                    put(pad([midi(x + up) for x in tones[:3]], bar + 0.2), t, 0.08)
    # a held pad under "Two percent...", then the deflating sting on the punchline
    put(pad([midi(x) for x in [65, 69, 72]], max(0.5, t_ham + 0.4 - stop)), stop, 0.06)
    root = 58  # Bb3
    t_end = [w['end'] for w in words][-1]
    for k, (a, b, d) in enumerate([(0, 0, 0.26), (-1, -1, 0.26), (-2, -2, 0.26), (-3, -5, 0.8)]):
        put(brass(midi(root + a), midi(root + b), d), t_end + 0.02 + 0.27 * k, 0.32)
    out = out[:, : int(total * SR)]
    out *= 0.8 / np.abs(out).max()
    S.write_wav(out_p, out)
    print("wrote", out_p, f"{out.shape[1] / SR:.2f} s; stop {stop:.2f}, sting at {t_ham:.2f}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
