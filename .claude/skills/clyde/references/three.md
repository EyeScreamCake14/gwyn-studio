# Directing CLYDE in Three.js

For gestures, read [Hands, props and pointing](../assets/three/HANDS.md) before shot design. Register the complete move per hand. Reuse the actor’s artwork and palette at every scale. Include the projected target in the returned guards. Inspect decoded hand crops and playback in both exports.

Before modeling, read [real maps and models](real-world.md). Put sourced maps, confirmed subjects, asset versions and shot IDs in the production plan. Compare renders with references at phone size and full resolution.

## The look to carry forward

Photorealistic and Funny Clyde films build the world in [Step 4](world.md) before shot design: a real sky and sun, physically based surfaces, scanned models, real shadows and aerial haze, with the inked cast grounded by `inked()`. Use the [Ricks Clips study](ricksclips-measured.md) for staging and readability. Hold the camera while a viewer compares two details. Let the next move reveal the result. A low view along a strong edge, a textured foreground, cooler atmospheric distance, a clear contact shadow and a bright costume accent keep the image legible on a phone. Light on metal, a moving silhouette in the distance or a changing shadow should explain something about the action. Use close details, scale reveals and two-person reactions. Keep the first frame active. End on a readable consequence and reaction.

[Ricks films](ricks.md) keep their own look, cast and camera rules. The tools below work for all three types.

