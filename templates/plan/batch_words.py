"""python plan/batch_words.py <key> ...   every word("x", n) and camera key of a batch Short against its plan, without a render"""
import json, re, sys
nm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())
for k in sys.argv[1:]:
    src = open(f"src/{k}/Short.tsx", encoding="utf8").read(); d = json.load(open(f"src/{k}/plan.gen.json", encoding="utf8"))
    ts = open(f"src/{k}/plan.gen.ts", encoding="utf8").read()
    W = [nm(w[0]) for w in json.loads(re.search(r"WORDS = (\[\[.*?\]\]) ", ts, re.S).group(1))]
    B = json.loads(re.search(r"BEATS = (\[.*?\]) as", ts, re.S).group(1)); S = json.loads(re.search(r"SHOTS = (\[.*?\]) as", ts, re.S).group(1))
    bad = [f'word("{w}",{n or 1}) has {W.count(w)}' for w, n in set(re.findall(r'word\("([^"]+)"(?:, (\d+))?\)', src)) if W.count(w) < int(n or 1)]
    ids = set(re.findall(r"^  (S\d\d): \{", src, re.M))
    for s in S:
        if s["id"] not in ids: bad.append(f"no setup {s['id']}")
    for b in B:
        s = next(x for x in S if x["id"] == b["shot"])
        if b["t"] > s["t"] + 1e-3:
            m = re.search(rf"^  {b['shot']}: \{{(.*?)^  \}},?$", src, re.M | re.S); key = nm(b["word"].split()[0])
            if not m or not re.search(rf'[\s{{,"]{re.escape(key)}"?: \{{ to', m.group(1)): bad.append(f"{b['shot']}: no camera key {key}")
    print(k, "OK" if not bad else bad)
