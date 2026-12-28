"""The numbers of a finished film, nothing to look at:  python plan/short_qa.py out/x.mp4      exit 1 = something must be looked at"""
import json, re, subprocess, sys
import numpy as np
V = sys.argv[1]; K = ".claude/skills/inkbeat-shorts/scripts"; bad = []
run = lambda c: subprocess.run(c, capture_output=True, text=True, encoding="utf8", errors="replace")
s = json.loads(run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,duration,nb_frames,color_space", "-of", "json", V]).stdout)["streams"]
v = next(x for x in s if x["codec_type"] == "video"); a = next((x for x in s if x["codec_type"] == "audio"), None); dv = float(v["duration"])
print(f"{v['width']}x{v['height']} {v['nb_frames']} frames {dv:.2f} s, sound {float(a['duration']):.2f} s" if a else "NO SOUND"); 
if not a or abs(float(a["duration"]) - dv) > 0.25: bad.append("sound length")
if (v["width"], v["height"]) not in ((1080, 1920), (1920, 1080)) or v.get("color_space") != "bt709": bad.append("size or colour tag")
try:   # the first second: a voice at once, a whole thought within two seconds (ten narrated Shorts that kept 74-86 % all had it; measured by the POV skill)
    from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent)); import share
    W, _ = share.spoken(Path(V).stem); W = [t for _, t in W if isinstance(t, float)]
    if W: n = sum(t < 2 for t in W); print(f"opening: first word at {W[0]:.2f} s, {n} words in 2 s"); bad += ["the voice starts late"] * (W[0] > 0.25) + ["fewer than 5 words in the first 2 s"] * (n < 5)
except Exception as x: print("opening not checked:", x)
e = run(["ffmpeg", "-v", "error", "-i", V, "-f", "null", "-"]).stderr.strip()
if e: bad.append("decode errors: " + e[:120])
if a:
    r = run(["ffmpeg", "-hide_banner", "-i", V, "-vn", "-af", "loudnorm=print_format=json", "-f", "null", "-"]).stderr; j = json.loads(r[r.rindex("{"):r.rindex("}") + 1]); I, T = float(j["input_i"]), float(j["input_tp"]); print(f"loudness {I} LUFS, peak {T} dBTP")
    if abs(I + 14) > 0.7 or T > -0.9: bad.append("loudness")
p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", V, "-vf", "scale=90:160:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE); prev = None; same = black = 0
while True:
    b = p.stdout.read(90 * 160 * 3)
    if len(b) < 90 * 160 * 3: break
    x = np.frombuffer(b, np.uint8); same += prev is not None and np.array_equal(x, prev); black += (x.reshape(-1, 3).max(1) < 12).mean() > 0.9; prev = x
if same > 3: bad.append(f"{same} frozen frames")
if black: bad.append(f"{black} black frames")
f = run([sys.executable, f"{K}/flicker.py", V]).stdout; m = re.search(r"(\d+) spikes; stride pattern: (.*)", f); print("flicker:", m[0] if m else f[:200], "|", (re.search(r"spike frames:.*", f) or [""])[0][:160])
if m and "None" not in m[2]: bad.append("flicker stride pattern")
j = json.loads(re.search(r"\{.*\}", run([sys.executable, f"{K}/analyze_pacing.py", V]).stdout, re.S)[0]); print("pacing:", {k: j[k] for k in ("beats_per_min", "frac_still", "frac_fast", "hard_cuts", "L_mean")})
print("LOOK AT: " + "; ".join(bad) if bad else "all numbers fine"); sys.exit(1 if bad else 0)
