// Cascaded shadows on materials that several shots share (mat() and procedural() keep one material per key).
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { CSMShader } from 'three/addons/csm/CSMShader.js'
import { mat } from './src/world.js'
import { bindRenderer, preloadWorld, realWorld, present } from './src/photoreal.js'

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
// A stand-in for WebGLRenderer, as in look.test.mjs: enough for realWorld() and present() without a GPU.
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
// What WebGLRenderer hands onBeforeCompile when it builds a program.
const program = () => ({
  uniforms: {},
  vertexShader: '#include <lights_pars_begin>\nvoid main() {}',
  fragmentShader: '#include <lights_pars_begin>\nvoid main() {\n#include <lights_fragment_begin>\n}',
})
// One shot: its own realWorld() with cascades, a mesh in the shared material, one presented frame.
function shot(material) {
  const { scene, cam } = realWorld({ shadow: { cascades: 3, far: 120 }, post: false })
  cam.position.set(0, 2, 8)
  cam.lookAt(0, 0, 0)
  scene.add(new T.Mesh(new T.BoxGeometry(), material))
  present(scene, cam, 0)
  const csm = scene.userData.photoreal.csm
  csm.shot = { scene, cam }
  return csm
}
const usesCascades = (s) =>
  !s.fragmentShader.includes('#include <lights_fragment_begin>') &&
  s.fragmentShader.includes(CSMShader.lights_fragment_begin.slice(0, 40))

test('a material shared by two shots keeps the cascade shader and follows the later shot', async () => {
  bindRenderer(renderer, 360, 640)
  try {
    await preloadWorld(demo)
    const shared = mat('#8a8a8a')
    assert.equal(mat('#8a8a8a'), shared, 'mat() shares one material per colour')
    const first = shot(shared)
    assert.ok(first, 'cascades are on')
    const built = program()
    shared.onBeforeCompile(built, renderer)
    assert.ok(usesCascades(built), 'the first shot compiles the cascade shader')
    assert.equal(first.shaders.get(shared), built)
    const second = shot(shared)
    assert.notEqual(second, first)
    // A program built while the later shot is on screen still gets the cascade chunks, not the sun from
    // every cascade light.
    const rebuilt = program()
    shared.onBeforeCompile(rebuilt, renderer)
    assert.ok(usesCascades(rebuilt), 'the later shot compiles the cascade shader too')
    assert.equal(second.shaders.get(shared), rebuilt)
    assert.equal(rebuilt.uniforms.shadowFar.value, Math.min(120, second.camera.far))
  } finally {
    await preloadWorld({})
  }
})

test('a program compiled in an earlier shot is driven by the shot on screen', async () => {
  bindRenderer(renderer, 360, 640)
  try {
    await preloadWorld(demo)
    const shared = mat('#6f7f5a')
    shot(shared)
    const built = program()
    shared.onBeforeCompile(built, renderer)
    // Three.js keeps the compiled program while nothing changes it, so the later shot must update its uniforms.
    const second = shot(shared)
    assert.equal(second.shaders.get(shared), built, "the later shot's cascades update the program in use")
  } finally {
    await preloadWorld({})
  }
})

test('a material used by one shot only is set up once', async () => {
  bindRenderer(renderer, 360, 640)
  try {
    await preloadWorld(demo)
    const own = new T.MeshStandardMaterial({ color: '#c8402e' }),
      csm = shot(own),
      built = program()
    own.onBeforeCompile(built, renderer)
    assert.ok(usesCascades(built))
    assert.equal(csm.shaders.get(own), built)
    // Presenting the same shot again changes nothing.
    const hook = own.onBeforeCompile
    present(csm.shot.scene, csm.shot.cam, 1)
    assert.equal(own.onBeforeCompile, hook)
  } finally {
    await preloadWorld({})
  }
})
