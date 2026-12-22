# Timing and reviewing a performance

## Protect the take

Keep the original narration outside the tracked project. If there are several clips, infer their intended order from the script and make a local working copy with the planned pauses. Account for existing music before adding a score. Prefer a clean take.

`plan` decodes a single voice track at 24,000 samples per second. It preserves start silence, playback rate, pauses and the last syllable. Use the selected episode's runtime. The classic Remotion starter targets 150 seconds for a new episode. For a new Three.js story, use [the selected story’s timing](three.md). Legacy episodes without a duration retain 60 seconds. Design a visual or musical hold for unused time. If a take exceeds the episode length, report the conflict and preserve the original. If a 60-second helper rejects a longer take for a 2:30 project, check the project helper and episode settings before requesting a new recording.

The editable JSON under `.cache/gwyn` is tied to the decoded recording, story title and scenes. Repeating `plan` preserves it. A changed script or recording gets a fresh plan. Keep older cuts for comparison. `detectedWindows` are energy estimates only. A different number of speech windows and scenes leaves the initial caption times blank.

## Align the performance

Align the recording against the clean spoken lines. Leave time for pauses, laughter and breaths without turning tag names into caption text or spoken words. If a supplied timing file includes bracketed cues, preserve the original and exclude the cues in a working copy while retaining the original timestamps of spoken words. If that mapping is uncertain, align the clean transcript to the audio locally or measure it manually. If the voice actually read a tag aloud, flag it before locking the timing.

Use `align` on the exact take. The first run proposes word and caption timings in an unreviewed draft. If the plan already contains words or is marked reviewed, it writes a separate proposal. Merge verified edits into the original plan. Do not overwrite manual work.

