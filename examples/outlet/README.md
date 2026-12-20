# Worked example: "How Outlets Really Work" (picture-first Short, 26.9 s, Dec 2026)

The complete source of a finished, shipped Short, kept so the whole build can be repeated from scratch. Runbook:
`references/autonomous-short.md`. Copy these into a project made from `templates/`, rename `outlet` to the new
Short's name, then edit:

| file | goes to | what it is |
|---|---|---|
| `script.txt`, `outlet_timings.json` | `vo/<short>/` | the spoken words and the placed word timings (planner format) |
| `plan/plan_src.py` | `plan/` | the project planner (newer than `templates/plan/plan_src.py`) |
| `plan/outlet_plan_src.py` | `plan/` | acts, shots, beats, tags, SFX cues anchored to words (+ offsets) |
| `plan/outlet_vo_place.py` | `plan/` | places the silence-cut VO chunks on the timeline, writes the timings |
| `plan/outlet_check.ps1` | `plan/` | tsc gate + bundle + camera-check stills under the GPU lock |
| `plan/outlet_cues.json`, `outlet_cues2.json` | `vo/` | SFX cue lists for `scripts/sfx_find.py` (first pass, re-search) |
| `plan/outlet_picks.py` | `plan/` | merges the re-searched picks, writes `credits.txt` |
| `plan/outlet_music.py` (+ `cave_music.py`, `sfx_mix.py`) | `plan/` | the original music bed and end sting |
| `plan/outlet_mix.py` (+ `cow_mix.py`, `sfx_mix.py`) | `plan/` | voice + SFX + music mix and master to −14 LUFS |
| `plan/outlet_cover.py` | `plan/` | the cover (PIL) |
| `src/*` | `src/outlet/` | the Remotion scene: `Short.tsx` (camera, captions, actors), `sets.tsx`, `moods.ts`, `Hamster.tsx`, `HamLD.tsx` (animal look-dev), `cast.ts`, `plan.gen.*` |
| `seo_example.md` | `out/<short>_cover/seo.md` | titles, description, tags, pinned comment |

Register in `src/Root.tsx` (SUB = 4):
```tsx
<Composition id="OutletShort" component={ShortOutlet} durationInFrames={OUTLET_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ sub: false }} />
<Composition id="OutletShortSub" component={ShortOutlet} durationInFrames={OUTLET_FRAMES * SUB} fps={30 * SUB} width={1080} height={1920} defaultProps={{ sub: true }} />
<Composition id="OutletCheck" component={OutletCheck} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ id: "S01", u: 0.5 }} />
```
The scene imports the template toolkit (`src/inkbeat/...`) and the project's `Character3D`; paths in the scripts are
relative to the project root.
