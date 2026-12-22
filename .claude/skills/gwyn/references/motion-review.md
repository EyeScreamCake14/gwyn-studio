# Motion and revision guide for GWYN

For hand feedback or a change of angle, compare the same character at body scale and close range using [the hand review](../assets/three/HANDS.md). Distinguish an aiming error, a disconnected joint, loss of contact and a change in drawing or material. Check all occurrences. Compare frames before and after each cut and at each hold. Preserve the approved recording and surrounding timing.

For a change to a real place or object, follow [real maps and models](real-world.md). Recheck the locator, labels, profile views, recurring props and comparison shots against the latest approved references. Verify unchanged roles separately.

Apply these lessons to the subject at hand. The times below identify examples in the railroad film. Choose fresh times, actors, props, viewpoints and tests for every new film. Keep the established portrait Three.js look, expressive inked faces and short outlined captions unless the brief says otherwise. Carry the same visual reasoning into existing 2D episodes at their own frame rate.

## Before animating

For every setup, write down what the viewer must see, which object moves, which surfaces should stay still, what stays connected and when each contact ends. Decide how the viewer will follow the action into the next view. Place the key pose, physical change and reaction against the actual narration. Check that a small phone screen still shows the face, point of contact and direction of travel. Give each hero prop a recognizable silhouette.

| If the viewer needs to see… | Stage and check it this way |
|---|---|
| A tiny join or measurement | Frame the two ends, reveal the last sliver, hold contact, then cut to the reaction. Keep the camera on the same side. |
| A held object | Derive its pose from a live hand transform. Check its actual socket against the hand throughout the grip. Carry the world transform and velocity through release. |
| Heat, pressure or strain | Pick one landmark and hold the set steady. Show material change, geometry change and reaction in that order. Keep the effect clear of the caption. |
| A moving subject approaching a hazard | Rehearse one continuous camera move and settle before the event. Check the path of the near and far edges of the subject, including the frame before the next cut. |
| A change of location, time or viewpoint | Give a cut a purpose. Hold the cause long enough to read it, match direction and preserve prop state into the result. Reserve dissolves for legible changes of time or place. |

## What changed in the railroad film

### 0:22–0:27 · Contact, flag and carriage

A rapid change of viewing direction cropped the conductor and exposed the gap between the flag and his hand. A close insert isolated the joint. A separate, wider reaction kept his face, grip and flag tip visible. The carriage approach ended before the lens could pass through the window. One clear view at a time prevented doubled silhouettes.

Use a single eased path for a connected journey. If that path requires a sudden reversal to reach a tiny feature, use an insert. Test hands, tips, faces and window frames separately. A center point can fit even when an edge is outside the frame.

### 0:49–0:55 · Surface flicker, heat and reaction

The low moving camera exaggerated repeating patterns, and two surfaces competed for depth. Recessing the backing under the visible planks, tightening the camera depth range and using a stable close view cleaned up the deck. A light sprite intersecting the rail left a straight cutoff that was easier to see at full resolution. The glow followed a visible emitter just above the surface. The passenger and child each had a clear reaction shot.

Keep real depth separation between large surfaces, inspect distant texture filtering and test high-contrast lines after compression. A surface glow can use a soft overlay while its source is visible. Hide it when the source is occluded. Keep solid occluders in the scene. Check foreground, background and illumination separately. Tiny sparkles on a mobile copy can be compression artifacts even when the source frame is clean.

### 1:00–1:02 · Approach and moving geometry

The previous general checker accepted the edit at frame 1820 because it was listed as a cut. A foreground lamp also passed over the train. During the bend, shake affected the horizon and deck. A frame can be technically valid and still interrupt an action.

- **Camera.** Keep position, focal length, roll and aim on a common, eased clock. The crossing used a single move from the three-quarter view to the track axis. Settle before the bend. Let the object move against a stable landmark. Keep deliberate performance jolts local to the action when appropriate.
- **Sightlines.** Check the headlamp, both front corners, the contact patch and the last frame of the approach. Lower or move a blocking fixture, or adjust the path. Recheck the silhouette and margins after reframing. A designed foreground wipe needs a visible entry and exit clear of the essential action.
- **Geometry.** Build bending paths from a shared centerline. Sample the local tangent, offset each edge along its normal and join consecutive cross-sections with triangles. Preserve width, spacing and common edges. Orient ties and supports from that same curve. Examine fast bends for gaps, intersecting pieces, sharp shading changes and texture crawl.
- **Weight and attachments.** Use two support points to orient a rigid body. Keep following sections connected at the preceding hitch or joint. Maintain contact until the intentional departure. Match position, speed, angle, deformation and attached parts on the new side view. Keep the bent shape through the cut.
- **Effects.** Emit sparks at their physical origin, let them fade at the end of their own lifetimes and taper old smoke as new smoke develops. Avoid a whole particle system resetting on a single frame. Keep effects subordinate to the contact and time sound to the actual event.
- **Editing.** The side view begins at frame 1888, after the viewer has seen the bend. A clean cut keeps the engine from appearing twice. Preserve the later reaction, narration and audio tail.

