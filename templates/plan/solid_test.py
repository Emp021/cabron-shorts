"""Scores the solidity check on src/lab/SolidLab.tsx: every planted mistake found, every correct contact left alone.
   python plan/solid_test.py out/lab/solid/report.json"""
import json, re, sys
r = json.load(open(sys.argv[1], encoding="utf-8"))
cases = re.findall(r'\{ id: "([^"]+)", bad: (true|false)', open("src/lab/SolidLab.tsx", encoding="utf-8").read())
wrong = 0
for i, (name, bad) in enumerate(cases):
    hits = [h for f, hs in r["frames"].items() if int(f) // 12 == i for h in hs]
    good = bool(hits) == (bad == "true"); wrong += not good
    top = "; ".join(sorted({f'{h["who"]} {h["part"]} > {h["what"]} {h["cm"]:.0f} cm' for h in hits})[:4])
    print(f'{"ok   " if good else "WRONG"} {name:28s} {"must be found" if bad == "true" else "must be left alone":20s} {top}')
print(f"{len(cases) - wrong}/{len(cases)} right"); sys.exit(1 if wrong else 0)
