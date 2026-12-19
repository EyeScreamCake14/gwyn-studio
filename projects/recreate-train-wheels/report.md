# Recreating the train-wheels Short with clyde · report

Prompt: `prompts/recreate-reference-video-1to1-with-clyde.md`. Evidence: [evidence.md](evidence.md). Spec: [spec.md](spec.md) (Step 2).

Tags: [M] measured, [V] viewed, [I] inferred (High, Med or Low), [U] unknown. Every tag cites an E-ID in evidence.md. Candidate IDs K1–K65 are not the cast IDs K1–K5 of `data/cast.json`; where both could be meant, this report says "cast K1" or "candidate K1". Terms are explained at the end, under "Words used here".

## Summary

- **Answer: No.** clyde 3.4 cannot recreate this film 1:1. In the probe only the format row passed. As shipped, 126 checks scored Pass 5.6 %, Close 5.6 %, Off 80.2 % and Missing 8.7 % [M E888 E890]. The probe builds were short (6–32 minutes per shot of a 45-minute box), so part of the Off share is build time, not a missing feature [M E831; I Med E855].
- **Top 3 gaps** (by share of the film they touch). The caption look (G10, capability: font, edge and pop; captions on 97.5 % of the runtime, 26 of 27 probe cards Off), motion blur (G1, capability: 94.5 % of the runtime moves) and the 3D toon cast (G6, capability plus build time: cast on screen in up to 83.1 % of the runtime). The two Missing rows are camera beats (G12: the whip is craft, the shake is a missing feature) and composition (G17, craft: build time) [M E890 E892 E893 E894].
- **Top 3 items.** A1 whip preset and seeded shake (A-score 3.0: the whip part already works in 3.4 through orbit(), so its measured Missing → Close is craft; the shake gain is estimated), A2 moving dissolves with a linear curve (1.5; measured Close → Pass), A3 a vignette option (1.5; the falloff sub-metric measured Close → Pass, but the F107 checks stay Off because of a scorer limit). A5 the camera fit tool also scores 1.5 [M E964 E955 E985; scores E1003 E1103].
- **After the plan.** 1:1 PASS stays out of reach. The phone view cannot show "no difference" while faces, particle shapes and set dressing are made by hand; most picture rows project Close at best; and about 1 caption card in 10 may read Close on letter shape [M E312]. CLOSE is the ceiling, and it is uncertain [I Med, E1005 E1006 E1103].
- **Your decisions.** Which A-items to approve; the bundled Montserrat font (A6, rule 11); a rule-5 ruling for the camera fit (A5); how much render time to allow for motion blur (8 samples on every frame, one Chrome: about 11 h at demo cost, 12.5–46 h at the probe shots' cost) [M E953; I E1102].
- **Your part.** Only your recording. No keys, money or paid services are needed. Nothing was posted or shared.

## Rights

- 19 December 2026: option 1, "I made it", as stated by the user.
- Path: **copy path**. The study, the clyde upgrade and a private rebuild of this exact film. Nothing is posted or shared, the rebuild never shows the handle, and the narration will be the user's own recording.

## Probe: can clyde 3.4 recreate this 1:1?

**No.** 17 rows were probed. As shipped, only F100 (format) Passes [M E890].

- **Probe shots** (`data/probe-shots.csv`, 500 frames) [M E801]:
  - P1 0–89: locomotives with wagons and smoke.
  - P2 230–319: cast under dense captions, with the 1-frame card.
  - P3 782–851: the fastest whips and blur.
  - P4 1417–1506: the crash, shake and dust.
  - P5 1623–1692: the wheelset close-up, the softest background and overlay O1.
  - P6 1705–1794: overlay ribbons under a moving camera.
- **Shares, as shipped:** 126 checks. Pass 7 (5.6 %), Close 7 (5.6 %), Off 101 (80.2 %), Missing 11 (8.7 %) [M E888 E890].
- **Shares, with workarounds:** 125 checks. Pass 9 (7.2 %), Close 11 (8.8 %), Off 93 (74.4 %), Missing 12 (9.6 %) [M E888 E890]. A workaround is code that clyde does not ship (sub-frame blur, a lathe wheel, a 3D toon cast, a depth-mask blur, ribbon strips) [M E831; private/work/workarounds-a.csv and -b.csv].
- **Stitching artefacts.** Four checks come from joining the probe shots to filler: three extra cuts and one hard cut that passes only because the filler ends there. One Pass is false: no blur is drawn at frame 1473, but the estimator reads 8.76 px [M E889]. Without these, on 121 checks each (as shipped 126 − 5; with workarounds 125 − 4, because the false Pass is in the as-shipped cut only): as shipped 4.1 / 5.8 / 81.0 / 9.1 %; with workarounds 6.6 / 9.1 / 74.4 / 9.9 % (Pass / Close / Off / Missing) [M E889 E890].
- **Build time.** P1 about 12, P2 8 and P3 6 minutes of build [M E831]; P4 about 32, P5 6 and P6 9 [I Med E855]. Many Off scores (camera speeds, staging, set dressing, exposure) reflect quick builds. The gaps table below separates those craft gaps from capability gaps.
- **Draft frames.** 461 of the 500 frames per variant are draft quality, which reads 2–5 luma levels brighter than final (G19) [M E882 E857].
- **Render cost** at W=720 on one Chrome: demo scene 2.83 s per frame final, 0.73 s draft [M E809]; a full 2,343-frame final about 1 h 51 min at that cost [I E810]. Probe shots cost 2.4–8.8 s final [I Med E858]. Motion blur at 8 samples costs about 8× (17.5 against 2.2 s) [M E953]; on every frame that is about 11 h at demo cost and 12.5–46 h at the probe shots' cost, on one Chrome [I E1102].

Scorecard by row (full list: `data/probe-scorecard.csv`):

| Element | F | As shipped | With workaround | Why |
|---|---|---|---|---|
| Format | F100 | Pass | Pass | 720×1280, 30/1, 2,343 frames [M E884] |
| Edits | F101 | Off | Off | whip D10 centre 7 f late; extra cuts [M E884 E889] |
| Camera beats | F102 | Missing | Missing | fastest beat peaks 3.8 vs 42.3 px/f; no whips or shake [M E890] |
| Depth of field | F104 | Off | Off | background 0.6–0.7 px, sharper than 1.2–3.5 px [M E890] |
| Motion blur | F105 | Off | Close | no blur (2.4 vs 8.4 px); sub-frame blur 6.2 px [M E884 E885] |
| Grade | F106 | Off | Off | S11 luma 90 vs 73; S10 saturation 12.2 vs 18.3 [M E884 E890] |
| Grain, vignette | F107 | Off | Off | scorer reads content; corners 10–13 % too dark [M E889] |
| Lighting | F108 | Off | Off | face key:fill 0.60 vs 1.21; no warm rim [M E888] |
| Captions | F300 | Off | Off | font, stroke colour and width; pop grows instead of overshooting [M E806 E890] |
| Overlay O1 | F330 | Off | Off | drawn on over 1643–1649 vs 1641–1663; flat, no glow [M E884, V E887] |
| Overlay O2 | F331 | Off | Off | path Hausdorff 0.15–0.27; heads fainter [M E884, V E887] |
| Smoke VX1 | F340 | Close | Close | 45 vs 66 frames long [M E884] |
| Dust and hay | F343 | Off | Off | dust starts 23 f early [M E888] |
| Cast | F350 | Off | Missing | cards too small; the toon cast had no outline [M E884 E885] |
| Sets and vehicles | F360 | Off | Off | no clouds, no hay stacks, plain planks [V E887] |
| Composition | F500 | Missing | Missing | subjects missing or misplaced on hero frames [M E890] |
| Phone view | F501 | Off | Off | clearly different at phone size (agent-checked) [V E887] |

Not probed: F332, F333, F341, F342, F344, F345. Untestable: F103 and 22 rows with no scorer metric. F312 and F320 belong to the TT cut (your voice) [M E890].

## Gaps: capability or craft

A **capability gap** is a feature clyde 3.4 lacks: no amount of build time closes it with shipped tools. A **craft gap** is doable in 3.4 with more build time: the tools exist, but the quick probe builds did not use them fully. Full table with original values, probe values and clyde source lines: [data/gaps.csv](data/gaps.csv) [M E893 E894].

| G | Element | Weight | Kind | Evidence in short |
|---|---|---|---|---|
| G1 | Motion blur | H | capability | no blur pass (photoreal.js 481–494); 94.5 % of runtime moves ≥ 2 px/f [M E892 E893] |
| G2 | Depth of field | H | capability | world.md:144 "no depth of field"; gain capped by staging [M E893 E978] |
| G3 | Moving dissolves | H | capability | the outgoing shot is held still (rules.js:4) [M E893] |
| G4 | Rail vehicles | H | both | no lathe or rail parts; boxes and cylinders by hand [M E893, V E887] |
| G5 | Diagram overlays | H | capability | no overlay anchored to 3D; 14 of 14 overlay checks Off [M E890] |
| G6 | 3D cast | H | both | drawn cards only; faces and mouths by hand [M E893, V E887] |
| G7 | World particles | H | both | 2D sparks only; smoke and dust timed by hand [M E893 E888] |
| G8 | Vignette | H | capability | one fixed purple gradient on every frame [M E893] |
| G9 | Caption x | — | refuted | centre x and y Pass on 27 of 27 cards [M E1101; geometry E806] |
| G10 | Caption look | H | capability | font, stroke and pop are fixed [M E806 E893] |
| G11 | Caption splitting | H | craft | the tool matches 69 of 150 splits; hand placement from measured frames Passes start and end on 27 of 27 [M E805 E1101] |
| G12 | Whips and shake | H | both | a whip can be built from orbit(); shake is missing [M E964 E893] |
| G13 | Grade | H | capability | exposure and tone map only [M E893] |
| G14 | Light and rim | H | both | lights exist for sets; drawn cards take no light [M E962] |
| G15 | Sky | H | craft | the cloudy HDRI route ships but was not used [M E893 E993] |
| G16 | Sets and props | H | craft | the fetch route ships; none recorded in 45 minutes [M E963] |
| G17 | Staging | H | craft | staged by eye; a fit tool would help [M E890 E995] |
| G18 | Sound | H | craft | a noise file cue works; no range field; tonal beds only [M E807 E808 E956] |
| G19 | Draft vs final | L | process | score look rows on final frames [M E857] |

- **Counts.** Capability 7 (G1 G2 G3 G5 G8 G10 G13). Both 5 (G4 G6 G7 G12 G14). Craft 5 (G11 G15 G16 G17 G18). Process 1 (G19). Refuted 1 (G9) [I High, from the rows above].
- **Craft gaps need no clyde change:** sky and set dressing come through `world.mjs fetch` (N1, N2); light rigs use the lights clyde has (N3); the non-tonal bed is a file cue (N4) [M E993 E963 E962 E956].

## Candidates (Step 4)

Full table: [data/candidates.csv](data/candidates.csv). 65 rows: 58 from research and 7 added after the spikes (K59 sky route, K60 whip and shake, K61 rim light, K62 caption splitting, K63 camera fit, K64 the scorer as a skill tool, K65 the seek and identity harness). 33 keep, 32 reject, 10 of the rejects vetoed. 18 rows carry an approval note [M E1001].

- **K-score** = Weight (H 3, M 2, L 1) × Gain (tiers recovered, 0–3) × Health (0–2) ÷ Effort (1–3). A spike measurement beats an estimate; the `gain_source` column says which [M E1001 E1002].
- **Vetoes applied:** unverified, archived without a maintained fork, wrong licence, needs a three bump, fails the seek test, a service with no visible price.

Top kept candidates:

| K | Candidate | Gap | K-score | Gain from | Approval |
|---|---|---|---|---|---|
| K60 | whip from orbit() plus a seeded shake | G12 | 12 | measured, whip part only (craft) [E964] | none |
| K13 | outgoing shot keeps moving in dissolves | G3 | 6 | measured [E955] | none |
| K14 | linear dissolve curve | G3 | 6 | measured [E955] | none |
| K41 | vignette option | G8 | 6 | measured, falloff sub-metric [E985] | none |
| K44 | Montserrat ExtraBold 800 (OFL-1.1) | G10 | 6 | measured [E961] | yes: bundled font |
| K59 | cloudy CC0 HDRI through world.mjs | G15 | 6 | estimated [E993] | none |
| K17 | Poly Haven CC0 set dressing | G16 | 6 | estimated [E963] | none |
| K63 | camera fit from boxes (offline) | G17 | 6 | estimated [E995] | rule-5 ruling |
| K8 | sub-frame motion blur | G1 | 3 | measured [E890] | none |
| K23 | Line2 glow lines anchored to 3D | G5 | 3 | estimated: Off → Close [E959] | none |
| K46 | caption style options | G10 | 3 | measured [E961] | none |
| K50 | canvas grade | G13 | 3 | measured [E989] | none |
| K34 | seeded world particles | G7 | 3 | estimated [E960] | none |
| K15 | core-three rail kit | G4 | 2 | estimated [E980] | none |
| K29 | toon mesh cast with a world-unit hull | G6 | 2 | estimated [E983] | none |
| K3 | depth-aware lens gather (technique) | G2 | 0 | measured at 1660 [E978] | none |

K3 scores 0 because its gain measured 0 at probe frame 1660, where the probe's edges sit on near wheel rims. On the demo it works (background ×1.42, subjects within 0.10 px) [M E977 E978]. The A-score below gives it an estimated gain once staging matches.

- **K60:** its measured gain comes from the whip, which is 3.4's own orbit() turned about the camera. That part works in 3.4 today, so it is a craft gain. The seeded shake is the new feature, and its gain was not measured [M E964].
- **K8:** the probe's sub-frame blur moved the motion-blur row from Off to Close [M E890]. On the calibrated spike pan the blur length reached Close but the shutter stayed Off [M E957].
- **K23:** gain 1, not 2. Its core colour reads ΔE 8.2–8.4, inside the Close band, and the glow width still needs tuning, so Off → Close is the honest estimate [M E959; E1103].

Rejects, grouped by reason (one line each in the CSV):

- **Frame history or unseeded randomness (vetoed):** K10 realism-effects, K11 afterimage and TAA in accumulate mode (TAA without accumulation is plain supersampling, which clyde already does), K12 TSL motion blur, K37 three.quarks, K38 three-nebula, K39 GPU computation [M E901 E917 E918 E1104].
- **Needs a three bump or WebGPU:** K5 path-tracer 0.0.31 (vetoed), K6 TSL depth of field [M E917 E901].
- **A new dependency with no gain over a built-in:** K2 postprocessing depth of field, K4 tilt-shift, K26 and K27 meshline, K43 postprocessing vignette, K51 postprocessing grade [M E916 E917].
- **Worse fit, measured or by design:** K1 Bokeh pass (in-focus edge 0.83 → 4.23 px), K28, K32 and K33 screen-space outlines, K42 a 3D vignette pass, K45 other fonts (lower glyph IoU), K48 and K49 3D-only grades, K61 rim light (gain 0 on the drawn cast) [M E976 E904 E312 E962].
- **Blocked, paid, key or licence:** K19 Sketchfab (key), K20 Kenney (host blocked, vetoed), K21 Smithsonian (no results), K22 paid packs (vetoed), K56 Freesound (key), K57 not-CC0 services (vetoed) [M E928 E930].
- **Stale or not needed:** K36 (stale since 2019), K58 fonttools, K64 the scorer as a skill tool (five pip packages for no gap) [M E920 E931].

Analysis-only bucket:

| K | Tool | Verdict | Why |
|---|---|---|---|
| K5 | path-tracer physical camera for stills | reject (vetoed) | stills only; 0.0.31 needs three ≥ 0.187 [M E917] |
| K58 | fonttools | reject | Fontsource already ships a latin subset [M E931] |
| K64 | `tools/fidelity.py` as a clyde tool | reject | closes no gap; adds five pip packages (approval) [I High] |

K63, the camera fit (IoU 0.33 → 1.0 from a perturbed pose; rendered box IoU 0.99 [M E995 E996]), moved to Install/use: it would ship in clyde as `scripts/camfit.mjs` (A5).

## Upgrade plan: A-items (Step 5)

Full table with files, tests, opt-in fields, looks and interactions: [data/a-items.csv](data/a-items.csv).

- **A-score** = Σ over closed gaps (Weight × expected tier gain) × Confidence ÷ (Effort × Risk). Confidence is 1 when a spike measured the gain and 0.5 when it is estimated. Effort S 1, M 2, L 3. Risk starts at 1 and gains 1 for touching a default code path and 1 for a new dependency or bundled asset [M E1003].
- **Every item is general, opt-in and off by default.** Every item is named after its technique. An option that is absent runs no new code in the frame path. No default changes, so the release is 3.5, not 4.0.
- **Seconds** are wall seconds per 720 frame at final quality, measured under shared load (about ±20 %).
- **Order.** The IDs keep their first numbering. The rows below are in rank order (the `rank` column in the CSV). Ties go to the higher confidence, then the lower effort, then the lower ID [E1003].

| A | Change | Closes | A-score | s per frame on / off | Approval |
|---|---|---|---|---|---|
| A1 | whip preset and seeded shake | G12 | 3.0 | 2.10 / 2.17 [E1100] | none |
| A2 | moving dissolves, linear curve | G3 | 1.5 | 6.3–6.9 / 2.29–2.34, dissolve frames only [E955] | none |
| A3 | vignette option | G8 | 1.5 (sub-metric) | 2.57 / 2.46, noise [E986] | none |
| A5 | camera fit tool, offline | G17 | 1.5 | offline [E996] | your rule-5 ruling |
| A6 | Montserrat 800 font asset | G10 | 1.0 | 2.18 / 2.17, with A12 [E1100] | yes: bundled asset |
| A7 | 3D toon cast option | G6, G14 | 1.0 | 2.64 / 2.46 [E984] | none |
| A8 | canvas grade | G13 | 0.75 | 2.42 / 2.46 [E991] | none |
| A9 | motion blur by sub-frames | G1 | 0.75 | 17.51 / 2.19 at 8 samples [E953] | none; render time |
| A4 | overlays anchored to 3D (glow lines, ribbons) | G5 | 0.75 | 2.12–2.18 / 2.18–2.25 [E958] | none |
| A10 | seeded world particles | G7 | 0.75 | 2.21–2.30 / 2.18–2.25 [E960 E1100] | none |
| A11 | rail-vehicle kit | G4 | 0.5 | no on/off pair: 4.78 rail scene vs 2.46 demo [E981] | none |
| A12 | caption style options | G10 | 0.375 | 2.18 / 2.17, with A6 [E1100] | none |
| A13 | depth of field (depth-aware gather) | G2 | 0.375 (0 measured) | 3.92 / 2.46 [E977] | none |
| A14 | mix options (noise bed, range, synths) | G18 | 0 | audio only [E956] | none |
| A15 | caption splitting options | G11 | 0 | plan step only [E975] | none |

- **A1 is half capability, half craft.** The spike's whip was 3.4's own orbit() turned about the camera, and it lifted the fastest beat from Missing to Close. That works in 3.4 today, so that gain is craft. The new parts are a named whip preset and the seeded shake, whose gain is estimated. Hence confidence 0.5: 6 × 0.5 ÷ 1 = 3.0. It still ranks first [M E964; E1103].
- **A3's gain is in one sub-metric.** Corner falloff went from Close to Pass. The F107 checks still read Off, because noise_std reads picture content (a scorer limit). The 1.5 counts the sub-metric; on the scored checks the gain is 0 [M E985].
- **A4 dropped from 1.5 to 0.75.** Its line colour reads in the Close band, so Off → Close (1 tier) is the honest estimate, matching the projection [M E959; E1103].
- **A6 needs A12, but A12 works alone.** The font does nothing without the caption style options. Together they measured Off 10, Close 1 → Pass 10, Off 1 on 11 cards [M E961]. A12 alone should still bring stroke colour, stroke width and fill to Pass, because those come from its own settings; letter shape then stays near 0.80 (Close or Off). That was not measured without the font [I Med, from E961].
- **A13 is 0 on what was measured.** The lens gained no tier at probe frame 1660, where the edges sit on near wheel rims. The 0.375 assumes staging that matches the original [M E978].
- **A14 and A15 score 0 for this film.** A file cue already gives a non-tonal bed (N4), and this film's cards are mapped from measured frames (Step 7.6). Both still help new films of this kind: splitting matched 69 of 150 cards by default, 86 with the best chunk options and 96 with a pair rule [M E956 E987 E988].
- **A9's cost.** 8 samples make a frame about 8× slower [M E953]. On every frame of the film that is about 11 h at demo cost, or 12.5–46 h at the probe shots' cost, on one Chrome. Blur on the 14 whips alone (173 frames) is under 1 h at demo cost [I E1102]. Step 7.2 allows 2 Chromes here (4 cores); whether that halves the time was not measured.
- **Decoded hand checks.** With A9 or A13 on, clyde's gesture sheets crop the decoded video, so they will show the blur. The hand check must still pass by eye; no default is loosened [M E1104].

Mandatory with any approved item:

- **A16 originality test.** A second ROT13 list in `scripts/originality.test.mjs`, with a comment naming only the project folder path. Proposed words, each with 0 hits in the skill today [M E1004]:
  - conical: the film's thesis word.
  - coning: the thesis mechanism.
  - `celyxi`: the watermark handle.
  - wheelmaker: a role noun of this film, kept as a precaution.
  - hayfield: the film-specific crash set (A13 in `data/assets.csv`).
  - Not proposed: cone and taper (general geometry a rail kit needs; taper already has 2 hits), bowler (2 hits), goggles and foreman (general words), derail (a general rail event), race (it sits inside trace and grace).
- **A17 byte-identity check** (Step 6.3): five fixtures render byte-identically from 3.4 and from every 3.5 build.
- **A18 a seek test per new effect,** plus fractional-time purity for motion blur and a growing line for overlays (three caches an instanced line's count at first draw) [M E958].
- **A19 version 3.5 in four places:** the SKILL.md heading, "CLYDE 3.5" in the description, `display_name` in `agents/openai.yaml`, and a new top CHANGELOG entry.

Craft gaps with no clyde change (rows N1–N6 in the CSV): N1 sky (K59), N2 sets and props (K17, K18, with a tint), N3 light rigs for sets, N4 a non-tonal bed as a seeded file cue, N5 score look on final frames, N6 longer builds per shot [M E993 E963 E962 E956 E857 E855].

Likely items of Step 5.3, kept or dropped:

| Likely item | Kept or dropped | Why |
|---|---|---|
| Seek and byte-identity harness | kept (A17, A18) | mandatory; the spikes used the same seek test [M E950 E975] |
| The scorer as a clyde tool | dropped (K64) | five pip packages for no gap closed |
| Depth of field with a cast strategy | kept (A13), low rank | cards write depth through alphaTest while on; 0 measured at 1660 [M E977 E978] |
| Motion blur | kept (A9) as sub-frames | Off → Close measured in the probe with workarounds [M E890]; on the spike pan the shutter stayed Off [M E957]; camera-only blur dropped: the film also blurs moving parts [M E121] |
| Moving dissolves | kept (A2) | D17 and D18 alpha Pass [M E955] |
| Rail-vehicle kit | kept (A11) | lathe proportion −2.27 % [M E980] |
| Overlay layer with glow and draw-on | kept (A4) | seek-safe after the instance-count fix [M E958] |
| Seeded particles | kept (A10) | birth and fade follow the plan [M E960] |
| Caption style options | kept (A12 with A6) | 10 of 11 cards Pass with both [M E961] |
| Caption splitting | kept, optional (A15) | 69 → 96 of 150 cards; no gain for this film [M E987 E988] |
| Configurable vignette | kept (A3) | falloff sub-metric Close → Pass; the F107 checks stay Off on noise_std [M E985] |
| New built-in synth sounds | kept, optional (A14) | a file cue works today [M E956] |

## Projection (Step 5.5)

One row per F-row: [data/projection.csv](data/projection.csv) [I Med, E1005]. Tiers after the plan assume every ranked A-item, the N-rows and a full Step 7 build.

| F | Element | Now (probe) | After the plan | What caps it |
|---|---|---|---|---|
| F100 | Format | Pass | Pass | nothing |
| F101 | Edits | Off | Pass, Close risk | whip centres must land within 1 f |
| F102 | Camera beats | Missing | Close | 99 beats by hand; flow reads big moves low over flat sky [M E964] |
| F104 | Depth of field | Off | Close | needs matched staging [M E978] |
| F105 | Motion blur | Off | Close | estimator saturates near 11 px on rendered textures [M E957] |
| F106 | Grade | Off | Close | palette ΔE reads content colours; S11 stays Off by grade alone [M E990] |
| F107 | Grain, vignette | Off | Off to Pass | noise_std reads content at a fixed patch [M E889] |
| F108 | Lighting | Off | Close | light rigs by hand; cast rim needs A7 [M E962 E983] |
| F300 | Captions | Off | Pass on most cards, some Close | the 1-frame card read Off on glyph IoU [M E961]; about 1 card in 10 sits under the 0.9 glyph IoU line (p10 0.8965) [M E312] |
| F312 | Edit timing (TT) | TT row | Pass | the time map keeps each edit's offset |
| F320 | Sound (TT) | TT row | Close | loudness range comes from your take [M E808] |
| F330–F333 | Overlays | Off / not probed | Close | glow width tuning [M E959] |
| F340–F345 | VFX | Close / Off / not probed | Close | exact particle shapes cannot be copied |
| F350 | Cast | Off | Close at best | faces, mouths and poses by hand [M E983] |
| F360 | Sets and vehicles | Off | Close | 24 items by hand; IoU needs matched staging |
| F500 | Composition | Missing | Close | only start and end poses per beat (rule 5) |
| F501 | Phone view | Off | Close at best | needs no visible difference and your confirmation |

**Verdict of the projection** [I Med, E1006]:

- **1:1 PASS is not reachable with this plan.** It needs the phone view to Pass: no difference visible at 360×640. Faces, mouths, particle shapes and set dressing are made by hand, so differences will show. It also needs at least 90 % of the 348 non-gate RT checks to Pass with none Off. Composition (149 checks) and camera beats (98 checks) are 71 % of those, and both project Close at best [M E1005]. And the captions gate needs all 150 cards to Pass, but the best font sits under the glyph IoU Pass line on about 1 card in 10 [M E312; E1103].
- **CLOSE is the ceiling, and it is uncertain.** CLOSE allows at most 52 Off checks of the 520 scored RT checks, and no Missing. F107's 22 checks may read Off whatever the build, because of the scorer limit. Flow over flat sky reads big moves low in F102. So CLOSE needs nearly everything else at Close or better [M E1005; I Med].
- **Most likely result after Step 7's rounds:** NOT 1:1, moving toward CLOSE. The report will say which, with shares [I Low].

## Impossible or manual

| What | Why | Best workaround | Rows it caps |
|---|---|---|---|
| Exact particle shapes | procedural particles cannot copy the original's shapes; tracing them is banned (rule 5) | seeded particles tuned to the measured times, sizes and colours (A10) | F340–F345, F501 |
| Exact cast faces and mouths | modelled by hand; mouth agreement needs a mouth table for the rebuild | 3D toon cast (A7) or inked cards, lock sheets checked by eye | F350–F356, F501 |
| Mid-beat composition | rule 5 allows only a start and an end pose per beat | fitted beat-end poses (A5) and the measured easing | F500, F102 |
| Your read timing | the take sets word times; time-stretching is banned (rule 7) | the time map (Step 7.6); re-record lines that drift over 4 f | F310–F312, F300 (TT), F320 |
| Loudness range | 3.2 LU comes from the voice; a constant bed gives 0.4 [M E808] | your read | F320 |
| Original sound files | the source is never material (rule 5) | CC0 files and built-in synths; listening checks by you | F322, F323 |
| Original font file | unknown; Montserrat 800 is the best measured match (IoU 0.912) [M E312] | A6 + A12 (needs your approval) | F300 glyph IoU |
| Grain reading | scorer limit: noise_std reads content at a fixed patch [M E889] | none in the build; reported | F107 |
| Phone-view confirmation | needs your eyes on the pair sheets | an agent check first, then yours | F501 |

**What you supply:** your recording (the take). No keys, no money and no paid assets are needed. A6 is a free OFL font; it needs your approval only because it would be bundled in the skill.

## The frozen 1:1 bar

- Frozen in E781 (Step 2.14). sha256: `data/thresholds.json` `5a34133f6eaf6dc72b53589dfffed5f4abd4f1b87ec63e2ee85d7615cca35d73`, `tools/fidelity.py` `1912a88f90ecc3d567fd6a169f03aa4d1df9fba52c8e3063199b88763db11c8b`, `data/spec.json` `27eff16455244059addd36d08bb7ee1287991ec0d023460ba6f4686e337970fe`, `data/mask.json` `44c6007a44d696df813868c6c5a17c5fb9cd89b6b6a7f234b09f39a1ccec3bb0` [M E781]. Unchanged at the end of this step [M E1008].
- Nothing in the bar moves without your approval.

| Element | Pass | Close | Cut |
|---|---|---|---|
| Format | 720×1280, 30/1, H.264 + AAC, exact frame count | — | both |
| Edits | same type; centre ±1 f; dissolve ±1 f; alpha ≤ 0.15 | ±3 f; ±2 f; ≤ 0.3 | RT |
| Edit timing | offset from the phrase onset ±1 f | ±3 f | TT |
| Camera beats | same move; ends ±2 f; speeds ±20 %; curve r ≥ 0.8 | ±40 %; r ≥ 0.6 | RT |
| Composition | box IoU ≥ 0.75; size ±5 %; centroid ±2 %; horizon ±2 %; lines ±3° | 0.5; ±10 %; ±5 %; ±5 %; ±6° | RT |
| Lens | FOV ±3°; height ±10 % | ±6°; ±20 % | RT |
| Depth of field | subject ±1 px; background ±20 %; pull ±3 f | ±2 px; ±40 %; ±6 f | RT |
| Motion blur | length ±25 %; shutter ±0.1 | ±50 %; ±0.2 | RT |
| Grade | thumb ΔE ≤ 4; palette ΔE ≤ 6; YAVG ±4; SATAVG ±10 %; glow ±50 % | double each | RT |
| Lighting | shadow ±15°; softness ±30 %; key:fill ±25 %; rim matches | ±30°; ±60 %; ±50 % | RT |
| Grain, vignette | noise ±30 %; falloff ±10 % | ±60 %; ±20 % | RT |
| Cast | IoU ≥ 0.8; height ±5 %; ΔE ≤ 5; outline ±1 px; mouths ≥ 85 % | 0.6; ±10 %; 10; ±2 px; 70 % | RT |
| Sets and props | all present; IoU ≥ 0.7; ΔE ≤ 6; proportions ±5 % | 0.5; 12; ±10 % | RT |
| Overlays | Hausdorff ≤ 2 % W; width ±1 px; ΔE ≤ 5; draw-on ±2 f; anchor 2 px | 4 %; ±2 px; 10; ±4 f; 4 px | RT |
| VFX | start ±2 f; duration ±20 %; IoU ≥ 0.5; ΔE ≤ 8 | ±4 f; ±40 %; 0.3; 16 | RT |
| Captions | same cards; start, end ±2 f; centre ±1 %; cap ±5 %; stroke ±1 px; ΔE ≤ 5; glyph IoU ≥ 0.9 | ±4 f; ±3 %; ±10 %; ±2 px; 10; 0.8 | both |
| Sound | integrated ±1 LU; range ±1 LU; peak ≤ −1 dBTP; bed ±2 LU; 90 % of cues ±2 f | ±2; ±2; —; ±4; 75 % ±4 f | TT |
| Phone view | no difference at 360×640, confirmed by you | differences listed, none in a hero moment | both |

- **1:1 PASS:** every Format, Edits, Edit timing, Captions and Sound check Passes; at least 90 % of all other checks Pass, none Off or Missing; the phone view Passes. **CLOSE:** at least 90 % Pass or Close, none Missing. **NOT 1:1:** anything else.

## Spec

The film as numbers, 48 rows: [spec.md](spec.md) and `data/spec.json` (frozen) [M E781].

## Calibration

- **33 of 35 expectations met** after E780 (`data/calibration.csv`) [M E770 E780].
- **Not met, accepted as known limits** [M E781]:
  - "darken" keeps Composition 140 / 5 / 4 / 0, not all Pass: saturated-blue keys clip [M E721].
  - "soften" cannot fail Grain: the film has no grain above 8-bit steps [M E724].
- **Other accepted limits** [M E781]: crop reads Close or worse on 86 % of hero frames (most, but under 90 %); colour keys flip on 1–3 % of untouched frames of a light re-encode [M E725]; the caption detector reads soft-edged or dark captions as Missing [M E750].

## Listening checks for you

Only ears can settle these. Times are in the original film. The numbers are what the measurements say.

| Time | Listen for | What the numbers say |
|---|---|---|
| 0:24.2, 0:27.8, 0:52.1, 1:08.7 (the longest pauses) | Does the background sound dip under the voice and rise in the pauses (ducking)? | ambiguous: gaps +3.8 dB, envelope correlation −0.12 [M E344] |
| 0:00–0:10, 0:40–0:50, 1:17.6–1:18.1 | Is there any music with notes or chords? | none measured: chroma 0.13 vs noise 0.10 and chord 0.36 [M E346] |
| 0:07.8 (frame 233) | Is a separate short word spoken here, just before the next card? | a 1-frame card shows here; the transcript dropped that word and it was restored [V E610] |
| 0:00.2, 0:05.5, 0:20.3 | What is each sound effect (race pass, cutter, metal hit)? | burst frames 5, 165, 610; the events are guesses [M E345, I Med] |
| 0:47.0, 0:48.7, 0:49.7 | Screech, then the derail, then the crash into hay? | frames 1411, 1461, 1490 [M E345, I Med] |
| 0:53.6, 0:54.9, 0:59.1 | Wheelset appears, axle glow, lines finish? | frames 1607, 1647, 1774 [M E345, I Med] |
| 1:06.2, 1:07.4, 1:10.5 | Tread line, bars grow, cup tips over? | frames 1987, 2022, 2114 [M E345, I Med] |

All 40 bursts and 25 cue frames: `data/audio_cues.csv`. The video, transcript and renders stay private.

## Open questions

1. **Rule 5 and the camera fit (A5).** May the original's hero-frame boxes feed an offline solver, if only one start and one end pose per camera beat enter the shot code? Until you rule, staging stays by eye.
2. **The font (A6).** May clyde bundle Montserrat ExtraBold 800 (OFL-1.1, 19,012 bytes)? It works only with A12; A12 works without it.
3. **Motion blur budget.** At 8 samples on every frame the full film takes about 11 h at demo cost and 12.5–46 h at the probe shots' cost, on one Chrome. Both are over Step 7.2's 6-hour line. Choose: blur only on fast scenes (the 14 whips alone are under 1 h at demo cost), fewer samples, or score RT on a draft plus final hero ranges [M E953; I E1102].
4. **Optional items A14 and A15.** They do nothing for this film's score but help new films of this kind. Include them?
5. **A seeded noise file as the bed (N4).** It is own work with a recorded checksum. Step 7.3 names built-in synths or CC0 files; is a self-made file fine?
6. **Phone view.** You will get the pair sheets to confirm after the rebuild; until then the row reads "agent-checked".

## Limits

- **Scorer limits found by the probe and spikes** (none was changed after the freeze):
  - The blur estimator caps at 48 px and saturates near 11 px on rendered textures, so P3's fastest frames have no blur score [M E889 E957].
  - The flow median under-reads big motion over flat sky: a whip that phase correlation measures at 46.6–49.9 px/f reads 4.6 px/f [M E964].
  - noise_std reads picture content at a fixed patch, so F107 can read Off on any build [M E889 E724].
  - Colour keys flip on 1–3 % of untouched frames [M E725].
  - The caption detector needs a dark stroke next to the fill [M E750].
- **Draft frames** read 2–5 luma levels brighter than finals; 461 of the 500 probe frames were draft [M E857 E882].
- **Probe builds were short:** 6–32 minutes per shot. Many Off scores are craft, not capability [M E831; I Med E855].
- **Render-hour estimates are arithmetic**, not timed renders: per-frame costs times 2,343 frames [I E810 E1102].
- **Two spike timings were read from saved logs** after the fact (caption style and whip medians; E960's range left out one 2.30 s frame) [M E1100].
- **Timings were taken under shared load** (two spikers, sometimes three Chrome processes), so they carry about ±20 % noise [M E950 E975].
- **Not spiked:** ribbon strips (K24), a hay particle preset, faces and mouths for a 3D cast, camera-only blur (K9), and a rim term for drawn cards [M E959 E960 E983 E962].
- **The projection is an inference** from probe and spike numbers, not a measurement of a rebuild [I Med].

## Words used here

- **Tier:** Pass (3), Close (2), Off (1: the same idea but outside Close), Missing (0: absent or impossible with the tools).
- **Check:** one shot scored on one row, or one event (an edit, a card, an overlay) on one row. A row takes its lowest check.
- **Sub-metric:** one measured number inside a check, such as corner falloff or letter shape. A check takes its lowest sub-metric, so one weak number holds the whole check down.
- **Capability gap and craft gap:** a capability gap is a feature clyde lacks; a craft gap is work clyde can already do with more build time.
- **RT and TT:** the timing test (no voice), on the original's clock; and your version (your voice), timed to your take.
- **Spike:** a short test of one candidate in a scratch copy of clyde, never in the skill itself.
- **Seek test:** render 60 frames in order and again in shuffled order; every file must match byte for byte. **Byte-identical:** the same file, bit for bit.
- **Key:fill:** brightness of the lit side of a face over its shadow side.
- **ΔE:** a colour difference; below about 2 is hard to see.
- **Glyph IoU:** how much two letter shapes overlap; 1 means the same shape.
- **Hausdorff:** the largest gap between two drawn paths.
- **Shutter:** how long the virtual camera's shutter stays open, as a share of one frame; it sets the blur length.
- **Falloff:** corner brightness over centre brightness; below 1 means darker corners.
- **Loudness range (LRA):** how much the loudness moves over the film, in LU.
- **K-score and A-score:** ranking numbers for candidates (Step 4) and for clyde changes (Step 5); formulas above.
