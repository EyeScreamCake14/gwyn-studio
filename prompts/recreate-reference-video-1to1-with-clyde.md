# Recreate a reference Short 1:1 with clyde, and upgrade clyde until it can

**Repo:** EyeScreamCake14/gwyn-studio (private) at `/home/user/gwyn-studio`, default branch `main`.
**Branch:** work, commit and push only on `claude/happy-franklin-70l1et`. Open no PR unless I ask.
**Skill:** `.claude/skills/clyde` (Clyde 3.4, merged to `main` in PR 5). Never edit or run `.claude/skills/gwyn` or `.claude/skills/cartoon`.
**Video:** "Why Are Train Wheels Conical?", my upload at `/root/.claude/uploads/dd2fb05a-ced6-58a0-862c-f643e96c8def/d97e4891-Why_Are_Train_Wheels_Conical_.mp4`. An earlier check gave 16,994,010 bytes, 78.24 s, 720×1280, 30 fps, H.264, AAC 44.1 kHz stereo. Step 0 handles a missing file.
**My request, verbatim:** "does clyde skill can recreate this video in 1:1 from scratch? if not upgrade clyde skill so that it can create this kind of video in 1:1 ratio from scratch."
**What 1:1 means (my answer when asked):** an exact copy of this specific film, rebuilt from nothing: same script, characters, shots and timing. It is NOT a square frame. The film stays 9:16 at 720×1280.

**Leads, not facts** (from a quick 1-frame-per-3-s contact sheet; confirm or drop each in Step 2): stylized semi-realistic 3D with a warm, saturated grade; strong depth of field; heavy motion blur on fast moves; steam locomotives, wagons, track, a station yard, farmland, a hayfield; many wheelset close-ups with glowing yellow and teal diagram lines drawn over the 3D and a highlighted axle; sparks, smoke and crash-like moments; one-word bold white captions with a dark edge about 70% down; a cast like the one in clyde's `references/railroad-analysis.md` (round white heads, a cap-wearing worker, a bowler-hatted boss, mustaches); a small `@celyxi` watermark in most frames.

**Goal.** Answer my question with measured evidence, not opinion. Where clyde falls short, upgrade it to 3.5 with general, opt-in tools. Then rebuild the film privately and measure how close it gets.

**Why numbers decide.** First turn the film into a frame-accurate spec. Then calibrate the harness and freeze pass/fail thresholds before you render any probe or recreation shot. The probe, the plan and the recreation are all scored by one harness against those frozen numbers. A recreation that only works through one-off hacks inside a project proves nothing about clyde. So every upgrade must also keep existing films byte-identical, give the same frame whether frames render in order or not, and be reversible.

## How this task runs
These are the planned stops. Each ends your turn.

| Stop | When | What you need from me |
|---|---|---|
| A | End of Step 0 | The rights answer, and the video in the same message if it is missing |
| B | End of Step 5 | Approval of A-items; new-film path: an idea pick |
| C | Step 7, when only my recording is missing | My recording (it may arrive any time after B) |
| D | End of Step 8 | Nothing. This is the final report |

Unplanned stops: a failed check in Step 0 or Step 6.10, and the render budget in Step 7.2. Each says in plain words what failed and what I can choose.

## Ground rules
1. **Template.** Read `prompts/analyze-reference-video-for-clyde.md` in full before Step 1. This prompt reuses its Step 2–6 commands, its Step 9.3 verification checks and its Step 12 release procedure. Where the two differ, this prompt wins.
2. **Rights first.** An exact copy of a published film is OK only if I made it or its maker allowed it. The Step 0 answer picks the path. No probe or recreation shot is built before I answer. The analysis and the clyde upgrades are the same on both paths.
3. **Evidence before claims.** Tag every claim about the film or a render:
   - **[M]** measured (command output), **[V]** viewed (an image you opened with Read; cite file and frame), **[I]** inferred (reason plus High, Med or Low), **[U]** unknown.
   - Every [M] and [V] cites an E-ID in `$R/evidence.md` with the exact command and a short output excerpt. Other IDs: spec rows F1…, probe shots P1…, gaps G1…, candidates K1…, change items A1…, recreation rounds R1….
   - You cannot hear audio, so voice, music and SFX claims are [M] numbers or [I]. Anything that needs ears becomes a listening check for me.
4. **Private by default.** Why: the copy reproduces a published film, and the take is my voice data.
   ```
   $R/report.md, spec.md, evidence.md   committed: analysis, verdicts, scorecards
   $R/data/                              committed: tables, thresholds, masks (never narration or caption words)
   $R/tools/                             committed: general measuring code that names no subject
   $R/private/                           never committed: original.mp4, source.mp4, voice16k.wav, words.json, clean.txt,
                                         clean-ElevenLabs.txt, cards.json, quotes.txt, frames/, sanity/, compare/, probe/,
                                         film/ (or newfilm/), take/
   ```
   - The repo's `.gitignore` rule `projects/**/private/` ignores that folder; Step 0 proves it.
   - Committed files hold at most two short narration quotes, 8 words or fewer each, logged in `private/quotes.txt`.
   - **Quote check before every commit.** Write the message to `$SP/msg.txt`, stage, then `python3 $R/tools/quotecheck.py $SP/msg.txt && git commit -F $SP/msg.txt`. quotecheck.py lower-cases and strips punctuation, then fails on any run of 6 or more consecutive words from `private/clean.txt` in the added lines of `git diff --cached` or in the message, outside the quotes in `private/quotes.txt`.
   - Never upload, publish or share the source, frames, transcript, take, renders or comparisons: no artifact page, no GitHub release, no third-party service. Send files to me only with the session's file-sending tool, which reaches only me.
   - The recreation's source goes into git only if I ask; tell me it contains the full script. Committing it means copying the project to `$R/film/` without `node_modules/`, `out/`, draft folders, the take, `assets/sound.m4a` or any words file.
5. **From scratch means from scratch.** The source is a measuring stick, never material. Why: otherwise a pass proves nothing about clyde.
   - Never put its frames, crops, textures, plates or projection maps into a render, and never put its audio or separated stems into a mix.
   - Allowed build inputs: per-shot parameters and scalar measurements (times, speeds, easing, FOV, heights, colours, sizes, proportions) and at most a start and an end pose per camera beat. Viewing frames as modelling reference is fine.
   - Banned in plans and shot code: per-frame or per-hero-frame screen-space data (polylines, masks, boxes, flow tracks, traced keyframes). Overlays attach to 3D geometry through the 3.5 overlay API.
   - Each R-round logs in `data/build-inputs.csv` which F-rows and files fed each shot.
   - Exception: music or effect files that I say I own and attach; label them "owner-supplied" in every report.
6. **No handles.** Never draw the watermark or any other handle, logo or channel name in the recreation. Measure the watermark box once and mask it in every metric, so its absence never counts against fidelity. In committed files and commit messages write the handle as `celyxi` in backticks, without the @, so GitHub never notifies anyone.
7. **Voice.** clyde's rule: narration comes only from a recording I make and upload; I record the clean or tagged script in ElevenLabs on my iPad. Why: copying a real narrator's voice needs their consent, and only a real take sets real timing.
   - Never generate, clone, imitate, convert or substitute a voice, even as a timing placeholder. Never time-stretch a take.
   - Until my take exists, you may time pictures to the original's measured word times as a private reference; that cut stays silent. The original's audio may appear only inside private side-by-side files.
