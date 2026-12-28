"""The mouth of whoever speaks, from the finished voice:  python plan/mouth.py <vo.wav> <timings.json> <out.ts>
Letters give the lip shape (closed for m b p, teeth on the lip for f v, round for o u w, wide for e i), the recording gives the opening. 60 looks a
second, three numbers each: open 0..1, round -1 .. wide 1, teeth 0..1. Used through `mouthFrom(MOUTH)` in src/inkbeat/char/speak.ts."""
import json, re, sys, wave
import numpy as np
FPS = 60
# shape: (open, wide, teeth, weight in time)
SH = {"M": (0, 0.0, 0, 1.0), "F": (.12, .25, 1, 1.0), "A": (1, .15, .15, 2.2), "E": (.62, .7, .35, 2.0), "I": (.36, 1, .6, 1.8), "O": (.8, -.75, 0, 2.2), "U": (.34, -1, 0, 2.0), "W": (.16, -1, 0, .9), "R": (.3, -.45, .2, .9), "S": (.16, .55, 1, 1.0), "X": (.24, -.6, .9, 1.1), "L": (.42, .3, .1, .9), "T": (.24, .35, .55, .8), "K": (.32, .2, .1, .8), "H": (.4, .1, 0, .6)}
WHOLE = {"the": "TE", "a": "E", "to": "TU", "two": "TU", "you": "IU", "your": "IO", "one": "WAT", "once": "WATS", "who": "HU", "do": "TU", "does": "TAS", "was": "WAS", "says": "SES", "said": "SET", "of": "AF", "eyes": "AIS", "people": "MIMOL", "i": "AI", "i'm": "AIM", "are": "AR", "were": "WER", "where": "WER", "there": "TER", "they": "TEI", "hour": "AUR", "hours": "AURS", "hic": "HIK", "eight": "EIT", "love": "LAF", "some": "SAM", "come": "KAM", "door": "TOR", "would": "WUT", "could": "KUT", "should": "XUT", "enough": "INAF", "laugh": "LAF", "island": "AILAT", "know": "TO", "knew": "TU", "night": "TAIT", "friend": "FRET", "heart": "HART", "great": "KREIT", "because": "MIKOS"}
RULES = [(r"tch|ch|sh|tion|sion", "X"), (r"igh", "AI"), (r"eigh|ay|ai|ei|ey", "EI"), (r"oo|ew|ue|ou(?=[a-z]*p$)", "U"), (r"ow$|oa|oe", "OU"), (r"ou|ow", "AU"), (r"oi|oy", "OI"), (r"ee|ea|ie", "I"), (r"au|aw", "O"), (r"ph|gh$", "F"), (r"th", "L"), (r"wh|qu", "W"), (r"ck", "K"), (r"ng|nk", "K"), (r"dge|ge(?=$)|j", "X"), (r"[mbp]+", "M"), (r"[fv]+", "F"), (r"[sz]+|c(?=[eiy])", "S"), (r"[tdn]+", "T"), (r"[kgcqx]+", "K"), (r"l+", "L"), (r"r+", "R"), (r"w", "W"), (r"h", "H"), (r"y(?=[aeiou])", "I"), (r"a", "A"), (r"e", "E"), (r"[iy]", "I"), (r"o", "O"), (r"u", "A")]
NUM = {"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine"}

def shapes(w):
    w = re.sub(r"[^a-z']", "", "".join(NUM.get(c, c) for c in w.lower()))
    if w in WHOLE: return WHOLE[w]
    w = w.replace("'", ""); w = re.sub(r"^kn", "n", w); w = re.sub(r"^wr", "r", w); w = re.sub(r"mb$", "m", w)
    m = re.match(r"^(.*[^aeiou])([aeiou])([^aeiouwxr])e(s?)$", w)  # magic e: make, time, nose
    if m: a, v, c, s = m.groups(); return conv(a) + {"a": "EI", "e": "I", "i": "AI", "o": "OU", "u": "U"}[v] + conv(c) + conv(s)
    if len(w) > 3 and w.endswith("e"): w = w[:-1]
    if len(w) > 3: w = re.sub(r"(?<=[^aeioutd])ed$", "d", w)
    return conv(w) or "E"
