// Steady cascaded shadows (shadow.steadyFov or steadyShadows()): a slow zoom in a held view keeps one shadow box
// per cascade, so three's texel snap holds the shadows still. Worlds that do not opt in follow the camera as before.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import * as P from './src/photoreal.js'

const { bindRenderer, preloadWorld, realWorld, present } = P
const demo = {
  world: {
    look: 'photoreal',
    place: 'An invented small harbour pier for the installation test',
    period: 'Present day',
    sun: { elevation: 27, azimuth: 232 },
    scale: 'metre',
    reference: 'Late-afternoon harbour photographs.',
    reconstruction: 'Invented set with procedural surfaces. No photographic assets.',
    assets: [],
  },
}
// A stand-in for WebGLRenderer, as in cascade.test.mjs: enough for realWorld() and present() without a GPU.
const renderer = {
  autoClear: true,
  shadowMap: { enabled: true },
  toneMapping: T.NoToneMapping,
  toneMappingExposure: 1,
  xr: { enabled: false },
  state: { buffers: { depth: { getReversed: () => false } } },
  capabilities: { getMaxAnisotropy: () => 1 },
  getRenderTarget: () => null,
  getActiveCubeFace: () => 0,
  getActiveMipmapLevel: () => 0,
  getClearColor: (c) => c.set(0),
  getClearAlpha: () => 1,
  setClearColor() {},
  setClearAlpha() {},
  setRenderTarget() {},
  clearDepth() {},
  compile() {},
  getDrawingBufferSize: (v) => v.set(360, 640),
  render(s, c) {
    s.onBeforeRender(renderer, s, c, null)
  },
}
async function withWorld(fn) {
  bindRenderer(renderer, 360, 640)
  try {
    await preloadWorld(demo)
    return await fn()
  } finally {
    await preloadWorld({})
  }
}
// A held view far from the origin, as on a real set: the cascade centres sit many texels out in light space.
function held(shadow) {
  const { scene, cam } = realWorld({ shadow: { cascades: 3, far: 120, ...shadow }, post: false })
  cam.position.set(420, 18, -310)
  cam.lookAt(400, 4, -360)
  scene.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()))
  return { scene, cam, csm: scene.userData.photoreal.csm }
}
// The film's zoom: fov 68 to 67.82 over 25 frames.
const zoom = (f) => 68 - (0.18 * f) / 24
// Present one frame at this field of view. Returns each cascade's box width and light position.
function frame(w, fov, f) {
  w.cam.fov = fov
  w.cam.updateProjectionMatrix()
  present(w.scene, w.cam, f)
  return w.csm.lights.map((l) => ({
    width: l.shadow.camera.right - l.shadow.camera.left,
    height: l.shadow.camera.top - l.shadow.camera.bottom,
    at: l.position.toArray(),
  }))
}
const projection = (cam) =>
  new T.PerspectiveCamera(cam.fov, cam.aspect, cam.near, cam.far).projectionMatrix.elements

test('with steadyFov a slow zoom keeps one shadow box and the cascade lights stay put', () =>
  withWorld(() => {
    const w = held({ steadyFov: 68 }),
      calls = []
    const update = w.csm.updateFrustums.bind(w.csm)
    w.csm.updateFrustums = () => (calls.push(w.cam.fov), update())
    const first = frame(w, zoom(0), 0)
    for (let f = 1; f < 25; f++) {
      const now = frame(w, zoom(f), f)
      for (let i = 0; i < now.length; i++) {
        assert.equal(now[i].width, first[i].width, `cascade ${i} keeps its box at frame ${f}`)
        assert.equal(now[i].height, first[i].height)
        assert.deepEqual(now[i].at, first[i].at, `cascade ${i} light holds still at frame ${f}`)
      }
      // The camera is given back its own field of view and projection.
      assert.equal(w.cam.fov, zoom(f))
      assert.deepEqual(w.cam.projectionMatrix.elements, projection(w.cam))
    }
    assert.equal(calls.length, 25, 'one cascade fit per frame')
    assert.ok(
      calls.every((fov) => fov === 68),
      'the cascades are fitted to the steady field of view',
    )
  }))

test('steadyShadows() needs realWorld() first and opts in a world built without steadyFov', () =>
  withWorld(() => {
    assert.equal(typeof P.steadyShadows, 'function', 'photoreal.js exports steadyShadows()')
    assert.throws(() => P.steadyShadows(new T.Scene(), 68), /Call realWorld\(\) before steadyShadows\(\)/)
    const w = held()
    P.steadyShadows(w.scene, 68)
    const first = frame(w, zoom(0), 0)
    for (let f = 1; f < 25; f++)
      assert.deepEqual(frame(w, zoom(f), f), first, `frame ${f} keeps the frame 0 cascades`)
    // A view wider than steadyFov is fitted to the camera itself, so nothing in view loses its shadow.
    const plain = held(),
      wide = frame(w, 75, 25)
    assert.deepEqual(wide, frame(plain, 75, 25))
    assert.ok(wide[0].width > first[0].width)
    assert.equal(w.cam.fov, 75)
  }))

test('without steadyFov the cascades follow the camera exactly as before', () =>
  withWorld(() => {
    const w = held(),
      calls = [],
      writes = []
    const update = w.csm.updateFrustums.bind(w.csm)
    w.csm.updateFrustums = () => {
      calls.push({ fov: w.cam.fov, projection: [...w.cam.projectionMatrix.elements] })
      update()
    }
    // Watch every write to the camera's field of view during present().
    let fov = w.cam.fov,
      watching = false
    Object.defineProperty(w.cam, 'fov', {
      get: () => fov,
      set: (v) => (watching && writes.push(v), (fov = v)),
    })
    const boxes = []
    for (let f = 0; f < 25; f++) {
      w.cam.fov = zoom(f)
      w.cam.updateProjectionMatrix()
      const own = [...w.cam.projectionMatrix.elements]
      watching = true
      present(w.scene, w.cam, f)
      watching = false
      assert.equal(calls.length, f + 1, 'one cascade fit per frame')
      assert.equal(calls[f].fov, zoom(f), 'fitted to the camera as it is')
      assert.deepEqual(calls[f].projection, own)
      boxes.push(w.csm.lights.map((l) => l.shadow.camera.right - l.shadow.camera.left))
      // The same fit as calling three's CSM directly.
      update()
      w.csm.update()
      assert.deepEqual(
        w.csm.lights.map((l) => l.shadow.camera.right - l.shadow.camera.left),
        boxes[f],
      )
    }
    assert.deepEqual(writes, [], 'present() never sets the camera fov')
    assert.equal(w.cam.fov, zoom(24))
    // Each frame refits its boxes to the zoom, as three's CSM always has.
    for (let f = 1; f < 25; f++) assert.ok(boxes[f][0] < boxes[f - 1][0])
  }))
