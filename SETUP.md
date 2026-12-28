# cabron-shorts: complete setup guide

This sets up the whole workflow in one go: send your coding agent (Claude Code, Codex, OpenCode or Antigravity) a reference video link (or just a channel), and it writes
the script, voices it, cuts the silences, plans every camera beat on the words, builds a toon-shaded 3D cartoon Short
in Remotion, sources real sound effects, matches the reference's music, renders with motion blur, runs QA, makes the
cover and SEO text, and (if you ask) uploads it to YouTube.

Plan on about an hour for the first setup. Most of it is downloads.

---

## 1. What you need

| | Version tested | Notes |
|---|---|---|
| Windows 10 or 11 | Windows 10 Home | The scripts use PowerShell 5.1. macOS/Linux work with small path changes. |
| A coding agent | Claude Code (tested), Codex, OpenCode or Antigravity | A plan that allows long sessions: one Short is several hours of agent work. |
| A GPU with WebGL 2 | any recent NVIDIA/AMD/Intel | Renders run in headless Chrome with `--gl=angle`. 16 GB RAM recommended. |
| Node.js | 20 or newer (tested 26) | For Remotion. |
| Python | 3.11 | For the planner, voice prep, QA and sound tools. |
| ffmpeg + ffprobe | any 2024+ build | Motion blur, mixing, loudness, contact sheets. |
| Disk | ~10 GB free | node_modules, Chrome Headless Shell, the Whisper model, Earshot's models, renders. |

Accounts (all optional, but the full workflow uses them):
- **ElevenLabs** for the voice-over. The Free plan has **no commercial licence**: upgrade before monetising.
- **vidIQ** (claude.ai connector, Claude only) for uploading to YouTube from Claude. The free plan allows 3 uploads a day.

---

## 2. Install the tools

Open PowerShell.

**Node.js:** install the LTS from nodejs.org, then check with `node --version`.

**Python 3.11:** install from python.org and tick "Add python.exe to PATH". If typing `python` opens the Microsoft
Store, turn off the alias: Settings > Apps > Advanced app settings > App execution aliases > python.exe off.

Then the Python packages, from this skill's folder:

```powershell
python -m pip install -r requirements.txt
```

This installs numpy, pillow, pydub, faster-whisper, yt-dlp and shazamio. faster-whisper downloads its speech model
(~500 MB) on first use.

**ffmpeg:** download a Windows build (for example from gyan.dev), unzip it, and add its `bin` folder to your PATH.
Check with `ffmpeg -version`.

**Earshot** (sound-effect renderer and listening model, MIT, github.com/Leonxlnx/earshot). It lives in its own
virtual environment so its torch install never touches anything else:

```powershell
python -m venv $HOME\tools\earshot\venv
& $HOME\tools\earshot\venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
& $HOME\tools\earshot\venv\Scripts\python.exe -m pip install "earshot[listen,mcp] @ https://github.com/Leonxlnx/earshot/archive/refs/heads/main.zip"
& $HOME\tools\earshot\venv\Scripts\earshot.exe doctor --fetch
```

The last line downloads its models (a few GB) into `~/.cache/earshot`. After that it can run offline.

**Openverse key** (free, recommended): without a key Openverse allows 10 searches a day, too few for one Short. Run this yourself from the skill's folder, type your email, then click the link they send you:

```powershell
python scripts\sfx_find.py --key
```

The key is kept in `.openverse.json` in your user folder and found by itself. Do not paste it into a chat or put it into a project.

**Sculta** (a 3D modeller for cars, machines and appliances, GPL-3.0-or-later, github.com/wrong-nebula/sculta). Needed as soon as a Short shows a
vehicle or machine near the lens that you have no model of yet; the car example already includes its finished model. Install it in its own folder:

```powershell
npm install --prefix $HOME\tools\sculta sculta-3d@0.4.7
node $HOME\tools\sculta\node_modules\sculta-3d\bin\sculta.mjs eval --strict --scene --out car.glb car.sculta
```

