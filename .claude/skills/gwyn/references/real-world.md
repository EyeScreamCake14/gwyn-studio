# Real maps and real models

Use these defaults in factual stories and whenever an actual place is introduced. Preserve the requested scope, narration, format and approved work. Keep fictional characters and invented worlds distinct from documented details.

## Before the storyboard

1. List real places in first-mention order. Identify each location at the right scale, from the country or region to the named station, site or path. Check names, coordinates, direction of travel and relevant date. Separate a destination city from its station.
2. List the story's identifiable real subjects, including vehicles, structures, landmarks, devices and species. Record the actual version, era and role of each, with sources and the shots that depend on it. Give old and new designs separate identifiers. A user correction replaces only the role it addresses. Retain older references for history.
3. Inspect the references themselves. Prefer approved supplied assets, operator or museum records, surveys, technical drawings, official geographic data, dated photos and field guides. Check a second source when the identity or an important dimension is ambiguous. Confirm reuse rights for imported assets. A photograph can guide an original reconstruction without reproducing the photo or its watermark.
4. Resolve conflicts before committing the design. Point out a discrepancy between a photo and the account. Seek better evidence and use the latest applicable correction. Identify an explicitly requested fictional adaptation as such. When evidence runs out, keep the view to supported details, state the limitation and avoid inventing specifics. Ask only if the choice still materially affects the story.

## Map at the introduction

- Time a real locator to the first mention of a place. It can be an inset during action. A route shot can introduce several places together. Use an overview and detail if one scale cannot show both. Leave time to read at phone size.
- Use a licensed map or trace actual vector geometry. Project coastlines, stations, markers and routes through one coordinate transform per view. Check axis order and projection. Anchor labels to their locations through zooms. Use surveyed or operator route geometry for track or road journeys. With endpoints only, show pins or a clearly identified schematic connection. Never invent a coastline, station, path or tunnel location.
- Verify the historical geography. When using a newer dataset for context, check that the relevant corridor matches the story and disclose its date. Avoid implying present-day stops or boundaries existed then. Credit the provider, identify adaptations and retain the source URL, release and reuse terms in the project.
- Preview the first, moving and final map frames. Check pins against the original coordinates, route direction against the read, label collisions, caption clearance and legibility. Keep text-free deliverables text-free and preserve required credits in an appropriate permitted form.

## The real subject in every shot

- Prefer a verified, properly licensed 3D asset of the correct variant when available. Otherwise build the real subject from inspected references and measured dimensions. For classic 2D, base the drawn views on the same model and references. Record whether the result is imported, reconstructed or schematic. Use stylized lighting and expressive acting while keeping the identity readable.
- Check silhouette, cross-section, scale, distinguishing paint and markings, functional parts, running gear or anatomy and how the subject moves. Match a reference angle, then check the front, profile, three-quarter view and motion. Use one canonical asset per version across shots, inserts, comparisons, thumbnails and final reveals. Do not rely on a name or paint change to distinguish two different shapes.
- Use a source-backed setting when the real site matters. Clearly separate a hypothetical test, illustrative family, composite scene or simplified chart from a documented event. Keep a hypothetical speed or measurement from looking like an operating claim.
- In a revision, track every dependent scene, including diagram assets, viewer, model exports and plan. Compare unchanged shots at the same frame. Repeat the normal [motion review](motion-review.md) on both exports. Report material uncertainty, sources, changes and any unperformed checks.

## Project record

A short table in the plan is enough. Record role, real name, date or variant, evidence and rights, geometry or file, visible identifying cues, shot IDs and verification results. For a larger project, save the same information as a separate JSON file. Run the optional [reference checker](../scripts/check-references.mjs) with Node and paths to that file and the Three.js timing JSON. It checks coverage and fields. Inspect sources and pictures separately.

Example for the kingfisher story. A Japan locator leads into an actual Sanyō Shinkansen alignment from Shin-Osaka to Hakata. The earlier round-nose example and the silver JR West 500 Series have separate model identities. The 500 Series uses the documented 15 m nose and the supplied dark canopy, swept lamps and blue top panel. A similar white maglev would change the physical design. Do not transfer those specific subjects into unrelated episodes.

Run `node <skill>/scripts/check-references.mjs references.json assets/timing.json`. The optional file contains arrays named `maps` and `models`. Use an empty array for a category that does not apply. Each record has string fields `id`, `subject`, `period`, `asset`, `rights`, `details`, `verification`, and nonempty string arrays `sources` and `shots`. Maps also have an `intro` shot and `anchors` as longitude, latitude pairs. Models have a `method` of `imported`, `reconstructed` or `schematic`. The checker cannot detect an entirely omitted subject, confirm coordinate order in all cases or establish historical accuracy.

For a revision that replaces a reference, add an optional `referenceIds` array to each dependent timing scene. Check the intended list against the manifest in both directions before modeling and after edits. Remove retired IDs from active records and archive them with the previous revision. Run the reference checker. It can catch a stale ID, an omitted dependency, or an introduction assigned to a later shot. Visually confirm identity and geography even when the lists agree.
