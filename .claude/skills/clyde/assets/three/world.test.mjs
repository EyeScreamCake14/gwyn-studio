import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { LOOKS, checkWorld } from './src/worldplan.js'
import * as T from 'three'
import { sunVector, hdriSun, clampSun } from './src/photoreal.js'

// The shipped demo's world, frozen here so these checks hold whatever look and world the project's plan has.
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
const md5 = '0123456789abcdef0123456789abcdef'
function sample() {
  return {
    world: {
      look: 'photoreal',
      place: 'Test valley',
      period: '1990s',
      sun: { elevation: 30, azimuth: 200 },
      scale: 'metre',
      reference: 'Two survey photographs',
      reconstruction: 'Trees simplified',
      hdri: 'sky',
      assets: [
        {
          id: 'sky',
          kind: 'hdri',
          source: 'https://example.org/sky',
          license: 'CC0-1.0',
          author: 'A',
          files: [{ path: 'assets/world/sky/sky.hdr', role: 'environment', md5 }],
        },
        {
          id: 'ground',
          kind: 'surface',
          source: 'https://example.org/ground',
          license: 'CC0-1.0',
          author: 'B',
          files: [
            { path: 'assets/world/ground/diff.jpg', role: 'color', md5 },
            { path: 'assets/world/ground/nor.jpg', role: 'normal', md5 },
          ],
        },
      ],
    },
  }
}

test("the project's own plan has a valid world record in any look, or none", () => {
  // check.mjs checks the same record first, so this holds in every project that passes it.
  const w = checkWorld(JSON.parse(readFileSync('assets/timing.json', 'utf8')))
  assert.ok(w === null || LOOKS.includes(w.look))
})

test('demo, sample, stylized and legacy plans are accepted', () => {
  assert.equal(checkWorld(demo).look, 'photoreal')
  const tuned = sample()
  Object.assign(tuned.world, {
    hdriSun: 'keep',
    shadow: { area: 40, center: [0, 0, -5], map: 4096, cascades: 3, far: 300, steadyFov: 68 },
    post: { supersample: 1, ao: 0.8, bloom: 0.1 },
  })
  assert.equal(checkWorld(tuned).shadow.cascades, 3)
  assert.equal(checkWorld({ world: { ...sample().world, post: false } }).post, false)
  assert.equal(checkWorld(sample()).assets.length, 2)
  assert.equal(checkWorld({ world: { look: 'stylized' } }).look, 'stylized')
  assert.equal(checkWorld({}), null)
})

for (const [name, change] of [
  ['unknown look', (w) => (w.look = 'painted')],
  ['missing sun', (w) => delete w.sun],
  ['sun below range', (w) => (w.sun.elevation = -30)],
  ['feet instead of metres', (w) => (w.scale = 'foot')],
  ['blank reference', (w) => (w.reference = ' ')],
  ['blank reconstruction note', (w) => delete w.reconstruction],
  ['path outside the asset folder', (w) => (w.assets[1].files[0].path = 'assets/world/../timing.json')],
  ['file in another asset folder', (w) => (w.assets[1].files[0].path = 'assets/world/sky/diff.jpg')],
  ['missing checksum', (w) => delete w.assets[0].files[0].md5],
  ['surface without colour', (w) => (w.assets[1].files[0].role = 'roughness')],
  ['unknown role', (w) => (w.assets[1].files[1].role = 'gloss')],
  ['missing licence', (w) => (w.assets[0].license = '')],
  ['duplicate id', (w) => (w.assets[1].id = 'sky')],
  ['hdri that is not declared', (w) => (w.hdri = 'ground')],
  ['bad tone mapping', (w) => (w.toneMapping = 'filmic')],
  ['bad date', (w) => (w.date = '12/05/1869')],
  ['unknown hdriSun', (w) => (w.hdriSun = 'remove')],
  ['five shadow cascades', (w) => (w.shadow = { cascades: 5 })],
  ['fractional cascades', (w) => (w.shadow = { cascades: 2.5 })],
  ['odd shadow map', (w) => (w.shadow = { map: 3000 })],
  ['short shadow centre', (w) => (w.shadow = { center: [0, 0] })],
  ['zero steadyFov', (w) => (w.shadow = { cascades: 3, steadyFov: 0 })],
  ['supersample 4', (w) => (w.post = { supersample: 4 })],
])
  test('rejects ' + name, () => {
    const p = sample()
    change(p.world)
    assert.throws(() => checkWorld(p), /^Error: world: /)
  })