## Camera, focus and edits with the 3.4 tools

When a film uses camera tracks, focus pulls or dissolves from the [shot staging guide](../assets/three/STAGING.md), add these checks.

**Move and landing.** Check the path, aim, field of view and roll together. A single smooth move can carry several poses. If a reversal loses the subject, try an insert. Check extremities as well as centres. A foreground crossing should have a clear entry and exit. Watch the focal plane during the crossing and after the camera settles.

**Edit and payoff.** Put a frame marker on the actual phrase onset and another at the centre of the edit. Listen to the relationship between the two. Check every planned edit for lost contact or doubled silhouettes. Hold a matched angle for the proof. Return to the clue after the result and watch through the final syllable.

## Practical checks for every production

1. Use the [starter's review controls](../assets/three/README.md#motion-and-contact) during planning. Mark uninterrupted moves with `continuous`. Use a small detailed `still` region where a fixed background is expected. Mark normal cuts separately. Include fast moves, overlaps, deforming surfaces, close passes, releases, transitions and the last action through its recovery. A change of caption alone is no reason for a camera cut.
2. Use absolute frame time and deterministic seeds. Evaluate moving transforms before projection. Check hand contacts and trace lines of sight against likely blockers. Include the extremities of large props. Inspect consecutive frames, direct seeks and reverse scrubbing. An unwanted switch that lasts a single frame can disappear in widely spaced thumbnails.
3. Review the actual master and the smaller delivery. Start muted, then play at speed with sound. Slow down suspect sections. Check full-resolution detail and phone-size readability. Inspect the start, interior and exit of **each** edit, even when no warning appeared. Look for visible jumps in direction, size, speed, lighting and ownership. Check the final reaction and last syllable. Separate technical results from any playback or listening checks that were unavailable.
4. Read the report and the numbered strips. Check every flag with neighboring frames. An abrupt passenger bounce at frame 898 and the change to a May calendar around frames 1085–1086 were intentional. Log the reason a change is acceptable for that specific edit. Never suppress those frame numbers globally. A low average difference across an entire sequence can conceal a single bad cut.
5. When an issue is found, fix its cause, render again and repeat the same checks on both exports. Keep a short per-export record of file name or hash, interval, visible issue, change, result, remaining limitations and evidence. A clean automatic report alone cannot certify smooth playback.

## Revising a delivered film

Identify the exact revision the user saw. Decode its MP4 and compare it with the editable source. Convert timestamps using that film's frame rate. In the 30 fps example, 1:00 through the frame at 1:02 means frames 1800–1860 inclusive. The equivalent plan interval is `[1800,1861)`. Expand to the complete move and adjacent shots for review. Keep prior problem ranges in the review list.

Save the original. Make the smallest coherent change in a separate revision and keep the approved audio, captions, duration and unaffected shots. Include any dependent transition frames in the render. Reuse verified frames only with identical dimensions, font, caption settings, color handling and source outside the edit. Use fresh output names. Check the full frame clock and compare decoded audio to the approved mix. Compare before and after at matching times. See the [starter commands](../assets/three/README.md#checking-a-revision) for older projects.

For a timestamp report, offer a short excerpt with context alongside the corrected film. Include a compact fast-start copy and full-quality file. Keep earlier links accessible when possible. If a direct file link fails, offer a private authenticated preview when available. Use a fresh playback URL for each revision, a jump button for the reported moment and named downloads. Test byte ranges and verify the downloaded files against the local exports. Keep source takes, unrelated workspace files and credentials out of the preview. Publish externally only at the user's request.

## Recheck before the next production

An in-frame subject can disappear behind the landscape in the final few frames before an edit. Test the center and the important edges against solid terrain and props through the last required frame. Check both sides of each cut. In the new Three.js starter declare `review[].sightlines` and run [preflight](../assets/three/README.md#preflight-and-step-9). It checks returned guards. It cannot see unregistered geometry or replace decoded playback review.

Preserve the original alert, adjacent frames, exact file digest and a reason for each decision in [Step 9](step8.md). Recheck any previous fix when its asset, camera, clock or adjacent transition changes. Reopen on a playback or access report even when local decoding passed.
