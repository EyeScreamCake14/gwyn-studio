// A local drawing rig. Coordinates are in the caller's plane, with +y down.
// Angles are radians clockwise from +x. Scale multiplies all link lengths,
// hand dimensions and pen widths, never the caller's anchor coordinates.
const { cos, sin, atan2, hypot, PI } = Math
const phalanges = [13.3, 9.4, 7.5]
const unit = (x) => Math.min(1, Math.max(0, x))
const step = (p, a, r) => [p[0] + r * cos(a), p[1] + r * sin(a)]
const heading = (a, b) => atan2(b[1] - a[1], b[0] - a[0])
const turn = (a, b, t) => a + atan2(sin(b - a), cos(b - a)) * t
function xy(value, name) {
  if (!Array.isArray(value) || value.length !== 2 || !Number.isFinite(value[0]) || !Number.isFinite(value[1]))
    throw new TypeError('Expected finite pair for ' + name)
  return value.slice()
}
function finger(open, relaxed) {
  // The curl turns into the page. Its depth component lets the caller
  // check all three *physical* lengths even as the index foreshortens.
  const bend = 1 - open,
    radius = relaxed ? 2.7 : 4.92
  const points = [relaxed ? [15.7, 5.25, 0] : [20, -10.2, 0]]
  const angles = relaxed ? [1.12, 1.25, 1.34] : [0.12 * bend, 1.54 * bend, 2.88 * bend]
  const tilt = relaxed ? -0.04 : 0.41
  for (let i = 0; i < 3; i++) {
    const [x, y, z] = points[i],
      a = angles[i],
      l = phalanges[i],
      inward = l * sin(a)
    points.push([x + l * cos(a), y + inward * tilt, z + inward * Math.sqrt(1 - tilt * tilt)])
  }
  const tip = step(points[3], heading(points[2], points[3]), radius)
  return { points, tip, radius }
}

// mirror flips the palm normal across the hand axis. Use PI-angle for a
// horizontal reflection, and mirror the wrist position in the caller's plane.
export function handPose({ wrist, angle = 0, open = 1, scale = 1, mirror = false, relaxed = false }) {
  wrist = xy(wrist, 'wrist')
  if (typeof mirror !== 'boolean' || typeof relaxed !== 'boolean')
    throw new TypeError('Expected boolean mirror and relaxed flags')
  if (!Number.isFinite(scale) || scale <= 0 || !Number.isFinite(angle) || !Number.isFinite(open))
    throw new RangeError('Invalid hand dimensions or angle')
  open = relaxed ? 0 : unit(open)
  const { points, tip } = finger(open, relaxed),
    side = mirror ? -1 : 1
  const project = ([x, y]) => [
    wrist[0] + scale * (x * cos(angle) - side * y * sin(angle)),
    wrist[1] + scale * (x * sin(angle) + side * y * cos(angle)),
  ]
  const index3D = points.map((p) => [...project(p), scale * p[2]])
  const index = index3D.map((p) => p.slice(0, 2))
  return { wrist, angle, open, scale, mirror, relaxed, index, index3D, tip: project(tip) }
}

function solveLinks(dx, dy, a, b, bend) {
  const d = hypot(dx, dy),
    r = Math.min(a + b, Math.max(Math.abs(a - b), d))
  const theta = d === 0 ? (bend < 0 ? PI : 0) : atan2(dy, dx)
  if (!r) return [theta + (bend * PI) / 2, theta - (bend * PI) / 2]
  const along = (a * a - b * b + r * r) / (2 * r)
  const height = Math.sqrt(Math.max(0, a * a - along * along))
  return [theta + bend * atan2(height, along), theta - bend * atan2(height, r - along)]
}

