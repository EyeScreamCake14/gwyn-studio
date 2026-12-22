import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { checkOptions } from './src/options.js'
import { focusAt, blurRadius } from './src/focus.js'
import { lensPass, lensQuality } from './src/lens.js'

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, a + ' differs from ' + b)
const lens = { blur: 16, max: 64 }
const model = (focus, quality) => ({ ...lens, focus, quality })
const check = (focus, quality) =>
  checkOptions({
    durationInFrames: 60,
    world: { look: 'stylized' },
    scenes: [{ cut: 0 }, { cut: 20, dof: model(focus, quality) }],
  })
function rig() {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(45, 1, 0.05, 500),
    obj = new T.Object3D()
  obj.name = 'marker'
  scene.add(obj)
  return { scene, cam, obj }
}

test('Lens defaults, old pass and explicit cinematic option', () => {
  check(4)
  check({ target: 'marker', offset: [0, 1, 0] })
  check({ point: [0, 1, -7] }, 'legacy')
  check({
    keys: [
      { frame: 20, distance: 4 },
      { frame: 58.5, target: 'marker' },
    ],
  })
  assert.equal(lensQuality(model(5)), 'legacy')
  assert.equal(lensQuality(model({ target: 'marker' })), 'cinematic')
  assert.equal(lensQuality(model(5, 'cinematic')), 'cinematic')
  assert.throws(() => check(4, 'other'), /quality/)
  checkOptions({
    durationInFrames: 60,
    scenes: [{ cut: 0 }, { cut: 20, dof: false }],
    world: {
      look: 'photoreal',
      post: {
        dof: model({
          keys: [
            { frame: 0, distance: 2 },
            { frame: 40, point: [0, 0, -4] },
          ],
        }),
      },
    },
  })
  assert.throws(
    () => checkOptions({ scenes: [], world: { look: 'toon', post: { dof: model({ target: 'marker' }) } } }),
    /dof/,
  )
})

test('Reject malformed marks, unknown options and out-of-shot keys', () => {
  const key = (frame) => ({ frame, distance: 3 })
  for (const spec of [
    0,
    Infinity,
    null,
    {},
    'hero',
    { target: ' ' },
    { target: 'a', offset: [1, NaN, 0] },
    { point: [1, 2] },
    { point: [0, 0, 2], offset: [1, 2, 3] },
    { point: [0, 0, 1], distance: 1 },
    { target: 'a', point: [1, 2, 3] },
    { target: 'a', fallback: 0 },
    { distance: Infinity },
    { keys: [key(20)] },
    { keys: [key(20), null] },
    { keys: [key(20), { frame: 21, target: 'a', typo: 0 }] },
    { keys: [key(26), key(23)] },
    { keys: [key(20), key(20)] },
    { keys: [key(20), key(60)] },
    { keys: [key(19.75), key(22)] },
    { keys: [key(20), key(NaN)] },
    { keys: [key(20), key(25)], curve: 'jump' },
    { keys: [key(20), key(30)], space: 'log' },
  ])
    assert.throws(() => check(spec), /dof focus/)
})

