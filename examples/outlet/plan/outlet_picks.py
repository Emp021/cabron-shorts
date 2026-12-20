"""Merges the SFX re-search (vo/sfx_outlet2) into the first picks and writes the credits list."""
import json

a = json.load(open("vo/sfx_outlet/picks.json"))
b = json.load(open("vo/sfx_outlet2/picks.json"))
for k in ("plug", "hum", "clunk"):
    a[k] = b[k]
json.dump(a, open("vo/sfx_outlet/picks_final.json", "w"), indent=1)
lines = []
for k, v in a.items():
    who = v.get("creator") or "generated with Earshot"
    lic = "CC0 via Openverse" if v["source"] == "openverse" else "generated with Earshot"
    lines.append(f"{k}: \"{v['title']}\" by {who} ({lic}) {v.get('landing') or ''}".rstrip())
open("vo/sfx_outlet/credits.txt", "w", encoding="utf8").write("\n".join(lines) + "\n")
print("\n".join(lines))
