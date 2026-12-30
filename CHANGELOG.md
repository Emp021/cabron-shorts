# Changelog

## Version 3.5 (31 December 2026)

A person can no longer go through themselves without anybody noticing, and ten ready-made poses that did it are repaired.
Picture: ["3.5"](README.md#35-hands-no-longer-vanish-inside-heads).

**New**
- **`core/ownbody.ts`**, part of `short.py solid`: an arm, hand, leg or held thing that disappears in the person's own head, hair, body or other limb; a tie, a strand of hair or a cord that dives under the skin and comes out again; hair or a hat through a wall or another person; a hand that left its sleeve. It asks "does it disappear", not "does it touch": a sleeve against the body, a chin in a collar and crossed arms are left alone.
- **Gaps in close-ups** (`core/contact.ts`): near the lens a part 1 cm beside the thing it belongs to is reported. Before, everything under 2 cm passed at any distance.

**Fixed**
- **Ten poses of `MOVES`:** cower, headInHands and facepalm put the hands inside the head, think and throw into the body, pickUp and limp an arm into the body or a leg; in crawl, sneak and jump the neck came out through the chin. A hand sent to a place on the head that these short arms cannot reach now stops on the skin, at the nearest place they do reach.
- `crawl` looks 35 degrees down now. A chest lifted higher leaves the hands hanging in the air; for a face to the lens put the lens low in front, or take `MOVES.lieFront({ look: 1 })`.

**Tested:** 8 people with planted faults (all found) and 13 correct ones (none reported), every ready-made pose on three bodies, and ten finished Shorts whose reports were looked at one by one: nearly all were real faults that every earlier check had passed. **Known limits:** wide cloth (a coat, a cape) and a hat that sits wrong on its own head are not seen. No new Short has been published with it yet.

**Updating:** copy `templates/src/inkbeat/` and `templates/plan/solid_check.mjs`, `short.py`, `parts.json`. A Short in progress may show new lines in `short.py solid`: repair the pose, do not loosen the limits. The ten poses look a little different; finished films are left alone.

## Version 3.4.2 (30 December 2026)

- **Several good recordings of one sound take turns.** Name them `sob`, `sob_2`, `sob_3` in a pick list under `vo/sfx_<name>/picks.json` and write `{"turns": ["sob"]}` into `plan/shorts/_sounds.json`: every Short starts with another one, as the whooshes do. Tested in four mixes of finished Shorts.
- The upload helper went through a whole real upload, with the Schedule click: form 28 seconds, click 4, every field right. Several videos in one go are still tested on a copy of the form only.

**Updating:** copy `templates/plan/batch_sound.py`.

## Version 3.4.1 (30 December 2026)

**Fixed**
- `plan/studio_numbers.js` and `.py` stored nothing ("no date range found") on the days when Studio's last 28 days lie inside one month: Studio then writes "Dec 2 – 29, 2026" without the second month name. Both forms are read now. Found and tested on the real Studio page.

**Updating:** copy the two files from `templates/plan/`. Nothing else changed.

## Version 3.4 (30 December 2026)

The agent looks at its own pictures before you do, and the checks say where they are blind.
Picture: ["3.4"](README.md#34-the-agent-looks-first-you-no-longer-find-the-obvious-faults).

**New**
- **`plan/eyes.py`**, part of `short.py stills`: one page per shot with a side view of everybody who sits, lies or leans, and a written answer to each. `preview` and `render` refuse while a page is open. A page that looks the same after a change keeps its answer.
- **`short.py look KEY S05@0.3`**: a quick look while you build (packs in about 10 s instead of 40). **`short.py solid KEY --quick`**: 1 to 6 minutes while scenes still change; the long check now says how far it is.
- **`plan/pace.py`** measures the preview (the plan's estimate was too low: 32 % fast promised, 41 % real) and names the shots that are too fast.
- **`plan/gpu_test.mjs`**: no graphics card = build here, check and render elsewhere. **DRAFT mark** on a film made with a plain `npx remotion render`.
- **Sign check** in `touch_check.mjs`: a sign that is covered, cut off or too small through the whole Short is reported.
- `MOVES.lieFront({ look: 1 })`, `reachW` (a hand of a lying or falling body), `sky: false` for rooms without a view, `phoneBack` (a phone turned to its owner).

**Fixed**
- `solid_check.mjs` said 0 although big things were marked `solid: false`: it now names them and does not pass. It also reports a head bent back so far that the neck comes out through the chin.
- `reach()` missed its target on lying bodies without a word; now it says so.
- Captions joined two sentences after a closing quotation mark. The book stack flickered from far away. `closeups.py` crashed on a head beside the lens, and `stills` went on without its sheets.
- The example Short follows the skill's own rules: a sign in its first shot, a living tree and grass. The guide no longer says that the comment is always pinned by hand.

**Known limits:** the page must be looked at honestly, the tool cannot see it for you. Hair and cloth going through things, and gaps between parts, are still found only by eye. The pace is shown, not enforced. Tested on finished Shorts and planted faults; no new Short has been published with it yet.

**Updating a project you already have:** replace the skill folder and copy `templates/plan/` (keep your own `plan/shorts/<key>.*`) and `templates/src/inkbeat`, `templates/src/batch`. A Short in progress needs `short.py stills KEY` and `short.py solid KEY` once more; finished films are left alone.

## Version 3.3 (28 December 2026)

Every sound of a Short is checked before it can be rendered. Measured on 13 finished Shorts with 343 planned sounds: 6 had been left out without anybody noticing (4 Shorts), 9 could not be heard over voice and music (7 Shorts).
Picture: ["3.3"](README.md#33-every-sound-is-there-and-you-can-hear-it).

- **The sound check** (`plan/sound_check.py`, runs inside `short.py sound`): FAIL when a cue has no sound or is not louder than voice + music in any band from 250 Hz up (what a phone plays); LOOK when it is hardly heard, begins late,
  is a whoosh beside its cut, or the same whoosh for the third time. `short.py render` refuses while a FAIL is open. Left on purpose: `python plan/sound_check.py KEY ok "cue@time" "why"`.
- **Whooshes:** the loudest point lands on the nearest cut (0.25 s), no longer the start of the file. `"takes": 4` in the cue list keeps up to four recordings, and they take turns.
- **Free Openverse key:** `sfx_find.py --key` (your email, one link to click). It stays in `~/.openverse.json`, outside every project. Without it everything works as before.
- **Fixed:** the guide said Openverse allows about 20 searches a minute. Without a key it is 10 a day, so the later sounds of a Short were refused one after the other. The search now stops at the limit and says so.
- **Known limits:** it measures, it does not know whether a sound is the right one. We also tried Earshot on a finished mix with three planted mistakes: under voice and music it found none, so choose by its score before the mix, and listen.
  No Short has been published with this check yet; it was tested on copies of finished ones and with 22 planted cases.

**Updating a project you already have:** replace the skill folder and copy `sound_check.py`, `mix.py`, `batch_sound.py`, `short.py` and `parts.json` from `templates/plan/`. A Short in progress then needs `short.py sound KEY` once more; finished films are left alone.

## Version 3.2 (28 December 2026)

Every part of the skill is looked at for every video. A check of 18 finished Shorts showed eight parts that none of them had used; now nothing can be skipped silently.
Picture: ["3.2"](README.md#32-nothing-is-forgotten-any-more).

- **The parts review** (`plan/parts.py`, `short.py review KEY`): all 52 parts of the skill in `plan/parts.json`, as a page: `references/parts.md`. ALWAYS = compulsory, WHEN = compulsory as soon as it is true
  for the story, built in = works by itself.
- **Two locks:** `short.py plan` refuses while a line is undecided; `short.py render` refuses while a chosen part is not found in the scenes, a check is missing or older than the scenes. `--force` does not open them;
  only the user can leave a compulsory part out (`parts.py waive`).
- It asks again when a "no" does not fit the script or the scenes, when one reason was copied for many parts, and when the skill has got a new part since.
- **New in `plan/shorts/<key>.json`:** `finding` (which number this Short follows), `hooks` (five first lines of five kinds), `loop` (what the last line returns to).
- **`parts.py report`** shows which video used what, and what nobody has used yet. **`parts.py audit`** fails when a file of the starter belongs to no part, so a later update cannot be forgotten.
- **Fixed:** the first `short.py` command in a new project stopped because the `out` folder was not there yet.
- **`core/glb.tsx`:** finished models (.glb, for example from Sculta) in one line; `buildShort({ models: [...] })` waits for them.
- **Known limits:** the tool sees that a part is in the scene code, not whether it is used well. Look at the pictures.

**Updating a project you already have:** copy `plan/parts.py`, `plan/parts.json` and the other changed files from `templates/`. Videos that were finished before need no review: `python plan/parts.py older KEY KEY2`.

## Version 3.1.1 (28 December 2026)

The upload helper works on the real YouTube Studio now. A first test there found two faults that the copy of Studio's form had hidden.

- **Tags:** Studio turns the text into tags only when the field loses the focus; the helper now leaves the field before it checks them. In 3.1 it stopped here.
- **Date:** the calendar takes a date only when its little form is submitted, not on Enter. In 3.1 the date stayed as it was, and the helper refused to go on.
- Tested on the real Studio with a private clip: everything up to the Schedule button in 13 seconds, read back correctly. The Schedule click and a batch have passed on a copy of Studio's form only.

To update: replace the skill folder; in a running project copy `templates/plan/studio_upload.js`.

## Showcase (28 December 2026)

Six published Shorts made with version 2 are now on the front page and in `showcase/README.md`: Blizzard, Hummingbird, Hair, Owl, Thoughts and Dog's Nose. Pages only; the skill itself is still 3.1.

## Version 3.1 (28 December 2026)

Uploading through YouTube Studio without waiting between steps. Picture: ["3.1"](README.md#31-uploading-without-the-waiting).

- **`plan/studio_upload.py`** checks files, texts and dates and hands the videos to Studio on your own computer. It stops on a missing file, a past date, two videos at one time,
  a Short that is already recorded, and texts YouTube would refuse.
- **`plan/studio_upload.js`** fills in the form for one Short or a batch in one tab, goes on as soon as Studio is ready, and reads every field back before and after. It does not press
  Schedule when something differs.
- **Guide:** `references/upload.md`. New optional settings in `inkbeat.config.json`: `upload_language`, `upload_category`, `upload_ai`.
- The "AI use" question stays blank unless the user has answered it. The pinned comment still comes after the video is public.
- **Known limits:** Studio in English (US) only; needs an agent that can run JavaScript in your browser. It has passed on a copy of Studio's form (two videos filled in and scheduled in 20 seconds, without the upload itself) and its read-back on the real Studio. A first full upload with it is still to come, so look at the first one before you press Schedule.

To update: replace the skill folder; in a running project copy the two files from `templates/plan/`.

## Version 3.0 (28 December 2026)

Characters move, hold things and speak like people, a Short renders about four times faster, and one tool leads through every step.
Pictures and clips: ["See version 3"](README.md#see-version-3).

### New: characters
- **Recorded human movement** (`char/motion.ts`, `src/inkbeat/mocap/`): slip, face-fall, scared, sneaking, drunk, waving hello, yawn, sit-up, startled and a dance. They play
  on any body size, keep the feet on the floor, and an arm can hold a prop while the body falls. `plan/motion.py` finds and converts about 2,400 more
  from the free CMU Motion Capture Database; `plan/motion_check.mjs` tests a clip.
- **Hands that hold anything** (`char/hold.ts`, `holds={{ R: CUP }}`): the fingers find their own grip on any object built from simple shapes. Nine examples in
  `src/holdtest/things.ts`.
- **Speaking mouths** (`char/speak.ts`, `plan/mouth.py`): lips follow the voice when a character says its own line. English spelling.
- **Living eyes:** people glance around on their own; `still: true` switches it off.
- **Husky** (`animal/Husky.tsx`, with a tail that curls over the back) and a **parka** outfit.

### New: speed
- **Fast render** (`plan/fast_render.mjs`): the exposures are added up on the graphics card and finished frames go straight to ffmpeg. Two 40 s Shorts took 16-18 minutes
  instead of about 66 on an i5-2400 with a 2 GB card. It compares itself with a real screenshot and stops when a page style would look different.
- **Measured motion blur** (`plan/blur_auto.mjs`): 2-24 exposures from how far every mesh really moves.

### New: checks
- **Touch check** (`plan/touch_check.mjs`): flickering surfaces, floating things, hands that do not reach, people standing on air. `--plant` tests it on your own Short.
- **`plan/sheet.py`**: only the frames that really differ, and a comparison of the finished film with the approved preview. **`plan/short_qa.py`**: all numbers in one go.

### New: making a Short
- **`plan/short.py`**: one command per step, and it refuses to go on while a check is missing or out of date. Guide: `references/short-tool.md`.
- **Three openings as clips** before the voice, and a **share moment** in every script (`templates/plan/shorts/`).
- **`src/batch/engine.tsx`**: the frame every new Short is built on; **`src/first/`**: a small example Short to copy.
- **`plan/engine_guide.mjs`**: everything you can use in one short list, so the agent does not read the whole source.
- **Numbers from YouTube Studio** (`plan/studio_numbers.py`), at 2 and 7 days, read-only.

### Fixed
- Colours of motion-blurred renders were read as the wrong range by players: `plan/blur_merge.py --true-color`.
- A bent body could vanish for moments in close-ups.
- A dark patch under the ear, and small cleaner hair edges.

### Updating from version 2
Replace the skill folder completely. Existing projects keep working as they are. To use the new parts in one, copy `src/inkbeat`, `src/batch` and `plan/` from
`templates/`, and make new bundles. People now have living eyes, so a re-rendered old scene looks slightly different; add `still: true` to a face to keep it.

### Known limits
- Recorded movement has no fingers and no faces. The lip shapes follow English spelling only.
- The touch check does not see light through a crack between two big parts: look at joints at full size.
- The fast render cannot draw CSS filters, masks or blend modes over the 3D picture; it says so, and the older chunk render still works.
- `plan/studio_numbers.py` needs your own signed-in browser, and stops working when YouTube changes its page.
- Tested on Windows. The new tools are written for macOS and Linux too, but have not been run there.

## Version 2.1.1 (22 December 2026)

- **Two more animals:** a Doberman and its puppy, from "Why Do Dobermans Have Pointy Ears?" (`dobie`, `dobiepup`), and new shape controls for
  any dog. The cow, dog and wolf are unchanged.
- **One more flicker and memory rule:** how to animate many droplets or sizes without running Chrome out of memory.
- **Codex:** a skill-picker entry (`agents/openai.yaml`), and a note to call the skill by name in newer versions.

## Version 2.1 (22 December 2026)

- **11 props rebuilt in full detail for close-ups** (`templates/src/inkbeat/props/hero.tsx`, `heroHome.tsx`): barrel, apple crate, fire hydrant,
  street lantern, mailbox, park bench, bookshelf, globe, house plant, desk lamp and twin-bell alarm clock. Pictures:
  ["See the difference"](README.md#see-the-difference).
- The simple versions stay for backgrounds, so existing projects look the same. The library now has 57 props.
- **When to use which:** anything within about 4 m of the camera uses its `Hero...` version (`references/sets-and-materials.md`, "The prop
  library", which also explains how to build more).
- **`hero-kit.tsx`**: bent bars, bevelled plates, smooth turned shapes and merged rivets for your own detailed props.
- **Docs:** the starter guide now lists the prop library, water and the animal kit; outdated lines in the runbook and README are corrected.

## Version 2.0.1 (22 December 2026)

- **Outdoor scenes now use the living nature by default.** The Short-making steps (`references/autonomous-short.md`, section 4) say when
  to use the new grass, trees, rocks and water near the camera, and when the simple props are enough.

## Version 2.0 (22 December 2026)

The biggest update so far: people and objects no longer pass through each other unnoticed, characters move and act with their
whole body, and the picture is checked at full size before anything is rendered.
Pictures and clips of version 1 next to version 2: ["See the difference"](README.md#see-the-difference).

### New: nothing passes through anything
- **Solidity check** (`templates/plan/solid_check.mjs`): measures the real shapes through a whole Short in about a minute and lists
  every arm, leg, car or prop that goes through something else: what, how deep, when, with a ringed picture. It is now a required step
  before every render, and `progress.py` tracks it.
- **Tools that prevent it** (`core/keepApart.ts`): `walkPath` walks around furniture, `stopAt` stops a hand at a surface, `keepOut` finds
  a free place to stand.
- **`doorBox`**: buildings with a real door opening instead of a dark panel on a solid wall.
- **Its own test** (`SolidLab`, `plan/solid_test.py`): 20 scenes with planted mistakes and correct contact.

### New: movement and acting
- **45+ whole-body moves** (`char/moves.ts`): walk, run, sneak, crawl, climb, jump, fall, kneel, sit, push, carry, think, wave and more, on a real
  skeleton with elbows and knees. Feet, hands and knees stay planted at any speed.
- **37 facial expressions** that blend into each other (`char/emotions.ts`), with tears, sweat and blinks.
- **Hands with three fingers and a thumb**, in eight shapes, instead of mittens. Arms go around the body by themselves.
- **Overlapping action** (optional): hips lead, then chest, head and arms follow, so gestures flow.

### New: worlds
- **Living nature**: real grass and trees in the wind, displaced rocks and cliffs, waterfalls, rivers, pools, mist and optional low haze.
- **46 ready props** (was 36), including house windows with a room behind the glass, leaves, cracks, manholes and drains.
- **Better surfaces**: new siding, asphalt, concrete, grass and foliage textures.
- **Hero props in Sculta** (optional): how to model a car or machine properly, with a finished car and driver in `examples/sculta-car/`.

### New: scripts and hooks
- **`references/script-voice.md`**: how the narrator talks, six kinds of hooks, writing five and keeping one, and an ending that loops back to
  the start.
- **Opening-tag rule**: the sign in the first shot adds something the voice does not say.

### Better picture and faster checks
- **Adaptive motion blur**: 2 exposures on a still frame, up to 16 on a fast move, instead of a fixed 4 that showed ghost outlines.
- **Deeper light**: rim and fill lights no longer wash out the sun's shadows, and contact shading was added.
- **Cleaner ink** on grass and leaves.
- **`plan/stills.mjs`**: all check stills from one browser, about 10 s each instead of about 26 s.
- **`plan/closeups.py`**: every head, hand and foot at full size, plus a list of cut-off heads, covered faces and floating or buried bodies.
- **`plan/lab_clip.mjs`** and **`plan/ab.py`**: short test clips, and old against new side by side.

### Changed
- **Music:** real recorded tracks only, about 10 dB under the voice. Beds composed in code are gone, and so are room tone and noise beds.
- **Narration:** every Short is narrated from the first second to the last. Picture-first openings are retired.
- **Worked example:** `examples/splash/` (a complete narrated Short) replaces `examples/outlet/`. The hamster from the old one is in
  `examples/animal/`, and the full old example is still in
  [version 1](https://github.com/Emp021/cabron-shorts/tree/98b25cec88aca278eb484cfda19444ae33400803/examples/outlet).

### Updating from version 1
1. In the skill folder: `git pull`.
2. New projects: nothing else to do, start from `templates/`.
3. A project you already started: finish it on the version it was built with. To move it over, copy `templates/src/inkbeat/`, `templates/src/lab/` and
   the new files in `templates/plan/` into it, then run the typecheck and look at every shot again. Old arm poses (`armL: [..]`) still work,
   but light, hands and textures look different.

### Known limits
- The solidity check finds the problem; you or the agent still fix the scene. It skips contact under about 3 cm, leaves and grass, and
  whatever a character is holding.
- Each new part was tested on its own scenes and on the example Shorts. No Short has been made from start to finish on 2.0 yet.

## Version 1.0 (December 2026)
The first public version of cabron-shorts: the toon look with ink outlines, the beat camera, one character family, the animal kit, 36 props, the voice, sound
and render pipeline, QA tools and the analytics loop. Works in Claude Code, Codex, OpenCode and Antigravity.
