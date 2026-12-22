import test from 'node:test'
import assert from 'node:assert/strict'
import {
  compileCameraTrack,
  sampleCamera,
  validateCameraTrack,
  compareShotMotion,
} from './src/cameraTrack.js'

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, a + ' differs from ' + b)
const rad = (angle) => (angle * Math.PI) / 180
const key = (frame, x = 0, options = {}) => ({
  frame,
  pos: [x, 1.4, 6],
  at: [0, 1, 0],
  fov: 46,
  ...options,
})
const components = (pose) => [...pose.pos, ...pose.at, pose.fov, pose.roll]
const trajectory = [
  key(2, -2, { roll: -0.16 }),
  key(3, 1, { at: [0.1, 0.7, 0.2], fov: 49, roll: -0.1 }),
  key(20.5, 3, { pos: [3, 2, 6], at: [1, 0, -1], fov: 56, roll: 0.04 }),
  key(24, 3, { pos: [3, 2, 6], at: [1, 0, -1], fov: 56, roll: 0.04 }),
  key(24.25, 2.7, { pos: [2.7, 2, 5], at: [1, 0.4, -3], fov: 34, roll: 0.09 }),
  key(68, 2.6, { at: [-1, 1, 0], fov: 33, roll: -0.04 }),
]

test('a single key is a static camera, with independent copies and default roll', () => {
  const source = Object.freeze([Object.freeze(key(12))])
  const sample = compileCameraTrack(source)
  const one = sample(-60),
    two = sample(600)
  assert.deepEqual(one, { pos: [0, 1.4, 6], at: [0, 1, 0], fov: 46, roll: 0 })
  assert.deepEqual(one, two)
  assert.notEqual(one.pos, two.pos)
  assert.notEqual(one.at, two.at)
  assert.notEqual(one.pos, source[0].pos)
  assert.deepEqual(two, sampleCamera(source, 12))
})

test('exact authored beats, endpoint clamps and a hold with moving neighbors', () => {
  const sample = compileCameraTrack(trajectory)
  for (const { frame, ...pose } of trajectory) assert.deepEqual(sample(frame), pose)
  assert.deepEqual(sample(-1e6), sample(2))
  assert.deepEqual(sample(1000), sample(68))
  for (const frame of [20.501, 21.2, 22, 23.999]) assert.deepEqual(sample(frame), sample(24))
  assert.notDeepEqual(sample(24.125), sample(24))
  assert.notDeepEqual(sample(24.125), sample(24.25))
})

test('seek order, output mutation and later source edits cannot affect a compiled track', () => {
  const original = structuredClone(trajectory)
  const sample = compileCameraTrack(original)
  const order = [25, 2.5, 20.5, 24.1, 0, 41.2, 2.5, 20.4999]
  const results = order.map(sample)
  assert.deepEqual(original, trajectory)
  original[0].pos[0] = 321
  original.reverse()
  sample(24.1).at.fill(0)
  sample(20.5).pos.fill(9)
  for (const i of [2, 7, 6, 0, 4, 1, 5, 3]) {
    assert.deepEqual(sample(order[i]), results[i])
    assert.deepEqual(results[i], sampleCamera(trajectory, order[i]))
  }
})

test('each scalar channel stays between the two enclosing key values', () => {
  const sample = compileCameraTrack(trajectory)
  for (let i = 1; i < trajectory.length; i++) {
    const a = trajectory[i - 1],
      b = trajectory[i]
    const u = components(a),
      v = components(b)
    for (let j = 1; j < 512; j++) {
      const values = components(sample(a.frame + ((b.frame - a.frame) * j) / 512))
      values.forEach((value, channel) => {
        assert.ok(value >= Math.min(u[channel], v[channel]))
        assert.ok(value <= Math.max(u[channel], v[channel]))
      })
    }
  }
})

