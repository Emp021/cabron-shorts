# One command per step: `plan/short.py`

The newest way to make a Short, on top of the same engine. Everything for one Short sits in `plan/shorts/<key>.md` (notes and log),
`plan/shorts/<key>.json` (its choices) and `src/<key>/`. The starter holds a complete small example: key `first`.
Read `plan/shorts/_HOW.md` first; it is the working order for the chat that makes a Short.

| Command | What it does |
|---|---|
| `python plan/short.py new <key> --idea "..."` | the Short's own file; also writes `plan/ENGINE_GUIDE.md` (every move, face, prop, set and helper in one short list: read it instead of the source) |
| `... openings <key>`, `... pick <key> B "why"` | three openings as 3-second clips side by side, before any voice is made; then the choice |
| `... plan <key>` | timings -> plan, lip track, and a check of every word and camera key; refuses a new Short without a share moment and a picked opening |
| `... stills <key> [S01+S02]` | full-size stills and close-ups of every head, hand and foot |
| `... solid <key>` | what goes through what, what flickers, what touches nothing; must end at 0 |
| `... preview <key>` | the whole Short, sharp, half rate, and 5 sheets of the frames that really differ: look once, here |
| `... sound <key>` | effects, music, mix at -14 LUFS |
| `... render <key>` | measured blur, fast render, sound, comparison with the approved preview, the numbers; refuses while a check is missing or older than the scenes |
| `... cover <key>`, `... status`, `... log <key> "..."` | the cover, what is done and what is next, the notes |

Try it: `python plan/short.py plan first`, `stills first`, `openings first`, `preview first`. `sound` and `render` need a voice
(`vo/first/first_vo.wav`), sounds and music, which the starter does not ship.

A new Short: `src/<key>/index.ts` with `batchRoot("<Key>", buildShort({ plan, moods, setups }))` from `src/batch/engine.tsx`. That registers
`<Key>Short`, `<Key>ShortSub` (blur), `<Key>Prev` (preview) and `<Key>Check` (one still). The key's first letter becomes a capital.

## `plan/shorts/<key>.json`
```json
{ "openings": { "A": { "kind": "1 everyday", "odd": "..." }, "B": {}, "C": {} },
  "share": { "to": "the friend who trips over nothing", "message": "this is you every morning", "kind": "you", "words": "..." },
  "music": ["public/music/track.mp3", 0], "sound": { "over": { "growl": "bear" } },
  "cover": { "at": "S04:0.45", "lines": ["ONE BANANA", "ONE COFFEE"] } }
```

## Shared settings
`inkbeat.config.json` (this computer only, never shared): besides the tool paths, optional `channel_id`, `channel_name`,
`publish_time` ("05:00 +05:00"), `narrator_voice_id`, `narrator`, `copy_from` (the Short a new one copies its layout from).
Own rules of a project (hours, channel, who decides) go into `plan/shorts/_MINE.md`.
