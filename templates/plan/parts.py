"""The parts review: before a video is built, EVERY part this skill has is looked at and decided on, so nothing that was ever added is forgotten.
  python plan/parts.py review KEY                       the whole list with its open questions (once the script is written, before anything is built)
  python plan/parts.py set KEY use  ID[,ID] "where: S03, the taxi" [--in src/other/sets.tsx] [--sure: fewer than asked is right here]
  python plan/parts.py set KEY no   ID[,ID] "why this story does not need it" [--sure]
  python plan/parts.py set KEY -                        many at once from the keyboard or a pipe, one a line:  use ID "where"   /   no ID "why"
  python plan/parts.py waive KEY ID "the user's own words"      a compulsory part, left out because the USER said so
  python plan/parts.py older KEY [KEY ...]              after an update of the skill: videos that were FINISHED before this list existed need no review
  python plan/parts.py check KEY [--by plan|render|done]         0 = everything decided and, by `render`, really found in the scenes
  python plan/parts.py report [KEY ...]                 which video used what, and what nobody has used yet
  python plan/parts.py page > references/parts.md       the list as a page          audit   is every file of the starter on the list?
The list is plan/parts.json. Three kinds: ALWAYS = compulsory, nobody may leave it out but the user; WHEN ... = compulsory as soon as that is true for this
story; built in = happens by itself. `check` does not take your word for it: a part you said you use must be in the code, a "no" that the script speaks
against ("taxi", but no vehicle) is asked again. A new part of the skill gets a line in plan/parts.json, or `audit` fails."""
import glob, json, os, re, shlex, sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent; LIST = ROOT / "plan/parts.json"; STAGES = ["plan", "render", "done"]
read = lambda p: Path(p).read_text(encoding="utf-8-sig", errors="replace")
def catalog(p=LIST):
    C = json.loads(read(p)); C["items"] = [{**i, "group": g["name"]} for g in C["groups"] for i in g["items"]]; return C
C = catalog() if LIST.is_file() else sys.exit("no plan/parts.json")
fill = lambda s, k: s.replace("{k}", k)
def kind(k): return "story" if C.get("part_dir") and not (ROOT / fill(C["part_dir"], k)).is_dir() else "part"
def items(k): return [i for i in C["items"] if i.get("of", "part") == kind(k)]
def book(k): return ROOT / fill(C["review_story"] if kind(k) == "story" else C["review"], k)
def load(k): p = book(k); return json.loads(read(p)) if p.is_file() else {}
def save(k, j): p = book(k); p.parent.mkdir(parents=True, exist_ok=True); p.write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding="utf8")
def before(): p = ROOT / "plan/parts_before.json"; return set(json.loads(read(p))) if p.is_file() else set()   # videos made before the list existed
def bare(t): return re.sub(r"(?<!:)//[^\n]*|/\*.*?\*/", "", t, flags=re.S)
_code = {}
def code(k, also=()):
    """the video's own files, without comments, + the cast it imports (`follow`) + files named with --in, if they are really imported"""
    key = (k, tuple(also))
    if key in _code: return _code[key]
    fs = [Path(p) for g in C["code"] for p in glob.glob(str(ROOT / fill(g, k)), recursive=True)]; t = "\n".join(bare(read(p)) for p in fs if not re.search(r"\.gen\.|\.json$", p.name))
    for rx, where in C.get("follow", {}).items():
        for n in sorted(set(re.findall(rx, t))):
            for w in where: p = ROOT / fill(w, n); t += "\n" + bare(read(p)) if p.is_file() else ""
    for a in also:
        p = ROOT / a; stem = re.sub(r"\.tsx?$", "", a).split("/")[-2:]
        if p.is_file() and re.search(r'from "[^"]*' + re.escape("/".join(stem)) + '"', t): t += "\n" + bare(read(p))
    _code[key] = re.sub(r"^import[^;]+;", "", t, flags=re.M); return _code[key]
def words(k): return "\n".join(read(p) for g in C["words"] for p in glob.glob(str(ROOT / fill(g, k)))).lower()
def args(t, i):
    d, a, s = 0, [], i
    for j in range(i, len(t)):
        if t[j] in "([{": d += 1
        elif t[j] in ")]}":
            if d == 0: return a + [t[s:j]]
            d -= 1
        elif t[j] == "," and d == 0: a.append(t[s:j]); s = j + 1
    return a
