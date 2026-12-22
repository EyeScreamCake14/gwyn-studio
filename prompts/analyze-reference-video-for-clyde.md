# Study a reference Short, then plan a clyde upgrade

**Repo:** EyeScreamCake14/gwyn-studio at `/home/user/gwyn-studio`.
**Branch:** clyde is on `claude/happy-franklin-70l1et`. It was not on `main` as of 18 Dec 2026. If it is missing, Step 0 merges it in.
**Skill to improve:** `.claude/skills/clyde` (Clyde 3.3). Never modify `.claude/skills/gwyn`.
**Video:** https://www.youtube.com/shorts/PLe2Gu3FDuA. YouTube oEmbed gives the title "An Unstoppable Spear vs an Unbreakable Shield" and the channel Ricks Clips. I may have attached the MP4; Step 1 finds it.

**Goal:** Measure what this video does and how it was most likely made. Then tell me which skills, repositories and services would let clyde make ORIGINAL videos in this style. End with a file-level plan for updating clyde. Learn the technique only.

## Ground rules
1. **Evidence before claims.** Never describe the video from its title, thumbnail, channel or clyde's existing Ricks Clips docs. Tag every claim about it:
   - **[M]** measured: from command output.
   - **[V]** viewed: an image you opened with Read. Cite the file and the time as m:ss.s.
   - **[I]** inferred: give the reason and a High, Med or Low confidence.
   - **[U]** unknown.

   Every [M] and [V] claim cites an evidence ID (E1…). Log each ID in `evidence.md` with the exact command and a short excerpt of its output.
2. **You cannot hear audio.** Claims about voice, music and SFX must be [M] (numbers) or [I]. Anything that needs my ears goes under Open questions.
3. **IDs I can trace:** evidence E1…, gaps G1…, recommendations K1…, change items A1….
4. **Paths.** Variables don't persist between Bash calls. Start every Bash block with:
   `R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4`
   - Never use a variable named `S`. clyde's docs use `S` for the skill directory.
   - The video, frames, audio, raw logs and the full transcript go in `$R/private/`. The `projects/**/private/` rule keeps that folder out of git.
   - Small CSV or JSON tables go in `$R/data/`.
   - Quote at most two short narration lines anywhere. Keep each image you open at most 2000 px on its long side.
   - Inside a `while read` loop, pass ffmpeg `-nostdin`. Otherwise it reads the loop's input.
5. **Don't run clyde.** Never invoke the `clyde` or `gwyn` skill with the Skill tool. Read clyde's files directly, as documentation. Use the Skill tool only for `anthropic-skills:skill-creator`, and only in Step 12. Subagents follow the same rule.
6. **Don't edit the skill yet.** Change nothing under `.claude/skills/` until I approve in Step 12.
7. **Learn the style, never the work.** This video's topic, characters, props, lines and shot order stay in `projects/reference-PLe2Gu3FDuA/`. They never go into clyde.
8. **Blocked hosts.** Log the failure once in evidence.md, name the host, use the step's fallback and carry on. You may ask for access through the environment tools' approval prompt. That is the approved route, not a workaround. Never use proxies, mirrors, cookies or downloader sites.
9. **Budget.** The recommendations are the point of this task.
   - Delegate Steps 2–6 to ONE analysis subagent. Give it these ground rules and Steps 2–6 word for word. It returns only the finished tables, its evidence entries and the paths of the files it wrote in `data/`.
   - In the main thread, open at most about 25 images.
   - Steps marked *(optional, ≤10 min)* are the first to skip.
   - If context gets tight, jump to Steps 8–11 with what you have, and list the skipped work under Limits.
10. **iPad reader.** Short sentences. Chat tables of 5 columns or fewer.

## Step 0 · Branch, setup, read clyde
```sh
cd /home/user/gwyn-studio && git status --short && git branch --show-current
```
If the branch is `main`, first run `git switch -c clyde-reference-PLe2Gu3FDuA`. Then:
```sh
cd /home/user/gwyn-studio
test -f .claude/skills/clyde/SKILL.md || { git fetch origin claude/happy-franklin-70l1et && git merge --no-edit FETCH_HEAD; }
grep -m1 '^# Clyde' .claude/skills/clyde/SKILL.md && git rev-parse HEAD
R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; mkdir -p $R/private $R/data
git check-ignore -q $R/private/x && echo private-is-ignored
```
- If the fetch fails or the merge conflicts, run `git merge --abort`, tell me, and end your turn. A test merge of that branch into `main` was clean on 18 Dec 2026.
- You should see `# Clyde 3.3`. Save the HEAD hash as **BASE**.

