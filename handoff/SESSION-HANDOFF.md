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
| `main` | `50ab24d` feat: add Funny Clyde as a third story type in Clyde 3.8.0 | The Clyde 3.8.0 skill and README. No episode or project files. |
| `claude/laughing-goodall-99w71p` | Merge of `main` back into the branch | The same skill, plus every project and episode from these sessions: `episodes/kfc-christmas-japan`, `episodes/yellow-bumps` and `projects/japan-train-facts`. |
| `feat/clyde-ricks` | `0ae784e` | The Ricks 3.7.0 branch, merged into `main` by PR 7. Left as it was. |

- The user asked for "the clyde skill" on GitHub, so `main` got a single commit holding only `.claude/skills/clyde` and the README's Clyde section. Fast-forwarding to the working branch would have added 668 project files to the public repository.
- The repository is **public**. Anything pushed can be seen and downloaded by anyone.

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
- 3.6.4–3.6.7 were renderer fixes made during stories 1 and 2: the hand-evidence fingerprint, cascaded shadows on shared materials, the inked cast drawn after tone mapping, and steady shadows in slow zooms.
- 3.7.0 existed twice: Ricks on `main`, and Funny Clyde on the working branch. 3.8.0 merges the two.
- Three independent reviews of the merge found 16 issues, and all are fixed.

**Rebuilding the release package:** run `git archive --prefix=clyde/ origin/main:.claude/skills/clyde | tar -x -C DIR`, then zip `DIR/clyde`. The copy made this session has 229 files, SHA-256 `1e2b35adf2d48ba227a53ff95cdf31798f797adfa3f6176c1f320fb30bd7362b`.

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

**Look:** the user asked for story 1 "more cartoonish", and story 2 was built the same way, so plan story 3 in the story 2 cartoon look. That look is project code in `02-ginza/film/src/cartoon.js`, `toon3d.js` and `toonpost.js`, over a photoreal world. It isn't a skill setting.

**Steps:**
1. Run `node .claude/skills/clyde/scripts/facts.mjs select projects/japan-train-facts/pitches.json 3 projects/japan-train-facts/03-seikan/selection.json`. The helper never overwrites an existing file.
2. Recheck the sources, then write `story/script.md`, the clean narration and the tagged ElevenLabs copy.
3. Run `check-narration.mjs` on the clean and tagged files, then give the user one copyable tagged block.
4. Wait for the user's recording. They record on iPad with the **Joel** voice in ElevenLabs (Eleven v3 or v4), export the MP3 and attach it. Use that take exactly as recorded.
5. Copy the take to `03-seikan/film/input/narration.mp3`. It stays private and is never committed.
6. Get word times locally with faster-whisper `base.en`, which is cached in the container. Follow the `tools/build_timing.py` pattern from stories 1 and 2.
7. Build the Step 4 world, then shots, captions, the sound mix (`tools/master.sh`: `mix.mjs`, then a two-pass loudnorm to −16 LUFS / −1.5 dBTP), render, encode and verify.
8. Do the Step 9 review against stories 1 and 2, then deliver.

## Finished films

| Film | Master | iPad copy | Recording |
|---|---|---|---|
| Story 1, cartoon remake | `projects/japan-train-facts/01-takanawa/film-toon/film.mp4` (42 MB, 2,020 frames) | `film-toon/mobile.mp4` | `film-toon/input/narration.mp3` |
| Story 1, photoreal original | `01-takanawa/film/film.mp4` | `01-takanawa/film/mobile.mp4` | `01-takanawa/film/input/narration.mp3` |
| Story 2 | `02-ginza/film/film.mp4` (37 MB, 1,634 frames) | `02-ginza/film/mobile.mp4` | `02-ginza/film/input/narration.mp3` |

- **Container only:** these files are gitignored. A new container won't have them, so re-rendering a film would need the user's take uploaded again. The rendered frames are in each project's `out/` folder, also container-only.
- **Private download page:** the user's Claude page "Japan train facts: Shorts 1 and 2" holds the cartoon remake of story 1 and story 2 as download copies just under 32 MB each. It has Save buttons and ready-to-copy YouTube titles and descriptions with sources and the OpenStreetMap and GSI credits.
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
| GitHub Release `clyde-v3.8.0` | GitHub | The user publishes it in the GitHub web interface. The session's tag push and Release call were refused (HTTP 403). Use the notes here and the rebuilt zip, with target `main`. |
| YouTube upload of stories 1 and 2 | User | The user saves the videos from the private page and uploads them in the YouTube app. |
| C34 | Story 1 cartoon remake | Open. A few dark scenes measure dimmer than the look target. Reviewers judged them still readable. |
| G74 | Story 2 | Open. "Still up in the air": the end view shows no visible drop to the street. If revisited, add a fascia, pier or street gap. |
| Y31 | Yellow Bumps (`episodes/yellow-bumps`) | Observed, cause not verified, never answered by the user. Streaks in the ridge bar texture. |
| Gwyn port | Gwyn skill | Bringing the Clyde 3.6.4–3.6.7 starter fixes into Gwyn was suggested to the user as a separate task. Not done. |
| Candidate tooling | Clyde | A per-frame render signature that `encode.mjs` checks, so frames drawn from older captions or code are refused (story 2 lesson). |

## Production notes that saved time

**Rendering:**
- Set `export CHROME=/opt/pw-browsers/chromium CONTAINER=1`, then run `DIR=out node render.mjs START END`.
- Start each render at a shot's first frame. Starting partway through a shot can shift a character's feet by a pixel or two.
- Stagger browser launches. The machine has 4 CPUs.
- Any caption change means re-rendering the frames it touches before encoding. Captions are drawn into the frames.

**Encoding:**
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
