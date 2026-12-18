# Reference study · YouTube Short PLe2Gu3FDuA → clyde upgrade plan

- **Date:** 18 December 2026. **BASE:** `82d876299d6d16749ec22bc20da4f9d196b6fea7` (Clyde 3.3, unmodified [M] E600).
- **Source:** the MP4 you attached, stream-copied, sha256 `103273c3…`, 7,061,166 bytes. It matches the earlier copy [M] E1.
- **Tags:** [M] measured · [V] viewed image · [I] inferred (High/Med/Low) · [U] unknown. Every E-ID is in [evidence.md](evidence.md). Tables are in [data/](data/).
- This is a proposal. Nothing under `.claude/skills/` has changed.

## Summary

- **How it was made.** Most likely a hybrid: a 3D-rendered toon world, 2D cutout characters on camera-facing cards, 2D effect overlays, all cut in an editor with auto word-timed captions. [I] Med-High (E24, E31, E43, E47, E51, E373). AI image-to-video cannot be fully ruled out. The voice may be TTS or a tightly edited human read [I] Low (E113).
- **It contradicts the v3 style bible.** clyde derived v3 from this channel. The video has 1 hard cut and 6 dissolves (median shot 4.57 s). Captions cover 99.7% of frames. Narration runs at 3.66 words/s. The camera is static or nearly static for about 61% of the runtime. The railroad film shows the same pattern [M] E29, E30, E39, E103, E204, E205.
- **Top 3 gaps** (all weight H). **G8** world look: Conflict. **G13** narration pace: Conflict. **G11** caption cards: Partial.
- **Top 3 recommendations.** **K1** a toon material look. **K2** a word-timing caption chunker. **K3** a per-cut dissolve length. All three are free and add no dependency. K1 and K2 passed spikes (E323, E374).
- **Closest path.** Three.js. It already stacks a 3D set, camera-facing inked sprites, a 2D effects layer and burned-in captions [M] E218, E219.
- **Your decisions.** Which A items to approve. A5 with a new dependency (option a) or without (option b). Whether to change any default (A18–A21; I recommend none, which keeps this release at 3.4). The v3 contract (A17). The voice source (A11).

## 1 · Production-method verdict

Full table: [data/verdict.csv](data/verdict.csv). Test results: [data/method_tests.csv](data/method_tests.csv).

| Element | Most likely method | Alternative | Tag · confidence · E-IDs | What would change it |
|---|---|---|---|---|
| World | 3D render of a stylised world: toon edges, painted textures, selective DOF, camera animated inside it | AI image-to-video from designed key images | [I] Med-High · E31, E24, E43, E42, E47, E41, E34 | A creator statement; texture boil or morphs at full resolution |
| Cast | 2D cutout characters (swap mouths, eyes, brows; pose-to-pose holds) on camera-facing cards, tinted by scene light | AI characters from a reference sheet | [I] Med-High · E26, E43, E36, E37, E38, E51, E46 | A cast member turning in 3D, or drift between shots |
| Camera | Keyframed virtual camera: long trucks, cranes, an orbit, an arc, slow pushes; no shake, whip pans or crash zooms | One generator camera move per clip | [I] High for a smooth virtual camera, Med for engine vs generator · E30, E31 | Lens or geometry inconsistency across a move |
| VFX | 2D overlays (flash rings, sparks, glints, pop-in labels, stamp, tags, sweat) plus in-scene time-lapse light, fog, glow and a paper tear | Generated with the shot | [I] Med · E19, E23, E24, E26, E27 | The same sprite reused across shots (up) or morphing sparks (down) |
| Voice | One off-screen narrator, third person, past tense. Even pace, no pause ≥250 ms, 16.5 st pitch range, almost no breath noise | A human read with breaths edited out | [I] Low · E103, E113, E114 | Your ears; a creator statement |
| Music | A static low bed ≈19 LU under the voice, no measurable ducking (r = +0.018), weak pulse | A bed ducked evenly or side-chained (reads the same) | [I] Med · E106, E108–E110, E202 | Your ears; clean stems |
| SFX | About 15 sparse one-shots on visible contacts (hook, march, forge, payoff) | Generated with the picture | [I] Med · E111, E118 | Your ears |
| Edit | Editor assembly: six 7–9-f dissolves, 1 hard cut, 1 in-camera push-through. Every edit sits 4–6 f after a phrase onset | Fixed-length generator clips joined with dissolves | [I] Med-High · E28, E29, E48, E201 | Shot lengths matching a generator's duration table |
| Captions | Auto-generated from word timings: 94/124 card starts within ±2 f of a word onset | Typed by hand | [I] High · E39, E40, E373 | A project file |
| Overall | Hybrid: 3D toon world + 2D cutout cast + 2D VFX, cut in an editor with auto captions | Mostly AI video from designed stills, with designed text | [I] Med-High. No single decisive signal | The disclosure label; other channel videos showing morphs |

## 2 · Top 5 (production-side only)

**Score** = Weight (H3/M2/L1) × Fit (0–3) × Health (0–2) ÷ Effort (1–3).
- **Ties** are broken in this order: it closes an H gap on the Three.js path; a spike passed; it needs no new dependency or key; it covers more gaps.
- **Verifier** (E500–E531) checked all 71 research records. 62 were confirmed and 9 corrected; none were refuted or left unchecked. Two corrections changed scores: Kenney (K17, K26) is reachable with a browser user agent, so Health rose from 1 to 2 (E514), and Wan2.2's Health rose from 1 to 2 (E500). Duplicates were merged, which leaves 63 production candidates and 6 analysis-only. All are in [data/candidates.csv](data/candidates.csv).

| K | Candidate | Closes | Score | Bucket · licence | Tag + E |
|---|---|---|---|---|---|
| K1 | `MeshToonMaterial` + `gradientMap` (three r180 core) as a new toon look | G8 (H, Conflict) | 3×3×2÷1 = **18** | Install/use · MIT, already pinned | [M] E300, E302, E323, E506, E507 |
| K2 | Word-timing caption chunker: the `createTikTokStyleCaptions` grouping, ported in-house (~40 lines) | G11 (H) | 3×3×2÷1 = **18** | Install/use (port) · porting avoids the Remotion licence question | [M] E355–E358, E373, E374, E512, E513 |
| K3 | clyde's own film.js crossfade with a per-cut length (fixed at 6 f today) | G3 (H) | 3×3×2÷1 = **18** | Install/use · project code | [M] E28, E302, E507 |
| K4 | RMS 3-state mouth gate for visible dialogue (stickman-video-director technique) | G6 (M) | 2×3×2÷1 = **12** | Learn technique · MIT, copy nothing | [M] E360, E509 · [V] E38 |
| K5 | clyde's seeded bed and Foley synth, moved into a Three.js mix step with cue-timed one-shots | G24 (H), G16, G17 | 3×3×2÷2 = **9** | Install/use · clyde code + FFmpeg | [M] E450, E465, E507 |

Notes:
- **K2 spike** [M] E374. Chunking the measured word times with a 200 ms window gave 120 cards (reference 125). Median 11 f (reference 10 f). 44% of cards were under 10 f (reference 43%). All 18 tests passed, including clyde's own `validate()`.
- **K1 spike** [M] E323. Seeking to the same frame gave the same hash on SwiftShader.
- **K5 spike** [M] E465. A cue-timed ffmpeg mix was byte-identical on rerun. Each cue landed within 0.2 f of its target.
- **Pace.** G13 is the second-largest gap, but its fix is mostly a rule (A11), not a tool. Its best tools are K10 (ElevenLabs v4 speed) and K9 (Kokoro speed, spiked at 3.74–3.91 words/s, E421).

### Best option per gap

