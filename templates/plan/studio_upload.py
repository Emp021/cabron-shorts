"""Hand finished videos, covers and texts to YouTube Studio on this PC (127.0.0.1 only), for plan/studio_upload.js. Upload only what the user ordered.
  python plan/studio_upload.py KEY=2027-01-09 KEY2=2027-01-10@17:00     out/KEY.mp4, out/KEY_cover/KEY_cover.jpg, out/KEY_cover/seo.md (TITLE: DESCRIPTION: TAGS:)
  python plan/studio_upload.py LIST.json [KEY ...]                      {"KEY": {"video", "cover", "title", "text", "tags", "day": "2027-01-09", "time": "17:00"}, ...}
--check  test everything, serve nothing      --again  allow a video that is already in the project's list of published ones
--ai-no  answer Studio's "AI use" question with No: only when the user said so for these videos; otherwise it is left alone
The project's config file (inkbeat.config.json or pov.config.json) holds channel_id and publish_time ("05:00 +05:00": the usual hour and the zone of this PC);
if wanted also upload_language ("English (United States)"), upload_category ("Film & Animation") and upload_ai ("no"). An entry of LIST.json may hold language, category, ai."""
import hashlib, json, os, re, sys
from datetime import datetime, timedelta, timezone
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORIGIN, PORT = "https://studio.youtube.com", 8765
FILES, BODY = {}, b"{}"


def read(path, default=None):
    p = ROOT / path
    return json.loads(p.read_text(encoding="utf-8-sig")) if p.is_file() else default


def config():
    c = read("inkbeat.config.json") or read("pov.config.json") or {}
    if not re.fullmatch(r"UC[\w-]{22}", c.get("channel_id", "")): sys.exit("put channel_id (UC..., from the address of YouTube Studio) into the project's config file")
    if not re.fullmatch(r"\d\d:\d\d [+-]\d\d:\d\d", c.get("publish_time", "")): sys.exit('put publish_time, for example "05:00 +05:00", into the project\'s config file')
    return c


def published():
    """key -> video id, from the lists the two skills keep"""
    a, b = read("plan/analytics/shorts.json", {}), read("story/published.json", {})
    return {**{k: v.get("video", "?") for k, v in a.items()}, **b}


def texts(path):
    """TITLE, DESCRIPTION, TAGS out of a seo.md"""
    t = Path(path).read_text(encoding="utf8").replace("\r\n", "\n")
    parts = re.split(r"^(TITLE|DESCRIPTION|TAGS|PINNED COMMENT):", t, flags=re.M)
    d = {parts[i]: parts[i + 1].strip() for i in range(1, len(parts) - 1, 2)}
    miss = [n for n in ("TITLE", "DESCRIPTION", "TAGS") if not d.get(n)]
    if miss: raise ValueError(f"{path}: no line that starts with {': or '.join(miss)}:")
    return d["TITLE"], d["DESCRIPTION"], d["TAGS"]


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while b := f.read(1 << 20): h.update(b)
    return h.hexdigest()


def entries(args):
    """the command line -> {key: entry}, problems"""
    out, bad = {}, []
    if args and args[0].endswith(".json"):
        L = read(args[0])
        if not L: return {}, [f"{args[0]}: not found or empty"]
        for k in args[1:] or L:
            if k in L: out[k] = dict(L[k])
            else: bad.append(f"{k}: not in {args[0]}")
        return out, bad
    for a in args:
        m = re.fullmatch(r"([\w-]+)=(\d{4}-\d\d-\d\d)(?:@(\d\d:\d\d))?", a)
        if not m: bad.append(f"{a}: write it as KEY=YYYY-MM-DD or KEY=YYYY-MM-DD@HH:MM"); continue
        k = m[1]
        if k in out: bad.append(f"{k}: named twice")
        out[k] = dict(video=f"out/{k}.mp4", cover=f"out/{k}_cover/{k}_cover.jpg", seo=f"out/{k}_cover/seo.md", day=m[2], time=m[3])
    return out, bad


