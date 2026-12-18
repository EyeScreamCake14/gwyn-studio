# Stickman Studio

Create a 150-second 2D film or revisit a one-minute episode from an iPad. The pilot, **Three Flashes**, follows a young lighthouse keeper trying to guide a boat home during a storm.

## Plan a film with Clyde 2.1

Attach your story and a narration-only MP3 or WAV in Codex. Use this prompt with the installed skill.

> $clyde Use this ElevenLabs recording as the master. Plan steps 5–8 together, shot by shot, with timecodes. Include the camera, action, cuts, caption timing, music, effects and checks for the final export.

The skill keeps the recording local and uses it directly. It drafts one timeline, checks each phrase against the script, and adds the visual and sound decisions before production. The plan stays under `.cache/gwyn`. A different script or take gets a separate plan. The pilot format is 60 seconds. New Clyde films specify 150 seconds. The renderer stops if a take is longer, preserving the recording.

For uploaded audio, Clyde can use an accompanying ElevenLabs timing file or estimate the English words locally. First use of local alignment downloads a checksum-verified [English model](https://huggingface.co/Xenova/wav2vec2-base-960h) of about 91 MiB. Check uncertain words before timing anything to them. A new alignment pass preserves an existing word plan as the working copy and proposes changes separately.

The same line can trigger a camera move, a gesture, a prop handoff and several sounds. The plan checks for contradictory prop changes and unreadably fast captions. New stories still need their own 2D artwork and motion. The Clyde helper exports a cut sheet and before, during and after frames for the planned cues. Its review includes decoded frame counts, loudness and true peak. Check the actual movie for visual clarity and intelligible speech.

When you request a movie, the reviewed plan drives the local preview and export. The GitHub workflow below has no access to attachments in your chat. Selecting ElevenLabs there generates new speech and can use credits.

## Working with the local project

Run `node scripts/gwyn.mjs next` from the project root. Keep existing episodes in place. An examples checkout also includes the script for *One Tiny Bark* and the 150-second *My Shadow Quit* source. The second episode still needs original artwork. The third has a separate direction file for its non-upload versions. An uploaded take gets its own timing plan.

The optional 2.1 controls include linear camera travel, six-frame dissolves, phrase captions, inspection, a moving highlight, steam, sound cues, a full-duration discovery score and comparison sheets. Use the installed skill's shot controls for syntax. The default film still uses the original cuts, captions and title behavior. Set `"showTitle": false` in a story to omit the automatic opening title. `CAPTIONS=false` independently suppresses narration captions.

## Render on iPad

1. Sign in to GitHub in Safari. Open [Render story](https://github.com/EyeScreamCake14/stickman-studio/actions/workflows/render.yml) or go to **Actions → Render story**. If the controls are hidden, use Safari’s **Request Desktop Website**.
2. Tap **Run workflow** and keep the default branch. Leave `episode-001` selected to try the pilot. Start with `preview` for a 960 × 540 draft, or choose `1080p` for 1920 × 1080. Both settings preserve the episode length.
3. Choose `af_heart` or `am_michael` for local English narration, `elevenlabs` for your configured ElevenLabs voice, or `off` for music and effects alone. Set the captions checkbox and optionally enter a new opening title. Tap the green **Run workflow** button.
4. Open the run once a green check appears. Under **Artifacts**, tap **story.mp4**. Open it in **Files → Downloads** and use **Share → Save Video** for Photos.

GitHub retains the artifact for up to 14 days. Download it to keep a copy. Renders use the account’s GitHub Actions minutes and storage. The project runs only when manually requested. Nothing is posted to YouTube.

## Set up ElevenLabs once

1. Follow the [ElevenLabs quickstart](https://elevenlabs.io/docs/eleven-api/quickstart) to create an API key with Text to Speech access. Choose a voice available to your account and copy its voice ID.
2. In the private repository, go to **Settings → Secrets and variables → Actions → New repository secret**. Save the key as `ELEVENLABS_API_KEY`. Add a second secret named `ELEVENLABS_VOICE_ID` for the voice ID. Keep credentials out of chat, workflow inputs and source files.
3. Open **Actions → Render story → Run workflow**. Select `elevenlabs` for **Narrator**. This option requires the updated workflow on the repository's default branch.

The renderer sends each scene's narration to the [ElevenLabs speech API](https://elevenlabs.io/docs/api-reference/text-to-speech/convert) using Multilingual v2. It decodes the speech, checks that it fits the scene and mixes it with music and sound effects. Captions use the same script. A missing key, invalid voice or failed request stops the render.

ElevenLabs can charge credits for each generation. Separate GitHub runs start fresh. To save credits, choose a local voice for early drafts and select ElevenLabs for your final export. For local use, provide the same two names as environment secrets and set `VOICE=elevenlabs`. Unchanged lines are reused from the private `.cache/speech` folder on that computer when the voice and settings match.

## Direct another episode

The workflow renders a scripted episode. Changing the title changes the opening text only. To make a new story on iPad, open this repository in Codex and give a direction such as

> Use the next available episode number for a story about a lost sailboat finding the harbor at dawn. Write an original 60-second story, add any new animated shots and matching sound cues, keep episode-001 intact, and check the narration and framing. Save the episode so I can select it in Render story.

After the changes reach the default branch, enter the new episode name in **Run workflow**. To revise only a line, edit [the pilot JSON](stories/episode-001.json) directly. Narration and captions come from the same `line` field.

The `stories` folder contains one JSON file per film. The first `at` must be zero. Subsequent times are seconds from the start and must increase by at least one second. The last scene ends at the episode duration. Set `"duration": 150` for a new 2:30 story. An omitted duration retains the original 60-second format. Keep each English line short enough to speak within its scene. A render stops if the voice would overlap the next line. The shot list is in [scripts/story.mjs](scripts/story.mjs). New environments or actions require adding artwork and motion in `src`.

## Local development

Use Node 24, npm, curl, FFmpeg and ffprobe on Linux. The two Kokoro voices run locally on the CPU and need no API keys. The first Kokoro render downloads about 90 MB of checksum-verified model files.

```sh
ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci
npm run check
npm run studio
```

To render directly, use `npm run render` and `npm run verify`. Set `CHROME_PATH` to an installed Chromium executable if Remotion's automatic browser download is unavailable. To test the smaller size with different settings, run

```sh
QUALITY=preview VOICE=am_michael CAPTIONS=false npm run render
QUALITY=preview npm run verify
```

Output goes to `out/story.mp4`. Restart Studio after editing a story to rebuild the audio. The movie uses 24 fps, H.264 video and AAC audio. Audio is synthesized in `scripts/sound.mjs` and `scripts/voice.mjs`. Local caches, generated media and credentials are excluded from Git.

### Troubleshooting

- If **Run workflow** is missing, verify that Actions is allowed, the workflow file is on the default branch, and you have write access.
- If narration fails to download, select `off` and keep captions enabled. If a checksum changes, verify the upstream model before replacing any digest.
- If an episode fails validation, check the job log for the scene number and shorten that line.
- A working render requires network access to install dependencies and fetch missing model or browser files. See [GitHub's artifact guide](https://docs.github.com/actions/managing-workflow-runs/downloading-workflow-artifacts) for download help.

### Credits and licensing

Original story, SVG scenes, animation, music and effects. Local speech uses [Kokoro-82M ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) through [kokoro-js](https://www.npmjs.com/package/kokoro-js). Optional ElevenLabs narration uses your account and voice permissions. Fredoka and Nunito Sans are bundled through Fontsource. Review [Remotion's license](https://www.remotion.dev/license) for your use case.
