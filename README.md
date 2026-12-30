# cabron-shorts: an AI coding-agent skill for 3D cartoon Shorts in Remotion

A skill that teaches your coding agent (**Claude Code, Codex, OpenCode or Antigravity**) how to make **3D animated cartoon videos in Remotion + three.js / React Three
Fiber**: vertical Shorts with the camera grammar of viral 3D cartoon Shorts, and calm 16:9 long-form films. It
contains the rules and measured targets (beats per minute, % still, % fast, caption placement, ink density, texture
energy, loudness), a crisp toon look with a post-process ink outline, a physical-plausibility checklist, every flicker
cause found with its fix, a deterministic render recipe with motion blur, a QA routine, and a Remotion 4 starter
project. Every rule exists because a render was rejected without it.

## 🆕 What's new in version 3 (28 December 2026)

**New on this page:** [six Shorts made with version 2](#version-2-six-shorts-from-december-2026), all public on YouTube.

### 3.5: hands no longer vanish inside heads

These cartoon people have big heads and short arms. "Hands on the head" sent both hands to a place the arms cannot reach, so they ended inside the skull, in every video that used the pose, and no check said a word.

<img src="showcase/version-3.5/poses-before-after.jpg" width="820" alt="Left two people: the old poses, one hand gone in the hair and the other arm cut off by the face. Right two: repaired, both hands lie on the head">

(Left: the two old poses. Right: the same ones now.)

- **The check now looks at a person against themselves:** hands and arms that disappear, held things in the head, ties and hair under the skin, hats in walls, a hand out of its sleeve.
- **Ten ready-made poses are repaired** at the source, and all of them are tested on three bodies.
- **Small gaps count in close-ups:** a handle 1 cm beside its mug is reported.

**3.4.2 (30 December 2026):** sounds you chose by ear can take turns from Short to Short, and the upload helper has passed its first whole upload; [details](CHANGELOG.md).

**3.4.1 (30 December 2026):** the tool that reads your Shorts' numbers from YouTube Studio stored nothing on a few days of the month, because Studio shortens the date there. Fixed; [details](CHANGELOG.md).

### 3.4: the agent looks first, you no longer find the obvious faults

In a finished Short a man sat 20 cm inside his beanbag, and in another shot a neck came out through a chin. Every measuring check had said 0; the user saw both at first glance. So now:

- **One large page per shot**, with an extra view **from the side** of everybody who sits, lies or leans. The agent opens every page and writes down what it sees. No preview, no render and no picture for you before that.
- **The checks know their blind spots.** They name furniture that was left out of the collision check, a neck bent too far, and signs that nobody can read.
- **A film made around the checks says DRAFT, NOT CHECKED** in the picture. A computer without a graphics card is told so at the start.
- **The real pace is measured in the preview**, and the shots that are too fast are named.

<img src="showcase/version-3.4/look-first-before-after.jpg" width="720" alt="Left: a neck through the chin, a man inside a beanbag, both passed every check. Right: repaired. The side view shows it at once">

(The two faults, staged again as a test.) The agent still has to look honestly; the tool can only ask for it, page by page. Guide: [references/render-and-qa.md](references/render-and-qa.md).

### 3.3: every sound is there, and you can hear it

We measured the sound of 13 of our own finished Shorts. Of 343 planned sounds, 6 were missing without anybody noticing, and 9 could not be heard over the voice and music. So now:

- **A sound check in every Short.** `short.py sound` measures every effect against voice and music, in the range a phone can play. `short.py render` refuses while one is missing or buried. On purpose? Say why, and it goes on.
- **A whoosh is loudest on the cut.** Before, the loud part came about 0.2 s late. Several whooshes can take turns.
- **Many more sounds to choose from.** Openverse allows 10 searches a day without a key, too few for one Short. `sfx_find.py --key` gets your own free key (10,000 requests a day).

<img src="showcase/version-3.3/sound-before-after.svg" width="720" alt="Before: 6 of 343 sounds missing, 9 not heard, the whoosh loudest after the cut. Now: no render while a sound is missing or buried, and the whoosh is loudest on the cut">

It measures; it cannot hear whether a sound is the *right* one. Listen before you publish. Guide: [references/audio-and-voice.md](references/audio-and-voice.md).

### 3.2: nothing is forgotten any more

We checked 18 of our own videos and found parts of this skill that none of them had used, although some would have fitted. So now **every video starts with a review of every part**:

- All parts (53 since 3.3) stand on one list: **[what they are and when they are used](references/parts.md)**. 21 are compulsory for every Short, 24 as soon as the story has the thing they are for, 8 work by themselves.
- The agent decides on each line for *this* story: use it, and where, or not, and why. A "no" that the script speaks against ("taxi" in the text, no vehicle in the plan) is asked again.
- **`short.py plan` refuses** until every line is decided. **`short.py render` refuses** until the chosen parts are really found in the scenes. Only you can leave a compulsory part out.
- **Models in one line** (`core/glb.tsx`): a car, machine or appliance made with Sculta loads with `<Model file look />`.

<img src="showcase/version-3.2/parts-before-after.svg" width="720" alt="Before: 8 parts never used in 18 videos. Now: a review of every part before each video, and no render without it">

### 3.1: uploading without the waiting

The agent fills in YouTube Studio in one go, for one Short or a whole batch: title, description, cover, tags, "not made for kids", hidden like count, date and hour.
It refuses the wrong channel, a wrong date and any field that does not read back as written. Only when you order it. Guide: [references/upload.md](references/upload.md).

<img src="showcase/version-3.1/upload-before-after.svg" width="720" alt="Before: 215 separate browser actions for five Shorts. Now: one hand-over, one look, every field read back">

Tested on the real Studio with a private clip (28 December 2026): title, description, cover, tags, settings, date and hour filled in and read back in 13 seconds. Since 30 December 2026 the last click, Schedule, is proven there too, with a whole upload read back right. Several videos in one go have passed on a copy of Studio's form only.

**3.1.1 repairs it:** in 3.1 the helper stopped at the tags and could not set the date on the real Studio. If you have 3.1, replace `plan/studio_upload.js`.

### 3.0

**Characters move, hold things and speak like people now, and a Short renders about four times faster.**

- **Real human movement:** falls, dances, sneaking and drunk walks come from studio recordings of real people. Ten are included, about 2,400 more
  are one command away.
- **Hands that hold anything:** describe an object once, and the fingers close around it. It can never slip out of the hand.
- **Mouths that speak:** when a character says a line, the lips follow the words.
- **Living eyes:** people glance around instead of staring.
- **Fast render:** 16-18 minutes for a 40 s Short on an old PC instead of about 66, and you cannot see a difference in the picture.
- **Measured motion blur:** the blur follows how far every object really moves; no lists to write by hand.
- **A second required check:** finds things that float, hands that do not reach their object, and surfaces that flicker.
- **Three openings before you decide:** every Short starts as three short clips side by side, before any voice is made.
- **A share moment in every script:** who would send this to whom, and with what message?
- **One command per step** (`plan/short.py`), with a small example Short to copy. It refuses to render while a check is missing.
- **Your numbers straight from YouTube Studio**, at 2 and 7 days. No paid tool needed.
- **A husky and a winter parka.**

Full list, how to update, and known limits: **[CHANGELOG.md](CHANGELOG.md)**.

### See version 3

**A real fall.** Left: the old hand-made move. Right: the same character with a recorded one.

<img src="showcase/version-3/real-fall.gif" width="480" alt="Before: a stiff hand-made fall. Now: the feet slip away and he lands on his back">

**Real sneaking and dancing.** The phone stays in his hand. ([Full clip, MP4](showcase/version-3/real-movement.mp4))

<img src="showcase/version-3/real-sneak-dance.gif" width="300" alt="A character sneaks with a phone in his hand, then dances">

Four of the ten recordings that are included:

<img src="showcase/version-3/recorded-moves.jpg" width="720" alt="Eight moments each of a slip, a drunk walk, a dance and sneaking">

**He says it himself.** The driver asks "Where to?": before, his mouth only opened and closed; now the lips follow the words.
([With sound, MP4](showcase/version-3/talking-with-sound.mp4))

<img src="showcase/version-3/talking.gif" width="560" alt="A taxi driver speaking, before and now side by side">

**Living eyes, before and now:**

<img src="showcase/version-3/living-eyes.gif" width="480" alt="Left: eyes that stare. Right: eyes that glance around">

**One hand, nine different objects.** Cup, bottle, stick, bat, ball, phone, book, pen, photo: each grip was found by the hand itself.

<img src="showcase/version-3/hands-hold-anything.jpg" width="720" alt="The same character holding nine kinds of objects in both hands">

**Three openings of one Short, side by side, before the voice exists.** Which one would make you stop?

<img src="showcase/version-3/three-openings.gif" width="640" alt="Three different first seconds of the same story">

**The fast render next to the old one.** The same frames of one finished Short:

<img src="showcase/version-3/fast-render.jpg" width="560" alt="Three frames rendered the old way in 66 minutes and with the fast render in 18 minutes, looking the same">

**What the touch check reports:** everything that touches nothing gets a ring. Some of it is a mistake to repair; some is meant to float,
like the sleepy Z, and you mark it as such.

<img src="showcase/version-3/touch-check.jpg" width="720" alt="Five close-ups with a pink ring around a thing that touches nothing">

## Version 2 (22 December 2026)

What changed between version 1 and version 2:

- **People and objects no longer pass through each other unnoticed.** A required check measures every Short before it is rendered and
  shows each spot where something goes through something else. New tools walk characters around furniture and stop hands at walls.
- **Characters really move:** 45+ whole-body moves, 37 expressions that blend, hands with fingers.
- **Living nature:** grass and trees in the wind, rocks, cliffs, waterfalls, rivers and mist, used by default in outdoor scenes.
- **57 props** (was 36). New in 2.1: 11 rebuilt in full detail for close-ups. Also better street, wall and lawn textures, and a modelled
  hero car with a driver.
- **A script guide:** six kinds of hooks, how the narrator talks, and an ending that loops.
- **A better picture:** motion blur that adapts to each move, deeper shadows, cleaner ink on grass and leaves.
- **Faster, stricter checks:** full-size close-ups of every head, hand and foot, with a list of problems.
- **Real music only**, and narration from the first second to the last.
- **A new complete example Short** in [`examples/splash/`](examples/splash/).

### See the difference

**The same shots, rendered with version 1 and version 2:** fingers instead of mittens, hands that rest on the ground, real leaves, windows with
a room behind them, deeper shadows.

![Four shots side by side, version 1 and version 2](showcase/version-2/before-after.jpg)

**People and objects are solid now.** In a version 1 Short he came out through a closed wall. The new check found it, and in version 2 he
walks out of a real doorway (slowed down):

<img src="showcase/version-2/front-door.gif" width="480" alt="Version 1: a man appears through a solid wall. Version 2: he walks out of a real doorway">

A walk and a reach, without and with the new tools:

<img src="showcase/version-2/solid-objects.gif" width="720" alt="Before: a man walks through a table and his hand goes through a wall. After: he walks around the table and his hand stops at the wall">

**Whole-body movement:** run, crawl, jump, think, point, facepalm.

<img src="showcase/version-2/moves.gif" width="720" alt="Four characters running, crawling, jumping and acting">

**Leaves and grass, rock, and flowing water, before and after:**

<img src="showcase/version-2/leaves-and-grass.jpg" width="400" alt="Before: a tree made of smooth balls on flat ground. After: a tree with branches and leaves, and blades of grass">
<img src="showcase/version-2/rock.jpg" width="400" alt="Before: a smooth, flat-sided cliff. After: a cliff with cracks, ledges and rough edges">
<img src="showcase/version-2/water.jpg" width="400" alt="Before: a plain blue block for a waterfall. After: flowing water with foam and a rippling pool">

**The new nature moving, and a hero car with a driver:**

<img src="showcase/version-2/living-nature.gif" width="260" alt="A waterfall, a cliff, trees and grass moving in the wind"> <img src="showcase/version-2/hero-car.gif" width="260" alt="A driver in a modelled red car on a street">

**Props, before and after.** The same light and backdrop; the ones on the right are the new close-up models (the car is in
[`examples/sculta-car/`](examples/sculta-car/)):

<img src="showcase/version-2/props/barrel.jpg" width="400" alt="Barrel: separate staves, riveted hoops, a tap">
<img src="showcase/version-2/props/crate.jpg" width="400" alt="Crate: nailed slats, rope handles, apples">
<img src="showcase/version-2/props/hydrant.jpg" width="400" alt="Fire hydrant: bolts, capped nozzles, chains">
<img src="showcase/version-2/props/street-lamp.jpg" width="400" alt="Street lamp: a fluted post and a glass lantern">
<img src="showcase/version-2/props/mailbox.jpg" width="400" alt="Mailbox: a hollow box, an open door, letters">
<img src="showcase/version-2/props/bench.jpg" width="400" alt="Park bench: cast-iron scrolls and bolted slats">
<img src="showcase/version-2/props/bookshelf.jpg" width="400" alt="Bookshelf: bound books, a vase, a picture, a plant">
<img src="showcase/version-2/props/globe.jpg" width="400" alt="Globe: a painted world map and a brass ring">
<img src="showcase/version-2/props/plant.jpg" width="400" alt="House plant: split leaves in a pot on a stand">
<img src="showcase/version-2/props/desk-lamp.jpg" width="400" alt="Desk lamp: two arms with springs and joints">
<img src="showcase/version-2/props/alarm-clock.jpg" width="400" alt="Alarm clock: twin bells and a readable dial">
<img src="showcase/version-2/props/car.jpg" width="400" alt="Car: a full body with glass, seats and wheels">

**The new street props in a moving shot:**

<img src="showcase/version-2/props.gif" width="640" alt="The camera moves past a barrel, a crate of apples, a hydrant, a mailbox, a street lamp and a bench">

**All 37 expressions:**

![37 faces of the same character, from neutral to furious](showcase/version-2/expressions.jpg)

## Made with this skill

### Version 2: six Shorts from December 2026

Planned, animated, voiced, scored, rendered and checked with version 2, then published on the [Cabron](https://www.youtube.com/@cabronreal) YouTube channel.
Click a cover to watch. Titles, descriptions and tags for each are in [showcase/README.md](showcase/README.md#made-with-version-2).
Shorts made with version 3 are still to come.

| | | |
|:---:|:---:|:---:|
| [![You're Stuck in a Blizzard… and Standing on a Free House](showcase/version-2/shorts/igloo.jpg)](https://www.youtube.com/watch?v=shT-Q2lpMi8)<br>**You're Stuck in a Blizzard… and Standing on a Free House** ❄️<br><sub>survival how-to, every fix causes the next problem</sub> | [![What If You Woke Up With a Hummingbird's Heart?](showcase/version-2/shorts/humm.jpg)](https://www.youtube.com/watch?v=LYQENzP2MFw)<br>**What If You Woke Up With a Hummingbird's Heart?** 💓<br><sub>what-if comedy with real facts</sub> | [![What If Your Hair Could Feel Pain?](showcase/version-2/shorts/hair.jpg)](https://www.youtube.com/watch?v=eyD46Km9uZ4)<br>**What If Your Hair Could Feel Pain?** ✂️<br><sub>what-if comedy, every hair is a character</sub> |
| [![What If Your Head Could Turn Like an Owl's?](showcase/version-2/shorts/owl.jpg)](https://www.youtube.com/watch?v=hVxVZ8OZ-bE)<br>**What If Your Head Could Turn Like an Owl's?** 🦉<br><sub>what-if comedy with a clue to find</sub> | [![What If Everyone Could Hear Your Thoughts?](showcase/version-2/shorts/mind.jpg)](https://www.youtube.com/watch?v=kg_GsaV8e4c)<br>**What If Everyone Could Hear Your Thoughts?** 😳<br><sub>a packed elevator where everybody hears you</sub> | [![What If You Could Smell Like a Dog?](showcase/version-2/shorts/nose.jpg)](https://www.youtube.com/watch?v=mpRlFuNrABM)<br>**What If You Could Smell Like a Dog?** 🐶<br><sub>what-if comedy, smells drawn as ribbons</sub> |

### Version 1

Every Short below was planned, animated, voiced, scored, rendered and QA'd with cabron-shorts version 1, then published on the
[Cabron](https://www.youtube.com/@cabronreal) YouTube channel. Click a cover to watch. Titles, descriptions and
tags for each are in [showcase/README.md](showcase/README.md).

| | | |
|:---:|:---:|:---:|
| [![How Outlets Really Work](showcase/outlet.jpg)](https://www.youtube.com/watch?v=pt9f5tPk0b0)<br>**How Outlets Really Work** 🐹⚡<br><sub>picture-first comedy explainer · full source in [version 1](https://github.com/Emp021/cabron-shorts/tree/98b25cec88aca278eb484cfda19444ae33400803/examples/outlet)</sub> | [![He Spat Out His Gum… Then Bought It Back](showcase/gum.jpg)](https://www.youtube.com/watch?v=R793k9Mzq98)<br>**He Spat Out His Gum… Then Bought It Back** 😳<br><sub>"how it's made" explainer</sub> | [![POV: You Have Social Anxiety](showcase/anx.jpg)](https://www.youtube.com/watch?v=VjZDOAck1TU)<br>**POV: You Have Social Anxiety** 😰<br><sub>narrated POV comedy</sub> |
| [![Why Do Dobermans Have Pointy Ears?](showcase/dober.jpg)](https://www.youtube.com/watch?v=WroTTS_KtRY)<br>**Why Do Dobermans Have Pointy Ears?** 🐕<br><sub>animal explainer (animal kit)</sub> | [![The Truck That Can Roll Over You](showcase/tires.jpg)](https://www.youtube.com/watch?v=c1WqQhEhJxo)<br>**The Truck That Can Roll Over You** 😳<br><sub>invention explainer</sub> | [![Can Cows Make Red Milk?](showcase/cow.jpg)](https://www.youtube.com/watch?v=JEVGisqivKs)<br>**Can Cows Make Red Milk?** 🍓🐄<br><sub>science what-if (animal kit)</sub> |

**Start with [SETUP.md](SETUP.md):** the complete step-by-step setup (tools, Earshot, connectors, first Short,
troubleshooting). `scripts/setup_check.ps1` verifies the install.

## Install

One folder works in every agent below: they all read the same Agent Skills format (`SKILL.md` with `name` and
`description`), and the scripts find their own folder wherever you put it. Clone it into your agent's skills folder
(keep the name `cabron-shorts`):

| Agent | Project folder (this project only) | Global folder (all projects) |
|---|---|---|
| Claude Code | `.claude/skills/cabron-shorts/` | `~/.claude/skills/cabron-shorts/` |
| Codex | `.agents/skills/cabron-shorts/` | `~/.agents/skills/cabron-shorts/` |
| OpenCode | `.opencode/skills/cabron-shorts/` (also reads `.claude/skills/` and `.agents/skills/`) | `~/.config/opencode/skills/cabron-shorts/` |
| Antigravity | `.agents/skills/cabron-shorts/` | `~/.gemini/config/skills/cabron-shorts/` |

```bash
# Claude Code, inside your project
git clone https://github.com/Emp021/cabron-shorts.git .claude/skills/cabron-shorts
# Codex or Antigravity, inside your project
git clone https://github.com/Emp021/cabron-shorts.git .agents/skills/cabron-shorts
# OpenCode, inside your project
git clone https://github.com/Emp021/cabron-shorts.git .opencode/skills/cabron-shorts
```

The agent picks it up for matching requests, or ask for "cabron-shorts" by name. **In Codex, start with `$cabron-shorts`:** newer
versions (0.176 and up) show the agent only skill names, so it may not pick the skill by itself. Restart
the agent if a new skill doesn't appear. Kept somewhere else? Set the environment variable `CABRON_SKILL` to the folder.

| | Claude Code | Codex | OpenCode | Antigravity |
|---|:---:|:---:|:---:|:---:|
| Skill, scripts, starter project | ✅ | ✅ | ✅ | ✅ |
| ElevenLabs voice-over (official plugin) | ✅ | ✅ | ✅ via hosted MCP | ✅ |
| One-click YouTube upload (vidIQ) | ✅ | upload by hand | upload by hand | upload by hand |
| Filling in YouTube Studio (`references/upload.md`) | ✅ with Claude in Chrome | needs a browser tool that runs JavaScript | same | same |

Tested end to end in Claude Code (it made every Short in the showcase). Codex, OpenCode and Antigravity load the same
folder; the install layout and script paths were checked for each, but no full Short has been made in them yet.

## What's inside
- `SKILL.md`: the short version of every rule, and how to start a project from `templates/`.
- `references/`:
  - `camera-and-editing.md`: the beat rig, transitions, long-form vs Short grammar, lens feel, inserts, retention
    beats;
  - `look-and-ink.md`: the ink outline, grade, act-to-light recipes, warm/cool color, shadows, night, blacks, aerial
    perspective, DOF;
  - `characters.md`: one character family, form shading, 3/4 heads, character ink, acting, likeness;
  - `sets-and-materials.md`: painted textures and per-material recipes, set dressing, real scale, sky, sea, weather;
  - `flicker-and-determinism.md`: every flicker cause found, its fix, how to hunt the next one;
  - `short-tool.md`: **one command per step** (`plan/short.py`), the newest way to make a Short; start here;
  - `render-and-qa.md`: the fast render, motion blur, the GPU lock, the solidity and touch checks, QA tools and thresholds;
  - `shorts.md`: Shorts from scratch and cut from a long form, captions, sound-off tags;
  - `audio-and-voice.md`: voice-over workflow, music, SFX levels, loudness;
  - `production.md`: plan-first workflow, gates, budget, privacy;
  - `script-voice.md`: how the narrator talks, six kinds of hooks, three openings, the share moment, the loop ending;
  - `upload.md`: YouTube Studio filled in and read back in one go;
  - `analytics-loop.md`: log what each Short tried, read its numbers from YouTube Studio, read the report before the next one.
- `templates/`: a Remotion 4 starter with the post chain (ink, grade, bloom, DOF), toon and painted materials, moods,
  cast lights, the shadow PCF patch, the beat camera rig and shot presets, arm IK, captions, a thick-liquid material,
  motion blur, the word-anchored planner `plan/plan_src.py`, demo compositions, a character system with one family
  and three example characters (adult, kid, elder) to adapt, the animal kit (`plan/animal`, `src/inkbeat/animal`:
  cow, dog, wolf, Doberman and puppy, husky), a prop library of 57 props (`src/inkbeat/props`; 11 are detailed hero versions for close-ups), the analytics scripts (`plan/analytics`),
  the moves and expressions (`char/moves.ts`, `char/emotions.ts`), living nature, the solidity and touch checks
  (`plan/solid_check.mjs`, `plan/touch_check.mjs`), recorded movement (`char/motion.ts`, `mocap/`), hands that hold anything (`char/hold.ts`),
  speaking mouths (`char/speak.ts`), the fast render (`plan/fast_render.mjs`) and a small example Short (`src/first`).
- `references/autonomous-short.md`: the end-to-end runbook (reference pick → script → voice → plan → build → sound →
  render → QA → cover/SEO → upload). `examples/splash/`: a complete worked Short with every plan and source file. `examples/sculta-car/`:
  a modelled hero car with a driver.
- `scripts/pipeline/`: channel ranking, reference transcription, Shazam music matching, voice-over silence cut, word
  alignment, chunked rendering, `progress.py` (where to resume a Short). `scripts/sfx_find.py` + `sfx_files.py`: sound effects from Openverse + Earshot; `templates/plan/sound_check.py`: is every one there and heard?
- `scripts/` (Python 3 + numpy + ffmpeg):
  - `flicker.py VIDEO`: one-frame spikes and the broken-render-tab stride test (exit code 3 on a stride pattern);
  - `analyze_pacing.py VIDEO`: beats/min, % still, % fast, hard cuts, mean L\*;
  - `inkcfg.py init|show|get`: the per-machine `inkbeat.config.json` with your tool paths (never shipped);
  - `gpu_lock.py [--gentle] -- <render command>`: one render on the GPU at a time; `--gentle` keeps the PC usable
    (low CPU priority, at most 2 render tabs).

## What you need
- Node.js for the Remotion starter (`npm install` inside the copied `templates/`). WebGL renders need `--gl=angle`.
  The first render downloads Remotion's Chrome Headless Shell (~130 MB) into `node_modules/.remotion/`.
- ffmpeg on PATH (motion blur merging, muxing, loudness, contact sheets).
- Python 3 with numpy and Pillow for `scripts/` and the planner.
- A text-to-speech service with word timings if you want narrated videos (any provider; the workflow is generic).
- Music you hold a license for.

**Licenses:** see [License](#license) below: Remotion has its own terms for larger companies.

## A first prompt
```
Using the cabron-shorts skill, start a new Short from templates/, render the demo, then plan a 30 s Short from my
VO in vo/. Show me the plan, then a look-dev sheet, then build and render it with motion blur and run the QA.
Stop after each step.
```

For a target look, give Claude 5-10 frames from videos you like, for private analysis only: measure light, color and
pacing, but don't copy their characters, designs, sets or other distinctive elements. Keep the frames outside the
project and its git repo, and never ship or publish them.

## Honest note
This is a starting point, not a finished pipeline. Your taste, your characters and your channel will need their own
rules: add them on top as you review renders, the same way these were written. Design your own character family by
changing the overrides in `templates/src/inkbeat/char/`.

## License
MIT, see [LICENSE](LICENSE). Remotion is not MIT: it is free for individuals and companies of up to 3 people; larger
companies need a Remotion Company License (remotion.dev/license). This MIT license covers only this skill's own files.
Fonts in templates/public/fonts/ are under the SIL OFL 1.1. Third-party code: see THIRD_PARTY_NOTICES.md.
