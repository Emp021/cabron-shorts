"""One Short, one file: plan/shorts/<key>.md holds everything a fresh chat needs, and its log.
  python plan/short.py new <key> --idea "..." [--slot 2027-01-09] [--like first] [--title "..."] [--note "..."] [--upload]
  python plan/short.py log <key> "<decision or state>"
  python plan/short.py status [<key>]        what is done, read from the files themselves
  python plan/short.py review <key>             EVERY part the skill has, one line each: decide on each before anything is built (plan/parts.py). `plan` and `render` refuse without it
The work, step by step (long output goes to out/<key>_<step>.log, only what matters is printed):
  openings <key>             three openings as clips side by side, with the facts; then:  pick <key> B "why" [--user]
  plan <key>                 timings + plan/<key>_plan_src.py -> plan.gen.ts, then every word and camera key checked
  look <key> S05@0.3 S07@t7.6   a quick look at a few moments while you build (about 10 s; --scale 0.5)
  stills <key> [S01+S02]     full-size stills (0.25 and 0.85 of every shot) + closeups of all heads, hands and feet + one page per shot to LOOK at,
                             with a view from the side of everybody who sits or lies. Open every page, answer it (plan/eyes.py), only then show the user anything
  solid <key> [--quick]      what goes through what, what flickers, what touches nothing, which sign cannot be read; all must end at 0. --quick while scenes still
                             change (1-3 min); the full run once, at the end
  preview <key>              the whole Short, sharp, half rate, + 5 picked sheets, + its real pace: look at them ONCE, here
  sound <key>                effects, music, mix, and the check whether every sound is there and heard (plan/sound_check.py)
  render <key> [<key> ...]   the finished film: measured blur, fast render, sound, compared with the preview, numbers. Refuses when a check is missing
                             or older than the scenes (--force). Several keys run one after another; out/night.stop stops after the one in hand
  cover <key>                the cover from plan/shorts/<key>.json
--as <name> writes to out/<name>... instead (tests)."""
import datetime, json, os, re, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); import eyes, parts, share, sound_check
from project import cfg, scripts, tools
sys.stdout.reconfigure(encoding="utf8"); D = Path("plan/shorts"); A = sys.argv[1:]; Path("out").mkdir(exist_ok=True)
opt = lambda n, d="": A[A.index("--" + n) + 1] if "--" + n in A else d
now = lambda: datetime.datetime.now().strftime("%d %b %H:%M")
def size(p): p = Path(p); return p.stat().st_size if p.is_file() else 0
def newer(a, b): return size(a) and size(b) and Path(a).stat().st_mtime >= Path(b).stat().st_mtime
def stages(k):
    N = k.capitalize(); src = max((p.stat().st_mtime for p in Path(f"src/{k}").glob("*.ts*")), default=0); sol = Path(f"out/{k}_solid.log"); sl = sol.read_text(errors="ignore") if sol.exists() else ""; hits = re.findall(r"(\d+) visible", sl, re.I); lost = (re.findall(r"(\d+) left out", sl) or ["0"])[-1]
    sb = sound_check.bad(k); sc = [] if sb is None and size(f"out/{k}.mp4") else [("sound check", sb == [], "run `sound` again" if sb is None else "; ".join(sb))]   # films finished before the check existed are left alone
    old = lambda p: size(p) and Path(p).stat().st_mtime < src; mix, fin = f"vo/{k}/{k}_mix_final.wav", f"out/{k}.mp4"
    try: vid = json.load(open("plan/analytics/shorts.json", encoding="utf8")).get(k, {}).get("video", "")
    except OSError: vid = ""
    fl = Path(f"out/{k}_touch.log"); flat = [str(int(a) + int(b) + int(c or 0)) for a, b, c in re.findall(r"(\d+) SAME PLACE, (\d+) NOT TOUCHING(?:, \d+ meant, (\d+) UNREADABLE)?", fl.read_text(errors="ignore"))] if fl.exists() else []
    el = eyes.left(eyes.load(k)) if eyes.book(k).is_file() else None; ey = [("own look", el == [], "no stills looked at yet" if el is None else f"{len(el)} pages open")] if parts.need(k) else []
    sm = [("share moment", not share.check(k)[0], ""), ("opening chosen", bool(own(k).get("opening")), "")] if (D / f"{k}.md").exists() else []
    pr = parts.check(k, "render" if size(f"src/{k}/Short.tsx") else "plan") if parts.need(k) else []; rv = [("parts review", not pr, f"{len(pr)} open (parts.py check {k})" if pr else "")] if parts.need(k) else []
    return [("script", size(f"vo/{k}/script.txt"), ""), *sm, ("voice", size(f"vo/{k}/{k}_vo_timings.json") or size(f"vo/{k}/{k}_timings.json"), ""), *rv, ("plan", size(f"src/{k}/plan.gen.ts"), ""), ("scenes", size(f"src/{k}/Short.tsx"), ""),
            *ey, ("solid check", bool(hits) and hits[-1] == "0" and lost == "0", (f"{hits[-1]} visible collisions" if hits else "") + (f", {lost} big things left out of the check" if lost != "0" else "") + (", scenes changed since" if sol.exists() and sol.stat().st_mtime < src else "")),
            ("touch check", bool(flat) and flat[-1] == "0", (f"{flat[-1]} things that flicker, touch nothing or cannot be read" if flat and flat[-1] != "0" else "") + (", scenes changed since" if fl.exists() and fl.stat().st_mtime < src else "")), ("preview", size(f"out/{k}_preview.mp4") or size(fin), "scenes changed since" if old(f"out/{k}_preview.mp4") else ""), ("sound", size(mix), ""), *sc,
            ("film", size(fin), "OLDER THAN THE SCENES" if old(fin) else "sound is newer" if size(fin) and size(mix) and not newer(fin, mix) else ""), ("cover", size(f"out/{k}_cover/{k}_cover.jpg"), ""), ("texts", size(f"out/{k}_cover/seo.md"), ""), ("uploaded", vid, vid)]
