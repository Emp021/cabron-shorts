"""Word timings for a voice-over without an installed aligner: a small dynamic-programming aligner on the loudness
envelope. Word boundaries go into the loudness dips (the gaps and valleys between words), each word gets a duration
close to what its spoken syllables predict, and caption-line start times (if given) are soft anchors.

    python scripts/pipeline/align_vo.py vo.wav script.txt [lines.json] [vo/timings.json]

lines.json (optional): [{"offset": ms, "text": "..."}...] caption lines; each line's first word is pulled toward its
offset. Output: {"turns": [{"turn": 1, "words": [{"w", "t", "end"}]}]} for plan/plan_src.py. Accuracy is a few tens
of ms on clean TTS; it prints a check table so you can eyeball it. Deterministic: same input, same output.
"""
import json
import re
import sys
import wave
from pathlib import Path

import numpy as np

HOP = 0.01  # s per frame

# spoken forms of tokens whose letters don't say how long they are
SPOKEN = {
    "2": "two", "10": "ten", "20": "twenty", "400": "four hundred", "2017": "twenty seventeen", "m": "meters",
}


def syllables(word):
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 1
    n = len(re.findall(r"[aeiouy]+", w))
    if w.endswith("e") and not w.endswith(("le", "ee")) and n > 1:
        n -= 1
    return max(1, n)


def spoken_syl(tok):
    key = re.sub(r"[^a-z0-9]", "", tok.lower())
    spoken = SPOKEN.get(key, tok)
    return sum(syllables(p) for p in spoken.split())


def weight(tok):
    return 0.45 + spoken_syl(tok)


def nuclei(path, T):
    """syllable nuclei: peaks of the 300-3000 Hz (voiced speech) loudness, >= 90 ms apart and >= 4 dB above the
    valley before them; returned as a cumulative count per 10 ms frame"""
    w = wave.open(str(path))
    sr, n, sw, ch = w.getframerate(), w.getnframes(), w.getsampwidth(), w.getnchannels()
    a = np.frombuffer(w.readframes(n), dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float64)
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    hop = int(sr * HOP)
    win = hop * 3
    freqs = np.fft.rfftfreq(win, 1 / sr)
    band = (freqs > 300) & (freqs < 3000)
    hann = np.hanning(win)
    e = np.array([np.sum(np.abs(np.fft.rfft(a[i * hop:i * hop + win] * hann))[band] ** 2) if i * hop + win <= len(a) else 0.0 for i in range(T)])
    db = 10 * np.log10(e + 1e-9)
    db = np.convolve(db, np.ones(5) / 5, mode="same")
    floor = np.percentile(db, 20)
    peaks = []
    last_valley = db[0]
    for i in range(1, T - 1):
        last_valley = min(last_valley, db[i])
        if db[i] >= db[i - 1] and db[i] > db[i + 1] and db[i] > floor + 8 and db[i] - last_valley >= 4:
            if peaks and i - peaks[-1] < 9:
                if db[i] > db[peaks[-1]]:
                    peaks[-1] = i
                continue
            peaks.append(i)
            last_valley = db[i]
    cum = np.zeros(T + 1)
    for p in peaks:
        cum[p + 1:] += 1
    return cum, len(peaks)


def envelope(path):
    w = wave.open(str(path))
    sr, n, sw, ch = w.getframerate(), w.getnframes(), w.getsampwidth(), w.getnchannels()
    a = np.frombuffer(w.readframes(n), dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float64)
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    a /= max(1e-9, np.abs(a).max())
    hop = int(sr * HOP)
    frames = len(a) // hop
    rms = np.sqrt(np.array([np.mean(a[i * hop:(i + 2) * hop] ** 2) for i in range(frames)]) + 1e-12)
    db = 20 * np.log10(rms)
    db = np.convolve(db, np.ones(3) / 3, mode="same")
    return db, len(a) / sr


