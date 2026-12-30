# Characters

## One character family, written down
- **Pick one character family and fix its rules before you build anyone:** proportions (head-to-body ratio, limb
  length and thickness), outfit logic, face layout and expression set, hair and hat rules, the palette. Write them in
  a short spec with numbers and keep every character in that family. A series reads as one world only when the whole
  cast follows one spec.
- Build characters as **real 3D meshes lit by the scene**, never 2D billboards turned to the camera.
- Don't fake a close-up by inflating a head: a wider lens closer to the face gives the cartoon size and keeps the
  proportions.
- Measure your design against reference frames (head width as a fraction of height, heads per body) and correct it
  until it matches; plain primitives (a perfect sphere on a plain box) read cheap; give heads and bodies a designed
  shape.
- The templates ship one finished family (`templates/src/inkbeat/char/family.ts`) and three example characters
  (`char/cast.ts`). Change the family numbers to make your own family, or the per-character overrides to make
  characters inside it.

## The shipped family
- **Proportions (h = soles to skull top):** an egg head 0.27 h wide (half-width 0.135 h), crown radius 1.06 and jaw
  radius 1.2 half-widths, depth 0.94; a superellipse crown (exponent 2.35) easing to a defined chin (1.82), a 22% jaw
  taper, fuller cheeks, a seeded wobble and a 2–5° hand-made roll; small ears.
- **Torso as wide as the head or wider** (0.28 h wide, 0.29 h tall, depth 0.72 of the width): `block` (broad
  shoulders, squarer cross-section), `barrel` or `pear`; a short skin neck between torso and chin.
- **Two-tone limbs:** sleeves in the top color (radius 0.026 → 0.021 h), pants in the bottom color (0.034 → 0.027 h),
  upper arm 0.125 h, forearm 0.112 h, the arm plane turned 9° forward; cuffs and pant hems; skin hands (radius 0.036 h) with
  three real fingers and a thumb; sneakers or dress shoes (`look.shoe`) with a sole and laces.
- **Face (drawn decal):** oval eyes with a highlight and a curved upper lid line, thick arched brows in a darker hair
  color, a hook or button nose, a mouth with a lip line and corner creases, cheek blush; optional lash flick, smile
  lines, mustache, beard, glasses (a mesh). Expressions: eyes (open, wide, half, closed, squint, angry), mouths
  (smile, grin, open, yell, flat, frown, o, smirk), brows (neutral, raised, worried, angry, none), look, blink, flush,
  sweat.
- **Palette:** a warm, real skin range (six tones), hair from black to snow, outfit colors as top / inner / bottom /
  shoes / accent. Outfits: shirt, vest, jacket, sweater, apron, overalls, parka, each with seams, stitching, pockets and
  buttons. Hats: cap, flat cap, beanie, sun hat.
- **Kids:** head scale 1.25–1.35, a barrel torso, arm length ~0.8, thinner limbs; the legs come out shorter by
  themselves because the head takes more of the height. **Elders:** a pear torso, a 6–12° stoop at the hips (the head
  lifts back so the face still reads), gray or silver hair, glasses, smile lines.
- **Overrides per character:** `build` (headScale, torso, torsoWidth, torsoDepth, torsoHeight, limb, armLength, hand,
  stoop, neck) and `look` (skin, outfit, colors, hair, hairColor, hat, hatColor, hatBand, glasses, mustache, beard,
  ears, face style, seed). Pass the same `build` and `height` to `core/ik.ts`.

## Movement: use the library, never hand-type joint angles
The first engine only had stand, walk, sit and lean, with bent-tube limbs; every Short looked stiff and arms twisted.
Now `pose={{ rig: MOVES.run(ph) }}` drives the whole body (pelvis, spine, shoulders, head, two-bone arms and legs with real
elbows and knees), and old `armL: [..]` poses still work.
- **Travel:** walk, run, sneak, march, tired, limp, waddle, tiptoe, crawl, climb, swim. The argument is a PHASE. Get it from
  the distance covered: `gaitPhase("run", metres, height, build)`, so feet, hands and knees stay planted at any speed.
  Check `gaitRate(...)` ≤ ~2.5 cycles/s; faster strobes: shorten the path or pick a faster gait. A crawl runs at ~1.3 m/s. It looks 35 degrees down: a higher chest leaves the hands in the air.
- **Standing:** stand, handsOnHips, armsCrossed, think, point, wave, shrug, facepalm, headInHands, fistShake, cheer, surrender,
  cower, drenched, startled, flourish, dance.