def python():
    """a Python that has numpy and Pillow: this one, else one of the others installed (the default `python` here has none)"""
    import importlib.util as u
    if u.find_spec("numpy") and u.find_spec("PIL"): return sys.executable
    for p in [os.environ.get("INK_PYTHON", ""), cfg().get("python", ""), *sorted(map(str, Path(os.path.expandvars(r"%LOCALAPPDATA%\Programs\Python")).glob("Python3*/python.exe")), reverse=True), "python3"]:
        try:
            if p and subprocess.run([p, "-c", "import numpy, PIL"], capture_output=True).returncode == 0: return p
        except OSError: pass
    sys.exit("no Python with numpy and Pillow found: pip install numpy pillow")
PYX, LOCK = python(), str(scripts() / "gpu_lock.py"); os.environ["PYTHONIOENCODING"] = "utf8"
tools()
NPX = "npx.cmd" if sys.platform == "win32" else "npx"
def run(k, step, cmd, keep=r"rror|FAIL|bad|WARN", tail=0, gpu=None, ok=(0,), live=None):
    """one step: everything into out/<key>_<step>.log, on the screen only the lines that match `keep` and the last `tail` ones"""
    c = [str(x) for x in cmd]; c = [PYX, LOCK, "--poll", "0.3", "--", *c] if gpu == "final" else [PYX, "plan/low_lock.py", "--", *c] if gpu else c; t0 = time.time()
    if live:   # a long one: what it says goes to a file at once, so that anybody can see how far it is
        with open(live, "w", encoding="utf8") as f: p = subprocess.run(c, stdout=f, stderr=subprocess.STDOUT, env={**os.environ, "PYTHONUNBUFFERED": "1"})
        r = subprocess.CompletedProcess(c, p.returncode, Path(live).read_text(encoding="utf8", errors="replace"), "")
    else: r = subprocess.run(c, capture_output=True, text=True, encoding="utf8", errors="replace")
    L = [x for x in (r.stdout + "\n" + r.stderr).splitlines() if x.strip() and not re.search(r"THREE\.|gpu_lock\]|^\s*at ", x)]
    log = Path(f"out/{k}_{step}.log"); log.write_text("\n".join(L), encoding="utf8"); show = [x for x in L[:len(L) - tail] if keep and re.search(keep, x)][:14] + (L[-tail:] if tail else [])
    print(f"[{step}] {time.time() - t0:.0f} s" + ("" if r.returncode in ok else f"  FAILED (code {r.returncode}), all of it in {log}")); [print("  " + x[:330]) for x in show]
    if r.returncode not in ok: sys.exit(1)
    return L
