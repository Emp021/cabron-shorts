# Autonomous Short: from a channel link to an upload-ready Short

The runbook for a whole Short. First used on "How Outlets Really Work" ("outlet" below; Dec 2026, 26.9 s, made overnight with no
questions) and updated after every Short since. Every
script named here is in `scripts/pipeline/` (generic) or `examples/splash/` (the splash Short's own files: copy them
into the project's `plan/` and `src/<short>/`, rename, then edit). Tool paths come from the machine's
`inkbeat.config.json` (project root; create it once with `python <skill>/scripts/inkcfg.py init`):
start every PowerShell session with `. <skill>/scripts/pipeline/inkcfg.ps1`, which sets `$py`,
`$earshotPy` and `$refsDir` and puts ffmpeg on `$env:PATH`. Never write a machine path into a script or doc.

**New Shorts use `plan/short.py`** ([short-tool.md](short-tool.md)): one command per step, and it refuses to go on while a check is missing.
The sections below explain each step and hold the older hand-run commands, which still work.

**Resume first.** At the start of every session, and after a crash, a restart or lost context, run
`& $py scripts/pipeline/progress.py <short>` from the project root. It detects each stage below from the files it
produces, flags a stage STALE when something it was built from changed later (new timings after the plan, a plan edit
after the render), counts finished render chunks, and prints `RESUME AT: <stage>, runbook section N`. Start there; never
redo a stage it shows done. Mark the stages that leave no file with `progress.py <short> done lookdev` (also `qa`,
`upload`), and log what the next session must not re-decide with `progress.py <short> decide "<text>"` or
`note "<text>"`. Everything lives in `plan/<short>_progress.json`.

When the user says "do everything on your own, don't ask me": no gates, no questions, decide and log each decision;
still run every check below. End with the deliverables list, the QA numbers and the honest caveats.

## 0. Pick the reference (only when the user gives a channel, not a video)
1. `& $py -I scripts/pipeline/rank_channel.py https://www.youtube.com/@<channel>/shorts $env:TEMP\chan --n 300`
2. Shortlist the top 5 Shorts high on **both** tables (all-time views and views/day), inside the user's length (20–40 s), with an
   object or mechanism idea toon 3D can build, a gag that reads muted, and no real brands, guns, crime, news or real
   people. Say why in the final message (views, age, views/day, length).
   **Only references narrated from start to end (rule since 2026-12):** a single narrator's commentary that starts in
   the first second and runs through the whole video, not character dialogue and not a picture-first Short with
   silent stretches. The one picture-first Short we made from a dialogue reference (outlet) held only 50% of the feed
   against 70-81% for every narrated one (analytics-loop.md): its opening had no spoken hook.
   Check each shortlisted Short in ranking order with step 3 and take the first that passes; if none of the 5 pass,
   shortlist the next 5. Say in the final message which ones were skipped and why.
3. Download for private analysis only, outside the project:
   `& $py -m yt_dlp -f "bv*[height<=1920]+ba/b" --merge-output-format mp4 -o "$refsDir\<name>\ref.%(ext)s" <url>`
   then `& $py -I scripts/pipeline/ref_transcribe.py <ref.mp4> $refsDir\<name>` and a 2 fps sheet of it.
   The transcriber ends with a **narration check** (speech covers >= 75% of the runtime, first word within 1.0 s, no
   silence over 2.0 s, >= 2 words/s; exit code 1 when it fails). NOT NARRATED = skip it. NARRATED = also read the
   transcript: one voice explaining or telling the story throughout, not characters talking to each other. Re-check
   a saved transcript with `ref_transcribe.py --check <transcript.json>`.
   The reference is never shipped, uploaded or copied into the project.

## 1. Script: our own take, not a copy
- Keep the reference's **idea and length**, invent everything else: characters, set, jokes, lines. Outlet: the
  reference's "how outlets work" premise became a sleepy hard-hat worker inside the wall who wakes Peanut the hamster,
  whose wheel turns a generator; the phone goes 1% → 2%; punchline "We're gonna need a bigger hamster."
- Every script is a narration from the first second to the end, with a spoken hook, ≤ ~30 s when the idea allows (the top half of
  our Shorts averages 29 s, the bottom half 41 s). What works best on this channel's numbers: a relatable POV comedy, then a
  "what if" science story; dense SFX (17 per 20 s on top, 11 below).
- **Voice, shape and hook: follow [script-voice.md](script-voice.md).** Write five first sentences, keep one, and end on a
  line that closes the loop with it.
- With the script, record all of this (it goes to the user together with the script; when working alone, log it with
  `progress.py <short> decide "<text>"`):
  - **Hook:** the one kept, and which of the six kinds it is
  - **Other hooks:** the four not used
  - **Loop:** the last sentence, and what it returns to in the first
  - **Opening tag:** the 1–3 words painted in the first shot that the voice does not say there (shorts.md, "Tag discipline")
- `vo/<short>/script.txt` = exactly the spoken words.
- **Then the parts review, compulsory:** `python plan/short.py review <short>` lists every part this skill has ([parts.md](parts.md)). Decide on each line for THIS story, with the shot or with the
  reason. It replaces remembering: a part that is not decided stops the plan, a part that was chosen and not built stops the render.

## 2. Voice-over (ElevenLabs MCP)
- Voice: the channel's own narrator if `inkbeat.config.json` has `narrator_voice_id` (a voice designed for the channel
  with `creative_design_voice` and saved; check it with `voices_list_mine`). Otherwise "Liam - Viral Short-Form
  Storyteller", voice_id `VCgLBmBjldJmfphyB8sZ` (re-check it with `creative_list_voices` if a call fails). Use one
  voice for every Short of a channel, so viewers learn to recognise it.