**Read these in full** (under `.claude/skills/clyde/`):
- `SKILL.md`
- `references/ricksclips-v3.md`: the style bible derived from this channel, with its JSON schema.
- `references/vertical-prompts.md`: it says a source video's length, on-screen text, transitions and fast narration do not override the v3 prompt contract.
- `references/railroad-analysis.md`: an earlier reference film, measured the same way. It ran 65.17 s at 720×1280 and 30 fps, with about 217 words, captions and −14.2 LUFS. Use it as a comparison column throughout.

**Grep or skim only what you need** from these:
- the top entry of `CHANGELOG.md`
- `references/three.md`, `world.md`, `explainer-direction.md`, `factual-shorts.md`, `tagged-narration.md` and `step8.md`
- `scripts/check-prompts.mjs` and `assets/three/README.md`
- `assets/three/package.json` and `assets/starter/package.json`

clyde has three production paths:
- **Three.js (the default):** portrait 720×1280 at 30 fps. A photoreal world with the inked 2D cast (`inked()`), with captions on. `world.look: "stylized"` keeps the railroad look.
- **v3 JSON:** six 10-second JSON prompts for an external video generator, at 1080×1920 and 30 fps with no text. clyde writes the prompts but renders nothing.
- **Classic Remotion 4.0.549:** landscape at 24 fps.

## Step 1 · Get the real video (stop if you can't)
```sh
R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA
find /root/.claude/uploads -type f \( -iname '*.mp4' -o -iname '*.mov' -o -iname '*.m4v' -o -iname '*.webm' \) 2>/dev/null
curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/shorts/PLe2Gu3FDuA&format=json" > $R/data/oembed.json
curl -s -o $R/private/thumb.jpg https://i.ytimg.com/vi/PLe2Gu3FDuA/hq2.jpg
```
1. **If an attachment exists:** copy it to `$R/private/original.<ext>`. Then make the single working file that every later step uses:
   `ffmpeg -nostdin -v error -i $R/private/original.<ext> -c copy -movflags +faststart $R/private/source.mp4`
   If that copy fails, re-encode with `-c:v libx264 -crf 12 -c:a aac -b:a 192k` and log that you did.
   - Log E1: the original's `sha256sum` and size, and where it came from: an attachment, YouTube Studio, the creator, or a screen recording. Ask me if this is unclear.
   - Compare it with the copy attached in an earlier session: sha256 `103273c309454932bfd06fa4c25c1b1eb0f65bab860e2e8f6a4825ac2f16b480`, 7,061,166 bytes, H.264 720×1280 at 30/1, 1,350 frames, 45.000 s picture, 45.10 s container, AAC 44.1 kHz stereo. Say whether yours matches.
2. **Otherwise, try YouTube exactly once.** It usually fails here with HTTP 429 and "Sign in to confirm you're not a bot".
   ```sh
   R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA
   pip install -q yt-dlp && yt-dlp --retries 0 --extractor-retries 0 -f "bv*+ba/b" --merge-output-format mp4 --write-info-json --write-auto-subs --sub-langs "en.*" -o "$R/private/source.%(ext)s" "https://www.youtube.com/shorts/PLe2Gu3FDuA"
   ```
   If it saves the file with another extension, remux it to `source.mp4` as in item 1.
3. **If you still have no video, send me this message and end your turn:**
   > I can't download from YouTube here. Please attach the video as an MP4: tap **+** in the message box → **Files** (or **Photos**) → pick the file → send. Use a copy you're allowed to use for private analysis:
   > - your own upload: Safari → studio.youtube.com (Request Desktop Website if needed) → Content → ⋮ → Download; or
   > - a file the creator gave you; or
   > - as a last resort, an iPad screen recording of the Short playing full-screen with sound (Control Center → Screen Recording, then trim it in Photos). I'll mark that as lower fidelity.
   >
   > Optional: paste the video description, and tell me whether YouTube shows an "Altered or synthetic content" label under "How this content was made".
