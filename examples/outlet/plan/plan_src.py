"""Plan source for "The Longest Sniper Shot Ever" (vertical inkbeat Short). Setups, camera beats, tags and SFX are
anchored to PHRASES of the voice-over, never to seconds: re-run after any VO change and every time moves with its
words. Run from the project folder:

    python plan/plan_src.py vo/timings.json [src/plan.gen.ts]

An anchor is (phrase, nth): the nth occurrence of that run of words (punctuation and case ignored). The beat fires on
the phrase's first word; the rig starts the move LEAD_MOVE frames earlier. Writes src/plan.gen.ts + plan.json and
prints the pacing report (SKILL.md section 2 targets: 56 +- 4 beats/min, <= 35% fast frames, ~0 hard cuts).
"""
import json
import re
import sys
from pathlib import Path

FPS = 30
LEAD = 2  # captions appear 2 frames before the word (core/captions.tsx)
LEAD_MOVE = 6  # camera moves start 6 frames before their word
TAIL = 0.7  # the picture ends 0.7 s after the last word

# ---- acts: the light follows the story ---------------------------------------------------------------------
ACTS = [
    # id, first phrase, mood, place
    ("A1", ("If you were", 1), "day", "desert ridge: 'you' by a road sign"),
    ("A2", ("But in", 1), "dusk", "the sniper's rooftop over a flat-roofed town"),
    ("A3", ("The bullet", 1), "lamp", "briefing room: toy-scale sand-table diorama of the shot"),
    ("A4", ("It slowed", 1), "golden", "the far valley and the steel target plate"),
]

# ---- setups (a set + a base lens) and their entry transition -----------------------------------------------
SHOTS = [
    # id, anchor, act, transition in, lens
    ("S01", ("If you were", 1), "A1", "open", "low, behind-3/4 on 'you' on a desert ridge; then a long rush over the dunes past blank marker posts to a hidden ghillie sniper and a '2 MILES' post"),
    ("S02", ("you might think", 1), "A1", "push", "medium on 'you', relaxed shrug; cranes up to a top-down 'map' of the sand: 'you' and the sniper as two tiny figures, a dotted line drawn between them"),
    ("S03", ("But in", 1), "A2", "push", "low along the sandbags; ammo crate '2017' in the foreground; the sniper prone"),
    ("S04", ("in Iraq", 1), "A2", "whip", "wide over the rooftop toward the far roofs and palms; the spotter at the scope"),
    ("S05", ("the longest", 1), "A2", "whip", "high 3/4: the giant measuring tape '3,540 M' unspooled to the hills"),
    ("S06", ("The bullet", 1), "A3", "push", "macro: toy bullet on a wire over the diorama; desk stopwatch '10 SEC'"),
    ("S07", ("Gravity", 1), "A3", "push", "side view along the diorama; the dotted arc rises and falls"),
    ("S08", ("so the sniper", 1), "A3", "push", "push INTO the toy rifle's scope: scope view (round reticle) on the diorama's target plate; the aim point rises to a marker; '400 M' pole + toy tower side by side"),
    ("S09", ("The wind", 1), "A3", "whip", "over the table; windsock and flags bend; dotted line slides to '20 M'"),
    ("S10", ("and even the", 1), "A3", "push", "desk globe turning slowly with a red arc of the shot path painted on it; tiny ruler '1 M' at the target plate"),
    ("S11", ("It slowed", 1), "A4", "push", "tracking beside the slow bullet; the sound ring catching up; the plate ahead"),
]

