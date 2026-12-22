#!/usr/bin/env python3
"""Resumable progress for one Short: which runbook stages are done, which are stale, where to pick up.

Run it from the project root at the start of every session (and after any crash or lost context):
    python progress.py <short>                      status + "resume at"; writes plan/<short>_progress.json
    python progress.py <short> done <stage> [note]  mark a stage that has no file to detect (lookdev, qa, upload...)
    python progress.py <short> undo <stage>         remove a manual mark
    python progress.py <short> decide "<text>"      log a decision (kept across sessions, shown in the status)
    python progress.py <short> note "<text>"        log anything the next session must know (a caveat, a todo)

Most stages are detected from the files the runbook (references/autonomous-short.md) produces, so the status is true
even if nobody marked anything. A stage is STALE when a file it was built from is newer than its own output (new
timings after the plan was generated, a plan change after the render...): redo it and everything after it.
Stdlib only. The JSON holds only stage names, times, notes and decisions: no paths outside the project.
"""
import glob
import json
import os
import sys
import time

# key, title, runbook section, output globs ({s} = short), upstream stages, extra input globs, how it is completed
STAGES = [
    ("script", "Script written", "1", ["vo/{s}/script.txt", "vo/{s}/{s}_vo.txt", "vo/{s}_script.txt"], [], [], "auto"),
    ("vo", "Voice-over + word timings", "2", ["vo/{s}/{s}_timings.json", "vo/{s}_timings.json"], ["script"], [], "auto"),
    ("plan", "Plan generated", "3", ["src/{s}/plan.gen.json"], ["vo"], ["plan/{s}_plan_src.py"], "auto"),
    ("build", "Remotion build (Short.tsx + Root)", "4", ["src/{s}/Short.tsx"], [], [], "auto"),  # hand-written: a new plan does not make it stale
    ("lookdev", "Look-dev sheet approved", "4", [], ["build"], [], "manual"),
    ("solid", "Nothing passes through anything (solid_check.mjs)", "4", ["out/{s}_solid/ok.json"], ["build"], ["src/{s}/*.ts*"], "auto"),
    ("sfx", "SFX found and picked", "5", ["vo/sfx_{s}/credits.txt", "vo/sfx_{s}2/credits.txt"], ["vo"], ["vo/{s}_cues*.json"], "auto"),
    ("music", "Music bed", "5", ["vo/{s}/{s}_music.wav", "vo/{s}_music*.wav"], ["plan"], [], "optional"),
    ("mix", "Final mix (-14 LUFS)", "5", ["vo/{s}/{s}_mix_final.wav", "vo/{s}_mix_final.wav"], ["vo", "sfx", "music"], [], "auto"),
    ("render", "Motion-blur render", "6", ["out/{s}_sub.mp4"], ["plan", "build"], ["src/{s}/*.ts*"], "auto"),
    ("final", "Final video muxed", "6", ["out/{s}.mp4", "out/{s}_short.mp4"], ["render", "mix"], [], "auto"),
    ("qa", "QA passed (flicker, pacing, sheet, loudness)", "7", [], ["final"], [], "manual"),
    ("cover", "Cover image", "8", ["out/{s}_cover/{s}_cover.jpg"], ["final"], [], "auto"),
    ("seo", "Title / description / tags", "8", ["out/{s}_cover/seo.md", "out/{s}_upload.md"], [], [], "auto"),
    ("upload", "Published", "10", [], ["final", "cover", "seo"], [], "manual"),
]
KEYS = [k for k, *_ in STAGES]


def newest(patterns, s):
    best = None
    for p in patterns:
        for f in glob.glob(p.format(s=s)):
            if os.path.isfile(f):
                t = os.path.getmtime(f)
                if best is None or t > best[0]:
                    best = (t, f.replace("\\", "/"))
    return best


def published(s):
    """The analytics loop's shorts.json marks a Short as published once it has a video id."""
    try:
        with open("plan/analytics/shorts.json", encoding="utf-8") as fh:
            return bool(json.load(fh).get(s, {}).get("video"))
    except (OSError, ValueError):
        return False


