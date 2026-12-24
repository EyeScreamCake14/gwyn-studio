// Project real objects after animation and camera shake. The validator also runs
// before npm install, so this module has no dependency on a loaded Three build.
const W = 540,
  H = 960
const finite = Number.isFinite
const label = (s) => typeof s === 'string' && !!s.trim()
const vector = (v, n) => Array.isArray(v) && v.length === n && v.every(finite)
const rect = (r) => vector(r, 4) && r[2] > r[0] && r[3] > r[1]
const record = (x) => x && typeof x === 'object' && !Array.isArray(x)
const width = (b) => b[2] - b[0],
  height = (b) => b[3] - b[1]
const area = (b) => Math.max(0, width(b)) * Math.max(0, height(b))
const center = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const intersection = (a, b) => [
  Math.max(a[0], b[0]),
  Math.max(a[1], b[1]),
  Math.min(a[2], b[2]),
  Math.min(a[3], b[3]),
]
const nearZero = 1e-8
function need(ok, why) {
  if (!ok) throw Error('Composition: ' + why)
}
function keys(o, allowed, path) {
  need(record(o), path + ' must be an object')
  for (const k of Object.keys(o)) need(allowed.includes(k), path + ' unknown option ' + k)
}
function limit(v, name, upper = Infinity) {
  if (v !== undefined) need(finite(v) && v >= 0 && v <= upper, 'invalid ' + name)
}
function named(list, what) {
  need(Array.isArray(list), what + ' must be an array')
  const names = new Set()
  for (const o of list) {
    need(label(o?.id), what + ' requires an id')
    need(!names.has(o.id), 'duplicate ' + what + ' id ' + o.id)
    names.add(o.id)
  }
}
const edges = (n) => (Array.isArray(n) ? n : [n, n, n, n])
export function checkComposition(plan) {
  for (const { start, end, composition: c } of plan.review ?? []) {
    if (c === undefined) continue
    need(
      Number.isSafeInteger(start) &&
        Number.isSafeInteger(end) &&
        start >= 0 &&
        end > start &&
        end <= plan.durationInFrames,
      'invalid review interval',
    )
    keys(c, ['subjects', 'lines', 'horizon'], 'review ' + start)
    named(c.subjects, 'subjects')
    need(c.subjects.length, 'review needs a subject')
    for (const t of c.subjects) {
      keys(
        t,
        ['id', 'box', 'endBox', 'margin', 'maxCenter', 'maxSize', 'minIoU', 'maxCaption', 'landmarks'],
        t.id,
      )
      need(rect(t.box), t.id + ' needs a positive [left,top,right,bottom] box')
      if (t.endBox !== undefined)
        need(rect(t.endBox) && end - start >= 2, t.id + ' needs a valid endBox and two frames')
      if (t.margin !== undefined) {
        const inset = edges(t.margin)
        need(
          vector(inset, 4) &&
            inset.every((x) => x >= 0) &&
            inset[0] + inset[2] < W &&
            inset[1] + inset[3] < H,
          t.id + ' invalid margin',
        )
      }
      for (const k of ['maxCenter', 'maxSize', 'minIoU', 'maxCaption'])
        limit(t[k], t.id + ' ' + k, k === 'minIoU' || k === 'maxCaption' ? 1 : Infinity)
      if (t.landmarks !== undefined) {
        need(record(t.landmarks) && Object.keys(t.landmarks).length, 'landmarks needs named targets')
        for (const [id, l] of Object.entries(t.landmarks)) {
          keys(l, ['at', 'endAt', 'maxError'], id)
          need(label(id) && vector(l.at, 2), 'invalid landmark ' + id)
          if (l.endAt !== undefined) need(vector(l.endAt, 2) && end - start >= 2, 'invalid endAt for ' + id)
          limit(l.maxError, id + ' maxError')
        }
      }
    }
    if (c.lines !== undefined) {
      named(c.lines, 'lines')
      for (const l of c.lines) {
        keys(l, ['id', 'points', 'maxError'], l.id)
        need(
          Array.isArray(l.points) &&
            l.points.length === 2 &&
            l.points.every((p) => vector(p, 2)) &&
            distance(...l.points) > nearZero,
          l.id + ' needs two distinct endpoints',
        )
        limit(l.maxError, l.id + ' maxError')
      }
    }
    if (c.horizon !== undefined) {
      keys(c.horizon, ['y', 'maxError'], 'horizon')
      need(vector(c.horizon.y, 2), 'horizon.y needs left and right heights')
      limit(c.horizon.maxError, 'horizon maxError')
    }
  }
}

