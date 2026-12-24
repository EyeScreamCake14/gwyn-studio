# CLYDE release history

## 3.8.0 · 24 December 2026 · Three story types: Photorealistic, Ricks and Funny Clyde

Two lines grew from 3.6.3 at the same time and both reached a "3.7.0". The line on `main` added the Ricks story type, with its own 3.6.4 and 3.7.0. The working line added the shadow and cast fixes of 3.6.4 to 3.6.7 and the Funny Clyde format in its own 3.7.0. The user asked for Funny Clyde to sit beside Ricks, so 3.8.0 joins the two and makes Funny Clyde the third story type. Both lines' entries follow, each marked with its line.

Step 1 now asks which of three story types to create, **Photorealistic**, **Ricks** or **Funny Clyde**, and waits for the answer. Funny Clyde researches, times and sources its ideas as Photorealistic does, starts its board with `facts.mjs init pitches.json --funny` and designs each pitch in the [Funny Clyde format](references/funny-clyde.md). Its films build their world as Photorealistic films do. A story where anyone was killed or injured stays a standard pitch on a Funny Clyde board and is made as a Photorealistic film, unless the user still insists, as in the guide's [sombre stories](references/funny-clyde.md#sombre-stories). SKILL.md, `agents/openai.yaml`, `factual-shorts.md`, `facts-cli.md`, `funny-clyde.md`, `ricks.md`, `three.md` and `world.md` now name three story types.

One board helper serves all three. The third argument of `newBoard` names the story type: `standard`, `funny` or `ricks`. A Ricks board is saved with `"look":"ricks"` and a Funny Clyde board with `"format":"funny"`, so boards from before either line still read as Photorealistic. `init` accepts `--general`, `--funny` and `--ricks`, each once, after any seconds. `--ricks` stands alone, because a Ricks board is general and already comic. `check` refuses Funny Clyde on a Ricks board, whether it is set on the board or on a pitch, and `three.mjs init` refuses to open a Funny Clyde selection with `--ricks` or `--ricks-film`, because Funny Clyde is made as a Photorealistic film.

Both 3.6.4 entries fixed the same mismatch between the Node and Python hand-evidence fingerprints. This release keeps the working line's `hand_review.py`, which hashes the same files in the same order as `main`'s, and keeps both lines' tests.

A new test file, `types.test.mjs`, has five tests: each story type's init flag and the refused flag combinations, the story type in `newBoard`'s third argument, Funny Clyde refused on a Ricks board or pitch, each selection carrying only its own type, and a Funny Clyde selection refused by the Ricks starters. They fail on both earlier 3.7.0 helpers. The Ricks line's Step 1 test now expects three story types.

Checks run on the merged release:
- The skill suite: 99 of 99.
- The saved board `projects/japan-train-facts/pitches.json` gives byte-identical `check`, `board` and `select` output for all ten IDs from this release and from both earlier 3.7.0 helpers, and `select 2` still matches the saved story 2 `selection.json`.
- Fresh projects pass their checks: portrait (208 of 208), Ricks sample (218 of 219, one skipped by design because the sample has a single shot), Ricks worked example (222 of 222) and classic `init-examples` (27 of 27).
- Story 2 as a Funny Clyde pitch checks, selects and opens a photoreal project whose `direction.json` carries the comic plan. `init --ricks --funny` stops with the usage message.

## 3.7.0 (Funny Clyde line) · 24 December 2026 · Funny Clyde, a comic story format for Step 1

Step 1 had one way to design a story. The user asked for a second format, Funny Clyde, built from what worked in story 2, "The Subway on the Third Floor". That film is funny and still factual: it opens on a true question that sounds absurd, makes one wrong guess that claims nothing ("Since when do subways take the stairs?"), and has one onlooker act out most facts on their words; where he is off screen a prop gag carries the fact (map glow and rivers, flip counter, sliding dot). It ends on a literally true pun that echoes an earlier line, then a deadpan button that restates the cause, and the cut loops back to frame 0. About 88% of its 54.47 s carries a fact, and its one claim-free joke lasts 2.33 s. Its pitch on the standard board had the premise and a stick figure counting floors, but not the wrong guess, the gags, the pun or the button.

The new [Funny Clyde guide](references/funny-clyde.md) sets out the format, measured from story 2. It covers when to use it, how to re-design an existing idea while keeping its number, kind, scope, period and sources, and a beat template with story 2's seconds and runtime shares. It lists the gags with the facts they carry, targets for a new design, the fact rules for jokes, where the onlooker may stand and the comic fields of a pitch. It also covers ranking, the hand-off to the script and tagged narration, and notes for later steps. Its sombre rule: keep a story standard if anyone was killed or injured in it or in the event that caused it or that it is part of (an earthquake, tsunami, storm, sinking, fire, crash or war), even when the featured train and its passengers were unharmed. SKILL.md Step 1, `facts-cli.md`, `factual-shorts.md`, `tagged-narration.md` and `japan-facts.md` link to it.

The board helper's support is opt-in. `facts.mjs init FILE [SECONDS] [--general] [--funny]` writes a board with `"format":"funny"` and a blank `funny` record on every pitch. Flags follow the seconds, once each, in either order. Every command (`init`, `check`, `board` and `select`) now refuses a FILE that starts with `--`, so a flag given without a file name no longer writes a board to a file named after the flag, as 3.6.7 did with `init --general`. A pitch's own `format` overrides the board's. For every pitch whose format is funny, `check` requires `funny.wrongGuess`, `clue`, `gesture`, `lastLine` and `loop` as specific text. It also requires at least three `funny.gags`, each with a whole-second `at` inside the runtime, a `gag` and the `fact` it carries. Any other format value is refused. `check` reports how many pitches use the format, and `board` shows the comic fields under each funny pitch with a "Funny Clyde" label. `select` copies `format` and a deep copy of `funny` into the selection, and so into `direction.json`. They stay out of `evidence`, `performance` and `timing`. The selection also adds a Funny Clyde line to `recheck`.

