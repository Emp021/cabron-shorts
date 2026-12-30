"""Sound of a Short: picks from one shared library (everything sfx_find.py ever picked, vo/sfx_*/picks*.json), levels, pans, a real track ~10 dB under the
voice, master -14 LUFS / -1 dBTP.      python plan/batch_sound.py <key> [--check]     -> vo/<key>/<key>_mix_final.wav, vo/<key>/sfx_picks.json, credits
"""
import glob, json, os, sys, zlib
from pathlib import Path
sys.stdout.reconfigure(encoding="utf8", errors="replace"); sys.path.insert(0, str(Path(__file__).parent))
MUSIC, OVER, PREF = {}, {}, {}
# cue id of a plan -> the sound that plays it, where the names differ
SAME = {"gurgle": "growl_humm", "click": "switch", "applause": "cheer", "paperflip": "flip", "page": "flip", "pages": "flip", "tires": "brakes", "treadmill": "wheel", "chair": "creak", "paper": "rustle", "party": "partyhorn", "sprinkle": "scurry", "rise": "slideup",
        "suspension": "creak", "counter": "ratchet", "bowl": "plate", "patter": "scurry", "runsteps": "steps", "tap": "bonk", "whiff": "swish", "fanfare": "tada", "paint": "squelch", "pebble": "stones", "pebbles": "scurry", "announce": "airchime", "belt": "hum", "meter": "ding",
        "tiptoe": "step", "steps": "step", "munch": "chew", "sting": "drum", "heart": "heartbeat", "squeaktoy": "squeaktoy", "sparkle": "gleam", "boing": "boing", "thud": "thump", "kick": "thump", "sigh": "sigh", "snore": "snore", "hoot": "hoot", "burst": "poploud"}
SOFT = {"fart2": 6, "bear": 9, "whoosh": 15, "swish": 12, "shimmer": 14, "gleam": 12, "ding": 11, "blip": 11, "pop": 10, "creak": 13, "step": 11, "wind": 15, "street": 16, "fan": 15, "birds": 15, "crickets": 15, "tick": 13, "scream": 11, "jet": 11, "cheer": 13, "choir": 12, "church": 12, "hum": 15, "motor": 14, "ratchet": 12,
        "purr": 11, "fly": 13, "flip": 11, "rustle": 11, "heartbeat": 11, "snore": 11, "firework": 11, "boom": 9, "sob": 11, "babylaugh": 10, "hic": 5, "sneeze": 6, "fart": 6, "meow": 8, "drum": 10, "gasp": 11, "wheel": 14, "scurry": 12, "squeak": 12, "stones": 9, "alarm": 13, "buzz": 12}
PAN = {"whoosh": (-0.6, 0.6), "swish": (0.4, -0.3), "jet": (-0.6, 0.6), "fly": (-0.6, 0.5), "scurry": (-0.4, 0.4), "street": (-0.2, 0.2), "tick": (0.3, 0.3)}

_P = Path("plan/shorts/_sounds.json")   # optional: {"prefer": {"wind": ["igloo", "wind"]}} = the sound "wind" always comes from vo/sfx_igloo; {"turns": ["sob"]} = sob, sob_2, sob_3 ... take turns like the whooshes
if _P.exists(): PREF = json.loads(_P.read_text(encoding="utf8")).get("prefer", {})
for _f in glob.glob("plan/shorts/[a-z]*.json"):   # every Short keeps its own choices there
    _k, _j = Path(_f).stem, json.loads(Path(_f).read_text(encoding="utf8"))
    if _j.get("music"): MUSIC[_k] = tuple(_j["music"])
    OVER.update({(_k, a): b for a, b in _j.get("sound", {}).get("over", {}).items()})


def library():
    lib = {}
    for f in sorted(glob.glob("vo/sfx_*/picks_final.json") + glob.glob("vo/sfx_*/picks.json")):
        s = os.path.basename(os.path.dirname(f))[4:]
        for k, v in json.loads(Path(f).read_text(encoding="utf8")).items():
            if v and v.get("source") and (v.get("z") or 0) > ((lib.get(k, {}).get(s) or {}).get("z") or -9): lib.setdefault(k, {})[s] = v
    return lib