4. **When the file arrives:** rerun the `find`. If it finds nothing, run `find / -xdev -type f \( -iname '*.mp4' -o -iname '*.mov' -o -iname '*.m4v' \) -mmin -720 -not -path '*/node_modules/*' 2>/dev/null`. Then continue from item 1.
5. **Screen recording only:** find the picture area with `ffmpeg -nostdin -i $R/private/original.<ext> -t 20 -vf cropdetect=limit=24:round=2 -f null - 2>&1 | grep -o 'crop=[0-9:]*' | tail -1`. Write `source.mp4` with that crop, `fps=30` and `-crf 12`, with the audio copied. Mark the report as lower fidelity.
6. **Never analyze from the title or thumbnail.** If I explicitly tell you to go on without the video, mark the whole report PRELIMINARY and tag every observation [I]. The thumbnail may be a custom image; label it "thumbnail" only.

## Step 2 · Specs (the analysis subagent runs Steps 2–6)
```sh
R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4
ffprobe -v error -show_format -show_streams -of json "$V" > $R/data/probe.json
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=nb_read_frames,r_frame_rate,avg_frame_rate,width,height,codec_name,pix_fmt -of default=nw=1 "$V"
ffprobe -v error -select_streams v:0 -show_entries frame=pts_time -of csv=p=0 "$V" > $R/private/pts.csv
pip install -q scenedetect faster-whisper librosa
```
If pip refuses with "externally-managed-environment", run `python3 -m venv <scratchpad>/venv`. Use that venv's `python` and `pip` from then on.

**Report:**
- container, picture and audio durations
- decoded frame count, resolution and fps
- constant or variable frame rate, from the min, median and max gap between frame timestamps
- audio codec, sample rate and channels
- any encoder, C2PA or generator tags. YouTube re-encodes uploads, so missing tags prove nothing.

## Step 3 · Cuts and shot list
```sh
R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4
ffmpeg -nostdin -v error -i "$V" -an -vf "select='gte(scene,0)',metadata=print:key=lavfi.scene_score:file=$R/private/scene.txt" -f null -
ffmpeg -nostdin -v error -i "$V" -an -vf "scdet=threshold=8:sc_pass=1,metadata=print:file=$R/private/scdet.txt" -f null -
ffmpeg -nostdin -v error -i "$V" -an -vf "signalstats,metadata=print:file=$R/private/stats.txt" -f null -
scenedetect -i "$V" -o $R/private/sd detect-adaptive list-scenes
```
1. **Merge the candidates** in Python, joining any that fall within ±2 frames of each other. The sources:
   - scene_score peaks
   - scdet hits (`grep lavfi.scd.time`; `sc_pass=1` keeps only the hits)
   - PySceneDetect boundaries
   - YDIF spikes in stats.txt

   A YDIF plateau of 3–15 frames means a dissolve or blend. Write one frame number per line to `$R/data/cands.txt`.
2. **Check every candidate** on contact sheets, six candidates per image. Each row shows frames N−2 to N+2, with the source frame number burned in. Open every sheet.
   ```sh
   R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4
   i=0; xargs -n6 < $R/data/cands.txt | while read -r line; do i=$((i+1)); SEL=""
     for N in $line; do SEL="$SEL+between(n\,$((N-2))\,$((N+2)))"; done
     ffmpeg -nostdin -v error -y -i "$V" -an -vf "drawtext=text='%{n}':x=8:y=8:fontsize=56:fontcolor=yellow:box=1:boxcolor=black@0.7,select='${SEL#+}',scale=160:-2,tile=5x6:padding=4" -fps_mode passthrough -frames:v 1 -update 1 "$(printf '%s/private/cuts_%02d.png' "$R" $i)"
   done
   ```
   Classify each candidate as one of: hard cut, dissolve (n frames), whip-pan, flash or impact frame, match cut, or false positive (fast motion or VFX).
