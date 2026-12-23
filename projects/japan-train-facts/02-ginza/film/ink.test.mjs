// The restyled cast rig (src/ink.js): proportions, every face and pose, ink colour and the count guard.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RIG, FACES, actor, ink, line } from './src/ink.js'
import { handGuard } from './src/gestures.js'
import { frameWarnings } from './src/rules.js'

// A 2D context that records stroke colours and widths and tracks the transform's scale and origin.
function recorder() {
  const log = []
  let m = [1, 0, 0, 1, 0, 0]
  const stack = []
  const apply = ([a, b, c, d, e, f], [x, y]) => [a * x + c * y + e, b * x + d * y + f]
  let path = []
  const ctx = {
    globalAlpha: 1,
    lineWidth: 1,
    strokeStyle: '#000',
    fillStyle: '#000',
    save() {
      stack.push({
        m: m.slice(),
        lineWidth: this.lineWidth,
        strokeStyle: this.strokeStyle,
        fillStyle: this.fillStyle,
      })
    },
    restore() {
      const s = stack.pop()
      m = s.m
      Object.assign(this, { lineWidth: s.lineWidth, strokeStyle: s.strokeStyle, fillStyle: s.fillStyle })
    },
    translate(x, y) {
      m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
    },
    scale(x, y) {
      m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]
    },
    rotate(a) {
      const c = Math.cos(a),
        s = Math.sin(a)
      m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]]
    },
    beginPath() {
      path = []
    },
    moveTo(x, y) {
      path.push(apply(m, [x, y]))
    },
    lineTo(x, y) {
      path.push(apply(m, [x, y]))
    },
    quadraticCurveTo(a, b, x, y) {
      path.push(apply(m, [x, y]))
    },
    bezierCurveTo(a, b, c, d, x, y) {
      path.push(apply(m, [x, y]))
    },
    ellipse(x, y, rx, ry) {
      path.push(apply(m, [x, y + ry]), apply(m, [x, y - ry]))
    },
    rect() {},
    roundRect() {},
    closePath() {},
    clip() {},
    fill(p) {
      log.push({ kind: 'fill', color: this.fillStyle, points: p?.points ?? path })
    },
    stroke(p) {
      log.push({
        kind: 'stroke',
        color: this.strokeStyle,
        width: this.lineWidth * Math.hypot(m[2], m[3]),
        points: p?.points ?? path.slice(),
      })
    },
    createLinearGradient() {
      return { addColorStop() {} }
    },
    createRadialGradient() {
      return { addColorStop() {} }
    },
    fillText() {},
    strokeText() {},
  }
  return { ctx, log, scale: () => Math.hypot(m[2], m[3]) }
}
globalThis.Path2D ??= class {
  constructor() {
    this.points = []
  }
  moveTo(...p) {
    this.points.push(p)
  }
  lineTo(...p) {
    this.points.push(p)
  }
}

test('proportions: about 3.2 D tall with the bowler, a small head on long legs and a bean torso', () => {
  const D = RIG.D
  const chin = RIG.hip - RIG.head - 70.2 * RIG.headScale
  const total = RIG.hip - RIG.head + 88 * RIG.headScale
  assert.ok(Math.abs(total - 322) < 0.5, 'overall height unchanged: ' + total)
  assert.ok(total / D >= 2.9 && total / D <= 3.3, 'total ' + total / D)
  assert.ok(chin / D >= 1.9 && chin / D <= 2.4, 'chin to sole ' + chin / D)
  const hem = RIG.hip - 8
  assert.ok(hem / D >= 1.2 && hem / D <= 1.5, 'legs ' + hem / D)
  assert.ok((chin - hem) / D >= 0.7 && (chin - hem) / D <= 0.8, 'torso ' + (chin - hem) / D)
  assert.ok(Math.abs(RIG.arm / D - 0.055) < 0.004 && Math.abs(RIG.leg / D - 0.055) < 0.004)
  assert.equal(FACES.length, 16)
})

