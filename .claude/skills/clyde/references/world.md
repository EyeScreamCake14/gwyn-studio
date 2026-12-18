# Step 4 · World generation

Build one photorealistic Three.js world for the film before planning shots. Physically based materials, a real sky and sun, scanned surfaces and models, real shadows and lens-like post-processing make the setting read as a photograph. The inked CLYDE cast stays drawn and is lit, shadowed and graded into that world. This is the default for every new Three.js film. Use the stylized railroad look only on request. Existing episodes keep their own look and renderer.

Read [real maps and models](real-world.md) first when the story has a real place or subject. The world must agree with the map, the period and the confirmed subjects.

## 1 · Write the world record

Fill the `world` object in assets/timing.json. The factual initializer creates an empty one, and `npm run check` refuses a photoreal world until it is complete. `plan.md` repeats it beside the shots.

| Field | Decision |
|---|---|
| look | `photoreal`, or `stylized` when the user asks for the railroad look. A stylized record needs nothing else. |
| place, period | The real location and era, or the invented setting. |
| date, time, lat, lon | For a documented event, the local date and clock time and the site in degrees. Optional for fiction. |
| sun | `{elevation, azimuth}` in degrees. Azimuth runs clockwise from true north. Compute it for real events, as shown below. |
| north | Optional heading, in degrees, of true north measured clockwise from the scene's −z axis. Default 0, so −z is north and +x is east. |
| scale | Always `metre`. One unit is one metre. A standard door, a step or a rail gauge checks the scale. |
| reference | The photographs or surveys you matched: light, haze, ground, vegetation, building materials, weather. |
| reconstruction | What is invented, simplified or uncertain. Write `None` only when nothing is. |
| assets | Every external file, recorded by the helper. Use `[]` for a fully procedural draft. |
| hdri, hdriRotation | Optional photographed sky. Leave hdriRotation unset to turn the sky automatically so its sun stands behind the key light. |
| hdriSun | `clamp` (default) or `keep`. See "One sun" below. |
| shadow | `{area, center, map}` for one shadow box, or `{cascades: 2–4, far}` for cascaded shadows over wide views. |
| post | `{ao, aoRadius, bloom, supersample}`, or `false`. `supersample` is 2 by default for final renders. |
| exposure, toneMapping, environment, sunIntensity, fog, sky | Optional film-wide light settings. A shot can override any of them, and shadow and post, in `realWorld()`. |

Use the real sun for a dated event. The time is local clock time at the site, with its UTC offset for that date:

```sh
node <skill>/scripts/world.mjs sun --lat 41.618 --lon -112.552 --date 1869-05-10 --time 12:47 --utc-offset -07:00
```

When the time is unknown, choose a plausible light, say why in `reconstruction` and keep one sun for the whole film. Move the sun only when time visibly passes in the story.

## 2 · Gather licensed assets

