# tools/ · the measuring harness

Two tools, both single files:

- `fidelity.py` measures the original, a probe and a recreation the same way. It extracts per-frame tables, scores a candidate against the original (the 1:1 bar), and makes private side-by-sides.
- `quotecheck.py` is the commit guard of ground rule 4.

Every number in this folder is in px at 720×1280. Frames are **0-based decoded indices**. Nothing here names a film or holds narration or caption words; card IDs (C001…) and word indices stand in for words. Evidence for the design and tests: `private/work/evidence-H.md` (E10–E35).

Python: numpy, opencv-python(-headless), scikit-image, scipy, Pillow, plus the `ffmpeg` and `ffprobe` binaries. In this session the venv is `$SP/asr/bin/python`. `quotecheck.py` needs only the standard library.

```sh
R=projects/recreate-train-wheels; V=$R/private/source.mp4; PY=$SP/asr/bin/python
$PY $R/tools/fidelity.py -h            # list of subcommands
$PY $R/tools/fidelity.py compare -h    # options of one subcommand
```

---

## 1 · One colour path

Every input decodes to RGB the same way. The method is recorded in each `meta.json` under `decode`.

- **MP4** (any file ffmpeg can read):
  ```
  ffmpeg -nostdin -i IN -map 0:v:0 -fps_mode passthrough \
    -vf scale=in_range=<tag, else tv>:in_color_matrix=<tag, else bt709>:flags=accurate_rnd+full_chroma_int+bitexact,format=rgb24 \
    -f rawvideo -
  ```
  The three `flags` make ffmpeg match the BT.709 formula exactly; without them it is off by up to 3 levels (E15). An untagged range or matrix is logged in `meta.json` → `decode.assumed` as an [I] assumption.
- **Folder of `NNNN.jpg` / `NNNN.png`** (renderer frames): PIL `convert('RGB')` (JFIF, full-range BT.601). The frame number is the number in the file name.
- Any frame that is not 720×1280 is resized to it: INTER_AREA when shrinking, INTER_CUBIC when growing.

**Formulas** (one formula for every film):

| Quantity | Formula |
|---|---|
| Y′ | 0.2126 R + 0.7152 G + 0.0722 B, on 0–255 RGB |
| limited Y (`yavg`, `ydif`, key `y:`) | 16 + Y′·219/255 |
| Cb, Cr | limited-range BT.709 |
| SAT | √(u² + v²) with u = Cb−128, v = Cr−128 (signalstats) |
| HUE | floor(deg(atan2(u, v)) + 180) (signalstats) |
| Lab | skimage `rgb2lab` (D65) |
| ΔE | CIEDE2000 |

**Cutting clips from the source.** The source's first frame has PTS 0.033 s. A default ffmpeg re-encode such as `-frames:v 150` adds a copy of frame 0, so every later frame moves by one. Use `-fps_mode passthrough` (E26). `fidelity.py` itself always decodes with passthrough.

---

## 2 · `data/mask.json`

| Key | Meaning |
|---|---|
| `watermark.boxes[]` | `{x, y, w, h, first, last}`: the handle watermark (`celyxi`) at one of 3 fixed positions, active on frames `first..last` inclusive. Ranges include the fades and are grown by 2 frames. There are 13 boxes. |
| `watermark.pad` | 6. Every box grows by this many px on each side before use. |
| `watermark.positions[]` | The 3 distinct boxes. |
| `watermark.absent` | Frame ranges with no watermark: `[0,88]` and `[2329,2342]`. |
| `caption_band` | `{x:0, y:850, w:720, h:90, frames:"all"}`: the measured caption fill rows 866–923, grown by 16 px for the stroke and shadow. |
| `caption_band.fill_rows`, `fill_centre_*` | The measurements behind the band (E13). |
| `evidence` | E-IDs in `private/work/evidence-H.md`. |

`Mask.keep(n)` is False inside every watermark box active on frame n and inside the caption band. These pixels are left out of every flow, sharpness, colour, grade, glow, scene_m, ydif_m and blur metric. Caption detection skips the watermark boxes instead. For a TT candidate, `extract --timemap` looks the boxes up through the time map (cand → orig).

---

## 3 · Subcommands

### `extract VIDEO OUTDIR [--mask data/mask.json] [--timemap timemap.csv]`

Writes the per-frame tables of one film. VIDEO is an MP4 or a frame folder. It takes about 7 min 20 s for 2,343 frames on this machine (E17). `compare` calls it automatically and reuses an OUTDIR whose `meta.json` matches the input sha256 or fingerprint, the mask sha256, the tool version and the timemap.

The original's tables: `private/work/orig/` (made with `--mask data/mask.json`).

#### `frames.csv`: one line per decoded frame

Columns marked (m) use only kept pixels (watermark boxes and caption band removed). Columns marked (u) use the whole frame.