def src_time(k): return max((p.stat().st_mtime for d in (f"src/{k}", "src/batch", "src/inkbeat") for p in Path(d).rglob("*.ts*")), default=0)
def bundle(k):
    b = Path(f"out/bundle_{k}/index.html")
    if not b.exists() or b.stat().st_mtime < src_time(k): run(k, "bundle", [NPX, "remotion", "bundle", f"src/{k}/index.ts", "--out-dir", f"out/bundle_{k}"])
    return f"out/bundle_{k}"
def src_scene(k): return max((p.stat().st_mtime for p in Path(f"src/{k}").glob("*.ts*")), default=0)
def shots(k): return list(dict.fromkeys(re.findall(r'"id": "(S\d+)", "t"', Path(f"src/{k}/plan.gen.ts").read_text(encoding="utf8"))))
def length(k): return int(re.search(r"DURATION = (\d+)", Path(f"src/{k}/plan.gen.ts").read_text(encoding="utf8"))[1])
def own(k): p = D / f"{k}.json"; return json.loads(p.read_text(encoding="utf8")) if p.is_file() else {}
def gpu_ok():
    """asked once a day: without a graphics card nothing is drawn here"""
    p = Path("out/gpu.json")
    if p.is_file() and time.time() - p.stat().st_mtime < 86400 and json.loads(p.read_text(encoding="utf8"))["ok"]: return
    r = subprocess.run(["node", "plan/gpu_test.mjs"], capture_output=True, text=True, encoding="utf8", errors="replace", timeout=240); L = r.stdout.strip().splitlines()
    if L and L[0].startswith("{"): p.write_text(L[0], encoding="utf8")
    if r.returncode: sys.exit("\n".join(L[1:]) or "the graphics test failed: " + r.stderr[-400:])
def small_public(k):
    """fonts, and only the animals and models this Short names: a bundle in 6-9 s instead of 39"""
    import shutil
    T = "\n".join(p.read_text(encoding="utf8", errors="ignore") for p in Path(f"src/{k}").glob("*.ts*")) + "\n".join(p.read_text(encoding="utf8", errors="ignore") for p in Path("src").glob("*/*.ts*") if re.search(rf"from \"\.\./{p.parent.name}/", "\n".join(q.read_text(encoding="utf8", errors="ignore") for q in Path(f"src/{k}").glob("*.ts*")))); O = Path(f"out/public_{k}")
    for p in Path("public").rglob("*"):
        if not p.is_file() or p.suffix in (".wav", ".mp3", ".mp4"): continue
        r = p.relative_to("public"); q = O / r
        if (r.parts[0] == "fonts" or r.name in T or r.stem in T or (len(r.parts) > 1 and r.parts[0] != "animals" and r.parts[0] in T)) and (not q.exists() or q.stat().st_mtime < p.stat().st_mtime): q.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, q)
    return O
def do_look(k):
    gpu_ok(); ids = [a for a in A[2:] if "@" in a] or sys.exit("which moments? S05@0.3 (part of the shot) or S05@t7.6 (second of the film)"); N = k.capitalize(); O = Path(f"out/{k}_quicklook"); O.mkdir(exist_ok=True); [p.unlink() for p in O.glob("*.png")]; B = f"out/bundle_{k}_look"
    if not Path(B, "index.html").exists() or Path(B, "index.html").stat().st_mtime < src_time(k): run(k, "lookbundle", [NPX, "remotion", "bundle", f"src/{k}/index.ts", "--public-dir", small_public(k), "--out-dir", B])
    J = [{"id": a.replace("@", "_"), "comp": f"{N}Check", "props": {"id": a.split("@")[0], "u": 0, "at": float(a.split("@")[1][1:])} if a.split("@")[1][0] == "t" else {"id": a.split("@")[0], "u": float(a.split("@")[1])}} for a in ids]; (O / "jobs.json").write_text(json.dumps(J))
    run(k, "look", ["node", "plan/stills.mjs", "--entry", f"src/{k}/index.ts", "--jobs", O / "jobs.json", "--out", O, "--scale", opt("scale", "0.5"), "--bundle", B, "--no-bundle"], keep=r"FAILED|\[page\]|rror", tail=1, gpu="low"); print("open each one:", " ".join(p.as_posix() for p in sorted(O.glob("*.png"))))
