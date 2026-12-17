# Kentucky for Christmas · Steps 4–7 plan

Portrait 720 × 1280, 30 fps, **2,971 frames (99.03 s)**, which is the uploaded take (99.004 s) rounded up to a whole frame. The voice is the uploaded ElevenLabs take, unaltered. Word onsets come from local faster-whisper `small.en` aligned to the clean script (`story/word-times.json`). Captions always use the clean script text.

The shot-by-shot picture, voice, sound and verification plan is generated from `story/shots.json` into `plan.md` at the project root by `npm run check`. This file adds the cues and decisions that span shots.

## 4 · Picture: cuts

| Frame | Time | Shot | In | Purpose |
|---:|---:|---|---|---|
| 0 | 0:00.0 | street-queue | — | Christmas Eve queue, Tokyo locator (Natural Earth) |
| 112 | 0:03.7 | slip-insert | cut | The returning detail: the paper order slip |
| 177 | 0:05.9 | counter-reveal | cut | Turkey rejected, bucket handed over |
| 280 | 0:09.3 | calendar | cut | 25 Dec is not a holiday |
| 360 | 0:12.0 | hundred | cut | About 1 % Christian |
| 442 | 0:14.7 | question | cut | Logo bucket with flag pick lands, the question |
| 558 | 0:18.6 | map-1970 | dissolve | Natural Earth relief: Expo '70 (Suita, Osaka) and Nagoya |
| 783 | 0:26.1 | slow-store | cut | 1970: business is slow |
| 820 | 0:27.3 | xmas-1970 | cut | Christmas already meant lights and cake |
| 975 | 0:32.5 | fork | cut | The story splits |
| 1037 | 0:34.6 | kfc-version | cut | KFC's version: a foreign customer and the sales team |
| 1290 | 0:43.0 | okawara-santa | cut | Okawara's version: Santa at a kindergarten |
| 1530 | 0:51.0 | tv-claim | cut | His later TV claim; KFC disputes it |
| 1776 | 0:59.2 | campaign-1974 | cut | December 1974 goes nationwide: bucket, wine, the ad |
| 2020 | 1:07.3 | slogan | cut | クリスマスにはケンタッキー |
| 2125 | 1:10.8 | carry-home | cut | A feast you could carry home |
| 2235 | 1:14.5 | statue | cut | Colonel statue, white suit to Santa red at 2336 |
| 2380 | 1:19.3 | generations | cut | Same table in three eras (flashes at 2417 and 2453) |
| 2490 | 1:23.0 | october | cut | Orders open in late October |
| 2580 | 1:26.0 | rush | cut | Ten times an average day |
| 2722 | 1:30.7 | slip-return | cut | The slip comes back: reserved weeks ago |
| 2850 | 1:35.0 | final-table | dissolve | "It's just Christmas." Ends on the last frame |

## 5 · Voice and captions

91 phrase captions. The breaks fall at sentence ends, at commas once there are 2 or more words, at pauses over 0.35 s, or at 5 words or 27 characters, and never on a dangling function word. Docks (in the 540 × 960 caption space; the default is 695):

| Shot | Dock | Why |
|---|---:|---|
| street-queue | 760 | Below Yui's face |
| slip-insert, map-1970 | 820 | Below the slip and the pins |
| carry-home | 850 | Below the bucket |
| campaign-1974 | 770 | On the pedestal, clear of the bucket and the poster |
| slogan | 140 | Above the poster, clear of the slogan and family |
| statue | 860 | On the legs, clear of the face and the waving hand |
| october | 548 | Between the calendar and the writing hand |
| slip-return | 150 | Top band, clear of both hands and the slip |

## 6 · Music and effects

Original synthesized score in F major, 96 BPM, I–vi–IV–V (`tools/mix.py`). Effects are timed to visible causes. The score is ducked under speech (−36.9 dB under the voice against the voice at −24.2 dB RMS) and is −30.3 dB in gaps.

| Time | Score section |
|---|---|
| 0.0–18.6 s | Bells and pad: Christmas Eve and the question |
| 18.6–59.2 s | Music box: 1970, the slow store, the two stories |
| 59.2–67.4 s | Stage bells: 1974 build-up |
| 67.6 s | Slogan sting on "Kurisumasu ni wa Kentakkii!" (frame 2029) |
| 70.8–98.1 s | Warm bells: why it worked, today |
| 98.14 s | F-major resolve on "Christmas.", score and effects fade over the last 0.55 s, voice untouched |

