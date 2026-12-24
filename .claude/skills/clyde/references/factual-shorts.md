# A CLYDE factual Short, from a clue to an explanation

This guide is for **Photorealistic** and **Funny Clyde** films. Funny Clyde also follows the [Funny Clyde format](funny-clyde.md) from Step 1 through the tagged narration, then its [notes for later steps](funny-clyde.md#notes-for-later-steps) and the onlooker rules in [keep it factual](funny-clyde.md#keep-it-factual) in Steps 4–8. For Ricks, use [the Ricks guide](ricks.md).

For each new vertical story, recommend a runtime of **40–120 whole seconds** based on what the viewer needs to see and hear. A different requested length, selected format, existing edit or locked take takes precedence. Use the [Ricks Clips study](ricksclips-measured.md) as the primary guide for framing, movement, speech-led edits, caption rhythm and sound. All scripts, scenes, models, camera paths, characters and sounds should be original or cleared for use.

## 1 · Give the viewer a reason to look again

Start with [Japan facts](japan-facts.md) for an open brief. Narrow the research to the requested theme and follow any explicit alternative. Read a Japan-specific record and check the explanation independently. Keep each claim within the documented place, population and period. When the user names a specific premise, verify it directly and skip the choice board.

Look for ordinary design features that appear wrong, natural processes that seem to run backwards, well documented rescues and discoveries, and puzzling evidence from real events. Mix disciplines, protagonists, locations and outcomes. A complaint about a design, a loss, a mistaken belief or a rival needs support before the narrator attributes it to a real person.

For each candidate, locate the specific observation or event in a primary record or reliable institutional account. Check the underlying explanation against an independent technical or scientific source. Inspect the pages, record the relevant passage and its limits, check quantities in their original units, and trace reports back to their origin. Correct contradictions or choose a better supported candidate. Claims of first, only, fastest or impossible require particular scrutiny. An appealing animation never establishes causation.

Use [the board commands](facts-cli.md) and keep the validated board with the episode. Give the audience exactly ten numbered choices. Make every title a useful link to the source or the detailed entry. Include the opening visual, mystery, three timed actions with durations, explanation, animation idea, clue to revisit and direct source links. Label each documented event or illustrated explanation and flag any staged depiction inside an event. Rank three IDs by the clarity of the first image, the visible stakes, strength of evidence and whether the reveal changes the meaning of a detail. Give a reason for each. For a funny board or pitch, follow the [Funny Clyde format](funny-clyde.md). Wait for selection. A direct, already selected premise needs the same research and no invented alternatives.

**Time each idea independently.** Sketch the hook, the complication and its visible test, then the payoff and reaction. Estimate how long each takes to show and explain at a natural pace. Count overlapping speech and action once. Leave room for a silent comparison or a difficult name. Add the three durations, show the total as m:ss beside the title and explain which part determines the length. Apply the same method to a directly requested premise.

| Illustrative pitch | Hook | Complication and test | Payoff | Total | Why it fits |
|---|---:|---:|---:|---:|---|
| Can you tell two coins apart by touch? | 5 s | 24 s | 11 s | 0:40 | A fingertip traces one rim. The viewer can check the difference on the other coin. |
| Where does the water go when this street floods? | 7 s | 70 s | 19 s | 1:36 | A map locates the inlet, a cutaway traces the route and a return to the street shows the result. |

These examples illustrate pacing only. If a pitch feels thin at 40 seconds, find a useful visual test or replace the pitch. If it needs more than two minutes, narrow the question and preserve the evidence. Stories can share a runtime when their actions take the same time.

## 2 · Turn the selected evidence into a scene

Run the selection command only on the chosen idea. Fill the source review in the plan before sign-off. If the user chose a premise directly, build the same records from scratch. Preserve the original verified observation, the alternative explanation, and the thing the viewer can see that distinguishes them. Write the final answer to the mystery in one plain sentence first. Then decide what the viewer needs to notice to get there.

Carry the chosen runtime and three beat boundaries into the draft. This worked example breaks a 1:05 story into shots. Plan around the selected story’s own evidence and holds.

| Illustrative time | Direct the eye | Direct the words |
|---|---|---|
| 0–3 s | Open on the odd action and a hint of the stakes. | Use a specific verb. Skip greetings and the title. |
| 3–11 s | Follow a moving object to show scale and a human consequence. | Establish what is at risk in one breath. |
| 11–22 s | Show an obstacle. Let a plausible alternative earn the viewer’s trust. | Frame predictions as questions when intent is unknown. |
| 22–34 s | Show the apparent winner using a fair comparison. | Make the immediate advantage audible. Allow a beat to notice it. |
| 34–46 s | Change one condition and revisit the opening detail. | A short change of pace can announce the turn. |
| 46–56 s | Keep a reference edge in view. Let the viewer see the first change. | Name the cause in everyday language and connect it to the result. |
| 56–65 s | Finish the motion, then cut to a witness or the consequence. Return to the clue. | Answer the original question. Leave space to hear and see it land. |

Collapse or move these boundaries as needed. A real event may need a timeline, a rescue may need a map, and a discovery may need a control experiment. If there is no failure, show the observation that rules out the obvious guess. For documented events, mark reconstructions and distinguish observation from inference on screen or in the spoken copy. A diagram can illustrate what would happen under different conditions. Never present the counterfactual as footage of the event. For a factual film, literal action, color overlays and time compression should be distinguishable.

## 3 · Record a clear point of view

Joel speaks as an off-camera, third-person narrator. Keep the main track conversational. Start curious, become matter-of-fact with the comparison, pause for the clue and let the last sentence resolve the question. Estimate the word budget from the selected runtime minus silent action and pauses, multiplied by the narrator’s natural words per second. For a 40-second story with six silent seconds, a pace of 150 words per minute allows about 85 words. Read aloud and shorten before increasing pace. Keep figures speakable. Save the clean and [performance](tagged-narration.md) texts separately. Never put tags in captions or mouth the narrator's words on a silent witness. For Funny Clyde, follow the [delivery cues](funny-clyde.md#hand-off-to-steps-23). The deadpan comes from the words, the short pause between the button's two halves and the onlooker's face, not from a gag voice.

Use separate named ElevenLabs takes for necessary dialogue. Preserve approved casting, including Joel for Ren and Bella for his sister in that series. Attribute supported quotes accurately. Avoid invented dialogue in documentary scenes. For an illustration, make any imagined speech and speaker clear. Do not borrow lines or voices from unrelated recordings. A local test read is only for an identified technical demo or requested audition. Production uses the approved recording and word or phrase onsets. Voice branding is a preference, never permission to clone a voice.

## 4 · Generate the world

From the episode directory, set S to the skill directory. The following uses the selected draft.

```sh
node "$S/scripts/three.mjs" init film --factual selection.json
cd film
npm ci
```

For a directly requested premise, omit `selection.json` and replace the blank project’s `durationInFrames` in `assets/timing.json` with the planned seconds × 30. For a board selection, the initializer imports the chosen timing into `assets/timing.json` and saves `direction.json` for the writer. The draft is intentionally incomplete. It also opens an empty photoreal `world` record. Follow [world generation](world.md): set the real place, period and sun for the documented date and time, gather licensed skies, surfaces and models with checksums, and build one physically lit set in metres. Check world plates against the reference photographs before planning shots. Keep all factual work on this path. The plain initializer retains the harbor smoke test, now in a photoreal world, and supports fiction. Existing projects stay in their own format.

## 5–8 · One timecoded, testable production plan

Finish the scenes, replace src/shots.js, and set integer frame boundaries from the actual recording. Mark each revealing move and the hold that follows. Try placing the centre of a change of view about five frames after the spoken clause begins at 30 fps. Review by ear and keep comparisons clear. Stage every shot inside the Step 4 world.

- **Picture.** Set the proof fields in the [renderer guide](../assets/three/README.md#factual-films). Map each claim to a shot. Show [real maps and models](real-world.md) where applicable. Use the Step 4 world for volume, parallax and real sun shadows, and ground the inked cast with `inked()`. Maintain the cast’s silhouette, props and costume. Use a glance, a lean, a hand or a change of grip to motivate camera travel. End each move on a piece of evidence. Settle the camera before the change. A geometry, pose or material change must carry the explanation even with effects disabled. Diagram arrows and a repeating color may explain an invisible force. Keep reaction motion local to the actor.
- **Continuity.** Establish a landmark and scale, reuse the lens, change one condition and update both views from a shared clock. For a mechanism, choose units, equations or measured paths and describe assumptions. State which quantities are illustrative. Validate first motion, contact, result and settling independently. Protect the decisive interval with sightlines and an uninterrupted view. Cut on the resulting state. Apply [continuity checks](motion-review.md) to every new angle.
- **Voice and captions.** Preserve the approved take. Align each clean phrase to audible speech, including first and last consonants. In a 540 × 960 logical view the factual dock defaults to x 239, y 636. The width leaves room for the Shorts action rail. Choose a higher y position on screen by decreasing its value. Split phrases that would compress too far. Check badges and outline against faces, hands, signs and the moving proof. Honor text-free requests.
- **Music and effects.** Score the prediction with space, thin the music before the change, accent actual contact and resolve after the result. Use sound perspective. Distinguish a musical accent from a physical sound that would be impossible in the scene. Start with a steady bed about 19 LU below speech. Reduce its level if it masks words. Verify effects against frames, then listen to the encoded mix through the tail.
- **Verification.** Check the timing schema, subject guards and complete renders. Inspect the decisive action muted at phone scale. Then listen without picture. Both should communicate the same result. Compare first and final sightings of the clue, shot transitions and nearby frames. Reopen sources if the final words or images add a factual claim. Test both actual exports for decode, playback and seeking, and report the device or emulator used. Report unverified physical-device playback explicitly.

## 9 · Learn from evidence

Use the [production review](step8.md) for every final and revision. Record any simulated conditions, unresolved factual uncertainties, correction and recheck. Keep the learning report separate from public-facing captions. Track [average percentage viewed](https://support.google.com/youtube/answer/12220281?hl=en) as a test objective of 80–120%. Multiply the delivered runtime by 0.8 and 1.2 to get the corresponding average viewing times among those who stayed. Track “Stayed to watch” separately. Only use actual channel data for outcomes. With user-provided analytics, record the exact cut and reporting window, inspect drop-offs at specific frames, and try one measured change per revision. A spike can also indicate confusion. Never claim guaranteed performance.