test('time-aware C1 derivatives include nonuniform joins and both clamped boundaries', () => {
  const sample = compileCameraTrack(trajectory)
  const h = 1e-7
  for (const { frame } of trajectory) {
    const left = components(sample(frame - h)),
      right = components(sample(frame + h))
    components(sample(frame)).forEach((v, index) => {
      close((v - left[index]) / h, (right[index] - v) / h, 0.0003)
    })
  }
  const track = compileCameraTrack([key(0, 0), key(1, 0.5), key(21, 10.5)])
  // A half unit/frame on each side stays a half unit/frame through the key.
  close((track(1 + h).pos[0] - track(1 - h).pos[0]) / (2 * h), 0.5, 1e-6)
  const uneven = compileCameraTrack([key(0, 0), key(1, 2), key(5, 3)])
  close((uneven(1 + h).pos[0] - uneven(1 - h).pos[0]) / (2 * h), 15 / (9 / 2 + 6 / 0.25), 1e-6)
})

test('two keys ease symmetrically, and reversing a longer move follows its path backwards', () => {
  const truck = compileCameraTrack([key(3, -1), key(9, 3)])
  close(truck(6).pos[0], 1)
  close(truck(4.5).pos[0], -0.375)
  const forward = compileCameraTrack(trajectory)
  const backward = compileCameraTrack(trajectory.map((k) => ({ ...k, frame: 70 - k.frame })).reverse())
  for (const frame of [2.2, 3, 4.9, 17, 21, 24.09, 56.3]) {
    const values = components(backward(70 - frame))
    components(forward(frame)).forEach((v, i) => close(v, values[i]))
  }
})

test('bank crosses the branch cut on the short arc, stays continuous and honors signed half turns', () => {
  const sample = compileCameraTrack([key(0, 0, { roll: rad(179) }), key(4, 0, { roll: rad(-179) })])
  close(sample(2).roll, Math.PI)
  close(sample(4).roll, rad(181))
  const reverse = compileCameraTrack([key(0, 0, { roll: rad(-179) }), key(4, 0, { roll: rad(179) })])
  close(reverse(2).roll, -Math.PI)
  for (const sign of [-1, 1]) {
    const half = compileCameraTrack([key(0), key(1, 0, { roll: sign * Math.PI })])
    close(half(0.5).roll, (sign * Math.PI) / 2)
  }
  const spin = compileCameraTrack([0, 90, 180, -90, 0].map((a, i) => key(i, 0, { roll: rad(a) })))
  close(spin(4).roll, 2 * Math.PI)
  close(spin(2.5).roll, rad(225))
})

test('invalid keys and query times fail explicitly, including sparse arrays', () => {
  for (const bad of [
    null,
    [],
    [null],
    new Array(1),
    [key(0), key(0)],
    [key(8), key(2)],
    [key('1')],
    [key(NaN)],
    [key(2, Infinity)],
    [key(2, 0, { at: [1, 2] })],
    [key(2, 0, { fov: 0 })],
    [key(2, 0, { fov: 180 })],
    [key(2, 0, { fov: '60' })],
    [key(2, 0, { roll: null })],
    [key(2, 0, { roll: Infinity })],
    [key(2, 0, { rol: 0 })],
    [key(2, 0, { at: new Array(3) })],
    [key(2, 0, { pos: [null, 2, 3] })],
    [{ frame: 1, pos: [0, 1, 0], at: [0, 1, 1] }],
  ])
    assert.throws(() => validateCameraTrack(bad))
  const sample = compileCameraTrack([key(0), key(1)])
  for (const frame of [undefined, null, NaN, '0', Infinity]) assert.throws(() => sample(frame), /finite/)
})

test('preflight catches an aim crossing between frames without rejecting a valid turn', () => {
  const view = (frame, at) => key(frame, 0, { pos: [0, 0, 0], at })
  assert.throws(() => validateCameraTrack([view(0, [0, 0, 0])]), /distinct/)
  assert.throws(() => validateCameraTrack([view(0, [0, 1, 0])]), /heading/)
  // The eye and aim collide at an irrational subframe time.
  assert.throws(() => validateCameraTrack([view(0, [1, 0, 0]), view(1, [-3, 0, 0])]), /interval/)
  assert.throws(() => validateCameraTrack([view(0, [1, 1, 0]), view(1, [-2, 1, 0])]), /interval/)
  const arc = compileCameraTrack([view(0, [1, 0, 0]), view(1, [0, 0, -1]), view(2, [-1, 0, 0])])
  close(arc(1).at[2], -1)
  assert.doesNotThrow(() => validateCameraTrack([view(1, [0.002, 1, 0])]))
})