| Gap | Best | Next | Why | Tag + E |
|---|---|---|---|---|
| G2 Length | Rule (A12) | — | No tool needed: a parable mode sets 40–50 s | [I] High · E10, E209 |
| G3 Cuts | K3 | onset check (A6) | The dissolve exists; only its length is fixed | [M] E28, E201, E507 |
| G4 Camera | K6 | K8 (grammar) | Core three; a spike passed | [M] E30, E323, E506 |
| G6 Acting | K4 | K32 Rhubarb | The reference has no syllable sync, so a 3-state gate fits | [V] E38 · [M] E360 |
| G7 Cast in world | K14 | K30 | Core InstancedMesh; crowds are identical units | [V] E43 · [M] E506 |
| G8 World look | K1 | K7 + K8 (ink, DOF), K12 (cheaper outline) | Toon bands now; ink and DOF next | [M] E323, E316 |
| G9 Lighting | K15 | K7 god rays | Screen-space; no shadow maps needed | [M] E506, E507 |
| G10 VFX | K13 | K7 shock wave, K28 Lottie | Frame-pure canvas drawing, no dependency | [M] E363, E506 |
| G11 Text | K2 | K37 libass (fallback) | Spike matches the reference card statistics | [M] E373, E374 |
| G12 Colour | Rules (A1) + K1 | K20 (frozen textures) | Base colour per scene and an accent pair are direction | [M] E32, E33 |
| G13 Pace | Rule (A11) + K10 | K9 | The Three.js path takes a supplied take | [M] E205, E212, E421 |
| G14 Voice | K10 | K21, K22, K33 | You already use ElevenLabs; v4 has a speed setting | [M] E515 · [I] Low E113 |
| G16 Music | K5 | K55 (paid) | A static bed fits the measured profile | [M] E108–E110, E450 |
| G17 SFX | K11 | K27, K36 | CC0, with sync and loudness metadata; spike passed | [M] E464, E465 |
| G19–G21 Beats, hook, ending | Rules (A1) | — | Direction, not tools | [M] E103, E117, E121 |
| G22 Topic | Rule (A12) | — | facts.mjs already has an "Illustrated explanation" kind | [M] E602 |
| G24 End to end | K5 + K11 | K10 voice | Audio is the missing layer on the Three.js path | [M] E220, E450 |

## 3 · Gap table

Weight (Wt) is how visible the gap is on a phone [I]. Full text: [data/gaps.csv](data/gaps.csv).

| ID | Dimension | This video | clyde today (file:line, quote) | Status · Wt | Tag + E |
|---|---|---|---|---|---|
| G1 | Format, res, fps | 720×1280, 30/1 CFR | SKILL.md:30 "Default to 9:16, 720 × 1280, 30 fps"; v3 1080×1920 | Matched · L | [M] E10–E12, E206, E209 |
| G2 | Length | 45.0 s picture | SKILL.md:8 "Plan for 65 seconds within a 60–70 second range"; :42 "For explicit fiction use 2:30" | Partial · M | [M] E10, E209 |
| G3 | Cuts, transitions | 8 shots, median 4.57 s; 1 cut + six 7–9-f dissolves + 1 push-through; edits 4–6 f after phrase onsets | film.js:50 `delta < 6` (fixed 6-f dissolve); explainer-direction.md:44 "Save a short dissolve for a jump of time or place"; v3 check-prompts.mjs:67 forces 1.5–3 s | Partial · H | [M] E28, E29, E201, E207, E215 |
| G4 | Camera vocabulary | ≈61% static or near-static; trucks, cranes, top-down, orbit, arc, push-through; no whip, crash or shake | world.js:383 `camera(pos, at, fov, roll)`, no presets; v3 "Always moving" | Partial · H | [M] E30, E31, E218, E206 |
| G5 | Cast design | Round white heads, dot eyes, thick brows, swap mouths, brown-to-violet ink; 2–3 items per lead | ink.js round head and ink colour; three.md:17 "Add new costumes and props for its world" | Matched · L | [V] E36 · [M] E37, E216 |
| G6 | Acting | Holds up to 28 f; no stepping on 2s; expression mouths during narration; no syllable sync | three.md:13 "Use an on-screen mouth performance only for visible dialogue" | Partial · M | [M] E45, E46, E51 · [V] E38 |
| G7 | Cast in world | Cards stay upright and camera-facing at top-down and through an arc; tinted by scene light; instanced crowds | world.js:460 `new T.Sprite(m)`; inked() "optional grade colour"; scatter() instances models only | Partial · M | [V] E26, E36, E43 · [M] E218, E507 |
| G8 | World look | Painterly toon 3D, prop edge lines, SATAVG 26, DOF in one interior, stable backgrounds | world.md:3 "Use the stylized railroad look only on request"; three.md:11 Lambert, painted sky, halos; world.md:127 "no depth of field" | **Conflict** · H | [M] E32, E34, E47, E210, E217 · [V] E26 |
| G9 | Lighting | Time-lapse dusk–night–dawn; candle, lantern, forge; god rays; fog | world.md:91 "One light"; :34 "Move the sun only when time visibly passes"; "no volumetric fog" | Partial · M | [V] E20, E23–E25 · [M] E210 |
| G10 | VFX | Flash ring, sparks, glints, label pop-ins, stamp, spring tags, flip counter, paper tear, sweat | ink.js star(), sparks(), whoa(), steam(), sweat; no stamp, pop-in, tag, counter or tear helper | Partial · M | [V] E19–E27 · [M] E216, E219 |
| G11 | On-screen text | 125 cards of 1–3 words on 99.7% of frames, median 0.33 s, centre y 0.70; readable signs | three.md:22 "Favor short readable phrases … at y 636"; phrases typed by hand; proof.js:51 caps the factual dock at 650 of 960 (0.677) | Partial · H | [M] E39, E40, E203, E211, E601 · [V] E41 |
| G12 | Colour | Base colour per scene; orange/blue pair; constant red/teal accent | railroad-analysis.md:17 "Repeat one costume shape and one color at every distance" | Partial · M | [M] E32, E33, E214 |
| G13 | Narration pace | 3.66 words/s; no voice silence ≥250 ms | factual-shorts.md:31 "Roughly 145–170 spoken words" and "Read aloud and shorten before increasing pace" | **Conflict** · H | [M] E103, E113, E114, E212 |
| G14 | Voice | One past-tense narrator; F0 176 Hz, 16.5 st range; breath-free gaps; gender [U] | SKILL.md:50 "Use Joel as third-person narrator"; :61 "recommend Eleven v3 or Eleven v4" | Partial · M | [M] E113, E209 · [I] Low |
| G15 | Dialogue | 2 quoted 4-word lines | factual-shorts.md:33 "Use separate named ElevenLabs takes for necessary dialogue" | Matched · L | [M] E114, E212 |
| G16 | Music | Static bed ≈19 LU under the voice, no ducking, weak pulse | three.md:23 "duck the bed under speech"; README.md:5 only a synthesized click and chime | Partial · L | [M] E108–E110, E202, E220 |
| G17 | SFX | ≈15 events, ≈1 per 3 s, on contacts | three.md:23 "brief synchronized accents"; no SFX library | Partial · M | [M] E111, E221 |
| G18 | Loudness | −15.1 LUFS, LRA 2.3 LU, −3.1 dBTP, near-mono | three.md:23 "typically −16 LUFS ±2 and up to −1 dBTP" | Matched · L | [M] E104, E107, E211 |
| G19 | Beats | HOOK–SETUP–TURN–DOUBT–ESCALATION–REVEAL–STING; no FALSE WIN | factual-shorts.md:17–25 seven rows with an "apparent winner" | Partial · M | [M] E121, E212 · [I] Med |
| G20 | Hook | Premise readable at 0:00.0; camera moving from f1; voice at 0.10 s; first sentence 6.1 s | SKILL.md:52 "Open on an action already underway"; explainer-direction.md:22 "Use one short sentence for the hook" | Partial · H | [V] E116 · [M] E103, E114 |
| G21 | Ending | Last word 0.07–0.17 s before the end; dissolve to the payoff, 1.57 s hold; no loop | factual-shorts.md:25 "Leave space to hear and see it land" | **Conflict** · M | [M] E114, E117, E119, E212 |
| G22 | Topic type | Fictional remix of a classical parable | factual-shorts.md:9 "locate the specific observation or event in a primary record" | Partial · M | [M] E120, E212 · [I] High |
| G23 | Production method | 3D world + 2D cards + 2D overlay VFX + editor dissolves + captions | world.js:460 Sprite cast + film.js:82–83 screen-space ink layer | Matched · L | [I] Med-High · E218, E219 |
| G24 | End-to-end render | 45 s MP4 with picture, captions, voice, bed and SFX | encode.mjs:18 `const sound = 'assets/sound.m4a'` (a supplied mix); v3 vertical-prompts.md:7 "a writing and prompt delivery format" | Partial · H | [M] E208, E220, E450, E507 |

