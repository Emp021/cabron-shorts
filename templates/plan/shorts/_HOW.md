# How a Short's own chat works (read this, then your Short's file, then plan/ENGINE_GUIDE.md: nothing else to start)
You make ONE Short, start to finish, in your own chat. If another chat started you, it tells the user; the user may also write to you directly.
Is there a file `plan/shorts/_MINE.md`? Read it too: this project's own rules (computer, hours, channel, upload). It wins over this file.

**Work so that the chat stays small** (one chat that made 14 Shorts re-read 537,000 tokens at every step):
- `node plan/engine_guide.mjs` then read `plan/ENGINE_GUIDE.md` (about 15K tokens). It lists every move, face, prop, set and helper. Do NOT read whole engine or
  set files; open only the lines of the one thing you change (`grep -n` first, then that range).
- Print results, not logs: every command ends with `| tail -5` or a grep for what matters. Write long output to a file.
- Look at pictures once, big enough: `sheet.py pick` on the preview (5 sheets for a whole Short). After the final render `sheet.py same` compares the film with
  the preview you approved; look only at its one picture. Never open the same sheet twice.
- Save every decision with `python plan/short.py log <key> "<text>"`. If this chat ends, the next one goes on from the file.

**You look first; the user never finds a fault you could have seen.** `short.py stills` makes one large page per shot, with a view from the side of everybody who sits, lies or leans. Open EVERY page as a
picture, one at a time, and answer what you see (`python plan/eyes.py set <key> -`): neck and head joined, ON the seat and not in it, the hand really holds, nothing through hair or clothes, parts that belong together
touch, signs readable, clear without sound. Repair every fault, make the stills again. **Send the user no picture, sheet or clip before `eyes.py show <key>` says that nothing is open.** `preview` and `render` refuse.
No Short ends with a seat, bed, table or other big thing marked `solid: false`: the check is blind there and says so. A film made without `short.py render` is a draft.
While scenes still change: `short.py look <key> S05@0.3` and `short.py solid <key> --quick`; the long checks once, at the end.

**Never skipped, whatever it costs:** solid_check at 0 visible collisions; `closeups.py` at full size (hands, faces, feet); frame 0 and the cover at full size;
each moving prop really IN the hand; the sound mix numbers; flicker and pacing on the finished file.

**Every part of the skill is looked at, in every Short.** After the script: `python plan/short.py review <key>` prints all of them (moves, nature, water, models, checks ...). ALWAYS = compulsory; only the
user can leave one out. WHEN = compulsory as soon as it is true for this story, otherwise you write down why not. Answer all in one go: `python plan/parts.py set <key> -` with lines `use ID "S03: where"` / `no ID "why"`.
`plan` refuses without it; `render` refuses until what you chose is really found in the scenes. Never answer from habit: read the script beside the list, and prefer a part that says "no video has used it yet" when it fits.

**Steps** (rules in the skill `cabron-shorts`, references/autonomous-short.md; read only the section you are in)
0. Read `plan/analytics/LATEST.md` (newest numbers; plan/studio_numbers.py writes it) and `python plan/share.py list`: say in your log which finding this Short follows or tests.
1. Script (references/script-voice.md; first line: the hook-writer skill if installed, else its section "Five hooks, keep one"; **the moment somebody sends to one person: plan/shorts/_SHARE.md**, `python plan/share.py check <key>` must say ok before
   the voice is made) -> `vo/<key>/script.txt`.
   **Before the voice: three openings as clips, one chosen** (plan/shorts/_OPENINGS.md; `short.py openings <key>`, `short.py pick <key> B "why"`). User there? Send the clip and let
   the user pick; nobody there: choose yourself by the rules there and go on. The voice: `narrator_voice_id` in inkbeat.config.json, one take, at most two.
   **Then the parts review** (above): it decides what this Short is built with.
2. `vo_prep.py` -> timings; `plan/<key>_plan_src.py` -> `src/<key>/plan.gen.ts`; `python plan/batch_words.py <key>` must print no bad word.
3. Scenes with `buildShort` from src/batch/engine.tsx: copy the layout of the Short named in your file (the starter's own example: src/first, plan/first_plan_src.py). Counters and switching things take `stepped(t)`.
   **Who says it, says it:** when the voice speaks a character's own words ("where to?", "the airport"), that character's mouth speaks them:
   `const say = mouthFrom(MOUTH)` (MOUTH from ./mouth.gen, written by `short.py plan`), then `face={say(t, word("where") - 0.06, word("to") + 0.35, E_("happy"))}`.
   **Falls, dances, sneaking, drunk or scared walks: use a real recording,** not hand-made poses. `python plan/motion.py find "slip|fall"`, `get 90_17`, `make 90_17 banana --from 1 --to 4`,
   then `const slip = motionOf(BANANA)` and `rig: slip(t - T_SLIP, { speed: 1.1 })`. Give `armR` beside it (`{ ...slip(u), armR: {...} }`) and that hand holds its prop. `stay: true` = on the spot,
   `loop: [a, b]` = a walk that goes on, `mirror`, `more: 1.2` = bigger. Then `node plan/motion_check.mjs banana` (floor, sliding feet, jumps) and look at 8 pictures. Fingers and faces are not recorded.
   **Eyes live by themselves:** people glance around on their own. Set `look` / `lookY` when the eyes must be ON something (the glances then shrink), `still: true` for a stare.
   Hand-made MOVES stay right for calm things: standing, sitting, holding, talking.
   Never on a character the narrator only talks about. Plan at least one such line per Short where the story allows it, in a close or medium shot.
   **Anything in a hand: `holds`,** never a prop put at `handOf` by hand. Describe the thing once (src/inkbeat/char/hold.ts: box, cylinder, ball, ring in metres, and from which side the RIGHT hand comes;
   the left one mirrors it): `const CUP: Held = { solids: [{ cyl: [0.042, 0.052] }], hold: { from: [1, 0, 0], thumb: [0, 1, 0] }, node: <MyCup /> }`, `<Man {...w} holds={{ R: CUP }} />`.
   The fingers find their own hold and the thing can never leave the hand. Upright: `reach(w, "R", at, holdDirs(CUP.hold, "R"))`. Nine worked examples: src/holdtest/things.ts.
   **A sequel (Part 2, 3...) works alone:** by second 5 a stranger knows who this is, what is wrong and why the next thing happens. Never "as you saw".
4. `short.py stills`, `short.py solid`, fix, repeat until all is 0. `solid` also finds what flickers and what touches nothing, and draws one picture with every place
   ringed (`out/<key>_touch.jpg`). Meant to float (Z's, comic stars, a thrown thing)? `userData={{ flies: true }}` on its group, or a line with a reason in
   `plan/<key>_touch.json`: {"kind": "loose", "who": "...", "what": "", "why": "..."}. Put a held thing at `handOf(w, side)`, never at the place the hand was sent to.
   Then `short.py preview`, look at its 5 sheets once, fix.
5. Sound: cues -> sfx_find -> `short.py sound`. Music: a real track (`plan/shorts/<key>.json`).
6. Final: `short.py render` does everything and refuses while a check is missing. Look at `out/<key>_same.jpg` only if it says DIFFERENT.
7. Cover, seo.md, `plan/record.py`. Upload only if your file says the user ordered it (the skill's references/upload.md).

**Shared computer:** graphics work always behind the skill's gpu_lock.py `--poll 0.3` (short.py does it by itself); never stop other programs.
**End:** report in five lines: what the Short is, what you checked, what is weakest, what you could not judge, where the files are.
