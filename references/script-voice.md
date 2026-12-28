# Script voice: how the narrator talks

Read this before writing any Short's script (autonomous-short.md, section 1). It is taken from the scripts of our own
published Shorts, not from a style guide. For another channel, replace the examples and the hook table with that
channel's own best scripts and stayed-to-watch numbers.

## The voice
- **One friend telling you a strange thing that happened**, calm and deadpan. The events get absurd; the tone never does.
- **"You" is the hero** in a POV story ("you smile, say 'perfect, thanks,' and eat the whole thing"). In a true story or
  an explainer the hero is one concrete person, animal or object ("this piece of gum", "a guy", "the captain").
- **Plain spoken words, present tense for POV**, contractions always. Every sentence is something you could film.
- **Joined by cause:** so / but / then / and. Each sentence happens because of the one before it.
- **A long run, then a short stop:** "Most people would yell at the driver. Big mistake."
- **Exact small details carry the joke:** "even though it's staring at you", "a brand-new white suit", "for a week".
- **Length:** ~95–115 words for ~30 s (the narrator reads ~3.5 words/s after the silence cut).
- Facts and numbers only from checked sources. With no source, write the line without the number.

## The shape
1. **Hook** (first sentence, ≤ ~20 words): the situation and what is odd about it.
2. **Turn** (second sentence): what makes this case different ("But you have social anxiety, so...").
3. **Escalation:** 3–5 steps, each one worse or stranger than the last.
4. **Payoff that closes the loop:** see below.

## Our hooks and what they held
Stayed-to-watch, from analytics-loop.md. Add a row whenever a new Short has its number.

| Stayed | First sentence |
|---|---|
| 83% (14 h) | If a waiter brings you the wrong food, most people would just politely send it back. |
| 81% | If a kid keeps kicking your seat at the movies, most people would just turn around and politely ask him to stop. |
| 79% | If a cow ate nothing but strawberries, would it produce red milk? |
| 79% | When you fire a bullet into a round tube, it comes back. |
| 74% | When water started flooding this cruise ship, the captain didn't stay behind to help his passengers. |
| 70% | You see a masked man approaching while sitting in your sedan. |
| 68% | If you find a cave to hide from the rain, congratulations, you have a home. |
| 63% (1 day) | Grab a dry-erase marker and doodle a pufferfish on a smooth plate. |
| 50% (8 h) | Huh?! |

What to take from it (few Shorts, and the topics differ too, so treat these as leads to test):
- The top two set up a small everyday annoyance and what a **normal** person does, so the listener waits for the "but".
- The word "If" is not the trick: the cave hook starts with it too and held 68%. It answers itself ("you have a home").
- An instruction ("Grab a marker...") and a bare reaction ("Huh?!") held least: neither gives a situation to wonder about.

## Five hooks, keep one
Write **five** first sentences for the idea, each a different kind from these six:
1. everyday situation + what most people would do
2. a "what if" question
3. a surprising result, stated flat, cause left out
4. a person at the worst moment
5. an ordinary object about to become something else
6. a goal with a tough limit: "Could you survive a week in a cave with only a lighter?" (survival, history and science
   ideas). The limit is one everyday thing the listener owns or knows, and the script must really answer the question.
   New and untested on our channel: log how it holds before leaning on it.

Write all five in our own words, never the reference's first line. Then answer four questions for each, yes or no:
- Said aloud, is it over within ~6 seconds?
- Does it name a concrete person, animal or thing **and** what is odd?
- Does it leave a question the listener cannot answer yet?
- Can frame one show it?

Keep the one with the most yeses. On a tie, ask **"could this be me?"**: take the hook whose hero the listener could be
tomorrow (an ordinary person, no special skill, money or luck). It only breaks ties: the cow and the bullet held 79% with
nobody to relate to. Still tied, take the one closest in kind to the highest rows of the table. Don't use a
word-counting hook score: one was tried on nine of our hooks and it rated the 68% hook above the 83% one.

## Three openings as pictures
Words alone do not show whether a first second works. Before the voice is made, keep three of the five hooks, of three different kinds, and build each as a
3-second clip: `src/<key>/openings.tsx`, `short.py openings <key>` (side by side, about 90 s), `short.py pick <key> B "why"`. Rules and what we
measured: `templates/plan/shorts/_OPENINGS.md`. In short: 18 signs of the first three seconds against stayed-to-watch gave no score worth
trusting; the best lead is something visibly odd in the very first picture.

## The share moment
Every Short needs one place somebody wants to send to ONE person. Write the message they would type (at most 10 words) before the voice; if you
cannot, there is no share moment yet. It belongs in the last third, best in the last sentence, and nothing after it explains or softens it. Never ask
for the share. Four kinds (you / fact / heart / us) and the rules: `templates/plan/shorts/_SHARE.md`; `python plan/share.py check <key>`.

## A sequel works alone
By second 5 a stranger knows who this is, what is wrong and why the next thing happens. Never "as you saw".

## Closing the loop
The last sentence returns to the first one's words, person or object, with its meaning changed, so a replay feels
like the next line:
- wrong food → you bring the waiter the wrong food, and *he* says "perfect, thanks."
- gum becomes a shoe → the guy who spat it out buys the first pair.
- a car soaks you → you soak him, in the same pose as the first shot.

Check: read the last sentence, then the first, aloud. They should run on without a jolt.