Totals: 5 Matched, 16 Partial, 3 Conflict, 0 Missing. H gaps: G3, G4, G8, G11, G13, G20, G24.

## 4 · Update plan (A1…, proposal only)

- **Rules.** Every path, episode and default keeps working. Each default change is its own item (A18–A21). No item puts this video's topic, characters, props, lines or shot order into clyde.
- **Version.** Any approved item bumps 3.3 → 3.4 (A3). Approving any of A18–A21 makes it 4.0.
- **Paths.** Under `.claude/skills/clyde/`. "three/" means `assets/three/`.

| ID | Files | Change | Gaps / Ks | Tests · risk · effort |
|---|---|---|---|---|
| A1 | `references/ricksclips-measured.md` (new); SKILL.md "Choose the deliverable" (line 28, the New CLYDE content and v3 bullets); `references/vertical-prompts.md:9`; `references/explainer-direction.md:44` (E603) | **New technique reference.** General, measurable rules only, each with its measured range from two reference films. Edit shots median 4.5–5 s, an opening take up to ≈12 s. Mostly 7–9-f dissolves, rare hard cuts, in-camera push-throughs. Centre each transition 4–6 f after a phrase onset. ≈60% static or near-static camera; trucks, cranes, top-down, slow orbit, fast arc, push-through; no whip, crash zoom or shake. Premise readable at frame 0. Pace 3.3–3.7 words/s. Captions of 1–3 words, ≈10 f median, auto-chunked from word times, centred 0.66–0.70 of height. −14 to −15 LUFS, LRA ≤2.5 LU, TP ≤ −2 dBTP. Static bed ≈19 LU under the voice. ≈1 SFX per 3 s on contact. Camera-facing cast tinted by scene light; instanced crowds. Base colour per scene plus one constant accent pair. Payoff arrives by dissolve; last word ≤0.2 s before the end. **Links:** SKILL.md: "For the measured channel style add [the measured rules]". vertical-prompts.md: "These describe the channel's films; they do not change the v3 prompt contract." explainer-direction.md: in "Depth and motion", next to the dissolve rule. | G3, G4, G6, G7, G11–G13, G16–G17, G19–G21 · K1–K6 | A2 plus a test that the three files link to it and every relative link resolves · Low · S |
| A2 | `scripts/skill.test.mjs` | **Originality test.** Read SKILL.md and every `references/*.md`. Fail if any of the words spear, shield, unstoppable or unbreakable appears (case-insensitive). It passes on BASE (0 matches, E600). | Rule 7 | Passes now. Risk: a later ordinary use of "shield" fails it, which is what you asked for · S |
| A3 | SKILL.md heading `# Clyde 3.4` and frontmatter "CLYDE 3.4"; `agents/openai.yaml` display_name; CHANGELOG.md new top entry | **Version 3.3 → 3.4** with every approved item. Use 4.0 only if A18–A21 is approved. | — | `node --test scripts/*.test.mjs` (step8.mjs reads `^# Clyde X.Y$`) · Low · S |
| A4 | three/src/worldplan.js (`LOOKS`, validation, summary line), three/src/world.js (`mat()` at :233), three/src/photoreal.js (stylized render branch :417–423), references/world.md, references/three.md:11 | **Opt-in `world.look: "toon"`.** `MeshToonMaterial` with one shared 3-step `gradientMap`. Canvas-painted textures from a seeded painter (technique from K8). `photoreal` stays the default; `stylized` is unchanged. | G8, G12 · K1, K8, K17 | world.test.mjs: plan accepts "toon"; seek = sequence hash; photoreal and stylized demo frames unchanged against BASE · Med (shared `mat()`) · M |
| A5 | (a) three/package.json + lockfile (postprocessing **6.39.6** exact), three/index.html import map, three/render.mjs whitelist, three/pack.mjs, new three/src/toonpost.js; (b) three/src/toonpost.js only | **Toon post stack.** (a) A depth/normal ink pass (K8 technique) → DOF → bloom → neutral tone map, with the Sprite cast on its own layer composited after DOF (sprites write no depth, world.js:459). (b) No dependency: `OutlineEffect` with thickness scaled to output width and smoothed normals; no DOF. Update world.md:127 "no depth of field" in both cases. | G8, G10 · K7, K8, K12, K16, K49 | Seek determinism; constant outline width at W=360 and 720; the cast is never outlined or blurred; the offline viewer loads · Med-High · L (a) / M (b) |
| A6 | three/src/film.js:50 and :89–90, three/src/rules.js, three/check.mjs, references/three.md | **Per-cut dissolve length** `transitionFrames` (default 6, so old films are unchanged; valid 2–15). An opt-in check warns when a transition centre is not 4–6 f after a phrase onset. | G3 · K3 | checks.test.mjs: a 6-f default hash matches BASE; 8 f blends over 8 frames; bad values rejected; the check flags an edit 20 f off · Low · S |
| A7 | three/src/world.js (beside `camera()` at :383), references/three.md, three/README.md | **Camera presets:** truck, crane, topDown, orbit, arc, pushThrough. Each is a pure function of frame, eased with `MathUtils.smootherstep` along `CatmullRomCurve3.getPointAt`, and uses the existing framing guards. No shake or whip by default. | G4 · K6, K8 | Seek = sequence; exact endpoints; no velocity jump at the joins; demo guards pass · Low · M |
| A8 | three/captions.mjs (new), three/README.md, references/three.md:22 | **Caption chunker.** Word times (ElevenLabs timestamps, `align` output or Whisper JSON) become 1–3-word `phrases`: 200 ms grouping window, each card held until the next. No minimum length, as in rules.js. Keep the proof.js:51 Shorts-UI limit (650): factual films dock at 636–650, other films may use ≈672 (E601). | G11 · K2 (K23 read only) | captions.test.mjs: 1–3 words per card; no overlaps; `validate()` passes; proof's transcript-drift check passes (the words are joined exactly) · Low · S |
| A9 | three/mouth.mjs (new), three/src/ink.js (read a per-frame `talk` track), references/three.md:13 | **Mouth gate** for quoted lines only. Decode the take to mono 16 kHz, take RMS per frame, then closed/mid/open → `talk`. Also allow expression mouth swaps during narration as acting. | G6 · K4 | A synthetic WAV gives the expected states; deterministic; `talk` is 0 outside dialogue ranges · Low · S |
| A10 | three/mix.mjs (new), three/README.md:5 and :25, references/three.md:23, optional `three/assets/sfx/` (CC0 subset plus licence) | **Three.js mix step.** Supplied voice + seeded bed (ported from starter/scripts/sound.mjs; static or ducked) + one-shots placed at cue − `sync.at`. Uses ffmpeg adelay/amix `-bitexact` and writes `assets/sound.m4a`; encode.mjs is unchanged. Gates: −16 ±2 LUFS and ≤ −1 dBTP. sfx-kit v1.0.0 files are fetched by URL and checked by sha256, or a vendored CC0 subset is used. | G24, G16, G17 · K5, K11 (K26, K27, K36) | Byte-identical rerun; cues within ±1 f; a hot mix fails the gate; a wrong sha256 fails · Med (licence record per file) · M |
| A11 | references/factual-shorts.md:31, references/tagged-narration.md, starter/scripts/voice.mjs:59, starter/scripts/elevenlabs.mjs:3 and :24 (E603, E507) | **Pace option** (the default is unchanged). With the measured style, aim for 3.3–3.7 words/s. Handoff note: set Speed in ElevenLabs v4. Make Kokoro's `speed` a story field (default 0.99), or derive it from a target words/s. Optional `voice_settings.speed` and model id for the API, with today's request as the default. | G13, G14 · K9, K10 | Starter tests: the default request body is unchanged; speed passes through; a 3.66 words/s target maps to ≈1.28 (unit test, no model download) · Low · S–M |
| A12 | references/factual-shorts.md, SKILL.md Step 1 (line 42), references/facts-cli.md | **Short parable mode.** For an explicit parable or paradox request: 40–50 s; source the origin text and the logic, not an event; tell it as a story; use the existing "Illustrated explanation" kind (facts.mjs:10, :263); skip the real date, place and sun. | G22, G2 · — | facts.test.mjs: a parable idea with an origin source passes as `explanation` · Low · S |
| A13 | three/src/world.js (new `crowd()`), references/world.md (helper table), references/three.md | **Inked crowd cards.** An `InstancedMesh` quad that faces the camera in its vertex shader, with alphaTest, a pose atlas from `player()` art, frame-driven march offsets, the `inked()` grade tint and no ink outline. | G7 · K14 (K30, K8) | Seek determinism; cards stay upright at a top-down camera; the tint is applied · Med · M |
| A14 | three/src/ink.js (new helpers), three/src/world.js (`sign()` CanvasTexture prop), references/three.md | **2D VFX and set text:** flash ring, stamp, pop-in label, spring tag, flip counter, paper tear. Each is frame-pure and seeded. Signs reuse ink.js `label()` and the bundled font. | G10 · K13 (K7, K31, K28) | Seek determinism; drawn inside bounds; text props obey the caption-covers-subject guard · Low · M |
| A15 | three/src/photoreal.js or world.js, references/world.md:34 and :91 | **Time-of-day light.** A keyframed time-lapse of sun, sky and fog for a story that passes time, plus a GodRaysShader pass for toon and stylized looks. The one-light rule stays the default. | G9 · K15 (K7) | Determinism; a continuous sun path; the default world is unchanged · Low · M |
| A16 | three/src/worldplan.js, three/check.mjs, references/three.md, ricksclips-measured.md | **One opt-in switch `style: "measured"`** that expands to A4–A11's options: toon look, 8-f dissolves, auto captions, static bed, pace target. check.mjs reports deviations as warnings. | All of the above | The preset expands to the documented values; with no preset, plans and frames match BASE · Low · S (after the others) |
| A17 | references/ricksclips-v3.md (prose outside the first json block); (b) also scripts/check-prompts.mjs and scripts/skill.test.mjs | **v3 contract decision.** (a) Recommended: one sentence that points to A1 as observed channel practice, with no schema change. (b) Change the contract (captions, cut rate, pace), with matching checker and test changes. Existing six-clip prompts must stay valid. | G3, G11, G13 (v3 path) · E206, E207 | skill.test.mjs still parses the first json block; existing fixtures pass · (a) Low · S; (b) High · L |
| A18 | world.md:3, three.md:9, SKILL.md:10/:30/:67, frontmatter | **Default change:** new Three.js films use the toon look. | G8 · K1, K7 | Needs A4 (and A5). **4.0** · M |
| A19 | three.md:22, SKILL.md:30 | **Default change:** auto-chunked 1–3-word captions for new films. | G11 · K2 | Needs A8. **4.0** · S |
| A20 | SKILL.md:8, :42, factual-shorts.md:3 | **Default change:** length 45 s instead of 65 s. | G2 | **4.0** · S |
| A21 | factual-shorts.md:31, SKILL.md:50 | **Default change:** narration pace 3.6 words/s. | G13 | Needs A11. **4.0** · S |
| A22 | scripts/analyze-reference.mjs (new, optional) | **Reference-analysis helper:** ffprobe, scdet, signalstats, ebur128, silencedetect and SSIM into one measured table, with optional faster-whisper. | Analysis-only · KA1–KA3 | A fixture clip gives known cut times · Low · M |

