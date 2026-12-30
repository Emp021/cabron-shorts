"""Look at your own pictures before anybody else does. The user saw a man sitting inside a beanbag and a neck coming out through a chin at first glance;
every measuring check had said 0, and the pictures had been there all the time. So: one large page per shot, with an extra view FROM THE SIDE of everybody who
sits, lies or leans, and a written answer to each page. The preview and the render refuse until every page is answered and no fault is open.
No picture goes to the user before that.

  python plan/eyes.py make   KEY --stills FOLDER --bundle FOLDER     (called by the stills step) the pages: FOLDER/eyes/<shot>.jpg
  python plan/eyes.py set    KEY -          the answers, one a line:   S05 ok "you sits ON the beanbag, dent under him, both feet on the rug, ..."
                                                                       S07 fault "the neck of you comes out under the chin"
  python plan/eyes.py show   KEY            what is still open
Open EVERY page as a picture, one at a time, never a sheet of many. Ask on each one:
  1 neck, head and body joined as in a real person?      2 sits / lies / stands ON it, not in it and not over it?      3 the hand holds the thing, the arm goes through nothing?
  4 hair, clothes, tie: nothing goes through them?       5 do parts that belong together touch (roof and wall, handle and door)?      6 is every sign readable and spelled right?
  7 is the story of the shot clear with the sound off?   8 would a stranger laugh at anything that was not meant to be funny?
Say what you SEE, by name, not that it is fine. A page whose picture changes must be answered again; one that stayed the same keeps its answer."""
import base64, glob, json, math, os, re, shlex, subprocess, sys, time
from pathlib import Path

slug = lambda s: re.sub(r"\W+", "-", s)
LAYOUT = "short" if Path("plan/short.py").is_file() else "pov"
book = lambda k: Path(f"plan/shorts/{k}.eyes.json" if LAYOUT == "short" else f"src/episodes/{k}/eyes.json")
load = lambda k: json.loads(book(k).read_text(encoding="utf8")) if book(k).is_file() else {"pages": {}}


def save(k, j):
    j["open"] = len(left(j)); book(k).parent.mkdir(parents=True, exist_ok=True); book(k).write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding="utf8")


def left(j):
    """what is still open: [(page, why)]"""
    out = []
    for n, p in j["pages"].items():
        if not p.get("say"): out.append((n, f"not looked at yet: open {p['file']}"))
        elif p["is"] == "fault": out.append((n, f"FAULT, repair it and make the stills again: {p['say']}"))
    return out


def gate(k, newest=0, what="go on", prefix=""):
    """for the tools: stops while a page is open, or older than the scenes"""
    j = load(k); j["pages"] = {n: p for n, p in j["pages"].items() if n.startswith("wide_") == bool(prefix)}
    if not j["pages"]: sys.exit(f"{k}: cannot {what}: nobody has looked at the pictures yet. Make the stills, then answer every page (plan/eyes.py)")
    if newest and min(p.get("made", 0) for p in j["pages"].values()) < newest: sys.exit(f"{k}: cannot {what}: the scenes changed after the stills. Make them again; pages that look the same keep their answer")
    o = left(j)
    if o: sys.exit(f"{k}: cannot {what}: {len(o)} pages open (python plan/eyes.py show {k})\n  " + "\n  ".join(f"{n}: {w}" for n, w in o[:12]))
    print(f"own look at the pictures: ok ({len(j['pages'])} pages)")


def side(c, cam):
    """a lens beside this person, square to the shot's own view, at hip height; `near` cuts away a wall that stands in between"""
    h = c["height"]; P = [c["head"], c["hips"], *c["feet"], *c["knees"]]; mid = [sum(p[i] for p in P) / len(P) for i in range(3)]
    f = [cam["look"][0] - cam["pos"][0], cam["look"][2] - cam["pos"][2]]; n = math.hypot(*f) or 1; s = [-f[1] / n, f[0] / n]
    along = [c["head"][0] - c["feet"][0][0], c["head"][2] - c["feet"][0][2]]; L = math.hypot(*along)
    if L > 0.45 * h: s2 = [-along[1] / L, along[0] / L]; s = s2 if s2[0] * s[0] + s2[1] * s[1] >= 0 else [-s2[0], -s2[1]]      # somebody who lies: square to the body
    d = max(2.3 * h, (max(math.dist(p, mid) for p in P) * 2 + 0.5 * h) / 0.40); return {"pos": [mid[0] + s[0] * d, mid[1] + 0.22 * h, mid[2] + s[1] * d], "look": mid, "fov": 40, "near": max(0.02, d - 0.85 * h)}