1. If supplied, set `WORDS_FILE` to the matching private JSON file. Accepted formats include ElevenLabs `alignment` with `characters`, `character_start_times_seconds` and `character_end_times_seconds`, the same fields at the root, or a list of `{"word":"One","start":0.32,"end":0.57}` in seconds. Use exact script words and ordered timings. The helper accepts a list inside `words` too. Confirm the sidecar belongs to this recording.
2. For English without timestamps, leave `WORDS_FILE` unset. The helper downloads the [quantized English Wav2Vec2 model](https://huggingface.co/Xenova/wav2vec2-base-960h) on first use, checks its SHA-256 and runs on the local CPU. The model is about 91 MiB. Audio and text stay local. Forced alignment fits the known words to the sound. It cannot confirm the transcript itself. Use spelled-out numbers. For other languages or a missing model, use supplied timings or manually measure phrases and cues from playback.
3. Compare each spoken phrase to the script. Inspect alignment near breaths, long silences and cuts. Replay short extracts around uncertain words. If the take differs, reconcile the story to what is actually spoken and plan again. Never divide the recording into equal slices. Keep unresolved details visible.
4. Word starts and ends in the plan are absolute frames. Word numbers restart at 1 per line. Split hyphenated words, keep internal apostrophes and omit punctuation from timing tokens. Low confidence below 0.5 is a review signal. An asterisk marks the estimate on the timeline. A weak word cannot drive a cue until its onset has been checked and its one-based number added to that scene's `reviewedWords` array. Correct the frame first if needed. Use a separately measured absolute frame when appropriate.
5. Adjust shot cuts so each phrase, caption and action fits. Keep timings within the film. If word estimates are unusable, use manually checked phrase intervals, an empty `words` list and verified absolute cues. Preserve the source and record the actual method in `alignmentSource`. Set `alignmentReviewed` to true only after checking each phrase. Otherwise deliver a clearly provisional plan with uncertainties.

## Build the edit

Write `throughline`, `continuity`, `scoreArc` and `finalReview` for the film. Include the emotional turn, recurring motif, geography, light and delivery checks. Declare the musical bed and initial state of each important prop. Use [shot controls](direction.md) for the executable direction and [the pilot plan](three-flashes.md) for a completed example with a local test voice.

- Frame 0 starts the film. The exclusive end is the episode duration in seconds multiplied by 24. A new 2:30 film uses frames 0–3,599 and ends at 3,600. The 60-second pilot uses frames 0–1,439 and ends at 1,440. Divide by 24 for seconds. Each `cut` starts a shot. The next cut ends it. Start at zero, allow at least 24 frames per shot and hold reactions through pauses.
- `shot` and `line` must match the script. Keep the caption visible from `captionIn` until just before `captionOut`, entirely inside its shot. Use the phrase interval even when captions are disabled because the mixer uses it to lower the background during speech.
- Aim for at most 20 characters per second. Faster visible captions and lines over 74 characters trigger review. Durations below 10 frames or above 34 characters per second fail validation. Extend into a real pause, move the cut or split the line at a natural breath and carry the action across. Check line wrapping and screen placement at iPad size.
- Write `action`, `camera`, `transition`, `music`, `sound` and `verify` per shot. Pair them with a main `cue`, any extra `events`, `view`, `transitionIn`, `captionDock` and `expects`. Give each check an observable outcome such as counting three flashes and three matching bells. Preserve the voice as the timing reference.

## Review evidence

The helper creates a new output directory per preview or final render. The Markdown plan, movie, overview, cut sheets, event sheets, `review.md` and `review.json` belong to that export. Keep the filenames together so image links resolve. The file digest in the review identifies the exact MP4.

- **A** reviews design, continuity and timing. Check the opening, silhouette, prop ownership, words and caption placement. Keep any uncertainty flagged.
- **B** checks motion and sound. Cut rows show the entry, middle of the caption and last frame. Event rows show six frames before the event, the event itself and six frames after it, bounded by the movie. Check adjacent frames for fast contact. Inspect the whole motion as well as the stills. Listen for speech, competing effects, surprising silence, drift and cut tails.
- **C** verifies the actual MP4. The helper probes streams, decodes the entire file and measures integrated loudness and true peak. Investigate warnings beyond 2 LU of the project target of −16 LUFS or peaks above −1 dBTP. Inspect the ending. Decoding cannot establish artistic quality or intelligibility.

Record the timestamp or shot, observation, fix and recheck in the export folder. The generated report starts with visual and listening checks pending. Only mark checks actually performed. Keep the evidence for each revision separate.

## Existing checkouts

Compare against the bundled starter and merge by file. Preserve custom episodes, artwork, workflow settings, private takes and existing plans. Bring over the versioned dependencies and lockfile, the alignment, direction, cinema, review, mix and verification scripts, and their tests. Merge the renderer changes in `src/motion.ts`, `src/direction.tsx`, `src/cast.tsx`, `src/index.tsx` and the generated story declaration. Check the original upload support in `story.mjs`, `prepare.mjs` and `voice.mjs`. Keep the pilot test independent of newly registered shots.

Run `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci` if dependencies changed, followed by `npm run check`. Existing phrase plans can retain absolute cues. Revalidate them for readability. Add new fields when needed. Use a separate working copy to try the upgraded pilot without changing the user's cuts.

### Adding the 2.1 controls to a working studio

The packaged starter includes the duration-aware production code. Use a fresh copy to test, then merge only what the active checkout needs. Keep existing story numbers and direction sidecars. The optional examples include a planning script for episode 002 and the artwork, music and local choreography for episode 003. Use `init-examples` only in a fresh directory. Preserve the project's own `scripts/gwyn.mjs` if it supports all required runtimes. Never replace a custom stage registry with the samples.

Compare `scripts/align.mjs`, `direction.mjs`, `cinema.mjs`, `story.mjs`, `sound.mjs` and `review.mjs` with the starter alongside `src/motion.ts`, `cast.tsx`, `direction.tsx`, `index.tsx` and `generated.d.ts`. Include the new control tests. Keep compatible existing versions of the helper, renderer and verifier. The starter includes the shadow stage, cover and score used by the optional examples. Preserve their imports together if bringing them over. No dependency changes are required for an existing studio on the same lockfile.

Run the original tests alongside the new ones. Check both a previously reviewed cut and a fresh test. A short test crossing a dissolve should show the old picture yielding to the new one, with no extra caption or duplicated sound. Inspect a marked comparison in the resulting `review.md`. For a 2:30 project check the final minute of score, picture and take explicitly.
