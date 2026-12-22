# GWYN release history

## 3.5 · 22 December 2026 · Production tools from Clyde, with GWYN's own defaults

Clyde started as a copy of GWYN 3.3 and added production tools in its releases 3.4 to 3.6.4. GWYN 3.5 takes those tools. GWYN keeps its own defaults: stories on any factual subject, and the railroad analysis as its directing reference. The Clyde channel study is not included. Existing episodes and plans render as before, and every new tool is opt-in unless noted.

- **Story length per idea.** Step 1 recommends 40–120 seconds for each story from its action, explanation and payoff, and shows the time and the reason beside every title. `facts.mjs init` starts a per-story board. Selecting an idea carries its runtime, reason, scene cuts and review ranges into the project. A requested length, a fixed format, saved boards and approved recordings keep their timing.
- **Japan research, on request.** `facts.mjs init FILE --japan` adds scope, period, two distinct sources with locators and a reason for each top-three pick, following references/japan-facts.md. Without the flag a board covers any subject, as before.
- **Camera.** Presets (`truck`, `crane`, `topDown`, `orbit`, `arc`, `pushThrough`, `whip`, seeded shake) and keyed camera tracks on the absolute clock with explicit stops. `scripts/camfit.mjs` fits camera endpoints from measured rectangles and a horizon, and `reframe.mjs` fits small corrections. See assets/three/STAGING.md and CAMERA_TRACK.md.
- **Composition and cast continuity.** Guards for several subjects, landmarks, the horizon, edge clearance and caption overlap. One cast declaration builds each shot's rig from a shared identity, with poses, gaze and prop grip on the film clock, checked on both sides of a cut. See COMPOSITION.md and CONTINUITY.md.
- **Lens and look.** Depth of field with tracked focus and pulls, a bounded shutter for motion blur, grading before the ink layer, a configurable vignette, glow lines, particles for steam, smoke, dust and sparks, rolling vehicles on curved track, 3D toon figures and an opt-in painted toon world (`world.look: "toon"`). Photoreal stays the default. See FOCUS.md and CINEMATOGRAPHY.md.
- **Edits, captions and sound.** Dissolve length per cut and moving dissolves. `npm run captions` turns word timings into short caption cards. Caption styling controls and a bundled Montserrat ExtraBold font (SIL Open Font License). `npm run mix` builds the soundtrack from the approved take with a seeded quiet bed, original synth cues and loudness gates of −16 LUFS and −1 dBTP.
- **Review.** `seek.mjs` checks that frames rendered out of order match the sequence. `staging-smoke.mjs` checks a cut, a missed composition and a missing focus target. The motion and revision guide adds checks for camera moves, focus and edits.
- **Codex.** `.agents/skills/gwyn` links to this skill so Codex finds it in the repository. The scripts run through that link.
- The 3.4 overlay check also works with styled captions: it measures the caption box the renderer actually lays out.
- New skill tests check that the railroad analysis stays the directing reference, that Japan research stays opt-in, that every relative link and heading resolves, and that the board helper works through the link.

### Checks

Ran the skill tests (80), the classic starter tests (25) and the portrait starter tests (199) in a fresh project, after merging GWYN 3.4. All pass. Preflight checked 90 frames. Frames rendered out of order matched the sequential render. The staging smoke test caught a changed actor, a missed composition and a missing focus target. The 90-frame demo rendered in the photoreal world, and the master and phone MP4s both verified with 0 flags. A full photoreal production with the new tools remains untested.

GWYN 3.4 (commit 324500c) is the rollback point.

## 3.4 · 22 December 2026 · Verifier fix and overlay check

Two fixes found while revising a photoreal film.

- **Photoreal projects pass verification.** `verify.py` rejected every project with an `assets/world` folder as having stale hand evidence, even straight after a complete preflight. The Node hand pass fingerprints the world assets and the Python verifier did not, so the two fingerprints never matched. `hand_review.py` now hashes the same files in the same order. `signature.test.mjs` compares both fingerprints with and without nested world assets.
- **Overlay overlap check.** A shot can return each drawn card, badge, label or inset as `{ name, overlay: true, x, y, w, h }` beside its guards. Preflight warns when an overlay leaves the frame, covers the caption (at the scene's caption height, or the proof caption box), covers a guarded subject, or overlaps another overlay. `allow: [names]` permits an intended cover. Framing, gesture and proof caption checks ignore overlays. `overlay.test.mjs` covers each case.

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
- The inked GWYN cast stays drawn. `inked()` gives each performer a real sun shadow cut from its own silhouette and a soft contact shadow, and can grade a performer for shade.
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
