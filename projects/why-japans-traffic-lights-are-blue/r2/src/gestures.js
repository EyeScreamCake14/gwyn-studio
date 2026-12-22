import { defaults } from './hand2d.js'
export function handStyle(palette = {}) {
  const paint = { ...defaults, ...palette }
  return JSON.stringify(['ink', ...Object.keys(defaults).map((k) => paint[k])])
}
// All visible landmarks use 540 × 960 picture coordinates. Bone lengths and
// sockets use a single rig space, independent of camera zoom and foreshortening.
const finite = Number.isFinite
const label = (s) => typeof s === 'string' && !!s.trim()
const vector = (v, n) => Array.isArray(v) && v.length === n && v.every(finite)
const xy = (a) => vector(a, 2)
const gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
const validRange = (r, a, b) =>
  Array.isArray(r) && r.length === 2 && r.every(Number.isSafeInteger) && a <= r[0] && r[0] < r[1] && r[1] <= b
export const gestureZones = (plan) => (plan.review ?? []).filter((r) => r.gesture !== undefined)
export function checkGestures(plan, cuts) {
  const seen = []
  for (const { start, end, gesture: g } of gestureZones(plan)) {
    const need = (test, why) => {
      if (!test) throw Error('Hand review at ' + start + ' — ' + why)
    }
    need(label(g?.id) && ['point', 'press', 'grip', 'pose'].includes(g.kind), 'supply id and kind')
    if (g.kind !== 'pose') need(label(g.target) && g.target !== g.id, 'name a separate target')
    need(
      g.kind === 'pose' ? g.active === undefined : validRange(g.active, start, end),
      'active [start,end) must be inside this review',
    )
    need(![...cuts].some((f) => f > start && f < end), 'split the gesture review at cuts')
    need(!seen.some((r) => r.id === g.id && start < r.end && r.start < end), 'overlapping checks for ' + g.id)
    for (let [key, limit] of Object.entries({
      maxWrist: 90,
      maxStep: 1102,
      minGap: 540,
      maxMiss: 540,
      maxDrift: 1,
      lengthTolerance: 0.5,
    })) {
      if (g[key] !== undefined) need(finite(g[key]) && g[key] >= 0 && g[key] <= limit, 'invalid ' + key)
    }
    if (g.insert !== undefined) need(typeof g.insert === 'boolean', 'insert must be boolean')
    seen.push({ id: g.id, start, end })
  }
}
function distanceToSegment(p, a, b) {
  const x = b[0] - a[0],
    y = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)))
  return gap(p, [a[0] + t * x, a[1] + t * y])
}
// For a custom rig, supply independent bind lengths and the live socket on
// the torso, not the current measured arm lengths or the moving shoulder.
export function handGuard(id, pose, options = {}) {
  const { shoulder, elbow, wrist, tip, angle, open, index3D } = pose
  const { project = (p) => p, anchor, arm, digits, face, sleeve = 0, radius = 5, z = 0 } = options
  const [x, y] = project(tip)
  const measured = Array.isArray(index3D) && index3D.length === 4 && index3D.every((v) => vector(v, 3))
  const heading = measured
    ? [0, 1].map((k) => index3D[3][k] - index3D[2][k])
    : [Math.cos(angle), Math.sin(angle)]
  return {
    name: id,
    x,
    y,
    z,
    r: radius,
    hand: {
      style: handStyle(options.palette),
      shoulder,
      elbow,
      wrist,
      angle,
      open,
      index3D,
      anchor,
      arm,
      digits,
      face,
      sleeve,
      points: [shoulder, elbow, wrist, tip].map((v) => project(v).slice(0, 2)),
      direction: project(tip.map((v, k) => v + heading[k])).slice(0, 2),
    },
  }
}
// For a close-up of a 3D insert. Derive contact from actual surface landmarks.
// project(x,y,z) returns screen coordinates and projected depth.
export function insertGuard(id, { tip, pad, axis, style }, project, { socket, tolerance, radius = 6 } = {}) {
  const vec = (p) => (p?.isVector3 ? p.toArray() : p)
  const t = vec(tip),
    a = vec(axis),
    p = vec(pad)
  if (![t, a, p].every((v) => vector(v, 3)) || Math.hypot(...a) < 1e-7) throw Error('Invalid hand landmarks')
  const [x, y, z] = project(...t),
    other = project(...t.map((v, i) => v + a[i] * 0.01))
  const guard = {
    name: id,
    x,
    y,
    z,
    r: radius,
    hand: { insert: true, style: style ?? 'mesh', direction: other.slice(0, 2), points: [[x, y]], open: 1 },
  }
  if (socket !== undefined) {
    if (!vector(vec(socket), 3)) throw Error('Missing contact socket')
    guard.gap = gap(p, vec(socket))
    guard.tolerance = tolerance
  }
  return guard
}
function body(h, g, warn) {
  const { shoulder: s, elbow: e, wrist: w, anchor, arm, digits, index3D: j, face, sleeve } = h
  if (![s, e, w, anchor].every(xy) || !finite(h.angle) || !vector(arm, 2) || !arm.every((v) => v > 0)) {
    warn('missing shoulder socket, joints, wrist angle or bind lengths')
    return
  }
  const len = arm[0] + arm[1],
    tol = g.lengthTolerance ?? 0.04
  if (gap(s, anchor) > (g.maxDrift ?? 0.08) * len) warn('shoulder slipped off socket')
  if ([gap(s, e), gap(e, w)].some((d, i) => Math.abs(d / arm[i] - 1) > tol)) warn('changing arm length')
  const bend = h.angle - Math.atan2(w[1] - e[1], w[0] - e[0])
  const degrees = (Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend))) * 180) / Math.PI
  if (degrees > (g.maxWrist ?? 25) + 1e-6) warn('wrist bend ' + degrees.toFixed(1) + ' degrees')
  if (!vector(face, 3) || face[2] <= 0 || !finite(sleeve) || sleeve < 0)
    warn('missing face clearance geometry')
  else if (
    Math.min(distanceToSegment(face.slice(0, 2), s, e), distanceToSegment(face.slice(0, 2), e, w)) <
    face[2] + sleeve
  )
    warn('sleeve crosses face')
  if (
    !Array.isArray(j) ||
    j.length !== 4 ||
    !j.every((p) => vector(p, 3)) ||
    !vector(digits, 3) ||
    !digits.every((v) => v > 0)
  ) {
    warn('missing three index segments and bind lengths')
  } else if (digits.some((d, i) => Math.abs(gap(j[i], j[i + 1]) / d - 1) > tol))
    warn('stretching index finger')
}
export function gestureWarnings(guards, plan, frame) {
  const issues = [],
    group = gestureZones(plan).filter((r) => r.start <= frame && frame < r.end)
  const list = Array.isArray(guards) ? guards : []
  for (const guard of list)
    if (guard.hand && !group.some((r) => r.gesture.id === guard.name))
      issues.push({ name: guard.name, reason: 'visible hand has no gesture review at this frame' })
  for (const { gesture: g } of group) {
    const warn = (reason) => issues.push({ name: g.id, reason })
    const matches = list.filter((v) => v.name === g.id)
    const v = matches[0],
      h = v?.hand
    if (matches.length !== 1 || !h) {
      warn('missing or duplicate hand guard')
      continue
    }
    if (!!g.insert !== !!h.insert) {
      warn('unexpected full arm or insert')
      continue
    }
    if (!label(h.style)) warn('missing hand appearance')
    if (!h.insert) body(h, g, warn)
    if (h.aimedAt !== undefined && g.kind === 'point' && h.aimedAt !== g.target)
      warn('pointAt differs from the reviewed target')
    if (!finite(h.open) || h.open < 0 || h.open > 1) warn('invalid finger curl')
    if (
      !Array.isArray(h.points) ||
      h.points.length !== (h.insert ? 1 : 4) ||
      !h.points.every(xy) ||
      !xy(h.direction)
    ) {
      warn('missing projected joints')
      continue
    }
    for (const [x, y] of h.points)
      if (x < 0 || x > 540 || y < 0 || y > 960) {
        warn('clipped arm or wrist')
        break
      }
    if (g.kind === 'pose') continue
    const targets = list.filter((v) => v.name === g.target)
    const target = targets[0]
    if (
      targets.length !== 1 ||
      target.visible !== true ||
      target.occludedBy ||
      ![target.x, target.y, target.r].every(finite) ||
      target.r <= 0
    ) {
      warn('target missing, hidden or missing visible bounds')
      continue
    }
    if (frame < g.active[0] || frame >= g.active[1]) continue
    if (g.kind === 'point') {
      const dx = target.x - v.x,
        dy = target.y - v.y
      const ux = h.direction[0] - v.x,
        uy = h.direction[1] - v.y
      const len = Math.hypot(ux, uy)
      if (h.open < 0.95) warn('index still curled during point')
      if (
        len < 1e-5 ||
        ux * dx + uy * dy <= 0 ||
        Math.abs(dx * uy - dy * ux) > len * Math.min(target.r, g.maxMiss ?? target.r)
      )
        warn('finger ray misses target')
      if (Math.hypot(dx, dy) < target.r + v.r + (g.minGap ?? 3)) warn('finger covers target')
    } else if (
      !finite(v.gap) ||
      !finite(v.tolerance) ||
      v.tolerance < 0 ||
      v.gap < 0 ||
      v.gap > v.tolerance
    ) {
      warn('missing or broken ' + g.kind + ' contact')
    }
  }
  return issues
}
export function gestureSamples(guards, plan, f) {
  return gestureZones(plan)
    .filter((r) => f >= r.start && f < r.end)
    .flatMap(({ gesture: g, start }) => {
      const v = guards.find((x) => x.name === g.id && x.hand),
        target = guards.find((x) => x.name === g.target)
      if (!v) return []
      return [
        {
          id: g.id,
          style: v.hand.style,
          start,
          shot: plan.scenes?.findLast((s) => s.cut <= f)?.cut,
          f,
          tip: [v.x, v.y],
          points: v.hand.points,
          target: target ? [target.x, target.y, target.r] : null,
          maxStep: g.maxStep ?? 54,
        },
      ]
    })
}
// Only compare adjacent output frames within one take. Scrubbing and deliberate cuts reset continuity.
export function stepWarnings(samples) {
  const last = new Map(),
    styles = new Map(),
    out = []
  for (const row of samples) {
    const prev = last.get(row.id)
    if (!styles.has(row.id)) styles.set(row.id, row.style)
    if (row.style !== styles.get(row.id) && row.style !== prev?.style)
      out.push({ frame: row.f, name: row.id, reason: 'hand renderer or palette changed across shots' })
    if (
      prev &&
      row.f === prev.f + 1 &&
      (row.shot ?? row.start) === (prev.shot ?? prev.start) &&
      row.points.length === prev.points.length &&
      row.points.some((p, i) => gap(p, prev.points[i]) > row.maxStep)
    ) {
      out.push({ frame: row.f, name: row.id, reason: 'arm or fingertip jumps between adjacent frames' })
    }
    last.set(row.id, row)
  }
  return out
}