- Licence: check the tier with `account_get_usage`. On the Free plan there is no commercial licence: say so in every
  delivery. A paid tier (Starter and up) includes it: no warning needed.
- Credits: eleven_v4 costs ~0.5 credit per character (a 570-character script ≈ 285 credits per take). Budget for one
  Short a day: at most 2 takes per Short (`generations_count: 1` per call), ~600 credits; check the remaining credits
  first and never let the month's VO spend crowd out the other Shorts still to come.
- Generate the lines as one take; if the delivery is weak, one more take (outlet: `take_a.mp3`, `take_b.mp3`, kept the
  better one). Never repeat a generation call to "retry": each call spends credits.
- Silence cut exactly like the HF Space: `& $py -I scripts/pipeline/vo_prep.py <take.mp3> vo/<short>/script.txt
  vo/<short>/<short>_vo` → cut wav, `_timings.json`, `.txt`, `_cuts.json`.

## 3. Plan
- Use the template's `plan/plan_src.py` (it supports
  `(phrase, nth, seconds)` offset anchors) and copy `examples/splash/plan/splash_plan_src.py`; set ACTS (the light follows the story), SHOTS,
  BEATS, TAGS, SFX, `P.TAIL` (1.6 s when a music sting follows the last word, else ~0.7).
- Run: `& $py plan/<short>_plan_src.py vo/<short>/<short>_timings.json src/<short>/plan.gen.ts` (two arguments: the
  timings FILE and the output .ts; a folder raises PermissionError, no args IndexError).
- Read the printed warnings: moves < 0.4 s apart, fast estimate (outlet: 37%), sentence starts on a beat (6/8).

## 4. Build (Remotion)
- `src/<short>/`: `Short.tsx` (camera keys, captions, actors), `sets.tsx`, `moods.ts`, character files, `plan.gen.ts`.
  Register three compositions in `src/Root.tsx`: `<Short>` (30 fps), `<Short>Sub` (adaptive motion blur, render-and-qa.md) and
  `<Short>Check` (one still: `{id, u}` = setup + fraction, or `at` = seconds).
