# The share moment: one place in every Short that somebody wants to send to ONE person
Decide it with the script, before the voice. It costs nothing there and cannot be added later.

## The test
Write the message the viewer types when he forwards it. If you cannot write it, there is no share moment yet.
- **To:** one person with a trait: "the friend who always says sorry to furniture", "a cat owner", "mum". Not "friends", not "everyone".
- **Message:** at most 10 words, as really typed: "this is why he brings you mice". Not "cool video", not a summary.
- **Moment:** the words in the script that make him send it. They stand in the last third, best in the last sentence.

## Four kinds (which one does this story already hold?)
| Kind | The message sounds like | Works through |
|---|---|---|
| `you` | "this is literally you" | a habit people know from ONE friend, shown exactly, not politely |
| `fact` | "did you know this?!" | one amazing true thing you can retell in one sentence (checked source) |
| `heart` | "this made me think of you" | love shown by an action: a mother, a pet, an old couple. Warm or proud, not only sad |
| `us` | "us" | TWO people with clear roles: the one who drives and the one who sleeps |

## Writing it
1. **The biggest moment comes last.** Nothing after it explains, softens or sums up. The loop back to the first line may BE the big moment, it must not follow it.
2. **It can be retold in one sentence** by somebody who saw it once. More than one "and then" = too complicated.
3. **It works without the sound:** the picture at that moment shows it. `short.py preview` cuts this picture out (`out/<key>_share.jpg`): look at it and read the message. Do they fit?
4. **Never ask for it.** No "share", "tag", "send this" in the voice or on the screen. The pinned comment may ask about the person: "Who screams louder, you or the cat?"
5. Do not hurt the hook for it: the first line stays the job of hook-writer.
6. Never the same kind three Shorts in a row. Never make fun of an illness, a body or a group: nobody sends that to somebody he likes.

## What was measured (20 published 3D Shorts, December 2026: leads, not laws)
- Usual: 0-1 share for 30,000 views. The best one, a film about grief and love, had 13 per 1,000 views: a strong feeling spread best by far (`heart`).
- The next two both end on their wildest line, a twist nobody expects. A sequel written to be relatable, with a tag-a-friend comment and a polite ending, was hardly shared:
  asking does not do it.
- "What if your body..." Shorts keep people watching (80-86 %) and are not sent on. Who would you send them to?
- Research (Berger and Milkman, nearly 7,000 newspaper articles): amazement, anger and tension are passed on more, quiet sadness less.

## In the files
`plan/shorts/<key>.json`: `"share": {"to": "a cat owner", "message": "this is why he brings you mice", "kind": "fact", "words": "it's so proud of you"}`
`python plan/share.py check <key>` (also run by `short.py plan`), `share.py list` = all Shorts by shares per 1,000 views, with what we predicted.
