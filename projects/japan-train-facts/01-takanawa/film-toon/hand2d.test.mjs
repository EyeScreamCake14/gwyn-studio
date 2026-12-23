// The pose and drawing checks run in Node without a graphics package.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, drawHand, handPose, solvePoint, countFingers } from './src/hand2d.js'

const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
const near = (n, m = 0) => assert.ok(Math.abs(n - m) < 1e-7, n + ' should be near ' + m)
const step = ([x, y], a, r) => [x + r * Math.cos(a), y + r * Math.sin(a)]
const flip = ([x, y]) => [-x, y]

test('rotating index foreshortens in projection and keeps the three physical bone lengths', () => {
  for (const scale of [0.55, 1, 2.25])
    for (const mirror of [true, false]) {
      let last
      for (let k = 0; k <= 100; k++) {
        const p = handPose({ wrist: [-24, 17], angle: -1.2, open: k / 100, scale, mirror })
        assert.deepEqual(
          p.index,
          p.index3D.map((v) => v.slice(0, 2)),
        )
        for (const [j, l] of [13.3, 9.4, 7.5].entries())
          near(distance(p.index3D[j], p.index3D[j + 1]), scale * l)
        near(distance(p.index[3], p.tip), 4.92 * scale)
        if (last) assert.ok(distance(last.tip, p.tip) < scale)
        last = p
      }
      near(distance(step(last.index[0], last.angle, 35.12 * scale), last.tip))
    }
})

test('raise and lower both arms with fixed links, reflected knuckles and an aligned wrist', () => {
  const shoulder = [33, -76],
    target = [180, -135],
    scale = 0.55
  for (let k = 0; k <= 120; k++) {
    const lift = 1 - Math.abs(k / 60 - 1)
    const p = solvePoint({ shoulder, target, scale, lift })
    const q = solvePoint({ shoulder: flip(shoulder), target: flip(target), scale, lift, mirror: true })
    for (const key of ['elbow', 'wrist', 'tip']) near(distance(flip(p[key]), q[key]))
    for (let i = 0; i < 4; i++) near(distance(flip(p.index[i]), q.index[i]))
    assert.deepEqual(p.shoulder, shoulder)
    near(distance(p.elbow, p.shoulder), 73 * scale)
    near(distance(step(p.elbow, p.angle, 71 * scale), p.wrist))
    if (k === 60) {
      assert.ok(p.gap > 0)
      near(distance(step(p.tip, p.angle, p.gap), target))
    }
  }
})

test('tip touches a close target or leaves the requested space in caller coordinates', () => {
  for (const mirror of [false, true])
    for (const clearance of [0, 12]) {
      const side = mirror ? -1 : 1,
        shoulder = [side * 33, -76],
        target = [side * 115, -113]
      const p = solvePoint({ shoulder, target, scale: 0.55, mirror, clearance })
      near(p.gap, clearance)
      near(distance(step(p.tip, p.angle, clearance), target))
    }
})

test('custom guide and bone lengths control the lift independently of finger extension', () => {
  const opts = { shoulder: [100, 125], target: [240, 105], guide: [180, 175], lengths: [75, 72] }
  const p = solvePoint({ ...opts, lift: 0, open: 1 })
  near(distance(p.wrist, opts.guide))
  near(distance(p.index[0], p.tip), 35.12)
  near(distance(p.elbow, p.shoulder), 75)
  near(distance(p.wrist, p.elbow), 72)
  near(solvePoint(opts).gap)
  const folded = solvePoint({ ...opts, target: opts.shoulder })
  assert.ok(Number.isFinite(folded.gap) && folded.gap > 0)
})

test('crossing maximum reach preserves alignment without an elbow jump', () => {
  const reach = 73 + Math.hypot(71 + 55.12, 10.2)
  let prev
  for (const d of [reach - 1e-7, reach, reach + 1e-7, reach + 3, reach + 20, reach + 40]) {
    const target = [d, 0]
    const p = solvePoint({ shoulder: [0, 0], target })
    near(distance(step(p.tip, p.angle, p.gap), target))
    if (prev && d <= reach + 1e-7) assert.ok(distance(p.elbow, prev.elbow) < 0.01)
    prev = p
  }
})