def proof(k, i, d):
    """-> (found?, what was looked for). No automatic proof = the written answer counts"""
    p = i.get("proof")
    if not p: return (bool(d.get("text")), "a written answer (parts.py set KEY use ID \"...\")")
    if "code" in p:
        m = {x if isinstance(x, str) else next((y for y in x if y), "") for x in re.findall(p["code"], code(k, d.get("in", [])), re.M)}; n = 1 if d.get("sure") else p.get("n", 1)   # "use ... --sure" = fewer is right for this story
        return len(m) >= n, f"{'at least %d different ' % n if n > 1 else ''}{p.get('say') or p['code']} in the scenes" + (f" (found {len(m)}: {', '.join(sorted(m))[:80]})" if n > 1 and m else "")
    if "call" in p: t = code(k, d.get("in", [])); return any(len(a) >= p["args"] and a[p["args"] - 1].strip() not in ("", "0") for a in (args(t, q.end()) for q in re.finditer(r"(?<!\w)(?<!\w\.)" + p["call"] + r"\(", t))), p["say"]
    if "file" in p:
        F = p["file"] if isinstance(p["file"], list) else [p["file"]]; hit = [f for g in F for f in glob.glob(str(ROOT / fill(g, k))) if os.path.getsize(f)]
        if hit and p.get("text"): hit = [f for f in hit if re.search(p["text"], read(f), re.S | re.M | re.I)]
        if hit and p.get("fresh"):
            new = max((os.path.getmtime(f) for g in C["code"] for f in glob.glob(str(ROOT / fill(g, k))) if not f.endswith(".json")), default=0)
            if max(map(os.path.getmtime, hit)) < new: return False, f"{fill(F[0], k)} again: the scenes changed since"
        return bool(hit), p.get("say") or " or ".join(fill(f, k) for f in F)
    if "story" in p:                                       # a part belongs to a story, and that has a review of its own
        n = next((w for w in re.findall(r"[\w-]+", d.get("text", "")) if kind(w) == "story" and book(w).is_file()), ""); left = check(n, "plan") if n else []
        return bool(n) and not left, f'{p["say"]}' + (f" ({n}: {len(left)} open)" if left else "")
    if "json" in p:
        f, _, path = p["json"].partition("#")
        for g in glob.glob(str(ROOT / fill(f, k))):
            v = json.loads(read(g))
            for s in filter(None, fill(path, k).split(".")): v = v.get(s) if isinstance(v, dict) else None
            if v and (not p.get("n") or len(v) >= p["n"]) and (not p.get("differ") or len({str(x.get(p["differ"], ""))[:1] for x in v}) >= p["n"]): return True, ""
        return False, p.get("say") or fill(p["json"], k)
    return False, "?"
def due(i, stage): return STAGES.index(i.get("by", "render")) <= STAGES.index(stage)
def doubt(k, i, stage):
    """a "no" the script or the scenes speak against"""
    m = re.search(r"\b(?:" + i["hint"] + r")\b", words(k), re.I) if i.get("hint") else None
    if m: return f'the script says "{m[0]}"'
    m = re.search(i["seen"], code(k)) if i.get("seen") and stage != "plan" else None
    return f'the scenes have "{m[0].strip()[:40]}"' if m else ""
def check(k, stage="render"):
    """-> list of what is missing"""
    J, out = load(k).get("parts", {}), []
    if not J: return [f"no review yet: python plan/parts.py review {k}"]
    why = {}
    for i in items(k):
        if i["do"] == "built-in": continue
        d = J.get(i["id"], {}); w = d.get("do")
        if w == "waived": continue
        if i["do"] == "always":
            if due(i, stage):
                ok, what = proof(k, i, d)
                if not ok: out.append(f"{i['id']} (ALWAYS): not found: {what}")
            continue
        if not w: out.append(f"{i['id']}: not decided. {i['name']}, when {i['when']}"); continue
        if w == "no":
            why.setdefault(re.sub(r"\W+", " ", d["text"].lower()).strip(), []).append(i["id"]); q = doubt(k, i, stage)
            if q and not d.get("sure") and not (stage != "plan" and i.get("proof") and proof(k, i, d)[0]): out.append(f"{i['id']}: you said no (\"{d['text'][:60]}\"), but {q}. Use it, or say why not once more with --sure")
        elif i.get("proof") and due(i, stage):
            ok, what = proof(k, i, d)
            if not ok: out.append(f"{i['id']}: you said you use it ({d['text'][:50]}), not found: {what}")
    out += [f"the same reason for {len(v)} parts ({', '.join(v)}): look at each one" for t, v in why.items() if len(v) > 4]
    return out
def need(k): return k not in before()
def gate(k, stage):
    """for the tools: stops when the review is not complete"""
    if not need(k): return
    bad = check(k, stage)
    if bad: sys.exit(f"{k}: STOP, the parts review is not complete (python plan/parts.py review {k}):\n  " + "\n  ".join(bad))
    print(f"parts review: ok ({stage})")
