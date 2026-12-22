"""Plan source for the "splash revenge" Short (vertical inkbeat Short, ~25 s). Same word-anchored planner as
plan/plan_src.py: only the story data lives here.

    python plan/splash_plan_src.py vo/splash/splash_timings.json src/splash/plan.gen.ts

Our own take on the "a car splashes you, here's how to get even" premise. 'You' (the series hero in the mustard
sweater) waits at a BUS STOP; a flashy driver in sunglasses speeds through the curb puddle and drenches you in brown
water. You shake your fist, then turn calmly to us: big mistake, his music is too loud (music notes pour out of his
open window). Three fingers: three steps. One: you crawl on all fours down the sidewalk after his car, all the way
to his house (mailbox 42). Two: at dusk you hide inside his front bush for a week (DAY 7 on your notepad) and write
down his routine (7:00 OUT). Three: a grey rainy morning, you wait in your little yellow car down the street; he
steps out of his door in a brand-new white suit (the price tag still on the sleeve); you floor it through the puddle
and a brown wave buries him. He freezes, dripping, in exactly the pose you had at the bus stop: now you're even.
Light: sunny suburban day -> dusk in the bushes -> cold rainy morning -> the payoff stays in the rain.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import plan_src as P  # noqa: E402

P.TAIL = 1.1  # he drips in silence while the music sting lands after "even."

P.ACTS = [
    ("A1", ("You're", 1), "day", "sunny suburban street: blue sky, green lawns, a bus stop"),
    ("A2", ("Second,", 1), "dusk", "dusk at his house: orange sky, his windows glowing warm"),
    ("A3", ("Third,", 1), "rain", "a cold grey rainy morning: wet asphalt, rain streaks"),
]

P.SHOTS = [
    ("S01", ("You're", 1), "A1", "open", "low by the curb: the brown puddle in the foreground, you waiting under the BUS STOP sign; a car speeds in and slams through the puddle, a brown wave rising toward you"),
    ("S03", ("and soaks", 1), "A1", "push", "medium on you: drenched mud-brown, frozen, dripping"),
    ("S04", ("Most", 1), "A1", "whip", "behind you: you shake a fist after the car driving away; on 'Big' the camera orbits round to your calm face, a finger raised"),
    ("S06", ("His music", 1), "A1", "whip", "at his open driver window: sunglasses, bobbing head, music notes pouring out"),
    ("S07", ("So,", 1), "A1", "whip", "medium-close: you hold up three fingers to us, still dripping"),
    ("S08", ("First,", 1), "A1", "whip", "low on the sidewalk: you crawl on all fours after his car down the street, up to his house (mailbox 42)"),
    ("S10", ("Second,", 1), "A2", "whip", "dusk: your eyes peek out of the bush in his front yard, his windows lit"),
    ("S11", ("learn", 1), "A2", "push", "close insert: your notepad in the bush, DAY 7, '7:00 OUT' written"),
    ("S12", ("Third,", 1), "A3", "whip", "rainy morning: his house, the big puddle at his curb, your little yellow car waiting down the street"),
    ("S13", ("And the", 1), "A3", "whip", "his front door opens: he steps out in a brand-new white suit, price tag on the sleeve, admiring himself"),
    ("S14", ("suit,", 1), "A3", "whip", "through your windshield, wipers going: your grin, hands on the wheel"),
    ("S15", ("through", 2), "A3", "whip", "low at the puddle: your car blasts through, a brown wave buries him; he freezes, mud-brown and dripping, in exactly your bus-stop pose"),
]

P.BEATS = [
    (("bus", 1), "PUSH", "slow push past the puddle toward you and the BUS STOP sign"),
    (("car", 1), "PUSH", "the car rushes in; the wave hits with a small comic shake"),
    (("head", 1), "TILT", "down you, from your dripping hair to your soaked shoes"),
    (("yell", 1), "PUSH", "on your raised fist, the car shrinking away"),
    (("Big", 1), "ORBIT", "round from behind you to your calm face"),
    (("loud", 1), "ORBIT", "small, round the window: notes pour out"),
    (("crawl", 1), "DOLLY", "along with you crawling"),
    (("home.", 1), "CRANE", "up: his house, mailbox 42"),
    (("bushes", 1), "PUSH", "on the eyes in the bush"),
    (("rainy", 1), "CRANE", "down from the rain clouds to the puddle"),
    (("brand-new", 1), "PUSH", "on the white suit and the price tag"),
    (("Now", 1), "PUSH", "on him dripping, frozen"),
    (("even.", 1), "PULL", "out: him dripping, your car driving off behind"),
]

P.TAGS = [
    (("You're", 1), "BUS STOP", "the bus stop sign", "label"),
    (("home.", 1), "42", "his mailbox", "label"),
    (("Second,", 1), "DAY 7", "the notepad page", "label"),
    (("learn", 1), "7:00 OUT", "written in the notepad", "label"),
    (("white", 1), "NEW", "the price tag on his sleeve", "label"),
]
P.ACCENT = []

P.SFX = [
    (("You're", 1), "birds", "birds chirping on a quiet suburban street"),
    (("car", 1), "car", "a car speeding past", -0.3),
    (("puddle", 1), "splash", "a car splashing through a big puddle"),
    (("puddle", 1), "splash2", "a water splash layered on the car splash", 0.05),
    (("toe.", 1), "drip", "water dripping off clothes"),
    (("Most", 1), "whoosh", "whoosh"),
    (("His music", 1), "whoosh", "whoosh"),
    (("music", 1), "bass", "loud bass music thumping from a car"),
    (("So,", 1), "whoosh", "whoosh"),
    (("First,", 1), "whoosh", "whoosh"),
    (("Second,", 1), "whoosh", "whoosh"),
    (("Second,", 1), "crickets", "crickets at dusk", 0.2),
    (("bushes", 1), "rustle", "leaves rustling in a bush"),
    (("learn", 1), "scribble", "a pencil scribbling on paper"),
    (("Third,", 1), "whoosh", "whoosh"),
    (("Third,", 1), "rain", "steady rain on a street", 0.1),
    (("steps", 2), "door", "a front door opening", -0.62),
    (("floor", 1), "rev", "a car engine revving hard"),
    (("puddle.", 2), "splash", "a car splashing through a big puddle", -0.1),
    (("puddle.", 2), "splash2", "a water splash layered on the car splash", -0.05),
    (("Now", 1), "drip", "water dripping off clothes"),
]

if __name__ == "__main__":
    P.main(sys.argv[1], sys.argv[2])
