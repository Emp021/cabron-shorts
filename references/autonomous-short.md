# Autonomous Short: from a channel link to an upload-ready Short

The exact runbook used on "How Outlets Really Work" (Dec 2026: 26.9 s, made overnight with no questions). Every
script named here is in `scripts/pipeline/` (generic) or `examples/outlet/` (the outlet Short's own files: copy them
into the project's `plan/` and `src/<short>/`, rename, then edit). Tool paths come from the machine's
`inkbeat.config.json` (project root; create it once with `python .claude/skills/cabron-shorts/scripts/inkcfg.py init`):
start every PowerShell session with `. .claude/skills/cabron-shorts/scripts/pipeline/inkcfg.ps1`, which sets `$py`,
`$earshotPy` and `$refsDir` and puts ffmpeg on `$env:PATH`. Never write a machine path into a script or doc.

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
- **Picture-first Shorts are retired (2026-12):** references must be fully narrated (section 0), so every script is a
  narration from the first second to the end with a spoken hook. Kept for the record: on outlet the reference had almost no speech, so ours has ~30 words in 4 short lines
  and long voiceless stretches carried by action, music and SFX. See "Voiceless stretches" below.
- `vo/<short>/script.txt` = exactly the spoken words.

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
- **Picture-first Shorts:** export the kept chunks (c0..cN.wav, untouched) and place each line where the picture needs
  it with `examples/outlet/plan/outlet_vo_place.py` (no stretch, no crossfade; it asserts the words equal the
  script and refuses overlaps) → `<short>_vo_placed.wav` + `<short>_timings.json`. This is the timings file the
  planner, captions and mix use. Deliver it together with `script.txt`.

## 3. Plan
- Copy `examples/outlet/plan/plan_src.py` (the project planner, newer than the template's: it supports
  `(phrase, nth, seconds)` offset anchors) and `outlet_plan_src.py`; set ACTS (the light follows the story), SHOTS,
  BEATS, TAGS, SFX, `P.TAIL` (1.6 s when a music sting follows the last word, else ~0.7).
- Run: `& $py plan/<short>_plan_src.py vo/<short>/<short>_timings.json src/<short>/plan.gen.ts` (two arguments: the
  timings FILE and the output .ts; a folder raises PermissionError, no args IndexError).
- Read the printed warnings: moves < 0.4 s apart, fast estimate (outlet: 37%), sentence starts on a beat (6/8).

## 4. Build (Remotion)
- `src/<short>/`: `Short.tsx` (camera keys, captions, actors), `sets.tsx`, `moods.ts`, character files, `plan.gen.ts`.
  Register three compositions in `src/Root.tsx`: `<Short>` (30 fps), `<Short>Sub` (4× fps/frames, motion blur) and
  `<Short>Check` (one still: `{id, u}` = setup + fraction, or `at` = seconds).
- **Camera keys are named `"word#n"`**: a key whose word or occurrence doesn't exist never fires and the shot silently
  keeps its base (outlet S05: `"do!#2"` with one "do!" → the hamster filled the frame). Check every key name against
  the timings; better, make the rig throw on unknown keys.
- A character appears only in the setups where it acts: outlet's kid rendered in every set clipped at a frame edge in
  S08; rendering it only in S01 fixed it.
- Look-dev: `powershell -ExecutionPolicy Bypass -File plan/<short>_check.ps1 -Shots "S01:0.5,S03:0.3,..."` (tsc gate +
  bundle + stills under the GPU lock), tile them into one sheet, look, fix, repeat. Outlet took 5 rounds (framing,
  captions over faces, alarm lamp readability, hamster visibility, cable glow blowout, phone orientation).

## 5. Sound
- SFX: write `vo/<short>_cues.json`, run `sfx_find.py` (audio-and-voice.md). Re-search weak or wrong picks in a second
  cue file (`<short>_cues2.json` → `vo/sfx_<short>2`) and merge the winners with `outlet_picks.py` →
  `picks_final.json` + `credits.txt`. Outlet: the first "plug" pick was someone *pulling* a plug and "hum" scored z
  1.42: both re-searched; the "scurry" retry was weaker than the first pick, so the first was kept.
- Music: an **original** bed composed in code (`outlet_music.py`, uses `sfx_mix.py` + `cave_music.py`): no licence or
  Content ID risk. Shape it to the acts: sparse tiptoe → hush until the wake-up word → groove → full groove, one step
  up at the climax → stop for the payoff → a 4-note deflating muted-brass "wah-wah" sting starting 0.02 s after the
  last word. Run: `& $py plan/<short>_music.py src/<short>/plan.gen.json vo/<short>/<short>_timings.json vo/<short>/<short>_music.wav`.
- Mix: `outlet_mix.py` (per-cue SOFT dB and PAN tables, music 14 dB under the speech with a −3 dB duck, 6 master
  passes to −14 LUFS / ≤ −1 dBTP). Outlet: speech RMS −15.6 dBFS, bed −29.6, master −14.1 LUFS, −1.6 dBTP.

## 6. Render (one GPU render at a time)
1. `npx.cmd tsc --noEmit -p .` then `npx.cmd remotion bundle src/index.ts --out-dir out/bundle`.
2. `powershell -ExecutionPolicy Bypass -File .claude/skills/cabron-shorts/scripts/pipeline/render_chunks.ps1 -Total
   <frames×4> -Size 200 -Conc 4 -Comp <Short>Sub -Dir out/<short>_chunks -Out out/<short>_sub.mp4 -MaxMin 10`
   (run in the background). It renders 200-frame chunks in a fresh browser each, skips finished chunks, and kills and
   retries a chunk that hangs past `-MaxMin` (headless Chrome hung several times on outlet; all chunks finished).
   To re-render only part, delete those chunk files and run it again.
3. Motion blur + mux: `ffmpeg -i out/<short>_sub.mp4 -i vo/<short>/<short>_mix_final.wav -vf
   "tmix=frames=4:weights='1 1 1 1',select='eq(mod(n\,4)\,3)',setpts=N/30/TB" -r 30 -c:v libx264 -crf 16 -preset slow
   -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart out/<short>.mp4`.

## 7. QA (every render; numbers from outlet)
- `flicker.py`: every spike explained (alarm flashing, the hop, intentional arcs, a dissolve), no stride pattern.
  An unexplained spike at a set change = look for coplanar faces (outlet: the headboard sat exactly on the wall:
  score 33; moved 1 cm proud → 11).
- `analyze_pacing.py`: fast 0.31, still 0.15, "hard cuts" only at whip transitions, L* 54.
- 2 fps contact sheet read **muted**: does the story read with signs alone (PLUGGED IN!, POWER, 1% / 2%)?
- A filmstrip of every camera move (clean, no jumps); 100% crops of characters (eyes, hands, the animal).
- Loudness on the final file: −13.9 LUFS, −1.6 dBTP. Frame count with ffprobe.

## 8. Cover and SEO
- Cover: `outlet_cover.py` (PIL): pick the frame with the character looking into the lens, add a small inset of the
  key object (the phone at 1%), two lines of Impact text (white then yellow) in the lower third, 1080×1920 →
  `out/<short>_cover/<short>_cover.jpg`. Render the source frames as clean stills with a props file
  `{"noCaptions":true}` (`--props=<file>`; inline JSON props break in PowerShell).
- `seo.md` (see `examples/outlet/seo_example.md`): 3 title options (curiosity, ≤ 60 chars, one emoji at most), a
  2–3 line description with 3–5 hashtags, ~15 tags, a pinned comment question; notes on music (original), SFX (CC0 /
  Earshot, credits file) and the voice licence. No real brands, nothing personal.

## 9. Deliver
`out/<short>.mp4`, the cover, `seo.md`, `vo/<short>/script.txt`, the timings JSON, `vo/sfx_<short>/credits.txt`;
the QA numbers; caveats (voice licence, what the flicker spikes are, the reference stays private).

## 10. Upload (vidIQ connector, only when the user asks)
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
5. vidIQ can't set "made for kids" or pin a comment: the user does both in YouTube Studio. The free vidIQ plan allows
   3 YouTube uploads a day.

## Voiceless stretches (picture-first Shorts: retired 2026-12, kept for reference)
- Captions: clamp each chunk to its last word's end + 0.45 s, so a caption never hangs over a silent stretch.
- Silence is carried by: a readable action every ~1 s (the camera still moves on beats), a story SFX on each action,
  the music shaped to the acts, and in-world signs. Anchor beats to word onsets plus offsets (`("Two", 1, -4.86)`).
- Hold the payoff: stop the groove for the last lines, let the sting land after the last word, `P.TAIL` 1.6 s.
- New format, performance unknown (uploaded Dec 2026): when the user reports analytics, compare swipe rate, average
  view duration and retention with the voiced Shorts before making more of this type.

## PowerShell gotchas met on this PC
- `python -c "..."` with braces or quotes breaks: write a small `.py` file instead.
- Inline JSON in `--props` breaks: write the JSON to a file with `[IO.File]::WriteAllText` (no BOM) and pass the path.
- `Set-Content -Encoding utf8` writes a BOM that breaks JSON readers: use `[IO.File]::WriteAllText` or `-Encoding ascii`.
- `Start-Process -PassThru`: read `$proc.Handle` once, or `ExitCode` comes back empty in PowerShell 5.1.