# ---- camera beats inside the setups (a setup's entry is a beat too) ----------------------------------------
BEATS = [
    # anchor, move, note
    (("2 miles", 1), "RUSH", "one long fast fly-over across the dunes, blank posts whipping past (motion blur)"),
    (("a sniper", 1), "ORBIT", "the rush lands and eases round: ghillie sniper in the dunes, scope glint, '2 MILES' post"),
    (("think", 1), "ORBIT", "small, with a roll bump"),
    (("too far away", 1), "CRANE", "up to the top-down sand map; on 'hit.' a small red ring pings at 'you'"),
    (("a canadian", 1), "CRANE", "up from the '2017' crate along the prone sniper"),
    (("hit a target", 1), "MACRO", "stylized muzzle flash"),
    (("more than", 1), "CHASE", "ride beside the bullet low over the roofs toward the far hills"),
    (("confirmed", 1), "PUSH", "small push on the tape case"),
    (("ever", 1), "PULL", "big reveal of the whole tape"),
    (("air", 1), "ORBIT", "around the hanging bullet"),
    (("10 seconds", 1), "MACRO", "the stopwatch ticks"),
    (("down", 1), "TILT", "down with the arc"),
    (("whole way", 1), "DOLLY", "along the arc"),
    (("had to aim", 1), "PUSH", "the reticle tightens on the plate"),
    (("400", 1), "CRANE", "the reticle tilts up from the plate to the raised aim marker; a dotted line climbs from the plate to it"),
    (("higher", 1), "PULL", "the reticle widens: the '400 M' pole and the toy tower side by side"),
    (("eiffel", 1), "PUSH", "to the toy tower inside the reticle"),
    (("pushed", 1), "DOLLY", "sideways with the drifting line"),
    (("20 m", 1), "PUSH", "on the '20 M' marker"),
    (("side", 1), "ORBIT", "small, round the drifting line"),
    (("spinning", 1), "ORBIT", "around the globe"),
    (("moved it", 1), "PUSH", "close in on the red arc as the globe turns under it"),
    (("by about", 1), "DOLLY", "slide along the globe's arc"),
    (("meter", 1), "MACRO", "on the '1 M' ruler; on 'miss.' the dot slips off the plate (in picture)"),
    (("much on the way", 1), "DOLLY", "alongside the slowing bullet"),
    (("arrived", 1), "PUSH", "the plate fills the frame"),
    (("same moment", 1), "CRANE", "up a little: bullet and sound ring side by side"),
    (("shot", 2), "PUNCH", "bullet + sound ring hit the plate together: DING"),
]

# ---- sound-off tags: painted, unlit, on the key objects ----------------------------------------------------
TAGS = [
    # anchor (appears by), text, object, kind (fact = story fact, echo = repeats a spoken number)
    (("a sniper", 1), "2 MILES", "marker post at the sniper's end of the rush", "echo"),
    (("2017", 1), "2017", "ammo crate stencil", "fact"),
    (("the longest", 1), "3,540 M", "measuring-tape case", "fact"),
    (("The bullet", 1), "10 SEC", "stopwatch face", "fact"),
    (("400", 1), "400 M", "measuring pole", "fact"),
    (("20 m", 1), "20 M", "offset marker", "echo"),
    (("meter", 1), "1 M", "tiny ruler", "echo"),
]
ACCENT = []  # all-white captions

# ---- SFX on exact words (synthesized; leveled against the voice at mix time) -------------------------------
SFX = [
    # anchor, cue, note[, offset s]  (offset: whooshes start before their move so the swell lands mid-move)
    (("If you were", 1), "wind_bed", "desert wind bed, acts 1-2, under the music"),
    (("2 miles", 1), "whoosh_long", "the rush over the dunes", -0.2),
    (("sniper", 1), "scope_click", ""),
    (("hit", 1), "ping", "the red ring pings at 'you' on the map"),
    (("2017", 1), "stamp_thud", ""),
    (("in Iraq", 1), "whoosh", "whip to the rooftop wide", -0.25),
    (("hit a target", 1), "far_crack", "distant, muffled"),
    (("more than", 1), "whizz", "bullet passes the chase camera", -0.1),
    (("the longest", 1), "whoosh", "whip to the tape", -0.25),
    (("ever", 1), "chime", "record"),
    (("10 seconds", 1), "ticks", "stopwatch, 4 ticks"),
    (("Gravity", 1), "whoomp", "low"),
    (("so the sniper", 1), "scope_click", "into the scope", -0.1),
    (("400", 1), "blips", "the dotted aim line climbs"),
    (("eiffel", 1), "pop", ""),
    (("wind", 1), "gust", ""),
    (("spinning", 1), "whirr", "soft"),
    (("miss", 1), "whiff", ""),
    (("It slowed", 1), "whoosh_long", "into the valley beside the slow bullet", -0.2),
    (("same moment", 1), "riser", "tension into the hit", -0.05),
    (("shot", 2), "ding_boom", "bell ding + boom together; the music drops out just before it"),
]


