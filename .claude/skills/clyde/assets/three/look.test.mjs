// world.look "toon": the plan record, the shared toon materials, the seeded painter and the ink pass.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { LOOKS, TOON, checkWorld, worldSummary } from './src/worldplan.js'
import { mat, steel, useLook, bands, TOON_BANDS, seeded, painter } from './src/world.js'
import {
  supersampling,
  toonTwin,
  physical,
  painted,
  surface,
  bindRenderer,
  preloadWorld,
  realWorld,
  present,
} from './src/photoreal.js'
import { lineWidth, hullGeometry, inks, outline, drawToon } from './src/toonpost.js'

// A frozen photoreal world, the shipped demo's. The tests never read the project's own assets/timing.json,
// so npm run check stays green when a project switches to toon or stylized or records its own world.
const demo = {
  world: {
    look: 'photoreal',
    place: 'An invented small harbour pier for the installation test',
    period: 'Present day',
    sun: { elevation: 27, azimuth: 232 },
    scale: 'metre',
    reference:
      'Late-afternoon harbour photographs: low warm key light from the left, glossy dark water, hazy blue-green far shore.',
    reconstruction: 'Invented set with procedural surfaces. No photographic assets.',
    assets: [],
  },
}
const toonPlan = (toon) => ({
  world: { ...structuredClone(demo.world), look: 'toon', ...(toon && { toon }) },
})

test('toon is an opt-in look with the photoreal record, its own settings and a plan line', () => {
  assert.deepEqual(LOOKS, ['photoreal', 'stylized', 'toon', 'ricks'])
  assert.equal(checkWorld(demo).look, 'photoreal')
  assert.equal(checkWorld(toonPlan()).look, 'toon')
  assert.equal(checkWorld(toonPlan({ outline: 0, ink: '#112233', fill: 1.5 })).toon.fill, 1.5)
  assert.equal(checkWorld({ world: { look: 'ricks' } }).look, 'ricks')
  assert.deepEqual(worldSummary({ look: 'ricks' }), ['## World', 'Look · Ricks'])
  assert.equal(checkWorld({ world: { look: 'stylized' } }).look, 'stylized')
  const lines = worldSummary(checkWorld(toonPlan()))
  assert.equal(lines[1], 'Look · toon · ' + demo.world.place + ' · ' + demo.world.period)
  assert.equal(lines[2], 'Toon · 3 light bands · ink #20192a · line 2 px at 720 wide · shade fill ×1')
  assert.equal(
    worldSummary(demo.world)[1],
    'Look · photoreal · ' + demo.world.place + ' · ' + demo.world.period,
  )
  assert.ok(!worldSummary(demo.world).some((l) => l.startsWith('Toon')))
  assert.deepEqual(worldSummary({ look: 'stylized' }), [
    '## World',
    'Look · stylized (classic CLYDE sets)',
  ])
  assert.deepEqual(TOON, { outline: 2, ink: '#20192a', fill: 1 })
})

for (const [name, change] of [
  ['an outline wider than 8 px', (w) => (w.toon = { outline: 9 })],
  ['a negative outline', (w) => (w.toon = { outline: -1 })],
  ['an ink that is not a hex colour', (w) => (w.toon = { ink: 'black' })],
  ['a fill above 4', (w) => (w.toon = { fill: 5 })],
  ['toon settings as a list', (w) => (w.toon = [2])],
  ['toon settings on a photoreal world', (w) => ((w.look = 'photoreal'), (w.toon = { outline: 2 }))],
  ['toon settings on a stylized world', (w) => ((w.look = 'stylized'), (w.toon = { outline: 2 }))],
  ['a toon world without a place', (w) => delete w.place],
  ['a toon world in feet', (w) => (w.scale = 'foot')],
])
  test('rejects ' + name, () => {
    const p = toonPlan()
    change(p.world)
    assert.throws(() => checkWorld(p), /^Error: world: /)
  })