**Check everything:** from this skill's folder, run

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup_check.ps1
```

Every line should say OK. Fix any MISSING line before you go on.

---

## 3. Install the skill and create a project

1. Make a project folder, for example `Desktop\my-shorts`.
2. Copy this whole `cabron-shorts` folder into your agent's skills folder inside `my-shorts\` (keep the folder name
   `cabron-shorts`: the agents match it to the `name` in `SKILL.md`):

| Agent | Project folder (this project only) | Global folder (all projects) |
|---|---|---|
| Claude Code | `.claude/skills/cabron-shorts/` | `~/.claude/skills/cabron-shorts/` |
| Codex | `.agents/skills/cabron-shorts/` | `~/.agents/skills/cabron-shorts/` |
| OpenCode | `.opencode/skills/cabron-shorts/` (also reads `.claude/skills/` and `.agents/skills/`) | `~/.config/opencode/skills/cabron-shorts/` |
| Antigravity | `.agents/skills/cabron-shorts/` | `~/.gemini/config/skills/cabron-shorts/` |

   The docs call that folder `<skill>` (for Codex, `<skill>` = `.agents\skills\cabron-shorts`). The scripts find it
   on their own; if you keep it anywhere else, set the environment variable `CABRON_SKILL` to it.
3. Copy the *contents* of `cabron-shorts\templates\` into `my-shorts\` itself (so `package.json` sits in
   `my-shorts\`).
4. In `my-shorts\`:

```powershell
npm install
npx remotion still src/index.ts Demo out/demo.jpg --scale=0.5 --gl=angle --timeout=240000
```

The first render downloads Remotion's Chrome Headless Shell (~130 MB). Open `out\demo.jpg`: you should see the toon
look with ink outlines. `npx remotion studio src/index.ts` opens the preview app with the demo compositions.

5. Open `my-shorts\` in your agent. The skill loads automatically for matching requests, or ask for "cabron-shorts"
   (in Codex always start with `$cabron-shorts`; restart the agent if a new skill doesn't show up).

---

## 4. Tell the skill where your tools are

Once per computer, from your project's root folder (`my-shorts\`):

```powershell
python <skill>\scripts\inkcfg.py init
```

It finds your Python, ffmpeg and the Earshot venv and writes `inkbeat.config.json` there; every script and every
command in the docs reads its tool paths from it, so you never edit a path by hand. Open it and fix any value marked
MISSING (`python ...\inkcfg.py show` re-checks). Keep this file to yourself: it holds your computer's folder names.

In PowerShell, `. <skill>\scripts\pipeline\inkcfg.ps1` loads it into the session (`$py`,
`$earshotPy`, `$refsDir`, ffmpeg on PATH); the skill's own scripts do this for you. `templates\.gitignore` keeps the
file out of git.

Reference videos are downloaded to `refs_dir` (default `$HOME\refs\<name>`) for private analysis. Keep that folder
outside the project, and never publish a reference.

---

## 5. Connect the services

**ElevenLabs (voice-over).** Install the official ElevenLabs plugin (GitHub: elevenlabs/plugin) and sign in through
its MCP login: its INSTALL.md has the steps for Claude Code, Codex and Antigravity, and a fallback for other agents such
as OpenCode (add the hosted MCP server `https://api.elevenlabs.io/v1/mcp` in the agent's MCP settings; it signs in with
OAuth, no API key). Never paste an API key into the chat. The skill uses the voice "Liam - Viral Short-Form
Storyteller" (`VCgLBmBjldJmfphyB8sZ`); Claude re-checks the id with the voice list. Pick another narrator if you like.
Keep one narrator per channel.

**vidIQ (YouTube upload, optional, Claude only).** In claude.ai > Settings > Connectors, add "vidIQ for Claude", then connect your
YouTube channel when Claude gives you the sign-in link. Claude asks before every publish. vidIQ can't set "made for
kids" or pin a comment: do those in YouTube Studio after the upload.

**YouTube Studio directly (optional, no extra service).** With Claude in Chrome, Claude can fill in Studio's own upload form in one go: put
`channel_id` and `publish_time` into `inkbeat.config.json` and follow `references/upload.md`.

Without these (or on an agent without them), the workflow still runs: give Claude your own voice-over WAV, word-timings JSON and script TXT, and
upload the finished MP4 yourself.

---

## 6. Your first Short

Pick one way to start:

- **Guided (you approve each step):** "Make a Short from this reference: <YouTube link>". Claude downloads and
  transcribes the reference, writes a script in its own words and waits for your OK. It then voices it, cuts silences,
  plans the beats, shows you the plan, then a look-dev sheet, then builds, renders and runs QA.
- **Fully autonomous:** "Do everything on your own. Channel: <channel link>". Claude ranks the channel's Shorts by
  views and views per day, picks one, and follows `references/autonomous-short.md` end to end without stopping.
- **Your own voice-over:** "Make a 20-second Short about <topic>. Voice-over: vo.wav, timings: vo.json, script:
  vo.txt."

What comes out, in `out/`:
- `<name>_short.mp4`: 1080×1920, −14 LUFS, captions burned in, motion blur.
- QA: a 2 fps contact sheet, flicker and pacing reports.
- `<name>_cover/`: the cover image and `seo.md` (title, description, tags, a pinned comment, upload settings).
- An SFX credits file for the CC0 and Earshot sounds used.

