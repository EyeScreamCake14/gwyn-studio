# Hands, props and pointing

## Plan the gesture before making the shots

Give each performing hand a stable ID such as `chief-right`. Record anatomical side, leading arm, palm or back, thumb side, number and grouping of fingers, glove or skin colors, sleeve, seam, cuff stripes, outline weight and shading. Make a reference strip at body scale and close-up scale. Keep that physical hand, its drawing and its palette through cuts. Stage the opposite arm too. Clothing belongs to the cast design. The sample white glove and officer's cuff are optional.

For an inked actor in a 3D set, use the same ink rig in close-ups. A switch to a softly lit sculpt can make a close-up look like a different person's hand even with the same stripes. Use a mesh throughout for a sculpted character. Show a deliberate switch of demonstrator in an establishing shot and give the new actor a distinct ID. Never rename a hand merely to silence a warning.

Mark the target's first readable frame, gaze, approach, held aim or contact, prop response and release against the actual take. Look first. Move from the shoulder through the elbow. Ease the index out of the curl before the hold, then retract. Keep handedness plausible as the camera changes. Resolve an awkward reach by restaging the actor, object or camera. Keep the wrist near the forearm axis. Leave room around the tip and protect the face, digits, wording and cues from captions and phone controls.

For a clock or other viewer challenge, show the actual readable state before asking. Keep the evidence visible through the relevant callout. If the edit deliberately hides the answer for recall, first establish a clear hold and show the same state at the reveal. A choice card cannot substitute for the object.

## Register each action

In assets/timing.json add review entries. These use absolute frame numbers, inclusive start and exclusive end. Cover the whole visible move, including entry and exit. Split at every cut and at any change of action. Reuse the hand ID across cuts. Other simultaneous actions need their own IDs. Use `pose` without target or active for a transition with no visible cue. Use `point`, `press` or `grip` with a target and an active interval for the actual hold. If the target must stay visible after the hand drops, extend its sightline review separately.

```json
"review": [
  {"start":0,"end":46,"continuous":true,"sightlines":["lamp"],
   "gesture":{"id":"guide","kind":"point","target":"lamp","active":[16,38]}},
  {"start":46,"end":90,"continuous":true,"sightlines":["lamp"],
   "gesture":{"id":"guide","kind":"point","target":"lamp","active":[46,90],"insert":true}}
]
```

Use `insert:true` only for close-ups where the upper arm really is outside the picture. A close-up checks the tip, contact if declared and appearance. It cannot validate a hidden shoulder. When readable joints remain in view, keep the full rig and its checks.

## Drive the drawing and the checks from the same coordinates

On setup, create the actor once with `const actor = player('chief', 1)`. Import player, cam, fx and s from src/world.js, visibleTarget from src/continuity.js and inkInsert from src/insert.js. Define one shared `const palette = {}` or override the ink, light, shade, sleeve, fold and trim colors. Use the same handPalette even on adjacent resting poses to retain both sleeves. Keep the 3D lamp and any actual foreground barriers as separate, attached meshes. Place the camera and move the lamp first on every update. Supply a radius in the virtual 540 × 960 picture space, measured at this zoom. For example, a wide view with a lamp near world coordinates [0.68, 1.5, 0] can use the following update, with d the shot-local frame.

```js
const g = visibleTarget(cam, 'lamp', lamp, 22, blockers)
actor(-.62, 0, 0, {
  pose: 'point', handId: 'guide', handPalette: palette, pointAt: g,
  look: 1, lift: s(0, 15, d) * (1 - s(38, 45, d))
})
return [g] // player registers the arm automatically
```

Use `dir:-1` for a mirrored actor. Set eye direction and head turn for the actual camera. Optional guide is a local rest target, handScale is local to the actor and clearance is in actor units. The default accounts for the projected target radius. Keep both arm segments, hand and torso inside the sprite texture. Never stretch the index to bridge a gap.

For an ink close-up, retain the same ID and palette. Put the tip short of the target and aim it at the live projection. Choose backView and mirror from the camera and thumb orientation. For this view the palm still faces the viewer. Composite through fx only when the entire arm belongs in front. For occluded actions use correct depth or a foreground mask.

```js
const g = visibleTarget(cam, 'lamp', lamp, 50, blockers)
const hand = inkInsert({
  id: 'guide', palette, tip: [g.x - 80, g.y + 22], angle: Math.atan2(-22, 80),
  scale: 1.6 + .2 * u, backView: false
})
fx.push(hand.draw)
return [g, hand.guard]
```

