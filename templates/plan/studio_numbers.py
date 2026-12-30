"""The numbers of our Shorts from YouTube Studio, at about 2 days and 7 days, without copying anything by hand.
  python plan/studio_numbers.py due                which Shorts have a reading due (nothing due = nothing to do, exit code 3)
  python plan/studio_numbers.py url                the Studio table to open (the channel of inkbeat.config.json must be the active one)
  python plan/studio_numbers.py serve              waits up to 15 min on this PC for the table that plan/studio_numbers.js sends from that page, then does `update`
  python plan/studio_numbers.py update [file]      newest table -> marks.json, shares.json, the hook log, REPORT.md, and the short report plan/analytics/LATEST.md
Needs channel_id, channel_name and publish_time ("05:00 +05:00") in inkbeat.config.json; `date` = `published` in plan/analytics/shorts.json.
Studio counts whole days in California time and is 1-2 days behind: "48h" is the first table with at least 48 hours of a Short in it (usually 56), "7d" with 168."""
import datetime as dt, json, re, statistics as st, subprocess, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); from project import cfg
sys.stdout.reconfigure(encoding="utf8"); D = Path("plan/analytics"); T = D / "studio"; T.mkdir(parents=True, exist_ok=True); C = cfg(); CH = C.get("channel_id", ""); NAME = C.get("channel_name") or "your channel"; WHEN = (C.get("publish_time") or "00:00 +00:00").split(); MARKS = D / "marks.json"; HOOKS = Path.home() / ".claude/skills/hook-writer/scripts/hooks.py"
WANT = {"Views": "views", "Engaged views": "engaged", "Stayed to watch": "stayed", "Average percentage viewed": "watched", "Shares": "shares", "Likes": "likes", "Comments added": "comments", "Subscribers": "subs", "Returning viewers": "returning"}
METRICS = "EXTERNAL_VIEWS ENGAGED_VIEWS SHORTS_FEED_IMPRESSIONS_VTR AVERAGE_WATCH_PERCENTAGE SHARINGS RATINGS_LIKES COMMENTS SUBSCRIBERS_NET_CHANGE RETURNING_VIEWERS".split()
URL = f"https://studio.youtube.com/channel/{CH}/analytics/tab-overview/period-default/explore?entity_type=CHANNEL&entity_id={CH}&time_period=4_weeks&explore_type=TABLE_AND_CHART&metric=EXTERNAL_VIEWS&granularity=DAY" + "".join(f"&t_metrics={m}" for m in METRICS) + "&dimension=VIDEO&o_column=EXTERNAL_VIEWS&o_direction=ANALYTICS_ORDER_DIRECTION_DESC"
load = lambda p, d: json.loads(p.read_text(encoding="utf8")) if p.exists() else d
def save(p, j): q = p.with_suffix(".tmp"); q.write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding="utf8"); q.replace(p)
UTC = dt.timezone.utc
def shorts():
    """{key: (video id, went public)}: a Short goes public on `published` at publish_time"""
    pub = {i: v["published"] for p in D.glob("snapshot_*.json") for i, v in load(p, {})["videos"].items()}; out = {}
    for k, v in load(D / "shorts.json", {}).items():
        if not v.get("video"): continue
        a = dt.datetime.fromisoformat(pub[v["video"]].replace("Z", "+00:00")) if v["video"] in pub else dt.datetime.fromisoformat(v["published"][:10] + f"T{WHEN[0]}:00{WHEN[1]}") if v.get("published") else None
        out[k] = (v["video"], a.astimezone(UTC) if a else None)
    return out
hours = lambda born, through: (dt.datetime.combine(through + dt.timedelta(days=1), dt.time(8), UTC) - born).total_seconds() / 3600   # a California day ends 08:00 UTC (summer: 07:00, no matter here)
def due(through=None):
    M = load(MARKS, {}); through = through or (dt.datetime.now(UTC) - dt.timedelta(hours=8)).date() - dt.timedelta(days=1); L = []
    for k, (_, b) in shorts().items():
        if not b or b > dt.datetime.now(UTC): continue
        h = hours(b, through); m = M.get(k, {})
        if h >= 168 and "7d" not in m: L.append((k, "7d", h))
        elif 48 <= h <= 110 and "48h" not in m:   # later than that it is no "2 days" any more
            L.append((k, "48h", h))
    return L
