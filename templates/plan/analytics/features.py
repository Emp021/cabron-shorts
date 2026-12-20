"""Format features of every Short made with the skill, read from its plan (src/<short>/plan.gen.json), merged with the
hand-written notes in plan/analytics/shorts.json (topic type, hook, music, silent stretches, the YouTube video id).
    python plan/analytics/features.py            -> plan/analytics/features.json + a table on stdout
The analytics report (report.py) joins these features to the channel's numbers."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
notes_p = ROOT / "plan/analytics/shorts.json"
notes = json.loads(notes_p.read_text(encoding="utf-8")) if notes_p.exists() else {}
rows = {}
for p in sorted((ROOT / "src").glob("*/plan.gen.json")):
    k = p.parent.name
    d = json.loads(p.read_text(encoding="utf-8-sig"))
    dur = float(d.get("duration_s", 0))
    beats = len(d.get("beats", []))
    rows[k] = {
        "duration_s": round(dur, 1),
        "beats_per_min": round(beats / dur * 60, 1) if dur else None,
        "shots": len(d.get("shots", [])),
        "acts": len(d.get("acts", [])),
        "tags": len(d.get("tags", [])),
        "sfx": len(d.get("sfx", [])),
        "sfx_per_20s": round(len(d.get("sfx", [])) / dur * 20, 1) if dur else None,
    }
for k, v in notes.items():
    rows.setdefault(k, {}).update(v)
(ROOT / "plan/analytics/features.json").write_text(json.dumps(rows, indent=1), encoding="utf-8")
cols = ["duration_s", "beats_per_min", "shots", "tags", "sfx_per_20s", "kind", "music", "silent"]
print("short".ljust(9) + "".join(c[:12].ljust(13) for c in cols))
for k, v in rows.items():
    print(k.ljust(9) + "".join(str(v.get(c, "-"))[:12].ljust(13) for c in cols))