**Recommended order.** First A1, A2, A3, A6, A8 (small, high value). Then A4 with A5(b), A7, A10. Then A9, A12, A13, A14, A15, A16. Skip A18–A21 for now.

**What you would supply.**
- **Voice.** An ElevenLabs take (Eleven v4 with Speed raised), or accept Kokoro's flatter local voice (E421). ElevenLabs API use needs your key, and commercial use needs Starter, $6/month (E515).
- **Money.** None is required. Optional: ElevenLabs SFX $0.12/min and Music $0.15/min (E515). Remotion's company licence applies only to the classic path above 3 employees (E513).
- **Assets.** None required. sfx-kit is CC0 and fetched by checksum (E510). Kenney packs are optional manual downloads (E514).
- **Approval** for a new npm dependency if you pick A5(a): postprocessing 6.39.6, Zlib (E502).
- **Your ears** for the open questions below.

## 5 · Open questions

- Is the narrator a man or a woman? Human or TTS (for example ElevenLabs)?
- Is the quoted question a separate character voice, or the narrator in a higher register? It measures ≈ +12 st, but that may be a pitch-tracking octave error (E114).
- What genre and instruments is the bed? Is it library music? Does it change at the 0:28.0 hard cut?
- Please confirm the SFX: clangs at 1.8 and 4.2 s, march hits at 12.3–12.9 s, a hammer at 39.1 s, a flip or ding at 44.3 s, and any whooshes on transitions.
- Optional: the video description, and whether YouTube shows an "Altered or synthetic content" label. Either would settle the method verdict more than any test here.
- Licence: does `@remotion/captions`' "MIT" in package.json override the Remotion License? It doesn't matter if K2 is ported (E357, E358).

## 6 · Specs

Detail: [data/probe.json](data/probe.json).

| Item | This video | Railroad film | Tag + E |
|---|---|---|---|
| Duration: container / picture / audio | 45.103 / 45.000 / 45.103 s | 65.17 s | [M] E10 |
| Frames, size, fps | 1,350 frames, 720×1280, 30/1 | 720×1280, 30 fps | [M] E11 |
| Frame rate | Constant: gaps 33.333–33.334 ms, none off | — | [M] E12 |
| Video | H.264 Main, yuv420p, BT.709, 1.12 Mb/s | — | [M] E10 |
| Audio | AAC LC, 44.1 kHz, stereo, 128 kb/s | — | [M] E10 |
| Tags | Google "ISO Media", fragmented MP4, x264 core 165. No C2PA, JUMBF or generator tag. YouTube re-encodes, so this proves nothing | — | [M] E13 |

## 7 · Shot list

Edit shots in [data/shots.csv](data/shots.csv). Camera beats (24) in [data/beats.csv](data/beats.csv). Transitions in [data/transitions.csv](data/transitions.csv).