num = lambda s: (lambda t: float(t) * (1000 if s.strip().endswith("K") else 1e6 if s.strip().endswith("M") else 1) if t else None)(re.sub(r"[^\d.-]", "", s.replace("\u2212", "-")))
def table(j):
    if j.get("channel") != CH: raise ValueError(f'this is channel {j.get("channel")}, not {NAME}')
    miss = [w for w in WANT if w not in j["heads"]]
    if miss: raise ValueError(f"columns missing: {miss}; found {j['heads']}")
    m = re.search(r"^([A-Z][a-z]{2}) \d+(?:, \d{4})? . (?:([A-Z][a-z]{2}) )?(\d+, \d{4})$", j["range"])   # "Nov 30 – Dec 27, 2026", in one month "Dec 2 – 29, 2026"
    if not m: raise ValueError(f'no date range found ("{j["range"]}")')
    rows = {}
    for r in j["rows"]:
        if r["name"].startswith("Total") or not r["v"]: continue
        if len(r["v"]) != len(j["heads"]): raise ValueError(f'{r["name"][:40]}: {len(r["v"])} values for {len(j["heads"])} columns')
        rows[r["id"] or r["name"]] = {"title": re.sub(r"^[\d:]+ ", "", r["name"]), **{WANT[h]: num(x) for h, x in zip(j["heads"], r["v"]) if h in WANT}}
    if len(rows) < 5: raise ValueError(f"only {len(rows)} videos in the table: not loaded yet?")
    return dt.datetime.strptime(f"{m[2] or m[1]} {m[3]}", "%b %d, %Y").date(), rows
def keep(j): through, rows = table(j); p = T / f"{through}.json"; save(p, {"read": dt.datetime.now().isoformat(timespec="minutes"), "through": str(through), "videos": rows}); return p, len(rows)
def update(p):
    s = load(p, {}); through = dt.date.fromisoformat(s["through"]); V = s["videos"]; M = load(MARKS, {}); SH = load(D / "shares.json", {}); S = shorts(); new = []; lost = []
    norm = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())[:40]; names = {norm(v["title"]): v for v in V.values()}; titles = {k: v.get("title") or "" for k, v in load(D / "shorts.json", {}).items()}
    for k, mark, h in due(through):
        v = V.get(S[k][0]) or (names.get(norm(titles[k])) if titles[k] else None)
        if not v: lost.append(k); continue
        M.setdefault(k, {})[mark] = {**{a: b for a, b in v.items() if a != "title"}, "hours": round(h), "through": s["through"]}; new.append((k, mark, v))
        SH.setdefault(k, {}).update({"shares": int(v["shares"] or 0), "views": int(v["views"]), "likes": int(v["likes"] or 0), "date": s["through"]})
        if HOOKS.exists() and v["stayed"]:
            old = next((r for r in load(HOOKS.parent.parent / "data/hooks.json", []) if r["format"] == "cabron" and r["key"] == k), {}); note = "; ".join(x for x in ["; ".join(x for x in (old.get("note") or "").split("; ") if not re.match(r"Studio at|at \d+ h|read \d|read it again|about a day old", x)), f"Studio at {round(h)} h"] if x)
            subprocess.run([sys.executable, str(HOOKS), "add", "cabron", k, "--stayed", str(v["stayed"]), "--note", note], capture_output=True)
    save(MARKS, M); save(D / "shares.json", SH)
    if new:
        born = {i: b for i, b in S.values() if b}; ids = {i for i, _ in S.values()}
        save(D / f"snapshot_{through}.json", {"taken": f"{through + dt.timedelta(days=1)}T08:00:00Z", "source": "YouTube Studio, plan/studio_numbers.py", "videos": {i: {"published": born[i].isoformat().replace("+00:00", "Z"), "views": int(v["views"]), "likes": int(v["likes"] or 0), "comments": int(v["comments"] or 0)} for i, v in V.items() if i in born}})
        save(D / f"stayed_{through}.json", {i: {"stayed_pct": v["stayed"]} for i, v in V.items() if i in ids and v["stayed"]}); [subprocess.run([sys.executable, str(D / f)], capture_output=True) for f in ("features.py", "report.py")]
    L = [f"# Newest numbers (Studio, up to {through})", ""]
    for k, mark, v in new:
        past = [m[mark] for q, m in M.items() if q != k and mark in m]; mid = lambda a: st.median([x[a] for x in past if x.get(a) is not None]) if len(past) >= 5 else None; g = SH[k].get("guess")
        c = lambda a, f: f.format(v[a] or 0) + (f" (usual {f.format(mid(a))})" if mid(a) is not None else ""); r = 1000 * (v["shares"] or 0) / max(1, v["views"])
        L.append(f'- **{k}** at {"2 days" if mark == "48h" else "7 days"}: {c("views", "{:,.0f}")} views, {c("stayed", "{:.0f}")} % stayed, {c("watched", "{:.0f}")} % watched, {c("shares", "{:.0f}")} shares ({r:.2f} per 1,000{", I had guessed " + g if g else ""}), {c("likes", "{:.0f}")} likes, {c("subs", "{:.0f}")} new subscribers')
        if mid("stayed") and v["stayed"] and v["stayed"] < mid("stayed") - 10: L.append(f"  - weak opening: more than 10 points under the usual")
        if mid("views") and v["views"] < 0.3 * mid("views"): L.append("  - stalled: under a third of the usual views")
        if mid("views") and v["views"] > 2 * mid("views"): L.append("  - far above the usual: look at what it did differently")
    if not new: L.append("- nothing new was due")
    if lost: L.append(f"- not in Studio's table, look by hand: {', '.join(lost)}")
    if new or lost: (D / "LATEST.md").write_text("\n".join(L) + "\n", encoding="utf8")   # a day without news keeps the last news
    print("\n".join(L)); return new
