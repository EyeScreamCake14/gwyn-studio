# GWYN portrait studio

Use the [staging guide](STAGING.md) for camera timing, multi-subject composition, cast continuity, tracked focus, optical fitting and the integrated render check. For repeatable comparisons, see [camera and continuity benchmarks](STAGING_BENCHMARK.md) and [the moving focus chart](FOCUS.md).

Use [Hands, props and pointing](HANDS.md) before animating a hand action. The point pose needs a live pointAt target, registered review ranges and a complete preflight. Inspect the decoded gesture sheets from each encode. Use a shared handPalette for all appearances, including ordinary poses.

Use a new directory for each production. This starter tests a portrait pipeline with a three-second original harbor scene in a procedural photoreal world. It needs no downloads. The only sample audio is a locally synthesized click and chime made by the demo command. Keep it out of production. Build production audio from the approved take with `npm run mix` (see [Sound mix](#sound-mix)). Its built-in synths are original code and safe to use.

## Test a new installation

Use Node.js 22 or newer, npm, Chromium with WebGL 2, FFmpeg 4.4 or newer, ffprobe, Python 3, Pillow and NumPy. curl is needed only when a mix downloads sounds. CHROME can point to the Chromium executable. `npm run check` runs every `*.test.mjs`; the mix tests need FFmpeg and take a few seconds.

```sh
npm ci
npm run check
npm run demo
npm run render
node encode.mjs test.mp4
python3 verify.py test.mp4
npm run viewer
```

The local viewer is viewer.html. The two camera views use the same actor and props. The ball hits the switch at frame 32 and the light comes on. Watch for both the initial click and the short ringing tone. The viewer follows its audio clock. Inspect the exported MP4 for actual delivery quality.

## Create an episode

1. Make a fresh project with three.mjs init. Install dependencies. Complete the Step 4 world (below), then replace assets/timing.json and src/shots.js. Remove the demo flag. Replace the performer details in src/ink.js as needed. Keep assets/sound.m4a outside version control. Use a working AAC mix, preserving the approved take at its original speed. Copy AAC losslessly when possible. Supply the whole mix with intentional silence and decay up to the chosen length. Use one 30 fps timeline. For narration only, put the take in the project (*.wav, *.mp3 and *.m4a stay out of git), add a `mix` block to assets/timing.json and run `npm run mix`, or `node mix.mjs --voice path/to/take.wav`, before encoding. An approved complete mix is still copied in as it is; `npm run mix` refuses to overwrite a sound.m4a it did not make unless given `--force`.
2. Use unique shot IDs. Each factory builds one scene and returns a function receiving the normalized shot time, local frame, shot plan and absolute frame. Set the camera, poses, all state and effects directly from frame time. The camera presets in world.js (`truck`, `crane`, `topDown`, `orbit`, `arc`, `pushThrough`, see [below](#camera-presets-dissolves-and-edit-timing)) return `{pos, at, fov, roll}` for `camera()` or `shoot()`. At each frame return one or more objects with name, x, y, z, r and optional margin for important subjects. Use screen() for virtual 540 × 960 coordinates and projected depth. Set r to a conservative projected face or prop radius in virtual pixels. A guard checks framing when the subject should be seen. Also return each drawn card, badge, label or inset as { name, overlay: true, x, y, w, h }: its centre and size in the same virtual pixels it is drawn with. Preflight then warns when an overlay leaves the frame or covers the caption, a guarded subject or another overlay. List a subject in allow: [name] only when covering it is intended. Inspect actual occlusion, grip and acting visually. List intended cuts inside a factory under internalCuts in the plan. Check changes across cuts. Use review ranges in frames to mark moves that need extra scrutiny.
3. Run npm run check to validate the plan, create plan.md and captions.srt, and test the rules. To build `phrases` from word times, run `npm run captions -- WORDS.json` first (see [Captions from word times](#captions-from-word-times)). Use W=360 DIR=draft npm run render for motion checks. Render the frames needed to review a range with DIR=detail node render.mjs 10 47, or selected frames with DIR=contact node render.mjs 0,14,46. Use fresh outputs after changes. An export with guard errors needs a correction. For text-free delivery set captions to false and remove any printed signs from the art.
4. For the full 720 × 1280 export and compact version, run the following commands. If the project builds its own mix, run `npm run mix` first and again after any sound change. The encoder refuses to overwrite an existing MP4. Use a separate output name for each revision. The width must be a multiple of 9, with an even value for H.264 delivery.
```sh
npm run render
node encode.mjs film.mp4
node encode.mjs mobile.mp4 mobile
python3 verify.py film.mp4
python3 verify.py mobile.mp4
npm run viewer
```
5. Read review/<movie name>/report.json and the numbered strips of consecutive frames. They cover cut boundaries, the tail and marked ranges. The verifier checks decoding, dimensions, H.264/AAC, every presentation timestamp and decoded audio equality to the mix. Flags are leads to review, including low variation, short flashes, reversals or an abrupt speed change. A missed flag is possible. Resolve visual issues on real playback and listen to both versions. Verify changed ranges again. The source, viewer and raw audio stay local unless authorized for delivery.

## World generation

New films build a photoreal world in GWYN Step 4. Read the skill's references/world.md for the full procedure. In this starter:

- `assets/timing.json` holds the `world` record: look, place, period, sun, scale in metres, reference, reconstruction and the recorded assets. `npm run check` validates it and the md5 of every file in assets/world.
- `src/photoreal.js` provides `realWorld()`, `terrain()`, `surface()`, `physical()`, `scatter()`, `model()`, `water()` and `inked()`. A shot calls `realWorld()` in place of `world()`. Guards, sightlines, `camera()`, `screen()` and `player()` work unchanged.
- A photographed sky lights the set without its sun, and the shadowed key light carries exactly that energy (`world.hdriSun`, default `clamp`). Shadows keep the contrast of the photograph instead of filling with a second sun.
- `shadow: { cascades: 3, far: 250 }` gives cascaded shadows for wide views. Terrain then casts shadows too. The default single box suits tight shots.
- `terrain()` hides texture repetition with anti-tiling. `surface(id, { noTile: true })` does the same for other large surfaces.
- Final frames render at 2× and are filtered down (`world.post.supersample`), which removes texture and highlight shimmer. The interactive viewer plays at 1×.
- `npm run still -- FRAME` path traces a hero still into stills/ (`SAMPLES`, `BOUNCES`, `W`). It uses three-gpu-pathtracer and is for look development and still images, not film frames.
- Fetch CC0 skies, surfaces and models with the skill's `scripts/world.mjs fetch`, or record your own licensed files with `world.mjs add`. Never place unrecorded files in assets/world.
- `QUALITY=draft` skips supersampling, ambient occlusion and multisampling for faster motion checks. Deliver only final quality. Frames are identical whether rendered in sequence or by seeking.
- The renderer warns when a photographed sky's sun sits more than 12° from `world.sun`. The warning stops preflight and rendering like a framing warning. Choose a better-matched sky, or set `world.hdriRotation` explicitly after checking the light by eye.
- The packed viewer embeds every recorded world file. Keep skies at 2k and textures at 1k–2k.
- On request, `world.look: "toon"` draws the same world as a painted cel film: toon materials on one shared 3-step light ramp, seeded painted surfaces and ink lines, with `world.toon: {outline, ink, fill}` (line width in px at 720 wide, 0–8, default 2; ink colour, default `#20192a`; shade fill, 0–4, default 1). `src/toonpost.js` draws the ink lines with Three.js's own outline effect, so there is no new dependency, and never outlines the cast. `look.test.mjs` tests the look. Toon has no depth of field, ambient occlusion or bloom, renders at 1× by default and cannot be path traced. Photoreal stays the default, and photoreal and stylized frames are unchanged. See the skill's references/world.md.

## Camera presets, dissolves and edit timing

These are opt-in. Shots that use `camera()` and plans without the new fields render the same frames as before.

- `src/cameras.js` provides `truck`, `crane`, `topDown`, `orbit`, `arc` and `pushThrough`, plus `reverse`, `chain` and `pace`. world.js re-exports them with `shoot(pose)`, which calls `camera()`. Each preset takes a start pose `{pos, at, fov, roll}` and returns a move, a pure function of progress (0–1) or of a frame and its `[start, end]` range, with exact ends and smootherstep easing. Seeking matches the sequential render. `cameras.test.mjs` tests them. The skill's references/three.md lists every option.
- A scene with `"transitionIn": "dissolve"` can set `"transitionFrames"`, a whole number from 2 to 15 (default 6). The scene must last at least that many frames plus one.
- `"editOnsets": true` at the top of the plan makes `npm run check` warn about every edit whose centre is not 4–6 frames after a phrase start. It never fails the check, and it adds an "Edit timing" section to plan.md.
- For helper authors, `src/rules.js` exports `DISSOLVE_FRAMES`, `dissolveLength(scene)`, `dissolveAlpha(d, n)`, `ONSET_LEAD` and `editWarnings(plan)`. `dissolve.test.mjs` tests them.

## Captions from word times

`npm run captions -- WORDS.json [PLAN.json]` (default plan assets/timing.json) turns word timings into 1–3-word `phrases`. A word joins the open card while it starts within 200 ms of the card's first word. Each card is held until the next one starts, and the last until its word ends plus 6 frames. With no flag the command only prints the phrases. `--out NEW.json` writes a full copy of the plan and refuses to overwrite a file. `--write` replaces the plan's phrases in place; use it only on request or after review. Then run `npm run check`.

- It reads ElevenLabs timestamps, forced alignment and speech-to-text, faster-whisper, openai-whisper and WhisperX word times, the classic path's aligned plan, and plain lists of `{word, start, end}` in seconds or `{text, startMs, endMs}`. Join a streamed ElevenLabs response into one alignment first.
- The card texts come from the clean transcript: `proof.words` in a factual plan, else `--text CLEAN.txt`, else the timing file's own text. The joined phrases equal it exactly. Words that differ from the recording keep the transcript's spelling, get estimated times and are listed as `Check · …`; check those cards against playback.
- Options: `--at FRAME` (recording start in the film, default 0), `--y DOCK` (factual plans 128–650; others 60–868), `--window MS` (0–2000, default 200), `--max-words` (1–3, default 3), `--max-chars N` (default 18, 0 = off) and `--hold FRAMES` (0–90, default 6).
- `captions.test.mjs` tests it. Hand-placed phrases stay valid.

## Sound mix

`npm run mix` builds assets/sound.m4a from the approved take, a seeded music bed and cue-timed one-shot sounds, and writes a report to assets/sound.mix.json. FFmpeg mixes everything, applies one normalisation gain and checks the gates on the final AAC: −16 LUFS ±2 integrated and a true peak at or below −1 dBTP by default. If a gate fails, nothing is written; lower the hottest cue gain or the bed. The output is AAC-LC 192 kb/s, 48 kHz stereo, exactly `durationInFrames` long. encode.mjs is unchanged, and verify.py still checks that the movie's decoded audio equals assets/sound.m4a. A rerun with the same FFmpeg build gives the same bytes.

```sh
npm run mix                                   # uses mix.voice from the plan
node mix.mjs --voice take.wav                 # or name the take here
node mix.mjs --plan assets/timing.json --out assets/sound.m4a --force --offline
```

`--force` replaces a sound.m4a the mix step did not make. Otherwise it replaces only its own last output. `--offline` fails rather than download. Downloads are cached by sha256 outside the project, in `GWYN_SFX_CACHE` or else `$XDG_CACHE_HOME/gwyn/sfx` (default `~/.cache/gwyn/sfx`).

Add an optional `mix` block to assets/timing.json. Plans without one are unchanged.

```json
"mix": {
  "voice": "take.wav",
  "cues": [{ "frame": 32, "synth": "click" }, { "frame": 120, "sound": "knock", "gain": -4 }],
  "sounds": {
    "knock": {
      "url": "https://raw.githubusercontent.com/wyzowl/sfx-kit/v1.0.0/sounds/impacts/impact-medium-firm.wav",
      "sha256": "23666447a7ece5c661abe9fa2fdcd70d08a937612d88e7916cafddc5800ebeee",
      "licence": "CC0-1.0",
      "sync": 0.012,
      "source": "wyzowl/sfx-kit v1.0.0 impact-medium-firm"
    }
  }
}
```

| Field | Values |
|---|---|
| voice | A path, or `{file, at, gain}`: `at` is the frame where the take starts (default 0) and `gain` is in dB, −24 to 24 (default 0). Use `null` for a film without narration. Required unless `--voice` is given. The take is resampled to 48 kHz, never stretched, and first brought to the target loudness. It fails if the take is still audible after the last frame. |
| bed | On by default. `{style, under, duck, gain}`, or `false` for no bed. `style` is `steady` (default: pads and two chimes at one level) or `discovery` (the classic starter's arc). `under` is how far below the voice it sits, 6–40 LU (default 19). `duck` lowers it while the voice speaks, 0–24 dB (default 0, a static bed), easing in 0.12 s before speech and out 0.28 s after. `gain` is in dB, −24 to 24. |
| seed | A whole number from 1 to 2147483646. It defaults to a hash of the title, so each film gets its own bed. Pin it for revisions. |
| sounds | Named records with either `url` (https only) and a required `sha256`, or `file` with an optional `sha256`. Each needs `licence` (`license` is accepted). Optional `sync` is the hit point in seconds, or `{at}` as in sfx-kit, and `source` is free text. |
| cues | `{frame, synth, gain, sync}`, with `sound` (a name in `sounds`) or `file` in place of `synth`: exactly one of the three. `frame` is 0 to the last frame. `gain` is −60 to 24 dB (default 0). `sync` (0–10 s) overrides the sound's own. A bare `file` cue works but warns that it has no licence record. |
| target, tolerance, truePeak | The gates: −24 to −10 LUFS (default −16), 0.5–3 LU (default 2) and −9 to −0.1 dBTP (default −1). For a slightly louder Shorts master use −15 and −2. |
| normalize | `true` (default) applies one gain so the mix meets the target, capped by the true-peak ceiling. |

A sound starts at its cue frame minus its sync point, so the hit lands on the frame. The built-in synths and their sync points in seconds are `click`, `chime`, `bell`, `ping`, `clack`, `impact`, `bounce`, `pop`, `step`, `bark`, `cough` and `clap` (all 0), `strain` 0.42, `swish` 0.12, `pencil` 0.11, `wind` 0.6, `rub` 0.145 and `squeak` 0.135. Their noise is seeded per cue, so a rerun is identical.

No sound files ship with the skill. Every downloaded or library sound needs a `sounds` record with its licence and checksum. sfx-kit v1.0.0 is CC0-1.0: its list is at https://raw.githubusercontent.com/wyzowl/sfx-kit/v1.0.0/sounds.json, and each record's `file`, `sha256` and `sync` give the `url` (that base plus `file`), `sha256` and `sync` of a `sounds` entry.

assets/sound.mix.json records the seed, frame and sample counts, each part's sha256, licence, level and placement, the normalisation gain, the measured loudness and the output's sha256. It holds no clock or absolute paths, so it is identical on rerun. Keep it with the Step 9 evidence. `mix.test.mjs` tests the step.

## Motion and contact

Mark risks in the `review` array of assets/timing.json. Each window has an inclusive start and exclusive end. Use only the settings that match the scene. Overlaps are valid. For example, the harbor demo tracks a complete approach, then holds the camera still during contact.

```json
[
  {"start":0,"end":46,"continuous":true,"reason":"Keep the approach in one view"},
  {"start":26,"end":45,"still":{"box":[0.01,0.03,0.22,0.18],"maxDelta":3},"reason":"Check the fixed skyline"}
]
```

- `continuous` rejects a scene boundary or an `internalCuts` entry strictly inside the range. A cut exactly at either end is allowed. This is a planning check. Watch for hidden jumps inside a shot as well.
- `still.box` gives left, top, right and bottom edges as fractions of the image from the top left. Choose a visible, detailed background patch. Keep moving actors, changing captions, lit effects and deliberate pans outside the patch. The verifier compares adjacent decoded frames within the interval. It records the peak mean absolute change in channel-averaged brightness at 135 × 240 and flags values above `maxDelta` (default 3 on a scale of 0–255). Compression and lighting can cause false positives. Check the pictures before changing a threshold.
- `npm run check` writes the review intervals to plan.md and tests the JS rules. Run `python3 motion_test.py` for the decoded motion checks. The verifier includes every cut and a quarter second of context on each side, along with the tail and marked ranges. Look at `windows`, `cuts` and `flags` in the report. The deltas identify moments worth inspecting. Each warning needs a decision. A warning does not automatically invalidate an intentional edit.

In a shot factory, after posing and setting the camera, use the following pattern. Import `cam` and `V` from world.js. Attach a socket to the actual prop and a grip to the actual hand. Both points and the tolerance use world units. Return guards only for the times those contacts or sightlines are required.

```js
import { sightline, contact } from './continuity.js'

function heldPropGuards(cam, grip, socket, tip, foreground, V) {
  const hand = grip.getWorldPosition(V())
  const handle = socket.getWorldPosition(V())
  const edge = tip.getWorldPosition(V())
  const center = sightline(cam, 'grip', hand, 12, [foreground])
  return [contact(center, hand, handle, 0.015), sightline(cam, 'tip', edge, 8, [foreground])]
}
```

Use a tolerance appropriate to the model. Stop checking contact at the planned release. For inked sprites, convert the actual drawn grip to a world point with the sprite's transform and scale. Test independently transformed socket and grip positions. Passing one identical coordinate twice cannot catch a disconnected prop.

The last argument shown for `sightline` is an array of solid foreground meshes or groups. Use the final groups after batching. A ray tests the selected point. Radius and margin govern screen bounds in 540 × 960 coordinates. Use multiple points on a large subject, including corners. Exclude the subject itself, halo sprites and deliberately transparent elements. Check silhouettes, partial occlusions, alpha cutouts, flashes and captions visually.

## Checking a revision

For an older Three.js project, run this starter's verify.py from that project directory with the delivered MP4 and the matching plan as arguments. Keep motion.py alongside verify.py. The project must have its approved mix at assets/sound.m4a and the matching portrait H.264/AAC timing. The optional review fields can go into a separate copy of the plan. Keep the old cut list accurate when checking a previous export. Use distinct filenames for each version to keep reports separate. Use the classic tools for classic landscape films.

```sh
python3 /path/to/gwyn/assets/three/verify.py earlier.mp4 earlier-review.json
python3 /path/to/gwyn/assets/three/verify.py revised.mp4 revised-review.json
```

For a quick excerpt, adapt the seek position and length to the actual interval, with enough time on either side. Re-encode the excerpt for an accurate start, keep both original exports intact and verify the excerpt separately.

```sh
ffmpeg -v error -xerror -n -ss 59 -i revised.mp4 -t 5 -map 0:v:0 -map 0:a:0 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -movflags +faststart excerpt.mp4
ffmpeg -v error -xerror -i excerpt.mp4 -f null -
```

## Preflight and Step 9

Run `npm run preflight` before the first expensive render or `npm run preflight -- 20 46` for an inclusive range. The sweep evaluates each pose, camera and returned guard without rasterizing the film or exporting JPEGs. Results go to review/preflight. Inspect any flagged frames at full size. This pass skips overlays and dissolves. Always keep the visual and decoded checks above.

For a subject that must stay visible, add e.g. `"sightlines":["tip","left corner","right corner"]` to the relevant review interval. Start is inclusive and end is exclusive. Return a separate `sightline` per named point using posed world coordinates and the visible solid blockers, including foreground terrain. The sweep and final render flag missing tests, empty blocker sets, occlusions and crop failures. Exclude deliberate disappearances from those windows. Visibility rays cannot certify every intersection or the entire silhouette.

After both files pass verification, use both report.json files for the GWYN Step 9 retrospective. Keep their hashes and each alert's decision with the episode. Reopen on later feedback. An export report alone leaves the retrospective pending.

## Factual films

Use the factual initializer for a new explainer. Import the selected board entry to keep its runtime and cuts. For a directly chosen premise without a board, replace the blank template’s example frame count in `assets/timing.json` with the planned seconds × 30. Set the following on the timing plan’s `proof` object before check and preflight. The default two-shot demo remains separate.

| Field | Required decision |
|---|---|
| kind, question, change, heldConstant | Choose event or explanation. Name the question, condition that changes and frame of reference. |
| result, callback, limits | Describe what the image demonstrates, the clue and any simplification or uncertainty. |
| take, words | Identify the actual recording and paste the verbatim clean transcript. Caption phrases must match after normalizing whitespace. Use captions false for text-free delivery or proof.silent true for an explicitly silent demonstration. |
| before, test, after, reaction | Four strictly increasing frame numbers in the movie. The comparison may start in the earlier trial. Protect test through after in a continuous review window with sightlines. End is exclusive. |
| sources | Include publisher, url, role (mechanism or event) and claim per source. Documented events require independent evidence of the event and mechanism. Keep status, passage, checkedOn (YYYY-MM-DD), limits and shots from selection. Set status to verified only after reading the passage and mapping it to real shot IDs. For new sources include the same review fields. These are editorial attestations, never automatic truth checks. |

Use the exports from src/proof.js in original shot code. Give matchedView the world camera function and one shared object with eye and aim vectors and fov in degrees. Use trialTime(frame,release,slowdown,fps) to convert footage frames into elapsed simulation seconds, including slow motion. The fall(height,seconds,terminal,gravity) example returns downward displacement from rest, capped at the floor. Omit terminal for constant acceleration or set a positive terminal speed for vertical quadratic drag. It assumes constant gravity, static air and no rebound. Choose a model appropriate to the actual subject.

Return a projected guard for each face, hand or proof that must remain clear. Use sightline with actual opaque foreground objects for named review intervals. The renderer measures the phrase in the bundled font, checks the outlined dock including its shadow, and flags caption/guard overlap. Default center is (239,636) on the 540 × 960 stage. Each phrase can specify y from 128 to 650 and accent true for a gold emphasis. Split longer phrases naturally. A passing projection is only as complete as its guards. Watch both compressed results on a phone-size display.

Run npm run check to write plan.md and captions.srt. Run the complete preflight before rendering. A preflight with warnings needs a fresh check after correction. Use the usual render, encode and verification steps above. Inspect factual and historical evidence manually.

## Earlier optional controls

[Camera, effects, cast, caption and audio examples](CINEMATOGRAPHY.md) cover the new plan fields, shot helpers, cost, compatibility and limits. Existing plans keep the same defaults. Use `W=360 node seek.mjs 0,1,45,46,47,54` to compare sequential and shuffled frames in the demo.
