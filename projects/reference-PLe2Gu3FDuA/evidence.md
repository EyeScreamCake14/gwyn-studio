# Evidence log · reference Short PLe2Gu3FDuA

Every [M] and [V] claim in report.md cites an ID here. Raw files live in `private/` (not in git).

## E1 · Source file
- Origin: MP4 attached by the user to the Claude Code session on 18 Dec 2026 (file name "An_Unstoppable_Spear_vs_an_Unbreakable_Shield.mp4"). Not downloaded from YouTube: yt-dlp in this container fails with HTTP 429 / "Sign in to confirm you're not a bot".
- `sha256sum private/original.mp4` → 103273c309454932bfd06fa4c25c1b1eb0f65bab860e2e8f6a4825ac2f16b480, 7,061,166 bytes.
- `ffmpeg -c copy -movflags +faststart` → private/source.mp4 (working copy, stream copy, no re-encode).
- `ffprobe` → H.264 720×1280 30/1, AAC 44.1 kHz stereo, container 45.103 s.
- oEmbed (data/oembed.json): title "An Unstoppable Spear vs an Unbreakable Shield", channel Ricks Clips.

## Steps 2–5 · visual analysis · E10–E52

*Notes from part file `data/evidence-visual.md` (merged and deleted):*
> Written by the Steps 2–5 analysis agent.
> Conventions: `R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4` in every Bash block.
> Frame `n` is 0-based (ffmpeg `n`); its time is the container pts `t = 0.033 + n/30` s. Times are m:ss.s.
> Python ran in `/tmp/claude-0/s/567136151968/scratchpad/asr/bin/python -I`; saved scripts are copied to `$R/private/scripts/`.
> "Viewed" entries are images opened with the Read tool (all ≤ 2000 px).

### E10 · Format and streams
- `ffprobe -v error -show_format -show_streams -of json "$V" > $R/data/probe.json`
- format mov/mp4, duration 45.103265 s, 1,256,885 b/s; video h264 Main 720×1280 yuv420p, bt709/tv, r=avg=30/1, start 0.033008, duration 45.000000, nb_frames 1350, 1,122,921 b/s; audio aac LC 44100 Hz stereo, start 0.000, duration 45.103265, 1941 AAC frames, 127,995 b/s. Both handler_name "ISO Media file produced by Google Inc.". Encoder tag: source.mp4 "Lavf60.16.100" (our remux); original.mp4 "Lavf59.27.100" (`ffprobe -show_entries format_tags:stream_tags $R/private/original.mp4`).

### E11 · Decoded frame count
- `ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=nb_read_frames,r_frame_rate,avg_frame_rate,width,height,codec_name,pix_fmt -of default=nw=1 "$V"`
- `codec_name=h264 width=720 height=1280 pix_fmt=yuv420p r_frame_rate=30/1 avg_frame_rate=30/1 nb_read_frames=1350`

### E12 · Constant frame rate
- `ffprobe -v error -select_streams v:0 -show_entries frame=pts_time -of csv=p=0 "$V" > $R/private/pts.csv`, then gaps in Python.
- `n 1350 first 0.033008 last 44.999674 gap min 0.033333 median 0.033333 max 0.033334 n_gaps_off 0` → CFR 30 fps; picture 0.033–45.033 s.

### E13 · Encoder, C2PA, generator tags
- `grep -c -a -i c2pa original.mp4` → 0; `grep -c -a jumb` → 0. Top-level boxes (Python struct walk): `ftyp moov` then 10× `moof/mdat`, then `mfra` (fragmented MP4).
- `grep -a -o -i -E 'c2pa|jumbf|synthid|sora|runway|veo|kling|pika|luma|midjourney|blender|unreal|after effects|capcut|premiere|davinci|x264 - core [0-9]+|Lavf[0-9.]+|google'` → `9 x264 - core 165`, `1 Lavf59.27.100`, `2 Google`, and 5 case-variant "veo" hits.
- The 5 "veo" hits are random bytes inside `mdat` (offsets 1870134, 1895026, 2242989, 4941846, 5343267; contexts e.g. `b'...=hq6rVeo\xc3I...'`). Not a tag. No C2PA or generator metadata (YouTube re-encodes; absence proves nothing).

### E14 · scene_score series
- `ffmpeg -nostdin -v error -i "$V" -an -vf "select='gte(scene,0)',metadata=print:key=lavfi.scene_score:file=$R/private/scene.txt" -f null -`; parsed by `scripts/parse_stats.py`.
- `scene median 0.0039 p90 0.0151 p99 0.0563 max 0.4089`; max at f840; next highest f1169 0.136, f603 0.108, f576 0.103.

### E15 · scdet
- `ffmpeg -nostdin -v error -i "$V" -an -vf "scdet=threshold=8:sc_pass=1,metadata=print:file=$R/private/scdet.txt" -f null -`
- one hit: `pts_time:28.033 lavfi.scd.score=15.972`.

### E16 · signalstats / YDIF
- `ffmpeg -nostdin -v error -i "$V" -an -vf "signalstats,metadata=print:file=$R/private/stats.txt" -f null -`
- `ydif median 5.56 p90 13.58 p99 20.35 max 41.45` (max at f840). YDIF plateaus (≥1.6× 91-frame median, 3–15 f): 520–534, 569–581, 716–720, 766–768, 972–975, 991–996, 1121–1128, 1144–1148, 1172–1180, 1222–1224, 1267–1269, 1302–1306.

### E17 · PySceneDetect
- `scenedetect -i "$V" -o $R/private/sd detect-adaptive list-scenes` (PySceneDetect 0.7.4)
- `Detected 2 scenes` · scene 2 starts frame 841 (1-based) = 00:00:28.000.

### E18 · Candidate merge
- `scripts/cands.py` (scene peaks ≥0.035 and >3× local median; scdet; PySceneDetect; YDIF spikes >2× local median and >12; YDIF plateaus; plus a dissolve "blend" test: frame n vs mean of n±6, ratio <0.6 when endpoints differ >18) then `scripts/merge.py` (join within ±2 f).
- 23 candidates → `data/cands.txt`, sources in `data/cands_sources.csv`: 126 163 355 359 527 576 603 718 769 784 840 973 978 993 1125 1143 1146 1169 1172 1177 1222 1268 1298.

### E19 · Candidate contact sheets (viewed)
- The prompt's `xargs -n6 … drawtext=text='%{n}' … select … tile=5x6` loop → `private/cuts_01.png`–`cuts_04.png`; all 4 opened.
- Classification in `data/cands_classified.csv`: 1 hard cut (f840); 8 dissolve members (355/359, 718, 993, 1143/1146, 1222, 1298); 1 impact flash (1169); 1 in-camera push-through (769); the rest false positives (shield glint 126, expression 163, time-lapse light 576/603, light dimming 973/978, blueprint tear 1125, sparks 1172/1177, blink 1268, crate 527, fog 784).

### E20 · 3 fps overview sheets (viewed)
- `ffmpeg -nostdin -v error -y -i "$V" -an -vf "fps=3,drawtext=text='%{n} t=%{pts\:hms}':x=8:y=8:fontsize=60:fontcolor=yellow:box=1:boxcolor=black@0.7,scale=200:-2,tile=8x5:padding=4" $R/private/sheet_%02d.png` (drawtext added so times can be cited; sheet t = output time ≈ pts − 0.033).
- 4 sheets opened. Captions on every tile; set text visible (sign, shop signs, blueprint, price tags); day–night colour change 0:19.0–0:20.3.

### E21 · Shot 1 continuity, every 1–3 frames (viewed)
- Sheets made with `mk(){ … select='between(n\,$a\,$b)*not(mod(n-$a\,$step))',scale=150:-2,tile=10x6 … $R/private/win_$name.png; }` (drawtext `%{n}` before select = source frame).
- `win_M` (f0–177 step 3), `win_A` (f170–229), `win_N` (f230–348 step 2) opened: one continuous take — stall action, truck to sign (f190–215), counter flips 099→100 (f236–242), pull back and crane up reveal a bridge, river and armies (f259–300), tilt to top-down (f300–358). Spear burst icon f50–60; shield flash f120–132; glint on bridge f322–336. No cut.

### E22 · Dissolve D1 and crane down (viewed)
- `win_B` (f345–404) and `win_K` (f380–498 step 2) opened. Ghosted overlap f357–360 (aerial river → top-down field). f360–398 crane down from top-down to ground level; f398–498 slow orbit/truck to a centred, symmetric frame. Sparkles on formations; spear tip and shield glow f424–492.

### E23 · Time-lapse, crane up, dissolve D2 (viewed)
- `win_C` (f600–658 step 2), `win_L` (f640–758 step 2), `win_D` (f690–749) opened. Night→dawn f600–608; crane up/pull back f632–712 to an aerial of converging formations with god rays and twin glints; ghosted overlap f714–719 (field → tent).

### E24 · Push-through transition (viewed)
- `win_E` (f740–799), `strip_tentwipe.png` (f766, 769, 772, 774, 776, 778 at 330 px) and `crop_tentwipe_full.png` (f773, f775 full res, top 700 px) opened.
- Camera pushes past the king and through the tent; the purple tent wall breaks into hard-edged rectangular blocks (straight vertical/horizontal edges, staircase steps) that reveal the night exterior; the messenger stays in frame throughout. No edit; scene changes in camera.

### E25 · Exterior, hard cut, shop, dimming, D3 (viewed)
- `win_O` (f800–977 step 3) and `win_F` (f968–1027) opened. f839→f840 hard cut (exterior → shop interior with SPEARS / SHIELDS signs). Light dims to blue f978–990. Ghosted overlap f992–996 (shop → blueprint). Blueprint bottom reads a title, a byline and a scale (cropped by the frame edge).

### E26 · Blueprint, tear, D4, arc, impact (viewed)
- `win_P` (f1027–1117 step 2), `win_G` (f1118–1177) and `strip_swing.png` (f1148, 1152, 1155, 1157, 1158, 1161 at 330 px) opened.
- Light-pen spark draws outlines f1010–1080; label cards pop f~1021 and f~1079; red stamp f~1101; crack f1113, tear/part f1121–1140; ghosted overlap f1141–1146 (→ forge close-up). f1148–1165 fast arc: the 3D anvil turns from side view to front view in perspective while the smith stays camera-facing; tongs replaced by a hammer between f1157 and f1161. f1169–1180 white flash ring, radial sparks, glowing shield appears.

### E27 · D5, truck, D6, sign flip (viewed)
- `win_H` (f1205–1264) and `win_J` (f1290–1349) opened. Price tags drop f1206–1210; ghosted overlap f1221–1226 (smith → king close-up with nest, sweat); f1244–1262 truck right to the shield-bearer; ghosted overlap f1301–1305 (→ sign); board and counter flip f1325–1333; glint f1334–1338; hold to f1349.

### E28 · Dissolve lengths (blend weight)
- Python on `private/g270.raw` (gray 270×480 from `ffmpeg … -vf scale=270:480 -fps_mode passthrough -pix_fmt gray -f rawvideo`): α(n) = ⟨F(n)−B, A−B⟩/⟨A−B, A−B⟩ with A, B = frames just outside each window.
- Ramps 0.9→0.1: D1 f355–361 (mid 359, 0:12.0); D2 f713–720 (mid 717, 0:23.9); D3 f991–997 (mid 993, 0:33.1); D4 f1140–1149 (mid 1144, 0:38.2); D5 f1220–1226 (mid 1223, 0:40.8); D6 f1300–1306 (mid 1303, 0:43.5). Each about 7–9 frames (0.23–0.30 s).

### E29 · Shot statistics
- `scripts/write_tables.py` → `data/shots.csv`, `data/beats.csv`.
- Edit shots (8): `median 4.57 mean 5.62 min 1.57 max 11.97; in 1.5–3.0 s: 3/8 = 38%`. Lengths 11.97, 11.93, 4.10, 5.10, 5.03, 2.63, 2.67, 1.57 s.
- With the in-camera scene change as a boundary (9): `median 2.67 mean 5.00; 5/9 = 56%`.
- Camera beats (24): `median 1.37 mean 1.88 min 0.47 max 6.33; 5/24 = 21%`.
- Transition mid-times 12.00, 23.93, 28.03, 33.13, 38.17, 40.80, 43.47 s. Distance to nearest multiple: of 4 s → 0.00, 0.07, 0.03, 1.13, 1.83, 0.80, 0.53; of 5 s → 2.00, 1.07, 1.97, 1.87, 1.83, 0.80, 1.53; of 8 s → 4.00, 0.07, 3.97, 1.13, 1.83, 0.80, 3.47; of 10 s → 2.00, 3.93, 1.97, 3.13, 1.83, 0.80, 3.47; of 12 s → 0.00, 0.07, 4.03, 2.87, 2.17, 4.80, 4.53.
- Transitions per 10 s window [0–10, 10–20, 20–30, 30–40, 40–45.1]: `[0, 1, 2, 2, 2]` (+ in-camera scene change at 25.80 s).

### E30 · Optical flow per beat (camera labels, shake)
- `scripts/flow.py` (OpenCV Farneback on gray 270×480, caption band masked; per frame: median dx/dy, mean radial, mean rotation, residual std after a similarity fit) → `private/flow.npy`; per-beat table in `data/beats.csv`.
- From `data/beats.csv` (px/frame at 270 px width): 1b truck dx +7.70, resid 3.74; 1d pull back radial −2.083; 2a crane radial +3.262, 2b crane resid 5.11; 2d static mag 0.10; 3b push-through radial +2.438; 4 static/slow push mag 0.20; 6a arc radial −3.051, resid 3.01; 7b truck rot 1.814, resid 2.03. Static beats resid 0.17–0.33.
- Shake (std of dx/dy minus 5-frame mean): max 0.418 (2b crane), 0.346 (6b impact), all others ≤ 0.29; static beats 0.000–0.048.

### E31 · Parallax by height band
- `scripts/bands.py` (median flow in 6 horizontal bands).
- `1b truck top0-15 dx=0.00 · 15-30 dx=0.82 · 30-45 dx=9.25 · 45-60 dx=11.05 · 78-90 dx=14.46 · 90-100 dx=5.87`; `7b pan top0-15 dx=0.00 · 45-60 dx=-1.81 · 78-90 dx=-7.32 · 90-100 dx=-8.90`; `2c orbit` all bands |dx| ≤ 0.28.

### E32 · Colour per shot, palette, glow
- `scripts/colour.py` (signalstats YAVG/SATAVG/HUEMED means per shot; PIL `quantize(6)` on mid-shot frames `private/mid/n*.png`; glow = share of luma Y>235 in `private/yuv360.raw`, caption band excluded) → `data/colour.csv`.
- YAVG 70.0–154.6 (shop darkest), SATAVG 18.5–33.7 (whole video 26.0), HUEMED 128–291. Glow share 0.06–0.34 % per shot; whole video 0.15 %.
- Palettes e.g. shot 3 `#ad8cb5 #886a97 #323256 #634d78 #4b4574 #d0b4cf` (purple night); shot 5 `#0d2e76 #2a55a9 …` (blueprint blue); shot 6 `#331518 #642a1a #c86b3c #b94e1d …` (forge orange).

### E33 · Hue shares (main + contrast colour test)
- Python on `private/small_rgb.raw` (180×320 RGB), every 3rd frame, OpenCV HSV, S>0.4 and V>0.3.
- `shot red% teal% blue% orange% green% purple%` → 1: 5.5 3.9 12.3 9.4 3.6 0.0 · 2: 1.3 0.5 4.6 22.4 7.4 0.1 · 3: 5.6 0.4 26.8 15.7 0.0 6.2 · 4: 4.3 0.6 12.0 9.6 0.0 3.2 · 5: 1.8 0.0 42.0 20.1 0.0 0.3 · 6: 4.6 0.0 0.3 50.2 0.0 0.1 · 7: 3.1 2.7 6.8 17.3 1.6 0.0 · 8: 1.1 1.2 0.0 24.9 2.5 0.0.

### E34 · Depth of field
- `scripts/tests.py` (Laplacian variance of fixed crops).
- `blueprint n1068 fg lapvar 928.7 bg lapvar 3.0`; `field n537 king vs far horizon fg 1455.6 bg 1665.9`; shop n916 bg crop is a flat dark ceiling (2.7) → inconclusive.

### E35 · Crop-box picker (viewed)
- `private/grid_pick.png` (15 frames with a 90×160 px grid) opened to place character crops. Support only.

### E36 · Character crop sheets (viewed)
- Python/PIL crops of full-res frames (`private/frames/nNNNN.png`, extracted with `ffmpeg -vf "select='eq(n\,N)+…'" -fps_mode passthrough -frame_pts 1`, renamed to 0-based n), each crop scaled to 640 px tall.
- `cast_king.png` (n30, n60, n420, n735, n1235), `cast_smith.png` (n30, n880, n1150, n1200, n1320), `cast_shield.png` (n110, n470, n1290), `cast_minor.png` (elder n230; red messenger n735, n880; teal messenger n880, n945) opened.
- King: 5-point gold crown with pearl tips in all crops; goatee; red robe and darker cape; robe lines simpler in the 0:14.0 long shot. Smith: handlebar mustache, apron with pockets and dashed stitching; nightcap only at night. Shield-bearer: silver 3-dome crown-helmet, flat white beard, teal robe, gold-rimmed shield. All have dark ink outlines plus a thin light outer rim. Cast tinted by scene light (night purple, candle and forge orange).

### E37 · Sampled hex colours and ink
- PIL 7×7 medians at fixed points; ink = median RGB of crop pixels with Y<50.
- `king n30 head #fff8f1 crown #e7b232 robe #ec4c3a cape #ae5352` · `smith n30 head #fff6f2 apron #d08439 mustache #725c4c` · `shield n110 head #faf3ec helmet #b5bac5 beard #ede8e3 robe #199b9d` · `elder n230 beard #f8f3f2 robe #97724a` (head sample hit an outline).
- Ink: king #3e2213 (n30) / #372025 (n1235); smith #2d1f05 (n30) / #271623 (n880, night); shield #2d2930 / #25272f; elder #392116.

### E38 · Mouth sheet, dialogue scene (viewed)
- `ffmpeg -nostdin -v error -y -i "$V" -an -vf "select='between(n\,840\,995)*not(mod(n\,3))',crop=670:180:30:560,drawtext=…,scale=450:-2,tile=4x13:padding=3" … $R/private/lips_shop.png` (label k → source frame 840+3k).
- Messengers hold one open toothy grimace k7–k14 (f861–882) during their quoted question; the smith switches among ~3 mouth shapes (closed under mustache, toothy, open smile) about 5 times over k33–k45 (f939–975) during his quoted answer, and also grins during narration; surprised ring eyes k2–k6 (f846–858).

### E39 · Caption geometry and coverage
- `scripts/captions.py` on `private/yuv360.raw` (white Y>222 pixels within 2 px of dark Y<45 pixels in the band y=0.60–0.78).
- `frames with caption: 1346/1350 (99.7%)`, first f0, last f1345; `caption centre x median 0.499, centre y median 0.702 [p5 0.662 p95 0.720]`; text block height 0.033 of frame (incl. stroke); width median 0.253, max 0.953.

### E40 · Caption card timing
- `scripts/captions2.py` (card change = XOR/union of the caption mask > 0.6, changes within 2 f merged) → `data/caption_cards.csv`.
- `125 cards; median 0.33 mean 0.36 p10 0.17 p90 0.57 max 0.83 s`; cards per 10 s `[28, 27, 27, 26, 17]`. First boundaries 3, 19, 29, 42, 45, 50, 60, 76, 89, 98 … match card changes seen in E21.

### E41 · Set lettering at full res + background a/a+30 (viewed)
- `crop_lettering.png` (n1110 blueprint, n1215 price tags, n735 map, n800 shop front) and `cmp_bg_a_a30.png` (n850 vs n880 shop signs; n1050 vs n1080 blueprint and forge; n1320 vs n1349 sign) opened.
- Correct, crisp text: PIERCES: ANYTHING; PIERCED BY: NOTHING; IMPOSSIBLE (stamp); DETAIL A (2:1); 180; Ø 760; 2100; FRONT VIEW; THE BORDER; PLAIN OLD IRON $1; BLACKSMITH; SPEARS; SHIELDS; YEARS AT WAR; DAYS OF PEACE; 100 / 001. a vs a+30: identical letterforms and crest; forge behind blueprint is defocused; no texture boil.

### E42 · Set reuse, 0:08.4 vs 0:44.0 (viewed)
- `cmp_sign_reuse.png` (n250 and n1320 full frames side by side, scaled to 1125 px) opened.
- Same sign, same three helmets with red/yellow/white flowers in the same places, same tally-mark groups on the wall, same diagonal crack in a floor tile, same lamp post and castles. Changes: sky blue → pink dusk, elder → smith with money bag, camera slightly closer.

### E43 · Formations and camera-facing figures (viewed)
- `cmp_formation_billboard.png` (n365 crop 0,150–360,550 ×2; n378 crop 150,600–570,1000) opened.
- Formation = regular lattice of identical small units with flags interspersed. At n378 (camera looking steeply down) the king, the shield-bearer and the soldiers are drawn upright and facing the camera.

### E44 · Feet and shadows (viewed)
- `crop_feet_shadows.png` (n30, n230, n470, n1320, n150 lower crops) opened. Long diagonal shadows of props and poles; whether the cast casts shadows is unclear. Inconclusive.

### E45 · Repeated frames
- `ffmpeg -nostdin -i "$V" -an -vf mpdecimate,showinfo -f null - 2>&1 | grep -c pts_time` → `1348` of 1350; dropped frames `[1348, 1349]` (the last two).

### E46 · On-2s / hold pattern
- Python on `private/small_rgb.raw`: per-frame mean |ΔRGB| in cast boxes; '.' = <0.8, '#' = change; alternation = share of adjacent flips.
- `shield-bearer 7c alternation 0.06`, `elder 1c 0.10`, `sign board 1c 0.15`, `king 2d 0.05`, `shield 2d 0.08` → no regular 2s/3s stepping.

### E47 · Background temporal noise (no-cast crops)
- Inline Python (same run that built `cmp_bg_a_a30.png`) on `g270.raw`: mean |F(n)−F(n−1)| and median/p95 of |F(n)−(F(n−1)+F(n+1))/2|.
- `1c castles/sky 0.22 | 0.10 0.38` · `2d sky 0.60 | 0.07 1.47` · `3a top drape 0.58 | 0.32 0.99` · `4 SPEARS/SHIELDS banner 1.04 | 0.43 0.69` · `5a blueprint title 4.78 | 3.16 6.04` (animated light-pen/labels and fine text under a push) · `8 sky/castles 0.96 | 0.41 1.86`.

### E48 · Consecutive-frame SSIM and seam probes
- `scripts/tests.py` (skimage SSIM on gray 270×480).
- `SSIM consec median 0.875`; local dips (> 0.08 below the 31-frame median) at f54, 126, 162, 237, 525, 528, 572, 1124, 1176–1180 (all visible VFX/animation events) and f716, 840, 992, 1148 (known transitions).
- Probes at multiples of 4/5/8/10/12 s (f120, 150, 240, 300, 360, 450, 480, 600, 720, 750, 840, 900, 960, 1050, 1080, 1200, 1320): dip below local median ≤ 0.10 everywhere except f840 (min 0.340 vs local 0.983 = the hard cut). f240's 0.098 is the counter flip. Dissolves are gradual and do not dip. No hidden seams.

### E49 · True resolution (optional)
- `scripts/tests.py`: INTER_AREA ½ downscale → bicubic upscale → PSNR on 10 mid-shot frames.
- `28.89 32.45 36.02 32.64 30.24 29.95 32.08 32.91 33.90 29.86 dB, median 32.27` (< 40 dB heuristic → not upscaled from half resolution).

### E50 · Outline width vs size (optional, inconclusive)
- Python connected-component head boxes + dark-run widths along a row: `king n30 w=135 ink 11/4 px; king n420 w=105 ink 5/7; king n1235 w=240 ink 7/15; shield n110 w=170 ink 3/8; shield n1290 w=221 ink 4/4`. Rows cross facial features; too noisy to decide screen-space vs baked ink. Not used as evidence.

### E51 · Exact holds in a static beat
- Python on `g270.raw`, f501–600 (camera static, flow mag 0.10): runs of frames with mean |Δ| < 0.6 in fixed boxes.
- `king 2d: held 42%, runs ≥5f [5, 28], longest 28 f (0.93 s)`; `shield-bearer 2d: runs [6, 5, 15]`; `sky strip: runs [17, 32, 6]`.

