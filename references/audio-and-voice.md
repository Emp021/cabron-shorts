# Audio and voice-over

## Voice-over (any TTS service)
- **Script file:** one `SPEAKER: text` per line, roles in capitals (letters and underscores). Write numbers as words
  ("one point five", "ten thousand"). Never change the script text silently; ask.
- **Voices:** one narrator voice per series, chosen once and kept. Shorts read faster (speed ~1.1–1.15) than long form
  (~1.0–1.05). Never clone a real person's voice. In one scene, voices must be clearly distinct.
- **Cost control:** check the quota and the cost of a full build first; samples only (~60 characters per role) until
  the user approves; then build.
- **Build once, cache per turn:** each line is its own file; a retake deletes only that turn's file and rebuilds, so
  the rest costs nothing. Join the turns, keep the **premaster** for the edit, master a copy to −14 LUFS.
- **Pronunciation:** names and product words get misread. Respell them in a per-turn pronunciation override, keep the
  script text, map the word timings back to the script spelling, and verify with a local speech-to-text pass. Check
  numbers, acronyms and units the same way.
- **Tail artifacts:** some models add a cut-off burst at a turn's end; detect and trim it in the build.
- **Timings:** if word onsets look late, re-align them to the silences before planning.
- **Secrets:** API keys live in an env file the user manages. Never open, print or copy it in a way that shows its
  content, and never ask for a key in chat.
- Keep TTS keys outside the Remotion project folder (not in its `.env`): Remotion loads that file into the render
  browser.

## Music
- One continuous bed per piece, starting at a sensible offset, about **10 dB under the speech** for Shorts (14 dB was too quiet to hear) (long-form
  edits ~20+ dB), a −3 dB duck while the voice speaks (fast attack, slow release), a 0.6 s fade at the end.
- Pick by measurement if you can't listen (length, steady level, no silent intro) and say so. Check the license of
  every track; even a licensed library track can draw an automated content claim.
- **Use only music you hold a license for**, from a library whose tracks have not drawn claims on your channel; if one
  does, drop that library.
- Blind picks are a gamble: start from beds the user has already accepted and offer alternatives as short previews.
  Match the bed's mood to the story (a serious story wants a serious bed, not generic chill).
- **Real recorded tracks only.** Beds composed in code were rejected every time, and so were room tone and noise beds. With no
  Shazam match, pick a real library track in the reference's mood; never fall back to a synth bed.
- **Given a reference video, find its music first** (`pip install shazamio`):
  1. `python -I scripts/pipeline/find_music.py <ref.mp4> <scratch>` runs Shazam over overlapping windows of the full mix, a
     voice-reduced side channel and a low-voice EQ; add `pitch` as a third argument for sped-up or re-pitched copies.
  2. `music_offsets.py <ref.mp4> <scratch>` gives each window's track and its offset in that track (where the music sits:
     a reference may have no music for its first seconds and land the drop on the key word).
  3. `music_switch.py ref.wav trackA.wav offA trackB.wav offB` shows which track plays when; two hits can be one track
     quoting another.
  4. Download the track's audio (`python -m yt_dlp -x`), place it at the same offsets, and tell the user its licence
     status: an unlicensed commercial track can draw a Content ID claim. Never ship the reference itself.
  5. Shazam can miss. Then ask the user for the track, or build an original bed that follows the acts (below).
- **A signature transition sound is identical every time:** one file, one level, one offset relative to the signature
  frame, defined in one shared place.

## SFX
- Story SFX only, on the exact word (6–8 per 20 s): a door, a pop, an impact, a click on a number, a thud, ticking. No
  whoosh on every move (popular 3D cartoon Shorts show no systematic hit on camera beats).
- **Level each cue against the voice**, not with one global gain: one-shots peak ~8 dB under the voice peak (a big
  crowd or blast ~6 dB), and cap each cue so its loudest 100 ms window is ≥ 6 dB under the speech RMS; beds (rain,
  crickets, wind) ~20 dB under the speech RMS. A sustained tone normalized by peak (a long drone or hum) is far louder
  than a click.
- **Don't default to synthesized SFX.** Sounds built from sines and noise read as cheap: in the cave Short, most of
  them scored about 0 against their own description, and the user preferred the sourced set by a wide margin. Every
  SFX and ambience bed comes from the sourcing workflow below. Synth is only a fallback (deterministic seeds, short
  fades, 48 kHz) when no candidate is found or the synth outscores them.
- Verify objectively when nobody can listen: the loudest 100 ms windows outside speech, the SFX contribution at each
  cue.

## SFX sourcing: Openverse + Earshot (every video)
Tools: **Openverse API** (search of openly licensed audio, used with CC0 = no credit needed, Freesound source; **10 searches a
day without a key, 10,000 requests with a free one:** the user runs `sfx_find.py --key` once, types their email and clicks the
link; the key stays in `~/.openverse.json`, never in the project, a chat or a repo) and
**Earshot** (github.com/Leonxlnx/earshot, MIT: renders SFX in code and listens with CLAP). Earshot is installed in its
own venv, `earshot_python` in `inkbeat.config.json` (default `~/tools/earshot/venv`; Python 3.11, `earshot[listen,mcp]`, CPU torch; models in
`~/.cache/earshot/hf`). If it's missing, reinstall there: `python -m venv`, `pip install torch --index-url
https://download.pytorch.org/whl/cpu`, then `pip install "earshot[listen,mcp] @
https://github.com/Leonxlnx/earshot/archive/refs/heads/main.zip"` (no git on this PC), then `earshot doctor --fetch`.
Keep it out of the Remotion project folder.

