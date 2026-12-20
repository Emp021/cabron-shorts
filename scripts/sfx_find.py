"""Find the best sound for every SFX cue of a Short: real CC0 recordings from Openverse + Earshot renders, ranked by
Earshot's listening model (CLAP), one pick per cue with a trim. Run it with the Python of the Earshot venv
(it needs `earshot[listen]`; see audio-and-voice.md "SFX sourcing").

    <earshot venv>/python -I sfx_find.py cues.json vo/sfx_real

cues.json (one entry per distinct sound; a cue used 3 times is listed once):
    {"drip":     {"desc": "a single water drop",  "search": "water drip", "make": "a single water drip in a cave",
                  "kind": "event", "min": 0.3, "max": 0.6},
     "rain_bed": {"desc": "steady rain falling", "search": "light rain", "make": "light steady rain ambience",
                  "kind": "texture", "min": 6, "max": 8}}
  desc   = what CLAP scores against (plain, concrete: "a dog sniffing", not "cute sniff sfx")
  search = Openverse query (short, 1-3 words work best); make = Earshot request ("" to skip Earshot)
  kind   = event (one-shots) | texture (beds, ambiences); min/max = length of the trimmed sound in s

Writes <out>/<cue>/<n>.wav (Openverse, 48 kHz mono) and earshot_<n>.wav, <out>/manifest.json (credits),
<out>/scores.json (every score) and <out>/picks.json {cue: {file, start, dur, z, synth_z, source, title, ...}}.
If <out>/_synth/<cue>.wav exists (the old synthesized cue), it is scored too and kept as the pick when it wins.
Re-runs reuse downloads/renders; delete a cue's folder to fetch it again. Openverse anonymous limit ~20 req/min.
"""
import json
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import wave
from pathlib import Path

API = "https://api.openverse.org/v1/audio/"
UA = "inkbeat-sfx/1.0"
N_REAL, N_MAKE = 4, 2


def search(q):
    p = urllib.parse.urlencode({"q": q, "license": "cc0", "source": "freesound", "page_size": 20})
    req = urllib.request.Request(API + "?" + p, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode("utf8")).get("results", [])


def fetch(url, dst, secs):
    if urllib.parse.urlparse(url).scheme != "https":
        raise ValueError("non-https")
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read(30 * 1024 * 1024)
    raw = dst.with_suffix(".src")
    raw.write_bytes(data)
    try:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-t", str(secs), "-ac", "1", "-ar", "48000", str(dst)],
                       check=True)
    finally:
        raw.unlink(missing_ok=True)


def get_real(cue, c, d, man):
    if len(man.get(cue, [])) >= 2 and all((d.parent / m["file"]).exists() for m in man[cue]):
        return
    texture = c.get("kind") == "texture"
    maxd = 300 if texture else 10
    got = []
    for q in [c["search"], c["desc"]]:  # fall back to the description if the short query finds too little
        try:
            res = search(q)
        except Exception as e:  # noqa: BLE001
            print(f"  {cue}: search {q!r} failed: {e}")
            res = []
        time.sleep(3.2)
        for r in res:
            dur = (r.get("duration") or 0) / 1000
            if r.get("license") != "cc0" or not r.get("url") or not (0.2 < dur <= maxd):
                continue
            if any(g["landing"] == r.get("foreign_landing_url") for g in got):
                continue
            dst = d / f"{len(got) + 1}.wav"
            try:
                fetch(r["url"], dst, 40 if texture else 12)
            except Exception as e:  # noqa: BLE001
                print(f"  {cue}: skip {r.get('title')!r}: {e}")
                continue
            got.append({"file": f"{cue}/{dst.name}", "title": r.get("title"), "creator": r.get("creator"), "duration_s": dur,
                        "license": "cc0", "landing": r.get("foreign_landing_url")})
            if len(got) >= N_REAL:
                break
        if len(got) >= 2:
            break
    man[cue] = got