function visible(object) {
  for (let o = object; o; o = o.parent) if (!o.visible) return false
  return true
}
function sample(camera, p) {
  const z = -p.z
  if (z < camera.near - nearZero || z > camera.far + nearZero) return null
  p.applyMatrix4(camera.projectionMatrix)
  const v = [((p.x + 1) * W) / 2, ((1 - p.y) * H) / 2, Math.max(-1, Math.min(1, p.z))]
  return v.every(finite) ? v : null
}
// A local point, a Three Vector3, or a separately moving child socket.
// Lines without a root use world coordinates.
function anchor(camera, parent, source) {
  const object = source?.isObject3D ? source : (source?.object ?? parent)
  if (object) {
    need(object.isObject3D, 'anchor object must be an Object3D')
    if (!visible(object)) return null
    object.updateWorldMatrix(true, false)
  }
  const value = source?.isObject3D ? [0, 0, 0] : source?.object ? (source.point ?? [0, 0, 0]) : source
  const coords = value?.isVector3 ? value.toArray() : value
  need(vector(coords, 3), 'anchor needs a local [x,y,z] or Object3D')
  const p = camera.position.clone().fromArray(coords)
  if (object) p.applyMatrix4(object.matrixWorld)
  return sample(camera, p.applyMatrix4(camera.matrixWorldInverse))
}
function drawable(camera, o) {
  if (!o.layers.test(camera.layers)) return false
  const materials = Array.isArray(o.material) ? o.material : [o.material]
  return !o.material || materials.some((m) => m?.visible && (!m.transparent || m.opacity > 0))
}
function projectedBox(camera, object, bounds) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity,
    z = 1,
    clipped = false
  function include(p) {
    const q = sample(camera, p.clone())
    if (!q) return
    left = Math.min(left, q[0])
    right = Math.max(right, q[0])
    top = Math.min(top, q[1])
    bottom = Math.max(bottom, q[1])
    z = Math.min(z, q[2])
  }
  function accumulate(o, lo, hi) {
    const matrix = camera.matrixWorldInverse.clone().multiply(o.matrixWorld)
    const corners = Array.from({ length: 8 }, (_, mask) =>
      camera.position
        .clone()
        .set(...lo.map((v, i) => (mask & (1 << i) ? hi[i] : v)))
        .applyMatrix4(matrix),
    )
    // Intersect the twelve edges in view space before perspective division.
    // A corner behind the lens would otherwise mirror across the picture.
    for (const [i, v] of corners.entries()) {
      if (-v.z < camera.near || -v.z > camera.far) clipped = true
      include(v)
      for (const bit of [1, 2, 4]) {
        if (i & bit) continue
        const w = corners[i | bit]
        if (v.z === w.z) continue
        for (const plane of [-camera.near, -camera.far]) {
          const t = (plane - v.z) / (w.z - v.z)
          if (t > 0 && t < 1) include(v.clone().lerp(w, t))
        }
      }
    }
  }
  object.updateWorldMatrix(true, true)
  if (bounds !== undefined) {
    need(
      Array.isArray(bounds) &&
        bounds.length === 2 &&
        bounds.every((p) => vector(p, 3)) &&
        bounds[0].every((n, i) => n <= bounds[1][i]),
      'invalid local bounds',
    )
    if (drawable(camera, object)) accumulate(object, ...bounds)
  } else {
    object.traverseVisible((o) => {
      if (!o.geometry || !drawable(camera, o)) return
      const source = o.isSkinnedMesh || o.isInstancedMesh ? o : o.geometry
      if (source === o || !source.boundingBox) source.computeBoundingBox()
      const b = source.boundingBox
      if (b && !b.isEmpty()) accumulate(o, b.min.toArray(), b.max.toArray())
    })
  }
  return rect([left, top, right, bottom]) ? { box: [left, top, right, bottom], z, clipped } : null
}
// Intersect the two screen-edge ray families with directions parallel to
// the ground plane. A vertical horizon has no finite left/right pair.
function horizon(camera) {
  if (!camera.isPerspectiveCamera) return null
  const heights = [-1, 1].map((x) => {
    const vertical = (y) => {
      const v = camera.position.clone().set(x, y, 0.5).applyMatrix4(camera.projectionMatrixInverse)
      const m = camera.matrixWorld.elements
      return m[1] * v.x + m[5] * v.y + m[9] * v.z
    }
    const a = vertical(1),
      b = vertical(-1)
    return Math.abs(a - b) < nearZero ? null : (H * a) / (a - b)
  })
  return heights.every(finite) ? heights : null
}
export function compositionGuards(camera, { subjects, lines = [] }) {
  need(camera?.isPerspectiveCamera || camera?.isOrthographicCamera, 'expected a Three camera')
  named(subjects, 'subjects')
  named(lines, 'lines')
  need(subjects.length, 'supply at least one subject')
  camera.updateWorldMatrix(true, false)
  const measured = lines.map((l) => {
    need(Array.isArray(l.points) && l.points.length === 2, 'line ' + l.id + ' needs two points')
    return { id: l.id, points: l.points.map((p) => anchor(camera, l.object, p)?.slice(0, 2) ?? null) }
  })
  return subjects.map(({ id, object, bounds, landmarks = {} }, i) => {
    need(object?.isObject3D, id + ' needs an Object3D')
    need(record(landmarks), id + ' invalid landmarks')
    const projection = visible(object) ? projectedBox(camera, object, bounds) : null
    const marks = Object.fromEntries(
      Object.entries(landmarks).map(([key, value]) => [key, anchor(camera, object, value)]),
    )
    const [x, y] = projection ? center(projection.box) : [0, 0]
    const composition = {
      id,
      box: projection?.box ?? null,
      clipped: projection?.clipped ?? false,
      landmarks: marks,
    }
    if (i === 0) Object.assign(composition, { lines: measured, horizon: horizon(camera) })
    // Ordinary frameWarnings still rejects a missing projection or offscreen centre.
    return { name: id, x, y, z: projection?.z ?? 2, margin: 0, r: 0, composition }
  })
}

