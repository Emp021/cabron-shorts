"""A published or scheduled Short goes into the analytics record.
python plan/record.py <key> <videoId> <date YYYY-MM-DD> <duration s> "<title>" "<what was tried>" [--kind "what-if comedy"]   -> plan/analytics/shorts.json"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); from project import cfg
A = sys.argv[1:]; kind = "what-if comedy"
if "--kind" in A: i = A.index("--kind"); kind = A[i + 1]; del A[i:i + 2]
if len(A) < 6: sys.exit(__doc__)
k, v, d, s, ti, tr = A[:6]; c = cfg(); p = Path("plan/analytics/shorts.json"); j = json.loads(p.read_text(encoding="utf8")) if p.exists() else {}
j[k] = {"video": v, "kind": kind, "music": "library", "silent": "no", "duration_s": int(s), "url": f"https://www.youtube.com/watch?v={v}", "title": ti, "published": d,
        "tried": tr + (f"; voice {c['narrator']}" if c.get("narrator") else "") + (f"; goes public {c['publish_time']}" if c.get("publish_time") else "")}
p.write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding="utf8"); print("recorded", k, len(j))
q = Path("plan/pinned_comments.json")   # optional: [{"key": ..., "video": ..., "title": ..., "text": ...}] = the comments to pin after publishing
if q.exists():
    L = json.loads(q.read_text(encoding="utf8"))
    for e in L:
        if e["key"] == k: e["video"], e["title"] = v, ti
    q.write_text(json.dumps(L, indent=1, ensure_ascii=False), encoding="utf8")