Effects (frame): door chime 70 · rustle 128 · bubble 186 · door swish 236 · sizzle 244 · ring scratch 318 · one-in-a-hundred ting 374 · bucket thump 518 · map pins 657 / 755 · clock ticks 786–819 · light switch 866 · bell 881 · fork whoosh 994 · scratch 1140 · idea sparkle 1266 · shaker 1292+ · cheer flourish 1440 · TV static 1702 · bucket thump 1913 · glass clink 1949 · poster unfurl 1985 · snow footsteps 2128–2235 · costume swish and bell 2330 / 2336 · era swells 2417 / 2453 · page flip 2495 · pen 2514 · crowd murmur 2650 · slip rustle 2762 · counter bells 2792 / 2800.

Master: two-pass loudnorm to −16 LUFS / −1.5 dBTP, AAC 192 kb/s stereo, 48 kHz. Measured: **−16.5 LUFS, peak −3.7 dBFS**.

## 7 · Review and export: results

- `npm run check`: 22 shots, 2,971 frames, 91 phrases, 0 failures. References: 7 records checked.
- `npm run preflight`: all 2,971 frames clean.
- Every cut was inspected (frames c−2 … c+4), as was a frame from each of the 91 captions.
- Risky ranges were inspected frame by frame: the slip insert, the bucket handoff, the map pins, the statue costume change, the generations, the rush, the slip handoff (2722–2850), and the final dissolve and end hold.
- `verify.py` on the master and the mobile copy: 2,971 frames each, with an audio digest that matches the approved mix. There are 4 flags on each, all intentional: 2415 is the planned era flash, and 2852–2854 is the planned dissolve into the final table.
- A/V sync: the take cross-correlates with the delivered audio at a 0 ms offset at 5 s, 50 s and 95 s.
- Deliverables: `film-r2.mp4` (H.264/AAC, CRF 16) and `mobile-r2.mp4` (1.6 Mb/s for iPad).

## Real maps and models

See `story/references.json` and `story/research.md`. The maps use Natural Earth 1:50m (public domain), north up, with a "Map data: Natural Earth" credit on screen. Reconstructed from the user's references and published descriptions:

- **The KFC bucket.** It has the Colonel roundel and KFC wordmark (image 1), and the question shot adds a flag pick from the same image.
- **The Colonel statue.**
- **The 1974 ad.** It has the red logo square, the slogan and the family in party hats (image 2).

The nationwide sweep is illustrative. The TV studio is an illustrative reconstruction. Okawara is a GWYN stick figure; no likeness is claimed. The slogan's wording varies between sources, and the film follows the user's ad.

## Revision 3 · photographic world

The user asked for photorealistic textures, and for a world with no visible edge: buildings in city scenes and mountains in nature. Picture timing, cuts, captions, voice and mix are unchanged from r2.

| Set | Change |
|---|---|
| Street (street-queue, statue, rush) | Photo asphalt, paving, kerbs and lane paint running 200 m. Both sides are lined with buildings that have photographic facades and lit windows. Buildings stand beside and behind the camera, there is a closing block at 215 m, and a far city ring sits at 150–260 m. Fog is thinned so the city reads. |
| Interiors (shop, home, kindergarten, TV studio, generations) | Photo floors (tiles, old or laminate wood, hinoki, concrete) and plaster walls. A ceiling with downlights, and floor, walls and ceiling that run past the camera. Windows show a soft night city. A warm bounce light lifts the ceilings. |
| Desk shots (calendar, october) | Photo wood desk and plaster wall, sized past the frame. |
| Plaza (hundred) | Photo paving to 200 m, ringed by two rows of city. |
| Fork | Photo snowfield to 300 m, a snow-capped mountain ring at 160 m, a pine forest and photo snowy paths. |
| Carry-home | Photo snow and road, plaster houses with tiled roofs and lit windows, apartment blocks behind, and a far city. |
| Stage (campaign-1974, slogan) | Theatre: photo plank floor, velvet curtains on three sides, a fly tower above and stage lights on a pipe. |
| Inserts (slip-insert, slip-return) | Photo counter top and a shallow-focus night street behind. |
| Map | Natural Earth geometry unchanged. The land has a subtle paper-grain photo texture. |

Textures: 20 CC0 Poly Haven sets (`assets/tex/CREDITS.md`). UVs are in metres so every surface tiles at true scale, and anisotropic filtering with mipmaps keeps distant ground stable.
