"""Merge the splash Short's SFX picks: sfx_find.py's picks (Openverse CC0 + Earshot; Openverse returned HTTP 429 for the
last cues) plus CC0 picks reused from earlier Shorts -> vo/sfx_splash/picks_final.json + credits.txt.
The crawl shuffle scored z 0.63 (WEAK) and was dropped from the plan; the car splash (Earshot, z 1.87) gets a CC0 water
splash layered on top (splash2).

    python plan/splash_picks.py
"""
import json
from pathlib import Path

base = json.loads(Path("vo/sfx_splash/picks.json").read_text(encoding="utf8"))
reuse = {  # cue: (picks file, key)
    "whoosh": ("vo/sfx_tires/picks_final.json", "whoosh"),
    "crickets": ("vo/sfx_dober/picks_final.json", "crickets"),
    "splash2": ("vo/sfx_float/picks.json", "splash"),
}
out = {k: v for k, v in base.items() if k not in reuse and k != "shuffle"}
for cue, (f, k) in reuse.items():
    out[cue] = json.loads(Path(f).read_text(encoding="utf8"))[k]
Path("vo/sfx_splash/picks_final.json").write_text(json.dumps(out, indent=1), encoding="utf8")
lines = []
for k, v in sorted(out.items()):
    if v.get("source") == "openverse":
        lines.append(f'{k}: "{v["title"]}" by {v["creator"]} (CC0 via Openverse) {v["landing"]}')
    else:
        lines.append(f"{k}: generated with Earshot")
Path("vo/sfx_splash/credits.txt").write_text("\n".join(lines) + "\n", encoding="utf8")
print("\n".join(f"{k:9s} z {v.get('z')!s:>6} {v.get('source')} {v.get('title', '')}" for k, v in sorted(out.items())))
