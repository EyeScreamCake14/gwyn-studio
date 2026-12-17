import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sunPosition, polyhavenFiles, fetchAsset, addAsset } from './world.mjs'
import { checkWorld } from '../assets/three/src/worldplan.js'

test('solar position matches known cases to a tenth of a degree', () => {
  // London, midsummer solar noon and early morning (BST); Sydney, December solstice noon (AEDT).
  assert.deepEqual(
    sunPosition({ lat: 51.5074, lon: -0.1278, date: '2024-06-21', time: '13:02', utcOffset: '+01:00' }),
    { elevation: 61.9, azimuth: 179.8 },
  )
  const morning = sunPosition({
    lat: 51.5074,
    lon: -0.1278,
    date: '2024-06-21',
    time: '07:00',
    utcOffset: '+01:00',
  })
  assert.ok(Math.abs(morning.elevation - 17.8) < 0.3 && Math.abs(morning.azimuth - 74.5) < 0.5)
  const sydney = sunPosition({
    lat: -33.8688,
    lon: 151.2093,
    date: '2024-12-21',
    time: '12:59',
    utcOffset: '+11:00',
  })
  assert.ok(Math.abs(sydney.elevation - 79.6) < 0.3 && (sydney.azimuth > 340 || sydney.azimuth < 20))
  assert.ok(sunPosition({ lat: 51.5, lon: 0, date: '2024-12-21', time: '23:00' }).elevation < -50)
  assert.throws(() => sunPosition({ lat: 'north', lon: 0, date: '2024-01-01' }))
})

const listing = {
  hdri: { '2k': { hdr: { url: 'https://dl.example/sky_2k.hdr', md5: 'a' } } },
  Diffuse: { '1k': { jpg: { url: 'https://dl.example/g_diff_1k.jpg', md5: 'b' } } },
  nor_gl: { '1k': { jpg: { url: 'https://dl.example/g_nor_gl_1k.jpg', md5: 'c' } } },
  arm: { '1k': { jpg: { url: 'https://dl.example/g_arm_1k.jpg', md5: 'd' } } },
  gltf: {
    '1k': {
      gltf: {
        url: 'https://dl.example/r_1k.gltf',
        md5: 'e',
        include: {
          'r.bin': { url: 'https://dl.example/r.bin', md5: 'f' },
          'textures/r_diff_1k.jpg': { url: 'https://dl.example/t.jpg', md5: 'g' },
        },
      },
    },
  },
}
test('Poly Haven listings map to world roles', () => {
  assert.deepEqual(
    polyhavenFiles('hdri', 'sky', listing).map((f) => f.role),
    ['environment'],
  )
  assert.deepEqual(
    polyhavenFiles('surface', 'g', listing, '1k').map((f) => f.role),
    ['color', 'normal', 'arm'],
  )
  assert.deepEqual(
    polyhavenFiles('model', 'r', listing, '1k').map((f) => f.role + ':' + f.name),
    ['model:r_1k.gltf', 'buffer:r.bin', 'texture:textures/r_diff_1k.jpg'],
  )
  assert.throws(() => polyhavenFiles('surface', 'g', listing, '8k'), /8k/)
  assert.throws(() => polyhavenFiles('sound', 'g', listing))
})

function project(
  t,
  world = {
    look: 'photoreal',
    place: 'Test',
    period: 'Now',
    sun: { elevation: 30, azimuth: 180 },
    scale: 'metre',
    reference: 'Photos',
    reconstruction: 'None',
    assets: [],
  },
) {
  const dir = mkdtempSync(join(tmpdir(), 'gwyn-world-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'assets', 'timing.json'), JSON.stringify({ title: 'T', world }))
  return dir
}
const md5 = (b) => createHash('md5').update(b).digest('hex')
function server(files, info = { type: 1, name: 'Ground', authors: { 'A. Author': 'All' } }) {
  return async (url) => {
    if (url.includes('/info/')) return { ok: true, json: async () => info }
    if (url.includes('/files/'))
      return {
        ok: true,
        json: async () => ({
          Diffuse: { '1k': { jpg: { url: 'https://dl.example/d.jpg', md5: md5(files.d) } } },
          nor_gl: { '1k': { jpg: { url: 'https://dl.example/n.jpg', md5: md5(files.n) } } },
        }),
      }
    const body = files[url.split('/').pop()[0]]
    return { ok: true, arrayBuffer: async () => body }
  }
}

test('fetch records source, licence, author and checksums, and the plan validates', async (t) => {
  const dir = project(t),
    files = { d: Buffer.from('colour'), n: Buffer.from('normal') }
  const a = await fetchAsset(dir, 'surface', 'ground', { res: '1k', get: server(files) })
  assert.equal(a.license, 'CC0-1.0')
  assert.equal(a.author, 'A. Author')
  assert.equal(readFileSync(join(dir, 'assets/world/ground/d.jpg'), 'utf8'), 'colour')
  const plan = JSON.parse(readFileSync(join(dir, 'assets', 'timing.json')))
  assert.equal(checkWorld(plan).assets[0].files.length, 2)
  await assert.rejects(fetchAsset(dir, 'surface', 'ground', { res: '1k', get: server(files) }), /already/)
})

test('fetch refuses corrupted downloads, wrong kinds and plans without a photoreal world', async (t) => {
  const files = { d: Buffer.from('colour'), n: Buffer.from('normal') },
    bad = server(files)
  const corrupt = async (url) =>
    url.endsWith('n.jpg') ? { ok: true, arrayBuffer: async () => Buffer.from('tampered') } : bad(url)
  const dir = project(t)
  await assert.rejects(fetchAsset(dir, 'surface', 'ground', { res: '1k', get: corrupt }), /md5/)
  assert.equal(JSON.parse(readFileSync(join(dir, 'assets', 'timing.json'))).world.assets.length, 0)
  await assert.rejects(fetchAsset(dir, 'hdri', 'ground', { res: '1k', get: bad }), /not a Poly Haven hdri/)
  await assert.rejects(fetchAsset(dir, 'surface', 'Bad/Id', { get: bad }), /lowercase/)
  await assert.rejects(
    fetchAsset(project(t, { look: 'stylized' }), 'surface', 'ground', { get: bad }),
    /photoreal/,
  )
})

test('add copies your own licensed files with checksums', (t) => {
  const dir = project(t),
    src = join(dir, 'dem.png')
  writeFileSync(src, 'elevation')
  const a = addAsset(
    dir,
    {
      id: 'valley',
      kind: 'heightmap',
      source: 'https://example.org/dem',
      license: 'Open Government Licence',
      author: 'Survey',
    },
    ['height=' + src],
  )
  assert.ok(existsSync(join(dir, 'assets/world/valley/dem.png')))
  assert.equal(a.files[0].md5, md5('elevation'))
  checkWorld(JSON.parse(readFileSync(join(dir, 'assets', 'timing.json'))))
  assert.throws(
    () => addAsset(dir, { id: 'x', kind: 'surface', source: 's', author: 'a' }, ['color=' + src]),
    /license/,
  )
})