def do_openings(k):
    gpu_ok()
    b = Path(f"out/bundle_{k}_open")
    if not (b / "index.html").exists() or (b / "index.html").stat().st_mtime < src_time(k): run(k, "openbundle", [NPX, "remotion", "bundle", f"src/{k}/open.ts", "--out-dir", b])
    run(k, "openings", [PYX, "plan/openings.py", k], keep=".", gpu="low", ok=(0, 1))
def do_pick(k):
    j = own(k); o = j.get("openings", {}); c = A[2] if len(A) > 2 else ""
    if c not in o or len(A) < 4: sys.exit(f'python plan/short.py pick {k} <{"|".join(o) or "A|B|C"}> "why"')
    j["opening"] = {"id": c, "why": A[3], "by": "user" if "--user" in A else "me", "when": now()}; (D / f"{k}.json").write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding="utf8"); print(f"{k}: opening {c} ({j['opening']['by']}): {A[3]}")
def do_plan(k):
    if (D / f"{k}.md").exists() and "--force" not in A:   # Shorts made with `new`: the share moment is settled before anything is built
        bad = share.check(k)[0] + ([] if own(k).get("opening") else ["no opening chosen out of three yet (plan/shorts/_OPENINGS.md)"])
        if bad: sys.exit(f"{k}: NOT planned:\n  " + "\n  ".join(bad))
    parts.gate(k, "plan")   # no --force: only the user can leave a compulsory part out (parts.py waive)
    run(k, "plan", [PYX, f"plan/{k}_plan_src.py", next(p for p in (f"vo/{k}/{k}_vo_timings.json", f"vo/{k}/{k}_timings.json") if size(p)), f"src/{k}/plan.gen.ts"], keep=r"beats|fast|WARN|warn|longest|rror", tail=2)
    wav = f"vo/{k}/{k}_vo.wav"
    if size(wav): run(k, "mouth", [PYX, "plan/mouth.py", wav, next(p for p in (f"vo/{k}/{k}_vo_timings.json", f"vo/{k}/{k}_timings.json") if size(p)), f"src/{k}/mouth.gen.ts"], tail=1)
    if size(f"src/{k}/Short.tsx"): run(k, "words", [PYX, "plan/batch_words.py", k], tail=6)
def do_stills(k):
    gpu_ok()
    b, O = bundle(k), Path(f"out/{NAME or k}_stills"); O.mkdir(exist_ok=True); [p.unlink() for p in O.glob("*.png")]; ids = A[2].split("+") if len(A) > 2 and A[2][0] == "S" else shots(k); N = k.capitalize()
    (O / "jobs.json").write_text(json.dumps([{"id": f"{i}_{u}", "comp": f"{N}Check", "props": {"id": i, "u": u}} for i in ids for u in (0.25, 0.85)]))
    run(k, "stills", ["node", "plan/stills.mjs", "--entry", f"src/{k}/index.ts", "--jobs", O / "jobs.json", "--out", O, "--scale", "1", "--bundle", b, "--no-bundle"], keep=r"FAILED|\[page\]|rror", tail=1, gpu="low")
    if not any("close-ups in" in l for l in run(k, "closeups", [PYX, "plan/closeups.py", O], keep=".", ok=(0, 1))): sys.exit(f"the close-ups were NOT made: out/{k}_closeups.log")
    run(k, "eyes", [PYX, "plan/eyes.py", "make", k, "--stills", O, "--bundle", b, "--entry", f"src/{k}/index.ts", "--lock", f"{PYX}|plan/low_lock.py|--"], keep="."); print("close-ups:", " ".join(str(p).replace("\\", "/") for p in sorted(O.glob("closeups_*.jpg"))), f"and the stills themselves in {O.as_posix()}/")
def do_solid(k):
    gpu_ok(); touch = Path(f"plan/{k}_touch.json"); run(k, "quicksolid" if "--quick" in A else "solid", ["node", "plan/solid_check.mjs", "--entry", f"src/{k}/index.ts", "--comp", f"{k.capitalize()}Short", "--out", f"out/{k}_solid", *(["--allow", touch] if touch.exists() else []), "--tabs", "2", *(["--every", "9"] if "--quick" in A else [])], keep=r"^(?!.*(Tab |measured|checking)).*( m |deep|dives|gap of|through|VISIBLE|LEFT OUT|rror)", tail=1, gpu="low", ok=(0, 1)); do_flat(k)
