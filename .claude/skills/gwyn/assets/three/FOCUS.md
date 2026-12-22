# Focus tracking and depth of field

Use `dof` on one scene or `world.post.dof` for a film. A scene setting replaces the entire world setting. Use `"dof": false` to disable it. With neither field, the renderer skips the lens. Existing numeric settings such as `{"focus":6,"blur":10,"max":8}` keep the simple depth-of-field shader.

## Follow a subject

Give one Three.js object a unique name such as `actor.name = 'guide'`. Aim at the eye line by specifying a local offset. This example assumes the origin is at the feet and the actor is about 1.8 scene units tall.

```json
{
  "dof": {
    "focus": { "target": "guide", "offset": [0, 1.62, 0] },
    "blur": 12,
    "max": 8
  }
}
```

The lens resolves the target after the shot update and world ticks at every sample, including fractional shutter times. Local offsets follow the full parent hierarchy, including rotation and scale. Camera depth is the distance along the viewing axis. A subject leaving the center of the picture stays in focus if its depth stays constant. A closer passing object can cover it without stealing focus.

Use `{"point":[0,1.3,-5]}` for a stationary world mark, or `{"distance":5}` for a fixed camera-relative distance. Missing targets and marks outside the camera's near and far planes throw at render time. To choose a deterministic alternate depth, add `"fallback":5` to a target or point. Duplicate object names always fail. An intentionally hidden marker can still drive focus. Plan checks validate the configuration. Only a rendered scene can verify that an object exists.

## Pull between two moving subjects

```json
{
  "dof": {
    "focus": {
      "keys": [
        { "frame": 42, "target": "guide", "offset": [0, 1.62, 0] },
        { "frame": 61.5, "target": "pointer" },
        { "frame": 78, "target": "pointer" },
        { "frame": 98, "distance": 9 }
      ],
      "curve": "smoothstep",
      "space": "diopter"
    },
    "blur": 16,
    "max": 11,
    "quality": "cinematic"
  }
}
```

Enter at least two strictly increasing **absolute** frame numbers inside the shot, or inside the film for a world setting. The start is inclusive and the end exclusive. Each key names one target, point or distance. Both live endpoints are evaluated at the sample time. Repeating the pointer mark gives a tracking hold from 61.5 to 78. The first and last marks continue to track outside the key interval. Reverse seeks, direct seeks and samples during a continuing dissolve resolve from the current pose without stored lens history.

The default `smoothstep` eases into and out of each pull. Use `linear` for constant interpolation speed. The default `diopter` space interpolates reciprocal distance, so the midpoint of a pull from 2 to 8 units is 3.2. Use `"space":"distance"` for a midpoint of 5.

## Choose a lens

| Setting | Effect |
| --- | --- |
| `focus` | Positive distance from 0.001 through 1,000,000 or a mark or keyed pull as above |
| `blur` | Strength from 0 through 500 |
| `max` | Radius cap from 0 through 64 pixels at width 720 |
| `quality` | Numeric focus defaults to `legacy`. Object focus defaults to `cinematic`. Either value can be selected explicitly. |
| `draft` | Set to `true` to preview depth of field in draft renders. The default skips it. |

At depth z and focus F the radius is `min(max, blur × abs(1 − F/z)) × width/720`. Keep the cap near the largest intended radius. The cinematic shader samples up to 48 points over the local disc and 48 more for foreground coverage. A near defocused silhouette can soften over the background. A sharp silhouette keeps its edge. Color and depth taps share pixel centers to prevent color bleeding between layers. This costs more than the 48-tap legacy gather, particularly with motion blur.

Only stylized and photoreal raster shots support this lens. Disable it for traced stills. Toon worlds reject it. The shader uses a single visible depth layer. It cannot reconstruct hidden detail. Cutout performers have one depth per card. Transparent effects that do not write depth and screen-space ink have no independent focus plane. Check moving fine edges and very large blurs at delivery size.

## Repeat the paired benchmark

From a staged Three.js project with the normal dependencies installed, run the following commands. The browser check needs a local Chromium executable and uses a generated chart in an offline page.

```sh
node --test focus.test.mjs
node focus-benchmark.mjs
GWYN_FOCUS_CHROME=/usr/bin/chromium node focus-benchmark.mjs
GWYN_FOCUS_CHROME=/usr/bin/chromium node --test focus.test.mjs
```

For a comparison with an installation that predates tracked focus, copy only `focus-benchmark.mjs` alongside that project's `package.json` and repeat the benchmark commands. The script detects the absence of the tracking API, calls `present()` with numeric focus and reports unavailable measurements as null.

The numerical test moves an off-axis target from 2 to 8 units over 241 half-frame samples. For these distances the radius cap cannot bind between the endpoints. The best constant focus for squared radius is `sum(1/z) / sum(1/z²)`. At width 720 it measured 3.6849 units with an RMS radius of 6.1419 pixels. Tracking measured 0 pixels on the target plane.

The WebGL test renders a 240 × 160 chart at seven evenly spaced depths, holding projected stripe width fixed. The seven-depth optimum is 3.2571 units. In a local Chromium run, the original numeric setting gave the same seven sampled contrasts with and without the tracked-focus code, averaging 0.6924. The cinematic lens at fixed depth averaged 0.2341. Following the chart raised that mean to 1.0000. At depth 5 the intended defocus reduced residual stripe contrast from 1.0000 with the original gather to 0.1529 with the cinematic gather. The test also checks a repeated fractional seek, a focus pull endpoint and red foreground occlusion against blue. GPU measurements may vary slightly across devices. These measurements apply to the synthetic target.
