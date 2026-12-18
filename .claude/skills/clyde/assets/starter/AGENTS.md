# Creating stickman stories

- Preserve existing episodes when making a new one. Use the next number in `stories/episode-NNN.json` and write original scripts, visuals and motion.
- Keep the pilot format at 60 seconds and 24 fps unless the user asks to change it. Start at zero, use short speakable lines and allow breathing room. New Clyde episodes specify 150 seconds at 24 fps. Preserve the existing runtime on edits. The pilot shows an opening title by default. Honor the story’s showTitle and caption preferences.
- Each `shot` must appear in `scripts/story.mjs` and have a matching visual in `src/index.tsx`. Add new art or poses in `src/sea.tsx` and `src/cast.tsx` or a new component. Match any new sounds in `scripts/sound.mjs`. Use frame-based motion and seeded randomness.
- Use `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci` for CPU-only setup. Run `npm run check`, then `EPISODE=episode-NNN QUALITY=preview npm run render` and `QUALITY=preview npm run verify`. Inspect stills from the export for captions, transitions and staging. For local voice synthesis, check both local voice choices after a script change. For uploaded narration, use only the original take.
- Keep downloaded models and generated audio, renders and secrets out of commits. The workflow only needs read access and a manual trigger.