A new test file, `funny.test.mjs`, has eight tests. They cover the template and init flags, a flag given in place of FILE, the required comic fields, board and pitch formats, invalid format values, the rendered board, the selection through `three.mjs init`, and a select whose comic record has nested extra keys. All eight failed on 3.6.7, which ignored the third `newBoard` argument and the `format` and `funny` keys, refused `init FILE --funny`, and wrote `init --funny` to a file named `--funny`. All eight pass on 3.7.0. The funny pitch in the fixture is story 2 re-expressed in the format, with its four public source pages (`scripts/funny-clyde.fixture.json`). The other nine rows are invented.

Checks run on the staged release:
- The skill suite: 88 of 88.
- The saved board `projects/japan-train-facts/pitches.json` checks with the same message as before. `board` rewrites `choices.md` byte for byte. `select` gives the saved story 2 `selection.json` byte for byte and the same draft as 3.6.7 for the other nine IDs.
- The same board with idea 2 re-designed as the fixture checks ("Funny Clyde fields on 1 idea"), renders and selects. A second `select` to the same path refuses to overwrite.
- In separate copies of 3.7.0, each of eight mutations failed at least one new test: no fact check on a gag, a null board format accepted, gags shared with the board on select, nested extra keys shared with the board on select, the board format ignored by its pitches, a gag allowed at the last second, no recheck line, and a FILE that starts with `--` accepted.
- No renderer, starter or classic file changed.
- After installing, the installed copy passes the skill suite (88 of 88). A fresh portrait project passes `npm run check` (206 of 206), and a fresh classic `init-examples` project passes its check (27 of 27). The saved board with idea 2 re-designed checks, renders and selects from the installed helper, and `three.mjs init --factual` on that selection writes `format` and all eight gags to `direction.json` and neither to `assets/timing.json`. `init --funny` without a file name stops with the usage message.
- Five rounds of independent review checked the guide against story 2's word frames, shot code, captions, mix and delivered frames, ran a dry re-design of another board idea from the guide alone, and fixed what they confirmed.

Boards, selections and projects without `format` behave exactly as before. A funny board checked with an older helper, or with the Ricks line's 3.7.0, passes without its comic fields being checked, so use this 3.7.0 or 3.8.0 and later for Funny Clyde. The format does not choose a look. Story 2's cartoon look remains project code.

## 3.7.0 (Ricks line, on main) · 24 December 2026 · Two story types

Step 1 now asks which story type to create, **Photorealistic** or **Ricks**, and waits for the answer. Photorealistic is the original Clyde, unchanged. Ricks is new. It tells comic storybook fables on a painted 3D bridge with a recurring cast, crowds, ducks and a set of reusable jokes, acting moves and camera moves. See [the Ricks guide](references/ricks.md).

Figure proportions, lens and lighting were studied from a video by the Ricks Clips channel. The set, cast, costumes, props, colours, stories and code are this project's own. Ricks is this project's name for the style and is not affiliated with the channel.

`facts.mjs init FILE --ricks` starts a board of ten Ricks stories, and the selection opens the matching starter. `three.mjs init DIR --ricks` creates a three-second sample. `three.mjs init DIR --ricks-film` creates the complete worked example without its voice recording. The base starter gained the `ricks` world look and one hook that lets a Ricks scene draw itself. Photorealistic sample frames are identical before and after the change.

## 3.6.7 · 24 December 2026 · Steady cascaded shadows for slow zoom holds

With cascaded shadows, a slow zoom in a held view made shadow edges shimmer. Three's CSM sizes each cascade's shadow box from the camera's field of view, so every frame of a zoom gave the shadow maps a new texel size. Three snaps each cascade's centre to whole texels, and with the centres thousands of texels from the light-space origin, the snapped centre jumped by about half a texel a frame. Found on story 2, "The Subway on the Third Floor". Its building shot holds the view while the lens zooms from fov 68 to 67.82 over 25 frames, and a shadow edge on a wall flickered at 15 Hz.

The fix is opt-in. `realWorld({ shadow: { steadyFov } })`, or the new `steadyShadows(scene, fov)` after `realWorld()`, sets a field of view in degrees. `cascade()` then fits the cascades to the wider of that and the camera's own field of view, and gives the camera back its own field of view and projection before the frame renders. The boxes keep one size through the zoom, so three's texel snap holds the shadows still. `steadyShadows()` throws if the scene has no `realWorld()`, and `npm run check` rejects a `world.shadow.steadyFov` that is not a field of view from 1 to 179 degrees. Without `steadyFov`, `cascade()` calls `csm.updateFrustums()` exactly as before. On the film, `steadyShadows(scene, 68)` in the building shot brought the A-B-A luma change on the shimmering tile, as the mean second difference across the hold, from 8.83 to 0.05. Sample frames from four other shots (960, 1060, 1093 and 1530) rendered byte-identical to the unmodified source.

A new starter test, `steady.test.mjs`, presents a held view about 520 m from the origin with three cascades through the film's zoom, using the stand-in renderer from `cascade.test.mjs`. With `steadyFov: 68` it checks that every cascade keeps the same box and its light stays in the same place in all 25 frames, that the cascades are fitted once a frame at fov 68, and that the camera gets back its own fov and projection. It checks that `steadyShadows()` throws before `realWorld()` and opts in a world built without `steadyFov`, and that a view wider than `steadyFov` (fov 75) gets the same cascades as a world without it. Without `steadyFov` it checks that `cascade()` fits the cascades once a frame to the camera as it is, with the same boxes as calling three's CSM directly, that it never sets the camera's fov, and that the boxes follow the zoom frame by frame. Two of its three tests failed on 3.6.6. The first failed at frame 1, where cascade 0 measured 31.5768 m across against 31.5813 m at frame 0, and the second because there was no `steadyShadows()`. The test without `steadyFov` passed on both. All three pass on 3.6.7. `world.test.mjs` now accepts a plan with `steadyFov: 68` and rejects `steadyFov: 0`; the rejection failed on 3.6.6, which accepted any value, and passes on 3.6.7.

