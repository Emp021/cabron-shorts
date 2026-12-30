# Render and QA

## The fast render (default)
`node plan/fast_render.mjs --serve <bundle> --comp <Short>Sub --plan out/x_blur.json --own-plan --out out/x_silent.mp4 --piece 240`,
behind gpu_lock.py; `short.py render` does all of it.
- Remotion still places every exposure; the exposures are added up on the graphics card, the layers over the picture (captions, fades,
  gradients, borders, SVG) are drawn once per change, and finished frames go straight to ffmpeg. The slow part was Chrome's screenshot
  (1-2 s a frame here against ~0.25 s for the scene).
- Measured on two 40 s Shorts on an old PC (i5-2400, 2 GB card): 16-18 minutes instead of about 66, frames 0.99 alike on average (SSIM).
- **It proves itself:** the first time a kind of layer appears in a piece it is compared with a real screenshot; if it cannot draw it the
  same, it uses the screenshot. CSS filter, clip-path, mask or transform around the 3D picture and blend modes over it stop the render with
  a message: use the chunk render below for those. `src/layertest` holds every kind.
- Finished pieces are kept: run it again to go on after a crash.
- Needs a bundle made from this version's `post/pipeline.ts`.

**Measured blur:** `node plan/blur_auto.mjs --serve <bundle> --comp <Short>Sub --out out/x_blur.json` follows every mesh on the screen (about 2
minutes) and gives each frame 2-24 exposures, 4 px apart. No list of movers to write by hand: on one Short a turning calendar page had 4
exposures and needed 17. Things that switch at once (counters, scoreboards) must take `stepped(t)` from `core/blurPlan.ts`.

## Render recipe (chunks: the fallback)
- `remotion bundle <entry> --out-dir=<bundle>` once per code change; remove a bundle dir you created that has no
  `index.html` before re-bundling (ask before deleting anything you didn't create). Bundles copy `public/` (they can
  be ~1 GB each): keep one per project and watch the disk; a full disk mid-render kills the render.
- `remotion render <bundle> <Comp> out.mp4 --gl=angle --timeout=240000 --concurrency=8 --codec=h264 --crf=16
  --pixel-format=yuv420p --muted`, then mux the master mix with ffmpeg (copy video, AAC 256k, `-movflags +faststart`).
  Don't use `-shortest` blindly when the picture is meant to outlast the audio tail.
- Tests: `remotion still` at `--scale=0.4`, concurrency ≤ 3. Render only the frames that changed.
- **Shorts' motion-blur renders go in chunks too:** `scripts/pipeline/render_chunks.ps1` (200 frames per chunk, a
  fresh browser each, skips finished chunks, a watchdog kills and retries a chunk that hangs past `-MaxMin` minutes;
  headless Chrome hung silently several times on the outlet Short). Re-render a part by deleting its chunks.
- Long films: render in chunks (e.g., 600 frames), resumable; run the flicker check after each chunk and re-render a
  flagged chunk at half concurrency.
- "Chrome ran out of memory" / validation failures = too much load or a cache leak. A heavy scene can use well over 10
  GB of RAM at high concurrency: use 6–8 and never two renders at once.

## You look first: one page per shot
`short.py stills <key>` ends with `plan/eyes.py make`: `out/<key>_stills/eyes/S01.jpg` ... holds the shot's two stills large, and beside them the same moment **from the side** for
everybody who sits, lies, kneels or leans (the lens is set square to them, a wall in between is cut away). Open every page as a picture, one at a time, never as a sheet of many. Ask:
neck, head and body joined? ON the seat, not in it? hand really holds, arm through nothing? hair and clothes? parts that belong together touch? signs readable? clear with the sound
off? Then `python plan/eyes.py set <key> -`, one line a page: `S05 ok "you sits on the beanbag, it bends under him, both feet on the rug"` or `S07 fault "..."`. It asks for what you SEE, by name;
the same words twice are refused. A page that still looks the same after a change keeps its answer. **Nothing is shown to the user before every page is answered**; `preview` and `render` refuse.

## A plain render is a draft
A film made with `npx remotion render` never met the checks: it carries the mark DRAFT, NOT CHECKED and is never delivered. Only `short.py render` takes the mark away, and only when every check is
done (`--force` keeps it). First of all the tools ask once a day whether Chrome has a graphics card (`plan/gpu_test.mjs`); without one, write and build here, check and render on another computer.

## One render on the GPU at a time
Two renders sharing the GPU lost GL state and produced dark frames. Wrap every `remotion render` / `remotion still` in
a lock: `python scripts/gpu_lock.py -- npx remotion render …`. It takes an operating-system lock on an empty lock
file, waits while another render holds it, runs the command and lets the OS release the lock when the render ends
(even after a crash). It never writes to or deletes the lock file and refuses a path that is not an empty regular
file. On macOS/Linux the render inherits the lock, so a leftover child (e.g., a stray headless Chrome) keeps it until
it exits: if a render seems to wait forever, look for one. On Windows the render runs in a kill-on-close job object,
so killing the wrapper also ends the render.