1. **Cue list.** From the plan, list each *distinct* sound once in `vo/<short>_cues.json` (format at the top of
   `scripts/sfx_find.py`). `desc` is plain and concrete for the listening model ("a dog sniffing", "stones knocking
   together"); `search` is 1–3 Openverse words ("dog sniffing", "stone hit"); `make` is the Earshot request; beds use
   `"kind": "texture"`. `min`/`max` = the length you want on the timeline.
2. **Optional baseline.** If the Short already has synth cues, write each one to `<out>/_synth/<cue>.wav`. It is then
   scored too, and kept when it wins (the cave tada fanfare did).
3. **Find + rank:** `$env:EARSHOT_OFFLINE='1'; & $earshotPy -I
   <skill>/scripts/sfx_find.py vo/<short>_cues.json vo/sfx_<short>` (run it in the background:
   ~1–5 min per cue on this CPU; the downloads come first). It prints the best score `z` per cue and the Earshot
   design it rendered.
4. **Check the picks, don't trust them blindly:**
   - `z ≥ 3` was a good match in the cave test; `< 1.5` is flagged WEAK: change the search words and re-run that cue
     (delete its folder).
   - Earshot's `make` often guesses when its catalogue lacks the sound: a "bat squeak" came out as a cork pop, "sniff"
     as a bear growl, "stones" as a switch click. Read the printed design; if it's off-topic, delete those
     `earshot_*.wav` before ranking.
   - Check that the pick fits the *moment*: the cave "fire catching" pick was mid-fire crackle, not a whoomp.
   - Meme/brand sounds (vine boom, Discord, Minecraft) aren't on Openverse; don't use them in these Shorts.
5. **Mix:** in the Short's mix script, after registering its cues, call `sfx_files.apply(S, "vo/sfx_<short>/picks.json")`
   (add `<skill>/scripts` to `sys.path`). Level rules stay as above. Spiky recordings get up to
   +6 dB over the peak target automatically, or crackles and clacks get buried under the music.
6. **Credits + report.** CC0 needs no credit, but list each pick (title, creator, Freesound link from `picks.json`) in
   the plan folder, and tell the user which cues are real, Earshot or synth, and which ones to check by ear. Earshot
   judges *what* a sound is, not taste: the user makes the final call.

**Re-search, then merge:** put the weak or wrong cues in a second cue file with new search words, run `sfx_find.py`
into a second folder, and merge only the winners into `picks_final.json` + `credits.txt`
(`examples/splash/plan/splash_picks.py`). Keep the first pick when the retry scores lower. Check the *action* too: a
"plug in" search returned a plug being pulled out.

Worked example: the splash Short (`examples/splash/plan/splash_cues.json`, `splash_picks.py`, `splash_mix.py`).

## Master
Two-pass `loudnorm` to **−14 LUFS integrated, −1 dBTP**, LRA ≤ 7. The picture ends ~0.7 s after the last word.

## The sound check (runs by itself in `short.py sound`)
`plan/sound_check.py` measures every placed sound against voice + music and writes `vo/<key>/sound_check.json`; `short.py render`
refuses while a FAIL is open.
- **FAIL no sound:** a cue was left out because no recording, or only a weak one, was found. Search again with other words.
- **FAIL not heard / LOOK hardly heard:** 0 / 3 dB over voice + music is the line, in the best third of an octave from 250 Hz up (a
  phone plays nothing below). Raise it (`SOFT`), move it into a pause, choose a brighter recording, or take the cue out of the plan.
- **LOOK late:** the recording begins with silence. **LOOK off the cut:** a whoosh is loudest beside its cut.
- On purpose? `python plan/sound_check.py <key> ok "<cue>@<s>" "why"`.
- It cannot hear whether a sound is the RIGHT one. Nor can Earshot in a finished mix (28 Dec 2026: 0 of 3 planted mistakes found under
  voice and music): choose by `z` before the mix, and let the user listen.

**Whooshes:** the mixer puts the loudest point of a `whoosh` / `swish` on the cut nearest to its cue (0.25 s), not the start of the file.
With `"takes": 4` in the cue list `sfx_find.py` keeps whoosh, whoosh_2, whoosh_3 ... and the Shorts take turns with them. Other sounds do the same when they are named in `{"turns": ["sob"]}` in `plan/shorts/_sounds.json`. A signature
transition is the exception: `"sound": {"over": {"whoosh": "whoosh"}}` in the Short's json keeps one file.

## The sound step of `short.py`
`python plan/short.py sound <key>` (`plan/batch_sound.py`, `plan/mix.py`) plays the plan's cues from **one library: everything `sfx_find.py` ever picked**
in this project (`vo/sfx_*/picks*.json`), so a new Short searches only for sounds it does not have yet. `plan/ENGINE_GUIDE.md` lists the names on hand.
Music, and a cue that should use another sound, are chosen in `plan/shorts/<key>.json`. `python plan/batch_sound.py <key> --check` lists every cue
with its pick, without mixing: MISSING and WEAK ones are left out of the mix, so search for them first.
