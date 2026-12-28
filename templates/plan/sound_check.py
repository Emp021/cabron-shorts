"""Is every sound of the Short really there? Runs by itself inside `short.py sound` (plan/mix.py calls it); `short.py render` refuses while a sound is missing or buried.

    python plan/sound_check.py <key>                      show the last result again
    python plan/sound_check.py <key> ok "<cue>@<s>" "why"  leave one point as it is, with the reason (kept in plan/shorts/<key>.json, "sound": {"ok": ...})

FAIL  no sound      a cue of the plan has no recording (or only a weak one) and was left out
      not heard     in no part of the sound is it louder than voice + music together (250 Hz - 10 kHz: what a phone plays)
LOOK  hardly heard  only 0 - 3 dB over voice + music          late   a short sound begins more than 0.12 s after its cue
      off the cut   the loudest point of a whoosh is more than 0.05 s from its cut          again  one whoosh file three times or more
It measures. It cannot tell whether a sound is the RIGHT one: that is the z of sfx_find.py, and the user's ears.
"""
import json, sys
from pathlib import Path
try: import numpy as np
except ImportError: np = None   # reading and showing results works without it (short.py status runs with any Python)
SR = 48000; WIN, HOP = int(.06 * SR), int(.02 * SR); EDGE = [250 * 2 ** (i / 3) for i in range(17)]   # 1/3 octaves from 250 Hz to 10 kHz
MOVES = ("whoosh", "swish"); LONG = 1.6   # sounds longer than this are beds or music-like: "late" is not asked
base = lambda i: i.split("_")[0]


def bands(x):
    n = max(1, 1 + (len(x) - WIN) // HOP); x = np.pad(x, (0, max(0, WIN - len(x)))); f = np.fft.rfftfreq(WIN, 1 / SR)
    P = np.abs(np.fft.rfft(np.stack([x[i * HOP:i * HOP + WIN] for i in range(n)]) * np.hanning(WIN), axis=1)) ** 2
    return np.stack([P[:, (f >= a) & (f < b)].sum(axis=1) for a, b in zip(EDGE, EDGE[1:])], axis=1) + 1e-9


def loudest(x):
    """seconds from the start of x to its loudest point (20 ms)"""
    w = int(.02 * SR); c = np.cumsum(np.concatenate([[0], x ** 2])); return (float(np.argmax(c[w:] - c[:-w])) + w / 2) / SR if len(x) > w else 0.0


def begins(x):
    """seconds from the start of x to where it is first heard (20 dB under its loudest 5 ms)"""
    h = SR // 200; e = np.sqrt((x[:len(x) // h * h].reshape(-1, h) ** 2).mean(axis=1)) if len(x) >= h else np.array([1.0]); return float(np.argmax(e > e.max() * .1)) / 200


def cut(plan, t, near=.25):
    """the cut a whoosh belongs to, else its own time"""
    s = min((s["t"] for s in plan.get("shots", []) if s["t"] > 0), key=lambda s: abs(s - t), default=t); return s if abs(s - t) <= near else t


def heard(x, bed):
    """dB over the bed, in the best third of an octave, where the sound itself is strong; the best 0.1 s counts"""
    E, B = bands(x), bands(bed); strong = E > E.max() * 10 ** -2.0; r = np.where(strong, 10 * np.log10(E / B), -99).max(axis=1)
    return float(np.convolve(r, [.5, .5], "valid").max() if len(r) > 1 else r[0])


def check(plan, events, bed, left=()):
    """events: [(id, cue time, start time, mono signal, file)], bed: voice + music, mono; left: cues without a sound -> [(level, what, cue@time, text)]"""
    out = [("FAIL", "no sound", f"{c['id']}@{c['t']:.2f}", "left out: no recording, or only a weak one. Find one with sfx_find.py") for c in left]; use = {}
    for i, t, a, x, f in events:
        n = f"{i}@{t:.2f}"; k = int(a * SR); x = x[:max(0, len(bed) - k)]
        if len(x) < SR // 100 or np.abs(x).max() < 1e-4: out.append(("FAIL", "not heard", n, "silent, or after the end")); continue
        r = heard(x, bed[k:k + len(x)])
        if r < 3: out.append(("FAIL" if r < 0 else "LOOK", "not heard" if r < 0 else "hardly heard", n, f"{r:+.0f} dB against voice + music: louder (SOFT), another moment, or leave it out"))
        if base(i) in MOVES:
            use.setdefault(f, []).append(n); d = a + loudest(x) - cut(plan, t)
            if abs(d) > .05: out.append(("LOOK", "off the cut", n, f"loudest {d:+.2f} s from the cut"))
        elif len(x) < LONG * SR and begins(x) > .12: out.append(("LOOK", "late", n, f"first heard {begins(x):.2f} s after its cue: trim the start of the recording"))
    return out + [("LOOK", "again", v[0], f"the same whoosh {len(v)} times ({Path(f).name}): sfx_find.py with \"takes\": 4") for f, v in use.items() if len(v) > 2]


own = lambda k: Path(f"plan/shorts/{k}.json"); res = lambda k: Path(f"vo/{k}/sound_check.json")
def read(p): return json.loads(p.read_text(encoding="utf8")) if p.is_file() else {}
def excused(k): return read(own(k)).get("sound", {}).get("ok", {})
def save(k, found, n): res(k).write_text(json.dumps({"sounds": n, "found": found}, indent=1, ensure_ascii=False), encoding="utf8"); show(k)
def bad(k):
    """what still stops the render; None = never checked"""
    d, ok = read(res(k)), excused(k); return [f"{c} {w}" for l, w, c, _ in d["found"] if l == "FAIL" and c not in ok] if d else None
def show(k):
    d, ok = read(res(k)), excused(k)
    if not d: return print(f"{k}: no sound check yet: python plan/short.py sound {k}")
    for l, w, c, t in d["found"]: print(f"sound check  {'ok  ' if c in ok else l}  {w:12s} {c:18s} {'left as it is: ' + ok[c] if c in ok else t}")
    b = bad(k); print(f"sound check: {d['sounds']} sounds, {len(b)} FAIL, {sum(f[0] == 'LOOK' and f[2] not in ok for f in d['found'])} to look at")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); A = sys.argv[1:]
    if len(A) == 4 and A[1] == "ok":
        if len(A[3].split()) < 3: sys.exit("say why, in three words or more")
        if A[2] not in [f[2] for f in read(res(A[0])).get("found", [])]: sys.exit(f"{A[2]} is not on the list")
        j = read(own(A[0])); j.setdefault("sound", {}).setdefault("ok", {})[A[2]] = A[3]; own(A[0]).write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding="utf8")
    elif len(A) != 1: sys.exit(__doc__)
    show(A[0])
