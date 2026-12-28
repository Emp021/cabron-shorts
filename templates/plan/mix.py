"""The mix of a Short: voice + story sounds (sfx_find.py picks) on the plan's word-anchored times + a real music track, mastered to
-14 LUFS / -1 dBTP. Run by plan/batch_sound.py; alone:

    python plan/mix.py src/x/plan.gen.json vo/x/x_vo.wav <music> vo/sfx_x/picks_final.json vo/x/x_mix.wav vo/x/x_mix_final.wav <offset>

Levels (audio-and-voice.md): one-shots peak ~8 dB under the voice peak (SOFT per cue), loudest 100 ms >= 6 dB under the speech RMS; music
~10 dB under the speech with a 3 dB duck under the voice, a short fade-in and a fade-out. A whoosh is loudest ON its cut. Every sound is then
checked against voice + music (plan/sound_check.py -> vo/x/sound_check.json).
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from project import scripts  # noqa: E402

sys.path.insert(0, str(scripts()))
import sfx_files  # noqa: E402
import sound_check as SC  # noqa: E402

SR = 48000
CUES: dict = {}
BEDS: dict = {}
SKIP: set = set()  # cue ids to leave out
MUSIC_DB, DUCK_DB = -10, 3  # a real full-band track sits audibly ~10 dB under the speech
SOFT: dict = {}  # dB under the voice peak, per cue
LEFT: list = []  # cues of the plan that got no sound (batch_sound.py)
PAN: dict = {}  # left/right at the start and the end, per cue
db = lambda x: 20 * np.log10(max(x, 1e-12))  # noqa: E731


def read_wav(p):
    w = wave.open(str(p))
    sr, n, ch, sw = w.getframerate(), w.getnframes(), w.getnchannels(), w.getsampwidth()
    a = np.frombuffer(w.readframes(n), dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float64) / (2 ** (8 * sw - 1))
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    if sr != SR:  # linear resample (speech only; fine for a premaster)
        x = np.arange(int(len(a) * SR / sr)) * sr / SR
        a = np.interp(x, np.arange(len(a)), a)
    return a


def write_wav(p, a):
    """mono (n,) or stereo (2, n)"""
    a = np.clip(np.atleast_2d(a), -1, 1)
    with wave.open(str(p), "wb") as w:
        w.setnchannels(a.shape[0])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((a.T * 32767).astype(np.int16).tobytes())


def fade(x, a=0.004, b=0.02):
    n = len(x)
    ia, ib = min(n, int(a * SR)), min(n, int(b * SR))
    if ia:
        x[:ia] *= np.linspace(0, 1, ia)
    if ib:
        x[-ib:] *= np.linspace(1, 0, ib)
    return x


def load_music(p, n):
    """decode to 48 kHz stereo float, skip the leading silence, return the first n samples (2, n)"""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    m = np.frombuffer(raw, dtype=np.float32).astype(np.float64).reshape(-1, 2).T
    start = int(np.argmax(np.abs(m).max(axis=0) > 0.01))
    m = m[:, start:start + n]
    return np.pad(m, ((0, 0), (0, n - m.shape[1])))


def env_follow(x, att, rel):
    """peak envelope with attack/release times (s), decimated to 1 ms and back for speed"""
    h = SR // 1000
    e = np.abs(x[: len(x) // h * h]).reshape(-1, h).max(axis=1)
    a, r = np.exp(-1 / (att * 1000)), np.exp(-1 / (rel * 1000))
    out = np.empty_like(e)
    acc = 0.0
    for i, v in enumerate(e):
        acc = a * acc + (1 - a) * v if v > acc else r * acc + (1 - r) * v
        out[i] = acc
    out = np.repeat(out, h)
    return np.pad(out, (0, len(x) - len(out)), mode="edge")


def rms100_max(x):
    w = int(0.1 * SR)
    if len(x) < w:
        return np.sqrt(np.mean(x ** 2))
    c = np.cumsum(np.concatenate([[0], x ** 2]))
    return np.sqrt(((c[w:] - c[:-w]) / w).max())


def lookahead_limit(x, thr, att=0.004, rel=0.08):
    """peak limiter: per-sample gain min(1, thr/|x|) taken as a running minimum over the look-ahead window, then
    smoothed (release). x: (2, n)"""
    pk = np.abs(x).max(axis=0)
    g = np.minimum(1.0, thr / np.maximum(pk, 1e-12))
    w = int(att * SR)
    # running min over [i, i + w]: so the gain is already down when the peak arrives
    from numpy.lib.stride_tricks import sliding_window_view
    gp = np.pad(g, (0, w), mode="edge")
    gmin = sliding_window_view(gp, w + 1).min(axis=1)
    # release: the gain recovers with a one-pole filter, never above the required gain; run on 1 ms blocks
    h = SR // 1000
    nb = len(gmin) // h + 1
    blk = np.pad(gmin, (0, nb * h - len(gmin)), mode="edge").reshape(nb, h).min(axis=1)
    r = np.exp(-1 / (rel * 1000))
    out = np.empty_like(blk)
    acc = 1.0
    for i, v in enumerate(blk):
        acc = v if v < acc else r * acc + (1 - r) * v
        out[i] = acc
    gs = np.repeat(out, h)[: len(g)]
    # the block gain is a step: smooth it over 1 ms so it never clicks
    k = np.ones(h) / h
    gs = np.minimum(np.convolve(gs, k, mode="same"), gmin)
    return x * gs[None, :], gs


def measure(p):
    flt = "loudnorm=I=-14:TP=-1.5:LRA=7:print_format=json"
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", p, "-af", flt, "-f", "null", "-"], capture_output=True, text=True)
    return json.loads(r.stderr[r.stderr.rfind("{"): r.stderr.rfind("}") + 1])


def main(plan_p, vo_p, music_p, picks_p, out_p, master_p, offset="0"):
    plan = json.loads(Path(plan_p).read_text(encoding="utf8"))
    total = int(plan["duration_s"] * SR)
    vo = read_wav(vo_p)
    vo = np.concatenate([vo, np.zeros(max(0, total - len(vo)))])[:total]
    w = int(0.1 * SR)
    r = np.sqrt(np.array([np.mean(vo[i:i + w] ** 2) for i in range(0, len(vo) - w, w)]) + 1e-12)
    speech_rms = np.sqrt(np.mean(r[r > r.max() * 0.1] ** 2))
    vo_peak = np.abs(vo).max()
    print(f"voice: peak {db(vo_peak):.1f} dBFS, speech RMS {db(speech_rms):.1f} dBFS")

    CUES.clear()
    BEDS.clear()
    used = sfx_files.apply(sys.modules[__name__], picks_p)
    missing = sorted({c["id"] for c in plan["sfx"]} - set(used) - SKIP)
    if missing:
        raise SystemExit(f"no pick for: {', '.join(missing)}")

    sfx, placed, picks = np.zeros((2, total)), [], json.loads(Path(picks_p).read_text(encoding="utf8"))
    for cue in plan["sfx"]:
        if cue["id"] in SKIP:
            continue
        kind, t0 = cue["id"], cue["t"]
        x = CUES[kind](t0)
        x = x / max(np.abs(x).max(), 1e-9)  # picks are not peak-normalized: SOFT must be relative to the voice peak
        g = vo_peak * 10 ** (-SOFT.get(kind, 8) / 20)
        g *= min(1.0, speech_rms * 10 ** (-6 / 20) / max(rms100_max(x * g), 1e-9))
        x = x * g
        p0, p1 = PAN.get(kind, (0, 0))
        pan = np.linspace(p0, p1, len(x))
        st = np.stack([x * np.sqrt(1 - pan), x * np.sqrt(1 + pan)])
        at = max(0, SC.cut(plan, t0) - SC.loudest(x) if SC.base(kind) in SC.MOVES else t0)
        a = int(at * SR)
        placed.append((kind, t0, at, x, picks.get(kind, {}).get("file", kind)))
        b = min(total, a + len(x))
        if b > a:
            sfx[:, a:b] += st[:, : b - a]
        print(f"{at:6.2f}s {kind:9s} peak {db(np.abs(x).max()):6.1f} dBFS, loudest 100 ms {db(rms100_max(x)):6.1f} dBFS")

    mix = vo[None, :] + sfx
    # the music from the reference's offset
    tmp = str(Path(out_p).with_name("_music_cut.wav"))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", offset, "-i", music_p, "-t", f"{total / SR + 0.5:.2f}", "-ar", str(SR), "-ac", "2", tmp], check=True)
    mus = load_music(tmp, total)
    mono = mus.mean(axis=0)
    w4 = int(0.4 * SR)
    rr = np.sqrt(np.array([np.mean(mono[i:i + w4] ** 2) for i in range(0, total - w4, w4)]) + 1e-12)
    mus_rms = np.sqrt(np.mean(rr[rr > rr.max() * 0.1] ** 2))
    g = speech_rms * 10 ** (MUSIC_DB / 20) / mus_rms
    e = env_follow(vo, 0.03, 0.35)
    gain = g * (1 - (1 - 10 ** (-DUCK_DB / 20)) * np.clip(e / (vo_peak * 0.15), 0, 1))
    n0, n1 = int(0.3 * SR), int(1.0 * SR)
    gain[:n0] *= np.linspace(0, 1, n0)
    gain[-n1:] *= np.linspace(1, 0, n1)
    mix += mus * gain
    SC.save(Path(out_p).parent.name, SC.check(plan, placed, vo + (mus * gain).mean(axis=0), LEFT), len(placed))
    print(f"music: from {offset} s, bed {db(mus_rms * g):.1f} dBFS RMS (speech {db(speech_rms):.1f})")
    nf = int(0.08 * SR)
    mix[:, -nf:] *= np.linspace(1, 0, nf)
    x = mix * 0.5 / np.abs(mix).max()
    write_wav(out_p, x)
    gain_db = -14 - float(measure(out_p)["input_i"])
    for it in range(6):
        y, gs = lookahead_limit(x * 10 ** (gain_db / 20), 10 ** (-2 / 20))
        write_wav(master_p, y)
        m = measure(master_p)
        print(f"master pass {it + 1}: {m['input_i']} LUFS, {m['input_tp']} dBTP, LRA {m['input_lra']}, limiter {db(gs.min()):.1f} dB")
        err = -14 - float(m["input_i"])
        if abs(err) < 0.15 and float(m["input_tp"]) <= -1.0:
            break
        gain_db += err
    Path(tmp).unlink(missing_ok=True)
    print("mastered", master_p)


if __name__ == "__main__":
    main(*sys.argv[1:8])
