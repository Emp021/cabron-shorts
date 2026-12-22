# Worked example: "How to get even" (narrated POV comedy, 25 s, Dec 2026)

The complete source of a shipped Short, on the current engine (moves, expressions, finger hands, adaptive blur, facade props).
Runbook: `references/autonomous-short.md`. Copy into a project made from `templates/`, rename `splash`, then edit:

| file | goes to | what it is |
|---|---|---|
| `script.txt`, `splash_timings.json` | `vo/<short>/` | the narration and its word timings |
| `plan/splash_plan_src.py` | `plan/` | acts, shots, beats, tags, SFX cues anchored to words (planner: the template's `plan/plan_src.py`) |
| `plan/splash_cues.json` | `vo/` | SFX cue list for `scripts/sfx_find.py` |
| `plan/splash_picks.py` | `plan/` | merges picks, reuses CC0 picks from earlier Shorts, writes `credits.txt` |
| `plan/splash_mix.py` (+ `cow_mix.py`, `sfx_mix.py`) | `plan/` | voice + SFX + a real music track, mastered to -14 LUFS |
| `plan/splash_touch.json` | `plan/` | contact that is meant (drivers in a one-piece car, mud hits), for `plan/solid_check.mjs --allow` |
| `plan/splash_cover.py` | `plan/` | the cover (PIL) |
| `src/*` | `src/<short>/` | the scene: `Short.tsx` (camera, captions, acting, `splashBlur`), `sets.tsx`, `moods.ts`, `cast.ts`, `plan.gen.*` |
| `seo_example.md` | `out/<short>_cover/seo.md` | titles, description, tags, pinned comment |

Register in the project's root:
```tsx
<Composition id="SplashShort" component={ShortSplash} durationInFrames={SPLASH_FRAMES} fps={30} width={1080} height={1920} />
<Composition id="SplashSub" component={ShortSplash} durationInFrames={1} fps={120} width={1080} height={1920}
  calculateMetadata={() => { const plan = splashBlur(); return { durationInFrames: planTotal(plan), props: { plan } }; }} />
<Composition id="SplashCheck" component={SplashCheck} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ id: "S01", u: 0.5 }} />
```
What to copy as a habit: `MOVES.crawl` driven by `gaitPhase` (the hands stay planted), a different face at every turn of the story,
`HouseWindow` and ground detail on every set.
