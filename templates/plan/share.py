"""The share moment of a Short (rules: plan/shorts/_SHARE.md) and what really was shared (plan/analytics/shares.json).
  python plan/share.py check <key>                                   facts only: who, message, where in the script; "NO" must be repaired
  python plan/share.py add <key> --shares 19 --views 32389 [--likes 421] [--date 2026-12-27]
  python plan/share.py guess <key> strong|middle|weak --to "..." --message "..." --kind you|fact|heart|us       before it goes public
  python plan/share.py list                                          by shares per 1,000 views; then: were the guesses right?"""
import datetime, json, re, sys
from pathlib import Path
sys.stdout.reconfigure(encoding="utf8"); LOG = Path("plan/analytics/shares.json"); A = sys.argv[1:]; KINDS = ("you", "fact", "heart", "us")
opt = lambda n, d=None: A[A.index("--" + n) + 1] if "--" + n in A else d
norm = lambda s: re.findall(r"[a-z0-9']+", s.lower().replace("’", "'"))
def load(): return json.loads(LOG.read_text(encoding="utf8")) if LOG.exists() else {}
def save(j): LOG.write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding="utf8")
def spoken(k):
    """[(word, start)] from the voice, or the script's words with their place 0..1 when there is no voice yet"""
    for p in (f"vo/{k}/{k}_vo_timings.json", f"vo/{k}/{k}_timings.json", f"vo/{k}_timings.json"):
        if Path(p).is_file():
            out = [(norm(w["w"]), w["t"], w["end"]) for t in json.loads(Path(p).read_text(encoding="utf8"))["turns"] for w in t["words"]]; return [(x, t) for ws, t, _ in out for x in ws], out[-1][2]
    p = Path(f"vo/{k}/script.txt"); w = norm(p.read_text(encoding="utf8")) if p.is_file() else []; return [(x, i) for i, x in enumerate(w)], len(w)
def moment(k, words):
    """where the words of the share moment start: (time or word number, 0..1 of the Short); the last place they are said"""
    S, end = spoken(k); f = norm(words); hit = [i for i in range(len(S) - len(f) + 1) if [x for x, _ in S[i:i + len(f)]] == f] if f else []; return (S[hit[-1]][1], S[hit[-1]][1] / max(end, 1e-6), len(S) - hit[-1] - len(f)) if hit else None
def note(k): p = Path(f"plan/shorts/{k}.json"); return (json.loads(p.read_text(encoding="utf8")) if p.is_file() else {}).get("share")
def check(k, s=None):
    s = s or note(k); bad, say = [], []
    if not s: return [f'no share moment yet. Read plan/shorts/_SHARE.md, then add to plan/shorts/{k}.json: "share": {{"to": "", "message": "", "kind": "{"|".join(KINDS)}", "words": ""}}'], []
    to, msg = norm(s.get("to", "")), norm(s.get("message", ""))
    if len([w for w in to if w not in "a an the your my friend friends everyone everybody anyone anybody someone somebody people person viewer viewers family who all".split()]) < 1: bad.append(f'to: "{s.get("to", "")}" is nobody. One person with a trait')
    if not msg: bad.append("message: empty")
    elif len(msg) > 10: bad.append(f"message: {len(msg)} words, nobody types more than 10")
    if msg and set(msg) <= set("this is so very cool funny good nice great video watch lol haha look at a the omg must see wow".split()): bad.append(f'message: "{s["message"]}" fits every video on earth')
    if s.get("kind") not in KINDS: bad.append("kind: one of " + ", ".join(KINDS))
    m = moment(k, s.get("words", ""))
    if not spoken(k)[0]: bad.append(f"no script yet (vo/{k}/script.txt)")
    elif not m: bad.append(f'words: "{s.get("words", "")}" are not said in the script')
    else:
        say.append(f"moment at {m[1]:.0%} of the Short, {m[2]} words after it")
        if m[1] < 0.65: bad.append(f"the moment comes at {m[1]:.0%}: it belongs in the last third")
        elif m[2] > 15: bad.append(f"{m[2]} words after the moment: the biggest thing comes last")
    ask = re.search(r"\b(share|tag|send) (this|it|a friend|your|someone)\b", " ".join(x for x, _ in spoken(k)[0]))
    if ask: bad.append(f'the voice asks for it ("{ask[0]}"): take it out')
    row = [(p.stat().st_mtime, (note(p.stem) or {}).get("kind")) for p in Path("plan/shorts").glob("*.json") if p.stem != k]; last = [x for _, x in sorted(row, key=lambda r: r[0]) if x][-2:]
    if len(last) == 2 and last[0] == last[1] == s.get("kind"): bad.append(f'"{s["kind"]}" would be the third in a row')
    return bad, say
if __name__ == "__main__":
    c, k = (A + ["", ""])[:2]; j = load()
    if c == "check":
        bad, say = check(k); s = note(k)
        if s: print(f'{k}: to {s.get("to")}: "{s.get("message")}" ({s.get("kind")})')
        [print("  " + x) for x in say]; [print("  NO: " + x) for x in bad]; print("  share moment: " + ("NOT READY" if bad else "ok")); sys.exit(1 if bad else 0)
    elif c == "add": j.setdefault(k, {}).update({"shares": int(opt("shares")), "views": int(opt("views")), "date": opt("date", str(datetime.date.today())), **({"likes": int(opt("likes"))} if opt("likes") else {})}); save(j); print("saved", k)
    elif c == "guess":
        if A[2] not in ("strong", "middle", "weak"): sys.exit("strong, middle or weak")
        if "shares" in j.get(k, {}): sys.exit(f"{k} has its numbers already: a guess now would be worth nothing")
        j.setdefault(k, {}).update({"guess": A[2], "guessed": str(datetime.date.today()), "to": opt("to"), "message": opt("message"), "kind": opt("kind")}); save(j); print("saved", k)
    elif c == "list":
        R = [(v["shares"] / v["views"] * 1000, n, v) for n, v in j.items() if v.get("views")]
        for r, n, v in sorted(R, key=lambda x: -x[0]): print(f'{r:6.2f} per 1,000 | {v["shares"]:3d} shares {v["views"]:7,d} views | {n:12s} | guess {v.get("guess", "-"):6s} | {v.get("message") or ""}')
        print("waiting for numbers:", ", ".join(f'{n} ({v["guess"]})' for n, v in j.items() if "views" not in v and "guess" in v) or "none")
        for g in ("strong", "middle", "weak"):
            G = [v for _, _, v in R if v.get("guess") == g and v["views"] >= 1000]
            if G: print(f'guessed {g}: {sum(v["shares"] for v in G) / sum(v["views"] for v in G) * 1000:.2f} per 1,000 over {len(G)} Shorts')
    else: sys.exit(__doc__)