test('a bare stylized record still needs nothing else, but never carries toon settings', () => {
  assert.equal(checkWorld({ world: { look: 'stylized' } }).look, 'stylized')
  for (const toon of [{ outline: 99 }, { outline: 2 }, {}])
    assert.throws(
      () => checkWorld({ world: { look: 'stylized', toon } }),
      /^Error: world: toon settings need look "toon"$/,
    )
})

test('toon materials share one 3-step nearest ramp and keep their own cache', () => {
  try {
    useLook('stylized')
    const lambert = mat('#c8402e')
    assert.ok(lambert.isMeshLambertMaterial)
    assert.ok(steel().isMeshPhongMaterial)
    useLook('toon')
    const a = mat('#c8402e'),
      g = bands()
    assert.ok(a.isMeshToonMaterial)
    assert.equal(a, mat('#c8402e'), 'cached like the Lambert colours')
    assert.equal(a.gradientMap, g)
    assert.equal(steel().gradientMap, g)
    const map = new T.Texture(),
      painted = mat('#fff4d5', { map })
    assert.ok(painted.isMeshToonMaterial)
    assert.equal(painted.map, map, 'painted textures kept')
    assert.equal(painted.gradientMap, g)
    assert.equal(g, bands(), 'one ramp for the film')
    assert.equal(g.image.width, 3)
    assert.deepEqual(
      [...g.image.data],
      TOON_BANDS.map((v) => Math.round(v * 255)),
    )
    assert.equal(g.format, T.RedFormat)
    assert.equal(g.minFilter, T.NearestFilter)
    assert.equal(g.magFilter, T.NearestFilter)
    assert.equal(g.generateMipmaps, false)
    useLook('stylized')
    assert.equal(mat('#c8402e'), lambert, 'other looks keep their cached Lambert material')
  } finally {
    useLook()
  }
})

test('the seeded generator and the painter are pure functions of the seed', () => {
  const take = (seed) => Array.from({ length: 6 }, seeded(seed))
  assert.deepEqual(take(7), take(7))
  assert.notDeepEqual(take(7), take(8))
  assert.ok(take(3).every((v) => v >= 0 && v < 1))
  // A recording 2D context stands in for the canvas. Math.random and the clock must never be read.
  const record = (seed) => {
    const log = [],
      d = new Proxy(
        {},
        {
          get: (o, k) =>
            k === 'createRadialGradient'
              ? (...a) => (log.push(['gradient', ...a]), { addColorStop: (...b) => log.push(['stop', ...b]) })
              : (...a) => log.push([k, ...a]),
          set: (o, k, v) => (log.push(['set', k, typeof v === 'object' ? 'gradient' : v]), true),
        },
      )
    const random = Math.random,
      now = Date.now
    Math.random = Date.now = () => assert.fail('the painter read an unseeded source')
    try {
      painter(['#8f7556', '#b0946f', '#c9ad86'], seed, 3)(d, 256, 256)
    } finally {
      Math.random = random
      Date.now = now
    }
    return log
  }
  const a = record(4)
  assert.deepEqual(a, record(4))
  assert.notDeepEqual(a, record(5))
  assert.ok(a.length > 1000)
})

test('lit materials render through a synced toon twin; unlit and toon materials pass through', () => {
  const src = new T.MeshStandardMaterial({ color: '#e2501a', roughness: 0.4, emissive: 0xff8a1c }),
    twin = toonTwin(src)
  assert.ok(twin.isMeshToonMaterial)
  assert.equal(twin.gradientMap, bands())
  assert.equal(toonTwin(src), twin)
  assert.ok(twin.color.equals(src.color))
  src.emissiveIntensity = 4
  src.color.set('#00ff00')
  toonTwin(src)
  assert.equal(twin.emissiveIntensity, 4, 'a shot that animates its material still drives the toon frame')
  assert.ok(twin.color.equals(src.color))
  const basic = new T.MeshBasicMaterial(),
    already = new T.MeshToonMaterial()
  assert.equal(toonTwin(basic), basic)
  assert.equal(toonTwin(already), already)
  const glass = toonTwin(physical('glass'))
  assert.ok(glass.transparent && glass.opacity <= 0.35)
  let gone = false
  twin.addEventListener('dispose', () => (gone = true))
  src.dispose()
  assert.ok(gone, 'releasing a shot frees its twins')
})

