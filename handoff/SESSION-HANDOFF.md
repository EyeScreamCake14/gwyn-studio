# Session handoff · 26 December 2026

The next session should start here. It records where the Japan train facts series and the Clyde skill stand, what isn't saved in git, what's still open and how to pick up story 3.

## Where things stand

- **Series:** the Japan train facts series has 10 stories on its board. Stories 1 and 2 are finished. Story 3 (the Seikan Tunnel) is next and hasn't been started.
- **Clyde 3.8.0** is on `main` on GitHub. Step 1 offers three story types: Photorealistic, Ricks and Funny Clyde.
- **GitHub Release for 3.8.0:** not published yet. This session wasn't allowed to create Releases or push tags. The notes are in [clyde-3.8.0-release-notes.md](clyde-3.8.0-release-notes.md).
- **Finished videos and the user's voice recordings:** stored only in the cloud container, never in git. The container is temporary. The user has a private Claude page, "Japan train facts: Shorts 1 and 2", holding download copies of both films; see [Finished films](#finished-films).
- **YouTube:** not uploaded. No tool in the session can post to YouTube, so the user uploads the films themselves.

## Repository and branches

| Branch | Head | What it holds |
|---|---|---|
| `main` | `50ab24d` feat: add Funny Clyde as a third story type in Clyde 3.8.0 | The Clyde 3.8.0 skill and README, plus earlier work that was already on `main` (`projects/why-japans-traffic-lights-are-blue`, `projects/reference-PLe2Gu3FDuA`, `prompts/`). None of the projects or episodes from these sessions. |
| `claude/laughing-goodall-99w71p` | `4203825` Merge of `main` back into the branch, followed by the commit that added this handoff | The same skill, plus every project and episode from these sessions: `episodes/kfc-christmas-japan`, `episodes/yellow-bumps` and `projects/japan-train-facts`. |
| `feat/clyde-ricks` | `0ae784e` | The Ricks 3.7.0 branch, merged into `main` by PR 7. Left as it was. |

- The user asked for "the clyde skill" on GitHub, so `main` got a single commit holding only `.claude/skills/clyde` and the README's Clyde section. Fast-forwarding to the working branch would have added 667 project and episode files to the public repository.
- The repository is **public**. Anything pushed can be seen and downloaded by anyone.
- `main` already has 11 media files from "Why Japan's Traffic Lights Are Blue": delivered MP4s and mixed `sound.m4a` files, added on 17 December, before these sessions. Their mix uses the user's own recording. Ask the user whether those should stay public, and remove nothing without asking.
- The local `main` in this container is stale (`1c5f748`). Compare against `origin/main` after `git fetch`, or run `git branch -f main origin/main` before using it.

## Skills in this repository

### Clyde 3.8.0

The skill is in `.claude/skills/clyde`, and `.agents/skills/clyde` links to it for Codex. Its changelog is `.claude/skills/clyde/CHANGELOG.md`.

**Step 1 asks "Which story type do you want to create?"** and offers three:
1. **Photorealistic:** real, sourced facts, Japan by default. Start a board with `facts.mjs init pitches.json`.
2. **Ricks:** comic storybook fables on the painted bridge, following `references/ricks.md`. Start a board with `facts.mjs init FILE --ricks`, used on its own.
3. **Funny Clyde:** real, sourced facts told in story 2's comic style, following `references/funny-clyde.md`. Start a board with `facts.mjs init pitches.json --funny`. It builds the photoreal world.

**Rules between the types:**
- A Ricks board refuses Funny Clyde.
- `three.mjs init --ricks` and `--ricks-film` refuse a Funny Clyde selection.
- A story where anyone was killed or injured stays standard, unless the user still insists after hearing why.

**Checks:**
- Tests: `node --test .claude/skills/clyde/scripts/*.test.mjs` gives 99 of 99.
- Fresh starters: portrait 208/208, Ricks sample 218 of 219 (one skipped by design), Ricks worked example 222/222, classic `init-examples` 27/27 after `npm ci`.

**History:**
- 3.6.4–3.6.7 were fixes made during stories 1 and 2: the hand-evidence fingerprint in `verify.py` (3.6.4), then renderer fixes for cascaded shadows on shared materials (3.6.5), the inked cast drawn after tone mapping (3.6.6) and steady shadows in slow zooms (3.6.7).
- 3.7.0 existed twice: Ricks on `main`, and Funny Clyde on the working branch. 3.8.0 merges the two.
- Three independent reviews of the merge found 16 issues, and all are fixed.

