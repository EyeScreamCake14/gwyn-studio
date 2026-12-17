import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from './node_modules/three/build/three.module.js'
import { visibleTarget } from './src/continuity.js'
import { solvePoint } from './src/hand2d.js'
import { inkInsert } from './src/insert.js'
import { checkGestures, handGuard, insertGuard, gestureSamples, stepWarnings } from './src/gestures.js'
import { frameWarnings } from './src/rules.js'
const base = { id: 'guide', kind: 'point', target: 'lamp', active: [4, 14] }
const plan = (g = {}) => ({ review: [{ start: 0, end: 18, gesture: { ...base, ...g } }] })
const lamp = { name: 'lamp', x: 369, y: 330, z: 0, r: 22, visible: true }
function actor(override = {}, bind = {}) {
  const p = solvePoint({ shoulder: [130, 400], target: [369, 330], scale: 0.6, clearance: 30 })
  return handGuard(
    'guide',
    { ...p, ...override },
    {
      anchor: [130, 400],
      arm: [73 * 0.6, 71 * 0.6],
      digits: [13.3 * 0.6, 9.4 * 0.6, 7.5 * 0.6],
      face: [90, 282, 55],
      sleeve: 9,
      ...bind,
    },
  )
}
const warn = (h = actor(), t = lamp, g = {}, f = 6) =>
  frameWarnings([h, t], plan(g), f)
    .map((v) => v.reason || v.name)
    .join(' ')
test('a registered point has a distinct target and valid range inside a shot', () => {
  checkGestures(plan(), [0, 18])
  for (const g of [
    { id: ' ' },
    { target: 'guide' },
    { kind: 'push' },
    { active: [4, 19] },
    { maxStep: Infinity },
    { insert: 1 },
  ])
    assert.throws(() => checkGestures(plan(g), [0, 18]))
  assert.throws(() => checkGestures(plan(), [0, 7]))
  assert.throws(() => checkGestures({ review: [...plan().review, ...plan().review] }, [0]))
  assert.deepEqual(frameWarnings([lamp], {}, 0), [])
  assert.match(frameWarnings([actor()], {}, 0)[0].reason, /no gesture/)
  assert.match(frameWarnings([lamp], plan(), 0)[0].reason, /missing or duplicate/)
})
test('sleeve, shoulder, arm lengths, wrist and anatomical finger segments have independent checks', () => {
  assert.equal(warn(), '')
  assert.match(warn(actor({ shoulder: [104, 400] })), /slipped/)
  assert.match(warn(actor({ wrist: [145, 411] })), /arm length/)
  assert.match(warn(actor({ angle: 2 })), /wrist bend/)
  assert.match(warn(actor({ index3D: null })), /three index/)
  assert.match(warn(actor({}, { digits: [10, 10, 10] })), /stretching/)
  assert.match(warn(actor({}, { face: [132, 395, 44] })), /crosses face/)
  assert.match(warn(actor({}, { project: ([x, y]) => [x - 150, y] })), /clipped/)
})
test('look through the actual last segment, allow the approach, reject a covered or hidden target', () => {
  assert.equal(warn(actor({ open: 0.1 }), lamp, {}, 3), '')
  assert.match(warn(actor({ open: 0.1 })), /still curled/)
  const index = actor().hand.index3D
  index[3] = index[2].map((a, i) => a + (i === 1 ? 4.5 : 0))
  assert.match(warn(actor({ index3D: index })), /misses/)
  const a = actor()
  assert.match(warn(a, { ...lamp, x: a.x + 7, y: a.y }), /covers/)
  assert.match(warn(a, { ...lamp, x: 90 }), /misses/)
  assert.match(warn(a, { ...lamp, visible: false }), /hidden/)
  assert.match(warn(a, { ...lamp, occludedBy: 'wall' }), /hidden/)
  assert.match(warn(a, { ...lamp, x: NaN }), /hidden/)
  a.hand.aimedAt = 'wrong'
  assert.match(warn(a), /differs/)
})
test('real target must remain attached, on camera layers and visible through ancestors and materials', () => {
  const cam = new T.PerspectiveCamera(),
    scene = new T.Scene(),
    group = new T.Group()
  const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial())
  group.add(mesh)
  cam.position.z = 3
  const visible = () => visibleTarget(cam, 'box', mesh, 20).visible
  assert.equal(visible(), false)
  scene.add(group)
  assert.equal(visible(), true)
  group.visible = false
  assert.equal(visible(), false)
  group.visible = true
  mesh.layers.set(3)
  assert.equal(visible(), false)
  mesh.layers.set(0)
  mesh.material.visible = false
  assert.equal(visible(), false)
})
function insert(overrides = {}) {
  return inkInsert({ id: 'guide', tip: [274, 330], angle: 0, scale: 1.6, ...overrides }).guard
}
test('ink close-ups keep their pad on the projected socket, with a gap only for pointing', () => {
  assert.equal(warn(insert(), lamp, { insert: true }), '')
  const press = { insert: true, kind: 'press' }
  assert.match(warn(insert(), lamp, press), /broken press/)
  assert.equal(warn(insert({ tip: [369, 330], socket: [369, 330], tolerance: 0.4 }), lamp, press), '')
  assert.match(warn(insert({ socket: [369, 330], tolerance: 0.4 }), lamp, press), /broken press/)
  const mesh = insertGuard(
    'guide',
    { tip: [369, 330, 0], pad: [369, 330, 0], axis: [1, 0, 0] },
    (...p) => p,
    { socket: [369, 330, 0.5], tolerance: 0.003 },
  )
  assert.match(warn(mesh, lamp, { insert: true, kind: 'grip' }), /broken grip/)
})
test('a cut permits a camera jump but retains the same glove across angles and close-ups', () => {
  const sample = (a, f, start = 0) => ({ ...gestureSamples([a, lamp], plan(), f)[0], start })
  const old = sample(actor(), 5),
    close = sample(insert(), 6, 6)
  assert.deepEqual(stepWarnings([old, close]), [])
  const newColor = sample(insert({ palette: { sleeve: '#812236' } }), 6, 6)
  const switched = sample(
    insertGuard('guide', { tip: [269, 330, 0], axis: [1, 0, 0], pad: [268, 330, 0] }, (...p) => p),
    6,
    6,
  )
  for (const change of [newColor, switched]) {
    assert.match(stepWarnings([old, change])[0].reason, /renderer or palette/)
    assert.deepEqual(stepWarnings([old, { ...change, id: 'different actor' }]), [])
  }
  const moved = sample(insert({ tip: [100, 330] }), 7, 6)
  assert.match(stepWarnings([close, moved])[0].reason, /jumps/)
  assert.deepEqual(stepWarnings([close, { ...moved, start: 7 }]), [])
})
