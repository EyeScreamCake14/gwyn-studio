# Why Japan's Traffic Lights Are Blue

A 1:47 vertical explainer (720 × 1280, 30 fps) made with GWYN, narrated with the user's own ElevenLabs recording (Joel).

| Folder | What it is |
|---|---|
| `r1/` | First delivered version, built on the GWYN 2.8 starter. |
| `r2/` | Revision updated to GWYN 3.1: jointed pointing hands aimed at live targets, captions in the YouTube Shorts safe area, sourced proof record, smaller phone copy. |
| `r3/` | Same cut as r2 with a photographic world: CC0 photo textures and sky panoramas (`assets/tex/`, sources in `references.json`), ground and sea that run past the haze so no world edge shows, city blocks to the horizon, and mountains around the bay. Code in `src/photo.js`. |
| `*/delivered/` | The MP4 files that were delivered for each version. |
| `*/review/learning/` | Step 8 reviews (`r1.md`, `r2.md`, `r3.md`) with findings, fixes and the comparison table. |

## Not in the repository

- `private/`: the raw narration take, its word timings and the uncompressed mix stay off GitHub. `assets/timing.json` (already built from the timings) and `assets/sound.m4a` (the final mix) are included, so the film can be re-rendered without them. Rebuilding the timing with `tools/plan.mjs` or the mix with `tools/mix.py` needs the private files.
- Rendered frames (`out/`), `node_modules/`, and review image strips and contact sheets.

Each review links to the previous one by its production-time folder (`blue-light`, `blue-light-r2`); here those are `r1/` and `r2/`.

Review records keep the file names used at production time (`film.mp4`, `film-r2.mp4`, `mobile-r2.mp4`, `film-r3.mp4`, `mobile-r3.mp4`); those files are the ones in `delivered/` (same SHA-256).

## Re-render a version

```sh
cd r3   # or r1, r2
npm ci
npm run check
npm run preflight
CHROME=/path/to/chrome node render.mjs
node encode.mjs film.mp4 master
node encode.mjs mobile.mp4 mobile
python3 verify.py film.mp4
```
