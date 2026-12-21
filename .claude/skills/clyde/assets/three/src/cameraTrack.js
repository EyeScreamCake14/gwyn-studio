// Absolute frame numbers, world coordinates, vertical FOV in degrees, roll in radians.
// This module is independent of Three.js and the active shot. Compiling snapshots the keys.
const TAU = 2 * Math.PI
const MIN_HEADING = Math.tan((0.05 * Math.PI) / 180)
const fields = new Set(['frame', 'pos', 'at', 'fov', 'roll', 'stop'])

function finite(x, name) {
  if (!Number.isFinite(x)) throw Error(name + ' must be finite')
  return x
}
function vector(v, size, name) {
  if (!Array.isArray(v) || v.length !== size) throw Error(name + ' needs ' + size + ' coordinates')
  return Array.from(v, (x) => finite(x, name))
}
function gap(a, b) {
  const dt = finite(b - a, 'Frame interval')
  if (dt <= 0) throw Error('Frame numbers must be strictly increasing')
  return dt
}
function keyRows(keys) {
  if (!Array.isArray(keys) || !keys.length) throw Error('cameraTrack needs at least one key')
  let offset = 0,
    previous = 0
  return Array.from(keys, (k, i) => {
    const label = 'cameraTrack[' + i + ']'
    if (!k || typeof k !== 'object' || Array.isArray(k)) throw Error('Invalid ' + label)
    for (const field of Object.keys(k)) if (!fields.has(field)) throw Error('Unknown ' + label + '.' + field)
    const frame = finite(k.frame, label + '.frame')
    if (i) gap(keys[i - 1].frame, frame)
    const pos = vector(k.pos, 3, label + '.pos')
    const at = vector(k.at, 3, label + '.at')
    const fov = finite(k.fov, label + '.fov')
    if (fov <= 0 || fov >= 180) throw Error(label + '.fov must be between 0 and 180 degrees')
    const stop = Object.hasOwn(k, 'stop') ? k.stop : false
    if (typeof stop !== 'boolean') throw Error(label + '.stop must be a boolean')
    const roll = k.roll === undefined ? 0 : finite(k.roll, label + '.roll')
    if (i) {
      const delta = finite(roll - previous, 'Roll difference')
      // A half turn keeps the authored direction. Use intermediate keys for longer spins.
      const turns = Math.ceil((Math.abs(delta) - Math.PI) / TAU)
      if (turns > 0) offset -= Math.sign(delta) * turns * TAU
    }
    previous = roll
    return { frame, stop, values: [...pos, ...at, fov, finite(roll + offset, 'Unwrapped roll')] }
  })
}

// Weighted harmonic mean of the neighboring secants (PCHIP). Holds and local
// extrema have zero tangent. The same derivative serves both sides of a beat.
function tangents(rows, i) {
  const a = rows[i - 1],
    b = rows[i],
    c = rows[i + 1]
  if (!a || !c || b.stop) return b.values.map(() => 0)
  const h = b.frame - a.frame,
    k = c.frame - b.frame
  const w = (1 + k / finite(h + k, 'Camera beat length')) / 3
  return b.values.map((v, j) => {
    const left = finite((v - a.values[j]) / h, 'Camera velocity')
    const right = finite((c.values[j] - v) / k, 'Camera velocity')
    if (!left || !right || Math.sign(left) !== Math.sign(right)) return 0
    // Factor out the smaller slope to avoid a product of two large velocities.
    return Math.abs(left) <= Math.abs(right)
      ? left / (w + (1 - w) * (left / right))
      : right / (1 - w + w * (right / left))
  })
}

const midpoint = (a, b) => a.map((x, j) => x * 0.5 + b[j] * 0.5)
const direction = (v) => v.slice(3, 6).map((x, i) => finite(x - v[i], 'Camera view vector'))

// A cubic lies inside the convex hull of its four Bezier controls. Certify
// the whole view curve, including fractions between frames, by projection onto
// a common horizontal heading. Subdivide only if one heading cannot certify it.
function checkView([a, b, c, d], label, depth = 0) {
  const h = Math.hypot(a[0], a[2])
  const nx = a[0] / h,
    nz = a[2] / h
  const clear = ([x, y, z]) => x * nx + z * nz > Math.max(1e-9, Math.abs(y) * MIN_HEADING)
  if (!clear(a) || depth > 24)
    throw Error(label + ' needs distinct pos and at with a stable horizontal heading')
  if (clear(b) && clear(c) && clear(d)) return
  const ab = midpoint(a, b),
    bc = midpoint(b, c),
    cd = midpoint(c, d)
  const abc = midpoint(ab, bc),
    bcd = midpoint(bc, cd),
    m = midpoint(abc, bcd)
  checkView([a, ab, abc, m], label, depth + 1)
  checkView([m, bcd, cd, d], label, depth + 1)
}

function control(row, dt) {
  return row.values.map((v, i) => finite(v + row.velocity[i] * (dt / 3), 'Camera control'))
}
function pose(v) {
  return { pos: v.slice(0, 3), at: v.slice(3, 6), fov: v[6], roll: v[7] }
}
function lerp(a, b, t) {
  return a === b ? a : a * (1 - t) + b * t
}