| Shot | Time | Length | Camera | Action (≤10 words) | Tag + E |
|---|---|---|---|---|---|
| 1 | 0:00.0–0:12.0 | 11.97 s | drift → truck left → hold → pull back, crane up → top-down | Stall demo, counter flips, bridge and armies revealed | [V] E21 · [M] E29, E30 |
| 2 | 0:12.0–0:23.9 | 11.93 s | top-down → crane down → orbit → static → crane up | Armies march, standoff, day–night time-lapse, aerial | [V] E22, E23 · [M] E30 |
| 3 | 0:23.9–0:28.0 | 4.10 s | static → push-through (0:25.6) → slow push | Tent briefing, messenger walks to night smithy | [V] E23, E24 |
| 4 | 0:28.0–0:33.1 | 5.10 s | static with slow push | Smith answers two hooded messengers; light dims | [V] E25, E38 |
| 5 | 0:33.1–0:38.2 | 5.03 s | near-static high angle → push through tear | Blueprint drawn, labelled, stamped, torn apart | [V] E26 |
| 6 | 0:38.2–0:40.8 | 2.63 s | fast arc, pull back → static | Forging, impact burst, plain shield, price tags | [V] E26, E27 |
| 7 | 0:40.8–0:43.5 | 2.67 s | static → fast truck right → static | Sweating king with nest, then shield-bearer | [V] E27 |
| 8 | 0:43.5–0:45.0 | 1.57 s | static, slow push | Sign flips to peace counter; holds to end | [V] E27 |

| Measure | Value | Tag + E |
|---|---|---|
| Transitions | 1 hard cut (f840, 0:28.0) and six 7–9-f dissolves, at 0:12.0, 0:23.9, 0:33.1, 0:38.2, 0:40.8 and 0:43.5. One in-camera push-through at 0:25.6–0:26.0. The flash at 0:39.0 is not a cut. | [M] E15, E17, E28 · [V] E19, E22–E27 |
| Shot length | Median 4.57 s, mean 5.62 s, min 1.57 s, max 11.97 s. 3 of 8 shots fall inside v3's 1.5–3 s. | [M] E29, E200 |
| Edits per 10 s | 0, 1, 2, 2, 2 (plus the push-through) | [M] E29 |
| Edits vs speech | All 7 are centred 0.15–0.20 s after a phrase onset. Chance of that is ≈1e-8. | [M] E201 |
| Edits vs music | 3 of 7 within ±2 f of a bed onset; chance is ≈50% | [M] E202 |
| Hidden seams | None. SSIM probes at 4, 5, 8, 10 and 12 s multiples find nothing but the real cut. The first three edits sit near 4-s multiples. | [M] E48, E29 · [I] Low |
| Missed cuts | None, after checking every 1–3 frames across the video | [V] E20–E27 |

## 8 · Camera, look, cast, VFX and colour

Detail: [data/colour.csv](data/colour.csv), [data/cast_lock.json](data/cast_lock.json), [data/vfx.csv](data/vfx.csv), [data/text_onscreen.csv](data/text_onscreen.csv), [data/caption_cards.csv](data/caption_cards.csv).

| Area | Finding | Tag + E |
|---|---|---|
| Camera | 11 of 24 beats are static or near-static (≈61% of runtime). Moves: 3 push-ins or push-throughs, 3 pull-back cranes, 3 crane-downs, 2 fast trucks, 1 slow orbit, 1 fast arc. No whip, crash zoom, drone or handheld shake (shake ≤0.42 px/f). | [M] E30, E31 · [V] E21–E26 |
| Parallax | Depth-correct: sky 0, far castles 0.82, cast 9–11, near floor 14.5 px/f during a truck. The 3D anvil turns in perspective while the cast stays flat. | [M] E31 · [V] E26 |
| Look | Toon-shaded 3D with dark prop edge lines and painted textures. Moderate saturation (SATAVG 26.0). Glow only 0.15% of pixels. DOF in the blueprint interior only (Laplacian 929 vs 3.0). | [M] E32, E34 · [V] E26, E41 |
| Colour | The base colour changes per scene (day, purple night, blueprint blue, forge orange). An orange/blue pair recurs. A red-vs-teal accent is constant (≤5.6% and ≤3.9% of saturated pixels). v3's one-colour rule is only partly met. | [M] E32, E33 |
| Cast design | Huge round white heads, dot eyes, thick mobile brows, swap mouths, stick limbs with dot hands. Ink #2d1f05–#3e2213 in daylight, violet-grey at night. Leads carry 2–3 signature items. Crown points 5/5 in every crop; no drift. | [V] E36 · [M] E37 |
| Cast in world | Cards stay upright and camera-facing at a steep top-down view and through a fast arc. They take the scene light (purple night, orange forge, pink dusk). Crowds are an instanced lattice. Shadows: unclear. | [V] E26, E36, E43, E44 |
| Acting | Pose-to-pose holds of up to 28 f; native 30 fps, no stepping on 2s. Mouths change as expressions during narration. Quoted lines get one held grimace or about 3 swapped mouths, with no syllable sync. | [M] E45, E46, E51 · [V] E38 |
| VFX | Spark bursts, glints, flash rings, a mechanical counter flip, time-lapse light and growth, god rays, a blocky tent reveal, fog, a light-pen drawing, pop-in labels, a stamp, a paper tear, an impact burst, spring price tags, sweat, a sign-flip payoff. No shake, speed lines or rage colour. | [V] E19–E27 · [M] E30 |
| Captions | Bold rounded white sans with a thick black stroke. Centre y 0.70. 125 cards of 1–3 words, median 0.33 s, 26–28 cards per 10 s, on 99.7% of frames. Card starts follow word onsets (94/124 within ±2 f). | [M] E39, E40, E373 |
| Set text | 10+ real, correctly spelled signs, labels and tags, stable over seconds. No title card, watermark or logo. | [V] E41, E42 · [M] E52 |
| Backgrounds | No boil: temporal Laplacian 0.07–0.43 on cast-free crops. A set reused at 0:08.4 and 0:44.0 matches detail for detail. | [M] E47 · [V] E42 |
| Resolution | Real 720p detail (halve-and-upscale PSNR median 32.3 dB) | [M] E49 |

## 9 · Sound and narration

Detail: [data/audio_pacing.csv](data/audio_pacing.csv), [data/audio_events.csv](data/audio_events.csv), [data/audio_summary.json](data/audio_summary.json). The full transcript stays private.

| Item | Value | Tag + E |
|---|---|---|
| Transcript | faster-whisper medium.en: 165 words, mean probability 0.975. small.en agrees (ratio 0.988). | [M] E101, E102 |
| Pace | 3.66 words/s overall (v3 ≈2.67, railroad 3.33, clyde factual 2.23–2.62). 19, 20, 20, 18, 16, 19, 16, 18, 19 words per 5 s: very even. | [M] E103, E205 |
| Pauses | No voice silence of 250 ms or more. silencedetect at −35 dB finds 0 events, because a bed runs under everything. | [M] E105, E113, E114 |
| Start and end | Voice from 0.10 s. The last word ends 0.07–0.17 s before the picture ends. The audio does not fade. | [M] E103, E114, E115 |
| Sentences | 11 sentences, mean 15 words (range 3–24). Third person, past tense, unnamed characters. 2 quoted lines of 4 words. | [M] E103 · [I] High |
| Voice hints | F0 median 176 Hz, range 16.5 st. Gaps have very low spectral flatness (little breath). A repeated phrase is not identical. | [M] E113 · [I] Low |
| Music | Bed ≈19 LU under the voice. Steady −38.5 to −43.1 dBFS per 5 s. No ducking. Tempo unclear (129–144 BPM, weak pulse). | [M] E108–E110 · [I] Med |
| SFX | ≈15 events, ≈1 per 3 s, clustered on the hook, the march, the forge and the payoff | [M] E111 · [I] Med |
| Loudness | −15.1 LUFS, LRA 2.3 LU, −3.1 dBTP (railroad −14.2 / 1.5 / −2.1; clyde −16 ±2, ≤ −1). Near-mono (side −45 LUFS). | [M] E104, E107 |
| Claims | A fictional remix of a classical parable (Han Feizi, the origin of 矛盾, "contradiction"). The two-rulers version and its twist are not in the classical source. | [M] E120 · [I] High |

