# Composition checks

Use composition checks when several things must keep their places in a shot. A face can fit inside the picture and still be too small, on the wrong side, or hidden under a title. These checks compare live Three objects with specific screen targets. They do not alter the camera, animation, or render.

## Set up a review

Add a review interval to the plan. Use absolute frame numbers. The start is included and the end is excluded. Coordinates use the logical 540 × 960 picture, with the origin at the top left and positive Y down. Boxes are `[left, top, right, bottom]` in pixels. Use the same targets at every export resolution.

```json
{
  "review": [
    {
      "start": 30,
      "end": 61,
      "composition": {
        "subjects": [
          {
            "id": "host",
            "box": [80, 275, 220, 475],
            "endBox": [110, 275, 250, 475],
            "landmarks": {
              "eyes": { "at": [150, 325], "endAt": [180, 325], "maxError": 7 }
            }
          },
          {
            "id": "guest",
            "box": [320, 275, 460, 475],
            "margin": [20, 30, 20, 80],
            "maxCenter": 12,
            "maxSize": 0.12,
            "minIoU": 0.7,
            "maxCaption": 0
          }
        ],
        "lines": [
          { "id": "counter", "points": [[80, 540], [460, 540]], "maxError": 9 }
        ],
        "horizon": { "y": [480, 480], "maxError": 6 }
      }
    }
  ]
}
```

Each subject needs a unique ID and a positive target box. Use a box measured independently of the current candidate. For example, record the intended edges on a storyboard and convert them to logical pixels. Avoid deriving the expected box from the same live object being checked.

`endBox` and `endAt` interpolate linearly to the last included frame, frame 60 here. Omit them for a fixed target. Split a nonlinear move into shorter intervals, or check only its key poses. A one-frame review can use static targets.

## Return live guards

In the shot update, pose the rig and set the final camera first. Pass the same Three camera used by the shot. In this example the head meshes, eye socket, and two counter sockets already exist in the scene.

```js
import { cam } from './world.js'
import { compositionGuards } from './composition.js'

// Inside the shot update, after positioning the subjects and camera
const measured = compositionGuards(cam, {
  subjects: [
    { id: 'host', object: hostHead, landmarks: { eyes: eyeSocket } },
    { id: 'guest', object: guestHead }
  ],
  lines: [{ id: 'counter', points: [counterLeft, counterRight] }]
})
return [...otherGuards, ...measured]
```

Call this only on frames where these subjects must be visible. The returned guards also participate in ordinary framing checks. Missing subjects, invisible subjects, a centre outside the picture, and invalid depths can fail those checks. Keep any existing sightline and hand guards. A composition guard has no information about opaque scenery between the camera and the subject.

- **Bounds.** The default uses each visible descendant's local geometry bounds, transformed by its current world matrix. The projected enclosure can include empty space. Tighten the region by choosing a smaller mesh or passing `bounds: [[-0.2, -0.3, -0.1], [0.2, 0.3, 0.1]]` in the object's local coordinates. An explicit box replaces the hierarchy scan and follows that object's transform. Use it for a socket or a named part of a larger prop.
- **Landmarks.** A landmark can be an Object3D socket, a local `[x,y,z]`, a Three Vector3, or `{object, point: [x,y,z]}`. A socket contributes its world origin. Local offsets are relative to the subject unless an object is specified.
- **Lines.** Supply the two endpoints in the same order as the target. They accept the same sources as landmarks. Raw coordinates are in world space unless a line has an `object`. The check uses the larger endpoint distance.
- **Horizon.** For perspective cameras the helper computes the vanishing line of a horizontal plane in a Y-up world. The two heights are at the picture's left and right edges. They can lie outside the picture. An orthographic camera or vertical horizon cannot satisfy this check. Use explicit scene lines instead.
- **Precision.** Call `camera.updateProjectionMatrix()` after changing lens settings. Clyde's camera helpers already do this. Recompute geometry bounds after editing vertex positions. Skinned mesh and instance bounds are refreshed during measurement. Shader displacement, postprocessing, material transparency, and the precise silhouette are outside the measurement. Check a rendered sample for those effects.

## Read the report

The defaults below apply only to requested composition reviews. A target may override each limit independently. Setting a limit to zero is supported.

| Option | Default | Measurement |
| --- | ---: | --- |
| `margin` | 0 px | Minimum inset of all four box edges. Supply a number or four insets in left, top, right, bottom order. |
| `maxCenter` | 12 px | Euclidean distance between projected and target box centres. |
| `maxSize` | 0.12 | Larger of the absolute fractional errors in width and height. |
| `minIoU` | 0.70 | Area of the box intersection divided by the union. |
| `maxCaption` | 0 | Fraction of the visible subject rectangle covered by the active caption's padded rectangle. |
| `maxError` | 8 px | Per-landmark, line, or horizon tolerance. |

The renderer supplies caption bounds from the current layout. The padded rectangle includes the blank space between lines. It provides a conservative clearance check. A captioned frame without measured bounds raises a warning. Set `captions: false` for a text-free film.

For custom review tools, import the following functions from `src/composition.js`.

- `checkComposition(plan)` validates all composition targets and throws on malformed settings.
- `compositionReport(guards, plan, frame, bounds)` returns `{frame, subjects, lines, horizons, warnings}`. Each measured subject includes its ID, actual and target boxes, centre, width, height, signed margins, visible fraction, caption fraction, IoU, errors, and measured landmarks. Missing measurements produce warnings. Match results by ID. The optional caption bounds use `{x, y, half, height}`, where both dimensions are half-extents.
- `compositionWarnings(guards, plan, frame, bounds)` returns only the warnings. Each warning names the subject or guide and reports the failing test, with the measured value and limit when available.
- `boxMetrics(actual, target, bounds)` compares two screen rectangles directly. A negative margin means an edge is outside the frame. The IoU and size measurements use the entire rectangle. Only the caption fraction uses the visible part.

## Verify the difference

Run `node --test composition.test.mjs` for the paired checks. Both actors stay in frame in all three versions of the two-person example.

| Pose | Host centre error | Host size error | Host IoU | Result |
| --- | ---: | ---: | ---: | --- |
| Planned positions | 0 px | 0% | 1 | Pass |
| Host at half scale | 0 px | 50% | 0.25 | Scale and overlap fail |
| Actors exchange sides | 240 px | 0% | 0 | Position and overlap fail for both actors |

Use `npm run preflight -- 30 60` to inspect the example interval in a film. Read the framing report in `review/preflight`, then check the actual render for occlusion and acting.