def special(c):
    """does this person sit, lie, kneel, lean or hang?"""
    h = c["height"]; bent = min((c["hips"][1] - k[1]) / (math.dist(c["hips"], k) or 1) for k in c["knees"]); return bent < 0.72 or c["hips"][1] - c["ground"] < 0.3 * h or math.hypot(c["head"][0] - c["hips"][0], c["head"][2] - c["hips"][2]) > 0.22 * h


def shown(c, cam, W=1080, H=1920):
    """is some of this person in the picture?"""
    p, l = cam["pos"], cam["look"]; f = [l[i] - p[i] for i in range(3)]; n = math.sqrt(sum(x * x for x in f)); f = [x / n for x in f]; r = [-f[2], 0, f[0]]; n = math.hypot(*r) or 1; r = [x / n for x in r]; u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; k = 1 / math.tan(math.radians(cam["fov"]) / 2)
    for q in (c["head"], c["hips"], *c["knees"]):
        v = [q[i] - p[i] for i in range(3)]; z = sum(a * b for a, b in zip(v, f))
        if z > 0.05 and abs(sum(a * b for a, b in zip(v, u)) * k / z) < 1.05 and abs(sum(a * b for a, b in zip(v, r)) * k / z * H / W) < 1.05: return True
    return False


def plan(jobs, probe):
    """the side views to draw: everybody who sits, lies or leans, once a page; -> [(page, still, name, job)]"""
    out, had = [], set()
    for j in jobs:
        P = probe.get(j["id"]); page = re.split(r"_(?=[\d.]+$)", j["id"])[0] if LAYOUT == "short" else j["id"]
        for c in {c["name"]: c for c in (P or {}).get("chars", [])}.values():
            if special(c) and shown(c, P["cam"], P["width"], P["height"]) and (page, c["name"]) not in had:
                had.add((page, c["name"])); n = slug(c["name"]); out.append((page, j["id"], c["name"], {**j, "id": f"side_{j['id']}_{n}", "props": {**j.get("props", {}), "noCaptions": True, "inkCam": side(c, P["cam"])}, "scale": 0.5}))
    return out


def thumb(ims):
    from PIL import Image
    return base64.b85encode(b"".join(i.convert("L").resize((24, 42), Image.BOX).tobytes() for i in ims)).decode()


def alike(a, b):
    if not a or not b: return False
    a, b = base64.b85decode(a), base64.b85decode(b); return len(a) == len(b) and max(abs(x - y) for x, y in zip(a, b)) <= 5


