"""Plug the picks of sfx_find.py into a cue-based SFX mixer (a module with CUES, BEDS, SR, fade and rms100_max, like a
project's plan/sfx_mix.py). Cues and beds named in picks.json play the picked file; the rest keep their synth.

    import sfx_files
    sfx_files.apply(S, "vo/sfx_real/picks.json")   # before S.main(...)

Level rule kept: the mixer levels each cue by a peak target and caps its loudest 100 ms against the speech. Real
recordings are spikier than synth (a click, then a quieter body), so a pick whose peak-to-loudest-100-ms ratio is
above 12 dB gets up to +6 dB over the peak target (the 100 ms cap still applies). Without it, stones, rustles and
crackles were buried under the music in the first test.
"""
import json
import subprocess
from pathlib import Path

import numpy as np

MAX_BOOST_DB = 6.0
CREST_OK_DB = 12.0


def load(S, path, start, dur):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{start:.4f}", "-t", f"{dur:.4f}", "-i", str(path), "-ac", "1",
                          "-ar", str(S.SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    x = x - x.mean()
    return S.fade(x / max(np.abs(x).max(), 1e-9), 0.003, min(0.25, 0.3 * len(x) / S.SR))


def _cue(S, p):
    def cue(_t0):
        x = load(S, p["file"], p["start"], p["dur"])
        crest = 20 * np.log10(1.0 / max(S.rms100_max(x), 1e-9))
        return x * 10 ** (min(MAX_BOOST_DB, max(0.0, crest - CREST_OK_DB)) / 20)
    return cue


def _bed(S, p):
    def bed(d):
        x = load(S, p["file"], p["start"], p["dur"])
        while len(x) < int(d * S.SR):
            x = np.concatenate([x, x])
        x = S.fade(x[: int(d * S.SR)].copy(), 0.6, 0.8)
        return x / np.abs(x).max()
    return bed


def apply(S, picks_path):
    picks = json.loads(Path(picks_path).read_text(encoding="utf8"))
    used = []
    for k, p in picks.items():
        if p.get("source") == "synth" or (p.get("synth_z") is not None and p["synth_z"] >= p["z"]):
            continue  # the synth cue scored best: keep it
        if k in S.BEDS:
            S.BEDS[k] = _bed(S, p)
        else:
            S.CUES[k] = _cue(S, p)
        used.append(k)
    print("sfx from files:", ", ".join(used) or "none")
    return used
