# Shot staging in Clyde 3.6

Use these tools when the shot calls for precise staging. Existing plans work without new fields. A camera path can be accurate while a face still looks wrong. Keep separate records for camera motion, projected framing, model continuity and focal depth.

## Decide what should stay still

Watch the action without audio first. Mark the last readable frame of a look or expression, the first frame the hand leaves a prop and the first frame the viewer needs the next detail. Plan holds and camera moves separately. A quiet scene may need only a locked camera and a moving hand. In a fast move, measure where the pan starts, when it peaks and where it settles. Split at hard cuts. For a moving dissolve, author the extra motion in the outgoing shot.

1. Fit the room and the actual objects in world units. Give every recurring performer a stable cast ID and a fixed model. Record the camera height, aim, vertical field of view and roll at the major beats. Keep more than one subject at different distances when possible. Two similar rectangles can hide a completely different perspective.
2. Put absolute frame keys in [cameraTrack](CAMERA_TRACK.md). The renderer samples them before shot updates, framing and shutter samples. Calling the usual camera or shoot helper within the update respects the track. A track controls the pose and the shot still supplies the set, movement and guards. Avoid writing camera matrices directly. A repeated pose holds. A marked stop eases to rest. For a fast through-move leave intermediate marks unpinned.
3. Add [composition guards](COMPOSITION.md) to the returned guard array. Mark both the actor and the object of attention, plus eye or contact landmarks, straight edges and the horizon where visible. Set a review zone for a hold, or specify an end box over each moving interval. Caption clearance uses the actual card and type style. With a styled caption, a phrase can override the global entrance using `"captionPop":[0.9,1.03,1]`. It holds the last value. Recheck boundaries at the original word times.
4. Bind the same performer in each shot using [cast and contact helpers](CONTINUITY.md). Keep eye direction, shoulder, palm, thumb side and prop ownership through cuts. Inspect the hand coming away after release. Choose the focus subject and any pull separately from the camera path. Place a [named focus mark](FOCUS.md) at the eyes or contact point. Check an intermediate blurred background and an occluder crossing the frame.
5. Compare final-resolution frames after depth of field, shutter, overlays, grading and captions. A focus change can alter measured optical flow. Measure again after the last pass. Investigate losses on previously passing shots. Preserve the original scorecard, the common check IDs, the exact thresholds and any failed measurements.

## Wire cast review into preflight

Make a shot factory that receives the plan and calls `castActor(plan,'lead',scene)` once after building the world. The active camera must be ready before projecting the guards. Call `watchActor` once **inside the returned per-frame update**, after the pose and prop update. One example follows.

```js
import { watchActor } from './src/actorReview.js'
import { compositionGuards } from './src/composition.js'

// In the shot update, after actor.update and prop.seek
watchActor(actor, { lookAt: mark, prop })
return compositionGuards(cam, { subjects: [
  {id:'head', object:actor.head, landmarks:{eyes:[0,0,0]}}
] })
```

Both optional arguments can be omitted with `watchActor(actor)`. Use a scene object or a world coordinate for the gaze target. The optional prop is the grip controller. Set these top-level fields in the plan and tune the target box to the intended layout. The identifiers of cast members and projected landmarks can differ.

```json
{
  "cast": [{"id":"lead","type":"toon3d","height":1.8,"coat":"#106a79"}],
  "continuityLimits": {"required":["head","rightHand"],"gaze":0.15,"contact":0.012},
  "review": [{
    "start":10,"end":18,"actors":["lead"],
    "composition":{"subjects":[{"id":"head","box":[210,300,330,420],"maxCenter":8,"minIoU":0.8}]}
  }]
}
```

Preflight checks the half-open review interval. A missing or duplicate watched performer fails. Full renders and preflight compare sampled poses on the original timeline even after a camera cut. Run the full range for an uninterrupted continuity check. Skipping a frame loses that adjacent-pose comparison. Only require landmarks meant to be visible. Use separate review zones for inserts. For a deliberate time jump, leave a gap between zones. Check actual visibility with sightlines. A matching material and rig signature cannot verify a facial likeness. Use a custom rig factory for character-specific anatomy.

## Calibrate a small optical correction

Start with the world-space camera. Use the offline endpoint fitter if measured world coordinates and rectangles are available. If the residual is a small translation, roll or scale error, run `node reframe.mjs residuals.json > correction.json`. The input can be one take or a list of independent takes. The command reads numbers only and leaves the timing plan alone.

```json
{
  "start":10, "radius":300, "limits":[20,24,18,4],
  "velocity":[[0,0,0,0],[1,0,0,0],[1,0,0.1,0],[0,0,0,0]],
  "boxes":[{"frame":12,"actual":[212,301,331,418],"goal":[210,300,330,420],
    "center":[270,480],"weight":0.7,"sizeWeight":0.3}],
  "locks":[[10,10]],"feather":2
}
```

- Use the logical 540 × 960 space for a scene. Scale measured pixel coordinates, velocity and radius together. A downstream plate workflow can use delivery pixels throughout. Compose corrections on top of the previous calibration exactly once.
- The array length is the frame count. Row zero has no predecessor. For each subsequent row use desired minus measured image motion from the preceding frame. Components are right and down displacement, radial expansion and clockwise tangential displacement. Approximate log-scale change and roll in radians by dividing their respective components by the representative image radius. Use a mask to exclude text, moving inserts and unrelated foreground action. Enter zero where a component should stay fixed in velocity.
- A box is left, top, right, bottom. Provide the current principal point in center. Set sizeWeight to zero for clipped objects. Skip uncertain detections. Direct `marks` take `{frame,offset:[x,y,z,r],weight:[wx,wy,wz,wr]}` in the same four pixel units. Use more weight for reliable landmarks. The solver minimizes velocity error, the size of the correction (prior 0.008), second differences (smooth 0.45) and departure from anchors. Gain defaults to 1 and each input speed error is clipped at maxStep 6 before gain. A banded solve uses linear space and time per take before applying range masks.
- The absolute limits default to [32,50,32,6]. Protected frame ranges are inclusive. They restore the original optics with a smooth feather of eight frames by default. These bounds constrain a solved curve. They do not guarantee available overscan on a saved plate. Verify corners or rerender from 3D.
- Place the resulting array of `{frame,x,y,scale,roll}` in the scene's `reframe` field. It uses design pixels, multiplicative magnification and radians. The renderer interpolates log scale between keys and clamps outside the range. Use a cameraTrack or call the camera helper every frame. This control owns camera zoom and view offset. It changes projection before rendering and leaves caption positions alone. It cannot correct a mismatched silhouette, occlusion or parallax.

## Repeat the checks

Run `npm run check` and `npm run preflight` in the starter. Run `node staging-smoke.mjs` to exercise two fresh shots, a moving dissolve, a shutter, a cast change, a missed box, a missing focus target and shuffled fractional seeks in local Chromium. It makes a disposable test project. The existing render options for CHROME and CONTAINER apply. Run the [camera and continuity benchmarks](STAGING_BENCHMARK.md) and the [focus chart](FOCUS.md) separately. Report the physical units and the input data used. Diagnostic detection counts are separate from a scored render.