def do_flat(k):
    q = "--quick" in A; print("[touch] a look at every 15th picture ..." if q else "[touch] on an old computer this takes 6 to 20 minutes with grass, trees or crowds; out/" + k + "_touch_live.log says how far it is", flush=True)
    run(k, "quicktouch" if q else "touch", ["node", "plan/touch_check.mjs", "--serve", bundle(k), "--comp", f"{k.capitalize()}Short", "--allow", f"plan/{k}_touch.json", "--json", f"out/{k}_touch.json", *(["--every", "15"] if q else [])], keep=r"^(?!  look )", gpu="low", ok=(0, 1), live=f"out/{k}_touch_live.log"); (json.load(open(f"out/{k}_touch.json"))["bad"] and run(k, "touchlook", [PYX, "plan/touch_look.py", k, f"out/{k}_touch.json", bundle(k), f"out/{k}_touch.jpg", "--max", "18"], tail=1))
def do_preview(k):
    gpu_ok()
    if parts.need(k): eyes.gate(k, 0, "make the preview")
    o = NAME or k; b = bundle(k); n = (length(k) + 1) // 2; pl = Path(f"out/{o}_prevplan.json"); pl.write_text(json.dumps({"plan": [1] * n}))
    run(k, "preview", ["node", "plan/fast_render.mjs", "--serve", b, "--comp", f"{k.capitalize()}Prev", "--plan", pl, "--out", f"out/{o}_preview.mp4", "--work", f"out/{o}_prev", "--fps", "15", "--piece", "400", "--crf", "20"], keep="rror", tail=1, gpu="low")
    run(k, "pace", [PYX, "plan/pace.py", k, f"out/{o}_preview.mp4"], keep=".")
    run(k, "sheets", [PYX, "plan/sheet.py", "pick", f"out/{o}_preview.mp4", f"out/{o}_pv"], tail=1)
    s = share.note(k); m = share.moment(k, s["words"]) if s else None
    if m: subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{min(m[0] + 0.7, length(k) / 30 - 0.2):.2f}", "-i", f"out/{o}_preview.mp4", "-frames:v", "1", f"out/{o}_share.jpg"]); print(f'share moment: out/{o}_share.jpg. Without sound, does it say "{s["message"]}"?')
