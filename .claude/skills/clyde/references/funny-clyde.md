# Funny Clyde

Funny Clyde is a Step 1 story design format for a funny factual Short. The facts, sources and three timed beats stay the same as on a standard board. The comedy comes from the fact itself and from one onlooker who acts out most facts on their words, with a prop gag where he is off screen. The format is measured from story 2, "The Subway on the Third Floor": 54.47 s (1634 frames at 30 fps), portrait, one inked stick-figure onlooker in a teal jacket and brown hat, Joel narrating. Times and counts below come from that film's approved take, word frames and delivered frames. Lines marked *General guidance* are not measured.

## When to use it

- Use it when the user picks Funny Clyde as the story type in [Step 1](../SKILL.md#step-1--choose-the-story-type-then-the-story), or asks for a funny, comic or lighter version of a factual story. Ricks is a separate comic story type with [its own guide](ricks.md), and a Ricks board cannot use Funny Clyde.
- For a new board, run `node "$F" init pitches.json --funny`. All ten pitches then use the format. Fill and check them as in the [board workflow](facts-cli.md#additional-fields-for-funny-clyde).
- To re-design one existing idea, save the board under a new name so the original stays as offered, and give `board` and `select` new output names too, because the helper never overwrites a file. On that idea set `"format": "funny"` and add its `funny` record. Keep its `id`, `kind`, `japan` scope and period, and every source unchanged (publisher, URL, `claim`, `locator`, `passage`). Using only those sources, rewrite `title`, `opening`, `mystery`, `beats`, `animation`, `replay` and `timingReason` for the format, and reword `reveal` so it answers the new question, as the [story 2 fixture](../scripts/funny-clyde.fixture.json) does. Re-estimate `duration` from the template at about 3 words per second of runtime, pauses and silent gags included (story 2: 162 words in 54.47 s); story 2 went from 58 s to 55 s. Retime its beats to the template below, then run `check` again and `board` to a new Markdown file. The other nine stay as they were. Keep `top` unless the user asks to re-rank. If the re-designed idea is one of the three, rewrite its recommendation to name the gag and the fact it proves, and leave the other two unchanged. A re-designed idea outside the top three needs no recommendation; its comic fields show in its own entry.
- The format needs a premise that is true and sounds absurd, and an answer the onlooker can act out. If either is missing, keep the idea standard rather than force a joke.
- Keep a story standard if anyone was killed or injured in it or in the event that caused it or that it is part of (an earthquake, tsunami, storm, sinking, fire, crash or war), even when the featured train and its passengers were unharmed. See [sombre stories](#sombre-stories).

## What makes it funny

1. **The joke is the fact.** Open on a true premise that sounds wrong, asked as a short question about what is on screen: "Why is this subway train heading for the third floor?" (10 words, done by 2.37 s). The picture is already moving and the voice starts on frame 0. The pitched 2 s silent hold was dropped. The reveal must answer this question as asked, and the clue must point at the cause the reveal states. Story 2 is one chain: "Why is this subway train heading for the third floor?" → "Hint: look at the ground." → "the ground falls away beneath the track, until the train pops out into the open air". A "why" question needs a sourced cause. If the sources only show how something works, ask "how".
2. **One wrong guess that claims nothing.** It reads the premise literally: "Since when do subways take the stairs?" (4.83–6.57 s). A thought bubble shows the car hopping up a staircase, tagged "Illustration" for the whole time it is on screen. Nothing later, in words or pictures, confirms the guess or flatly denies it with a claim the sources do not make ("it never climbed"). The true explanation may make it moot. The track in the cross-section has no visible gradient, so the picture neither confirms nor refutes it.
3. **The joke turns into the clue.** It comes within about a second: "Hint: look at the ground." starts 18 frames after "stairs?" ends. The bubble bursts, and the onlooker's shoe skids on the real slope.
4. **The onlooker acts out the explanation.** Every spoken fact gets a gag on its words, as the table below shows, except a death or harm, which is told plainly (see [sombre stories](#sombre-stories)), and a real operator's fault or a worker's mistake, which is stated plainly (see [keep it factual](#keep-it-factual)). He acts out most of them. Where he is off screen, a prop gag carries the fact (the valley glow and rivers on the map, the flip counter, the sliding dot).
5. **Understatement, not jokes about numbers.** Write "just 14.7 metres", "only about 8 metres down", "pops out". Give each key figure a lead-in pause in the read (a colon or a question; tag only the deflated one): 14 frames before 32.3, 12 before "just 14.7". Give it its own picture event and full, even weight in the read at the default speed; in story 2 "32.3" took about 0.8 s and "14.7" about 1.1 s. Do not print computed differences.
6. **One recurring gesture, returned once.** He counts the floors on his fingers, one, two, three, on "third floor?" (ticks at 51, 58, 65) and again only at "straight into the third floor" (1054, 1059, 1063). "Three railways" gets an arm sweep instead.
7. **A true pun or callback, then a deadpan button.** End on a literally true pun or callback that echoes an earlier line, then a deadpan button that restates the cause. "Still up in the air." is literally true, because today's station is elevated, and it echoes "out into the open air". It is said fast, as a throwaway (6.5 words per second). The button restates the cause in two parallel sentences: "The station moved. The valley didn't." The cut comes 0.40 s after the last word, on a frame that puts the same tunnel mouth in the same screen place and size as frame 0, so it loops.

| Gag in story 2 | Frames | Fact it carries |
|---|---:|---|
| Counts floors 1-2-3, puzzled | 46–93 | The subway arrived on the third floor |
| Car hops up stairs in a bubble, labelled "Illustration" | 185–215 | None: the one claim-free joke |
| Shoe skids on the slope on "ground." | 243–248 | The clue is the terrain |
| Slides down the map, bumps the Shibuya pin | 436–454 | Omotesando high, Shibuya at the bottom of a valley |
| Heaves the map over on "tip", thrown off clutching his hat | 452–481 | The same route seen side-on at one ×20 scale |
| Drops a tape bob on "32.3", a shorter one on "just 14.7" | 543–680 | Ground 32.3 m and 14.7 m above sea level |
| Stamps on "down.", the car below rocks | 756–776 | The tunnel is only about 8 m down |
| Hurries ahead of the car, skids down the slope, then a late double take as the train pops out | 785–930 | The ground falls away and the train comes out into the open air |
| Ducks as the car booms over the girders | 963–984 | A viaduct carries it over the road and the railway |
| Sweeps an open hand over the floors on "three railways", then points to 1F, 2F and 3F as each is named | 1105–1260 | Trams at street level, another line on the second floor, the subway on the third |
| Waves the last train off, lights click off bank by bank | 1351–1393 | 81 years, until December 2019 |
| The station dot lifts, slides east and lands with a thunk | 1463–1496 | Today's station is about 130 m east |
| The old station's dotted outline appears; he shrugs at it (1584), then smiles up at the hill | 1567–1610 | The station moved; the valley did not |

## Beat template

Keep the three board beats. Funny Clyde fills them in this order.

| Part | Story 2 words | Seconds | Share of runtime | Board beat |
|---|---|---:|---:|---|
| Question | Why is this subway train heading for the third floor? | 0–2.37 | 0–4% | Hook |
| Place and date | Shibuya, 1938. | 3.00–4.17 | 6–8% | Hook |
| Wrong guess | Since when do subways take the stairs? | 4.83–6.57 | 9–12% | Hook |
| Clue | Hint: look at the ground. | 7.17–8.37 | 13–15% | Hook |
| Explanation acted out | One stop back … the ground falls away beneath the track, | 8.83–29.07 | 16–53% | Complication |
| Reveal | until the train pops out into the open air. | 29.33–31.33 | 54–58% | Complication |
| Gesture callback | A viaduct carries it … straight into the third floor. | 31.60–35.80 | 58–66% | Complication |
| Light fact | One building, three railways: … the subway on the third. | 36.17–41.73 | 66–77% | Payoff |
| Soft fact | Trains pulled in up there for 81 years, until December 2019. | 42.17–45.83 | 77–84% | Payoff |
| Today | Today's Ginza Line station sits about 130 metres east, right over Meiji-dori. | 46.30–50.43 | 85–93% | Payoff |
| Pun | Still up in the air. | 50.87–51.63 | 93–95% | Payoff |
| Button and loop | The station moved. The valley didn't. | 51.97–54.07, cut at 54.47 | 95–100% | Payoff |

As whole-second board beats, story 2 is Hook 0–9, Complication 9–36 and Payoff 36–55, shown as 0:55.

*General guidance for other lengths.* Keep the 40–120 s rule and the standard timing method. Do not scale the hook. Finish the question by about 2.5 s, the wrong guess by about 7 s and the clue about a second later, and start the explanation by about 9 s. Below about 45 s, drop the place and date line. From 55 s up, keep the payoff (light fact to cut) at about 18–22 s, as in story 2, and give any extra length to the explanation, so the reveal lands later than 58% and the gesture callback ends about 18–22 s before the cut. Below 55 s, shorten the explanation and payoff in proportion. The shares in the table describe a 55 s film only. Give the pun, button and loop the last 3–4 s.

## Pacing and fact load in story 2

- **Verbal comedy.** There are 12 comic turns in the words, one every 4.8 s on average (median 5.3 s). Three are strong: the wrong guess, the pun and the button. The longest gap, 10.1 s, runs from the list of three railways to the pun, across the soft fact.
- **Picture comedy.** The onlooker has 45 acting beats, a median 0.78 s apart, and is on screen in 78% of frames. Acting beats fall from 20 to 16 to 9 across the three thirds of the film. Where he is absent, prop gags carry the comedy: the flip counter, the sliding dot and the roof ribs popping up.
- **Fact load.** About 88% of the runtime carries a fact. The only claim-free joke runs 2.33 s (4.3%), from the first word of the wrong guess (4.83 s) to the first word of the clue (7.17 s); its bubble is on screen for the last 1.0 s of that (frames 185–215). The full answer is in by 57.5%.
- **Numbers.** Seven numbers are spoken, at most one per sentence except "81 years, until December 2019". The exact day was moved to an on-screen card to avoid three numbers in a row.

## Targets for a new design

*General guidance.* Give every spoken fact a gag, except a death or harm that must be told plainly (see [sombre stories](#sombre-stories)) and a real operator's fault or a worker's mistake, which is stated plainly (see [keep it factual](#keep-it-factual)). Put a fact behind every gag except the wrong guess. Allow one claim-free joke, at most about 5% of the runtime, measured from the first word of the wrong guess to the first word of the clue. Aim for a verbal comic turn every 8 s or less on average (story 2: 4.8 s), with no gap over about 10 s. Speak at most one number per sentence and move extra dates to cards. Use seven or eight audio tags in the tagged copy. Story 2's other counts (45 acting beats, 122 sound cues) describe that film and are not quotas.

## Keep it factual

- Fact-check every joke like a claim. Story 2's script panel (`story/script-panel.json` in its project) cut these draft lines:
  - "To drop off shoppers? To skip the traffic?": an unsourced motive and a half-truth.
  - "so the line still ends up in the air": it implied a cause for the new station that no source gives.
  - "So the subway's on top because Shibuya's at the bottom": loose, because another floor sat above the subway.
  - "Down to street level at last? Nope.": cut as a repeat of "still in the air", not for a fact.
- Allow one claim-free joke per film, the wrong guess. Label any picture of it "Illustration" for as long as it is on screen. The first render missed this label. Draw nothing later that confirms it, or that denies it with a claim the sources do not make.
- A pun or callback must be literally true and echo an earlier line.
- *General guidance.* If the pun or button rests on a current status (a service or building that may change, a record that may fall), put the as-of date in the pitch, recheck it in Step 2 and again before export, and keep a stable fallback line. Never rest the pun or button on an operator's fault, failure or suspension (next bullet). Story 2's pun rests on a fixed fact: today's station is elevated.
- *General guidance.* The onlooker is the butt of the slapstick, never a real person, worker, passenger, operator, company, community or victim in the story. State a real operator's fault, failure or suspension plainly; do not make it the punchline. A worker's mistake is told straight. Use no stereotypes or invented motives ([Japan research](japan-facts.md)) and no invented dialogue. The onlooker never speaks or mouths the narration ([factual Shorts](factual-shorts.md)).
- *General guidance.* In any shot of a real place, keep the onlooker where the public may stand (a platform behind the yellow line, ground behind a lineside fence, a footpath, a street or a viewing area). He never stands on the track, and he never touches a rail vehicle, moving or stopped. He may stand on rails, lift a train or lean on a car only inside a labelled diagram, map or cross-section. Story 2 kept him behind the lineside fence on the grass bank of the open cut (frames 0–89), in the street, on platforms and inside the map and cross-section.

## Sombre stories

Keep a story standard if anyone was killed or injured in it or in the event that caused it or that it is part of (an earthquake, tsunami, storm, sinking, fire, crash or war), even when the featured train and its passengers were unharmed. A near miss counts as harmless only if nobody was killed or injured in the whole event, not just aboard the featured train. A Shinkansen that braked safely on 11 March 2011 stays standard, and so does a tunnel built after a ferry sank with heavy loss of life. Keep such an idea standard on a funny board (`"format": "standard"` on the pitch). If the user asks for a funny version of such an idea, say in one sentence why it stays standard.

*General guidance.* If the user still insists, tell the harm plainly before any comic device, so the hook has no wrong guess. No line or shot that mentions the harm or its victims may carry a gag, pun, wrong guess, slapstick, comic sound or comic delivery. Put the wrong guess, the gags and both uses of the gesture only in the later engineering explanation, never referring back to the harm, and write `gesture` as an action there rather than in the hook. End on a plain last line, written in `lastLine` in place of the pun and button.

*General guidance.* An animal's natural death, or a person who was only inconvenienced (a missed train, a delay), does not make a story sombre. Tell such a death plainly, with no gag, comic sound or comic delivery, and keep it out of the pun, the button and the line just before the pun, or leave the death out of the film. An inconvenienced person is never the onlooker or the butt.

## What each pitch contains

Fill every standard field. The `opening` is a frame 0 that is already moving, with the onlooker in it. The `mystery` is the question as Joel will ask it, and the `reveal` answers it. The `beats` follow the template: the hook holds the question, wrong guess and clue. The complication runs the explanation through the reveal and the gesture callback. The payoff holds the light fact, the soft fact, today, the last line's pun or callback, the button and the loop. The `replay` stays the standard detail in the first shot that reads differently at the end (story 2: the sunlit tunnel mouth); it is not the spoken `clue`. Then add the `funny` record:

| Field | What to write | Story 2 |
|---|---|---|
| `wrongGuess` | The claim-free literal question or guess, its picture and why nothing later confirms it or denies it with an unsourced claim | "Since when do subways take the stairs?" with the car hopping up a staircase in a bubble |
| `clue` | The line and gag that turn the joke into the clue | "Hint: look at the ground." and the skid on the slope |
| `gesture` | One action in the hook that returns once at the answer | Counting floors 1-2-3 |
| `gags` | At least three `{at, gag, fact}`: the whole second the gag starts, the gag (the onlooker's action, or a prop's where he is off screen) and the fact it carries | Eight, from the slide at 14 s to the dot at 48 s |
| `lastLine` | A literally true pun or callback that echoes an earlier line, then a deadpan button that restates the cause | "Still up in the air." then "The station moved. The valley didn't." |
| `loop` | The last image and how it matches frame 0 | The present-day tunnel mouth, framed like the 1938 portal |

`check` requires each text field, at least three gags, and each gag's `at` from 0 to one second before the duration.

## Rank three

Rank as on a standard board: by the [Japan research](japan-facts.md#choose-ten-and-recommend-three) criteria on a Japan board, otherwise by those in [factual Shorts](factual-shorts.md). Then weigh these questions:

- Does frame 0 show a true incongruity?
- Does the reveal answer the frame-0 question, and does the clue point at it?
- Can the onlooker act out each step of the explanation at a fixed scale?
- Is there a literally true pun or callback that echoes an earlier line, then a deadpan button that restates the cause?
- Was nobody killed or injured in the story or in the event that caused it or that it is part of?

Prefer more fact-carrying gags and a smaller claim-free share. In the recommendation of each funny pitch in the top three, name the gag and the fact it proves; a standard pitch keeps a standard recommendation. Story 2 was not in its standard board's top three. Its strength was an absurd true premise and a mechanism the onlooker could act out.

## Hand off to Steps 2–3

- `select` copies `format` and `funny` into the selection, outside `evidence`, `performance` and `timing`, and `three.mjs init` later carries them into `direction.json`. Treat the record as a plan for the script, not as spoken words.
- The selection's `performance`, camera and sound lines are the standard generic draft. For a funny pitch, replace them with lines written from this guide: voice and picture on frame 0 with no silent hold, the clue within about a second of the guess, gags keyed 0–2 frames ahead of their words, and a quiet pause between the button's two halves.
- *Script.* Write the clean narration from the record and check each joke against the evidence. Story 2 had 162 words in 19 sentences, three of them questions: about 3.0 words per second of runtime, pauses included, read at the default speed.
- *Tagged copy.* Story 2 used seven cues and left the exposition untagged:

| Moment | Cue in story 2 |
|---|---|
| Question | [curious] |
| Wrong guess | [mischievously], read as a dry aside, not a gag voice |
| Deflated number | [short pause] before it: "At Shibuya, [short pause] just 14.7 metres." |
| Reveal | [excited] |
| Soft fact | [softly] |
| Button | [warmly], with a [short pause] between its two halves |

- The pun gets no cue of its own. It is carried by its wording and speed.
- Treat a cue as lasting until the next cue or paragraph break, and preview the joins. Give the wrong guess its own paragraph, start the clue on a new one, and end the soft fact's paragraph before "Today" so the pun reads untagged, as in story 2. If the preview still carries the soft read into the next line, add [happy] before "Today's"; the pun then reads under [happy], so preview that join again and keep the pun fast and dry. Tag [short pause] only before the one deflated figure and between the button's halves. Other key figures get their lead-in from punctuation, as in "The ground at Omotesando: 32.3 metres".
- The [checker](../scripts/check-narration.mjs) has no `[deadpan]` cue. The deadpan comes from the words, the [short pause] between the button's two halves and the onlooker's face. *General guidance:* avoid [laughs] and [sarcastic]. Story 2 used neither.
- Give each number full, even weight. Keep the default speed and add liveliness through pitch and shorter breaths. Finish clean on the last word.

## Notes for later steps

- Key each gag 0–2 frames ahead of its word. Keep one or two deliberately late reactions: the double take starts 11 frames after "out" begins (frame 918) and the shrug 14 frames after "moved" begins (frame 1584).
- Put sight gags in the narration's pauses. The shrug before "The valley didn't." plays in the film's quietest stretch.
- The onlooker leaves and returns in a puff with a pop, never a fade.
- Give every gag a sound on the first frame it can be seen. Story 2 used pop, swish, bounce, a click per counted finger, a clack per step, strain, rub, impact and pencil, 122 cues in all, but its arm sweep on "three railways" (1105–1147) had no sound, and the wave (1351) had none until the light clicks at 1381.
- Captions show one or two words per card, and each card stays up until the next word starts, so hold numbers and punch words by leaving a pause after them: in story 2 "1938." held 40 frames, "2019." 36, "just 14.7" 35, "floor?" 32 and "stairs?" 29. No card is shorter than 4 frames.
- In Step 4, check that the set can show each punch line from the planned camera. "Still up in the air" never showed the drop.
- Funny Clyde builds its world as a Photorealistic film does, in [Step 4](world.md). Story 2's cartoon look was project code. Keep the default look unless the user asks for another.
- *General guidance.* On a series board, reuse the onlooker already established in the series (story 2: teal jacket, brown hat) unless the user asks for a new one, and keep his look the same from film to film. Story 2's lines show the job each part does. Keep "Hint:" as a series signature if the user likes it, but write a fresh wrong guess, pun and button for each film.
