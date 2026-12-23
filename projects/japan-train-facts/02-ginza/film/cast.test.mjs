// The inked cast in a post-processed photoreal world: the set renders without the cards, then the cards are
// drawn alone over the finished frame, so tone mapping and ambient occlusion never touch their drawn colours.
import test from 'node:test'
// This film's restyled rig (src/hand2d.js) builds hand outlines as Path2D, which Node lacks; a stand-in that takes
// every path call is enough here, since the test checks the passes, not the drawing.
globalThis.Path2D ??= class {
  constructor() {
    return new Proxy(this, { get: (o, k) => (k in o ? o[k] : () => {}) })
  }
}
import assert from 'node:assert/strict'
import * as T from 'three'
import { player } from './src/world.js'
import { bindRenderer, preloadWorld, realWorld, present, inked } from './src/photoreal.js'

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
// A stand-in for WebGLRenderer, as in look.test.mjs, with enough of it for EffectComposer, RenderPass and
// OutputPass. Each render records its target and what it would draw, with the renderer state at that moment.
const calls = []
let target = null
const r = {
  autoClear: true,
  autoClearColor: true,
  autoClearDepth: true,
  autoClearStencil: true,
  outputColorSpace: T.SRGBColorSpace,
  shadowMap: { enabled: true, autoUpdate: true },
  toneMapping: T.NoToneMapping,
  toneMappingExposure: 1,
  xr: { enabled: false },
  state: { buffers: { depth: { getReversed: () => false } } },
  capabilities: { getMaxAnisotropy: () => 1 },
  getPixelRatio: () => 1,
  getSize: (v) => v.set(360, 640),
  getDrawingBufferSize: (v) => v.set(360, 640),
  getRenderTarget: () => target,
  getActiveCubeFace: () => 0,
  getActiveMipmapLevel: () => 0,
  getClearColor: (c) => c.set(0),
  getClearAlpha: () => 1,
  setClearColor() {},
  setClearAlpha() {},
  setRenderTarget(t) {
    target = t
  },
  clear() {},
  clearDepth() {},
  compile() {},
  render(s, c) {
    s.onBeforeRender(r, s, c, null)
    const drawn = []
    s.traverseVisible((o) => o.material && o.layers.test(c.layers) && drawn.push(o))
    calls.push({
      scene: s,
      target,
      drawn,
      materials: new Map(drawn.map((o) => [o, o.material])),
      toneMapping: r.toneMapping,
      autoClear: r.autoClear,
      shadowUpdates: r.shadowMap.autoUpdate,
      background: s.background,
      layers: c.layers.mask,
    })
  },
}
// A canvas that takes every 2D call and draws nothing, so player() can build and pose its card in Node.
function withCanvas(fn) {
  const d = new Proxy(
      {},
      {
        get: (o, k) =>
          k === 'createRadialGradient' || k === 'createLinearGradient'
            ? () => ({ addColorStop() {} })
            : k === 'measureText'
              ? () => ({ width: 10 })
              : () => {},
        set: () => true,
      },
    ),
    had = Object.hasOwn(globalThis, 'document'),
    doc = globalThis.document
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => d }) }
  try {
    return fn()
  } finally {
    if (had) globalThis.document = doc
    else delete globalThis.document
  }
}
// One shot: a photoreal world with an inked performer from player() and inked(), and a plain sprite that is
// part of the set. Ambient occlusion and bloom are off, so the stand-in needs no GTAO or bloom targets, but the
// world still goes through compose(): a RenderPass for the set and an OutputPass for tone mapping.
function shot(opt = { post: { ao: 0, bloom: 0 } }) {
  const { scene, cam } = realWorld(opt),
    show = withCanvas(() => {
      const s = inked(player('kid', 0.96))
      s(0, 0, -1, { pose: 'hips', em: 'joy' })
      return s
    }),
    plain = new T.Sprite(new T.SpriteMaterial({ color: '#ff8800' }))
  plain.position.set(1.2, 1, -2)
  scene.add(plain)
  cam.position.set(0, 1.6, 5)
  cam.lookAt(0, 1, 0)
  return { scene, cam, show, card: show.o, plain }
}
// The set pass renders the scene into the composer; the cast pass renders the same scene onto the canvas.
function frame(k, f = 0, dof) {
  calls.length = 0
  present(k.scene, k.cam, f, dof)
  const scene = calls.filter((c) => c.scene === k.scene)
  return {
    set: scene.filter((c) => c.target),
    cast: scene.filter((c) => !c.target),
    output: calls.filter((c) => c.scene !== k.scene),
  }
}
async function photoreal(fn) {
  bindRenderer(r, 360, 640)
  try {
    await preloadWorld(demo)
    await fn()
  } finally {
    await preloadWorld({})
  }
}

test('the set pass leaves the inked cast out and keeps every other sprite', () =>
  photoreal(() => {
    const k = shot(),
      { set } = frame(k)
    assert.equal(set.length, 1)
    assert.ok(set[0].target.isRenderTarget, 'the set renders into the composer')
    assert.ok(!set[0].drawn.includes(k.card), 'no inked card in the set pass')
    assert.ok(set[0].drawn.includes(k.plain), 'a sprite that is not inked stays in the set')
    assert.ok(set[0].drawn.includes(k.show.proxy), "the card's shadow proxy still casts in the set pass")
    assert.equal(set[0].toneMapping, T.NeutralToneMapping)
  }))