The stylized look (painted sky, Lambert materials, halos and blob shadows from `world()`) remains available when the user asks for it, and existing episodes keep it. A painted cel look with ink lines is available on request with `world.look: "toon"` (see [the toon look](world.md#toon-look)). Photoreal stays the default.

Build volumes with Three.js meshes, physically based materials, real perspective, foreground occlusion and parallax. Mount the inked articulated performers at their feet in world space. Preserve head shape, relative height, clothing, hat and distinctive color through the film. Keep joints connected and hold the feet at the floor under load. Attach held props to a live grip, separate them at release and let them follow inertia. Apply physical changes to the object before adding glows or other emphasis. Animate hats, sweat and steam as secondary reactions. Use an on-screen mouth performance only for visible dialogue.

## Start from a working project

For a factual film use [the factual initializer and proof fields](factual-shorts.md). Initialize from [the helper](../scripts/three.mjs) in a fresh directory. The [starter](../assets/three/README.md) extracts the production renderer, rig, lighting, utilities and local viewer. Its short demonstration tests the pipeline. Replace every sample shot, text and cue for a real story. Add new costumes and props for its world. Avoid repeated reuse of sample action or a canned scene count. Use Node, npm, Chromium/WebGL 2, FFmpeg, ffprobe and Python with Pillow and NumPy. Work locally. Set CHROME for a nonstandard binary. Use npm ci from the new project.

## One plan for steps 5–8

1. **Picture.** In assets/timing.json write the title, 30 fps, durationInFrames, throughline and continuity. Make a scene per cut. Record `cut`, unique `shot`, `transitionIn`, `action`, `camera`, `sound`, `verify` and optional `captionY`. Each cut begins at an integer frame. Frame zero opens the film. The next cut ends each shot exclusively. For the provisional plan, multiply the selected story’s seconds by 30. A 0:40 pitch takes 1,200 frames, a 1:36 pitch takes 2,880 and a 2:00 pitch takes 3,600. For a supplied cut or take rounded up to a frame use the actual length, including the decay. Keep an existing clock intact. Set handoffs, contact, action and gaze by frame. For a before-and-after test reuse the camera and landmark. Check the physical setup, cause, visible change and payoff. A dissolve lasts 6 frames unless the scene sets `transitionFrames` (see [dissolves and edit timing](#dissolves-and-edit-timing)). Set the camera with `camera()` or the [camera presets](#camera-presets).
2. **Voice and captions.** Keep the untouched recording. Inspect pauses and the last syllable. Use supplied word times, local alignment or manual checking against the clean text. Carry timings from a classic project via seconds, never as raw 24 fps frame numbers. Place checked phrases in `phrases` with integer start, exclusive end, text and optional y in the virtual 540 × 960 stage. Favor short readable phrases, bold warm white with dark outline, at y 636 (about 66%) in factual mode or the original approved dock in existing films. Move them to clear the active hands, face or prop. Never burn in performance tags. Honor captions off and text-free art requests. Hand-placed phrases stay valid. To build 1–3-word cards from word times instead, run `npm run captions` (see [captions from word times](#captions-from-word-times)).
3. **Music and effects.** Mark exact contact cues and rests. Time movement, a warning, the impact and the return of music separately. Use a clear voice, a low bed and brief synchronized accents. For an approved complete mix keep it intact. For narration only, use the approved take at its natural speed. Mix original or cleared effects with the bed kept low under speech before the final encode. [The mix step](#the-mix-step) (`npm run mix`) does this from the take: it keeps the bed 19 LU under by default, or ducks it with `bed.duck`. Keep project audio local. Never reuse a previous narrator, soundtrack or sample audio automatically. The classic audio tools are available when appropriate. Check loudness and true peak, listen for clipping and review anything outside the intended range, typically −16 LUFS ±2 and up to −1 dBTP.
4. **Review.** Give every shot a test a viewer can see or hear. Put risky frame ranges in `review` with start and exclusive end. Include transitions, rapid moves, prop pickups, changing scale and foreground crossings. Run the automated and visual checks below and log the findings, corrections and rechecks per export. Keep an alignment uncertainty visible until resolved.

## Opt-in tools

These four tools arrived in 3.4. Each one is off until a plan or command asks for it, so existing plans render the same frames and keep the same sound. Use the [Ricks Clips study](ricksclips-measured.md) to choose settings for each new shot.

### Camera presets

`camera(pos, at, fov, roll)` works as before. Use the presets to plan moves like those in the sample. That language is mostly still, with trucks, cranes, top-down views, slow orbits, fast arcs and push-throughs, and no whip pans, crash zooms or shake. Import them from world.js, like `camera()`:

```js
import { shoot, chain, arc, crane, topDown } from './world.js'

function overlook() {
  // Build the set and cast as usual, then plan the path once.
  const path = chain({ pos: [-1.2, 1.7, 7.4], at: [0, 1.6, 0], fov: 54 }, [
    [0, 25, (p) => arc(p, 5, { back: -1 })],
    [40, 70, (p) => crane(p, 2.5, { back: 1.5 })],
    [80, 110, (p) => topDown(p, 9, { pitch: 75 })],
  ])
  return (u, d) => {
    shoot(path(d))
    // Pose the cast, then return guards from screen() and sightline() as before.
  }
}
```

`d` is the shot's local frame. For one move across a whole shot, use `shoot(crane(p, 2)(u))`. `u` reaches 1 on the shot's last frame.

A pose is `{ pos: [x, y, z], at: [x, y, z], fov, roll }`, with fov 55 and roll 0 by default. Each preset takes a start pose and returns a move `m`. Call it as `m(u)` with progress from 0 to 1, or as `m(frame, [start, end])`. Before the start the camera holds the start pose, and after the end it holds the end pose. `m.from` and `m.to` are copies of the exact end poses. The optional `fov` and `roll` of a preset set its end lens; they default to the start values.

| Preset | Move |
|---|---|
| `truck(p, d, { via })` | Camera and aim slide together, so the view direction stays the same. A number moves along the camera's right on the ground (negative goes left). `[dx, dy, dz]` is a world displacement. `via` adds one waypoint or a list of them. |
| `crane(p, rise, { back, lift, via })` | The camera rises by `rise` (negative lowers it) and moves `back` (default 0) away from the aim along the ground (negative closes in). The aim stays put, so the view tilts. `lift` (default 0) raises the aim too; `lift` equal to `rise` is a level pedestal move. |
| `topDown(p, height, { at, turn, pitch })` | Cranes up and over until the camera is `height` above the aim, ending `pitch` degrees below the horizon (1–89.9, default 89.9). The top of the frame keeps pointing the way the camera faced. `at` moves the aim. `turn` (default 0, degrees) moves the camera around the aim, positive to its right (counter-clockwise from above), so the view heading swings left. |
| `orbit(p, angle, { center })` | Camera and aim turn together around a vertical axis through `center` (default the aim). Radius and height stay constant. |
| `arc(p, angle, { back, rise })` | The camera swings around its fixed aim. `back` changes the radius, which must stay above 0, and `rise` the height. Both default to 0. |
| `pushThrough(p, to, { through })` | Pushes forward to an end pose `to`, or a number of units straight ahead. `through` is an opening, or a list of them, that the camera passes. The end must lie ahead of the camera. |
| `reverse(m)` | The same move played backwards. `reverse(topDown(p, 12))` descends from above. |
| `chain(start, [[a, b, step], …])` | A function of the frame. A step is a move, or `(previousEnd) => move`, which always starts where the last stopped. Ranges must increase. The camera holds before, between and after the steps. |
| `pace(m, frames)` or `pace(chain, [a, b])` | The peak `{ speed, turn }` in units and degrees per frame. |
| `shoot(pose)` | Calls `camera()` with the pose and returns it. |

Angles, `turn` and `pitch` are in degrees. `roll` is in radians, as in `camera()`. Distances are world units, which are metres in photoreal and toon worlds. Positive sideways values and angles move the camera to its own right.

- **Every move starts and ends at rest.** The ease is a smootherstep, so chained moves join with no jump in speed, and gaps between steps are holds, which is how a mostly still camera is planned. The camera settles at every join. For one journey that never stops, use one preset with waypoints (`via` or `through`), not two chained presets.
- **Guards are unchanged.** Call `shoot()` first, then compute guards with `screen()` and `sightline()`. With roll 0 the aim projects to the frame centre (270, 480). Put fast moves (an arc, a top-down view, a push) in `review` ranges.
- **Top-down views and the cast.** Pitch 89.9 suits sets, maps and props; it stops just short of vertical so the top of the frame keeps its heading. While the inked cast is in shot, end at pitch 85 or lower (70–80 is safest). At 89.9 the camera-facing cast card lies flat and the floor cuts through it. In steep views onto a textured floor, check faces at full size, because faint floor lines can show through the cast.
- **Whip check.** At fov 55 in portrait (about 33° wide), 1° per frame moves the picture about 3% of the frame width per frame. That is about the fastest move measured in the sample. For example, a 2-unit truck over 30 frames peaks at 0.125 units per frame; a top-down rise from eye level peaks at 5.4° per frame over 30 frames and 2.7° over 60; a 40° orbit over 120 frames peaks at 0.6°.
- **Seeking is safe.** The presets are pure functions of progress or frame, so a sought frame matches the sequential render. Build them once in the shot factory. A move throws when it is made if it cannot work: the aim equals the position, the path passes through the aim, the view turns straight up or down (use `topDown`), or a push ends behind the camera.

### Dissolves and edit timing

- **Dissolve length.** `"transitionIn": "dissolve"` holds the outgoing shot's last frame and fades it over the first 6 frames of the new shot, as before. Add `"transitionFrames": n` to that scene for another length, a whole number from 2 to 15. Try 8 for a change of time or place at 30 fps. Setting it on a hard cut is an error. A dissolving scene must last at least n + 1 frames (7 by default). The held frame's opacity is 1 − smoothstep((d + 0.85)/n) for frames d = 0 to n − 1. Its last value is under 2%, so the visible blend reads as about n − 1 frames, as the 6-frame dissolve always has. A plan without the field renders byte for byte as before.
- **Edit timing check.** Add `"editOnsets": true` at the top of assets/timing.json. It is off by default and must be a boolean. `npm run check`, and render and encode, which run it first, then print `Edit timing · …` warnings and add an "Edit timing" section to the end of plan.md. It never fails a check. Each edit's centre should land 4–6 frames after a phrase onset (`phrases[].start`). A hard cut is centred on its cut frame. An n-frame dissolve is centred at cut + (n − 1)/2, so put an 8-frame dissolve's cut 1–2 frames after the onset and a 6-frame one 2–3 frames after. Scene cuts and `internalCuts` are both checked.
- **Why.** In the measured Short all seven edits land just after a sentence, clause or quoted line starts, so the cut feels caused by the line. The check is only as good as the phrase starts. With auto-chunked captions every 1–3 words is an onset, so aim for the start of a sentence or clause rather than any card.

### Captions from word times

`npm run captions -- WORDS.json` (or `node captions.mjs WORDS.json [PLAN.json]`) turns word timings into the plan's `phrases`. Each card holds 1–3 words. A word joins the open card while it starts within 200 ms of that card's first word. Each card stays until the next one starts, with no gaps or overlaps. The last card stays until its word ends plus 6 frames, clipped to the film. This is the short-card style measured on the channel: about 125 cards in 45 s, with a median of 10 frames.

- **Inputs, recognised by shape.** ElevenLabs text-to-speech timestamps (`alignment`, preferred over `normalized_alignment`, or the same fields at the root), ElevenLabs forced alignment, ElevenLabs speech-to-text `words`, faster-whisper or openai-whisper `segments[].words`, WhisperX `word_segments`, the classic path's aligned plan from `align` (24 fps frames carried via seconds; it warns until `alignmentReviewed` is true), and flat lists of `{word, start, end}` in seconds or `{text, startMs, endMs}`. Performance tags in a timing file are dropped with their timings. A streamed ElevenLabs response in chunks must be joined into one alignment first.
- **The transcript wins.** Card texts are the words of the clean transcript, so the joined phrases equal it exactly and the factual drift check passes. The tool takes the first of `proof.words` in a factual plan, `--text CLEAN.txt` (or a story JSON with `scenes[].line`), or the timing file's own text. A transcript with tags is refused. Words are matched with case, accents and punctuation ignored. Small differences, such as a misheard name, keep the script's word with an estimated time and are listed as `Check · … differ`. Check those cards against playback. More than 25% differing letters fails.
- **Safe output.** With no flag it only prints the phrases. `--out NEW.json` writes a full copy of the plan and never overwrites a file. `--write` replaces `phrases` in the plan in place; use it only on request or after review. Then run `npm run check`.
- **Options.** `--at FRAME`: where the recording starts in the film (default 0). `--y DOCK`: written on every card; factual plans accept only 128–650 (the Shorts controls limit, default dock 636), and other films accept 60–868 and may use about 672 (0.70 of the height, as measured). `--window MS`: 0–2000, default 200. `--max-words`: 1–3, default 3. `--max-chars N`: default 18, 0 turns it off; at the 38 px factual caption size that keeps a card inside the dock without squeezing, and a longer single word still gets its own card. `--hold FRAMES`: 0–90, default 6.

Hand-placed and aligned phrases stay the default. Existing projects can copy captions.mjs and captions.test.mjs from a new starter; there are no new dependencies.

### The mix step

`npm run mix` builds assets/sound.m4a from the approved take, a seeded music bed and cue-timed one-shot sounds. encode.mjs is unchanged and still reads assets/sound.m4a. An approved complete mix is still copied in as it is: the mix step refuses to overwrite a sound.m4a it did not make unless given `--force`.

```json
"mix": {
  "voice": "take.wav",
  "cues": [{ "frame": 32, "synth": "click" }, { "frame": 120, "sound": "knock", "gain": -4 }],
  "sounds": { "knock": { "url": "https://raw.githubusercontent.com/wyzowl/sfx-kit/v1.0.0/sounds/impacts/impact-medium-firm.wav", "sha256": "23666447a7ece5c661abe9fa2fdcd70d08a937612d88e7916cafddc5800ebeee", "licence": "CC0-1.0", "sync": 0.012 } }
}
```

- **Bed.** A static bed 19 LU under the voice by default, which is the level measured on the channel and needs no ducking. Set `bed.duck` (for example 6) only when the bed must sit closer, say with `bed.under` at 12–14. The seed comes from the title, so each film gets its own bed; pin `mix.seed` for revisions. Never reuse a previous narrator, soundtrack or sample audio.
- **Effects.** Built-in synths are original code and safe to use. A downloaded or library sound needs a `sounds` record with its licence and sha256. A sound starts at its cue frame minus its sync point, so the hit lands on the frame. Place effects on visible contacts.
- **Gates.** −16 LUFS ±2 and true peak ≤ −1 dBTP by default (`target`, `tolerance`, `truePeak`), measured on the final AAC. For the measured channel level set `"target": -15` and `"truePeak": -2`. A failed gate writes nothing; lower the hottest cue or the bed.
- **Evidence.** assets/sound.mix.json records the sha256, licence and level of every part. Keep it with the Step 9 evidence. The full field list is in [the renderer guide](../assets/three/README.md#sound-mix).

## Motion checks for holds, moves and edits

Apply the [motion and revision guide](motion-review.md) during planning and after encoding. The [starter controls](../assets/three/README.md#motion-and-contact) include examples.

| Camera beat | What to check |
|---|---|
| Opening hold | The clue, the expression and the object of attention read together on a phone. Check the view with the first caption. |
| Revealing move | Check the whole silhouette, held props, foreground crossings and the last frame before settling. Keep the destination sharp. |
| Comparison | Lock scale and check a static landmark while the subject changes. Review the decisive interval without overlays. |
| Edit and reaction | Inspect incoming and outgoing poses. Recheck the transition centre against the spoken clause. Keep contact outside the blend and preserve the result. |

Keep the near and far planes tight enough for the set. Separate overlapping faces. Check glow sprites where they cross the surface. If a sharp straight edge splits a lit object, place the glow just clear of it or composite a soft screen-space glow with occlusion based on the source point. Reserve depth-tested lights for actual occlusion. Avoid coplanar overlays and long thin patterns below a pixel. Test anti-aliasing, mipmaps, contrast at distance and the actual mobile encode. Treat occlusion as a designed moment with an entry and an exit. Avoid double faces during dissolves. Keep captions outside transition buffers. Prefer a hard cut when the two subjects overlap. Make movement a function of absolute frame, with deterministic seeds. Test direct seeking as well as sequential frames.

## Export and evidence

- Use named sightlines for essential edges and actual solid blockers, including terrain. Run `npm run preflight` in a fresh starter to check all frames before rasterizing. Use [the visibility example](../assets/three/README.md#preflight-and-step-9). On legacy projects use the available guards and render consecutive low-resolution ranges before full-size inspection.
- Run the starter's check and preview commands. Track the essential face or point of contact with a named screen-space guard while it should be visible. Compare sampled final framing with the phone preview. Inspect motion across consecutive frames, including two-sided cut handles. Look for slivers of faces, hand/prop separation, anti-alias shimmer, hidden contact, texture flicker and unmotivated direction reversals. Play the sequence muted and then with sound at normal speed. Review at slow speed around reported issues. Check the last frame.
- Use the [render and verification commands](../assets/three/README.md) for a master, compact copy and SRT. The decoded checks and frame sheets supplement visual and audio review. They cannot prove artistic quality. Recheck both files at the same timestamps. Never claim a viewing or listening check that was not made.
- Deliver the verified MP4 first. Include a small fast-start MP4 for mobile, a readable plan, optional local viewer and editable source. Exclude caches, raw private inputs and credentials. A self-contained viewer contains its mix. Keep it private. If downloads fail use a private authenticated preview with range support and save links when available. Avoid unsolicited external publication.

- Run [Step 9](step8.md) after verification. Include feedback and each file's flagged moments. Reopen on subsequent corrections. A preview or isolated export check is insufficient to close production.

### Clyde 3.6 shot staging

Follow the [staging guide](../assets/three/STAGING.md) for a multi-key camera, calibrated projection, named focal planes, cast review and caption-aware composition. Use [timed moves](../assets/three/CAMERA_TRACK.md) to separate continuous motion from intentional rests. Test [composition](../assets/three/COMPOSITION.md) on visible landmarks, then compare [cast and prop continuity](../assets/three/CONTINUITY.md) immediately before and after cuts. Review the [focused subject](../assets/three/FOCUS.md) at delivery size. Re-measure apparent motion with shutter, focus, overlays and caption timing enabled. Existing plans remain unchanged.

### Earlier opt-in controls

See [Cinematography and sound options](cinematography.md) for camera fitting, shake, moving dissolves, world overlays, figures, vehicles, particles, grading, lens settings, caption styling and mix tools. Use the default renderer unless the production calls for a specific option.