**Gentle mode (default while the user is on the computer):** add `--gentle` before the `--`:
`python scripts/gpu_lock.py --gentle -- npx remotion render …`. The render and every headless Chrome tab it opens run at
below-normal CPU priority (Windows: the whole job object; macOS/Linux: nice 10), and a `remotion render` is capped at
`--concurrency=2` (a higher value is lowered, a missing one added). Measured on a prop sheet: every chrome-headless-shell,
node and esbuild process ran BelowNormal and the frames were identical to a normal render; it is slower, roughly in
proportion to the lost tabs. `render_chunks.ps1 -Gentle` passes it through. Leave it off only for an overnight or
unattended final where speed matters and nobody is using the machine.

## Motion blur by hand (for the chunk render)
A fixed 4 exposures shows four stepped ink outlines on every whip and wastes time on held frames.
1. `const plan = planBlur({ frames, camAt, movers })` (`core/blurPlan.ts`): exposures per output frame, 2 (still) to 16 (whip),
   so neighbouring exposures land ≤ ~5 px apart (9 px tripled the thin pavement seams on a slow pan). `camAt(t)` returns `{ cam, shot }` (exposures never cross a cut); `movers(t)` lists
   world points that move by themselves (a car, a runner, a thrown thing).
2. Register `<XxxShortSub>` with `calculateMetadata` returning `durationInFrames: planTotal(plan)` and `props.plan`; draw sub-frame g at
   `subAt(plan, g).fp`, captions at `subAt(plan, g).n`.
3. `node plan/blur_plan.mjs --serve out/bundle --comp XxxShortSub --out out/xxx_blur.json` prints the total: that is `-Total` for
   render_chunks.ps1. Join, then `python plan/blur_merge.py out/xxx_sub.mp4 out/xxx_blur.json out/xxx_silent.mp4 --true-color`, then mux the mix. The
   merge stops with an error if the plan belongs to another build. `--true-color` matters: Remotion writes full-range chunks, and without it
   players crush blacks and whites and shift the colours.
4. **Never round a position or a turn** (`qn(x, 100)` on a flying drop): the exposures snap to the same few spots and ghost even
   at 16. Round only what keys a material cache (opacity, colour, geometry size).
5. A move that needs 16 on many frames is too fast to read anyway: lengthen it.

## Check stills: one browser, full size
- `node plan/stills.mjs --jobs jobs.json --out out/xxx_check --scale 1 --tabs 1` (behind gpu_lock.py): bundles once and keeps one
  browser, ~10 s per full-size still instead of ~26 s. `--no-bundle` when only the jobs changed. Never edit source during the
  bundling. Run the typecheck first: a type error costs a whole round.
- `node plan/lab_clip.mjs --jobs jobs.json --out out/lab`: a short full-size clip from the same bundle, with the seconds per frame.
  Use it for `flicker.py` on anything that moves (grass, water) and to see what a new effect costs.
- `python plan/closeups.py out/xxx_check`: every head, hand and foot cropped 1:1 on sheets, plus a list of problems: a head cut by
  the frame edge, a face in the caption band, hands or feet under the ground, bodies touching nothing (fine in a jump, a
  chair, a bush), the camera inside a head. Clear every line or say why it is right. Then look at the sheets for what geometry
  cannot tell: a hand through a door, a twisted wrist, scratchy ink.
- `python plan/ab.py old_dir new_dir out.jpg`: old and new side by side with mean L\* and the darkest 5%.

## The solidity check (required before every render)
`node plan/solid_check.mjs --entry src/index.ts --comp <Short> --out out/<short>_solid [--allow plan/<short>_touch.json]`
(use the plain 30 fps composition, not the `Sub` one; `--no-bundle --bundle <dir>` reuses a bundle).
- It measures every 3rd frame without drawing it (`core/solid.ts`): each character's bones, body and head against every triangle
  that is not theirs; people against each other; everything that moves, and library props, against the set. The report gives who, what,
  depth in cm, seconds and place, and `hit_<frame>.png` has a pink ring on it. Exit code 1 = not clean.
- **A person against themselves, hair, cloth and joints** (`core/ownbody.ts`, since 3.5): an arm, hand, leg or held thing that disappears in their
  own head, hair, body or other limb; a tie, strand or cord that dives under the skin and comes out again; hair or a hat through a wall
  or another person; a hand that left its sleeve. It asks "does it disappear", not "does it touch": a sleeve against the body, a chin in a
  collar and crossed arms are fine. Usual cure: a hand sent to a place these short arms reach (cheek, temple), `reachW`, a pole that
  points outwards.