Checks run on the staged release:
- The skill suite: 80 of 80.
- A fresh portrait project: `npm run check`, 206 of 206 including the new tests, `motion_test.py`, the demo, the preflight, the render at 360 × 640, both encodes, `verify.py` on both copies (90 frames verified, 0 review flags each) and the viewer.
- The demo rendered on 3.6.6 and 3.6.7 at 360 × 640: all 90 frames are byte-identical. The demo has no cascades, so this is expected.
- The test's held view on 3.6.6, with 2048 shadow maps: through the zoom, the cascade lights moved across the light by 0.44 texels a frame on average in the nearest cascade (at most 1.21), and by 0.16 and 0.54 in the other two. With `steadyFov` on 3.6.7 they did not move, and without it 3.6.7 moved them exactly as 3.6.6 did.
- The demo with cascades on (`cascades: 3, far: 120`) and a slow zoom on its held view (fov 54 to 53.86 over frames 25–45): frames 24–45 are byte-identical on 3.6.6 and on 3.6.7 without `steadyFov`. With `steadyFov: 54`, the 20 zooming frames changed by at most 10 levels, with at most 1,029 pixels a frame (0.45%) having any channel more than 2 levels apart, along shadowed plank edges. The demo's still surfaces carry few hard shadow edges, so its shimmer stayed within the frame's noise, even with 512 shadow maps or the set moved 500 m out. The film's measurement above is the visual check.
- In separate copies of 3.6.7, each of five mutations failed the new test: no field of view given back, a stale projection, `steadyFov` used when the camera is wider, steady cascades always on, and `steadyShadows()` without a world not throwing.
- Classic starter files are byte-identical to 3.6.6, so the classic path is unchanged.

Films without `steadyFov` render exactly as before, with or without cascades. Use it for a held view or a dolly whose lens zooms slowly in a world with cascades, and set it to the shot's widest field of view or wider. A wider camera view falls back to the camera's own fit, and a much wider `steadyFov` costs some shadow sharpness. Projects made from earlier releases can copy `cascade()` and `steadyShadows()` from the new `src/photoreal.js`, add the `steadyFov` line to the settings at the end of `realWorld()`, and add `steady.test.mjs`.

## 3.6.6 · 23 December 2026 · The inked cast keeps its drawn colours

In a photoreal world with post-processing (the default, with ambient occlusion and bloom), `compose()` drew the inked cast cards in the same render pass as the set. The output pass's Neutral tone mapping then darkened the drawn colours. Ink drawn #312426 came out #1e0509, hand balls drawn #3d2e33 came out #260a16 and skin drawn #fcf2df came out #e4dcc9, and close-ups had 5–9% pure-black pixels against a 0.5–3% target. GTAO also hides sprites while it measures occlusion and then multiplies that occlusion over the whole frame, so the set behind a card printed onto it: rails, poles and walls showed through faces and jackets as faint bands. Found on the Takanawa cartoon remake. A rig check measured the crushed colours, and turning ambient occlusion off removed the ghosting.

`compose()` now renders the set with the inked cards hidden. A new `castOver()` then draws only those cards onto the canvas after the composer, on their own camera layer, with no tone mapping, no clearing, no shadow updates and no background. Each card is drawn through a cached copy of its material that follows the card's drawing, tint, opacity and fog. The copy has `toneMapped` off and a fragment test that discards anything behind the set's own depth, so walls, rails and the ground still hide the cast. Both composer buffers now always keep a depth texture for this. The hardware depth test is off on the copies, because the canvas depth buffer is not the set's; with it on, the cards vanished. The card's material and layers, the camera layers and the renderer settings are given back after every frame. On the Takanawa film the same shots measured ink #332727 and skin #f9ede1 (JPEG modes) and 0.6–1.0% black, the ghosting was gone, and painting the set's depth texture over the card area confirmed that the set still hides the cards.

A new starter test, `cast.test.mjs`, presents a photoreal world with an inked `player()` card and a plain sprite through the composer, using a recording stand-in renderer. It checks that the set pass leaves out the inked card but keeps the plain sprite and the card's shadow proxy, and that a last render draws only the card onto the canvas. During that render tone mapping is off and autoClear is false. The card's copy has `toneMapped` and `depthTest` off, shares the card's drawing, and its shader discards fragments behind the set pass's own depth texture. It also checks that the card, camera and renderer are given back, that a later frame reuses the copy and follows the card's tint, opacity and drawing, that a hidden card is drawn in neither pass, and that depth of field and `post: false` keep the old path. Four of its seven tests failed on 3.6.5, because its set pass drew the inked card and there was no cast pass. The three that cover a hidden card, depth of field and `post: false` passed on both. All seven pass on 3.6.6.

