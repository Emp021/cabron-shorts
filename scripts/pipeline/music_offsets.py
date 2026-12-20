"""Where in each track does a reference clip sit? Shazam each window of the reference and print the matched track and
its offset in the track.   python scripts/pipeline/music_offsets.py <video> <scratch_dir> [win_s] [step_s]"""
import asyncio
import os
import subprocess
import sys

from shazamio import Shazam

video, scratch = sys.argv[1], sys.argv[2]
win = float(sys.argv[3]) if len(sys.argv) > 3 else 6
step = float(sys.argv[4]) if len(sys.argv) > 4 else 3
os.makedirs(scratch, exist_ok=True)
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video]).decode())


async def main():
    sz = Shazam()
    t = 0.0
    while t < dur - 2:
        clip = os.path.join(scratch, f"off_{t:05.1f}.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-t", str(win), "-i", video, "-vn", "-ac", "1",
                        "-ar", "44100", "-af", "highpass=f=60,equalizer=f=1500:t=q:w=1.2:g=-14,volume=2", clip], check=True)
        r = await sz.recognize(clip)
        m = r.get("matches") or []
        tr = r.get("track") or {}
        off = m[0].get("offset") if m else None
        print(f"ref {t:5.1f}-{t + win:5.1f}: {tr.get('title', '-')} - {tr.get('subtitle', '')}  track offset {off}")
        t += step


asyncio.run(main())