**Release package:** the zip made this session exists only in this container, at `/tmp/claude-0/s/115293782050/scratchpad/clyde-release/clyde-3.8.0.zip`, and was also sent to the user. It has 229 entries (205 files and 24 folders), SHA-256 `1e2b35adf2d48ba227a53ff95cdf31798f797adfa3f6176c1f320fb30bd7362b`. To rebuild it, run `git archive --prefix=clyde/ origin/main:.claude/skills/clyde | tar -x -C DIR`, then zip `DIR/clyde`. A rebuilt zip has a different SHA-256, so replace the SHA-256 line in the release notes with `sha256sum` of the zip actually attached.

### Gwyn 3.5 and the cartoon skill

`.claude/skills/gwyn` (GWYN 3.5, from `main`) and `.claude/skills/cartoon` weren't changed in these sessions.

## Japan train facts series

**The user's plan:** make all ten stories, one at a time, in board order, keeping the board numbers stable. After each film is delivered and reviewed, offer the next story. This is saved in memory as `japan-train-series`.

**Board files:** `projects/japan-train-facts/pitches.json`, rendered in `choices.md`. The ranked top three are 6, 1 and 9.

| # | Story | Pitch length | Status |
|---|---|---|---|
| 1 | The Railway on the Sea (Takanawa Embankment, 1872) | 1:12 | Done. Photoreal original (r1, `01-takanawa/film`) and cartoon remake (r2, `01-takanawa/film-toon`), both 1:07. The remake is the current version. |
| 2 | The Subway on the Third Floor (Ginza Line, Shibuya) | 0:58 | Done (r1, `02-ginza/film`), 0:54, cartoon look. |
| 3 | Seikan Tunnel: Toya Maru disaster and a longer, shallower route | 1:00 | **Next.** Not started. |
| 4 | Doai, the "mole station" | 1:02 | Not started |
| 5 | 500 Series nose: tunnel boom and the kingfisher | 1:05 | Not started |
| 6 | Toki 325 derailment, 2004 | 1:10 | Not started |
| 7 | Tama, stationmaster of Kishi Station | 1:14 | Not started |
| 8 | Coastal seismometer, 11 March 2011 | 1:00 | Not started |
| 9 | JR West at Notogawa, 25 seconds early | 0:58 | Not started |
| 10 | Asa Seaside Railway's bus-train | 1:06 | Not started |

### Story 3: what to do next

**Format: standard, not Funny Clyde.** The Toya Maru sinking (26 September 1954) killed 1,155 people, so Clyde's sombre rule applies. The user was told this.

**Pitch:**
- **Runtime:** 60 s.
- **Opening:** split frame. Hakodate Bay in 1954 (the ferry heeling, rails on its car deck) above the 1988 Tsugaru Strait cross-section, with a depth ruler at 0, −140 and −240 m.
- **Reveal:**
  - Surveys began in 1946. The sinking turned the plan into a concrete project.
  - The bore keeps at least 100 m of ground between it and the seabed, so the route crosses where the sea is no deeper than 140 m. That makes the undersea section 23.3 km instead of the 19 km shortest crossing.
  - The tunnel reaches 240 m below sea level.
- **Handle the disaster with restraint:** a distant shot, no victims, stick figures only.
- **Beats:**
  - 0–12 s, hook: the capsize at a distance, "1,155 people die", then a still beat.
  - 12–44 s, test: "April 1946: surveys begin" and "21 Oct 1954: Diet committee resolution includes an undersea tunnel", then 19 km and 23.3 km length bars, a band of at least 100 m of ground under the seabed, and a +4.3 km counter.
  - 44–60 s, payoff: "13 March 1988", the ferry route fades, and the ruler lights −240 m.
- **Places:** the ferry sank off Nanaehama in Hakodate Bay, well east of the tunnel line. A corner map keeps the two apart.
- **Sources:** the 8 sources on idea 3 in `pitches.json` and `choices.md` (JR Hokkaido, the Japan Marine Accident Tribunal, the National Archives of Japan, JSCE, Guinness, nippon.com). Read them again before scripting.

**Look:** the user asked for story 1 "more cartoonish", and story 2 was built the same way, so plan story 3 in the story 2 cartoon look. It is project code, not a skill setting:
- The look-specific file is `02-ginza/film/src/cartoon.js`.
- It is wired in by the cartoon lines in `02-ginza/film/src/photoreal.js` (`cartoonOn()`, `paintedSet`, `cartoonTint`, `cartoonModelMaterial`, `cartoonize`, `skyDome`).
- It is switched on by `"cartoon": true` and `"cartoonSky"` in the `world` block of `assets/timing.json`.
- `toon3d.js` and `toonpost.js` are unchanged starter files that a fresh project already has.
- To port the look, copy `cartoon.js`, merge those cartoon lines into the fresh 3.8.0 `photoreal.js` while keeping its 3.6.7 `steadyShadows` code, set the two `world` keys, and check with `npm run check` and a world plate.