Checks run on the staged release:
- The skill suite: 80 of 80.
- A fresh portrait project: `npm run check`, 202 of 202 including the new test, `motion_test.py`, the demo, the preflight, the render, both encodes, `verify.py` on both copies (90 frames verified, 0 review flags each) and the viewer.
- The demo rendered on 3.6.5 and 3.6.6: the keeper is on screen in all 90 frames, so all 90 changed, by 130,469–199,249 pixels a frame (18% on average) and at most 90 levels. Decoded audio is identical, and the length is unchanged at 90 frames. On the card, in 11 frames from both shots, the ink drawn #20192a measured #10031f–#11021f on 3.6.5 and #201929 on 3.6.6. Skin drawn #fffdf5 measured #eadbd4–#f3f0e9 on 3.6.5 and #fffdf6 on 3.6.6 (JPEG modes). Black pixels (luma under 5) on the card fell from 0.02–0.18% to 0. The demo's ink is lighter than the Takanawa film's, so it crushed less. On 3.6.5 the pier's plank lines showed across the keeper's jacket. Row banding across the jacket measured 14–26 levels on 3.6.5 and 2–7 on 3.6.6, where what remains is the drawn shading. More than 24 pixels outside the card's box, the 3.6.5 and 3.6.6 frames differ by at most 8 levels, consistent with the card's own bloom on 3.6.5.
- The same 11 frames with the card hidden are identical on 3.6.5 and 3.6.6. In 3.6.6, the set more than 24 pixels outside the card's box is identical whether the card is shown or hidden.
- A rail and a post added in front of the keeper (4 frames) still hide the card on 3.6.6. Where they cover it, the 3.6.6 frame is on average within 1.8–2.6 levels of the 3.6.5 frame and 39–81 levels from the uncovered card.
- Classic starter files are byte-identical to 3.6.5, so the classic path is unchanged.

With depth of field the cards still go through the set pass so the lens can blur them with the set, and they are tone-mapped as before. A world with `post: false` renders directly and is unchanged, as are toon films and path-traced stills. With post-processing on and no depth of field, the cards no longer follow `exposure` or the tone mapping choice and no longer bloom. Grade a card in shade or warm light with `inked(…, { grade })`. Projects made from earlier releases can copy `compose()` and `castOver()`, with the constants above `castOver()`, from the new `src/photoreal.js`, and add `cast.test.mjs`.

## 3.6.5 · 22 December 2026 · Cascaded shadows on shared materials

With cascaded shadows (`shadow: { cascades: 3 }`), a frame's lighting depended on where the render started. `mat()`, `procedural()` and a set's own material cache share one material between shots, but each shot builds its own CSM. The second shot to use a shared material called `csm.setupMaterial()` again. That replaced the material's shader hook, and the cascade chunks were never added back. The next program built from it took the full sun from every cascade light and lost the cascade shadows. Frames rendered after another shot came out over-lit and flatter than the same frames rendered first. Found on the Takanawa film. Its 4-way parallel render mixed the two looks, and one cut showed a visible jump in brightness.

`cascade()` now keeps the material's hook runner and points it at the current shot's CSM. A program already compiled in an earlier shot is handed to the current shot's CSM, so its cascade uniforms follow the shot on screen. A new starter test, `cascade.test.mjs`, presents two shots that share a `mat()` material with cascades on. It checks that the later shot still compiles the cascade shader, that its CSM drives the program, and that a material used by one shot is set up once. Two of its three tests failed on 3.6.4, and all three pass on 3.6.5.

Checks run on the staged release:
- The skill suite: 80 of 80.
- A fresh portrait project: `npm run check`, 195 of 195 including the new test, `motion_test.py`, the demo, the preflight, the render, both encodes, `verify.py` on both copies, and the viewer.
- The same demo rendered on 3.6.4 and 3.6.5: all 90 frames are identical, the decoded audio is identical and the length is unchanged. The demo has no cascades, so this is expected.
- The demo with cascades on, one `mat()` rug on the pier and a spare lamp in its second shot: frame 70 rendered alone and after frame 10. On 3.6.4 the two differed in 14,531 pixels by more than 8 levels (largest 88), with the rug washed out. On 3.6.5 they are identical.
- Classic starter files are byte-identical to 3.6.4, so the classic path is unchanged.

Films without cascaded shadows render exactly as before. Projects made from earlier releases can copy the `cascade()` function from the new `src/photoreal.js`.

## 3.6.4 (working line) · 22 December 2026 · Hand evidence in films with a Step 4 world

`verify.py` could not verify any film whose project has a Step 4 world. `hand-pass.mjs` signs the plan, the renderer, the shot code and every file under `assets/world`. `hand_review.py` signed the same files except the world, so the two signatures never matched when `assets/world` held files. Every verification then stopped with "Failed or stale hand evidence. Run full preflight again", even straight after a full preflight. Running the preflight again could not fix it. Found while verifying the Takanawa film, whose world holds 23 licensed assets.

`hand_review.py` now signs the files under `assets/world` in sorted order, between `hand-pass.mjs` and the shot code, the same as `hand-pass.mjs`. A new starter test, `handreview.test.mjs`, computes both signatures in temporary projects with no world, with a nested world, and with one world file changed. Both signatures must match in every case, and the world must change them. The test failed on 3.6.3 and passes on 3.6.4. It skips itself where Python or Pillow is missing.

Checks run on the staged release:
- The skill suite: 80 of 80.
- A fresh portrait project: `npm run check`, 192 of 192 including the new test, `motion_test.py`, the demo, the preflight, the render, both encodes, `verify.py` on both copies with a file under `assets/world`, and the viewer.
- The same demo rendered on 3.6.3 and 3.6.4: all 90 frames are identical, the decoded audio is identical and the length is unchanged.
- A classic `init-examples` project: 27 of 27.

No rendering, timing, caption, mix or encoding code changed. Projects made from 3.6.3 can copy the new `hand_review.py` into place.

## 3.6.4 (line on main) · 22 December 2026 · Photoreal projects pass verification

`verify.py` rejected every project with an `assets/world` folder as having stale hand evidence, even straight after a complete preflight. The Node hand pass fingerprints the world assets and the Python verifier did not, so the two fingerprints never matched. `hand_review.py` now hashes the same files in the same order. `signature.test.mjs` compares both fingerprints with and without nested world assets. The same fix is in GWYN 3.4.

## 3.6.3 · 21 December 2026 · Story length in Step 1

Each new pitch gets its own runtime of 40–120 seconds based on the action, explanation and payoff. The [story board](references/facts-cli.md) shows the estimate beside each title and in the top three. Each pitch explains why the time fits.

