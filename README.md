# Faceless Shorts

**An AI-agent skill that makes narrated faceless YouTube Shorts, TikToks and Reels 100% in code, on your own computer, for $0.**

Give it a topic. It writes the script, voices it with a free local AI voice, times every caption to the spoken word,
animates every shot, adds sound effects and music, checks its own work frame by frame, and renders an MP4.

No AI image or video generation. No API keys. No credits. Works with **Claude Code, Codex, OpenCode and Antigravity**.

```
"Make a Deep Dive 3D short: what happens if you crack your knuckles?"
```

---

## Six styles

Each style comes with a one-image style sheet, a style guide (`STYLE.md`) and a complete example project that renders as-is.

| Style | Best for | Example included |
|---|---|---|
| **Deep Dive 3D** (flagship) | "What happens if…?" body & science explainers: sculpted 3D people, glowing x-ray bodies, camera trips through blood vessels | *What happens if you hold your breath?* |
| **Night File 3D** | Unsolved mysteries & true crime: dark 3D rooms, one light, case-file inserts | *The man who jumped out of a plane* (D.B. Cooper) |
| **Inside Out** | Fast, flat 2D x-ray explainers with bold 1–3 word captions | *What if you swallow gum?* |
| **Stick Story** | "What would you do if…?" survival steps with stick figures | *What if the power went out for 3 days?* |
| **Paper Atlas** | History in cut paper, parchment maps and date ribbons | *How one bakery burned down London* |
| **Tall Tale 3D** | Funny true stories: flat cartoon people in a sunny 3D town, one-word captions | *The girl who was mailed to grandma* |

Style sheets live at `styles/<style>/style-sheet.png`.

## How it works

```
topic → script.json → Kokoro voice (local) → Whisper word timings (local)
      → shots drawn in code, each cut & caption landing on its word
      → procedural sound + music → headless Chrome captures every frame → ffmpeg → MP4
```

Before you see anything, the agent renders a contact sheet of the whole video and checks every frame: does it match the
narration, is anything colliding, are captions on the right word. Then it tells you what it caught and fixed.

Optional: when you ask, it can upload the finished short to your YouTube channel through Zapier
(it always confirms title, visibility and category first).

## Requirements

- An AI coding agent: Claude Code, Codex, OpenCode or Antigravity
- Node.js 22+, ffmpeg, Google Chrome, Python 3.10+
- ~1 GB disk for the voice and Whisper models (downloaded once, free)
- Windows: run the scripts in Git Bash (comes with Git for Windows)

The agent installs anything missing for you.

## Install

Clone the repo into your agent's skills folder:

| Agent | Skills folder |
|---|---|
| Claude Code | `~/.claude/skills/faceless-shorts/` |
| Codex | `~/.codex/skills/faceless-shorts/` |
| OpenCode | `~/.config/opencode/skills/faceless-shorts/` |
| Antigravity | `~/.gemini/config/skills/faceless-shorts/` |

```bash
git clone https://github.com/Emp021/faceless-shorts.git ~/.claude/skills/faceless-shorts
cd ~/.claude/skills/faceless-shorts
bash scripts/setup.sh      # prints "All set"
bash scripts/selftest.sh   # prints "SELFTEST PASSED"
```

Start a new agent session and ask for a short.

## Repo layout

```
SKILL.md                 what the agent follows (intake → plan → build → QA → deliver)
scripts/                 setup, selftest, new_video, voice, words, estimate
styles/<style>/
  style-sheet.png        the look in one image
  STYLE.md               look rules, palette, engine and kit manual
  example/               a complete project that renders as-is
licenses/                third-party font licenses
```

Projects you make go to `~/faceless-shorts/<short-name>/`.

## Add your own style

Ask your agent to "add a new style". `SKILL.md` explains how to build one from Inside Out's engine; the shared scripts work unchanged.

## Contributing

Issues and pull requests are welcome: new styles, new kit components, bug fixes, and setup fixes for other platforms.
If you made a short with it, open an issue and share it.

## License

Code, stories, drawings and sound: [MIT](LICENSE). Third-party parts are listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Please write your own scripts: take a format you like, never copy another creator's script, shots or frames.
