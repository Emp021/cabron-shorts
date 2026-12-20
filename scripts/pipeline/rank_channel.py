"""Rank a YouTube channel's Shorts to pick the one worth remaking (views, views/day, length, likes per 1000 views).

    python -I rank_channel.py <channel_url> <work_dir> [--n 300] [--today YYYY-MM-DD]
    e.g. python -I rank_channel.py https://www.youtube.com/@somechannel/shorts %TEMP%\\chan

Needs yt-dlp as a module of the same Python (`python -m yt_dlp --version`). Read-only: it downloads metadata only, in
6 parallel shards (one shard per process; ~2-4 min for 300 Shorts). Writes <work_dir>/meta.tsv and prints two tables:
TOP BY VIEWS and TOP BY VIEWS/DAY, with age (days), duration (s), likes per 1000 views, id and title.

How the outlet Short was picked from this table (79 M views in 59 days, still 1.35 M/day, 24 s):
- high on BOTH tables (all-time views and views/day: an evergreen, not a one-day spike);
- 20-40 s long (the user's limit), so a remake fits the same length;
- an object/mechanism idea that toon 3D can build (a machine, an animal, a household thing), not real people, news,
  guns, crimes, real brands, celebrities or sports clips;
- a visual gag that reads muted: the idea must survive with sound off.
Never ship or upload the reference: it is for private analysis only, kept outside the project (refs_dir in inkbeat.config.json, e.g. ~/refs/<name>).
"""
import subprocess
import sys
import datetime as dt
from pathlib import Path

FMT = "%(id)s|%(view_count)s|%(like_count)s|%(comment_count)s|%(upload_date)s|%(duration)s|%(title)s"


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")  # emoji titles on a cp1252 console
    args = sys.argv[1:]
    url, work = args[0], Path(args[1])
    n = int(args[args.index("--n") + 1]) if "--n" in args else 300
    today = dt.date.fromisoformat(args[args.index("--today") + 1]) if "--today" in args else dt.date.today()
    work.mkdir(parents=True, exist_ok=True)
    py = sys.executable
    lst = subprocess.run([py, "-m", "yt_dlp", "--flat-playlist", "--playlist-end", str(n), "--print", "%(id)s", url],
                         capture_output=True, text=True).stdout.split()
    print(f"{len(lst)} Shorts listed")
    procs = []
    for i in range(6):
        ids = lst[i::6]
        if not ids:
            continue
        (work / f"b{i}.txt").write_text("\n".join(f"https://www.youtube.com/shorts/{x}" for x in ids))
        procs.append(subprocess.Popen([py, "-m", "yt_dlp", "--skip-download", "--ignore-errors", "--print", FMT,
                                       "-a", str(work / f"b{i}.txt")],
                                      stdout=open(work / f"o{i}.txt", "w", encoding="utf8"),
                                      stderr=subprocess.DEVNULL))
    for p in procs:
        p.wait()
    rows = []
    for i in range(6):
        f = work / f"o{i}.txt"
        if not f.exists():
            continue
        for line in f.read_text(encoding="utf8", errors="replace").splitlines():
            p = line.split("|", 6)
            if len(p) < 7 or p[1] in ("NA", ""):
                continue
            v = int(p[1])
            lk = int(p[2]) if p[2].isdigit() else 0
            age = max(1, (today - dt.datetime.strptime(p[4], "%Y%m%d").date()).days) if p[4].isdigit() else 9999
            rows.append(dict(id=p[0], v=v, lk=lk, age=age, dur=p[5], t=p[6], vd=v / age, lr=1000 * lk / max(v, 1)))
    with open(work / "meta.tsv", "w", encoding="utf8") as f:
        f.write("id\tviews\tlikes\tage_d\tdur_s\tviews_per_day\tlikes_per_k\ttitle\n")
        for r in rows:
            f.write(f"{r['id']}\t{r['v']}\t{r['lk']}\t{r['age']}\t{r['dur']}\t{r['vd']:.0f}\t{r['lr']:.1f}\t{r['t']}\n")
    print(f"{len(rows)} with stats; median views {sorted(r['v'] for r in rows)[len(rows) // 2]:,}" if rows else "none")
    for title, key in (("TOP BY VIEWS", "v"), ("TOP BY VIEWS/DAY", "vd")):
        print(title)
        for r in sorted(rows, key=lambda r: -r[key])[:40]:
            print(f"{r['v']:>13,} {r['vd']:>11,.0f}/d age{r['age']:>4} dur{r['dur']:>3} like/k{r['lr']:>5.1f} {r['id']} {r['t']}")


if __name__ == "__main__":
    main()