export function boxMetrics(box, target, caption) {
  need(rect(box) && rect(target), 'expected two positive boxes')
  const overlap = area(intersection(box, target))
  const visibleBox = intersection(box, [0, 0, W, H]),
    visibleArea = area(visibleBox)
  const metrics = {
    center: center(box),
    centerError: distance(center(box), center(target)),
    width: width(box),
    height: height(box),
    sizeError: Math.max(Math.abs(width(box) / width(target) - 1), Math.abs(height(box) / height(target) - 1)),
    iou: overlap / (area(box) + area(target) - overlap),
    margin: [box[0], box[1], W - box[2], H - box[3]],
    visibleFraction: visibleArea / area(box),
    captionFraction: 0,
  }
  if (caption) {
    const { x, y, half, height: h } = caption
    need([x, y, half, h].every(finite) && half >= 0 && h >= 0, 'invalid caption bounds')
    if (visibleArea)
      metrics.captionFraction =
        area(intersection(visibleBox, [x - half, y - h, x + half, y + h])) / visibleArea
  }
  return metrics
}
const interpolate = (a, b, u) => (b ? a.map((v, i) => v + (b[i] - v) * u) : [...a])
export function compositionReport(guards, plan, frame, bounds) {
  const subjects = [],
    lines = [],
    horizons = [],
    warnings = []
  const all = (guards ?? []).map((g) => g?.composition).filter(Boolean)
  const issues = (name, reason, actual, limit) => warnings.push({ name, reason, actual, limit })
  for (const { composition: c, start, end } of plan.review ?? []) {
    if (!c || frame < start || frame >= end) continue
    const u = (frame - start) / Math.max(1, end - start - 1)
    const caption = plan.captions === false ? undefined : bounds
    if (!caption && plan.captions !== false && plan.phrases?.some((p) => p.start <= frame && frame < p.end))
      issues('caption', 'active caption is missing measured bounds')
    for (const t of c.subjects) {
      const found = all.filter((m) => m.id === t.id)
      if (found.length !== 1 || !rect(found[0].box)) {
        issues(
          t.id,
          found.length > 1 ? 'duplicate composition subject' : 'missing or unprojectable composition subject',
        )
        continue
      }
      const m = found[0],
        target = interpolate(t.box, t.endBox, u),
        metrics = boxMetrics(m.box, target, caption)
      const landmarks = []
      subjects.push({ id: t.id, box: m.box, target, ...metrics, landmarks })
      if (m.clipped) issues(t.id, 'subject crosses a depth clipping plane')
      const margins = edges(t.margin ?? 0)
      for (const [i, edge] of ['left', 'top', 'right', 'bottom'].entries()) {
        if (metrics.margin[i] + nearZero < margins[i])
          issues(t.id, 'insufficient ' + edge + ' margin', metrics.margin[i], margins[i])
      }
      for (const [value, limit, reason] of [
        [metrics.centerError, t.maxCenter ?? 12, 'centroid error'],
        [metrics.sizeError, t.maxSize ?? 0.12, 'relative size error'],
        [metrics.captionFraction, t.maxCaption ?? 0, 'caption overlap'],
      ])
        if (value > limit + nearZero) issues(t.id, reason, value, limit)
      const minimum = t.minIoU ?? 0.7
      if (metrics.iou + nearZero < minimum) issues(t.id, 'box IoU below minimum', metrics.iou, minimum)
      for (const [id, l] of Object.entries(t.landmarks ?? {})) {
        const p = m.landmarks?.[id],
          wanted = interpolate(l.at, l.endAt, u)
        if (!vector(p, 3) || p[2] < -1 || p[2] > 1) {
          issues(t.id, 'missing landmark ' + id)
          continue
        }
        const error = distance(p, wanted)
        landmarks.push({ id, actual: p.slice(0, 2), target: wanted, error })
        if (error > (l.maxError ?? 8) + nearZero) issues(t.id, 'landmark error ' + id, error, l.maxError ?? 8)
      }
    }
    for (const line of c.lines ?? []) {
      const matches = all.flatMap((m) => m.lines ?? []).filter((m) => m.id === line.id)
      if (
        matches.length !== 1 ||
        matches[0].points?.length !== 2 ||
        !matches[0].points.every((v) => vector(v, 2))
      ) {
        issues(line.id, 'missing, duplicate or unprojectable line')
        continue
      }
      const points = matches[0].points
      const error = Math.max(...points.map((v, i) => distance(v, line.points[i])))
      lines.push({ id: line.id, actual: points, target: line.points, error })
      if (error > (line.maxError ?? 8) + nearZero)
        issues(line.id, 'line endpoint error', error, line.maxError ?? 8)
    }
    if (c.horizon) {
      const values = all.find((m) => vector(m.horizon, 2))?.horizon
      if (!values) issues('horizon', 'no finite perspective horizon')
      else {
        const error = Math.max(...values.map((v, i) => Math.abs(v - c.horizon.y[i])))
        horizons.push({ actual: values, target: c.horizon.y, error })
        if (error > (c.horizon.maxError ?? 8) + nearZero)
          issues('horizon', 'horizon error', error, c.horizon.maxError ?? 8)
      }
    }
  }
  return { frame, subjects, lines, horizons, warnings }
}
export const compositionWarnings = (guards, plan, frame, bounds) =>
  compositionReport(guards, plan, frame, bounds).warnings