- **Camera keys are named `"word#n"`**: a key whose word or occurrence doesn't exist never fires and the shot silently
  keeps its base (outlet S05: `"do!#2"` with one "do!" → the hamster filled the frame). Check every key name against
  the timings; better, make the rig throw on unknown keys.
- A character appears only in the setups where it acts: outlet's kid rendered in every set clipped at a frame edge in
  S08; rendering it only in S01 fixed it.
- **Outdoor set = living nature** (sets-and-materials.md, "Living nature"). Everything natural within ~15 m of the camera uses `Grass`,
  `BranchTree`, `Boulder` / `Cliff` and, where the place has water, `Waterfall` / `River` / `Pool` with mist at the landing. `Tree`, `Rock`
  and `GrassTuft` are for the far background only. Put in what the story's place would really have (a street gets a lawn and trees, not a
  waterfall). Indoor sets skip this. Low haze stays off unless the shot is a cliff, a swamp or a foggy night.
- **Close props are hero props:** anything within ~4 m of the lens uses its `Hero...` version (sets-and-materials.md, "The prop library").
- **Cast every beat:** write a move (`MOVES`) and an expression (`EMOTIONS`) next to each beat in the plan before building.
- Look-dev: typecheck, then `plan/stills.mjs` with 2 stills per setup at `--scale 1`, `plan/closeups.py`, look, fix, repeat
  (render-and-qa.md, "Check stills"). Budget 3–5 rounds.
- **Solidity check (required):** `node plan/solid_check.mjs --entry src/index.ts --comp <Short> --out out/<short>_solid`, fix, repeat until
  0 visible collisions (render-and-qa.md, "The solidity check"). Do not start the render before it is clean; run it again after any
  change to a set, a pose or a path.

## 5. Sound
- SFX: write `vo/<short>_cues.json`, run `sfx_find.py` (audio-and-voice.md). Re-search weak or wrong picks in a second
  cue file (`<short>_cues2.json` → `vo/sfx_<short>2`) and merge the winners with `splash_picks.py` →
  `picks_final.json` + `credits.txt`. Outlet: the first "plug" pick was someone *pulling* a plug and "hum" scored z
  1.42: both re-searched; the "scurry" retry was weaker than the first pick, so the first was kept.
- Music: a **real track** (audio-and-voice.md, "Music"): the reference's own if Shazam finds it, else a library track in the same
  mood. Never a bed composed in code.
- Mix: `splash_mix.py` (per-cue SOFT dB and PAN tables, music ~10 dB under the speech with a −3 dB duck, 6 master
  passes to −14 LUFS / ≤ −1 dBTP). Outlet: speech RMS −15.6 dBFS, master −14.1 LUFS, −1.6 dBTP.

## 6. Render (one GPU render at a time)
Default: `python plan/short.py render <key>` (fast render, measured blur; render-and-qa.md). By hand, with the chunk render:
1. `npx.cmd tsc --noEmit -p .` then `npx.cmd remotion bundle src/index.ts --out-dir out/bundle`.
2. `powershell -ExecutionPolicy Bypass -File <skill>/scripts/pipeline/render_chunks.ps1 -Total
   <the total blur_plan.mjs prints> -Size 200 -Conc 4 -Comp <Short>Sub -Dir out/<short>_chunks -Out out/<short>_sub.mp4 -MaxMin 10`
   (run in the background). It renders 200-frame chunks in a fresh browser each, skips finished chunks, and kills and
   retries a chunk that hangs past `-MaxMin` (headless Chrome hung several times on outlet; all chunks finished).
   To re-render only part, delete those chunk files and run it again.
3. Motion blur + mux: `& $py plan/blur_merge.py out/<short>_sub.mp4 out/<short>_blur.json out/<short>_silent.mp4 --true-color`, then `ffmpeg -i
   out/<short>_silent.mp4 -i vo/<short>/<short>_mix_final.wav -c:v copy -c:a aac -b:a 256k -movflags +faststart out/<short>.mp4`.