test('Track axial depth through nested transforms, offsets, camera moves and foreground crossings', () => {
  const { scene, cam, obj } = rig()
  const parent = new T.Group(),
    dolly = new T.Group(),
    blocker = new T.Mesh(new T.PlaneGeometry(6, 6))
  scene.add(parent, dolly, blocker)
  dolly.add(cam)
  dolly.position.z = 3
  blocker.position.z = 1
  parent.add(obj)
  parent.position.set(1, 0, -3)
  parent.scale.setScalar(2)
  parent.rotation.y = Math.PI / 2
  obj.position.x = 1
  const at = (spec) => focusAt(spec, scene, cam, 0)
  near(at({ target: 'marker' }), 8)
  near(at({ target: 'marker', offset: [1, 0, 0] }), 10)
  blocker.position.x = 100
  near(at({ target: 'marker' }), 8)
  near(at({ point: [3, 4, 0] }), 3)
  dolly.rotation.y = Math.PI / 2
  near(at({ point: [-7, 4, 23] }), 7)
})
test('Missing, ambiguous and clipped anchors fail visibly or use explicit fallback', () => {
  const { scene, cam, obj } = rig()
  const at = (spec) => focusAt(spec, scene, cam, 0)
  assert.throws(() => at({ target: 'missing' }), /Missing/)
  near(at({ target: 'missing', fallback: 7 }), 7)
  obj.position.z = 1
  assert.throws(() => at({ target: 'marker' }), /depth range/)
  near(at({ point: [0, 0, -600], fallback: 4 }), 4)
  scene.add(obj.clone())
  assert.throws(() => at({ target: 'marker', fallback: 3 }), /Ambiguous/)
})
test('Pull in reciprocal distance with smooth endpoints and live fractional target updates', () => {
  const { scene, cam, obj } = rig()
  const pull = {
    keys: [
      { frame: 10, target: 'marker' },
      { frame: 20.5, distance: 8 },
      { frame: 29, point: [0, 0, -6] },
    ],
  }
  const value = (frame, spec = pull) => focusAt(spec, scene, cam, frame)
  obj.position.z = -2
  near(value(8), 2)
  near(value(10), 2)
  near(value(15.25), 3.2)
  near(value(20.5), 8)
  near(value(40), 6)
  near(value(15.25, { ...pull, space: 'distance' }), 5)
  near(value(12.625, { ...pull, curve: 'linear', space: 'distance' }), 3.5)
  near(value(12.625, { ...pull, space: 'distance' }), 2 + 6 * 0.15625)
  near(value(10.0001), 2, 1e-7)
  obj.position.z = -4
  near(value(15.25), 16 / 3)
  scene.remove(obj)
  near(value(20.5), 8)
  assert.throws(() => value(10), /Missing/)
})
test('Reusing a lens updates every subframe and survives out-of-order seeking', () => {
  const { scene, cam, obj } = rig()
  const options = model({ target: 'marker' })
  const pass = lensPass(cam, 360, 640, options)
  const sample = (f) => {
    obj.position.z = -7 - Math.sin(f * 0.5)
    cam.position.z = 1 + f / 20
    pass.setLens(options, scene, f)
    return pass.uniforms.focus.value
  }
  const seq = [0, 1.75, 7, 8.25, 14, 15, 26].map((f) => [f, sample(f)])
  for (const [f, z] of seq.reverse()) {
    near(sample(f), z)
    near(z, 8 + f / 20 + Math.sin(f * 0.5))
  }
  pass.setLens({ focus: 12, blur: 3, max: 5 }, scene, 0)
  assert.deepEqual(
    ['focus', 'blur', 'limit'].map((k) => pass.uniforms[k].value),
    [12, 3, 5],
  )
  pass.dispose()
})

const staticBest = (zs) => zs.reduce((s, z) => s + 1 / z, 0) / zs.reduce((s, z) => s + 1 / (z * z), 0)
test('Paired depth benchmark against the least-squares best constant lens', (t) => {
  const { scene, cam, obj } = rig()
  const zs = Array.from({ length: 241 }, (_, i) => 2 + i / 40)
  // Between 2 and 8 the radius cap never binds. Outside the interval, moving
  // toward the closest endpoint can only reduce each individual error.
  const best = staticBest(zs)
  function rms(spec) {
    return Math.sqrt(
      zs.reduce((s, z, i) => {
        obj.position.set(Math.sin(i / 24), 0, -z)
        return s + blurRadius(z, focusAt(spec, scene, cam, i / 2), lens) ** 2
      }, 0) / zs.length,
    )
  }
  const fixed = rms(best),
    tracked = rms({ target: 'marker' })
  assert.ok(fixed > 5 && fixed < 8)
  assert.equal(tracked, 0)
  assert.equal(blurRadius(1, 10, lens, 360), 32)
  t.diagnostic(
    '241 poses at 720 wide. Best fixed focus ' +
      best.toFixed(4) +
      ', RMS blur ' +
      fixed.toFixed(4) +
      ' px. Tracked ' +
      tracked +
      ' px.',
  )
})

// Enable the local WebGL integration test explicitly on machines with Chromium.
if (process.env.CLYDE_FOCUS_CHROME)
  test('Browser lens tracks a moving stripe card and respects occlusion', async (t) => {
    const { renderedBenchmark } = await import('./focus-benchmark.mjs')
    const m = await renderedBenchmark(process.env.CLYDE_FOCUS_CHROME)
    t.diagnostic(JSON.stringify(m))
    assert.ok(m.sharp.every((x) => x > 0.95))
    assert.ok(m.fixed.reduce((a, b) => a + b, 0) / 7 < 0.65)
    assert.ok(m.same && m.pulled > 0.95)
    assert.ok(m.cinema < m.legacy)
    assert.equal(m.tickFrame, 0.75)
    assert.ok(m.tickContrast > 0.95 && m.enabled && m.restored)
    assert.deepEqual(m.foreground, [255, 0, 0])
    assert.deepEqual(m.background, [0, 0, 255])
    assert.ok(m.bleed[0] > 0 && m.bleed[2] > 0)
  })
