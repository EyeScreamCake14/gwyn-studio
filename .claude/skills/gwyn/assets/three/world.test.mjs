import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkWorld } from './src/worldplan.js'
import { sunVector } from './src/photoreal.js'

const demo = JSON.parse(readFileSync('assets/timing.json', 'utf8'))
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

test('demo, sample, stylized and legacy plans are accepted', () => {
  assert.equal(checkWorld(demo).look, 'photoreal')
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