test('toon frames stay at 1× unless post.supersample asks; other looks are unchanged', () => {
  assert.equal(supersampling(demo), 2)
  assert.equal(supersampling(demo, 'draft'), 1)
  assert.equal(supersampling({ world: { look: 'stylized' } }), 1)
  assert.equal(supersampling({}), 1)
  assert.equal(supersampling(toonPlan()), 1)
  assert.equal(supersampling({ world: { ...toonPlan().world, post: { supersample: 2 } } }), 2)
  assert.equal(supersampling({ world: { ...toonPlan().world, post: { supersample: 2 } } }, 'draft'), 1)
})

test('the ink line keeps its share of the frame at every output width', () => {
  assert.equal(lineWidth(2, 720), 2)
  assert.equal(lineWidth(2, 360), 1)
  assert.equal(lineWidth(2, 1080), 3)
  assert.equal(lineWidth(2, 360) / 360, lineWidth(2, 720) / 720)
})

test('split normals are averaged for the hull; smooth geometry is used as it is', () => {
  const box = new T.BoxGeometry(),
    hull = hullGeometry(box)
  assert.notEqual(hull, box)
  assert.equal(hullGeometry(box), hull)
  assert.equal(box.attributes.normal.getX(0), 1, 'the shaded geometry keeps its flat normals')
  const p = hull.attributes.position,
    n = hull.attributes.normal,
    k = 1 / Math.sqrt(3)
  for (let i = 0; i < p.count; i++)
    for (const [axis, get] of [
      ['x', 'getX'],
      ['y', 'getY'],
      ['z', 'getZ'],
    ])
      assert.ok(Math.abs(n[get](i) - Math.sign(p[get](i)) * k) < 1e-6, axis + ' corner normal ' + i)
  const sphere = new T.SphereGeometry(1, 16, 8)
  assert.equal(hullGeometry(sphere), sphere)
  let gone = false
  hull.addEventListener('dispose', () => (gone = true))
  box.dispose()
  assert.ok(gone)
})

function set() {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(50, 9 / 16, 0.1, 100),
    prop = new T.Mesh(new T.BoxGeometry(), mat('#aa3322')),
    lamp = new T.Mesh(new T.CylinderGeometry(), new T.MeshStandardMaterial()),
    sky = new T.Mesh(new T.SphereGeometry(), new T.MeshBasicMaterial({ side: T.BackSide })),
    blob = new T.Mesh(new T.PlaneGeometry(), new T.MeshLambertMaterial({ transparent: true, opacity: 0.5 })),
    proxy = new T.Mesh(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    ),
    cast = new T.Sprite(new T.SpriteMaterial()),
    skip = new T.Mesh(new T.BoxGeometry(), new T.MeshLambertMaterial()),
    sign = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()),
    ground = new T.Mesh(new T.PlaneGeometry(9, 9), mat('#557733'))
  proxy.userData.shadowProxy = true
  skip.userData.outline = false
  sign.userData.outline = true
  // A skipped mesh keeps its children: the prop under it is still outlined.
  skip.add(lamp)
  scene.add(prop, sky, blob, proxy, cast, skip, sign, ground)
  scene.background = new T.Color('skyblue')
  cam.position.set(0, 1, 6)
  return { scene, cam, prop, lamp, sky, blob, proxy, cast, skip, sign, ground }
}
// A stand-in for WebGLRenderer: it records what each render would draw. It also has enough of the renderer for
// PMREMGenerator, so realWorld() can build its sky light without a GPU.
function recorder(scene, width = 360) {
  const calls = []
  const r = {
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
    getDrawingBufferSize: (v) => v.set(width, (width * 16) / 9),
    render(s, c) {
      s.onBeforeRender(r, s, c, null)
      const drawn = []
      s.traverse((o) => o.material && o.visible && o.layers.test(c.layers) && drawn.push(o))
      calls.push({
        drawn,
        materials: new Map(drawn.map((o) => [o, o.material])),
        geometry: new Map(drawn.map((o) => [o, o.geometry])),
        autoClear: r.autoClear,
        shadows: r.shadowMap.enabled,
        background: s.background,
      })
    },
  }
  return { r, calls }
}