def videos(): return sorted({Path(p).name for p in glob.glob(str(ROOT / fill(C["dir"], "*"))) if Path(p).is_dir() and Path(p).name not in C.get("not_videos", [])}, key=lambda n: os.path.getmtime(ROOT / fill(C["dir"], n)))
def used(k):
    J = load(k).get("parts", {}); return {i["id"] for i in items(k) if i["do"] != "built-in" and set(i.get("proof", {})) & {"code", "call"} and proof(k, i, J.get(i["id"], {}))[0]}
def review(k):
    j = load(k); J = j.setdefault("parts", {}); j.setdefault("started", time.strftime("%Y-%m-%d %H:%M")); save(k, j); V = [v for v in videos() if v != k][-20:]; U = {v: used(v) for v in V} if kind(k) == "part" else {}
    print(f"# Parts review of {k}. Read every line. ALWAYS = compulsory. WHEN = compulsory as soon as that is true here; if not, say why.\n# Write the answers with `python plan/parts.py set {k} -` (lines: use ID \"where\"  /  no ID \"why\"). Guides are in the skill's references/.")
    g = ""
    for i in items(k):
        if i["group"] != g: g = i["group"]; print(f"\n## {g}")
        d = J.get(i["id"], {}); last = next((v for v in reversed(V) if i["id"] in U[v]), "") if V and i["do"] == "when" and set(i.get("proof", {})) & {"code", "call"} else None
        state = "" if i["do"] == "built-in" else f"  -> {d['do'].upper()}: {d.get('text', '')}" if d.get("do") else "" if i["do"] == "always" else "  -> ?"
        print({"always": "[ALWAYS] ", "when": "[WHEN]   ", "built-in": "[built in] "}[i["do"]] + f"{i['id']}: {i['name']}" + (f". WHEN {i['when']}" if i["do"] == "when" else "") + (f". HOW: {i['how']}" if i.get("how") else "") + (f" ({i['guide']})" if i.get("guide") else "") + ("" if last is None else f" [last used: {last}]" if last else " [no video has used it yet]") + state)
    left = [i["id"] for i in items(k) if i["do"] == "when" and not J.get(i["id"], {}).get("do")]; print(f"\n{len(left)} open" + (": " + ", ".join(left) if left else f". Next: python plan/parts.py check {k} --by plan"))
def put(k, w, ids, text, sure=False, also=()):
    I = {i["id"]: i for i in items(k)}; j = load(k); J = j.setdefault("parts", {})
    for n in ids.split(","):
        if n not in I: sys.exit(f"no part called '{n}' (python plan/parts.py review {k})")
        if I[n]["do"] == "always" and w == "no": sys.exit(f"{n} is compulsory for every video. Only the user can leave it out: python plan/parts.py waive {k} {n} \"<the user's words>\"")
        if len(text.split()) < (2 if w == "use" else 3): sys.exit(f"{n}: " + ("say where: which shot, who, what" if w == "use" else "say why THIS story does not need it, in a few words"))
        J[n] = {"do": w, "text": text, **({"sure": True} if sure else {}), **({"in": list(also)} if also else {})}
    save(k, j)
def report(ks):
    ks = [k for k in ks or videos() if kind(k) == "part"]; U = {k: used(k) for k in ks}; I = [i for i in C["items"] if i.get("of", "part") == "part" and i["do"] != "built-in" and set(i.get("proof", {})) & {"code", "call"}]; g = ""; print(f"{len(ks)} videos: {' '.join(ks)}")
    for i in I:
        if i["group"] != g: g = i["group"]; print(f"\n{g}")
        who = [k for k in ks if i["id"] in U[k]]; print(f"  {len(who):3d}  {i['id']:18s}{i['name'][:58]:60s}{'NEVER USED' if not who else 'all' if len(who) == len(ks) else ' '.join(who[-7:])}")
    print("\nOnly what can be read in the scenes is counted; checks, sound and texts leave files and are proven there.")
def page():
    n = {d: sum(i["do"] == d for i in C["items"]) for d in ("always", "when", "built-in")}
    print(f"# Every part of this skill, and when it is used\n\n<!-- written by `python plan/parts.py page` from plan/parts.json, do not edit -->\nBefore a video is built, the agent goes through this whole list (`python plan/parts.py review KEY`) and decides on every line; the tools refuse to build and to render until that is done and\nthe parts it chose are really found in the scenes. {n['always']} parts are compulsory for every video, {n['when']} as soon as the story has the thing they are for, {n['built-in']} work by themselves.")
    for g in C["groups"]:
        print(f"\n## {g['name']}\n| Part | Use it | How |\n|---|---|---|")
        for i in g["items"]: t = lambda s: s.replace("|", "\\|"); print(f"| **{t(i['name'])}** (`{i['id']}`) | {'**always**' if i['do'] == 'always' else 'built in' if i['do'] == 'built-in' else 'when ' + t(i['when'])} | {t(i.get('how', ''))}{' · [' + i['guide'] + '](' + i['guide'].split('#')[0] + ')' if i.get('guide') else ''} |")
