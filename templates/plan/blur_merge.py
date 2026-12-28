"""Average an adaptive Sub render back to one picture per output frame.
   python plan/blur_merge.py out/x_sub.mp4 out/x_blur.json out/x_silent.mp4 [--fps 30] [--start 0]
The sub video must hold the plan's exposures from output frame --start on, in order."""
import argparse, json, subprocess, sys
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("sub"); ap.add_argument("plan"); ap.add_argument("out")
ap.add_argument("--fps", type=int, default=30); ap.add_argument("--start", type=int, default=0); ap.add_argument("--crf", default="16")
# Remotion writes FULL-range bt601 chunks (yuvj420p). Copied raw into an untagged file, players read them as limited range: blacks and
# whites are crushed and hues shift. --true-color converts to limited bt709 and tags the file; --gamma lifts the mids first (1 = off)
ap.add_argument("--true-color", action="store_true"); ap.add_argument("--gamma", type=float, default=1.0)
a = ap.parse_args()
plan = json.load(open(a.plan))["plan"][a.start:]
w, h = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", a.sub], text=True).strip().split(",")[:2])
size = w * h * 3 // 2  # yuv420p
vf = (([f"eq=gamma={a.gamma}"] if a.gamma != 1 else []) + ["scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int", "format=yuv420p"]) if a.true_color else []
tag = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"] if a.true_color else []
# the raw frames ARE limited bt709 by now: say so on the encoder's input too, or ffmpeg converts the "unknown" matrix a second time (reds came out 3% dull)
dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", a.sub, *(["-vf", ",".join(vf)] if vf else []), "-f", "rawvideo", "-pix_fmt", "yuv420p", "-fps_mode", "passthrough", "-"], stdout=subprocess.PIPE, bufsize=size * 4)
enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", f"{w}x{h}", "-r", str(a.fps), *(tag[:4] if a.true_color else []), "-i", "-",
                        "-c:v", "libx264", "-crf", a.crf, "-preset", "medium", "-pix_fmt", "yuv420p", *tag, a.out], stdin=subprocess.PIPE)
done = 0
for n in plan:
    acc = np.zeros(size, np.uint16)
    got = 0
    for _ in range(n):
        b = dec.stdout.read(size)
        if len(b) < size: break
        acc += np.frombuffer(b, np.uint8); got += 1
    if got < n: break
    enc.stdin.write(((acc + n // 2) // n).astype(np.uint8).tobytes()); done += 1
extra = len(dec.stdout.read(size)) if done == len(plan) else 0
enc.stdin.close(); enc.wait(); dec.stdout.close(); dec.wait()
print(f"{done}/{len(plan)} frames -> {a.out}")
if done != len(plan): print("NOTE: the sub video ended early (fine for a test range, an error for a final)")
if extra: sys.exit("the sub video is LONGER than the plan: the plan is from another build, re-run blur_plan.mjs")
