"""Plan source for "How Outlets Really Work" (a kid plugs in a phone; inside the wall a sleepy worker wakes Peanut the
hamster, whose wheel drives a generator; the power races out to the phone... 2%. Vertical inkbeat Short, ~26.4 s).
Same word-anchored planner as plan/plan_src.py (its generator and report are reused). This Short is mostly picture,
so an anchor may carry an offset: (phrase, nth, seconds) = that word's onset + the offset.

    python plan/outlet_plan_src.py vo/outlet/outlet_timings.json src/outlet/plan.gen.ts

Two places: the kid's bedroom at night (cool moonlight, a warm lamp; the outlet, the charger, the phone) and the
workshop inside the wall (a warm lamp-lit room: armchair, alarm lamp, the plug's prongs through the wall, Peanut's
bed, the wheel, a belt to the generator, a copper cable up to the socket).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import plan_src as P  # noqa: E402

_find = P.find


def find(words, anchor):
    if len(anchor) == 3:
        i, w = _find(words, anchor[:2])
        return i, {**w, "t": round(w["t"] + anchor[2], 3)}
    return _find(words, anchor)


P.find = find
P.TAIL = 1.6  # room for the deflating music sting after the punchline
P.MOVE_S["dissolve"] = 0.2

# ---- acts: the light follows the story ------------------------------------------------------------------------
P.ACTS = [
    ("A1", ("Huh?!", 1), "bedroom", "the kid's bedroom at night: cool moonlight, a warm bedside lamp"),
    ("A2", ("Huh?!", 1, -2.0), "shop", "the workshop inside the wall: warm lamplight, the red alarm lamp"),
    ("A3", ("Faster!", 1, -1.06), "power", "power on: cyan electric light from the generator and the cable"),
    ("A4", ("Two", 1, -4.86), "bedroom", "back in the bedroom: the charge races along the cable; the phone's glow"),
    ("A5", ("Two", 1, -0.51), "spent", "the workshop after: dimmer, warmer, everyone exhausted"),
]

# ---- setups and their entry transition ---------------------------------------------------------------------------
P.SHOTS = [
    ("S01", ("Huh?!", 1), "A1", "open", "close on the outlet: the kid's hand brings the white charger in and pushes it home"),
    ("S02", ("Huh?!", 1, -2.0), "A2", "dissolve", "inside the wall, wide: the prongs punch through, the alarm lamp flashes, the worker snores in his armchair, jolts awake"),
    ("S03", ("Somebody", 1), "A2", "push", "medium on the worker pointing up at the prongs and the PLUGGED IN lamp"),
    ("S04", ("Peanut!", 1), "A2", "whip", "over the worker's shoulder: Peanut asleep in his basket bed; his eyes pop open"),
    ("S05", ("do!", 1, 0.38), "A2", "push", "Peanut scurries across the floor and hops into the big wheel"),
    ("S06", ("Faster!", 1, -1.06), "A3", "whip", "the wheel spins, the belt runs, the generator glows; the worker cheers"),
    ("S07", ("Faster!", 2, 0.94), "A3", "push", "a cyan pulse climbs the copper cable up the wall into the prongs"),
    ("S08", ("Two", 1, -4.86), "A4", "dissolve", "the bedroom floor: the glow runs along the white cable to the phone"),
    ("S09", ("Two", 1, -3.16), "A4", "push", "the phone's screen: the battery ticks 1% -> 2%"),
    ("S10", ("Two", 1, -0.51), "A5", "whip", "the workshop: Peanut flopped in the wheel, the worker sweaty and flat"),
]

# ---- camera beats inside the setups --------------------------------------------------------------------------------
P.BEATS = [
    (("Huh?!", 1, -2.9), "PUSH", "with the charger toward the slots"),
    (("Huh?!", 1, -1.72), "PUNCH", "the prongs slam through the wall: a small shake"),
    (("Huh?!", 1, -0.25), "PUSH", "the worker jolts awake"),
    (("plugged", 1), "CRANE", "up to the prongs and the flashing PLUGGED IN lamp"),
    (("phone!", 1), "PUSH", "back down on the worker's face"),
    (("buddy,", 1), "PUSH", "past his shoulder to Peanut's basket"),
    (("work", 1), "PUSH", "close on Peanut: eyes pop open"),
    (("do!", 1, 1.25), "DOLLY", "alongside Peanut scurrying"),
    (("do!", 1, 2.25), "CRANE", "as he hops up into the wheel"),
    (("Faster!", 1), "PUSH", "on the spinning wheel"),
    (("Faster!", 2), "ORBIT", "round to the belt and generator"),
    (("Faster!", 2, 1.75), "CRANE", "up the wall with the pulse"),
    (("Faster!", 2, 2.6), "PUSH", "into the sparking prongs"),
    (("Two", 1, -4.1), "DOLLY", "along the glowing cable"),
    (("Two", 1, -1.7), "PUSH", "on the 2%"),
    (("percent...", 1), "PUSH", "slow, on the worker's flat face"),
    (("We're", 1), "ORBIT", "small, Peanut panting behind him"),
    (("bigger", 1), "PUSH", "the final push on the punchline"),
]

# ---- sound-off tags: painted, unlit, on the object -------------------------------------------------------------------
P.TAGS = [
    (("Huh?!", 1, -1.4), "PLUGGED IN!", "the alarm lamp's sign board on the back wall", "label"),
    (("Peanut!", 1), "PEANUT", "the name plate on the basket bed", "label"),
    (("Faster!", 1, -1.06), "POWER", "the generator's gauge", "label"),
    (("Two", 1, -3.16), "1% / 2%", "the phone's screen", "fact"),
]
P.ACCENT = []

# ---- SFX on exact moments (Openverse CC0 + Earshot, ranked, leveled against the voice) ---------------------------
P.SFX = [
    (("Huh?!", 1, -2.55), "plug", "a plug pushed firmly into a wall socket: a plastic click"),
    (("Huh?!", 1, -2.1), "whoosh", "soft whoosh into the wall", -0.1),
    (("Huh?!", 1, -1.72), "clunk", "heavy metal bolts slamming through a wall: a deep clunk"),
    (("Huh?!", 1, -2.0), "snore", "a man snoring in his sleep"),
    (("Huh?!", 1, -1.3), "bell", "an old electric alarm bell ringing"),
    (("work", 1), "squeak", "a small hamster squeak (startled)"),
    (("do!", 1, 0.45), "scurry", "tiny animal feet scurrying on wood"),
    (("do!", 1, 2.2), "hop", "a small cartoon hop / boing"),
    (("Faster!", 1, -1.1), "wheel", "a squeaky metal hamster wheel spinning fast"),
    (("Faster!", 1, -0.6), "hum", "an electric generator spinning up, a rising hum"),
    (("Faster!", 2, 0.94), "zap", "electricity crackling and arcing"),
    (("Two", 1, -4.95), "whoosh", "whoosh out to the bedroom", -0.1),
    (("Two", 1, -4.6), "buzz", "a soft electric buzz travelling along a wire"),
    (("Two", 1, -1.7), "ding", "a phone's charging chime"),
    (("Two", 1, -0.6), "whoosh", "whoosh back into the wall", -0.1),
    (("Two", 1, -0.3), "pant", "a small animal panting, exhausted"),
]

if __name__ == "__main__":
    P.main(sys.argv[1], sys.argv[2])