def conv(w):
    out = ""; i = 0
    while i < len(w):
        for r, s in RULES:
            m = re.compile(r).match(w, i)
            if m and m.end() > i: out += s; i = m.end(); break
        else: i += 1
    return out

def main(wav, tim, out):
    f = wave.open(wav); sr, ch = f.getframerate(), f.getnchannels(); assert f.getsampwidth() == 2, "16 bit wav wanted"
    x = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float64).reshape(-1, ch).mean(1) / 32768
    j = json.load(open(tim, encoding="utf8")); W = [w for t in j["turns"] for w in t["words"]]; n = int(len(x) / sr * FPS) + 2
    # loudness of the voiced part (below 3 kHz: an s is loud but keeps the jaw shut)
    h = sr // FPS; win = int(sr * .03); env = np.zeros(n); fr = np.fft.rfftfreq(win, 1 / sr); band = (fr > 120) & (fr < 3000)
    for i in range(n):
        s = x[max(0, i * h - win // 2):][:win]
        if len(s) == win: env[i] = np.sqrt((np.abs(np.fft.rfft(s * np.hanning(win)))[band] ** 2).sum()) / win
    ref = np.percentile(env[env > env.max() * .02], 85); loud = np.clip(env / ref, 0, 1.25) ** .55
    P = np.zeros((n, 3)); P[:, 1] = 0; shut = np.zeros(n)
    for w in W:
        S = shapes(w["w"]); a, b = w["t"], max(w["end"], w["t"] + .08); q = np.array([SH[c][3] for c in S]); e = a + np.concatenate([[0], np.cumsum(q) / q.sum()]) * (b - a)
        for c, s, t in zip(S, e, e[1:]):
            i, k = int(round(s * FPS)), max(int(round(s * FPS)) + 1, int(round(t * FPS))); P[i:k] = SH[c][:3]
            if c in "MF": m = (i + k) // 2; shut[max(0, m - 1):m + 2] = 1 if c == "M" else .6
    g = np.exp(-.5 * (np.arange(-6, 7) / 1.45) ** 2); g /= g.sum(); Q = np.stack([np.convolve(P[:, c], g, "same") for c in range(3)], 1)   # the lips glide
    Q[:, 0] *= np.convolve(np.clip(loud, .12, 1.1), g, "same"); L = np.convolve(shut, [.25, .5, 1, .5, .25], "same").clip(0, 1); Q[:, 0] *= 1 - L * np.where(shut == .6, .6, 1)
    sp = Q[Q[:, 0] > .08, 0]; Q[:, 0] = np.clip(Q[:, 0] * .92 / max(.2, np.percentile(sp, 94)), 0, 1.05)   # the biggest vowels of this voice open the mouth fully
    # the picture leads the sound by one frame: eyes accept that, the other way round looks late
    Q = np.roll(Q, -2, 0); Q[-2:] = 0; enc = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
    q = lambda v: enc[int(round(min(1, max(0, v)) * 61))]
    d = "".join(q(o) + q((r + 1) / 2) + q(t) for o, r, t in Q)
    open(out, "w", encoding="utf8", newline="\n").write(f"// written by plan/mouth.py from the voice: open, round..wide, teeth, {FPS} times a second\nexport const MOUTH = {{ fps: {FPS}, d: \"{d}\" }};\n")
    print(f"{out}: {n / FPS:.1f} s, {len(W)} words, mouth open more than half {(Q[:, 0] > .5).mean() * 100:.0f}% of the time, closed {(Q[:, 0] < .06).mean() * 100:.0f}%")
if __name__ == "__main__":
    if sys.argv[1] == "--shapes": print(" ".join(f"{w}={shapes(w)}" for w in sys.argv[2:]))
    else: main(*sys.argv[1:4])