**Tone:** take only the visual look from story 2. Leave out its comic structure (the wrong guess, the onlooker gags and the closing pun): that became Funny Clyde, which the sombre rule rules out here. Keep the tone plain and restrained. The board pitch still says "Photoreal 3D strait", so tell the user at the script handoff that the plan is the story 2 cartoon look, and confirm it.

**Steps:**
1. Run `mkdir -p projects/japan-train-facts/03-seikan`, then `node .claude/skills/clyde/scripts/facts.mjs select projects/japan-train-facts/pitches.json 3 projects/japan-train-facts/03-seikan/selection.json`. The helper never overwrites an existing file and doesn't create folders: without the `mkdir` it stops with ENOENT.
2. Recheck the sources, then write `story/script.md`, the clean narration and the tagged ElevenLabs copy.
3. Run `check-narration.mjs` on the clean and tagged files, then give the user one copyable tagged block.
4. Wait for the user's recording. They record on iPad with the **Joel** voice in ElevenLabs (Eleven v3 or v4), export the MP3 and attach it. Use that take exactly as recorded.
5. Create the film project with `node .claude/skills/clyde/scripts/three.mjs init projects/japan-train-facts/03-seikan/film --factual projects/japan-train-facts/03-seikan/selection.json`, then run `npm ci` in that folder.
   - The starter's `.gitignore` lacks the private-file rules. Append `assets/world/`, `input/`, `out-*/`, `assets/gsi/` and `assets/osm/`, as in `02-ginza/film/.gitignore`. Otherwise `input/words.json`, the take's word timings, would be committed.
   - Port the story 2 look (see **Look**).
   - Copy the take to `projects/japan-train-facts/03-seikan/film/input/narration.mp3` and make it read-only with `chmod 444`, as stories 1 and 2 did. It stays private and is never committed.
6. Get word times locally with faster-whisper `small.en`, the model stories 1 and 2 used (`base.en` is also cached but wasn't used).
   - Call `WhisperModel('small.en', device='cpu', compute_type='int8')` and `transcribe(audio, word_timestamps=True, beam_size=5, vad_filter=False)` on the take, decoded by ffmpeg to mono float32.
   - Write `input/words.json` as a list of `{"w", "s", "e"}`. Story 2 also ran a second pass over its last 3.7 s to catch the final words.
   - Adapt `tools/build_timing.py` from story 2. Caption text always comes from the clean story lines, never from the speech recognition.
   - faster-whisper 1.2.1 and both models exist only in this container's system `python3`. A new container needs `pip install faster-whisper` and a model download.
7. Build the Step 4 world, then shots, captions, the sound mix (`tools/master.sh`: `mix.mjs`, then a two-pass loudnorm to −16 LUFS / −1.5 dBTP), render, encode and verify.
8. Do the Step 9 review against stories 1 and 2, then deliver.

## Finished films

| Film | Master | iPad copy | Recording |
|---|---|---|---|
| Story 1, cartoon remake | `projects/japan-train-facts/01-takanawa/film-toon/film.mp4` (42 MB, 2,020 frames) | `film-toon/mobile.mp4` | `film-toon/input/narration.mp3` |
| Story 1, photoreal original | `01-takanawa/film/film.mp4` (22 MB, 2,020 frames) | `01-takanawa/film/mobile.mp4` | `01-takanawa/film/input/narration.mp3` |
| Story 2 | `02-ginza/film/film.mp4` (37 MB, 1,634 frames) | `02-ginza/film/mobile.mp4` | `02-ginza/film/input/narration.mp3` |

- **Format:** all masters and iPad copies are 720 × 1280 at 30 fps (`render.mjs` default `W=720`), H.264 with AAC. Keep story 3 the same.
- **Container only:** these files are gitignored. A new container won't have them. Re-rendering a film would need the user's take uploaded again and the world assets fetched again (`WORLD-ASSETS.md`, plus the GSI and OpenStreetMap downloads for story 2). The rendered frames are in each project's `out/` folder, also container-only. The download copies are in this container at `/tmp/claude-0/s/115293782050/scratchpad/download/`.
- **Private download page:** the user's Claude page "Japan train facts: Shorts 1 and 2" holds the cartoon remake of story 1 and story 2 as download copies of about 31 MB each (31.1 and 30.6 MB, under the page's 32 MiB per-file limit). It has Save buttons and ready-to-copy YouTube titles and descriptions with sources and the OpenStreetMap and GSI credits.
  - The copies have the same frames as the masters, and the audio is bit for bit the same.
  - Picture similarity is SSIM 0.994 against the masters.
  - The page is visible only to the user.
- **Upload limits found:**
  - Google Drive's connector refuses files over about 7 MB.
  - A Claude page holds at most 32 MiB per file and 64 MiB in total.
  - The app's file cards didn't let the user download the films.

