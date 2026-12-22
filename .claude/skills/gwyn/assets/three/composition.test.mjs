import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { framing } from './src/rules.js'
import {
  checkComposition,
  compositionGuards,
  compositionReport,
  compositionWarnings,
  boxMetrics,
} from './src/composition.js'

const ortho = () => {
  const c = new T.OrthographicCamera(-270, 270, 480, -480, 0.1, 2000)
  c.position.z = 1000
  return c
}
const perspective = () => {
  const c = new T.PerspectiveCamera(90, 9 / 16, 0.1, 2000)
  c.position.z = 480
  return c
}
function block(x = 270, y = 480, w = 100, h = 100, d = 2) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial())
  m.position.set(x - 270, 480 - y, 0)
  return m
}
const target = (id = 'front', box = [220, 430, 320, 530]) => ({ id, box })
function plan(subjects = [target()], extra = {}) {
  return { durationInFrames: 9, review: [{ start: 2, end: 7, composition: { subjects, ...extra } }] }
}
const inspect = (camera, object, settings = plan()) =>
  compositionReport(compositionGuards(camera, { subjects: [{ id: 'front', object }] }), settings, 4)
const reasons = (r) => r.warnings.map((w) => w.reason)
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b)

test('composition is opt-in and ordinary guards cannot replace required measurements', () => {
  const existing = { durationInFrames: 9, review: [{ start: 2, end: 7, continuous: true }] }
  checkComposition(existing)
  const guards = [{ name: 'front', x: 270, y: 480, r: 3, z: 0 }]
  assert.deepEqual(compositionWarnings(guards, existing, 4), [])
  assert.deepEqual(compositionWarnings(guards, plan(), 1), [])
  assert.deepEqual(compositionWarnings(guards, plan(), 7), [])
  assert.match(compositionWarnings(guards, plan(), 4)[0].reason, /missing/)
})

test('same in-frame centres, poor scale and swapped blocking are detected independently', () => {
  const camera = ortho(),
    left = block(150, 375, 140, 200),
    right = block(390, 375, 140, 200)
  const targets = plan([target('host', [80, 275, 220, 475]), target('guest', [320, 275, 460, 475])])
  const pose = () => {
    const guards = compositionGuards(camera, {
      subjects: [
        { id: 'guest', object: right },
        { id: 'host', object: left },
      ],
    })
    assert.deepEqual(framing(guards), [])
    return compositionReport(guards, targets, 3)
  }
  const baseline = pose()
  assert.deepEqual(baseline.warnings, [])
  close(baseline.subjects[0].iou, 1)
  left.scale.setScalar(0.5)
  const tooSmall = pose()
  close(tooSmall.subjects[0].centerError, 0)
  close(tooSmall.subjects[0].iou, 0.25)
  close(tooSmall.subjects[0].sizeError, 0.5)
  assert.deepEqual(reasons(tooSmall), ['relative size error', 'box IoU below minimum'])
  assert.ok(tooSmall.warnings.every((w) => w.name === 'host'))
  left.scale.setScalar(1)
  left.position.x = 120
  right.position.x = -120
  const swapped = pose()
  assert.equal(swapped.subjects.length, 2)
  for (const result of swapped.subjects) {
    close(result.centerError, 240)
    close(result.iou, 0)
  }
  assert.equal(swapped.warnings.filter((w) => w.reason === 'centroid error').length, 2)
})

test('animated camera and object ancestors, sockets, local bounds and interpolated targets seek exactly', () => {
  const camera = ortho(),
    dolly = new T.Group(),
    root = new T.Group(),
    socket = new T.Object3D()
  dolly.add(camera)
  root.add(socket)
  socket.position.x = 20
  const t = plan([
    {
      ...target(),
      endBox: [260, 430, 360, 530],
      landmarks: { pin: { at: [290, 480], endAt: [330, 480], maxError: 0 } },
    },
  ])
  checkComposition(t)
  const run = (f) => {
    root.position.x = 12 * (f - 2)
    dolly.position.x = 2 * (f - 2)
    const guards = compositionGuards(camera, {
      subjects: [
        {
          id: 'front',
          object: root,
          bounds: [
            [-50, -50, 0],
            [50, 50, 0],
          ],
          landmarks: { pin: socket },
        },
      ],
    })
    return compositionReport(guards, t, f)
  }
  for (const f of [6, 4, 2, 6, 3]) {
    const r = run(f)
    assert.deepEqual(r.warnings, [])
    close(r.subjects[0].landmarks[0].actual[0], 290 + 10 * (f - 2))
  }
  socket.position.y = 14
  assert.deepEqual(reasons(run(4)), ['landmark error pin'])
})

test('derived bounds move with rotated geometry and omit invisible children', () => {
  const group = new T.Group(),
    m = block(270, 480, 60, 120),
    hidden = block(100, 200)
  hidden.visible = false
  group.add(m, hidden)
  group.rotation.z = Math.PI / 2
  const r = inspect(ortho(), group, plan([target('front', [210, 450, 330, 510])]))
  assert.deepEqual(r.warnings, [])
  close(r.subjects[0].width, 120)
  group.visible = false
  assert.match(reasons(inspect(ortho(), m))[0], /unprojectable/)
})