## 10 · Beat map

Scale = 45.033 / 60 = 0.7506. Boundaries are measured sentence boundaries; labels are [I] Med. Detail: [data/audio_beats.csv](data/audio_beats.csv).

| Beat | Actual (s) | v3 scaled (s) | Δ start (s) | Words | Tag + E |
|---|---|---|---|---|---|
| HOOK | 0.00–6.08 | 0.00–3.00 | 0.0 (ends +3.1) | 23 | [M] E121 |
| SETUP | 6.26–16.90 | 3.00–11.26 | +3.3 | 46 | [M] E121 |
| TURN | 17.08–23.54 | 22.52–31.52 | −5.4 | 19 | [M] E121 · [I] Med |
| DOUBTERS | 23.74–28.94 | 11.26–16.51 | +12.5 (after TURN) | 19 | [M] E121 · [I] Med |
| FALSE WIN | absent | 16.51–22.52 | — | 0 | [I] Med |
| ESCALATION | 29.22–32.76 | 31.52–39.03 | −2.3 | 14 | [M] E121 |
| REVEAL | 32.98–43.22 | 39.03–45.03 | −6.1 | 37 | [M] E121 |
| STING | 43.30–44.86 | inside REVEAL | ends 0.17 s before picture end | 7 | [M] E114, E121 |

- **Hook.** The whole premise is in frame at 0:00.0: a maker between two rival rulers, colour-coded red and teal. The camera moves from frame 1. The first contact (a spark strike) comes at 0:01.8 [V] E116, E118 · [M] E116.
- **Ending.** A dissolve near 0:43.5 leads to a board that flips from a war counter to a peace counter, held ≈1.5 s [V] E117. First vs last frame SSIM is 0.423, so it is not a visual loop [M] E119.

## 11 · v3 rule audit

`ricksclips-v3.md` was derived from this channel, so this video tests it. Railroad values come from clyde's own notes (E214, E222).

| Rule | v3 says | This video (tag + E) | Railroad film | Verdict |
|---|---|---|---|---|
| FORMAT | 1080×1920, 30 fps | 720×1280, 30/1 [M] E10–E12 | 720×1280, 30 fps | fps confirmed; resolution untestable (YouTube renditions) |
| CHARACTERS · design | 2D stick figures in 3D, round white heads, dark-brown ink | All present [V] E36 · [M] E37 | Inked stick cast in a 3D canyon | Confirmed |
| CHARACTERS · costume | One signature item | 2–3 items per lead [V] E36 | Teal coat and cap | Contradicted |
| WORLDS | Glossy or cel 3D, highly saturated, one main + one contrast colour | Toon 3D, moderate saturation, base colour per scene, constant accent pair [M] E32–E34 | Warm surfaces, cool distance | Partly confirmed |
| CAMERA | Always moving; whip pans; crash zooms | ≈61% static; no whip or crash [M] E30, E31 | Long journeys, a push through a window | Contradicted |
| EDITING | Hard cut every 1.5–3 s | 1 cut + 6 dissolves; median 4.57 s [M] E28, E29 | Median ≈4.9 s; 4/11 in range [M] E204 | Contradicted in both |
| ANIMATION · timing | Snappy pose-to-pose | Holds up to 28 f, no stepping [M] E45, E46, E51; squash [U] | [U] | Partly confirmed |
| ANIMATION · mouths | Mouths move only on quoted lines | Expression mouths during narration too [V] E38 | Mouth cue on the objection | Partly contradicted |
| EFFECTS | Cracks, rage colour, steam, sweat, speed lines, shake, glow, payoff | Crack, sweat, glow, sparks, payoff; no rage colour, shake or speed lines [V] E20–E27 | Purple face, steam puffs, sweat, burst | Partly confirmed |
| TEXT | No captions, titles or readable signs | Captions on 99.7% of frames; 10+ signs [M] E39, E40 · [V] E41 | Captions, newspaper, sign | Contradicted in both |
| 7 beats · order | HOOK–SETUP–DOUBTERS–FALSE WIN–TURN–ESCALATION–REVEAL | FALSE WIN absent; DOUBT after TURN [M] E121 · [I] Med | Fits [I] Med | Partly confirmed |
| HOOK | 0–4 s, one paradox | Paradox, but its sentence runs 6.1 s [M] E103 · [V] E116 | 0–3.3 s | Confirmed in kind; contradicted in length |
| REVEAL + STING | "You see…", twist, hard cut on one image | Present; the payoff arrives by dissolve [M] E28, E117 | Burst, then witnesses | Partly confirmed |
| VOICE · pace | ≈27 words per 10 s | ≈37.8 per 10 s [M] E103 | ≈33 per 10 s [M] E205 | Contradicted in both |
| VOICE · person, tense | Present tense, "you" or one named lead | Third person, past tense, unnamed [M] E103 | [U] | Contradicted |
| VOICE · narrator | Casual, energetic male | Wide pitch range [M] E113; gender [U] | [U] | Untestable |
| PHASE 1 · topic | True, little-known stories | A fictional parable remix [M] E120 | Story material needing evidence | Contradicted here |

- **Likely constant across the channel** (n = 2, [I] Med): 720×1280 30 fps; an inked 2D cast in 3D sets; 1–3-word captions near 70% down plus readable set text; few edits, with long camera journeys, short dissolves and a ≈12 s opening take; 3.3–3.7 words/s; −14 to −15 LUFS with a low bed; cartoon reaction effects; a conceptual, not literal, loop.
- **Choices for this video:** 45 s; a parable in the past tense; no rage colour or shake; time-lapse light; several costume items per lead; DOF in one interior; FALSE WIN dropped; a sign-flip payoff.

## 12 · All candidates by bucket

Every row passed verification (E500–E531). The rubric is in [data/candidates.csv](data/candidates.csv). FLAG marks a licence to review. Prices were checked on 18 Dec 2026.

### Install/use

