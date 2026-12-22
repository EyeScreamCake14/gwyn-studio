// Camera presets: exact ends, purity, smooth eased motion, clean joins, an upright top-down and the framing guards.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import * as presets from './src/cameras.js'
import { TOP, truck, crane, topDown, orbit, arc, pushThrough, reverse, chain, pace } from './src/cameras.js'
import * as W from './src/world.js'
import { framing } from './src/rules.js'

const start = { pos: [0, 1.6, 6], at: [0, 1.2, 0], fov: 50 }
const sub = (a, b) => a.map((v, i) => v - b[i]),
  len = (a) => Math.hypot(...a),
  close = (a, b, eps = 1e-9) => a.every((v, i) => Math.abs(v - b[i]) <= eps)
// One of each preset from the same start, with the options a shot would use.
const all = () => ({
  truck: truck(start, 2),
  truckVia: truck(start, [4, 0, -2], { via: [2, 1.6, 4], fov: 44 }),
  crane: crane(start, 3, { back: 2 }),
  craneDown: crane(start, -0.8, { lift: -0.2, roll: 0.05 }),
  topDown: topDown(start, 10),
  topDownTurn: topDown(start, 12, { at: [1, 0, -1], turn: 90 }),
  orbit: orbit(start, 40),
  orbitCenter: orbit(start, -25, { center: [0, 0, 2] }),
  arc: arc(start, 35, { back: 2, rise: 0.5 }),
  push: pushThrough(start, { pos: [0, 1.5, -2], at: [0.5, 1.2, -6], fov: 45 }, { through: [0, 1.5, 2] }),
  pushAhead: pushThrough(start, 3, { fov: 40 }),
  reverse: reverse(crane(start, 3, { back: 2 })),
})
const sample = (m, n = 60) => Array.from({ length: n + 1 }, (_, i) => m(i / n))
const flat = (c) => [...c.pos, ...c.at, c.fov, c.roll]
// Per-frame velocity of a track of points, and the largest frame-to-frame change in it.
function motion(track) {
  const v = track.slice(1).map((p, i) => sub(p, track[i])),
    peak = Math.max(...v.map(len)),
    jump = Math.max(...v.slice(1).map((d, i) => len(sub(d, v[i]))))
  return { v, peak, jump }
}
// The camera's orientation each frame, exactly as world.js camera() sets it.
function rig() {
  const cam = new T.PerspectiveCamera(55, 9 / 16, 0.05, 1000)
  W.adopt(new T.Scene(), cam)
  return cam
}
const up = (cam) => new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion)

test('the presets and shoot() are exported from world.js beside camera()', () => {
  for (const k of ['truck', 'crane', 'topDown', 'orbit', 'arc', 'pushThrough', 'reverse', 'chain', 'pace'])
    assert.equal(W[k], presets[k], k)
  const cam = rig(),
    c = crane(start, 2)(0.5)
  assert.equal(W.shoot(c), c)
  assert.ok(close(cam.position.toArray(), c.pos))
  assert.equal(cam.fov, c.fov)
})

test('every preset starts exactly on its start pose and ends exactly on its end pose', () => {
  const from = { pos: [0, 1.6, 6], at: [0, 1.2, 0], fov: 50, roll: 0 }
  for (const [name, m] of Object.entries(all())) {
    const first = name === 'reverse' ? m.from : from
    assert.deepEqual(m(0), first, name)
    assert.deepEqual(m(-3), first, name)
    assert.deepEqual(m(1), m.to, name)
    assert.deepEqual(m(7), m.to, name)
    assert.deepEqual(m(12, [12, 40]), first, name)
    assert.deepEqual(m(40, [12, 40]), m.to, name)
    assert.deepEqual(m(26, [12, 40]), m(0.5), name)
  }
  const m = all()
  assert.deepEqual(m.truck.to.pos, [2, 1.6, 6])
  assert.deepEqual(m.truck.to.at, [2, 1.2, 0])
  assert.ok(close(m.crane.to.pos, [0, 4.6, 8], 1e-12))
  assert.deepEqual(m.crane.to.at, start.at)
  assert.deepEqual(m.push.to, { pos: [0, 1.5, -2], at: [0.5, 1.2, -6], fov: 45, roll: 0 })
  assert.equal(m.truckVia.to.fov, 44)
  assert.equal(m.craneDown.to.roll, 0.05)
  assert.deepEqual(m.reverse.to, from)
  assert.deepEqual(m.reverse(1), from)
  // A top-down ends height above the (moved) aim, pitch TOP below the horizon.
  const top = m.topDownTurn.to,
    d = sub(top.pos, top.at)
  assert.deepEqual(top.at, [1, 0, -1])
  assert.ok(Math.abs(d[1] - 12) < 1e-9)
  assert.ok(Math.abs(Math.atan2(d[1], Math.hypot(d[0], d[2])) - (TOP * Math.PI) / 180) < 1e-12)
})