8. **General in the skill, specific in the project.** Upgrades enter clyde as general, opt-in tools named after the technique (depth of field, motion blur, a rail-vehicle builder, diagram overlays). This film's script, lines, shot order, cast designs and names stay under `$R`, never in SKILL.md, `references/` or `assets/`. Step 6.6 extends `scripts/originality.test.mjs` to enforce this.
9. **Defaults stay.** Existing looks, plans and films render byte-identically to 3.4 unless I approve a default change as its own item.
10. **Determinism contract** for every renderer change, spike and project-side workaround:
    - A frame is a pure function of its frame number, the plan and fixed seeds. No frame history: no AfterimagePass, TAA accumulation, temporal reprojection or previous-frame buffers. History re-rendered from pure functions inside the same frame is fine; the dissolve already does this with `draw(sc.cut - 1, false)` in `src/film.js`.
    - No `Math.random`, `Date.now`, `performance.now` or animation-frame timing in a render path. Seed it, as `WorldAO` in `src/photoreal.js` does.
    - Sub-frame samples (motion blur) clamp to the current shot's `[cut, nextCut)` range, so they never blend two shots. Captions, phrases and guards stay on integer frames.
    - An option that is off runs no new code in the frame path. A pass at zero strength still changes the composer chain and the bytes.