| K | Candidate | Gaps | Score | Licence · notes | Tag + E |
|---|---|---|---|---|---|
| K1 | MeshToonMaterial + gradientMap (three r180) | G8 | 18 | MIT. Spike passed | [M] E300, E323, E506 |
| K2 | Word-timing caption chunker (port of `createTikTokStyleCaptions`) | G11 | 18 | Port avoids the Remotion licence. Spike 18/18 | [M] E374, E512, E513 |
| K3 | film.js per-cut dissolve length | G3 | 18 | Project code | [M] E302, E507 |
| K5 | Seeded bed + cue-timed one-shots (Three.js mix step) | G24, G16, G17 | 9 | clyde code + FFmpeg | [M] E450, E465 |
| K6 | CatmullRomCurve3 + smootherstep camera presets | G4 | 9 | MIT. Spike passed | [M] E323, E506 |
| K7 | pmndrs postprocessing 6.39.6 | G8, G10, G9 | 9 | Zlib. Peer three ≥0.168 <0.188. Spike passed. Pin exactly; v7 is beta | [M] E306, E323, E502 |
| K9 | kokoro-js 1.2.1 at a configurable speed | G13, G14 | 9 | Apache-2.0. 3.74–3.91 words/s at 1.3; pitch range narrower than the reference | [M] E420–E422, E502 |
| K11 | wyzowl/sfx-kit v1.0.0 (320 CC0 SFX) | G17, G24 | 6 | CC0. Sync and loudness metadata. Spike passed | [M] E464, E465, E510 |
| K12 | OutlineEffect (r180) | G8 | 6 | MIT. Thickness in NDC; breaks on split normals | [M] E301, E323, E506 |
| K13 | CanvasTexture set text and props | G10, G7, G11 | 6 | MIT. Corrected: scatter() is photoreal.js:970 | [M] E363, E507 |
| K14 | InstancedMesh camera-facing crowd cards | G7 | 6 | MIT | [M] E506, E507 |
| K15 | GodRaysShader (r180) | G9 | 6 | MIT. Not spiked | [M] E506, E507 |
| K16 | UnrealBloomPass on the stylized path | G8 (L) | 6 | MIT. Already used for photoreal | [M] E506, E507 |
| K17 | Kenney CC0 3D kits | G8 (props) | 6 | CC0. Corrected: the host answers a browser user agent | [M] E321, E514 |
| K26 | Kenney CC0 audio packs | G17 | 4 | CC0. Corrected as K17 | [M] E472, E514 |
| K27 | Leonxlnx/earshot v1.0.0 | G17, G16 | 4 | MIT. Install by git tag; spike blocked | [M] E466, E467, E511 |
| K28 | @lottiefiles/dotlottie-web 0.84.0 | G10, G6 | 4 | MIT. Self-host the WASM; asset licences per file | [M] E512, E364 |
| K29 | troika-three-text 0.54.0 | G10, G11 | 4 | MIT. Needs a local font and `sync()` | [M] E369, E512 |
| K30 | @three.ez/instanced-mesh 0.3.16 | G7 | 4 | MIT | [M] E502, E512 |
| K31 | roughjs 4.6.6 | G10 | 4 | MIT. Last release 2023 | [M] E502, E512 |
| K32 | Rhubarb Lip Sync 1.14.0 | G6 | 4 | MIT. Not run | [M] E505, E529 |
| K33 | VoxCPM2 local TTS | G13, G14 | 4 | Apache-2.0. CPU speed [U] | [M] E527, E528 |
| K34 | @remotion/three 4.0.549 | G8, G4 | 4 | Remotion License. Would rebuild the Three.js path in R3F | [M] E502, E513 |
| K35 | @remotion/media-utils visualizeAudio | G6 | 4 | Remotion License. Classic path only | [M] E502, E512 |
| K37 | libass via ffmpeg + pysubs2 | G11 | 3 | ISC / MIT. Bypasses the proof caption guards | [M] E503, E529 |
| K46 | owoevan-dev/sfx-skill v0.5.0 | G17 | 2.67 | MIT; 2.9 GB optional recordings | [M] E511 |
| K49 | BokehPass (r180) | G8 (DOF) | 2 | MIT. Cannot read the depthless cast | [M] E506, E507 |
| K50 | Wan2.2 open weights | G24, G8 | 2 | Apache-2.0. Needs a 24 GB GPU. Corrected Health | [M] E500, E528 |
| K51 | LTX-2.5 open weights | G24, G8, G7 | 2 | FLAG: community licence above $10M revenue. GPU | [M] E527 |
| K52 | IndexTTS-2.5 | G13, G14 | 2 | FLAG: bilibili licence | [M] E527 |
| K53 | lottie-web 5.13.0 | G10 | 2 | MIT. Slow maintenance; prefer K28 | [M] E502, E506 |
| K54 | lumina-sfx v1.5.0 | G17 | 2 | FLAG: the bank may not be redistributed as a skill | [M] E505, E531 |
| K59 | Rive runtime + editor/CLI | G6, G7 | 1.33 | MIT runtime. Corrected: a CLI exists (2.0 if it works on Linux). Would replace ink.js | [M] E524 |
| K60 | Rigby2D 0.6.2 | G6, G7 | 1.33 | MIT or Apache-2.0. Would replace ink.js | [M] E505 |
| K61 | Spine runtime + editor | G6, G7 | 1.33 | FLAG: each user needs an editor licence ($379) | [M] E505, E525 |
| K62 | FLUX.2 klein 4B open weights | G8, G12 | 1 | Apache-2.0 (klein-4B only). CPU time [U] | [M] E527 |
| K63 | owoevan-dev/music-skill v0.16.1 | G16 | 0.67 | FLAG: GPL Surge XT (separate program); ≈4 GB | [M] E511 |

### Learn technique from

| K | Candidate | Gaps | Score | Licence · notes | Tag + E |
|---|---|---|---|---|---|
| K4 | stickman-video-director RMS mouth gate | G6 | 12 | MIT. Corrected path: skills/directing-stickman-videos/scripts/. Its style B6 cites the same channel: copy nothing | [M] E360, E509 |
| K8 | mromidev/claude-animated-shorts (ink pass, lens blur, painted textures, camera grammar) | G8, G4, G7, G10 | 9 | MIT code. Its 58 bundled third-party frames and sheets are excluded | [M] E316, E508 |
| K23 | remotion-dev/skills captions guides | G11 | 6 | No licence file: read only. Superseded by K2 | [M] E359, E511 |
| K24 | WinkLore/cartoon-shorts-kit | G7, G4 | 4 | MIT. Its pins conflict if installed | [M] E317, E509 |
| K25 | video-shotcraft licence gate and credits manifest | G17 | 4 | Apache-2.0. Don't copy its keyless Freesound preview fetching | [M] E475, E511 |
| K47 | video-creation-skills seeded bed | G16, G24 | 2 | MIT. Corrected: the bed is ≈ −20 LUFS absolute | [M] E511 |
| K48 | three-jumpflood-demo outlines | G8 | 2 | MIT. Demo models third-party | [M] E314, E504 |
| K56 | Kuwahara painterly filter (articles) | G8 | 1.5 | No code licence. Temporal fixes break seek determinism | [M] E320, E526 |

### External services

| K | Candidate | Gaps | Score | Price · licence notes | Tag + E |
|---|---|---|---|---|---|
| K10 | ElevenLabs eleven_v4 + speed + timestamps | G13, G14, G11, G15 | 9 | $0.08 per 1K characters. Corrected: request limit is 10,000 or 100,000 characters depending on the page | [M] E515 |
| K18 | Runway Developer API router | G24, G4, G8, G9, G10 | 6 | $0.01/credit (Gen-4.5 12 cr/s). FLAG: ToU 4.4 allows training on inputs and outputs | [M] E517 |
| K19 | Gemini Omni 1.2 Flash | G24, G4, G8 | 6 | $0.07/s at 720p. 24 FPS, 3–15 s, ≤6 references | [M] E516 |
| K20 | Nano Banana 2.1 (frozen textures) | G8, G12, G9 | 6 | $0.0336 per 1K image | [M] E516 |
| K21 | Gemini 3.8 Flash TTS | G13, G14, G15 | 6 | $0.00225 per 10 s until 31 Dec 2026 | [M] E516 |
| K22 | Cartesia Sonic 3.6 | G13, G14, G11 | 6 | Pro $5/month; speed 0.6–1.5 | [M] E518 |
| K36 | ElevenLabs Sound Effects | G17 | 4 | $0.12/min. Corrected: pin eleven_text_to_sound_v3 | [M] E515 |
| K38 | fal.ai router | G24, G4, G8 | 3 | Per second. Output ownership not stated | [M] E520 |
| K39 | Kling 4.0 / O3 | G24, G4, G8 | 3 | $0.157/s via Runway. Official page JS-only: Health capped at 1 | [M] E517, E520 |
| K40 | Seedance 2.5 | G24, G4, G8, G7 | 3 | 30 cr/s via Runway. Official page JS-only | [M] E517, E523 |
| K41 | MiniMax H3 | G24, G4, G8 | 3 | $0.08/s at 768P. Reference limits [U] | [M] E519 |
| K42 | GPT Image 2.6 | G8, G12 | 3 | $30 per 1M output tokens. Terms not read | [M] E521 |
| K43 | FLUX 3.1 Image API | G8, G12 | 3 | $0.015 at 1K | [M] E522 |
| K44 | MiniMax speech-2.8 | G13, G14 | 3 | $100 per 1M characters (hd) | [M] E519 |
| K45 | Submagic API | G11 | 3 | From $19/month. Uploads the render | [M] E523 |
| K55 | ElevenLabs Music | G16 | 2 | $0.15/min | [M] E515 |
| K57 | Canva create-video | G24 | 1.5 | Price unverified (canva.com 403 even with a browser user agent). No captions, ≤3 words/s | [M] E459, E530 |
| K58 | FLUX 3.1 Video | G24, G8 | 1.5 | $0.13/s HD. Capabilities [U] | [M] E522 |