test('sun azimuth runs clockwise from north with north at −z', () => {
  const close = (v, [x, y, z]) => assert.ok(Math.hypot(v.x - x, v.y - y, v.z - z) < 1e-9, v.toArray().join())
  close(sunVector(0, 0, 0), [0, 0, -1])
  close(sunVector(0, 90, 0), [1, 0, 0])
  close(sunVector(0, 180, 0), [0, 0, 1])
  close(sunVector(90, 37, 0), [0, 1, 0])
  close(sunVector(0, 90, 90), [0, 0, -1])
})

// A synthetic sky: uniform radiance 1 with a 0.5°-wide sun of radiance 40 000 at elevation 30°, azimuth +x.
function syntheticSky(type = T.FloatType) {
  const W = 1024,
    H = 512,
    data = type === T.FloatType ? new Float32Array(W * H * 4) : new Uint16Array(W * H * 4),
    put = type === T.FloatType ? (v) => v : (v) => T.DataUtils.toHalfFloat(v),
    sun = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6), 0]
  let expected = 0
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const el = (0.5 - (r + 0.5) / H) * Math.PI,
        phi = ((c + 0.5) / W - 0.5) * 2 * Math.PI,
        d = [Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi)],
        inside = d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2] > Math.cos((0.6 * Math.PI) / 180),
        rgb = inside ? [40000, 38000, 34000] : [1, 1, 1]
      if (inside)
        expected +=
          (0.2126 * 39999 + 0.7152 * 37999 + 0.0722 * 33999) *
          ((2 * Math.PI) / W) *
          (Math.PI / H) *
          Math.cos(el)
      for (let j = 0; j < 3; j++) data[(r * W + c) * 4 + j] = put(rgb[j])
      data[(r * W + c) * 4 + 3] = put(1)
    }
  const tex = new T.DataTexture(data, W, H, T.RGBAFormat, type)
  tex.mapping = T.EquirectangularReflectionMapping
  return { tex, expected }
}

for (const type of [T.FloatType, T.HalfFloatType])
  test(
    'the HDRI sun is found and moved into the key light (' + (type === T.FloatType ? 'float' : 'half') + ')',
    () => {
      const { tex, expected } = syntheticSky(type),
        found = hdriSun(tex)
      assert.ok(Math.abs(found.elevation - 30) < 0.5, 'elevation ' + found.elevation)
      assert.ok(found.dir.x > 0.85 && Math.abs(found.dir.z) < 0.02, found.dir.toArray().join())
      const { map, energy, color } = clampSun(tex, found)
      // Uniform sky of radiance 1 gives π on level ground, plus the sun at 30°.
      const ground = Math.PI + expected * Math.sin(Math.PI / 6)
      assert.ok(Math.abs(found.sky - ground) / ground < 0.02, 'sky ' + found.sky + ' vs ' + ground)
      assert.ok(Math.abs(energy - expected) / expected < 0.02, energy + ' vs ' + expected)
      assert.ok(color.r > color.g && color.g > color.b, 'warm sun colour kept')
      // Nothing brighter than the surrounding sky is left in the lighting copy, and the source is untouched.
      const read = type === T.FloatType ? (v) => v : T.DataUtils.fromHalfFloat
      let peak = 0
      for (let i = 0, d = map.image.data; i < d.length; i += 4)
        peak = Math.max(peak, 0.2126 * read(d[i]) + 0.7152 * read(d[i + 1]) + 0.0722 * read(d[i + 2]))
      assert.ok(peak < 1.01, 'peak ' + peak)
      assert.ok(hdriSun(tex).peak > 30000)
      assert.equal(map.image.width, tex.image.width)
    },
  )

test('an overcast sky has no sun to clamp', () => {
  const tex = new T.DataTexture(new Float32Array(64 * 32 * 4).fill(1), 64, 32, T.RGBAFormat, T.FloatType)
  assert.equal(hdriSun(tex), null)
  assert.equal(clampSun(tex).energy, 0)
  assert.equal(clampSun(tex).map, tex)
})
