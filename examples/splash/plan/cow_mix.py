"""Mix for "Can Cows Make Red Milk?": voice + the story SFX (every one a pick of sfx_find.py: Openverse CC0 recordings or
Earshot renders, ranked by Earshot's listening model) on the plan's word-anchored cue times + the music bed, mastered to
-14 LUFS / -1 dBTP.

    python plan/cow_mix.py src/cow/plan.gen.json vo/cow_vo.wav vo/dl_cow_music/hide_and_sneak.wav vo/sfx_cow/picks.json \
        vo/cow_mix.wav vo/cow_mix_final.wav

Levels follow the skill (audio-and-voice.md): one-shots peak ~8 dB under the voice peak (SOFT overrides per cue) with
their loudest 100 ms >= 6 dB under the speech RMS; the meadow bed 26 dB under the speech; the music ~12 dB under the
speech with a -3 dB duck under the voice. The ending copies the reference: the music cuts out just before the burst, and
the burst is the one sound allowed OVER the voice (its loudest 100 ms ~8 dB above the speech RMS), with a few ricochet
pings and the casings under it. Instead of letting loudnorm fall back to its dynamic mode on the burst's peaks, the
master is a gain to -14 LUFS plus a look-ahead peak limiter (only the burst reaches it), checked with ffmpeg's loudnorm.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np


def _skill_scripts():
    """The cabron-shorts scripts folder for any agent (Claude Code, Codex, OpenCode, Antigravity); CABRON_SKILL overrides."""
    import os
    root, home = Path(__file__).resolve().parent.parent, Path.home()
    cands = ([Path(os.environ["CABRON_SKILL"])] if os.environ.get("CABRON_SKILL") else []) + \
        [root / d / "cabron-shorts" for d in (".claude/skills", ".agents/skills", ".opencode/skills", ".agent/skills")] + \
        [home / d / "cabron-shorts" for d in (".claude/skills", ".agents/skills", ".codex/skills", ".config/opencode/skills",
                                              ".gemini/config/skills", ".gemini/antigravity/skills")]
    for c in cands:
        if (c / "SKILL.md").exists(): return str(c / "scripts")
    raise SystemExit("cabron-shorts skill folder not found: set CABRON_SKILL to it")


sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, _skill_scripts())
import sfx_files  # noqa: E402
import sfx_mix as S  # noqa: E402

SR = S.SR
db = lambda x: 20 * np.log10(max(x, 1e-12))  # noqa: E731
# dB under the voice peak (default 8); transition sweeteners and textures quieter, the farmer's yelp and thud forward
SOFT = {"whoosh": 15, "shimmer": 10, "plop": 9, "munch": 9, "moo": 8, "squirt": 10, "fill": 11, "rumble": 9, "crunch": 7,
        "clink": 9, "bellow": 6, "pings": 9, "yelp": 7, "tumble": 6, "casings": 9}
PAN = {"whoosh": (-0.6, 0.6), "pings": (0.35, 0.5), "casings": (-0.15, -0.15), "yelp": (0.3, 0.3), "tumble": (0.35, 0.35)}
LOUD = {"burst": 8.0}  # loudest 100 ms this many dB ABOVE the speech RMS
EXTRA = {"pings": [0.27, 0.58]}  # more ricochets during the burst (s after the cue), a little quieter each
BEDS = {"meadow": "A2"}  # bed -> the act it stops at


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


def main(plan_p, vo_p, music_p, picks_p, out_p, master_p):
    plan = json.loads(Path(plan_p).read_text(encoding="utf8"))
    total = int(plan["duration_s"] * SR)
    vo = S.read_wav(vo_p)
    vo = np.concatenate([vo, np.zeros(max(0, total - len(vo)))])[:total]
    w = int(0.1 * SR)
    r = np.sqrt(np.array([np.mean(vo[i:i + w] ** 2) for i in range(0, len(vo) - w, w)]) + 1e-12)
    speech_rms = np.sqrt(np.mean(r[r > r.max() * 0.1] ** 2))
    vo_peak = np.abs(vo).max()
    print(f"voice: peak {db(vo_peak):.1f} dBFS, speech RMS {db(speech_rms):.1f} dBFS")
    acts = {a["id"]: a["t"] for a in plan.get("acts", [])}

    # every cue plays its pick (sfx_files keeps the loading, trimming and the crest boost of spiky recordings)
    S.CUES.clear()
    S.BEDS.clear()
    for k in BEDS:
        S.BEDS[k] = None
    used = sfx_files.apply(S, picks_p)
    missing = sorted({c["id"] for c in plan["sfx"]} - set(used))
    if missing:
        raise SystemExit(f"no pick for: {', '.join(missing)}")

    sfx = np.zeros((2, total))
    burst_t = None

    def place(x, t0, kind):
        p0, p1 = PAN.get(kind, (0, 0))
        pan = np.linspace(p0, p1, len(x))
        st = np.stack([x * np.sqrt(1 - pan), x * np.sqrt(1 + pan)])
        a = int(t0 * SR)
        b = min(total, a + len(x))
        if b > a:
            sfx[:, a:b] += st[:, : b - a]

    for cue in plan["sfx"]:
        kind, t0 = cue["id"], cue["t"]
        if kind in BEDS:
            end = acts.get(BEDS[kind], plan["duration_s"])
            x = S.BEDS[kind](end - t0 + 0.4)
            g = speech_rms * 10 ** (-26 / 20) / S.rms100_max(x)
            x = x * g
            note = "bed"
        elif kind in LOUD:
            x = S.CUES[kind](t0)
            x = x * speech_rms * 10 ** (LOUD[kind] / 20) / S.rms100_max(x)
            burst_t = t0
            note = f"LOUD (+{LOUD[kind]:.0f} dB over the speech RMS)"
        else:
            x = S.CUES[kind](t0)
            g = vo_peak * 10 ** (-SOFT.get(kind, 8) / 20)
            g *= min(1.0, speech_rms * 10 ** (-6 / 20) / max(S.rms100_max(x * g), 1e-9))
            x = x * g
            note = ""
        place(x, t0, kind)
        print(f"{t0:6.2f}s {kind:9s} peak {db(np.abs(x).max()):6.1f} dBFS, loudest 100 ms {db(S.rms100_max(x)):6.1f} dBFS {note}")
        for k, dt in enumerate(EXTRA.get(kind, [])):
            place(x * 10 ** (-(2 + 2 * k) / 20), t0 + dt, kind)
            print(f"{t0 + dt:6.2f}s {kind:9s} (again, -{2 + 2 * k} dB)")

    mix = vo[None, :] + sfx
    mus = S.load_music(music_p, total)
    mono = mus.mean(axis=0)
    w4 = int(0.4 * SR)
    rr = np.sqrt(np.array([np.mean(mono[i:i + w4] ** 2) for i in range(0, total - w4, w4)]) + 1e-12)
    mus_rms = np.sqrt(np.mean(rr[rr > rr.max() * 0.1] ** 2))
    g = speech_rms * 10 ** (-12 / 20) / mus_rms
    e = S.env_follow(vo, 0.03, 0.35)
    gain = g * (1 - (1 - 10 ** (-3 / 20)) * np.clip(e / (vo_peak * 0.15), 0, 1))
    n0 = int(0.3 * SR)
    gain[:n0] *= np.linspace(0, 1, n0)
    if burst_t is not None:
        # the payoff: the music cuts out just before the burst, so the gunfire lands alone
        a, b = int((burst_t - 0.16) * SR), int((burst_t - 0.02) * SR)
        gain[a:b] *= np.linspace(1, 0, b - a)
        gain[b:] = 0
    mix += mus * gain
    print(f"music: bed {db(mus_rms * g):.1f} dBFS RMS (speech {db(speech_rms):.1f}), out at {burst_t - 0.02:.2f}s" if burst_t else "music: no cut")
    # the very end: a short fade on the last 80 ms only (the burst's tail runs to the end of the picture)
    nf = int(0.08 * SR)
    mix[:, -nf:] *= np.linspace(1, 0, nf)
    S.write_wav(out_p, mix * 0.5 / np.abs(mix).max())
    print("wrote", out_p, f"({total / SR:.2f} s)")

    # master: gain to -14 LUFS integrated, then the look-ahead limiter at -2 dBFS sample peak (true peak <= -1 dBTP);
    # the limiter only touches the burst, so repeat the gain step once for the loudness it takes away
    x = mix * 0.5 / np.abs(mix).max()
    gain_db = -14 - float(measure(out_p)["input_i"])
    for it in range(3):
        y, gs = lookahead_limit(x * 10 ** (gain_db / 20), 10 ** (-2 / 20))
        S.write_wav(master_p, y)
        m = measure(master_p)
        print(f"master pass {it + 1}: {m['input_i']} LUFS, {m['input_tp']} dBTP, LRA {m['input_lra']}, "
              f"limiter max reduction {db(gs.min()):.1f} dB")
        err = -14 - float(m["input_i"])
        if abs(err) < 0.15 and float(m["input_tp"]) <= -1.0:
            break
        gain_db += err
    print("mastered", master_p)


if __name__ == "__main__":
    main(*sys.argv[1:7])
