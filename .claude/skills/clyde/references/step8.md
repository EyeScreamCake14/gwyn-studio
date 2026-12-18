# Step 9 · Post-production analysis, continuous learning and self-improvement

For a visible gesture, log its hand and target, risky frame ranges, joint or contact warnings and the decoded wide-to-close comparison for each delivered encode. Inspect approach through release, including the thumb side, silhouette, outline, cuff, gaze and actual target. Record tested fixes and limits per [Hands, props and pointing](../assets/three/HANDS.md). The image sheets remain manual evidence. Automated results alone do not resolve visual feedback.

Run this step automatically after the final verification of every film or revision, before the delivery reply. The agent owns the review, corrections, learning, release and report. Both starter workflows identify evidence for Step 9. A local script cannot observe later chat, establish a root cause, judge creative intent or grant itself permission to install. Resume on relevant feedback at the next interaction, even for the same file. Do not wait for a separate learning request.

### Capture usage during production

At film kickoff, run `node <skill>/scripts/step8.mjs clock START.json` with a fresh project path. At the end of Step 8 run `node <skill>/scripts/step8.mjs clock START.json ELAPSED.json`. Copy the resulting object into `usage.time`. This measures elapsed seconds, including waits. Record the actual scope and method. Use a separate clock and a distinct scope for a revision or a partial job. Never time a reopened delivery check as a full film.

Use `usage.tokens` only when actual usage counters for this production are available. Store `value` (integer total), `scope`, `method` (model, token accounting and cache policy) and `source` (safe log reference). Use one consistent definition such as total input and output tokens, including retries. Avoid double counting cached input or reasoning already included in a total. No estimates from characters, duration, context size, frame counts or billing. Leave missing readings null. Never store credentials or raw prompts.

## 1. Reconstruct the cycle

Retrieve only relevant local production records. Identify the episode and exact cut, camera plan, actual take, feedback, latest reference for each role, render logs, delivery reports and previous fixes. Compare them with the user's intent. Preserve earlier files. Record strengths, repeated work, failures, delay, costly passes and what could have been caught sooner. Use measured costs when available. Leave missing evidence explicit. Never infer a preference from silence.

| Area and record category | Questions to resolve |
|---|---|
| Storytelling and research · story | Did the hook, factual mechanism, complication, callback and pacing work? Distinguish historical events from illustrative action. |
| Scriptwriting and emotional narration · voice | Which cues carried the emotion? Did the take change duration? Preserve the spoken text, pauses and approved speed. |
| Visual accuracy and references · references | Check the current source, variant, period, permissions, map geometry, label order and every introduction. |
| 3D modeling and assets · models | Check silhouette, proportions, identifying details, scale, clipping, material depth, recurring models, costumes and prop ownership. |
| Animation and physics · animation | Inspect contacts, grips, release, inertia, ground penetration, deforming meshes and particle resets. |
| Camera direction · camera | Check the lens path, clipping planes, blockers, horizon, important edges and last visible frame before each edit. |
| Transitions and continuity · continuity | Check jumps across planned cuts, direction, double images, state changes, occlusion, dissolve handles and the last reaction. |
| Audio and sound design · sound | Check captions against the read, effects against contact, dialogue clarity, mix, peaks, timing and tail. |
| Rendering and performance · render | Inspect failed renders, wasted passes, dependency changes, frame clocks, compression differences and reliable reuse opportunities. |
| Quality assurance and delivery · delivery | Check both copies, actual file links, viewer, seeking and access issues. Distinguish local decode from successful access on the recipient's device. |

## 2. Resolve feedback and check the result

For each problem keep a stable ID, the user's observation or other origin, time and shot, affected revision, evidence, cause and confidence, missed detection, correction, result and earliest preventive test. Separate a reported symptom from a demonstrated cause. A suspected cause stays provisional. Give open findings a next check. Never label an inaccessible download resolved solely because it decodes locally. When a device cannot open a chat attachment, offer a verified private browser download and a ZIP containing the unchanged movie if available. Check ranges and a complete downloaded copy against the original. Keep recipient access open until confirmed.

Convert the user's timestamp using the current cut's clock. Inspect consecutive frames with context, including the last approach frame and the next cut. Check original and final outputs, with and without sound where possible. Classify alerts individually, including deliberate pauses or transitions. Preserve the exact warning and reason. Follow [motion review](motion-review.md) for repairs. Fix confirmed problems within scope and rerun affected tests through final export. If files change, retain their original evidence and reopen against the new files. A fix requires an actual recheck. Record limitations of sampled review or missing playback.

