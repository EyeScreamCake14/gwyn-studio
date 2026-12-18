# Factual story choices

Use the [offline helper](../scripts/facts.mjs) for a new factual story board. Keep project data in the episode directory. This helper needs only Node.js. It never calls the network, writes narration, chooses a winner or overwrites an existing file. A revision should use a new output path.

## Step 1 · Research and offer choices

Set `F` to the path of the installed helper. Start in the episode directory.

```sh
F=/path/to/clyde/scripts/facts.mjs
node "$F" init pitches.json
```

The template contains ten blank rows, varied starting splits and an empty ranking. The proposed runtime is 65 seconds. For a different brief, append the whole seconds to `init`, as in `node "$F" init short.json 25`. Change the splits to suit the action. The actual recording sets production timing later.

| JSON field | How to fill it |
|---|---|
| `duration`, `ideas` | Use a whole number of seconds and exactly ten distinct premises. |
| `id`, `title`, `kind` | Keep IDs 1–10 across follow-ups. Write a specific, accurate title. Choose `event` for a documented incident or `explanation` for a factual principle illustrated by a staged test. |
| `opening`, `mystery` | Describe a first frame that works muted and the question a viewer could ask after seeing it. |
| `beats` | Supply three objects for hook, complication and payoff. Each has whole-second `start` and `end` and a visible `action`. Begin at 0, join exactly and finish at `duration`. Every interval includes its start and excludes its end. |
| `reveal`, `animation`, `replay` | State the supported reason, the change to animate and a detail in the first shot that reads differently at the end. |
| `sources` | Each record needs `publisher`, a direct HTTP(S) `url`, a specific supported `claim` and `role`. Use `mechanism` for evidence of how or why. For an event add a separate page with role `event` for evidence of what occurred. Keep one entry per page in a pitch. |
| `top` | Rank three distinct numeric IDs in order of recommendation, for example `[6,2,9]`. Favor clear stakes, visual proof and a fair reason to look twice. Preserve the original IDs. |

Read the actual sources before presenting the choices. Check what each page supports and where the evidence stops. Trace recycled reports to their origin. A verified principle alone cannot establish that an incident happened. If the event is unsupported, remove the incident and present only a clearly identified demonstration of the supported principle, or replace the idea. Label any illustrative staging inside a documented event. Clearly signal uncertainty.

```sh
node "$F" check pitches.json
node "$F" board pitches.json choices.md
```

`check` validates structure, joined time ranges, IDs, titles, rankings, source fields and common placeholders. It catches some duplicate page links, including fragments and common tracking parameters. A pass cannot establish link availability, editorial independence, originality, factual accuracy or audience response. Manually check these first four points. Measure audience response only from actual analytics. `board` validates again and writes a Markdown list with links, durations and evidence. Share the choices and wait for the user to select a number or title.

## Steps 2–7 · Develop the selected idea

After the user chooses, run `node "$F" select pitches.json 6 draft.json`, replacing `6` with the selected ID. If a specific premise, recording or existing episode already determines the story, go directly to that stage without inventing a board.

1. Check `depiction` and `recheck`. The `evidence` entries start as pending for production. Confirm every final claim against the original, adding `passage` or page reference, `checkedOn`, material `limits`, dependent `shots` and review `status`. Add records for new claims, changes of scale and any dated quotation. Remove unsupported assertions from picture and voice. Keep [geographic and model evidence](real-world.md) with the production records.
2. Use `performance` to plan the third-person read and any clearly separated dialogue. Write the clean narration only now, then prepare the [performance copy](tagged-narration.md). Keep an approved take intact.
3. Develop `timing` into the [Three.js plan](three.md). This nested object starts with three provisional scenes and exclusive review ranges at 30 fps. At 65 seconds the final boundary is frame 1950 and the last displayed frame is 1949. Split the beats where the story requires actual cuts. Replace the generic instructions with specific cameras, movement, sound cues, tests and the shot IDs implemented in the scene code. Retain a comparison landmark and lock the scale for the decisive change.
4. Retime all cues, shot boundaries, review ranges and captions to the actual take. Use `node /path/to/clyde/scripts/three.mjs init film --factual selection.json` to import the selection, then complete the generated timing and proof fields per [factual Shorts](factual-shorts.md). Recheck each evidence link after shot IDs change. Watch the comparison muted, then listen for sync. Review both exports before [Step 9](step8.md).
