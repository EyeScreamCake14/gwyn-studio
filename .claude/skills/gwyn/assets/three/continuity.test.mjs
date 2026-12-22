import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {
  actorSample,
  aimGaze,
  castActor,
  contact,
  continuityWarnings,
  gripProp,
  poseTrack,
  sightline,
} from './src/continuity.js'
import { framing } from './src/rules.js'

const spec = { id: 'courier', type: 'toon3d', coat: '#ce9f72' }
const plan = { cast: [spec] }
const camera = (x = 0) => {
  const cam = new T.PerspectiveCamera(42, 9 / 16, 0.01, 200)
  cam.position.set(x, 1, 6)
  cam.lookAt(0, 1, 0)
  return cam
}
// Two independent trees, just like shot factories. The fixture needs no WebGL.
function rig(parent, cast) {
  const root = new T.Group()
  parent.add(root)
  const part = (x, y, color) => {
    const m = new T.Mesh(new T.SphereGeometry(0.1), new T.MeshBasicMaterial({ color }))
    m.position.set(x, y, 0)
    root.add(m)
    return m
  }
  const leftHand = part(-0.4, 1, cast.coat),
    rightHand = part(0.4, 1, cast.coat),
    head = part(0, 1.5, 'white')
  function update({ lift = 0, turn = 0 }) {
    rightHand.position.y = 1 + lift
    rightHand.rotation.z = turn
  }
  return { root, head, leftHand, rightHand, update }
}
function fixture() {
  const scene = new T.Scene()
  const actor = castActor(plan, 'courier', scene, rig)
  const prop = new T.Group()
  scene.add(prop)
  return { scene, actor, prop, cam: camera() }
}
const warn = (samples, limits) =>
  continuityWarnings(samples, limits)
    .map((w) => w.reason)
    .join('; ')
