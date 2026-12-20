"""Transcribe a reference video with word timings (faster-whisper, local), then check that it is NARRATED.
Usage: python -I ref_transcribe.py <video> <out_dir>
       python -I ref_transcribe.py --check <transcript.json>     (re-run only the narration check)
Writes <out_dir>/transcript.json (words with start/end) and transcript.txt, and prints the narration check.

Narration check (2026-12 rule: only recreate references with commentary from start to end, see autonomous-short.md
section 0). A reference passes when speech covers >= 75% of its runtime, the first word comes within 1.0 s, no
silence is longer than 2.0 s, and the pace is >= 2.0 words/s. The numbers can't tell one narrator from characters
talking to each other: read the transcript too. It must be a single voice explaining or telling the story, not a
scene of dialogue lines."""
import json
import sys
from pathlib import Path

MIN_COVER, MAX_FIRST, MAX_GAP, MIN_WPS = 0.75, 1.0, 2.0, 2.0


def narration_check(words, duration):
    """Speech coverage from the word intervals (gaps under 0.35 s count as speech: breaths between words)."""
    spans = []
    for w in sorted(words, key=lambda w: w["start"]):
        if spans and w["start"] - spans[-1][1] < 0.35:
            spans[-1][1] = max(spans[-1][1], w["end"])
        else:
            spans.append([w["start"], w["end"]])
    covered = sum(e - s for s, e in spans)
    first = spans[0][0] if spans else duration
    edges = [0.0] + [x for s in spans for x in s] + [duration]
    gaps = [edges[i + 1] - edges[i] for i in range(0, len(edges) - 1, 2)]  # silence before, between and after spans
    longest = max(gaps) if gaps else duration
    cover = covered / duration if duration else 0.0
    wps = len(words) / duration if duration else 0.0
    ok = cover >= MIN_COVER and first <= MAX_FIRST and longest <= MAX_GAP and wps >= MIN_WPS
    lines = [
        f"narration check: speech covers {cover:.0%} (need >= {MIN_COVER:.0%}), first word at {first:.2f} s "
        f"(<= {MAX_FIRST}), longest silence {longest:.2f} s (<= {MAX_GAP}), {wps:.2f} words/s (>= {MIN_WPS})",
        "NARRATED: passes the numbers; now read the transcript: one narrator throughout, not dialogue" if ok else
        "NOT NARRATED: skip this reference and take the next one on the ranking",
    ]
    return ok, "\n".join(lines)


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--check":
        d = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
        ok, msg = narration_check(d["words"], d["duration"])
        print(msg)
        sys.exit(0 if ok else 1)
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(2)
    from faster_whisper import WhisperModel

    video, out = Path(sys.argv[1]), Path(sys.argv[2])
    model = WhisperModel("small.en", device="cpu", compute_type="int8")
    segs, info = model.transcribe(str(video), word_timestamps=True, vad_filter=False, beam_size=5)
    words, lines = [], []
    for s in segs:
        lines.append(f"[{s.start:6.2f}-{s.end:6.2f}] {s.text.strip()}")
        for w in s.words:
            words.append({"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)})
    out.mkdir(parents=True, exist_ok=True)
    (out / "transcript.json").write_text(json.dumps({"duration": info.duration, "words": words}, indent=1), encoding="utf-8")
    (out / "transcript.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    print(f"duration {info.duration:.2f}s, {len(words)} words")
    ok, msg = narration_check(words, info.duration)
    print(msg)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