## 3. Record local evidence

Use [step8.mjs](../scripts/step8.mjs) with Node 22+ from the project. Keep a private review directory per episode outside the distributable skill. Set S to the installed helper. Use unique revision names. In a portrait project pass both movie/report pairs. In a classic project pass the single full-resolution MP4 and its review.json instead. For older or custom pipelines lacking compatible reports, run available verification and apply the same fields manually. Do not invent a report or force a format conversion.

```sh
S="$HOME/.agents/skills/clyde/scripts/step8.mjs"
mkdir -p review/learning
node "$S" begin review/learning/r1.json "Episode name" film.mp4 review/film/report.json mobile.mp4 review/mobile/report.json
# The agent fills the episode record after inspection, then validates it.
node "$S" finish review/learning/r1.json review/learning/r1.md
# Later feedback about the same files creates a separate linked review.
node "$S" reopen review/learning/r1.json review/learning/r2.json "Reported issue and time"
```

Append all new MP4/report pairs after the feedback argument when the cut changes. Keep prior reports and movies accessible. Preserve previous review files unchanged. The helper verifies file hashes, checks common timing and portrait audio, carries a link to the prior record and resets decisions. Fill the generated rechecks list for each prior issue and open alert. Carry still-open problems forward as open issues and retest verified corrections. Do not transfer a previous pass automatically. A report generated by a verifier is an immutable input marked pending. The new Markdown records the actual assessments.

Fill feedback, strengths, efficiency, checks, limits, followUp and release in the JSON. Use concrete text including explicit absences. For each decisions entry, choose intentional or open with neighboring-frame evidence. Correct a genuine defect, then review the corrected files and describe the resolution in issues. Never suppress a frame number globally.

- Each issues row contains id, where, observation, origin (reported, observed or suspected), cause, causeStatus (verified, suspected or unknown), missed, correction, verification, prevention, source and status (verified, intentional or open). Explain what remains unknown in prose. Use an empty list only if there were no findings.
- Each lessons row contains category from the table, scope (episode, candidate or reusable), lesson, evidence and action. Link the issue ID in issue when relevant. For reusable findings include test. Set integrated to true only for a validated change in this release. Successful techniques can have independent evidence.
- Release fields are from, to, change, tests and installation. For a version change also record the actual package, backup and changelog. Document failed experiments and uninstalled candidates accurately. The helper validates structure and consistency. Verify facts, installation and file access independently.

### Count bugs and fixes

Set `bugReview` to an object with `scope` (the definition used), `basis` (classification evidence) and `ids` (one unique confirmed issue ID per bug). For example, `{"scope":"Confirmed production defects","basis":"Reviewed all production findings","ids":["A1"]}`. Group related symptoms of one incident. Keep separate defects distinct and use stable IDs. Exclude speculative causes, creative requests, duplicate alerts and intentional pauses. A confirmed defect may still be open. Count a fix only for a verified correction with a recheck. Document its action under the same ID. Distinguish zero confirmed bugs after review (empty IDs) from unknown classification (null). Keep unresolved user reports visible outside the confirmed totals.

For an earlier 2.7 or older record with no classification, review the original findings and put the supported `bugReview` on the corresponding entry of the new draft’s `baselines` list. For a linked legacy cut use the new draft’s `previous.bugReview`. Preserve the original. Avoid scope changes between episodes. Recheck on reopening.

### Compare with previous videos

Every final and revision gets a **Comparison with previous videos** table in the delivery reply and the saved review. Use the most recent relevant completed **different** film, plus an older one if it adds useful evidence. Select it from reviewed local history by production order and comparable work. Look up the original records behind any search results. A revision of this film is a separate comparison. Keep original records unchanged.

Append `--compare path/to/earlier.json` to **begin** or **reopen** for each selected Step 9 review, after any media pairs. In the draft add one or more rows per film to `comparisons`. The following example shows the fields. Use actual reviewed facts.

```json
[{"baseline":1,"area":"Visibility","before":"Reported after delivery","now":"Caught in preview","result":"improved","reason":"Detected before delivery","from":"A1","to":"B2"}]
```

