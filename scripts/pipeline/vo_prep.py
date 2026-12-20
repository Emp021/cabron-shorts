"""Voice-over prep: silence cut (same as the HF Space NeuralFalcon/Remove-Silence-From-Audio) + word timings + txt.

Usage: python -I plan/vo_prep.py <raw_audio> <script.txt> <out_stem>
Writes <out_stem>.wav (silence-cut), <out_stem>_timings.json (planner format: turns[0].words[{w,t,end}]),
<out_stem>.txt (the script) and <out_stem>_cuts.json (kept ranges, in ms of the raw audio).

Silence cut = pydub 0.25.1 split_on_silence(min_silence_len=100, silence_thresh=-45, keep_silence=50); if no chunks,
retry with thresh = file dBFS - 16; chunks are concatenated end to end with no crossfade (exactly what the Space does).
Word timings: faster-whisper word timestamps on the cut audio, then each script word takes the time of the matching
recognised word (difflib alignment); unmatched script words are spread over the gap between their neighbours.
"""
import difflib
import json
import re
import sys
from pathlib import Path

from pydub import AudioSegment
from pydub.silence import detect_nonsilent

MIN_SIL, THRESH, KEEP = 100, -45, 50


def kept_ranges(sound, thresh):
    # same range logic as pydub 0.25.1 split_on_silence
    rngs = [[s - KEEP, e + KEEP] for s, e in detect_nonsilent(sound, MIN_SIL, thresh, 1)]
    for a, b in zip(rngs, rngs[1:]):
        if b[0] < a[1]:
            a[1] = (a[1] + b[0]) // 2
            b[0] = a[1]
    return [(max(s, 0), min(e, len(sound))) for s, e in rngs]


def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))


def main():
    raw, script_p, stem = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    sound = AudioSegment.from_file(raw)
    rngs = kept_ranges(sound, THRESH)
    if not rngs:
        rngs = kept_ranges(sound, sound.dBFS - 16)
    out = AudioSegment.empty()
    for s, e in rngs:
        out += sound[s:e]
    if len(out) == 0:
        out, rngs = sound, [(0, len(sound))]
    stem.parent.mkdir(parents=True, exist_ok=True)
    wav = stem.with_suffix(".wav")
    out.export(wav, format="wav")
    (stem.parent / (stem.name + "_cuts.json")).write_text(json.dumps({"raw_ms": len(sound), "kept": rngs}, indent=1))

    script = script_p.read_text(encoding="utf-8").strip()
    (stem.with_suffix(".txt")).write_text(script + "\n", encoding="utf-8")
    sw = script.split()

    from faster_whisper import WhisperModel
    model = WhisperModel("small.en", device="cpu", compute_type="int8")
    segs, _ = model.transcribe(str(wav), word_timestamps=True, beam_size=5, initial_prompt=script)
    rec = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]

    a, b = [norm(w) for w in sw], [norm(w[0]) for w in rec]
    times = [None] * len(sw)
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal" or (tag == "replace" and i2 - i1 == j2 - j1):
            for k in range(i2 - i1):
                times[i1 + k] = [rec[j1 + k][1], rec[j1 + k][2]]
        elif tag == "replace" and j2 > j1:  # n script words <-> m recognised words: share the span
            t0, t1 = rec[j1][1], rec[j2 - 1][2]
            n = i2 - i1
            for k in range(n):
                times[i1 + k] = [t0 + (t1 - t0) * k / n, t0 + (t1 - t0) * (k + 1) / n]
    dur = len(out) / 1000
    missing = [i for i, t in enumerate(times) if t is None]
    for i in missing:  # spread over the gap between known neighbours
        p = next((times[j][1] for j in range(i - 1, -1, -1) if times[j]), 0.0)
        q = next((times[j][0] for j in range(i + 1, len(sw)) if times[j]), dur)
        times[i] = [p, max(p, q)]
    words = []
    for w, (t, e) in zip(sw, times):
        words.append({"w": w, "t": round(t, 3), "end": round(max(e, t + 0.02), 3)})
    js = {"turns": [{"turn": 0, "words": words}], "duration": round(dur, 3)}
    (stem.parent / (stem.name + "_timings.json")).write_text(json.dumps(js, indent=1), encoding="utf-8")
    print(f"raw {len(sound)/1000:.2f}s -> cut {dur:.2f}s, {len(rngs)} chunks; {len(sw)} words, "
          f"{len(rec)} recognised, {len(missing)} interpolated")
    print(" ".join(f"{w['w']}@{w['t']:.2f}" for w in words))


if __name__ == "__main__":
    main()
