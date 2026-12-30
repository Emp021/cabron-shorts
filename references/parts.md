# Every part of this skill, and when it is used

<!-- written by `python plan/parts.py page` from plan/parts.json, do not edit -->
Before a video is built, the agent goes through this whole list (`python plan/parts.py review KEY`) and decides on every line; the tools refuse to build and to render until that is done and
the parts it chose are really found in the scenes. 22 parts are compulsory for every video, 24 as soon as the story has the thing they are for, 8 work by themselves.

## Story and script
| Part | Use it | How |
|---|---|---|
| **Start from the channel's own numbers** (`numbers`) | **always** | read plan/analytics/LATEST.md and `share.py list`; write into plan/shorts/KEY.json: "finding": "what this Short follows or tests" · [analytics-loop.md](analytics-loop.md) |
| **The reference is narrated from start to end, and the script is our own** (`reference`) | when the user gave a video or a channel to follow | scripts/pipeline/ref_transcribe.py must say NARRATED; keep the idea and the length, invent the rest · [autonomous-short.md](autonomous-short.md) |
| **Five first sentences of five different kinds, one kept** (`five-hooks`) | **always** | the hook-writer skill, or "Five hooks, keep one"; all six kinds are open, also 6 (a goal with a tough limit). "hooks": [{"kind": "2 what-if", "line": "..."}, ...] in plan/shorts/KEY.json · [script-voice.md](script-voice.md) |
| **Three openings as clips, one picked** (`three-openings`) | **always** | `short.py openings`, `short.py pick` · [short-tool.md](short-tool.md) |
| **One moment somebody sends to one person** (`share-moment`) | **always** | "share" in plan/shorts/KEY.json; `share.py check KEY` says ok · [short-tool.md](short-tool.md) |
| **The last sentence returns to the first** (`loop-ending`) | **always** | "loop": "last line -> what it returns to in the first" in plan/shorts/KEY.json · [script-voice.md](script-voice.md) |
| **Narrated from the first second to the last** (`full-narration`) | **always** | vo/KEY/script.txt holds exactly the spoken words; no silent picture-first opening · [script-voice.md](script-voice.md) |
| **A sequel works alone** (`sequel`) | when it is a part 2 or later | by second 5 a stranger knows who, what is wrong and why; never "as you saw" · [script-voice.md](script-voice.md) |

## Voice
| Part | Use it | How |
|---|---|---|
| **The channel's own narrator, one take, silences cut** (`one-voice`) | **always** | narrator_voice_id in inkbeat.config.json; vo_prep.py · [audio-and-voice.md](audio-and-voice.md) |
| **The mouth speaks the line** (`speaking-mouth`) | when the voice says a character's own words and that character can be in a close or medium shot | `const say = mouthFrom(MOUTH)`, `face={say(t, from, to, E_("happy"))}` · [short-tool.md](short-tool.md) |

## People: movement and acting
| Part | Use it | How |
|---|---|---|
| **A whole-body move for every beat (47 in MOVES)** (`moves`) | when a person is in the picture | write move + expression next to each beat; not only stand and sit: jump, climb, throw, kick, kneel, push, pull ... are there · [characters.md](characters.md) |
| **Hips first, then chest, head and arms** (`body-lag`) | when a person makes a hand-made move the viewer watches (gets up, turns, points, waves, reaches) | the third number of `act(t, keys, 0.6)`: 0.4-0.7, at most 0.5 lying face down · [characters.md](characters.md) |
| **A held pose breathes** (`alive`) | when somebody holds a pose for a second or longer | `alive(rig, t, seed)` · [characters.md](characters.md) |
| **Real recorded human movement** (`recorded-moves`) | when somebody falls, slips, dances, sneaks, staggers, is startled, waves hello, sits up in bed or walks drunk or scared | `motionOf(BANANA)`; 10 clips are here, `python plan/motion.py find "climb\|jump"` has 2,400 more; then motion_check.mjs · [short-tool.md](short-tool.md) |
| **An expression for every beat (37, they blend)** (`faces`) | when a person is in the picture | `faceAt(t, [[0, "happy"], [word("but"), "shocked", 0.15]])`, `E_("smug", {...})` · [characters.md](characters.md) |
| **Eyes glance around by themselves** (`living-eyes`) | built in | `look`/`lookY` when they must be ON something, `still: true` for a stare · [characters.md](characters.md) |
| **Hands that find their own grip** (`holds`) | when anything is in a hand | describe the thing once (`Held`), `<Man holds={{ R: CUP }} />`; never a prop put at handOf by hand · [characters.md](characters.md) |
| **Walk around things, stop at surfaces** (`keep-apart`) | when somebody walks around in a furnished place, or a hand goes to a wall, table or door | `walkPath`, `stopAt`, `keepOut` (core/keepApart.ts) · [sets-and-materials.md](sets-and-materials.md) |
| **One family, dressed for the place** (`own-cast`) | when a person is in the picture | a cast file from `char/cast.ts`; clothes that fit (a parka in the snow) · [characters.md](characters.md) |
| **Hands with fingers, round shoulders, form shading, character ink** (`body-look`) | built in |  · [characters.md](characters.md) |