test('only solid lit meshes are inked; the cast, cards, sky, sheets, shadows and proxies never are', () => {
  const k = set()
  assert.ok(inks(k.prop) && inks(k.lamp) && inks(k.sign))
  for (const o of [k.sky, k.blob, k.proxy, k.cast, k.skip, k.ground]) assert.ok(!inks(o))
  k.ground.userData.outline = true
  assert.ok(inks(k.ground), 'a sheet can opt in')
})

test('the outline pass draws only inked meshes with the screen-space hull, then restores the scene', () => {
  const k = set(),
    { r, calls } = recorder(k.scene),
    masks = k.scene.children.map((o) => o.layers.mask),
    before = k.scene.onBeforeRender,
    geometry = k.prop.geometry,
    material = k.prop.material
  outline(r, k.scene, k.cam, { outline: 2 })
  assert.equal(calls.length, 1)
  const [{ drawn, materials, geometry: geos }] = calls
  assert.deepEqual(new Set(drawn), new Set([k.prop, k.lamp, k.sign]))
  for (const o of drawn) {
    const m = materials.get(o)
    assert.equal(m.type, 'OutlineEffect')
    assert.ok(m.userData.hull)
    const shader = { uniforms: {}, vertexShader: m.vertexShader }
    m.onBeforeCompile(shader)
    assert.ok(shader.vertexShader.includes('uniform vec3 inkLine;'))
    assert.ok(shader.vertexShader.includes('tip = instanceMatrix * tip;'))
    assert.ok(!shader.vertexShader.includes('normalize( pos - pos2 )'))
    // 2 px at 720 wide is 1 px on this 360-wide target.
    assert.deepEqual(shader.uniforms.inkLine.value.toArray(), [180, 320, 1])
  }
  assert.equal(geos.get(k.prop), hullGeometry(geometry))
  assert.notEqual(geos.get(k.prop), geometry)
  assert.equal(k.prop.geometry, geometry)
  assert.equal(k.prop.material, material)
  assert.deepEqual(
    k.scene.children.map((o) => o.layers.mask),
    masks,
  )
  assert.equal(k.scene.onBeforeRender, before)
  calls.length = 0
  outline(r, k.scene, k.cam, { outline: 0 })
  assert.equal(calls.length, 0, 'outline 0 draws no ink')
})

test('a toon frame is the set, its ink, then the cards alone over both', () => {
  const k = set(),
    { r, calls } = recorder(k.scene),
    masks = k.scene.children.map((o) => o.layers.mask),
    background = k.scene.background
  drawToon(r, k.scene, k.cam)
  assert.equal(calls.length, 3)
  const [world, ink, cards] = calls
  assert.ok(!world.drawn.includes(k.cast), 'no card in the set pass')
  assert.ok(world.drawn.includes(k.sky) && world.drawn.includes(k.prop))
  assert.ok(!ink.drawn.includes(k.cast))
  assert.deepEqual(cards.drawn, [k.cast])
  assert.equal(cards.autoClear, false)
  assert.equal(cards.shadows, false)
  assert.equal(cards.background, null)
  assert.equal(r.autoClear, true)
  assert.equal(r.shadowMap.enabled, true)
  assert.equal(k.scene.background, background)
  assert.deepEqual(
    k.scene.children.map((o) => o.layers.mask),
    masks,
  )
})

// The look is wired in, not only its helpers: surfaces, the shade fill, the shadow proxies and present().

