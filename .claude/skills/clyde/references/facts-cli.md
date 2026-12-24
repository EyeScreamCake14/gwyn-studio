# Factual story choices

Use the [offline helper](../scripts/facts.mjs) for a new factual story board. Keep project data in the episode directory. This helper needs only Node.js. It never calls the network, writes narration, chooses a winner or overwrites an existing file. A revision should use a new output path.

## Step 1 · Research and offer choices

For an open Photorealistic or Funny Clyde brief, follow [researching Japan facts](japan-facts.md). For Ricks, follow [its own pitch rules](ricks.md#step-1--ten-ricks-stories). The author researches the sources. The helper organizes and checks the results. Set `F` to the path of the installed helper. Start in the episode directory.

```sh
F=/path/to/clyde/scripts/facts.mjs
node "$F" init pitches.json
```

The default template uses `"focus":"japan"` and `"duration":"per-story"` with ten blank rows and an empty ranking. Use `node "$F" init pitches.json --general` when another topic is requested, and `--ricks` for [Ricks stories](ricks.md#step-1--ten-ricks-stories). A Ricks board carries `"look":"ricks"`, which travels with the selection and opens the Ricks starter. It also needs a `recommendation` on each of the three ranked ideas. `--ricks` stands alone: a Ricks board is already comic, so it takes neither `--general` nor `--funny`. These templates leave the times open for the author. Estimate the [three beats](factual-shorts.md) from each idea’s action and natural delivery. Count simultaneous speech and motion once. Add the beats to get the total. If it falls outside 40–120 seconds, refine the scope and time it again.

For [Funny Clyde](funny-clyde.md), add `--funny` after any seconds, as in `node "$F" init pitches.json --funny` or `node "$F" init fixed.json 90 --general --funny`. Flags follow the seconds in either order. FILE comes first, and the helper refuses a FILE that starts with `--`.

For a specific runtime requested by the user, append the whole seconds, as in `node "$F" init fixed.json 90` or `node "$F" init fixed.json 90 --general`. A numeric board duration applies to all ten rows. Adjust their starter splits to suit the action. Previously saved boards, including those without a focus field, retain their original timing. An approved recording sets production timing later.

| JSON field | How to fill it |
|---|---|
| `duration`, `ideas` | Keep `"per-story"` unless a single length was requested. Supply exactly ten distinct premises. |
| `ideas[].duration`, `ideas[].timingReason` | On per-story boards enter 40–120 whole seconds and one short sentence explaining which action, test or reaction needs the time. Equal totals are fine when the stories warrant them. |
| `id`, `title`, `kind` | Keep IDs 1–10 across follow-ups. Write a specific, accurate title. Choose `event` for a documented incident or `explanation` for a factual principle illustrated by a staged test. |
| `opening`, `mystery` | Describe a first frame that works muted and the question a viewer could ask after seeing it. |
| `beats` | Supply three objects for hook, complication and payoff. Each has whole-second `start` and `end` and a visible `action`. Begin at 0, join exactly and finish at that idea’s duration or the explicitly requested shared duration. Every interval includes its start and excludes its end. |
| `reveal`, `animation`, `replay` | State the supported reason, the change to animate and a detail in the first shot that reads differently at the end. |
| `sources` | Each record needs `publisher`, a direct HTTP(S) `url`, a specific supported `claim` and `role`. Use `mechanism` for evidence of how or why. For an event add a separate page with role `event` for evidence of what occurred. Keep one entry per page in a pitch. |
| `top` | Rank three distinct numeric IDs in order of recommendation, for example `[6,2,9]`. Favor clear stakes, visual proof and a fair reason to look twice. Preserve the original IDs. |

### Additional fields for Japan facts

- Put the place, operator, institution, community or specific national rule in `japan.scope`. Include the prefecture when it helps distinguish locations. Put the relevant date, era or data period in `japan.period`.
- List the direct Japan-specific record first. Its URL becomes the title link. Include at least one other distinct page that independently supports the explanation. Use role `mechanism` for each source explaining a practice or principle. For a documented incident, set the record's role to `event` and keep separate mechanism evidence. Supply a `locator` for every source, such as a section heading, page or table number. Preserve a Japanese heading when that makes the passage easier to find.
- Set `recommendation` on each of the three ranked ideas. State why the particular image and evidence make a compelling short. The helper reads each recommendation by original idea ID, even when the board is reordered.

### Additional fields for Funny Clyde

- A board with `"format":"funny"` applies the format to every pitch. A pitch's own `format`, `funny` or `standard`, overrides the board. Boards without `format` are standard.
- Every funny pitch needs a `funny` record. `wrongGuess`, `clue`, `gesture`, `lastLine` and `loop` each need specific text. `gags` needs at least three `{at, gag, fact}` entries, each with the whole second it starts (0 up to one second before the duration), the gag (the onlooker's action, or a prop's where he is off screen) and the fact it carries. The [Funny Clyde guide](funny-clyde.md#what-each-pitch-contains) explains each field.
- To re-design one idea, copy the board to a new file. Set that pitch's `format` to `funny` and add its record, keeping its number, kind, scope, period and sources, then rewrite the other fields and the duration as in the [re-design steps](funny-clyde.md#when-to-use-it). Keep a story standard if anyone was killed or injured in it or in the event that caused it or that it is part of (an earthquake, tsunami, storm, sinking, fire, crash or war), even when the featured train and its passengers were unharmed.

Read the actual sources before presenting the choices. Check what each page supports and where the evidence stops. Trace recycled reports to their origin. A verified principle alone cannot establish that an incident happened. If the event is unsupported, remove the incident and present only a clearly identified demonstration of the supported principle, or replace the idea. Label any illustrative staging inside a documented event. Clearly signal uncertainty.

```sh
node "$F" check pitches.json
node "$F" board pitches.json choices.md
```

`check` validates structure, joined time ranges, IDs, titles, rankings, source fields and common placeholders. It catches some duplicate page links, including fragments and common tracking parameters. For Japan boards it also checks scope, period, two distinct pages, locators and the three recommendations. For funny pitches it also checks the comic fields and reports how many pitches use the format, but a pass cannot establish that the story is free of harm, that the gags follow the template timing or differ from each other, or that each gag's fact matches a source claim; check these by hand. A `funny` record on a pitch whose format is not funny is ignored. A pass cannot establish Japan relevance, link availability, editorial independence, originality, factual accuracy or audience response. Manually check these first four points. Measure audience response only from actual analytics. `board` validates again and writes a Markdown list with links, durations and evidence. Share the choices and wait for the user to select a number or title.

## Steps 2–7 · Develop the selected idea

After the user chooses, run `node "$F" select pitches.json 6 selection.json`, replacing `6` with the selected ID. The per-story draft carries the chosen `duration` and `timingReason` alongside its timing plan. Keep that explanation outside the spoken copy. A funny pitch also carries `format` and its `funny` record. They reach `direction.json`, but stay out of `evidence` and `timing`, and the draft adds a Funny Clyde line to `recheck`. If a specific premise, recording or existing episode already determines the story, go directly to that stage without inventing a board.

For new Japan and general boards, `directionReference` identifies the [Ricks Clips study](ricksclips-measured.md). It travels to `direction.json` separately from `evidence`. Use the proposed opening, camera hold and reaction to develop the story. Place actual cuts and dissolves after hearing the recording.

1. Check `depiction` and `recheck`. The Japan handoff retains the selected scope, period and source locators. Revisit each passage in context. The `evidence` entries start as pending for production. Confirm every final claim against the original, adding `passage` or page reference, `checkedOn`, material `limits`, dependent `shots` and review `status`. Add records for new claims, changes of scale and any dated quotation. Remove unsupported assertions from picture and voice. Keep [geographic and model evidence](real-world.md) with the production records.
2. Use `performance` to plan the third-person read and any clearly separated dialogue. Write the clean narration only now, then prepare the [performance copy](tagged-narration.md). Keep an approved take intact.
3. Develop `timing` into the [Three.js plan](three.md). This nested object starts with three provisional scenes and exclusive review ranges at 30 fps. Multiply the selected duration in seconds by 30 to get the final boundary. A 40-second film ends at frame 1200 exclusive, a two-minute film at 3600 exclusive. Split the beats where the story requires actual cuts. Replace the generic instructions with specific cameras, movement, sound cues, tests and the shot IDs implemented in the scene code. Retain a comparison landmark and lock the scale for the decisive change.
4. Retime all cues, shot boundaries, review ranges and captions to the actual take. Use `node /path/to/clyde/scripts/three.mjs init film --factual selection.json` to import the selection. For Ricks continue with [its guide](ricks.md#step-4--start-the-project). Otherwise complete the generated timing and proof fields per [factual Shorts](factual-shorts.md). Recheck each evidence link after shot IDs change. Watch the comparison muted, then listen for sync. Review both exports before [Step 9](step8.md).
