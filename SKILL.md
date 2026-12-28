---
name: cabron-shorts
description: Toon-shaded 3D cartoon videos in Remotion + React Three Fiber, for vertical Shorts and calm 16:9 films. Covers beat-driven camera work, post-process ink lines, color grading, flicker hunting, deterministic multi-tab rendering, motion blur, captions, sound and QA, with a ready starter project. Use it to start or fix a 3D cartoon video in Remotion, or when a render flickers, shimmers, shows broken outlines or changes between runs.
---

# cabron-shorts: toon-shaded 3D Shorts and long-form videos in Remotion

New machine? Follow [SETUP.md](SETUP.md) first (tools, Earshot venv, ElevenLabs + vidIQ connectors, path lines to edit).

Works the same in Claude Code, Codex, OpenCode and Antigravity. `<skill>` in every command below = the folder this
SKILL.md is in (e.g. `.claude/skills/cabron-shorts` or `.agents/skills/cabron-shorts`); after
`. <skill>/scripts/pipeline/inkcfg.ps1`, PowerShell also has it as `$skill`. Connectors: ElevenLabs works through its official
plugin / hosted MCP server on all four agents; the vidIQ upload is a claude.ai connector, so on other agents the user uploads the MP4 by hand.

A field guide distilled from building 3D cartoon Shorts and long-form films in Remotion + three.js / React Three Fiber
(R3F). Every rule below came from a render that was rejected. Deeper notes live in `references/`:

- [camera-and-editing.md](references/camera-and-editing.md): the beat rig, transitions, long-form vs Short grammar,
  vertical reframing
- [look-and-ink.md](references/look-and-ink.md): grade, lights, the post-process ink outline, materials, numbers that
  worked
- [flicker-and-determinism.md](references/flicker-and-determinism.md): every flicker cause found, its fix, how to hunt
  the next one
- [render-and-qa.md](references/render-and-qa.md): render recipe, motion blur, the GPU lock, QA tools and thresholds
- [shorts.md](references/shorts.md): Shorts from scratch and Shorts cut from a long form, captions, sound-off
  readability
- [script-voice.md](references/script-voice.md): how the narrator talks, five hooks per Short, what our hooks held, the
  loop ending; read it before writing any script
- [audio-and-voice.md](references/audio-and-voice.md): voice-over workflow, music, SFX levels, loudness
- [production.md](references/production.md): plan-first workflow, gates, contracts, working with sub-agents and
  budgets, privacy
- [characters.md](references/characters.md): one character family, form shading, 3/4 heads, character ink, acting
- [analytics-loop.md](references/analytics-loop.md): record what each Short tried, pull its numbers (vidIQ),
  read the report before choosing the next format
- [sets-and-materials.md](references/sets-and-materials.md): painted textures, per-material recipes, set dressing,
  real scale, sky, sea and weather
- [short-tool.md](references/short-tool.md): **one command per step, start here for a new Short** (`plan/short.py`): three openings, the
  share moment, talking mouths, recorded movement, hands that hold anything, all checks, the fast render, Studio numbers
- [autonomous-short.md](references/autonomous-short.md): **the end-to-end runbook** (channel link → reference → script → voice-over →
  plan → build → sound → render → QA → cover + SEO), with every command and PowerShell gotchas. Follow it when asked to make a
  Short "on your own"; only fully narrated references.

`scripts/` (Python 3 + numpy + ffmpeg, paths as arguments): `flicker.py` (one-frame spikes + broken-tab stride test),
`analyze_pacing.py` (beats/min, % still, % fast, hard cuts, mean L*), `gpu_lock.py` (one render on the GPU at a time; `--gentle` = low priority, 2 tabs, so the PC stays usable),
`sfx_find.py` (finds and ranks every SFX: Openverse CC0 + Earshot, run with the Earshot venv) and `sfx_files.py`
(plugs the picks into the mix). `scripts/pipeline/`: `rank_channel.py` (ranks a channel's Shorts by views and
views/day), `ref_transcribe.py`, `vo_prep.py` (the HF-Space silence cut + word timings + txt) and `render_chunks.ps1`
(resumable chunked render with a hang watchdog), `progress.py` (which runbook stages are done, stale or partial, and where
to resume).