// The optional guide is a resting wrist position. Interpolate joint angles,
// rather than moving the wrist through a straight line that stretches the arm.
// Clearance is a distance from the tip along the hand axis, in the caller's
// coordinates. gap is the actual tip distance even when a target is unreachable.
export function solvePoint({
  shoulder,
  target,
  lengths = [73, 71],
  scale = 1,
  mirror = false,
  guide,
  lift = 1,
  open = lift,
  bend = mirror ? -1 : 1,
  clearance = 0,
}) {
  shoulder = xy(shoulder, 'shoulder')
  target = xy(target, 'target')
  const [a, b] = xy(lengths, 'lengths')
  if (
    a <= 0 ||
    b <= 0 ||
    !Number.isFinite(scale) ||
    scale <= 0 ||
    !Number.isFinite(lift) ||
    !Number.isFinite(open) ||
    ![1, -1].includes(bend) ||
    !Number.isFinite(clearance) ||
    clearance < 0
  )
    throw new RangeError('Invalid arm parameters')
  const t = unit(lift),
    side = mirror ? -1 : 1
  const [tipX, h] = finger(unit(open), false).tip,
    x = tipX + clearance / scale,
    y = h * side
  const dx = (target[0] - shoulder[0]) / scale,
    dy = (target[1] - shoulder[1]) / scale
  const effective = hypot(b + x, y)
  let [upper, lower] = solveLinks(dx, dy, a, effective, bend)
  const offset = atan2(y, b + x),
    distance = hypot(dx, dy)
  lower -= offset
  if (distance >= a + effective) {
    // Aim the extended digit's axis through distant targets. Account for
    // its offset above the palm without bending the wrist. Ease out the
    // residual elbow angle at maximum reach to avoid a jump at the boundary.
    const delta = offset * (1 - unit((distance - a - effective) / (0.2 * (a + effective))))
    lower = atan2(dy, dx) - Math.asin((a * sin(delta) + y) / distance)
    upper = lower + delta
  }
  const guideAngles = mirror ? [PI - 1.63, PI + 0.36] : [1.63, -0.36]
  if (guide !== undefined) {
    const [gx, gy] = xy(guide, 'guide')
    const rest = solveLinks((gx - shoulder[0]) / scale, (gy - shoulder[1]) / scale, a, b, bend)
    guideAngles[0] = rest[0]
    guideAngles[1] = rest[1]
  }
  upper = turn(guideAngles[0], upper, t)
  lower = turn(guideAngles[1], lower, t)
  const elbow = step(shoulder, upper, a * scale),
    wrist = step(elbow, lower, b * scale)
  const hand = handPose({ wrist, angle: lower, open, scale, mirror })
  const gap = hypot(target[0] - hand.tip[0], target[1] - hand.tip[1])
  return { ...hand, shoulder, elbow, upper, lower, gap }
}

// style 'ink' (default): ink-stick arm and a dark ink-ball hand with ink fingers, no glove or cuff.
// style 'glove': the earlier white glove with sleeve, fold and cuff trim (light, shade, sleeve, fold, trim).
export const defaults = Object.freeze({
  style: 'ink',
  ink: '#312426',
  hand: '#3d2e33',
  light: '#fffefa',
  shade: '#bed6e9',
  sleeve: '#314c74',
  fold: '#1f3252',
  trim: '#e9b14e',
})
// Ink-style sizes in rig units (multiplied by scale). At the actor's handScale 0.55 the arm is 5.55 actor
// units (0.055 D), the ball 12.5 across (0.125 D) and a finger 4.2 wide.
// rest and active are the ball centres in the hand's local frame (from the wrist along the forearm).
export const INK = Object.freeze({
  arm: 10.1,
  ball: 11.4,
  finger: 6.6,
  edge: 0.8,
  rest: [15, 3.5],
  active: [12, -2],
})
const ballAt = (x, y, r) =>
  'M ' +
  (x - r) +
  ' ' +
  y +
  ' A ' +
  r +
  ' ' +
  r +
  ' 0 1 0 ' +
  (x + r) +
  ' ' +
  y +
  ' A ' +
  r +
  ' ' +
  r +
  ' 0 1 0 ' +
  (x - r) +
  ' ' +
  y +
  ' Z'