## Animals
| Part | Use it | How |
|---|---|---|
| **The animal kit: cow, dog, wolf, Doberman and puppy, husky** (`animal-kit`) | when an animal is in the picture | `<Animal species="dobie" />`; a new species from a species file, then its turnaround and walk check · [characters.md](characters.md) |

## Places and things
| Part | Use it | How |
|---|---|---|
| **Grass and trees that move in the wind** (`living-nature`) | when it is outdoors, or a garden or park is in sight | `Grass`, `BranchTree` within 15 m; `Tree`, `GrassTuft` only far away · [sets-and-materials.md](sets-and-materials.md) |
| **Real rocks and cliffs** (`rocks`) | when rocks, a cliff, a cave or a mountain are near the camera | `Boulder`, `Cliff`, `rockify` · [sets-and-materials.md](sets-and-materials.md) |
| **Running water** (`water`) | when there is a river, lake, pool, waterfall or the sea | `River`, `Pool`, `Waterfall` · [sets-and-materials.md](sets-and-materials.md) |
| **Mist and low haze** (`mist`) | when water falls, or it is a cliff, a swamp, deep cold or a foggy night | `air` of the setup's View: `{ mist: [...] }` or `{ fog: {...} }`; never on the subject · [sets-and-materials.md](sets-and-materials.md) |
| **Thick liquid** (`liquid`) | when something thick is poured or spilled (milk, sauce, paint, slime) | `LiquidPour`, `LiquidPool`, `LiquidWave` · [sets-and-materials.md](sets-and-materials.md) |
| **Dress the set from the prop library first (57 props)** (`prop-library`) | **always** | src/inkbeat/props; 12 or more props in every framing · [sets-and-materials.md](sets-and-materials.md) |
| **The detailed version of a prop that is close** (`hero-props`) | when a barrel, crate, hydrant, street lamp, mailbox, bench, bookshelf, globe, plant, desk lamp or alarm clock is within 4 m of the lens | `HeroBarrel`, `HeroCrate`, `HeroHydrant`, `HeroStreetLamp`, `HeroMailbox`, `HeroBench`, `HeroBookshelf`, `HeroGlobe`, `HeroPlant`, `HeroDeskLamp`, `HeroAlarmClock` · [sets-and-materials.md](sets-and-materials.md) |
| **Own detailed props from the hero kit** (`own-close-props`) | when the story needs a thing close to the lens that the library does not have | `tube`, `plate`, `smoothLathe`, `merged` (props/hero-kit.tsx), with its own painted map · [sets-and-materials.md](sets-and-materials.md) |
| **A modelled vehicle or machine, not stacked boxes (Sculta)** (`modelled-machine`) | when a car, taxi, bus, truck, plane, machine or appliance is seen from outside within 10 m, or the story is about it | a one-page Sculta script -> .glb in public/, `const g = useGlb("taxi/taxi.glb")`; the finished car: examples/sculta-car. Keep each model, the next Short uses it again · [sets-and-materials.md](sets-and-materials.md) |
| **A house with a real opening** (`real-door`) | when somebody goes through the door of a house seen from outside | `doorBox(w, h, d, dw, dh)`, never a dark panel on a solid wall · [sets-and-materials.md](sets-and-materials.md) |
| **Painted surfaces that catch the light (25 textures)** (`painted-surfaces`) | **always** | `tex=` on every big surface; relief 0 on pale snow and at arm's length · [sets-and-materials.md](sets-and-materials.md) |