- **Low and seated:** crouch, kneel, kneelBoth, beg, sit, sitFloor, pickUp, drive, lieBack, lieFront.
- **Action (argument 0..1 through the move):** jump, throw, kick, punch, trip, flail; push, pull, carry.
- **Between poses:** `act(t, [[0, MOVES.stand()], [0.8, MOVES.point()], ...])` eases with a small overshoot (`springy`);
  `layer(base, over)` puts an arm action on a walk; `alive(rig, t)` adds breathing and weight shifts to holds.
- **Overlapping action (give it to every hand-made move the viewer watches, 0.4-0.7; without the number it is off):** `act(t, keys, 1)` lets the hips lead and the chest, head, arms and hands
  arrive 0.04-0.14 s later, so a gesture flows instead of every part stopping at once. Use 0.5-1 on standing gestures, 0.5
  at most when the character ends lying face down (a palm dipped 2.9 cm under the floor at 1, 0 at 0.5). Measured on crawl,
  kneel, crouch, sit and pick up: no extra floor contact error. Leave it at 0 when a hand must land exactly on a word.
- **Kneeling and crawling:** give the leg `kneeAt` (the knee's distance ahead of its hip). The solver lowers the hips until the knee
  touches and lays the shin back. Knees placed by the ankle hovered 6-11 cm, invisible on a small sheet. After adding a low move,
  run `plan/contact.ts` (numbers in seconds, no render): planted palms, knees and soles within ~2 cm of 0.
- **Arms go around the body by themselves:** the elbow swings to the clearest side, so a hand can cross the chest or reach the
  face without passing through. Touch targets (`touch: "chin"`, `"hip"`, `"brow"`...) put the hand ON the body.
- **Hands:** `shape` = relaxed, open, flat, fist, point, grip, thumb, pinch. A held prop needs `grip` or `pinch`.
- Bend the whole body on a strong beat: anticipation (dip) → action → overshoot → settle. A gesture with the arm only is
  weak at phone size.
- **New move:** add it to `moves.ts` in leg lengths and arm lengths, render it on the `Poses` lab sheet from side and 3/4 at
  3+ phases, and look at every one at full size before using it.

### Walking and reaching without passing through things
`core/keepApart.ts` works on `Block`s, the solid things of the set (a box `w` x `d` with a `yaw`, or `round`; `y0`-`y1` high):
```tsx
const BLOCKS: Block[] = [{ x: 0, z: 0, w: 1.3, d: 0.8, y1: 0.8, what: "the table" }];
const path = walkPath([[-2, 0, 0], [2, 0, 0]], BLOCKS);      // around the table, corners rounded
const { p, yaw } = path.at(metres);                          // drive the gait from the same metres: gaitPhase("walk", metres, height, build)
const hand = stopAt(shoulder, target, BLOCKS, 0.06);         // then reachRig({ target: hand, ... })
```
A walking adult needs `BODY_R` 0.42 m to each side because the arms swing out to 0.37 m (tiptoe: pass `r: 0.48`). `walkPath` throws when a
stop is inside a block or no way through exists: fix the blocking of the scene, do not lower `r`.

### Real recorded movement (falls, dances, sneaking, drunk or scared walks)
Hand-made poses read as poses; a fall needs weight. `char/motion.ts` plays studio recordings of real people on our characters:
`const slip = motionOf(BANANA)`, then `rig: slip(t - T_SLIP, { speed: 1.1 })`.
- Shipped (`src/inkbeat/mocap/`): banana, facefall, scared, sneaky, drunk, hello, yawn, situp, startled, chicken (a dance).
- 2,400 more: `python plan/motion.py find "slip|fall"`, `get 90_17`, `make 90_17 banana --from 1 --to 4` (CMU Motion Capture Database, free
  for commercial use; THIRD_PARTY_NOTICES.md). Then `node plan/motion_check.mjs banana` (floor, sliding feet, jumps) and look at 8 pictures.
- `stay: true` = on the spot; `loop: [a, b]` = a walk that goes on; `mirror`; `more: 1.2` = bigger. A `reach()` or `armR` laid over it keeps
  a prop in the hand while the body falls. Fingers and faces are not recorded.
- `MOVES` stay right for calm things: standing, sitting, holding, talking.

### A hand that holds anything
Never park a prop at the hand by eye. Describe the thing once (boxes, cylinders, balls, rings in metres, and from which side the RIGHT hand comes;
the left one mirrors it): `const CUP: Held = { solids: [{ cyl: [0.042, 0.052] }], hold: { from: [1, 0, 0], thumb: [0, 1, 0] }, node: <MyCup /> }`,
then `<Man {...w} holds={{ R: CUP }} />`. The palm moves in until it touches, every finger closes until it lies on the thing, the thumb looks for the
place opposite, and the thing hangs on the hand, so it cannot drift out. Upright: `reach(w, "R", at, holdDirs(CUP.hold, "R"))`. Nine worked
examples, cup to photo: `src/holdtest/things.ts`; a phone turned to its owner is held low (`phoneBack`), or the forearm runs through its lower end.
**Lying on the front with the face to the lens:** `MOVES.lieFront({ look: 1 })` lifts the chest; never bend only the head up, the neck comes out through the chin (solid_check reports more than 45 degrees).
**A hand of a body that lies, falls or hangs:** `reachW` (target, palm, fingers, pole in the world); `reach` lands somewhere else there and says so. **`R` is the hand on the +x side:** on somebody who faces the camera it is the one on the right
of the picture. A target on the other side drags the arm through the chest.

### Who says it, says it
When the voice speaks a character's own words, that character's mouth speaks them. `plan/mouth.py` turns the finished voice and its word times into
`src/<key>/mouth.gen.ts` (run by `short.py plan`); `const say = mouthFrom(MOUTH)`, then `face={say(t, word("where") - 0.06, word("to") + 0.35, E_("happy"))}`.
Only in close and medium shots, never on somebody the narrator only talks about. The lip shapes follow English spelling.

### Living eyes
People glance around on their own (about 27 small jumps a minute, the same in every render). Set `look` / `lookY` when the eyes must be ON something (the
glances then shrink) and `still: true` for a stare. Animals keep their own gaze.

## Expressions
`face={EMOTIONS.shocked}`; `faceAt(t, [[0, "smug"], [1.2, "shocked"]])` blends lids, brows, pupils and mouth over ~0.15 s and
hides the shape change in a blink; `talkMouth(t, words, base)` moves the mouth on quoted lines only. 37 presets from neutral
to furious, heart-eyed, dizzy, crying, suspicious; extras: tears, sweat, vein, gloom, bags, flush, splat.
- **Change the face at every story turn** (at least every ~2 s in a comedy), and pair it with a body move of the same feeling.
- Push it: at phone size a small smirk is invisible. Check at 25% scale that the feeling still reads.

## Form and light
- **Lit side and shadow side** on every head (form shading); never flat white.
- **No pure-white skin clipping:** keep the brightest skin below white (about 0.93–0.95), with a soft spherical form
  shade toward the silhouette and the underside.
- Desaturate a warm key light on skin so lamp-lit skin keeps its own color; night heads go cool (lavender-blue).
- **3/4 heads:** keep the head yawed 20–35° off the camera. `faceCamera` turns the body halfway and the head the rest,
  stopping `threeQuarter` (default 22°) short of the lens. Dead frontal (`threeQuarter: 0`) in only about 1 close-up
  in 5; never pure profile (past ~70° a drawn face squashes).
- **Lit character materials:** a smooth wrap-lit toon material (a 256-px ramp, never 2–3 hard bands). Head, body and
  hat cast and receive shadows (a brim on the head, the head on the torso). A soft, tinted contact shadow under each
  character (radius ~0.6 head widths, opacity 35–50%). Never an unlit material times a tint multiply: that is the main
  cause of a flat, cheap look.
- Hats and other headwear are real meshes that cast shadows on the head; matte brims with no rim light; cap very
  bright hat colors at luminance ~0.8.
- Restrained gloss: keep clothing specular streaks low (~0.35 of a "vinyl" look reads as plastic), weaker hat
  highlights, the character rim ×0.85.

## Character ink
**Character ink is heavier than set ink.** An inverted hull on the head, ears, hair, hat, torso, limbs, hands and
shoes (≈ 3.4% of the head width on the head, lighter on limbs and hands, 1.3–1.75× on the underside, at least 2.4 px,
capped at 6.5 px), so together with the post ink it reads as an **8–10 px** dark stroke in close-ups. Use a colored
dark, not neutral black (the shipped family uses a deep indigo-brown, `#1b1a2a`); thin wire parts such as glasses skip
the post ink. Everything else in the set gets only the post-process ink (look-and-ink.md).

## Lights near faces
- At most **2 per-character lights per shot** (a face key ~40° off the lens on the scene key's side, a warm rim
  opposite).
- Colored practicals near faces (a screen, a UI panel, a neon): at most **~2 cd within 1 m** of the cast; a UI panel's
  point light ×0.6; bloom only on the emitter. Otherwise faces burn cyan or magenta in close-ups.

## Characters act
They never freeze while the camera moves:
- deterministic blinks (one per ~3.9 s, 0.1 s long, ~18% doubles, none in a framing's first 0.6 s);
- idle breathing, head turns toward the speaker, gestures on key words, small reactions (a wince, a sweat drop, a
  flush);
- a speaking mouth only on quoted character lines, not under the narrator ("Who says it, says it");
- gestures no faster than ~4 rad/s (faster arm jabs raise flicker flags).

## Animals (the user judges them hardest)
Earlier wolves, bats and dogs were rejected as sloppy; the cow and Peanut the hamster passed after these checks.

**Start every four-legged animal from the animal kit, never from primitives** (2026-12):
- `plan/animal/animal_build.py <species> public/animals` turns a species file into ONE seamless sculpted body (SDF
  shapes meshed with surface nets, colours cut INTO the mesh along their edges, outward winding checked, smooth skin
  weights for the shared 24-bone quadruped rig). ~4-6 min per species on a CPU; `--quick` (~1 min) for shape checks
  (it also writes `preview_*.png` orthographic views; they are fine for shape, useless for colour).
- Species files in `plan/animal/species/`: `cow.py` (the Holstein from the cow Short, rebuilt byte for byte),
  `dog.py` (a medium short-coated dog; every number is a fraction of the withers height and PARAMS change leg, body,
  chest, muzzle, head size, limb thickness, a fur ruff, coat colours, blaze/mask face, socks), `wolf.py` (dog.py's
  sculpture with wolf PARAMS: longer legs, ruff, grey coat with a dark cap, amber eyes, upright ears, low brush).
  `husky.py` (a sled dog; draw it with `animal/Husky.tsx`, which adds the tail curled over the back), `dobie.py` / `dobiepup.py` (a sleek Doberman-type adult and pup from the dober Short; `_dobe.py` holds the coat, tan points, and the
  switches for upright ears and a short tail). `mdepth`, `cwidth`, `neckUp` and `wedge` shape a deep muzzle, slim chest, proud neck and
  tapered snout on any dog; their defaults change nothing.
  New canine (fox, coyote, husky): copy wolf.py and change PARAMS. New body plan (horse, deer, cat, pig): copy dog.py
  and re-sculpt body/head/legs; keep the joint names and the head frame. Skin masks come from the joints
  (`generic_masks`) unless the species defines `bone_masks`.
- `src/inkbeat/animal/Animal.tsx`: `<Animal species pose>` + `useAnimalsReady([...])` at the composition level.
  The pose: pos/yaw, rear/drop (sit, rear up), spine, chest, neck [down, side], head [down, side, roll], jaw, legs
  (planted `{foot}` targets solved by IK, or `{free}` angles), ears, earsBack, tail (swish/wag Hz, lift), blink, gaze.
  Eyes (bar / round / slit pupils), ears (leaf / flop / point), horns and the tail (cow switch / brush) are parts
  described by the species file. `gaitPose(sp, t, {gait: "walk" | "trot"})` gives the feet, bob and distance
  travelled for a steady gait as a pure function of time; `animalPoints` gives nose / eyes / mouth / chest in world
  space for framing a camera.
- **Gate:** before an animal enters any shot, render `AnimalTurn-<species>` (10 stills: side, 3/4 front, 3/4 rear,
  front, high, two head close-ups, two walk poses, alert) with `--sequence`, make the sheet with
  `plan/animal/animal_sheet.py`, and render `AnimalWalk-<species>` (4 s walk under an orbit) through `flicker.py` and a
  2 fps sheet. Zoom-check the hocks, the paws and the ears of the walk frames at 100%.
- Lessons from building the kit: an |x| threshold for the lower-leg skin left a dog's inner hock skin behind on a
  swing (a torn white sliver): lower-leg bones take skin by distance to THEIR leg's bones. A small head on a long neck
  reads as a deer: a dog's head is ~1.2x the cow-scaled proportion and its neck short. Ears planted inside the skull
  vanish (only a ring shows): root them on the skull surface. Mid greys wash toward cream under the day grade: pick
  coats a step darker than they look in a swatch. A pale lip mask with hard edges reads as a white band: keep mask
  colours close to the coat.
- Build the body as one custom mesh (surface nets / metaballs, as `plan/animal/animal_build.py` does) and check the **signed volume is positive (outward winding)** before sculpting or weighting: an inward mesh
  hides the near skin and shows the inside of the far wall (the cow's "misplaced" eyes).
- Place eyes by ray-marching onto the head surface from the face direction, then sink them slightly into a lid mound;
  zoom-check the eyes from both sides and in every pose (sleeping, running, exhausted).
- A look-dev composition of the animal alone (`HamLD.tsx` in `examples/animal`): front, 3/4, profile, close-up,
  in its set light, before it goes into any shot.
- Signature colour accents read at Short size: a pink-red nose (#c83a5e on Peanut), light belly, dark-rimmed eyes with
  a catch light. A mostly dark face reads as a blob: show a light patch or the profile to the lens.
- Quadrupeds turning in place step their feet; tails touch the ground, never a stick into it.
- A character appears only in the setups where it acts (a kid left in every set clipped at a frame edge).

## Likeness
Never a real person's likeness; every role is an invented, unnamed character.