def do_sound(k): run(k, "sound", [PYX, "plan/batch_sound.py", k], keep=r"LUFS|speech|missing|MISSING|weak|rror|sound check|takes turns", tail=2)
def do_render(k):
    o = NAME or k; st = {n: (ok, w) for n, ok, w in stages(k)}; no = [f"{n}: {st[n][1] or 'missing'}" for n in ("solid check", "touch check", "sound", "sound check") if n in st and (not st[n][0] or "since" in st[n][1])]; pv = Path(f"out/{o}_preview.mp4")
    if not pv.exists() or pv.stat().st_mtime < max((p.stat().st_mtime for p in Path(f"src/{k}").glob("*.ts*")), default=0): no.append("preview: missing or older than the scenes")
    if no and "--force" not in A: sys.exit(f"{k}: NOT rendered. First: " + "; ".join(no))
    if not NAME: parts.gate(k, "render")
    if parts.need(k) and "--force" not in A: eyes.gate(k, src_scene(k), "render")
    ok_ = ["--props", json.dumps({"checked": not no})]   # --force over a missing check: the film keeps its DRAFT mark
    t0 = time.time(); b = bundle(k); N = k.capitalize(); pl = f"out/{o}_blur.json"
    run(k, "blur", ["node", "plan/blur_auto.mjs", "--serve", b, "--comp", f"{N}ShortSub", "--out", pl], keep="exposures|rror", gpu="final"); tot = length(k)
    for a in range(0, tot, 240): run(k, f"render{a:04d}", ["node", "plan/fast_render.mjs", "--serve", b, "--comp", f"{N}ShortSub", "--plan", pl, "--own-plan", "--out", f"out/{o}_silent.mp4", "--work", f"out/{o}_fast", "--from", a, "--to", min(tot, a + 240), *ok_], keep="rror|piece", gpu="final")
    run(k, "join", ["node", "plan/fast_render.mjs", "--serve", b, "--comp", f"{N}ShortSub", "--plan", pl, "--own-plan", "--out", f"out/{o}_silent.mp4", "--work", f"out/{o}_fast", *ok_], keep="rror", tail=1)
    run(k, "mux", ["ffmpeg", "-v", "error", "-y", "-i", f"out/{o}_silent.mp4", "-i", f"vo/{k}/{k}_mix_final.wav", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", f"out/{o}.mp4"])
    if pv.exists(): run(k, "same", [PYX, "plan/sheet.py", "same", f"out/{o}.mp4", pv, f"out/{o}_same.jpg"], keep=".", ok=(0, 1))
    run(k, "qa", [PYX, "plan/short_qa.py", f"out/{o}.mp4"], keep=".", ok=(0, 1)); print(f"{k}: out/{o}.mp4 finished in {(time.time() - t0) / 60:.0f} min")
def do_cover(k): bundle(k); run(k, "cover", [PYX, "plan/batch_cover.py", k], tail=1)
NAME = opt("as"); STEPS = {"look": do_look, "openings": do_openings, "pick": do_pick, "plan": do_plan, "stills": do_stills, "solid": do_solid, "preview": do_preview, "sound": do_sound, "render": do_render, "cover": do_cover}
if A[:1] == ["review"] and len(A) > 1: parts.review(A[1])
elif A[:1] and A[0] in STEPS:
    ks = [x for x in A[1:] if Path(f"src/{x}").is_dir()] if A[0] == "render" else A[1:2]
    if not ks: sys.exit("which Short?")
    for k in ks:
        if len(ks) > 1 and Path("out/night.stop").exists(): sys.exit("stopped by out/night.stop")
        STEPS[A[0]](k)
elif A[:1] == ["new"]:
    k = A[1]; p = D / f"{k}.md"
    if not re.fullmatch(r"[a-z][a-z0-9]{1,11}", k): sys.exit("key: 2-12 small letters or digits")
    if p.exists() or Path(f"src/{k}").exists(): sys.exit(f"{k} exists already")
    D.mkdir(exist_ok=True); subprocess.run(["node", "plan/engine_guide.mjs"], shell=False)
    p.write_text(f"""# {opt('title') or k}  (key `{k}`)
Read `plan/shorts/_HOW.md` first.
- **Idea:** {opt('idea')}
- **Goes public:** {opt('slot') or 'not decided'}{', ' + cfg()['publish_time'] if cfg().get('publish_time') else ''}{', channel ' + cfg()['channel_name'] + ' only' if cfg().get('channel_name') else ''}. Upload ordered by the user: {'YES' if '--upload' in A else 'NO, stop at the finished files'}
- **Copy the layout of:** src/{opt('like', cfg().get('copy_from', 'first'))}/ and plan/{opt('like', cfg().get('copy_from', 'first'))}_plan_src.py (same engine)
- **Share moment** (plan/shorts/_SHARE.md, before the voice): to WHOM, with what message, at which words -> "share" in plan/shorts/{k}.json
- **Opening** (plan/shorts/_OPENINGS.md, before the voice): three as clips, one chosen
- **Parts review** (compulsory, once the script is written): `python plan/short.py review {k}`: every part of the skill, used or not, and why. Nothing is planned or rendered without it
- **Say to the main chat / user:** {opt('note') or 'nothing special'}

## Log (newest last)
- {now()} created
""", encoding="utf8"); print("written", p)
elif A[:1] == ["log"]:
    with open(D / f"{A[1]}.md", "a", encoding="utf8") as f: f.write(f"- {now()} {A[2]}\n")
    print("logged")
elif A[:1] == ["status"]:
    ks = A[1:2] or sorted(p.stem for p in D.glob("[a-z]*.md"))
    for k in ks:
        s = stages(k); nxt = next((n for n, ok, _ in s if not ok), None); print(f"{k}: done {', '.join(n for n, ok, _ in s if ok) or 'nothing'} | NEXT: {nxt or 'nothing, finished'}" + "".join(f" | {n}: {w}" for n, ok, w in s if w and n != "uploaded"))
        p = D / f"{k}.md"
        if A[1:2] and p.exists(): print("\n".join(p.read_text(encoding="utf8").strip().splitlines()[-4:]))
else: sys.exit(__doc__)