def chunks(s):
    files = glob.glob(f"out/{s}_chunks/c*.mp4")
    return len([f for f in files if not f.endswith(".part.mp4")])


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith("-"):
        print(__doc__)
        sys.exit(2)
    s, args = sys.argv[1], sys.argv[2:]
    if not os.path.isdir("src") or not os.path.isdir("plan"):
        sys.exit("[progress] run this from the project root (the folder with src/ and plan/)")
    path = f"plan/{s}_progress.json"
    try:
        with open(path, encoding="utf-8") as fh:
            st = json.load(fh)
    except (OSError, ValueError):
        st = {}
    st.setdefault("short", s)
    st.setdefault("marks", {})
    st.setdefault("decisions", [])
    st.setdefault("notes", [])
    now = time.strftime("%Y-%m-%d %H:%M")

    if args:
        cmd = args[0]
        if cmd in ("done", "undo"):
            if len(args) < 2 or args[1] not in KEYS:
                sys.exit(f"[progress] stage must be one of: {', '.join(KEYS)}")
            if cmd == "done":
                st["marks"][args[1]] = {"at": now, "note": " ".join(args[2:])}
            else:
                st["marks"].pop(args[1], None)
        elif cmd in ("decide", "note") and len(args) > 1:
            st["decisions" if cmd == "decide" else "notes"].append({"at": now, "text": " ".join(args[1:])})
        else:
            sys.exit(__doc__)

    # evaluate every stage
    res, out_time = {}, {}
    for key, title, sec, outs, ups, extra, how in STAGES:
        hit = newest(outs, s) if outs else None
        mark = st["marks"].get(key)
        if key == "upload" and not mark and published(s):
            mark = {"at": "", "note": "video id in plan/analytics/shorts.json"}
        if hit:
            state, t = "done", hit[0]
        elif mark:
            state, t = "done", time.mktime(time.strptime(mark["at"], "%Y-%m-%d %H:%M")) if mark["at"] else 0
        elif how == "optional":
            state, t = "skip", None
        else:
            state, t = "todo", None
        why = ""
        if state == "done" and hit:
            ins = [(out_time[u], u) for u in ups if out_time.get(u)]
            ex = newest(extra, s) if extra else None
            if ex:
                ins.append((ex[0], os.path.basename(ex[1])))
            newer = [name for tt, name in ins if tt > t + 1]
            if newer:
                state, why = "stale", "older than " + ", ".join(newer)
        if state == "done" and not hit and mark:
            why = " ".join(x for x in ("marked", mark["at"], mark.get("note") and "(" + mark["note"] + ")") if x)
        if key == "render" and state == "todo" and chunks(s):
            state, why = "partial", f"{chunks(s)} chunks in out/{s}_chunks (re-run render_chunks.ps1: it skips them)"
        res[key] = (state, why, hit[1] if hit else "", title, sec)
        if state in ("done", "stale") and t:
            out_time[key] = t

    # a stage with no output of its own (or an intermediate file since cleaned up) is implied done when a later
    # stage has a real output: a muxed final means the render happened, a cover means QA was passed
    last = max((i for i, k in enumerate(KEYS) if res[k][2]), default=-1)
    for k in KEYS[:max(last, 0)]:  # last = -1 (nothing made yet) must not mean "all but the last"
        if res[k][0] == "todo":
            res[k] = ("implied", "a later stage is done", "") + res[k][3:]
    # anything after a stale stage is suspect too: resume at the first stage that is not cleanly done
    resume = next((k for k in KEYS if res[k][0] not in ("done", "skip", "implied")), None)
    sym = {"done": "[x]", "implied": "[=]", "todo": "[ ]", "stale": "[!]", "partial": "[~]", "skip": "[-]"}
    print(f"Progress for '{s}'  ({now})")
    for k in KEYS:
        state, why, f, title, sec = res[k]
        print(f"  {sym[state]} {k:8} {title:44} sec {sec:3} {why or f}")
    for label, items in (("Decisions", st["decisions"]), ("Notes", st["notes"])):
        if items:
            print(f"{label}:")
            for d in items[-8:]:
                print(f"  - {d['at']}  {d['text']}")
    if resume:
        state, why, f, title, sec = res[resume]
        print(f"RESUME AT: {resume} ({title}), runbook section {sec}" + (f" [{state}: {why}]" if why else ""))
    else:
        print("ALL STAGES DONE")

    st["status"] = {k: res[k][0] for k in KEYS}
    st["resume_at"] = resume
    st["checked"] = now
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(st, fh, indent=1)


if __name__ == "__main__":
    main()
