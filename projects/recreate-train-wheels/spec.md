# Fidelity spec · recreate-train-wheels

Step 2 of `prompts/recreate-reference-video-1to1-with-clyde.md`: what the original film is, measured, row by row. Each F-row gives an ID, the element, its frames, the measured values, a tag, the evidence IDs (in [evidence.md](evidence.md)), a weight and the `fidelity.py compare` metric that scores it.

- **Frames** are 0-based decoded indices of `private/source.mp4` (N = 2343; first PTS 0.033 s). Pixel values are at 720×1280.
- **Machine-readable copy:** [data/spec.json](data/spec.json), 48 rows, `root` = the project folder, `mask` = [data/mask.json](data/mask.json). Score a film with
  `python tools/fidelity.py compare ORIG CAND data/spec.json [TIMEMAP] --out DIR --orig-tables private/work/orig` (see [tools/README.md](tools/README.md)).
- **Tags:** [M] measured, [V] read by eye off a sheet in `private/frames/`, [I] inference (High/Med/Low), [U] unknown. A row tagged I-Low or U is untestable: compare leaves it out of the denominator and lists it by name.
- **Weight:** how visible the element is on a phone. H high, M medium, L low.
- **Scoring metric:** a compare metric with its inputs; `none (→ X)` is a build-spec row that compare does not score itself (it is scored through row X, a view, or a listening check). compare lists those rows as "untestable: unknown metric 'none'".
- **No words.** Narration and caption words never appear here or in `data/`: cards are named C002…C150 (plus C018b) and words by index 0–235; the texts live only in `private/`. The watermark is `celyxi` and is masked in every metric.
- Rows come from three measuring passes and keep their IDs: F100–F108 (Steps 2.1–2.4, 2.7, 2.8), F300–F365 (Steps 2.5, 2.6, 2.9–2.12), F500–F501 (Step 2.13). Corrections after the verification are E600–E629 ([evidence.md](evidence.md)).

## F-rows