3. **Catch cuts the detectors missed.** Run `ffmpeg -nostdin -v error -i "$V" -an -vf "fps=3,scale=200:-2,tile=8x5:padding=4" $R/private/sheet_%02d.png` and open every sheet.
4. **Write `$R/data/shots.csv`** with columns: shot, start_s, end_s, start_f, end_f, dur, transition_in, camera, action, characters, vfx, text. In the report, show: shot | time | length | camera | action (10 words or fewer).
5. **Measure [M]:**
   - shot count; median, mean, min and max shot length; the longest hold
   - cuts per 10-second window
   - the share of shots inside v3's 1.5–3 s range
   - cut times modulo 5, 8 and 10 s. Regular boundaries suggest generator clips joined end to end.

## Step 4 · Camera, look, characters, text
1. **Camera.** Label each shot from the sheets: static, pan, tilt, push, pull, orbit, crane, drone, shake, whip or crash zoom.
   - *(optional, ≤10 min)* Confirm with OpenCV Farneback optical flow on grayscale frames 270 px wide. Take the median dx and dy, the mean radial component (push or pull), rotation, and the residual spread (parallax). Shake is the standard deviation of the motion left after 5-frame smoothing.
2. **Colour [M].**
   - Per-shot averages of YAVG, SATAVG and HUEMED from stats.txt.
   - A 6-colour palette with hex values (PIL `quantize(6)`) from each mid-shot frame.
   - Test v3's rule of one main world colour plus one contrast colour.
   - Glow: the share of pixels with Y above 235.
   - *(optional)* Depth of field: Laplacian variance of the background against the character.
3. **Characters [V]/[M].**
   - Crop each recurring character at full resolution in at least 4 shots, at different scales. Put each character's crops on one sheet.
   - Fill in the `character_lock_sheet` fields from ricksclips-v3.md: head, eyes, brows, mouth, limbs, costume item, sampled hex colours.
   - Note the outline colour, any design drift between shots (with times), and whether the world's light and shadow fall on the cast.
   - *(optional, ≤10 min)* Outline width in px against on-screen size. A constant width as the figure shrinks means screen-space 2D ink. A width that scales means it was drawn into the scene or generated with it.
4. **VFX [V].** List each effect with its time: cracks, speed lines, shake, steam, colour shifts, the final payoff.
5. **On-screen text [V].** Log captions (style, position, words per card), titles, watermarks and readable signs, with times. v3 forbids text; the railroad film had captions.

## Step 5 · How was it made?
Run each test and log its result with an evidence ID. Never decide from one signal.

| Test | How | Points to |
|---|---|---|
| Parallax | Moving shots in the sheets (or flow spread); straight edges and vanishing points | Rigid sliding planes → 2D or 2.5D. Depth-correct parallax → 3D render or AI video. |
| Background stability | In 3+ near-static shots: YDIF on a crop with no cast; open frames a and a+30 side by side and count windows, rivets or leaves | Boiling texture, or details that change count or shape → AI. Stable → render or 2D. |
| Cast consistency | The same character across shots: finger count, costume, hex colours | Exact repeats → rig or reused asset. Drift → generation. |
| In-shot errors | Merging limbs, props popping, objects passing through each other, morphing extras | AI, or careless compositing |
| Lettering | Any letters in sets | Pseudo-letters → AI. Icons or blank shapes → designed or prompted. |
| Repeated frames | `ffmpeg -nostdin -i "$V" -vf mpdecimate,showinfo -f null - 2>&1 \| grep -c pts_time` against total frames; map the drops in moving shots | A regular 1-in-5 pattern → 24 fps source converted to 30. Cast on 2s or 3s with a smooth camera → deliberate pose-to-pose. |
| Lip sync | Do mouths move only on quoted lines, and follow the syllables? | Random or missing → generation |
| Disclosure | The description and the synthetic-content label, only if I supplied them | A direct statement. Log it as reported, not verified. |
| *(optional)* True resolution | Halve a frame, upscale it back, and measure PSNR against the original | Above ~40 dB (heuristic) → upscaled |
| *(optional)* Clip seams | ffmpeg `ssim` on the frames either side of boundaries at regular intervals | Repeating ~5, 8 or 10 s units → stitched generator clips |

**Verdict table** (5 columns): Element (world, cast, camera, VFX, voice, music, edit) | Most likely method | Alternative | Confidence + E-IDs | What would change it.

Weigh these methods:
- an AI text-to-video or image-to-video generator
- a game engine, Three.js or Blender render with 2D cutouts
- 2D compositing (for example, After Effects)
- a hybrid