## Open items

| Item | Where | State |
|---|---|---|
| GitHub Release `clyde-v3.8.0` | GitHub | The user publishes it in the GitHub web interface: new tag `clyde-v3.8.0` on commit `50ab24d` (`main` is that commit today), title "Clyde 3.8.0 · Three story types: Photorealistic, Ricks and Funny Clyde", body from [clyde-3.8.0-release-notes.md](clyde-3.8.0-release-notes.md), with the zip attached. The session's tag push and Release call were refused (HTTP 403: releases aren't permitted for this session type). The tag name must be exactly `clyde-v3.8.0`, because the notes' links point at it and return 404 until it exists. |
| YouTube upload of stories 1 and 2 | User | The user saves the videos from the private page and uploads them in the YouTube app. Not yet confirmed that the page's Save buttons worked for them: ask first. |
| Media on public `main` | GitHub | 11 files from "Why Japan's Traffic Lights Are Blue" (MP4s and `sound.m4a` mixes of the user's recording) predate these sessions. Ask the user whether they should stay public. |
| C34 | Story 1 cartoon remake | Open. On paper the look metrics stay short in dark-content shots (dig-2019, overhead, barrier, gap-today, filled-ground, loop-end): L90 is under 85 in 11 of 16 3D shots, and median lightness in four shots is about 50–53 against the 52–65 band. The verifier judged the misses compositional, and the frames read well. If a later film uses the same look targets, tune shade and fill in dark shots and measure each shot again. |
| G74 | Story 2 | Open. "Still up in the air": the end view shows no visible drop to the street. If revisited, add a fascia, pier or street gap. |
| Y31 | Yellow Bumps (`episodes/yellow-bumps`) | Observed, cause not verified, never answered by the user. Streaks in the ridge bar texture. |
| Gwyn port | Gwyn skill | Bringing the Clyde 3.6.5–3.6.7 starter fixes into Gwyn (cascades on shared materials, the cast drawn after tone mapping, steady shadows) was suggested to the user as a separate task. Not done. Gwyn already has the 3.6.4 hand-evidence fix. |
| Candidate tooling | Clyde | A per-frame render signature that `encode.mjs` checks, so frames drawn from older captions or code are refused (story 2 lesson). |

## Production notes that saved time

**Rendering:**
- Set `export CHROME=/opt/pw-browsers/chromium CONTAINER=1`, then run `DIR=out node render.mjs START END`.
- Start each render at a shot's first frame. Starting partway through a shot can shift a character's feet by a pixel or two.
- Stagger browser launches. The machine has 4 CPUs.
- Any caption change means re-rendering the frames it touches before encoding. Captions are drawn into the frames.

**Encoding:**
- Run `npm run preflight` on the whole film first. `encode.mjs` refuses to run without current hand evidence in `review/preflight/hands.json`.
- Run `node encode.mjs NAME.mp4 [master|mobile]`.
- It refuses to overwrite, so move old encodes aside first.
- Masters are crf 16; iPad copies are 1600k.

**Workflow habits:**
- Each round of fixes needs its own independent checker. In both stories, fixes caused new problems that a later check caught.
- In Step 4, name the camera that will show each spoken claim, and prove it with a world plate (the G74 lesson).
- `review/` is gitignored, so commit Step 9 files with `git add -f`.
- rsync isn't installed; use tar.
- Stop only processes you started, by their process ID.

## Standing rules from the user and these sessions

- **Recordings:** use uploaded takes exactly as recorded. Never regenerate one, send it to another service or substitute a voice. Keep takes and outputs private unless the user asks otherwise.
- **What not to commit:** media (mp4, mp3, m4a, wav, jpg), `input/`, `out*/`, `viewer.html` and downloaded asset folders (`assets/world`, `assets/gsi`, `assets/osm`).
- **Branches:** commit and push to `claude/laughing-goodall-99w71p`. Push to `main` only when the user asks, and never force-push. Open a pull request only if the user asks for one.
- **Worlds:** keep them closed, with no visible edge. Use photo textures where a photoreal world is wanted, and fill the horizon with buildings in a city or mountains in nature.
- **People:** stick figures only, no likenesses. Use photos only to learn shapes.
- **Disclosures:** label reconstructions, schematic diagrams and approximate map areas. Credit map data: © OpenStreetMap contributors (ODbL), plus the GSI where used.
- **Verification:** the user asked for multi-agent verification of substantive work, so adversarial checks were run before each release and delivery.

## Earlier films in this repository

- **Kentucky for Christmas** (`episodes/kfc-christmas-japan`): Gwyn production, finished through r4 (the pen fix).
- **The Yellow Bumps Under Your Feet** (`episodes/yellow-bumps`): finished. Y31 is open, as above.