test('a point can clear the edge while its box violates asymmetric margins', () => {
  const camera = ortho(),
    prop = block(55, 480)
  const r = inspect(camera, prop, plan([{ ...target('front', [5, 430, 105, 530]), margin: [8, 1, 1, 1] }]))
  assert.deepEqual(reasons(r), ['insufficient left margin'])
  close(r.warnings[0].actual, 5)
  const clipped = boxMetrics([-20, 10, 80, 110], [0, 10, 80, 110])
  close(clipped.visibleFraction, 0.8)
  close(clipped.iou, 0.8)
})

test('caption overlap at the edge is measured even when the centre is clear', () => {
  const guards = compositionGuards(ortho(), { subjects: [{ id: 'front', object: block() }] })
  const p = plan([{ ...target(), maxCaption: 0.09 }])
  p.phrases = [{ text: 'Pause', start: 4, end: 6 }]
  const bounds = { x: 310, y: 530, half: 40, height: 20 }
  const r = compositionReport(guards, p, 4, bounds)
  close(r.subjects[0].captionFraction, 0.1)
  assert.deepEqual(reasons(r), ['caption overlap'])
  p.review[0].composition.subjects[0].maxCaption = 0.1
  assert.deepEqual(compositionWarnings(guards, p, 4, bounds), [])
  assert.match(compositionWarnings(guards, p, 4)[0].reason, /missing measured/)
  assert.deepEqual(compositionWarnings(guards, p, 3), [])
  p.captions = false
  assert.deepEqual(compositionWarnings(guards, p, 4, bounds), [])
})

test('perspective horizon and independent world lines respond to roll and moving endpoints', () => {
  const cam = perspective(),
    object = block(),
    socket = new T.Object3D()
  socket.position.x = 100
  const match = plan([target()], {
    lines: [
      {
        id: 'ledge',
        points: [
          [170, 480],
          [370, 480],
        ],
        maxError: 1,
      },
    ],
    horizon: { y: [480, 480], maxError: 1 },
  })
  checkComposition(match)
  const run = () => {
    const guards = compositionGuards(cam, {
      subjects: [{ id: 'front', object }],
      lines: [{ id: 'ledge', points: [[-100, 0, 0], socket] }],
    })
    return compositionReport(guards, match, 3)
  }
  assert.deepEqual(run().warnings, [])
  socket.position.y = 18
  assert.deepEqual(reasons(run()), ['line endpoint error'])
  socket.position.y = 0
  cam.rotation.z = Math.PI / 12
  const rolled = run()
  assert.ok(reasons(rolled).includes('horizon error'))
  assert.ok(reasons(rolled).includes('line endpoint error'))
  close(rolled.horizons[0].error, 270 * Math.tan(Math.PI / 12))
  cam.rotation.z = Math.PI / 2
  assert.ok(reasons(run()).some((r) => r.includes('finite perspective horizon')))
})

test('behind-camera, hidden and near-plane cases cannot pass from mirrored corners', () => {
  const camera = perspective(),
    object = block(270, 480, 1, 1, 1)
  object.position.z = 500
  assert.match(reasons(inspect(camera, object))[0], /unprojectable/)
  object.position.z = 479.9
  const r = inspect(camera, object)
  assert.ok(reasons(r).includes('subject crosses a depth clipping plane'))
  assert.ok(r.subjects[0].box.every(Number.isFinite))
  object.material.visible = false
  assert.match(reasons(inspect(camera, object))[0], /unprojectable/)
})

test('a duplicate identity, missing landmark or line, or invalid target fails closed', () => {
  const camera = ortho(),
    subject = { id: 'front', object: block() }
  const one = compositionGuards(camera, { subjects: [subject] })
  assert.throws(() => compositionGuards(camera, { subjects: [subject, subject] }), /duplicate/)
  assert.match(compositionWarnings([...one, ...one], plan(), 2)[0].reason, /duplicate/)
  const t = plan([{ ...target(), landmarks: { nose: { at: [270, 480] } } }], {
    lines: [
      {
        id: 'edge',
        points: [
          [0, 0],
          [2, 2],
        ],
      },
    ],
  })
  assert.equal(compositionWarnings(one, t, 2).length, 2)
  for (const patch of [
    { id: '' },
    { box: [4, 2, 1, 5] },
    { margin: [1, 2] },
    { margin: -1 },
    { maxCenter: NaN },
    { maxCaption: 1.01 },
    { minIoU: -0.1 },
    { maxSize: '12%' },
    { landmarks: { nose: { at: [3] } } },
    { minIOU: 0.6 },
  ]) {
    assert.throws(() => checkComposition(plan([{ ...target(), ...patch }])), /Composition/)
  }
  assert.throws(() => checkComposition(plan([target(), target()])), /duplicate/)
  assert.throws(() => checkComposition(plan([])), /subject/)
  assert.throws(() => checkComposition(plan([target()], { horizon: { y: [NaN, 2] } })), /horizon/)
})

test('camera layers and fully transparent materials are respected for local and derived bounds', () => {
  const camera = ortho(),
    object = block()
  const result = (bounds) =>
    compositionWarnings(compositionGuards(camera, { subjects: [{ id: 'front', object, bounds }] }), plan(), 3)
  for (const bounds of [
    undefined,
    [
      [-50, -50, -1],
      [50, 50, 1],
    ],
  ]) {
    object.layers.set(2)
    assert.match(result(bounds)[0].reason, /unprojectable/)
    object.layers.set(0)
    object.material.transparent = true
    object.material.opacity = 0
    assert.match(result(bounds)[0].reason, /unprojectable/)
    object.material.opacity = 1
    assert.deepEqual(result(bounds), [])
  }
})