- Fix the scene: move the prop, change the pose, route the walk (`walkPath`), stop the hand (`stopAt`), open the wall (`doorBox`).
- **Meant to touch?** Add it to `plan/<short>_touch.json` with a `why`. Match the exact shape, never only its colour: in the splash
  example `#d8342a` was the car AND the door, so a colour-only rule hid an arm in the door. A name helps:
  `<group userData={{ solid: "front door" }}>`. Usual entries: a driver inside a one-piece car shell, mud or water hitting someone, a
  machine part sliding on its own guide.
- "Hidden" lines (`--all`) cannot be seen from the camera. Fix them only if they are cheap.
- **It does not see:** contact under ~3 cm, foliage, grass, instanced meshes, wide soft things (a coat, a cape, a cushion), a hat that sits
  wrong on its own head, and custom animals (only their meshes as moving objects). Those stay on the look pages and the closeups.
- After changing `core/solid.ts`, score it on planted mistakes (all 20 must be right): `node plan/solid_check.mjs --entry
  src/lab/index.ts --comp SolidLab --every 2 --out out/lab/solid --pictures 0`, then `python plan/solid_test.py out/lab/solid/report.json`.

What it found in two shipped Shorts nobody had noticed: a man walking out through a closed wall, liquid leaving through the side of
its barrel, a splash poking out of a tank, legs inside a ledge.

## The touch check (required too)
`node plan/touch_check.mjs --serve <bundle> --comp <Short>Short --allow plan/<key>_touch.json --json out/<key>_touch.json` (part of `short.py
solid`, about a minute a Short; `python plan/touch_look.py` draws every place with a ring).
- **SAME PLACE:** two surfaces in one plane: they flicker. Move one 4 mm.
- **NOT TOUCHING:** a thing in the air beside its shelf, a hand that stops short of what it holds, a person standing on air.
- Meant to float (Z's, comic stars, something thrown)? `userData={{ flies: true }}` on its group, or a line with a `why` in the allow file.
- `--plant` puts two faults into your own Short on purpose: both must be found.
- It does not see light through a crack between two big parts: look at joints at full size.

## QA after every render
- `python plan/short_qa.py out/<key>.mp4`: loudness, length, flicker, pacing and the first second (voice and movement at once?) in one go.
- `python plan/sheet.py same final.mp4 preview.mp4 out.jpg`: is the film the one that was approved? Prints every place that differs, so
  nobody has to look at everything twice. `sheet.py pick` = the ~90 frames that really differ, big enough to judge hands and faces.
- `python scripts/flicker.py picture.mp4` → spikes + stride verdict (exit 3 = broken tab).
- `python scripts/analyze_pacing.py final.mp4` → beats/min, beats per 10 s, % still, % fast, hard cuts (ffmpeg scene >
  0.3), mean L\*. Targets for a Short: 56 ± 4 beats/min, still low (~5–20%), fast ≤ 35%, cuts ≈ 0, day L\* 50–60.
- A 2 fps contact sheet: `ffmpeg -i v.mp4 -vf "fps=2,scale=120:-1,tile=16x8:padding=2" -frames:v 1 sheet.jpg`.
  Eye-check every framing for interpenetration, empty frames, set edges, unreadable tags. Then read it **muted**.
- Loudness: `ffmpeg -i v.mp4 -af ebur128=peak=true -f null -` → −14 LUFS integrated, ≤ −1 dBTP.
- Frame count = ceil(picture_end × fps). Check with `ffprobe -count_frames`.
- Dark-frame scan for long films: `signalstats` YAVG per frame.
- **Flicker QA on a Short:** the stride test can give false positives when camera-move spikes happen to share a
  residue (a flash or a whip can trip it). Compare the spike lists between versions: a new spike at the same frames as
  a code change is real; old move spikes are not. The steady-shot "zig" measure finds nothing on a Short that never
  holds still, so rank one-frame blips instead.

## Working budget
- **One session per Short.** Every call re-reads the whole conversation; a session that built three Shorts averaged ~280K tokens
  a call. Start fresh, run progress.py, continue. Wait for a render with a background task, never with sleep loops.
- Render cheap first: stills at 0.5, then full size only for the frames you will crop.
Agents and images cost a lot: look at contact sheets rather than single frames, cap image reads per step, test at 0.4
scale, render full resolution only for the pilot and the final, and keep sub-agents few with narrow briefs (their own
files, their own bundle dir, concurrency ≤ 3, a schema result: changed / proof / remaining). Review their work
yourself at full resolution: half-scale previews hide flicker.