### E52 · Watermark / static overlay
- Python per-pixel temporal std of luma over all 1350 frames (`private/yuv360.raw`).
- `global per-pixel temporal std: median 47.2, min 23.3`; `pixels with temporal std<8: 0 of 230400`; corners min std 34.5–48.0 → no persistent logo, watermark or title overlay.

## Steps 6–7 · sound, narration, structure · E100–E122

*Notes from part file `data/evidence-audio.md` (merged and deleted):*
> `R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4`.
> Python scripts used below are kept in `private/audio_scripts/` (not in git).
> Venvs (scratchpad, not durable): `asr` = faster-whisper 1.x; `lr` = librosa 1.1.0; `dm` = torch 2.16.0+cpu, torchaudio 2.11.1+cpu, demucs 4.1.0.
> Frame times: t = 0.033 + n/30 s (ffprobe first pts 0.033008, last 44.999674, 1,350 frames). Note: ffmpeg `drawtext %{pts}` labels on the sheets read 2.000 s high (n0 shows "t2.033"); times below use n, not that label.
> Narration is paraphrased; at most two short lines are quoted anywhere.

### E100 · Audio extraction and model host
- `ffmpeg -nostdin -v error -y -i "$V" -vn -ac 1 -ar 16000 $R/private/voice16k.wav` → 1,442,316 bytes; sha256 e700043a8cc1499f…
- `curl -s -o /dev/null -w '%{http_code}\n' -m 15 https://huggingface.co/api/models/Systran/faster-whisper-medium.en` → `200`

### E101 · Transcript, faster-whisper medium.en
- `asr/bin/python -I asr_medium.py $R/private/voice16k.wav medium.en $R/private/words.json` (WAV read with `wave` into float32 numpy; `WhisperModel("medium.en", device="cpu", compute_type="int8")`, `transcribe(array, language="en", word_timestamps=True, vad_filter=True, beam_size=5)`).
- Output: `model medium.en load_s 18.9 transcribe_s 33.3 segments 16 words 165`; wall 53 s incl. download.
- Mean word probability 0.975, min 0.537. Below 0.6: first word at 0.00 s (p 0.599); the number word at 20.42 s (p 0.537). The burned-in caption at frame 615 (20.53 s) shows that number as "10,000" (E118), so the transcript word is right.

### E102 · Cross-check, small.en
- Same script with `small.en` → `$R/private/words_small.json`: `segments 12 words 165`.
- `difflib.SequenceMatcher` on normalized words (pacing.py) → `seq-ratio 0.9879 diff-ops 1`; the only difference is the 20.42 s number written as digits.

### E103 · Pacing from word timestamps
- `lr/bin/python -I pacing.py $R 45.033 45.103`
- `first word start 0.0 last word end 44.86 picture end 45.033 tail after last word 0.173 container end 45.103`
- `wps over picture 3.664 wpm(picture) 219.8`; articulation rate excl. pauses >250 ms 3.84 wps; approx. 219 syllables, 4.88 syl/s.
- `words per 10 s window (by start): 0-10: 39, 10-20: 38, 20-30: 35, 30-40: 34, 40-50: 19` (last window is 5.03 s → 37.8 per 10 s).
- `words per 5 s: 19, 20, 20, 18, 16, 19, 16, 18, 19` → `data/audio_pacing.csv`.
- `gaps >250ms: 6` at 17.40 (400 ms), 24.18 (280), 28.94 (280), 31.20 (380), 33.28 (320), 37.74 (280); `max gap ms 400`, `median gap ms 0`, total 1.94 s.
- `sentences 11 lengths [23, 22, 24, 3, 16, 19, 10, 4, 16, 21, 7] mean 15.0 median 16`.
- Pronouns: "you" ×1 (inside "you see"), "he/his" ×3, no "I/we". Past-tense verbs dominate the story (sold, had, marched, moved, went, sent, gave, made, ended); present tense only in the explanation sentence.

### E104 · Integrated loudness
- `ffmpeg -nostdin -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | tail -12`
- `I: -15.1 LUFS` · `LRA: 2.3 LU` (low −16.1, high −13.8) · `True peak: Peak: -3.1 dBFS`

### E105 · Silence detection
- `ffmpeg … -af silencedetect=noise=-35dB:d=0.25 …| grep silence_` → no output (0 events). Same with −45, −40, −30 dB at d=0.15 → 0 events.
- At `noise=-25dB:d=0.15` → 9 dips of 0.157–0.207 s (8.77, 16.94, 23.61, 24.24, 27.88, 29.03, 30.00, 31.20, 32.78 s).

### E106 · Spectrogram [V]
- `ffmpeg -nostdin -v error -y -i "$V" -lavfi showspectrumpic=s=1600x512:legend=1 $R/private/spectrum.png` (1882×640), opened.
- Energy is continuous over 0:00.0–0:45.1 with no full-band gap; content stops near 16 kHz (encoder low-pass); faint horizontal tonal lines (sustained notes) run under the speech formants.

### E107 · Stereo image
- `ffmpeg … -af "aphasemeter=video=0,ametadata=print:key=lavfi.aphasemeter.phase:file=$R/private/phase.txt"` → `phase mean 0.867517 min 0.004938 n 1941`
- `ffmpeg … -af "pan=mono|c0=0.5*c0-0.5*c1,ebur128"` → side channel `I: -45.0 LUFS` (30 LU below the mix).
- `astats` overall → `Peak level dB: -3.07`, `RMS level dB: -17.91`.

### E108 · Stem separation (demucs htdemucs, CPU)
- `ffmpeg -nostdin -v error -y -i "$V" -vn -c:a pcm_s16le $R/private/stereo44k.wav`
- `dm/bin/python -I sep.py $R/private/stereo44k.wav $R/private/demucs` → `sources ['drums', 'bass', 'other', 'vocals'] sr 44100 sep_s 23.2`. Model downloaded from dl.fbaipublicfiles.com (HTTP 200).
- Per stem, `ffmpeg -i stem_X.wav -af ebur128=peak=true`: vocals `I -15.2 LUFS, LRA 2.2, peak -4.0`; accomp (drums+bass+other) `I -33.8, LRA 9.4, peak -6.8`; drums `I -31.8, LRA 23.1, peak -7.2`; bass `I -43.5, LRA 19.9`; other `I -38.1, LRA 5.0`.

### E109 · Tempo, onsets, pulse
- `lr/bin/python -I music.py $R`
- `[mix] beat_track tempo 129.2 BPM … tempogram top [129.2 123. 198.8]`; `[accomp] 136.0 BPM … top [136. 198.8 143.6]`; `[drums] 136.0 BPM … top [143.6 136. 63.]`
- Onsets: mix 245 (5.44/s), accomp 135 (3.00/s), drums 91 (2.02/s).
- Pulse clarity (max normalized onset autocorrelation, lags 0.3–1.5 s): accomp 0.069, drums 0.096, mix 0.074 → weak, no steady beat.

### E110 · Music bed and ducking
- Same run. Speech mask = word spans ±30 ms; gaps = 3.09 s.
- `[accomp] RMS dBFS median: in-speech -40.7, in gaps -39.6 … Δ(gap-speech) +1.2 dB`; other +1.9 dB; bass +2.5 dB; drums −2.5 dB; vocals −17.1 dB.
- `accomp RMS per 5 s (dBFS): [-38.5, -39.9, -41.4, -43.1, -40.7, -41.9, -41.4, -38.9, -40.7]`
- `corr(vocal env, accomp env) smoothed 300 ms: +0.018`

### E111 · Transients and SFX candidates
- Same run. `[drums] top transients`: 0.53, 2.58, 3.04, 4.23, 7.96, 16.76, 18.69, 22.85, 25.70, 28.05, 34.16, 39.66, 40.29, 44.33 s (strongest 0.53 = 23.1, 4.23 = 19.5, 44.33 = 18.4).
- `[accomp] top transients`: 0.09, 0.53, 2.58, 3.04, 4.23, 18.69, 22.85, 25.70, 34.16, 37.04, 40.57, 43.26, 44.35 s.
- Drums stem above −35 dBFS: 0.46–0.67 (−20.6), 1.76–1.95 (−21.8), 2.55–2.67, 3.00–3.41, 4.18–4.32 (−25.8), 5.06–5.55 (−21.4), 12.28–12.86 (−24.9), 18.69, 37.64–37.83, 39.06 s. Nothing else above −35 dBFS.
- Matched to frames in `data/audio_events.csv` (E118).

### E112 · Cuts vs audio onsets
- Cut candidates: `data/cands.txt` (23 frames, written by the Step 3 agent, not yet classified). `lr/bin/python -I beats.py $R` → `data/audio_cut_onsets.csv`.
- Within ±2 frames: accomp onsets 15/23 (Poisson chance at 3.00 onsets/s ≈ 39%); drums onsets 10/23 (chance at 2.02/s ≈ 29%).
- The detector-certain hard cut at frame 840 (28.033 s): nearest drums onset 28.050 s (+0.5 frame), accomp 28.003 s (−0.9 frame).

### E113 · Pitch and breath signals (vocal stem)
- `lr/bin/python -I voice.py $R` (librosa `pyin`, fmin 60, fmax 400, 16 kHz, hop 10 ms)
- `F0 median 175.7 Hz, p5 115.2, p95 298.9, range p5-p95 16.5 semitones`; `F0 sd 5.11 semitones`; voiced 68% of frames.
- Per-sentence F0 medians 126–241 Hz (highest 18.70–23.54 s, 241 Hz; lowest the final sentence, 126 Hz).
- A three-times-repeated two-word phrase: durations 0.40/0.40/0.46 s; F0 194/180/168 Hz (not identical).
- 15 inter-word gaps >150 ms: spectral flatness 0.002–0.042 in 14; one gap (8.66–8.84 s) 0.126 with a −20.7 dBFS peak.

### E114 · Voice-stem pauses and quoted lines
- `lr/bin/python -I pauses.py $R`
- `vocal stem RMS p90 -14.3 dBFS`; `quiet runs >=250 ms below p90-30 dB (-44.3 dBFS): 0`; same at p90−35 dB: 0.
- `first vocal frame above threshold 0.110s, last 44.950s` (0.100/44.970 at −35 dB).
- Quoted question (4 words, 27.88–28.94 s): `F0 med 302.4 Hz (p10 179, p90 334); preceding 6 narration words F0 med 153.8 Hz`. Quoted answer (4 words, 31.58–32.76 s): `F0 med 142.7 Hz … preceding 136.3 Hz`.
- `F0 histogram: 60:12, 90:213, 120:619, 150:763, 180:422, 210:393, 240:282, 270:198, 300:143, 350:7`

### E115 · Short-term loudness and track edges
- `ffmpeg … -af "ebur128=metadata=1,ametadata=print:key=lavfi.r128.S:file=$R/private/r128_S.txt"`, averaged per 5 s (t ≥ 3 s): −14.0, −14.1, −14.8, −15.0, −14.8, −15.5, −16.2, −15.5, −15.5 LUFS.
- First 0.1 s `astats`: `Peak -21.3 dB, RMS -38.1 dB`. From 44.95 s to the end: `Peak -20.9 dB, RMS -36.8 dB` (no silent head or tail).

### E116 · Hook frames [V]
- `ffmpeg -nostdin -v error -y -i "$V" -an -vf "drawtext=text='n%{n} t%{pts\:flt\:2}':…,select='lte(n\,90)*not(mod(n\,15))',scale=270:-2,tile=7x1:padding=4" … $R/private/audio_frames/hook_0-3s.png` (1914×480), opened.
- 0:00.0 (n0): the maker in an apron stands behind an anvil on a stump between a red-robed crowned ruler holding a long spear (left) and a teal-caped ruler with a round shield (right). Red and teal banners, castle backdrop, and a split red/teal floor emblem in the foreground. Caption: one white bold word with a dark outline, about 70% down the frame.
- By 0:02.0 (n60) the spear tip strikes the anvil with a white spark burst; 0:02.5 (n75) a glint on the anvil. The camera pushes in throughout.
- `signalstats` YDIF, frames 1–11: 2.88–4.53 (picture moving from the second frame).

### E117 · Ending frames [V]
- Same recipe with `select='(gte(n\,1290)*not(mod(n\,10)))+eq(n\,1349)'` → `private/audio_frames/end_43-45s.png`, plus a counter crop `select='gte(n\,1305)*not(mod(n-1305\,3))+eq(n\,1349)',crop=720:640:0:100` → `private/audio_frames/end_counter.png`. Both opened.
- 0:43.0–0:43.4 (n1290–1300): the shield ruler sweats, armies behind. Dissolve near n1305 (0:43.5) into a wooden sign board.
- 0:43.6–0:44.2: the board's header reads YEARS AT WAR with a flip counter at 100. About n1326–1332 (0:44.2–0:44.4) the header flips to a green DAYS OF PEACE and the counter to 000, then 001. 001 holds from about n1335 (0:44.5) to the last frame n1349 (0:45.0), about 0.5 s. The smiling maker stands beside the board with a coin. Helmets on the ground have flowers growing from them.
- YDIF over frames 1337–1349: 2.1–3.6 (still moving at the last frame).

### E118 · Frames at audio events [V]
- `L="15 55 76 90 126 158 374 383 560 615 622 685 770 840 1024 1130 1171 1216 1330"`; `select` on those n, `scale=270:-2,tile=7x3` → `private/audio_frames/sfx_moments.png` (1914×1448), opened.
- Visible events per frame are listed in `data/audio_events.csv`. Captions are synced to word onsets: n15 (0.53 s) shows the word spoken at 0.26–0.68 s; n615 shows "10,000" during the 20.42–21.16 s number; n1290 (43.03 s) shows a two-word card for words at 42.76–43.22 s; n1340 (44.70 s) shows the last word (44.60–44.86 s).
- Readable set text is present: a plan sheet with words (n1024), price tags (n1216), workshop signs (n840), and the end board (E117).

### E119 · Loop test
- `ffmpeg -i f0000.png -i f1349.png -lavfi ssim -f null -` → `All:0.423108`
- Controls: frames 0 vs 1 `All:0.941837`; frames 1348 vs 1349 `All:0.959720`.

### E120 · Claim checks (WebSearch, 18 Dec 2026, 3 searches)
- The spear-and-shield contradiction story is attributed to the Han Feizi (Han Fei, d. 233 BCE). It is the origin of the Chinese word for contradiction, 矛盾 máodùn ("spear-shield"). In that story a single vendor boasts about both and cannot answer a bystander. There are no two kings and no war. Via search: https://www.thechinastory.org/yearbooks/yearbook-2021-contradiction/forum-introduction/contradiction-and-the-stubborn-bystander/ ; https://chinesetexts.stanford.edu/8-han-feizi-%E9%9F%93%E9%9D%9E%E5%AD%90/ ; https://folklore.usc.edu/?p=5305
- Irresistible force paradox: the two definitions exclude each other, so both cannot exist at once. Via search: https://en.wikipedia.org/wiki/Irresistible_force_paradox
- No source found for a two-rulers / war-ending version: "The search didn't find a source matching the version you described."

### E121 · Beat map
- `lr/bin/python -I beats.py $R` → `data/audio_beats.csv`. Scale factor 45.033/60 = 0.7506. Beat boundaries are sentence boundaries from E103; the beat labels are an [I] reading of each sentence's function.
- Words per beat: HOOK 23, SETUP 46, TURN 19, DOUBTERS 19, ESCALATION 14, REVEAL 37, STING 7, FALSE WIN 0 (sum 165).
- Words inside each scaled v3 window: 11, 32, 24, 17, 33, 25, 23.

### E122 · clyde comparison values (doc reads)
- `grep -n 'LUFS' .claude/skills/clyde/references/three.md` → "typically −16 LUFS ±2 and up to −1 dBTP".
- `references/railroad-analysis.md` → "−14.2 LUFS integrated, 1.5 LU loudness range and approximately −2.1 dBTP"; "About 217 words in 65 seconds"; caption "approximately 70% down the frame".
- `references/ricksclips-v3.md` → seven beats (HOOK 0–4 … REVEAL + STING 52–60); VOICE "Present tense, casual, energetic male narrator, ~27 words per 10s clip (~160 per 60s)"; phase 1 asks for "true, little-known stories".
- `references/factual-shorts.md` §1 requires each candidate's "specific observation or event in a primary record"; §3 gives "Roughly 145–170 spoken words" for 65 s and an off-camera third-person narrator. SKILL.md line 42: "Keep invented stories clearly fictional."

## Step 8 · compare with clyde · E200–E222

*Notes from part file `data/evidence-compare.md` (merged and deleted):*
> Written by the Step 8 agent.
> Conventions: every Bash block starts with `R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4`. clyde paths are relative to `/home/user/gwyn-studio/.claude/skills/clyde` (BASE 82d876299d6d16749ec22bc20da4f9d196b6fea7, unmodified).
> Frame `n` is 0-based; its time is `t = 0.033 + n/30` s. Python: `/tmp/claude-0/s/567136151968/scratchpad/lr/bin/python -I` (librosa 1.1.0). Scripts: `/tmp/claude-0/s/567136151968/scratchpad/step8/` (copies in `$R/private/scripts/`).
> No narration text is quoted here. Only word times from `private/words.json` were used.

### E200 · Shot statistics recheck and sentence starts
- `python -I step8/edit_checks.py $R` (reads data/shots.csv, data/transitions.csv, private/words.json; a sentence starts after a word ending in . ? !)
- `shots 8 median 4.565 mean 5.62 min 1.57 max 11.97 in 1.5-3 s: 3 / 8`
- `sentence starts 11 [0.0, 6.26, 11.8, 17.08, 18.7, 23.74, 29.22, 31.58, 32.98, 38.02, 43.3]`
- Agrees with E29 and E103.

### E201 · Edit transitions land just after a phrase onset
- `python -I step8/phrase_onsets.py $R`. Phrase onsets = first word, every word after one ending in . ? ! , ; : or a quote mark, and every word starting with a quote mark (22 onsets). For each transition mid-time (data/transitions.csv) take the nearest onset.
- `D1 12.0 → 11.8 (−0.20) · D2 23.933 → 23.74 (−0.19) · C1 28.033 → 27.88 (−0.15) · D3 33.133 → 32.98 (−0.15) · D4 38.166 → 38.02 (−0.15) · D5 40.8 → 40.62 (−0.18) · D6 43.466 → 43.3 (−0.17) · P1 25.8 → 24.46 (−1.34)`
- Chance: `share of times with a phrase start 0.10–0.25 s earlier: 0.072; P(7/7 by chance) ~ 9.6e-09`.
- Result: all 7 edit transitions (6 dissolves + the hard cut) are centred 0.15–0.20 s (4.5–6 frames) after the start of a sentence, clause or quoted line. The in-camera push-through (P1) is not.

### E202 · Final edit transitions vs music and drum onsets
- `python -I step8/onsets_final.py $R` (librosa onset_detect on private/demucs/stem_accomp.wav and stem_drums.wav, hop 512, same settings as E109/E112; tolerance ±2 frames; transition time = 0.033 + mid_frame/30)
- `[accomp] onsets 135 (3.00/s) chance per edit ~50% · edit transitions (7, excl. P1) within ±2 f of an onset: 3/7`
- `[drums] onsets 91 (2.02/s) chance per edit ~34% · 2/7`
- Only the hard cut C1 (28.033 s) is within ±1 f of both (accomp −0.9 f, drums +0.5 f). Rerun of E112 on the final transition list, as E112 asked.

### E203 · Caption card lengths vs clyde's 10-frame phrase minimum
- `python -I step8/cards_rail_pace.py $R` over data/caption_cards.csv (frames = end_f − start_f + 1).
- `cards 125 median dur_s 0.333 frames median 10 · cards shorter than 10 frames: 54 / 125 (43%)`

### E204 · Railroad film edit segments (from clyde's own notes)
- Inputs: `references/railroad-analysis.md:43` "Short overlaps are visible near 11.7, 13.6, 26.3, 28.6, 31.3, 36.2, 48.0, 54.5, 59.5 and 63.0 seconds"; picture 65.17 s (line 33).
- Same script: `railroad segments [11.7, 1.9, 12.7, 2.3, 2.7, 4.9, 11.8, 6.5, 5.0, 3.5, 2.17] n 11 median 4.9 in 1.5-3 s 4`
- Approximate: the boundaries come from a prose note, not a detector.

### E205 · Pace and caption-position arithmetic
- Same script: `wps: this 3.66 railroad 3.33 v3 2.67 clyde factual 2.23 - 2.62` (165/45.033; 217/65.17; 160/60; 145/65–170/65).
- `caption y: clyde factual 0.6625 clyde default dock 0.724 railroad 0.7031` (636/960; 695/960; 900/1280). This video 0.70 (E39).

### E206 · v3 style bible rules
- `grep -n "^\*\*FORMAT\|^\*\*CHARACTERS\|^\*\*WORLDS\|^\*\*CAMERA\|^\*\*EDITING\|^\*\*ANIMATION\|^\*\*EFFECTS\|^\*\*TEXT\|^\*\*VOICE\|^| 0-4s\|^| 52-60s\|true, little-known" references/ricksclips-v3.md`
- `9:**FORMAT:** 9:16 vertical, 1080x1920, 30fps.` · `11:**CHARACTERS:** Flat 2D stick-figure … thick dark-brown ink outlines … ONE signature costume item` · `13:**WORLDS:** Glossy stylized 3D, game-engine look … or cel-shaded 3D with ink outlines. Highly saturated colors, one main color world per story plus one contrast color` · `15:**CAMERA:** Always moving. … whip pans, crash zooms` · `17:**EDITING:** Hard cut every 1.5-3 seconds (4-5 shots per 10-second clip).` · `19:**ANIMATION:** Snappy pose-to-pose … mouth moves only on quoted lines` · `21:**EFFECTS:** … impact cracks, rage color shifts … speed lines, screen shake …` · `23:**TEXT:** ABSOLUTELY NO captions …` · `31:| 0-4s | HOOK | One strange, paradoxical claim. |` · `37:| 52-60s | REVEAL + STING | … a hard cut on one dramatic image.` · `33:| 15-22s | DOUBTERS | Someone mocks the idea with one short quoted line. |` (E221) · `39:**VOICE:** Present tense, casual, energetic male narrator, ~27 words per 10s clip (~160 per 60s). Short punchy sentences. Second person ("you") or one named protagonist.` · `47:Suggest 10 true, little-known stories …`

### E207 · v3 checker enforcement
- `grep -n "length >= 1.5\|\[4,5\].includes\|!/\[\\\\d" scripts/check-prompts.mjs`
- `61: assert.ok([4,5].includes(c.shots.length) …` · `67: … length >= 1.5-1e-7 && length <= 3+1e-7, where + ' timing')` · `75: … !/[\d\[\]]/u.test(clean), 'Use plain spoken text with numbers spelled out')`
- Lines 47–48 also freeze `format`, `style_bible` and `text_restrictions` to the schema constants.

### E208 · v3 path writes prompts only
- `grep -n -o "This is a writing and prompt delivery format\|claim to have rendered a vertical film by writing prompts\|Its 65-second length, embedded text, transitions and rapid narration do not override the prompt contract" references/vertical-prompts.md`
- `7:This is a writing and prompt delivery format` · `7:claim to have rendered a vertical film by writing prompts` · `9:Its 65-second length, embedded text, transitions and rapid narration do not override the prompt contract`

### E209 · SKILL.md defaults
- `grep -n -o "Plan for 65 seconds within a 60–70 second range\|Default to 9:16, 720 × 1280, 30 fps\|For explicit fiction use 2:30\|Open on an action already underway\|Use Joel as third-person narrator\|recommend Eleven v3 or Eleven v4\|Return a verified H.264/AAC MP4\|identify the recording needed to continue\|Keep invented stories clearly fictional" SKILL.md; grep -n -o "1920 × 1080 H.264" SKILL.md; grep -n -o "landscape 24 fps studio" SKILL.md`
- `8:Plan for 65 seconds within a 60–70 second range` · `30:Default to 9:16, 720 × 1280, 30 fps` · `33:landscape 24 fps studio` · `42:For explicit fiction use 2:30` · `42:Keep invented stories clearly fictional` · `50:Use Joel as third-person narrator` · `52:Open on an action already underway` · `61:recommend Eleven v3 or Eleven v4` · `63:identify the recording needed to continue` · `71:Return a verified H.264/AAC MP4` · `127:1920 × 1080 H.264`

