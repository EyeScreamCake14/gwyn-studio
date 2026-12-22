// Fit a residual optical correction to a single continuous take. The four
// coordinates are horizontal and vertical displacement, log zoom * radius,
// and clockwise roll * radius. All four have pixel units during the solve.
const finite = Number.isFinite
function need(ok, why) {
  if (!ok) throw Error('Reframe: ' + why)
}
function vector(v, n) {
  return Array.isArray(v) && v.length === n && Array.from(v).every(finite)
}
const bound = (x, m) => Math.max(-m, Math.min(x, m))
const defaults = [32, 50, 32, 6]

// LDLᵀ for a symmetric positive definite pentadiagonal matrix. Avoid the
// quadratic storage cost of dense normal equations on long uninterrupted takes.
function solve(a, b, c, r) {
  const n = a.length
  for (let i = 0; i < n; i++) {
    if (i > 1) {
      const t = c[i]
      c[i] /= a[i - 2]
      a[i] -= t * c[i]
      b[i] -= t * b[i - 1]
      r[i] -= c[i] * r[i - 2]
    }
    if (i) {
      const t = b[i]
      b[i] /= a[i - 1]
      a[i] -= t * b[i]
      r[i] -= b[i] * r[i - 1]
    }
    need(finite(a[i]) && a[i] > 0, 'ill-conditioned weights')
  }
  for (let i = n - 1; i >= 0; i--) {
    r[i] /= a[i]
    if (i + 1 < n) r[i] -= b[i + 1] * r[i + 1]
    if (i + 2 < n) r[i] -= c[i + 2] * r[i + 2]
    need(finite(r[i]), 'non-finite fit')
  }
  return r
}

export function fitReframe({
  velocity,
  radius,
  marks = [],
  limits = defaults,
  smooth = 0.45,
  prior = 0.008,
  maxStep = 6,
  gain = 1,
  start = 0,
  locks = [],
  feather = 8,
}) {
  need(Array.isArray(velocity) && velocity.length, 'one velocity residual per frame')
  const n = velocity.length
  need(Number.isSafeInteger(start) && start >= 0 && Number.isSafeInteger(start + n), 'start')
  need(finite(radius) && radius > 0 && vector(limits, 4) && limits.every((x) => x >= 0), 'radius and limits')
  need(
    [smooth, gain, feather].every((x) => finite(x) && x >= 0) &&
      [prior, maxStep].every((x) => finite(x) && x > 0),
    'weights',
  )
  for (const v of velocity) need(vector(v, 4), 'invalid residual')
  need(Array.isArray(marks) && Array.isArray(locks), 'marks and locks')
  const inside = (f) => Number.isSafeInteger(f) && f >= start && f < start + n
  for (const m of marks) {
    need(
      inside(m?.frame) && vector(m.offset, 4) && vector(m.weight, 4) && m.weight.every((x) => x >= 0),
      'invalid anchor',
    )
  }
  const envelope = new Float64Array(n).fill(1)
  for (const pair of locks) {
    need(vector(pair, 2) && pair.every(inside) && pair[0] <= pair[1], 'invalid protected range')
    const [lo, hi] = pair
    for (
      let j = Math.max(start, Math.floor(lo - feather));
      j <= Math.min(start + n - 1, Math.ceil(hi + feather));
      j++
    ) {
      const d = Math.max(lo - j, j - hi, 0)
      const x = d === 0 ? 0 : Math.min(1, d / feather)
      envelope[j - start] = Math.min(envelope[j - start], x * x * (3 - 2 * x))
    }
  }
  const curves = limits.map((limit, k) => {
    const a = new Float64Array(n).fill(prior),
      b = new Float64Array(n),
      c = new Float64Array(n),
      r = new Float64Array(n)
    for (let i = 1; i < n; i++) {
      // Penalize the difference between measured residual and fitted velocity.
      const v = gain * bound(velocity[i][k], maxStep)
      a[i]++
      a[i - 1]++
      b[i]--
      r[i] += v
      r[i - 1] -= v
      if (i < 2) continue
      // Squared second differences suppress camera chatter between marks.
      a[i] += smooth
      a[i - 1] += 4 * smooth
      a[i - 2] += smooth
      b[i] -= 2 * smooth
      b[i - 1] -= 2 * smooth
      c[i] += smooth
    }
    for (const m of marks) {
      const i = m.frame - start,
        w = m.weight[k]
      a[i] += w
      r[i] += w * bound(m.offset[k], limit)
    }
    return solve(a, b, c, r)
  })
  return velocity.map((_, i) => {
    const [x, y, z, r] = curves.map((curve, k) => bound(curve[i], limits[k]) * envelope[i])
    const scale = Math.exp(z / radius),
      roll = r / radius
    need(finite(scale) && scale > 0 && finite(roll), 'invalid optical correction')
    return { frame: start + i, x, y, scale, roll }
  })
}

// Input rectangles and principal point are in the same coordinate space.
// Reduce trust at the caller for partially occluded or clipped rectangles.
export function boxMark(frame, actual, goal, center, radius, weight = 1, sizeWeight = weight) {
  const box = (b) => vector(b, 4) && b[2] > b[0] && b[3] > b[1]
  need(
    Number.isSafeInteger(frame) &&
      frame >= 0 &&
      box(actual) &&
      box(goal) &&
      vector(center, 2) &&
      finite(radius) &&
      radius > 0 &&
      [weight, sizeWeight].every((v) => finite(v) && v >= 0),
    'invalid rectangle mark',
  )
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1])
  const scale = sizeWeight ? Math.sqrt(area(goal) / area(actual)) : 1
  const offset = center.map(
    (c, i) => (goal[i] + goal[i + 2]) / 2 - c - scale * ((actual[i] + actual[i + 2]) / 2 - c),
  )
  return { frame, offset: [...offset, Math.log(scale) * radius, 0], weight: [weight, weight, sizeWeight, 0] }
}

export function compileReframe(keys) {
  need(Array.isArray(keys) && keys.length, 'empty optical track')
  const rows = Array.from(keys, (p, i) => {
    need(
      p &&
        [p.frame, p.x, p.y, p.scale, p.roll].every(finite) &&
        p.scale > 0 &&
        (i === 0 || p.frame > keys[i - 1].frame),
      'invalid optical key',
    )
    return { ...p }
  })
  return (frame) => {
    need(finite(frame), 'invalid sample time')
    let lo = 0,
      hi = rows.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (frame < rows[mid].frame) hi = mid
      else lo = mid
    }
    const a = rows[lo],
      b = rows[hi]
    if (frame <= a.frame || lo === hi) return { ...a }
    if (frame >= b.frame) return { ...b }
    const t = (frame - a.frame) / (b.frame - a.frame)
    const lerp = (x, y) => x * (1 - t) + y * t
    return {
      frame,
      x: lerp(a.x, b.x),
      y: lerp(a.y, b.y),
      scale: Math.exp(lerp(Math.log(a.scale), Math.log(b.scale))),
      roll: lerp(a.roll, b.roll),
    }
  }
}