| Column | Meaning |
|---|---|
| `n` | 0-based decoded frame index |
| `t` | PTS in seconds (MP4) or n/30 (folder) |
| `yavg` (m), `yavg_u` (u) | mean limited Y. `yavg_u` matches ffmpeg signalstats YAVG (r = 1.00000, E18). |
| `satavg` (m), `satavg_u` (u) | mean SAT at 360×640. `satavg_u` matches SATAVG (r = 0.99994). |
| `huemed` (m) | median HUE, in degrees, at 360×640 |
| `glow` (m) | % of kept pixels with limited Y > 235 |
| `sharp` (m) | log10 of the Laplacian (3×3) variance of Y′. The keep mask is eroded by 2 px. |
| `lab_l`, `lab_a`, `lab_b` (m) | mean Lab of the 36×64 thumbnail (kept thumbnail pixels) |
| `scene` (u) | ffmpeg `select` scene formula on RGB: min(mafd, \|mafd − prev mafd\|)/100, clipped 0–1. `n = 0` is empty. |
| `scene_m` (m) | the same on kept pixels. This is what the edit detector uses. |
| `scdet` (u) | ffmpeg `scdet` score: the same formula with mafd·100/256, 0–100 |
| `ydif` (u), `ydif_m` (m) | mean \|ΔY\| (limited) from the previous frame. `ydif` matches signalstats YDIF (r = 0.99991). |
| `blend_r` | dissolve test: mean\|F(n) − ½(F(n−6) + F(n+6))\| / min(mean\|F(n) − F(n±6)\|), gray 270×480. Low means F(n) looks like a blend. Empty within 6 frames of either end. |
| `blend_dab` | mean\|F(n−6) − F(n+6)\| (are the two ends different pictures?) |
| `dx`, `dy` | median Farneback flow from n−1 to n, px/frame at 720 wide. Computed at 270×480 with (0.5, 3, 15, 3, 5, 1.2, 0), then ×720/270. +x is right, +y is down. |
| `div` | mean radial flow component about the frame centre: + is a push-in or zoom-in, − is a pull-out |
| `curl` | mean tangential component (clockwise + in image coordinates), i.e. roll |
| `resid` | std of the flow left after a least-squares similarity fit (parallax or object motion) |
| `mag` | mean \|flow\| |
| `zoom` | scale change per frame of the similarity fit (unitless) |
| `cap_px` | caption fill pixels in rows 722–1068 (0 = no caption) |
| `cap_x0,cap_x1,cap_y0,cap_y1` | caption fill bounding box (inclusive) |
| `cap_cx`, `cap_cy` | box centre |
| `cap_w`, `cap_h` | box width and height. `cap_h` stands in for cap height. |
| `cap_stroke_w` | dark stroke width, px. It is the half-rise of the median luma, ring by ring outside the fill, between the darkest ring and the ring at 8 px. |
| `cap_fill`, `cap_stroke` | median RGB hex of the fill core and of the stroke ring |
| `cap_d` | XOR/union distance of the caption mask to the previous frame's (0 = unchanged) |
| `wm_boxes` | number of watermark boxes active on this frame |

Caption detector rule (`caption_mask`): a white fill (limited Y > 215) within 6 px of a dark edge (Y < 60). It keeps components with area ≥ 60, mean Y ≥ 228, stroke half-width (distance-transform maximum) between 3.5 and 9 px, and ≥ 55 % of their 3-px ring dark. Components must lie within 60 px of the median text line. The rule is in `meta.json → cap_rule`.

#### `cards.csv`: automatic caption cards (unverified; Step 2.8 verifies them)

A card boundary falls where the caption appears or disappears, or where `cap_d` > 0.6 (frame 0 counts as a boundary when a caption is on screen). A boundary within 2 frames of the last kept one merges into it (the pop animation) only while the caption width changes by a pop step (ratio 0.8–1.15 to the previous frame); a larger jump starts a new card. Runs shorter than 2 frames are dropped, except a 1-frame card that another card follows at once (`CARDS_RULE` 2, written to `meta.json` as `cards_rule`; `compare` re-segments older tables with `recard` when the rule differs).

| Column | Meaning |
|---|---|
| `card` | C001, C002, … in time order |
| `start`, `end`, `frames` | first and last frame (inclusive), and the count |
| `cx`, `cy`, `w`, `h`, `stroke_w` | medians over the card's frames from start+2 to end (the pop is skipped) |
| `fill`, `stroke` | median hex |
| `pop0..pop3` | width of frames start+0..3 divided by the card's median width (the pop curve) |
| `mid` | frame whose mask is stored in `card_masks.npz` |

#### `card_masks.npz`

`rows` = [y0, y1], the caption search rows (722, 1068). Each card ID maps to a packbits bool mask of rows y0..y1 × 720 at its `mid` frame. Read it with `fidelity.card_mask(np.load(path), "C001")`, which returns a full-frame mask.

#### `edits_auto.csv`: automatic edit candidates (unverified; Step 2.2 verifies them)

Columns: `id` (X001…), `type` (cut, dissolve, flash, whip), `first`, `last`, `centre`, `length`, `score`, `sources`. Detector rules (`detect_edits`), the same for every film:

- **dissolve:** `blend_r` < 0.6, `blend_dab` > 14 and a local minimum, refined by the α iteration. Kept if it has ≥ 2 blended frames and fit ≤ 0.35. `first` and `last` are the blended frames.
- **cut:** `scene_m` is a local peak ≥ 0.12 and ≥ 3× its 31-frame median, or `ydif_m` is a local peak ≥ 12 and ≥ 3× its median, and the frame is outside any dissolve. `first` = `last` = the first frame of the new shot.
- **flash:** `yavg` ≥ 25 above its 11-frame median for ≤ 3 frames.
- **whip:** a cut candidate whose `mag` is ≥ 60 px/f.

#### `alpha.csv`

Columns `id`, `n`, `alpha`: the dissolve weight α(n) = ⟨F(n)−B, A−B⟩/⟨A−B, A−B⟩ on gray 270×480 (keep mask), with A = F(first−1) and B = F(last+1). It reads 1 at first−1 and 0 at last+1.

#### `g270.npy`, `thumbs.npy`, `meta.json`

- `g270.npy`: uint8 N×480×270, gray Y′. Used for flow, α and composition. About 300 MB for this film.
- `thumbs.npy`: uint8 N×64×36×3 RGB thumbnails (the grade palette and ΔE).
- `meta.json`: `path`, `kind` (video/frames), `sha256` or folder `fingerprint`, `src_size`, codecs, `pix_fmt`, rates, colour tags, `decode{method, assumed}`, `N`, `first_pts`, `pts_gap_min/max`, `mask` and `mask_sha256`, `timemap`, `caption_search_rows`, `cap_rule`, `version`, `seconds`.

### `compare ORIG CAND SPEC [TIMEMAP] --out DIR [options]`

In an RT cut, `compare` stops when CAND's decoded frame count differs from ORIG's, or (for MP4s) when its first PTS differs by more than half a frame: a re-encode made without `-fps_mode passthrough` (or `-copyts`) from a source whose first PTS is not 0 gains a frame at t = 0 and shifts every frame by one. `--allow-misaligned` scores anyway and records the problem under `alignment` in `verdict.json`.

Scores CAND against ORIG for every row of SPEC (`data/spec.json`). CAND is an MP4 or a frame folder. TIMEMAP makes it a TT cut; without one it is RT (same clock).

| Option | Meaning |
|---|---|
| `--out DIR` | required. Writes `scorecard.csv`, `verdict.json`, and `tables-orig/` and `tables-cand/` unless the next two options are given. |
| `--orig-tables`, `--cand-tables` | extract folders to reuse (e.g. `private/work/orig`). They are re-extracted if they do not match. |
| `--mask` | default: `spec.mask` |
| `--thresholds data/thresholds.json` | default: the built-in draft (`fidelity.py thresholds` prints it) |
| `--views views.csv` | [V] judgements, columns `row,check,sub,tier,note`. `check` may be `*`. For `phone_view`, a note containing "user" marks the user's confirmation; any other note reads "agent-checked". |
| `--cut RT\|TT` | override (default TT if TIMEMAP is given) |
| `--only 120-210,900-960` | score only events wholly inside these frame ranges (probe shots). Events outside are counted as "not probed". |
| `--metrics a,b` | run only these metrics |

Every measurement on CAND uses the same code, colour key or hand rule as on ORIG. Renderer metadata is never read.

#### `spec.json` (what compare reads)

```json
{"version": 1, "root": "..", "mask": "data/mask.json",
 "rows": [{"id": "F12", "element": "Grade", "metric": "grade", "weight": "H", "tag": "M",
           "eids": ["E120"], "frames": [0, 2342], "inputs": {"shots": "data/shots.csv"}}]}
```

- `root` is resolved against the spec file's folder. Input paths are relative to it, or absolute.
- `metric` must be one of the 18 below. An unknown metric gives "untestable: unknown metric".
- `tag` `U`, `Low` or `I-Low` makes the whole row untestable: it leaves the denominator and is listed by name.
- `frames` [a, b] is optional; it keeps only the events that overlap it.
- A row of the other cut reads `n/a`.
- A missing input file makes that row "untestable: missing input …", so a row can be written before its tables exist.