`templates/src/first/`: a small example Short on the newest way of working; copy its layout. `examples/splash/`: the full source of an
older shipped Short (narration, planner, scenes, cues, mix, cover, SEO); see its README.

## Every video starts with the parts review (compulsory)
Go through EVERY part of this skill before you build: `python plan/short.py review <key>` (the list: [parts.md](references/parts.md)). ALWAYS = in every video. WHEN = used as soon
as the story has that thing; if not, write down why. Only the user can leave a compulsory part out. `short.py plan` and `render` refuse until every line is decided and the
chosen parts are found in the scenes. Without `short.py` (long form, own scripts): `plan/parts.py`. A new part of the skill gets a line in `plan/parts.json`.

## 0. Start every new project from `templates/`
`templates/` is a Remotion 4 starter with the whole look already wired. For a new project:
1. Copy the contents of `templates/` into the new project folder and run `npm install` (the one install this skill
   asks for; on the first render Remotion itself also downloads its Chrome Headless Shell, ~130 MB).
2. Render the demo still first: `npx remotion still src/index.ts Demo out/demo.jpg --scale=0.5 --gl=angle
   --timeout=240000`. Look at the `DemoHero`, `DemoWide` and `Demo-<mood>` compositions before building a set, so you
   know the baseline.
3. Build on it; don't rebuild what is there:
   - the post chain (ink, grade, bloom, DOF), toon and painted materials, moods (day, dusk, night, cold, lamp,
     golden), per-character cast lights and the shadow PCF patch;
   - the beat camera rig (`aim`, `poseAt`, shot presets in `core/shots.ts`);
   - IK (`solveArm`, `handWorld`, `holdInFront`, `reachRig`) for props held in the hand;
   - all-white captions; a thick-liquid material (`core/liquid.tsx`);
   - **living nature:** real grass and trees in the wind, displaced rock and cliffs, running water, mist, optional low haze
     (`lab/Nature.tsx`; sets-and-materials.md, "Living nature");
   - adaptive motion blur (`core/blurPlan.ts`, `plan/blur_merge.py`; render-and-qa.md); the word-anchored planner
     `plan/plan_src.py`; `plan/stills.mjs` (all check stills from one browser) and `plan/closeups.py` (every head, hand and
     foot at full size); `plan/solid_check.mjs` (finds everything that passes through something else) and `core/keepApart.ts`;
   - **movement and acting:** `char/moves.ts` (45+ moves), `char/emotions.ts` (37 expressions that blend), **recorded human movement**
     (`char/motion.ts`, 10 clips, 2,400 more to fetch) for falls, dances, sneaking; eyes that live; characters.md, "Movement";
   - **hands that hold anything** (`char/hold.ts`, `holds={{ R: CUP }}`) and **mouths that speak their line** (`char/speak.ts`);
   - a finished character system, `src/inkbeat/char/Character3D.tsx`, with one default family (`char/family.ts`: every
     proportion, palette and face-style number) and three example characters (`char/cast.ts`: an adult, a kid, an
     elder). Design your own cast by changing the overrides; keep every character of a film in one family
     (characters.md). `DemoCast` shows the three in one light.

For a target look: 5-10 frames from videos you like, to measure light, color and pacing only. Never copy their characters or sets, never ship the frames.

## 1. Two grammars: pick the right one
**Shorts (vertical), the viral 3D cartoon cadence** (measured on a sample of popular 3D cartoon Shorts):
- **There are no cuts, there are camera beats.** About **56 beats/min** (range 45–66), a new framing every ~0.86 s,
  hard cuts ≈ 0 per video. The move *is* the transition: dolly, orbit, crane, whip, push-through, dissolve for time
  jumps.