## 7. QA (every render; numbers from outlet)
- `flicker.py`: every spike explained (alarm flashing, the hop, intentional arcs, a dissolve), no stride pattern.
  An unexplained spike at a set change = look for coplanar faces (outlet: the headboard sat exactly on the wall:
  score 33; moved 1 cm proud → 11).
- `analyze_pacing.py`: fast 0.31, still 0.15, "hard cuts" only at whip transitions, L* 54.
- 2 fps contact sheet read **muted**: does the story read with signs alone (PLUGGED IN!, POWER, 1% / 2%)?
- A filmstrip of every camera move (clean, no jumps); 100% crops of characters (eyes, hands, the animal).
- Loudness on the final file: −13.9 LUFS, −1.6 dBTP. Frame count with ffprobe.

## 8. Cover and SEO
- Cover: `splash_cover.py` (PIL): pick the frame with the character looking into the lens, add a small inset of the
  key object (the phone at 1%), two lines of Impact text (white then yellow) in the lower third, 1080×1920 →
  `out/<short>_cover/<short>_cover.jpg`. Render the source frames as clean stills with a props file
  `{"noCaptions":true}` (`--props=<file>`; inline JSON props break in PowerShell).
- `seo.md` (see `examples/splash/seo_example.md`): 3 title options (curiosity, ≤ 60 chars, one emoji at most), a
  2–3 line description with 3–5 hashtags, ~15 tags, a pinned comment question; notes on music (the track, its author and licence), SFX (CC0 /
  Earshot, credits file) and the voice licence. No real brands, nothing personal.

## 9. Deliver
`out/<short>.mp4`, the cover, `seo.md`, `vo/<short>/script.txt`, the timings JSON, `vo/sfx_<short>/credits.txt`;
the QA numbers; caveats (voice licence, what the flicker spikes are, the reference stays private).

## 10. Upload (only when the user asks; on agents without a browser tool or vidIQ the user uploads by hand)
**With a browser the agent can run JavaScript in: [upload.md](upload.md)**: everything in one go, scheduling, "not made for kids" and hidden likes too, no daily limit of a tool.
Without one, the vidIQ connector:
1. `vidiq_social_account_list` (platform YOUTUBE) → the channel's `platformAccountId` and `canPublish`. If nothing is
   listed, `vidiq_connect_youtube_channel` gives a sign-in link the user opens.
2. Video: `vidiq_video_upload` with `localFile` {path, sizeBytes, "video/mp4"} returns a resumable-upload start URL
   (storage.googleapis.com) inside a base64 blob; send the file with a POST to start the session, then 8 MB PUT
   chunks (outlet used a short PowerShell script), then call `vidiq_video_upload` with the `uploadId` until it
   returns "ready".
3. Cover: `vidiq_upload_image` with no image → `uploadUrl`; `curl -X PUT --data-binary @cover.jpg`; call again with
   the `transferId` → `imageId`.
4. `vidiq_social_post_draft_create`: title, description (`text`), tags, `privacyStatus` (the user's choice),
   `categoryId` 1 (Film & Animation), `thumbnailImageId`. Show the draft and wait for the user's yes on it, then
   `vidiq_social_post_publish`, then poll `vidiq_social_post_status` until it has a `postUrl`.
5. vidIQ can't set "made for kids" or pin a comment. [upload.md](upload.md) sets "not made for kids" in YouTube Studio by itself; the comment is posted and pinned once the
   video is public (a scheduled video takes none before), by the agent when the user approved its text, else by the user. The free vidIQ plan allows
   3 YouTube uploads a day.

## PowerShell gotchas met on this PC
- `python -c "..."` with braces or quotes breaks: write a small `.py` file instead.
- Inline JSON in `--props` breaks: write the JSON to a file with `[IO.File]::WriteAllText` (no BOM) and pass the path.
- `Set-Content -Encoding utf8` writes a BOM that breaks JSON readers: use `[IO.File]::WriteAllText` or `-Encoding ascii`.
- `Start-Process -PassThru`: read `$proc.Handle` once, or `ExitCode` comes back empty in PowerShell 5.1.
