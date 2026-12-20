#!/usr/bin/env python3
"""One per-machine config file for the tool paths, so no script or doc needs a path edited by hand.

The file is `inkbeat.config.json` in the project root (scripts find it by walking up from the current folder):
    {
      "python": "<python.exe with numpy, PIL, faster_whisper, yt_dlp...>",
      "ffmpeg_dir": "<folder holding ffmpeg and ffprobe; empty = already on PATH>",
      "earshot_python": "<the Earshot venv's python.exe>",
      "refs_dir": "<folder OUTSIDE the project for private reference downloads>"
    }
`~` and %VARS% / $VARS are expanded. Keep it out of anything you share or publish: it holds this machine's paths.

    python scripts/inkcfg.py init [--force]   detect the tools on this machine and write the file in the current folder
    python scripts/inkcfg.py show             print the resolved values and whether each exists
    python scripts/inkcfg.py get <key>        print one resolved value (for shell scripts)
PowerShell: dot-source scripts/pipeline/inkcfg.ps1 to get $py, $earshotPy, $refsDir and ffmpeg on PATH.
Stdlib only.
"""
import json
import os
import shutil
import sys

NAME = "inkbeat.config.json"
WIN = os.name == "nt"
DEFAULTS = {
    "python": "",
    "ffmpeg_dir": "",
    "earshot_python": os.path.join("~", "tools", "earshot", "venv", "Scripts" if WIN else "bin", "python.exe" if WIN else "python"),
    "refs_dir": os.path.join("~", "refs"),
}


def find(start=None):
    d = os.path.abspath(start or os.getcwd())
    while True:
        p = os.path.join(d, NAME)
        if os.path.isfile(p):
            return p
        up = os.path.dirname(d)
        if up == d:
            return None
        d = up


def expand(v):
    return os.path.normpath(os.path.expandvars(os.path.expanduser(v))) if v else ""


def load(start=None):
    """Resolved config: file values over defaults, paths expanded. "python" falls back to this interpreter."""
    cfg = dict(DEFAULTS)
    p = find(start)
    if p:
        with open(p, encoding="utf-8-sig") as fh:
            cfg.update({k: v for k, v in json.load(fh).items() if isinstance(v, str)})
    out = {k: expand(v) for k, v in cfg.items()}
    out["python"] = out["python"] or sys.executable
    out["_file"] = p or ""
    return out


def ffmpeg(cfg=None, tool="ffmpeg"):
    """Full path of ffmpeg / ffprobe: from ffmpeg_dir when set, else whatever is on PATH."""
    cfg = cfg or load()
    if cfg.get("ffmpeg_dir"):
        exe = os.path.join(cfg["ffmpeg_dir"], tool + (".exe" if WIN else ""))
        if os.path.isfile(exe):
            return exe
    return shutil.which(tool) or tool


def detect():
    ff = shutil.which("ffmpeg")
    if not ff and WIN:  # a common per-user install location that is often not on PATH
        cand = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "ffmpeg", "bin", "ffmpeg.exe")
        ff = cand if os.path.isfile(cand) else None
    return {
        "python": sys.executable,
        "ffmpeg_dir": os.path.dirname(ff) if ff else "",  # recorded even when on PATH here: other shells may not have it
        "earshot_python": expand(DEFAULTS["earshot_python"]) if os.path.isfile(expand(DEFAULTS["earshot_python"])) else DEFAULTS["earshot_python"],
        "refs_dir": DEFAULTS["refs_dir"],
    }


def main():
    a = sys.argv[1:]
    if not a or a[0] not in ("init", "show", "get"):
        print(__doc__)
        sys.exit(2)
    if a[0] == "init":
        p = os.path.join(os.getcwd(), NAME)
        if os.path.exists(p) and "--force" not in a:
            sys.exit(f"[inkcfg] {NAME} already exists here; pass --force to rewrite it")
        with open(p, "w", encoding="utf-8") as fh:
            json.dump(detect(), fh, indent=2)
        print(f"[inkcfg] wrote {NAME}; check it with: python scripts/inkcfg.py show")
        a = ["show"]
    cfg = load()
    if a[0] == "get":
        if len(a) < 2 or a[1] not in DEFAULTS:
            sys.exit(f"[inkcfg] key must be one of: {', '.join(DEFAULTS)}")
        print(cfg[a[1]])
        return
    print(f"config file: {cfg['_file'] or '(none found: using defaults; run inkcfg.py init in the project root)'}")
    for k in DEFAULTS:
        v = cfg[k]
        ok = os.path.isdir(v) if k.endswith("_dir") else os.path.isfile(v)
        if k == "ffmpeg_dir" and not v:
            v, ok = "(on PATH) " + (shutil.which("ffmpeg") or "NOT FOUND"), bool(shutil.which("ffmpeg"))
        if k == "refs_dir" and not ok:
            print(f"  {k:15} {v}  (created on first download)")
            continue
        print(f"  {k:15} {v}  {'ok' if ok else 'MISSING'}")


if __name__ == "__main__":
    main()
