import { checkGestures, gestureWarnings } from './gestures.js'
import { checkProof } from './proof.js'
import { checkWorld } from './worldplan.js'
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
  ok(Array.isArray(phrases), 'Supply phrases, or [] for silent work')
  const used = new Set()
  for (let [i, sc] of scenes.entries()) {
    let end = scenes[i + 1]?.cut ?? n
    ok(inside(sc.cut) && inside(end) && end - sc.cut >= 2, 'Invalid cut ' + i)
    ok(
      ['cut', 'dissolve'].includes(sc.transitionIn) &&
        (sc.transitionIn === 'cut' || (i > 0 && end - sc.cut >= 7)),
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