def make(k, stills, bundle, lock=(), entry="src/index.ts", part=False, prefix=""):
    from PIL import Image, ImageDraw
    S = Path(stills); jobs = json.loads((S / "jobs.json").read_text(encoding="utf8")); probe = json.loads((S / "probe.json").read_text(encoding="utf8")) if (S / "probe.json").is_file() else {}; O = S / "eyes"; O.mkdir(exist_ok=True); [p.unlink() for p in O.glob("*.*")]
    V = plan(jobs, probe); (O / "side.json").write_text(json.dumps([v[3] for v in V]), encoding="utf8")
    if V:
        r = subprocess.run([*map(str, lock), "node", "plan/stills.mjs", "--entry", entry, "--bundle", str(bundle), "--no-bundle", "--jobs", str(O / "side.json"), "--out", str(O), "--scale", "0.5"], capture_output=True, text=True, encoding="utf8", errors="replace")
        if r.returncode: sys.exit("the side views failed: " + (r.stdout + r.stderr)[-900:])
    old, j, pages = load(k)["pages"], {"pages": {}}, {}
    for q in jobs: pages.setdefault(re.split(r"_(?=[\d.]+$)", q["id"])[0] if LAYOUT == "short" else q["id"], []).append(q["id"])
    for n, ids in pages.items():
        A = [(i, S / f"{i}.png") for i in ids] + [(f"{name}, from the side", O / f"side_{i}_{slug(name)}.png") for p, i, name, _ in V if p == n]; A = [(t, Image.open(f).convert("RGB")) for t, f in A if f.is_file()]
        if not A: continue
        T = thumb([im for _, im in A]); H = 1100; I = [(t, im.resize((round(im.width * H / im.height), H), Image.LANCZOS)) for t, im in A]; rows, row, w = [], [], 0
        for t, im in I:                                    # at most about 1900 px wide: larger pages are made small again when they are opened
            if row and w + im.width > 1900: rows.append(row); row, w = [], 0
            row.append((t, im)); w += im.width + 8
        rows.append(row); sheet = Image.new("RGB", (max(sum(im.width + 8 for _, im in r) for r in rows), (H + 26) * len(rows)), (20, 20, 20)); g = ImageDraw.Draw(sheet)
        for y, r in enumerate(rows):
            x = 0
            for t, im in r: sheet.paste(im, (x, y * (H + 26) + 22)); g.text((x + 6, y * (H + 26) + 4), t, fill=(255, 255, 90), font_size=15); x += im.width + 8
        f = O / f"{n}.jpg"; sheet.save(f, quality=92); m = n; n = prefix + n; p = {"made": time.time(), "file": f.as_posix(), "who": sorted({name for q, _, name, _ in V if q == m}), "thumb": T}; b = old.get(n, {})
        j["pages"][n] = {**p, **({"is": b["is"], "say": b["say"]} if b.get("say") and b["is"] == "ok" and alike(b.get("thumb"), T) else {})}
    j["pages"].update({n: p for n, p in old.items() if n not in j["pages"] and (part or n.startswith("wide_") != bool(prefix))}); j["pages"] = dict(sorted(j["pages"].items()))      # only some of them were made again
    save(k, j); o = left(j); print(f"{len(pages)} pages, {len(V)} views from the side; {len(o)} to look at. Open each one as a picture, then: python plan/eyes.py set {k} -"); [print(f"  {p['file']}" + (f"   ({', '.join(p['who'])}: sits, lies or leans; look at the side view)" if p["who"] else "")) for n, p in j["pages"].items() if n in {a for a, _ in o}]


def put(k, lines):
    j = load(k); said = {re.sub(r"\W+", " ", p["say"].lower()).strip(): n for n, p in j["pages"].items() if p.get("say")}; bad = []; done = 0
    for l in lines:
        if not l.strip() or l.lstrip().startswith("#"): continue
        q = shlex.split(l)
        if len(q) != 3 or q[1] not in ("ok", "fault"): bad.append(f"not understood: {l[:80]}"); continue
        n, w, t = q; p = j["pages"].get(n); key = re.sub(r"\W+", " ", t.lower()).strip()
        if not p: bad.append(f"no page called {n}"); continue
        if w == "ok" and len(t.split()) < 10: bad.append(f"{n}: say what you see: who, on what, hands, feet, signs (10 words or more)"); continue
        if w == "ok" and [x for x in p["who"] if x.lower() not in t.lower()]: bad.append(f"{n}: say by name how {', '.join(x for x in p['who'] if x.lower() not in t.lower())} sits, lies or leans in the side view"); continue
        if said.get(key, n) != n: bad.append(f"{n}: the same words as {said[key]}: look at this page itself"); continue
        said[key] = n; p.update({"is": w, "say": t, "when": time.strftime("%Y-%m-%d %H:%M")}); done += 1
    save(k, j); print(f"{done} answers saved, {len(left(j))} pages open"); [print("  " + b) for b in bad]; return bool(bad)


def main(A):
    opt = lambda n, d="": A[A.index("--" + n) + 1] if "--" + n in A else d
    if len(A) < 2: sys.exit(__doc__)
    if A[0] == "make": return make(A[1], opt("stills"), opt("bundle"), opt("lock").split("|") if opt("lock") else (), opt("entry", "src/index.ts"), "--part" in A, opt("prefix"))
    if A[0] == "set": sys.exit(put(A[1], sys.stdin.read().splitlines() if A[2:3] == ["-"] else [shlex.join(A[2:5])]))
    if A[0] == "show": o = left(load(A[1])); print("\n".join(f"{n}: {w}" for n, w in o) or "every page is answered, no fault open"); sys.exit(bool(o))
    sys.exit(__doc__)


if __name__ == "__main__": sys.stdout.reconfigure(encoding="utf8"); os.chdir(Path(__file__).resolve().parent.parent); main(sys.argv[1:])