def serve(minutes=15):
    done = {}
    class H(BaseHTTPRequestHandler):
        def head(self, code, body=b""): self.send_response(code); [self.send_header(a, b) for a, b in (("Access-Control-Allow-Origin", "https://studio.youtube.com"), ("Access-Control-Allow-Private-Network", "true"), ("Access-Control-Allow-Headers", "content-type"), ("Content-Length", str(len(body))))]; self.end_headers(); self.wfile.write(body)
        def do_OPTIONS(self): self.head(204)
        def do_POST(self):
            if self.headers.get("Origin") != "https://studio.youtube.com" or self.path != "/numbers": return self.head(404)
            try: done["p"], n = keep(json.loads(self.rfile.read(min(int(self.headers["Content-Length"]), 2_000_000)))); self.head(200, f"received {n} videos, up to {done['p'].stem}".encode())
            except Exception as e: done.pop("p", None); print("refused:", e, flush=True); self.head(200, f"REFUSED: {e}".encode())
        def log_message(self, *a): pass
    s = HTTPServer(("127.0.0.1", 8766), H); s.timeout = 5; end = dt.datetime.now() + dt.timedelta(minutes=minutes); print("waiting for the table on 127.0.0.1:8766", flush=True)
    while "p" not in done and dt.datetime.now() < end: s.handle_request()
    s.server_close()
    if "p" not in done: sys.exit("no table came")
    update(done["p"])
if __name__ == "__main__":
    if not CH and sys.argv[1:] != ["due"]: sys.exit("put channel_id (UC...) and channel_name into inkbeat.config.json first")
    c = (sys.argv[1:] or [""])[0]
    if c == "due": L = due(); print("\n".join(f"{k}: {m} ({h:.0f} h of data)" for k, m, h in L) or "nothing due"); sys.exit(0 if L else 3)
    elif c == "url": print(URL)
    elif c == "serve": serve()
    elif c == "update": update(Path(sys.argv[2]) if len(sys.argv) > 2 else max(T.glob("*.json")))
    else: sys.exit(__doc__)