Prefer photographed and scanned material for every surface the camera studies. [Poly Haven](https://polyhaven.com) assets are CC0. The helper downloads one, checks every file against the published md5, stores it under assets/world/ID/ and records the source, licence and author:

```sh
node <skill>/scripts/world.mjs fetch film hdri kloofendal_48d_partly_cloudy_puresky --res 2k
node <skill>/scripts/world.mjs fetch film surface rocky_terrain_02 --res 1k
node <skill>/scripts/world.mjs fetch film model rock_moss_set_01 --res 1k
```

Find the IDs on the Poly Haven site. Choose a sky with the same weather and a sun height within about 12° of `world.sun`. The renderer warns otherwise. "Puresky" skies have no baked ground, so they suit a modelled terrain. Use 2k skies and 1k–2k textures. Every file is embedded in the private viewer, so larger files make it heavier. If Node cannot reach the network through a proxy, run the command with `NODE_USE_ENV_PROXY=1`.

Record files you made or licensed yourself, such as a licensed elevation model exported as a greyscale PNG or a supplied photograph:

```sh
node <skill>/scripts/world.mjs add film --id valley --kind heightmap --source "https://…" --license "…" --author "…" height=/path/to/dem.png
```

Kinds are `hdri` (role environment), `surface` (color, plus normal, arm, roughness or ao), `model` (one glTF model, plus its buffer and texture files), `heightmap` (height) and `reference` (photo, for look matching only and never rendered). Use only files whose rights are clear. Never scrape images or copy a branded or trademarked design. Real subjects still follow [real maps and models](real-world.md). `npm run check` fails if a file is missing or changed after it was recorded.

## 3 · Build the set

Import the world helpers from src/photoreal.js. A shot factory calls `realWorld()` instead of `world()`. Everything else, including `camera()`, `screen()`, `player()`, guards and sightlines, works as before.

```js
import { realWorld, terrain, surface, physical, scatter, model, water, inked } from './photoreal.js'

function valley() {
  const set = realWorld({ hdri: 'kloofendal_48d_partly_cloudy_puresky', shadow: { area: 30, center: [0, 0, -4] } })
  const ground = terrain(scene, { size: 600, height: 9, scale: 70, surface: 'rocky_terrain_02', tile: 6, flat: [{ x: 0, z: 0, r: 4, blend: 6 }] })
  scatter(scene, 'rock_moss_set_01', { count: 90, area: [-40, -60, 40, 6], ground, avoid: [{ x: 0, z: 0, r: 3 }], seed: 4 })
  const guide = inked(player('guide', 0.96))
  return (u) => {
    camera([-1.4, 1.7, 7.2], [0, 1.3, 0], 54)
    guide(-0.6, ground.heightAt(-0.6, 0.1), 0.1, { pose: 'hips' })
    return [/* guards and sightlines as usual */]
  }
}
```

| Helper | Use |
|---|---|
| `realWorld(opt)` | New scene and camera with sky, image-based light, a shadowed sun from `world.sun`, aerial fog and the post-processing chain. Returns `{scene, cam, sun, dir, tick}`. `tick(fn)` runs `fn(frame)` before each render for frame-driven effects. |
| `terrain(scene, opt)` | Heightfield in metres from seeded noise or a `heightmap` asset with `heightRange`. `flat` zones give level ground for the action. `heightAt(x, z)` follows the rendered triangles, so feet and props sit exactly on the surface. |
| `surface(id, opt)` | Standard PBR material from a recorded texture set, or from a procedural preset: soil, sand, rock, grass, wood, concrete, metal, paint, snow. Set `repeat` from the real size, `tint` and `normalScale`. `noTile: true` hides the repeat grid on large surfaces. `terrain()` turns it on by default. |
| `physical(look, opt)` | `MeshPhysicalMaterial` presets: `glass`, `frosted`, `bottle`, `water` (a glass of water, not a lake), `carPaint`, `lacquer`, `ceramic`, `fabric`, `velvet`, `brushed` and `wet`. Any material property can be overridden in `opt`. `from: surface(…)` keeps a surface's maps, so `physical('wet', { from: surface('rocky_terrain_02') })` is the same stone after rain and `physical('lacquer', { from: surface('wood') })` is varnished wood. |
| `scatter(scene, source, opt)` | Seeded, instanced placement of a model's parts on the terrain, with `avoid`, `density(x, z)`, scale range and tilt. |
| `model(id, opt)` | A copy of a recorded glTF model with shadows enabled. |
| `water(scene, set, opt)` | Reflective water with deterministic waves driven by the frame. |
| `inked(show, opt)` | Grounds a `player()` performer: a real sun shadow from the drawn silhouette, a soft contact shadow and an optional `grade` colour for shade or warm light. |

Rules for a believable set:

- **Scale.** Model in metres. A performer at scale 0.96 stands about 1.7 m. Check doors, rails, steps and vehicles against confirmed dimensions.
- **Ground contact.** Put feet, props and scattered objects on `heightAt`. Keep the action on a flat zone so contact cannot drift. Keep scatter clear of the action and the camera path with `avoid`.
- **One light.** All shots share the sun, sky, exposure and fog unless the story changes them. Shadows must fall the same way across cuts.
- **One sun.** A photographed sky has the sun in it, and a shadowed key light adds the sun again. Counted twice, the sun fills every shadow. By default (`hdriSun: 'clamp'`) the sky's lighting copy has its sun and the bright ring around it taken out. The key light then gets exactly that energy, in the sun's own colour, so shadow contrast matches the photograph. The visible sky keeps its sun. Setting `sunIntensity` overrides the measured energy. If the sky's sun is weak or clipped, as in many low-cost captures, the renderer warns, and `sunIntensity` must be set by matching shadow contrast in the references. `keep` restores the old double light. Do not use it for sunny skies.
- **Shadow box.** Sun shadows cover a square of `shadow.area` metres around `shadow.center`. Size it to the ground that matters in each shot and move the centre with the action. Outside it nothing casts a shadow. Terrain casts no shadow by default, because a hill's shadow would end in a straight line at the box edge.
- **Cascaded shadows.** For wide views, landscapes and long camera moves, set `shadow: { cascades: 3, far: 250 }`. Several shadow maps split the view by distance: sharp near the camera, coarser far away, with no box to place or move. Everything up to `far` metres casts and receives shadows, and terrain casts by default. Keep one box for tight shots, where it gives the sharpest shadow per pixel.
- **Materials.** Use `surface()` for ground, stone, wood and painted surfaces, and `physical()` for glass, car paint, cloth, brushed metal, glazed ceramic and wet surfaces. Glass does not show the inked cast behind it, because the transmission pass sees only solid meshes. Stage characters in front of glass, never behind it.
- **Light sources.** Use emissive materials with bloom and real `PointLight` or `SpotLight` practicals. The painted `halo()` glows belong to the stylized look.
- **Tone.** `neutral` tone mapping keeps the cast's costume colours and suits daylight. `agx` holds sunsets and bright skies better but mutes saturated costumes, so check the cast. Adjust `exposure` rather than individual lights.
- **Procedural surfaces** are for drafts, distant ground and offline work. Use photographed texture sets and scanned models for anything the camera studies.

## 4 · Check the world before Steps 5–8

1. Run `npm run check`. It validates the record and every checksum.
2. Render world plates: the first frame of each planned shot at draft quality, then a few at final quality.

```sh
QUALITY=draft W=360 DIR=lookdev node render.mjs 0,120,480
DIR=lookdev-final node render.mjs 0,480
```

3. Compare the plates with the references at phone size and at full resolution. Check sun direction and softness across every shot, a sky sun that agrees with the shadows, horizon haze and fog seams, scale, texture repetition, shimmer on distant ground, floating or buried objects, straight shadow edges and the colour of the cast against the set. Fix the world first. Shots built on a wrong world inherit the error.
4. Note the decisions and limits in `reconstruction` and in the Step 9 review.

Rendering is deterministic: the same frame renders identically whether it is reached by seeking or in sequence. Final quality renders each frame at twice the width and height and averages every 2×2 block (`post.supersample`, default 2). That removes the crawling and shimmer of fine texture, distant ground, water and specular highlights that multisampling alone leaves. In software WebGL a final 720 × 1280 frame takes about 4 seconds at 2× and 2 seconds at 1×, so a 65-second film takes about 2 hours, or 1 hour at `supersample: 1`. A GPU is much faster. Use `QUALITY=draft` for motion checks. It skips supersampling, ambient occlusion and multisampling. Deliver only final quality.

### Path-traced hero stills

`npm run still -- FRAME` path traces one frame of a photoreal world into stills/. Give a list such as `0,480` for several frames. The light really bounces: colour bleeds between surfaces, occlusion is soft and true, glass refracts the scene and every surface shadows every other. Use it for look development against the references, thumbnails, the end card and still inserts. Films stay rasterised.

```sh
SAMPLES=256 W=720 npm run still -- 0,480
```

`SAMPLES` sets the samples per pixel (default 128) and `BOUNCES` the light bounces (default 6). More samples mean less grain. The tracer reports real progress. In software WebGL one sample takes about 8 seconds at 360 × 640 and about 35 seconds at 720 × 1280, so 64 samples at full size take about 40 minutes. A GPU takes seconds. Check framing first with `SAMPLES=8 W=360` (about a minute and a half). The traced still uses the same sun, sky, sun-clamped environment, materials and inked cast as the film frame. The drawn cast becomes flat cut-outs facing the camera, so their shadows follow the camera rather than the sun. Fog, bloom and the raster ambient occlusion are not traced. The tracer is [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) 0.0.24, the last release that runs with the pinned Three.js r180.

## Limits

Film frames are real-time rasterization. Light bounces come from the sky only, and path tracing is for stills. There is no volumetric fog and no depth of field, because the depth pass cannot read the drawn cast. Anti-tiling breaks up repetition but does not project textures onto steep cliffs, which stretch. Build cliffs from scanned models instead. Direct focus with staging and lens choice instead. The drawn cast casts shadows but does not receive them, so grade a performer by hand with `inked(…, { grade })` when they step into shade. A photographed sky's own ground never matches modelled ground, so prefer puresky HDRIs. Disclose reconstructions in the film and in the review. A photoreal image of a real event is still an illustration.

## Classic and existing projects

A project without a `world` record keeps its original renderer and look. A stylized record uses the original `world()` helpers. For the classic 2D Remotion path, Step 4 is the backdrop design in the episode's own artwork. Move a project to a photoreal Three.js world only when the user asks.