test('the inked cast is drawn last, alone, without tone mapping, through a copy tested against the set depth', () =>
  photoreal(() => {
    const k = shot(),
      base = k.card.material,
      { set, cast, output } = frame(k)
    assert.equal(cast.length, 1, 'one cast pass')
    assert.equal(calls.at(-1), cast[0], 'after the set and its output pass')
    assert.ok(output.length >= 1)
    assert.equal(output.at(-1).toneMapping, T.NeutralToneMapping, 'the set is still tone-mapped')
    const [c] = cast
    assert.deepEqual(c.drawn, [k.card], 'only the inked card')
    assert.equal(c.target, null, 'onto the canvas, over the finished set')
    assert.equal(c.toneMapping, T.NoToneMapping)
    assert.equal(c.autoClear, false)
    assert.equal(c.shadowUpdates, false)
    assert.equal(c.background, null)
    assert.equal(c.layers, 1 << 30)
    const m = c.materials.get(k.card)
    assert.notEqual(m, base, 'a copy of the card material')
    assert.ok(m.isSpriteMaterial)
    assert.equal(m.toneMapped, false)
    assert.equal(m.depthTest, false, "the canvas depth buffer is not the set's")
    assert.equal(m.depthWrite, false)
    assert.equal(m.map, base.map, 'the same drawing')
    assert.ok(m.color.equals(base.color))
    // What WebGLRenderer hands onBeforeCompile when it builds the sprite program.
    const shader = {
      uniforms: {},
      vertexShader: 'void main() {}',
      fragmentShader: 'uniform vec3 diffuse;\nvoid main() {\n\tgl_FragColor = vec4(diffuse, 1.0);\n}',
    }
    m.onBeforeCompile(shader, r)
    assert.ok(shader.fragmentShader.startsWith('uniform sampler2D castDepth;\nuniform vec2 castSize;\n'))
    assert.match(
      shader.fragmentShader,
      /void main\(\) \{\n\tif \(gl_FragCoord\.z > texture2D\(castDepth, gl_FragCoord\.xy \/ castSize\)\.r[^\n]*\) discard;\n\tgl_FragColor/,
    )
    assert.ok(shader.uniforms.castDepth.value?.isDepthTexture, 'castDepth is a depth texture')
    assert.equal(shader.uniforms.castDepth.value, set[0].target.depthTexture, "the set pass's own depth")
    assert.deepEqual(shader.uniforms.castSize.value.toArray(), [360, 640])
    assert.notEqual(m.customProgramCacheKey(), base.customProgramCacheKey())
  }))

test('the card, camera and renderer are given back after the cast pass', () =>
  photoreal(() => {
    const k = shot(),
      base = k.card.material,
      card = k.card.layers.mask,
      plain = k.plain.layers.mask,
      view = k.cam.layers.mask,
      background = k.scene.background
    const { cast } = frame(k)
    assert.equal(cast.length, 1)
    assert.equal(k.card.material, base, 'the card has its own material back')
    assert.equal(k.card.layers.mask, card)
    assert.equal(k.plain.layers.mask, plain)
    assert.equal(k.cam.layers.mask, view)
    assert.ok(k.card.visible && k.plain.visible)
    assert.equal(r.toneMapping, T.NeutralToneMapping)
    assert.equal(r.autoClear, true)
    assert.equal(r.shadowMap.autoUpdate, true)
    assert.equal(k.scene.background, background)
  }))

test('a later frame reuses the copy and follows the live card', () =>
  photoreal(() => {
    const k = shot(),
      base = k.card.material,
      one = frame(k).cast
    assert.equal(one.length, 1)
    const first = one[0].materials.get(k.card)
    // A grade for shade, a fade and a fresh drawing on the same card.
    base.color.set('#8090a0')
    base.opacity = 0.5
    base.map = new T.Texture()
    const two = frame(k, 1).cast
    assert.equal(two.length, 1)
    const later = two[0].materials.get(k.card)
    assert.equal(later, first, 'one cached copy per card material')
    assert.ok(later.color.equals(base.color))
    assert.equal(later.opacity, 0.5)
    assert.equal(later.map, base.map)
  }))

test('a hidden card is drawn in neither pass', () =>
  photoreal(() => {
    const k = shot()
    k.card.visible = false
    const { set, cast } = frame(k)
    assert.ok(!set[0].drawn.includes(k.card))
    assert.equal(cast.length, 0, 'no cast pass without a visible card')
    assert.equal(k.card.visible, false)
  }))

test('with depth of field the cast stays in the set pass, so the lens blurs it with the set', () =>
  photoreal(() => {
    const k = shot(),
      { set, cast } = frame(k, 0, { focus: 5, blur: 12, max: 7 })
    assert.ok(set[0].drawn.includes(k.card))
    assert.equal(cast.length, 0)
    assert.ok(set[0].target.depthTexture?.isDepthTexture, 'the lens reads the set depth')
  }))

test('a world with post: false draws the cast directly, as before', () =>
  photoreal(() => {
    const k = shot({ post: false }),
      { cast, set } = frame(k)
    assert.equal(calls.length, 1)
    assert.equal(set.length, 0)
    assert.ok(cast[0].drawn.includes(k.card) && cast[0].drawn.includes(k.plain))
    assert.equal(cast[0].toneMapping, T.NeutralToneMapping)
    assert.equal(cast[0].materials.get(k.card), k.card.material)
  }))
