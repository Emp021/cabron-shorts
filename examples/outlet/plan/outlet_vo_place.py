"""Places the silence-cut voice chunks of "How Outlets Really Work" on the Short's timeline.

The VO is the worker's four lines, cut exactly like the HF Space (plan/vo_prep.py -> vo/outlet/outlet_vo_cuts.json,
chunks c0..c7 exported unchanged from the raw take). This Short is mostly picture, so each chunk is placed at its line's
start (no crossfades, no time-stretch: the audio of every chunk is untouched), and the word timings are the chunk's own
Whisper word times shifted by its placement.

    python -I plan/outlet_vo_place.py      -> vo/outlet/outlet_vo_placed.wav + vo/outlet/outlet_timings.json
"""
import json
from pathlib import Path

from pydub import AudioSegment

V = Path("vo/outlet")
LEAD = 0.04  # each chunk keeps 50 ms of room tone before its first word
TAIL = 0.9  # the picture ends after the last word (a beat for the punchline to land)
# chunk, start (s on the Short's timeline), its words [(word, start, end) inside the chunk]
LINES = [
    (0, 3.50, [("Huh?!", 0.0, 0.30)]),
    (1, 4.20, [("Somebody", 0.0, 0.48), ("just", 0.48, 0.66), ("plugged", 0.66, 0.94), ("in", 0.94, 1.06), ("a", 1.06, 1.18), ("phone!", 1.18, 1.42)]),
    (2, 6.95, [("Peanut!", 0.0, 0.46)]),
    (3, 7.70, [("Wake", 0.0, 0.24), ("up,", 0.24, 0.46), ("buddy,", 0.46, 0.66), ("we've", 0.84, 1.06), ("got", 1.06, 1.2), ("work", 1.2, 1.38), ("to", 1.38, 1.58), ("do!", 1.58, 1.84)]),
    (4, 13.00, [("Faster!", 0.0, 0.44), ("Faster!", 0.64, 1.02)]),
    (5, 21.90, [("Two", 0.0, 0.3), ("percent...", 0.3, 0.72)]),
    (6, 23.20, []),  # the sigh
    (7, 23.95, [("We're", 0.0, 0.18), ("gonna", 0.18, 0.36), ("need", 0.36, 0.48), ("a", 0.48, 0.64), ("bigger", 0.64, 0.86), ("hamster.", 0.86, 1.34)]),
]


def main():
    chunks = {c: AudioSegment.from_wav(V / f"c{c}.wav") for c, _, _ in LINES}
    end = max(s + len(chunks[c]) / 1000 for c, s, _ in LINES)
    total_ms = int(round((end + TAIL) * 1000))
    sr = chunks[0].frame_rate
    out = AudioSegment.silent(duration=total_ms, frame_rate=sr).set_channels(chunks[0].channels).set_sample_width(chunks[0].sample_width)
    words = []
    prev_end = -1.0
    for c, s, ws in LINES:
        if s < prev_end:
            raise SystemExit(f"chunk c{c} at {s:.2f}s overlaps the previous one (ends {prev_end:.2f}s)")
        out = out.overlay(chunks[c], position=int(round(s * 1000)))
        prev_end = s + len(chunks[c]) / 1000
        for w, a, b in ws:
            words.append({"w": w, "t": round(s + LEAD + a, 3), "end": round(s + LEAD + b, 3)})
    out.export(V / "outlet_vo_placed.wav", format="wav")
    script = (V / "script.txt").read_text(encoding="utf-8").split()
    assert [w["w"] for w in words] == script, ([w["w"] for w in words], script)
    (V / "outlet_timings.json").write_text(json.dumps({"turns": [{"turn": 1, "speaker": "worker", "words": words}]}, indent=1), encoding="utf-8")
    print(f"placed {len(LINES)} chunks, {len(words)} words, {total_ms / 1000:.2f} s")


if __name__ == "__main__":
    main()
