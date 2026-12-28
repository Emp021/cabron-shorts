# Uploading through YouTube Studio, without waiting between steps

`plan/studio_upload.py` checks the files and hands them to Studio on your own computer; `plan/studio_upload.js` fills in Studio's form.
It does title, description, cover, tags, "not made for kids", hidden like count, date and hour for one video or a whole batch in one tab.
**Upload only the videos the user ordered, on the channel and at the hour they named.**

## What you need
- An agent that can run JavaScript in the user's own browser (Claude Code does it with the "Claude in Chrome" extension). Without it: the user uploads by hand.
- The browser is signed in to YouTube, and the right channel is the active one. A password or a code is asked for: stop, the user does that.
- The interface language of Studio is English (US): the helper reads its buttons and dates.
- In the project's config file: `channel_id` (the UC... in Studio's address) and `publish_time`, such as `"05:00 +05:00"` (usual hour, zone of this computer).
  If wanted: `upload_language`, `upload_category`. Never put that file in a shared copy.

## The order
1. `python plan/studio_upload.py KEY=2027-01-09 KEY2=2027-01-10@17:00 --check`, or `... LIST.json --check` (both are explained at the top of the file).
   It stops on a missing file, a date that is past, two videos at one time, a video that is already recorded as published, and texts YouTube would refuse.
   Then the same without `--check`, in the background.
2. Open ONE tab: `https://studio.youtube.com/channel/<channel_id>/videos/upload?d=ud`. The first time, the browser asks whether Studio may reach this
   computer (local network): the user answers that.
3. Run the whole text of `plan/studio_upload.js` in that tab, once. Studio does not run code that a page fetches, so it has to be handed in.
4. `U.start()`, then `await U.wait()` until it says done. It stops at READY: look at one screenshot (cover, title, date), then `U.go()` presses Schedule. `U.start()` takes the next one.
   Once this has worked on the channel: `U.start({go:true})` does the whole batch.
5. `U.up()` tells the percentage. Leave the tab open until 100%.
6. In the same tab, on the list of videos: `U.check('KEY')` opens the edit page and compares every field and the date with what was wanted.
   Page reloaded in between? Hand the file in again and use `U.check('KEY','videoId')`. Look at the cover yourself.
7. Write the video down as published, stop the server, close the tab, switch the channel back if you changed it.

## What it refuses
The wrong channel, a file that did not arrive intact, a field that does not read back as written, another date than wanted, a problem found by YouTube's own checks. It says which, and does not press Schedule.
"calendar still open": click an empty spot of the window, then `U.time()`. Anything else that hangs: Studio has changed; finish that video by hand and correct the name it was waiting for.

## Left to people
- **The "AI use" question** is the user's own statement. It stays blank unless they said No for these videos (`--ai-no`, or `upload_ai` in the config).
- The pinned comment: a scheduled video takes none before it is public.
- Copyright: "No issues found" at the end of the checks. Scheduling goes on while they still run, so read it back before the video goes public.

Tested on the real Studio with a private clip: the form filled in, dated and read back in 13 seconds, up to the Schedule button, and step 6. The Schedule click and a batch have passed on a copy of Studio's form only (two videos in 20 seconds; each refusal above provoked), so look at the first one yourself. The speed of the upload is still that of your line.