| ID | element | frames | values | tag | E-IDs | weight | scoring metric |
|---|---|---|---|---|---|---|---|
| F100 | Format and clock | 0–2342 | 720x1280; H.264 Main yuv420p, bt709 tv range; 30/1 CFR (PTS gaps 0.033333-0.033334 s); N = 2343 decoded frames (durationInFrames); first PTS 0.033008 s, last 78.099674 s; video stream 78.100 s; AAC LC 44.1 kHz stereo, 78.238 s (3368 packets, 3,448,832 samples = 78.205 s decoded); container 78.238 s; video 1.61 Mb/s, audio 128 kb/s; 17 keyframes | M | E100 E101 E102 E103 | H | `format` |
| F101 | Edits | 144–2337 | 21 scored edits: 2 hard cuts (1270, 1417); 5 dissolves, each 5 blended frames (144-148, 643-647, 1588-1592, 2157-2161, 2333-2337; alpha curves fitted with the caption band and watermark masked, data/edits.csv). Outgoing shot during the dissolve: D06 .231 vs .273, D17 .242 vs .313, D18 .217 vs .341, D21 .191 vs .213 (moving-ends vs frozen residual), so it keeps moving; D17 3.6 and D18 2.1 px/f clearly, D06 0.6 and D21 0.7 px/f only a slow drift (about 3 px over the dissolve); D01 unclear (out-flow 4.8 px/f, moving-ends fit .378 not better than frozen .369). 14 whips by the E601 rule (a fast move that ends on a different set-up [V]: 3-frame-median peak flow >= 30 px/f with prominence >= 1.15 over the speed 6 f before or after, or a flow failure in blur: D11, D14); peak flow 22-70 px/f; spans 4-30 frames. Plus 12 in-camera changes (I01-I06, I08-I13, not scored; I13 = the foreground wheel wipe at 517, was whip D05; I07 became whip D22). No flashes. Template detectors find 1 boundary (scdet 1269; PySceneDetect 0) | M+V | E105 E106 E107 E108 E109 E110 E111 E112 E113 E114 E600 E601 E602 E603 E604 E605 | H | `edits` · edits=data/edits_scored.csv |
| F102 | Shots and camera beats | 0–2342 | 22 shots S01-S22 (S06 merged into S05; S17 split into S17 and S17b; median 51.5 f = 1.72 s; mean 106.5; 10-569 f); 99 beats. Runtime share: pushThrough 47.8 %, pull 29.6 %, truck 7.2 %, static 4.2 %, pan 2.8 %, tilt 2.7 %, crane 2.6 %, topDown 2.2 %, arc 0.9 %. One static rule: median translation < 1 px/f and /mean div/ < 0.4 px/f (B066 is static: its 16 px/f mean flow is the spinning wheel). Translation beats median speed p50 6.55, p90 22.06 px/f at 720. Easing: constant 44, out 25, in 16, spike 11, in-out 3 beats. Shake >= 3 px/f on 16 beats (derail B056-B057 about 10.6 px/f) | M+V | E115 E116 E117 E118 E606 E607 E608 | H | `camera` · camera=data/camera.csv |
| F103 | Lens: FOV and camera height | 73–1948 | Vanishing points only (no rail-gauge ruler reading held): frame 1630 VFOV 20.9-21.3 deg (f 3398-3475 px) but the two horizons disagree by about 1000 px; frame 1660 VFOV 33.7 deg, HFOV 19.4 deg (f 2111 px), second family inconsistent. Camera heights [I]-Low by eye: S01 and S18 about 0.5 m, S02 about 1.6 m, S12 about 6-8 m. Untestable (Low) | I-Low | E119 | M | `lens` · lens=data/lens.csv |
| F104 | Depth of field | 175–2300 | Subject edges crisp: 10-90 % width 0.55-1.69 px at 720 (22 edges on 11 still frames, median 1.08). In-focus background edges 0.88-7.7 px (13 edges on 9 frames, median 1.53). Only edges with a well-defined width are kept (re-measured with half the profile length and with a 3-line profile, both within max(0.5 px, 30 %)): 35 of the 51 E128 probes. The 4 near-foreground probes all fail that test, so near-foreground softness (1660, 1948, 2300) is a view reading [I-Low], not a measured width. Mostly deep focus, far hills softened by haze; no shallow-focus bokeh. log10 Laplacian-variance subject minus background 1.13-2.54 (diagnostic only). No focus pulls (7 automatic candidates viewed: content or motion changes) | M+V | E122 E125 E126 E127 E128 E617 E620 | M | `dof` · optics=data/optics.csv, pulls=data/pulls.csv |
| F105 | Motion blur | 69–1473 | Estimator acf (validation 100 % within 10 %; ratio method 1.6-13 %). 295 moving frames: blur length along the flow grows with flow (slope 0.88, r 0.62); shutter fraction p50 0.72-0.89 by flow band (about a 260-320 deg shutter); blur across the flow about 3.3 px. Blur follows moving parts as well as the camera (spokes and sparks smeared) [V]. 6 scoring frames (69, 417, 567, 705, 882, 1473), one in each of 6 shots, where one linear motion dominates: /div/ + /curl/ <= 1.25 x the translation, shutter <= 1, viewed; push/pull frames (159, 741), rotating ones (2220) and frames with a tracked sharp subject on a smeared background (1722, 1782) are out. 705 and 882 are tagged I-Low (short or direction-less blur the estimator cannot tell from softening) and scored untestable, leaving 4 scored frames | M | E120 E121 E128 E612 E780 | H | `motion_blur` · blur=data/blur.csv, blurcal=data/blurcal.json |
| F106 | Look and grade | 0–2342 | Per shot in data/grade.csv. Film (length-weighted): YAVG 96.7 (shots 68-135), SATAVG 20.0 (12-30), Lab 38.2/5.6/1.4 (thumbnail Lab 39.9/5.9/1.2); L* std 21.3; Y p01 27 (lifted blacks), Y p99 208, max 235.0 with 0 % of pixels above 235 (glow 0); split tone b* shadows -4.35, highlights +14.0. Bloom halos on hot spots r50 22-152 px. Nearest clyde demo look: stylized/photoreal (distance 1.11), toon 1.47; the film is darker (L* 38 vs 54-66) and warmer in highlights | M | E123 E129 E132 E133 E135 E629 | H | `grade` · shots=data/shots.csv |
| F107 | Grain and vignette | 0–2342 | Noise std in the flattest 48x48 patch per shot 0.02-0.54 (median 0.21): no visible grain. Vignette: film-average image corner/centre falloff 1.09 (edges brighter; no darkening vignette); per-shot falloff 0.66-2.38 follows content | M | E123 E124 E629 | L | `grain_vignette` · patches=data/patches.csv, shots=data/shots.csv |
| F108 | Lighting | 0–2342 | Key:fill on cast faces 1.04-1.40 (4 shots, near-flat face shading); face gradient points to the screen left in S02, S05, S17 (key_deg -159 to 155) and up in S13. Scene key [V]: low warm sun behind right with rim light in golden and sunset shots, high sun in day shots. Split tone warm highlights / cool shadows in 18 of 22 shots. Time of day [I]: day 41.7 %, hazy day 17.8 %, golden hour 26.3 %, sunset 6.8 %, dusk 4.2 %, unknown 3.0 % of runtime. Shadow direction and softness not measured (no caster keys) | M+V | E123 E127 E130 E131 E134 E629 | M | `lighting` · lighting=data/lighting.csv |
| F300 | Captions: 150 verified one/two-word cards C002-C150 and C018b (timing, position, size, stroke, fill, text identity) | 0–2329 | starts/ends/geometry per card in data/captions.csv; 2284 caption frames; C018b is a 1-frame one-word card at 233 and C019 starts at 234; the automatic detector (fidelity CARDS_RULE 2) segments the same 150 cards; text identity by glyph IoU on the glyph mask inside the original card's box | M | E310 E311 E313 E320 E610 E611 E620 E621 | H | `captions` · cards=data/captions.csv, card_words=data/card_words.json, take_words=private/take/words.json |
| F301 | Caption font | 0–2329 | Montserrat ExtraBold 800 (OFL-1.1, Fontsource 5.3.1); 49.25 px at 720 wide (73.9 px at 1080); cap height 34.5 px, x-height 26.75 px; mean glyph IoU 0.912 (next best Montserrat 900 0.869; clyde's Nunito Sans 900 0.808) | M | E303 E312 | H | none (→ F300 glyph_iou, cap_h) |
| F302 | Caption dock and layout | 0–2329 | centre x 359.5 px (p10-p90 358.5-360.5), centre y 892 px = 0.697 H (890.5-896.5), baseline y 910, cap top 874; one line, 1-2 words, box_w p50 200 px (62-400) | M | E311 | H | none (→ F300 cx, cy) |
| F303 | Caption fill, stroke and halo | 0–2329 | fill #fafbfa-#fcfffe; black stroke #000000-#000007 about 5.6 px (p50 5.61, p10-p90 5.48-5.79 on the 102 cards with a light enough background; left blank on 48 cards whose background 14-20 px outside the fill is darker than luma 60, among them C002 and C080, where the stroke cannot be told from the background); soft dark halo to about 15 px | M | E311 E611 | M | none (→ F300 stroke_px, fill_de, stroke_de) |
| F304 | Caption pop-in | 0–2329 | every card of 2 frames or more: scale x1.107 on its first frame, x1.035 on the second, 1.0 after; about the card centre (dcx 0, dcy -0.5 px); the 1-frame card C018b shows at full size | M | E310 E610 E611 | M | none (→ F300 start_f + view) |
| F305 | Caption timing rule | 0–2342 | card start = first-word onset - 2 f (p50; 83% within 0-3 f); 64 one-word / 86 two-word cards, none longer; length p50 14 f (1-31; C018b 1 f, else 6-31); next card starts on the frame after; 7 caption-free gaps of 5-10 f (after C018, C087, C103, C104, C132, C140, C144) and none on 2330-2342 | M | E311 E610 E611 | H | none (→ F300 start_f, end_f) |
| F310 | Narration take: length and placement | 0–2342 | 236 words (word indices 0-235, private/words.json; ASR token 28, dropped in E320, is restored as word 27: it is the 1-frame card C018b); first word at frame 0, last word ends frame 2329 (77.62 s), 14 f tail; 3.04 words/s over speech, 181.3 words/min over picture; 26 pauses > 250 ms; voice = a human recording (never generated, cloned or imitated) | M | E301 E302 E320 E321 E322 E610 E619 | H | none (→ pacing.csv vs the take's words.json (integrator)) |
| F311 | Narration pace by window and paragraph | 0–2342 | 5 s windows (words) 18 16 14 16 13 12 16 14 16 16 14 16 16 14 15 10; paragraphs P1-P8 start at C002, C013, C026, C044, C056, C080, C104, C139 with 18/21/29/17/32/39/63/17 words (data/pacing.csv) | M | E322 E619 | M | none (→ pacing.csv vs take) |
| F312 | Edit timing against phrase onsets | 0–2342 | 21 scored edits (D01-D04, D06-D22): offset_f (edit centre - last phrase onset) 3-99 f, median 30 (data/edit_onsets.csv) | M | E323 E619 | M | `edit_timing` · edits=data/edits_scored.csv, onsets=data/edit_onsets.csv, take_words=private/take/words.json |
| F320 | Mix loudness, voice/bed balance and SFX cue timing | 0–2342 | -14.0 LUFS integrated, LRA 3.2 LU, true peak +0.1 dBTP (candidate limit -1 dBTP), near-mono (side 21 dB under mid); bed -13.56 LU under voice; 25 scored cue frames | M | E340 E341 E342 E343 E344 E347 | H | `sound` · bed=inline, cues=data/audio_cues.csv |
| F321 | Voice/bed balance and ducking | 0–2342 | accomp stem -27.72 LUFS vs vocals -14.29; bed 1.9 LU louder in gaps; local gap - adjacent speech +3.8 dB median; envelope corr -0.12: ducking ambiguous [I Low] | M | E344 | M | none (→ F320 bed_lu + listening) |
| F322 | Music | 0–2342 | no tonal music bed: chroma concentration 0.13 (noise 0.10, chord 0.36), bass stem -66 LUFS; non-vocal track = ambience + SFX | I | E346 | M | none (→ listening check by the user) |
| F323 | SFX cues | 0–2342 | 40 bursts B01-B40 (accomp >= 6 dB over its running median for >= 60 ms); 25 with a mix onset get a cue frame; events [I] in data/audio_cues.csv; chance hit rate 0.73 at +-2 f | M | E345 E347 E348 E349 | M | none (→ F320 cues + listening) |
| F330 | O1 axle highlight | 1630–1685 | 3D emissive ramp along the solid axle: 1641-1674, draw-on 1641->1663, peak 1670; width 10->53->35 px; #f8a837 -> #ffeb54; glow half-width 3 px; locked (lock err 0.32 px vs flow 1.54) | M | E360 E361 E362 E363 E616 | H | `overlays` · overlays=data/overlays.json |
| F331 | O2y/O2m ground ribbons along the rails | 1708–1795 | yellow (outer rail) 1715-1787, draw-on 1715->1775 (starts with the glowing dot head), width p50 17 px, #fefc48-#fed72b; mint (inner rail) 1715-1787, draw-on 1715->1781, width p50 17 px, #6dfebf-#65e8d8; glowing dot heads; glow 2-5 px; stay on the rails through the move at 1786 [V]; end recolour 1786-1790 as the wheelset swaps: yellow -> orange (O2y_end, #fdc029-#fbae2a) and mint -> light blue (O2m_end, #51c2de), gone from 1791. Frames by the run rule (>= 150 cleaned key px, tight search boxes) | M | E360 E361 E362 E363 E616 | H | `overlays` · overlays=data/overlays.json |
| F332 | O3 tread line | 1960–2003 | yellow line on the outer wheel tread 1965-2021 (the end is not separable from O4y's yellow, which enters the box from 2004), draw-on 1965->1970, 12-14 px, #ffea59/#fef952, glow 3-4 px; locked (1.46 vs 2.68) | M | E362 E363 E616 | M | `overlays` · overlays=data/overlays.json |
| F333 | O4m/O4y translucent bars over the wheels | 2004–2070 | mint bar with dark-blue ticks 2004-2065 (draw-on 2004->2031, #b6ffb8) and yellow bar about 2006-2065 (area doubles 2004->2006, 90% at 2022, #fffc99; its key also takes O3's yellow, so its first/last are not separable); 4-24 px; stay over the wheels as the camera pulls back [V]; O4y draw-on scored by view only | M | E362 E363 E364 E365 E616 | M | `overlays` · overlays=data/overlays.json |
| F334 | O5 circle line round the rolling cup | 2100–2165 | thin white line (about 2 px) traced round the cup about 2108-2156; no reliable key | V | E361 E362 | L | none (→ view (data/overlays.json view_only; no reliable key)) |
| F340 | VX1 opening smoke puff | 0–73 | dark grey puff top right 0-65, peak 34 (41,303 px), box 300 83 420 367, #645c5e | M | E370 E372 | M | `vfx` · vfx=data/vfx.csv |
| F341 | VX2/VX3 yard shavings and steam | 140–390 | shavings at the cutter about 150-180 (#fcdbb0); soft steam wisps 180-390 | V | E370 E371 | L | `vfx` · vfx=data/vfx.csv · view |
| F342 | VX4-VX6 wheel sparks and contact glow | 640–1425 | spark specks 655-700 (peak 666), 733-786 (peak 737), 1292-1420 (peak 1418); warm white #f9e1bd-#ffeab8; glow spot 1340-1352 | M | E370 E371 | M | `vfx` · vfx=data/vfx.csv · view (speck counts in vfx.csv) |
| F343 | VX7/VX8 dust and hay burst | 1430–1580 | dust kick-up about 1440-1470; hay burst 1470-1575, peak 1505, #deb446 | V | E370 E371 | M | `vfx` · vfx=data/vfx.csv · view |
| F344 | VX9 flange sparks | 1810–1900 | specks 1820-1888, peak 1871 (99), #ffefb3 | M | E370 | M | `vfx` · vfx=data/vfx.csv · view (speck counts in vfx.csv) |
| F345 | VX10 closing smoke | 2333–2342 | repeat of the VX1 framing | V | E371 | L | `vfx` · vfx=data/vfx.csv · view |
| F350 | Cast: head silhouettes, heights, outline, mouth states | 0–2342 | 9 keyed head checks (K1@150/240/2070/2100, K2@300, K3@480, K4@1140/2280, K5@1230); mouth states data/mouth_orig.csv; lock sheets in data/cast.json | M | E380 E383 E384 E385 | H | `cast` · cast=data/cast.json, mouth_orig=data/mouth_orig.csv, mouth_cand=private/take/mouth_cand.csv |
| F351 | K1 cap-goggles figure | 0–2342 | white disc head (91-190 px), dot eyes, mouth decal; teal-blue shirt #355e7b, apron, cap #5b5346 with brass goggles; stick limbs, mitten hands; outline 7-16 px, #231c24-like plum-black; drives the teal locomotive [I Med] | V | E380 E381 E382 E383 E385 | H | none (→ F350 + lock-sheet view) |
| F352 | K2 peaked-cap bearded figure | 180–2230 | white captain's cap #fef6ea, black peak and badge; grey beard #8e8e90 hides the mouth; navy double-breasted coat #262e4a with gold buttons; boots | V | E380 E381 E382 E613 | M | none (→ F350 + view) |
| F353 | K3 top-hat figure | 381–516 | grey top hat #72757d with gold band #d7a345; red coat #752733; holds the numbered sign and a red flag | V | E380 E381 E382 | M | none (→ F350 + view) |
| F354 | K4 bowler figure | 517–2314 | black bowler #373737; thick black mustache; angular brows; red coat #7e1e3e; mouth closed / open shout / closed-eye grin; sweat drop and briefcase late | V | E380 E381 E382 E383 | H | none (→ F350 + view) |
| F355 | K5 striped-cap driver | 1226–1269 | grey pinstripe engineer cap with goggles; white hair/beard (#ece9e6, the sample once filed as the scarf); red neckerchief, hex [U] (no clean sample); seen in the red cab window | V | E380 E382 E613 | L | none (→ F350 + view) |
| F356 | Cast style | 0–2342 | 3D toon models with drawn face decals and dark outlines (back views, shading, hat highlights); outline grows with head size (corr 0.79, +6.4 px per 100 px head) -> geometric/inverted-hull outline, not clyde's constant screen-space ink; outline colour median #231c24 | I | E380 E382 E384 E385 | H | none (→ view) |
| F360 | Sets, props and vehicles (all items) | 0–2342 | 24 items A01-A21, SK1-SK3 with hero frames, boxes and palettes (data/assets.csv); the palettes are view aids (unseeded k-means, not reproducible to dE 5 on A04 and A16); no item keys -> one view per item, no colour is dE-scored | V | E300 E392 E395 E614 | H | `sets_props` · assets=data/assets.csv |
| F361 | Locomotives, wagons and tender | 0–2342 | A01 teal locomotive; A02 red-cab locomotive no. 1 with dark navy boiler, gold bands, red spoked wheels; A03 brown-red boxcars; A09 red tender with coal | V | E300 E392 E395 | H | none (→ F360 views) |
| F362 | Wheels and wheelsets | 144–2172 | A04 large blue wheel on a work stand; A10 wide cylindrical rim; A14 cylindrical-tread wheelset with solid axle on straight track; A16 tapered-tread wheelset on a curve; A18 wheel in a lettered crate (about 18 spokes [I Low]); wheel diameter about 1.2 x gauge [I Low] | V | E391 E392 E395 E629 | H | none (→ F360 views) |
| F363 | Sets and terrain | 144–2332 | A05 station yard; A07 terraced hillside; A11 farmland plain with track, poles, conifers, flowers; A13 hayfield; A15 top-down curve with red marker and white stripes; A19 crate yard; A20 sunset track; A21 station tracks | V | E300 E392 E395 E629 | M | none (→ F360 views) |
| F364 | Small props | 381–2156 | A06 numbered sign; A08 red flag; A12 track-side number sign; A17 table and paper cup (rolls in a circle) | V | E392 E395 | M | none (→ F360 views) |
| F365 | Skies | 0–2314 | SK1 blue sky with cumulus; SK2 pink-lilac; SK3 sunset peach-pink | V | E392 E395 | M | none (→ F360 views) |
| F500 | Composition on hero frames: subject boxes, horizon, key lines | 0–2342 | 203 hero frames in 22 shots (first, middle, last + every 15 f inside non-static camera moves; data/hero_frames.csv). data/subjects.csv: 359 rows on all 203 frames, each with its E-IDs: 134 colour-keyed subject boxes from 8 HSV keys, each clean under two CRF 28 re-encodes (box IoU >= 0.9, min 0.903, median 0.991; largest-component share >= 0.6, min 0.614; centroid shift <= 2 % of the frame, max 0.009); 91 hand boxes on 73 frames drawn from sheets by the written rule [V]; 34 frames with no separable subject (whip blur or haze, method none); 169 frames carry at least one scored box. 100 frames with 1-3 key lines (46 with 3, 33 with 2, 21 with 1); 20 horizons where sky meets far land; vanishing points not marked (line angles are scored instead) | M+V | E500 E502 E503 E504 E505 E506 E507 E508 E509 E513 E518 E521 E609 | H | `composition` · subjects=data/subjects.csv, cand_subjects=private/cand/cand_subjects.csv, reencode_tables=private/work/I/crf28_tables |
| F501 | Phone view at 360x640 | 0–2314 | 39 frames: first, middle and last of 13 of the 14 H-weight shots (S01 S02 S04 S05 S08 S09 S11 S12 S15 S16 S17 S18 S20; S13 dropped as the shortest to stay at or under 40) in data/phone_frames.csv; viewed on pair sheets at 360 wide; reads agent-checked until the user confirms | V | E500 E501 E609 | H | `phone_view` · phone_frames=data/phone_frames.csv |

## Notes on the rows

**Corrections after the verification (E600–E629)**
- An independent verifier re-measured Step 2. These changes follow from it:
  - D01 is a 5-frame dissolve at 144–148, not a cut at 147 (E600).
  - The whip at 517 is a foreground wipe inside one truck: in-camera I13 (E605). The event at 1576 is a whip, now D22 (E601).
  - The 1-frame card at 233 (C018b) and its word (word index 27) were restored (E610).
  - Dissolve α curves are now fitted with the mask (E603).
  - B066 is static under a single static rule (E606).
  - Optics, blur, overlay and cast rows changed (E612, E613, E616, E617).
  - The per-shot tables (grade, patches, vignette, lighting) were re-run on the corrected shots, and asset ranges now follow the new S01/S02 boundary (E629).
  - `fidelity.py` got fixes so that a CRF 28 re-encode no longer fails any check (E620–E624).
- Each correction cites the entry it corrects.
- IDs stay stable:
  - D05 is retired (now I13); D22 is new.
  - S06 is retired (merged into S05); S17b is new.
  - C018b is new; every other card keeps its ID.
  - Word indices after 26 moved up by one.

**F100–F108**
- F101: compare reads [data/edits_scored.csv](data/edits_scored.csv) (id, type, first, last). [data/edits.csv](data/edits.csv) holds all 33 events:
  - spans, masked α curves, flow in and out, `peak_m3` and `prominence6`;
  - the 12 in-camera changes (type `in-camera`, scored = no), which compare would otherwise read as cuts.
- F101 whip rule (E601): a whip is a fast move that ends on a different set-up [V]. Fast means either:
  - a 3-frame-median peak flow ≥ 30 px/f with prominence ≥ 1.15 over the speed 6 f before or after; or
  - a flow failure in blur (D11, D14).
- F101 scorer behaviour on the original (E620):
  - A verified dissolve keeps its verified span. D18 is found as a dissolve on the original and on its re-encode.
  - The CRF 28 re-encode finds D14's centre 2 f late (Close).
  - The old limits of E113 (147 found at 142, D18 falling back to a cut) are gone.
- F102: beat B001 starts at frame 0, where flow is empty, so its median speed is untestable.
- F102: beat onsets and ends are scored against the original's ambiguity zone (`CAMERA_ONSET_RULE`, E620, E622).
- F103 is tagged I-Low: untestable.
- F104 keeps only edges whose width is stable when re-measured (E617): 35 of 51. No near-foreground edge passes, so near-foreground softness is [I-Low].
- F105: 6 scoring frames where one linear motion dominates (E612). S18 has none.
- F108: key:fill is scored on 4 shots (S02, S05, S13, S17) from face probes. Shadow direction and softness are untestable (no caster keys). Rim light is a [V] check on all 22 shots. S17b's lighting row is a [V] reading with no probe (E629).

**F300–F365**
- F300 scores 150 cards: C002–C150 plus C018b, a 1-frame one-word card at 233.
  - The old detector split C002's pop-in (frames 0–1) into a card of its own, C001. CARDS_RULE 2 no longer splits it, so C001 no longer exists.
  - `merged_from` in [data/captions.csv](data/captions.csv) names each card's automatic card in `private/work/orig/cards.csv`. That list numbers from C001, so its IDs run one behind from C002 to C018b.
  - `fidelity.py` CARDS_RULE 2 now segments exactly these 150 cards on the original and on its re-encode (E621).
  - Text identity is the glyph IoU on the glyph mask inside the original's card box (E620).
- F303: `stroke_w` is blank on the 48 cards whose background 14–20 px outside the fill is darker than luma 60 (`stroke_bg_luma`, E611).
- F310 and F311 are scored by comparing [data/pacing.csv](data/pacing.csv) with the take's word times once the take exists. The take script must include word 27 (E610).
- F312 reads the 21 scored edits ([data/edits_scored.csv](data/edits_scored.csv)) and [data/edit_onsets.csv](data/edit_onsets.csv). Its third input, the take's words, is made in the take step.
- F320's bed level is inline in spec.json (original −13.56 LU). The candidate value is filled in when the candidate mix exists.
- F330–F333: an overlay's frames are the run of frames with ≥ 150 cleaned key px that holds its peak (E616).
  - O2y_end and O2m_end are the recolour at 1786–1790 as the wheelset swaps.
  - O3's end and O4y's frames cannot be told apart by colour.
- F350's `mouth_cand` input and F300/F312's `take_words` are made in the take and candidate steps (`private/take/`). Until then compare reads them as missing inputs.
- F360: the palettes in [data/assets.csv](data/assets.csv) are view aids (E614). No palette is ΔE-scored.
- Cast IDs K1–K5 name the five characters in [data/cast.json](data/cast.json). They are not the K1… candidate IDs of Step 4.

**F500–F501 (Step 2.13)**
- *Hero frames* ([data/hero_frames.csv](data/hero_frames.csv)): each shot's first, middle (`(start+end)//2`) and last frame, plus `start + 15k` while the frame lies inside a camera beat whose move is not `static` (E500, E609).
  - 203 frames: 22 first, 22 middle, 22 last, 137 inside moves.
  - A shot's weight comes from its length: H at 30 frames (1 s) or more, M at 15–29, L below 15. 14 shots are H.
- *Phone frames* ([data/phone_frames.csv](data/phone_frames.csv)): first, middle and last of each H shot. 14 × 3 = 42 is over 40, so the shortest H shot (S13) is dropped: 39 frames (E501, E609).
- *Subjects* ([data/subjects.csv](data/subjects.csv)), one row per subject per hero frame. Every row carries its E-IDs (`eids`).
  - Which subjects: those that carry the shot. These are the cast heads (K1–K5), the wheel or wheelset, each locomotive or tender in view, each diagram overlay (O2y, O2m, O3, O4y), and the prop the shot is about (cup, sign, crates).
  - `method key`: the largest component of an HSV colour key inside `search` (8 keys, E505).
    - A key is used only where it separates cleanly under CRF 28 (E506, E609): box IoU ≥ 0.9, largest component ≥ 60 % of the key pixels in the search box, and centroid shift ≤ 2 % of the frame.
    - All 134 key rows pass on two re-encodes: IoU min 0.903, median 0.991; share min 0.614; centroid shift max 0.009.
    - `x, y, w, h` record the box the key finds on the original.
  - `method hand` [V]: the tightest axis-aligned box round the visible part of the subject, read off the 180 px grid of the sheets and clipped to the frame. Smoke, steam and sparks are left out.
    - Where a key leaked or failed the re-encode test, the box started from the original's key box and was checked on a sheet (E507, E508, E609).
    - compare scores a hand row only when the same rule is drawn on the candidate (`cand_subjects`, columns frame, subject, x, y, w, h). Until then it reads "pending [V]".
    - 91 rows on 73 frames.
  - `method none`: no subject separates (whip blur over 30 px/f, or haze): 34 frames. These still get the diagnostic score s.
  - `method geom` (subject `frame`): the frame's key lines and horizon.
    - Lines: up to 3 Hough segments (≥ 140 px, angles ≥ 8° apart) that the scorer's `find_line` re-finds within 2°. None where flow exceeds 12 px/f (E503).
    - Horizon: the lowest row of the smooth bright sky region joined to the top border. It is kept only where sky meets far land [V] (E504, E508): 20 frames.
    - Vanishing points are not marked: `vp` is empty, and compare would read any non-empty value, even 0, as marked. The bar reads "line angles or vanishing point", and the line angles are scored.
  - 169 of the 203 frames carry at least one key or hand box; 100 carry lines.
  - Per-frame boxes are for scoring only, never build input (ground rule 5).
- *Composition s* is diagnostic only. `reencode_tables` points at the frame tables of the CRF 28 re-encode (`private/work/I/crf28_tables`, E513), so s is normalised between that re-encode and frames from other shots.
- *Candidate hand boxes:* before compare, write the candidate's hand boxes to `private/cand/cand_subjects.csv` (the path in F500's inputs). Use the same hand rule, on the same frames and subject names as the `hand` rows.
- F501 is a [V] row: compare lists each phone frame as a view. It reads "agent-checked" until the user confirms on the pair sheets.

## Data tables

Every table in `data/`, with the rows that read it.

| Table | What it holds | Rows |
|---|---|---|
| [data/spec.json](data/spec.json) | this spec, machine-readable (48 rows) | all |
| [data/base.txt](data/base.txt) | clyde commit the analysis read (BASE) | — |
| [data/mask.json](data/mask.json) | watermark boxes and frames, caption band; masked in every metric | all |
| [data/probe.json](data/probe.json) | ffprobe streams and format | F100 |
| [data/edit_cands.csv](data/edit_cands.csv) | 62 edit candidates from the template detectors | F101 |
| [data/cands.txt](data/cands.txt) | candidate frame list behind the contact sheets | F101 |
| [data/edits.csv](data/edits.csv) | all 33 events: 21 scored edits and 12 in-camera changes; spans, masked α curves, flow, peak_m3, prominence6 | F101 |
| [data/edits_scored.csv](data/edits_scored.csv) | the 21 scored edits D01–D04, D06–D22 (id, type, first, last) | F101, F312 |
| [data/shots.csv](data/shots.csv) | 22 shots (S01–S22 without S06, plus S17b): frames, transition in, camera, beats, action, characters, VFX, card range | F102, F106, F107 |
| [data/camera.csv](data/camera.csv) | 99 camera beats: move, speeds, direction, easing, shake | F102 |
| [data/lens.csv](data/lens.csv) | FOV and camera-height estimates (I-Low) | F103 |
| [data/optics.csv](data/optics.csv) | 35 stable edge-spread probes (22 subject, 13 background) | F104 |
| [data/optics_summary.csv](data/optics_summary.csv) | per-frame medians of the kept probes by role, with counts; Laplacian-variance diagnostic | F104 |
| [data/pulls.csv](data/pulls.csv) | focus pulls (none found; header only) | F104 |
| [data/blur.csv](data/blur.csv) | 6 motion-blur scoring frames | F105 |
| [data/blurcal.json](data/blurcal.json) | blur-length calibration and validation | F105 |
| [data/blur_survey.csv](data/blur_survey.csv) | blur length and shutter fraction on 295 moving frames | F105 |
| [data/grade.csv](data/grade.csv) | per-shot grade: YAVG, SATAVG, Lab, palette, glow, falloff, noise | F106, F107 |
| [data/grade_demo.csv](data/grade_demo.csv) | clyde's demo in three looks, measured the same way | F106 |
| [data/look_compare.csv](data/look_compare.csv) | the film against the demo looks | F106 |
| [data/bloom.csv](data/bloom.csv) | bloom radius around 8 hot spots | F106 |
| [data/patches.csv](data/patches.csv) | flattest 48×48 patch per shot (noise) | F107 |
| [data/vignette.csv](data/vignette.csv) | luma by radius per segment | F107 |
| [data/lighting.csv](data/lighting.csv) | per-shot key direction, key:fill, rim, time of day | F108 |
| [data/assets.csv](data/assets.csv) | 24 sets, vehicles, props and skies A01–A21, SK1–SK3 (palettes are view aids) | F360–F365 |
| [data/cast.json](data/cast.json) | lock sheets and head checks for K1–K5 | F350–F356 |
| [data/mouth_orig.csv](data/mouth_orig.csv) | 28 mouth states by frame, with E-IDs | F350 |
| [data/overlays.json](data/overlays.json) | diagram overlays O1–O4 plus O2y_end and O2m_end (O5 view only) | F330–F334 |
| [data/vfx.csv](data/vfx.csv) | VFX events VX1–VX10 (11 rows with VX6g) | F340–F345 |
| [data/captions.csv](data/captions.csv) | 150 cards (C002–C150 and C018b): frames, word indices, geometry, colours, stroke background, pop | F300–F305 |
| [data/card_words.json](data/card_words.json) | card → word indices | F300 |
| [data/pacing.csv](data/pacing.csv) | 5 s windows, paragraphs, pauses, word counts (no words) | F310, F311 |
| [data/edit_onsets.csv](data/edit_onsets.csv) | each scored edit's offset from the phrase onset before it | F312 |
| [data/audio_cues.csv](data/audio_cues.csv) | 40 SFX bursts B01–B40, 25 with a cue frame, with E-IDs | F320, F323 |
| [data/loudness.json](data/loudness.json) | loudness, range, true peak, stems, bed, music test | F320–F322 |
| [data/hero_frames.csv](data/hero_frames.csv) | 203 hero frames: shot, role, beat, move, shot weight | F500 |
| [data/subjects.csv](data/subjects.csv) | 359 subject, line and horizon rows on the hero frames, with E-IDs | F500 |
| [data/phone_frames.csv](data/phone_frames.csv) | 39 phone-view frames | F501 |

**Columns of the Step 2.13 tables**
- `hero_frames.csv`: frame, shot, role (`first`, `mid`, `last`, `move`, joined by `;` when one frame has several), beat (camera beat ID), move, shot_frames, shot_weight (H/M/L).
- `subjects.csv`: frame, shot, role, subject, method (`key`, `hand`, `none`, `geom`), key (HSV key grammar of `fidelity.py`), search (x y w h), x, y, w, h (the subject box), horizon_y, lines (`x1 y1 x2 y2;…`), vp, tag, note, eids.
  - vp is 1 where a vanishing point is marked, else empty; none is marked.
  - tag is M for key and geom rows, V for hand and none rows, and M+V where a viewed horizon is kept.
  - eids are the evidence IDs of the row.
- `phone_frames.csv`: frame, shot, role, shot_frames.

## Cross-file checks

Run with `python3 tools/crosscheck.py --n 2343 --evidence evidence.md` and `python3 tools/specmerge.py check data/spec.json --n 2343 --evidence evidence.md` (E628).

| Check | Result |
|---|---|
| Shots | 22 shots, contiguous, frames 0–2342 (N 2343) |
| Edits against shots | 21 scored edits, one at each of the 21 shot boundaries (edit first frame = next shot's start); the scored rows of `edits.csv` equal `edits_scored.csv`; none of the 12 in-camera changes starts a shot |
| Edit onsets | 21 rows, the same IDs as the scored edits; word indices 8–226 within 0–235 |
| Shots against hero frames | 203 hero frames, all inside their shot; every shot has its first, middle and last frame |
| Phone frames | 39, all hero frames of H shots |
| Subjects against hero frames | 359 rows; every hero frame has a row, no row off a hero frame |
| Cards against words | 150 cards; `card_words.json` keys equal the card IDs; word indices run 0–235 once each in card order; 236 = the take's word count; n_words, first_word, last_word agree |
| Shot card ranges | the card range in `shots.csv` matches the cards overlapping each shot on all 22 shots |
| Per-shot tables | `grade.csv`, `patches.csv`, `lighting.csv` and `vignette.csv` carry exactly the 22 shot IDs of `shots.csv`, with the same start/end and each sample frame inside its shot (E629) |
| Tags and E-IDs | 48 F-rows: every row has id, element, frames, values, tag, E-IDs, weight, metric; every E-ID exists in this evidence log (163 IDs). All 638 M/V rows in data tables name existing E-IDs in an `eids` column; no tagged table lacks one |
| No handle | no `@` before the watermark name in `data/`, `tools/`, `spec.md`, `evidence.md`, `report.md`; every mention is `celyxi` in backticks or inside a code block |
| No words | `tools/quotecheck.py -n 4` over every file in `data/` and `tools/`, `spec.md`, `report.md` and `evidence.md`: no run of 4 or more transcript words (a planted 4-word run is caught) |

## Self-test: the original against itself

`python tools/fidelity.py compare private/source.mp4 private/source.mp4 data/spec.json --out private/work/J/selfcompare --orig-tables private/work/orig --cand-tables private/work/orig` (E627).

- **RT cut:** 522 checks scored, all Pass: "1:1 PASS pending phone check (picture only)". 3611 sub-metrics; 106 s.
  - Alignment: 2343 frames and first PTS 0.033008 s on both.
  - The `extra C001` Off of the first self-test is gone (CARDS_RULE 2, E620).
  - Untestable (left out of the denominator):
    - F103 (I-Low).
    - F102 beat B001 median speed (no flow at frame 0).
    - F108 shadow direction and softness on 22 shots, and key:fill on 18.
    - F350 outline on 2 head checks.
    - The 22 build-spec rows with metric `none`.
  - Pending [V] (scored only with a view or the candidate's hand boxes):
    - F500 hand boxes on 73 frames, and F501's 39 phone frames.
    - F360's 24 items, and F108 rim on 22 shots.
    - F350's 9 lock-sheet and 9 mouth-state views.
    - F341–F345's 10 VFX views.
  - F312 (edit timing) and F320 (sound) are TT rows: n/a in an RT run.
- **TT cut** (identity time map): 152 checks scored: 151 Pass, 1 Off.
  - The Off is F320 true peak: the original peaks at +0.1 dBTP, above the −1 dBTP limit any candidate must meet. The original fails its own limit by design.
  - F312 is untestable until the take's words exist. F100's TT length is untestable without a time map. F320's bed level waits for the candidate's value.
- **Hand path:** a private copy of the spec whose `cand_subjects` holds the original's own hand boxes, scoring composition only. 169 checks, all Pass: 225 boxes scored for IoU, size and centroid; 225 line angles; 20 horizons.
- **Composition s** (diagnostic):
  - Raw s of the original against itself is 1.000 on all 203 frames.
  - The CRF 28 re-encode scores 0.834–0.986 (median 0.932). Frames from other shots score 0.163–0.360 (median 0.249).
  - So the self-test's normalised s is 1.018–1.327 (median 1.101). A candidate at re-encode quality reads about 1.0; an unrelated frame reads about 0.

## Re-encode check: the original against a CRF 28 copy

`ffmpeg -nostdin -i private/source.mp4 -fps_mode passthrough -c:v libx264 -crf 28 -c:a copy …`, then `fidelity.py compare` (E624).

- The `-fps_mode passthrough` flag matters. Without it, ffmpeg adds a frame at t = 0, because this source starts at 0.033 s. That shifts every frame by one, and compare now stops on it (alignment guard, E620).
- Results:
  - Before the E620 fixes: 483 Pass, 9 Close, 31 Off, 1 Missing.
  - After them and the per-shot re-run (E629): 512 Pass, 10 Close, 0 Off, 0 Missing (522 checks).
- The 10 Close:
  - F101 D14 centre +2 f.
  - F102 B043 peak speed +21 %.
  - F106 S02 palette ΔE 7.2.
  - F107 noise on S02 (the new patch at 262), S13 and S18.
  - F330 O1 width at 1650.
  - F331 O2y_end HD95 at 1788.
  - F333 O4y width at 2028 and 2062.
- This is the floor of what compression alone does to the score.