### E210 · world.md look, light and limits
- `grep -n -o "This is the default for every new Three.js film. Use the stylized railroad look only on request" references/world.md; grep -n -o "Move the sun only when time visibly passes in the story\|There is no volumetric fog and no depth of field\|\*\*One light.\*\* All shots share the sun, sky, exposure and fog unless the story changes them\|Use emissive materials with bloom and real .PointLight. or .SpotLight. practicals\|optional .grade. colour for shade or warm light\|Seeded, instanced placement" references/world.md`
- `3:This is the default for every new Three.js film. Use the stylized railroad look only on request` · `34:Move the sun only when time visibly passes in the story` · `82:Seeded, instanced placement` · `85:optional \`grade\` colour for shade or warm light` · `91:**One light.** All shots share the sun, sky, exposure and fog unless the story changes them` · `96:Use emissive materials with bloom and real \`PointLight\` or \`SpotLight\` practicals` · `127:There is no volumetric fog and no depth of field`

### E211 · three.md direction, captions and mix
- `grep -n -o "New films are photoreal\|stylized railroad look (painted sky, Lambert materials, halos and blob shadows from .world().)\|Use an on-screen mouth performance only for visible dialogue\|Favor short readable phrases, bold warm white with dark outline, at y 636 (about 66%) in factual mode\|duck the bed under speech before the final encode\|typically −16 LUFS ±2 and up to −1 dBTP\|Animate hats, sweat and steam as secondary reactions\|A fast camera orbit can lose part of a face" references/three.md; grep -n -o "Add new costumes and props for its world" references/three.md`
- `9:New films are photoreal` · `11:stylized railroad look (painted sky, Lambert materials, halos and blob shadows from \`world()\`)` · `13:Animate hats, sweat and steam as secondary reactions` · `13:Use an on-screen mouth performance only for visible dialogue` · `17:Add new costumes and props for its world` · `22:Favor short readable phrases, bold warm white with dark outline, at y 636 (about 66%) in factual mode` · `23:duck the bed under speech before the final encode` · `23:typically −16 LUFS ±2 and up to −1 dBTP` · `32:A fast camera orbit can lose part of a face`

### E212 · factual-shorts.md story, pace and sound
- `grep -n -o "locate the specific observation or event in a primary record\|Roughly 145–170 spoken words is a starting range for a 65-second read\|Read aloud and shorten before increasing pace\|Duck music under syllables\|Use separate named ElevenLabs takes for necessary dialogue\|Open on the odd action and a hint of the stakes\|Show the apparent winner using a fair comparison\|Leave space to hear and see it land" references/factual-shorts.md`
- `9:locate the specific observation or event in a primary record` · `19:Open on the odd action and a hint of the stakes` · `22:Show the apparent winner using a fair comparison` · `25:Leave space to hear and see it land` · `31:Roughly 145–170 spoken words is a starting range for a 65-second read` · `31:Read aloud and shorten before increasing pace` · `33:Use separate named ElevenLabs takes for necessary dialogue` · `54:Duck music under syllables`

### E213 · explainer-direction.md and direction.md
- `grep -n -o "Save a short dissolve for a jump of time or place\|Use one short sentence for the hook\|For a v3 prompt, use the strict no-text and hard-cut rules" references/explainer-direction.md; grep -n -o "lock proportions, face, line weight, costume, accent color" references/explainer-direction.md; grep -n -o "Each phrase must hold for at least ten frames" references/direction.md`
- `explainer-direction.md:22:Use one short sentence for the hook` · `:42:lock proportions, face, line weight, costume, accent color` · `:44:Save a short dissolve for a jump of time or place` · `:48:For a v3 prompt, use the strict no-text and hard-cut rules` · `direction.md:62:Each phrase must hold for at least ten frames` (classic `phraseStarts`)

### E214 · railroad-analysis.md comparison values
- `grep -n -o "Use a cool far plane and warmer working surface\|Repeat one costume shape and one color at every distance\|bright teal coat and cap\|A bright burst fills the picture near 64.3 s\|The camera swings round as he steps clear\|A literal loop is optional\|Keep CLYDE’s higher, interface-safe placement\|A low musical bed continues under much of the speech" references/railroad-analysis.md`; `grep -n -i "shake\|push through\|overlaps\|1,955\|217 words\|14.2 LUFS\|y = 900\|one to three\|purple\|sweat\|conceptual\|signal\|newspaper" references/railroad-analysis.md`
- `14:The camera swings round as he steps clear` · `17:bright teal coat and cap` · `17:Repeat one costume shape and one color at every distance` · `18:… face turns purple. Puffs appear beside his hat.` · `22:… a boarding sign …` (newspaper also line 6) · `29:A bright burst fills the picture near 64.3 s` · `33:1,955 decoded picture frames at 720 × 1280, 30 fps. Picture duration is 65.17 seconds` · `34:About 217 words in 65 seconds` · `35:A low musical bed continues under much of the speech` · `36:−14.2 LUFS integrated, 1.5 LU loudness range and approximately −2.1 dBTP` · `37:… approximately 70% down the frame. Many fragments span one to three words.` · `41:Use a cool far plane and warmer working surface` · `43:Short overlaps are visible near 11.7 … 63.0 seconds. The push through the carriage window …` · `45:A literal loop is optional`

### E215 · Renderer transitions
- `grep -n "delta < 6\|f - fadeFrame < 6" assets/three/src/film.js; grep -n "\['cut', 'dissolve'\]" assets/three/src/rules.js`
- `film.js:50: const needBlend = … sc.transitionIn === 'dissolve' && delta < 6` · `film.js:89: if (needBlend && f - fadeFrame < 6) {` · `rules.js:22: ['cut', 'dissolve'].includes(sc.transitionIn) &&` (a dissolve shot must last ≥ 7 frames, line 23)
- Result: two transition types; the dissolve is a fixed 6-frame blend.

### E216 · Renderer cast, VFX and captions
- `grep -n "^const K = \|let skin = color\|circle(0, 0, 73\|^function star\|^function sparks\|^function whoa\|^function steam\|  if (sweat) {\|q.y ?? scene.captionY ?? 695" assets/three/src/ink.js; grep -n "font-family" assets/three/index.html`
- `ink.js:6: const K = '#20192a'` (ink) · `242: let skin = color('#fffdf5', '#a649c0', flush)` (white head, purple flush) · `243: circle(0, 0, 73, …)` (round head) · `122: function star` · `127: function sparks` · `146: function whoa` · `155: function steam` · `318: if (sweat) {` · `512: group(270, q.y ?? scene.captionY ?? 695, s)` · `index.html:11: font-family: 'Nunito Sans'` (weight 900)
- No helper for a flash ring, stamp, pop-in label, drop-in tag, flip counter or paper tear (function list `grep -n "^function\|^export" assets/three/src/ink.js`).

### E217 · Renderer world look: no toon, outline or DOF pass
- `grep -rn -c "MeshToonMaterial\|OutlineEffect\|OutlinePass\|BokehPass\|DepthOfField" assets/three/src/` → 0 in all 15 files.
- `grep -n "UnrealBloomPass(" assets/three/src/photoreal.js` → `455: … new UnrealBloomPass(…)`. `world.js:233: new T.MeshLambertMaterial({ color: co, ...opt })` (stylized material). `world.js:358: export function world(dusk = false, fog = 0.007)` (two light presets: day, dusk).

### E218 · Cast in world and camera API
- `grep -n "new T.Sprite(m)\|export function camera\|^export function player" assets/three/src/world.js`
- `383: export function camera(pos, at, fov = 55, roll = 0)` · `452: export function player(id, scale = 1, ground = true, res = 640)` · `460: let spr = new T.Sprite(m)` (camera-facing sprite, blob `shadow()` under it).
- `grep -n -i -o "orbit\|crane\|dolly\|whip\|crash zoom\|truck\|handheld\|shake" -r assets/three/src/*.js` → no matches. Camera moves are free keyframes; there are no named move presets.

### E219 · 2D overlay layer order
- `grep -n "I.ink(c, f, film)\|fx.forEach((a) => a(c))\|c.drawImage(renderer.domElement" assets/three/src/film.js`
- `79: c.drawImage(renderer.domElement, 0, 0, w, h)` · `82: I.ink(c, f, film)` · `83: fx.forEach((a) => a(c))` → 2D ink and effects are drawn in screen space over the 3D frame, before captions.

### E220 · Audio sources in the Three.js path
- `grep -n -o "only sample audio is a locally synthesized click and chime" assets/three/README.md; grep -n -o "For a requested local voice use .af_heart.\|Use .am_michael. for a local male voice" references/generation.md`
- `README.md:5: only sample audio is a locally synthesized click and chime` · `generation.md:7: For a requested local voice use \`af_heart\`` · `generation.md:7: Use \`am_michael\` for a local male voice` (classic starter, `kokoro-js` 1.2.1 in assets/starter/package.json). No music or SFX library ships with either starter.

### E221 · Supplementary clyde quotes
- `grep -n -o "Use a clear voice, a low bed and brief synchronized accents" references/three.md; grep -n -o "accent actual contact" references/factual-shorts.md; grep -n -o "Give each idea a short title and three brief, visible beats" SKILL.md; grep -n -o "payoff and final hold" SKILL.md; grep -n "^| 15-22s\|^- CLIP 1\|^- CLIP 6" references/ricksclips-v3.md; grep -n -o "Rendering is deterministic" references/world.md; grep -n -o "Make movement a function of absolute frame" references/three.md`
- `three.md:23:Use a clear voice, a low bed and brief synchronized accents` · `factual-shorts.md:54:accent actual contact` · `SKILL.md:44:Give each idea a short title and three brief, visible beats` · `SKILL.md:52:payoff and final hold` · `ricksclips-v3.md:33:| 15-22s | DOUBTERS | Someone mocks the idea with one short quoted line. |` · `ricksclips-v3.md:53:- CLIP 1 (0-10s)` … `58:- CLIP 6 (50-60s)` · `world.md:113:Rendering is deterministic` · `three.md:36:Make movement a function of absolute frame`
- No rule in SKILL.md or references/ sets pose-hold or stepped timing for the inked cast (`grep -rn -i "pose-to-pose\|on twos\|on 2s\|hold.*frames" references/ SKILL.md` lists only `ricksclips-v3.md:19` and `:106` (the v3 ANIMATION rule and its schema copy) and `direction.md:62`, which is the caption phrase hold, not a pose rule).

