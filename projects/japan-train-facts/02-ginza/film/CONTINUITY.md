# Keeping a 3D cast consistent across cuts

Clyde 3.6 offers an optional review for a continuous piece of action. Existing shot factories keep their old behavior. Use a stable cast ID, give each shot a fresh rig, and pose both from the same absolute film clock. Check the frames on either side of each cut. A new camera can change the screen position dramatically while the wrist moves only a few millimeters.

## One action in two shots

In the browser project, put the cast declaration in the film plan. Here the character lifts a small parcel, a camera cuts at frame 12, and the parcel leaves the hand at frame 18. The example uses the default 3D toon and a rigid grip. Pass the current camera after its pose, shake and projection have been updated.

```js
import * as T from 'three'
import { castActor, poseTrack, aimGaze, gripProp, actorSample, continuityWarnings } from './src/continuity.js'
import { compositionGuards } from './src/composition.js'

const film = { cast: [{ type: 'toon3d', id: 'courier', height: 1.8, coat: '#ce9f72' }] }
const pose = poseTrack([
  { frame: 0, pose: { right: 0.1, mouth: 'rest' } },
  { frame: 18, pose: { right: 1.4, mouth: 'open' } },
  { frame: 30, pose: { right: 0.8, mouth: 'smile' } }
])

function makeShot(scene, shot) {
  const actor = castActor(film, 'courier', scene)
  const box = new T.Mesh(
    new T.BoxGeometry(0.16, 0.12, 0.12),
    new T.MeshLambertMaterial({ color: '#627ab8' })
  )
  scene.add(box)
  const target = [1.2, 1.4, 3]
  function place(f) {
    actor.update(pose(f))
    aimGaze(actor.head, target)
  }
  // Capture the release key once in each factory, before arbitrary seeks.
  place(18)
  const parcel = gripProp(actor.rightHand, box, {
    id: 'parcel', grip: [0.09, 0, 0], socket: [-0.08, 0, 0],
    release: 18, velocity: [1.6, 2.8, 0], fps: 30
  })
  return (f, camera) => {
    place(f)
    parcel.seek(f)
    const guards = compositionGuards(camera, {
      subjects: [{ id: actor.id, object: actor.root, landmarks: actor.landmarks }]
    })
    const record = Number.isInteger(f)
      ? actorSample(actor, camera, f, { shot, lookAt: target, prop: parcel })
      : null
    return { guards, record }
  }
}

// Sample one incoming shot per output frame. Keep outgoing dissolve
// contributions and shutter subframes out of this review sequence.
function review(wide, close, cameraAt) {
  const samples = Array.from({ length: 31 }, (_, f) =>
    (f < 12 ? wide : close)(f, cameraAt(f)).record
  )
  const issues = continuityWarnings(samples, { contact: 0.015, required: ['head'] })
  if (issues.length) throw Error(JSON.stringify(issues))
  return samples
}
```

Build `wide` and `close` with separate scenes and different shot names. Return the actual `guards` array from the renderer's shot callback. Collect the records in an explicit review pass. The continuity API does not automatically save samples or run in preflight. If the edit intentionally skips time, review the continuous intervals separately. A physical cut with no time gap belongs inside one interval.

## Adapt a rig

`castActor(plan, id, parent, factory)` calls `factory(parent, frozenMember)` once. Return a plain object with a Three.js root attached directly to parent, a head facing local +Z, an update function and optional leftHand, rightHand and landmarks. The stock toon exposes both live hand meshes. On a custom rig, add named Three.js children for pupils, elbows or a tool tip under `landmarks`. A grip belongs on the live wrist or hand. A parcel or other movable prop belongs outside the actor tree.

Declare constant identity attributes in the cast entry. Include a revision tag for an external texture or model. The check compares the declaration and the live tree's node types, scales, geometry dimensions, vertex counts, material types, opacity and base colors. It excludes texture pixels and facial animation. Changes to individual vertices with unchanged bounds can escape detection. Keep intentional scale or wardrobe changes in separate review intervals.

`poseTrack` snapshots a nonempty list of complete poses with increasing integer frame keys. Numeric channels ease with smoothstep. Angles use radians and follow the path you key, so unwrap turns before interpolation. Boolean and string channels switch on the key. The first and last values hold outside the keyed range. Fractional frame seeks work for shading and shutter samples. Apply world motion, body pose and any animated ancestors before aiming or attaching props. `aimGaze` orients the head at a world vector or live node. It replaces head rotation for that sample.

## Check a grip and release

`gripProp` keeps the prop's initial local rotation as its wrist-relative offset. Use uniformly scaled parents and separate trees under a common scene. Grip and socket vectors are local to their respective nodes. Without a release frame the prop stays held. For a release, set the whole rig to that exact frame when constructing the helper. From that frame, the socket follows the captured launch point plus velocity times elapsed seconds plus half the acceleration times seconds squared. Orientation holds. The default acceleration is [0, −9.81, 0] in world units per second squared. Supply matching gravity and launch velocity for your scale. Use a separate motion for impact or a new pickup.

Pass the same action to the sampler after all edits to the prop. It measures actual socket error and angular error against the expected transform, including the release frame. A measured grip says nothing about fingers passing through a handle. Keep gesture review, visibility guards and visual inspection. The existing restrictions on unsupported toon hand gestures still apply.

## Read the measurements

Each record stores absolute frame, shot, cast ID, model signature, gaze direction, optional gaze error, contact state and named marks. Each mark has world and root-local coordinates, orientation, screen x and y, projected depth and `inFrame`. Screen coordinates default to 540 × 960. Override width and height together for export pixels. Mesh radius estimates the projected bounding sphere at the node origin. Use composition guards for full silhouette bounds and occlusion checks for blockers.

`continuityWarnings` sorts records without mutating them. Duplicate actor/frame pairs and malformed inputs throw. The result is an array of frame, name and reason objects. Physical jumps are tested only between adjacent integer frames, even across camera cuts. Gaps skip motion tests. Keep one stable ID per performer across the sequence.

| Limit | Default | Measurement |
| --- | ---: | --- |
| stride | 0.4 | Root travel in world units per frame |
| step | 0.18 | Landmark travel in actor-local units per frame |
| turn | π/4 | Head direction or joint rotation in radians per frame |
| gaze | π/18 | Angular miss from the supplied target |
| contact | 0.015 | Socket or release offset in world units |
| spin | 0.08 | Prop orientation error in radians |
| screen | 90 | Projected center travel in pixels within one shot |
| required | [] | Names of landmarks whose centers must remain in view |

Set limits for the intended motion, stage size and sampling resolution before review. A centered landmark can still be hidden behind another mesh. Review a small decoded frame as well as the measurements.

## Paired regression

Run `node --test continuity.test.mjs` in a project with dependencies installed. On the same synthetic two-frame cut, the 3.5 sightline, framing and contact checks catch one of six injected problems, a displaced socket. Adding the 3.6 actor review catches all six. The other five are a wrist twist, a wrong gripping hand, a palette change, a missed gaze and a pose jump. Neither review flags the two clean controls, including a camera change. This test measures automatic detection on that fixture. It does not measure artistic quality or human review.