// Extra counting fingers fan out from the index across the top of the ball: [base shift, fan angle, length].
const SPREAD = [
  [[-1.5, 9.5], 0.21, 1.05],
  [[-3.2, 18.6], 0.42, 0.93],
]
export function countFingers(index, n) {
  const out = [index]
  const [bx, by] = index[0]
  for (let k = 1; k < Math.min(3, n); k++) {
    const [[sx, sy], a, len] = SPREAD[k - 1]
    out.push(
      index.map(([x, y]) => {
        const u = (x - bx) * len,
          v = (y - by) * len
        return [bx + sx + u * cos(a) - v * sin(a), by + sy + u * sin(a) + v * cos(a)]
      }),
    )
  }
  return out
}
function inkHand(ctx, p, brush, tint) {
  const { path, chain } = brush,
    { ink, hand } = tint
  const relaxed = !!p.relaxed
  const { points } = finger(relaxed ? 0 : p.open, relaxed)
  const index = points.map(([x, y]) => [x, y])
  const fingers = relaxed ? [index] : countFingers(index, p.count ?? 1)
  // A relaxed hand is a closed ball (the curled index stays inside it); an active one sits a little back
  // and up so the index leaves from its rim.
  const [bx, by] = relaxed ? INK.rest : INK.active,
    w = relaxed ? INK.finger * 0.8 : INK.finger
  // Outline first (ball and fingers), then the fills, so the silhouette joins without seams.
  path(ballAt(bx, by, INK.ball + INK.edge), ink)
  for (const f of fingers) chain(f, w + 2 * INK.edge, ink)
  path(ballAt(bx, by, INK.ball), hand)
  for (const f of fingers) chain(f, w, hand)
}
function tools(ctx, ink) {
  function render(p, fill, w = 0, pen = ink) {
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(p)
    }
    if (w) {
      ctx.strokeStyle = pen
      ctx.lineWidth = w
      ctx.stroke(p)
    }
  }
  function path(d, ...args) {
    render(new Path2D(d), ...args)
  }
  function chain(points, width, color) {
    const p = new Path2D()
    p.moveTo(...points[0])
    for (const q of points.slice(1)) p.lineTo(...q)
    render(p, null, width, color)
  }
  function gradient(y0, y1, from, to) {
    const g = ctx.createLinearGradient(0, y0, 0, y1)
    g.addColorStop(0, from)
    g.addColorStop(1, to)
    return g
  }
  return { path, chain, gradient }
}

function activeHand(ctx, p, brush, tint) {
  const { path, chain, gradient } = brush,
    { ink, light, shade } = tint
  const { points, radius } = finger(p.open, false)
  const line = points.map(([x, y]) => [x, y])
  const base = [[13, -9.1], line[0], [(line[0][0] + line[1][0]) * 0.5, (line[0][1] + line[1][1]) * 0.5]]
  const palm =
    'M -3 -8 C 6 -8 6 -16.1 20 -16.1 Q 28 -16 29 -8 Q 34 -8 35 -5 Q 38 -1 34 3 Q 36 8 31 10 Q 31 16 24 16 C 13 17 10 10 -3 9 Z'
  if (p.back) path('M 4 -7 Q 8 -17 19 -18 Q 24 -18 26 -11 L 18 2 Z', shade, 3)
  path(palm, light, 3.6)
  chain(line, 2 * radius + 7, ink)
  chain(base, 17.9, ink)
  path(palm, gradient(-6, 15, light, shade))
  chain(base, 11.4, light)
  chain(line, 2 * radius, light)
  // The opposite view retains the silhouette. Finger seams turn away
  // from the viewer as the back of the glove faces the lens.
  if (p.back) {
    path('M 24 -5 Q 30 -6.5 33 -5.7 M 25 1 Q 31 .5 34 3 M 22 8 Q 29 8 31 10', null, 2.15)
    path('M 9 -4 L 17 -6 M 9 1 L 17 .5 M 9 5 L 16.5 7', null, 1.25, shade)
    chain(
      line.slice(1).map(([x, y]) => [x, y + 2.7]),
      1.55,
      shade,
    )
    return
  }
  // Three rolled fingers overlap in depth, with the thumb across them.
  path(
    'M 20 14 Q 26 18.2 30.6 13 Q 32 11 30.3 9 C 27 7 23 7 20.4 8 Q 17 11 20 14Z',
    gradient(6, 17, light, shade),
    2.1,
  )
  path(
    'M 22 9 C 25 10.4 31 12.1 34 8 Q 36 5.2 33.4 2.1 L 24.3 .2 C 19.3 0 18.5 7 22 9Z',
    gradient(4, 13, light, shade),
    2.15,
  )
  path(
    'M 24.5 2 C 28 3.4 34 5.3 36 -.4 Q 37.4 -6 31 -6.4 L 25 -6.6 C 21 -6.6 20 -1 24.5 2Z',
    gradient(-2, 7, light, shade),
    2.2,
  )
  path('M 9 4 Q 14 11 19 9 L 26 5 Q 28 3 28 1 L 21 -5 L 10 -4Z', shade)
  path(
    'M 5 -4 C 12 -12 21 -7 27.2 -1.2 C 31 3.2 26.8 6.6 23.6 5.1 L 17 1.9 Q 15.3 5.7 11 6.5',
    gradient(-4, 14, light, shade),
    2.35,
  )
  path('M 2.5 -3.6 Q 9 -10.4 15 -8 L 13 4.8 Q 5 6 2.5 3 Z', light)
  path('M 6 6 Q 8 8 11 8.6', null, 1.25, shade)
  if (p.open > 0.6) {
    ctx.save()
    ctx.globalAlpha *= unit((p.open - 0.6) / 0.4)
    chain(
      line.slice(1).map(([x, y]) => [x, y + 2.7]),
      1.55,
      shade,
    )
    ctx.restore()
  }
}
function restHand(ctx, brush, tint) {
  const { path, chain, gradient } = brush,
    { light, shade, ink } = tint
  const { points, radius } = finger(0, true)
  const line = points.map(([x, y]) => [x, y])
  // Same longitudinal +x axis, but the fingers are loosely curled downward.
  path(
    'M -4 8 Q 1 7 9 11 C 18 16 22 13 21 10 Q 29 10 29 4 Q 35 0 30 -5 Q 31 -11 22 -12 Q 19 -15 11 -13 L 2 -9 L -4 -8 Z',
    gradient(-11, 13, light, shade),
    3.4,
  )
  chain(line, 2 * radius, gradient(1, 10, light, shade))
  path('M 10 5 Q 13 11 21 10 M 29 4 Q 24 5 20 3 M 30 -5 Q 26 -4 20 -6', null, 1.85, ink)
  path('M 5 8 Q 7 0 4 -10', null, 1.4, shade)
}
function cuff(ctx, brush, tint) {
  const { path, gradient } = brush,
    { light, shade, sleeve, fold, trim } = tint
  path('M -9 -10 Q -4 -12.5 2 -10 Q 4 0 2 10 Q -3 12 -9 10 Z', gradient(-10, 10, light, shade), 2.9)
  path('M -29 -10 L -6 -12 Q -2 0 -6 12 L -29 10', gradient(-11, 10, sleeve, fold))
  path('M -29 -11 L -5 -12 Q -1 0 -5 12 L -29 11', null, 3.3)
  if (trim)
    for (const x of [-20, -12]) {
      ctx.save()
      ctx.translate(x, 0)
      path('M -2 -9.8 Q 1 0 -2 9.8 L 1.6 9.8 Q 4.5 0 1.6 -9.8 Z', trim)
      ctx.restore()
    }
}