### E222 · Railroad beat rows and mouth cue (clyde's notes)
- `grep -n "^| [0-9]" references/railroad-analysis.md | cut -c1-34; grep -n -o "Establish who speaks with a clear pose and mouth cue\|The voice hurries through the race" references/railroad-analysis.md`
- Rows at lines 14–29: `0.0–3.3 s` (hook) · `13.6–18.0 s` and `18.0–21.5 s` (inspection, quoted objection) · `21.5–26.3 s` (rival's advantage) · `36.2–38.5 s` (new condition) · `48.0–54.5 s` (warning elsewhere) · `59.5–63.0 s`, `63.0–65.2 s` (failure, burst, witnesses). Beat labels are this agent's reading of the row text [I] Med.
- `19:Establish who speaks with a clear pose and mouth cue` · `34:The voice hurries through the race`

## Step 9 research · three look (stylized world, camera, dissolves, crowds, cartoon VFX) · E300–E324

*Notes from part file `data/evidence-research-three-look.md` (merged and deleted):*
> Written by the Step 9 "three-look" research agent on 18 Dec 2026.
> Conventions: every Bash block starts with `R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4`. clyde paths are relative to `/home/user/gwyn-studio/.claude/skills/clyde` (BASE 82d876299d6d16749ec22bc20da4f9d196b6fea7, unmodified). SP=`/tmp/claude-0/s/567136151968/scratchpad/spike-three-look` is a scratch copy of `assets/three` (made with tar, `npm ci`); nothing was installed in the skill.
> No narration is quoted here. No frames were opened by this agent.
> Repo command: `gh api -X GET search/repositories -f q='repo:OWNER/NAME' --jq '.items[]|[.full_name,(.license.spdx_id//"none"),.archived,.pushed_at,.stargazers_count]|@tsv'` · tags: `git ls-remote --tags --refs --sort=-v:refname https://github.com/OWNER/NAME | head -3` · files: `curl -s https://raw.githubusercontent.com/OWNER/NAME/HEAD/{README.md,LICENSE,package.json}` (saved under `$SP/raw/`) · npm: `npm view PKG version license peerDependencies engines time.modified --json`.

### E300 · three r180 is the installed pin; built-in toon, outline, bloom, DOF, transition and god-ray modules exist
- `cd $SP/three && grep -n '"node_modules/three"' -A4 package-lock.json && npm ci` → `"version": "0.180.0" … "license": "MIT"` · `added 88 packages in 2s`
- `cd node_modules/three && node -p "require('./package.json').version+' '+require('./package.json').license"` → `0.180.0 MIT`
- `grep -c "class MeshToonMaterial" build/three.core.js` → `1`; `grep -n gradientMap src/materials/MeshToonMaterial.js` → `65: this.gradientMap = null;`
- `for f in …; do test -f examples/jsm/$f && wc -l …` →
  `effects/OutlineEffect.js 489 · postprocessing/OutlinePass.js 776 · postprocessing/UnrealBloomPass.js 492 · postprocessing/BokehPass.js 218 · shaders/BokehShader.js 151 · postprocessing/ShaderPass.js 135 · shaders/SobelOperatorShader.js 98 · shaders/ToonShader.js 349 · postprocessing/RenderTransitionPass.js 267 · shaders/GodRaysShader.js 333 · postprocessing/AfterimagePass.js 185 · postprocessing/HalftonePass.js 134 · postprocessing/RenderPixelatedPass.js 314 · postprocessing/SMAAPass.js 230 · shaders/FXAAShader.js 298 · objects/Lensflare.js 489 · utils/BufferGeometryUtils.js 1435`
- Core classes present: `src/objects/InstancedMesh.js:28 class InstancedMesh` · `src/objects/BatchedMesh.js:182 class BatchedMesh` · `src/extras/curves/CatmullRomCurve3.js:109 class CatmullRomCurve3`.
- `ls examples/jsm/tsl/display/` lists `OutlineNode.js, DepthOfFieldNode.js, TransitionNode.js, BloomNode.js, SobelOperatorNode.js` — these are TSL nodes for `WebGPURenderer`, not usable by clyde's `WebGLRenderer`.

### E301 · OutlineEffect works with WebGLRenderer, outlines Mesh only (not Sprite), and exposes renderOutline()
- `sed -n 1,80p examples/jsm/effects/OutlineEffect.js` → `An outline effect for toon shaders. Note that this class can only be used with {@link WebGLRenderer}. When using {@link WebGPURenderer}, use {@link ToonOutlinePassNode}.`
- `grep -n "isMesh\|function isCompatible\|userData.outlineParameters\|this.renderOutline" effects/OutlineEffect.js` → `195: function isCompatible( object ) {` · `200: return ( object.isMesh === true && object.material !== undefined && hasNormals === true );` · `262: const outlineParameters = originalMaterial.userData.outlineParameters;` · `435: this.renderOutline = function ( scene, camera ) {`
- `examples/jsm/postprocessing/OutlinePass.js:20` → `A pass for rendering outlines around selected objects.` (a selection glow, not an ink line).

### E302 · clyde's renderer today: WebGLRenderer, composer only on photoreal scenes, stylized scenes render direct with Lambert; dissolve fixed at 6 frames
- `grep -n "import" src/*.js` → `src/photoreal.js:7 EffectComposer · :8 RenderPass · :9 GTAOPass · :10 UnrealBloomPass · :11 OutputPass` (three/addons)
- `sed -n 417,460p src/photoreal.js` → `// Draw one frame. Stylized scenes keep the original direct render.` · `if (!cfg) { renderer.toneMapping = T.NoToneMapping … return renderer.render(scene, cam) }` · `if (cfg.post.bloom) composer.addPass(new UnrealBloomPass(new T.Vector2(w, h), cfg.post.bloom, 0.4, 0.92))`
- `sed -n 233p src/world.js` → `let m = new T.MeshLambertMaterial({ color: co, ...opt })`; `src/world.js:333 let b = new T.InstancedMesh(a[0].geometry, a[0].material, a.length)` (batch() of meshes); `src/world.js:383 export function camera(pos, at, fov = 55, roll = 0) {`; `src/world.js:460 let spr = new T.Sprite(m)` with `SpriteMaterial({ map, transparent: true, alphaTest: 0.01, depthWrite: false })` (line 459).
- `cat src/film.js` → `const needBlend = … sc.transitionIn === 'dissolve' && delta < 6` · `c.globalAlpha = 1 - s(0, 6, f - fadeFrame + 0.85)` (2D-canvas crossfade of the previous frame, fixed 6 f) · `I.ink(c, f, film); fx.forEach((a) => a(c))` (2D overlay effects drawn on the composited canvas).
- `references/world.md:127` → `There is no volumetric fog and no depth of field, because the depth pass cannot read the drawn cast.`

### E303 · Skills and plugins catalog search
- `SearchSkills(["three.js","shader","toon shading","3d animation","motion graphics"])` → `{"results":[]}`
- `SearchPlugins(["three.js","3d rendering","shader","motion graphics","animation"])` → 9 results, none enabled. Relevant names only: `parallax-threejs` ("Three.js/GLSL debugging … Plus SHA-indexed visual regression testing", community, v0.4.12), `animation-studio` ("hand-drawn animated short films where every frame is drawn in code … 1080p MP4", community, v1.1.0), `Tweenkit`. Their SKILL.md files are not readable without installing, so they stay unverified leads.

### E304 · GitHub repository searches (15 calls, `sleep 2` between)
Command form: `gh api -X GET search/repositories -f q='<terms>' -f sort=stars -f per_page=10 --jq '.items[]|[.full_name,.stargazers_count,(.license.spdx_id//"none"),.archived,.pushed_at,.html_url]|@tsv'`
| q | hits (full_name stars licence archived pushed) |
|---|---|
| `toon shader three stars:>50 pushed:>2025-06-01` | StarKnightt/summer-cycle 82 MIT |
| `outline postprocessing three stars:>50 pushed:>2025-06-01` | gkjohnson/three-jumpflood-demo 113 MIT false 2025-12-03 |
| `topic:postprocessing topic:threejs stars:>50 pushed:>2025-06-01` | pmndrs/react-postprocessing 1978 MIT · Ameobea/three-good-godrays 242 NOASSERTION 2026-11-05 · gkjohnson/three-jumpflood-demo · cl0nazepamm/powershot-threejs 71 MIT |
| `postprocessing three.js effects library stars:>50 pushed:>2025-06-01` | pmndrs/postprocessing 3106 Zlib false 2026-12-18 |
| `non-photorealistic rendering webgl stars:>50 pushed:>2025-06-01` | spite/sketch 337 MIT 2026-08-02 |
| `kuwahara painterly shader stars:>20 pushed:>2025-01-01` | (none) |
| `instanced mesh three stars:>50 pushed:>2025-06-01` | (none) |
| `InstancedMesh2 stars:>50` | agargaro/instanced-mesh 491 MIT 2026-12-15 |
| `particle system three.js vfx stars:>50 pushed:>2025-06-01` | Alchemist0823/three.quarks 1492 MIT 2026-11-18 · mustache-dev/Three-VFX 155 MIT 2026-02-24 |
| `theatre.js animation three stars:>100` | AndrewPrifer/react-three-editable 370 MIT archived=true |
| `camera path spline three.js stars:>30 pushed:>2025-01-01` | (none) |
| `cel shading three.js stars:>30 pushed:>2025-01-01` | 0xCodez/leviathan 81 NOASSERTION · 0xCodez/sunshower 33 NOASSERTION |
| `lottie web player canvas stars:>500 pushed:>2025-06-01` | LottieFiles/dotlottie-web 982 MIT 2026-12-17 (plus 2 unrelated) |
| `hand-drawn sketchy graphics canvas stars:>1000` | rough-stuff/rough 21637 MIT 2026-12-15 |
| `remotion three stars:>50 pushed:>2025-06-01` | mromidev/claude-animated-shorts 7183 MIT 2026-11-01 · doorlessai/explainer-video 3294 MIT · fahniazz/claude-shorts-skills 863 MIT · WinkLore/cartoon-shorts-kit 140 MIT 2026-12-13 (others unrelated) |

### E305 · three.js (built-ins)
- repo → `mrdoob/three.js MIT false 2026-12-18T05:44:43Z 121541`; tags → `r187 r186 r185`; `git ls-remote --tags https://github.com/mrdoob/three.js refs/tags/r180` → `9e8635e2… refs/tags/r180`
- `curl -s https://raw.githubusercontent.com/mrdoob/three.js/r180/examples/jsm/effects/OutlineEffect.js` → `200 12661` bytes.
- Extra built-ins in the installed r180 (`wc -l`): `examples/jsm/lines/LineSegments2.js 426 · lines/LineMaterial.js 697 · src/geometries/EdgesGeometry.js 180`; `src/math/MathUtils.js:185 function smootherstep( x, min, max )` · `:240 function seededRandom( s )`; `src/extras/core/Curve.js:82 getPointAt( u, optionalTarget )`.

### E306 · pmndrs/postprocessing
- repo → `pmndrs/postprocessing Zlib false 2026-12-18T00:19:29Z 3106`; tags → `v7.0.0-beta.16 v7.0.0-beta.15 v7.0.0-beta.14`
- README 200 (7526 B): `A post processing library for three.js.` Included effects list: `Bloom · Depth of Field · God Rays · Outline · Shock Wave · Texture · Tone Mapping · Color Grading (Hue & Saturation, LUT) · Pixelation · SSAO`. `LICENSE` 404; `LICENSE.md` 200: `Copyright © 2015 Raoul van Rüschen … provided 'as-is'` (Zlib).
- package.json 200: `"version": "6.39.6"` · `"peerDependencies": { "three": ">= 0.168.0 < 0.188.0" }`
- npm → `{ "version": "6.39.6", "license": "Zlib", "peerDependencies": { "three": ">= 0.168.0 < 0.188.0" }, "time.modified": "2026-11-01T13:59:40.206Z"}`
- Determinism scan: `npm pack postprocessing@6.39.6` then `grep -n "Math.random" build/index.js` → 4 hits, inside `getNoise` (NoiseTexture) and `randomFloat`; NoiseTexture is constructed only by `GlitchEffect` (lines 6040, 6388) and `SSAOEffect` (12294). Class list includes `BloomEffect DepthOfFieldEffect GodRaysEffect OutlineEffect ShockWaveEffect TextureEffect ToneMappingEffect LUT3DEffect SelectiveBloomEffect`.

### E307 · agargaro/instanced-mesh (@three.ez/instanced-mesh)
- repo → `agargaro/instanced-mesh MIT false 2026-12-15T11:27:44Z 491`; tags → `r3 r2`
- README 200, LICENSE 200 `MIT License Copyright (c) 2024 Andrea Gargaro`, package.json 200.
- npm → `{ "version": "0.3.16", "license": "MIT", "peerDependencies": { "three": ">=0.159.0" }, "time.modified": "2026-11-04T17:00:09.835Z"}`; `npm view @three.ez/instanced-mesh@0.3.16 dependencies` → `{ "bvh.js": "^0.0.13" }`

### E308 · Alchemist0823/three.quarks
- repo → `Alchemist0823/three.quarks MIT false 2026-11-18T08:04:52Z 1492`; tags → `v0.18.0 v0.17.0`; LICENSE `MIT License Copyright (c) 2019 Forrest Sun`.
- npm → `0.18.0 … "peerDependencies": { "three": ">=0.182.0" }`. Per-version peers: `0.15.4–0.16.0 {"three":">=0.165.0"}` · `0.17.0, 0.17.1, 0.18.0 {"three":">=0.182.0"}`; `0.16.0` published `2025-03-29`.
- README: `batchRenderer.update(clock.getDelta());` (delta-driven simulation). `npm pack quarks.core@0.16.0` → `esm Math.random: 52`, plus `let _seed = 1234567; function seededRandom(s)`.

### E309 · Theatre.js
- repo → `theatre-js/theatre Apache-2.0 false 2024-08-14T13:20:18Z 13333`; tags → `studio-works last-timeflow before-removing-studio`; LICENSE `Apache License Version 2.0`.
- npm → `@theatre/core 0.7.2 Apache-2.0 time.modified 2024-05-19` · `@theatre/studio 0.7.2 AGPL-3.0-only`.

### E310 · Lottie players
- `airbnb/lottie-web MIT false 2025-09-01T09:01:31Z 33130`; tags `v5.13.0 v5.12.2 v5.12.1`; `LICENSE` 404, `LICENSE.md` 200 `The MIT License (MIT) Copyright (c) 2015 Bodymovin`; npm → `5.13.0 MIT time.modified 2025-05-21`.
- `LottieFiles/dotlottie-web MIT false 2026-12-17T05:43:14Z 982`; tags `@lottiefiles/dotlottie-web@0.84.0 …0.83.2`; LICENSE `MIT … 2023 LottieFiles.com`; npm → `0.84.0 MIT engines node >=18.17.0 time.modified 2026-12-15`.

### E311 · rough-stuff/rough (roughjs)
- repo → `rough-stuff/rough MIT false 2026-12-15T00:44:29Z 21637`; tags `v3.1.0 v3.0.0 v2.2.5`; LICENSE `MIT … 2019 Preet Shihn`; README 200, package.json 200.
- npm → `{ "version": "4.6.6", "license": "MIT", "time.modified": "2023-11-20T04:31:26.237Z"}`

### E312 · @remotion/three (Remotion path)
- repo → `remotion-dev/remotion NOASSERTION false 2026-12-17T20:22:44Z 80107`; tags `v4.1.0-alpha2 v4.0.550 v4.0.549`.
- `curl …/remotion-dev/remotion/HEAD/LICENSE.md` → `Individuals and small companies are allowed to use Remotion to create videos for free (even commercial), while a company license is required for for-profit` · eligibility `a for-profit organization with up to 3 employees`.
- `curl …/packages/three/README.md` → `Include React Three Fiber components in a Remotion video` · `align the version of all remotion and @remotion/* packages`.
- npm `@remotion/three@4.0.549` → `MIT, peerDependencies { react >=16.8.0, three >=0.137.0, remotion 4.0.549, react-dom >=16.8.0, @react-three/fiber >=8.0.0 }`; `@react-three/fiber` → `9.8.2, peer react ">=19 <19.4", three ">=0.156"`. Starter pins (`assets/starter/package.json:17,20,22`) → `"@remotion/cli": "4.0.549"`, `"react": "19.2.4"`, `"remotion": "4.0.549"`.

### E313 · Ameobea/three-good-godrays
- repo → `Ameobea/three-good-godrays NOASSERTION false 2026-11-05T22:57:06Z 242`; no tags. LICENSE 200: `Copyright © 2022 Casey Primozic Adapted from original code (https://github.com/N8python/goodGodRays) … This software is provided 'as-is'` (Zlib text).
- npm → `0.12.2, peerDependencies { three ">= 0.125.0 < 0.188.0", postprocessing "^6.33.4" }`, no `license` field, time.modified 2026-11-05.

### E314 · Outline technique repos
- `gkjohnson/three-jumpflood-demo MIT false 2025-12-03T08:34:02Z 113`; no tags; README: `Jump Flood Algorithm for realtime effects like model silhouette outline and glow`.
- `OmarShehata/webgl-outlines MIT false 2022-12-09T15:57:56Z 417`; no tags; package.json 404; README: `source code for How to render outlines in WebGL & Better outline rendering using surface IDs`.
- `spite/sketch MIT false 2026-08-02T17:10:26Z 337`; no tags; package.json 404; README: `Explorations on cross-hatching, engraving, and similar non-photorealistic rendering … Not created with performance in mind`.

### E315 · mustache-dev/Three-VFX
- repo → `mustache-dev/Three-VFX MIT false 2026-02-24T12:35:31Z 155`; tags `vanilla-vfx@0.4.0 …`; LICENSE.md `MIT … 2026 r3f-vfx authors`.
- README: `High-performance GPU-accelerated particle system for Three.js WebGPU … experimentally for vanilla Three.js`. npm `r3f-vfx 0.6.0 peer three ">=0.182.0", react ">=19.0.0"`.

### E316 · mromidev/claude-animated-shorts (skill repo; read as technique only)
- repo → `mromidev/claude-animated-shorts MIT false 2026-11-01T05:57:14Z 7183`; no tags; LICENSE `MIT License Copyright (c) 2026 Mr omi`; root package.json 404.
- README: `2D characters in a colourful 3D world, with ink outlines, a painted town, lens blur, gliding cameras … Everything is rendered with three.js` · bundles `references/frames/ 38 full-size reference frames` and `references/sheets/ 20 contact sheets, one per reference short` (third-party frames; not covered by the MIT grant [I] High).
- `curl …/HEAD/SKILL.md` (15131 B) lines 65, 103, 108, 114: `Composer order: ink → lens pre → lens main → bloom → NEUTRAL tone map → grade (MSAA 4)` · `smootherstep glides 18-40 f, every hold creeps (no static hold ≥4 f)` · `World lines: about 3 px at 1080 wide … Silhouettes, depth jumps and normal creases only … Character cards are never outlined by the world ink` · `DOF on about 1/3 of screen time`.
- `git clone --depth 1 --filter=blob:none --sparse … && git sparse-checkout set templates/bridge` → HEAD `e3b817b6afc6cd413466d43f11ba31209e034bbf 2026-11-01`; `wc -l` → `ink.ts 393 · lensblur.ts 139 · paint.ts 720 · story.ts 348 · cast.ts 473 · grade.ts 179`.
- `ink.ts:25-26` → `import * as THREE from "three"; import { Pass } from "postprocessing";` · header: `Re-render the WORLD ONLY (camera layer 0) … view-space normal (rgb), coverage (a) and a depth texture. Character billboards, effect cards, sky, clouds and smoke live on layer NOINK, so they never get rectangle outlines` · `export const NOINK = 3;`
- `lensblur.ts:1-11` → `Thin-lens depth of field … as two deterministic gather passes … Fixed sample pattern, no per-pixel noise: no grain, no frame-to-frame flicker.`
- `paint.ts:1-6` → `Hand-painted look textures drawn on canvases (cached)` with a seeded `rng(seed)`. `story.ts:4` → `impacts are 7-frame kicks that flip sign every frame; no hand-held float`. `cast.ts:5` → `Cards, effects and blobs live on the NOINK layer`.

### E317 · WinkLore/cartoon-shorts-kit (skill repo; read as technique only)
- repo → `WinkLore/cartoon-shorts-kit MIT false 2026-12-13T09:46:34Z 140`; no tags; LICENSE `MIT … 2026 the cartoon-shorts-kit authors`.
- package.json → `"@react-three/fiber": "8.17.10", "@remotion/three": "4.0.539", "react": "18.3.1", "remotion": "4.0.539", "three": "0.169.0"`.
- README: `flat 2D "card" characters inside a painted 3D world, built in code with three.js and turned into video by Remotion` · `There is no kit for interiors, city streets or crowds` · `Started from Mr omi's free MIT skill Claude Animated Shorts`.
- `curl …/HEAD/SKILL.md` (13422 B) lines 9, 57, 109: `The characters are flat cards (the face always looks at the camera) with a 3D skeleton under them` · `kit/ … ink.ts, painted_wood.ts` · `The camera is also a pure function of the frame`.

### E318 · 0xCodez/leviathan
- repo → `0xCodez/leviathan NOASSERTION false 2026-11-04T14:25:16Z 81`; tag `v1.0`. README: `three.js (r170, WebGL2) scene drawn through a custom multi-pass pipeline that imitates a cel + painted-background production` · `An anime-style remake of a short by ★ AHMII ★: same story and shots`.
- LICENSE tail: `This license covers the source code. The story, shots and designs follow a short by AHMII and are not covered by this license.`

### E319 · Rejected-tool checks
- `greensock/GSAP none false 2026-11-04 32464`; tags `3.15.1 3.15.0 3.14.2`; npm `gsap 3.15.1 license "Standard 'no charge' license: https://gsap.com/standard-license."`
- `pmndrs/maath`: repo search → `HTTP 422 … cannot be searched`; tags → `math@0.1.0 maath@0.10.8 maath@0.10.7`; npm `maath 0.10.8 MIT peer three >=0.134.0`.
- `pmndrs/react-postprocessing MIT false 2026-10-21 1978`; tags `v3.2.2 v3.2.1 v3.2.0`; npm `@react-three/postprocessing 3.2.2 peer react ^19.0.0, @react-three/fiber >=9.7.0, postprocessing ^6.36.0`.

### E320 · Web sources (WebSearch 18 Dec 2026, then WebFetch of primary pages)
- WebSearch `three.js Kuwahara filter painterly post-processing shader` → Maxime Heckel "On Crafting Painterly Shaders"; Codrops "What the Rain Saw" (2026-12-02); Codrops "Susurrus" (2026-04-24); TresJS postprocessing Kuwahara docs.
- WebFetch https://blog.maximeheckel.com/posts/on-crafting-painterly-shaders → `basic filter, the Papari extension … anisotropic version driven by a structure tensor … React Three Fiber, using the Pass class from the post-processing package … published October 29, 2024 … no licence statement`.
- WebFetch https://tympanus.net/codrops/2026/12/02/what-the-rain-saw/ → `anisotropic Kuwahara … A temporal reprojection pass blends each pixel with its previous-frame colour … runs at three-quarters screen resolution … No source linked … No licence`.
- WebSearch `webgl outlines depth normal surface ID three.js post process Omar Shehata` → Shehata's Medium articles and the three.js forum thread (via search).

### E321 · Kenney CC0 assets
- WebFetch https://kenney.nl/support → `all game assets on the asset pages are public domain licensed (CC0) … free to use them, even in commercial projects … Attribution is not required`.
- From this container: `curl -sS -m 15 -D - -o /dev/null https://kenney.nl/support` → `HTTP/1.1 200 Connection Established` then `HTTP/2 403 server: nginx` (the site refuses this client; the proxy connected). Blocked host: **kenney.nl**.

### E322 · What a new npm dependency must touch in clyde's renderer
- `grep -n "node_modules\\/three\\/(build" render.mjs` → `43:    !/^(index.html|node_modules\/three\/(build|examples\/jsm)\/|node_modules\/three-(gpu-pathtracer|mesh-bvh)\/src\/|src\/|assets\/)/.test(` (the local file server serves only three, three-gpu-pathtracer, three-mesh-bvh, src/ and assets/).
- `grep -n '"three/addons/"' index.html` → `123:          "three/addons/": "./node_modules/three/examples/jsm/",` (import map, lines 119–127, maps only three and three-gpu-pathtracer).
- So a package such as postprocessing needs: an import-map entry in index.html, the render.mjs whitelist regex, a pin in package.json + package-lock.json, and the viewer bundle (pack.mjs uses esbuild).

### E323 · postprocessing 6.39.6 + built-in toon/outline on three r180 in headless Chrome
- `cd $SP/three && npm i --no-audit --no-fund postprocessing@6.39.6` → `added 1 package in 313ms`; `npm ls three postprocessing` → `postprocessing@6.39.6 └ three@0.180.0 deduped` (no peer warning).
- Test page `$SP/three/spike/{index.html,spike.js,run.mjs}`: a MeshToonMaterial scene (3-step NearestFilter gradientMap), a camera-facing inked Sprite card (`depthWrite: false`, as world.js:459), camera as a pure function of frame (`MathUtils.smootherstep` truck + crane). Mode A: `OutlineEffect.render`. Mode B: postprocessing `EffectComposer(HalfFloat) → RenderPass → EffectPass(DepthOfFieldEffect, BloomEffect(threshold 1.0, mipmapBlur), ShockWaveEffect, ToneMappingEffect NEUTRAL)`; the shock wave is seeked by `shock.explode(); shock.time = …; composer.render(0)`.
- `node spike/run.mjs` (puppeteer-core 24, `/usr/bin/google-chrome`, `--use-gl=angle --use-angle=swiftshader`; frames rendered in the order A0, A45, B45, B10, B45, A45) →
  `{"toon-outline@0":["283ccab7"],"toon-outline@45":["40900652","40900652"],"post@45":["357bab50","357bab50"],"post@10":["cc012467"]}` · console: `Failed to load resource: … 404` only (no page error; `gl.getError()` 0).
- Result [M]: both paths render on SwiftShader and are seek-deterministic (frame 45 hashes are identical before and after rendering another frame).
- [V] `$SP/three/spike/toon-outline@45.png` (synthetic test frame, not the video): stepped toon bands render; the Sprite card gets no hull outline; with `defaultThickness 0.004` no outline was visible at 360 px wide, with `0.02` a ≈3–4 px line appears (thickness is in NDC). On BoxGeometry (split normals) the hull line is broken at corners and missing on some edges, so hard-surface props need merged/smoothed normals for the hull, or a screen-space ink pass instead.
- [V] `$SP/three/spike/post@10.png`: DOF, bloom on the HDR lamp and the shock-wave ripple are all visible in one composer pass.

### E324 · Feature checks used for fit
- roughjs: `npm pack roughjs@4.6.6` → `bin/core.d.ts:29 seed?: number;`; `bundled/rough.esm.js` still contains `Math.random()` calls next to the seeded LCG (`seed?(2**31-1&(this.seed=Math.imul(48271,this.seed)))/2**31:Math.random()`), so full determinism needs a test [U].
- @three.ez/instanced-mesh README lines 32–38: `Per-instance frustum culling · Sorting: reduce overdraw and manage transparent objects · Per-instance visibility · Per-instance opacity · Per-instance uniforms · Level of Detail`.
- dotlottie-web README line 315: `Renderer selection (canvas/webgl/webgpu)`.

## Step 9 research · 2D inked cast, mouths and on-screen text · E350–E375

*Notes from part file `data/evidence-research-2d-cast-captions.md` (merged and deleted):*
> Checked 18 December 2026 from this container. Paths: `R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA`, `SK=/home/user/gwyn-studio/.claude/skills/clyde` (read only, BASE 82d8762), scratch `/tmp/claude-0/s/567136151968/scratchpad/research-2d` and spike `/tmp/claude-0/s/567136151968/scratchpad/spike-2d-cast-captions`. Nothing under `.claude/skills/` was changed. No narration is quoted. The GitHub search API was used 11 times: 8 discovery calls and 3 verification calls, with `sleep 2` between calls. The verification calls batch five `repo:` qualifiers each, to share the rate limit with the parallel agent.

### E350 · clyde baseline for cast, mouths and captions (read, not run)
- `sed -n 290,311p $SK/assets/three/src/ink.js; sed -n 499,515p …/ink.js; sed -n 1,45p …/rules.js; sed -n 55,75p …/proof.js; sed -n 451,460p …/world.js; grep -n InstancedMesh …/world.js`
- ink.js 292–311: the mouth is procedural. It has states `shock`, `talk` (a continuous 0–1 opening), `joy`, `mad` and `smile`/`worry`/`smirk` curves. ink.js 499–515 `subtitle(f)`: it draws `film.phrases` on the 2D canvas with a 2-frame 6.3% scale pop, at `q.y ?? scene.captionY ?? 695`. rules.js 32–39: a phrase needs only integer `start`/`end` inside the film, `end > start`, no overlap and non-empty text; there is no minimum length. proof.js 58–70: caption bounds and a "caption covers subject" guard. world.js 453–460: `player()` = `new T.CanvasTexture(spriteCanvas)` → `SpriteMaterial` → `new T.Sprite(m)`. world.js 333 and 347: `InstancedMesh` is used for `scatter()`.

### E351 · Skill and plugin catalogs
- `SearchSkills ["captions","subtitles","lip sync","2D animation","Lottie","Rive","character rig","Remotion"]` → `{"results":[]}`. `ListSkills ["caption","animation","video"]` → only `artifact-emulator`.
- `SearchPlugins ["captions","subtitles","2D animation","lip sync","Remotion","motion graphics"]` returned:
  - **Remotion** (community, authored_version 4.0.528). Its skills include `remotion-captions`.
  - **Karaoke Subtitles** (FindAgent). Its only component is a remote MCP server; it has no SKILL.md.
  - **Motion Reel** (Aries Spring). The description includes "a singer lip-synced to the vocal". No upstream repo is listed.
  - **IT Reelsmaker**. The description includes "word-timed subtitles … in Remotion". No upstream repo is listed.
  - **Transcription & Subtitles** (MegaScenes, remote) and **VideoDB** (remote, credits).
  - None of these plugins is enabled.

### E352 · GitHub discovery searches
- `gh api -X GET search/repositories -f q='<terms> stars:>50 pushed:>2025-06-01' -f sort=stars -f per_page=10 --jq '…@tsv'`, eight queries:
  - `lip sync mouth` → `DanielSWolf/rhubarb-lip-sync 2908 NOASSERTION false 2026-12-12`.
  - `animated captions word` → `nicolaigaina/ai-video-captions 81 MIT`.
  - `skeletal animation runtime 2d web` → none.
  - `captions shorts video stars:>100` → `doorlessai/stickman-video-director 12362 MIT false 2026-12-17` and 9 clip tools.
  - `topic:lottie stars:>500` → `LottieFiles/motion-design-skill 4691 MIT`, `thorvg/thorvg 1966 MIT`, `LottieFiles/lottie-player 1656 MIT true(archived)`, ….
  - `topic:skeletal-animation stars:>100` → `jaisurya-dev-art/rigby2d 608 Apache-2.0 2026-12-17`, `marilyn-zhu/spine-essential 154 NOASSERTION 2026-12-17T16:49:47Z`, `workswarmloud/spine-professional 153 NOASSERTION 2026-12-17T16:51:23Z`, `Retropaint/SkelForm GPL-3.0`, ….
  - `stick figure animation javascript` → none. `viseme mouth javascript` → none.

### E353 · GitHub repo metadata (Step 9.3 form, five `repo:` qualifiers per call)
- `gh api -X GET search/repositories -f q='repo:A repo:B …' --jq '.items[]|[.full_name,(.license.spdx_id//"none"),.archived,.pushed_at,.stargazers_count]|@tsv'`
```
remotion-dev/remotion NOASSERTION false 2026-12-17T20:22:44Z 80107
airbnb/lottie-web MIT false 2025-09-01T09:01:31Z 33130
doorlessai/stickman-video-director MIT false 2026-12-17T12:02:51Z 12363
libass/libass ISC false 2026-12-14T04:47:57Z 1227
rive-app/rive-wasm MIT false 2026-12-18T02:46:26Z 1073
EsotericSoftware/spine-runtimes NOASSERTION false 2026-12-18T01:54:49Z 5403
DanielSWolf/rhubarb-lip-sync NOASSERTION false 2026-12-12T19:27:18Z 2908
LottieFiles/dotlottie-web MIT false 2026-12-17T05:43:14Z 982
DragonBones/DragonBonesJS MIT false 2026-12-12T07:30:29Z 867
jaisurya-dev-art/rigby2d Apache-2.0 false 2026-12-17T12:58:47Z 608
mrdoob/three.js MIT false 2026-12-18T05:44:43Z 121541
remotion-dev/skills none false 2026-12-14T14:18:04Z 9658
protectwise/troika MIT false 2026-11-28T16:31:20Z 2018
thorvg/thorvg MIT false 2026-12-18T03:40:47Z 1966
tkarabela/pysubs2 MIT false 2026-11-10T23:08:49Z 466
```

### E354 · Latest tags
- `git ls-remote --tags --refs --sort=-v:refname https://github.com/OWNER/NAME | head -3`, top tag per repo:
  - remotion: v4.1.0-alpha2, v4.0.550, v4.0.549
  - libass: 0.17.5
  - stickman-video-director: v2026.12.17
  - rive-wasm: 2.61.0
  - lottie-web: v5.13.0
  - dotlottie-web: @lottiefiles/dotlottie-web@0.84.0
  - spine-runtimes: spine-ts-4.3.14
  - DragonBonesJS: V3.0.1
  - rigby2d: v0.6.2
  - rhubarb-lip-sync: v1.14.0
  - troika: v0.54.0
  - pysubs2: 1.9.1
  - remotion-dev/skills: (no tags)

### E355 · npm, Remotion packages at clyde's pin 4.0.549
- `npm view @remotion/<pkg>@4.0.549 version license peerDependencies dependencies engines --json`
  - `captions`: `"license": "MIT"`, no peer deps, no deps.
  - `lottie`: `"SEE LICENSE IN LICENSE.md"`, peers react, react-dom and `lottie-web ^5`.
  - `rive`: `"SEE LICENSE IN LICENSE.md"`, deps `remotion 4.0.549` and `@rive-app/canvas-advanced 2.31.5`.
  - `media-utils`: `"MIT"`, deps `remotion 4.0.549` and `mediabunny 1.66.0`, peer react.
  - `install-whisper-cpp`: `"MIT"`, dep `@remotion/captions 4.0.549`.

### E356 · npm, latest versions (Step 9.3 command)
- `npm view PKG version license peerDependencies engines time.modified --json`
  - `@remotion/captions 4.0.550 MIT 2026-12-14`
  - `@remotion/lottie 4.0.550 SEE LICENSE`
  - `@remotion/rive 4.0.550 SEE LICENSE`
  - `lottie-web 5.13.0 MIT 2025-05-21`
  - `@lottiefiles/dotlottie-web 0.84.0 MIT node>=18.17.0 2026-12-15`
  - `@rive-app/canvas-advanced 2.61.0 MIT 2026-12-17`
  - `@rive-app/canvas 2.61.0 MIT`
  - `@rive-app/webgl2 2.61.0 MIT`
  - `troika-three-text 0.54.0 MIT peer three >=0.125.0 2026-11-25`
  - `@esotericsoftware/spine-threejs 4.3.14 LicenseRef-LICENSE peer three ">=0.162.0 <0.185.0" 2026-12-14`
  - `@esotericsoftware/spine-canvas 4.3.14 LicenseRef-LICENSE`
  - `wawa-lipsync 0.0.2 MIT 2025-11-07`
  - `dragonbones-js` → `E404 Not Found`
- `npm view troika-three-text@0.54.0 dependencies` → `bidi-js ^1.0.2, troika-three-utils ^0.54.0, troika-worker-utils ^0.54.0, webgl-sdf-generator 1.1.1`.
- `/tmp/claude-0/s/567136151968/scratchpad/asr/bin/pip index versions pysubs2` → `pysubs2 (1.9.1)`.

### E357 · @remotion/captions tarball
- `npm pack @remotion/captions@4.0.549 && tar xzf …` → files `README.md dist package.json`. There is no LICENSE file. package.json has `"license": "MIT"`, `"dependencies": {}`.
- `dist/create-tiktok-style-captions.js:4` → `createTikTokStyleCaptions = ({ captions, combineTokensWithinMilliseconds, breakOnSilenceAfterMilliseconds, })`. A new page starts when a token begins with a space and `currentTo - currentFrom > combineTokensWithinMilliseconds`, or a silence break or `pageBreakAfter` applies.
- `curl -s https://raw.githubusercontent.com/remotion-dev/remotion/HEAD/packages/captions/package.json | grep license` → `"license": "MIT"` (v4.0.550).

### E358 · Remotion licence and price (checked 18 Dec 2026)
- `curl -s https://raw.githubusercontent.com/remotion-dev/remotion/HEAD/LICENSE.md` → "# Remotion License". The Free License covers "an individual" and "a for-profit organization with up to 3 employees". Other organisations need a Company License.
- WebFetch https://www.remotion.dev/docs/license/pricing:
  - "Remotion for Automators: $0.01 per render … monthly minimum is $100"
  - "Remotion for Creators: $25 per month per seat"
  - The page does not say which packages are MIT.
- WebFetch https://www.remotion.dev/docs/license/faq: "Remotion is source-available software, but it is not open source software … governed by the proprietary Remotion License". The FAQ has no package-level MIT statement. So `@remotion/captions` is ambiguous: its package.json says MIT, while the FAQ covers all of Remotion.

### E359 · Remotion agent skill (catalog plugin "Remotion")
- `curl -s https://raw.githubusercontent.com/remotion-dev/skills/HEAD/README.md` → "Remotion Agent Skills … `npx remotion skills add`".
- `curl … skills/remotion-captions/SKILL.md` → HTTP 200, 42 lines, frontmatter `version: 4.0.550`. It says "All captions must be processed in JSON … `Caption` type" and links to transcribe-captions.md, display-captions.md and import-srt-captions.md.
- `display-captions.md` is 148 lines and gives no chunking defaults.
- `LICENSE` and `LICENSE.md` both return 404. GitHub licence is `none` (E353).

### E360 · doorlessai/stickman-video-director (read as data)
- `curl -s https://raw.githubusercontent.com/doorlessai/stickman-video-director/HEAD/README.md`:
  - The MIT badge is present.
  - Line 621 (style B6): the style "is inspired by YouTube's @RicksClips3000".
  - "Code Engine (B) … renders … locally".
  - The README advertises paid partner services.
- `curl … /LICENSE` → "MIT License, Copyright (c) 2026 Stickman Video Director contributors".
- `curl … skills/directing-stickman-videos/SKILL.md` → 200, 19,991 bytes. "Code Engine (B, Autopilot) renders voiced, captioned, SFX-mixed videos locally via FFmpeg".
- `curl -o dl-stick/b5.mjs … scripts/b5-caption-rig-kit.mjs` → 23,057 bytes, read only and never run:
  - Line 3: "16kHz RMS 3-state mouth sync".
  - Lines 24–47 `computeSpeechLevels()`: `ffmpeg -f s16le -ac 1 -ar 16000 pipe:1`, then per-frame RMS × 4.5, clamped to 1.
  - Line 567: `state = lv > 0.38 ? 'open' : lv > 0.14 ? 'mid' : 'closed'`.
  - Line 116: "word-flash caption cards aligned to exact words.json timestamps".
  - It uses `@napi-rs/canvas`.

### E361 · Rigby2D
- `curl -s https://raw.githubusercontent.com/jaisurya-dev-art/rigby2d/HEAD/README.md`:
  - Badge "license-MIT OR Apache-2.0".
  - "Nine free, open-source runtimes".
  - "Lossless skeleton JSON (3.8, 4.2, 4.3) and binary .skel".
  - Python and `rigby` CLI automation.
- `curl … docs/runtimes.md` (478 lines), line 35: "Copy `src/core/` into your project (and `src/webgl/` for a ready-made renderer)". The Pixi build is `@rigby2d/pixi-js`. There is no three.js runtime.

### E362 · LottieFiles/motion-design-skill
- `curl -s https://raw.githubusercontent.com/LottieFiles/motion-design-skill/HEAD/README.md`: "Universal motion design principles for AI agents". Its scope is "UI animations (buttons, cards, modals, page transitions)". For MP4 or Lottie output it points to a hosted "Creator MCP" at creator.mcp.lottiefiles.com.

### E363 · three r180 built-ins
- `npm pack three@0.180.0; tar tzf three-0.180.0.tgz | grep -E 'LottieLoader|lottie_canvas|TextGeometry\.js|FontLoader\.js|CSS2DRenderer|InstancedMesh\.js|CanvasTexture\.js|MeshToonMaterial|helvetiker_bold'` → all are present.
- `examples/jsm/loaders/LottieLoader.js` line 10: "@deprecated The loader has been deprecated and will be removed with r186. Use lottie-web instead and create your animated texture manually." It imports the vendored `../libs/lottie_canvas.module.js`.

### E364 · WASM loading (dotLottie, Rive)
- `curl …/LottieFiles/dotlottie-web/HEAD/packages/web/README.md`:
  - Line 45: "The player's WASM engine (~500 KB compressed) is fetched from a CDN when the first player is constructed".
  - Lines 66 and 76 describe `setWasmUrl()` for self-hosting.
  - `DotLottieWorker` uses a blob: worker.
- `curl …/rive-app/rive-wasm/HEAD/README.md` lines 65–71: the `webgl2-threads` replay worker "skips a frame rather than queue more". Use the single-thread `canvas-advanced` build with manual advance for deterministic frames.

### E365 · Rive pricing (WebFetch https://rive.app/pricing, 18 Dec 2026)
- Free $0: "Export .riv files with a splash screen".
- Cadet $9 per seat per month (3 seats max). Voyager $32. Enterprise $120 (contact sales).
- "You pay no royalties, revenue share, or runtime fees …". The runtimes are MIT.

### E366 · Spine licence and pricing
- `curl -s https://raw.githubusercontent.com/EsotericSoftware/spine-runtimes/HEAD/LICENSE` → "Spine Runtimes License Agreement … (a) each user of the Products obtains their own Spine Editor license".
- npm peer `three ">=0.162.0 <0.185.0"` (E356).
- WebFetch https://esotericsoftware.com/spine-purchase (18 Dec 2026):
  - Professional "$449 $379"
  - Enterprise "$2499 base price" "+$379 per user"
  - Revenue of $500,000 or more requires Enterprise.

### E367 · DragonBonesJS
- `curl -s https://raw.githubusercontent.com/DragonBones/DragonBonesJS/HEAD/README.md`:
  - Supported engines: "Egret, PixiJS, Phaser, Hilo, Cocos creator".
  - "Highly suggest use LoongBones to create animation".
- npm `dragonbones-js` → E404 (E356).

### E368 · Rhubarb Lip Sync
- `curl …/DanielSWolf/rhubarb-lip-sync/HEAD/LICENSE.md` → "released under the MIT license. All its third-party dependencies … MIT …, a BSD license, or a similar permissive license" (it lists Boost Software License and others).
- `curl …/README.adoc` (408 lines):
  - Line 124: "available for Windows, macOS, and Linux".
  - `-r pocketSphinx | phonetic`, `-f <format>`, `-d --dialogFile`, `--extendedShapes`.
- `curl -I https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Linux.zip` → `302 https://release-assets.githubusercontent.com/github-production-release-asset/44558180/…`.
- The release HTML page `…/releases/tag/v1.14.0` returned 403 through the proxy. Host github.com (HTML page only); this did not block the check.

### E369 · troika-three-text
- npm 0.54.0, MIT, peer `three >=0.125.0` (E356).
- `curl …/protectwise/troika/HEAD/packages/troika-three-text/README.md` (489 lines):
  - Line 154: "Default: The Roboto font loaded from Google Fonts CDN".
  - Lines 71–74: call `.sync()` after layout changes.
  - It supports `outlineWidth`, `strokeWidth`, and SDF generation in a worker or on the GPU.

### E370 · libass, ffmpeg and pysubs2
- `ffmpeg -hide_banner -filters | grep -E ' (ass|subtitles|drawtext) '` → `ass V->V Render ASS subtitles … libass`, `subtitles`, `drawtext`.
- `ffmpeg -buildconf` → `enable-gpl enable-libass enable-libfreetype enable-libharfbuzz`. `ffmpeg version 6.1.1-3ubuntu5`.
- `curl …/libass/libass/HEAD/README.md` → "latest release 0.17.5 (released 2026-06-24)". GitHub licence ISC (E353).
- pysubs2: `LICENSE.txt` returns 200; GitHub licence MIT; PyPI 1.9.1.

### E371 · wawa-lipsync
- `npm view wawa-lipsync repository.url description --json` → description "A simple and easy-to-use library for real-time lipsyncing with JS and web audio API". There is no repository field. Version 0.0.2, modified 2025-11-07 (E356).

### E372 · Caption services (checked 18 Dec 2026)
- WebFetch https://submagic.co/pricing:
  - Starter $19 per month, or $12 per month billed yearly.
  - Pro $39 per month, or $23 billed yearly.
  - Business $69 per month, or $41 billed yearly. It includes "API & integrations (100 min/mo)".
  - API packs run from 250 min at $57 per month ($0.23/min) to 10,000 min at $1000 per month ($0.10/min).
  - The page does not say whether uploads are processed on Submagic servers.
- WebSearch "CapCut auto captions API developer access official" (via search): no official CapCut caption API was found. Auto captions exist only inside the CapCut apps. The GitHub "CapCutAPI" projects are unofficial draft generators.

### E373 · Reference: words per caption card and card-start alignment (new [M] measurement)
- `R=$R node --test --test-reporter=spec captions.spike.test.mjs`, run in the spike directory. The REF test reads `$R/data/caption_cards.csv` (E40) and `$R/private/words.json` (medium.en, E101). It counts word onsets per card and the nearest word onset to each card start.
- `REF {"words":165,"cards":125,"nw0":11,"nw1":72,"nw2":35,"nw3":5,"nw4plus":2,"startsWithin2F":94,"startsChecked":124,"medianAbsF":1}`

### E374 · Spike: @remotion/captions@4.0.549 → clyde Three.js phrases
- Setup: `tar` copy of `$SK/assets/three` without node_modules → `$SP/three`; `npm ci` → "added 88 packages in 2s"; `npm i --save-exact @remotion/captions@4.0.549` → "added 1 package". `npm ls` → `three@0.180.0`. Node v22.23.5.
- `R=$R node --test --test-reporter=spec captions.spike.test.mjs` → `tests 18, pass 18, fail 0`. Every combine window (0–1200 ms, with and without punctuation breaks) gives phrases that pass clyde's `validate()`.
- Key rows:
  - `RUN {"ms":200,"breakOnPunct":false,"cards":120,"medianF":11,"under10F":53,"w1":76,"w2":43,"w3":1,"w4plus":0}`
  - `RUN {"ms":250,…,"cards":100,"medianF":12.5,"under10F":26,"w1":38,"w2":59,"w3":3}`
  - `RUN {"ms":0,…,"cards":164,"medianF":7}`
  - `RUN {"ms":1200,…,"cards":31,"medianF":42,"w4plus":31}`
  - `BEST [[200,false,120,11],[200,true,120,11]]`

### E375 · Frame-control APIs in the published type definitions
- `npm pack @remotion/media-utils@4.0.549 @lottiefiles/dotlottie-web@0.84.0 @rive-app/canvas-advanced@2.61.0`, then grep in each `.d.ts`:
  - media-utils: `visualize-audio.d.ts` and `index.d.ts` export `visualizeAudio`.
  - dotlottie-web: `setFrame(frame: number): void` (line 1325), `setFrame(frame: number): Promise<void>` (worker, line 1962), `static setWasmUrl(url: string): void` (lines 1620 and 2052).
  - rive canvas-advanced: `advance(sec: number): boolean` (lines 835 and 1067), `locateFile(file: string): string` (line 18).

## Step 9 research · AI video/image generation and TTS voices · E400–E423

*Notes from part file `data/evidence-research-ai-gen-voice.md` (merged and deleted):*
> Written by the Step 9 "ai-gen-voice" research agent on 18 Dec 2026.
> Conventions: every Bash block starts with `R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4`. clyde paths are relative to `/home/user/gwyn-studio/.claude/skills/clyde` (BASE 82d876299d6d16749ec22bc20da4f9d196b6fea7, unmodified). Scratch: `W=/tmp/claude-0/s/567136151968/scratchpad/research-ai-gen-voice` (page dumps in `$W/pages/*.txt`, made with `curl -s -m 30 -L -A 'Mozilla/5.0' URL -o X.html; python3 -I $W/bin/tx.py X.html X.txt`, which strips tags). Spike: `SP=/tmp/claude-0/s/567136151968/scratchpad/spike-ai-gen-voice`; spike scripts and logs copied to `$R/private/scripts/ai-gen-voice/`.
> Every service page below was checked on 18 Dec 2026 from this container. No narration is quoted. No frames were opened. Nothing under `.claude/skills/` was changed. GitHub search API calls: 8 (5 discovery + 3 verification), `sleep 2` between calls.
> Scratch only, in `$SP`. Not in the skill. Node v22.23.5, CPU.

### E400 · Skill and plugin catalogs
- `SearchSkills ["text to speech","voiceover","AI video generation","image to video","image generation","Veo","ElevenLabs"]` → `{"results":[]}`.
- `ListSkills ["voice","video","image"]` → only `artifact-emulator`, `pdf`, `docx` (none relevant). `ListPlugins` → `{"results":[]}` (nothing enabled).
- `SearchPlugins ["text to speech","voiceover","AI video generation","image to video","image generation","ElevenLabs"]` → relevant, none enabled:
  - **Creative Claw** (community, v0.7.33, reach remote, MCP server `creative-claw`): "AI image and video generation with Nano Banana, Seedance and Gemini Omni, voiceover and text to speech with ElevenLabs … After adding, open the plugin's Connectors tab and sign in".
  - **Social Media Skills** (community, v1.0.1): skill names include `veo-3`, `kling`, `runway`, `luma`, `nano-banana`, `flux`, `ai-voiceover`.
  - **image-generation** (community, v1.0.0): "Model-agnostic prompting guide for modern text-to-image models".
  - No upstream repo is listed for any of the three, and their SKILL.md files cannot be read without installing. They stay unverified leads.

### E401 · GitHub discovery searches (5 calls)
`gh api -X GET search/repositories -f q='<q>' -f sort=stars -f per_page=10 --jq '.items[]|[.full_name,.stargazers_count,(.license.spdx_id//"none"),.archived,.pushed_at,.html_url]|@tsv'` (output in `$W/gh-discovery.txt`)
| q | relevant hits (name stars licence archived pushed) |
|---|---|
| `reference to video stars:>300 pushed:>2025-06-01` | `SamurAIGPT/Seedance-2.5-API 525 MIT false 2026-12-11` · `Anil-matcha/HappyWan-API 875 MIT false 2026-12-17` (unofficial API wrappers) · `nkxx188/ComfyUI-MiniMaxH3-Easy 952 MIT` |
| `topic:video-generation stars:>2000 pushed:>2026-06-01` | `Wan-Video/Wan2.2 20183 Apache-2.0 false 2026-09-21` · `heygen-com/hyperframes 109752 Apache-2.0` · `OpenMontageInc/OpenMontage 89362 AGPL-3.0` |
| `topic:text-to-speech stars:>3000 pushed:>2026-06-01` | `OpenBMB/VoxCPM 44251 Apache-2.0 false 2026-11-09` · `index-tts/index-tts 25593 NOASSERTION false 2026-09-29` · `QwenAudio/CosyVoice 24787 Apache-2.0` · `bilibili/GPT-SoVITS 64668 MIT` |
| `expressive tts emotion stars:>500 pushed:>2026-01-01` | `zai-org/GLM-TTS 1075 Apache-2.0 false 2026-04-10` |
| `topic:image-generation stars:>5000 pushed:>2026-06-01` | `huggingface/diffusers 35129 Apache-2.0` (no generator model repos) |

- Hugging Face API, `curl -s "https://huggingface.co/api/models?author=<org>&search=<name>&sort=downloads&limit=6&cardData=true"` (output `$W/hf-models.txt`), `id | license | license_name | lastModified`:
  - `MiniMaxAI/MiniMax-H3 | other | minimax-h3-community-license-agreement | 2026-11-24`
  - `Wan-AI/Wan2.2-TI2V-5B-Diffusers | apache-2.0 | 2025-08-09`
  - `Lightricks/LTX-2.5 | other | ltx-2.x-community-license-agreement | 2026-11-26`
  - `tencent/HunyuanVideo-1.5 | other | tencent-hunyuan-community | 2025-12-25`
  - `hexgrad/Kokoro-82M | apache-2.0 | 2025-04-10`
  - `ResembleAI/chatterbox | mit | 2026-06-10`; `ResembleAI/chatterbox-nano | mit | 2026-07-21`
  - `black-forest-labs/FLUX.2-klein-4B | apache-2.0 | 2026-02-24`; `black-forest-labs/FLUX.2-dev | other | flux-non-commercial-license`; `black-forest-labs/FLUX.1-dev | other | flux-1-dev-non-commercial-license`
  - `Qwen/Qwen-Image | apache-2.0 | 2025-08-18`; `Qwen/Qwen-Image-2.1 | other | qwen-research | 2026-09-30`
  - `openbmb/VoxCPM2 | apache-2.0 | 2026-11-09`
  - `IndexTeam/IndexTTS-2.5 | other | bilibili-model-license | 2026-08-12`

### E402 · GitHub repo metadata and tags (Step 9.3 form, 3 calls, five `repo:` qualifiers each)
`gh api -X GET search/repositories -f q='repo:A repo:B …' --jq '.items[]|[.full_name,(.license.spdx_id//"none"),.archived,.pushed_at,.stargazers_count]|@tsv'` (output `$W/gh-verify1.txt`, `$W/gh-verify2.txt`)
- `Wan-Video/Wan2.2 Apache-2.0 false 2026-09-21T06:16:22Z 20183`
- `MiniMax-AI/MiniMax-H3 none false 2026-10-28T10:13:58Z 12816`
- `Lightricks/LTX-2 Apache-2.0 false 2026-11-24T17:23:51Z 10700` (code only; weights separate, see E416)
- `QwenLM/Qwen-Image Apache-2.0 false 2026-02-10T07:37:37Z 8546`
- `Tencent-Hunyuan/HunyuanVideo-1.5 NOASSERTION false 2026-04-10T06:14:59Z 4635`
- `OpenBMB/VoxCPM Apache-2.0 false 2026-11-09T07:36:59Z 44251`
- `resemble-ai/chatterbox MIT false 2026-11-04T18:48:12Z 28914`
- `index-tts/index-tts NOASSERTION false 2026-09-29T16:06:53Z 25593`
- `hexgrad/kokoro Apache-2.0 false 2025-08-06T22:28:53Z 10878` (`repo:hexgrad/kokoro.js` → no such repo; kokoro-js lives in this repo)
- `black-forest-labs/flux2 Apache-2.0 false 2026-03-12T15:06:20Z 2944`
- SDKs: `googleapis/js-genai Apache-2.0 false 2026-12-17` · `elevenlabs/elevenlabs-js MIT false 2026-12-17` · `runwayml/sdk-node Apache-2.0 false 2026-12-14` · `fal-ai/fal-js MIT false 2026-12-18`
- `git ls-remote --tags --refs --sort=-v:refname https://github.com/<repo> | head -3` → `Lightricks/LTX-2`: `v1.6.3, v1.6.2, v1.6.1` · `index-tts/index-tts`: `v2.5.0, v2.0.0, v1.5.0` · `OpenBMB/VoxCPM`: `2.0.3, 2.0.2, 2.0.1` · `resemble-ai/chatterbox`: `v0.1.2` · `Wan-Video/Wan2.2`, `hexgrad/kokoro`, `black-forest-labs/flux2`: no tags printed.

### E403 · Google Gemini Omni 1.2 Flash (video), docs page
- `curl … https://ai.google.dev/gemini-api/docs/video` → "Use Gemini Omni Flash (`gemini-omni-1.2-flash`) for clip-based video generation … The Veo 3.1 Preview in the Gemini API has been shut down."
- `curl … https://ai.google.dev/gemini-api/docs/omni`, grep:
  - "reference-to-video consistency, using up to 6 reference images to keep characters and objects consistent across shots"; "supports up to 6 reference images per request (up to 3 images per character for up to 2 characters)".
  - `"aspect_ratio": "9:16"` ("Supported values: "9:16", "16:9""); resolution `360p`, `720p` (default), `1080p` "(upscaled)", `4k` "(upscaled)".
  - "set the video `duration` … to any whole second from 3 to 15 seconds … defaults to 10 seconds"; first/last-frame interpolation and per-turn extension "3 to 10 seconds (up to 30 seconds total for extended videos)".
  - "By default Omni Flash will try to create a video with a few different shots … If you need the output video to contain a single scene, you must prompt for that".
  - Limitations: "System instructions, temperature, `top_p`, stop sequences, and negative prompts are not supported (you can put your negatives in the regular prompt …)"; "Using YouTube videos as a media source is not supported."
  - Technical details: "All generated videos include SynthID watermarking".

### E404 · Gemini API pricing page (video, images, TTS)
- `curl … https://ai.google.dev/gemini-api/docs/pricing`, grep:
  - Gemini Omni 1.2 Flash: "now generally available to developers on the paid tier"; "$12.00 (video)" per 1M tokens; "approximately $0.07 per second (~$0.70 for a 10s clip, ~$1.04 for a 15s clip; $0.023/s for 360p …; $0.104/s for 1080p with upsampling …; and $0.209/s for 4K with upsampling". Free tier: "Not available". "Used to improve our products" Paid: "No".
  - Gemini Nano Banana 2.1 (`gemini-nano-banana-2.1`): "multi-turn character consistency, accurate text rendering"; "Equivalent to $0.0336 per 1K image, $0.0504 per 2K image, and $0.113 per 4K image".
  - Gemini 3.1 Flash Image (Nano Banana 2): "$0.067 per 1K image". Gemini 3 Pro Image: "$0.134 per 1K/2K image".
  - "Gemini 2.5 Flash Image (`gemini-2.5-flash-image`) is deprecated and will be shut down on March 15, 2027".
  - Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`): "Output price … $9.00 (audio) through December 31, 2026. $18.00 (audio) starting January 1, 2027. Equivalent to $0.00225 per 10s audio through December 31, 2026. Equivalent to $0.0045 per 10s audio starting January 1, 2027."
- `curl … https://ai.google.dev/gemini-api/terms` → "Use of Generated Content … Google won't claim ownership over that content. You acknowledge that Google may generate the same or similar content for others".

### E405 · Gemini 3.8 Flash TTS docs
- `curl … https://ai.google.dev/gemini-api/docs/speech-generation`, grep: "combine structured turn metadata (`speech_metadata`) and inline vocal tags to guide the *style*, *accent*, *pace*, and *tone*"; "**Turn-level pace:** Set `"style": "speaking rapidly"` or `"style": "speaking slowly"`"; "Single-request multi-speaker generation … supports up to 2 speakers"; default output "WAV (24 kHz, mono, 16-bit PCM)". No word-timestamp field found (grep `timestamp|alignment` → none).
- `curl … https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash-tts` → "`gemini-3.8-flash-tts` Latest update September 2026"; "Recommended replacement for … `gemini-3.1-flash-tts-preview`".

### E406 · OpenAI: Sora and TTS deprecations; image pricing
- `curl … https://platform.openai.com/docs/deprecations`, grep `sora` → "Videos API No one-to-one replacement Mar 24, 2026 Sep 24, 2026 sora-2 … sora-2-pro … sora-2-2025-12-08 … Sep 24, 2026" (announced 24 Mar 2026, shut down 24 Sep 2026).
- `curl … https://platform.openai.com/docs/guides/text-to-speech` → "The tts-1 , tts-1-hd , and gpt-4o-mini-tts models are deprecated and will shut down on January 6, 2027 . Migrate to gpt-realtime-2.1-mini using the Realtime API … isn't a supported model for /v1/audio/speech".
- `curl … https://platform.openai.com/docs/pricing` → "gpt-image-2.6-sunburst Image $8.00 $30.00 $2.00 … gpt-image-2.6-flare Image $8.00 $30.00" (per 1M tokens: input, output, cached).
- WebSearch "Sora API video generation reference image pricing per second 2026" (via search): several secondary pages also report the 24 Sep 2026 shutdown.

### E407 · ElevenLabs (incumbent voice provider)
- `curl … https://elevenlabs.io/pricing/api` → "v4 Text to Speech New $0.08 Price per 1K characters … Our fastest and most emotive voice model Audio tags for fine-grained control"; "v3 Text to Speech $0.08 … 5,000 character limit Supports multi-speaker dialogue"; "v2 Multilingual Text to Speech $0.08 Price per 1K characters".
- `curl … https://elevenlabs.io/pricing` → "Starter … $6 per month … Everything in free, plus Commercial License".
- `curl … https://elevenlabs.io/docs/overview/models` → "Model ID … eleven_v4 Our most emotionally rich, expressive speech synthesis model"; "Content creation Use eleven_v4 or eleven_multilingual_v2"; character limits "eleven_v4 100,000 … eleven_v3 5,000".
- `curl … https://elevenlabs.io/docs/api-reference/text-to-speech/convert` → "model_id string Optional Defaults to eleven_multilingual_v2"; "voice_settings object or null Optional Voice settings overriding stored settings for the given voice … applied only on the given request".
- `curl … https://elevenlabs.io/docs/api-reference/voices/settings/update` → "speed double or null Optional Defaults to 1 Adjusts the speed of the voice … values greater than 1.0 speed it up" (no range stated on this page).
- `curl … https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps` → response `"alignment": { "characters": […], "character_start_times_seconds": […], "character_end_times_seconds": […] }` "Generate speech from text with precise character-level timing information".

### E408 · clyde voice code today (read, not run)
- `sed -n 1,40p assets/starter/scripts/elevenlabs.mjs` → line 3 `const model = 'eleven_multilingual_v2';`, line 24 `body: JSON.stringify({ text, model_id: model })` (no `voice_settings`, no timestamps endpoint).
- `sed -n 1,80p assets/starter/scripts/voice.mjs` → pinned Kokoro files with sha256 (lines 7–12), `KokoroTTS.from_pretrained(resolve('.cache/model'), { dtype: 'q8', device: 'cpu' })` (line 34), line 59 `model.generate(line, { voice: story.voice, speed: 0.99 })`.
- `cat assets/starter/package.json` → `"kokoro-js": "1.2.1"`, `"onnxruntime-node": "1.21.0"`, `"remotion": "4.0.549"`.
- `grep -rln -i "kokoro|elevenlabs|narration" assets/three` → no files; `references/three.md:22` "Keep the untouched recording" (the Three.js path takes a supplied take; voice generation lives only in the classic starter).
- `SKILL.md:61` "recommend Eleven v3 or Eleven v4 in ElevenLabs Text to Speech" (iPad handoff); `references/generation.md:7` "Use `VOICE=elevenlabs` … For a requested local voice use `af_heart`. Use `am_michael` for a local male voice".

### E409 · Runway Developer API (model router)
- `curl … https://docs.dev.runwayml.com/guides/pricing/` → "Credits can be purchased for $0.01 per credit"; "gen4.5 12 credits per second"; "kling_4 (720p) … List price: 15.7 … credits per second"; "kling_4 (1080p) … List price: 23.5"; "seedance2_5 (720p) 30 credits per second of output … reference images and audio are free (80 credit minimum per generation)"; "happywan (720p) 10 credits per second of output"; image "gen4_image 5 credits per 720p image".
- `curl … https://docs.dev.runwayml.com/guides/models/` → catalog rows: "Gemini Omni 1.2 Flash gemini_omni_flash_1.2 Video generation from text, keyframes, or references at 360p through 4K … From $0.02/sec"; "Kling 4.0 kling_4 720p or 1080p video for 3–30 seconds, from text, frames, and image or video references … From $0.157/sec"; "Seedance 2.5 seedance2_5 Cinematic video up to 30 seconds at 480p, 720p, 1080p, and 4K, with a large reference budget for images, videos, and audio … From $0.20/sec"; "MiniMax H3 hailuo3 Multimodal video generation with text, image, video, and audio references … From $0.10/sec"; "Gen-4.5 gen4.5 Runway's state-of-the-art text to video and image to video model … $0.12/sec"; "HappyWan happywan Alibaba's successor to WAN 3.0: … 2–45s duration, keyframes, image, video, and audio references … From $0.05/sec"; "GPT Image 2.6 Flare … From $0.02/image"; "MiniMax H3 Image … up to 16 references … From $0.03/image".
- `curl … https://docs.dev.runwayml.com/api/` → 2,200 bytes (JS shell); per-model request parameters not readable.
- WebFetch `https://runway.com/terms-of-use` (redirect from runwayml.com) → §4.4 "The Company does not claim ownership of any of your Inputs or Outputs"; "the Company does not restrict your commercial use of your Outputs"; §4.4 grants Runway a licence to use Inputs and Outputs for model training; §1 apps for end users must display "Powered by Runway".
- `npm view @runwayml/sdk version license time.modified --json` → `"4.32.0" "Apache-2.0" "2026-12-08T20:48:13Z"`.

### E410 · fal.ai (model router)
- `curl … https://fal.ai/pricing` → "Video models are billed by output unit — per second or per video"; "Kling Video v3 Image to Video [Pro] Price $0.17 / second"; "Kling O3 Reference to Video [Pro] Price $0.11 / second"; "Seedance 2.5 Reference to Video Price $0.47 / second … 720p"; "Seedance 2.0 Mini … $0.15 / second"; "H3 Max Turbo Text to Video Price $0.04 / second … 768p".
- WebFetch `https://fal.ai/terms` → §4(a) licence "for your own personal or internal business use"; §4(c) Fal does not "entitle Company to any intellectual property rights in any Output Content"; terms "don't directly say who owns Output Content"; §14(b) third-party models "may be subject to additional terms".
- `npm view @fal-ai/client version license time.modified --json` → `"1.11.0" "MIT" "2026-11-14T08:51:30Z"`.

### E411 · MiniMax (H3 video API, speech-2.8)
- `curl … https://platform.minimax.io/docs/guides/pricing` → "MiniMax-H3 Quality first … 2K $0.13 … 768P $0.08" (per output second); "Input Image … $0.04 … The first 5 images per task are free"; task types "Reference ref MiniMax-H3 … Image, video, audio"; TTS "speech-2.8-hd Real-time synthesis with volume/pitch/speed/mixing controls … $100 / M characters"; "speech-2.8-turbo … $60 / M characters".
- `curl … https://platform.minimax.io/docs/guides/video-generation` → "MiniMax-H3 768P / 2K 4–15 seconds"; "Reference entry Images: ≤ 9 … aspect ratio (width/height) in 2:5 – 5:2"; `generate_audio` "false : output a silent video".
- Commercial terms of the MiniMax API were not opened (logged [U]).

### E412 · Kling and Seedance official pages (JS-rendered)
- WebFetch `https://klingai.com/global/dev/pricing` → 301 to `https://kling.ai/dev/pricing`; WebFetch there → "The page content … doesn't include any Kling model pricing" (title and "API Service" only). `curl` of the old URL → 67 bytes of text.
- `curl … https://www.byteplus.com/en/product/seedance` → "Dreamina-seedance-2.5 API Now Fully Available"; "30s direct output Multi-reference assets"; "Direct Every Detail with 50 References … images, video, and audio references"; "Resolution options: 480P / 720P Video duration: 4 to 30 seconds"; plan prices show "Loading pricing…" (JS). WebFetch of `docs.byteplus.com/en/docs/modelark/seedance-2-5` → navigation only.
- Prices for both therefore come from the resellers in E409/E410.

### E413 · Black Forest Labs pricing
- `curl … https://bfl.ai/pricing` → "FLUX 3.1 Video Quality 50% off until 23 Dec … Reference → Video, HD $0.13 $0.065 /s … FHD $0.23 $0.115 /s"; "FLUX 3.1 Image Fast 25% off until 31 Dec 1K $0.015 $0.01125 /img"; "FLUX 3.1 Image Quality … 1K $0.03"; "FLUX 3 Image Klein … 1K $0.009 /img".

### E414 · Pages with no readable prices
- `curl … https://lumalabs.ai/api/pricing` → text mentions "Ray3.2 API", "Multi-Keyframe … up to 16 keyframes", "1080p output", "Prices are approximate and based on billing tokens"; `grep -o '\$[0-9]'` → no matches.
- `curl … https://platform.vidu.com/` → 10 bytes of text (JS shell).
- `curl … https://www.hume.ai/pricing` → 7,381 bytes; `grep '\$[0-9]'` → no matches.

### E415 · Cartesia Sonic 3.6
- `curl … https://cartesia.ai/pricing` → "Pro $5 /mo … 100K credits / month … Everything in Free, plus Commercial use license"; "Text to Speech Sonic-3.6 Minutes included monthly ~27 ~133 ~1,667 ~10,667".
- `curl … https://docs.cartesia.ai/build-with-cartesia/sonic-3/volume-speed-emotion` → "generation_config.speed … ranging from 0.6 to 1.5 inclusive"; "Sonic treats speed as guidance, not a strict multiplier"; "Professional Voice Clones … don't support request-time speed adjustments".
- `curl … https://docs.cartesia.ai/api-reference/tts/sse` → request fields `"add_timestamps": false, "add_phoneme_timestamps": false`.

### E416 · Weight licences
- HF API (E401) and licence files: `curl -s "https://huggingface.co/api/models/<m>"` → siblings with "licen"; `curl -s -L https://huggingface.co/<m>/resolve/main/<file>` into `$W/lic/`.
  - `MiniMaxAI/MiniMax-H3` LICENSE line 5: "“Excluded Territories” means the European Union, the United Kingdom, the Republic of Korea and the United States of America."; line 36: separate authorization above "20 million US dollars … in yearly revenue"; line 37: must display "MiniMax H3" on a commercial product's UI.
  - `tencent/HunyuanVideo-1.5` LICENSE line 3: "THIS LICENSE AGREEMENT DOES NOT APPLY IN THE EUROPEAN UNION, UNITED KINGDOM AND SOUTH KOREA".
  - `IndexTeam/IndexTTS-2.5` LICENSE line 18: separate licence above "100 million monthly active users" or "RMB 1 billion" revenue; line 28: may not use it "to improve any AI model, except … or non-commercial AI models".
  - `Lightricks/LTX-2.5` README (model card) lines 13–14 `license_name: ltx-2.x-community-license-agreement`; line 97–98 "Under $10M annual revenue … Commercial and production use at no cost under the LTX-2.x Community License"; `Lightricks/LTX-2` README line 101 "The code … Apache License 2.0. The LTX models are not part of that".
  - Apache-2.0 weights: `Wan-AI/Wan2.2-*`, `hexgrad/Kokoro-82M`, `black-forest-labs/FLUX.2-klein-4B`, `Qwen/Qwen-Image`, `openbmb/VoxCPM2`. MIT: `ResembleAI/chatterbox`. Non-commercial: `FLUX.2-dev`, `FLUX.1-dev`. Research-only: `Qwen/Qwen-Image-2.1` (`qwen-research`).

### E417 · READMEs (hardware and controls)
- `curl -s https://raw.githubusercontent.com/Wan-Video/Wan2.2/HEAD/README.md` → line 26 "supports both text-to-video and image-to-video generation at 720P resolution with 24fps and can also run on consumer-grade graphics cards like 4090"; model table lines 111–115 (T2V-A14B, I2V-A14B, TI2V-5B, S2V-14B, Animate-14B); no multi-image reference mode listed.
- `curl … Lightricks/LTX-2.5/resolve/main/README.md` → line 137 "multiple shots that hold character identity, environment, lighting, voice, and visual style across cuts"; line 389 "The dev transformer is fully trainable … LoRAs and IC-LoRAs"; LTX-2 README line 62 "In cases of GPU memory constraints, consider `--quantization fp8-cast --offload {cpu, disk}`".
- `curl … resemble-ai/chatterbox/HEAD/README.md` → line 9 "Resemble AI does not sell text-to-speech … The code stays public as an archive under the MIT license, with no support, updates, or paid tier"; line 39 Chatterbox-Nano "running 3x faster than realtime on 8 CPU cores"; line 37 "Paralinguistic tags … `[laugh]`".
- `curl … OpenBMB/VoxCPM/HEAD/README.md` → line 48 "Voice Design — Create a brand-new voice from a natural-language description alone (gender, age, tone, emotion, pace …)"; line 54 "Weights and code released under the Apache-2.0 license, free for commercial use"; line 275 device values "`auto`, `cpu`, `mps`, `cuda`"; line 53 "RTF as low as ~0.3 on NVIDIA RTX 4090" (no CPU RTF given).
- `curl … index-tts/index-tts/HEAD/README.md` → line 40 "Speaking speed control via `duration_factor` (0.5x–2.0x duration)"; line 43 precise duration control "not yet enabled in this release"; lines 254–301 emotion controls.

### E418 · Package registries
- `npm view kokoro-js version license peerDependencies engines time.modified --json` → `"1.2.1" "Apache-2.0" "2025-05-03T04:47:02Z"`; `npm view kokoro-js versions` → last `1.2.1`.
- `npm view @google/genai …` → `"3.11.1" "Apache-2.0" "2026-12-16"`; `npm view @elevenlabs/elevenlabs-js …` → `"2.85.0" "MIT" "2026-12-17"`.
- `asr/bin/python -I -m pip index versions <pkg>` → `chatterbox-tts (0.1.7)`; `voxcpm (2.0.3)`; `kokoro (0.7.16)`; `indextts` → "No matching distribution found".

### E419 · WebSearch landscape scans (via search; leads only)
- "best AI video generation API character reference images December 2026 …" → names Seedance 2.0/2.5, Kling 3.0/4.0, Runway Gen-4, Vidu Q3; fal comparison: Seedance 2.0 reference pipeline "up to 9 images, 3 videos, and 3 audio clips".
- "open-weight video generation model reference-to-video …" → names Wan-Animate-2, MiniMax H3, LTX-2.5, MAGI-2, HunyuanVideo 1.5.
- "expressive text-to-speech API speed control …" → names Eleven v4, Gemini Flash TTS, xAI TTS, Cartesia Sonic, Inworld TTS-1.5, Deepgram Aura-2.

### E420 · Install and model checksums
- `cd $SP && npm i --no-audit --no-fund kokoro-js@1.2.1 onnxruntime-node@1.21.0` → "added 56 packages in 17s".
- `curl -fsSL https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/<file>`; `sha256sum` → `df34b4f9…a36f config.json`, `77a02c8e…0a34 tokenizer.json`, `be1cb066…5d20 tokenizer_config.json`, `fbae9257…1478 onnx/model_quantized.onnx` — identical to the pins in `assets/starter/scripts/voice.mjs:7–12`. Model folder 89 MB.

### E421 · Words per second against `speed`
- `node scripts/speed.mjs $SP/model $SP/out` (an original 63-word test paragraph, not from the video; `dtype: 'q8', device: 'cpu'`) → load 0.6 s; per voice and speed `dur_s / wps(file) / synth_s`:
  - am_michael 0.99: 22.35 / 2.82 / 12.2 · 1.15: 20.10 / 3.13 / 10.7 · 1.3: 17.63 / 3.57 / 9.1 · 1.45: 14.63 / 4.31 / 7.7
  - af_heart 0.99: 20.25 / 3.11 / 10.3 · 1.15: 18.52 / 3.40 / 9.2 · 1.3: 16.68 / 3.78 / 8.6 · 1.45: 13.30 / 4.74 / 6.8
- `lr/bin/python -I scripts/measure.py $SP/out` (librosa split top_db 35; pyin fmin 60 fmax 500; p5–p95) → first-to-last-speech pace `wps_span`, longest gap, F0 median and range:
  - am_michael 0.99: 2.95 wps, 0.58 s, 110 Hz, 15.8 st · 1.15: 3.28, 0.42, 111 Hz, 15.3 st · **1.3: 3.74, 0.42, 114 Hz, 10.6 st** · 1.45: 4.53, 0.35, 112 Hz, 10.1 st
  - af_heart 0.99: 3.23, 0.48, 196 Hz, 8.6 st · 1.15: 3.52, 0.38, 194 Hz, 8.7 st · **1.3: 3.91, 0.32, 193 Hz, 8.8 st** · 1.45: 4.93, 0.38, 193 Hz, 7.9 st
  - Reference for comparison: 3.66 words/s (E103, E205) and 16.5 st p5–p95 with fmax 400 (E113).

### E422 · Intelligibility and determinism
- `asr/bin/python -I scripts/asr.py $SP/out` (faster-whisper small.en, int8, CPU; WAV → 16 kHz via ffmpeg, loaded with `wave`, passed as an array) → word-sequence ratio vs script: af_heart 1.0 / 1.0 / 1.0 / 0.952 and am_michael 0.96 / 1.0 / 0.96 / 0.976 at speeds 0.99 / 1.15 / 1.3 / 1.45.
- `node scripts/det.mjs $SP/model $SP/out2/am_michael_1.3_rerun.wav && sha256sum out/am_michael_1.3.wav out2/am_michael_1.3_rerun.wav` → both `250ebe39e2934707982b0de30dfef5514cd5f1435d49812da5bffb53d0a79b8a` (bit-identical rerun).
- Result: PASS for pace (speed ≈1.25–1.3 reaches 3.7 words/s, intelligible, deterministic, ≈0.5× real-time synthesis on this CPU). Partial for expressiveness: pitch range 8.8–10.6 st at that speed, against 16.5 st in the reference.

### E423 · Model cards: Omni frame rate, TTS status
- `curl … https://ai.google.dev/gemini-api/docs/models/gemini-omni-flash` → "**Output video** 3s-15s (360p/720p/1080p/4K, 24 FPS; 3s-10s for first and last frame interpolation and per-turn video extension up to 30s total)"; "Latest update November 2026"; "Shut down: `gemini-omni-flash-preview`".

## Step 9 research · Claude skills, plugins, MCP connectors, SFX and music sources, analysis-only tooling · E450–E476

*Notes from part file `data/evidence-research-skills-sound.md` (merged and deleted):*
> Written by the Step 9 "skills-sound" research agent on 18 Dec 2026.
> Conventions: every Bash block starts with `R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4`. clyde paths are relative to `/home/user/gwyn-studio/.claude/skills/clyde` (BASE 82d876299d6d16749ec22bc20da4f9d196b6fea7, unmodified, read only). Scratch: RAW=`/tmp/claude-0/s/567136151968/scratchpad/research-skills-sound/raw` (downloaded READMEs and data, untrusted, read as text only) and SP=`/tmp/claude-0/s/567136151968/scratchpad/spike-skills-sound` (spike). Nothing under `.claude/skills/` was changed. No Canva design, video or import was created. No narration is quoted. No frames were opened. Nothing came from memory.
> GitHub search API: 13 calls in all (9 discovery, 4 verification batches), `sleep 2` between calls.

### E450 · clyde audio today: the Three.js path takes a supplied mix; only the classic starter synthesizes score and Foley
- `grep -n "sound.m4a" assets/three/encode.mjs` → `18: const sound = 'assets/sound.m4a'`
- `sed -n 5p assets/three/README.md` → "The only sample audio is a locally synthesized click and chime made by the demo command. Keep it out of production."
- `sed -n 1,3p assets/starter/scripts/sound.mjs` → `// Original score and Foley, synthesized at the speech model's native rate.` · `export const rate = 24000;`; line 20 `let seed = 253; const noise = () => (seed = (seed * 16807) % 2147483647) …` (seeded, deterministic).
- `sed -n 37p references/direction.md` → "A `sound` event adds `bell`, `pencil`, `rub`, `step`, `pop`, `bark`, `bounce`, `wind`, `clap`, `squeak`, `cough`, `ping`, `clack`, `swish`, `strain` or `impact`. Each is synthesized."
- `sed -n 1p assets/starter/scripts/align.mjs` → `// Local English CTC forced alignment. No transcript or recording goes to the model host.`
- `sed -n 9p assets/three/README.md` → "Use Node.js 22 or newer, npm, Chromium with WebGL 2, FFmpeg, ffprobe, Python 3, Pillow and NumPy."

### E451 · Skills catalog and enabled lists
- `SearchSkills ["video","animation","remotion","three.js","motion graphics","captions","voiceover","YouTube Shorts"]` → `{"results":[]}`
- `SearchSkills ["sound effects","music","text to speech","audio","shorts","storyboard","cartoon","video editing"]` → `{"results":[]}`
- `ListSkills` (no filter) → 15 enabled skills: android-widget-builder, iphone-widget-builder, artifact-emulator, docs, google-workspace, computer-use, chrome-browser, built-in-browser, deep-research, import-memory, morning, skill-creator, xlsx, pptx, pdf, docx. None is about video, animation or audio.
- `ListPlugins` → `{"results":[]}` (no claude.ai plugin enabled).

### E452 · SearchPlugins, video query (10 results, none enabled)
- `SearchPlugins ["video","animation","remotion","three.js","motion graphics","captions","voiceover","YouTube Shorts"]` →
  - **Remotion** · community · authored_version 4.0.528 · 12 skills incl. `remotion-captions`, `remotion-multimedia`, `remotion-render` · upstream null.
  - **animation-studio** (Afaq Rashid) · community · v1.1.0 · "every frame is drawn in code and the soundtrack is synthesized in code … 1080p MP4: 16:9, or vertical 9:16" · upstream null.
  - **Video Creation Skills** (Himanshu Sikaria) · partner · v1.0.5 · "voices with a free local voice by default … word-synced captions" · upstream `github.com/himanshu-sikaria/video-creation-skills`.
  - **video-shotcraft** (Wei Yihao) · community · v1.0.0 · "Remotion using shot recipes … SFX" · upstream null.
  - **Video Merger** (MegaScenes, remote MCP) · **AI Video Editor & Timeline by ManyMotions** (remote MCP) · **Scroll Animation Workflow** · **Video Factory** ("drives the Video Factory app on your Mac"; author's paid product) · **VideoDB** (partner, remote, "Processing and GPU sandbox compute use account credits", upstream `github.com/video-db/skills`) · **Birthday Video Maker** (remote).

### E453 · SearchPlugins, sound and music query (10 results, none enabled)
- `SearchPlugins ["sound effects","music","text to speech","ElevenLabs","audio","SFX","royalty free","podcast"]` →
  - **Abracadabrax AI Background Music Generator**, **Abracadabrax AI Song & Music Maker**, **Abracadabrax Podcast Intro & Jingle Maker** · remote MCP · "rendered with your Abracadabrax credits".
  - **AudioPod** · remote MCP · transcribe, stems, noise removal.
  - **Audiorective** · "Web Audio toolkit … React, three.js, and PlayCanvas bindings".
  - **Music Catalog Diligence**, **claude-music** (Apple Music control), **Cast**, **wechat-audio-toolkit**, **Audionotes** · off-topic.

### E454 · Connectors already in this session
- `ListConnectors` → Canva (connected, enabledInChat true) · Clay (connected, enabled) · Google Drive (connected, enabled) · Gmail and Google Calendar (not_connected) · n8n (needs_reconnect) · Personal Finance (enabledInChat false). No audio, TTS or video-generation connector other than Canva.

### E455 · MCP registry search
- `SearchMcpRegistry ["sound effects","music generation","text to speech","ElevenLabs","video generation","freesound","stock audio"]` → none installed: **ElevenLabs** ("Manage your ElevenAgents voice agents"; tools `agents_*`) · **Tella** (`add_sound_effect` …) · **AI Producer by OpusClip** (`build_captions`, `find_broll` …) · **Descript** (`transcribe_audio_video` …) · **Cardboard** (`detect_scenes`, `caption_from_transcript` …) · General Translation, Levels, Listen Labs, Resend, Helena (off-topic).

### E456 · Canva connector: what create-video and import-claude-motion-from-url actually take (tool schemas, read only)
- `ToolSearch select:mcp__Canva__create-video,…import-claude-motion-from-url,…` →
  - create-video: "Produces a Canva video from a complete production specification, generating the footage, speech, music and sound". `output.duration_seconds` min 5 max 30; `aspect_ratio` enum `9:16`,`16:9`; `resolution` enum `480p`,`720p`,`768p`; `engine` enum `seedance`,`h3max`; audio: "Uploaded audio files, exact real-person voice cloning and independent narration tracks are not supported"; storyboard dialogue "at most 3 spoken words per second"; non-h3max engines need a word-for-word AI-limit heads-up and explicit approval; reference images must be real Canva asset IDs or `generate` (fictional).
  - import-claude-motion-from-url: "Import a Claude Motion video into the user's Canva account … `url` … Must be an https://*.claudeusercontent.com URL, and expires within a few minutes."

### E457 · Canva video production guides (read only; nothing generated)
- `mcp__Canva__get-video-production-guide` (no id) → 83 guides, mostly product ads, try-ons and seasonal person-photo films; style guides on h3max only: `type-pop`, `cut-paper-theatre`, `ink-mischief`, `pixel-playground`, `kids-drawing-alive`, `scan-to-real`, `locked-transformation`; free film `generic` (seedance, h3max).
- `… production_guide_id=generic engine=seedance` → `"engines":{"seedance":{"max_duration_seconds":30,"min_duration_seconds":5,"resolutions":["480p","720p"]}}` · `"dialogue_max_words_per_second":3` · `"not_supported":["external narration files","generated storyboard image sheets","arbitrary timed overlays","unverified factual claims"]` · brief: "Prohibited: captions, subtitles, watermarks, added text" · `"text_capabilities":{"arbitrary_timed_overlays":false,…}` · output_defaults 480p.
- `… production_guide_id=ink-mischief` → `"engines":{"h3max":{"max_duration_seconds":15,"min_duration_seconds":5,"resolutions":["768p"]}}` · `"speech_modes":["none"]` · constraints "no 3D … no captions, titles, logos, slogans or added text; no dialogue or narration".

### E458 · Canva Help Center answer (read only)
- `mcp__Canva__help` ("AI video generation … clip length, resolution, audio, commercial use in monetized YouTube Shorts") → "there isn't one clip-length, resolution, aspect-ratio, or audio specification that applies to every model" · "**Image to Video** … produces **no audio** and offers clips up to **15 seconds**" · "Don't treat generation in Canva as a blanket clearance for a monetized YouTube Short. Check the applicable AI-generated-content terms …"

### E459 · Canva pricing page blocked; price unverified
- `curl -s -m 20 -o /dev/null -D - https://www.canva.com/pricing/` → `HTTP/2 403` · `cf-mitigated: challenge` · `server: cloudflare` (site bot challenge, not the session proxy). `WebFetch https://www.canva.com/pricing/` → "HTTP 403 Forbidden". Blocked host: **www.canva.com**.
- `WebSearch "Canva Pro price 2026 AI video generation limit per month Video Clip"` (18 Dec 2026) → third-party figures conflict (Pro "$12 to $18 a month"; AI allowance quoted as 500/month, 150 credits, or 2,000/200/20 by tier; one source says video clips are not on Free). Price unverified (host blocked; checked via WebSearch on 18 Dec 2026).

### E460 · Discovery searches (9 calls)
Command form: `gh api -X GET search/repositories -f q='<q>' -f sort=stars -f per_page=10 --jq '.items[]|[.full_name,.stargazers_count,(.license.spdx_id//"none"),.archived,.pushed_at,.html_url]|@tsv'`
| q | hits (name stars licence pushed) |
|---|---|
| `sound effects cc0 stars:>50 pushed:>2025-06-01` | wyzowl/sfx-kit 561 CC0-1.0 2026-10-20 · maximilianfeix/plinkfx 172 NOASSERTION · owoevan-dev/sfx-skill 98 MIT 2026-12-17 |
| `topic:sound-effects stars:>100 pushed:>2025-06-01` | Leonxlnx/earshot 7401 MIT 2026-11-22 · Keys-Wasserman/Imagination-Studio… 1385 Apache-2.0 · KilledByAPixel/ZzFX 838 MIT 2026-11-03 · kanaworksai-hue/audio-studio-mcp 754 MIT · wyzowl/sfx-kit · supercollider/sc3-plugins 556 GPL-2.0 · increpare/bfxr2 380 MIT · LuminaBench/lumina-sfx 372 NOASSERTION · mirli-ai/soundbox 365 MIT · ORelio/Sound-Manager 317 none |
| `remotion skill claude stars:>50 pushed:>2025-06-01` | Vincentwei1021/video-shotcraft 27733 Apache-2.0 · NanmiCoder/cc-haha 15873 · mromidev/claude-animated-shorts 7184 MIT · Vincentwei1021/anything2explainer 4147 · zhuyansen/awesome-claude-video-skills 3972 · doorlessai/explainer-video 3297 MIT · Vincentwei1021/video-talkcraft 2878 · haidrrrry/claude-remotion-skill 1880 MIT · howseen-ai/claude-motion-design 968 MIT · AgriciDaniel/claude-shorts 879 MIT |
| `claude skills video stars:>100 pushed:>2025-06-01` | tt-a1i/archify · Vincentwei1021/video-shotcraft · doorlessai/stickman-video-director 12363 MIT · rehan-remade/universal-modder · bangtutorial/bang-motion 3832 MIT · nateherkai/herk-edit-kit · UnderleveledBuilder/awesome-short-drama-skills · Agentchengfeng/chengfeng-videocut-skills … |
| `sfx generator javascript stars:>50` | Ronald106/Surviv.io (irrelevant) |
| `freesound api stars:>20` | MTG/freesound-python 160 MIT 2026-10-22 · g-roma/freesound.js 62 none · MTG/freesound-juce 38 MIT 2021 |
| `cc0 music royalty free stars:>30 pushed:>2025-06-01` | (0 results) |
| `background music generator offline stars:>100 pushed:>2025-06-01` | (0 results) |
| `animation-studio claude plugin synthesized soundtrack` | (0 results) |

### E461 · Repository metadata (4 batched verification calls, `--jq '.items[]|[.full_name,(.license.spdx_id//"none"),.archived,.pushed_at,.stargazers_count]|@tsv'`)
| full_name | licence | archived | pushed | stars |
|---|---|---|---|---|
| Leonxlnx/earshot | MIT | false | 2026-11-22 | 7401 |
| KilledByAPixel/ZzFX | MIT | false | 2026-11-03 | 838 |
| wyzowl/sfx-kit | CC0-1.0 | false | 2026-10-20 | 561 |
| LuminaBench/lumina-sfx | NOASSERTION | false | 2026-11-28 | 372 |
| MTG/freesound-python | MIT | false | 2026-10-22 | 160 |
| owoevan-dev/sfx-skill | MIT | false | 2026-12-17 | 98 |
| SYSTRAN/faster-whisper | MIT | false | 2026-12-17 | 27589 |
| m-bain/whisperX | BSD-2-Clause | false | 2026-11-21 | 26914 |
| facebookresearch/demucs | MIT | **true** | 2024-04-24 | 10454 |
| librosa/librosa | ISC | false | 2026-12-17 | 10200 |
| Breakthrough/PySceneDetect | BSD-3-Clause | false | 2026-12-05 | 5843 |
| Vincentwei1021/video-shotcraft | Apache-2.0 | false | 2026-12-17 | 27733 |
| remotion-dev/skills | none | false | 2026-12-14 | 9660 |
| kanaworksai-hue/audio-studio-mcp | MIT | false | 2026-12-11 | 754 |
| mirli-ai/soundbox | MIT | false | 2026-12-17 | 365 |
| video-db/skills | MIT | false | 2026-12-17 | 163 |
| himanshu-sikaria/video-creation-skills | MIT | false | 2026-12-17 | 1 |
| adefossez/demucs (`fork:true`) | MIT | false | 2026-10-26 | 3717 (fork) |
| owoevan-dev/music-skill | MIT | false | 2026-12-16 | 471 |
| increpare/bfxr2 | MIT | false | 2026-12-15 | 380 |

### E462 · Latest tags (`git ls-remote --tags --refs --sort=-v:refname https://github.com/OWNER/NAME | head -3`)
- wyzowl/sfx-kit `v1.0.0` · Leonxlnx/earshot `v1.0.0, v0.4.1, v0.4.0` · owoevan-dev/sfx-skill `v0.5.0, v0.4.0, v0.3.0` · owoevan-dev/music-skill `v0.16.1, v0.16.0, v0.15.0` · KilledByAPixel/ZzFX `v2.29, v2.28, v2.27` · LuminaBench/lumina-sfx `v1.5.0, v1.1.0, v1.0.0` · MTG/freesound-python `v1.1`
- Breakthrough/PySceneDetect `v0.7.4` · SYSTRAN/faster-whisper `v1.2.1` · m-bain/whisperX `v3.8.6` · facebookresearch/demucs `v4.0.1` · adefossez/demucs `v4.1.0` · librosa/librosa (tags not v-prefixed; sort unhelpful, see PyPI)
- Vincentwei1021/video-shotcraft `showcase-media, gallery-media` (no version tags) · himanshu-sikaria/video-creation-skills, video-db/skills, remotion-dev/skills: no tags.

### E463 · Package registries and the venvs that ran here
- `asr/bin/pip index versions <pkg>` → scenedetect `0.7.4` · faster-whisper `1.2.1` · whisperx `3.8.6` · librosa `1.1.0` · demucs `4.1.0` · earshot `1.2.2` · freesound-python `0.1` · pyloudnorm `0.2.0` · freesound: "No matching distribution".
- `curl -s https://pypi.org/pypi/earshot/json` → `'summary': 'Ridiculously fast & accurate voice activity detection'` · `'Repository': 'https://github.com/pykeio/earshot'` → **PyPI `earshot` is a different project** (name collision with Leonxlnx/earshot).
- `npm view zzfx version license main time.modified --json` → `"version": "1.4.0", "license": "MIT", "main": "ZzFX.js", "time.modified": "2026-10-01T17:46:36.331Z"`.
- Installed: `asr` venv faster-whisper 1.2.1, ctranslate2 4.9.3, scenedetect 0.7.4, opencv-python 5.1.0.95 · `lr` librosa 1.1.0 · `dm` demucs 4.1.0, torch 2.16.0+cpu.

### E464 · wyzowl/sfx-kit (CC0)
- `curl -s https://raw.githubusercontent.com/wyzowl/sfx-kit/HEAD/README.md` → "320 original sound effects for videos, animations and interfaces … Free for any use, commercial or not: `[CC0](LICENSE)`, no credit required." · "Every sound is a WAV file (48 kHz, 24-bit), 67 MB in all." · "start it at that moment minus its `sync.at`" · "True peak at or under −3 dBTP" · "Every sound is synthesised by code … No recordings, samples or other sound libraries went into any of them."
- `curl …/HEAD/LICENSE | head -3` → "Creative Commons Legal Code / CC0 1.0 Universal".
- `curl -o sfx-kit.sounds.json …/v1.0.0/sounds.json` (637,217 bytes) → `license CC0-1.0`, `version 1.0.0`, format `pcm_s24le 48000`; 320 records, each with `file`, `sha256`, `sync{at,meets}`, `level{lufs,true_peak_dbtp}`, `under_voiceover_db`, `use_for`, `avoid_for`, `pairs_with`. Categories include impacts 12, cinematic-hits 8, booms-and-bass 15, pops 9, appear-and-vanish 6, shimmers 9, whooshes 9, risers-and-fallers 12, writing-and-drawing 16, foley 12, mechanical 12, money 7, time 6, celebration 5.
- `curl -s https://huggingface.co/api/datasets/wyzowl/sfx-kit` → gated False, license `cc0-1.0`, lastModified 2026-10-20.

### E465 · Spike (Step 9.7, scratchpad only): sfx-kit files verify, mix byte-identically and land on the frame
- `python -I` picks four records from sounds.json; `curl -o $SP/sfxkit-data/<id>.wav https://raw.githubusercontent.com/wyzowl/sfx-kit/v1.0.0/<file>`; `sha256sum` vs record →
  `whoosh-fast-hard sha_match=yes pcm_s24le,48000,2,0.251500` · `impact-medium-firm sha_match=yes pcm_s24le,48000,1,0.174500` · `pop-small-in sha_match=yes …` · `appear-flip-quick sha_match=yes …`
- Mix: `ffmpeg -f lavfi -t 3 -i anullsrc=r=48000:cl=stereo -i impact-medium-firm.wav -i whoosh-fast-hard.wav -filter_complex "[1]…adelay=988|988[a];[2]adelay=1408|1408[b];[0][a][b]amix=inputs=3:normalize=0:duration=first,aformat=sample_fmts=s16[o]" -bitexact out1.wav` (impact sync 0.012 s → target 1.000 s; whoosh sync 0.092 s → target 1.500 s); run twice.
  → `sha256 out1 4df8cd3b3088b303… = out2 4df8cd3b3088b303…` (byte-identical) · `peak in 0.9-1.2 s at 0.9935 s = frame 29.80 @30fps` · `peak in 1.3-1.7 s at 1.5007 s = frame 45.02 @30fps` · ebur128 `Peak: -3.7 dBFS` (matches the record's −3.7 dBTP). **Pass.**

### E466 · Leonxlnx/earshot (MIT code, outputs free for commercial use)
- `curl …/Leonxlnx/earshot/HEAD/README.md` → "It runs on your own computer's CPU as a command line, a Python package, an MCP server and a Claude Code plugin, and every sound it makes is yours to use." · line 32 "Install from GitHub: the name `earshot` on PyPI belongs to another project." · line 64 "Python 3.10 or newer, CPU only; no GPU is used." · lines 67–69 base install "brings numpy, scipy, soundfile, soxr and numba (about 350 MB installed) and no model; nothing is downloaded when a sound is made." · line 84 `listen` extra: "torch, transformers, librosa; the two listening models (about 1.1 GB …)" · line 255 "**Takes**: the same arguments give the same samples; `--seed` and `--n` give other takes." · line 47 "a bank of 252 sound effects stored as code, film sound kits".
- Licence section → "MIT for the code … Everything earshot renders … free for any use, commercial too, without credit. The learned sounds … come from recordings in the public domain (BigSoundBank, Kenney, VCSL, VSCO-2 CE, Karoryfer and CC0 uploads on Freesound …)" · models "CLAP (`laion/larger_clap_general`) Apache-2.0, AST (…) BSD-3-Clause".
- `curl …/HEAD/LICENSE | head -3` → "MIT License / Copyright (c) 2026 Leon Lin"; `pyproject.toml` → `name = "earshot"`, `version = "1.0.0"`, `requires-python = ">=3.10"`.

### E467 · earshot spike not run: auto mode blocked the install
- Attempted: `python3 -m venv $SP/venv && $SP/venv/bin/pip install "earshot @ git+https://github.com/Leonxlnx/earshot@v1.0.0"` (scratchpad only). → "Permission for this action was denied by the Claude Code auto mode classifier." Not retried by any other route. earshot's determinism and CPU timing are therefore unverified here (README claims only).

### E468 · owoevan-dev/sfx-skill and owoevan-dev/music-skill (MIT)
- sfx-skill README → "an Agent Skill for making a game's sound effects … from layers … out of synthesis and real field recordings" · "Synthesis works as soon as the skill is installed. For real recordings … 2.9 GB to fetch" · "FSD50K … the 6,718 screened recordings whose authors dedicated them to the public domain (CC0)" · "It needs Python 3.10 or newer with NumPy" · "It sends nothing anywhere."
- music-skill README → "The agent writes every note, and no audio-generation model is involved." · "FluidSynth plays each sampled part … from licensed SoundFont banks" · "all thirty-one are about 3.6 GB to download and 8 GB installed" · line 216 "Linux (Ubuntu 24.04, Debian 13 or newer) and macOS use the system packages" · line 286 "Every recorded bank is CC0 … Surge XT and Surge XT Effects are GPL-3.0-or-later and run only inside separate GPL programs" · line 306 "The internet only for setup; rendering runs offline on the CPU." · line 323 "Surge XT's oscillators start at a random phase, so a Surge part differs slightly each time".

### E469 · Other SFX repos
- LuminaBench/lumina-sfx `curl …/HEAD/LICENSE` → "Lumina SFX — Split License … 1. Code and documentation — MIT"; README → "royalty-free, with no audio credit required. The library licence prohibits redistributing the collection as a competing sound pack, sample library, training dataset or agent skill." Install `npx skills add LuminaBench/lumina-sfx -g`, "Node.js 22.20 or newer".
- KilledByAPixel/ZzFX `curl …/v2.29/ZzFX.js` → line 65 `this.x = this.CreateAudioContext(); // shared audio context` · line 124 `startFrequency = frequency *= (1 + randomness*2*Math.random() - randomness)` · line 98 default `randomness = .05` · line 419 `const zzfxX = new AudioContext;` → needs Web Audio at import and is random unless `randomness=0`.
- increpare/bfxr2 README → "a tool for making sound effects for games … `make desktop` … `make serve`" (an app, not a library).
- kanaworksai-hue/audio-studio-mcp README badges → "macOS Apple Silicon", "Windows NVIDIA GPU", "Python 3.10 to 3.13".
- mirli-ai/soundbox README → "Free, open-source, local alternative to ElevenLabs and Suno … runs open-weight models on your own computer … MIT licensed." (models and their licences not read).

### E470 · Freesound API terms and docs
- `curl -s -o /dev/null -w '%{http_code}' https://freesound.org/apiv2/search/?query=impact` → `401` (reachable; needs a key).
- `WebFetch https://freesound.org/help/tos_api/` → "Terms for commercial use of the API will be negotiated on a case by case basis with UPF" · "We may charge for this service in the future." · "You will be provided with one Access Key per Application."
- `WebFetch https://freesound.org/docs/api/resources_apiv2.html` → licence filter values "Attribution", "Attribution NonCommercial", "Creative Commons 0" (`filter=license:"Creative Commons 0"`); original download "requires OAuth2 authentication".

### E471 · ElevenLabs Sound Effects and Music APIs
- `WebFetch https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert` → `POST https://api.elevenlabs.io/v1/sound-generation` · `xi-api-key` · `duration_seconds` 0.5–30 · `prompt_influence` default 0.3 · `loop` · `model_id` `eleven_text_to_sound_v2`/`eleven_text_to_sound_v3` · default `mp3_44100_128`; "PCM and WAV at 44.1 kHz require the Pro tier or above"; no seed parameter.
- `WebFetch https://elevenlabs.io/pricing/api` (checked 18 Dec 2026) → Sound Effects "$0.12 per minute", "Royalty-free sound effects from a text prompt" · Music "$0.15 per minute" · "Commercial use licensing on Starter+ plans" · Starter $6/mo, Creator $22/mo, Pro $99/mo, Scale $299/mo, Business $990/mo.
- `curl -s -o /dev/null -w '%{http_code}' https://api.elevenlabs.io/v1/models` → `404` (host reachable from the container).
- clyde already calls ElevenLabs: `references/generation.md:7` "Use `VOICE=elevenlabs` when the user asks for API generation."

### E472 · Kenney audio (CC0)
- `WebFetch https://kenney.nl/assets/impact-sounds` → "130 assets" · licence "CC0 License" linked to CC0 1.0.
- `curl -s -D - https://kenney.nl/assets/impact-sounds` → `HTTP/2 403` · `server: nginx` "You don't have permission to access this resource." (site-side block from this container). Blocked host: **kenney.nl**.

### E473 · Sources that could not be verified
- `WebFetch https://sonniss.com/gameaudiogdc` → page body "One moment, please... Please wait while your request is being verified." (no terms visible). `curl` → `301`.
- `curl -D - https://www.zapsplat.com/license-type/standard-license/` → `403` `cf-mitigated: challenge`; `curl https://incompetech.com/` → "Just a moment..." (Cloudflare challenge). Blocked hosts: **www.zapsplat.com**, **incompetech.com**.
- `curl -o /dev/null -w '%{http_code}' https://www.bbc.co.uk/soundeffects/licensing` → `404`.
- `WebSearch "Pixabay API documentation audio music sound effects endpoint content license"` → official docs list images and videos only; FAQ (via search) says music and sound effects are free for commercial use; no official audio endpoint found.
- `WebSearch "Abracadabrax AI background music generator pricing credits commercial license"` → no Abracadabrax page found.

### E474 · Hugging Face licences (`curl -s https://huggingface.co/api/models/<id>`)
- stabilityai/stable-audio-open-1.0 → gated `auto`, license `other` `stable-audio-community` · stabilityai/stable-audio-open-small → gated `auto`, `other` `stability-ai-community`
- facebook/musicgen-small → `cc-by-nc-4.0` · facebook/audiogen-medium → `cc-by-nc-4.0`
- laion/larger_clap_general → `apache-2.0` · Systran/faster-whisper-medium.en → `mit`

### E475 · Upstream repos of the catalog plugins
- remotion-dev/skills: `curl …/HEAD/LICENSE` → `404`; `…/LICENSE.md` → `404` (no licence file). README → "Remotion maintains a list of Agent Skills … `npx remotion skills add`". `curl …/skills/remotion-captions/SKILL.md` → HTTP 200, 42 lines, `version: 4.0.550`; `remotion-multimedia` 200, `version: 4.0.550`; `remotion-best-practices` 200, `version: 4.0.550`. README line 111 `/remotion-license` "Find Remotion license information".
- himanshu-sikaria/video-creation-skills: LICENSE 200 "MIT License · Copyright (c) 2026 Video Creation Skills contributors"; README line 57 "animated videos also render on Linux with Chrome" · lines 114–116 "Music beds are synthesised on your machine by `engine/scripts/make_music.py` (CC0); sound effects likewise. Kokoro … Apache 2.0 … espeak-ng (GPL-3.0) is installed on your machine by setup". `curl …/engine/scripts/make_music.py` (252 lines) → docstring "mastered to about -20 LUFS so music_bed.py can sit it under narration. Deterministic (fixed RNG seed)." · line 24 `rng = np.random.default_rng(7)`. `skills/social-reel/SKILL.md` 200 (1,958 bytes).
- Vincentwei1021/video-shotcraft: LICENSE 200 "Apache License"; `template/package.json` → `"remotion": "4.0.484"`, `"@remotion/cli": "4.0.484"`, `"react": "19.2.7"`; README line 171 "`MP4`, 1920×1080, 30 fps"; line 252 "SFX come directly from Freesound, downloaded into each video's project." `curl …/references/sfx-sourcing.md` → line 22 "无需 Freesound API key" (no Freesound API key needed) · line 34 licence default `cc0`, `by` allows CC0 and CC BY, rejects BY-NC, Sampling+ and unknown · line 50 files are "Freesound 的高质量有损 MP3 预览" (lossy MP3 previews).
- video-db/skills: LICENSE 200 "MIT License · Copyright (c) 2026 VideoDB"; README "VideoDB does the video work on its servers."

### E476 · Analysis tools: metadata, caveats, and how they did on this video
- Metadata in E461–E463. facebookresearch/demucs is **archived** (2024-04-24); `curl …/adefossez/demucs/HEAD/README.md` line 7 → "**This is the officially maintained Demucs** now that I (Alexandre Défossez) have left Meta"; lines 321–323 → "Demucs code is released under the MIT license … The license of the weights is not clear: MusDB contains some data that were only usable for research purpose."
- `curl …/m-bain/whisperX/HEAD/README.md` line 125 → "To **enable Speaker Diarization**, include your Hugging Face access token … and accept the user agreement"; line 151 "To run on CPU instead of GPU".
- Performance here (from other parts, cited not re-run): PySceneDetect detect-adaptive found 2 scenes (only the 28.0 s hard cut) `data/evidence-visual.md` E17, while the six 7–9-f dissolves needed the YDIF/blend test (E18, E28); faster-whisper medium.en on CPU int8 `load_s 18.9 transcribe_s 33.3 … words 165` (`data/evidence-audio.md` E101; PyAV decoder bypassed with a numpy array); demucs htdemucs CPU `sep_s 23.2`, model from dl.fbaipublicfiles.com (E108); librosa pyin and onsets ran in the `lr` venv (E112/E113).

## Step 9 · adversarial verification of candidates · E500–E531

*Notes from part file `data/evidence-verify.md` (merged and deleted):*
> Checked 18 Dec 2026 from this container. Scratch files: /tmp/claude-0/s/567136151968/scratchpad/verify/ (not in git). B = BASE 82d876299d6d16749ec22bc20da4f9d196b6fea7.

### E500 · GitHub repo metadata (40 repos)
- `gh api -X GET search/repositories -f q="repo:$r fork:true" --jq '.items[]|[.full_name,(.license.spdx_id//"none"),.archived,.pushed_at,.stargazers_count,.fork]|@tsv'` with `sleep 2.2` → verify/meta.tsv.
- Excerpts: `mrdoob/three.js MIT false 2026-12-18T06:08:53Z`; `pmndrs/postprocessing Zlib false 2026-12-18T00:19:29Z`; `remotion-dev/remotion NOASSERTION false 2026-12-17`; `remotion-dev/skills none false 2026-12-14`; `jaisurya-dev-art/rigby2d Apache-2.0 false 2026-12-17`; `hexgrad/kokoro Apache-2.0 false 2025-08-06`; `wyzowl/sfx-kit CC0-1.0 false 2026-10-20`; `facebookresearch/demucs MIT true 2024-04-24`; `adefossez/demucs MIT false 2026-10-26 3717 true(fork)`; `airbnb/lottie-web MIT false 2025-09-01`; `gkjohnson/three-jumpflood-demo MIT false 2025-12-03`. No repo NOT-FOUND; only facebookresearch/demucs archived.

### E501 · Latest tags
- `git ls-remote --tags --refs --sort=-v:refname https://github.com/$r | head -3` → verify/tags.txt.
- three.js r187/r186/r185; `git ls-remote --tags https://github.com/mrdoob/three.js refs/tags/r180` → `9e8635e2…`. postprocessing v7.0.0-beta.16; remotion v4.1.0-alpha2, v4.0.550, v4.0.549; rhubarb v1.14.0; troika v0.54.0; libass 0.17.5; rive-wasm 2.61.0; spine-ts-4.3.14; rigby2d v0.6.2; VoxCPM 2.0.3; LTX-2 v1.6.3; index-tts v2.5.0; sfx-kit v1.0.0; earshot v1.0.0; sfx-skill v0.5.0; music-skill v0.16.1; lumina-sfx v1.5.0; PySceneDetect v0.7.4; faster-whisper v1.2.1; whisperX v3.8.6; adefossez/demucs v4.1.0. No tags: mromi, WinkLore, jumpflood, remotion-dev/skills, hexgrad/kokoro, Wan2.2, flux2, video-creation-skills. video-shotcraft has only media tags (showcase-media, gallery-media).

### E502 · npm metadata
- `npm view $p version license peerDependencies engines time.modified dependencies --json` → verify/npm.txt.
- postprocessing 6.39.6 Zlib peer three `>= 0.168.0 < 0.188.0` modified 2026-11-01. @three.ez/instanced-mesh 0.3.16 MIT peer three `>=0.159.0` dep bvh.js ^0.0.13. roughjs 4.6.6 MIT modified 2023-11-20. @lottiefiles/dotlottie-web 0.84.0 MIT engines node >=18.17.0, 2026-12-15. @remotion/three@4.0.549 MIT peers react >=16.8.0, three >=0.137.0, remotion 4.0.549, @react-three/fiber >=8.0.0. @react-three/fiber 9.8.2 peer react `>=19 <19.4`, three >=0.156. @remotion/captions@4.0.549 MIT deps {} peers {}; latest 4.0.550. troika-three-text 0.54.0 MIT peer three >=0.125.0. lottie-web 5.13.0 MIT 2025-05-21. @remotion/lottie@4.0.549 "SEE LICENSE IN LICENSE.md" peer lottie-web ^5. @rive-app/canvas-advanced 2.61.0 MIT 2026-12-17. @remotion/rive@4.0.549 dep @rive-app/canvas-advanced 2.31.5. @esotericsoftware/spine-threejs 4.3.14 LicenseRef-LICENSE peer three `>=0.162.0 <0.185.0`. @remotion/media-utils@4.0.549 MIT deps remotion 4.0.549, mediabunny 1.66.0. kokoro-js 1.2.1 Apache-2.0 2025-05-03. @elevenlabs/elevenlabs-js 2.85.0 MIT. @google/genai 3.11.1 Apache-2.0 2026-12-16. @runwayml/sdk 4.32.0 Apache-2.0 2026-12-08. @fal-ai/client 1.11.0 MIT 2026-11-14.

### E503 · PyPI
- `pip index versions PKG` → scenedetect 0.7.4, faster-whisper 1.2.1, whisperx 3.8.6, librosa 1.1.0, demucs 4.1.0, voxcpm 2.0.3, pysubs2 1.9.1, earshot 1.2.2; indextts → "No matching distribution found".
- `curl https://pypi.org/pypi/earshot/json` → `earshot 1.2.2 … Repository https://github.com/pykeio/earshot … voice activity detection` (name clash confirmed).

### E504 · Licence files
- `curl https://raw.githubusercontent.com/$r/HEAD/{LICENSE,LICENSE.md,LICENSE.txt,COPYING}` → verify/lic.txt.
- MIT: three.js, mromi ("Copyright (c) 2026 Mr omi"), instanced-mesh, rough, dotlottie-web, cartoon-shorts-kit, jumpflood, stickman, troika, lottie-web, rive-wasm, earshot, sfx-skill, music-skill, video-creation-skills, faster-whisper, demucs, fal-js. postprocessing LICENSE.md = zlib text "Copyright © 2015 Raoul van Rüschen". remotion LICENSE.md "# Remotion License". libass COPYING "ISC License". pysubs2 LICENSE.txt MIT text. Spine "Spine Runtimes License Agreement". index-tts "bilibili Model Use License Agreement". Lumina "Split License". sfx-kit "CC0 1.0 Universal". Apache-2.0: kokoro, sdk-node, VoxCPM, LTX-2 (code), Wan2.2, flux2, video-shotcraft. remotion-dev/skills and rigby2d: no LICENSE/LICENSE.md/LICENSE.txt/COPYING (404).

### E505 · Licence details
- rigby2d: LICENSE-MIT 200, LICENSE-APACHE 200; README:234-237 "licensed under either of MIT … Apache 2.0"; :250 branding is proprietary.
- rhubarb LICENSE.md summary: "released under the MIT license. All its third-party dependencies … MIT, BSD … the resulting lip sync data belongs to you alone".
- Spine LICENSE:8 "(a) each user of the Products obtains their own Spine Editor license, unless you have licensed the Spine Editor and comply with Section 2…".
- Lumina LICENSE:6 "Code and documentation — MIT"; :55-57 "You may not redistribute … as a competing SFX pack, sample library, training dataset or Agent Skill".

### E506 · three@0.180.0 built-ins
- `npm pack three@0.180.0; tar xzf` then: `grep -c 'class MeshToonMaterial' build/three.core.js` → 1; MeshToonMaterial.js:65 `this.gradientMap = null;`; CatmullRomCurve3.js:109; Curve.js:82 `getPointAt( u, optionalTarget )`; MathUtils.js:185 `function smootherstep`; InstancedMesh.js:28; BatchedMesh.js:182.
- `wc -l`: OutlineEffect 489, UnrealBloomPass 492, GodRaysShader 333, BokehPass 218, RenderTransitionPass 267, OutlinePass 776. OutlineEffect.js:200 `object.isMesh === true && … hasNormals === true`; :435 `this.renderOutline = function`.
- Present: CanvasTexture.js, TextGeometry.js, FontLoader.js, helvetiker_bold.typeface.json, LottieLoader.js, libs/lottie_canvas.module.js. LottieLoader.js:39 "deprecated and will be removed with r186. Use lottie-web instead".

### E507 · clyde at BASE
- `git show B:…/film.js` :50 `… sc.transitionIn === 'dissolve' && delta < 6`; :90 `c.globalAlpha = 1 - s(0, 6, f - fadeFrame + 0.85)`.
- world.js :233 MeshLambertMaterial; :324 `export function batch(p)` containing :333 `new T.InstancedMesh(…)`; :343 `export function release()` containing :347 `if (o.isInstancedMesh) garbage.add(o)`; :383 `export function camera(pos, at, fov = 55, roll = 0)`; :459 SpriteMaterial `depthWrite: false`.
- `git grep -n 'function scatter|InstancedMesh' B -- …/three/src/` → scatter() is photoreal.js:970 with InstancedMesh at :1003 (NOT world.js).
- photoreal.js :6 GLTFLoader import; :10 UnrealBloomPass import; :417-423 stylized path `NoToneMapping`, `shadowMap.enabled = false`, `return renderer.render(scene, cam)`.
- references/world.md:127 "…no depth of field, because the depth pass cannot read the drawn cast". encode.mjs:18 `const sound = 'assets/sound.m4a'`. three/README.md:5 "…locally synthesized click and chime…", :9 lists Node 22, FFmpeg, ffprobe, Python 3. sound.mjs:19-20 `let seed = 253` LCG. voice.mjs:7-12 model sha256 map; :59 `speed: 0.99`. elevenlabs.mjs:3 `const model = 'eleven_multilingual_v2'`; :24 body `{ text, model_id: model }` (no voice_settings). factual-shorts.md:31 "Read aloud and shorten before increasing pace." three/package.json three ^0.180.0, three-gpu-pathtracer 0.0.24; starter remotion/@remotion/cli 4.0.549, react 19.2.4, kokoro-js 1.2.1, onnxruntime-node 1.21.0.

### E508 · mromidev/claude-animated-shorts
- `git clone --depth 1 --filter=blob:none --no-checkout` → HEAD e3b817b6 2026-11-01. `git ls-tree` → references/frames 38 files, references/sheets 20 files. Checked out templates/bridge: ink.ts 393 (`:26 import { Pass } from "postprocessing"`, `:29 export const NOINK = 3`), lensblur.ts 139 (`:11 … no frame-to-frame flicker`), paint.ts 720 (`:5 export const rng = (seed…)`), story.ts 348 (`:4 impacts are 7-frame kicks`, `:89 smootherstep glide of 18-40 f`), cast.ts 473. SKILL.md:65 "Composer order: ink → lens pre → lens main → bloom → NEUTRAL tone map → grade"; :57 Kenney CC0 kit props recoloured.

### E509 · WinkLore, stickman
- cartoon-shorts-kit package.json: three 0.169.0, @remotion/three 4.0.539, @react-three/fiber 8.17.10, react 18.3.1; README:149 "There is no kit for interiors, city streets or crowds"; LICENSE-mr-omi, NOTICE.md, SKILL.md 200.
- stickman: `raw …/HEAD/scripts/b5-caption-rig-kit.mjs` → 404. Blobless clone: real path skills/directing-stickman-videos/scripts/b5-caption-rig-kit.mjs, 23,057 B; :29 `'-f','s16le','-ac','1','-ar','16000'`; :44 `Math.sqrt(sum / count) * 4.5` clamped by Math.min(1,…); :567 `lv > 0.38 ? 'open' : lv > 0.14 ? 'mid' : 'closed'`; :116 word-flash caption cards from words.json. README:205 "API Partners", :621 B6 style "inspired by YouTube's @RicksClips3000".

### E510 · wyzowl/sfx-kit v1.0.0
- `curl …/v1.0.0/sounds.json` → dict with 320 `sounds`; record keys include sync{at}, level{lufs,true_peak_dbtp}, under_voiceover_db, sha256. README:44 "48 kHz, 24-bit), 67 MB"; :82-83 "Every sound is synthesised by code … No recordings, samples". HF API datasets/wyzowl/sfx-kit → `license:cc0-1.0`.

### E511 · Sound/skill repos
- earshot pyproject: version 1.0.0, requires-python >=3.10, numpy/scipy/soundfile/soxr/numba; README:29 install from git; :64 "CPU only; no GPU is used"; :68 "about 350 MB"; :84 listen extra "about 1.1 GB to download".
- sfx-skill README:67 "2.9 GB to fetch"; :100 Python 3.10+ NumPy; :160 FSD50K selection.
- music-skill README:219 `sudo apt install fluidsynth …`; :225 "about 3.6 GB to download"; :286 "Surge XT … are GPL-3.0-or-later and run only inside separate GPL programs"; :117 Surge/VST3 output varies.
- video-creation-skills engine/scripts/make_music.py 252 lines; :5 "mastered to about -20 LUFS … Deterministic (fixed RNG seed)"; :15-16 "~-18 LUFS; music_bed.py brings the finished mix to -16"; :24 `default_rng(7)`; README:57 Linux with Chrome; :115 espeak-ng GPL-3.0; skills/social-reel/SKILL.md 200.
- video-shotcraft template/package.json `"remotion": "4.0.484"`; README:171 "1920×1080, 30 fps"; references/sfx-sourcing.md:22 "无需 Freesound API key", :34 cc0 default / NC rejected, :50 Freesound MP3 previews.
- remotion-dev/skills skills/remotion-captions/SKILL.md 42 lines, `version: 4.0.550`; remotion-multimedia 200, remotion-best-practices 200, display-captions.md 148 lines.

### E512 · npm pack inspections
- postprocessing@6.39.6 build/index.js: Math.random at :5969/:5974 (getNoise → NoiseTexture) and :6002/:6420; `new NoiseTexture` only inside GlitchEffect (:6040, :6388) and SSAOEffect (:12294). Classes present: DepthOfFieldEffect, BloomEffect, ShockWaveEffect, ToneMappingEffect, GodRaysEffect, TextureEffect, LUT3DEffect, HueSaturationEffect.
- dotlottie-web@0.84.0 .d.ts: `setFrame(frame: number)`, `static setWasmUrl(url: string)`; dist JS default WASM `https://cdn.jsdelivr.net/npm/@lottiefiles/dotlottie-web@0.84.0/dist/dotlottie-player.wasm` with unpkg fallback.
- @rive-app/canvas-advanced@2.61.0 .d.ts: `locateFile(file: string)`, `advance(sec: number)`.
- @remotion/captions@4.0.549: files README.md, dist, package.json (no LICENSE); dist/create-tiktok-style-captions.js:4 `const createTikTokStyleCaptions = ({ captions, combineTokensWithinMilliseconds, breakOnSilenceAfterMilliseconds, })`.
- @remotion/media-utils@4.0.549 dist/visualize-audio.d.ts present.
- roughjs@4.6.6 bin/core.d.ts:29 `seed?: number;`; bundled/rough.esm.js contains Math.random (1 match).
- troika-three-text@0.54.0 dist :1756 `Defaults to "Roboto Regular" from Google Fonts.`
- @three.ez/instanced-mesh README:34 Sorting, :36 Per-instance opacity.

### E513 · Remotion licence
- `curl raw remotion-dev/remotion/HEAD/LICENSE.md` → "# Remotion License … Individuals and small companies are allowed to use Remotion to create videos for free (even commercial)… Eligibility: an individual; a for-profit organization with up to 3 employees; a non-profit…".
- `curl https://www.remotion.dev/docs/license/pricing` (200) → "Remotion for Creators … $25/mo per seat"; "Remotion for Automators … $0.01 per render, $100/mo minimum".
- `curl https://www.remotion.dev/docs/license/faq` (200) → "Remotion is source-available software, but it is not open source software".

### E514 · Kenney (correction)
- `curl -sS -m 15 -D - -o /dev/null https://kenney.nl/support` → `HTTP/2 403`, `server: nginx`.
- Same with `-A 'Mozilla/5.0'` → `HTTP/2 200`. Page text: "all game assets on the asset pages are public domain licensed (CC0) … even in commercial projects … Attribution is not required". kenney.nl/assets/impact-sounds (browser UA) 200: "Impact Sounds CC0 License 130 assets Released December 19, 2019". The 403 is a user-agent filter, not a container block. Download button goes through a JS `/download-link/` flow (not probed).

### E515 · ElevenLabs
- `curl -A 'Mozilla/5.0' https://elevenlabs.io/pricing/api` (200): "v4 Text to Speech … $0.08 Price per 1K characters"; FAQ "The maximum request size is 10,000 characters for Eleven v4 and Multilingual v2, 5,000 for Eleven v3"; "Starter $6 per month, first month $1"; Sound Effects "$0.12 Price per minute … Royalty-free … MPS (44.1kHz) or WAV (48kHz) output"; Music "$0.15 Price per minute … Commercial use licensing on Starter+ plans … $1.50" finetune.
- `curl https://elevenlabs.io/docs/overview/models` (200): "eleven_v4 100,000 ~100 minutes"; "Use eleven_v4 or eleven_multilingual_v2" for quality. Official pages conflict on the v4 request limit.
- voices/settings/update: "speed double or null Optional Defaults to 1 … values greater than 1.0 speed it up". convert-with-timestamps: `alignment … character_start_times_seconds`. convert: model_id "Defaults to eleven_multilingual_v2".
- text-to-sound-effects/convert: POST /v1/sound-generation; `loop`, `duration_seconds`; output_format "Defaults to mp3_44100_128"; model_id allowed eleven_text_to_sound_v2, eleven_text_to_sound_v3; banner: a model "deprecated and will be removed on January 31, 2027, and `eleven_text_to_sound_v2` on March 1, 2027"; no seed parameter found.

### E516 · Google Gemini API
- docs/omni (200): `gemini-omni-1.2-flash`; "up to 6 reference images per request (up to 3 images per character for up to 2 characters)"; aspect "9:16","16:9"; duration "3 to 15 seconds … defaults to 10 seconds"; resolution 360p/720p default/1080p upscaled/4k upscaled; "negative prompts are not supported"; "All generated videos include SynthID"; first/last frame "3 to 10 seconds".
- docs/models/gemini-omni-flash: "Output video 3s-15s (360p/720p/1080p/4K, 24 FPS…)"; "Latest update November 2026".
- docs/video: "The Veo 3.1 Preview in the Gemini API has been shut down" (Oct 22, 2026).
- docs/pricing: Omni "~$0.07 per second (~$0.70 for a 10s clip …) $0.104/s for 1080p … $0.209/s for 4K"; Nano Banana 2.1 "$0.0336 per 1K image, $0.0504 per 2K image, $0.113 per 4K image"; Gemini 2.5 Flash Image "shut down on March 15, 2027"; 3.8 Flash TTS "$0.00225 per 10s audio through December 31, 2026 … $0.0045 per 10s audio starting January 1, 2027".
- terms: "Google won't claim ownership over that content".
- speech-generation: up to 2 speakers; unary WAV 24 kHz mono. models/gemini-3.8-flash-tts: "Latest update September 2026", replaces gemini-3.1-flash-tts-preview.

### E517 · Runway Dev
- guides/pricing (200): "$0.01 per credit"; `gen4.5 12 credits per second`; `kling_4 (720p)` promo 12 through Nov 30, "List price: 15.7"; `seedance2_5 (720p) 30 credits per second … reference images and audio are free (80 credit minimum per generation)`; `happywan (720p) 10 credits per second`; `gen4_image 5 credits per 720p image`.
- guides/models (200): Kling 4.0 2026-10-23 "From $0.157/sec"; Seedance 2.5 2026-08-07 "up to 30 seconds at 480p, 720p, 1080p, and 4K"; HappyWan 2026-12-07 "2–45s"; GPT Image 2.6 Flare 2026-11-05 "From $0.02/image … transparent backgrounds".
- runway.com/terms-of-use (redirect from runwayml.com): §4.4 "does not claim ownership of any of your Inputs or Outputs … does not restrict your commercial use of your Outputs … may be used by the Company to train".

### E518 · Cartesia
- sonic-3/volume-speed-emotion: "speed … ranging from 0.6 to 1.5 inclusive"; "Sonic treats speed as guidance, not a strict multiplier". cartesia.ai/pricing: "Free $0 … 20K credits"; "Pro $5 /mo … 100K credits … Commercial use license".

### E519 · MiniMax
- docs/guides/pricing: "MiniMax-H3 … 2K $0.13 … 768P $0.08 … $0.04" input image; "The first 5 images per task are free"; "speech-2.8-hd … $100 / M characters"; "speech-2.8-turbo … $60 / M characters"; "Voice Design … $3 per voice".
- docs/guides/video-generation: "MiniMax-H3 768P / 2K 4–15 seconds"; silent-output option; first_frame role. Reference-count limits (9 image/3 video/3 audio) not found in extracted text.

### E520 · fal
- fal.ai/pricing: "Kling O3 Reference to Video [Pro] $0.11 / second"; "Kling Video v3 … [Pro] $0.17 / second"; "Seedance 2.5 Reference to Video $0.47 / second … 720p"; "H3 Max Turbo … $0.04 / second … 768p".
- fal.ai/terms: "for your own personal or internal business use"; "Customer owns … Customer Input"; no output-ownership sentence found.

### E521 · OpenAI
- platform.openai.com/docs/pricing: gpt-image-2.6-sunburst / -flare Image output $30.00 per 1M (Batch $15.00).

### E522 · BFL
- bfl.ai/pricing: "FLUX 3.1 Image Fast 25% off until 31 Dec 1K $0.015 $0.01125"; "FLUX 3.1 Image Quality … 1K $0.03"; "FLUX 3 Image Klein … 1K $0.009"; "FLUX 3.1 Video Quality 50% off until 23 Dec" Reference→Video HD $0.13 → $0.065, FHD $0.23.

### E523 · BytePlus, Submagic
- byteplus.com/en/product/seedance: "Dreamina-seedance-2.5 API Now Fully Available"; "50 multimodal inputs"; plans "Loading pricing…".
- submagic.co/pricing: Starter "$19 $12 /month"; Pro "$39 $23"; Business "$69 $41"; "250 min $57/mo · $0.23/min … 10,000 min $1000/".

### E524 · Rive (correction)
- rive.app/pricing: Cadet "$9 /seat/mo", Voyager "$32 /seat/mo", Enterprise "$10M+ ANNUAL REVENUE $120 /seat/mo"; Free "with a splash screen"; "Build with your coding agent through the Rive CLI".
- rive-wasm README:28 "Build with your coding agent through the Rive CLI … Open-source runtimes, no royalties or runtime fees".
- rive.app/agents (200): "Rive CLI … Your coding agent builds Rive files"; "run them headless with rive --test"; "macOS and Linux curl -fsSL https://releases.rive.app/…" installer.

### E525 · Spine
- esotericsoftware.com/spine-purchase: "Businesses with more than $500,000 USD annual revenue require a Spine Enterprise license. $449 $379"; "$2499 base price +$379 per user".

### E526 · Painterly articles
- blog.maximeheckel.com/posts/on-crafting-painterly-shaders (200): "Oct 29, 2024", Kuwahara, Papari. Codrops what-the-rain-saw: curl 403 (tympanus.net) — not re-verified.

### E527 · Model licences (HF API)
- `curl https://huggingface.co/api/models/$m` → hexgrad/Kokoro-82M apache-2.0; onnx-community/Kokoro-82M-v1.0-ONNX apache-2.0; openbmb/VoxCPM2 apache-2.0 (2026-11-09); IndexTeam/IndexTTS-2.5 other; Systran/faster-whisper-medium.en mit; FLUX.2-klein-4B apache-2.0 (2026-02-24); FLUX.2-dev other (gated auto); Wan2.2-TI2V-5B / I2V-A14B apache-2.0; Lightricks/LTX-2.5 other, license_name ltx-2.x-community-license-agreement (2026-11-26).
- LTX-2 LICENSE-2_x:114 "annual revenues of at least $10,000,000 (the "Commercial…". index-tts LICENSE 2.2 "more than 100 million monthly active users … RMB 1 billion"; :28 "may not Use … to improve any AI model". README:40 `duration_factor` (0.5x–2.0x); :43 precise duration control "not yet enabled".

### E528 · Python repo READMEs
- VoxCPM README:53 "RTF as low as ~0.3 on NVIDIA RTX 4090"; :54 "free for commercial use"; :275 device values include `cpu`; :633 VoxCPM2 GGUF on CPU via llama.cpp-omni.
- Wan2.2 README:234 "at least 24GB VRAM (e.g, RTX 4090 GPU)"; :38 Animate-14B.
- adefossez/demucs README:7 "This is the officially maintained Demucs"; :322 "The license of the weights is not clear".
- whisperX README:125 diarization needs "Hugging Face access token"; :151-153 `--device cpu`.

### E529 · ffmpeg, Rhubarb
- `ffmpeg -filters` → ass, subtitles, drawtext, scdet, signalstats, ebur128, silencedetect, ssim present; `ffmpeg -version` 6.1.1-3ubuntu5; `-buildconf` → --enable-gpl, --enable-libass, --enable-libfreetype, --enable-libharfbuzz.
- `curl -sI …/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Linux.zip` → 302 to release-assets.githubusercontent.com. README.adoc:124 "available for Windows, macOS, and Linux"; :145 pocketSphinx/phonetic; :154 --dialogFile; :162 --extendedShapes.

### E530 · Canva
- `curl -A 'Mozilla/5.0' https://www.canva.com/pricing/` → 403.
- mcp__Canva__get-video-production-guide(production_guide_id=generic, engine=seedance) (read-only) → engines.seedance min 5 / max 30 s, resolutions 480p/720p, default 480p; `dialogue_max_words_per_second: 3`; not_supported includes "external narration files"; brief "Prohibited: captions, subtitles, watermarks, added text". h3max limits not re-read.

### E531 · Lumina SFX
- README:9 "Node.js 22.20 or newer"; :12 `npx skills add LuminaBench/lumina-sfx -g`.

## Steps 9.6–11 · final ranking, update plan, report checks · E600–E604

*Notes from part file `data/evidence-final.md` (merged and deleted):*
> Written by the final-report agent on 18 Dec 2026. clyde paths are relative to `/home/user/gwyn-studio/.claude/skills/clyde` (BASE 82d876299d6d16749ec22bc20da4f9d196b6fea7, read only). No images were opened. No narration is quoted.

### E600 · Originality baseline and an untouched skill
- `cd /home/user/gwyn-studio && git rev-parse HEAD; git status --short -- .claude/skills | wc -l` → `82d876299d6d16749ec22bc20da4f9d196b6fea7` · `0`
- `cd .claude/skills/clyde && grep -rniEc 'spear|shield|unstoppable|unbreakable' SKILL.md references/*.md | awk -F: '{s+=$2} END{print "topic-word matches:",s,"files:",NR}'` → `topic-word matches: 0 files: 17`
- So the originality test in A2 passes on BASE.

### E601 · Caption dock guard, default dock and look list in the renderer
- `sed -n 51p assets/three/src/proof.js` → `require((q.y??636)>=128 && (q.y??636)<=650,'caption dock overlaps Shorts UI')`
- `sed -n 512p assets/three/src/ink.js` → `group(270, q.y ?? scene.captionY ?? 695, s)`
- `sed -n 2p assets/three/src/worldplan.js` → `export const LOOKS = ['photoreal', 'stylized'],`
- Arithmetic: the reference caption centre 0.70 × 960 = 672. That is below the factual proof limit of 650 (0.677) and above the factual dock 636. The non-factual default dock is 695 (0.724).

### E602 · Story kinds on the facts board
- `sed -n 10p scripts/facts.mjs` → `const types = { event: 'Documented event', explanation: 'Illustrated explanation' }`
- `sed -n 263p scripts/facts.mjs` → `: 'Present the test as an illustration. Do not imply that a staged incident happened.',`

### E603 · Where the new reference would be linked, and the voice defaults
- `grep -n "^## Choose the deliverable" SKILL.md` → `28:## Choose the deliverable`
- `grep -n "do not override the prompt contract" references/vertical-prompts.md` → line 9.
- `grep -n "Save a short dissolve" references/explainer-direction.md` → line 44 ("Depth and motion").
- `sed -n 59p assets/starter/scripts/voice.mjs` → `const clip = await model.generate(line, { voice: story.voice, speed: 0.99 });`
- `sed -n 3p assets/starter/scripts/elevenlabs.mjs` → `const model = 'eleven_multilingual_v2';`
- `grep -n "Read aloud and shorten before increasing pace" references/factual-shorts.md` → line 31.

### E604 · Report checks and evidence merge
- Merge: `python -I final/merge.py $R` (scratchpad `/tmp/claude-0/s/567136151968/scratchpad/final/`). It reads every `data/evidence-*.md`, keeps each part's conventions as a short group note, sorts entries by ID, and writes them after E1 in `evidence.md`.
- Check: `python -I final/check.py $R merged`. It expands E-ID ranges in report.md, checks each against the headings in evidence.md, and resolves every relative link in report.md and evidence.md.
- The part files were then removed with `rm $R/data/evidence-*.md` (a copy stays in the scratchpad, not in git).
- Check output after the merge: `report E-IDs cited (ranges expanded): 186 missing: []` · `relative links: 20 broken: []` · `evidence.md relative links: 0 broken: []` (inline code is ignored) · `evidence.md entries: 229 sorted: True dups: 0`.