def plan(jobs, cfg, done, now=None, again=False, ai_no=False):
    """-> (what the page gets, files to serve, problems)"""
    hour, zone = cfg["publish_time"].split(); off = (-1 if zone[0] == "-" else 1) * (int(zone[1:3]) * 60 + int(zone[4:6])); tz = timezone(timedelta(minutes=off))
    now = now or datetime.now(tz); meta, files, bad, slots, names = {}, {}, [], {}, {}
    for k, e in jobs.items():
        if not re.fullmatch(r"[\w-]+", k): bad.append(f"{k}: only letters, digits, - and _ in a key"); continue
        lack = [n for n in ("video", "cover", "day") if not e.get(n)] + ([] if e.get("seo") else [n for n in ("title", "text", "tags") if not e.get(n)])
        if lack: bad.append(f"{k}: no {', '.join(lack)}"); continue
        need = [e[n] for n in ("video", "cover", "seo") if e.get(n)]; miss = [p for p in need if not (ROOT / p).is_file()]
        if miss: bad.append(f"{k}: missing {', '.join(miss)}"); continue
        try:
            when = datetime.fromisoformat(f"{e['day']}T{e.get('time') or hour}").replace(tzinfo=tz)
            title, text, tags = texts(ROOT / e["seo"]) if e.get("seo") else (e["title"].strip(), e["text"].strip(), e["tags"])
        except ValueError as x: bad.append(f"{k}: {x}"); continue
        tags = ",".join(t.strip() for t in (tags.split(",") if isinstance(tags, str) else tags) if t.strip()); v, c = ROOT / e["video"], ROOT / e["cover"]
        if when <= now: bad.append(f"{k}: {when:%Y-%m-%d %H:%M} is already past")
        if when.minute % 15: bad.append(f"{k}: Studio only offers quarter hours, not {when:%H:%M}")
        if when in slots: bad.append(f"{k}: same time as {slots[when]}")
        if v.name in names: bad.append(f"{k}: same file name as {names[v.name]}")
        slots[when] = names[v.name] = k
        if k in done and not again: bad.append(f"{k}: already uploaded as {done[k]} (--again if that is meant)")
        if v.suffix.lower() != ".mp4": bad.append(f"{k}: the video must be an .mp4")
        if c.suffix.lower() not in (".jpg", ".jpeg"): bad.append(f"{k}: the cover must be a .jpg")
        if c.stat().st_size > 2 * 1024 * 1024: bad.append(f"{k}: cover is over 2 MB")
        for what, t, top in (("title", title, 100), ("description", text, 5000), ("tags", tags, 500)):
            if len(t) > top: bad.append(f"{k}: {what} has {len(t)} characters, {top} is the limit")
        if re.search(r"[<>]", title + text): bad.append(f"{k}: YouTube refuses < and > in title and description")
        meta[k] = dict(name=v.name, size=v.stat().st_size, sha=sha(v), title=title, text=text, tags=tags, ai="no" if ai_no or (e.get("ai") or cfg.get("upload_ai")) == "no" else "",
                       language=e.get("language") or cfg.get("upload_language", ""), category=e.get("category") or cfg.get("upload_category", ""),
                       date=f"{when:%b} {when.day}, {when.year}", time=f"{when.hour % 12 or 12}:{when:%M} {when:%p}")
        files[f"/{k}.mp4"] = (str(v), "video/mp4"); files[f"/{k}.jpg"] = (str(c), "image/jpeg")
    return {"channel": cfg["channel_id"], "offset": off, "videos": meta}, files, bad


class H(BaseHTTPRequestHandler):
    def head(self, code, n=0, t="text/plain"):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", ORIGIN); self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Type", t); self.send_header("Content-Length", str(n)); self.end_headers()

    def do_OPTIONS(self): self.head(204)

    def do_GET(self):
        if self.headers.get("Origin") != ORIGIN: return self.head(404)
        if self.path == "/meta.json": self.head(200, len(BODY), "application/json"); return self.wfile.write(BODY)
        f = FILES.get(self.path)
        if not f: return self.head(404)
        self.head(200, Path(f[0]).stat().st_size, f[1])
        with open(f[0], "rb") as h:
            while b := h.read(1 << 20): self.wfile.write(b)

    def log_message(self, *a): pass


def main():
    global FILES, BODY
    sys.stdout.reconfigure(encoding="utf8"); os.chdir(ROOT)
    flags = {a for a in sys.argv[1:] if a.startswith("--")}; args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args or flags - {"--ai-no", "--again", "--check"}: sys.exit(__doc__)
    jobs, wrong = entries(args); meta, FILES, bad = plan(jobs, config(), published(), again="--again" in flags, ai_no="--ai-no" in flags)
    for k, m in meta["videos"].items(): print(f"{k}  {m['date']} {m['time']}  {m['size'] / 1e6:.0f} MB  AI question: {m['ai'] or 'left alone'}  {m['title']}", flush=True)
    if wrong + bad: sys.exit("STOP\n" + "\n".join(wrong + bad))
    if "--check" in flags: return print("all good, nothing served")
    BODY = json.dumps(meta, ensure_ascii=False).encode()
    print(f"serving on 127.0.0.1:{PORT}, stop it when the uploads are at 100%", flush=True); ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()


if __name__ == "__main__": main()