Number earlier films from 1 in argument order. Use `"revision"` for the linked previous cut. Cite each side with its finding ID or the section key `checks`, `strengths` or `efficiency`. The helper checks record hashes, sources and statuses. The agent verifies that the evidence supports each judgment. Reassess rows on every revision. For older records without JSON, write the same table manually from cited local evidence in the saved note and reply.

| Area | Earlier video | Current video | Assessment | Evidence |
|---|---|---|---|---|
| Relevant quality or process | Title, review and result | Observed result | Verdict and reason | Earlier and current sources |

Always show **Time saved**, **Tokens saved**, **Bugs encountered** and **Verified fixes** inside this table for each earlier film. The helper computes these rows separately from the general comparison rows. Cite prior and current values and the measurement source or IDs. Name the fixes in the reply. Keep the same rows in manual reports. Use elapsed HH:MM:SS and integer token counts. For comparable workloads subtract current usage from previous usage. Show percent relative to a positive baseline. Identify increased use, unchanged use, unavailable readings and incompatible scopes explicitly. Report raw defect counts with open items. A smaller number of fixes alone says nothing about repair quality.

Lead with meaningful gains. Include material regressions and unresolved tradeoffs. Choose `improved`, `maintained`, `regressed`, `not comparable` or `unverified`. Compare the same test, units and scope. Give denominators for rates. Separate detection time from defect frequency and frame reuse from render time. Avoid unsupported percentages, creative scores or claims based only on fewer flags. If no prior film is available, show the baseline row and say what to measure next. Never treat a review as a new film.

## 4. Integrate what generalizes

Compare each lesson with the existing skill, reference guides, tools and local knowledge base. Keep a creative preference or single unexplained symptom with the episode. Retain uncertain patterns as candidates with a way to test them. An explicit standing preference or a verified cause with a repeatable test can justify a general improvement. Consolidate duplicates and edit the earliest relevant control. A lesson already covered can simply point to the existing test. Never append episode logs, asset IDs or private material to the installed skill.

Prefer early checks, short diagnostic previews, tested components and selective re-renders with verified dependencies. Preserve accuracy, story, motion, visual detail, audio, format and originality. Keep full delivery checks. Never lower quality or relax a threshold to hide a problem.

## 5. Validate, release and preserve history

Apply meaningful improvements automatically within the user's authorization and environment permissions. Use a separate staging copy of the active skill and a recoverable verified snapshot. Add a test reproducing the cause or a repeatable visual check, then compare the fix with the old behavior. Run the full available suite and relevant end-to-end checks. Inspect outputs at the previous problem times.

- Run `node --test /path/to/clyde/scripts/*.test.mjs`. Initialize a fresh portrait project and classic `init-examples` project using the staged helpers. Run npm ci and npm run check in each. Include the examples so the transferred tests run.
- In the portrait starter run `python3 motion_test.py`, the demo, preflight, render, master and mobile encodes, verification of each, and viewer build. Compare matching frames, timings, audio and quality against the baseline. Check classic rendering and review output when affected. Retest original assets, narration and any new validation fixtures.
- If a change fails, isolate or revert it in staging, preserve the last working installation, log the failure and retest. Keep verified, independent fixes. A review or failed experiment alone never bumps the version.
- For a meaningful release update SKILL.md, agent metadata and [changelog](../CHANGELOG.md). Explain what changed, why and which checks passed. Package only the skill under one clyde/ root, without caches or project data. Verify the archive, extract and test it, install the validated files, compare to the archive and smoke-test the installed copy. Restore the snapshot if installation fails. Report a blocked install accurately and provide the validated package. Keep previous versions available.

## 6. Save and report

In the local Second Brain vault keep separate episode reviews, feedback, corrections, evidence, open issues, a cumulative lessons index, regression records and version history. Link revisions and update current context following the vault templates and scope checklist. Preserve older notes. Store only reviewed summaries and safe source references. Never store secrets, raw takes or chat dumps. No sharing or sync. If the vault is unavailable, preserve the local reviewed files and report the pending transfer. Use verified relevant lessons on the next project.

Return the requested video first. Show the comparison table above. Summarize findings, corrections requested, causes and uncertainty, verified solutions, lessons, permanent changes, preventive tests, efficiency, unresolved issues, old and new version, validation and install status. Include the installable skill and changelog whenever modified. If no change was warranted, say why the version stayed the same. Report partial checks explicitly.
