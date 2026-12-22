import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { checkStaging, captionBox } from './src/staging.js'
import { validate } from './src/rules.js'
import { castActor, continuityWarnings } from './src/continuity.js'
import { beginActorFrame, watchActor, collectActors } from './src/actorReview.js'
import * as W from './src/world.js'
const key = { frame: 0, pos: [0, 0, 5], at: [0, 0, 0], fov: 45, roll: 0 }
const scene = {
  shot: 'A',
  cut: 0,
  camera: 'front',
  action: 'walk',
  sound: 'steps',
  verify: 'eyes',
  transitionIn: 'cut',
  cameraTrack: [key],
}
const film = {
  scenes: [scene],
  fps: 30,
  title: 'Turn',
  durationInFrames: 6,
  phrases: [],
  cast: [{ id: 'performer' }],
  review: [{ actors: ['performer'], start: 0, end: 5 }],
}
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' vs ' + y)
test('staging checks are reached through ordinary plan validation', () => {
  validate(film, ['A'])
  for (const sc of [{ cameraTrack: [] }, { reframe: [] }, { cameraTrack: [key, key] }])
    assert.throws(() => validate({ ...film, scenes: [{ ...scene, ...sc }] }, ['A']))
  for (const r of [
    { actors: ['absent'] },
    { actors: ['performer', 'performer'] },
    { composition: { subjects: [] } },
  ])
    assert.throws(() => validate({ ...film, review: [{ ...r, start: 0, end: 3 }] }, ['A']))
  assert.throws(() => checkStaging({ ...film, continuityLimits: { gaze: -1 } }))
})
test('tracked pose overrides a shot preset before camera-dependent guards run', () => {
  W.adopt(new T.Scene(), new T.PerspectiveCamera(55, 9 / 16, 0.05, 200))
  W.frame(14, undefined, key)
  assert.deepEqual(W.shoot({ pos: [2, 5, 9], at: [0, 1, 0] }), key)
  assert.deepEqual(W.cam.position.toArray(), key.pos)
  const [x, y] = W.screen(1, 0, 0)
  W.frame(14, undefined, key, { x: 17, y: -9, scale: 1.35, roll: 0 })
  W.camera()
  const [sx, sy] = W.screen(1, 0, 0)
  near(sx, 270 + (x - 270) * 1.35 + 17)
  near(sy, y - 9)
  W.frame(12.5, undefined, key, { x: 0, y: 0, scale: 1, roll: Math.PI / 2 })
  W.camera()
  near(W.screen(1, 0, 0)[1], 480 + x - 270)
  W.frame(0)
  W.camera(key.pos, key.at, key.fov)
  near(W.screen(1, 0, 0)[0], x)
  near(W.screen(1, 0, 0)[1], y)
})
test('caption review uses the dock and measured text for each rendering path', () => {
  const ctx = { measureText: (text) => ({ width: text.length * 10 }) },
    q = { start: 0, end: 4, text: 'Here' }
  const p = { ...film, phrases: [q] }
  assert.equal(captionBox(ctx, p, { captionY: 440 }, 0).y, 440)
  assert.equal(captionBox(ctx, { ...p, proof: true }, scene, 1).x, 239)
  assert.equal(captionBox(ctx, { ...p, captionStyle: { pop: [0.5, 1.2] } }, scene, 1).scale, 1.2)
  assert.equal(captionBox(ctx, { ...p, captions: false }, scene, 0), undefined)
  assert.equal(captionBox(ctx, p, scene, 4), undefined)
})
test('the preflight collector checks actor presence and compares reconstructed rigs across cuts', () => {
  const cam = new T.PerspectiveCamera(45, 9 / 16, 0.05, 200)
  cam.position.set(0, 0, 4)
  const take = (f, shot, color) => {
    beginActorFrame()
    const actor = castActor(film, 'performer', new T.Scene(), (scene) => {
      const root = new T.Group(),
        head = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ color }))
      root.add(head)
      scene.add(root)
      return { root, head, update() {} }
    })
    watchActor(actor)
    return collectActors(film, cam, f, shot).samples[0]
  }
  const a = take(2, 'first', 'orange'),
    b = take(3, 'second', 'orange')
  assert.deepEqual(continuityWarnings([b, a]), [])
  assert.match(continuityWarnings([a, take(3, 'second', 'blue')])[0].reason, /appearance/)
  beginActorFrame()
  assert.equal(collectActors(film, cam, 4, 'second').issues.length, 1)
  assert.equal(collectActors(film, cam, 5, 'second').issues.length, 0)
})

test('one styled caption can ease in differently without changing adjacent cards or bounds', () => {
  const ctx = { measureText: () => ({ width: 60 }) },
    scene = { captionY: 630 }
  const plan = {
    scenes: [scene],
    phrases: [
      { start: 0, end: 5, captionPop: [0.8, 0.96, 1], text: 'One' },
      { start: 5, end: 10, text: 'Two' },
    ],
    captionStyle: { pop: [0.6, 1] },
  }
  checkStaging(plan)
  for (const [frame, expected] of [
    [0, 0.8],
    [1, 0.96],
    [4, 1],
    [5, 0.6],
    [6, 1],
  ])
    near(captionBox(ctx, plan, scene, frame).half, 36 * expected)
  assert.throws(() => checkStaging({ ...plan, captionStyle: undefined }), /captionPop/)
  plan.phrases[0].captionPop = [1, Infinity]
  assert.throws(() => checkStaging(plan), /captionPop/)
})