## Step 6 · Sound and narration
```sh
R=/home/user/gwyn-studio/projects/reference-PLe2Gu3FDuA; V=$R/private/source.mp4
ffmpeg -nostdin -v error -y -i "$V" -vn -ac 1 -ar 16000 $R/private/voice16k.wav
ffmpeg -nostdin -hide_banner -nostats -i "$V" -af ebur128=peak=true -f null - 2>&1 | tail -12
ffmpeg -nostdin -hide_banner -nostats -i "$V" -af silencedetect=noise=-35dB:d=0.25 -f null - 2>&1 | grep silence_
ffmpeg -nostdin -v error -y -i "$V" -lavfi showspectrumpic=s=1600x512:legend=1 $R/private/spectrum.png
curl -s -o /dev/null -w '%{http_code}\n' -m 15 https://huggingface.co/api/models/Systran/faster-whisper-medium.en
```
1. **Transcript.**
   - If the last command prints 200, run faster-whisper `WhisperModel("medium.en", device="cpu", compute_type="int8")` with `word_timestamps=True` and `vad_filter=True`. Save the result to `$R/private/words.json`. If medium.en takes more than about 10 minutes on this CPU, use `base.en` instead. Log which model ran. Flag words with a probability below 0.6.
   - If the host is blocked, propose an allowlist change with the environment tools: one approval prompt naming huggingface.co and any download host the error names.
   - If I decline, or it still fails, don't stop. If the video has burned-in captions, rebuild the narration from frames as [V]. Otherwise mark the narration numbers [U], take pacing from silencedetect, and put "transcript" under Open questions. Never invent a transcript.
2. **Pacing [M].**
   - Total words. Words per second overall, per beat and per 10 s. v3 aims for about 27 words per 10 s (about 160 per 60 s); the railroad film had about 217 in 65 s.
   - The time to the first word, pauses longer than 250 ms, and when the last word ends relative to the end of the picture.
   - Sentence length, person and tense; quoted lines.
3. **Voice [I].** Use the spectrogram (breaths, noise floor) and the transcript (are repeated phrases delivered identically?).
   - *(optional)* librosa `pyin` median F0 and range for the whole track. Don't try to split speakers by pitch.
   - Together these hint at a human or TTS voice. Rate the conclusion Low unless several signals agree.
4. **Music and SFX.**
   - librosa tempo and onsets; the share of cuts within ±2 frames of an onset
   - whether a music bed plays in the speech gaps, and whether it ducks under the voice
   - probable SFX with times, matched to visible events
   - *(optional, ≤10 min)* demucs vocal separation on CPU, if it installs and its model downloads.
5. **Loudness.** Compare with the railroad film (−14.2 LUFS integrated, 1.5 LU range, −2.1 dBTP) and with clyde's target in three.md (−16 LUFS ±2, no higher than −1 dBTP).

## Step 7 · Story structure
1. **Beat map.** Map the timed transcript onto v3's seven beats: HOOK 0–4, SETUP 4–15, DOUBTERS 15–22, FALSE WIN 22–30, TURN 30–42, ESCALATION 42–52, REVEAL+STING 52–60. The video may be shorter than 60 s, so also give each window scaled by duration/60.
   - Table: beat | actual window | v3 window (scaled) | Δ s | words.
   - Note any beat that is missing or merged.
2. **Hook.** What is on screen in the first 3 s? Is the action already under way at frame 0? Paraphrase the first line.
3. **Ending.** Paraphrase the last line. Describe the final image and how long it holds. Loop test: the SSIM of the first and last frames, and whether the last line leads into the first.
4. **Claims.** List the claims and whether each is presented as fact, legend or hypothetical. Check at most 3 key claims with WebSearch. Say whether clyde's factual workflow (factual-shorts.md: sourced ideas about real events) fits this kind of topic or needs a variant.

Describe the structure only. Don't transcribe the script into the report.

## Step 8 · Compare with clyde
1. **v3 rule audit.** ricksclips-v3.md was derived from this channel, so this video is a test of it.
   - Cover FORMAT, CHARACTERS, WORLDS, CAMERA, EDITING, ANIMATION, EFFECTS, TEXT, the 7-beat formula and VOICE.
   - Table: rule | v3 says | this video (tag + E-ID) | railroad film | verdict (confirmed, contradicted or untestable).
   - Then list what looks constant across the channel and what was a choice for this video.
