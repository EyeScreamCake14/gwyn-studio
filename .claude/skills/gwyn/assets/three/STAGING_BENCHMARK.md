# Camera staging and continuity benchmark

Run from `assets/three` after installing the package dependencies. The script prints JSON and needs no media, browser, renderer or network connection.

```sh
node staging-benchmark.mjs
node staging-benchmark.mjs /path/to/an/earlier/installation/assets/three
```

The first command uses the bundled camera presets, rig and frame guards. The second loads those modules from a separate installation with its own dependencies. Both use the current composition and motion measurements. The two modes gave identical scores with Node 24.22.3 and Three.js 0.180.0.

## Camera motion and framing

Each analytic motion lasts 73 frames. Both methods receive exactly the poses at 0, 18, 36, 54 and 72. A chain of four camera presets fits those keys using the known move type. The camera track interpolates the same timed poses. The script verifies the fits, then excludes all five keys from the framing and camera position scores.

The continuous motions are a lateral truck with cosine easing, a rising crane with a changing lens, and an orbit with varying angular speed. The control trucks in four equal steps with a quintic stop at each join. This favors the preset by design. The automatic camera track sees only the poses. A second run gives it the stop instruction at each interior join, matching the intent already built into the chained presets. The marked stop-to-stop segments use the same quintic ease as a preset slide.

| Motion | Method | Withheld frames | Mean center error, px | Mean box IoU | Camera position RMSE |
| --- | --- | ---: | ---: | ---: | ---: |
| Continuous | Preset chain | 204 | 2.807 | 0.973907 | 0.174193 |
| Continuous | Automatic track | 204 | 0.607 | 0.992257 | 0.052906 |
| Stop control | Preset chain | 68 | 0.000 | 1.000000 | 0.000000 |
| Stop control | Automatic track | 68 | 5.457 | 0.953674 | 0.029605 |
| Stop control | Track with explicit stops | 68 | 0.000 | 1.000000 | 0.000000 |
| All | Preset chain | 272 | 2.105 | 0.980430 | 0.150856 |
| All | Automatic track | 272 | 1.820 | 0.982611 | 0.048150 |
| All | Track with explicit stops on control | 272 | 0.456 | 0.994193 | 0.045818 |

The target rectangle encloses every projected vertex of a fixed, rotated cuboid in a 540 × 960 frame. The script checks the composition projection against the vertex calculation to within 0.000001 px on both fitted moves. Center error is Euclidean distance. Intersection over union (IoU) ranges from 0 to 1 and higher is better. Root mean squared error (RMSE) uses world units for position. The separate speed RMSE uses world units per frame across all 72 intervals of each move, including intervals that touch a key.

## Cut diagnostics

Each trial rebuilds the same `toon3d` figure on both sides of a camera cut between frames 29 and 30. The script verifies matching coat colors, wrist positions and prop positions across versions. Only canvas face painting is stubbed. Four opposing camera angle pairs repeat each case. Each positive trial changes one item on frame 30.

| Case | Trials | Frame guards flagged | Cast continuity flagged |
| --- | ---: | ---: | ---: |
| Clean | 4 | 0 | 0 |
| Coat color changed | 4 | 0 | 4 |
| Arm jumped by one extra radian | 4 | 0 | 4 |
| Grip separated by 0.08 world units | 4 | 4 | 4 |

The frame-guard run uses `visibleTarget`, `contact` and `frameWarnings`. The continuity run uses `castActor`, `gripProp`, `actorSample` and `continuityWarnings`. Both use a 0.015 grip tolerance. These are deterministic diagnostic cases with a shared rig. They measure whether the checks detect seeded errors. They do not establish visual likeness, rendering quality or error rates on other films.
