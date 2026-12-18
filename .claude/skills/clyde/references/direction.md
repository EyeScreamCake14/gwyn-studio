# Directing a shot from the same timeline

Use [real maps and models](real-world.md) in factual scenes. Keep the existing timeline and composition. Use accurately projected geometry and views of the specific subject in the chosen style.

Write the creative decision and the controls that implement it together. Check the result in the preview. The text fields describe intent. Only code and the structured fields below affect playback.

## A word can trigger several changes

Here is a partial shot from **Three Flashes** with the pilot test voice. The fourth word, “lightning”, begins at frame 359 in this estimate. The score falls at 347, the flash leads the word by four frames and the light goes dark at 358. The next shot requires an unlit tower. Keep the other fields that the draft generated.

```json
{
  "cue": {"word": 4, "offset": -4},
  "view": [
    {"frame": 324, "x": 640, "y": 360, "zoom": 1},
    {"frame": 355, "x": 706, "y": 322, "zoom": 1.12}
  ],
  "transitionIn": "cut",
  "captionDock": "bottom",
  "expects": {"lamp": "on"},
  "events": [
    {"frame": {"word": 4, "offset": -12}, "type": "music", "value": 0.23},
    {"frame": {"word": 4, "offset": -4}, "type": "effect", "value": "spark", "x": 937, "y": 142, "duration": 12},
    {"frame": {"word": 4, "offset": -1}, "type": "state", "id": "lamp", "from": "on", "value": "off"}
  ]
}
```

Initialize the film with `"initialState": {"lamp": "on"}`. Give the following shot `"expects": {"lamp": "off"}`. The pilot already uses the main cue for lightning and thunder. Avoid doubling those sounds. Restore music with a later event and switch the lamp to `auto` when the original beam animation should resume.

## Controls

- Use an absolute frame or `{"word": 2, "offset": -3}` for `cue`, a view key's `frame`, or an event's `frame`. Word numbers start at 1 in the current line. The offset is optional and measured in frames. Check the spoken onset first. For an impact during silence, choose a measured frame. Events sort by time and retain their order at a shared frame.
- `view` keys need increasing frames, focus coordinates in the 1280 × 720 stage and zoom from 1 to 4. The view holds the first and last keys and eases between them. It clamps at the painting edges. The title and captions stay in screen space. Account for existing moves already in the scene. Put foreground and background in separate groups if using the depth option of `cameraAt`. Avoid applying the view twice.
- Use `transitionIn` with `cut`, `dissolve`, `dip` or `light`. The latter two fade from a dark or warm overlay over nine frames. Prefer cuts on matching gestures. Choose `captionDock` of `top` or `bottom` after checking where the action falls.
- An `action` event drives the main performer. Choose `wait`, `walk`, `run`, `jump`, `fall`, `reach`, `wave`, `cheer` or `inspect`. An `effect` event adds `spark`, `pulse`, `dust`, `steam` or `trace` at stage coordinates `x` and `y`. Both accept `duration` in frames, default 24, minimum 2. End by the cut. Avoid overlapping actions on a single character. Stage movement along a path separately. Pass actual travel divided by character scale to the walk cycle. An action ends by returning to the underlying pose. Carry lasting changes through state and stage code.
- A `sound` event adds `bell`, `pencil`, `rub`, `step`, `pop`, `bark`, `bounce`, `wind`, `clap`, `squeak`, `cough`, `ping`, `clack`, `swish`, `strain` or `impact`. Each is synthesized. For a new sound, extend both the registry in `src/motion.ts` and the mixer in `scripts/sound.mjs`. Each `music` event sets a level from 0 to 1.5 over 100 ms until changed. The film's `score` can be `discovery` for a full-length explainer, `paper` for a softer instrumental bed, `coast` for the pilot with sea and storm ambience or `quiet` to remove the music bed. Direct effects and the original pilot cues remain independent. Listen to the mix after narration ducking.
- Put each persistent prop, costume, location or pose in `initialState` as a short string. Declare critical entry conditions in `expects` and change one value at a time with `state` events. A missing or incorrect previous value stops validation. Derive each frame from the incoming state and events using `stateAt`. Keep position, facing, scale, grip and light continuous. A state name alone cannot draw the prop.

## The pencil and the leash

In *One Tiny Bark*, give the pencil one owner at a time, starting in the hand. Carry it behind the ear, then onto the paper and into the puppy’s mouth. Define moving attachment points on each pose. Pass current stage coordinates to `propAt` and draw the pencil once at the returned transform. For example, inside a custom stage that has computed the four points, use

```tsx
const pencil = propAt(state, 'pencil', {hand, ear, paper, mouth});
return <g transform={pencil.transform}><Pencil /></g>;
```