2. **Gap table.** One row (G1…) for each dimension:
   - format, resolution and fps; length
   - cut rate and transitions; camera vocabulary
   - cast design and acting; how the cast sits in the world
   - world look: v3's glossy stylized or cel-shaded look, against clyde's photoreal default and its stylized option
   - lighting, VFX, on-screen text, colour
   - narration pace and voice, dialogue, music, SFX, loudness
   - beats, hook, ending, topic type
   - production method
   - whether clyde can render this end to end. Confirm from vertical-prompts.md whether the v3 path only writes prompts.

   Columns: ID | Dimension | This video (value + E-ID) | clyde today (file + short quote) | Matched / Partial / Missing / Conflict. In `data/gaps.csv`, add a Weight column (H/M/L: how visible the gap is on a phone).
3. **Closest path.** Say which clyde path comes closest, and what each path would still lack.

## Step 9 · Find, verify and rank skills, repos and services (K1…)
You may split the searches across subagents. Verify every result yourself.

1. **What counts.** The Top 5 must be production-side: things that close a visible gap in MAKING a video like this. Analysis tools (shot detection, transcription, audio analysis) go in a separate **Analysis-only** table that never counts toward the Top 5.
2. **Search** every Partial, Missing or Conflict gap. Cover at least these production categories. No names are given here; find and verify each yourself.
   - toon or cel shading and outlines in three r180. Check the built-ins first: `MeshToonMaterial` (core), `examples/jsm/effects/OutlineEffect.js`, `examples/jsm/postprocessing/OutlinePass.js` and `UnrealBloomPass.js`.
   - 2D cutout or stick-figure rigging and animation in a browser
   - `@remotion/three`, if relevant
   - AI image-to-video generators that take character reference images (these fit the v3 JSON path)
   - TTS voices
   - CC0 or licensed sources for SFX and music
   - an impact or VFX library compatible with three r180

   Where to search:
   - **Skills and plugins:** `SearchSkills` and `SearchPlugins` (load them with ToolSearch if they are deferred). `ListSkills` and `ListPlugins` show what is already enabled.
   - **GitHub.** The search API allows 30 requests a minute. Put `sleep 2` between calls, and stop at about 40 searches.
     ```sh
     gh api -X GET search/repositories -f q='<terms> stars:>50 pushed:>2025-06-01' -f sort=stars -f per_page=10 --jq '.items[]|[.full_name,.stargazers_count,(.license.spdx_id//"none"),.archived,.pushed_at,.html_url]|@tsv'
     ```
     Also try `topic:` searches.
   - **Packages:** npm and PyPI.
   - **Web:** use WebSearch to find current tools and services, then fetch only primary sources: the official repo, the docs and the pricing page.
   - **Analysis-only seed leads** (re-verify them): Breakthrough/PySceneDetect, SYSTRAN/faster-whisper, m-bain/whisperX, librosa, demucs.
3. **Verify every candidate, with no exceptions:**
   - **Repo metadata:** `gh api -X GET search/repositories -f q='repo:OWNER/NAME' --jq '.items[]|[.full_name,(.license.spdx_id//"none"),.archived,.pushed_at,.stargazers_count]|@tsv'`. `gh api repos/OWNER/NAME` is refused for repos not attached to the session. Don't attach repos just to verify them.
   - **Latest tags:** `git ls-remote --tags --refs --sort=-v:refname https://github.com/OWNER/NAME | head -3`
   - **Files:** `curl -s https://raw.githubusercontent.com/OWNER/NAME/HEAD/README.md` (and the same for LICENSE and package.json)
   - **npm:** `npm view PKG version license peerDependencies engines time.modified --json`
   - **PyPI:** `pip index versions PKG`
   - **Skills:** the catalog entry and its SKILL.md.
   - **Services:** the official page and the pricing page, with the date you checked them.