export function compileCameraTrack(keys) {
  const rows = keyRows(keys),
    last = rows.length - 1
  rows.forEach((row, i) => {
    row.velocity = tangents(rows, i)
    const v = direction(row.values)
    checkView([v, v, v, v], 'Camera key ' + i)
  })
  for (let i = 0; i < last; i++) {
    const row = rows[i],
      next = rows[i + 1],
      h = next.frame - row.frame
    row.b = control(row, h)
    row.c = control(next, -h)
    checkView([row.values, row.b, row.c, next.values].map(direction), 'Camera interval ' + i)
  }
  return function cameraAt(frame) {
    finite(frame, 'Camera frame')
    if (frame <= rows[0].frame) return pose(rows[0].values)
    if (frame >= rows[last].frame) return pose(rows[last].values)
    let lo = 0,
      hi = last
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2)
      if (frame < rows[mid].frame) hi = mid
      else lo = mid
    }
    const row = rows[lo],
      next = rows[hi]
    if (frame === row.frame) return pose(row.values)
    const u = (frame - row.frame) / (next.frame - row.frame)
    // A deliberate stop-to-stop segment is a straight path in pose space.
    // Use the same zero-acceleration endpoints as the original move presets.
    // Its control hull and all intermediate viewing directions stay unchanged.
    if ((row.stop || next.stop) && (lo === 0 || row.stop) && (hi === last || next.stop)) {
      const eased = Math.min(1, u * u * u * (10 + u * (6 * u - 15)))
      return pose(row.values.map((a, j) => lerp(a, next.values[j], eased)))
    }
    // De Casteljau evaluation preserves constant components exactly.
    return pose(
      row.values.map((a, j) => {
        const b = row.b[j],
          c = row.c[j],
          d = next.values[j]
        const left = lerp(a, b, u),
          middle = lerp(b, c, u),
          right = lerp(c, d, u)
        return lerp(lerp(left, middle, u), lerp(middle, right, u), u)
      }),
    )
  }
}

export function validateCameraTrack(keys) {
  compileCameraTrack(keys)
}
export function sampleCamera(keys, frame) {
  return compileCameraTrack(keys)(frame)
}

// Compare sampled image-space or world-space positions. Keep each shot on its
// original time axis. A time warp here would conceal a late start or a hold.
function motion(samples, size, epsilon, label) {
  if (!Array.isArray(samples) || samples.length < 2) throw Error(label + ' needs at least two motion samples')
  const segments = []
  let start = null,
    end = null,
    peakFrame = null,
    peakSpeed = 0,
    distance = 0
  let previous
  for (const sample of samples) {
    const frame = finite(sample?.frame, label + '.frame')
    const pos = vector(sample.pos, size, label + '.pos')
    if (previous) {
      const dt = gap(previous.frame, frame)
      const velocity = pos.map((v, i) => finite((v - previous.pos[i]) / dt, label + ' velocity'))
      const speed = finite(Math.hypot(...velocity), label + ' speed')
      const moving = speed > epsilon
      distance = finite(distance + speed * dt, label + ' path length')
      if (moving) {
        start ??= previous.frame
        end = frame
      }
      if (speed > peakSpeed) {
        peakSpeed = speed
        peakFrame = moving ? previous.frame + dt / 2 : null
      }
      segments.push({ a: previous.frame, b: frame, speed, velocity, moving })
    }
    previous = { frame, pos }
  }
  return { segments, summary: { start, end, peakFrame, peakSpeed, distance } }
}

function angle(a, b) {
  const chord = a.velocity.map((x, i) => x / a.speed - b.velocity[i] / b.speed)
  return (360 / Math.PI) * Math.asin(Math.min(1, Math.hypot(...chord) / 2))
}
const delta = (a, b) => (a === null || b === null ? null : b - a)

export function compareShotMotion(reference, achieved, { epsilon = 1e-9 } = {}) {
  if (finite(epsilon, 'Motion epsilon') < 0) throw Error('Motion epsilon must be nonnegative')
  const size = reference?.[0]?.pos?.length
  if (size !== 2 && size !== 3) throw Error('Motion uses 2D or 3D positions')
  const ref = motion(reference, size, epsilon, 'Reference')
  const got = motion(achieved, size, epsilon, 'Achieved')
  const r = ref.summary,
    g = got.summary
  let i = 0,
    j = 0,
    overlap = 0,
    moving = 0,
    mismatch = 0,
    angleSum = 0
  let speedError = 0,
    rateError = 0,
    rateTime = 0,
    prev = null
  // Linear segments give constant velocity on the union of the two time grids.
  while (i < ref.segments.length && j < got.segments.length) {
    const a = ref.segments[i],
      b = got.segments[j]
    const dt = Math.min(a.b, b.b) - Math.max(a.a, b.a)
    if (dt > 0) {
      overlap += dt
      const error = b.speed - a.speed
      speedError = Math.hypot(speedError, error * Math.sqrt(dt))
      if (a.moving !== b.moving) mismatch += dt
      if (a.moving && b.moving) {
        angleSum += angle(a, b) * dt
        moving += dt
      }
      if (prev) {
        const elapsed = (dt + prev.dt) / 2
        rateError = Math.hypot(rateError, (error - prev.error) / Math.sqrt(elapsed))
        rateTime += elapsed
      }
      prev = { dt, error }
    }
    if (a.b <= b.b) i++
    if (a.b >= b.b) j++
  }
  return {
    reference: r,
    achieved: g,
    timing: {
      start: delta(r.start, g.start),
      end: delta(r.end, g.end),
      peak: delta(r.peakFrame, g.peakFrame),
    },
    overlapFrames: overlap,
    speedRMSE: overlap ? speedError / Math.sqrt(overlap) : null,
    speedChangeRMSE: rateTime ? rateError / Math.sqrt(rateTime) : null,
    directionErrorDegrees: moving ? angleSum / moving : null,
    motionMismatchFrames: overlap ? mismatch : null,
  }
}