- **The camera is never still:** ~5% still frames, ~34% fast-motion frames. Between moves the camera keeps drifting at
  about a third of peak speed. Moves last ~19 frames with a symmetric ease-in-out and start ~6 frames before their
  word.
- Pushes in outnumber pulls out about 2:1. Small rolls inside orbits. Shake only on a comic impact.
- The key object is on screen in the first 2 s. The pace is fastest in the first 40% and ~25% calmer for the payoff;
  the explanation gets the longest, calmest holds.
- **Sentence starts land on a beat** (~68%). Moves follow clauses, not every word.

**Long form (16:9), a calm film:** the Shorts cadence on a long film reads as cheap and tiring.
- **Hold each framing ~3–6 s** (inserts such as a clock, phone or calendar ≥ 2 s), cut with classic coverage (master →
  medium → close, reverses, keep the 180° line). No orbits, swings, whips, hand-held drift, decorative moves, or
  inserts that cut away and straight back.
- **A few zooms:** a slow eased push across a whole hold on about 1 framing in 3, 0.06–0.14 of the lens-to-subject
  distance.
- **No burned-in captions** in long form (ship an SRT). Held frames are perfectly still (drift 0): see section 5.

## 2. Plan first, never type a time
- Get word timings for the final voice-over (TTS alignment or forced alignment). Write a small `plan_src.py` that
  anchors every setup and beat to `(turn, "phrase", occurrence)` and generates `plan.json` + the TS module your
  composition imports (the starter `plan/plan_src.py` does this for shots, captions and tags; add beats and a readable
  `PLAN.md` as you grow it). To move a beat, edit the source and re-run.
- Print the stats every run: beats/min, longest holds and where, hard cuts, sentence starts on a beat, an estimate of
  fast-motion share. **Targets for Shorts: 56 ± 4 beats/min, ≤ 35% fast frames, ≈ 0 hard cuts.** Planning ~10% more
  beats than the target helps: small moves on flat frames don't register on the analyzer.
- Light follows the acts: give every act its own light and palette (dusk, night, a cold interior, or a golden payoff).
- Put sound-off tags in the plan (section 7). Work in gates: plan → STOP → look-dev stills → STOP → pilot/Short →
  STOP.

## 3. Look: crisp, not milky
Haze, wide bloom, heavy depth of field, grain and lifted blacks read as cheap. Target:
- a clear key light with definite shadows; heads with a lit and a shadow side (never flat white);
- a saturated clean palette per act; bloom only on practical light cores; mild DOF; **no grain**;
- bright day frames, **mean L\* ≈ 50–60 with the darkest 5% at L\* 10–22** (shadows must have weight; `plan/ab.py` prints
  both); slightly lifted, tinted blacks are fine for a Short, true black ink on top;
- **premium pass**: stronger key and rim, less ambient, a fresnel rim term in the toon material, soft halation on
  highlights; outdoors, aerial haze and sun rays **in the distance only** (haze on the subject washed the opening
  out). Eye-check the first second after every light change.