test('actual index strokes follow the reported pivots, with separate relaxed silhouette and a glove cuff', (t) => {
  const previous = globalThis.Path2D
  t.after(() => {
    if (previous === undefined) delete globalThis.Path2D
    else globalThis.Path2D = previous
  })
  globalThis.Path2D = class {
    constructor(svg) {
      this.svg = svg
      this.points = []
    }
    moveTo(...p) {
      this.points.push(p)
    }
    lineTo(...p) {
      this.points.push(p)
    }
  }
  let depth = 0,
    strokes = [],
    fills = []
  const ctx = {
    globalAlpha: 1,
    save() {
      depth++
    },
    restore() {
      depth--
    },
    translate() {},
    rotate() {},
    scale() {},
    createLinearGradient() {
      return { addColorStop() {} }
    },
    stroke(p) {
      strokes.push(p)
    },
    fill(p) {
      fills.push({ svg: p.svg, color: this.fillStyle })
    },
  }
  // Both styles: the ink ball (default) and the glove.
  for (const style of ['ink', 'glove']) {
    const silhouettes = []
    for (const relaxed of [false, true]) {
      for (const open of [0, 0.5, 1]) {
        strokes = []
        fills = []
        const p = handPose({ wrist: [0, 0], open, relaxed })
        assert.equal(drawHand(ctx, p, { style }), p)
        assert.deepEqual(strokes.find((s) => s.points.length === 4).points, p.index)
        assert.equal(depth, 0)
      }
      silhouettes.push(fills[0].svg)
    }
    assert.notEqual(...silhouettes)
  }
  const posed = solvePoint({ shoulder: [30, 45], target: [180, 120] })
  // The restyle drops the glove's cuff from the default: trim colours only the glove style's cuff.
  fills = []
  drawHand(ctx, posed, { trim: '#204260' })
  assert.equal(fills.filter((f) => f.color === '#204260').length, 0)
  assert.ok(fills.every((f) => [defaults.ink, defaults.hand].includes(f.color)))
  drawHand(ctx, posed, { style: 'glove', trim: '#204260' })
  assert.equal(fills.filter((f) => f.color === '#204260').length, 2)
  assert.ok(
    strokes.some((s) => (s.points[0] === undefined ? false : distance(s.points[0], posed.shoulder) === 0)),
  )
  assert.equal(depth, 0)
  assert.notEqual(defaults.trim, '#204260')
})

test('counting fans one, two or three fingers of the index length from the ball, the index first', () => {
  const p = solvePoint({ shoulder: [33, -57.5], target: [80, -131], scale: 0.55 })
  const local = handPose({ wrist: [0, 0], open: 1 }).index
  for (const n of [1, 2, 3]) {
    const fingers = countFingers(local, n)
    assert.equal(fingers.length, n)
    assert.deepEqual(fingers[0], local)
    for (const f of fingers.slice(1)) {
      assert.equal(f.length, 4)
      const len = (q) => q.slice(1).reduce((s, v, i) => s + distance(v, q[i]), 0)
      assert.ok(Math.abs(len(f) / len(local) - 1) < 0.08)
      // Separated from the index at the tip by more than a finger width.
      assert.ok(distance(f[3], local[3]) > 12)
    }
  }
  assert.equal(countFingers(local, 5).length, 3)
  // The raised count arm keeps the bind lengths.
  near(distance(p.elbow, p.shoulder), 73 * 0.55)
  near(distance(p.wrist, p.elbow), 71 * 0.55)
})

test('invalid dimensions, nonfinite coordinates and negative clearance fail before drawing', () => {
  const params = { shoulder: [0, 0], target: [110, 30] }
  for (const bad of [
    { lengths: [0, 1] },
    { lengths: [20, -1] },
    { target: [0, NaN] },
    { shoulder: [10] },
    { guide: [, 1] },
    { scale: 0 },
    { lift: Infinity },
    { open: NaN },
    { bend: 0 },
    { mirror: 'false' },
    { clearance: -1 },
    { clearance: Infinity },
    { clearance: NaN },
  ]) {
    assert.throws(() => solvePoint({ ...params, ...bad }))
  }
  assert.throws(() => handPose({ wrist: [0, 0], angle: NaN }))
})
