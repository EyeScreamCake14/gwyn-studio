# Cinematography and sound options

These additions are off unless chosen. Use top-level fields in `assets/timing.json` and shot helpers from `src/world.js`. Keep the original timing and shot files with the project. Run `npm run check` after a plan change. Use `npm run preflight` to inspect guard and caption clearance. Review final decoded hands, even with a clean guard report.

## Camera and edits

- `whip(pose, degrees)` pans the aim around the eye. For example, use `chain(start, [[18,24,p => whip(p,25)]])` and pass the result at frame F to `shoot`. The absolute frame range sets the speed. Use `pace` to review it.
- A scene's `"shake":{"range":[12,27],"amp":0.04,"hz":6,"seed":41,"roll":0.01}` affects calls to `camera` and `shoot` on that shot. The two frame endpoints must lie within the shot. The aim moves in world X and Y, roll is in radians and the effect falls to zero at each endpoint. Alternatively call `shake(pose,F,options)` directly. Avoid applying it twice.
- For a dissolve, set `transitionMotion` to `continue` to advance the outgoing shot. Its updater receives the current absolute frame, local time and extrapolated progress. Animate it past the cut. Use `transitionCurve: "linear"` for outgoing weight 1 − (d + 1)/(n + 1). Either field can be omitted. The defaults are hold and smoothstep. The incoming shot owns the guards. Captions appear once after blending.

### Offline camera fitting

Run `node scripts/camfit.mjs poses.json` from the skill directory. Each endpoint needs a starting pose, the horizon row at picture centre and at least two measured rectangles. Input is one object or a list. The aspect ratio defaults to 9/16. World boxes are min and max XYZ corners. Screen boxes are left, top, right and bottom in fractions measured from the top left.

```json
{
  "start": {"pos":[0,1,6],"at":[0,1,0],"roll":0,"fov":54},
  "horizon":0.5,
  "targets":[
    {"box":[[-1,0,0],[-0.5,1,0.5]],"screen":[0.18,0.5,0.355,0.678]},
    {"box":[[0.5,1,-1],[1,2,0]],"screen":[0.625,0.336,0.791,0.5]}
  ]
}
```

The tool fits a perspective camera with damped least squares. Start with all targets visible. Inspect the residual and render the endpoint. A small residual can hide a distance versus focal length ambiguity. Keep one start and one end pose per beat. Leave measurement data outside the skill.

## Image and focus

- Set `vignette` to false to remove the standard gradient or use `{"inner":175,"outer":600,"color":"#24173744"}` in 540 × 960 picture coordinates. Omission preserves the original gradient.
- Use `grade` at film or scene level. For example, `{"lift":0.01,"gamma":1.05,"gain":0.97,"saturation":1.1,"shadows":[0,0,0.02],"highlights":[0.02,0,0]}`. RGB values are normalized. Each channel uses gain × max(0, channel + lift) raised to inverse gamma, with gain applied after the power. Saturation and tints use the resulting Rec. 709 luma. Grading includes ink and effects before the transition. A scene replaces the film settings, or uses false to disable them.
- Set film or scene `motionBlur` to `{"samples":4,"shutter":0.7}`. Use 2–64 samples and a shutter of 0–1 frame. The centred samples stay in the shot. Update animation from absolute time, including fractional frames. The held image uses the old shot's settings. Only integer output frames supply production guard evidence. Disable with false. The interactive viewer uses one sample.
- For photoreal and stylized scenes use `world.post.dof` with `{"focus":6,"blur":10,"max":8}`. Override with scene `dof` or disable with false. Focus is camera-space distance. Radius at 720 wide is min(max, blur × abs(1 − focus / depth)). A 48-tap disc samples the visible depth layer. Occluded detail cannot be recovered. Inked cards use a cutout at half alpha with one depth per card. Transparent effects and screen ink lack physical depth. Toon worlds reject this pass.
- Drafts skip blur and depth of field unless the respective object includes `"draft":true`. Traced stills require both off and omit dissolves. They also reject the raster-only helpers for overlays, particles and toon figures.

## Shot helpers

Create the objects once in a shot factory. When the plan includes a rail record or a toon figure the factory receives the plan. A typical update looks like this.