def audit():
    """every file of the starter belongs to a part; every part names real things"""
    bad = []; cov = [x for i in C["items"] for x in i.get("covers", [])] + [x for v in C.get("workshop", {}).values() for x in v]; ids = [i["id"] for i in C["items"]]; bad += [f"twice on the list: {x}" for x in {x for x in ids if ids.count(x) > 1}]
    fs = [p.relative_to(ROOT).as_posix() for g in C["audit"] for p in ROOT.glob(g) if p.is_file() and "__pycache__" not in p.parts]; hit = lambda f, c: f == c or (c.endswith("/") and f.startswith(c)) or ("*" in c and Path(f).match(c))
    bad += [f"NOT ON THE LIST: {f} (give it to a part in plan/parts.json: covers)" for f in sorted(set(fs)) if not any(hit(f, c) for c in cov)]; bad += [f"the list names a file that is not there: {c}" for c in sorted(set(cov)) if not any(hit(f, c) for f in fs)]
    for i in C["items"]:
        for x in ("hint", "seen"):
            if i.get(x): re.compile(i[x])
        if i["do"] == "when" and not i.get("when"): bad.append(f"{i['id']}: when?")
        if i["do"] not in ("always", "when", "built-in"): bad.append(f"{i['id']}: do = {i['do']}")
        g = i.get("guide", "").split("#")[0]
        if g and (ROOT.parent / "references").is_dir() and not (ROOT.parent / "references" / g).is_file(): bad.append(f"{i['id']}: no guide references/{g}")
    p = ROOT.parent / "references/parts.md"
    if p.is_file():
        import contextlib, io
        b = io.StringIO()
        with contextlib.redirect_stdout(b): page()
        if b.getvalue().split() != read(p).split(): bad.append("references/parts.md is older than plan/parts.json: python plan/parts.py page > ../references/parts.md")
    print("\n".join(bad[:25] + ([f"... and {len(bad) - 25} more (in a project of your own that is normal: `audit` is meant for the starter)"] if len(bad) > 25 else [])) or f"ok: {len(ids)} parts, {len(set(fs))} files, each belongs to one"); return bool(bad)
def main(A):
    opt = lambda n, d=None: A[A.index(n) + 1] if n in A else d
    if len(A) < 1 or A[0] in ("-h", "--help"): return print(__doc__)
    if A[0] == "audit": sys.exit(audit())
    if A[0] == "page": return page()
    if A[0] == "report": return report(A[1:])
    if len(A) < 2: sys.exit(__doc__)
    k = A[1]
    if A[0] == "older":
        new = [x for x in A[1:] if not any(glob.glob(str(ROOT / fill(g, x))) for g in C["finished"]) or book(x).is_file()]
        if new: sys.exit(f"not finished yet, or already under review: {', '.join(new)}. A new video gets its review: python plan/parts.py review {new[0]}")
        (ROOT / "plan/parts_before.json").write_text(json.dumps(sorted(before() | set(A[1:]))), encoding="utf8"); return print("noted:", ", ".join(A[1:]))
    if A[0] == "review": return review(k)
    if A[0] == "check":
        s = opt("--by", "render"); bad = check(k, s); print("\n".join(bad) or f"{k}: ok, every part looked at" + ("" if s == "plan" else " and every chosen part found")); sys.exit(bool(bad))
    if A[0] == "set" and A[2:3] == ["-"]:
        n = 0
        for l in sys.stdin.read().splitlines():
            if not l.strip() or l.lstrip().startswith("#"): continue
            q = shlex.split(l); f = [x for x in q[3:] if x != "--sure"]
            if len(q) < 3 or q[0] not in ("use", "no"): sys.exit(f"not understood: {l}")
            put(k, q[0], q[1], q[2], "--sure" in q, [f[f.index("--in") + 1]] if "--in" in f else []); n += 1
        return print(f"{n} answers saved")
    if A[0] == "set" and len(A) > 4 and A[2] in ("use", "no"): put(k, A[2], A[3], A[4], "--sure" in A, [opt("--in")] if "--in" in A else []); return print("saved")
    if A[0] == "waive" and len(A) > 3:
        if A[2] not in {i["id"] for i in items(k)}: sys.exit(f"no part called '{A[2]}'")
        j = load(k); j.setdefault("parts", {})[A[2]] = {"do": "waived", "text": A[3]}; save(k, j); return print(f"{A[2]} left out on the user's word")
    sys.exit(__doc__)
if __name__ == "__main__": sys.stdout.reconfigure(encoding="utf8"); os.chdir(ROOT); main(sys.argv[1:])