def make_takes(cue, c, d):
    if not c.get("make") or list(d.glob("earshot_*.wav")):
        return ""
    extra = ["--dur", str(c.get("max", 3)), "--no-loop"] if c.get("kind") == "texture" else []
    r = subprocess.run([sys.executable, "-m", "earshot", "make", c["make"], "-o", str(d / "earshot.wav"), "--n", str(N_MAKE),
                        "--mono", "--json", *extra], capture_output=True, text=True, encoding="utf8", errors="replace")
    try:
        js = json.loads(r.stdout)
    except ValueError:
        return f"earshot make failed: {(r.stdout + r.stderr)[-200:]}"
    (d / "earshot_make.json").write_text(json.dumps(js, indent=1), encoding="utf8")
    return f"earshot design: {js.get('design') or js.get('sound') or '?'}"


def dur_of(p):
    with wave.open(str(p)) as w:
        return w.getnframes() / w.getframerate()


if __name__ == "__main__":
    cues = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    man_p = out / "manifest.json"
    man = json.loads(man_p.read_text(encoding="utf8")) if man_p.exists() else {}
    notes = {}
    for cue, c in cues.items():
        d = out / cue
        d.mkdir(exist_ok=True)
        get_real(cue, c, d, man)
        man_p.write_text(json.dumps(man, indent=1, ensure_ascii=False), encoding="utf8")
        notes[cue] = make_takes(cue, c, d)
        print(f"{cue:12s} {len(man.get(cue, []))} recordings  {notes[cue]}", flush=True)

    from earshot import search as es  # loads CLAP once, after the downloads

    picks, scores = {}, {}
    for cue, c in cues.items():
        kind, dmin, dmax = c.get("kind", "event"), float(c.get("min", 0.3)), float(c.get("max", 1.5))
        cands = []
        if (out / "_synth" / f"{cue}.wav").exists():
            cands.append(out / "_synth" / f"{cue}.wav")
        cands += sorted((out / cue).glob("[0-9]*.wav")) + sorted((out / cue).glob("earshot_*.wav"))
        rows = []
        for p in cands:
            try:
                seg = es.find(str(p), c["desc"], top=1, kind=kind, win=dmax if kind == "texture" else None)["segments"]
            except Exception as e:  # noqa: BLE001
                print(f"  {cue}: {p.name} unreadable: {e}")
                continue
            if seg:
                rows.append({"file": str(p), "z": seg[0]["z"], "start": seg[0]["start"], "end": seg[0]["end"]})
        scores[cue] = {"desc": c["desc"], "rows": rows}
        (out / "scores.json").write_text(json.dumps(scores, indent=1), encoding="utf8")
        if not rows:
            print(f"{cue:12s} NO CANDIDATE: keep the synth cue or change the search words")
            continue
        best = max(rows, key=lambda r: r["z"])
        synth = next((r["z"] for r in rows if "_synth" in r["file"]), None)
        bp = Path(best["file"])
        dur = min(max(best["end"] - best["start"], dmin), dmax, dur_of(bp) - best["start"])
        meta = next((m for m in man.get(cue, []) if m["file"] == f"{cue}/{bp.name}"), {})
        src = "synth" if bp.parent.name == "_synth" else "earshot" if bp.name.startswith("earshot") else "openverse"
        picks[cue] = {"file": str(bp), "start": best["start"], "dur": round(dur, 3), "z": best["z"], "synth_z": synth,
                      "source": src, "title": meta.get("title", bp.name), "creator": meta.get("creator"),
                      "landing": meta.get("landing")}
        flag = "  WEAK: listen / try other search words" if best["z"] < 1.5 else ""
        print(f"{cue:12s} best z {best['z']:5.2f} ({src}: {picks[cue]['title'][:40]})  synth z {synth}{flag}", flush=True)
    (out / "picks.json").write_text(json.dumps(picks, indent=1, ensure_ascii=False), encoding="utf8")
    print("wrote", out / "picks.json")