// Draw with the same projected joints that handPose and solvePoint expose.
// A bare handPose contains no arm. A solved pose includes the arm (and, for the glove, the sleeve and cuff).
// A pose with count 2 or 3 raises that many fingers (the index first).
export function drawHand(ctx, p, palette = {}) {
  const tint = { ...defaults, ...palette }
  const brush = tools(ctx, tint.ink)
  const { wrist, angle, mirror, scale, elbow, shoulder } = p
  ctx.save()
  try {
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    if (tint.style !== 'glove') {
      // One ink stick from the shoulder socket through the elbow into the ball.
      if (elbow && shoulder) brush.chain([shoulder, elbow, wrist], INK.arm * scale, tint.ink)
      ctx.translate(...wrist)
      ctx.rotate(angle)
      ctx.scale(scale, mirror ? -scale : scale)
      inkHand(ctx, p, brush, tint)
      return p
    }
    if (elbow && shoulder) {
      const end = step(
        wrist,
        angle,
        -Math.min(12 * scale, hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]) * 0.23),
      )
      for (const [width, color] of [
        [30, tint.ink],
        [22, tint.fold],
        [14, tint.sleeve],
      ]) {
        brush.chain([shoulder, elbow], width * scale, color)
        brush.chain([elbow, end], (width - 2) * scale, color)
      }
    }
    ctx.translate(...wrist)
    ctx.rotate(angle)
    ctx.scale(scale, mirror ? -scale : scale)
    if (elbow && shoulder) {
      ctx.save()
      ctx.translate(-hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]) / scale, 0)
      brush.path('M 10 -8 Q 4 -4 0 -4 M 12 -4 L 7 -1', null, 1.6, tint.fold)
      ctx.restore()
    }
    if (p.relaxed) restHand(ctx, brush, tint)
    else activeHand(ctx, p, brush, tint)
    if (elbow && shoulder) cuff(ctx, brush, tint)
  } finally {
    ctx.restore()
  }
  return p
}
