"""The analytics loop's report: joins each Short's format features (features.json) to its channel numbers
(every snapshot_*.json, the newest one per video; stayed_*.json when the Studio report was pulled) and prints a ranked
table plus what the top and bottom Shorts share. Writes plan/analytics/REPORT.md.
    python plan/analytics/features.py && python plan/analytics/report.py
Snapshots: save each vidIQ pull as snapshot_<date>.json ({"taken", "videos": {id: {published, views, likes, comments}}})
and the Studio stayed-to-watch rows as stayed_<date>.json ({id: {"stayed_pct", "feed_impressions"}})."""
import json
from datetime import datetime
from pathlib import Path

D = Path(__file__).resolve().parent
feat = json.loads((D / "features.json").read_text(encoding="utf-8"))
snap = {}
for p in sorted(D.glob("snapshot_*.json")):
    s = json.loads(p.read_text(encoding="utf-8"))
    for vid, v in s["videos"].items():
        snap[vid] = {**v, "taken": s["taken"]}
stayed = {}
for p in sorted(D.glob("stayed_*.json")):
    stayed.update({k: v for k, v in json.loads(p.read_text(encoding="utf-8")).items() if not k.startswith("_")})

ts = lambda x: datetime.fromisoformat(x.replace("Z", "+00:00"))
rows = []
for k, f in feat.items():
    v = snap.get(f.get("video", ""))
    if not v:
        continue
    age_d = (ts(v["taken"]) - ts(v["published"])).total_seconds() / 86400
    st = stayed.get(f["video"], {})
    rows.append({"short": k, **f, "views": v["views"], "age_d": round(age_d, 1), "likes_per_1k": round(1000 * v["likes"] / max(1, v["views"]), 1),
                 "comments_per_10k": round(10000 * v["comments"] / max(1, v["views"]), 1), "stayed_pct": st.get("stayed_pct"), "feed_impr": st.get("feed_impressions")})
# views is cumulative and young Shorts are still climbing: rank only Shorts at least 3 days old by views,
# and say so for the rest
old = sorted([r for r in rows if r["age_d"] >= 3], key=lambda r: -r["views"])
young = [r for r in rows if r["age_d"] < 3]
L = ["# Shorts analytics report", "", f"Generated from {len(rows)} Shorts. Views are lifetime; Shorts under 3 days old are listed apart (still climbing).", ""]
hdr = ["short", "views", "age_d", "stayed_pct", "feed_impr", "likes_per_1k", "comments_per_10k", "duration_s", "beats_per_min", "sfx_per_20s", "kind", "music"]
L.append("| " + " | ".join(hdr) + " |")
L.append("|" + "---|" * len(hdr))
for r in old + young:
    cells = [str(r[h]) if r.get(h) is not None else "-" for h in hdr]
    if r in young:
        cells[0] += " (young)"
    L.append("| " + " | ".join(cells) + " |")
if len(old) >= 4:
    top, bot = old[: len(old) // 2], old[len(old) // 2 :]
    def avg(rs, key):
        xs = [r[key] for r in rs if r.get(key) is not None]
        return round(sum(xs) / len(xs), 1) if xs else "-"
    L += ["", "## Top half vs bottom half (by views, Shorts 3+ days old)", ""]
    for key in ["duration_s", "beats_per_min", "sfx_per_20s", "likes_per_1k", "stayed_pct"]:
        L.append(f"- {key}: top {avg(top, key)} vs bottom {avg(bot, key)}")
    L.append(f"- kinds on top: {', '.join(r['kind'] for r in top)}")
    L.append(f"- kinds below: {', '.join(r['kind'] for r in bot)}")
(D / "REPORT.md").write_text("\n".join(L) + "\n", encoding="utf-8")
print("\n".join(L))
