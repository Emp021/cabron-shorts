"""Plan source for the example Short "first" (a banana peel, a coffee, two seconds): word-anchored, see plan/plan_src.py.

    python plan/first_plan_src.py vo/first/first_vo_timings.json src/first/plan.gen.ts      (or: python plan/short.py plan first)

Copy this file for a new Short. Camera rules: one clear subject through every move, nothing within ~1 m of the lens, level horizon.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import plan_src as P  # noqa: E402

P.TAIL = 1.2
P.ACTS = [
    ("A1", ("There is", 1), "day", "a street in the morning"),
    ("A2", ("And now", 1), "golden", "the same street, everybody looks"),
]
P.SHOTS = [
    ("S01", ("There is", 1), "A1", "open", "you walk toward the lens with a coffee; the peel lies in front of you. FACE happy"),
    ("S02", ("You have a", 1), "A1", "push", "close: the coffee in your hand. FACE smug"),
    ("S03", ("Nice day", 1), "A1", "whip", "the old lady says it herself. FACE happy"),
    ("S04", ("And now", 1), "A2", "whip", "the peel wins (a recorded slip); the coffee flies. FACE terror"),
]
P.BEATS = [
    (("seen", 1), "PUSH", "on the peel"),
    (("seconds", 1), "PUSH", "on your face"),
    (("name", 1), "PUSH", "on you, on the ground"),
]
P.TAGS = [
    # what the voice does not say: he is late (the board in S01 shows it)
    (("banana", 1), "MONDAY 8:59", "the board behind you", "joke"),
]
P.ACCENT = []
P.SFX = [
    (("banana", 1), "steps", "", 0.0),
    (("coffee", 1), "gleam", "", 0.0),
    (("whole", 1), "whoosh", "", 0.0),
    (("name", 1), "thump", "", 0.0),
]

if __name__ == "__main__":
    P.main(sys.argv[1], sys.argv[2])