test('each preset keeps its own geometry along the whole move', () => {
  const m = all()
  for (const c of sample(m.orbit)) {
    assert.ok(Math.abs(Math.hypot(c.pos[0], c.pos[2] - 0) - 6) < 1e-9, 'orbit keeps its radius')
    assert.ok(Math.abs(c.pos[1] - 1.6) < 1e-12, 'orbit keeps its height')
    assert.ok(close(c.at, start.at, 1e-12), 'orbit about the aim keeps the aim')
  }
  for (const c of sample(m.orbitCenter)) assert.ok(Math.abs(Math.hypot(c.at[0], c.at[2] - 2) - 2) < 1e-9)
  for (const c of sample(m.truck)) {
    assert.ok(close(sub(c.at, c.pos), sub(start.at, start.pos), 1e-12), 'truck keeps the view direction')
    assert.ok(Math.abs(c.pos[1] - 1.6) < 1e-12 && Math.abs(c.pos[2] - 6) < 1e-12, 'a truck slides sideways')
  }
  for (const c of sample(m.arc)) assert.deepEqual(c.at, start.at)
  assert.ok(Math.abs(Math.hypot(m.arc.to.pos[0], m.arc.to.pos[2]) - 8) < 1e-9, 'arc pulls back by back')
  // The push passes through its opening, and travels forward the whole way.
  const push = sample(m.push, 600)
  assert.ok(Math.min(...push.map((c) => len(sub(c.pos, [0, 1.5, 2])))) < 0.01)
  for (let i = 1; i < push.length; i++) assert.ok(push[i].pos[2] <= push[i - 1].pos[2] + 1e-12)
  // The aim moves evenly from the start view to the end view, never sideways and back.
  const aim = push.map((c) => Math.atan2(c.at[0] - c.pos[0], -(c.at[2] - c.pos[2])))
  for (let i = 1; i < aim.length; i++) assert.ok(aim[i] >= aim[i - 1] - 1e-12)
})

test('a move is a pure function of progress: repeat and shuffled seeks equal the sequential pass', () => {
  const order = Array.from({ length: 91 }, (_, i) => i),
    r = W.seeded(7)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  for (const [name, m] of Object.entries(all())) {
    const seq = order.map((_, f) => m(f, [0, 90])),
      seek = []
    for (const f of order) seek[f] = m(f, [0, 90])
    assert.deepEqual(seek, seq, name)
    assert.deepEqual(m(0.3), m(0.3), name)
    // A rebuilt move gives the same poses bit for bit.
    assert.deepEqual(sample(all()[name], 30), sample(m, 30), name)
  }
  const path = chain(start, [
    [0, 40, (p) => truck(p, 2)],
    [52, 90, (p) => topDown(p, 9)],
  ])
  const seq = order.map((_, f) => path(f)),
    seek = []
  for (const f of order) seek[f] = path(f)
  assert.deepEqual(seek, seq)
})

test('every move starts and ends at rest, and its velocity changes smoothly', () => {
  for (const [name, m] of Object.entries(all())) {
    const track = sample(m, 60)
    for (const [what, pick] of [
      ['pos', (c) => c.pos],
      ['at', (c) => c.at],
      ['lens', (c) => [c.fov, c.roll]],
    ]) {
      const { v, peak, jump } = motion(track.map(pick))
      if (peak < 1e-12) continue
      assert.ok(len(v[0]) < 0.01 * peak && len(v.at(-1)) < 0.01 * peak, name + ' ' + what + ' eases in and out')
      // A jump would be of the order of the peak. Easing over 60 frames changes it by about 5% a frame,
      // and a bend through a waypoint adds a little more.
      assert.ok(jump < 0.15 * peak, name + ' ' + what + ' velocity jumps by ' + jump / peak)
    }
    // The turn of the view eases too: no snap in orientation.
    const cam = rig(),
      q = track.map((c) => (W.shoot(c), cam.quaternion.clone())),
      w = q.slice(1).map((r, i) => r.angleTo(q[i])),
      top = Math.max(...w)
    if (top < 1e-12) continue
    assert.ok(w[0] < 0.01 * top && w.at(-1) < 0.01 * top, name + ' turn eases in and out')
    for (let i = 1; i < w.length; i++) assert.ok(Math.abs(w[i] - w[i - 1]) < 0.12 * top, name + ' turn is smooth')
  }
})