For a press, derive the button's top from its live transform. Seat the fingertip, travel with the moving button, then release. Supply an independently measured projected socket and tolerance on contact frames only. A 2D projection measures screen alignment. Check depth separately. For a grip use a measured palm or finger socket with `contact(guard, grip, socket, tolerance)`. Keep the prop's transform linked to the grip until release. Do not use a pointing silhouette for a grasp.

## Alternate rigs

- Custom ink characters can use `solvePoint`, `handPose` and `drawHand` in src/hand2d.js. Arm and finger measurements are in one rig space. Pass the actual pose and independent bind values into `handGuard(id, pose, {anchor, arm, digits, face, sleeve, project, palette, radius, z})`. Use shoulder, elbow, wrist, tip pairs, wrist angle in radians, open from 0 to 1, and four index3D joints in that same local frame, including curl depth. Anchor is the moving torso socket. Arm and digits are two and three reference lengths. Face is [x,y,r] and sleeve is the sleeve radius. Project maps a pair to virtual picture coordinates. Return the guard alongside the visible target. Never substitute freshly measured lengths as reference lengths.
- For a consistent mesh character, src/hand3d.js exports `createHand3D({side:'right'})`. Attach its root to the scene. Update the hand with `h.aim(tipWorld, targetWorld, roll)` or `h.seat(keyTop, surfaceNormal, twist)` using world coordinates. Use `insertGuard(id,h.landmarks(),screen,{socket:keyTop,tolerance:0.002})` from src/gestures.js for a contact close-up. Omit the socket when pointing. Choose tolerances appropriate to scale. Check the actual finger pad, surface normal, cuff junction and any intersections visually. Dispose of the rig with the shot. The mesh is a pointing and pressing hand, not a general grasp solver.
- A target guard needs x, y, z, positive r, a unique name and visible=true determined by the actual drawing. For 3D, visibleTarget tests attachment, ancestors, layers, material and rays against supplied solids. Include all relevant foreground blockers. Use sightlines when there are blockers to test. With no foreground solids omit the sightlines requirement and inspect the composite. A ray cannot establish text legibility, partial occlusion or an overlay.

## Verify, fix and replay

1. Run `npm run check` then `npm run preflight`. The starter checks visible gestures on every declared frame. It tests attachment, segment lengths, sleeve clearance, wrist, clipped landmarks, target presence, a forward finger ray, pad clearance or contact, abrupt jumps and renderer or palette changes under a stable ID. Pointing needs at least 95% extension during the hold. Default checks allow a 25° wrist bend, 4% segment variation, 8% shoulder drift relative to total arm length, 54 virtual pixels of motion per frame, a 3 pixel gap outside the combined bounds and a ray miss up to the target radius. These are adjustable production tolerances, not medical limits. Document any justified overrides in reason using maxWrist, lengthTolerance, maxDrift, maxStep, minGap or maxMiss inside gesture.
2. Inspect the framing JSON at the first bad frame with handles on both sides. Solve the pose, projection, styling or framing at source. Recheck every occurrence. Run a complete preflight after edits. The full report lives in review/preflight/hands.json. Partial checks cannot certify the full edit.
3. Render to a clean directory. Retain the .jpg.hand.json sidecars for tracked frames. The encoder checks the complete preflight against current JS, timing and page source and rejects missing, edited or stale gesture images. Rebuild all affected footage after any source or asset change, including changes outside the signature. Keep caches out of the skill.
4. Encode and run `python3 verify.py MOVIE.mp4` for each master and mobile copy. Inspect review/MOVIE/gestures.json and each gesture sheet. Each contains context and enlarged crops from the decoded file at entry, the middle of the active interval and the last frame. Compare the same hand across cuts side by side. Play the entire move at speed, then step every risky frame, including the approach, contact and release. Check thumb, curled fingers, wrist, scale, sleeve, outline, eye line, light, grip, target visibility and captions at phone size. Three samples cannot approve a sequence.
5. Record actual files, frames, observed result, fixes and remaining uncertainty in Step 9. The sheet status is pending until visual review is documented. Keep the scene open if the hand looks wrong even when numerical checks pass. Custom unregistered graphics and legacy projects need equivalent manual inspection. Never claim automated checks for them.