def norm(w):
    """the same normalization as core/captions.tsx: lowercase, keep letters, digits, ' and -"""
    return re.sub(r"[^a-z0-9'-]", "", w.lower())


def load(p):
    words = []
    for tr in json.loads(Path(p).read_text(encoding="utf8"))["turns"]:
        for w in tr["words"]:
            words.append({"turn": tr["turn"], "w": w["w"], "t": w["t"], "end": w["end"]})
    if not words:
        raise SystemExit(f"no words in {p}")
    return words


def find(words, anchor):
    phrase, nth = anchor
    want = [norm(x) for x in phrase.split()]
    k = 0
    for i in range(len(words) - len(want) + 1):
        if all(norm(words[i + j]["w"]) == want[j] for j in range(len(want))):
            k += 1
            if k == nth:
                return i, words[i]
    raise SystemExit(f"anchor not found: {phrase!r} #{nth}")


def chunk_count(words):
    """the same 1-2 word rule as makeChunks() in core/captions.tsx, for the report"""
    letters = lambda s: len(re.sub(r"[^a-z0-9]", "", s.lower()))
    i = n = 0
    while i < len(words):
        w = words[i]["w"]
        nx = words[i + 1]["w"] if i + 1 < len(words) else None
        two = nx is not None and not re.search(r"[.?!,]$", w) and letters(w) <= 4 and letters(nx) <= 5 \
            and letters(w) + letters(nx) <= 9
        i += 2 if two else 1
        n += 1
    return n


MOVE_S = {"RUSH": 1.0, "CHASE": 0.9, "PUSH": 0.63, "PULL": 0.66, "MACRO": 0.6, "ORBIT": 0.7, "CRANE": 0.7, "DOLLY": 0.75, "TILT": 0.63,
          "WHIP": 0.3, "PUNCH": 0.2, "push": 0.47, "whip": 0.27, "open": 0.0}