| metric | cut | gate | inputs (CSV columns unless noted) | sub-metrics |
|---|---|---|---|---|
| `format` | both | yes | optional `tt_frames`, or a `# cand_frames=N` line in the timemap | size, fps (r and avg = 30/1), cfr (PTS gaps = 1/30 s), vcodec h264, acodec aac, frames (= N for RT) |
| `edits` | RT | yes | `edits`: `id,type,first,last` (verified edits), or `"auto"` (= ORIG's `edits_auto.csv`) | present, type, centre_f, dissolve_len_f, alpha_maxdiff, extra |
| `edit_timing` | TT | yes | `edits`, `onsets` (`edit_id,word_index,offset_f`, where offset_f = ORIG edit centre − ORIG phrase onset), `take_words` (JSON `segments[].words[].start` in s) | offset_f (CAND edit centre − take word onset) |
| `camera` | RT | | `camera`: `beat,start,end,move[,component]` (component dxdy\|div\|curl; the default comes from `move`: push/pull/pushthrough/dolly/zoom → div, roll → curl, else dxdy) | move_dir, start_f, end_f, median_speed, peak_speed, curve_r |
| `composition` | RT | | `subjects`: `frame,subject,method(key\|hand),key,search,x,y,w,h,horizon_y,lines,vp`; `cand_subjects` (hand boxes drawn on CAND: `frame,subject,x,y,w,h`); optional `reencode_tables` (extract of a CRF 28 re-encode, which normalises s) | iou, size, centroid, horizon, line_angle, vp; s (diagnostic) |
| `lens` | RT | | `lens`: `shot,frame,fov_conf,lines (4 segments: 2 per vanishing point),ruler_key,ruler_search,ruler_m,horizon_y,cam_h_conf` | fov_deg, cam_height |
| `dof` | RT | | `optics`: `frame,edge,role(subject\|background\|foreground),x,y,angle,half_len`; `pulls`: `id,start,end,sbox,bbox` | subject_esw_px, background_esw, foreground_esw, pull_f |
| `motion_blur` | RT | | `blur`: `frame,x,y,w,h[,angle]`; `blurcal`: JSON from `blurcal` | blur_len, shutter |
| `grade` | RT | | optional `shots`: `shot,start,end[,mid]` (without it the whole film is one check) | thumb_de, palette_de, yavg, satavg, glow; thumb_de_px (diagnostic) |
| `lighting` | RT | | `lighting`: `shot,frame,lit_box,shadow_box,shadow_key,shadow_search,caster_base ("x y"),soft_edge ("x y angle"),caster_h` | key_fill, shadow_dir_deg, softness, rim [V] |
| `grain_vignette` | RT | | `patches`: `shot,frame,x,y,w,h` (flat patches); `shots` | noise_std, falloff |
| `cast` | RT | | `cast`: JSON list `[{id, frames:[…], key, search, costume_key}]`; `mouth_orig`, `mouth_cand`: `character,frame,state` | present, silhouette_iou, height, costume_de, outline_px, lock_sheet [V], mouth_agree |
| `sets_props` | RT | | `assets`: `item,hero,key,search` (no key → [V]) | present, box_iou, de, proportion |
| `overlays` | RT | | `overlays`: JSON list `[{id, hero:[…], key, search, drawon:[a,b], anchor_key, anchor_search}]` | present, hausdorff, width_px, de, drawon_f, anchor_px |
| `vfx` | RT | | `vfx`: `id,kind,first,last,key,x,y,w,h` (no key → [V]) | present, start_f, duration, region_iou, de |
| `captions` | both | yes | optional `cards` (verified `card,start,end`; default ORIG's auto `cards.csv`); TT: `take_words` and `card_words` (JSON `{"C001": [first_word_index, …]}`) | present, start_f, end_f, cx, cy, cap_h, stroke_px, fill_de, stroke_de, glyph_iou, extra |
| `sound` | TT | yes | `bed`: inline `{"orig_lu": x, "cand_lu": y, "method": "…"}`; `cues`: CSV with a `frame` column (ORIG frames) | integrated_lu, range_lu, true_peak, bed_lu, cues |
| `phone_view` | both | | `phone_frames`: CSV with a `frame` column | view [V] |

Box and segment fields (`search`, `lit_box`, `sbox`, `bbox`) are written as `"x y w h"`. Commas or semicolons also work in JSON; inside a CSV cell use spaces. A line is `"x1 y1 x2 y2"`, and several lines are separated by `;`.

**How each sub-metric is measured.** ORIG and CAND always go through the same function.

- **edits:** each verified ORIG edit is looked for on both films in the window [first − w, last + w], with w = max(6, length + 3), by the signature of its type (a verified dissolve whose α is defined keeps its verified span on ORIG; CAND is searched with a fit limit of 0.45, and α uses the caption band and watermark mask of both end frames):
  - cut: the peak `scene_m` ≥ 0.03 and ≥ 3× the window median;
  - dissolve: the α iteration started at every window frame, keeping the valid run whose end frames differ most;
  - whip: the peak of the 3-frame mean of `mag` (`WHIP_CENTRE_RULE`; the raw peak jumped between two near-equal frames, D14 70.28 vs 70.23);
  - flash: the peak `yavg` rise over its 11-frame median.

  If the CAND signature is missing, or a whip or flash is below half of ORIG's, the edit is Missing. `alpha_maxdiff` is the largest \|α_O − α_C\| over the blended frames. `extra` = a CAND auto edit with no ORIG edit and no ORIG auto edit within 6 frames.
- **camera:** the speed series is \|(dx, dy)\|, div or curl, median-filtered over 5 frames. A beat counts as moving if its peak ≥ 1 px/f. `move_dir` compares the angle of the mean flow (±45°) or the sign of div or curl. Start and end use max(0.5 px/f, 25 % of ORIG's peak) on both films, within ±10 frames of the beat (`CAMERA_ONSET_RULE`): rule A = first up-crossing and last down-crossing, rule B = start and end of the run above the level (1-frame dips closed) that holds ORIG's peak frame. ORIG's zone spans both values and the frames round each where its speed stays within 25 % of the level; CAND's value by either rule is scored as frames outside that zone. `curve_r` is the Pearson r of the two speed series. Speeds, `curve_r` and `move_dir` take CAND at the lag within ±(start_f Pass) frames that minimises the mean \|speed difference\| (`CAMERA_LAG_RULE`), so timing inside that tolerance is scored once, by `start_f`/`end_f`. `median_speed` is the interquartile mean (mean of the middle half) of the filtered speed curve (`SPEED_CENTRE_RULE`; a plain median jumped by 22 % when it fell on a gap of a spiky curve, B050). `peak_speed` is the curve's maximum.
- **composition:**
  - `iou`, `size` and `centroid` come from the largest component of the colour key in `search`. `size` = \|√(area ratio) − 1\|. `centroid` is the larger of the x and y offsets, as a fraction of the frame size. When the hero frame's grade differs beyond the Grade Pass band (\|ΔYAVG\| > `grade.yavg.pass` or SATAVG relative difference > `grade.satavg.pass`, from the frame tables), CAND is first moved onto ORIG's per-channel CIELAB mean and std (`COMP_GRADE_RULE`, `match_grade`), so a grade error is scored by Grade and not again here; ORIG, and CAND inside the band, are keyed as they are.
  - `horizon` = the strongest horizontal-edge row within ±128 px of `horizon_y`, as a fraction of the height.
  - `line_angle`: a gradient-weighted line fit inside a ±24 px corridor around each reference segment.
  - `vp` = the intersection of the first two lines. The bar says "line angles **or** vanishing point", so the better of the two is scored and the other is kept as `diagnostic`.
- **lens:** FOV from two orthogonal vanishing points (4 segments). Camera height from the horizon row and a ruler of known metres (`ruler_key`, `ruler_m`). `fov_conf` or `cam_h_conf` set to Low or U makes that sub-metric untestable.
- **dof:** the 10–90 % edge-spread width (px at 720) across each listed edge, scored as `subject_esw_px`, `background_esw` or `foreground_esw` by its role. `pull_f` is the first frame in [start − 6, end + 6] where (log10 Laplacian variance of `sbox` − that of `bbox`) crosses the mean of its two end values.
- **motion_blur:** blur length along the flow, from the calibrated estimator named in the `blurcal` JSON (`acf` or `ratio`). Shutter = blur length ÷ flow per frame along the blur. `n/a` when the flow is below 0.5 px/f.
- **grade:**
  - `thumb_de` = ΔE2000 between the shot means of `lab_l`, `lab_a` and `lab_b`;
  - `palette_de` (`PALETTE_RULE`, `palette_cells`): ORIG's PIL `quantize(6)` palette at `mid` is applied to both films (nearest Lab colour, kept pixels, every 3rd px); the value is Σ share_ORIG × ΔE2000(ORIG cell mean, CAND cell mean); an empty CAND cell uses the nearest non-empty one. The earlier palette-vs-palette distance re-quantised each film on its own and jumped when quantize split a colour differently (S02 7.18 on a CRF 28 re-encode, now 0.42);
  - `yavg`, `satavg` and `glow` are shot means of the frames.csv columns.
- **grain_vignette:** `noise_std` = std of (patch − 3×3 median) of Y′. `falloff` = mean limited Y at r ≥ 0.85 over mean at r ≤ 0.30, where r = distance from the centre ÷ half-diagonal.
- **cast:**
  - `silhouette_iou`: the largest key component, holes filled;
  - `height`: box height in px;
  - `costume_de`: median colour under `costume_key` inside the box;
  - `outline_px`: the half-rise rule on the luma rings outside the silhouette;
  - `mouth_agree`: share of common frames with the same state.
- **overlays:** the key mask inside `search` (empty = whole frame) without specks: components are found on the key dilated by `OVERLAY_LINK_PX` (2) px, so a stroke broken by compression stays one piece, and components under 40 px or under 10 % of the largest are dropped; only key pixels are returned. `hausdorff` = symmetric 95th-percentile distance between the mask boundaries, as a fraction of the width. `width_px` = 2 × the mean of the distance-to-edge values at or above their 80th percentile (`OVERLAY_SHAPE_RULE`; the skeleton max and median, and then the 90th percentile, jumped under compression). `drawon_f` = the larger shift of the start of the run of frames with ≥ 150 key px that holds the window's peak, and of the first frame at 90 % of the peak, within [a − 20, b + 6]. `anchor_px` = the largest change, over the hero frames, of the overlay-to-anchor centroid offset, CAND minus ORIG.
- **vfx:** the key area over [first − 8, last + 8] inside the region grown by 25 %. The event runs while the area is ≥ 20 % of its maximum. The sub-metrics are its start, its length, the union box and the median colour.
- **captions:**
  - ORIG and CAND cards are paired by a global greedy on the IoU of their intervals, each grown by the Close start tolerance (4 f) (`CAPTION_PAIR_RULE`; a 2-frame shift left 1–2-frame cards unpaired). TT expected starts come from the take's word onsets.
  - `cx` and `cy` (`CAPTION_CENTRE_RULE`) are the centre of the glyph-mask box on each film's middle frame of the card, inside one box for both films (ORIG's card-mask box ∪ the detector boxes of both films over the card, grown by 8 px), as fractions of the width and height. The per-frame detector centre swung by 7 px when it dropped a letter (C087).
  - `glyph_iou` and `cap_h` come from the glyph mask on each card's `mid` frame: fill pixels (Y > 215 within 6 px of Y < 60) inside that box, in components of ≥ 40 px, on both films. `glyph_iou` = the best IoU over integer shifts within 1 px of the rounded centroid shift, both masks grown by 1 px (`GLYPH_ALIGN_RULE`; rounding the shift alone cost up to 0.11 IoU, C101); it stands in for "same text". `cap_h` = the glyph mask's height.
  - `extra` = a CAND card with no ORIG card.
- **sound:** ffmpeg `ebur128=peak=true` for integrated loudness, LRA and true peak. The true-peak limit is min(ORIG TP + 0.5, −1 dBTP). `cues` = the share of cue frames with a CAND spectral-flux onset within 2 frames (Pass ≥ 0.9) or 4 frames (Close ≥ 0.75). `bed_lu` comes from the inline numbers.

#### Threshold kinds (`fidelity.py thresholds`, override with `--thresholds`)

Each sub-metric has `{"kind", "pass", "close"[, "floor"]}`:

| kind | value | tier |
|---|---|---|
| `abs` | \|cand − orig\| | ≤ pass → 3; ≤ close → 2; else 1 |
| `rel` | \|cand − orig\| / max(\|orig\|, floor) (0 if both < floor) | as abs; with `pass_abs` / `close_abs` also Pass when \|cand − orig\| ≤ `pass_abs`, Close when ≤ `close_abs` (`REL_SLACK_RULE`) |
| `max` | the value itself (ΔE, a fraction, …) | as abs |
| `min` | the value itself (IoU, r, a share) | ≥ pass → 3; ≥ close → 2; else 1 |
| `eq` | a boolean | true → 3; false → 1 |
| `view` | read from `--views` | the tier given there |

An `abs` sub-metric with `pass_rel` / `close_rel` uses the bound max(pass, pass_rel × \|orig\|), Close likewise (wide overlay strokes). A Missing sub-metric is tier 0. `close: null` means the bar gives no Close value, so anything outside Pass is Off (camera `start_f` and `end_f`). The override file is merged key by key into the draft, so it needs only the changed entries. Its sha256 goes into `verdict.json`.

The built-in draft copies the prompt's "1:1 bar" table. `data/thresholds.json` (Step 2.14) is that draft written out with documentation keys (prefixed `_`, never read): per metric `_element`, `_cut` (RT/TT/both), `_gate`, `_scope` (what one check is), `_spec_rows`, `_bar` (the bar's words); per sub-metric `_unit`, `_pass_bar`, `_close_bar` and, when changed, `_change`. Logged changes in `data/threshold-changes.csv` (`metric, sub, field, old, new, reason, eid`; `old` = `none` for a new key) are applied on top by `private/work/cmds-K/K04_thresholds.py`, which checks that `load_thresholds(file)` equals built-in + changes. Extra knobs:
- `edits.match_window_f` 6;
- `camera.moving_px` 1.0, `onset_share` 0.25, `window_f` 10, `move_dir.angle_tol_deg` 45;
- `vfx.on_share` 0.2;
- `sound.true_peak.margin_db` 0.5 and `ceiling_dbtp` −1;
- `sound.cues.pass_f` 2 and `close_f` 4.

#### `scorecard.csv`

The file holds sub lines first, then one line per check, then one line per row.

| Column | Meaning |
|---|---|
| `row` | F-ID |
| `element` | the bar's element name |
| `metric` | the metric name |
| `kind` | `sub` (one sub-metric of one check), `check` (min tier over its scored subs) or `row` (`check` = ROW, min tier over its checks) |
| `check` | event or shot ID: an edit ID, a card ID, a beat, `f<frame>`, `<id>@<frame>`, `cut RT`, `cut TT`, or `all` for row-level notes |
| `sub` | sub-metric name |
| `frames` | ORIG frames used (a frame, `a-b`, or a count) |
| `orig`, `cand` | measured values (numbers, hex colours, boxes `(x, y, w, h)`) |
| `value` | the graded value: a difference, relative difference, IoU or boolean |
| `pass_thr`, `close_thr` | the thresholds used |
| `tier` | 3 Pass, 2 Close, 1 Off, 0 Missing; empty if not graded |
| `status` | `scored`, `untestable: <why>`, `n/a (…)`, `pending [V]`, `agent-checked`, `diagnostic` (never counts), `scored+pending` (check line: scored subs plus a pending view) |
| `note` | method notes; on a ROW line "N checks scored; k not probed (outside --only)" |

#### `verdict.json`

| Field | Meaning |
|---|---|
| `cut` | RT or TT |
| `checks_scored` | number of checks with a tier |
| `counts`, `shares` | Pass, Close, Off and Missing counts and shares |
| `gate_rows_all_pass`, `gate_checks`, `gate_rows_without_scored_checks` | The gates are Format, Edits, Edit timing, Captions and Sound, limited to those of this cut. A gate with no scored check blocks PASS. |
| `other_checks`, `other_pass_share`, `other_none_off_or_missing` | the non-gate checks |
| `phone_view` | `confirmed` (the user's view is in `--views`), `agent-checked` or `pending` |
| `verdict_this_cut` | `1:1 PASS`, `1:1 PASS pending phone check`, `CLOSE` or `NOT 1:1`. RT adds " (picture only)" to a PASS. |
| `row_tiers` | each row's tier |
| `untestable` | "F-ID check" entries for untestable checks |
| `pending_view` | checks waiting for a [V] judgement |
| `rule` | the verdict rule in words |
| other fields | `orig`, `cand`, `spec`, `thresholds`, `thresholds_sha256`, `timemap`, `only`, `seconds`, `tool` |

1:1 PASS needs the latest RT and TT rounds together. This tool scores one cut per run.

#### `timemap.csv` (TT)

```
# cand_frames=2410            (optional: expected length of the TT cut, used by format.frames)
orig_frame,cand_frame
0,0
455,470
...
```

The anchors are linear in between and flat beyond the ends (numpy `interp`). `orig_to_cand` places ORIG events on the CAND clock. `cand_to_orig` reports CAND events in ORIG frames.

### `sbs ORIG CAND OUT.mp4 [--timemap T] [--frames LIST|CSV] [--tile 360] [--sheets DIR]`

**Private** side-by-side. The panels are orig, new and a 50 % blend, 1080×640, with labels "orig n" and "new m". ORIG audio comes along only if ORIG has audio. It also writes `pairs_NN.png`: 4 matched pairs per sheet, original above recreation, 360-px tiles (1,470×1,298 px for 4 pairs, under 2000).

- **No time map:** the prompt's core ffmpeg command, with both inputs re-timed by `setpts=N/(30*TB)` so that output frame k shows ORIG k next to CAND k. Without that change this source mis-pairs frames 2 and 4 and adds 3 frames (E27).
- **Time map or a non-contiguous folder:** CAND frames are resampled on ORIG's clock through the map and piped in.
- `--frames` takes `30,60,120-123` or a CSV with a `frame` column (e.g. `phone_frames.csv`).
- Output goes under `private/compare/`. Never share it.

### Small tools

| Command | Output |
|---|---|
| `frames VIDEO OUTDIR N [a-b …] [--width W]` | `NNNN.png` decoded through the one colour path (optionally resized to width W) |
| `key VIDEO FRAME KEY [--search "x y w h"] [--out mask.png]` | JSON with `frame, pixels, components, box_all, box_largest, centroid, median_hex` |
| `edge VIDEO FRAME X Y ANGLE [--half-len 12]` | JSON `{frame, esw_px, contrast, edge_offset_px}`. ANGLE is the direction ACROSS the edge (0 = +x, 90 = +y). |
| `blurcal VIDEO OUT.json --frames a,b,c --validate d,e,f [--box "x y w h"] [--angles 0,45,90,135] [--maxlen 40] [--mask M] [--method ratio\|acf]` | calibration JSON. `L`, `ratio` (mean curve), `per_angle`, `validation` (one line per frame × L × angle), `validation_summary` (median, err_pct_median and within10pct per method and L), `method_scores_within10pct`, `method` (the best, or the forced one), `use_per_angle`. |
| `thresholds` | the draft thresholds as JSON |

**Colour key grammar** (`key`, and every `key` field in the spec inputs):

```
hsv:H0-H1,S0-S1,V0-V1     H in degrees 0-360 (wraps if H0 > H1), S and V in 0..1
lab:L0-L1,a0-a1,b0-b1     CIELAB (D65)
de:#rrggbb,T              pixels within CIEDE2000 T of the colour
y:Y0-Y1                   limited-range luma
suffixes: ;open=R ;close=R  (morphology radius, px)   ;min=A  (minimum component area)
e.g. hsv:190-230,0.3-1,0.4-1;open=1;min=200
```

Keys must survive compression: test each one on ORIG and on a CRF 28 re-encode before relying on it (E31 shows how fragile keys hurt the scores).

### `sanity.py` (Step 2.14 calibration variants)

```sh
python3 tools/sanity.py make VARIANT SRC OUT [--shots CSV] [--frames a,b,c] [--blur-len L] [--angle DEG] [--crf 18]
python3 tools/sanity.py boxes VARIANT SUBJECTS OUT      # hand boxes (method=hand rows) as they fall on the variant
python3 tools/sanity.py spec SPEC OUT [--root DIR] [--set ROW.inputs.KEY=VALUE ...] [--drop ROW.inputs.KEY ...] [--only-rows F1,F2] [--add-row JSON]
python3 tools/sanity.py grade PLAN OUT_CSV              # expectation rules x scorecards -> calibration.csv
```

- Variants: `reencode` (`-c:v libx264 -crf 28 -fps_mode passthrough`, audio copied), `shift2`/`shift5` (the prompt's trim/tpad chain, then `settb=AVTB,setpts=PTS+<first PTS>/TB`), `mirror`, `crop`, `desat`, `darken`, `soften` (the prompt's `-vf`), `othershot` (shot k shows shot k+1, nearest-frame resampled; writes `othershot_map.csv`), `knownblur` (`fidelity.line_kernel` of L px at ANGLE on the listed frames only: luma L, chroma L/2 at half size). Filter variants use libx264 CRF 18 (preset medium, yuv420p, the source's colour tags, `-video_track_timescale` = the source's). Every output keeps the source's frame count and first timestamp; check with ffprobe before comparing.
- `boxes`: unchanged for colour, blur and re-encode variants; mirror x' = W − x − w; crop x' = (x − 0.05 W)/0.9, y' = (y − 0.05 H)/0.9, clipped; none for shift and othershot (those hand checks read pending).
- `grade` PLAN (JSON): `{"variants": [{"name", "compare": DIR, "expect": [RULE ...]}]}`, RULE = `{"row", "element", "expected", "rule", ...}` with rule `all_pass`, `row_tier_eq` (tier), `most_le` (tier: row tier ≤ tier and more than half the checks ≤ tier), `share_le` (tier, share), `subs_pass` (sub), `cand_within` (sub, target, tol). Output columns: `variant, row, expected, got, ok, element, rule`; rows without a rule are listed with expected `none`, ok `n/a`.

---

## 4 · `quotecheck.py` (ground rule 4)

```sh
python3 $R/tools/quotecheck.py .git/COMMIT_EDITMSG        # checks `git diff --cached` + the message
python3 $R/tools/quotecheck.py MSG.txt --repo DIR            # another repo
python3 $R/tools/quotecheck.py --diff-file staged.diff [MSG]
python3 $R/tools/quotecheck.py --self-test                   # throw-away git repo; the real index is untouched
```

- **Sources:** `private/clean.txt`, plus `private/words.json` and `private/cards.json` when present (JSON keys `text`, `word`, `w`). Add others with `--clean FILE` (repeatable). If no source text is found it exits 2 (fails closed).
- **Rule:** text is lower-cased and punctuation stripped. Two normalisations are checked: apostrophes dropped with other punctuation turned into spaces, and all punctuation dropped. The check fails on any run of `-n` (default 6) consecutive source words in the added lines of the staged diff (`-U0`; consecutive added lines are joined) or in the commit message.
- **Allowed quotes:** a run is exempt only when it lies wholly inside one occurrence of a quote listed in `private/quotes.txt` (`--quotes`). That file may hold at most 2 quotes of at most 8 words each, or the check fails.
- **Exit codes:** 0 ok, 1 violation, 2 error. Matched words are printed only with `--show` (local console).

---

## 5 · Known limits

1. The film has few hard cuts, and the automatic edit list is a starting point only. Native `scdet` finds 1 cut. SSIM dips at frames 475 and 1326 and blend minima at 1590 and 2159 are not in `edits_auto.csv` (E19, E20). Whips under 60 px/f are not flagged. Step 2.2 must verify on contact sheets.
2. The ratio blur estimator the prompt names validated poorly on this film (6.6 % of cases within ±10 %, mean curve). The autocorrelation estimator does better (67 % overall, 83 % at L = 12) and `blurcal` picks it (E21). It fails at 90° on periodic content.
3. Camera `start_f` and `end_f` on beats with strong object motion (wheels, rods) are unstable under re-encoding (E31). The onset zone (`CAMERA_ONSET_RULE`) absorbs this where ORIG's own speed curve is flat or its two onset rules disagree (0 of 96 moving beats off on a CRF 28 re-encode, against 4 with a single threshold crossing); a crisp onset still has to land within 2 frames.
4. Key-based metrics (composition, cast, sets, overlays, vfx, lighting shadows) are only as good as their keys. Keys tested on CRF 28 re-encodes still flip on 1–3 % of checks under a different encode (a CRF 18 copy that changed 3 frames still failed 2 composition, 1 cast and 2 overlay checks on untouched frames, E725), and a dark or thin key can halve its largest component under a grade change (darken: 4 of 149 hero frames Off after `COMP_GRADE_RULE`, E721).
8. `noise_std` on this film reads 8-bit quantisation contours, not grain: every patch is at or below the quantisation noise (0.02–0.54 against 0.336), and a σ 1.5 blur leaves it unchanged (E724). Its floor is that noise (E740), so Grain cannot fail a softened candidate here.
9. The `acf` blur estimator cannot separate an isotropic σ 1.5 softening from a motion blur of about 7 px or less (soften: blur frames 705 and 882 read +123 % and +134 %; the four longer blurs stay within +14 %, E723).
10. The caption detector needs a dark stroke (Y < 60) next to the fill: after a σ 1.5 blur it finds no card at all (soften: 150 Missing), so a candidate with soft-edged captions reads Missing, not Close.
5. Text identity is proxied by glyph-mask IoU. `bed_lu` needs numbers measured outside this tool.
6. A far-off vanishing point is ill-conditioned (a few px of line change moves it by a lot), hence the "or" rule.
7. Extract takes about 7 min per film at 2,343 frames. `compare` reuses tables, and `--only` limits a probe run to its shots.