const points = (...data) => data.map(([frame, ...pos]) => ({ frame, pos }))
test('motion diagnostics compare speeds per frame on different sample grids', () => {
  const a = points([0, 1, 2], [2, 5, 2], [4, 9, 2])
  const b = points([1, 2, 4], [1.5, 3, 4], [3, 6, 4], [5, 10, 4])
  const report = compareShotMotion(a, b)
  assert.equal(report.overlapFrames, 3)
  assert.equal(report.speedRMSE, 0)
  assert.equal(report.speedChangeRMSE, 0)
  assert.equal(report.directionErrorDegrees, 0)
  assert.equal(report.motionMismatchFrames, 0)
  assert.equal(report.reference.distance, 8)
  assert.equal(report.achieved.distance, 8)
  assert.equal(report.timing.start, 1)
  assert.equal(report.timing.end, 1)
})

test('timing, speed and change of speed expose a delayed start and stop', () => {
  const first = points([0, 0, 0], [1, 1, 0], [2, 3, 0], [3, 3, 0], [4, 3, 0])
  const late = points([0, 0, 0], [1, 0, 0], [2, 1, 0], [3, 3, 0], [4, 3, 0])
  const result = compareShotMotion(first, late)
  assert.deepEqual(result.timing, { start: 1, end: 1, peak: 1 })
  assert.equal(result.reference.peakFrame, 1.5)
  assert.equal(result.achieved.peakSpeed, 2)
  close(result.speedRMSE, Math.sqrt(6 / 4))
  close(result.speedChangeRMSE, Math.sqrt(13 / 3))
  assert.equal(result.motionMismatchFrames, 2)
  assert.equal(result.directionErrorDegrees, 0)
})

test('direction separates reverse motion from matching scalar speeds', () => {
  const a = points([0, 0, 0, 0], [3, 0, 3, 0])
  for (const [to, degrees] of [
    [[3, 0, 0], 90],
    [[0, -3, 0], 180],
    [[0, 3, 0], 0],
  ]) {
    const result = compareShotMotion(a, points([0, 0, 0, 0], [3, ...to]))
    close(result.directionErrorDegrees, degrees)
    assert.equal(result.speedRMSE, 0)
    assert.equal(result.speedChangeRMSE, null)
  }
})

test('holds and disjoint time spans have explicit missing measurements', () => {
  const a = points([0, 1, 1], [3, 1, 1])
  const b = points([2, 1, 1], [4, 1, 3])
  const result = compareShotMotion(a, b)
  assert.equal(result.motionMismatchFrames, 1)
  assert.equal(result.directionErrorDegrees, null)
  assert.equal(result.reference.peakFrame, null)
  assert.equal(result.timing.start, null)
  const gap = compareShotMotion(a, points([3, 1, 1], [4, 1, 2]))
  assert.equal(gap.overlapFrames, 0)
  assert.equal(gap.speedRMSE, null)
  assert.equal(gap.motionMismatchFrames, null)
  const jitter = compareShotMotion(a, b, { epsilon: 1.01 })
  assert.equal(jitter.motionMismatchFrames, 0)
  assert.equal(jitter.speedRMSE, 1)
})

test('motion samples reject ill-defined timestamps, dimensions and thresholds', () => {
  const a = points([0, 0, 0], [1, 1, 1])
  for (const bad of [
    [],
    [a[1]],
    a.slice().reverse(),
    [a[0], a[0]],
    points([1, 1, 1], [2, 3, 4, 5]),
    points([0, 1, 1], [1, 1, NaN]),
  ]) {
    assert.throws(() => compareShotMotion(a, bad))
  }
  assert.throws(() => compareShotMotion(a, a, { epsilon: -1 }))
  assert.throws(() => compareShotMotion(a, a, { epsilon: NaN }))
})

