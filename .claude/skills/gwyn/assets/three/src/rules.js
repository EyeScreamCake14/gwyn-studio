import { checkStaging } from './staging.js'
import { checkOptions } from './options.js'
import { checkGestures, gestureWarnings } from './gestures.js'
import { checkProof, captionBounds } from './proof.js'
import { checkWorld } from './worldplan.js'
// A dissolve holds the outgoing shot's last frame over the first transitionFrames frames of the new shot.
// Six is the house length, so a plan without the field renders exactly as before.
export const DISSOLVE_FRAMES = 6
export const dissolveLength = (sc) =>
  sc?.transitionIn === 'dissolve' ? (sc.transitionFrames ?? DISSOLVE_FRAMES) : 0
// Opacity of the held frame d frames after the cut. At 6 frames this equals world.js 1 - s(0, 6, d + 0.85).
export const dissolveAlpha = (d, n = DISSOLVE_FRAMES, curve) => {
  if (!(d >= 0 && d < n)) return 0
  if (curve === 'linear') return Math.max(0, 1 - (d + 1) / (n + 1))
  const x = Math.min(1, Math.max(0, (d + 0.85) / n))
  return 1 - x * x * (3 - 2 * x)
}
// Opt-in ("editOnsets": true): an edit reads best when its centre lands 4–6 frames after a phrase onset.
// A hard cut's centre is its cut frame; a dissolve's is the middle of its blended frames, cut + (n - 1) / 2.
export const ONSET_LEAD = [4, 6]
export function editWarnings(plan) {
  if (plan?.editOnsets !== true) return []
  const onsets = (plan.phrases ?? []).map((p) => p.start),
    [lo, hi] = ONSET_LEAD,
    edits = [
      ...plan.scenes.slice(1).map((sc) => ({
        shot: sc.shot,
        kind: sc.transitionIn === 'dissolve' ? 'dissolve' : 'cut',
        centre: sc.cut + Math.max(0, dissolveLength(sc) - 1) / 2,
      })),
      ...(plan.internalCuts ?? []).map((cut) => ({
        shot: plan.scenes.findLast((sc) => sc.cut <= cut)?.shot,
        kind: 'internal cut',
        centre: cut,
      })),
    ].sort((a, b) => a.centre - b.centre)
  if (!edits.length) return []
  if (!onsets.length) return [{ reason: 'editOnsets is on but there are no phrases to time edits against' }]
  return edits.flatMap((e) => {
    if (onsets.some((p) => e.centre - p >= lo && e.centre - p <= hi)) return []
    const before = onsets.filter((p) => p <= e.centre).at(-1),
      lead = before === undefined ? null : e.centre - before
    return [
      {
        ...e,
        onset: before ?? null,
        lead,
        reason:
          e.shot +
          ' · ' +
          e.kind +
          ' centred at frame ' +
          e.centre +
          (lead === null
            ? ' comes before the first phrase onset'
            : ' is ' + lead + ' f after the phrase onset at ' + before) +
          '; aim for ' +
          lo +
          '–' +
          hi +
          ' f after an onset',
      },
    ]
  })
}
export function validate(plan, keys) {
  const { title, scenes, phrases, durationInFrames: n, fps } = plan
  const ok = (b, msg) => {
    if (!b) throw Error(msg)
  }
  const nonempty = (x) => typeof x === 'string' && x.trim().length > 0
  const inside = (x) => Number.isSafeInteger(x) && x >= 0 && x <= n
  ok(
    nonempty(title) && fps === 30 && Number.isSafeInteger(n) && n >= 2,
    'Expected title, 30 fps and integer durationInFrames',
  )
  ok(scenes?.[0]?.cut === 0, 'Start at zero')
  checkOptions(plan)
  checkStaging(plan)
  ok(Array.isArray(phrases), 'Supply phrases, or [] for silent work')
  if (plan.editOnsets !== undefined) ok(typeof plan.editOnsets === 'boolean', 'editOnsets must be a boolean')
  const used = new Set()
  for (let [i, sc] of scenes.entries()) {
    let end = scenes[i + 1]?.cut ?? n
    ok(inside(sc.cut) && inside(end) && end - sc.cut >= 2, 'Invalid cut ' + i)
    if (sc.transitionFrames !== undefined)
      ok(
        sc.transitionIn === 'dissolve' &&
          Number.isInteger(sc.transitionFrames) &&
          sc.transitionFrames >= 2 &&
          sc.transitionFrames <= 15,
        sc.shot + ': transitionFrames needs transitionIn "dissolve" and a whole number from 2 to 15',
      )
    ok(
      ['cut', 'dissolve'].includes(sc.transitionIn) &&
        (sc.transitionIn === 'cut' || (i > 0 && end - sc.cut >= dissolveLength(sc) + 1)),
      'Invalid transition ' + i,
    )
    ok(keys.includes(sc.shot) && !used.has(sc.shot), 'Missing or duplicate shot ' + sc.shot)
    used.add(sc.shot)
    for (const k of ['camera', 'action', 'sound', 'verify']) ok(nonempty(sc[k]), sc.shot + ' needs ' + k)
    if (sc.captionY !== undefined) ok(sc.captionY >= 60 && sc.captionY <= 868, 'Unsafe dock')
  }
  let last = 0
  for (let p of phrases) {
    ok(
      inside(p.start) && inside(p.end) && p.start >= last && p.end > p.start && nonempty(p.text),
      'Invalid or overlapping caption',
    )
    if (p.y !== undefined) ok(p.y >= 60 && p.y <= 868, 'Unsafe caption')
    last = p.end
  }
  checkProof(plan)
  checkWorld(plan)
  const cuts = new Set(scenes.map((sc) => sc.cut))
  for (const cut of plan.internalCuts ?? []) {
    ok(inside(cut) && cut > 0 && cut < n && !cuts.has(cut), 'Invalid or duplicate internal cut')
    cuts.add(cut)
  }
  checkGestures(plan, cuts)
  for (let r of plan.review ?? []) {
    ok(inside(r.start) && inside(r.end) && r.start < r.end, 'Invalid review interval')
    if (r.sightlines !== undefined) {
      ok(
        Array.isArray(r.sightlines) && r.sightlines.length > 0 && r.sightlines.every(nonempty),
        'Expected required sightline names',
      )
    }
    if (r.continuous !== undefined) {
      ok(typeof r.continuous === 'boolean', 'continuous must be a boolean')
      if (r.continuous)
        for (const cut of cuts) ok(cut <= r.start || cut >= r.end, 'Cut inside continuous action at ' + cut)
    }
    if (r.still !== undefined) {
      const b = r.still?.box
      ok(
        Array.isArray(b) &&
          b.length === 4 &&
          b.every(Number.isFinite) &&
          b[0] >= 0 &&
          b[1] >= 0 &&
          b[0] < b[2] &&
          b[1] < b[3] &&
          b[2] <= 1 &&
          b[3] <= 1,
        'Invalid still background box',
      )
      ok(
        r.end - r.start >= 2 &&
          (r.still.maxDelta === undefined || (Number.isFinite(r.still.maxDelta) && r.still.maxDelta > 0)),
        'Check still interval and threshold',
      )
    }
  }
}
export function framing(guards) {
  if (!Array.isArray(guards) || !guards.length) return [{ name: 'No subject guard supplied' }]
  return guards.filter(
    ({ name, x, y, z, r = 0, margin = 12, occludedBy, gap, tolerance }) =>
      !name ||
      !!occludedBy ||
      ((gap !== undefined || tolerance !== undefined) &&
        (!Number.isFinite(gap) ||
          !Number.isFinite(tolerance) ||
          gap < 0 ||
          tolerance < 0 ||
          gap > tolerance)) ||
      ![x, y, z, r, margin].every(Number.isFinite) ||
      z < -1 ||
      z > 1 ||
      r < 0 ||
      margin < 0 ||
      x - r < margin ||
      x + r > 540 - margin ||
      y - r < margin ||
      y + r > 960 - margin,
  )
}

