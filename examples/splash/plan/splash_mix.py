"""Mix for the "splash revenge" Short (adapted from plan/anx2_mix.py): voice + story SFX (sfx_find.py picks: Openverse
CC0 or Earshot, plus CC0 picks reused from earlier Shorts) on the plan's word-anchored cue times + a real music
track, mastered to -14 LUFS / -1 dBTP.

    python plan/splash_mix.py src/splash/plan.gen.json vo/splash/splash_vo.wav <music.wav> \
        vo/sfx_splash/picks_final.json vo/splash/splash_mix.wav vo/splash/splash_mix_final.wav <offset>

Levels (audio-and-voice.md): one-shots peak ~8 dB under the voice peak (SOFT per cue), loudest 100 ms >= 6 dB under
the speech RMS; music ~8 dB under the speech with a -2 dB duck (this soft bed was inaudible at -14/-3) under the voice, a 0.3 s fade-in and a 0.5 s fade-out.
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
from cow_mix import lookahead_limit, measure  # noqa: E402

SR = S.SR
db = lambda x: 20 * np.log10(max(x, 1e-12))  # noqa: E731
SKIP: set = set()  # no room tone / noise beds (user rule)
MUSIC_DB, DUCK_DB = -10, 3  # a real full-band track sits audibly ~10 dB under the speech (user rule: music must be heard)
SOFT = {"splash": 6, "splash2": 8, "car": 10, "drip": 13, "whoosh": 15, "bass": 12, "shuffle": 13, "crickets": 16, "rustle": 11,
        "scribble": 12, "rain": 15, "door": 10, "rev": 8, "birds": 17}
PAN = {"whoosh": (-0.6, 0.6), "car": (-0.7, 0.5), "rev": (-0.3, 0.2), "crickets": (-0.2, 0.2), "rain": (-0.1, 0.1)}


def main(plan_p, vo_p, music_p, picks_p, out_p, master_p, offset="0"):
    plan = json.loads(Path(plan_p).read_text(encoding="utf8"))
    total = int(plan["duration_s"] * SR)
    vo = S.read_wav(vo_p)
    vo = np.concatenate([vo, np.zeros(max(0, total - len(vo)))])[:total]
    w = int(0.1 * SR)
    r = np.sqrt(np.array([np.mean(vo[i:i + w] ** 2) for i in range(0, len(vo) - w, w)]) + 1e-12)
    speech_rms = np.sqrt(np.mean(r[r > r.max() * 0.1] ** 2))
    vo_peak = np.abs(vo).max()
    print(f"voice: peak {db(vo_peak):.1f} dBFS, speech RMS {db(speech_rms):.1f} dBFS")

    S.CUES.clear()
    S.BEDS.clear()
    used = sfx_files.apply(S, picks_p)
    missing = sorted({c["id"] for c in plan["sfx"]} - set(used) - SKIP)
    if missing:
        raise SystemExit(f"no pick for: {', '.join(missing)}")

    sfx = np.zeros((2, total))
    for cue in plan["sfx"]:
        if cue["id"] in SKIP:
            continue
        kind, t0 = cue["id"], cue["t"]
        x = S.CUES[kind](t0)
        x = x / max(np.abs(x).max(), 1e-9)  # picks are not peak-normalized: SOFT must be relative to the voice peak
        g = vo_peak * 10 ** (-SOFT.get(kind, 8) / 20)
        g *= min(1.0, speech_rms * 10 ** (-6 / 20) / max(S.rms100_max(x * g), 1e-9))
        x = x * g
        p0, p1 = PAN.get(kind, (0, 0))
        pan = np.linspace(p0, p1, len(x))
        st = np.stack([x * np.sqrt(1 - pan), x * np.sqrt(1 + pan)])
        a = int(max(0, t0) * SR)
        b = min(total, a + len(x))
        if b > a:
            sfx[:, a:b] += st[:, : b - a]
        print(f"{t0:6.2f}s {kind:9s} peak {db(np.abs(x).max()):6.1f} dBFS, loudest 100 ms {db(S.rms100_max(x)):6.1f} dBFS")

    mix = vo[None, :] + sfx
    # the music from the reference's offset
    tmp = str(Path(out_p).with_name("_music_cut.wav"))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", offset, "-i", music_p, "-t", f"{total / SR + 0.5:.2f}", "-ar", str(SR), "-ac", "2", tmp], check=True)
    mus = S.load_music(tmp, total)
    mono = mus.mean(axis=0)
    w4 = int(0.4 * SR)
    rr = np.sqrt(np.array([np.mean(mono[i:i + w4] ** 2) for i in range(0, total - w4, w4)]) + 1e-12)
    mus_rms = np.sqrt(np.mean(rr[rr > rr.max() * 0.1] ** 2))
    g = speech_rms * 10 ** (MUSIC_DB / 20) / mus_rms
    e = S.env_follow(vo, 0.03, 0.35)
    gain = g * (1 - (1 - 10 ** (-DUCK_DB / 20)) * np.clip(e / (vo_peak * 0.15), 0, 1))
    n0, n1 = int(0.3 * SR), int(1.0 * SR)
    gain[:n0] *= np.linspace(0, 1, n0)
    gain[-n1:] *= np.linspace(1, 0, n1)
    mix += mus * gain
    print(f"music: from {offset} s, bed {db(mus_rms * g):.1f} dBFS RMS (speech {db(speech_rms):.1f})")
    nf = int(0.08 * SR)
    mix[:, -nf:] *= np.linspace(1, 0, nf)
    x = mix * 0.5 / np.abs(mix).max()
    S.write_wav(out_p, x)
    gain_db = -14 - float(measure(out_p)["input_i"])
    for it in range(6):
        y, gs = lookahead_limit(x * 10 ** (gain_db / 20), 10 ** (-2 / 20))
        S.write_wav(master_p, y)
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