test('a guard evaluated on the cut sees its own pose after fractional shutter samples', () => {
  const shots = [
    { cut: 0, pose: compileCameraTrack([key(0, -3), key(9, -1)]) },
    { cut: 10, pose: compileCameraTrack([key(10, 1), key(11.5, 3), key(19, 5)]) },
  ]
  const sample = (frame) => shots.findLast((shot) => shot.cut <= frame).pose(frame)
  const guard = (frame) => ({ frame, eyeX: sample(frame).pos[0] })
  const expected = [guard(9), guard(10), guard(11)]
  const shutter = [9.125, 9.375, 9.625, 9.875, 10.125, 10.375, 10.625, 10.875]
  const samples = shutter.map(sample)
  assert.equal(sample(9.875).pos[0], -1)
  assert.equal(sample(10).pos[0], 1)
  assert.ok(sample(10.125).pos[0] > 1)
  for (const i of [4, 1, 7, 3, 2, 5, 0, 6]) assert.deepEqual(sample(shutter[i]), samples[i])
  assert.deepEqual([guard(9), guard(10), guard(11)], expected)
})

test('the aim may move independently while the eye and lens remain fixed', () => {
  const sample = compileCameraTrack([
    key(7, 0, { at: [-3, 1, 0] }),
    key(9, 0, { at: [0, 1, 1] }),
    key(24, 0, { at: [1, 2, 3] }),
  ])
  assert.deepEqual(sample(8.375).pos, sample(17.75).pos)
  assert.equal(sample(8.375).fov, sample(17.75).fov)
  assert.ok(sample(8.375).at[0] < 0)
  assert.ok(sample(17.75).at[0] > 0)
})

test('an authored stop pins every channel on both sides without retiming the neighboring keys', () => {
  const keys = [
    key(2, 0, { pos: [0, 1, 5], at: [0, 0, 0], fov: 35, roll: rad(177) }),
    key(6.25, 1, { pos: [1, 2, 6], at: [1, 1, 1], fov: 41, roll: rad(179) }),
    key(13, 2, { pos: [2, 3, 7], at: [2, 2, 2], fov: 56, roll: rad(-173) }),
  ]
  const auto = compileCameraTrack(keys)
  const withStop = compileCameraTrack([keys[0], { ...keys[1], stop: true }, keys[2]])
  for (const k of keys) assert.deepEqual(auto(k.frame), withStop(k.frame))
  const t = keys[1].frame,
    h = 1e-6
  const center = components(withStop(t))
  for (const sign of [-1, 1]) {
    const near = components(withStop(t + sign * h))
    const original = components(auto(t + sign * h))
    const away = components(withStop(t + sign * 0.5))
    for (let j = 0; j < center.length; j++) {
      close((near[j] - center[j]) / h, 0, 2e-6)
      assert.ok(Math.abs((original[j] - center[j]) / h) > 1e-4)
      assert.ok((away[j] - center[j]) * sign > 0)
    }
  }
})

test('stop rejects truthy or falsy substitutes and false leaves automatic tangents intact', () => {
  for (const stop of ['true', 'false', 1, 0, undefined, null, [], {}]) {
    assert.throws(() => validateCameraTrack([key(1, 0, { stop })]), /stop must be a boolean/)
  }
  const auto = compileCameraTrack(trajectory)
  const explicit = compileCameraTrack(trajectory.map((k) => ({ ...k, stop: false })))
  for (const f of [2, 2.5, 7.25, 22, 24.1, 32, 68]) assert.deepEqual(auto(f), explicit(f))
})

test('a deliberate rest-to-rest interval has zero endpoint acceleration and matches a preset slide', () => {
  const at = compileCameraTrack([key(0,0),key(10,1,{stop:true}),key(30,3)])
  for (const f of [0,0.75,2.25,8,10,12.5,20,26.25,30]) {
    const u = f < 10 ? f/10 : (f-10)/20
    const s = u**3*(10-15*u+6*u**2)
    close(at(f).pos[0],f<10?s:1+2*s)
  }
})