The board helper validates the total against that story’s three beats. Selecting an idea carries its runtime, reasoning, scene cuts and review ranges into the production plan. Fixed briefs, saved boards, existing episodes and approved recordings keep their timing.

## 3.6.2 · 21 December 2026 · Ricks Clips directing study

The repository exposes Clyde to Codex through a link to the same folder used by Claude Code. The skill commands work through both paths. Project-specific originality terms can be supplied through a local file using `CLYDE_ORIGINALITY_TERMS_FILE`. Keep it outside the shared skill.

New films use the [Ricks Clips study](references/ricksclips-measured.md) for story selection, framing, camera holds, edits, captions, sound and review. The study covers [one Short](https://www.youtube.com/shorts/PLe2Gu3FDuA) attributed to [Ricks Clips](https://www.youtube.com/@RicksClips3000) by YouTube metadata. It replaces the previous directing breakdown and the combined figures from two examples. Measurements describe the sample and serve as guidance.

New selections carry the channel and sample links in `directionReference` and the project’s `direction.json`. Factual evidence and spoken copy stay separate. The camera notes carry the chosen opening, the comparison and the clue to revisit. New tests check the study links and the transfer from story selection to a factual project.

Japan facts, the 65-second target, the photoreal default, the six-prompt v3 format and existing productions retain their settings. The player and the classic set label now use subject-neutral wording. This release changes no rendering algorithm or dependency.

## 3.6.1 · 21 December 2026 · Japan facts in Step 1

New factual boards default to ten Japan stories. The [research guide](references/japan-facts.md) covers Japanese and English research, local records, independent explanations, dates, geographic scope and fair comparisons. Rank the top three by evidence and visual storytelling, explain each pick and wait for the user's selection.

The [board helper](references/facts-cli.md) checks for scope, period, at least two distinct source pages, a passage locator for every page and reasons for the three recommendations. It preserves the context and locators in the selected draft. The author still reads each page and checks the claims. Existing boards remain readable and an explicit different topic uses the general board. Production steps 2–9 and the renderers are unchanged.

Nine additional tests cover the Japan template, evidence fields, rankings, selected draft, old boards and command options. The skill suite now has 72 checks, including the six originality and link checks.

## 3.6 · 21 December 2026 · Camera timing, composition, cast and focus

The [staging guide](assets/three/STAGING.md) connects the new controls to planning, shot updates, preflight, finishing and review. All controls are opt-in. This release keeps the existing dependencies, camera presets, numeric focus path, captions and classic workflow.

- Camera marks can span uneven intervals. Tracks sample position, aim, field of view and roll on the absolute clock, including shutter samples. Use explicit stops to preserve a reaction before a move. Compare motion onset, direction, peak and speed at the original frame times. The offline reframe command fits bounded corrections to motion residuals and subject boxes, with protected intervals for artwork and settled takes.
- Composition guards check several projected subjects, their relative sizes and placement, landmarks, line ends, the horizon, edge clearance and caption overlap. Individual styled caption cards can override the entrance scale.
- Cast declarations build fresh rigs from a shared identity. Animate poses by absolute frame, direct gaze, hold and release a prop and compare live landmarks through cuts. The same preflight reports missed marks and missing actors.
- The raster lens can follow a named point on a moving object, hold a world mark or pull focus over time. A depth-aware sampling mode separates foreground coverage from background blur and keeps color taps aligned with depth. Hidden surfaces remain unavailable to a single depth layer.

### Verification

The standard JavaScript suites cover 63 skill checks including six originality tests, 25 classic checks and 191 portrait checks. The classic example initializer adds two tests. Four decoded-motion tests and an optional browser lens test cover additional paths. The two-shot browser check exercises moving dissolves, subframes, poses, focus and caption placement. It also requires failures for a missed box, a changed performer and a missing focal target.

On the [paired staging benchmark](assets/three/STAGING_BENCHMARK.md), the original presets averaged 2.105 logical pixels of center error across 272 withheld frames. The automatic track averaged 1.820 and the track with intentional stops marked averaged 0.456. The [lens benchmark](assets/three/FOCUS.md) compares a moving focus target with the best single fixed distance. These fixtures measure known scenes. Always verify the film separately.

## 3.5 · 21 December 2026 · Camera, scene and sound controls

All new production controls are opt-in. Existing projects keep their own renderers. The starter uses the same JavaScript dependency versions. See [Cinematography and sound options](references/cinematography.md) for examples and limitations.

- A1 adds a whip preset and seeded shake with a bounded frame range.
- A2 lets the outgoing scene keep moving through a dissolve and adds a linear fade.
- A3 lets a film disable or customize its vignette.
- A4 adds world-space glow lines and ribbons with reversible draw-on.
- A5 fits camera endpoints offline from screen rectangles, world bounds and a horizon.
- A6 bundles Montserrat ExtraBold Latin 800 from Fontsource 5.3.1 with its SIL Open Font License. The standalone viewer carries both fonts.
- A7 adds 3D toon figures with model-space outlines, facial poses and guard restrictions for hand actions.
- A8 grades the scene, effects and ink before blending, keeping captions separate.
- A9 samples a bounded shutter per film or shot and preserves integer-frame checks.
- A10 adds seeded particle emitters for steam, smoke, dust, hay and sparks.
- A11 adds rolling assemblies, vehicles and arc-length travel on curved tracks.
- A12 adds caption font, stroke, fill, halo, wrapping, position and pop controls with matching proof measurements.
- A13 adds depth-aware focus to photoreal and stylized raster scenes.
- A14 adds a seeded noise bed, three original synth cues and a printed loudness range.
- A15 adds lead, pause and short-pair options to the caption command.
- A16 extends the originality matcher to the second vocabulary and release files.
- A17 checks default output against five saved 3.4 fixtures.
- A18 adds effect tests and a reusable sequence-versus-seek command.
- A19 updates the skill heading, description, display name and release history.

### Checks

The skill suite grew from 61 to 63 tests, the classic starter stayed at 25 and the Three.js suite grew from 121 to 135. All 223 passed, including originality. In separate disposable copies, each of 15 feature mutations triggered a test failure.

At 360 × 640 final quality, 373 JPEGs were byte-identical to 3.4. The four 90-frame fixtures cover photoreal, stylized, toon and combined legacy options. The other 13 frames exercise the factual caption branch using the fallback proof fixture. All five plans, subtitle files and AAC files matched. A 90-frame demo encode passed decoded checks with zero flags.

Five shuffled seeks matched each of the photoreal and combined legacy sequences on both versions. Seven ordered versus shuffled renders with the new effects matched, including fractional time and a moving dissolve. The combined draft and 720 × 1280 final smoke frames passed. A synthetic focus test preserved caption glyph overlap at 1.0. The new 3-second audio mix measured −16 LUFS and −7.2 dBTP and repeated byte for byte.

Local timings varied with concurrent software rendering. For a more controlled comparison, the supplied prototype measurements in seconds per frame with each feature on versus off were 6.6 vs 2.3 during moving dissolves, 17.51 vs 2.19 for eight shutter samples, 3.92 vs 2.46 for depth of field and 2.42 vs 2.46 for grading. These are planning estimates for the techniques. Measure the actual project before budgeting a full render.

CLYDE-3.4.skill (commit 09da3fa) is the rollback point.

## 3.4 · 18 December 2026 · Opt-in tools for the measured channel style

These come from measuring two films from the channel the v3 prompts were written from. Every new feature is opt-in. No default changes. Photoreal stays the default look and dissolves stay 6 frames. Captions stay hand-placed or aligned. encode.mjs and the classic starter are unchanged, and existing plans render the same frames. There are no new dependencies.

- **Measured channel rules.** The new references/ricksclips-measured.md lists general, measurable rules from the two films. Each rule gives its measured range and why it works, and maps to the 3.4 option that implements it or says what is still manual. The rules cover shot length, dissolves, edit timing, camera moves, the opening frame, pace, caption cards, loudness, the bed, effects, cast lighting, colour, the toon look and the ending. SKILL.md, vertical-prompts.md and explainer-direction.md link to it. The v3 prompt contract is unchanged.
- **Opt-in toon look.** `world.look: "toon"` with `world.toon: {outline, ink, fill}`. Materials are cel-banded `MeshToonMaterial` on one shared 3-step ramp. Surfaces are seeded and painted. Ink outlines come from three's own OutlineEffect and scale with the output width. There is no new dependency and no depth of field. The cast, halos and the 2D ink layer are never outlined. `world.mjs fetch` and `add` record assets for toon worlds too. Photoreal and stylized frames are unchanged.
- **Dissolve length per cut.** `transitionFrames` on a dissolving scene sets its length, from 2 to 15 (default 6). The minimum dissolving-shot length scales with it. An opt-in `editOnsets: true` check warns, without failing, when an edit's centre is not 4–6 frames after a phrase onset, and adds an "Edit timing" section to plan.md.
- **Camera presets.** `truck`, `crane`, `topDown`, `orbit`, `arc` and `pushThrough`, with `chain`, `reverse`, `pace` and `shoot`, in the new src/cameras.js and re-exported from world.js. Each is a pure, smootherstep-eased function of progress or frame with exact ends, so chained moves join without a jump. Existing shots render byte for byte as before.
- **Captions from word times.** The new captions.mjs (`npm run captions`) makes 1–3-word caption cards. It reads ElevenLabs, Whisper, classic-align or plain-list word timings. Words are grouped within a 200 ms window and each card is held to the next one. The cards join to the transcript exactly, and the factual dock limit is enforced. It only prints unless asked to write.
- **Three.js mix step.** The new mix.mjs (`npm run mix`) builds assets/sound.m4a from the approved take. It adds a seeded static bed 19 LU under the voice (ducking optional) and cue-timed original synths or checksum-verified CC0 sounds. It checks ebur128 gates of −16 LUFS ±2 and ≤ −1 dBTP on the final AAC, and writes a report to assets/sound.mix.json. encode.mjs is unchanged.
- **Originality and link tests.** The new scripts/originality.test.mjs keeps the measured film's subject words out of SKILL.md and every reference. It checks that the three guides link to the measured rules and that every relative link and heading anchor in SKILL.md and the references resolves.
- Version 3.4 in the SKILL.md heading and description and in agents/openai.yaml.

### Checks

Ran the skill tests (61), the classic starter tests (25) and the portrait Three.js starter tests (121). All pass. The starter tests no longer read the project's own assets/timing.json, so `npm run check` passes in fresh projects with a factual plan, a factual plan with `editOnsets: true`, a toon world with an asset recorded by `world.mjs add`, a stylized world, a plan without a world and a photoreal plan with `editOnsets: true`. Rendered the harbor test at 360 wide with 3.3 and 3.4. All 90 photoreal frames and all 90 stylized frames match byte for byte. Rendered the same world as toon, and frames rendered alone match the sequential render, in toon and in photoreal. Made one-word caption cards from word timings with `node captions.mjs words.json --write`, and the factual transcript check passed. Mixed a test take with the steady bed and a synth cue to −16 LUFS and −11.2 dBTP. A rerun wrote the same bytes. Mutation runs confirmed that the toon tests catch a missing toon draw, unpainted surfaces, a dark shade fill and inked shadow proxies. A full 65-second toon production remains untested.

CLYDE-3.3.skill (commit fc5b249) is the rollback point.

## 3.3 · 17 December 2026 · Six photoreal rendering upgrades

Measured against a review of current Three.js photorealism practice. Each upgrade fixes a visible failure in rendered video.

- **One sun with photographed skies.** A sunny HDRI lit the set with its own sun and the shadowed key light added it again, so shadows filled in. The lighting copy of the sky now has its sun disc and aureole taken out (`world.hdriSun`, default `clamp`). The key light gets exactly the removed energy, in the sun's colour, so shadow contrast matches the photograph. The visible sky keeps its sun. A weak or clipped sun gives a warning to set `sunIntensity` by hand. Sunny HDRI scenes render darker than in 3.2, which is correct: the extra sun is gone. Adjust `exposure`, not the sun.
- **Supersampled final frames.** Photoreal frames render at 2× width and height, and each output pixel averages a 2×2 block (`world.post.supersample`). This removes the shimmer of distant ground, water and highlights that multisampling leaves. Occlusion runs at output size. Draft and the interactive viewer stay at 1×. A final frame takes about twice as long in software WebGL.
- **Cascaded shadows.** `shadow: { cascades: 3, far: 250 }` splits sun shadows by distance for wide views, so far rocks and hills cast shadows without a box to place. Terrain casts by default when cascades are on. The cascade shader is applied per material, so other scenes keep their exact look.
- **Physical materials.** `physical()` adds glass, frosted glass, bottle glass, water in a glass, car paint, lacquer, ceramic, fabric, velvet, brushed metal and wet presets. `from:` keeps a surface's maps, for wet stone or varnished wood.
- **Anti-tiling.** `terrain()` breaks up texture repetition with offset sampling driven by noise. The same offsets apply to colour, normal, roughness, metalness and occlusion maps. Use `surface(…, { noTile: true })` on other large surfaces.
- **Path-traced hero stills.** `npm run still -- FRAME` traces a frame with real bounced light, refraction and contact occlusion, using three-gpu-pathtracer 0.0.24 (the last release that works with the pinned Three.js r180). It handles the inked cast as cut-outs, scattered instances, vertex colours and both sky types. Films stay rasterised.
- The world record validates `hdriSun`, `shadow` and `post`. New tests cover sun detection, clamping energy and colour on float and half-float skies, and the new plan fields.

### Checks

Ran the skill tests, the portrait starter tests and the decoded motion tests. Rendered the harbor test at 2×, encoded both MP4s and verified them with 0 flags. Rendered a CC0 hill scene to compare each upgrade with the previous behaviour. A seeked frame with cascades, clamp, anti-tiling and physical materials matches the sequential render byte for byte. A fresh install from the lockfile traced a still. The offline viewer loads without errors and does not bundle the path tracer. Path tracing in software WebGL takes about 8 seconds per sample at 360 × 640.

## 3.2 · 17 December 2026 · Photoreal world generation

### A new Step 4 builds the world before the shots

- New Three.js films are now set in a photorealistic world. World generation is Step 4, between the recorded voice and the timecoded plan. Production becomes Steps 5–8 and the post-production review becomes Step 9. Every finished film now runs nine steps.
- The inked CLYDE cast stays drawn. `inked()` gives each performer a real sun shadow cut from its own silhouette and a soft contact shadow, and can grade a performer for shade.
- The starter adds src/photoreal.js: a physical sky or a photographed HDRI, image-based light, a shadowed sun, aerial fog, PBR surfaces, heightfield or elevation-model terrain with exact `heightAt`, instanced scatter, glTF models, reflective water, ambient occlusion, bloom and neutral, AgX or ACES tone mapping. Shots call `realWorld()` in place of `world()`. Guards, sightlines, hands and captions are unchanged.
- A `world` record in assets/timing.json sets the look, place, period, sun, scale in metres, references, reconstruction notes and every asset with its source, licence, author and md5. `npm run check` validates it and every checksum, and plan.md repeats it.
- The new scripts/world.mjs computes the real sun for a place, date and local time, downloads CC0 skies, surfaces and models from Poly Haven with md5 verification, and records your own licensed files.
- A photographed sky turns automatically so its sun stands behind the key light. A sky whose sun is more than 12° from the planned sun stops preflight with a warning. Removing the sun disc from the sky's own lighting keeps shadows from washing out.
- Rendering stays deterministic. The ambient occlusion noise is seeded, so seeking and sequential renders match exactly. `QUALITY=draft` skips ambient occlusion and multisampling for motion checks.
- The harbor installation test now runs in a procedural photoreal world and needs no downloads. The viewer packer embeds recorded world files, and the hand evidence signature includes them.

### Compatibility

Projects without a `world` record, and records with `look: "stylized"`, keep the original renderer and the railroad look. Classic 2D Remotion keeps its own artwork. Step 4 there is the backdrop design. step8.mjs keeps its name and record fields. A production clock recorded before 3.2 as "Production through Step 7" still compares with the new "Production through Step 8".

### Checks

Ran the skill tests (including the new world helper tests), the portrait starter tests (including the world plan tests) and the classic studio tests. Rendered the harbor test in final and draft quality and checked seeking against sequential renders, which matched to the pixel. Fetched a real CC0 sky, ground texture and rock set, then confirmed the sky's sun and the shadows agree within a fraction of a degree. Encoded and verified both MP4s. Software WebGL renders a final 720 × 1280 frame in 1 to 2 seconds. Physical iPad playback and a full 65-second photoreal production remain untested.

## 3.1 · 16 December 2026 · Consistent hands and pointing

- A separate shaded glove could make a close-up look like a different character. Inked actors now use one jointed drawing, palette, silhouette and cuff across full shots and inserts. Choose palm or back to match the camera. Both arms can keep their wardrobe through ordinary poses.
- The portrait starter replaces the old fixed point with a live projected target, articulated shoulder, elbow and wrist, and a curling index with fixed bone lengths. A second reusable mesh rig supports consistent sculpted characters and moving or tilted contact surfaces.
- A hand ID persists across cuts. The plan checks gesture intervals. Per-frame checks cover socket drift, changing segment lengths, wrist angle, sleeve clearance, clipped joints, hidden cues, misdirected or covered targets and broken contact. Adjacent samples detect jumps. Cross-shot comparisons flag changes in renderer or palette.
- Full preflight and per-image evidence protect registered gesture frames at export. Decoded master and mobile review sheets show the entry, active midpoint and final state with enlarged hand and target crops. Step 8 requires visual review and records what was checked.
- New point poses require pointAt and a gesture review. Existing projects retain their files and workflow. For custom and legacy animation follow the manual checks or instrument the actual rig. The checkers cannot judge every drawing, silhouette, gaze or occlusion.
- Tested the conductor pose regression, a deliberately mismatched insert, a moving camera and close-up in two encodes, independent gesture tests and the unchanged harbor and classic examples. Existing story selection, facts, narration, delivery and learning steps are preserved.

## 3.0 · 15 December 2026

### From a reference study to a factual production

- New unqualified requests open a 65-second factual Short. Respect custom lengths, current episodes, requested fiction, classic 2D, narration-only and explicit v3 prompts. Keep the eight-step review and earlier lessons. Existing episodes keep their cast and clock.
- The new reference guide maps the supplied 65-second example across 16 time windows, with observations on staging, character acting, camera travel, delivery, comparison, music, lettering and the final physical reveal. The directing guide turns those decisions into an adjustable plan.
- The offline facts.mjs helper prepares exactly ten slots, validates three contiguous beats, selection and ranking, generates linked choices, and transfers the selected evidence and provisional plan to the new project. Documented incidents and their explanations need separate support. Source reading and editorial sign-off stay with the agent.
- The Three.js initializer now accepts --factual and an optional selection file. It carries the factual record, original choice, limits and voice plan forward. The production check rejects unchecked references, stale shot IDs, missing captions, altered clean text and unsafe test windows. The ordinary initializer remains available for the three-second test and for original fiction.
- Added a shared camera preset, a time conversion for slow motion and a quadratic-drag example. Factual plans require the setup, change, result and reaction to be in order. An uninterrupted visible interval protects the decisive change.
- Joel remains the default third-person narrator. Reuse approved casting for dialogue and keep the actual take as the timing authority. The factual renderer measures short phrases, reserves the right and bottom margins, and checks the outlined text against projected subjects. Older approved projects keep their original layout.
- The 80–120% viewing objective is explicitly a test target. Any comparison to channel performance requires actual analytics from the correct cut.

### Checks and migration

48 skill tests, 14 portrait tests and 27 classic tests passed, together with the Python motion suite. Both the original harbor demonstration and the new 17-second feather experiment completed preflight, rendering, two encodes and decode checks. Phone and tablet browser emulation passed on the feather test. Physical iPad playback remains unconfirmed. See the release report for details.

For new factual requests use the workflow in references/factual-shorts.md. Reopen established projects using their original files. Keep the GWYN 2.8 snapshot for rollback.

## 2.8 · 14 December 2026

### Show resource use and repair outcomes

Every Step 8 comparison now includes time saved, tokens saved, bugs encountered and verified fixes. The production clock records elapsed time. Token totals require actual usage counters. Comparisons use matching scopes and measurement methods, handle zero baselines and disclose missing records and increased usage. Each earlier film has a separate comparison.

Defect counts use reviewed IDs. Each verified fix links to its correction and test. Open reports and intentional choices stay separate. An earlier record can be classified in the new review without modifying the original. Failed mobile downloads get an alternate private delivery check, with recipient access left open until confirmed.

Regression coverage includes both production formats, measurement gaps, arithmetic, changes in scope, unresolved issues and reopening. Existing rendering paths, legacy records and comparison rows remain supported. GWYN-2.7.skill is the rollback point.

## 2.7 · 14 December 2026

### Compare each film with earlier productions

Step 8 now shows a comparison table in both the delivery reply and saved Markdown. Earlier reports made readers reconstruct changes across separate reviews. Each row pairs earlier and current evidence with a result and a reason. Same-film edits stay separate. A first film establishes a baseline. The agent selects relevant history and verifies fair comparisons.

The local helper accepts repeated `--compare` arguments on begin and reopen. It pins the selected records by hash, checks citations and requires fresh assessments. Existing 2.6 records, rendering defaults and Steps 1–7 remain supported. No project history ships in the skill.

Seven regression tests cover earlier films, multiple sources, unsupported verdicts, missing or changed evidence, revision history, legacy reviews and first films. The release check also exercises the two production formats. Keep GWYN-2.6.skill for rollback.

## 2.6 · 14 December 2026

### Step 8 follows every film and revision

The previous process relied on separate requests to preserve lessons. Both production paths now lead into an agent-run review. Later feedback reopens the episode with a link to the previous record. Every current alert needs its own assessment. The local helper checks file identity, evidence, review decisions and release fields. It retains unresolved items and keeps a review-only cycle on the existing version.

### Earlier visual checks

Three blocked frames in a moving shot showed why a center projection alone can miss scenery. The Three.js starter now sweeps poses and named sightlines without exporting images. A declared check fails if the point or solid blocker set is missing. Separate edge checks catch an obstacle that misses the center. Full render and playback checks remain in place.

A replacement model can affect several shots. An optional scene reference list now checks shot dependencies against the manifest, including stale IDs and the first use of a map. Existing manifests and timelines work without new fields.

### Validation and rollback

The release suite covers episode reopening, changed evidence, unresolved issues, version gates, the two rendering paths, sightlines, contacts, planned cuts, static scenery, factual references, narration and prompt preservation. The release report records the measured results and limits. The previous 2.5 package is the rollback point. Restore its verified gwyn/ folder in place of 2.6 and compare every file against the archive.

## Earlier milestones

- 2.5 introduced sourced maps and subject-specific real-world models.
- 2.4 added expressive tagged narration while preserving tag-only wording.
- 2.3 strengthened continuous motion, contact and camera checks after the railroad revisions.
