"""Identify the music in a reference video with Shazam: tries the full mix and a voice-reduced side channel in
overlapping windows. Usage: python scripts/pipeline/find_music.py <video> <scratch_dir>"""
import asyncio, subprocess, sys, os, json
from shazamio import Shazam

video, scratch = sys.argv[1], sys.argv[2]
os.makedirs(scratch, exist_ok=True)
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video]).decode().strip())
variants = {"mix": "anull", "side": "pan=mono|c0=c0-c1,volume=4", "lowvoice": "highpass=f=60,equalizer=f=1500:t=q:w=1.2:g=-14,volume=2"}
# sped-up / slowed / pitched copies (Shorts often re-pitch their music): extra variants on request
if len(sys.argv) > 3 and sys.argv[3] == "pitch":
    variants = {f"rate{r}": f"pan=mono|c0=c0-c1,volume=4,asetrate=44100*{r},aresample=44100" for r in (0.8, 0.85, 0.9, 0.94, 1.06, 1.12, 1.2, 1.25)}


async def main():
    sh = Shazam()
    found = {}
    for name, af in variants.items():
        for start in (range(0, max(1, int(dur) - 6), 5) if len(sys.argv) <= 3 else (2, 14)):
            clip = os.path.join(scratch, f"{name}_{start}.wav")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", "12", "-i", video, "-vn", "-af", af, "-ac", "1", "-ar", "44100", clip], check=True)
            try:
                r = await sh.recognize(clip)
            except Exception as e:  # network or decode problem: report and move on
                print(name, start, "error", e)
                continue
            t = r.get("track")
            if t:
                key = f"{t.get('title')} - {t.get('subtitle')}"
                found[key] = found.get(key, 0) + 1
                print(name, start, key)
            else:
                print(name, start, "-")
    print(json.dumps(found, indent=1))

asyncio.run(main())