test('chained presets join with no jump in velocity, with or without a hold between them', () => {
  // A step can also be a ready move, here a descent from the same top-down view to a lower ground view.
  const ground = { pos: [2, 1.4, 5], at: [2, 1.2, 0], fov: 50 }
  for (const steps of [
    [
      [0, 40, (p) => truck(p, 2)],
      [40, 80, (p) => crane(p, 3, { back: 2 })],
      [80, 130, (p) => topDown(p, 12)],
      [130, 175, reverse(topDown(ground, 12))],
    ],
    [
      [10, 45, (p) => orbit(p, 30)],
      [60, 100, (p) => arc(p, -40, { back: 1.5 })],
      [100, 145, (p) => pushThrough(p, 4)],
    ],
  ]) {
    const path = chain(start, steps),
      frames = Array.from({ length: 181 }, (_, f) => path(f))
    assert.deepEqual(frames[0], { ...start, roll: 0 })
    assert.deepEqual(frames[180], path.end)
    let end = path.start
    for (const [a, b] of steps) {
      assert.ok(close(flat(path(a)), flat(end), 1e-9), 'a step starts where the last one stopped')
      end = path(b)
    }
    for (const pick of [(c) => c.pos, (c) => c.at]) {
      const { v, peak, jump } = motion(frames.map(pick))
      if (peak < 1e-12) continue
      assert.ok(jump < 0.15 * peak, 'velocity jumps by ' + jump / peak)
      for (const [a] of steps) assert.ok(len(v[a]) < 0.02 * peak && len(v[a - 1] ?? [0]) < 0.02 * peak)
    }
  }
  assert.deepEqual(chain(start, [[0, 40, (p) => truck(p, 2)]])(41), truck(start, 2).to)
  // The same check catches an unsmoothed join: a linear move after a hold starts at full speed.
  const lin = Array.from({ length: 61 }, (_, f) => [Math.min(1, Math.max(0, (f - 20) / 40)) * 2, 0, 0])
  assert.ok(motion(lin).jump >= 0.99 * motion(lin).peak)
})

test('topDown keeps the frame upright: the top keeps the heading, with no snap at the vertical', () => {
  const cam = rig()
  for (const [from, turn] of [
    [start, 0],
    [{ pos: [-6, 2, 1], at: [0, 0.5, 1] }, 0],
    [{ pos: [3, 1, -4], at: [0, 1, 0] }, 90],
  ]) {
    const m = topDown(from, 15, { turn }),
      h = sub(from.at, from.pos),
      a = (Math.atan2(h[0], h[2]) * 180) / Math.PI + turn,
      heading = [Math.sin((a * Math.PI) / 180), 0, Math.cos((a * Math.PI) / 180)]
    let prev = null
    for (const c of sample(m, 90)) {
      W.shoot(c)
      const u = up(cam)
      assert.ok(u.toArray().every(Number.isFinite))
      // The top of the frame never tips backward over the camera.
      assert.ok(u.y > -1e-9)
      if (prev) assert.ok(u.angleTo(prev) < 0.06, 'the top of the frame moves smoothly')
      prev = u
      const [x, y] = W.screen(...c.at)
      assert.ok(Math.abs(x - 270) < 1e-6 && Math.abs(y - 480) < 1e-6, 'the aim stays centred')
    }
    assert.ok(prev.dot(new T.Vector3(...heading)) > 0.9999, 'the top points the way the camera faced')
  }
  // Straight down has no heading: lookAt snaps the top to −z, a quarter turn off a view along +x.
  W.camera([0, 15, 0], [0, 0, 0])
  assert.ok(up(cam).z < -0.99)
  W.shoot(topDown({ pos: [-6, 2, 0], at: [0, 0, 0] }, 15).to)
  assert.ok(up(cam).x > 0.9999)
  assert.throws(() => topDown(start, 10, { pitch: 90 }), /pitch/)
})

