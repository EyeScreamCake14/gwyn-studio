// world.mjs records assets for toon worlds too: a toon world is the photoreal record drawn differently.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fetchAsset, addAsset } from './world.mjs'
import { checkWorld } from '../assets/three/src/worldplan.js'

const world = (look) => ({
  look,
  place: 'Test',
  period: 'Now',
  sun: { elevation: 30, azimuth: 180 },
  scale: 'metre',
  reference: 'Photos',
  reconstruction: 'None',
  assets: [],
})
function project(t, w) {
  const dir = mkdtempSync(join(tmpdir(), 'clyde-world-toon-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'assets', 'timing.json'), JSON.stringify({ title: 'T', world: w }))
  return dir
}
const md5 = (b) => createHash('md5').update(b).digest('hex'),
  plan = (dir) => JSON.parse(readFileSync(join(dir, 'assets', 'timing.json')))

test('fetch records a Poly Haven surface in a toon world, which still validates as toon', async (t) => {
  const dir = project(t, { ...world('toon'), toon: { outline: 2 } }),
    body = Buffer.from('colour'),
    get = async (url) => {
      if (url.includes('/info/'))
        return { ok: true, json: async () => ({ type: 1, name: 'Ground', authors: {} }) }
      if (url.includes('/files/'))
        return {
          ok: true,
          json: async () => ({
            Diffuse: { '1k': { jpg: { url: 'https://dl.example/d.jpg', md5: md5(body) } } },
          }),
        }
      return { ok: true, arrayBuffer: async () => body }
    }
  const a = await fetchAsset(dir, 'surface', 'ground', { res: '1k', get })
  assert.equal(a.license, 'CC0-1.0')
  const w = checkWorld(plan(dir))
  assert.equal(w.look, 'toon')
  assert.deepEqual(w.toon, { outline: 2 })
  assert.deepEqual(
    w.assets.map((x) => x.id),
    ['ground'],
  )
})

test('add records your own files in a toon world; stylized and missing worlds are still refused', (t) => {
  const dir = project(t, world('toon')),
    src = join(dir, 'dem.png')
  writeFileSync(src, 'elevation')
  addAsset(dir, { id: 'dem', kind: 'heightmap', source: 'Survey', license: 'OGL', author: 'Agency' }, [
    'height=' + src,
  ])
  assert.equal(checkWorld(plan(dir)).assets[0].files[0].md5, md5(Buffer.from('elevation')))
  const pair = ['height=' + src]
  for (const w of [{ look: 'stylized' }, undefined])
    assert.throws(
      () =>
        addAsset(
          project(t, w),
          { id: 'dem', kind: 'heightmap', source: 'S', license: 'L', author: 'A' },
          pair,
        ),
      /Set world.look to "photoreal" or "toon"/,
    )
})