test('every face and pose draws in the cast ink, and the overlay ink comes back afterwards', () => {
  const poses = [
    {},
    { pose: 'pockets' },
    { pose: 'cheer' },
    { pose: 'hips' },
    { pose: 'fold' },
    { pose: 'cane' },
    { pose: 'point', pointLocal: [200, -330] },
    { pose: 'point', pointLocal: [200, -300], dir: -1, bend: 10 },
    ...[1, 2, 3].map((count) => ({ pose: 'count', count })),
    { pose: 'count', count: 2, countHand: 'left', lift: 0.4 },
    { count: 3 },
    { walk: 1.3 },
    { sit: true },
    { left: [-74, -64, -60, -40], right: [74, -64, 60, -40], tilt: -0.12, sweat: 0.4 },
  ]
  for (const em of [...FACES, 'unknown'])
    for (const o of poses) {
      const { ctx, log } = recorder()
      ink(ctx, 37, { phrases: [], scenes: [] })
      const r = actor('guide', 256, 448, 1, { j: 1, em, shadow: false, handPalette: {}, ...o })
      if (o.pose === 'point' || o.pose === 'count' || o.count)
        assert.ok(r?.p?.count ?? r?.p, 'returns the posed hand')
      if (o.count && !o.pose) assert.equal(r.p.count, o.count)
      const inks = new Set(
        log
          .filter((e) => e.kind === 'stroke' && /^#[0-9a-f]{6}$/i.test(e.color) && e.width > 3)
          .map((e) => e.color.toLowerCase()),
      )
      assert.ok(inks.has('#312426'), em + ' ' + JSON.stringify(o))
      assert.ok(!inks.has('#20192a'), 'no old violet-black on the cast')
    }
  // Overlays drawn with the module defaults keep the overlay ink.
  const { ctx, log } = recorder()
  ink(ctx, 0)
  actor('guide', 0, 0, 1, { j: 1 })
  line(0, 0, 10, 10)
  assert.equal(log.at(-1).color, '#20192a')
  for (const id of ['kid', 'boss', 'baron', 'chief', 'old', 'boatman']) {
    const { ctx } = recorder()
    ink(ctx, 0)
    actor(id, 0, 0, 1, { em: 'smile' })
  }
})

test('soles sit on the contact point when standing', () => {
  const { ctx, log } = recorder()
  ink(ctx, 0)
  actor('guide', 0, 0, 1, { j: 1, bob: 0, shadow: false })
  const feet = log.filter((e) => e.kind === 'stroke' && e.width === 7)
  assert.equal(feet.length, 2)
  for (const f of feet) assert.ok(Math.abs(f.points[0][1] + 3.5) < 1e-9, 'sole at y 0: ' + f.points[0][1])
})

// The same guard player() registers for a count: the real hand checks (socket, lengths, wrist, face, clipping).
function countGuard(o) {
  const { ctx } = recorder()
  ink(ctx, 12)
  const { p, anchor, toFoot, scale } = actor('guide', 256, 448, 1, {
    j: 1,
    shadow: false,
    pose: 'count',
    ...o,
  })
  const project = (v) => {
    const [a, b] = toFoot(v)
    return [270 + 1.3 * a, 900 + 1.3 * b]
  }
  return handGuard('guide', p, {
    project,
    anchor,
    arm: [73 * scale, 71 * scale],
    digits: [13.3 * scale, 9.4 * scale, 7.5 * scale],
    face: RIG.face,
    sleeve: RIG.sleeve,
  })
}
test('count 1, 2 and 3 on either hand pass the hand checks as a reviewed pose', () => {
  const plan = { review: [{ start: 0, end: 30, gesture: { id: 'guide', kind: 'pose' } }] }
  for (const count of [1, 2, 3])
    for (const countHand of ['right', 'left'])
      for (const lift of [0, 0.5, 1]) {
        const g = countGuard({ count, countHand, lift })
        assert.deepEqual(frameWarnings([g], plan, 10), [], count + ' ' + countHand + ' ' + lift)
        // The raised fingers stay clear of the face.
        const [fx, fy, fr] = RIG.face
        assert.ok(Math.hypot(g.hand.wrist[0] - fx, g.hand.wrist[1] - fy) > fr + RIG.sleeve)
      }
})