def main(wav, txt, lines_json=None, out="vo/timings.json"):
    toks = Path(txt).read_text(encoding="utf8").split()
    db, dur = envelope(wav)
    T = len(db)
    lo, hi = np.percentile(db, 5), np.percentile(db, 95)
    # boundary cost: 0 in a gap, 1 at full loudness; a valley deeper than its ±40 ms neighborhood is cheaper still
    norm = np.clip((db - lo) / (hi - lo), 0, 1)
    pad = np.pad(db, 4, mode="edge")
    localmax = np.max(np.stack([pad[k:k + T] for k in range(9)]), axis=0)
    valley = np.clip((localmax - db) / 12, 0, 1)
    bcost = norm - 0.5 * valley

    speech = np.where(norm > 0.25)[0]
    s0, s1 = int(speech[0]), int(speech[-1]) + 1
    wts = np.array([weight(t) for t in toks])
    exp = wts * (s1 - s0) / wts.sum()  # expected frames per word

    anchors = {}
    if lines_json:
        lines = json.loads(Path(lines_json).read_text(encoding="utf8"))
        k = 0
        for ln in lines:
            anchors[k] = ln["offset"] / 1000 / HOP
            k += len(ln["text"].split())
    N = len(toks)
    cum, npk = nuclei(wav, T)
    syl = np.array([spoken_syl(t) for t in toks], dtype=float)
    syl_scale = npk / syl.sum()  # detected peaks per spoken syllable (fast speech merges some)
    W_DUR, W_B, W_PUNCT, W_ANCHOR, W_SYL = 1.0, 3.0, 2.0, 1.2, 1.6
    INF = 1e18
    # cost[i][t]: best cost with word i ENDING at frame t (boundary after word i at t)
    cost = np.full((N, T + 1), INF)
    back = np.zeros((N, T + 1), dtype=np.int32)
    dmin = 6  # 60 ms minimum word

    def bc(i, t):
        c = bcost[np.minimum(t, T - 1)] * W_B
        if re.search(r"[,.?!]$", toks[i]):
            c = c * W_PUNCT
        return c

    t_all = np.arange(T + 1)
    for i in range(N):
        dmax = int(min(T, exp[i] * 3.2 + 15))
        prev = np.full(T + 1, INF)
        if i == 0:
            prev[s0] = 0.0
        else:
            prev = cost[i - 1]
        best = np.full(T + 1, INF)
        arg = np.zeros(T + 1, dtype=np.int32)
        for d in range(dmin, dmax + 1):
            start = t_all - d
            ok = start >= 0
            c = np.full(T + 1, INF)
            c[ok] = prev[start[ok]] + W_DUR * np.log(d / exp[i]) ** 2 + W_SYL * (cum[t_all[ok]] - cum[start[ok]] - syl[i] * syl_scale) ** 2
            if i in anchors:
                c[ok] += W_ANCHOR * ((start[ok] - anchors[i]) / 25) ** 2
            better = c < best
            best[better] = c[better]
            arg[better] = start[better]
        best = best + (bc(i, t_all) if i < N - 1 else 0)
        cost[i] = best
        back[i] = arg
    # the last word ends near the speech end
    ends = np.arange(T + 1)
    tail = cost[N - 1] + 4 * ((ends - s1) / 10) ** 2
    t = int(np.argmin(tail))
    bounds = [t]
    for i in range(N - 1, -1, -1):
        t = int(back[i][t])
        bounds.append(t)
    bounds = bounds[::-1]  # N + 1 boundaries
    words = []
    for i, tok in enumerate(toks):
        a, b = bounds[i], bounds[i + 1]
        # the onset is where the loudness rises after the dip: walk forward through quiet frames (max 80 ms)
        on = a
        while on < b - 3 and on < a + 8 and norm[min(on, T - 1)] < 0.3:
            on += 1
        words.append({"w": tok, "t": round(on * HOP, 3), "end": round(b * HOP, 3)})
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(json.dumps({"source": "plan/align_vo.py (loudness-dip DP aligner)", "turns": [{"turn": 1, "words": words}]}, indent=1), encoding="utf8")
    print(f"{N} words, speech {s0 * HOP:.2f}-{s1 * HOP:.2f} s of {dur:.2f} s, {60 * N / ((s1 - s0) * HOP):.0f} wpm, "
          f"{npk} syllable peaks for {int(syl.sum())} spoken syllables")
    if anchors:
        errs = [words[i]["t"] - anchors[i] * HOP for i in anchors]
        print("line-start check (aligned - caption offset, s):", " ".join(f"{e:+.2f}" for e in errs))
    print("wrote", out)
    for w in words:
        print(f"{w['t']:6.2f} {w['end']:6.2f}  {w['w']}")


if __name__ == "__main__":
    a = sys.argv[1:]
    # pass "-" for no caption-line file
    main(a[0], a[1], a[2] if len(a) > 2 and a[2] != "-" else None, a[3] if len(a) > 3 else "vo/timings.json")