4. **Record for each candidate:**
   - **Licence.** MIT, BSD, Apache and Zlib are fine to bundle. Flag GPL, AGPL, no licence, and non-commercial terms, including those on model weights and asset packs. YouTube monetization counts as commercial use. Note Remotion's company-licence terms.
   - **Maintenance:** the last push or release, and whether it is archived.
   - **Fit with clyde's pins:**
     - `assets/three`: three ^0.180.0 (r180); three-gpu-pathtracer 0.0.24, the last release that works with r180, so three can't be bumped; three-mesh-bvh ^0.9.18; puppeteer-core ^24.24.1. Rendering is deterministic, in headless Chromium WebGL2.
     - `assets/starter`: remotion and @remotion/cli exactly 4.0.549, with every @remotion/* package matching; React 19.2.4; TypeScript ~5.9.3.
     - Node 22+ and Python 3. For npm candidates, find the newest version that supports three 0.180.
   - **Runtime:** whether it runs on CPU only (this container has no GPU), its model downloads and their hosts, API keys, price, and whether it uploads my recordings or designs to a third party.
   - **Exclude** anything that gets around YouTube's protections, and any unlicensed character or asset pack.
5. **Classify each candidate:**
   - **Install/use:** becomes a clyde dependency or tool.
   - **Learn technique from:** we read it and implement the technique ourselves, with no dependency.
   - **External service:** hosted or paid, and needs a key.
   - **Analysis-only:** helped this study. The Step 2–6 tooling can appear here as a possible "reference analysis" feature for clyde.
6. **Rank.**
   - Score = Weight (H3/M2/L1) × Fit (0–3) × Health (0–2) ÷ Effort (1–3).
   - Veto a candidate if any of these is true:
     - it is unverified
     - it is archived with no maintained fork
     - its licence is incompatible
     - it forces a major three or Remotion upgrade without a plan
     - its official page is reachable and shows no pricing
   - **Unreachable is not unpriced.** If a service's site is blocked from this container:
     - mark it "price unverified (host blocked; checked via WebSearch on <date>)"
     - cap its Health at 1
     - name the blocked host in evidence.md
     - keep ranking it
   - Give a Top 5 overall (production-side only) and the best option for each gap.
   - List rejected candidates with a one-line reason. Put unverified ideas in an unranked "Unverified leads" list.
   - Every URL in the report must have been opened or queried this session, or come from a WebSearch result. Mark those from search results "via search".
7. **Optional spike.** For the top 3 install/use candidates only, spend at most 15 minutes each:
   - Copy `assets/three` into the scratchpad.
   - Run `npm ci` and `npm i PKG`.
   - Make the smallest proof you can (one test or one frame) and record pass or fail.

   Never do this inside the skill.

## Step 10 · Update plan (proposal only, A1…)
Give a table: ID | Files | Change | Gaps / Ks | Tests, risk, effort (S/M/L). Follow these rules:
- **New technique reference.** Name it after the technique, not the video: `references/ricksclips-measured.md`.
  - It holds only general, measurable rules: cut-rate range, transitions, camera vocabulary, hook timing, words per second per beat, caption style (if any), loudness, and how the cast sits in the world.
  - It must not name this video's topic, characters, props, lines or shot order. Shot-level detail stays in `projects/reference-PLe2Gu3FDuA/`.
  - Show how SKILL.md ("Choose the deliverable"), vertical-prompts.md and explainer-direction.md will link to it.
- **Originality test.** Include an A item that adds a test to `scripts/skill.test.mjs`. It fails if `SKILL.md` or any file in `references/` contains this video's topic words (spear, shield, unstoppable, unbreakable; case-insensitive). None of them appear today.
- **ricksclips-v3.md.** Edit it with care. `scripts/skill.test.mjs` and `scripts/check-prompts.mjs` both parse its first fenced json block as the schema. A schema change needs matching changes to the checker and tests, and existing six-clip prompts must stay valid. Changing the v3 contract is its own item.
- **Defaults.** Keep every existing path, episode and default working. Any change to a default (look, captions, resolution, length, narrator) is its own item, for me to choose.
- **Renderer changes.** These touch `assets/three/src/*.js` (including `worldplan.js`), `references/world.md` and `references/three.md`. Add tests in `assets/three/*.test.mjs`. Pin any new dependency in package.json and the lockfile.
- **Version 3.3 → 3.4** (4.0 only if a default changes). Update four places:
  - the heading `# Clyde 3.4` in SKILL.md (scripts/step8.mjs reads `^# Clyde X.Y$`)
  - "CLYDE 3.4" in the SKILL.md frontmatter description
  - `display_name` in `agents/openai.yaml`
  - a new top entry in CHANGELOG.md (format in Step 12)
- **What I'd supply.** List what I'd need to provide: keys, money, assets, a voice.

## Step 11 · Deliver, then stop
1. **Write `$R/report.md`.** Start with a Summary of 6 bullets or fewer: how it was made, with confidence; the top 3 gaps; the top 3 recommendations; the decisions I need to make. Then these sections, in order:
   - production-method verdict
   - Top 5
   - gap table
   - update plan (A items)
   - open questions
   - specs
   - shot list
   - camera, look, cast, VFX and colour
   - sound and narration
   - beat map
   - v3 rule audit
   - all candidates by bucket (Analysis-only separate), rejected candidates and unverified leads
   - Limits: what wasn't measured, and why

   Put a Tag column in every findings table. Keep tables to 6 columns or fewer. Link to `data/` instead of pasting raw numbers.
2. **Write `$R/evidence.md`.**
3. **Commit and push** report.md, evidence.md and data/ to the session branch. Run `git status` first. Never commit `private/`.
4. **Publish.** If an artifact-publishing tool is available, publish the report as a private page, with text and tables only (no frames from the video), and give me the link.
5. **Reply in chat** with:
   - the summary
   - the verdict and its confidence
   - the Top 5 table
   - a compact gap table (ID | Dimension | Status)
   - the A-item list
   - the open questions
   - the report path

   End with: "Reply `approve all`, `approve A1 A3`, or tell me what to change." Then end your turn. Do not edit the skill.

## Step 12 · After I approve (approved items only)
1. **Rollback archive:**
   ```sh
   cd /home/user/gwyn-studio && mkdir -p out && git archive --format=zip --prefix=clyde/ -o out/CLYDE-3.3.skill HEAD:.claude/skills/clyde
   ```
2. **Baseline tests.** Run these from `/home/user/gwyn-studio/.claude/skills/clyde` and record the counts:
   - `node --test scripts/*.test.mjs` (54 expected)
   - `(cd assets/starter && node --test scripts/*.test.mjs)` (25 expected)
   - `(cd assets/three && npm ci && node --test *.test.mjs)` (60 expected)
3. **Implement.** Load `anthropic-skills:skill-creator` with the Skill tool and use its editing guidance only. Skip its evals, benchmarks, description optimization and packager unless I ask. In the frontmatter description, change only the version: CLYDE 3.3 → 3.4.
   - Implement only the approved items, and only in `.claude/skills/clyde`. Add a test for each new rule or tool. Bump the version in all four places.
   - CHANGELOG: add one new top entry, `## 3.4 · <D Month YYYY> · <title>` (for example "18 December 2026"). Follow it with bullets, then `### Checks` with the real results. End with "CLYDE-3.3.skill (commit BASE) is the rollback point.", with BASE filled in. Don't rewrite older entries.
4. **Retest.** Rerun all three suites and report the counts as before → after. Every test must pass. If you changed the renderer, smoke-test it:
   ```sh
   cd /home/user/gwyn-studio && node .claude/skills/clyde/scripts/three.mjs init <scratchpad>/smoke
   cd <scratchpad>/smoke && npm ci && npm run check && npm run demo && CHROME=/usr/bin/google-chrome W=360 DIR=draft npm run render
   ```
   Open a few sample frames. `CHROME` is needed because the renderer's default browser path, `/usr/bin/chromium`, isn't installed here.
5. **Check that nothing else changed:**
   - `git diff --exit-code BASE -- .claude/skills/gwyn` and `git status --short -- .claude/skills/gwyn` must both print nothing.
   - No `node_modules`, `out/` or `private/` files are staged.
   - Every relative link in changed Markdown resolves.
6. **Package:**
   - Commit, then run `git archive --format=zip --prefix=clyde/ -o out/CLYDE-3.4.skill HEAD:.claude/skills/clyde`.
   - Unzip it into the scratchpad and run `node --test scripts/*.test.mjs` inside `clyde/`.
   - If a file-sending tool exists, send me both .skill files.
7. **Push and report.** Push to the session branch. Don't merge or open a PR unless I ask. Report:
   - what each item changed
   - the test counts
   - the gwyn check
   - the rollback point
   - anything not done, and why