11. **Only I approve:** a new npm or pip dependency in the skill; any change to the three pin (three ^0.180.0 stays: `references/world.md` says three-gpu-pathtracer 0.0.24 is the last release that runs with r180); Remotion in the Three.js path; Blender or another offline renderer (SKILL.md says "No Blender dependency"); a GPU, paid service or key; any default change; any threshold change after the Step 2.14 freeze. Propose these; never add them unapproved.
12. **Short rules.**
    - *Skills:* never invoke `clyde`, `gwyn` or `cartoon` with the Skill tool (clyde's flow opens with ten story ideas, which does not fit a recreation); read their files and run clyde's scripts directly. Use the Skill tool only for `anthropic-skills:skill-creator` in Step 6. Subagents follow every rule here.
    - *Honest words:* never call the recreation "1:1", "exact" or "identical" unless the frozen PASS rule is met by measurement. Report fails as plainly as passes.
    - *Blocked hosts:* log the failure once, name the host, use the fallback, carry on. The environment tools' approval prompt is the only route to more access; no proxies, mirrors, cookies or downloader sites. YouTube blocks this container, and this task does not need it.
13. **Shell.** Variables don't persist between Bash calls. Start every block with
    `R=/home/user/gwyn-studio/projects/recreate-train-wheels; V=$R/private/source.mp4; K=/home/user/gwyn-studio/.claude/skills/clyde; BASE=$(cat $R/data/base.txt 2>/dev/null); SP=/absolute/path/of/your/scratchpad`
    (put your session's real scratchpad path in `SP`; commands that delete files check `[ -d "$SP" ]` first).
    - Never name a variable `S`; clyde's docs use it for the skill. Pass `-nostdin` to ffmpeg inside loops. Keep each image you open at 2000 px or less on its long side.
    - Python runs from a venv in `$SP`. Use `python -I` only for scripts that read downloaded or untrusted folders. Scripts you write live in `$R/tools/`; keep `fidelity.py` one file, or start it with `sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))`. Run clyde's `verify.py` from its project folder with plain `python3` and no `-I`: it imports `motion` and `hand_review` from its own folder.
14. **Renderer facts** (confirm each while reading Step 0's files):
    - Prefix every render with `CHROME=/usr/bin/google-chrome`; the default `/usr/bin/chromium` does not exist here. WebGL is software (SwiftShader).
    - The logical stage is 540×960. `W` must be a multiple of 9: 360 for drafts, 720 for finals. Frames are JPGs in `out/` or `$DIR`. `QUALITY=draft` skips supersampling and AO. `SUB=0` renders without captions. `node render.mjs 40,3,17` renders a list; `node render.mjs 10 47` a range; `SKIP=1` resumes.
    - `encode.mjs` needs every frame 0…N−1 and an `assets/sound.m4a` within one frame of the plan's length, so a silent cut still needs a mix with `"voice": null`. It converts full-range BT.601 JPEGs to limited-range BT.709 (encode.mjs line 48).
    - `src/film.js` paints the 3D frame, the 2D ink layer, effects, a fixed purple vignette and the dissolve, then captions last. A dissolve holds the outgoing shot's last frame (`src/rules.js` line 4); `transitionFrames` runs 2–15.
    - Captions. Factual plans (`three.mjs init --factual`): centre (239, `y ?? 636`), y 128–650, 38 px, width ≤ 370, stroke 10/8 px (shadow pass/fill pass). Other plans: centre (270, `phrase.y ?? scene.captionY ?? 695`), y 60–868, 41 px, width ≤ 479, stroke 10/9. Both: Nunito Sans 900 with a fixed 2-frame scale pop; x is fixed (`src/ink.js` `subtitle`, `src/proof.js` `captionBounds`).
    - `mix.mjs` gates integrated loudness at `MIX_DEFAULTS.tolerance` 2 LU unless the plan sets `mix.tolerance` (0.5–3).
15. **Render time.** The film is about 2,347 frames, and final quality supersamples. Before any full render, time 10 frames at final and at draft and log the estimate. Iterate at `QUALITY=draft` and on hero frames. Run long renders in the background in frame-range chunks sized to finish within 90 minutes (background commands stop at 2 h), with at most `$(( $(nproc) / 2 ))` Chrome processes. Report real totals.
16. **Budget.** Delegate Step 1 and Steps 2.1–2.13 to ONE analysis subagent, with these rules and Steps 1–2 word for word; it returns tables, evidence entries and file paths. The main thread does Step 2.14. Step 4 research may be split across up to three subagents; verify every result yourself. Open at most about 30 images per step in the main thread. If context gets tight, finish the current step's deliverable and list what you skipped under Limits.
17. **Mid-task, commits, reader.**
    - If my recording arrives during another step, store it in `$R/private/take/`, say so in one line and carry on. If I change my rights answer, switch paths at once and tell me what changes. A new request from me outranks this prompt.
    - End every commit message with the attribution lines your session's instructions give. Put no model name or identifier, email or personal detail in commits or files.
    - I read on an iPad: short sentences, plain words, chat tables of 5 columns or fewer (6 in files), technical terms explained. In chat call RT "the timing test (no voice)" and TT "your version (your voice)".

## Step 0 · Setup and the rights gate (Stop A)
```sh
cd /home/user/gwyn-studio && git fetch origin && git branch --show-current
ls -l /root/.claude/uploads/*/*Train_Wheels_Conical*.mp4 2>/dev/null
```
1. **Branch.** If you are not on `claude/happy-franklin-70l1et`: check `git status --short --untracked-files=no`; if it prints anything, tell me and stop. Else `git switch claude/happy-franklin-70l1et`, or, if it exists neither locally nor on origin, `git switch -c claude/happy-franklin-70l1et origin/main`. If the switch fails, tell me and stop.
2. **Folders and BASE.** `mkdir -p $R/private $R/data $R/tools && { test -f $R/data/base.txt || git rev-parse HEAD > $R/data/base.txt; } && git check-ignore -q $R/private/x && echo private-is-ignored && grep -m1 '^# Clyde' $K/SKILL.md`. BASE is written once, so a resumed session keeps the 3.4 commit. Expect `# Clyde 3.4` and `private-is-ignored`; if either differs, tell me and stop.
3. **Video found:** `cp` it to `$R/private/original.mp4`, then `ffmpeg -nostdin -v error -i $R/private/original.mp4 -c copy -movflags +faststart $V`. Log E1: sha256, size, ffprobe duration, size, fps and `color_range`/`color_space`/`color_transfer` tags, and whether they match the numbers above.
4. **Video missing** (a later session may not have the upload): run `find /root/.claude/uploads -type f -iname '*.mp4' -printf '%s %p\n'` and look for 16,994,010 bytes or the name. If none fits, send the item 7 question with this line on top, and end your turn:
   > I can't find the train-wheels video in this session. Please attach the MP4 again (tap **+** in the message box → **Files** → pick the file) and answer the question below in the same message.
5. **Read in full** (under `$K`): `SKILL.md`; the 3.4 entry of `CHANGELOG.md`; `references/three.md`, `world.md` (with "Toon look" and "Limits"), `railroad-analysis.md`, `ricksclips-measured.md`, `motion-review.md`; `assets/three/README.md` and `package.json`; `scripts/three.mjs` and `scripts/originality.test.mjs`; `assets/three/src/film.js` lines 44–110 and `src/rules.js` lines 1–30 and 90–110.
   - Grep only what you need from `assets/three/`: `src/photoreal.js` (`present`, `WorldAO`, `supersampling`), `src/toonpost.js`, `src/worldplan.js`, `src/ink.js` (`subtitle`), `src/proof.js` (`captionBounds`), `src/cameras.js`, `captions.mjs`, `mix.mjs` (`MIX_DEFAULTS`, `mixConfig`), `encode.mjs`, `verify.py`.
   - From the earlier study: section "13 · Limits" of `projects/reference-PLe2Gu3FDuA/report.md` and entries E16, E28, E30, E31, E39, E40, E101, E322, E323 and E463 of its `evidence.md`. They hold the methods that worked here.
6. **Confirm with file:line:** 3.4 has no depth of field, motion blur, rail-vehicle builder, diagram overlays on 3D or 3D characters; `world.md` Limits says there is no depth of field because the depth pass cannot read the drawn cast; SKILL.md plans 65 s but says "Preserve the supplied length", so 78 s needs no length change; SKILL.md says "No Blender dependency".
7. **The rights question.** Unless my message that started this session already answers it, send this and end your turn:
   > Before I start: this film shows the handle `@celyxi`. A handle can belong to the maker or to someone who re-posted the film, so I'm asking about whoever made it. An exact copy is only OK if you made the film or its maker said yes. Which is true?
   > 1. I made it. 2. The maker gave me permission. 3. Neither, or not sure.
   >
   > If 1 or 2: I study it, upgrade clyde, and rebuild this exact film privately. If 3: I do the same study and the same clyde upgrade, then prove it on a NEW film of the same kind (new subject, script and cast). Either way nothing gets posted or shared, the copy never shows the handle, and the narration will be a recording you make. I never copy or clone the original voice.
8. **Record the answer** in `report.md` under "Rights": the date, the option number and "as stated by the user". No names. Take it as given; don't verify it online or contact anyone. Options 1 and 2 → **copy path**. Option 3, or no clear answer after one follow-up → **new-film path**. A later yes switches to the copy path: build the copy-path probe shots (Step 3.2–3.6) and score them.

## Step 1 · The measuring harness (analysis subagent)
Write `$R/tools/fidelity.py` (numpy, opencv-python, scikit-image, scipy, Pillow). One tool measures the original, the probe and the film, so every number is comparable. If `projects/reference-PLe2Gu3FDuA/private/scripts/` and `private/audio_scripts/` exist, adapt cands.py, flow.py, bands.py, captions.py, captions2.py, colour.py and asr_medium.py; otherwise rebuild them from the evidence entries named in Step 0.
- **One colour path.** Every input decodes to RGB the same way. MP4: `ffmpeg -vf "scale=in_range=<tag, else tv>:in_color_matrix=<tag, else bt709>,format=rgb24" -f rawvideo` (log an untagged file's assumption as [I]). Renderer JPEGs: PIL (JFIF, full-range BT.601). YAVG and Lab are computed from RGB with one formula.
- `extract VIDEO OUTDIR`: per-frame tables: luma, saturation and hue; scene score and scdet; YDIF; dissolve blend weight α(n) = ⟨F(n)−B, A−B⟩/⟨A−B, A−B⟩ on gray 270×480 (E28); Farneback flow at 270 px wide (median dx, dy, divergence, curl, residual spread), stored in px at 720 wide; caption mask geometry (E39) and card boundaries (E40). Every flow, sharpness and colour metric masks the watermark box and caption band from `data/mask.json`.
- `compare ORIG CAND SPEC [TIMEMAP]`: CAND is an MP4 or a renderer frame folder (`NNNN.jpg`). Writes `scorecard.csv`: one line per F-row and sub-metric (value, threshold, tier, frames used) plus the row's minimum tier. Subject boxes, shadows and edges on CAND are measured exactly as on ORIG (same colour key or hand rule); renderer metadata is never used for scoring.
- `sbs ORIG CAND OUT.mp4`: a private side-by-side (CAND resampled through the time map for TT), plus `pairs_NN.png` sheets: 4 matched pairs per sheet, original above recreation, at most 2000 px. Core:
  ```sh
  ffmpeg -nostdin -v error -y -i "$V" -i "$C" -filter_complex "[0:v]scale=360:640,split[o1][o2];[1:v]scale=360:640,split[n1][n2];[o1]drawtext=text='orig %{n}':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6[a];[n1]drawtext=text='new %{n}':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6[b];[o2][n2]blend=all_mode=average[e];[a][b][e]hstack=inputs=3" -map 0:a? -c:v libx264 -crf 18 -c:a aac "$OUT"
  ```
**Also write** `$R/tools/quotecheck.py` (rule 4) and test it on a staged file that holds a 6-word run.

**Masks first.** Measure the watermark box (x, y, w, h) and its frames, and the caption band, into `data/mask.json`.

## Step 2 · The fidelity spec, then calibrate and freeze the 1:1 bar
Measure the film into `$R/spec.md` (readable, linking every table) and `$R/data/spec.json`. Each F-row has an ID, element, frames, values, tag and E-IDs, a weight (H, M or L: how visible on a phone) and the metric that scores it. Frames are 0-based decoded indices.
1. **Format and clock [M].** The template's Step 2 commands. Record the decoded frame count **N** (it becomes `durationInFrames`), a CFR check from `private/pts.csv`, the first timestamp, audio length and codecs.
2. **Edits [M]+[V]** → `data/edits.csv`. The template's Step 3 detectors and merge, then blend-weight ramps. Check every candidate on N−2…N+2 contact sheets. Record each hard cut, dissolve (first and last blended frame, length, α curve), whip, flash and in-camera scene change, and whether the outgoing shot keeps moving during a dissolve (clyde 3.4 holds it still).
3. **Shots and camera [M]+[V]** → `data/shots.csv`, `data/camera.csv`. Per shot and camera beat: move type in clyde's preset words where they fit (`truck`, `crane`, `topDown`, `orbit`, `arc`, `pushThrough`), else static, pan, tilt or shake; start and end frame; median and peak speed (px per frame at 720 wide); direction; easing from the speed-curve shape; shake. FOV [I] from vanishing points or the 1,435 mm rail gauge as a ruler (say which, with High/Med/Low); camera height [I] from the horizon and a known size.
4. **Optics [M]** → `data/optics.csv`.
   - *Depth of field:* 10–90% edge-spread widths (px at 720) of matched subject and background edges; focal plane; focus pulls by frame. Also the log10 Laplacian-variance ratio of subject to background box, as a diagnostic only.
   - *Motion blur:* blur three sharp static frames synthetically by 0–40 px and fit the ratio of gradient energy across to along the blur; validate on three other static frames. Invert the curve on moving frames for blur length L along the flow, in px at 720 wide like the flow. Shutter fraction = L ÷ flow per frame. Say whether blur follows the camera only or also moving parts (wheels, rods, sparks).
   - *Grain, glow, vignette:* noise std in flat patches after a 3×3 median is removed; share of pixels with Y > 235 and bloom radius; mean luma by radius.
5. **Sets, props and vehicles [V]+[M]** → `data/assets.csv`. Every set, locomotive, wagon, wheelset, track piece, building, field and sky: first and last frame, screen box at its hero frame, 3 sampled hex colours, material type (painted, physically based or toon bands), parts and counts, proportions where seen near-orthographic (relative to the rail gauge), and how it moves (rolling, sway, lateral shift on a curve).
6. **Cast [V]+[M]** → `data/cast.json`, crop sheets in `private/`. Crop each character at 4 or more scales and fill the `character_lock_sheet` fields from `references/ricksclips-v3.md`. Card or 3D: does the silhouette turn with camera yaw, show parallax, scale its outline with size, take scene shading? Record face parts, mouth states per frame on visible speech, costume hex, outline colour and width at 720, screen height at hero frames and drift between shots. Compare with clyde's inked cast in `src/ink.js`.
7. **Look and grade [M]** → `data/grade.csv`. Per shot: YAVG, SATAVG, HUEMED; a 6-colour Lab palette (PIL `quantize(6)`) with shares; mean Lab of a 36×64 thumbnail; glow share; vignette curve. Render clyde's demo in photoreal, stylized and toon at W=360 and measure them the same way, as reference points.
8. **Lighting [M]+[V]** → `data/lighting.csv`. Per shot: key-light direction in screen degrees (from cast shadows and lit sides); shadow softness (penumbra width ÷ caster height); key:fill ratio (median luma of lit over shadowed sides of one material); rim or back light (present, side, hex) [V]; time of day [I].
9. **VFX and diagram overlays [V]+[M]** → `data/vfx.csv`, `data/overlays.json`. Per event: frames, kind (sparks, smoke, flash, crash, glow line, highlight), region, hex, size, timing. Per overlay: path in screen coordinates at hero frames (colour-key the glowing hues; for scoring only, never as build input), line width at 720, glow radius, draw-on start and end, whether 3D geometry hides it, and whether it stays locked to its 3D object through camera motion (offset in px).
10. **Captions [M].** Per card: start and end frame, word count, centre x and y, cap height, stroke width (distance transform of the dark edge), fill and stroke hex, pop or scale animation. Font: render candidate fonts at the measured cap height and score glyph-mask IoU against crops; note each licence. `data/captions.csv` holds frames and geometry; texts go to `private/cards.json`.
11. **Narration [M].** Make `private/voice16k.wav` as in the template's Step 6. faster-whisper's PyAV loader crashes here ("unexpected keyword argument 'metadata_errors'"), so pass an array:
    ```python
    import wave, numpy as np; from faster_whisper import WhisperModel
    w = wave.open("/home/user/gwyn-studio/projects/recreate-train-wheels/private/voice16k.wav")
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    segs, _ = WhisperModel("medium.en", device="cpu", compute_type="int8").transcribe(a, word_timestamps=True, vad_filter=True)
    ```
    Save `private/words.json` as `{"segments":[{"words":[{"word":…,"start":…,"end":…,"probability":…}]}]}` (a shape `captions.mjs` reads) and `private/clean.txt`, corrected against the cards [V]. Counts only in `data/pacing.csv`: words per second per 5 s, pauses over 250 ms, first and last word against the picture, each paragraph's duration. Each edit's offset from the phrase onset before it goes to `data/edit_onsets.csv`.
12. **Music, SFX and loudness [M]/[I]** → `data/audio_cues.csv`, `data/loudness.json`. The template's Step 6 loudness and silence commands; mid against side level; librosa onsets; a non-vocal stem with demucs if it installs (E463). Cue list by frame with the visible event each sits on [I]; bed level in speech gaps against under speech, and whether it ducks; integrated loudness, range and true peak.
13. **Hero frames and subjects.** `data/hero_frames.csv`: each shot's first, middle and last frame plus one every 15 frames inside camera moves. On each, box the subjects that carry the shot (face, wheel, locomotive, overlay), mark the horizon and up to 3 key lines or the vanishing point, in `data/subjects.csv`: by colour key where it separates cleanly, else drawn from sheets [V] by a written rule. `data/phone_frames.csv`: the first, middle and last frame of each H-weight shot, at most 40 (keep the longest shots).
14. **Calibrate, then freeze (main thread).** Write the bar below into `data/thresholds.json` as a draft. Make these variants in `private/sanity/` and run `compare` on each against the original. "Fails" means Close or worse.

    | Variant | Made with (`-vf` unless noted) | Expected |
    |---|---|---|
    | re-encode | `-c:v libx264 -crf 28` | every measured row Pass |
    | shift 2 / shift 5 | `trim=start_frame=K,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=K` | K=2: Edits Close, Captions and Camera beats Pass. K=5: Edits and Captions Off |
    | mirror; crop | `hflip`; `crop=iw*0.9:ih*0.9,scale=720:1280` | mirror: Composition Off on most hero frames; crop: Close or worse |
    | other shot | shot k against shot k+1 | Composition and Camera beats Off |
    | desaturate; darken | `eq=saturation=0.85`; `eq=brightness=-0.03` | Grade fails; darken keeps Composition Pass |
    | soften | `gblur=sigma=1.5` | DOF and Grain fail; blur length within ±25% (a negative control) |
    | known blur | Python: 12 px linear blur on the three validation frames | measured within ±10% of 12 px |
    | colour path | Grade metrics of Step 2.7's demo frames vs their own `encode.mjs` output | inside every Grade Pass threshold |

    - Fix a misbehaving metric first. A draft threshold may change only with old → new values, a reason and an E-ID.
    - Then log the sha256 of `thresholds.json` as an E-ID. That freezes it. After the freeze nothing moves without my approval.

**The 1:1 bar.** Copy path, two cuts: **RT** (reference-timed, silent, on the original's clock; frames compare one to one) and **TT** (timed to my take; the deliverable).

| Element | Pass (3) | Close (2) | Cut |
|---|---|---|---|
| Format | 720×1280, 30/1 CFR, H.264+AAC; exactly N frames (RT) or take's last word + original's tail (TT) | — | both |
| Edits | every edit, same type; centre ±1 f; dissolve length ±1 f; max \|α_orig(n) − α_new(n)\| over blended frames ≤ 0.15; no extras | ±3 f; ±2 f; ≤ 0.3 | RT |
| Edit timing | each edit's offset from its anchoring phrase onset within ±1 f of the original's | ±3 f | TT |
| Camera beats | same move and direction; start and end ±2 f; median and peak speed ±20%; speed-curve r ≥ 0.8 | ±40%; r ≥ 0.6 | RT |
| Composition | per hero frame: subject-box IoU ≥ 0.75; box size ±5%; centroid ±2% of frame size; horizon ±2% of height; key-line angles ±3° or vanishing point ±3% of width | IoU ≥ 0.5; ±10%; ±5%; ±5%; ±6°/±6% | RT |
| Lens | FOV ±3°; camera height ±10%, same estimator on both films | ±6°; ±20% | RT |
| Depth of field | edge-spread width: subject ±1 px, background ±20%; focus pull ±3 f | ±2 px; ±40%; ±6 f | RT |
| Motion blur | blur length ±25%; shutter fraction ±0.1 | ±50%; ±0.2 | RT |
| Grade | thumbnail ΔE2000 ≤ 4; share-weighted palette ΔE2000 ≤ 6; YAVG ±4; SATAVG ±10%; glow ±50% | double each | RT |
| Lighting | shadow direction ±15°; softness ±30%; key:fill ±25%; rim or back light matches [V] | ±30°; ±60%; ±50% | RT |
| Grain, vignette | noise std ±30%; falloff ±10% | ±60%; ±20% | RT |
| Cast | silhouette IoU ≥ 0.8; height ±5%; costume ΔE ≤ 5; outline ±1 px; lock-sheet features match [V]; mouth states agree ≥ 85% of frames | IoU ≥ 0.6; ±10%; ΔE ≤ 10; ±2 px; ≥ 70% | RT |
| Sets and props | every item present; box IoU ≥ 0.7; ΔE ≤ 6; key proportions ±5% | IoU ≥ 0.5; ΔE ≤ 12; ±10% | RT |
| Overlays | path Hausdorff ≤ 2% of width; width ±1 px; ΔE ≤ 5; draw-on ±2 f; anchored within 2 px | 4%; ±2 px; ΔE ≤ 10; ±4 f; 4 px | RT |
| VFX | start ±2 f; duration ±20%; region IoU ≥ 0.5; ΔE ≤ 8 | ±4 f; ±40%; IoU ≥ 0.3; ΔE ≤ 16 | RT |
| Captions | same cards and text; start and end ±2 f (TT: against the take's words); centre x ±1% of width; centre y ±1% of height; cap height ±5%; stroke ±1 px; fill and stroke ΔE ≤ 5; glyph IoU ≥ 0.9 | ±4 f; ±3%; ±3%; ±10%; ±2 px; ΔE ≤ 10; IoU ≥ 0.8 | both |
| Sound | integrated ±1 LU; range ±1 LU; true peak ≤ the lower of original + 0.5 dB and −1 dBTP; bed under voice ±2 LU; ≥ 90% of cues within ±2 f | ±2 LU; ±2 LU; —; ±4 LU; ≥ 75% within ±4 f | TT |
| Phone view [V] | on `phone_frames.csv`: no difference visible at 360×640, and I confirm it on the pair sheets | differences listed, none in a hero moment | both |

- **Rows and checks.** A row's tier is the lowest tier of its sub-metrics. A check is one shot × one row; for Edits, Edit timing, Captions, Overlays and VFX it is one event × one row; Format and Sound are one check per cut. Off (1) is outside Close but recognisably the same intent; Missing (0) means absent or impossible with the tools. A [V]-only sub-metric scores 3 if it looks the same at full size, 2 if the same at phone size only, 1 if clearly different at phone size.
- **Untestable.** If the original's value is [I]-Low or [U] (for example FOV with no usable ruler), the check is "untestable": it leaves the denominator and is listed by name.
- **Composition score s** (diagnostic only, never a gate): mean of SSIM on Gaussian-blurred (σ 2) luma at 90×160 and dilated Canny-edge IoU at 180×320, normalised between the frame's CRF 28 re-encode and other shots' frames.
- **Phone view.** A subagent views the pair sheets of `phone_frames.csv` at 360 wide and lists every difference with its frame. I see the same sheets, sent with the file tool. Until I confirm, the row reads "agent-checked", not Pass.
- **Verdict words**, always with the Pass, Close, Off and Missing shares:
  - **1:1 PASS:** every Format, Edits, Edit timing, Captions and Sound check Passes; at least 90% of all other checks Pass and none is Off or Missing; Phone view Passes. **CLOSE:** at least 90% of checks Pass or Close and none Missing. **NOT 1:1:** anything else.
  - Only the latest RT and TT rounds together can earn 1:1 PASS; RT alone reports "picture only". My take's drift from the original (median and 95th percentile per word) is reported, not scored: it belongs to my read, not to clyde.
- **New-film path (style bar).** Compare distributions, not frames: median shot length ±15%; dissolve lengths inside the measured range ±1 f; static share of runtime ±10 points; median and 90th-percentile camera speed ±25%; DOF edge spread and shutter fraction as above; key:fill ±25%; per-film YAVG ±4, SATAVG ±10%, mean b* ±3; captions with the same geometry thresholds and ≥ 90% of card starts within ±2 f of a word onset; the same Sound row. PASS means every row inside.

## Step 3 · Capability probe: can clyde 3.4 do it?
1. **Project.** `node $K/scripts/three.mjs init $R/private/probe && cd $R/private/probe && npm ci && npm run check`. Use `--factual` only if every measured caption centre lies in y 128–650 of the 960 stage and x near 239; the leads put captions near y 672, which only a non-factual plan allows. Set `durationInFrames` to N and place the probe shots at their original frames, with a cheap filler scene between them.
2. **Pick 5–6 probe shots P1…** by measurement, each 3 s or less, together covering the hardest H rows: the fastest blurred move, the shallowest-focus wheelset close-up, a diagram overlay on moving 3D, a locomotive wide with wagons and steam, a cast shot with acting under dense captions, and sparks or a crash. Justify each by F-IDs in `data/probe-shots.csv`.
3. **clyde as shipped.** Use only what 3.4 ships: documented APIs, looks, camera presets, assets recorded with `world.mjs fetch` or `add`, shot code in `src/shots.js` and cast details in `src/ink.js`. Install nothing; edit nothing under `.claude/skills/`. Time box: 45 minutes per shot.
   - A **workaround** is any three addon import, custom shader or composer change not already in clyde's `src/`, or anything rule 5 bans. Log each one.
   - Score every probe row twice: **as-shipped** (a workaround counts as Missing) and **with-workaround**. The verdict uses as-shipped; a workaround every such film would need is a gap.
4. **Captions and sound.** Write the probe's `phrases` from `private/cards.json` (start, end, text, y = measured centre fraction × 960). Also run `npm run captions -- $R/private/words.json --text $R/private/clean.txt --y <dock>` (print only) and count how many of its cards match the original's splits. Check that a `mix` block can express the measured loudness, true peak, bed level and cue frames with `"voice": null` and `tolerance: 0.5`.
5. **Render.** Hero frames at final: `CHROME=/usr/bin/google-chrome DIR=probe node render.mjs <frames>`. Moving ranges in draft: `CHROME=/usr/bin/google-chrome QUALITY=draft DIR=probe-draft node render.mjs START END`. Log seconds per frame at 720, final and draft; Step 7.2's budget uses them.
6. **Score.** Run `fidelity.py compare` and `sbs` at the original's frame numbers. Open the pair sheets at 360 wide and at full size.
7. **Verdict.** "Can clyde 3.4 recreate this 1:1?" is **Yes** only if every probed row Passes as-shipped; otherwise **No**, with the shares, the worst rows and E-IDs. Rows the probe doesn't exercise are "not probed", never Pass. If Yes: say so at Stop B, propose only optional items, and after my reply go to Step 7 with 3.4.
8. **Gaps** → `data/gaps.csv`: G | F-rows | Original vs probe (values, tier) | clyde 3.4 today (file:line, quote ≤ 10 words) | Cause (missing feature, asset, technique, or out of scope) | Weight. Weight: H if it touches ≥ 25% of runtime or any hero moment, M for 5–25%, L below 5%. Leads to confirm or refute with numbers: no DOF; no motion blur; frozen outgoing shot in dissolves; no rail-vehicle builder; no diagram overlays on 3D; no 3D characters; no seeded particles; the fixed vignette; the fixed caption x and font.

**New-film path.** Build new shots of matched difficulty on an original subject (same move, lens, blur and overlay type). Score them on the rows that don't depend on composition (optics, grade, lighting, overlay style, caption geometry, cast style) against the matching original shot's values.

## Step 4 · Find and verify candidates for every gap (K1…)
1. **Built-ins first** (three r180 `examples/jsm`; confirm each file): `postprocessing/BokehPass.js`, `UnrealBloomPass.js` (already used), `LUTPass.js`, `SSAARenderPass.js`, `OutlinePass.js`, `ShaderPass.js`; `lines/Line2.js`, `LineMaterial.js`, `LineGeometry.js`; core `LatheGeometry` (wheel profiles), `CatmullRomCurve3`, `InstancedMesh` and points. `TAARenderPass` and `AfterimagePass` keep frame history: reject them unless they pass the seek test.
2. **In this repo:** `.claude/skills/cartoon` (MIT; check `LICENSE`, `LICENSE-mr-omi`, `NOTICE.md`) runs three 0.169.0 inside Remotion 4.0.539. Its `references/look_and_light.md` sets depth of field and motion blur to none, so it closes neither gap. Learn technique only: card cast on a 3D skeleton, painted materials.
3. **Outside:** post-processing with DOF or motion blur for three 0.180 (lead: pmndrs/postprocessing 6.39.6, Zlib, whose DOF and bloom were seek-deterministic in E323); procedural rail, steam, smoke and spark techniques; CC0 or CC-BY models, textures and HDRIs through `world.mjs`; OFL fonts close to the measured captions; CC0 SFX (steam, whistle, brake squeal, crash). Search as in the template's Step 9: `SearchSkills` and `SearchPlugins`; `gh` search with `sleep 2`, at most 40 calls; `npm view`; `pip index versions`; WebSearch, then primary sources only.
4. **Record per candidate:** licence (MIT, BSD, Apache, Zlib, CC0; CC-BY only with a `world.mjs add` attribution record; reject NC, ND, editorial-only, unknown, game rips; YouTube monetisation counts as commercial); version, last release, archived or not; peer range against three 0.180 (`npm view PKG peerDependencies`); history buffers, `Math.random` or time uniforms; whether it needs scene depth (the inked cast writes none); CPU-only seconds per 720 frame; effect on the packed viewer; price or key.
5. **Spike** each H gap's top candidate, 20 minutes at most, in a scratchpad copy of `assets/three` (`npm ci`, `npm run demo`, install the package there, render one frame, score it with `fidelity.py`, then the seek test). Never install anything in the skill; scratchpad spikes may. A new npm dependency in the skill would touch the import map in `index.html`, the file-server whitelist in `render.mjs`, `package.json` with its lockfile and the viewer bundle in `pack.mjs` (E322).
   ```sh
   [ -d "$SP" ] || exit 1; cd <scratch project> && export CHROME=/usr/bin/google-chrome && X="$SP/seek" && rm -rf -- "$X"
   W=360 DIR="$X/seq" node render.mjs 0 59
   W=360 DIR="$X/rnd" node render.mjs $(shuf -i 0-59 --random-source=<(yes) | paste -sd,)
   diff <(cd "$X/seq" && md5sum *.jpg) <(cd "$X/rnd" && md5sum *.jpg) && echo seek-safe
   ```
   Run it on the demo and on a copy whose second scene (cut 46) is a dissolve with a `chain`ed preset, as in Step 6.3's `every-option`: the demo alone only hard-cuts. For motion blur by sub-frame averaging, also test that `draw(f + k/n)` is a pure function of fractional time across shots, presets, the ink layer, effects and dissolves, that samples clamp to the shot (rule 10), and that captions draw once after the average.
6. **Rank:** K-score = Weight (H3/M2/L1) × Gain (0–3 tiers recovered) × Health (0–2) ÷ Effort (1–3). Veto anything unverified, archived without a maintained fork, wrongly licensed, needing a three bump, failing the seek test, or a service with no visible price. Mark every new dependency, paid service, key, GPU and Blender route "needs your approval". Bucket each as Install/use, Learn technique from, External service or Analysis-only (its own table). Write `data/candidates.csv` with rejects, one line each.

## Step 5 · Upgrade plan, report, then stop (Stop B)
1. **A-items:** A | Files | Change (general, opt-in, off by default) | Closes (G, K) | Tests · risk · effort (S/M/L). Rank by A-score = Σ over closed gaps (Weight × expected tier gain) × Confidence (1 if a spike measured it, 0.5 if estimated) ÷ (Effort × Risk), where Risk starts at 1 and gains 1 for touching a default code path and 1 for a new dependency.
2. **Every renderer item states** its opt-in field and where it is validated (`src/worldplan.js` or `src/rules.js`); how it behaves with photoreal, stylized and toon (implement, or refuse with a clear error), supersampling, draft, path-traced stills, dissolves, the 2D ink layer and inked cast (no depth), captions (never blurred), preflight, guards and decoded hand checks (blur must not loosen a default), and the packed viewer; and its measured seconds per 720 frame, on and off.
3. **Likely items** (keep or drop each by evidence):
   - a seek and byte-identity harness; `fidelity.py` as a general clyde tool;
   - depth of field with a strategy for the cast (cards write depth through alphaTest, or each card blurs by its own circle of confusion);
   - motion blur (camera-only from depth and two pure camera poses, or clamped sub-frame accumulation at N× cost); moving dissolves;
   - a rail-vehicle kit (parametric track, wheelsets with lathe profiles, bogies, wagons, a steam locomotive from parts, wheels rolling as a pure function of distance);
   - a world-anchored diagram overlay layer with glow and draw-on; seeded particles (steam, smoke, sparks, dust);
   - caption style options (font file, size, stroke, x, y, pop) and a caption-splitting option if Step 3 found mismatches; a configurable vignette; new built-in synth sounds.
4. **Mandatory items:** the originality-test extension (Step 6.6; list the proposed words here in plain text with a reason each); the byte-identity check (Step 6.3); a seek test per new effect; the version bump to 3.5 in four places (4.0 only if I approve a default change). Each new dependency, default change or Blender use is its own item.
5. **Projection.** For each F-row, the tier expected after the plan and whether the 1:1 PASS rule would then be met. List what stays impossible or manual, why, its best workaround and the rows it caps (for example the original's music and font if neither is licensed to me, exact particle shapes, and timing that depends on my read). List what I'd supply: the take, keys, money, assets.
6. **Write** `report.md`: a Summary of 6 bullets or fewer (the answer to my question, top 3 gaps, top 3 items, my decisions); then Rights, the probe verdict and scorecard (as-shipped and with-workaround), gaps, candidates with rejects, A-items, impossible or manual, the frozen 1:1 bar, a link to spec.md, listening checks, open questions and Limits. Write `evidence.md`. Run `git status`, then commit report.md, spec.md, evidence.md, data/ and tools/ (never `private/`) with the quote check, and push.
7. **Recording kit.**
   - Copy path: write `private/clean-ElevenLabs.txt` from `private/clean.txt` following `references/tagged-narration.md`, with cues where the measured delivery changes. Run `node $K/scripts/check-narration.mjs $R/private/clean.txt $R/private/clean-ElevenLabs.txt --report` and fix any mismatch. Chat reaches only me, so the full text may go there, never to git.
   - New-film path: make clyde's ten-idea board with `facts.mjs` (`references/facts-cli.md`) for films of the same kind: a mechanism explainer of about 78 s with a vehicle or machine, diagram overlays over 3D and a visible test.
8. **Message me, then end your turn:**
   - **Short answer:** "Can clyde 3.4 recreate this 1:1? No (or Yes)", then one sentence why.
   - **Probe:** Element | Tier | Why. Then a compact gap table (G | element | status).
   - **Plan:** each A-item in one plain line, your recommendation, and the decisions only I can make.
   - **Copy path, your recording:** the clean and tagged scripts with the file-sending tool if it exists, else the tagged script as one copyable block; each paragraph's duration in the original, so the read can land near its clock; then:
     > 1. Open ElevenLabs on your iPad → Text to Speech. 2. Choose Eleven v3 (or v4). 3. Pick a voice you're allowed to use (clyde's narrator is Joel). Please don't clone or design a voice to sound like this film's narrator. 4. Paste the block, generate and listen; redo any line you don't like. 5. Download narration only, no music, as WAV (MP3 is fine). 6. Attach it here: tap **+** → **Files** → pick it → send.
   - **New-film path:** the ten ideas, then "Pick one by number."
   - **Listening checks** with times, and a note that the video, transcript and renders stay private.
   - End with: "Reply `approve all`, `approve A1 A3`, `approve none`, or tell me what to change. Your recording can come any time." Do not edit the skill.
9. **After my reply.** Approved items → Step 6. `approve none` → skip Step 6 and recreate with 3.4 in Step 7, unless I say stop.

## Step 6 · After approval: build clyde 3.5 (approved items only)
1. **Rollback point.** `out/` is gitignored, so `out/CLYDE-3.4.skill` exists only if this container made it; never overwrite a .skill file.
   ```sh
   cd /home/user/gwyn-studio && mkdir -p out && [ -d "$SP" ] && [ -n "$BASE" ] || exit 1
   T="$SP/rb"; rm -rf -- "$T"; mkdir -p "$T/a" "$T/b"
   git archive --format=zip --prefix=clyde/ -o "$T/base.skill" "$BASE:.claude/skills/clyde"
   test -f out/CLYDE-3.4.skill || cp "$T/base.skill" out/CLYDE-3.4.skill
   unzip -q "$T/base.skill" -d "$T/a" && unzip -q out/CLYDE-3.4.skill -d "$T/b" && diff -r "$T/a" "$T/b" && echo same
   ```
   If it prints `same`, `out/CLYDE-3.4.skill` is the rollback. Otherwise copy `base.skill` to `out/CLYDE-3.4-<first 7 of BASE>.skill`, use that name everywhere and tell me. Log both sha256 values.
2. **Baseline tests** from `$K`, with counts: `node --test scripts/*.test.mjs` (61), `(cd assets/starter && node --test scripts/*.test.mjs)` (25), `(cd assets/three && npm ci && node --test *.test.mjs)` (121).
3. **Identity reference, before any edit.**
   - `mkdir -p "$SP/base" && git archive "$BASE:.claude/skills/clyde" | tar -x -C "$SP/base"`; `node "$SP/base/scripts/three.mjs" init "$SP/p34"`, `npm ci`, `npm run demo`.
   - Save each fixture under `$SP/fixtures/<name>/` (`assets/timing.json`, `src/shots.js`, `assets/`):
     - `photoreal`, `stylized`, `toon`: the demo with `world.look` set (toon settings per world.md);
     - `every-option`: the demo with a `chain`ed camera preset, its second scene a dissolve with `transitionFrames: 8`, `editOnsets: true`, phrases from `npm run captions` on a synthetic word list kept in the fixture, and a `mix` with `"voice": null`, a bed and a synth cue;
     - `factual`: the plan, shots and assets of `projects/why-japans-traffic-lights-are-blue/r4` if `npm run check` passes on p34, else the `--factual` template filled minimally. It covers the factual caption branch.
   - Copy a fixture over every fresh p34 or p35 before rendering it. Render at `CHROME=/usr/bin/google-chrome W=360`, final quality, each in its own `DIR`: every frame of the demo-based fixtures; for `factual`, 1 frame in 10 plus the first 3 frames of every card.
   - Store md5 lists of every frame, `plan.md`, `captions.srt` and the mix output in `$SP/fixtures/md5-3.4/`. Run the seek test on `photoreal` and `every-option`.
4. **Implement** with `anthropic-skills:skill-creator`'s editing guidance only; skip its evals, benchmarks, description optimisation and packager. Change only `.claude/skills/clyde`, one commit per A-item.
   - Each feature: off unless a plan field turns it on; validated by `npm run check`; documented in `references/three.md` or `world.md` (keep Limits honest) or a new reference named after the technique and linked from three.md, plus `assets/three/README.md`; a feature test, a seek-equals-sequence test and a draft-versus-final cost note; approved dependencies pinned in `package.json` and `package-lock.json`.
   - After each item: init a fresh `p35` from the working tree, copy the fixtures in, run the three suites, diff the md5 lists against 3.4 (the diff must be empty), and run the seek test on `every-option` with the feature on. One mutation run per feature: break it, see a test fail, restore it.
5. **Existing films** keep their own renderer copies: `git diff --exit-code "$BASE" -- projects/why-japans-traffic-lights-are-blue projects/reference-PLe2Gu3FDuA`.
6. **Originality test.** Add a second ROT13 list to `scripts/originality.test.mjs`, with a comment that names the project folder path only.
   - Entries are single words or 2-word terms, never a phrase of 3 or more words: this film's thesis words (start from `conical` and `coning`), the handle `celyxi`, and any character names. Confirm with `grep -rio` that none appears in the skill today.
   - The matcher finds substrings, so never ban words the skill already uses (rail, train, wheel, locomotive, steam, curve and taper all appear today) or general parts a rail kit needs (wheelset, flange, axle, bogie). Name new APIs after the technique, never after this film's thesis.
   - Add `CHANGELOG.md`, `agents/openai.yaml`, `assets/three/README.md` and every file this release adds to the scanned files, and make the matcher test cover the new list.
7. **Version and CHANGELOG.** 3.5 in four places: the heading `# Clyde 3.5` (`scripts/step8.mjs` reads it), "CLYDE 3.5" in the frontmatter description (change nothing else there), `display_name` in `agents/openai.yaml`, and a new top CHANGELOG entry.
   - The entry: `## 3.5 · <D Month YYYY> · <title>`, one bullet per item, then `### Checks` with real results: test counts before → after, fixture frames compared, seek tests, seconds per frame on and off.
   - End it with "CLYDE-3.4.skill (commit BASE) is the rollback point.", with BASE and the real file name filled in. Don't rewrite older entries. It must not name the film's subject (the originality test now scans it).
8. **Retest.** All three suites pass, counts before → after. Rerun item 3 from a fresh 3.5 init with the saved fixtures: every hash must match 3.4; any difference stops the release until fixed. Smoke-test as in the template's Step 12.4, then each new option at `W=360 DIR=draft` and one final 720 frame each, and open them.
9. **Nothing else changed.** `git diff --exit-code "$BASE" -- .claude/skills/gwyn .claude/skills/cartoon` and `git status --short -- .claude/skills/gwyn .claude/skills/cartoon` print nothing. No `node_modules`, `out/` or `private/` file is staged. `git status --short projects/` shows nothing outside `$R`.
10. **Package and push.** Commit with the quote check, then `git archive --format=zip --prefix=clyde/ -o out/CLYDE-3.5.skill HEAD:.claude/skills/clyde`. Unzip it in `$SP` and run the skill suite and the Three.js suite (after `npm ci`) inside `clyde/`. Send me both .skill files with the file tool. Push. If a check fails and you can't fix it inside the approved items, stop and tell me in plain words; otherwise go straight to Step 7.

## Step 7 · Recreate from scratch and measure (R1…)
**Copy path.**
1. **Project.** `node $K/scripts/three.mjs init $R/private/film` with 3.5 (or 3.4 if nothing was approved), with the same `--factual` choice as Step 3. `npm ci`. Fill the `world` record as `references/world.md` says, with honest reconstruction notes. Build every shot from its F-rows within rule 5:
   - sets, vehicles and cast from `assets.csv` and `cast.json`; camera presets at the measured frames, speeds and easing;
   - optics, grade and lighting from `optics.csv`, `grade.csv` and `lighting.csv`;
   - overlays through the overlay API and VFX, from `overlays.json` parameters and `vfx.csv`; captions at the measured dock, font and stroke.
   - This film's shot code, designs and names live only here.
2. **Render budget.** Time 10 frames at final and draft with every 3.5 option the film uses (sub-frame count included). If one full final RT render would take more than 6 hours of wall time at `$(( $(nproc) / 2 ))` Chrome processes, stop and give me options, for example: score RT on a full draft plus final hero ranges, fewer rounds, or fewer sub-frames.
3. **RT cut.**
   - `durationInFrames` = N. Scenes from `data/edits.csv`: `cut` at the first blended frame, `transitionIn: "dissolve"` with `transitionFrames` from the measured blend. Render one dissolve first and check its α curve against the original. `phrases` from `private/cards.json`.
   - Mix with `"voice": null`, `tolerance: 0.5`, a bed and cues from `data/audio_cues.csv`, using built-in synths or checksum-verified CC0 sounds (`npm run mix`). Run `npm run check` and `npm run preflight`.
   - Render a whole-film draft into `DIR=draft` and compare it; then the final into `out/` in background chunks (`SKIP=1` resumes a chunk); then `node encode.mjs film-rt-r1.mp4` and `python3 verify.py film-rt-r1.mp4`.
4. **Measure.** `fidelity.py compare` against the source → `data/fidelity-rt-r1.csv`; `fidelity.py sbs` → `private/compare/sbs-rt-r1.mp4`. Open the pair sheets of the worst shots at 360 wide and at full size. Update `data/build-inputs.csv`.
5. **Rounds, bounded.** R1 plus at most three more (R2–R4). Each round fixes the 5 F-rows with the highest Weight × tier deficit, re-renders only the affected ranges (`DIR=out node render.mjs A B`), encodes to a new name and re-measures everything, logging before → after. Stop early when a round raises the Pass share by less than 2 points. Never change a threshold to pass. A defect in an approved 3.5 feature may be fixed as 3.5.1 with all of Step 6's checks; a new capability is only listed for me, never built.
6. **TT cut, when my take arrives.**
   - Copy the final RT plan to `assets/timing-rt.json` first, so RT can always be re-rendered.
   - Keep the take in `$R/private/take/`. Transcribe it with the Step 2.11 setup into `$R/private/take/words.json`; its words must equal `clean.txt` after normalising. List any difference for me; never edit the take.
   - Build `data/timemap.csv` (frame numbers only): the original's word onsets mapped to the take's, linear between anchors. Each edit and SFX cue keeps the original's offset from its anchoring word; shots stretch or shrink between anchors. `durationInFrames` = the take's last word end plus the original's tail after its last word.
   - Captions: run `npm run captions -- $R/private/take/words.json --text $R/private/clean.txt --y <dock> --out assets/timing-tt.json` on the retimed plan and review it. Use it only if its cards reproduce the original's splits; otherwise map each card of `private/cards.json` through the time map.
   - Mix: `mix.voice` = the take; `target` = the original's integrated loudness (mix allows −24 to −10); `tolerance: 0.5`; `truePeak` = the lower of the original's and −1; bed `under` = the measured bed-to-voice gap; cues on their mapped frames.
   - Render, `node encode.mjs film.mp4` and `node encode.mjs mobile.mp4 mobile`, `python3 verify.py` on both, then measure the TT rows and make the side-by-side through the time map. Report each line's drift from the original in frames, so I can re-record lines that drift more than 4 frames.
7. **Stop C.** If RT is done and my take is still missing, send the RT scorecard labelled "timing test (no voice), picture only", the phone-view pair sheets for my check, and the recording steps again, then end your turn. Resume at item 6 when the take arrives.
8. **clyde's Step 9 review.** Run it from `$K/references/step8.md` into `$R/private/film/review/`, with its comparison table. Any skill change it suggests becomes a proposal for me, never an edit.

**New-film path.** After approval and my pick, run clyde's Steps 2–3 for that idea (script, tagged narration, `check-narration.mjs`), send me the recording steps with the block, and use Stop C if the take hasn't arrived. Build in `$R/private/newfilm/` on provisional timing and render a draft meanwhile. Then retime to my take, render, encode, verify and score the style bar. Use nothing of the source's lines, shots or characters.

## Step 8 · Final report (Stop D)
1. Add a "Recreation" section to `report.md`: the verdict word with its shares; a table (element | threshold | RT | TT | tier); each round's progress; every remaining difference with its numbers and cause (missing feature, missing asset, time box or impossible) and what would fix it; untestable checks; manual items; render seconds per frame and in total; the private file paths (named, not committed); Limits. Commit report.md, spec.md, evidence.md, data/ and tools/ with the quote check, and push.
2. Send me with the file-sending tool only: the latest side-by-side, `film.mp4` (or the RT cut if I told you to finish without my take), `mobile.mp4`, and the phone-view pair sheets if I haven't confirmed them yet.
3. **Reply in plain language:**
   - **Answer**, 2–3 sentences: could 3.4 do it (probe verdict and Pass share), what 3.5 added, and the recreation's verdict word with headline numbers (for example "47 of 52 edits within 1 frame"). If only my phone check is missing, say "1:1 PASS pending your phone check".
   - **Scorecard by section** (format, edits, camera, optics, sets and cast, look and lighting, overlays and VFX, captions, sound): Section | Target | Result | Tier.
   - **Still different:** plain bullets, each with why.
   - **clyde 3.5:** one line per item, test counts before → after, the byte-identity result and the rollback file.
   - **Your turn:** the phone-view confirmation; listening checks (voice, music and effects need ears); anything to approve; whether to re-record drifting lines; whether to commit the recreation source (it contains the full script); and a reminder that nothing was posted or shared.

Never claim 1:1 without the passing scorecard behind it.