test('the presets drive camera() and the framing guards pass on the aim through every move', () => {
  const cam = rig()
  for (const [name, m] of Object.entries(all())) {
    for (let f = 0; f <= 45; f++) {
      const c = W.shoot(m(f, [0, 45])),
        [x, y, z] = W.screen(...c.at)
      assert.ok(Math.abs(x - 270) < 1e-6 && Math.abs(y - 480) < 1e-6, name + ' keeps the aim centred')
      assert.deepEqual(framing([{ name: 'subject', x, y, z, r: 90 }]), [], name)
      assert.equal(cam.fov, c.fov)
    }
  }
})

test('pace reports peak travel and turn per frame', () => {
  const m = all(),
    e = (u) => T.MathUtils.smootherstep(u, 0, 1),
    t = pace(m.truck, 30)
  assert.equal(t.turn, 0)
  assert.ok(Math.abs(t.speed - 2 * (e(16 / 30) - e(15 / 30))) < 1e-12)
  const o = pace(m.orbit, 60)
  assert.ok(o.turn > 0 && o.turn < 1.5 && o.speed > 0)
  // Over more frames the same move is slower.
  assert.ok(pace(m.arc, 60).turn < pace(m.arc, 20).turn)
  const path = chain(start, [[0, 30, m.truck]])
  assert.deepEqual(pace(path, [0, 30]), t)
  assert.throws(() => pace(m.truck, 0), /frames/)
  assert.throws(() => pace(m.truck, [0, 30]), /frames/)
  assert.throws(() => pace(path, 30), /frames/)
})

test('values stay finite and unusable moves are refused when they are made', () => {
  for (const m of Object.values(all())) for (const c of sample(m, 120)) assert.ok(flat(c).every(Number.isFinite))
  const bad = [
    [() => truck(start, NaN), /finite/],
    [() => truck({ pos: [0, 1, 0], at: [0, 1, 0] }, 1), /differ/],
    [() => truck({ pos: [0, 'a', 0], at: [0, 1, 0] }, 1), /three finite/],
    [() => truck({ pos: [0, 5, 0], at: [0, 0, 0] }, 1), /heading/],
    [() => crane(start, 30, { back: -6 }), /straight up or down/],
    [() => topDown(start, -1), /above/],
    [() => arc(start, 20, { back: -7 }), /outside/],
    [() => pushThrough(start, { pos: [0, 1.6, 9], at: [0, 1.6, 0] }), /ahead/],
    [() => pushThrough(start, { pos: [0, 1.6, 4], at: [0, 1.6, 12] }), /around/],
    [() => pushThrough(start, -2), /positive/],
    [() => reverse((u) => u), /camera move/],
    [() => truck(start, 2, { via: 4 }), /three finite/],
    [
      () =>
        crane(start, 1, {
          via: [
            [0, 2, 6],
            [0, 2],
          ],
        }),
      /three finite/,
    ],
    [() => truck(start, 2)(NaN), /finite/],
    [() => truck(start, 2)(3, [5, 5]), /range/],
    [() => chain(start, []), /at least one/],
    [() => chain(start, [[0, 10, 'truck']]), /not a camera move/],
    [() => chain(start, [[0, 10, truck({ pos: [1, 1, 1], at: [0, 0, 0] }, 1)]]), /starts away/],
    [
      () =>
        chain(start, [
          [0, 20, (p) => truck(p, 1)],
          [10, 30, (p) => crane(p, 1)],
        ]),
      /after the end of the previous/,
    ],
  ]
  for (const [fn, msg] of bad) assert.throws(fn, msg)
  // A waypoint can be one point, a list of points or a Vector3; an empty list is a straight move.
  const one = truck(start, 2, { via: [1, 2, 6] })
  assert.deepEqual(sample(truck(start, 2, { via: [[1, 2, 6]] })), sample(one))
  assert.deepEqual(sample(truck(start, 2, { via: new T.Vector3(1, 2, 6) })), sample(one))
  assert.deepEqual(sample(truck(start, 2, { via: [] })), sample(truck(start, 2)))
  assert.ok(Math.max(...sample(one, 600).map((c) => c.pos[1])) > 1.99)
  // A move made from a pose leaves that pose untouched, and its ends are copies.
  const p = structuredClone(start),
    m = truck(p, 1)
  m.to.pos[0] = 99
  m(0.5).pos[0] = 99
  assert.deepEqual(p, start)
  assert.equal(m.to.pos[0], 1)
})