// A canvas that takes every 2D call and draws nothing, so painted textures build in Node.
function withCanvas(fn) {
  const d = new Proxy(
      {},
      {
        get: (o, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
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

test('toon surface() presets take the painted map and drop the relief, roughness and metal maps', () => {
  try {
    useLook('toon')
    withCanvas(() => {
      const m = surface('soil'),
        p = painted('soil')
      assert.equal(m.map.source, p.map.source, 'the seeded painted texture, not the measured one')
      assert.equal(m.metalness, 0)
      for (const k of ['normalMap', 'roughnessMap', 'aoMap', 'metalnessMap']) assert.equal(m[k], null, k)
      assert.notEqual(surface('soil', { procedural: { seed: 2 } }).map.source, p.map.source)
      assert.equal(toonTwin(m).map, m.map, 'the twin draws the painted map')
    })
  } finally {
    useLook()
  }
})

test('a toon realWorld() adds the sky-and-ground shade fill; a photoreal one is unchanged', async () => {
  const { r } = recorder(),
    near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b),
    fill = (scene) => scene.getObjectByName('toon fill')
  bindRenderer(r, 360, 640)
  try {
    await preloadWorld(toonPlan({ fill: 1.5 }))
    const { scene } = realWorld()
    assert.ok(fill(scene).isHemisphereLight)
    // 2.4 × world.environment (0.85 by default) × world.toon.fill.
    near(fill(scene).intensity, 2.4 * 0.85 * 1.5)
    assert.equal(scene.userData.photoreal.toon, true)
    near(fill(realWorld({ fill: 2, environment: 0.5 }).scene).intensity, 2.4 * 0.5 * 2)
    await preloadWorld(toonPlan())
    near(fill(realWorld().scene).intensity, 2.4 * 0.85)
    await preloadWorld(demo)
    const real = realWorld().scene
    assert.equal(fill(real), undefined)
    assert.equal(real.userData.photoreal.toon, false)
  } finally {
    await preloadWorld({})
  }
})

test('a shadow proxy is never inked, whatever its material', () => {
  const proxy = new T.Mesh(new T.BoxGeometry(), new T.MeshToonMaterial())
  assert.ok(inks(proxy))
  proxy.userData.shadowProxy = true
  assert.ok(!inks(proxy))
})

test('present() draws a toon film through its twins, ink and cards, then gives the shot its materials back', async () => {
  const { r, calls } = recorder()
  bindRenderer(r, 360, 640)
  try {
    await preloadWorld(toonPlan({ outline: 2 }))
    const { scene, cam, tick } = realWorld(),
      prop = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ color: '#c8402e' })),
      cast = new T.Sprite(new T.SpriteMaterial()),
      seen = []
    scene.add(prop, cast)
    tick((f) => seen.push(f))
    calls.length = 0
    present(scene, cam, 12)
    assert.deepEqual(seen, [12])
    assert.equal(calls.length, 3, 'the set, its ink, then the cards')
    const [world, ink, cards] = calls
    assert.equal(world.materials.get(prop), toonTwin(prop.material))
    assert.ok(world.materials.get(prop).isMeshToonMaterial)
    assert.ok(!world.drawn.includes(cast))
    assert.equal(ink.materials.get(prop).type, 'OutlineEffect')
    assert.deepEqual(cards.drawn, [cast])
    assert.ok(prop.material.isMeshStandardMaterial, 'the shot keeps its own material')
    assert.equal(r.toneMapping, T.NeutralToneMapping)
    assert.equal(r.shadowMap.enabled, true)
    // A set built without realWorld() takes the same path, with no tone mapping and no shadows.
    const k = set()
    calls.length = 0
    present(k.scene, k.cam, 0)
    assert.equal(calls.length, 3)
    assert.equal(r.toneMapping, T.NoToneMapping)
    assert.equal(r.shadowMap.enabled, false)
  } finally {
    await preloadWorld({})
  }
})