test('toon3d exposes the real animated hand meshes without changing its default appearance', (t) => {
  const original = globalThis.document
  t.after(() => {
    if (original) globalThis.document = original
    else delete globalThis.document
  })
  const c = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ getContext: () => c }) }
  const actor = castActor(plan, 'courier', new T.Scene())
  const a = actorSample(actor, camera(), 4, { shot: 'wide' })
  actor.update({ right: 0.7 })
  const b = actorSample(actor, camera(), 5, { shot: 'close' })
  assert.equal(actor.root.userData.castId, 'courier')
  assert.ok(actor.leftHand.isMesh && actor.rightHand.isMesh)
  assert.ok(b.marks.head.radius > 25 && b.marks.head.radius < 100)
  assert.equal(b.drift, false)
  assert.deepEqual(b.marks.leftHand, a.marks.leftHand)
  assert.notDeepEqual(b.marks.rightHand, a.marks.rightHand)
  assert.match(warn([b, a]), /pose jumps at rightHand/)
})
test('pose keys snapshot author input, clamp outside the track and seek at subframes', () => {
  const keys = [
    { frame: 1, pose: { yaw: 0, blink: false, mouth: 'rest' } },
    { frame: 4, pose: { yaw: 2, blink: true, mouth: 'open' } },
  ]
  const at = poseTrack(keys)
  keys[1].pose.yaw = 8
  assert.deepEqual(at(2.5), { yaw: 1, blink: false, mouth: 'rest' })
  assert.equal(at(0).yaw, 0)
  assert.equal(at(7).yaw, 2)
  assert.equal(at(4).mouth, 'open')
  const a = at(1.75)
  at(4)
  assert.deepEqual(at(1.75), a)
  for (const bad of [
    [],
    [keys[1], keys[0]],
    [keys[0], keys[0]],
    [keys[0], { frame: 5, pose: { yaw: 1 } }],
    [{ frame: 2, pose: { yaw: Infinity } }],
  ])
    assert.throws(() => poseTrack(bad))
  assert.throws(() => at(NaN))
})
test('duplicate actors, malformed rigs, disconnected hands and non-finite controls are rejected', () => {
  const { scene, actor, cam, prop } = fixture()
  for (const cast of [
    [],
    [spec, spec],
    [{ ...spec, coat: 'oops' }],
    [{ ...spec, height: -1 }],
    [{ ...spec, outline: NaN }],
  ])
    assert.throws(() => castActor({ cast }, spec.id, scene))
  assert.throws(() => castActor(plan, spec.id, scene, () => ({})))
  assert.throws(() => gripProp(actor.leftHand, prop, { id: 'x', socket: [0] }))
  assert.throws(() => gripProp(actor.leftHand, prop, { id: 'x', release: 2.1 }))
  assert.throws(() => aimGaze(actor.head, actor.head))
  assert.throws(() => continuityWarnings([], { stride: -1 }))
  assert.throws(() => continuityWarnings([], { tolerance: 1 }))
  const a = actorSample(actor, cam, 0, { shot: 's' })
  assert.throws(() => continuityWarnings([a, a]))
  actor.leftHand.removeFromParent()
  assert.throws(() => actorSample(actor, cam, 1, { shot: 's' }), /Detached/)
})
test('signature survives property order changes and catches changed casting, scales and tint', () => {
  const { scene, actor, cam } = fixture()
  const other = castActor({ cast: [{ coat: spec.coat, type: spec.type, id: spec.id }] }, spec.id, scene, rig)
  const start = actorSample(actor, cam, 0, { shot: 'a' })
  const check = (a) => warn([start, actorSample(a, cam, 20, { shot: 'b' })])
  assert.equal(check(other), '')
  other.root.scale.setScalar(1.2)
  assert.match(check(other), /appearance/)
  other.root.scale.setScalar(1)
  other.head.material.color.set('red')
  assert.match(check(other), /appearance/)
  assert.match(check(castActor({ cast: [{ ...spec, coat: '#224488' }] }, spec.id, scene, rig)), /appearance/)
})
test('off-axis camera and rotated root preserve gaze and project named hands in output pixels', () => {
  const { actor, cam } = fixture()
  const goal = [1, 2, 5]
  actor.root.rotation.y = 0.45
  aimGaze(actor.head, goal)
  const sample = (frame, opts) => actorSample(actor, cam, frame, { shot: 'wide', lookAt: goal, ...opts })
  const a = sample(2),
    b = sample(3, { width: 1080, height: 1920 })
  assert.ok(a.miss < 1e-6)
  assert.equal(a.marks.head.x * 2, b.marks.head.x)
  assert.equal(a.marks.leftHand.y * 2, b.marks.leftHand.y)
  actor.rightHand.visible = false
  assert.match(warn([sample(4)], { required: ['rightHand'] }), /clipped/)
  actor.head.rotation.y += 0.6
  assert.match(warn([sample(5)]), /gaze misses/)
})
test('grip aligns independent transformed sockets and releases ballistically on shuffled seeks', () => {
  const { actor, prop, scene, cam } = fixture()
  const parent = new T.Group()
  scene.add(parent)
  parent.add(prop)
  parent.rotation.y = 0.5
  parent.position.set(2, 1, 0)
  parent.scale.setScalar(0.85)
  prop.scale.setScalar(1.6)
  prop.rotation.z = 0.2
  actor.root.rotation.y = 0.4
  const pose = (f) => actor.update({ lift: f / 100, turn: f / 40 })
  pose(5)
  const carry = gripProp(actor.rightHand, prop, {
    id: 'key',
    grip: [0.05, 0, 0.01],
    socket: [0.03, 0.2, 0.02],
    release: 5,
    velocity: [1, 2, 0],
    acceleration: [0, -6, 0],
    fps: 10,
  })
  const seek = (f) => {
    pose(f)
    carry.seek(f)
    return actorSample(actor, cam, f, { shot: f < 5 ? 'a' : 'b', prop: carry })
  }
  const frames = [3, 4, 5, 6, 7, 8, 9, 10].map(seek)
  assert.equal(warn(frames), '')
  for (const f of [9, 3, 4, 8, 5, 6, 10, 4]) assert.deepEqual(seek(f), frames[f - 3])
  const [x, y] = frames[2].held.position
  assert.ok(Math.abs(frames.at(-1).held.position[0] - x - 0.5) < 1e-8)
  assert.ok(Math.abs(frames.at(-1).held.position[1] - y - 0.25) < 1e-8)
  seek(4)
  prop.position.x += 0.12
  assert.match(warn([actorSample(actor, cam, 4, { shot: 'a', prop: carry })]), /broken grip/)
  seek(5)
  actor.rightHand.position.x += 0.1
  assert.match(warn([actorSample(actor, cam, 5, { shot: 'b', prop: carry })]), /release jumps/)
  seek(7)
  prop.rotation.x += 0.5
  assert.match(warn([actorSample(actor, cam, 7, { shot: 'b', prop: carry })]), /trajectory/)
})
test('paired review on the same two cut frames with six isolated defects and two controls', () => {
  const result = []
  for (const kind of ['steady', 'camera', 'offset', 'wrist', 'hand', 'coat', 'gaze', 'pose']) {
    const guards = [],
      records = []
    for (const f of [29, 30]) {
      const { actor, prop } = fixture()
      const edit = f === 30 ? kind : 'steady'
      const cam = camera(edit === 'camera' ? 1.5 : 0)
      const wrist = edit === 'hand' ? actor.leftHand : actor.rightHand
      if (edit === 'pose') actor.update({ lift: 0.35 })
      if (edit === 'wrist') wrist.rotation.z = 1.2
      if (edit === 'coat') actor.leftHand.material.color.set('blue')
      const target = [0, 1.5, 5]
      aimGaze(actor.head, edit === 'gaze' ? [3, 1.5, 5] : target)
      const carry = gripProp(wrist, prop, { id: 'key' })
      // Prepare exactly the same edited scene for both reviews. The socket and
      // wrist origins coincide in this fixture except for the deliberate offset.
      prop.position.copy(wrist.position)
      prop.quaternion.copy(wrist.quaternion)
      if (edit === 'offset') prop.position.x += 0.1
      const hand = wrist.getWorldPosition(new T.Vector3())
      const socket = prop.getWorldPosition(new T.Vector3())
      guards.push(contact(sightline(cam, 'key', hand, 6), hand, socket, 0.015))
      records.push(
        actorSample(actor, cam, f, { shot: f === 29 ? 'wide' : 'close', prop: carry, lookAt: target }),
      )
    }
    const legacy = framing(guards).length > 0
    result.push([legacy, legacy || continuityWarnings(records).length > 0])
  }
  assert.deepEqual(result.slice(0, 2), [
    [false, false],
    [false, false],
  ])
  assert.deepEqual(
    result.slice(2).map(([old]) => old),
    [true, false, false, false, false, false],
  )
  assert.ok(result.slice(2).every(([, now]) => now))
})
test('dropping a grip, duplicate ownership, camera cuts and malformed records are distinct', () => {
  const { actor, prop, cam, scene } = fixture()
  const grip = gripProp(actor.rightHand, prop, { id: 'key' })
  grip.seek(0)
  const initial = actorSample(actor, cam, 0, { shot: 'a', prop: grip })
  const dropped = actorSample(actor, cam, 1, { shot: 'b' })
  assert.match(warn([initial, dropped]), /hand changed/)
  const other = castActor({ cast: [{ ...spec, id: 'clerk' }] }, 'clerk', scene, rig)
  const duplicate = gripProp(other.rightHand, prop, { id: 'key' })
  assert.match(warn([initial, actorSample(other, cam, 0, { shot: 'a', prop: duplicate })]), /multiple actors/)
  const corrupt = structuredClone(initial)
  corrupt.held.gap = NaN
  assert.throws(() => warn([corrupt]), /Invalid contact/)
  cam.position.x = 0.5
  const sameShot = actorSample(actor, cam, 1, { shot: 'a', prop: grip })
  assert.match(warn([initial, sameShot], { screen: 10 }), /screen jump/)
  assert.equal(warn([initial, { ...sameShot, shot: 'b' }], { screen: 10 }), '')
})