def pick(lib, cue, key=""):
    n = OVER.get((key, cue)) or SAME.get(cue, cue)
    if n in PREF and PREF[n][1] in lib and PREF[n][0] in lib[PREF[n][1]]: return n, lib[PREF[n][1]][PREF[n][0]]
    c = lib.get(n) or lib.get(cue)
    if not c: return n, None
    return n, (c["batch"] if "batch" in c and (c["batch"].get("z") or 0) >= 2 else max(c.values(), key=lambda v: v.get("z") or 0))


TURNS = ("whoosh",)   # sounds that take turns: whoosh, whoosh_2, whoosh_3 ... of the library (sfx_find.py with "takes": 4), another first one in every Short
if _P.exists(): TURNS += tuple(n for n in json.loads(_P.read_text(encoding="utf8")).get("turns", []) if n not in TURNS)


def turns(k, d, lib, out, soft, pan):
    for n in TURNS:
        cs = [c for c in d["sfx"] if c["id"] == n]
        if n not in out or not cs or (k, n) in OVER or n in PREF: continue
        fam, seen = [], set()
        for i in [n] + sorted(i for i in lib if i.startswith(n + "_") and i[len(n) + 1:].isdigit()):
            v = out[n] if i == n else pick(lib, i, k)[1]
            if v and (v.get("z") or 0) >= 1.5 and v.get("title") not in seen: fam.append((i, v)); seen.add(v.get("title"))
        for j, c in enumerate(cs):
            i, v = fam[(zlib.crc32(k.encode()) + j) % len(fam)]; c["id"] = i; out[i], soft[i], pan[i] = v, soft[n], pan[n]
        used = {c["id"] for c in cs}; print(f"{n}: takes turns between {', '.join(sorted(used))}")
        if n not in used: del out[n]


def main(k, check):
    plan = f"src/{k}/plan.gen.json"; d = json.loads(Path(plan).read_text(encoding="utf8")); lib = library(); out = {}; soft = {}; pan = {}
    for c in sorted({c["id"] for c in d["sfx"]}):
        n, v = pick(lib, c, k); z = (v or {}).get("z") or 0; print(f"{c:11s} <- {n:11s} z {z:5.2f} {'MISSING' if not v else 'WEAK' if z < 1.5 else '':7s} {(v or {}).get('source')} {(v or {}).get('dur')} {(v or {}).get('title') or ''}")
        if v and z >= 1.5: out[c] = v; soft[c] = SOFT.get(n, 9); pan[c] = PAN.get(n, (0, 0))
    miss = [c["id"] for c in d["sfx"] if c["id"] not in out]; m, t0 = MUSIC.get(k) or sys.exit(f'no music chosen: plan/shorts/{k}.json  "music": ["public/music/track.mp3", 0]')
    print("left out:", sorted(set(miss)) or "none", "| music", m, "ok" if os.path.exists(m) else "MISSING")
    if check: return
    if not os.path.exists(m): sys.exit(f"music MISSING: {m}. Put a real track there or name another one in plan/shorts/{k}.json")
    left = [c for c in d["sfx"] if c["id"] not in out]; d["sfx"] = [c for c in d["sfx"] if c["id"] in out]; turns(k, d, lib, out, soft, pan); P = Path(f"vo/{k}"); (P / "sfx_picks.json").write_text(json.dumps(out, indent=1), encoding="utf8"); (P / "mix_plan.json").write_text(json.dumps(d), encoding="utf8")
    (P / "sfx_credits.txt").write_text("\n".join(f'{c}: "{v["title"]}" by {v.get("creator")} (CC0 via Openverse) {v.get("landing")}' if v["source"] == "openverse" else f"{c}: generated with Earshot" for c, v in sorted(out.items())) + "\n", encoding="utf8")
    import mix as X
    X.SOFT, X.PAN, X.LEFT = soft, pan, left
    X.main(str(P / "mix_plan.json"), f"vo/{k}/{k}_vo.wav", m, str(P / "sfx_picks.json"), f"vo/{k}/{k}_mix.wav", f"vo/{k}/{k}_mix_final.wav", str(t0))


if __name__ == "__main__": main(sys.argv[1], "--check" in sys.argv)