def main(p, out):
    out = Path(out)
    if not out.parent.is_dir():
        raise SystemExit(f"{out.parent} does not exist: run this from the project folder or pass the output path")
    words = load(p)
    total = round(words[-1]["end"] + TAIL, 3)
    at = lambda a: round(find(words, a)[1]["t"], 3)

    acts = [{"id": i, "t": 0.0 if k == 0 else at(a), "mood": m, "place": pl} for k, (i, a, m, pl) in enumerate(ACTS)]
    shots = []
    for k, (sid, a, act, tr, lens) in enumerate(SHOTS):
        shots.append({"id": sid, "t": 0.0 if k == 0 else at(a), "act": act, "in": tr, "lens": lens})
    for a, b in zip(shots, shots[1:] + [{"t": total}]):
        a["end"] = round(b["t"], 3)
    beats = sorted([{"t": at(a), "move": mv, "note": nt, "word": a[0]} for a, mv, nt in BEATS]
                   + [{"t": s["t"], "move": s["in"], "note": f"enter {s['id']}", "word": SHOTS[k][1][0]}
                      for k, s in enumerate(shots) if s["in"] != "open"], key=lambda b: b["t"])
    for b in beats:
        b["start"] = round(max(0.0, b["t"] - LEAD_MOVE / FPS), 3)
        b["shot"] = next(s["id"] for s in shots[::-1] if s["t"] <= b["t"] + 1e-6)
    tags = [{"text": tx, "t": at(a), "on": ob, "kind": kd} for a, tx, ob, kd in TAGS]
    sfx = [{"t": round(at(s[0]) + (s[3] if len(s) > 3 else 0), 3), "id": s[1], "note": s[2]} for s in SFX]

    # ---- report
    print(f"{len(acts)} acts, {len(shots)} setups, {len(beats)} beats, {len(tags)} tags, {len(sfx)} SFX, "
          f"{chunk_count(words)} caption chunks, {total:.2f} s")
    bpm = len(beats) / total * 60
    print(f"beats/min {bpm:.1f} (target 56 +- 4, plan ~10% over: ~62)")
    times = [0.0] + [b["t"] for b in beats] + [total]
    gaps = sorted(((b - a, a) for a, b in zip(times, times[1:])), reverse=True)
    print("longest holds:", ", ".join(f"{g:.2f}s @ {a:.2f}" for g, a in gaps[:4]))
    close = [(a, b) for a, b in zip(beats, beats[1:]) if b["t"] - a["t"] < 0.4]
    for a, b in close:
        print(f"WARN beats {a['t']:.2f} {a['move']} and {b['t']:.2f} {b['move']} are < 0.4 s apart")
    starts = [i for i, w in enumerate(words) if i == 0 or re.search(r"[.?!]$", words[i - 1]["w"])]
    on = sum(1 for i in starts if any(abs(b["t"] - words[i]["t"]) < 0.25 for b in beats) or i == 0)
    print(f"sentence starts on a beat: {on}/{len(starts)}")
    fast = sum(min(MOVE_S[b["move"]], 1.0) * (0.55 if b["move"] in ("ORBIT", "DOLLY", "CRANE", "TILT") else 0.75)
               for b in beats)
    print(f"fast-motion estimate {100 * fast / total:.0f}% (target <= 35%)")
    for i, a in enumerate(acts):
        end = acts[i + 1]["t"] if i + 1 < len(acts) else total
        n = sum(1 for b in beats if a["t"] <= b["t"] < end)
        print(f"  {a['id']} {a['mood']:6s} {a['t']:5.2f}-{end:5.2f}  {n / (end - a['t']) * 60:5.1f} beats/min")
    hard = sum(1 for s in shots if s["in"] == "cut")
    print(f"hard cuts: {hard}")
    for s in shots:
        if s["end"] - s["t"] < 1.5:
            print(f"WARN {s['id']} is only {s['end'] - s['t']:.2f} s")

    rows = [[w["w"], round(w["t"], 3), round(w["end"], 3)] for w in words]
    out.write_text(
        "// generated by plan/plan_src.py; do not edit\n"
        f"export const FPS = {FPS};\nexport const DURATION = {round(total * FPS)};\n"
        f"export const ACTS = {json.dumps(acts)} as const;\n"
        f"export const SHOTS = {json.dumps(shots)} as const;\n"
        f"export const BEATS = {json.dumps(beats)} as const;\n"
        "/** [text, onset s, end s] for makeChunks() in core/captions.tsx */\n"
        f"export const WORDS = {json.dumps(rows)} as const;\n"
        f"export const ACCENT_WORDS = {json.dumps(ACCENT)} as const;\n"
        f"export const TAGS = {json.dumps(tags)} as const;\n"
        f"export const SFX = {json.dumps(sfx)} as const;\n", encoding="utf8")
    plan = out.parent.parent / "plan.json" if out.parent.name == "src" else out.with_suffix(".json")
    plan.write_text(json.dumps({"fps": FPS, "duration_s": total, "acts": acts, "shots": shots, "beats": beats,
                                "tags": tags, "sfx": sfx}, indent=1), encoding="utf8")
    print("wrote", out, "and", plan)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "vo/timings.json", sys.argv[2] if len(sys.argv) > 2 else "src/plan.gen.ts")