Expect a 20–30 s Short to take several hours of agent time. Renders are the slow part; the skill runs one at a time
through `scripts/gpu_lock.py`, and with `--gentle` (low priority, 2 render tabs) while you are using the PC, so it
stays usable.

---

## 7. How the pipeline works (one line each)

0. **Resume:** `scripts/pipeline/progress.py <short>` at the start of every session: which stages are done, stale or
   half-rendered, and where to pick up.
1. **Reference:** `scripts/pipeline/rank_channel.py` (pick), `yt_dlp` (download), `ref_transcribe.py` (Whisper
   transcript), a 2 fps sheet for the look and pacing.
2. **Music:** `find_music.py` / `music_offsets.py` / `music_switch.py` (Shazam: which track, where, when). No match
   means a real library track in the same mood (never a synthesized bed).
3. **Script:** rewritten in Claude's words, same length, style and twist; no real brands or real people.
4. **Voice:** ElevenLabs, then `vo_prep.py` (silence cut: 100 ms min silence, −45 dBFS, 50 ms kept, no crossfade),
   then word timings (`align_vo.py` if needed).
5. **Plan:** `templates/plan/plan_src.py` anchors every shot and beat to a word: ~56 camera beats/min, no hard cuts,
   light following the acts, 1–3 word sound-off tags on key objects.
6. **Build:** Remotion + React Three Fiber with the `src/inkbeat` toolkit: ink outlines, toon materials with relief,
   moods, the glow grade (glow keeps its colour) and a violet shadow floor, the 3D character system, IK for held props,
   the **animal kit** (`plan/animal/animal_build.py <species> public/animals` sculpts a cow, dog, wolf, `dobie` or `dobiepup` into one
   seamless body; check it with the `AnimalTurn-`/`AnimalWalk-` compositions) and the **prop library** (57 dressed
   props in `src/inkbeat/props`, checked with the `PropSheet-`/`PropClose-` compositions).
7. **Sound:** `sfx_find.py` (Openverse CC0 + Earshot, ranked by CLAP), `sfx_files.py` (into the mix), music
   bed ~10 dB under the voice, two-pass loudnorm to −14 LUFS.
8. **Render:** 2–16 exposures per frame, merged by `plan/blur_merge.py` (motion blur), chunked with a watchdog
   (`render_chunks.ps1`), one GPU render at a time.
9. **QA:** `flicker.py`, `analyze_pacing.py`, a 2 fps sheet checked frame by frame, zoom checks on hands, faces and
   animals, a muted read.
10. **Deliver:** cover, `seo.md`, optional vidIQ upload.
11. **Learn:** the analytics loop (`plan/analytics/`, `references/analytics-loop.md`): log what each Short tried, pull
    its numbers at ~48 h and 7 days (vidIQ, credits asked first), read `REPORT.md` before choosing the next format.

The rules behind each step are in `SKILL.md` and `references/`. Every one exists because a render was rejected
without it.

---

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `python` opens the Microsoft Store | Turn off the App execution alias (step 2), or use the full path to python.exe. |
| Every 8th frame goes dark | Two renders shared the GPU. Wrap every render in `python scripts/gpu_lock.py -- <command>`. |
| The PC lags during a render | Normal for big renders. Lower `--concurrency` (3 for tests), or ask Claude to pause. |
| A render stops with a timeout | Keep `--timeout=240000`; for long Shorts use `render_chunks.ps1` (it restarts stuck chunks). |
| Earshot tries to download every run | Set `$env:EARSHOT_OFFLINE='1'` after `earshot doctor --fetch` has finished once. |
| Openverse returns errors / "limit reached" | 10 searches a day without a key. Get the free one: `sfx_find.py --key` (above). Re-runs reuse downloads. |
| Shazam finds no music | Common for re-pitched tracks: try the `pitch` argument, give Claude the track name, or pick a real library track in the same mood. |
| ElevenLabs credits run out | Claude previews ~60 characters per voice before a full build; the Free plan is 10k credits/month. |
| vidIQ upload says the limit is reached | The free plan allows 3 YouTube uploads a day. |

---

## 9. Licences and your responsibilities

- This skill's own files are MIT (see `LICENSE`). Third-party code inside it: `THIRD_PARTY_NOTICES.md`.
- **Remotion is not MIT:** free for individuals and companies of up to 3 people; larger companies need a Remotion
  Company License (remotion.dev/license).
- Fonts in `templates/public/fonts/` are SIL OFL 1.1.
- Earshot (MIT), faster-whisper (MIT), shazamio (MIT), yt-dlp (Unlicense) are installed separately under their own
  terms.
- You are responsible for the rights to everything in your videos: the voice (ElevenLabs Free = no commercial use),
  music (a commercial track from a reference can draw a Content ID claim), and sound effects (keep the CC0 credits
  file). Reference videos are for private analysis only.