Make the first free position match the last held position. Continue the roll from that point. Track release as carefully as pickup. For “One swipe... and he was free,” use word 2 for contact and word 6 for the puppy’s step after checking the voice. Lower the music before contact. Match a rub and the change from taut to cut to the visible break. Use the pause to show both ends separating. Keep the puppy on the established side of the tree. Verify the gap before the puppy moves. Hold two restored legs before the extra two appear. Keep all four visible through the first stride.

These beats need their own stage and character drawings. The starter's controllable Keeper appears in `wave`, `run`, `bike` and `dawn`. Build the appropriate cast for each new film, pass the resolved performance and state to the new stage, and test that every new action or state changes the intended pixels. Inspect contact and release on adjacent frames if the six-frame review spacing is too coarse.

## Clyde 2.1 controls

These are optional additions to a Clyde studio plan. Existing plans work without them. All times below are absolute frames at 24 fps or one-based word references within a shot. Check the working project's renderer and validator before using the controls. For older projects see [the update notes](timeline.md#existing-checkouts).

- **Camera.** A view key's optional `ease` sets how the camera leaves that key. `smooth` keeps the original eased motion. Use `linear` on consecutive keys for uninterrupted travel. Match speed as well as direction at the join. Stage depth layers with `cameraAt` once per layer. Do not transform those layers again through the same camera.
- **Transition.** `transitionIn: "dissolve"` blends the last valid outgoing picture over the first six frames of the incoming shot. The incoming picture continues to move. The previous audio, captions and events never repeat. Use only after the first shot. Keep the original `cut`, `dip` and `light` choices. Match action with a cut when the audience needs an exact instant.
- **Performance.** The Keeper's `inspect` action looks down, leans at the hips with both feet planted, then settles. Allow about 24–48 frames. Stage the prop on the facing side. Wire `inspectionAt` into a new cast's eyes and body when using this performance there. For any custom character verify the pose actually changes the intended body part.
- **Graphic effects.** `steam` sends up a pair of temporary puffs from a stage point. `trace` carries a warm highlight from `x,y` to a different `x2,y2` during the chosen duration. It can visualize stress or flow. Paint the underlying physical change separately. Check the last frame and the exit state.
- **Sound.** Add a `sound` event for `ping` (small contact), `clack` (a single dry knock), `swish` (short motion), `strain` (rising creak) or `impact` (low hit). Each is synthesized locally. Time separate knocks to separate jolts. Listen under narration and avoid doubling a stage's automatic cues. For a new explainer, set the film's `score` to `discovery` for a full-length bed. Its sparse middle leaves room for a physical test, followed by a pulse and a final resolution. Set `music` events to match the timing of the actual story. Keep existing score choices for revisions. The original paper phrase lasts about one minute. Episode 003 has its own full-length score.
- **Phrases.** For short, bold white captions with a dark outline, add `"phraseStarts": [1, 4, 7]` to a shot with at least seven checked word timings. Choose boundaries by meaning. The first phrase starts at `captionIn`, subsequent phrases at those words, and the last ends at `captionOut`. Each phrase must hold for at least ten frames and meet the original reading limits. Split at spaces, never inside a hyphenated word. If timings are uncertain use a single full line. Use `captionDock` as usual. `CAPTIONS=false` suppresses both types of caption while retaining speech windows for the mix.
- **Comparison.** A `compare` event adds a review marker without changing the picture or sound. Give exactly three events in time order the same name, such as `"span"`. Names start with a letter and accept letters, digits, underscores and hyphens up to 40 characters. Use one name per set. Mark a stable moment for each stage of the comparison. Inspect the three frames together in `comparisons-01.jpg` and the surrounding motion in the event sheets.

### Example for a changing span

These are partial controls for a custom stage. Assume three consecutive shots covering frames 0–71, 72–143 and 144–215. Supply all required fields from the draft. The first shot shows the bridge level. The second adds the load. The third shows the folded bridge with the same load. The art must draw each state. The trace and sound make the comparison easier to follow.

```json
[
  {
    "transitionIn": "cut",
    "view": [
      {"frame": 0, "x": 640, "y": 360, "zoom": 1, "ease": "linear"},
      {"frame": 36, "x": 640, "y": 390, "zoom": 1.3}
    ],
    "events": [{"frame": 54, "type": "compare", "value": "span"}]
  },
  {
    "transitionIn": "cut",
    "view": [{"frame": 72, "x": 640, "y": 390, "zoom": 1.3}],
    "events": [
      {"frame": 80, "type": "sound", "value": "clack"},
      {"frame": 84, "type": "sound", "value": "strain"},
      {"frame": 84, "type": "effect", "value": "trace", "x": 420, "y": 370, "x2": 640, "y2": 412, "duration": 16},
      {"frame": 122, "type": "compare", "value": "span"}
    ]
  },
  {
    "transitionIn": "dissolve",
    "view": [{"frame": 144, "x": 640, "y": 390, "zoom": 1.3}],
    "events": [
      {"frame": 165, "type": "sound", "value": "clack"},
      {"frame": 190, "type": "compare", "value": "span"}
    ]
  }
]
```