## Picture and camera
| Part | Use it | How |
|---|---|---|
| **The camera moves on words: about 56 beats a minute, at most 35% fast** (`beat-camera`) | **always** | plan/KEY_plan_src.py; `short.py plan` prints beats, holds and the fast share · [camera-and-editing.md](camera-and-editing.md) |
| **A sign in the first shot that adds what the voice does not say** (`opening-sign`) | **always** | TAGS in the plan, the first one within 2 s: 1-3 words, unlit, high contrast · [shorts.md](shorts.md) |
| **Every act its own light** (`light-per-act`) | **always** | a mood per setup, two or more in a Short · [look-and-ink.md](look-and-ink.md) |
| **Key light on the speaker, contact shadows, still shadows** (`cast-light`) | built in |  · [look-and-ink.md](look-and-ink.md) |
| **Ink lines, glow grade, bloom, focus** (`ink-and-grade`) | built in |  · [look-and-ink.md](look-and-ink.md) |
| **Word captions at 70% height** (`captions`) | built in |  · [shorts.md](shorts.md) |
| **Things that switch do not smear** (`stepped`) | when a number, page, lamp or screen switches | `stepped(t)` · [render-and-qa.md](render-and-qa.md) |

## Sound
| Part | Use it | How |
|---|---|---|
| **Every sound is there and heard, a whoosh is loudest on its cut and takes turns** (`sound-check`) | built in | `short.py sound` runs it, `render` refuses on a FAIL; left on purpose: plan/sound_check.py KEY ok · [audio-and-voice.md](audio-and-voice.md) |
| **Every effect from real recordings (Openverse + Earshot)** (`real-sfx`) | **always** | cues -> scripts/sfx_find.py; levels against the voice · [audio-and-voice.md](audio-and-voice.md) |
| **A real track, about 10 dB under the voice** (`real-music`) | **always** | "music": [file, start] in plan/shorts/KEY.json · [audio-and-voice.md](audio-and-voice.md) |

## Checks before the render
| Part | Use it | How |
|---|---|---|
| **Every head, hand and foot at full size** (`closeups`) | **always** | `short.py stills` · [render-and-qa.md](render-and-qa.md) |
| **You look at every page yourself, before the user sees anything** (`own-look`) | **always** | `short.py stills` makes one page per shot, with a side view of everybody who sits or lies; open each, `eyes.py set KEY -` · [render-and-qa.md](render-and-qa.md) |
| **Nothing passes through anything, also not through the own body** (`solid`) | **always** | `short.py solid` ends at 0: also hands in heads, ties and strands under the skin, hats in walls, hands out of sleeves · [render-and-qa.md](render-and-qa.md) |
| **Nothing floats, nothing flickers, every hand reaches, every sign can be read** (`touch`) | **always** | `short.py solid` ends at 0; `--plant` proves that it sees your Short · [render-and-qa.md](render-and-qa.md) |
| **The whole Short once as a preview, and the share moment without sound** (`preview`) | **always** | `short.py preview`, look at its sheets · [short-tool.md](short-tool.md) |
| **Old against new, on the same frames** (`engine-tests`) | when this Short changes a part of the engine or its look | `plan/ab.py`, `plan/lab_clip.mjs` · [render-and-qa.md](render-and-qa.md) |

## Render and delivery
| Part | Use it | How |
|---|---|---|
| **Motion blur measured on every mesh** (`measured-blur`) | built in | part of `short.py render` · [render-and-qa.md](render-and-qa.md) |
| **The fast render, compared with the approved preview** (`fast-render`) | built in | part of `short.py render` · [render-and-qa.md](render-and-qa.md) |
| **A cover with a face, a thing and two lines** (`cover`) | **always** | `short.py cover` · [autonomous-short.md](autonomous-short.md) |
| **Title, description, tags, pinned comment, music credit** (`texts`) | **always** | out/KEY_cover/seo.md with TITLE: DESCRIPTION: TAGS: PINNED COMMENT: · [autonomous-short.md](autonomous-short.md) |
| **Into the channel's record, so its numbers come back** (`record`) | **always** | `plan/record.py` · [analytics-loop.md](analytics-loop.md) |
| **YouTube Studio filled in and read back in one go** (`upload`) | when the user ordered the upload | `plan/studio_upload.py` + `.js` · [upload.md](upload.md) |