- **Glow grade + shadow floor (on by default for new films):** in the mood set `grade.glowKeep: 1`, `grade.violet:
  1–1.2`, `grade.lift: "#0c0814"` and `toon.bump: 1`. Glow then keeps its colour (an oven stays orange), blacks get a
  soft violet floor (`grade.floor`, default #8c6ad8) without the plum wash, and every painted map catches the light as
  relief. Without glowKeep, unlit colors > 1.0 burn to cream: keep cores ≤ 1.0–1.2. With it, cores of 1.5–2.5 in an
  orange/yellow hue bloom in colour (pure red cores still whiten toward salmon: pick #ff7c16, not #ff5a14). Recipe
  and numbers: look-and-ink.md, "Glow grade and shadow floor".
- **Hero props get their own painted map** (`toonMaterial({ map, bump })`): a crust, a label, a dial. The generic tiles
  stay on the set (sets-and-materials.md, "Relief and hero-prop maps").
- **Ink outlines in post**, not inverted hulls on everything: depth + normal + object-id edges; ink ≥ 2.5% of the
  frame, colored per mood, never neutral black. Characters get heavier ink than the set. Settings in look-and-ink.md.
- Warm against cool in every frame, no monochrome washes, no stacked shade tints; shadows colored, never gray; night
  is luminous ultramarine, not murky (numbers in look-and-ink.md).
- Painted textures (texture energy ≥ 0.45, but flat surfaces quiet so they don't read as dirt), ≥ 12 props in every
  framing, real scale, toy-like props (sets-and-materials.md).
- Characters: one written-down character family, lit and shadow side, 3/4 heads, always acting, never a real person's
  likeness (characters.md). **Pick a move and an expression for every beat** from `MOVES` and `EMOTIONS`; a character that
  only stands and turns its head reads as a doll.
- **Props: dress from the prop library first** (`src/inkbeat/props/`: 57 real-scale props on painted maps with relief,
  seeded variation, 11 of them detailed `Hero...` versions for anything within ~4 m of the lens; new props join its catalogue and pass the prop sheet; sets-and-materials.md, "The prop library").
- **Vehicles, machines, appliances near the lens** are modelled in Sculta, not stacked from boxes: `<Model file look />` (`core/glb.tsx`; sets-and-materials.md).
- **Animals: start from the animal kit** (`plan/animal/` + `src/inkbeat/animal/`: cow, dog, wolf, Doberman and its puppy, husky; new species from a
  species file), and pass its turnaround + walk check before any shot (characters.md, "Animals").

## 4. Physical plausibility (check every framing)
- **Nothing passes through anything: `plan/solid_check.mjs` is required on every Short before the render.** WebGL draws surfaces and
  does not know they are solid, so a person can walk through a wall without an error. The check measures the real shapes through
  the whole Short (~1 min) and lists what goes through what, how deep and when, with a ringed picture. Fix every line, or list it
  with a reason if it is meant (render-and-qa.md, "The solidity check"). It has to end at 0 visible collisions.
- **Prevent it while building** (`core/keepApart.ts`): `walkPath` walks around furniture, `stopAt` stops a hand at a surface,
  `keepOut` finds a free place to stand. A house someone walks out of is a `doorBox` with a real opening, never a dark panel on a
  solid wall.
- Hands and arms vs blankets, tables, laptops, books, mugs; doors vs heads; bodies vs beds, walls, chairs; walks go
  through open doorways. If a pose can't avoid it, change the pose, blocking, prop size or framing.
- Props at real scale (a book ≈ 0.6 × head width), held IN the hand with two-bone IK to a world target, never
  floating.
- A floating UI panel is anchored to something (a desk, a wall, a prop); never alone in the air.
- Signs and labels are mounted ON clear wall (a board 1 cm proud of the wall, the label 4 mm proud of the board),
  never over a window, never a bare plane floating in front of a facade.
- Shoulders are round and sloped: arms grow out of a shoulder cap, never out of the corners of a flat-topped torso
  (no horizontal "T" ledge). Hands have three fingers and a thumb (`HandShape`), never balls or mittens; a hanging hand shows its back, not its thin
  edge (edge-on it reads as a dark ink blob). Held props stay upright (a mug is never on its side, a book shows its
  cover) and the hand stays visible on the prop's edge. Zoom-check shoulders and hands at full resolution.
- Named actions are shown and readable: if the voice says someone lifts, opens or climbs something, show the whole
  action.
- The camera is never inside geometry (check the whole move, not only the keys), never above a missing ceiling, never
  beyond a set edge (an interior must never show sky). Nothing sits where a character's head overhangs its shoulders.
- Moves between distant framings must stay framed the whole way (no empty sky mid-move): pan from one position or
  route the move past something.

## 5. Flicker: the causes found, and the rule behind each fix
1. **Per-tab state.** Remotion renders with several browser tabs; any three.js state initialized once per tab differs
   between tabs. **Every frame must be a pure function of the frame number**: no `Math.random`, `Date`,
   `performance.now`, no one-time-initialized objects whose state changes later, no caches keyed by `Object3D.id`,
   nothing mutated only on some frames. Example: a shadow camera whose projection was computed once → recompute and
   call `updateProjectionMatrix()` every render.
2. **GPU overload.** Three renders in parallel × concurrency 8 lost GL state: every 8th frame went dark. **One render
   on the GPU at a time** (a lock, see render-and-qa.md); concurrency ≤ 8 for finals, ≤ 3 for tests.
3. **Camera drift** makes screen-space ink and bloom crawl on fine detail → long-form held frames are perfectly still;
   Shorts move but use motion blur.
4. **Dotted ink**: double-sided wavy planes (curtains) → one flat normal per double-sided mesh in the normal pass;
   object boundaries → object-id edges; sub-pixel sticks → skip ink below a projected thickness; grazing planes → turn
   off the one-sided depth-jump test; animated grain or ink wobble → 0.
5. **Z-fighting**: coplanar overlapping boxes (wall corners from two boxes sharing a face, ground slabs whose tops
   meet) → offset ≥ 1 cm, start the second wall behind the first; decals ≥ 3–4 mm proud; live mirrors off when unused.
   Bars and frames must only touch, never overlap (overlaps inked a flickering black blob).
6. **Shadow crawl**: snap the shadow box to whole shadow texels and quantize its size; patch three's screen-locked PCF
   dither (it crawls under any camera move).
7. **Memory**: a per-object material cache grew every shot → the browser ran out of memory. Bound every cache.
8. **Strobing**: fast periodic motion (anything cycling at ~4 Hz) and very fast lens moves read as flicker even with
   motion blur: cycles ≤ ~2 Hz, big moves ≥ ~0.85 s.
Hunt the next one with `scripts/flicker.py`, then crop the region over 3 frames (flicker-and-determinism.md).

## 6. Render and QA (summary; recipe in render-and-qa.md)
- WebGL in headless Chrome: `--gl=angle`, a long `--timeout` (240 s), one render process, one bundle per project
  (bundles copy `public/`: clean up old ones you created, watch the disk).
- **Motion blur on every Short, adaptive and measured:** `plan/blur_auto.mjs` measures how far every mesh really moves on screen (2-24
  exposures a frame). Things that switch (counters, pages) take `stepped(t)`, or the digits pile up.
- **Render with `plan/fast_render.mjs`** (run by `short.py render`): the same picture in about a quarter of the time; the old chunk
  render stays as the fallback (render-and-qa.md, "The fast render").
- **Look at full size, not only at sheets:** `plan/stills.mjs` + `plan/closeups.py` on 2 stills per setup. It crops every
  head, hand and foot 1:1 and lists cut heads, faces under captions, buried or floating bodies. Small sheets hid all of
  these in shipped Shorts.
- **`plan/solid_check.mjs` and `plan/touch_check.mjs` before every render** (`short.py solid`): nothing passes through anything, nothing
  flickers, nothing floats, every hand reaches its thing. Both end at 0.
- QA on every render: `flicker.py` (spikes from whips or lightning are fine; trace the rest), `analyze_pacing.py`
  (beats/min, % still, % fast, cuts, L\*), a 2 fps contact sheet eye-checked for interpenetration and empty frames,
  loudness, and a **muted** read of the sheet: does the story read without sound?

## 7. Shorts specifics (more in shorts.md)
- **Captions:** 1–2 lowercase words, swapped exactly on word onsets (2 frames early), no pop or scale, centered at
  **70% height**, a heavy geometric sans, **≥ 90 px at 1080 wide**, a heavy dark outline, every word white (an accent
  color is optional). Spoken punctuation kept.
- **Sound-off readability:** viewers scroll muted. Put the story in the picture with 1–3 word tags painted on the key
  objects (a year, a price, a label), bold, large, high contrast, **unlit** so the light can't wash them out.
- **Vertical framing:** subject in the upper part (faces at 30–45% height) so captions at 70% never cover faces.
- **Zoom levels:** the push inside a hold ~3%/s, on a set change ~12% (7% or 30% read as too busy).
- The picture ends ~0.7 s after the last word.

## 8. Audio (more in audio-and-voice.md)
- **Music: a real recorded track, clearly audible (~10 dB under the speech in a Short, ~20 dB in long form)**, a −3 dB duck
  under the voice, faded at the end. Never a synth bed composed in code, never room tone or noise beds: both were rejected.
- Story SFX on the exact word, 6–8 per 20 s, **each leveled against the voice** (peak ~8 dB under the voice peak, the
  loudest 100 ms ≥ 6 dB under the speech RMS); one global SFX gain lets transients and sustained tones jump out.
- **Source every SFX with Openverse + Earshot; this is required on every video.** Hand-synthesized SFX (sines + noise)
  scored ~0 on "does it sound like the thing" and the user rejected them: in the cave A/B test the real/Earshot set
  was "way better". For each distinct sound, write a `cues.json` entry (description, Openverse search words, Earshot
  request), run `scripts/sfx_find.py` (real CC0 recordings + Earshot takes, ranked by Earshot's listening model,
  trimmed at the attack) and plug the picks into the mix with `scripts/sfx_files.py`. Synth only as a fallback when
  it scores higher or nothing is found. Full steps in audio-and-voice.md, "SFX sourcing".
- Two-pass loudnorm to −14 LUFS, −1 dBTP. Never overlap-crossfade cut VO segments (it shortens audio, captions drift).
- Check licenses of every music track you ship; a library track can still draw a content claim.

## 9. Production habits that saved the most time
- **No machine paths in code or docs:** tool paths live in the project's `inkbeat.config.json` (`scripts/inkcfg.py
  init` writes it); PowerShell scripts dot-source `scripts/pipeline/inkcfg.ps1` for `$py`, `$earshotPy`, `$refsDir`
  and ffmpeg on PATH. Never ship that file.
- **Resume, don't redo:** run `scripts/pipeline/progress.py <short>` at the start of every session; it says which
  runbook stages are done, stale or partial and where to resume, and keeps the decisions log (autonomous-short.md).
- **Close the loop:** add every published Short to `plan/analytics/shorts.json` (`plan/record.py`); `plan/studio_numbers.py` reads its
  numbers at 2 and 7 days from YouTube Studio; read `LATEST.md` before planning the next one (analytics-loop.md).
- **Upload, only when ordered:** `plan/studio_upload.py` + `.js` fill in YouTube Studio in one go and read it back (references/upload.md).
- **One chat per Short:** `short.py new <key>` writes its file and log; read `plan/ENGINE_GUIDE.md` instead of the source files.
- **Three openings and one share moment before the voice** (`plan/shorts/_OPENINGS.md`, `_SHARE.md`).
- A pilot (~80 s or the first 15 s of a Short) under the new rules, shown before rolling out.
- Shared sets change only additively: a new variant flag that defaults to the old behavior.
- A typecheck gate before every bundle (one syntax error in an auto-loaded module breaks everyone's bundle).
- Sub-agents burn budget fast: default to none, at most 2–3; at most 3 images per step.
- If asked to work autonomously, don't stop for gates. Confirm a defect still exists before fixing it. For a whole
  Short from a channel or video link, follow references/autonomous-short.md step by step.
- Camera keys named after words fire only if that word and occurrence exist; furniture against a wall sits ≥ 1 cm
  proud of it; a character renders only in the setups where it acts; captions end 0.45 s after their last word.
- Nothing from the maker's computer or identity in anything published (paths, user names, emails, dates); no real
  brands or logos (production.md).
