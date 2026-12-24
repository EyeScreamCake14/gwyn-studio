# Ricks

**Ricks** is one of the three story types offered in [Step 1](../SKILL.md#step-1--choose-the-story-type-then-the-story). It is a comic storybook fable: a painted 3D bridge, a small inked cast who misread something ordinary, crowds that make it worse, and ducks. The other two are **Photorealistic** and **[Funny Clyde](funny-clyde.md)**, which tell real, sourced facts in a photoreal world, Funny Clyde for laughs.

Three names sound alike. Keep them apart:

| Name | Meaning |
|---|---|
| **Ricks** | This story type, with its own look, cast, jokes and camera moves. It is this project's name for the style and is not affiliated with the Ricks Clips channel |
| Ricks Clips study | The [measured study](ricksclips-measured.md) used as a directing reference by all three types |
| Ricks Clips v3 | The [six-prompt JSON workflow](vertical-prompts.md), used only when asked for by that name |

Return to the same world each time: the cast, the bridge, the crowds, the ducks and the way everyone moves. Bring a new plot, misunderstanding, stakes and props to every story. The worked example shows the parts in use. Its plot and its sign that counts belong to that film. Where the Ricks Clips study and this guide differ, follow this guide.

## Step 1 · Ten Ricks stories

Offer ten original comic fables. Each is invented and carries **one true idea** that the ending makes clear, such as a named effect in psychology, economics or nature. Research that idea and cite a page that supports it. Say plainly that the story is a fable. Follow the user when they ask for a different mix, such as a true event or pure fiction.

```sh
F=<skill>/scripts/facts.mjs
node "$F" init pitches.json --ricks      # add whole seconds before --ricks for a fixed length
node "$F" check pitches.json
node "$F" board pitches.json choices.md
node "$F" select pitches.json 6 selection.json
```

Use `kind: "explanation"` for a fable and give the source of its true idea the role `mechanism`. Use `event` only for a story that happened, with a separate source for the event. The other fields, the 40–120 second range and the ranking work as in the [board workflow](facts-cli.md). The [Japan guide](japan-facts.md) applies only when the user asks for Japan.

A strong Ricks pitch has:

1. **A first frame that is already wrong.** Someone brave does something silly, and it reads with the sound off.
2. **A sensible mistake.** Each side acts reasonably on what it can see.
3. **An escalation caused by the fix.** Every attempt to solve the problem feeds it.
4. **A false ending,** then one small innocent action that sets everything off.
5. **A reveal the first frame was hiding,** and a last frame that loops back with one detail changed.

Search for existing shorts with the same plot before presenting the list, and replace any match.

## Steps 2–3 · Script and voice

Start inside the story with a person doing something ridiculous, and save the sting for the last few words. Avoid a headline that gives away the ending. One storyteller performs everything, including short character lines, with exaggerated emotion: a leap up on the impossible word, a flat drop for the punchline, a whisper for a secret. Write words that already carry the feeling, because a cue such as `[excited]` cannot rescue a flat line. Follow [tagged narration](tagged-narration.md) for the handoff.

Plan one or two gags without words. If the take runs through them, add silence inside its own quiet gaps with `voice.mjs` from the example. Tell the user where you added it. Never change the words or speed of an approved recording. `voice.mjs` needs the take as `voice.mp3`, its word times in `assets/words.json` as `[{"word", "start", "end"}]` in seconds, and `PAUSES` set for that take.

## Step 4 · Start the project

Ricks brings its own world, so skip the photoreal place, sun and asset record.

```sh
node <skill>/scripts/three.mjs init film --factual selection.json   # a Ricks selection opens the Ricks starter
node <skill>/scripts/three.mjs init film --ricks                    # without a selection: a three-second sample
node <skill>/scripts/three.mjs init example --ricks-film            # the complete worked example, for study
cd film && npm ci && npm run check
```

Rendering needs Chrome, with its path in `CHROME`, and Python with Pillow and NumPy. The [starter's README](../assets/three/README.md#test-a-new-installation) lists the tools.

Replace `src/shots.js` and, in `assets/timing.json`, the title, `durationInFrames`, `throughline`, `continuity`, `scenes`, `phrases` and `review`. Remove `"demo": true` from the sample. Keep `"world": {"look": "ricks"}`, the vignette and the caption style. A project made from a selection lists its three beats as scenes, and `npm run check` reports them as missing shots until yours exist. A fable needs no `proof` block. Its sources stay in `direction.json`.

```sh
npm run preflight                                   # framing of every frame, without images (minutes for a full film)
W=360 DIR=out/look node render.mjs 0,30,60          # a few small frames to look at
W=1080 npm run render                               # the full 1080 × 1920 film
```

## Write a shot

A shot is a function that receives the plan, builds its set once and returns a second function that poses everything for one frame. This one is complete and runs as `src/shots.js`:

```js
import * as T from 'three'
import { camera } from './world.js'
import { buildCast, guard } from './stage.js'
import { contact, solid } from './style/environmentLayers.js'
import { paint } from './style/toonOutlineShader.js'
import { createArmy } from './style/crowd.js'
import { framing } from './style/cameraDirector.js'
import { breathe, go, pick } from './style/animationCurves.js'

function gift(film) {
  // Leave out whatever this story does not need. Its shadow goes too.
  const { scene, P, tick, capt } = buildCast(film, ['sign', 'smith', 'warden', 'crates', 'jar', 'fork', 'tray'])
  solid(scene, new T.BoxGeometry(1.2, 0.8, 0.8), paint({ lit: '#ffd9a0', mid: '#d99a55', shade: '#8a5a3a' }), P, { at: [1, 0.4, 0.5] })
  contact(scene, 1, 0.5, 1.5, 1) // x, z, width, depth of the soft shadow under it
  contact(scene, -0.6, 0.6, 1, 0.4)
  const guards = createArmy(scene, P, -1, 3) // -1 is the Captain's side and faces right, 1 is the Warden's and faces left
  const zoom = go(1, [60, 40, 1.1]), face = pick('smug_grin', [40, 'wide_eyed_shock'])

  // u runs from 0 to 1 through the shot, d counts its frames, sc is its entry in the plan and f counts the film's frames.
  return (u, d, sc, f) => {
    const p = framing({ zoom: zoom(f) })
    camera(p.pos, p.at, p.fov)
    tick(f) // the flags
    guards.forEach((g, i) => g.set({ x: -2.6 + i * 0.4, z: -1.6 - i * 0.02, pose: f < 44 + i * 4 ? 'stand' : 'shock' }))
    capt.group.position.set(-0.6, 0, 0.6)
    capt.pose(f, { face: face(f), look: [1, 0], bob: breathe(f, 1).bob, front: { target: [0.5, 1.5], bend: 1 }, back: { target: [-0.3, 1.5], bend: -1 } })
    return [guard('captain', -0.6, 2.7, 0.6, 50)] // name, x, y, z, radius. A shot that returns none fails the render.
  }
}
export const shots = { gift }
```

At zoom 1 the view shows about 2.7 units to each side of the centre at the figures' depth, and less as it pushes in. Keep faces inside 1.9 if the shot will push.

## The world

One unit is one head width. Values live in `src/style/styleTokens.js`. Change them there, never in a shot.

Paths below are inside `src/`. The bridge, the lantern posts with their flags and the far world always stay.

| Part | Where | Use |
|---|---|---|
| Set with cast and props | `stage.js` · `buildCast(film, leaveOut)` | Every shot starts here. Returns `scene`, the palette `P`, `tick`, `capt`, `ward`, `maker`, `board`, `fork`, `tray`, `wall` ducks, `flyby` shadow and `toSun`. Leave out any of `captain`, `fork`, `warden`, `tray`, `smith`, `sign`, `crates`, `jar`, `ducks` |
| New props | `style/environmentLayers.js` · `solid`, `contact` and `style/toonOutlineShader.js` · `paint` | `solid(parent, geometry, paint({ lit, mid, shade }), P, { at })` adds an outlined prop. `contact(scene, x, z, width, depth)` grounds it |
| Full bridge, river and banks | `style/bridge.js` · `buildCrossing`, `CRANE`, `fitSun` | For the pull-back. Show it only while the view is wide |
| Captain, Warden, Smith | `style/cast.js` | Costume and hat drawings. Copy one entry to add a character |
| Figure rig | `style/characterRig.js` · `createCharacter`, `.pose(f, {...})` | See [posing a figure](#posing-a-figure) |
| Crowds | `style/crowd.js` · `createArmy(scene, P, side, n)` | Each guard is hidden until `.set({ x, y, z, pose, tilt, flip, scale, squash })`. `x` and `z` are required, `tilt` is in radians and leans him left, and `flip` turns him round. The guards carry toasting forks, except in `fall`, `doff`, `don`, `lunch1`, `lunch2`, `tip`, `gulp`, `sorry`, `walk1` and `walk2`. For a crowd without forks add entries to `POSES`. Poses: `stand`, `run1`, `run2`, `bite`, `chew`, `shock`, `charge`, `brake`, `fall`, `huh`, `lay`, `doff`, `don`, `lunch1`, `lunch2`, `tip`, `gulp`, `drop`, `sorry`, `walk1`, `walk2` |
| Small props | `style/crowd.js` · `helmetPot`, `roll`, `crumbs`, `chalk` and `style/props.js` · `snail` | Upturned helmet, bread, loose crumbs that show after `.commit()`, wall drawings, and `snail(P, { lit, mid, shade })`, posed with `.userData.pose({ grow, sway })` from 0 hidden to 1 out. It faces left |
| Ducks | `style/signProps.js` · `duck`, `duckShadow` and `style/flock.js` · `heroDuck`, `createFlock` | Sitting, a passing shadow, one that lands and eats, hundreds on the river. Ducks face right until turned with `rotation.y`. Pose `heroDuck` with `.userData.pose({ fold, beat, legs, turn, nod, peck, chew, wag, squash })`. Its bill reaches the ground 0.45 ahead of its middle. Flock ducks float at `WATER.y` in the poses `float`, `up`, `tail`, `glide`, `flapUp` and `flapDown`, and show only after `.commit()`. For a turned duck on a slope set `rotation.order = 'ZYX'` first |
| Flap sign | `style/signProps.js` · `flapSign` | Up to three digits. `board.show(from, to, fall)` flips them and `board.turn(angle)` turns the crank. `gripAt` in `stage.js` keeps the Smith's hand on it |

Place `capt`, `ward`, `fork` and `tray` in every frame. They start in the middle of the deck. The starter's own `src/shots.js` holds the fork, tray and crank correctly, so read it before you replace it.

| Fixed piece | x, z | Height |
|---|---|---|
| Crates | -1.87, 0.8 | lid at 1.56 |
| Jar | 1.88, 0.8 | lid at 1.05 |
| Sign | -0.08, 0.3 | middle at 1.58 |
| Smith | 0.66, -0.35 | on the deck |
| Back wall | -3.5 | top at 1.85 |

The fork's origin is its lower end and the tray's is its centre. The front hand is drawn 0.56 ahead of the Captain, 0.1 ahead of the Warden and 0.6 ahead of the Smith, so put a held prop at that depth.

### Posing a figure

Call `capt.pose(f, {...})` every frame. Positions are in heads, measured from the figure's own feet. Every field is optional, but a figure without `front` or `back` is drawn without that arm, and the default `bend` suits a raised hand.

- `face`: `neutral`, `smug_grin`, `wide_eyed_shock`, `happy_squint`, `delighted`, `nervous_grimace` or `angry_scowl`. `mouth: 'o'` opens the mouth for speech or a bite.
- `look: [x, y]` moves the pupils from -1 to 1. `blink`, `bob`, `tilt` and `lean` are for blinking, height, head and body. Angles are in degrees.
- `front` and `back` are the arms, as `{ target: [x, y], bend }`. For a figure that faces right, `bend` is 1 for a lowered front hand and -1 for a raised one. The back arm is the reverse, and a figure that faces left mirrors both. `held: true` keeps the hand on its target while the body moves, and `over: true` draws the back hand in front of the face.
- `hat: [height, degrees]` and `feet: [[x, y], [x, y]]`.

### The look

Figures are flat drawings in real 3D space with a dark contour, heavier at the lower right, and a white rim on the sun side. Props are painted meshes in three soft tones with a finer line. Two suns disagree on purpose: painted shading comes from the upper-left front, and cast shadows fall toward the camera from behind-left. Shadows are a cool violet multiply. Everything on the bridge is sharp and the far world is softly blurred. Leave the lights, blur and lens alone.

## Jokes

Each gag is a pure function of the frame. Plain names are in `style/moves.js`. The others name their file, where *curves* is `style/animationCurves.js`, *crowd* is `style/crowd.js`, *flock* is `style/flock.js` and *stage* is `stage.js`. The example column names the cue to look up in the worked example's `src/timelineBeats.js`.

| Joke | How it plays | Parts | Example |
|---|---|---|---|
| Brave men hide | Two frames of stretch, a three-frame drop, eyes creep back over the cover in about 10 frames, the rest in 20–30 | `stretch`, `ducked`, `tremble`, `HIDE` (stage) | `HOOK.captain` |
| Hero, then coward | A smug pose snaps up on a proud word and dives on the next verb | `proud` | `DARE` |
| The hat stays behind | The hat hangs in the air while its owner drops, falls on frame 6 and rebounds | `hatStays(frames since the drop, lift, depth)`, passed as `hat`. Good for drops of up to about 0.9 heads | `HOOK.hat` |
| Runaway number | Flaps start slowly and pile up. The crank blurs | `flaps` with a pace of 0.6, `signDriver`, `rattle` | `CUE.more` |
| One small click | Everything goes quiet for over a second, then a single flap | `signDriver` | `CUE.haul` |
| Nobody asks | A finger goes up, a rival looks, and the hand smooths a whisker instead | `calm` | `CUE.askWarden` |
| Help brings snacks | Guards run in one after another and then all start chewing, each at his own pace | `createArmy` (crowd), `munch`, `stride` | `CUE.ten` |
| Slip, slide, gong | Crumbs take his feet, he slides under the thing he feared and his head rings metal like a gong | `go` (curves) for the slide, `jolt` | `CUE.gong` |
| Dominoes | Two crowds brake, then topple outward from the middle, about 5 frames per head of distance | `topple` | `CUE.dominoes` |
| The cause arrives | The harmless culprit lands in the middle of the war and eats | `heroDuck` (flock) | `CUE.land` |
| The changed detail | The last frame repeats the first with one thing different | `wingWipe` (flock), and the opening's own acting played again, as in the example's `later.js` | `CUE.snail` |

Use three to five per film. Give each a clear cause on screen and time for the reaction. Let a repeated gag change something the second time.

## Acting

The curves are in `style/animationCurves.js`.

- **Anticipate, snap, overshoot, hold.** `snapPose(f)` winds up for 3 frames, travels in 3 and settles in 5. `go(first, [frame, length, value], ...)` runs a value through a whole shot, and the length `'snap'` uses the same curve. `pick(first, [frame, next], ...)` switches a choice such as a face.
- **Hold still between beats.** Only breathing (`breathe`) and three-frame blinks (`blinking`) continue. A figure in a comic freeze has `bob: 0`.
- **Eyes lead.** Change `look` a few frames before the head or hand.
- **Hands never jump.** Write each job plainly and wrap the function in `calm`, which turns every change into a five-frame move.
- **Nobody moves in step.** Offset each figure with its own number from `hash`.
- **Hand a prop over in depth too.** Ease a held prop forward as it reaches the hand, or it will pop through the body.

## Camera

One unbroken camera carries the story. Take a pose from `framing({ zoom, x })` in `style/cameraDirector.js` and pass it on with `camera(p.pos, p.at, p.fov)`. `travel` and `jolt` are in `style/moves.js`, and `CRANE` and `fitSun` are in `style/bridge.js`.

| Move | Parts | Rule |
|---|---|---|
| Hold | `framing()` | Locked for every wordless gag |
| Small push | `go` on `zoom`, 1.0 to about 1.15 | 25–45 frames, after the surprise and not during it. It crops anyone near the edges |
| Slide past the sign | `go` on `x`, about one unit | Settle before the character acts |
| Great pull-back | `travel(from, CRANE.wide, cubic(t))` | 50 frames, once, for the reveal. Grow the shadow area with `fitSun` |
| Slow sink | `travel(CRANE.wide, CRANE.low, cubic(t))` | Under the moral. A long wide view gets dull, so keep something changing in it |
| Blow | `jolt(pose, frames since the hit)` | Once or twice a film |
| Hidden join | `wingWipe` in `style/flock.js` | Something covers the lens, and it is a later day |

## Sound and captions

Tie every effect to the same cue number as the picture. Stop the music dead for a wordless gag and leave the room silent. Place a sound on the contact frame. The example's `score.mjs` synthesises its own plucked score and effects. Rewrite its lines for the new cues, run it, and copy `out/mix.json` into the `mix` field of `assets/timing.json`, or use the built-in [mix step](three.md#the-mix-step).

Captions are one or two words at a time, white Montserrat with a dark outline and no box, at about 70% of the height. The starter's `captionStyle` holds these settings. That height covers the deck just in front of the figures' feet, so keep low props out of it. The `y` in `captionStyle` wins over any other. Remove it to place captions per scene with `captionY`. Build them [from the word times](../assets/three/README.md#captions-from-word-times).

## Check it

Run the usual [Steps 5–8](../SKILL.md#steps-58-for-new-threejs-films) and Step 9. The hand rules for photoreal shots cover close-up hands. Ricks hands are drawn dots, so check contact, grip and release by eye. Also check these:

- Every cue in one `timelineBeats.js`, taken from the word times, with a test that holds each one near its word. See `film.test.mjs` in the example.
- Muted, the opening is funny and clear within two seconds, and the reveal makes sense.
- No figure, hand or prop jumps for a single frame. The encoder's `verify.py` flags sudden changes. Look at each flag, and step through every fast move frame by frame.
- Nothing fills the lens during the pull-back.
- The last frame meets the first when the film loops.

The worked example ships without a voice recording. Its shots, cues and tests run as they are, and its sound needs a take of your own.
