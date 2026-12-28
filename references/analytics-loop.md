# The analytics loop: learn from every published Short

Every Short is an experiment. The loop records what each one did differently, pulls its numbers, and puts the
comparison in front of the next format decision. Scripts live in the project's `plan/analytics/` (template too).

## Files
- `shorts.json` (hand-written, one entry per Short): the YouTube `video` id once it is public, `kind` (POV comedy,
  science what-if, true story, explainer...), `music` (library / original / reference), `silent` (yes if it has picture-only
  stretches), `hook` (which of the six kinds in script-voice.md), and anything else being tested (length bucket,
  cover style).
- `features.py`: reads each `src/<short>/plan.gen.json` (length, beats/min, shots, sound-off tags, SFX per 20 s), merges
  `shorts.json`, writes `features.json`.
- `snapshot_<date>.json`: one vidIQ pull of the channel's videos (`vidiq_user_videos`, 5 credits): published time, views,
  likes, comments per video id.
- `stayed_<date>.json` (optional): the Studio stayed-to-watch % and feed impressions per Short
  (`vidiq_channel_analytics_extended`, report `shorts_stayed_to_watch`, 5 credits; needs the vidIQ browser extension
  connected to the Google account that owns the channel).
- `report.py`: joins them into `REPORT.md`: a table ranked by views (Shorts under 3 days old listed apart, they are
  still climbing), likes per 1k views, comments per 10k, and what the top half shares against the bottom half.

## Numbers straight from YouTube Studio (free, no copying)
`plan/studio_numbers.py` reads the owner's own Studio table; vidIQ is not needed.
1. Once: `channel_id`, `channel_name`, `publish_time` in `inkbeat.config.json`; add every Short with `python plan/record.py`.
2. `python plan/studio_numbers.py due` says which Shorts have a reading due (2 days, 7 days). Nothing due = stop.
3. `... serve` in the background (listens only on this computer), open the address `... url` prints in the browser that is signed in to the
   channel, and run `plan/studio_numbers.js` in that page. It sends the visible table to `serve`, which refuses a wrong channel, missing
   columns or a half-loaded page. `plan/studio_pick.js` helps to switch the channel by its name; switch back afterwards.
4. It writes `marks.json`, `shares.json`, the snapshot and stayed files, `REPORT.md` and the short `LATEST.md`.
It only reads. Ask the user before setting it up as a daily task, and never sign in or enter codes for them.

## When
1. On publishing: add the Short's entry and video id to `shorts.json`.
2. At about 48 hours and 7 days: `studio_numbers.py` (above), or pull a snapshot (and stayed-to-watch when the extension is connected), run
   `features.py` then `report.py`, and log the Short's first sentence and stayed % with the `hook-writer` skill (`hooks.py add cabron <key> ...`), or,
   without that skill, in the hook table in script-voice.md.
3. Before planning the next Short: read `REPORT.md` and say which finding the new Short follows or tests. Change one
   thing at a time against the best performer, so the next report can tell what helped.

Every vidIQ call costs credits: quote them and get the user's yes first. Never paste the account's email or channel
data into anything published.

## Findings so far (2026-12, 9 Shorts made with this skill, YouTube Studio stayed-to-watch)
Stayed-to-watch = the share of Shorts-feed viewers who did not swipe away. Channel average ~76%.

| Short | stayed | feed reach | kind |
|---|---|---|---|
| anx | 81% | high | POV comedy |
| cow | 79% | high | science what-if, hero animal |
| tube | 79% | low | motivation metaphor |
| sniper | 77% | high | record, big number in title |
| ship | 74% | high | true story |
| car | 70% | medium | explainer of a thing |
| cave | 68% | low | history how-to |
| float | 63% | medium | science trick (1 day old) |
| outlet | 50% | low | picture-first explainer, silent stretches (8 h old) |

- **Stayed-to-watch decides reach.** Every Short at ~74% or more (except tube, below) got 3-25x the feed impressions of every one at 70% or
  less. Aim for 75%+: the first second has to hold the swipe.
- **The skill lifted the hold:** Shorts made before it held 59-63%; the skill Shorts average ~72% and the best 81%.
- **What holds:** a relatable POV situation, a "what if" with a hero animal, a record with a number. What slips:
  explaining how an object works (70%, 50%), a history how-to (68%), a trick demo (63%).
- **A silent, picture-first opening lost half the feed (outlet 50%, the lowest).** Early numbers, but far below every
  voiced Short: open with a spoken hook in the first second; keep silent stretches for later.
- **tube is the exception:** 79% held and the strongest likes/comments per view, yet low reach: the title/topic or its
  first test audience held it back, not the picture. Worth one re-test with a clearer hook title before ruling it out.
- Shorter and denser in sound went with the top half (29 s vs 41 s, 17 vs 11 SFX per 20 s); camera pace did not
  (~61 beats/min both). Still few Shorts: treat as leads to test, one change at a time.
