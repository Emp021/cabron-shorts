# Three openings, keep the strongest (before the voice is made)
Most people decide in the first two seconds. So every Short gets three openings as 3-second clips, and only the best one is built.

1. **Lines:** with the `hook-writer` skill (or script-voice.md, "Five hooks, keep one"), five candidates, keep three of three different KINDS. Not three wordings of one idea.
2. **Pictures:** `src/<key>/openings.tsx` + `open.ts` (see src/batch/openings.tsx; example: src/first). Use the sets the Short needs anyway. Each one its own place, camera
   or moment. For each write down what is ODD in frame one. If nothing is odd yet, start later: the wrong hand is already up, the hair already screams.
3. **Files:** `plan/shorts/<key>.json`: `"openings": {"A": {"kind": "1 everyday", "odd": "..."}, "B": {...}, "C": {...}}`
4. `python plan/short.py openings <key>`: clips side by side `out/<key>_open.mp4`, pictures `out/<key>_open.jpg`, and the facts. Every NO is repaired first.
5. **Choose, in this order:**
   a. The user is there: send the clip and ask only "Which one would make you stop?" Their pick wins.
   b. Nobody there: throw out what a stranger does not get in one second; then the one with the oddest first picture; still tied, the one whose hero the
      viewer could be tomorrow; then the kind the last three Shorts did not use.
6. `python plan/short.py pick <key> B "why"`. Its scene becomes S01, its line the first line of the script; `short.py plan` refuses without a pick.
   Keep openings.tsx: the two others are the other versions when YouTube's own test arrives.
7. The stayed-to-watch number comes by itself after about 3 days and again after 8 (plan/studio_numbers.py).

**What we know (27 Dec 2026, 18 Shorts, fresh Studio numbers):** I measured 18 signs of the first three seconds against stayed-to-watch. None is strong enough to choose alone,
so there is NO score. Best lead: something visibly odd in the very first picture (right in 26 of 31 clear pairs, but judged by somebody who knew the numbers). Second: the
middle of the first picture has strong light and dark, so one thing stands out (50 of 59). A face towards us, movement in the first second, brightness: no clear effect.
The identical Short once held 70.8 and 79.1 %, so one number proves nothing.
**YouTube's own test** ("video A/B testing": two or three versions of one Short, a predicted winner, seven days to choose) was announced in September 2026, starting with
Shorts, no date yet. Look in Studio's upload page now and then. When it is there: build all three as full versions, voice all three lines, let real viewers choose.