### Analysis-only (never counted in the Top 5)

| ID | Tool | Used here for | Score | Notes | Tag + E |
|---|---|---|---|---|---|
| KA1 | FFmpeg scdet, signalstats, ebur128, silencedetect, ssim | Cuts, dissolves, loudness, seams | 18 | Already a clyde requirement; the core of A22 | [M] E476, E529 |
| KA2 | faster-whisper 1.2.1 | Transcript and word times | 6 | MIT. medium.en: 33 s for 45 s on CPU. Pass a NumPy array (its PyAV decoder crashes here) | [M] E101, E476 |
| KA3 | PySceneDetect 0.7.4 | Hard cuts | 6 | BSD-3. Missed all six dissolves | [M] E17, E476 |
| KA4 | librosa 1.1.0 | Onsets and pitch | 6 | ISC | [M] E112, E113, E476 |
| KA5 | whisperX 3.8.6 | Not run | 2 | BSD-2. Diarization needs a gated model | [M] E528 |
| KA6 | Demucs 4.1.0 (adefossez fork) | Stems | 2 | MIT code. FLAG: weights licence unclear; private analysis only | [M] E108, E528 |

### Rejected (one line each)

- **OutlinePass (r180):** a selection glow, not an ink line (E301).
- **RenderTransitionPass (r180):** needs two live scenes; film.js already crossfades (E300, E302).
- **three.quarks:** 0.17+ needs three ≥0.182; 52 `Math.random` calls break seek determinism (E308).
- **Three-VFX:** WebGPU; needs three ≥0.182 (E315).
- **Theatre.js:** no release since May 2024; editor is AGPL-3.0 (E309).
- **GSAP:** non-OSI licence; time-based tweens (E319).
- **maath:** duplicates `smootherstep` (E305, E319).
- **@react-three/postprocessing:** an R3F wrapper; clyde's Three.js path is vanilla (E319).
- **OmarShehata/webgl-outlines:** no push since Dec 2022 (E314).
- **spite/sketch:** hatching, not this look (E314).
- **0xCodez/leviathan:** remakes another creator's short; its licence excludes the story and designs (E318).
- **react-three-editable:** archived (E304).
- **DragonBonesJS:** no three or canvas runtime (E367).
- **wawa-lipsync:** real-time only, not frame-seekable (E371).
- **CapCut auto captions:** no official API (E372).
- **LottieFiles motion-design-skill:** UI micro-interactions only (E362).
- **spine-essential / spine-professional repos:** suspected unlicensed copies of a commercial editor (E352).
- **SkelForm:** GPL, no three runtime (E352).
- **CSS2DRenderer:** its DOM layer is not in the captured canvas (E363).
- **LottieLoader:** deprecated, removed in r186 (E363, E506).
- **Sora 2 API:** shut down 24 Sep 2026 (E406).
- **Veo 3.1 in the Gemini API:** shut down (E403, E516).
- **OpenAI tts-1 family:** retiring 6 Jan 2027 (E406).
- **MiniMax H3 open weights:** licence excludes the EU, UK, Korea and USA (E416).
- **HunyuanVideo-1.5:** licence excludes the EU, UK and Korea (E416).
- **Chatterbox:** declared an unsupported archive (E417).
- **Luma Ray3.2 API:** reachable pricing page with no prices (E414).
- **FLUX.2-dev / FLUX.1-dev weights:** non-commercial (E416).
- **Qwen-Image-2.1:** research licence (E416).
- **Gemini 2.5 Flash Image:** retiring 15 Mar 2027 (E404).
- **Unofficial Seedance / HappyWan wrappers:** use the official routers (E401).
- **OpenMontage:** AGPL (E401).
- **Driving-video animate models:** need a performance video (E417).
- **Freesound API:** commercial use needs negotiated terms (E470).
- **freesound-python:** a client for that API (E470).
- **ZzFX:** `Math.random` and a live AudioContext (E469).
- **bfxr2:** a desktop app (E469).
- **audio-studio-mcp:** no Linux CPU path (E469).
- **musicgen / audiogen weights:** CC-BY-NC (E474).
- **Canva import-claude-motion-from-url:** imports only (E456).
- **ElevenLabs MCP connector:** voice agents only (E455).
- **VideoDB, AudioPod, Tella, Descript, OpusClip, Cardboard, ManyMotions, Video Factory, Audiorective and off-topic plugins:** hosted uploads or no fit (E452, E453, E455).

### Unverified leads (unranked)

- Catalog-only plugins whose SKILL.md could not be read: parallax-threejs, animation-studio, Creative Claw, Social Media Skills, image-generation prompting guide, Karaoke Subtitles, Motion Reel, IT Reelsmaker, Abracadabrax music (E303, E351, E400, E452, E453, E473).
- Repos seen only in search results: doorlessai/explainer-video, fahniazz/claude-shorts-skills, cl0nazepamm/powershot-threejs, StarKnightt/summer-cycle, 0xCodez/sunshower, nicolaigaina/ai-video-captions, mirli-ai/soundbox, plinkfx, Imagination-Studio, zhuyansen/awesome-claude-video-skills, CosyVoice, GPT-SoVITS, GLM-TTS, hyperframes (E304, E352, E401, E460, E461).
- Services with unreadable or JS-only pages: Vidu Q3, Hume Octave, HappyWan (Alibaba page not opened), Inworld, xAI TTS, Deepgram Aura-2, MAGI-2, Nano Banana 3 price, Magnific SFX, Epidemic Sound API (E409, E414, E419, E473).
- Sources not checked: Live2D Cubism, Motion Canvas and Revideo, perfect-freehand, Quaternius CC0 models, LottieFiles marketplace licences, the TresJS Kuwahara effect, the Codrops watercolour article (via search), YouTube Audio Library, Pixabay (via search), Incompetech and ZapSplat (Cloudflare), BBC Sound Effects (404), Sonniss GDC bundle, Stable Audio Open (gated) (E320, E473, E474).

## 13 · Limits

- **Disclosure** (description, synthetic-content label) was not supplied, so that test is [U]. No single production test is decisive, so the verdict stays Med-High.
- **Audio identity needs ears.** Voice gender, human vs TTS, a second voice for the quoted question, bed genre and SFX identities are [U] or [I] Low. Stems from demucs bleed, so stem loudness and "no ducking" are approximate. pyin may have made an octave error on the quoted question.
- **The upload resolution is unknown.** Both reference files are 720p YouTube renditions, so v3's 1080×1920 is untestable. Missing metadata proves nothing after re-encoding.
- **Not measured:** outline width against figure size (attempted, too noisy, E50); cast shadows (unclear, E44); squash and bobbing; caption pop animation; messenger hood colours. No OCR is installed, so words per caption card come from sheets.
- **Judgement calls.** Camera-beat boundaries inside continuous takes. Beat labels. Gap weights (H/M/L). Fit and Effort scores.
- **The channel comparison rests on two films** (n = 2). The railroad column comes from clyde's prose notes, not a re-measurement (E204, E214).
- **Claims check:** 3 WebSearches. No primary Han Feizi text was opened. Not finding the two-rulers version does not prove it does not exist (E120).
- **Research:** pricing is as of 18 Dec 2026. Kling and Seedance official price pages are JS-only; their prices come from Runway and fal, with Health capped at 1. Luma was vetoed because its reachable page shows no prices. Spikes ran in the scratchpad only. Earshot's spike was blocked by auto mode (E467). The Rhubarb, VoxCPM2 and dotLottie seek tests were not run.
- **Memory:** nothing came from memory.
