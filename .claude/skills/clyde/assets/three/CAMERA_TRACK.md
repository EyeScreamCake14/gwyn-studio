# Camera tracks in Clyde 3.6

Use a track when the eye, aim, field of view or roll must hit a pose on a particular frame. Leave `cameraTrack` out of a scene to keep its existing camera.

## Author a shot

This example moves past a sculpture, pauses, then looks toward a doorway. The scene starts on frame 30. Its last key belongs to frame 75, before the next cut.

```json
{
  "cut": 30,
  "shot": "gallery",
  "cameraTrack": [
    { "frame": 30, "pos": [2, 1.5, 6], "at": [0, 1, 0], "fov": 56 },
    { "frame": 42, "pos": [1, 1.6, 4], "at": [0, 1, 0], "fov": 48 },
    { "frame": 50, "pos": [1, 1.6, 4], "at": [0, 1, 0], "fov": 48 },
    { "frame": 60.5, "pos": [1, 1.6, 4], "at": [-1, 1, 0], "fov": 48, "roll": 0.02, "stop": true },
    { "frame": 75, "pos": [0, 1.6, 3], "at": [-2, 1, 0], "fov": 50 }
  ]
}
```

- Enter strictly increasing absolute frame numbers. Fractional keys can place a beat between shutter samples. Put a cut in a new scene. Two poses at the same timestamp are ambiguous.
- Use three finite world coordinates for each of `pos` and `at`. Vertical `fov` is in degrees, strictly between 0 and 180. Omitted `roll` means zero radians at that key.
- A single key locks the camera. Repeat a full pose to hold it over an interval. Repeating only the position lets the aim continue to pan. The sampler holds the endpoints outside the authored interval.
- Set `"stop": true` on an interior key to bring position, aim, zoom and roll to rest together at that instant. In the example the pan comes to rest at frame 60.5 and resumes immediately. A stop adds no frames. For a sustained pause, repeat the pose as at frames 42 and 50. Omit `stop` or set it to `false` for automatic tangents. Only booleans are accepted.
- The roll follows the shortest arc. A half turn keeps the sign of the authored difference. To turn a full circle, author quarter turns. The returned angle is continuous, so a move from 179° to −179° ends at the equivalent 181°.
- Keep a stable horizontal heading. Aim at least 0.05° away from vertical and leave more than 1e−9 world units of horizontal separation. If a move crosses the target or points straight up or down, add an intermediate pose that guides it around the obstruction.

When a deliberate stop joins another stop or the end of the track, that segment uses a quintic ease with zero endpoint acceleration, matching the original slide presets. Otherwise each scalar channel uses a cubic Hermite curve with time-weighted monotone tangents. The first and last velocities are zero. The velocity through an interior key is continuous, with a stop on any channel that reverses or holds. Each coordinate stays inside its adjacent key values. A smooth camera path can still put a subject behind a wall. Check the picture and the normal framing guards through the move.

## Sample and validate

```js
import { validateCameraTrack, compileCameraTrack, sampleCamera } from './src/cameraTrack.js'

const keys = [
  { frame: 10, pos: [-1, 1, 4], at: [0, 1, 0], fov: 50 },
  { frame: 20, pos: [ 1, 1, 4], at: [0, 1, 0], fov: 50 },
]
validateCameraTrack(keys)
const midpoint = sampleCamera(keys, 15)
const poseAt = compileCameraTrack(keys)
const shutter = [14.625, 14.875, 15.125, 15.375].map(poseAt)
```

Validation throws on malformed data or a potentially unstable view. It checks the entire cubic segment by subdividing its Bézier control hull wherever the heading is uncertain. A move too close to the limit to certify is rejected conservatively.

For a single query, `sampleCamera` reads the current keys and returns a fresh `{pos, at, fov, roll}` object. For repeated samples, compile once. Compilation validates and snapshots the keys. Call the returned function in any order, including during a backwards seek. Recompile after edits. All three functions work offline in Node and the browser without a renderer.

## Compare shot motion

Sample one consistent feature in both versions of a shot. For screen motion, use the same image size, frame rate, coordinate origin and tracked point. In world space, compare the eye and aim separately. A stationary eye can still pan or zoom.

```js
import { compareShotMotion } from './src/cameraTrack.js'

const path = (xs) => xs.map((x, frame) => ({ frame, pos: [x, 40] }))
const reference = path([0, 1, 3, 3, 3])
const achieved = path([0, 0, 1, 3, 3])
const report = compareShotMotion(reference, achieved)
console.log(report.timing) // { start: 1, end: 1, peak: 1 }
```

Each series needs at least two strictly increasing samples. Use two coordinates for image positions or three for world positions. The helper measures piecewise linear motion on the original frame axis. It splits the shared interval at sample times from either series. The timing comparison uses the complete series. Dense, evenly spaced samples give the most useful speed-change estimates.

| Field | Interpretation |
| --- | --- |
| `reference`, `achieved` | Moving interval start and end, first peak-speed interval midpoint, peak speed and total path length |
| `timing.start`, `.end`, `.peak` | Achieved minus reference in frames. Positive means late |
| `overlapFrames` | Duration available for direct comparison |
| `speedRMSE` | Time-weighted root mean square speed error in units per frame |
| `speedChangeRMSE` | Error in the rate of change of speed between interval midpoints, in units per frame squared |
| `directionErrorDegrees` | Mean angle between velocities, weighted by time when both series move |
| `motionMismatchFrames` | Time when only one series moves |

Pass `{epsilon: 0.1}` as a third argument to classify speeds at or below 0.1 units per frame as still. The default is 1e−9. This threshold affects movement classification and timing. It preserves the raw speeds and distances. Undefined comparisons return `null`, including angles during a full hold and speed-change error with a single interval. Review composition separately, since two equally paced paths can have different starting positions.

Run `node --test cameraTrack.test.mjs` in this directory.