// Require actual occlusion tests throughout a declared visibility interval.
// A projected point alone can be on screen while completely hidden by scenery.
export function frameWarnings(guards, plan, frame) {
  // Overlays are 2D boxes, not 3D subjects: overlayWarnings checks them.
  if (Array.isArray(guards)) guards = guards.filter((g) => !g?.overlay)
  const issues = framing(guards)
  issues.push(...gestureWarnings(guards, plan, frame))
  for (const zone of plan.review ?? []) {
    if (frame < zone.start || frame >= zone.end) continue
    for (const name of zone.sightlines ?? []) {
      if (!Array.isArray(guards) || !guards.some((g) => g.name === name && g.blockersTested > 0)) {
        issues.push({ name, reason: 'Required sightline missing or no visible blocker meshes tested' })
      }
    }
  }
  return issues
}

// ---------- Overlays: cards, badges, labels and insets drawn over the frame ----------
// A shot returns each drawn overlay next to its guards as { name, overlay: true, x, y, w, h },
// centred, in the 540 x 960 virtual frame, with the same numbers it draws with.
// Optional allow: [names] lists subjects the overlay may cover on purpose.
// The caption box matches ink.js subtitle(): proof films use captionBounds, others the scene's captionY.
export function captionBox(plan, frame, width) {
  const q = plan.captions !== false && (plan.phrases ?? []).find((v) => frame >= v.start && frame < v.end)
  if (!q) return null
  if (plan.proof) return captionBounds(q, width)
  const scene = (plan.scenes ?? []).findLast((x) => x.cut <= frame)
  return { x: 270, y: q.y ?? scene?.captionY ?? 695, half: Math.min(Number.isFinite(width) ? width : 479, 479) * 0.5 + 8, height: 26 }
}
// box: the caption box as the renderer lays it out, when known (styled captions). Otherwise it is computed.
export function overlayWarnings(guards, plan, frame, captionWidth, box) {
  const list = Array.isArray(guards) ? guards : []
  const boxes = list.filter((g) => g?.overlay),
    subjects = list.filter((g) => !g?.overlay && [g?.x, g?.y, g?.r].every(Number.isFinite) && g.r > 0 && !g.occludedBy)
  const issues = [],
    cap = box ?? captionBox(plan, frame, captionWidth)
  const hit = (a, b, ax, ay, bx, by) => Math.abs(a.x - b.x) < ax + bx && Math.abs(a.y - b.y) < ay + by
  const valid = boxes.filter((o) => {
    const ok = [o.x, o.y, o.w, o.h].every(Number.isFinite) && o.w > 0 && o.h > 0
    if (!ok) issues.push({ name: o.name, reason: 'overlay size or position missing' })
    return ok
  })
  valid.forEach((o, i) => {
    const hw = o.w / 2,
      hh = o.h / 2
    if (o.x - hw < 12 || o.x + hw > 528 || o.y - hh < 12 || o.y + hh > 948) issues.push({ name: o.name, reason: 'overlay leaves the frame' })
    if (cap && hit(o, cap, hw, hh, cap.half, cap.height)) issues.push({ name: o.name, reason: 'overlay covers the caption' })
    for (const g of subjects) {
      if (o.allow?.includes(g.name)) continue
      const dx = Math.max(Math.abs(o.x - g.x) - hw, 0),
        dy = Math.max(Math.abs(o.y - g.y) - hh, 0)
      if (dx * dx + dy * dy < g.r * g.r) issues.push({ name: o.name, reason: 'overlay covers ' + g.name })
    }
    for (const p of valid.slice(i + 1)) if (hit(o, p, hw, hh, p.w / 2, p.h / 2)) issues.push({ name: p.name, reason: 'overlay overlaps ' + o.name })
  })
  return issues
}