```js
import {scene, rail, overlay, particles, castMember} from './world.js'
function details(film) {
  const kit = rail(film.world.rail)
  const route = kit.track(scene, [[0,0,-12],[0,0,0],[2,0,12]])
  const car = kit.wagon()
  scene.add(car)
  const line = overlay(scene, [[-1,2,0],[0,3,0],[1,2,0]], {width:4,ribbon:0.08,range:[0,24]})
  const mist = particles(scene, {kind:'steam',seed:8,origin:[2,0,0],range:[0,60],life:35})
  const figure = castMember(scene, film, 'pilot')
  figure.root.position.set(2,0,0)
  return F => {
    route.place(car, 2 + F / 15)
    line.update(F)
    mist.update(F)
    figure.update({mouth:F < 12 ? 'open' : 'smile', right:0.6})
  }
}
```

- Call after creating the world. Call the returned function from the normal shot update and provide subject guards separately. Omit unused helpers.
- Optional `world.rail` takes `{"gauge":1.435,"wheelRadius":0.46,"taper":0.05,"flange":0.035}`. The rail helper supplies defaults without a record. Units are metres, forward is +Z, up is Y. `wheel(side)` returns geometry. `wheelset()`, `bogie()`, `wagon()` and `locomotive()` return groups. `coupler(group,z)` adds a part. Use `roll(distance)` for straight travel or `route.place(group,distance)` for arc-length placement. Travel is clamped to the route. Vehicles are rigid and need gentle curves.
- Overlay width is in pixels at 720 wide and ribbon width is in world units. Set `color`, `depthTest` and `segments` as needed. Glow uses two additive layers. Draw-on advances by sampled arc length. Particles use one instanced mesh per emitter. Choose steam, smoke, dust, hay or sparks. Birth range and life use frames. Set count and a fixed integer seed.
- Declare `"cast":[{"id":"pilot","type":"toon3d","height":1.8,"outline":0.012,"coat":"#147779"}]`. The optional ink and skin fields also accept six-digit hex. The hull scales with the model. Use rest, smile, frown or open for mouth, a boolean blink and radians for yaw, tilt, left and right. Hand IDs use the member ID or a suffix such as pilot-right. Pointing, gripping and pressing require the existing verified hand rigs. Use the standard card cast for those actions.

## Captions and mix

- Film `captionStyle` accepts `{"font":"Montserrat 800","size":38,"stroke":"#20192a","strokeWidth":7,"fill":"#fffef5","halo":2,"x":239,"y":620,"maxWidth":360,"pop":[1.107,1.035,1]}`. Nunito Sans is also bundled. The Montserrat Latin subset comes from @fontsource/montserrat 5.3.1 under SIL OFL 1.1. See assets/three/assets/Montserrat-OFL.txt. Check character coverage. Pop values advance once per frame and hold the last value. Lines wrap at spaces. Inspect long words, clearance and subject coverage with preflight.
- `node captions.mjs words.json --pairs --window 250 --lead 2 --gap 400 --hold 4` groups up to two words of at most five characters each within the onset window. A punctuation mark ending the first blocks joining. Positive lead starts cards earlier. At a pause of at least gap milliseconds, hold limits tail frames before the blank interval. Other cards continue to the next start. Use --write only after inspecting the cards.
- `mix.bed.style` accepts `noise`. Cue synth names include `steam`, `screech` and `whistle`. Use `npm run mix` to measure loudness range in LU. A short test cannot predict programme dynamics. Listen to the complete AAC and inspect levels before delivery.

## Cost and reproducibility

Camera fitting, splitting and mixing are offline. Camera moves and shake change poses only. Vignette and captions add canvas work. Grading reads and rewrites every pixel. Lines, geometry and particles depend on object counts. Continuing a dissolve draws both scenes and may rebuild them each frame. Shutter cost grows roughly with sample count, including the lens pass at each sample. Restrict it to fast shots and compare draft and final timings on the target computer.

Run `W=360 node seek.mjs 0,1,18,18.5,45,46,47,53,54` inside a demo project with dependencies installed. Adjust the list to the actual cut and effects. This compares independently rendered ordered and shuffled JPEGs and removes only its own temporary files. For delivery, render the full integer timeline and check the encoded result.
